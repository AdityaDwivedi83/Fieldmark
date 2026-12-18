-- Run once in your Supabase project: SQL Editor → New query → Run.
-- Every provisioned, authenticated user in this project shares one organization register.
create extension if not exists pgcrypto;

create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  reg_no text not null unique,
  engine_no text not null default '',
  chassis_no text not null default '',
  model text not null,
  borrower text not null,
  is_found boolean not null default false,
  notes text not null default '',
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.vehicles enable row level security;
grant select, insert, update, delete on public.vehicles to authenticated;

drop policy if exists "Authenticated team members can read vehicles" on public.vehicles;
drop policy if exists "Authenticated team members can add vehicles" on public.vehicles;
drop policy if exists "Authenticated team members can update vehicles" on public.vehicles;
drop policy if exists "Authenticated team members can delete vehicles" on public.vehicles;

create policy "Authenticated team members can read vehicles"
  on public.vehicles for select to authenticated using (true);
create policy "Authenticated team members can add vehicles"
  on public.vehicles for insert to authenticated with check (true);
create policy "Authenticated team members can update vehicles"
  on public.vehicles for update to authenticated using (true) with check (true);
create policy "Authenticated team members can delete vehicles"
  on public.vehicles for delete to authenticated using (true);

-- Enable live updates for team members. Supabase may already include this table.
do $$
begin
  alter publication supabase_realtime add table public.vehicles;
exception when duplicate_object then null;
end $$;
