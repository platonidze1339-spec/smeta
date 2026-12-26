-- Выполнить один раз в SQL Editor своего проекта Supabase.
create table if not exists public.smeta_workspace (
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 revision bigint not null default 1 check (revision>0),
 payload jsonb not null,
 updated_at timestamptz not null default now()
);
alter table public.smeta_workspace enable row level security;
revoke all on public.smeta_workspace from public, anon, authenticated;
grant select,insert,update on public.smeta_workspace to authenticated;
drop policy if exists "smeta_owner" on public.smeta_workspace;
create policy "smeta_owner" on public.smeta_workspace for all to authenticated
 using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
