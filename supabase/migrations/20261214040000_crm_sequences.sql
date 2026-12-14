alter table public.crm_contacts add column unsubscribed_at timestamptz;
alter table public.crm_lead_forms add unique (id, business_id);

create table public.crm_sequences (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (length(trim(name)) > 0 and length(name) <= 100),
  created_at timestamptz not null default clock_timestamp(),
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
  email_normalized text not null,
  current_step integer not null default 1 check (current_step >= 0),
  next_send_at timestamptz,
  status text not null default 'active' check (status in ('pending_confirmation','active','completed','stopped','unsubscribed')),
  check (case status
    when 'active' then current_step > 0 and next_send_at is not null
    when 'pending_confirmation' then current_step = 0
    else next_send_at is null end),
  foreign key (contact_id, business_id) references public.crm_contacts(id, business_id) on delete cascade,
  foreign key (sequence_id, business_id) references public.crm_sequences(id, business_id) on delete cascade,
  unique (contact_id, sequence_id),
  unique (id, business_id)
);
create index crm_sequence_due on public.crm_sequence_enrollments(next_send_at) where next_send_at is not null;
create index crm_enrolled_email on public.crm_sequence_enrollments(business_id, email_normalized);

create table public.crm_email_log (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  enrollment_id uuid not null,
  step_position integer not null,
  attempts integer not null default 1 check (attempts between 1 and 5),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  provider_id text,
  status text not null default 'claimed' check (status in ('claimed','sent','failed','review','retry')),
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
grant insert (business_id, name, enabled, trigger_type, form_id, id), update (name, enabled, trigger_type, form_id) on public.crm_sequences to authenticated;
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

create table public.crm_email_suppressions (
  business_id uuid not null references public.businesses(id) on delete cascade,
  email_normalized text not null check (email_normalized = lower(trim(email_normalized))),
  created_at timestamptz not null default now(),
  reason text not null,
  primary key (business_id, email_normalized)
);
alter table public.crm_email_suppressions enable row level security;
revoke all on public.crm_email_suppressions from public, anon, authenticated;
grant select on public.crm_email_suppressions to authenticated;
create policy "Read suppressions" on public.crm_email_suppressions for select to authenticated
  using (public.can_access_business(business_id));

-- Service-only counters survive deletion of contacts and their delivery receipts.
create table public.crm_confirmation_limits (
  business_id uuid not null references public.businesses(id) on delete cascade,
  email_normalized text not null,
  reserved_at timestamptz not null,
  primary key (business_id, email_normalized)
);
create table public.crm_dispatch_usage (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  last_claim timestamptz not null,
  attempts integer not null
);
alter table public.crm_confirmation_limits enable row level security;
alter table public.crm_dispatch_usage enable row level security;
revoke all on public.crm_confirmation_limits, public.crm_dispatch_usage from public, anon, authenticated;

create function public.crm_queue_sequence(p_business uuid, p_contact uuid, p_sequence uuid, p_auto boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  address text;
begin
  select lower(trim(email)) into address from public.crm_contacts
    where id = p_contact and business_id = p_business and unsubscribed_at is null
      and nullif(trim(email), '') is not null for update;
  if not found then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_business::text || address, 0));
  if exists (select from public.crm_email_suppressions
             where business_id = p_business and email_normalized = address) then return false; end if;
  if p_auto and (
    exists (select from public.crm_confirmation_limits where business_id = p_business
            and email_normalized = address and reserved_at > now() - interval '168 hours')
    or exists (select from public.crm_sequence_enrollments where business_id = p_business
               and email_normalized = address and status = 'pending_confirmation' and next_send_at is not null)
  ) then return false; end if;

  insert into public.crm_sequence_enrollments
    (business_id, contact_id, sequence_id, email_normalized, status, current_step, next_send_at)
    select s.business_id, p_contact, s.id, address,
      case when p_auto then 'pending_confirmation' else 'active' end,
      case when p_auto then 0 else 1 end,
      case when p_auto then now() else now() + st.delay_days * interval '24 hours' end
    from public.crm_sequences s join public.crm_sequence_steps st on st.sequence_id = s.id
    where s.business_id = p_business and s.id = p_sequence and s.enabled and st.position = 1
    on conflict (contact_id, sequence_id) do nothing;
  return found;
