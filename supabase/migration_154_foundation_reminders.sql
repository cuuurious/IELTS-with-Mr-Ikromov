-- Foundation course: Telegram reminders (2026-12-20). Run AFTER 152 and 153. Safe to run twice.
-- The Telegram bot webhook and the reminder job are Edge Functions (supabase/functions/fcourse-telegram, fcourse-reminders).
create table if not exists fcourse_reminder_sent(
  student_id uuid not null references profiles(id) on delete cascade,
  lesson int not null,
  kind text not null check (kind in ('opened','due_soon','late')),
  sent_at timestamptz not null default now(),
  primary key (student_id, lesson, kind)
);
alter table fcourse_reminder_sent enable row level security;
drop policy if exists "fcourse_reminder_sent teacher" on fcourse_reminder_sent;
create policy "fcourse_reminder_sent teacher" on fcourse_reminder_sent for all to authenticated using (is_teacher()) with check (is_teacher());

-- Who should get a message now. Only students with Telegram linked, only lessons not finished.
--   opened   : the lesson opened in the last 3 hours (not a catch-up lesson, which has no deadline)
--   due_soon : the lesson is due in the next 6 hours
--   late     : the lesson is Late (sent once)
create or replace function fcourse_reminders_due(p_now timestamptz default now())
returns table(student_id uuid, chat_id bigint, kind text, lesson int, title text, at timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
  if auth.role() <> 'service_role' then raise exception 'not allowed'; end if;
  return query
  with s as (
    select t.student_id, t.chat_id, foundation_my_group(t.student_id) g from fcourse_telegram t
  ), c as (
    select s.student_id, s.chat_id, s.g, l.position lesson, l.title,
           foundation_lesson_status(s.student_id, s.g, l.position) st,
           foundation_open_time(s.student_id, s.g, l.position) ot,
           foundation_due(s.student_id, s.g, l.position) du,
           foundation_is_catchup(s.student_id, s.g, l.position) cu,
           foundation_is_finished(s.student_id, l.position) fin,
           coalesce((select fp.late from foundation_progress fp where fp.student_id=s.student_id and fp.lesson=l.position),false) late
      from s join fcourse_lessons l on s.g is not null
  )
  select c.student_id, c.chat_id, k.kind, c.lesson, c.title, k.at
    from c
    cross join lateral (values
      ('opened'::text,   c.ot, (not c.cu and c.ot is not null and c.ot <= p_now and c.ot > p_now - interval '3 hours')),
      ('due_soon'::text, c.du, (not c.cu and c.du is not null and c.du > p_now and c.du <= p_now + interval '6 hours')),
      ('late'::text,     c.du, (c.late))
    ) k(kind, at, ok)
   where k.ok and not c.fin and c.st <> 'locked'
     and not exists (select 1 from fcourse_reminder_sent r where r.student_id=c.student_id and r.lesson=c.lesson and r.kind=k.kind);
end $$;

create or replace function fcourse_reminder_mark(p_student uuid, p_lesson int, p_kind text) returns void
language plpgsql security definer set search_path=public as $$
begin
  if auth.role() <> 'service_role' then raise exception 'not allowed'; end if;
  insert into fcourse_reminder_sent(student_id, lesson, kind) values (p_student, p_lesson, p_kind) on conflict do nothing;
end $$;

revoke all on function fcourse_reminders_due(timestamptz), fcourse_reminder_mark(uuid,int,text) from public, anon, authenticated;
grant execute on function fcourse_reminders_due(timestamptz), fcourse_reminder_mark(uuid,int,text) to service_role;
revoke all on table fcourse_reminder_sent from anon;
