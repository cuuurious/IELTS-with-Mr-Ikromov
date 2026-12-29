-- migration_174_foundation_buddy_corner.sql  (29 Dec 2026, Command 8c "Buddy corner")
-- Luna's / Rex's corner: feed, dress, care for the buddy and choose its home with stars.
-- Rules (Jasur, 29 Dec):
--   * Stars to spend = stars earned (fcourse_points) minus stars spent here.
--   * Spending NEVER lowers earned stars or the ranking: fcourse_points is never touched.
--   * Hunger: about 8 fed points less per day, worked out on the server from fed_at. Never below 0,
--     the buddy only looks thin and tired, it is never ill.
--   * Prices live here on the server; the page can not choose its own price.
-- Safe to run twice.

create table if not exists public.foundation_buddy_state (
  student_id uuid primary key references auth.users(id) on delete cascade,
  fed int not null default 60 check (fed between 0 and 100),   -- fed value at fed_at
  fed_at timestamptz not null default now(),
  worn jsonb not null default '{}'::jsonb,                     -- {"head":"bow","feet":"boots"}
  owned text[] not null default '{}',                          -- clothes bought
  homes text[] not null default '{default}',                   -- homes bought
  home text not null default 'default',
  shine_until timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.foundation_star_spend (
  id bigint generated always as identity primary key,
  student_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('feed','clothes','care','home')),
  item text not null,
  price int not null check (price > 0),
  created_at timestamptz not null default now()
);
create index if not exists foundation_star_spend_student_idx on public.foundation_star_spend(student_id);

alter table public.foundation_buddy_state enable row level security;
alter table public.foundation_star_spend enable row level security;
drop policy if exists fbs_read on public.foundation_buddy_state;
create policy fbs_read on public.foundation_buddy_state for select to authenticated using (student_id = auth.uid() or public.is_teacher());
drop policy if exists fss_read on public.foundation_star_spend;
create policy fss_read on public.foundation_star_spend for select to authenticated using (student_id = auth.uid() or public.is_teacher());
-- no insert/update/delete policies: only the functions below write.
revoke insert, update, delete on public.foundation_buddy_state, public.foundation_star_spend from anon, authenticated;

-- Price list (kind, item) for each buddy. price 0 = starts owned / free.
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
    ('rex','home','default',0,0,null), ('rex','home','forest',60,0,null), ('rex','home','camp',120,0,null), ('rex','home','aurora',200,0,null)
  ) as v(buddy, kind, item, price, gain, slot)
  where v.buddy = p_buddy and v.kind = p_kind and v.item = p_item
$$;

-- The student's buddy as the page needs it. Creates the starting state the first time.
create or replace function public.foundation_buddy_get()
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); b text; s foundation_buddy_state; earned int; spent int; fed_now int;
begin
  if me is null then raise exception 'sign in first'; end if;
  select buddy into b from foundation_student_pref where student_id = me;
  if b is null then raise exception 'choose your buddy first'; end if;
  insert into foundation_buddy_state(student_id, worn, owned)
    values (me, jsonb_build_object('head', case b when 'luna' then 'bow' else 'cap' end), array[case b when 'luna' then 'bow' else 'cap' end])
    on conflict (student_id) do nothing;
  select * into s from foundation_buddy_state where student_id = me;
  select coalesce(sum(points),0)::int into earned from fcourse_points where student_id = me;
  select coalesce(sum(price),0)::int into spent from foundation_star_spend where student_id = me;
  fed_now := greatest(0, s.fed - floor(extract(epoch from (now() - s.fed_at)) / 86400.0 * 8)::int);
  return jsonb_build_object('buddy', b, 'fed', fed_now, 'worn', s.worn, 'owned', to_jsonb(s.owned), 'homes', to_jsonb(s.homes),
    'home', s.home, 'shine', coalesce(s.shine_until > now(), false), 'earned', earned, 'spent', spent, 'coins', greatest(0, earned - spent));
end $$;

-- One action: feed / clothes (buy, or put on / take off if owned) / care / home (buy, or move if owned).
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

revoke all on function public.foundation_buddy_item(text,text,text) from public, anon;
revoke all on function public.foundation_buddy_get() from public, anon;
revoke all on function public.foundation_buddy_act(text,text) from public, anon;
grant execute on function public.foundation_buddy_item(text,text,text) to authenticated;
grant execute on function public.foundation_buddy_get() to authenticated;
grant execute on function public.foundation_buddy_act(text,text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Command 8e (My progress and ranking, design picture 04): the group's name and each student's
-- place one week ago, so the page can say "You climbed 2 places this week". Same group only.
create or replace function public.foundation_rank_extra()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); g uuid; gname text; res jsonb;
begin
  if me is null then raise exception 'sign in first'; end if;
  g := foundation_my_group(me);
  if g is null then return jsonb_build_object('group_name', null, 'week_ago', '[]'::jsonb); end if;
  select name into gname from groups where id = g;
  select coalesce(jsonb_agg(jsonb_build_object('student_id', x.student_id, 'rank', x.r)), '[]'::jsonb) into res
    from (select e.student_id, (rank() over (order by coalesce(sum(p.points) filter (where p.created_at < now() - interval '7 days'), 0) desc))::int r
            from foundation_enrolment e left join fcourse_points p on p.student_id = e.student_id
           where e.group_id = g group by e.student_id) x;
  return jsonb_build_object('group_name', gname, 'week_ago', res);
end $$;
revoke all on function public.foundation_rank_extra() from public, anon;
grant execute on function public.foundation_rank_extra() to authenticated;
