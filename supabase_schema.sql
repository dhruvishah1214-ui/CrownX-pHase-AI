create table if not exists public.portal_state (
  id text primary key,
  sessions jsonb not null default '[]'::jsonb,
  requirements jsonb not null default '[]'::jsonb,
  departments jsonb not null default '[]'::jsonb,
  unavailable jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.portal_state enable row level security;

drop policy if exists "Allow portal read" on public.portal_state;
create policy "Allow portal read" on public.portal_state
  for select using (true);

drop policy if exists "Allow portal upsert" on public.portal_state;
create policy "Allow portal upsert" on public.portal_state
  for insert with check (true);

drop policy if exists "Allow portal update" on public.portal_state;
create policy "Allow portal update" on public.portal_state
  for update using (true);

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'portal_state'
  ) then
    alter publication supabase_realtime add table public.portal_state;
  end if;
end $$;
