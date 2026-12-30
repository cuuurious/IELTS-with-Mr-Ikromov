-- migration_200_sample_seen_on_server.sql  (30 Dec 2026)
-- Task 1 / Task 2 practice: once a student has handed in an essay and seen the sample answer, only THAT essay
-- may be AI-marked (band + star). Until now this was kept in the browser only, so clearing the browser or
-- another device got round it. Now the server keeps, per student and page, a fingerprint of the essay that was
-- handed in when the sample was first shown. The AI check (Edge Function practice-ai-check) asks
-- practice_may_check before marking: a different text for a page whose sample was already shown is refused.

create table if not exists public.practice_sample_seen (
  student_id uuid not null default auth.uid(),
  source text not null,
  text_md5 text not null,
  words int not null default 0,
  seen_at timestamptz not null default now(),
  primary key (student_id, source)
);
alter table public.practice_sample_seen enable row level security;
drop policy if exists pss_read on public.practice_sample_seen;
create policy pss_read on public.practice_sample_seen for select to authenticated using (student_id = auth.uid() or is_teacher());
revoke all on public.practice_sample_seen from anon, authenticated;
grant select on public.practice_sample_seen to authenticated;

create or replace function public.practice_text_md5(t text)
returns text language sql immutable set search_path to 'public' as $$
  select md5(regexp_replace(btrim(coalesce(t, '')), '\s+', ' ', 'g'))
$$;

-- Called by the page when the essay is handed in (the moment the sample appears). The first call wins.
-- Returns { first: true } for the first hand-in, or { first: false, same: <is this the recorded essay> }.
create or replace function public.practice_sample_shown(p_source text, p_text text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); old text;
begin
  if me is null then raise exception 'sign in first'; end if;
  if coalesce(p_source, '') = '' or length(p_source) > 300 then raise exception 'bad page'; end if;
  select text_md5 into old from practice_sample_seen where student_id = me and source = p_source;
  if old is null then
    insert into practice_sample_seen(student_id, source, text_md5, words)
    values (me, p_source, practice_text_md5(p_text), coalesce(array_length(regexp_split_to_array(btrim(coalesce(p_text, '')), '\s+'), 1), 0))
    on conflict do nothing;
    return jsonb_build_object('first', true);
  end if;
  return jsonb_build_object('first', false, 'same', old = practice_text_md5(p_text));
end $$;

-- Has this student seen the sample of this page? (another device, a cleared browser)
create or replace function public.practice_sample_status(p_source text)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce((select jsonb_build_object('seen', true, 'seen_at', seen_at) from practice_sample_seen where student_id = auth.uid() and source = p_source), jsonb_build_object('seen', false))
$$;

-- Asked by practice-ai-check before marking a Writing task: false when the sample was shown for a different essay.
create or replace function public.practice_may_check(p_source text, p_text text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce((select text_md5 = practice_text_md5(p_text) from practice_sample_seen where student_id = auth.uid() and source = p_source), true)
$$;

revoke all on function public.practice_text_md5(text) from public, anon;
revoke all on function public.practice_sample_shown(text, text), public.practice_sample_status(text), public.practice_may_check(text, text) from public, anon;
grant execute on function public.practice_sample_shown(text, text), public.practice_sample_status(text), public.practice_may_check(text, text) to authenticated;
