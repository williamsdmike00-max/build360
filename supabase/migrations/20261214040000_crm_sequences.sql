alter table public.crm_contacts add column unsubscribed_at timestamptz;
alter table public.crm_lead_forms add unique (id, business_id);

create table public.crm_sequences (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (length(trim(name)) > 0 and length(name) <= 100),
  enabled boolean not null default false,
  trigger_type text not null default 'manual' check (trigger_type in ('manual','lead_form')),
  form_id uuid,
  check (trigger_type = 'lead_form' or form_id is null),
  foreign key (form_id, business_id) references public.crm_lead_forms(id, business_id),
  unique (id, business_id)
);

create table public.crm_sequence_steps (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  sequence_id uuid not null,
  position integer not null check (position > 0),
  delay_days integer not null check (delay_days between 0 and 3650),
  subject text not null check (length(trim(subject)) > 0 and length(subject) <= 200 and subject !~ '[[:cntrl:]]'),
  body text not null check (length(trim(body)) > 0 and length(body) <= 20000),
  foreign key (sequence_id, business_id) references public.crm_sequences(id, business_id) on delete cascade,
  unique (sequence_id, position)
);

create table public.crm_sequence_enrollments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  contact_id uuid not null,
  sequence_id uuid not null,
  current_step integer not null default 1 check (current_step > 0),
  next_send_at timestamptz,
  status text not null default 'active' check (status in ('active','completed','stopped','unsubscribed')),
  check ((status = 'active') = (next_send_at is not null)),
  foreign key (contact_id, business_id) references public.crm_contacts(id, business_id) on delete cascade,
  foreign key (sequence_id, business_id) references public.crm_sequences(id, business_id) on delete cascade,
  unique (contact_id, sequence_id),
  unique (id, business_id)
);
create index crm_sequence_due on public.crm_sequence_enrollments(next_send_at) where status = 'active';

create table public.crm_email_log (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  enrollment_id uuid not null,
  step_position integer not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  provider_id text,
  status text not null default 'claimed' check (status in ('claimed','sent','failed')),
  error text,
  foreign key (enrollment_id, business_id) references public.crm_sequence_enrollments(id, business_id) on delete cascade,
  unique (enrollment_id, step_position)
);
create index crm_email_history on public.crm_email_log(business_id, created_at desc);
create index crm_email_unresolved on public.crm_email_log(created_at) where status = 'claimed';

alter table public.crm_sequences enable row level security;
alter table public.crm_sequence_steps enable row level security;
alter table public.crm_sequence_enrollments enable row level security;
alter table public.crm_email_log enable row level security;
revoke all on public.crm_sequences, public.crm_sequence_steps, public.crm_sequence_enrollments,
  public.crm_email_log from public, anon, authenticated;
grant select on public.crm_sequences, public.crm_sequence_steps, public.crm_sequence_enrollments,
  public.crm_email_log to authenticated;
grant insert, update (name, enabled, trigger_type, form_id) on public.crm_sequences to authenticated;
grant insert, update (delay_days, subject, body) on public.crm_sequence_steps to authenticated;

create policy "Read sequences" on public.crm_sequences for select to authenticated
  using (public.can_access_business(business_id));
create policy "Edit sequences" on public.crm_sequences for all to authenticated
  using (public.can_edit_business(business_id)) with check (public.can_edit_business(business_id));
create policy "Read steps" on public.crm_sequence_steps for select to authenticated
  using (public.can_access_business(business_id));
create policy "Edit steps" on public.crm_sequence_steps for all to authenticated
  using (public.can_edit_business(business_id)) with check (public.can_edit_business(business_id));
create policy "Read enrollments" on public.crm_sequence_enrollments for select to authenticated
  using (public.can_access_business(business_id));
create policy "Read email history" on public.crm_email_log for select to authenticated
  using (public.can_access_business(business_id));

