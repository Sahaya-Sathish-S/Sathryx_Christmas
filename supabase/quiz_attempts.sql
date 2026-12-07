-- Christmas quiz attempts, answer review, and browser focus warnings.
create table if not exists public.quiz_attempts (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null,
  language text not null default 'en' check (language in ('en', 'ta')),
  status text not null default 'in_progress' check (status in ('in_progress', 'completed', 'disqualified')),
  warning_count integer not null default 0 check (warning_count >= 0),
  next_question integer not null default 0 check (next_question between 0 and 15),
  total_score integer check (total_score between 0 and 30),
  max_score integer check (max_score between 0 and 30),
  correct_count integer check (correct_count between 0 and 15),
  wrong_count integer check (wrong_count between 0 and 15),
  answers jsonb not null default '[]'::jsonb,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists quiz_attempts_user_status_idx
  on public.quiz_attempts (user_id, status, started_at desc);
create index if not exists quiz_attempts_score_idx
  on public.quiz_attempts (total_score desc, completed_at desc)
  where status = 'completed';

alter table public.quiz_attempts enable row level security;
revoke all on public.quiz_attempts from anon, authenticated;
grant select, insert, update on public.quiz_attempts to service_role;

-- Answers store question number, selected option index, correct option index,
-- correctness and points earned. Questions are numbered 1-15.
-- select display_name, language, total_score, correct_count, wrong_count,
--        warning_count, status, answers, completed_at
-- from public.quiz_attempts
-- order by started_at desc;
