-- Starstruck private, account-scoped chart storage.
-- Apply to the intended Supabase project before enabling registration.
create table if not exists public.birth_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  profile jsonb not null,
  updated_at timestamptz not null default now(),
  constraint birth_profile_valid_object check (
    jsonb_typeof(profile) = 'object'
    and profile ? 'chart'
    and profile ? 'birthInput'
    and profile ? 'place'
    and octet_length(profile::text) <= 65536
  )
);
alter table public.birth_profiles enable row level security;
revoke all on table public.birth_profiles from anon, public, authenticated;
grant select, insert, update, delete on table public.birth_profiles to authenticated;

create policy "read own birth chart" on public.birth_profiles
for select to authenticated using ((select auth.uid()) = user_id);
create policy "insert own birth chart" on public.birth_profiles
for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own birth chart" on public.birth_profiles
for update to authenticated using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
create policy "delete own birth chart" on public.birth_profiles
for delete to authenticated using ((select auth.uid()) = user_id);
