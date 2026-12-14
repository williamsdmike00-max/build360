-- BUILD360 CRM (contacts, pipelines, deals, activity) — the built-in
-- replacement for an external CRM such as GoHighLevel.
-- Every row carries business_id, and child rows reference their parent with
-- composite (id, business_id) keys so a row can never point at another
-- business's data, even though RLS only checks business_id.

create type public.crm_contact_status as enum ('lead', 'customer', 'inactive');
create type public.crm_stage_kind as enum ('open', 'won', 'lost');
create type public.crm_activity_type as enum ('note', 'call', 'email', 'meeting', 'system');

-- ---------------------------------------------------------------------------
-- Contacts
-- ---------------------------------------------------------------------------
create table public.crm_contacts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  first_name text check (char_length(first_name) <= 100),
  last_name text check (char_length(last_name) <= 100),
  email text check (char_length(email) <= 254),
  phone text check (char_length(phone) <= 40),
  company text check (char_length(company) <= 200),
  source text check (char_length(source) <= 100),
  status public.crm_contact_status not null default 'lead',
  tags text[] not null default '{}',
  last_activity_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint crm_contacts_has_identity check (
    coalesce(nullif(trim(first_name), ''), nullif(trim(last_name), ''), nullif(trim(email), ''), nullif(trim(phone), ''), nullif(trim(company), '')) is not null
  ),
  unique (id, business_id)
);
create index crm_contacts_business_idx on public.crm_contacts (business_id, last_activity_at desc);
create unique index crm_contacts_email_uniq on public.crm_contacts (business_id, lower(email)) where email is not null;
create index crm_contacts_tags_idx on public.crm_contacts using gin (tags);

-- ---------------------------------------------------------------------------
-- Pipelines and stages
-- ---------------------------------------------------------------------------
create table public.crm_pipelines (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (id, business_id)
);
create index crm_pipelines_business_idx on public.crm_pipelines (business_id, sort_order);

create table public.crm_stages (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  pipeline_id uuid not null,
  name text not null check (char_length(name) between 1 and 60),
  kind public.crm_stage_kind not null default 'open',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  foreign key (pipeline_id, business_id) references public.crm_pipelines (id, business_id) on delete cascade,
  unique (id, business_id),
  unique (id, pipeline_id)
);
create index crm_stages_pipeline_idx on public.crm_stages (pipeline_id, sort_order);

-- ---------------------------------------------------------------------------
-- Deals (opportunities)
-- ---------------------------------------------------------------------------
create table public.crm_deals (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  pipeline_id uuid not null,
  stage_id uuid not null,
  contact_id uuid,
  title text not null check (char_length(title) between 1 and 200),
  value numeric(14,2) check (value >= 0),
  expected_close date,
  sort_order double precision not null default 0,
  closed_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (pipeline_id, business_id) references public.crm_pipelines (id, business_id) on delete cascade,
  foreign key (stage_id, business_id) references public.crm_stages (id, business_id),
  foreign key (stage_id, pipeline_id) references public.crm_stages (id, pipeline_id),
  foreign key (contact_id, business_id) references public.crm_contacts (id, business_id) on delete set null (contact_id),
  unique (id, business_id)
);
create index crm_deals_board_idx on public.crm_deals (pipeline_id, stage_id, sort_order);
create index crm_deals_contact_idx on public.crm_deals (contact_id);

-- ---------------------------------------------------------------------------
-- Activity timeline (notes, calls, emails, meetings, automatic events)
-- ---------------------------------------------------------------------------
create table public.crm_activities (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  contact_id uuid,
  deal_id uuid,
  type public.crm_activity_type not null default 'note',
  body text not null check (char_length(body) between 1 and 5000),
  actor_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (contact_id, business_id) references public.crm_contacts (id, business_id) on delete cascade,
  foreign key (deal_id, business_id) references public.crm_deals (id, business_id) on delete cascade,
  check (contact_id is not null or deal_id is not null)
);
create index crm_activities_contact_idx on public.crm_activities (contact_id, created_at desc);
create index crm_activities_deal_idx on public.crm_activities (deal_id, created_at desc);

-- Follow-up tasks reuse the existing tasks table.
alter table public.tasks add column contact_id uuid;
alter table public.tasks add column deal_id uuid;
alter table public.tasks add constraint tasks_contact_fk
  foreign key (contact_id, business_id) references public.crm_contacts (id, business_id) on delete cascade;
