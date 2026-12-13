-- BUILD360 initial schema (Phase 1)
-- Run with: supabase db push   (or paste into the Supabase SQL editor)

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.app_role as enum (
  'free', 'professional', 'premium', 'team_member', 'support_admin', 'platform_admin'
);

create type public.business_stage as enum (
  'exploring', 'validating', 'preparing_launch', 'recently_launched',
  'established', 'struggling', 'expanding', 'preparing_sale'
);

create type public.task_status as enum ('todo', 'in_progress', 'done', 'skipped');
create type public.task_priority as enum ('high', 'medium', 'low');
create type public.member_role as enum ('owner', 'editor', 'viewer');

-- ---------------------------------------------------------------------------
-- Profiles: one row per auth user. Role and plan are changed only by the
-- server (service role / Stripe webhooks), never by the user directly.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  role public.app_role not null default 'free',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Businesses: the profile collected during onboarding. Unknown values stay NULL
-- so the app never shows invented numbers.
-- ---------------------------------------------------------------------------
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  industry text,
  description text,
  country text,
  region text,
  city text,
  stage public.business_stage,
  legal_structure text,
  employee_count integer check (employee_count >= 0),
  products_services text,
  target_customers text,
  owner_experience text,
  available_resources text,
  currency char(3) not null default 'USD',
  startup_budget numeric(14,2) check (startup_budget >= 0),
  monthly_revenue numeric(14,2) check (monthly_revenue >= 0),
  monthly_cogs numeric(14,2) check (monthly_cogs >= 0),
  monthly_operating_expenses numeric(14,2) check (monthly_operating_expenses >= 0),
  cash_on_hand numeric(14,2),
  objectives text[] not null default '{}',
  challenges text,
  weekly_hours integer check (weekly_hours between 0 and 168),
  desired_involvement text,
  risk_tolerance text check (risk_tolerance in ('low', 'medium', 'high')),
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index businesses_owner_idx on public.businesses (owner_id);

-- Team members (Phase 2+ uses this; owners are implicit via owner_id).
create table public.business_members (
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null default 'viewer',
  created_at timestamptz not null default now(),
  primary key (business_id, user_id)
);

-- Action plan tasks.
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  title text not null,
  description text,
  framework_stage text check (framework_stage in ('B', 'U', 'I', 'L', 'D', '360')),
  status public.task_status not null default 'todo',
  priority public.task_priority not null default 'medium',
  due_date date,
  sort_order integer not null default 0,
  source text not null default 'system' check (source in ('system', 'user', 'ai')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tasks_business_idx on public.tasks (business_id, status);

-- Saved calculator runs and forecasts (inputs + deterministic results).
create table public.financial_scenarios (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  calculator text not null,
  name text not null,
  inputs jsonb not null,
  results jsonb not null,
  created_at timestamptz not null default now()
);
create index financial_scenarios_business_idx on public.financial_scenarios (business_id, created_at desc);

-- Readiness assessments history (filled in Phase 2).
create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  total_score numeric(5,2),
  evidence_completeness numeric(5,2),
  categories jsonb not null,
  blocking_gates jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index assessments_business_idx on public.assessments (business_id, created_at desc);

-- Activity feed.
create table public.activity_log (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index activity_log_business_idx on public.activity_log (business_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Helpers and triggers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger businesses_updated_at before update on public.businesses
  for each row execute function public.set_updated_at();
create trigger tasks_updated_at before update on public.tasks
  for each row execute function public.set_updated_at();

-- Create a profile automatically when someone signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'));
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- True when the current user owns or is a member of the business.
create or replace function public.can_access_business(target uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.businesses b where b.id = target and b.owner_id = (select auth.uid()))
      or exists (select 1 from public.business_members m where m.business_id = target and m.user_id = (select auth.uid()));
$$;

-- True when the current user owns the business or is an editor.
create or replace function public.can_edit_business(target uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.businesses b where b.id = target and b.owner_id = (select auth.uid()))
      or exists (select 1 from public.business_members m where m.business_id = target and m.user_id = (select auth.uid()) and m.role in ('owner', 'editor'));
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.business_members enable row level security;
alter table public.tasks enable row level security;
alter table public.financial_scenarios enable row level security;
alter table public.assessments enable row level security;
alter table public.activity_log enable row level security;

create policy "Read own profile" on public.profiles for select using (id = (select auth.uid()));
create policy "Update own profile" on public.profiles for update using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- Users may only change their name; role is server-controlled.
revoke update on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;

create policy "Read accessible businesses" on public.businesses for select using (public.can_access_business(id));
create policy "Create own businesses" on public.businesses for insert with check (owner_id = (select auth.uid()));
create policy "Edit businesses" on public.businesses for update using (public.can_edit_business(id)) with check (public.can_edit_business(id));
create policy "Owner deletes business" on public.businesses for delete using (owner_id = (select auth.uid()));

create policy "Read members" on public.business_members for select using (public.can_access_business(business_id));
create policy "Owner manages members" on public.business_members for all
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid())));

create policy "Read tasks" on public.tasks for select using (public.can_access_business(business_id));
create policy "Write tasks" on public.tasks for all using (public.can_edit_business(business_id)) with check (public.can_edit_business(business_id));

create policy "Read scenarios" on public.financial_scenarios for select using (public.can_access_business(business_id));
create policy "Write scenarios" on public.financial_scenarios for all using (public.can_edit_business(business_id)) with check (public.can_edit_business(business_id));

-- Assessments are written by the server only (service role bypasses RLS).
create policy "Read assessments" on public.assessments for select using (public.can_access_business(business_id));

create policy "Read activity" on public.activity_log for select using (public.can_access_business(business_id));
create policy "Write activity" on public.activity_log for insert with check (public.can_edit_business(business_id) and actor_id = (select auth.uid()));
