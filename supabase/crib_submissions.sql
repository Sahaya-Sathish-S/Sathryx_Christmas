-- Christmas Crib submission metadata and Gemini rubric scores.
-- Image files themselves are stored in Google Drive, not in this table.
create table if not exists public.crib_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null,
  drive_file_id text not null unique,
  drive_url text not null,
  total_score integer check (total_score between 0 and 100),
  scores jsonb not null default '{}'::jsonb,
  feedback text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists crib_submissions_created_at_idx
  on public.crib_submissions (created_at desc);

alter table public.crib_submissions enable row level security;

-- The Flask server checks the site's Supabase Auth session before each request
-- and uses SUPABASE_SECRET_KEY only on the server to access this table.
revoke all on public.crib_submissions from anon, authenticated;
grant select, insert on public.crib_submissions to service_role;

-- Example leaderboard query:
-- select display_name, total_score, scores, drive_url, created_at
-- from public.crib_submissions
-- order by created_at desc
-- limit 50;
