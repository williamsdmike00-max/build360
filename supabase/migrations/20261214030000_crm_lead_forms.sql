create table public.crm_lead_forms (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 89 and char_length(name) <= 89),
  enabled boolean not null default true,
  proof_digest text not null check (proof_digest ~ '^[a-f0-9]{64}$'),
  pipeline_id uuid,
  stage_id uuid,
  fields jsonb not null default '{"phone":true,"company":false,"message":true}'
    check (jsonb_typeof(fields) = 'object'
      and fields - array['phone','company','message'] = '{}'::jsonb
      and jsonb_typeof(fields->'phone') = 'boolean'
      and jsonb_typeof(fields->'company') = 'boolean'
      and jsonb_typeof(fields->'message') = 'boolean'),
  success_message text not null default 'Thanks! We received your message.'
    check (char_length(success_message) between 1 and 500),
  tags text[] not null default '{}' check (cardinality(tags) <= 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (pipeline_id, business_id) references public.crm_pipelines(id, business_id),
  foreign key (stage_id, business_id) references public.crm_stages(id, business_id),
  foreign key (stage_id, pipeline_id) references public.crm_stages(id, pipeline_id)
);
create index crm_lead_forms_business_idx on public.crm_lead_forms(business_id);
create trigger crm_lead_forms_updated_at before update on public.crm_lead_forms
  for each row execute function public.set_updated_at();

alter table public.crm_lead_forms enable row level security;
revoke all on public.crm_lead_forms from public, anon, authenticated;
grant select, insert, update, delete on public.crm_lead_forms to authenticated;
create policy "Read lead forms" on public.crm_lead_forms for select to authenticated
  using (public.can_access_business(business_id));
create policy "Write lead forms" on public.crm_lead_forms for all to authenticated
  using (public.can_edit_business(business_id)) with check (public.can_edit_business(business_id));

-- Only enabled, individually addressed forms have public presentation data.
create function public.get_lead_form(form_id uuid)
returns table(name text, fields jsonb, success_message text)
language sql stable security definer set search_path = '' as $$
  select f.name, f.fields, f.success_message from public.crm_lead_forms f
  where f.id = form_id and f.enabled;
$$;
revoke execute on function public.get_lead_form(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_lead_form(uuid) to anon, authenticated;

-- Each row counts accepted submissions in a ten-minute UTC bucket.
create table public.crm_lead_submissions_rate (
  form_id uuid not null references public.crm_lead_forms(id) on delete cascade,
  bucket timestamptz not null,
  ip_hash text not null,
  hits integer not null default 1,
  primary key(form_id, bucket, ip_hash)
);
alter table public.crm_lead_submissions_rate enable row level security;
revoke all on public.crm_lead_submissions_rate from public, anon, authenticated;

-- Accepted IDs double as the transactional event for form-triggered sequences.
create table public.crm_lead_submissions (
  form_id uuid not null references public.crm_lead_forms(id) on delete cascade,
  submission_id uuid not null,
  business_id uuid not null references public.businesses(id) on delete cascade,
  contact_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (form_id, submission_id)
);
create index crm_submission_expiry on public.crm_lead_submissions(created_at);
alter table public.crm_lead_submissions enable row level security;
revoke all on public.crm_lead_submissions from public, anon, authenticated;

create function public.submit_lead_form(form_id uuid, payload jsonb, ip_hash text, submission_id uuid)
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
  if submission_id is null or payload is null or jsonb_typeof(payload) <> 'object' or octet_length(payload::text) > 32768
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
  delete from public.crm_lead_submissions where created_at < now() - interval '24 hours';
  if exists (select from public.crm_lead_submissions r
             where r.form_id = f.id and r.submission_id = $4) then
    return 'ok';
  end if;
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
  insert into public.crm_lead_submissions(form_id, submission_id, business_id, contact_id)
    values (f.id, $4, f.business_id, contact);
  return 'ok';
end;
$$;
revoke execute on function public.submit_lead_form(uuid,jsonb,text,uuid) from public, anon, authenticated, service_role;
grant execute on function public.submit_lead_form(uuid,jsonb,text,uuid) to anon, authenticated;
