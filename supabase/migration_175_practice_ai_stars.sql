-- =============================================================================================
-- migration_175: Practice AI checking with daily stars (29 Dec 2026)
-- Jasur's rule: 6 stars a day for each student; Writing Task 1 = 1 star, Task 2 = 1 star,
-- each Speaking part = 1 star. The day resets at midnight Tashkent time (UTC+5).
-- These "AI stars" are separate from the Foundation course stars (fcourse_points).
-- The Edge Function practice-ai-check takes a star (practice_ai_take) BEFORE marking and gives
-- it back (practice_ai_refund) if marking fails. Students can only read; all writes go through
-- the service role inside the function.
-- =============================================================================================

create table if not exists public.practice_ai_checks (
  id          bigint generated always as identity primary key,
  student_id  uuid not null references auth.users(id) on delete cascade,
  day         date not null,                       -- Tashkent day the star belongs to
  kind        text not null check (kind in ('task1', 'task2', 'speaking')),
  part        smallint check (part between 1 and 3),
  source      text,                                -- page id, e.g. practice/writing/task2/test-07
  status      text not null default 'marking' check (status in ('marking', 'done', 'refunded')),
  band        numeric(3,1),
  result      jsonb,
  created_at  timestamptz not null default now(),
  done_at     timestamptz
);
create index if not exists practice_ai_checks_student_day on public.practice_ai_checks(student_id, day);

alter table public.practice_ai_checks enable row level security;
drop policy if exists pac_read on public.practice_ai_checks;
create policy pac_read on public.practice_ai_checks for select using (student_id = auth.uid() or is_teacher());
revoke insert, update, delete on public.practice_ai_checks from anon, authenticated;

create or replace function public.practice_ai_day() returns date
language sql stable set search_path = public as $$ select (now() at time zone 'Asia/Tashkent')::date $$;

-- Stars left today for the signed-in student.
create or replace function public.practice_stars_today()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); used int;
begin
  if me is null then raise exception 'sign in first'; end if;
  select count(*) into used from practice_ai_checks where student_id = me and day = practice_ai_day() and status <> 'refunded';
  return jsonb_build_object('limit', 6, 'used', used, 'left', greatest(0, 6 - used),
    'resets_at', ((practice_ai_day() + 1)::timestamp at time zone 'Asia/Tashkent'));
end $$;
revoke all on function public.practice_stars_today() from public, anon;
grant execute on function public.practice_stars_today() to authenticated;

-- Service role only: take one star. Returns the new check id, or null when no stars are left.
create or replace function public.practice_ai_take(p_student uuid, p_kind text, p_part smallint, p_source text)
returns bigint language plpgsql security definer set search_path = public as $$
declare used int; new_id bigint;
begin
  perform pg_advisory_xact_lock(hashtext('practice_ai:' || p_student::text));
  select count(*) into used from practice_ai_checks where student_id = p_student and day = practice_ai_day() and status <> 'refunded';
  if used >= 6 then return null; end if;
  insert into practice_ai_checks(student_id, day, kind, part, source)
    values (p_student, practice_ai_day(), p_kind, case when p_kind = 'speaking' then p_part end, left(p_source, 200))
    returning id into new_id;
  return new_id;
end $$;

create or replace function public.practice_ai_finish(p_id bigint, p_band numeric, p_result jsonb)
returns void language sql security definer set search_path = public as $$
  update practice_ai_checks set status = 'done', band = p_band, result = p_result, done_at = now() where id = p_id and status = 'marking';
$$;

create or replace function public.practice_ai_refund(p_id bigint)
returns void language sql security definer set search_path = public as $$
  update practice_ai_checks set status = 'refunded', done_at = now() where id = p_id and status = 'marking';
$$;

revoke all on function public.practice_ai_take(uuid, text, smallint, text) from public, anon, authenticated;
revoke all on function public.practice_ai_finish(bigint, numeric, jsonb) from public, anon, authenticated;
revoke all on function public.practice_ai_refund(bigint) from public, anon, authenticated;
grant execute on function public.practice_ai_take(uuid, text, smallint, text) to service_role;
grant execute on function public.practice_ai_finish(bigint, numeric, jsonb) to service_role;
grant execute on function public.practice_ai_refund(bigint) to service_role;
