-- migration_185_answer_spelling_rule.sql  (2026-12-29, Jasur: "yes" to one general rule instead of 55 extra spellings)
-- A right answer written another normal way is accepted on Reading / Listening / Writing pages:
--   dates in any order:   17 May = May 17 = May 17th = 17th of May
--   per cent:             10% = 10 % = 10 per cent = 10 percent         ("10" alone still does NOT match "10%")
--   units joined or not:  800 km = 800km = 800 kilometres / kilometers  (also cm and mm)
--   ranges:               30-40 = 30 - 40 = 30–40
--   times:                11.30pm = 11:30 pm = 11:30pm
--   ordinals:             3rd = 3
-- It is used only as a SECOND check, after the normal one, so nothing that was right before becomes wrong.
-- NOT used on /practice/grammar/, /practice/vocabulary/, /practice/vocabulary-advanced/ (their lesson screens mark exactly).
-- Word limits stay as they were. Old scores are not recomputed. Safe to run twice.

create or replace function public.hw_norm_loose(s text) returns text
language sql immutable set search_path = public as $$
  select regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(
   hw_norm(s),
   '[–—−]', '-', 'g'),
   '(\d)\s*-\s*(\d)', '\1-\2', 'g'),
   '\m(\d{1,2})(st|nd|rd|th)\M', '\1', 'g'),
   '\m(\d{1,2}) of (january|february|march|april|may|june|july|august|september|october|november|december)\M', '\1 \2', 'g'),
   '\m(\d{1,2}) (january|february|march|april|may|june|july|august|september|october|november|december)\M', '\2 \1', 'g'),
   '\s*(per cent|percent)\M', '%', 'g'),
   '(\d)\s+%', '\1%', 'g'),
   '\m(\d+(?:\.\d+)?)\s*(kilometres|kilometers|kilometre|kilometer|km)\M', '\1km', 'g'),
   '\m(\d+(?:\.\d+)?)\s*(centimetres|centimeters|centimetre|centimeter|cm)\M', '\1cm', 'g'),
   '\m(\d+(?:\.\d+)?)\s*(millimetres|millimeters|millimetre|millimeter|mm)\M', '\1mm', 'g'),
   '\m(\d{1,2})[.:](\d{2})\s*(am|pm)?\M', '\1:\2\3', 'g')
$$;

create or replace function public.hw_mark_page(p_page text, p_answers jsonb)
 returns table(score integer, max integer, right_keys jsonb, wrong_keys jsonb)
 language plpgsql stable security definer set search_path to 'public'
as $function$
declare
  r record;
  a text;
  ok boolean;
  s integer := 0; m integer := 0;
  good text[] := '{}'; bad text[] := '{}';
  seen text[];
  gk text;
  words integer;
  allow integer;
  loose boolean := p_page !~ '^/practice/(grammar|vocabulary|vocabulary-advanced)/';
begin
  for r in
    select k.* from public.homework_page_keys k
     where k.page_path = p_page and k.scored and k.accept is not null
     order by k.group_key nulls first, k.q_key
  loop
    m := m + 1;
    a := nullif(btrim(coalesce(p_answers ->> r.q_key, '')), '');
    ok := false;
    if a is not null then
      if r.group_key is not null then
        -- groups ("choose TWO letters", in any order): the answer must be one of the set, and not given twice in the group
        gk := r.page_path || '|' || r.group_key;
        select array_agg(hw_norm(p_answers ->> k2.q_key)) into seen
          from public.homework_page_keys k2
         where k2.page_path = r.page_path and k2.group_key = r.group_key and k2.q_key < r.q_key and k2.scored;
        ok := exists (select 1 from jsonb_array_elements_text(r.accept) x where hw_norm(x) = hw_norm(a))
              and not (hw_norm(a) = any (coalesce(seen, '{}')));
      else
        ok := exists (select 1 from jsonb_array_elements_text(r.accept) x where hw_norm(x) = hw_norm(a))
              or (loose and exists (select 1 from jsonb_array_elements_text(r.accept) x where hw_norm_loose(x) = hw_norm_loose(a)));
        if ok and r.word_limit is not null then
          words := array_length(regexp_split_to_array(btrim(a), '\s+'), 1);
          allow := r.word_limit;
          if a ~ '^\s*[0-9]' then allow := allow + 1; end if;   -- "a number" may be written as 40 millimetres
          if words > allow then ok := false; end if;
        end if;
      end if;
    end if;
    if ok then s := s + 1; good := good || r.q_key; else bad := bad || r.q_key; end if;
  end loop;
  return query select s, m, to_jsonb(good), to_jsonb(bad);
end;
$function$;

revoke all on function public.hw_norm_loose(text) from public, anon;
grant execute on function public.hw_norm_loose(text) to authenticated;

select hw_norm_loose('17th of May') = hw_norm_loose('May 17') as dates_ok,
       hw_norm_loose('10') <> hw_norm_loose('10%') as bare_number_still_wrong,
       hw_norm_loose('800 kilometres') = hw_norm_loose('800km') as units_ok;
