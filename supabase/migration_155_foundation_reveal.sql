-- Foundation: "answers only after pass" (2026-12-20).
-- Each lesson page keeps its answers, explanations and models ENCRYPTED inside the page (AES-GCM).
-- The key of one part is released by this function only when the signed-in student has PASSED that part.
-- Run once in the Supabase SQL editor AFTER migration 153, then run seed3_fcourse_reveal_keys_PRIVATE.sql (never commit it).
create table if not exists fcourse_reveal_keys(
  lesson int not null check (lesson between 1 and 36),
  kind text not null check (kind in ('class','workbook')),
  part text not null check (part in ('listen','read','translation','script','write','lab')),
  key text not null check (key ~ '^[0-9a-f]{64}$'),
  primary key (lesson, kind, part)
);
alter table fcourse_reveal_keys enable row level security;
drop policy if exists "fcourse_reveal_keys teacher" on fcourse_reveal_keys;
create policy "fcourse_reveal_keys teacher" on fcourse_reveal_keys for all to authenticated using (is_teacher()) with check (is_teacher());
revoke insert, update, delete on fcourse_reveal_keys from anon, authenticated;
revoke select on fcourse_reveal_keys from anon;

create or replace function fcourse_reveal(p_lesson int, p_kind text, p_part text)
returns text language plpgsql stable security definer set search_path=public as $$
declare me uuid := auth.uid(); k text;
begin
  if me is null then raise exception 'sign in first'; end if;
  if p_kind not in ('class','workbook') then raise exception 'bad kind'; end if;
  if not is_teacher() then
    if not fcourse_lesson_usable(me, p_lesson) then raise exception 'This lesson is not open yet.'; end if;
    if not exists(select 1 from fcourse_progress where student_id=me and lesson=p_lesson and kind=p_kind and p_part = any(parts)) then
      raise exception 'Pass this part first.';
    end if;
  end if;
  select key into k from fcourse_reveal_keys where lesson=p_lesson and kind=p_kind and part=p_part;
  if k is null then raise exception 'Not available yet.'; end if;
  return k;
end $$;
revoke all on function fcourse_reveal(int,text,text) from public, anon;
grant execute on function fcourse_reveal(int,text,text) to authenticated;
