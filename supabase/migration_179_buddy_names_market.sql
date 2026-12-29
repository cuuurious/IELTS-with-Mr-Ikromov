-- =============================================================================================
-- migration_179: students name their own buddy (Jasur, 29 Dec 2026)
-- Luna and Rex stay the default names. A student can give their bunny or wolf their own name
-- (2 to 16 letters; letters of any language, spaces, - and '), and change it any time.
-- A teacher can change or clear any student's buddy name from the teacher page.
-- =============================================================================================

alter table public.foundation_student_pref add column if not exists pet_name text;

-- the student's own settings now include the buddy's name
drop function if exists public.foundation_my_pref();
create function public.foundation_my_pref()
returns table (buddy text, last_seen_lesson integer, start_lesson integer, pet_name text)
language sql stable security definer set search_path = public as $$
  select p.buddy, p.last_seen_lesson,
         (select e.start_lesson from foundation_enrolment e where e.student_id = auth.uid() and e.group_id = foundation_my_group(auth.uid())),
         p.pet_name
    from (select auth.uid() as id) me
    left join foundation_student_pref p on p.student_id = me.id
   where auth.uid() is not null
$$;
revoke all on function public.foundation_my_pref() from public, anon;
grant execute on function public.foundation_my_pref() to authenticated;

-- set (or clear with an empty name) the buddy's name; p_student is for teachers only
create or replace function public.foundation_name_buddy(p_name text, p_student uuid default null)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); target uuid := coalesce(p_student, auth.uid());
        n text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
begin
  if me is null then raise exception 'sign in first'; end if;
  if target <> me and not is_teacher() then raise exception 'teachers only'; end if;
  if not exists (select 1 from foundation_student_pref where student_id = target and buddy is not null) then
    raise exception 'choose your buddy first';
  end if;
  if n = '' then n := null;
  elsif char_length(n) < 2 or char_length(n) > 16 then raise exception 'The name must be 2 to 16 letters long.';
  elsif n !~ '^[[:alpha:]][[:alpha:] ''-]*$' then raise exception 'Use letters only (spaces, - and '' are fine too).';
  end if;
  update foundation_student_pref set pet_name = n, updated_at = now() where student_id = target;
  return n;
end $$;
revoke all on function public.foundation_name_buddy(text, uuid) from public, anon;
grant execute on function public.foundation_name_buddy(text, uuid) to authenticated;

-- =============================================================================================
-- MARKET ADDITIONS (Jasur, 29 Dec 2026: "yes everything")
--   * cheap food so a buddy can be fed every day: Lettuce leaf / Dog biscuit 5 stars (+3), Apple / Fish 10 (+5)
--   * toys, held in the paw: Ball 40, Teddy bear 60, Kite 80 (bought once, then take it out or put it away)
--   * New Year: Santa hat 120 and the Snowy night home 150, sold until 31 Jan 2027 (kept for ever once bought)
--   * rare: Star medal 100 (unlocks at 300 stars earned) and Rainbow cape 150 (unlocks at 600 stars earned)
-- Same rules as migration_174: prices live here, spending never lowers earned stars or the ranking.
-- =============================================================================================
create or replace function public.foundation_buddy_item(p_buddy text, p_kind text, p_item text)
returns table(price int, gain int, slot text)
language sql immutable set search_path = public as $$
  select v.price, v.gain, v.slot from (values
    -- food: price, fed gain
    ('luna','feed','carrot',15,6,null), ('luna','feed','strawberries',25,9,null), ('luna','feed','cupcake',45,14,null),
    ('luna','feed','salad',60,20,null), ('luna','feed','cake',90,30,null),
    ('rex','feed','sausage',15,6,null), ('rex','feed','bone',30,10,null), ('rex','feed','steak',50,16,null),
    ('rex','feed','burger',70,22,null), ('rex','feed','chicken',90,30,null),
    -- clothes: price, slot
    ('luna','clothes','bow',0,0,'head'), ('luna','clothes','flowers',110,0,'head'), ('luna','clothes','tiara',220,0,'head'),
    ('luna','clothes','hphones',150,0,'head'), ('luna','clothes','heartglass',90,0,'face'), ('luna','clothes','roundglass',120,0,'face'),
    ('luna','clothes','scarf',100,0,'neck'), ('luna','clothes','pearls',160,0,'neck'), ('luna','clothes','dress',240,0,'body'),
    ('luna','clothes','cape',200,0,'back'), ('luna','clothes','wings',260,0,'back'), ('luna','clothes','boots',140,0,'feet'),
    ('rex','clothes','cap',0,0,'head'), ('rex','clothes','headband',90,0,'head'), ('rex','clothes','crown',300,0,'head'),
    ('rex','clothes','hphones',150,0,'head'), ('rex','clothes','sunglass',110,0,'face'), ('rex','clothes','roundglass',120,0,'face'),
    ('rex','clothes','scarf',100,0,'neck'), ('rex','clothes','bandana',80,0,'neck'), ('rex','clothes','jersey',220,0,'body'),
    ('rex','clothes','medal',180,0,'chest'), ('rex','clothes','cape',200,0,'back'), ('rex','clothes','sneakers',140,0,'feet'),
    -- care: price, fed gain
    ('luna','care','bath',50,0,null), ('luna','care','spray',35,0,null), ('luna','care','fur',70,5,null),
    ('rex','care','bath',50,0,null), ('rex','care','spray',35,0,null), ('rex','care','fur',70,5,null),
    -- homes
    ('luna','home','default',0,0,null), ('luna','home','meadow',60,0,null), ('luna','home','burrow',120,0,null), ('luna','home','rainbow',200,0,null),
    ('rex','home','default',0,0,null), ('rex','home','forest',60,0,null), ('rex','home','camp',120,0,null), ('rex','home','aurora',200,0,null),
    -- 29 Dec 2026 additions (migration_179): cheap food, toys (held in the paw), New Year and rare items
    ('luna','feed','lettuce',5,3,null), ('luna','feed','apple',10,5,null),
    ('rex','feed','biscuit',5,3,null), ('rex','feed','fish',10,5,null),
    ('luna','clothes','ball',40,0,'paw'), ('luna','clothes','teddy',60,0,'paw'), ('luna','clothes','kite',80,0,'paw'),
    ('rex','clothes','ball',40,0,'paw'), ('rex','clothes','teddy',60,0,'paw'), ('rex','clothes','kite',80,0,'paw'),
    ('luna','clothes','santa',120,0,'head'), ('rex','clothes','santa',120,0,'head'),
    ('luna','home','snow',150,0,null), ('rex','home','snow',150,0,null),
    ('luna','clothes','starmedal',100,0,'chest'), ('rex','clothes','starmedal',100,0,'chest'),
    ('luna','clothes','rainbowcape',150,0,'back'), ('rex','clothes','rainbowcape',150,0,'back')
  ) as v(buddy, kind, item, price, gain, slot)
  where v.buddy = p_buddy and v.kind = p_kind and v.item = p_item
