-- 223: seven bigger toys for the buddies (2 Jan 2027).
-- Needs migration 221. Safe to run more than once. Until it is run, the toy shop does not show these toys.
insert into public.pet_house_items (id, price, keep, reason) values
  ('toy_rope', 30, true, 'Toy for my buddy'),
  ('toy_disc', 30, true, 'Toy for my buddy'),
  ('toy_sand', 70, true, 'Toy for my buddy'),
  ('toy_hoop', 70, true, 'Toy for my buddy'),
  ('toy_skate', 120, true, 'Toy for my buddy'),
  ('toy_pool', 150, true, 'Toy for my buddy'),
  ('toy_tramp', 200, true, 'Toy for my buddy')
on conflict (id) do nothing;
