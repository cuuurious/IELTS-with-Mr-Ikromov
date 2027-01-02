-- migration_221_pet_house.sql  (2 Jan 2027)
-- The pet's house on the website: food, accessories, bath things, furniture, toys and trips, paid with IkroCoins.
-- RUN AFTER migration_208_ikrocoin.sql and migration_209_pet_clothes.sql (both are already in).
-- To change a price: update public.pet_house_items set price = 60 where id = 'toy_drum';
-- To hide a thing from buying: update public.pet_house_items set enabled = false where id = 'toy_drum';
-- Nothing old is changed. Nobody gets or loses IkroCoins by running this.

begin;

create table if not exists public.pet_house_items (
  id      text primary key,
  price   integer not null check (price > 0),
  keep    boolean not null default true,  -- true: bought once and kept; false: food and trips, paid every time
  reason  text not null,                  -- what the student sees in the IkroCoin history
  enabled boolean not null default true
);

insert into public.pet_house_items (id, price, keep, reason) values
  ('luna_food_0', 2, false, 'Food for my buddy'), ('luna_food_1', 2, false, 'Food for my buddy'), ('luna_food_2', 1, false, 'Food for my buddy'),
  ('luna_food_3', 2, false, 'Food for my buddy'), ('luna_food_4', 2, false, 'Food for my buddy'), ('luna_food_5', 2, false, 'Food for my buddy'),
  ('luna_food_6', 6, false, 'Food for my buddy'), ('luna_food_7', 5, false, 'Food for my buddy'), ('luna_food_8', 4, false, 'Food for my buddy'),
  ('rex_food_0', 3, false, 'Food for my buddy'), ('rex_food_1', 3, false, 'Food for my buddy'), ('rex_food_2', 3, false, 'Food for my buddy'),
  ('rex_food_3', 2, false, 'Food for my buddy'), ('rex_food_4', 2, false, 'Food for my buddy'), ('rex_food_5', 2, false, 'Food for my buddy'),
  ('rex_food_6', 6, false, 'Food for my buddy'), ('rex_food_7', 5, false, 'Food for my buddy'), ('rex_food_8', 4, false, 'Food for my buddy'),
  ('trip_sea', 40, false, 'A trip with my buddy'), ('trip_samarkand', 30, false, 'A trip with my buddy'),
  ('trip_london', 60, false, 'A trip with my buddy'), ('trip_snow', 50, false, 'A trip with my buddy'),
  ('acc_bow', 50, true, 'Accessory for my buddy'), ('acc_tie', 50, true, 'Accessory for my buddy'), ('acc_flowers', 60, true, 'Accessory for my buddy'),
  ('acc_cap', 60, true, 'Accessory for my buddy'), ('acc_bandana', 60, true, 'Accessory for my buddy'), ('acc_glasses', 70, true, 'Accessory for my buddy'),
  ('acc_hearts', 80, true, 'Accessory for my buddy'), ('acc_shades', 80, true, 'Accessory for my buddy'), ('acc_scarf', 80, true, 'Accessory for my buddy'),
  ('acc_hat', 90, true, 'Accessory for my buddy'), ('acc_mask', 100, true, 'Accessory for my buddy'), ('acc_pearls', 120, true, 'Accessory for my buddy'),
  ('acc_crown', 500, true, 'Accessory for my buddy'),
  ('soap_0', 25, true, 'Bath thing for my buddy'), ('soap_1', 25, true, 'Bath thing for my buddy'), ('soap_2', 30, true, 'Bath thing for my buddy'), ('soap_3', 30, true, 'Bath thing for my buddy'),
  ('sponge_0', 30, true, 'Bath thing for my buddy'), ('sponge_1', 30, true, 'Bath thing for my buddy'),
  ('shampoo_0', 35, true, 'Bath thing for my buddy'), ('shampoo_1', 35, true, 'Bath thing for my buddy'), ('shampoo_2', 35, true, 'Bath thing for my buddy'), ('shampoo_3', 45, true, 'Bath thing for my buddy'),
  ('float_0', 40, true, 'Bath thing for my buddy'), ('float_1', 40, true, 'Bath thing for my buddy'),
  ('towel_0', 30, true, 'Bath thing for my buddy'), ('towel_1', 30, true, 'Bath thing for my buddy'), ('towel_2', 30, true, 'Bath thing for my buddy'), ('towel_3', 30, true, 'Bath thing for my buddy'),
  ('brush_0', 20, true, 'Bath thing for my buddy'), ('brush_1', 20, true, 'Bath thing for my buddy'), ('brush_2', 20, true, 'Bath thing for my buddy'),
  ('cover_0', 90, true, 'Furniture for my buddy'), ('cover_1', 90, true, 'Furniture for my buddy'), ('cover_2', 90, true, 'Furniture for my buddy'),
  ('couch_0', 250, true, 'Furniture for my buddy'), ('couch_1', 250, true, 'Furniture for my buddy'), ('couch_2', 250, true, 'Furniture for my buddy'),
  ('floor_0', 90, true, 'Furniture for my buddy'), ('floor_1', 90, true, 'Furniture for my buddy'), ('floor_2', 110, true, 'Furniture for my buddy'), ('floor_3', 110, true, 'Furniture for my buddy'),
  ('floor_4', 80, true, 'Furniture for my buddy'), ('floor_5', 130, true, 'Furniture for my buddy'), ('floor_6', 150, true, 'Furniture for my buddy'), ('floor_7', 60, true, 'Furniture for my buddy'),
  ('wall_0', 80, true, 'Furniture for my buddy'), ('wall_1', 90, true, 'Furniture for my buddy'), ('wall_2', 80, true, 'Furniture for my buddy'), ('wall_3', 80, true, 'Furniture for my buddy'),
  ('wall_4', 50, true, 'Furniture for my buddy'), ('wall_5', 90, true, 'Furniture for my buddy'), ('wall_6', 80, true, 'Furniture for my buddy'), ('wall_7', 70, true, 'Furniture for my buddy'),
  ('seat_0', 180, true, 'Furniture for my buddy'), ('seat_1', 120, true, 'Furniture for my buddy'), ('seat_2', 120, true, 'Furniture for my buddy'), ('seat_3', 180, true, 'Furniture for my buddy'),
  ('seat_4', 100, true, 'Furniture for my buddy'), ('seat_5', 100, true, 'Furniture for my buddy'), ('seat_6', 100, true, 'Furniture for my buddy'), ('seat_7', 100, true, 'Furniture for my buddy'),
  ('toy_bubbles', 20, true, 'Toy for my buddy'), ('toy_balloon', 20, true, 'Toy for my buddy'), ('toy_beach', 40, true, 'Toy for my buddy'), ('toy_foot', 40, true, 'Toy for my buddy'),
  ('toy_teddy', 50, true, 'Toy for my buddy'), ('toy_drum', 50, true, 'Toy for my buddy'), ('toy_xylo', 50, true, 'Toy for my buddy'), ('toy_car', 50, true, 'Toy for my buddy'), ('toy_kite', 50, true, 'Toy for my buddy')
