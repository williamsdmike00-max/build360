-- One current draft per business and module. History and tasks stay in
-- public.assessments and public.tasks respectively.
create table public.workspace_records (
  business_id uuid not null references public.businesses (id) on delete cascade,
  module text not null check (module ~ '^[a-z0-9-]{1,40}$'),
  data jsonb not null check (
    jsonb_typeof(data) = 'object' and octet_length(data::text) <= 1000000
  ),
  revision integer not null default 1 check (revision > 0),
  updated_by uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (business_id, module)
);

create trigger workspace_records_updated_at before update on public.workspace_records
  for each row execute function public.set_updated_at();

-- Stamp edits without interfering with ON DELETE SET NULL on updated_by.
create function public.workspace_record_editor()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_by = auth.uid();
  return new;
end;
$$;
revoke execute on function public.workspace_record_editor() from public, anon, authenticated;
create trigger workspace_records_editor before update of data, revision on public.workspace_records
  for each row execute function public.workspace_record_editor();

alter table public.workspace_records enable row level security;

revoke all on public.workspace_records from public, anon, authenticated;
grant select, delete, insert (business_id, module, data), update (data, revision)
  on public.workspace_records to authenticated;

create policy "Read workspace records" on public.workspace_records for select
  using (public.can_access_business(business_id));
create policy "Write workspace records" on public.workspace_records for all
  using (public.can_edit_business(business_id))
  with check (public.can_edit_business(business_id));