end;
$$;
revoke execute on function public.crm_queue_sequence(uuid,uuid,uuid,boolean) from public, anon, authenticated, service_role;

create function public.crm_queue_form_confirmation()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  chosen uuid;
begin
  select id into chosen from public.crm_sequences
    where business_id = new.business_id and enabled and trigger_type = 'lead_form'
      and (form_id = new.form_id or form_id is null)
    order by created_at desc, id desc limit 1;
  if found then perform public.crm_queue_sequence(new.business_id, new.contact_id, chosen, true); end if;
  return new;
end;
$$;
revoke execute on function public.crm_queue_form_confirmation() from public, anon, authenticated;
create trigger crm_form_confirmation after insert on public.crm_lead_submissions
  for each row execute function public.crm_queue_form_confirmation();

create function public.enroll_crm_contact(p_business uuid, p_contact uuid, p_sequence uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_edit_business(p_business) then return false; end if;
  return public.crm_queue_sequence(p_business, p_contact, p_sequence, false);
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
  end if;
  if new.unsubscribed_at is not null then
    update public.crm_sequence_enrollments set status = 'unsubscribed', next_send_at = null
      where contact_id = old.id and status in ('active','pending_confirmation');
  elsif lower(trim(old.email)) is distinct from lower(trim(new.email)) then
    -- Consent and any outstanding confirmation apply only to the original address.
    update public.crm_sequence_enrollments set status = 'stopped', next_send_at = null
      where contact_id = old.id and status in ('active','pending_confirmation');
  end if;
  return new;
end;
$$;
revoke execute on function public.crm_protect_unsubscribe() from public, anon, authenticated;
create trigger crm_opt_out before update of unsubscribed_at, email on public.crm_contacts
  for each row execute function public.crm_protect_unsubscribe();

create function public.crm_unsubscribe(p_business uuid, p_email text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  address text := lower(trim(p_email));
begin
  update public.crm_contacts set unsubscribed_at = now()
    where business_id = p_business and lower(trim(email)) = address and unsubscribed_at is null;
  perform pg_advisory_xact_lock(hashtextextended(p_business::text || address, 0));
  insert into public.crm_email_suppressions(business_id, email_normalized, reason)
    values (p_business, address, 'unsubscribe') on conflict do nothing;
  update public.crm_sequence_enrollments set status = 'unsubscribed', next_send_at = null
    where business_id = p_business and email_normalized = address and status in ('active','pending_confirmation');
end;
$$;
revoke execute on function public.crm_unsubscribe(uuid,text) from public, anon, authenticated;
grant execute on function public.crm_unsubscribe(uuid,text) to service_role;

create function public.crm_confirm(p_business uuid, p_email text, p_enrollment uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.crm_sequence_enrollments e
    set status = 'active', current_step = 1, next_send_at = now() + st.delay_days * interval '24 hours'
    from public.crm_sequence_steps st, public.crm_contacts c
    where e.id = p_enrollment and e.business_id = p_business and e.email_normalized = p_email
      and e.status = 'pending_confirmation' and st.sequence_id = e.sequence_id and st.position = 1
      and c.id = e.contact_id and lower(trim(c.email)) = p_email and c.unsubscribed_at is null
      and not exists (select from public.crm_email_suppressions
                      where business_id = p_business and email_normalized = p_email);
  return found;
end;
$$;
revoke execute on function public.crm_confirm(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.crm_confirm(uuid,text,uuid) to service_role;

-- One claim per transaction, immediately before fetch. Least recently served
-- business goes first, including across cron runs with more than 100 tenants.
create function public.claim_crm_email(p_cap integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item record;
  receipt uuid;
  attempt integer;
  today timestamptz := date_trunc('day', now(), 'UTC');
begin
  -- Serialize selection and budget reservations only, never network calls.
  perform pg_advisory_xact_lock(360, 1404);
  delete from public.crm_lead_submissions where created_at < now() - interval '24 hours';
  with abandoned as (
    update public.crm_email_log
      set status = 'review', error = 'Delivery unconfirmed. Check Resend before retrying.'
      where status = 'claimed' and created_at < now() - interval '15 minutes'
      returning enrollment_id, step_position
  )
  update public.crm_sequence_enrollments e set status = 'stopped', next_send_at = null
    from abandoned a where e.id = a.enrollment_id and e.current_step = a.step_position
      and e.status in ('active','pending_confirmation');

  select e.id as enrollment_id, e.business_id, e.current_step, e.email_normalized as email,
    c.first_name, c.company, b.name as business_name, st.subject, st.body, nxt.delay_days as next_delay
  into item
  from public.crm_sequence_enrollments e
  join public.crm_contacts c on c.id = e.contact_id
  join public.businesses b on b.id = e.business_id
  join public.crm_sequences s on s.id = e.sequence_id
  join public.crm_sequence_steps st on st.sequence_id = s.id and st.position = greatest(1,e.current_step)
  left join public.crm_sequence_steps nxt on nxt.sequence_id = s.id and nxt.position = e.current_step + 1
  left join public.crm_dispatch_usage u on u.business_id = e.business_id
  left join public.crm_email_log l on l.enrollment_id = e.id and l.step_position = e.current_step
  where e.status in ('pending_confirmation','active') and e.next_send_at <= now() and s.enabled and c.unsubscribed_at is null
    and lower(trim(c.email)) = e.email_normalized
    and not exists (select from public.crm_email_suppressions x
                    where x.business_id = e.business_id and x.email_normalized = e.email_normalized)
    and (l.id is null or l.status = 'retry')
    and p_cap > 0 and (u.last_claim is null or u.last_claim < today or u.attempts < p_cap)
  order by u.last_claim nulls first, e.next_send_at, e.id limit 1 for update of c, e skip locked;
  if not found then return null; end if;

  insert into public.crm_dispatch_usage as u (business_id, last_claim, attempts)
    values (item.business_id, clock_timestamp(), 1)
    on conflict (business_id) do update set last_claim = excluded.last_claim,
      attempts = case when u.last_claim < today then 1 else u.attempts + 1 end;

  if item.current_step = 0 then
    insert into public.crm_confirmation_limits(business_id, email_normalized, reserved_at)
      values (item.business_id, item.email, clock_timestamp())
      on conflict (business_id, email_normalized) do update set reserved_at = excluded.reserved_at;
  end if;
  -- Reuse the receipt (and therefore the provider idempotency key) on retry.
  insert into public.crm_email_log as log (business_id, enrollment_id, step_position)
    values (item.business_id, item.enrollment_id, item.current_step)
    on conflict (enrollment_id, step_position) do update
      set status = 'claimed', attempts = log.attempts + 1, created_at = now(), error = null
      where log.status = 'retry' and log.attempts < 5
    returning id, attempts into receipt, attempt;
  if not found then return null; end if;
  return to_jsonb(item) || jsonb_build_object('receipt', receipt, 'attempt', attempt);
end;
$$;
revoke execute on function public.claim_crm_email(integer) from public, anon, authenticated;
grant execute on function public.claim_crm_email(integer) to service_role;

create function public.finish_crm_email(p_receipt uuid, p_provider text, p_error text, p_next timestamptz, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  entry public.crm_email_log%rowtype;
begin
  update public.crm_email_log
    set status = p_status, sent_at = case when p_status = 'sent' then now() end,
        provider_id = p_provider, error = p_error
    where id = p_receipt and status = 'claimed' returning * into entry;
  if not found then return; end if;

  update public.crm_sequence_enrollments
    set status = case when p_status = 'retry' then status
                      when p_status <> 'sent' then 'stopped'
                      when entry.step_position = 0 then 'pending_confirmation'
                      when p_next is null then 'completed' else 'active' end,
        current_step = current_step + case when p_status = 'sent' and p_next is not null then 1 else 0 end,
        next_send_at = case when p_status = 'retry' then now() + interval '5 minutes' * (2 ^ (entry.attempts - 1))
                            else p_next end
    where id = entry.enrollment_id and current_step = entry.step_position
      and status in ('active','pending_confirmation');
end;
$$;
revoke execute on function public.finish_crm_email(uuid,text,text,timestamptz,text) from public, anon, authenticated;
grant execute on function public.finish_crm_email(uuid,text,text,timestamptz,text) to service_role;