on conflict (id) do nothing;

create table if not exists public.pet_house_own (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  item       text not null references public.pet_house_items(id),
  price_paid integer not null,
  bought_at  timestamptz not null default now(),
  primary key (user_id, item)
);

-- how the pet feels, where the furniture stands, stickers and levels. No IkroCoins and no purchases are kept here.
create table if not exists public.pet_house_state (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  pet        text not null check (pet in ('luna', 'rex')),
  state      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, pet)
);

alter table public.pet_house_items enable row level security;
alter table public.pet_house_own   enable row level security;
alter table public.pet_house_state enable row level security;
-- no policies: the browser uses only the three functions below
revoke all on public.pet_house_items, public.pet_house_own, public.pet_house_state from anon, authenticated;

create or replace function public.pet_house_get(p_pet text)
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $f$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Please sign in again.'; end if;
  return jsonb_build_object(
    'state',   coalesce((select s.state from public.pet_house_state s where s.user_id = v_uid and s.pet = p_pet), '{}'::jsonb),
    'own',     coalesce((select jsonb_agg(o.item) from public.pet_house_own o where o.user_id = v_uid), '[]'::jsonb),
    'balance', public.coin_balance_of(v_uid),
    'prices',  (select jsonb_object_agg(i.id, i.price) from public.pet_house_items i where i.enabled));
end $f$;

-- takes the IkroCoins and gives the thing in one step; returns the new balance
create or replace function public.pet_house_buy(p_item text)
 returns integer language plpgsql security definer set search_path to 'public'
as $f$
declare v_uid uuid := auth.uid(); v_item public.pet_house_items%rowtype; v_left integer;
begin
  if v_uid is null then raise exception 'Please sign in again.'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and role = 'student') then raise exception 'Students only.'; end if;
  perform pg_advisory_xact_lock(hashtext('coins:' || v_uid::text)); -- the same lock as ikro_spend: two fast taps cannot pay twice
  select * into v_item from public.pet_house_items where id = p_item and enabled;
  if not found then raise exception 'This is not in the shop now.' using errcode = 'P0001'; end if;
  if v_item.keep then
    if exists (select 1 from public.pet_house_own where user_id = v_uid and item = p_item) then return public.coin_balance_of(v_uid); end if;
    v_left := public.ikro_spend(v_item.price, v_item.reason, 'pet_house', p_item);
    insert into public.pet_house_own (user_id, item, price_paid) values (v_uid, p_item, v_item.price);
  else
    v_left := public.ikro_spend(v_item.price, v_item.reason, 'pet_house', p_item || ':' || gen_random_uuid()::text);
  end if;
  return v_left;
end $f$;

create or replace function public.pet_house_save(p_pet text, p_state jsonb)
 returns void language plpgsql security definer set search_path to 'public'
as $f$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Please sign in again.'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and role = 'student') then return; end if;
  if p_pet is null or p_pet not in ('luna', 'rex') or p_state is null or jsonb_typeof(p_state) <> 'object' or length(p_state::text) > 20000 then
    raise exception 'This could not be saved.';
  end if;
  insert into public.pet_house_state (user_id, pet, state) values (v_uid, p_pet, p_state)
  on conflict (user_id, pet) do update set state = excluded.state, updated_at = now();
end $f$;

revoke all on function public.pet_house_get(text)         from public, anon;
revoke all on function public.pet_house_buy(text)         from public, anon;
revoke all on function public.pet_house_save(text, jsonb) from public, anon;
grant execute on function public.pet_house_get(text)         to authenticated;
grant execute on function public.pet_house_buy(text)         to authenticated;
grant execute on function public.pet_house_save(text, jsonb) to authenticated;

commit;
notify pgrst, 'reload schema';
