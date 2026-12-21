-- 158: Intensive IELTS, "Submit Writing" was cancelled after 8 seconds once about 50 students had handed in the same lesson.
-- Handing in compares the new text with every text already handed in for that lesson. Cutting one text into 5-word phrases
-- took about 160 ms, because the old version read the whole word list again for every phrase. This version reads it once (about 2 ms)
-- and returns exactly the same phrases, so the copied-essay flags work as before. Safe to run again. Permissions stay as they are.
create or replace function public.pcourse_phrases(s text)
returns text[] language sql immutable set search_path = public as
$$
  select coalesce(array_agg(distinct w || ' ' || w2 || ' ' || w3 || ' ' || w4 || ' ' || w5), '{}')
    from (select w, lead(w, 1) over o w2, lead(w, 2) over o w3, lead(w, 3) over o w4, lead(w, 4) over o w5
            from unnest(string_to_array(public.pcourse_norm(s), ' ')) with ordinality t(w, i)
          window o as (order by i)) q
   where w5 is not null
$$;
