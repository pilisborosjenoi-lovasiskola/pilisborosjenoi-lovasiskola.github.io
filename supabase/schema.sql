-- Pilisborosjenői Lovasiskola – Tanulósarok adatbázis (Supabase)
-- Futtatás: Supabase → SQL Editor → New query → beillesztés → Run.

create extension if not exists pgcrypto;

-- Oktatók (admin felhasználók)
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- Lovasok
create table if not exists public.riders (
  id uuid primary key default gen_random_uuid(),
  auth_uid uuid unique references auth.users(id) on delete set null,
  name text not null,
  grp text,
  code text not null unique,
  created_at timestamptz not null default now()
);

-- Feladatok
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('lesson','quiz','game','homework')),
  title text not null,
  body jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Kiosztások és válaszok
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  rider_id uuid not null references public.riders(id) on delete cascade,
  status text not null default 'new' check (status in ('new','done')),
  score int, total int,
  answer text,
  feedback text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (task_id, rider_id)
);
create index if not exists assignments_rider_idx on public.assignments(rider_id);

-- Segédfüggvények
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.admins where user_id = auth.uid());
$$;
create or replace function public.my_rider_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.riders where auth_uid = auth.uid() limit 1;
$$;

-- A lovas csak a saját kiosztását zárhatja le, és csak ezeket a mezőket írhatja
create or replace function public.submit_assignment(p_id uuid, p_score int, p_total int, p_answer text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.assignments
     set status = 'done', score = p_score, total = p_total,
         answer = left(p_answer, 4000), completed_at = now()
   where id = p_id and rider_id = public.my_rider_id();
  if not found then raise exception 'Nincs ilyen feladatod.'; end if;
end $$;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.my_rider_id() to authenticated;
grant execute on function public.submit_assignment(uuid,int,int,text) to authenticated;

-- Sorszintű jogosultságok (RLS)
alter table public.admins enable row level security;
alter table public.riders enable row level security;
alter table public.tasks enable row level security;
alter table public.assignments enable row level security;

drop policy if exists admins_self on public.admins;
create policy admins_self on public.admins for select to authenticated using (user_id = auth.uid());

drop policy if exists riders_admin on public.riders;
create policy riders_admin on public.riders for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists riders_self on public.riders;
create policy riders_self on public.riders for select to authenticated using (auth_uid = auth.uid());

drop policy if exists tasks_admin on public.tasks;
create policy tasks_admin on public.tasks for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists tasks_assigned on public.tasks;
create policy tasks_assigned on public.tasks for select to authenticated using (
  exists(select 1 from public.assignments a where a.task_id = tasks.id and a.rider_id = public.my_rider_id()));

drop policy if exists assignments_admin on public.assignments;
create policy assignments_admin on public.assignments for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists assignments_self on public.assignments;
create policy assignments_self on public.assignments for select to authenticated using (rider_id = public.my_rider_id());

-- A lovas a riders táblában ne lássa a kódoszlopot más módon: csak a saját sorát látja (fent).

-- Tárhely a feltöltött képeknek, PDF-eknek, videóknak (nyilvánosan olvasható, csak oktató tölthet fel)
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', true, 52428800)
on conflict (id) do update set public = true;

drop policy if exists media_admin_write on storage.objects;
create policy media_admin_write on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.is_admin());
drop policy if exists media_admin_update on storage.objects;
create policy media_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.is_admin());
drop policy if exists media_admin_delete on storage.objects;
create policy media_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.is_admin());
