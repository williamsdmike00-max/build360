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
grant select on public.workspace_records to authenticated;

create policy "Read workspace records" on public.workspace_records for select
  using (public.can_access_business(business_id));

-- Only these RPCs can write. A failed compare-and-swap returns zero rows.
create function public.save_workspace_record(
  target_business uuid, target_module text, new_data jsonb, expected_revision int
) returns table(revision int)
language plpgsql security definer set search_path = '' as $$
begin
  if public.can_edit_business(target_business) is not true then
    raise insufficient_privilege;
  end if;

  if expected_revision = 0 then
    return query
      insert into public.workspace_records as r (business_id, module, data)
      values (target_business, target_module, new_data)
      on conflict (business_id, module) do nothing
      returning r.revision;
  else
    return query
      update public.workspace_records as r
      set data = new_data, revision = expected_revision + 1
      where r.business_id = target_business and r.module = target_module
        and r.revision = expected_revision
      returning r.revision;
  end if;
end;
$$;
revoke execute on function public.save_workspace_record(uuid, text, jsonb, int) from public, anon;
grant execute on function public.save_workspace_record(uuid, text, jsonb, int) to authenticated;

-- draft is the TypeScript snapshotFields payload. Its categories are the raw draft.
create function public.save_assessment(
  target_business uuid, draft jsonb, expected_revision int, take_snapshot boolean
) returns table(revision int)
language plpgsql security definer set search_path = '' as $$
begin
  if public.can_edit_business(target_business) is not true then
    raise insufficient_privilege;
  end if;

  select saved.revision into revision
  from public.save_workspace_record(
    target_business, 'assessment', draft -> 'categories', expected_revision
  ) as saved;
  if not found then
    return;
  end if;

  if take_snapshot then
    insert into public.assessments (
      business_id, total_score, evidence_completeness, categories, blocking_gates
    ) values (
      target_business, (draft ->> 'total_score')::numeric,
      (draft ->> 'evidence_completeness')::numeric, draft -> 'categories', draft -> 'blocking_gates'
    );
  end if;
  return next;
end;
$$;
revoke execute on function public.save_assessment(uuid, jsonb, int, boolean) from public, anon;
grant execute on function public.save_assessment(uuid, jsonb, int, boolean) to authenticated;