alter table public.tasks add constraint tasks_deal_fk
  foreign key (deal_id, business_id) references public.crm_deals (id, business_id) on delete cascade;
create index tasks_contact_idx on public.tasks (contact_id) where contact_id is not null;
create index tasks_followup_idx on public.tasks (business_id, due_date) where contact_id is not null or deal_id is not null;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create trigger crm_contacts_updated_at before update on public.crm_contacts
  for each row execute function public.set_updated_at();
create trigger crm_deals_updated_at before update on public.crm_deals
  for each row execute function public.set_updated_at();

-- Keep closed_at in step with the stage kind.
create or replace function public.crm_deal_closed_at()
returns trigger language plpgsql set search_path = '' as $$
declare k public.crm_stage_kind;
begin
  select kind into k from public.crm_stages where id = new.stage_id;
  if k = 'open' then
    new.closed_at = null;
  elsif tg_op = 'INSERT' then
    new.closed_at = coalesce(new.closed_at, now());
  elsif old.stage_id is distinct from new.stage_id then
    new.closed_at = now();
  end if;
  return new;
end;
$$;
create trigger crm_deals_closed_at before insert or update of stage_id on public.crm_deals
  for each row execute function public.crm_deal_closed_at();

-- New activity bumps the contact's last_activity_at.
create or replace function public.crm_touch_contact()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.contact_id is not null then
    update public.crm_contacts set last_activity_at = new.created_at where id = new.contact_id;
  end if;
  return new;
end;
$$;
create trigger crm_activities_touch after insert on public.crm_activities
  for each row execute function public.crm_touch_contact();

-- Every business gets a starter sales pipeline.
create or replace function public.crm_create_default_pipeline(target uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare p uuid;
begin
  if exists (select 1 from public.crm_pipelines where business_id = target) then return; end if;
  insert into public.crm_pipelines (business_id, name) values (target, 'Sales pipeline') returning id into p;
  insert into public.crm_stages (business_id, pipeline_id, name, kind, sort_order) values
    (target, p, 'New lead', 'open', 0),
    (target, p, 'Contacted', 'open', 1),
    (target, p, 'Qualified', 'open', 2),
    (target, p, 'Proposal sent', 'open', 3),
    (target, p, 'Won', 'won', 4),
    (target, p, 'Lost', 'lost', 5);
end;
$$;
revoke execute on function public.crm_create_default_pipeline(uuid) from public, anon, authenticated;

create or replace function public.crm_business_created()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.crm_create_default_pipeline(new.id);
  return new;
end;
$$;
create trigger businesses_default_pipeline after insert on public.businesses
  for each row execute function public.crm_business_created();

-- Backfill existing businesses.
do $$ begin perform public.crm_create_default_pipeline(id) from public.businesses; end $$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.crm_contacts enable row level security;
alter table public.crm_pipelines enable row level security;
alter table public.crm_stages enable row level security;
alter table public.crm_deals enable row level security;
alter table public.crm_activities enable row level security;

create policy "Read contacts" on public.crm_contacts for select using (public.can_access_business(business_id));
create policy "Write contacts" on public.crm_contacts for all using (public.can_edit_business(business_id)) with check (public.can_edit_business(business_id));

create policy "Read pipelines" on public.crm_pipelines for select using (public.can_access_business(business_id));
create policy "Write pipelines" on public.crm_pipelines for all using (public.can_edit_business(business_id)) with check (public.can_edit_business(business_id));

create policy "Read stages" on public.crm_stages for select using (public.can_access_business(business_id));
create policy "Write stages" on public.crm_stages for all using (public.can_edit_business(business_id)) with check (public.can_edit_business(business_id));

create policy "Read deals" on public.crm_deals for select using (public.can_access_business(business_id));
create policy "Write deals" on public.crm_deals for all using (public.can_edit_business(business_id)) with check (public.can_edit_business(business_id));

create policy "Read activities" on public.crm_activities for select using (public.can_access_business(business_id));
create policy "Add activities" on public.crm_activities for insert
  with check (public.can_edit_business(business_id) and actor_id = (select auth.uid()));
create policy "Delete own notes" on public.crm_activities for delete
  using (public.can_edit_business(business_id) and actor_id = (select auth.uid()));
