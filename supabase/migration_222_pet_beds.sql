-- 222: two new beds for each pet (2 Jan 2027). Luna: princess bed, carrot bed. Rex: rocket bed, boat bed.
-- Needs migration 221. Safe to run more than once. Until it is run, the furniture shop does not show the beds.
insert into public.pet_house_items (id, price, keep, reason) values
  ('frame_0', 300, true, 'Furniture for my buddy'),
  ('frame_1', 300, true, 'Furniture for my buddy')
on conflict (id) do nothing;