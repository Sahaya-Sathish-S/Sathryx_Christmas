-- Private Christmas wishes from signed-in participants.
create table if not exists public.christmas_wishes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  wish_text text not null check (char_length(wish_text) between 3 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists christmas_wishes_created_at_idx
  on public.christmas_wishes (created_at desc);

alter table public.christmas_wishes enable row level security;
revoke all on public.christmas_wishes from anon, authenticated;
grant insert, select on public.christmas_wishes to service_role;
