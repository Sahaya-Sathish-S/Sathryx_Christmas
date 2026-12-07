-- One Crib and one quiz entry per authenticated account, plus combined ranking.
create table if not exists public.leaderboard_entries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  crib_submitted boolean not null default false,
  crib_in_progress boolean not null default false,
  crib_score integer check (crib_score between 0 and 100),
  crib_result_id uuid,
  quiz_submitted boolean not null default false,
  quiz_in_progress boolean not null default false,
  quiz_score integer check (quiz_score between 0 and 30),
  quiz_result_id uuid,
  total_score integer generated always as (
    case when crib_score is not null and quiz_score is not null
      then round((crib_score + quiz_score * 100.0 / 30) / 2)::integer else null end
  ) stored,
  updated_at timestamptz not null default now()
);

-- Backfill the first existing Crib result and final quiz attempt per person.
insert into public.leaderboard_entries(user_id, display_name, crib_submitted, crib_score, crib_result_id, updated_at)
select distinct on (user_id) user_id, display_name, true, total_score, id, created_at
from public.crib_submissions order by user_id, created_at asc
on conflict (user_id) do update set crib_submitted=true,
  crib_score=coalesce(public.leaderboard_entries.crib_score, excluded.crib_score),
  crib_result_id=coalesce(public.leaderboard_entries.crib_result_id, excluded.crib_result_id),
  display_name=excluded.display_name;

insert into public.leaderboard_entries(user_id, display_name, quiz_submitted, quiz_score, quiz_result_id, updated_at)
select distinct on (user_id) user_id, display_name, true,
  case when status='completed' then total_score else null end, id, coalesce(completed_at, started_at)
from public.quiz_attempts where status in ('completed','disqualified') order by user_id, started_at asc
on conflict (user_id) do update set quiz_submitted=true,
  quiz_score=coalesce(public.leaderboard_entries.quiz_score, excluded.quiz_score),
  quiz_result_id=coalesce(public.leaderboard_entries.quiz_result_id, excluded.quiz_result_id),
  display_name=excluded.display_name;

create index if not exists leaderboard_entries_rank_idx
  on public.leaderboard_entries(total_score desc, updated_at asc) where total_score is not null;
alter table public.leaderboard_entries enable row level security;
revoke all on public.leaderboard_entries from anon, authenticated;
grant select, insert, update on public.leaderboard_entries to service_role;

create or replace function public.claim_activity(p_user_id uuid, p_display_name text, p_activity text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare current_row public.leaderboard_entries%rowtype; in_progress_column text; submitted_column text; changed_rows integer;
begin
  if p_activity not in ('crib','quiz') then raise exception 'Unknown activity'; end if;
  insert into public.leaderboard_entries(user_id, display_name) values(p_user_id, p_display_name)
    on conflict(user_id) do nothing;
  if p_activity='crib' then in_progress_column:='crib_in_progress'; submitted_column:='crib_submitted';
  else in_progress_column:='quiz_in_progress'; submitted_column:='quiz_submitted'; end if;
  execute format('update public.leaderboard_entries set %I=true, display_name=$2, updated_at=now() where user_id=$1 and %I=false and %I=false', in_progress_column, in_progress_column, submitted_column)
    using p_user_id, p_display_name;
  get diagnostics changed_rows = row_count;
  if changed_rows > 0 then return jsonb_build_object('allowed',true); end if;
  select * into current_row from public.leaderboard_entries where user_id=p_user_id;
  if (p_activity='crib' and current_row.crib_submitted) or (p_activity='quiz' and current_row.quiz_submitted) then
    return jsonb_build_object('allowed',false,'reason','submitted');
  end if;
  return jsonb_build_object('allowed',false,'reason','in_progress');
end; $$;

create or replace function public.release_activity(p_user_id uuid, p_display_name text, p_activity text)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  if p_activity='crib' then update public.leaderboard_entries set crib_in_progress=false,updated_at=now() where user_id=p_user_id and not crib_submitted;
  elsif p_activity='quiz' then update public.leaderboard_entries set quiz_in_progress=false,updated_at=now() where user_id=p_user_id and not quiz_submitted;
  else raise exception 'Unknown activity'; end if;
  return jsonb_build_object('released',true);
end; $$;

create or replace function public.finish_activity(p_user_id uuid, p_display_name text, p_activity text, p_score integer, p_result_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  insert into public.leaderboard_entries(user_id,display_name) values(p_user_id,p_display_name) on conflict(user_id) do nothing;
  if p_activity='crib' then
    update public.leaderboard_entries set crib_submitted=true,crib_in_progress=false,crib_score=p_score,crib_result_id=p_result_id,display_name=p_display_name,updated_at=now() where user_id=p_user_id and not crib_submitted;
  elsif p_activity='quiz' then
    update public.leaderboard_entries set quiz_submitted=true,quiz_in_progress=false,quiz_score=p_score,quiz_result_id=p_result_id,display_name=p_display_name,updated_at=now() where user_id=p_user_id and not quiz_submitted;
  else raise exception 'Unknown activity'; end if;
  return jsonb_build_object('saved',true);
end; $$;
revoke all on function public.claim_activity(uuid,text,text) from public,anon,authenticated;
revoke all on function public.release_activity(uuid,text,text) from public,anon,authenticated;
revoke all on function public.finish_activity(uuid,text,text,integer,uuid) from public,anon,authenticated;
grant execute on function public.claim_activity(uuid,text,text) to service_role;
grant execute on function public.release_activity(uuid,text,text) to service_role;
grant execute on function public.finish_activity(uuid,text,text,integer,uuid) to service_role;

-- Keep the cached leaderboard flags in sync when a Crib result is removed.
create or replace function public.sync_deleted_crib_submission()
returns trigger language plpgsql security definer set search_path=public as $$
declare remaining public.crib_submissions%rowtype;
begin
  select * into remaining from public.crib_submissions
    where user_id=old.user_id order by created_at asc limit 1;
  if found then
    update public.leaderboard_entries set crib_submitted=true,crib_in_progress=false,
      crib_score=remaining.total_score,crib_result_id=remaining.id,updated_at=now()
      where user_id=old.user_id;
  else
    update public.leaderboard_entries set crib_submitted=false,crib_in_progress=false,
      crib_score=null,crib_result_id=null,updated_at=now()
      where user_id=old.user_id;
  end if;
  return old;
end; $$;
drop trigger if exists crib_submission_removed_sync on public.crib_submissions;
create trigger crib_submission_removed_sync
  after delete on public.crib_submissions
  for each row execute function public.sync_deleted_crib_submission();
