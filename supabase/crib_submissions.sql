-- Christmas Crib submission metadata and Gemini rubric scores.
-- The image is evaluated in memory and is not uploaded to external file storage.
create table if not exists public.crib_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null,
  drive_file_id text unique,
  drive_url text,
  total_score integer check (total_score between 0 and 100),
  scores jsonb not null default '{}'::jsonb,
  feedback text not null default '',
  created_at timestamptz not null default now()
);

-- Compatibility for projects that created the earlier Google Drive-backed table.
alter table public.crib_submissions
  alter column drive_file_id drop not null,
  alter column drive_url drop not null;

create index if not exists crib_submissions_created_at_idx
  on public.crib_submissions (created_at desc);

alter table public.crib_submissions enable row level security;
revoke all on public.crib_submissions from anon, authenticated;
grant select, insert on public.crib_submissions to service_role;

-- Example leaderboard query:
-- select display_name, total_score, scores, created_at
-- from public.crib_submissions
-- order by created_at desc
-- limit 50;