$$;


create or replace function public.foundation_buddy_act(p_kind text, p_item text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); b text; s foundation_buddy_state; it record; earned int; spent int; fed_now int; w jsonb;
begin
  if me is null then raise exception 'sign in first'; end if;
  perform foundation_buddy_get();                       -- makes sure the row exists
  select buddy into b from foundation_student_pref where student_id = me;
  select * into s from foundation_buddy_state where student_id = me for update;  -- one action at a time
  select * into it from foundation_buddy_item(b, p_kind, p_item);
  if not found then raise exception 'unknown item'; end if;
  fed_now := greatest(0, s.fed - floor(extract(epoch from (now() - s.fed_at)) / 86400.0 * 8)::int);

  -- 29 Dec 2026 (migration_179): New Year items are sold until 31 Jan 2027; rare items unlock with stars EARNED
  if p_item in ('santa', 'snow') and not (p_item = any(s.owned) or p_item = any(s.homes)) and (now() at time zone 'Asia/Tashkent')::date > date '2027-01-31' then
    raise exception 'The New Year items are sold out until next winter.';
  end if;
  if p_item in ('starmedal', 'rainbowcape') and not (p_item = any(s.owned)) then
    select coalesce(sum(points),0)::int into earned from fcourse_points where student_id = me;
    if earned < (case p_item when 'starmedal' then 300 else 600 end) then
      raise exception 'This rare item unlocks when you have earned % stars in lessons. You have %.', (case p_item when 'starmedal' then 300 else 600 end), earned;
    end if;
  end if;

  -- already owned clothes / homes cost nothing: just wear / move
  if p_kind = 'clothes' and p_item = any(s.owned) then
    w := s.worn;
    if w ->> it.slot = p_item then w := w - it.slot; else w := w || jsonb_build_object(it.slot, p_item); end if;
    update foundation_buddy_state set worn = w, updated_at = now() where student_id = me;
    return foundation_buddy_get();
  end if;
  if p_kind = 'home' and p_item = any(s.homes) then
    update foundation_buddy_state set home = p_item, updated_at = now() where student_id = me;
    return foundation_buddy_get();
  end if;

  if it.price > 0 then
    select coalesce(sum(points),0)::int into earned from fcourse_points where student_id = me;
    select coalesce(sum(price),0)::int into spent from foundation_star_spend where student_id = me;
    if earned - spent < it.price then raise exception 'not enough stars: you need % more', it.price - (earned - spent); end if;
    insert into foundation_star_spend(student_id, kind, item, price) values (me, p_kind, p_item, it.price);
  end if;

  if p_kind = 'feed' then
    update foundation_buddy_state set fed = least(100, fed_now + it.gain), fed_at = now(), updated_at = now() where student_id = me;
  elsif p_kind = 'care' then
    update foundation_buddy_state set shine_until = now() + interval '1 day',
      fed = case when it.gain > 0 then least(100, fed_now + it.gain) else fed end,
      fed_at = case when it.gain > 0 then now() else fed_at end, updated_at = now() where student_id = me;
  elsif p_kind = 'clothes' then
    update foundation_buddy_state set owned = array_append(owned, p_item), worn = worn || jsonb_build_object(it.slot, p_item), updated_at = now() where student_id = me;
  elsif p_kind = 'home' then
    update foundation_buddy_state set homes = array_append(homes, p_item), home = p_item, updated_at = now() where student_id = me;
  end if;
  return foundation_buddy_get();
end $$;

