-- migration_209_pet_clothes.sql  (2 Jan 2027)
-- Season clothes for Luna and Rex. Students buy them with IkroCoins; the pet wears only what its student bought.
-- RUN migration_208_ikrocoin.sql FIRST: buying uses ikro_spend() from there.
-- To change a price: update public.pet_items set price = 100 where id = 'winter';
-- Nothing old is changed: clothes bought with stars in the buddy corner stay as they are.

begin;

create table if not exists public.pet_items (
  id         text primary key,
  price      integer not null check (price > 0),
  enabled    boolean not null default true,
  sort_order integer not null default 0
);
insert into public.pet_items (id, price, sort_order) values
  ('winter', 150, 1), ('spring', 120, 2), ('summer', 120, 3), ('autumn', 120, 4), ('mountain', 200, 5)
on conflict (id) do nothing;

create table if not exists public.pet_clothes (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  item       text not null references public.pet_items(id),
  price_paid integer not null,
  bought_at  timestamptz not null default now(),
  primary key (user_id, item)
);

-- what the pet wears: an item, 'auto' (the bought clothes of the season) or 'none'
create table if not exists public.pet_wear (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  suit       text not null default 'auto',
  updated_at timestamptz not null default now()
);

alter table public.pet_items   enable row level security;
alter table public.pet_clothes enable row level security;
alter table public.pet_wear    enable row level security;
-- no policies: the browser uses only the three functions below
revoke all on public.pet_items, public.pet_clothes, public.pet_wear from anon, authenticated;

create or replace function public.pet_clothes_get()
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $f$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Please sign in again.'; end if;
  return jsonb_build_object(
    'suit',    coalesce((select w.suit from public.pet_wear w where w.user_id = v_uid), 'auto'),
    'own',     coalesce((select jsonb_agg(c.item) from public.pet_clothes c where c.user_id = v_uid), '[]'::jsonb),
    'balance', public.coin_balance_of(v_uid),
    'items',   coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'price', i.price) order by i.sort_order)
                           from public.pet_items i where i.enabled), '[]'::jsonb));
end $f$;

create or replace function public.pet_clothes_wear(p_suit text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $f$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Please sign in again.'; end if;
  if p_suit is null or (p_suit not in ('auto', 'none')
     and not exists (select 1 from public.pet_clothes where user_id = v_uid and item = p_suit)) then
    raise exception 'Buy this first.' using errcode = 'P0001';
  end if;
  insert into public.pet_wear (user_id, suit) values (v_uid, p_suit)
  on conflict (user_id) do update set suit = excluded.suit, updated_at = now();
  return public.pet_clothes_get();
end $f$;

-- buy once, keep it for ever; the pet puts it on at once
create or replace function public.pet_clothes_buy(p_item text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $f$
declare v_uid uuid := auth.uid(); v_price integer;
begin
  if v_uid is null then raise exception 'Please sign in again.'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and role = 'student') then raise exception 'Students only.'; end if;
  perform pg_advisory_xact_lock(hashtext('coins:' || v_uid::text)); -- the same lock as ikro_spend: two fast taps cannot pay twice
  if not exists (select 1 from public.pet_clothes where user_id = v_uid and item = p_item) then
    select price into v_price from public.pet_items where id = p_item and enabled;
    if v_price is null then raise exception 'This is not in the shop now.' using errcode = 'P0001'; end if;
    perform public.ikro_spend(v_price, 'Clothes for my buddy', 'pet_clothes', p_item);
    insert into public.pet_clothes (user_id, item, price_paid) values (v_uid, p_item, v_price);
  end if;
  return public.pet_clothes_wear(p_item);
end $f$;

revoke all on function public.pet_clothes_get()      from public, anon;
revoke all on function public.pet_clothes_wear(text) from public, anon;
revoke all on function public.pet_clothes_buy(text)  from public, anon;
grant execute on function public.pet_clothes_get()      to authenticated;
grant execute on function public.pet_clothes_wear(text) to authenticated;
grant execute on function public.pet_clothes_buy(text)  to authenticated;

commit;
notify pgrst, 'reload schema';