-- No direct client writes to enrollment state. Lock against simultaneous opt-outs.
create function public.crm_queue_sequence(p_business uuid, p_contact uuid, p_sequence uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.crm_contacts
    where id = p_contact and business_id = p_business and unsubscribed_at is null
      and nullif(trim(email), '') is not null for update;
  if not found then return false; end if;
  insert into public.crm_sequence_enrollments(business_id, contact_id, sequence_id, next_send_at)
    select s.business_id, p_contact, s.id, now() + st.delay_days * interval '24 hours'
    from public.crm_sequences s join public.crm_sequence_steps st on st.sequence_id = s.id
    where s.business_id = p_business and s.id = p_sequence and s.enabled and st.position = 1
    on conflict (contact_id, sequence_id) do nothing;
  return found;
end;
$$;
revoke execute on function public.crm_queue_sequence(uuid,uuid,uuid) from public, anon, authenticated, service_role;

create function public.enroll_crm_contact(p_business uuid, p_contact uuid, p_sequence uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_edit_business(p_business) then return false; end if;
  return public.crm_queue_sequence(p_business, p_contact, p_sequence);
end;
$$;
revoke execute on function public.enroll_crm_contact(uuid,uuid,uuid) from public, anon;
grant execute on function public.enroll_crm_contact(uuid,uuid,uuid) to authenticated;

-- A general contact edit must never erase an opt-out.
create function public.crm_protect_unsubscribe()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.unsubscribed_at is not null then
    new.unsubscribed_at := old.unsubscribed_at;
  elsif new.unsubscribed_at is not null then
    update public.crm_sequence_enrollments set status = 'unsubscribed', next_send_at = null
      where contact_id = old.id and status = 'active';
  end if;
  return new;
end;
$$;
revoke execute on function public.crm_protect_unsubscribe() from public, anon, authenticated;
create trigger crm_opt_out before update of unsubscribed_at on public.crm_contacts
  for each row execute function public.crm_protect_unsubscribe();

create function public.crm_unsubscribe(p_business uuid, p_contact uuid)
returns void language sql security definer set search_path = '' as $$
  update public.crm_contacts set unsubscribed_at = now()
    where business_id = p_business and id = p_contact and unsubscribed_at is null;
$$;
revoke execute on function public.crm_unsubscribe(uuid,uuid) from public, anon, authenticated;
grant execute on function public.crm_unsubscribe(uuid,uuid) to service_role;

-- Claim just one immediately before delivery. A durable unique receipt survives
-- worker loss, including the ambiguous window after Resend accepts a message.
create function public.claim_crm_email()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item record;
  receipt uuid;
begin
  -- The worker has a 60-second lifetime. Never reissue an uncertain delivery.
  with abandoned as (
    update public.crm_email_log
      set status = 'failed', error = 'Delivery unconfirmed. Check Resend before retrying.'
      where status = 'claimed' and created_at < now() - interval '15 minutes'
      returning enrollment_id, step_position
  )
  update public.crm_sequence_enrollments e set status = 'stopped', next_send_at = null
    from abandoned a where e.id = a.enrollment_id and e.current_step = a.step_position and e.status = 'active';

  select e.id as enrollment_id, e.business_id, e.current_step, c.id as contact_id,
    c.email, c.first_name, c.company, b.name as business_name, st.subject, st.body,
    nxt.delay_days as next_delay
  into item
  from public.crm_sequence_enrollments e
  join public.crm_contacts c on c.id = e.contact_id
  join public.businesses b on b.id = e.business_id
  join public.crm_sequences s on s.id = e.sequence_id
  join public.crm_sequence_steps st on st.sequence_id = s.id and st.position = e.current_step
  left join public.crm_sequence_steps nxt on nxt.sequence_id = s.id and nxt.position = e.current_step + 1
  where e.status = 'active' and e.next_send_at <= now() and s.enabled and c.unsubscribed_at is null
    and not exists (select 1 from public.crm_email_log l
      where l.enrollment_id = e.id and l.step_position = e.current_step)
  order by e.next_send_at, e.id limit 1 for update of c, e skip locked;
  if not found then return null; end if;
  insert into public.crm_email_log(business_id, enrollment_id, step_position)
    values (item.business_id, item.enrollment_id, item.current_step)
    on conflict do nothing returning id into receipt;
  if not found then return null; end if;
  return to_jsonb(item) || jsonb_build_object('receipt', receipt);
end;
$$;
revoke execute on function public.claim_crm_email() from public, anon, authenticated;
grant execute on function public.claim_crm_email() to service_role;

create function public.finish_crm_email(p_receipt uuid, p_provider text, p_error text, p_next timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare
  entry public.crm_email_log%rowtype;
begin
  update public.crm_email_log
    set status = case when p_error is null then 'sent' else 'failed' end,
        sent_at = case when p_error is null then now() end, provider_id = p_provider, error = p_error
    where id = p_receipt and status = 'claimed' returning * into entry;
  if not found then return; end if;
  update public.crm_sequence_enrollments
    set status = case when p_error is not null then 'stopped'
                      when p_next is null then 'completed' else 'active' end,
        current_step = current_step + case when p_next is null then 0 else 1 end,
        next_send_at = p_next
    where id = entry.enrollment_id and current_step = entry.step_position and status = 'active';
end;
$$;
revoke execute on function public.finish_crm_email(uuid,text,text,timestamptz) from public, anon, authenticated;
grant execute on function public.finish_crm_email(uuid,text,text,timestamptz) to service_role;

-- Preserve job 5 validation, quotas and upsert. Queue in the same transaction.
create or replace function public.submit_lead_form(form_id uuid, payload jsonb, ip_hash text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  f public.crm_lead_forms%rowtype;
  dest public.crm_stages%rowtype;
  visitor text;
  address text;
  origin text;
  contact uuid;
  deal uuid;
  window_start timestamptz := date_bin('10 minutes', now(), timestamptz '2000-01-01 00:00:00+00');
  day_start timestamptz := date_trunc('day', now(), 'UTC');
begin
  if payload is null or jsonb_typeof(payload) <> 'object' or octet_length(payload::text) > 32768
    or ip_hash is null or ip_hash !~ '^[a-f0-9]{64}$' then
    return 'invalid';
  end if;
  visitor := regexp_replace(payload->>'name', '^\s+|\s+$', '', 'g');
  address := lower(trim(payload->>'email'));
  if exists (select 1 from jsonb_each(payload) where jsonb_typeof(value) <> 'string')
    or visitor is null or char_length(visitor) not between 1 and 100
    or address is null or char_length(address) > 254
    or address !~ '^[a-z0-9_+''%-]+(\.[a-z0-9_+''%-]+)*@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$'
    or char_length(payload->>'phone') > 40 or char_length(payload->>'company') > 200
    or char_length(payload->>'message') > 4000 then
    return 'invalid';
  end if;

  -- Serialize quota checks and form changes for this form only.
  -- The anon key is public. Require the API proof before trusting its IP hash.
  select * into f from public.crm_lead_forms where id = $1 and enabled
    and proof_digest = encode(sha256(convert_to(payload->>'proof', 'UTF8')), 'hex')
    for update;
  if not found then return 'invalid'; end if;
  select s.* into dest from public.crm_stages s
    join public.crm_pipelines p on p.id = s.pipeline_id
    where s.business_id = f.business_id and (f.pipeline_id is null or p.id = f.pipeline_id)
      and (f.stage_id is null or s.id = f.stage_id)
    order by p.sort_order, p.created_at, p.id, s.sort_order, s.created_at, s.id
    limit 1 for key share of s;
  if not found then return 'invalid'; end if;

  delete from public.crm_lead_submissions_rate r where r.form_id = f.id and r.bucket < day_start;
  if (select sum(r.hits) from public.crm_lead_submissions_rate r
      where r.form_id = f.id and r.bucket >= day_start) >= 200 then
    return 'limited';
  end if;
  insert into public.crm_lead_submissions_rate as r (form_id, bucket, ip_hash)
    values (f.id, window_start, $3)
    on conflict on constraint crm_lead_submissions_rate_pkey
    do update set hits = r.hits + 1 where r.hits < 5;
  if not found then return 'limited'; end if;

  origin := 'Lead form: ' || f.name;
  insert into public.crm_contacts as c (business_id, first_name, last_name, email, phone, company, source, tags)
    values (f.business_id, split_part(visitor, ' ', 1),
      nullif(trim(substr(visitor, length(split_part(visitor, ' ', 1)) + 1)), ''), address,
      case when f.fields @> '{"phone":true}' then nullif(trim(payload->>'phone'), '') end,
      case when f.fields @> '{"company":true}' then nullif(trim(payload->>'company'), '') end,
      origin, f.tags)
    on conflict (business_id, lower(email)) where email is not null do update set
      first_name = coalesce(c.first_name, excluded.first_name),
      last_name = coalesce(c.last_name, excluded.last_name),
      phone = coalesce(c.phone, excluded.phone),
      company = coalesce(c.company, excluded.company),
      tags = array(select distinct tag from unnest(c.tags || excluded.tags) tag order by tag)
    returning id into contact;
  insert into public.crm_deals (business_id, pipeline_id, stage_id, contact_id, title)
    values (f.business_id, dest.pipeline_id, dest.id, contact, visitor || ' lead') returning id into deal;
  insert into public.crm_activities (business_id, contact_id, deal_id, type, body)
    values (f.business_id, contact, deal, 'note', concat_ws(E'\n', origin,
      case when f.fields @> '{"message":true}' then nullif(trim(payload->>'message'), '') end));
  perform public.crm_queue_sequence(f.business_id, contact, s.id)
    from public.crm_sequences s
    where s.business_id = f.business_id and s.enabled and s.trigger_type = 'lead_form'
      and (s.form_id = f.id or s.form_id is null);
  return 'ok';
end;
$$;
revoke execute on function public.submit_lead_form(uuid,jsonb,text) from public, anon, authenticated, service_role;
grant execute on function public.submit_lead_form(uuid,jsonb,text) to anon, authenticated;
