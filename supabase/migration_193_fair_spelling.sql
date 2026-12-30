-- migration_193_fair_spelling.sql  (30 Dec 2026, Jasur: "Fix all" on the Listening list)
-- A third, softer check for typed answers on Reading / Listening / Writing pages, used after the two old ones:
--   British = American spelling (colour = color, theatre = theater, organise = organize ...)
--   a hyphen between words = a space or nothing for the listed words (one-year = one year, co-operation = cooperation)
--   £ $ € and the comma in 3,000 are ignored;  42.5 = 42.50;  the / a / an at the start is ignored
--   spaces inside phone numbers, postcodes and codes are ignored
-- NOT used on /practice/grammar/, /practice/vocabulary/, /practice/vocabulary-advanced/. Word limits stay.
-- Old scores are not recomputed. Safe to run twice. Undo: run hw_mark_page from migration_185.

create or replace function public.hw_norm_fair(s text) returns text
language plpgsql immutable set search_path = public as $$
declare
  x text := hw_norm_loose(s);
begin
  if x is null or length(x) < 2 then return x; end if;
  x := regexp_replace(x, '[£$€]', '', 'g');
  x := regexp_replace(x, '(\d),(\d{3})(?!\d)', '\1\2', 'g');
  x := regexp_replace(btrim(x), '^(the|an|a)\s+', '');
  x := regexp_replace(x, '\mco[- ]?operat', 'cooperat', 'g');
  x := regexp_replace(x, '([a-z])\s*-\s*([a-z])', '\1 \2', 'g');
  x := regexp_replace(x, '(\d)-(?=[a-z])', '\1 ', 'g');
  -- British -> American
  x := regexp_replace(x, '\madvisor', 'adviser', 'g');
  x := regexp_replace(x, '\m(col|flav|fav|harb|lab|neighb|behavi|hon|rum|hum|vap|od|arm|vig|par|sav|endeav|glam)our', '\1or', 'g');
  x := regexp_replace(x, '\m(cent|theat|met|lit|fib|kilomet|centimet|millimet|calib)re(s?)\M', '\1er\2', 'g');
  x := regexp_replace(x, '\mprogramme', 'program', 'g');
  x := regexp_replace(x, '\mcheque', 'check', 'g');
  x := regexp_replace(x, '\mtyre', 'tire', 'g');
  x := regexp_replace(x, '\mgrey', 'gray', 'g');
  x := regexp_replace(x, '\m(def|off|lic)ence', '\1ense', 'g');
  x := regexp_replace(x, '\mpractis', 'practic', 'g');
  x := regexp_replace(x, '\m(travel|cancel|model|label|fuel|signal|counsel)l(ed|ing|er|ers|or|ors)\M', '\1\2', 'g');
  x := regexp_replace(x, '\mjewellery', 'jewelry', 'g');
  x := regexp_replace(x, '\m(\w{3,})is(e|es|ed|er|ers|ing|ation|ations)\M', '\1iz\2', 'g');
  x := regexp_replace(x, '\m(\w+)ys(e|es|ed|er|ers|ing)\M', '\1yz\2', 'g');
  x := regexp_replace(x, '\mmould', 'mold', 'g');
  x := regexp_replace(x, '\maluminium', 'aluminum', 'g');
  x := regexp_replace(x, '\mplough', 'plow', 'g');
  x := regexp_replace(x, '\mcatalogue', 'catalog', 'g');
  x := regexp_replace(x, '\mageing', 'aging', 'g');
  x := regexp_replace(x, '\maeroplane', 'airplane', 'g');
  x := regexp_replace(x, '\mpyjama', 'pajama', 'g');
  -- numbers: 42:50 (a price read as a time) and 42.50 -> 42.5 ; spaces out when there is a digit
  if x ~ '\d' then
    x := regexp_replace(x, '(\d):(\d)', '\1.\2', 'g');
    x := regexp_replace(x, '(\d\.\d*?)0+(?!\d)', '\1', 'g');
    x := regexp_replace(x, '(\d)\.(?!\d)', '\1', 'g');
    x := regexp_replace(x, '\s+', '', 'g');
  end if;
  return btrim(regexp_replace(x, '\s+', ' ', 'g'));
end $$;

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
              or (loose and exists (select 1 from jsonb_array_elements_text(r.accept) x where hw_norm_loose(x) = hw_norm_loose(a)))
              or (loose and exists (select 1 from jsonb_array_elements_text(r.accept) x where hw_norm_fair(x) = hw_norm_fair(a)));
        if ok and r.word_limit is not null then
          words := array_length(regexp_split_to_array(regexp_replace(btrim(a), '(\d)\s+(?=\d)', '\1', 'g'), '\s+'), 1);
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
revoke all on function public.hw_norm_fair(text) from public, anon;
grant execute on function public.hw_norm_fair(text) to authenticated;

select hw_norm_fair('colour') = hw_norm_fair('color') as spelling_ok,
       hw_norm_fair('$3000') = hw_norm_fair('3,000') as money_ok,
       hw_norm_fair('river') <> hw_norm_fair('rivers') as plural_still_wrong;
