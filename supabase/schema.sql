-- Run this once in the Supabase SQL Editor for the pilot project.
-- One row per pitch session.

create table if not exists public.pitches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  business_description text not null,
  messages jsonb not null default '[]',
  verdicts jsonb,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.pitches enable row level security;

create policy "Users can view their own pitches"
  on public.pitches for select
  using (auth.uid() = user_id);

create policy "Users can insert their own pitches"
  on public.pitches for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own pitches"
  on public.pitches for update
  using (auth.uid() = user_id);

create policy "Users can delete their own pitches"
  on public.pitches for delete
  using (auth.uid() = user_id);
