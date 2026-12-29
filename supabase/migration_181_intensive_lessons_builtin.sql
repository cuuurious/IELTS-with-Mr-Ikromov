-- =============================================================================================
-- migration_181: the 20 Intensive IELTS lessons are part of the site (Jasur, 29 Dec 2026)
--
-- Before: the teacher uploaded a lesson file, and the site read the lesson from that file.
-- Now   : the lesson's text is in this table. No answers here (they stay in pcourse_answers), and nobody can
--         read the table directly: only pcourse_lesson_content(), for a teacher, a student who has the lesson
--         open, or a student who has it as homework. Recordings and pictures stay in the private storage "pcourse".
-- Students' work (pcourse_progress, pcourse_results) is not touched. Safe to run twice.
-- =============================================================================================
create table if not exists public.pcourse_content (
  step_id uuid primary key references public.pcourse_steps (id) on delete cascade,
  content jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.pcourse_content enable row level security;
revoke all on public.pcourse_content from anon, authenticated;

create or replace function public.pcourse_lesson_content(p_no integer)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare folder text := 'step-' || lpad(p_no::text, 2, '0') || '/lesson'; c jsonb;
begin
  if auth.uid() is null
     or not (public.is_teacher() or public.pcourse_can_read_object(folder) or public.pcourse_hw_can_read(folder)) then
    raise exception 'This lesson is not open for you yet.';
  end if;
  select k.content into c
    from public.pcourse_content k
    join public.pcourse_steps s on s.id = k.step_id
    join public.pcourse_courses co on co.id = s.course_id
   where s.position = p_no
   order by co.is_active desc, co.created_at limit 1;
  return c;
end $$;
revoke all on function public.pcourse_lesson_content(integer) from public, anon;
grant execute on function public.pcourse_lesson_content(integer) to authenticated;
