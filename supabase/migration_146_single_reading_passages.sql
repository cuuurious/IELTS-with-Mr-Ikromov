-- migration_146_single_reading_passages.sql  (2026-12-07)
-- 62 single-passage Reading tests (Days 1-20, 13-14 questions each, CDI-style
-- with Test report) are part of the website: pages live in
-- public/practice/reading-single/. This adds them to the Practice Bank under
-- Reading, in four sets (Days 1-5, 6-10, 11-15, 16-20). No single question
-- type, so they don't count towards the weak-spot report. Safe to run twice.
-- Needs migration 92 first.

insert into public.materials
  (title, file_name, storage_path, url, mime_type, size_bytes, source,
   skill, question_type, collection, position, on_shelf, created_by)
select v.title, v.file_name, 'site:' || substr(v.url, 2), v.url, 'text/html', v.size, 'upload',
       'reading', null, v.collection, v.pos, false, null
from (values
  ('Day 1 · Passage 1: How the first trans-Atlantic telegraph cable was laid', 'day01-p1-how_the_first_trans_atlantic_telegraph_cable_was_laid.html', '/practice/reading-single/day01-p1-how_the_first_trans_atlantic_telegraph_cable_was_laid.html', 654817, 'Single Reading Passages · Days 1–5', 1),
  ('Day 1 · Passage 2: Removing Unwanted Noise', 'day01-p2-removing_unwanted_noise.html', '/practice/reading-single/day01-p2-removing_unwanted_noise.html', 658304, 'Single Reading Passages · Days 1–5', 2),
  ('Day 1 · Passage 3: The Bug Picture', 'day01-p3-the_bug_picture.html', '/practice/reading-single/day01-p3-the_bug_picture.html', 660440, 'Single Reading Passages · Days 1–5', 3),
  ('Day 2 · Passage 1: Caral: an ancient South American city', 'day02-p1-caral_an_ancient_south_american_city.html', '/practice/reading-single/day02-p1-caral_an_ancient_south_american_city.html', 655955, 'Single Reading Passages · Days 1–5', 4),
  ('Day 2 · Passage 2: Australian parrots and their adaptation to habitat change', 'day02-p2-australian_parrots_and_their_adaptation_to_habitat_change.html', '/practice/reading-single/day02-p2-australian_parrots_and_their_adaptation_to_habitat_change.html', 657265, 'Single Reading Passages · Days 1–5', 5),
  ('Day 2 · Passage 3: Fear of the Unknown', 'day02-p3-fear_of_the_unknown.html', '/practice/reading-single/day02-p3-fear_of_the_unknown.html', 657479, 'Single Reading Passages · Days 1–5', 6),
  ('Day 3 · Passage 1: Traffic Jams', 'day03-p1-traffic_jams.html', '/practice/reading-single/day03-p1-traffic_jams.html', 654014, 'Single Reading Passages · Days 1–5', 7),
  ('Day 3 · Passage 2: The women scientists of Bologna', 'day03-p2-the_women_scientists_of_bologna.html', '/practice/reading-single/day03-p2-the_women_scientists_of_bologna.html', 655242, 'Single Reading Passages · Days 1–5', 8),
  ('Day 3 · Passage 3: Why Good Food Tastes Good', 'day03-p3-why_good_food_tastes_good.html', '/practice/reading-single/day03-p3-why_good_food_tastes_good.html', 658294, 'Single Reading Passages · Days 1–5', 9),
  ('Day 4 · Passage 1: Fishbourne Roman Palace', 'day04-p1-fishbourne_roman_palace.html', '/practice/reading-single/day04-p1-fishbourne_roman_palace.html', 652314, 'Single Reading Passages · Days 1–5', 10),
  ('Day 4 · Passage 2: Preserving Antarctic History', 'day04-p2-preserving_antarctic_history.html', '/practice/reading-single/day04-p2-preserving_antarctic_history.html', 656628, 'Single Reading Passages · Days 1–5', 11),
  ('Day 4 · Passage 3: Inside the mind of a fan', 'day04-p3-inside_the_mind_of_a_fan.html', '/practice/reading-single/day04-p3-inside_the_mind_of_a_fan.html', 656268, 'Single Reading Passages · Days 1–5', 12),
  ('Day 5 · Passage 1: The continuing saga of the Galápagos Finches', 'day05-p1-the_continuing_saga_of_the_gal_pagos_finches.html', '/practice/reading-single/day05-p1-the_continuing_saga_of_the_gal_pagos_finches.html', 651861, 'Single Reading Passages · Days 1–5', 13),
  ('Day 5 · Passage 2: The attraction of video games', 'day05-p2-the_attraction_of_video_games.html', '/practice/reading-single/day05-p2-the_attraction_of_video_games.html', 654592, 'Single Reading Passages · Days 1–5', 14),
  ('Day 5 · Passage 3: The New Zealand writer Maurice Gee', 'day05-p3-the_new_zealand_writer_maurice_gee.html', '/practice/reading-single/day05-p3-the_new_zealand_writer_maurice_gee.html', 655914, 'Single Reading Passages · Days 1–5', 15),
  ('Day 6 · Passage 1: When Maps were Made for the Public', 'day06-p1-when_maps_were_made_for_the_public.html', '/practice/reading-single/day06-p1-when_maps_were_made_for_the_public.html', 653278, 'Single Reading Passages · Days 6–10', 16),
  ('Day 6 · Passage 2: The dingo debate', 'day06-p2-the_dingo_debate.html', '/practice/reading-single/day06-p2-the_dingo_debate.html', 654591, 'Single Reading Passages · Days 6–10', 17),
  ('Day 6 · Passage 3: Putting the brakes on climate change', 'day06-p3-putting_the_brakes_on_climate_change.html', '/practice/reading-single/day06-p3-putting_the_brakes_on_climate_change.html', 656322, 'Single Reading Passages · Days 6–10', 18),
  ('Day 7 · Passage 1: The mysteries of buried hoards', 'day07-p1-the_mysteries_of_buried_hoards.html', '/practice/reading-single/day07-p1-the_mysteries_of_buried_hoards.html', 652572, 'Single Reading Passages · Days 6–10', 19),
  ('Day 7 · Passage 2: The Constant Evolution of the Humble Tomato', 'day07-p2-the_constant_evolution_of_the_humble_tomato.html', '/practice/reading-single/day07-p2-the_constant_evolution_of_the_humble_tomato.html', 655475, 'Single Reading Passages · Days 6–10', 20),
  ('Day 7 · Passage 3: Rewards for scientific achievement', 'day07-p3-rewards_for_scientific_achievement.html', '/practice/reading-single/day07-p3-rewards_for_scientific_achievement.html', 659637, 'Single Reading Passages · Days 6–10', 21),
  ('Day 8 · Passage 1: Katherine Mansfield', 'day08-p1-katherine_mansfield.html', '/practice/reading-single/day08-p1-katherine_mansfield.html', 651481, 'Single Reading Passages · Days 6–10', 22),
  ('Day 8 · Passage 2: The fashion industry', 'day08-p2-the_fashion_industry.html', '/practice/reading-single/day08-p2-the_fashion_industry.html', 657103, 'Single Reading Passages · Days 6–10', 23),
  ('Day 8 · Passage 3: Creating a Better Grapefruit', 'day08-p3-creating_a_better_grapefruit.html', '/practice/reading-single/day08-p3-creating_a_better_grapefruit.html', 655878, 'Single Reading Passages · Days 6–10', 24),
  ('Day 9 · Passage 1: The pesticide-free village', 'day09-p1-the_pesticide_free_village.html', '/practice/reading-single/day09-p1-the_pesticide_free_village.html', 651292, 'Single Reading Passages · Days 6–10', 25),
  ('Day 9 · Passage 2: A unique golden textile', 'day09-p2-a_unique_golden_textile.html', '/practice/reading-single/day09-p2-a_unique_golden_textile.html', 655393, 'Single Reading Passages · Days 6–10', 26),
  ('Day 9 · Passage 3: Flower Power', 'day09-p3-flower_power.html', '/practice/reading-single/day09-p3-flower_power.html', 655787, 'Single Reading Passages · Days 6–10', 27),
  ('Day 10 · Passage 1: The unsung sense', 'day10-p1-the_unsung_sense.html', '/practice/reading-single/day10-p1-the_unsung_sense.html', 650885, 'Single Reading Passages · Days 6–10', 28),
  ('Day 10 · Passage 2: Australia''s camouflaged creatures', 'day10-p2-australia_s_camouflaged_creatures.html', '/practice/reading-single/day10-p2-australia_s_camouflaged_creatures.html', 653233, 'Single Reading Passages · Days 6–10', 29),
  ('Day 10 · Passage 3: 200 Years of Australian Landscapes at the Royal Academy in London', 'day10-p3-200_years_of_australian_landscapes_at_the_royal_academy_in_l.html', '/practice/reading-single/day10-p3-200_years_of_australian_landscapes_at_the_royal_academy_in_l.html', 659185, 'Single Reading Passages · Days 6–10', 30),
  ('Day 11 · Passage 1: The last man who knew everything', 'day11-p1-the_last_man_who_knew_everything.html', '/practice/reading-single/day11-p1-the_last_man_who_knew_everything.html', 651597, 'Single Reading Passages · Days 11–15', 31),
  ('Day 11 · Passage 2: Why do we need the arts?', 'day11-p2-why_do_we_need_the_arts.html', '/practice/reading-single/day11-p2-why_do_we_need_the_arts.html', 654823, 'Single Reading Passages · Days 11–15', 32),
  ('Day 11 · Passage 3: How a prehistoric predator took to the skies', 'day11-p3-how_a_prehistoric_predator_took_to_the_skies.html', '/practice/reading-single/day11-p3-how_a_prehistoric_predator_took_to_the_skies.html', 656716, 'Single Reading Passages · Days 11–15', 33),
  ('Day 12 · Passage 1: The extinction of the cave bear', 'day12-p1-the_extinction_of_the_cave_bear.html', '/practice/reading-single/day12-p1-the_extinction_of_the_cave_bear.html', 650470, 'Single Reading Passages · Days 11–15', 34),
  ('Day 12 · Passage 2: The aerofoil', 'day12-p2-the_aerofoil.html', '/practice/reading-single/day12-p2-the_aerofoil.html', 652392, 'Single Reading Passages · Days 11–15', 35),
  ('Day 12 · Passage 3: The Voynich Manuscript', 'day12-p3-the_voynich_manuscript.html', '/practice/reading-single/day12-p3-the_voynich_manuscript.html', 654776, 'Single Reading Passages · Days 11–15', 36),
  ('Day 13 · Passage 1: A Brief Introduction to Pepper', 'day13-p1-a_brief_introduction_to_pepper.html', '/practice/reading-single/day13-p1-a_brief_introduction_to_pepper.html', 648693, 'Single Reading Passages · Days 11–15', 37),
  ('Day 13 · Passage 2: The Impact of Invasive Species', 'day13-p2-the_impact_of_invasive_species.html', '/practice/reading-single/day13-p2-the_impact_of_invasive_species.html', 654180, 'Single Reading Passages · Days 11–15', 38),
  ('Day 13 · Passage 3: The significant role of mother tongue language in education', 'day13-p3-the_significant_role_of_mother_tongue_language_in_education.html', '/practice/reading-single/day13-p3-the_significant_role_of_mother_tongue_language_in_education.html', 657251, 'Single Reading Passages · Days 11–15', 39),
  ('Day 14 · Passage 1: Studies in the History of Art and Visual Culture', 'day14-p1-studies_in_the_history_of_art_and_visual_culture.html', '/practice/reading-single/day14-p1-studies_in_the_history_of_art_and_visual_culture.html', 652454, 'Single Reading Passages · Days 11–15', 40),
  ('Day 14 · Passage 2: Learning from the Romans', 'day14-p2-learning_from_the_romans.html', '/practice/reading-single/day14-p2-learning_from_the_romans.html', 653733, 'Single Reading Passages · Days 11–15', 41),
  ('Day 14 · Passage 3: Blind to Change', 'day14-p3-blind_to_change.html', '/practice/reading-single/day14-p3-blind_to_change.html', 655438, 'Single Reading Passages · Days 11–15', 42),
  ('Day 15 · Passage 1: A Brief History of Humans and Food', 'day15-p1-a_brief_history_of_humans_and_food.html', '/practice/reading-single/day15-p1-a_brief_history_of_humans_and_food.html', 650620, 'Single Reading Passages · Days 11–15', 43),
  ('Day 15 · Passage 2: What is an unfair advantage in sport?', 'day15-p2-what_is_an_unfair_advantage_in_sport.html', '/practice/reading-single/day15-p2-what_is_an_unfair_advantage_in_sport.html', 652938, 'Single Reading Passages · Days 11–15', 44),
  ('Day 15 · Passage 3: What makes us human?', 'day15-p3-what_makes_us_human.html', '/practice/reading-single/day15-p3-what_makes_us_human.html', 654718, 'Single Reading Passages · Days 11–15', 45),
  ('Day 16 · Passage 1: The history of the Pencil', 'day16-p1-the_history_of_the_pencil.html', '/practice/reading-single/day16-p1-the_history_of_the_pencil.html', 648996, 'Single Reading Passages · Days 16–20', 46),
  ('Day 16 · Passage 2: Boring buildings', 'day16-p2-boring_buildings.html', '/practice/reading-single/day16-p2-boring_buildings.html', 651294, 'Single Reading Passages · Days 16–20', 47),
  ('Day 16 · Passage 3: Mapping the Mind', 'day16-p3-mapping_the_mind.html', '/practice/reading-single/day16-p3-mapping_the_mind.html', 652947, 'Single Reading Passages · Days 16–20', 48),
  ('Day 17 · Passage 1: The Seven Voyages of Admiral Zheng He', 'day17-p1-the_seven_voyages_of_admiral_zheng_he.html', '/practice/reading-single/day17-p1-the_seven_voyages_of_admiral_zheng_he.html', 648573, 'Single Reading Passages · Days 16–20', 49),
  ('Day 17 · Passage 2: A great leap forward', 'day17-p2-a_great_leap_forward.html', '/practice/reading-single/day17-p2-a_great_leap_forward.html', 653390, 'Single Reading Passages · Days 16–20', 50),
  ('Day 17 · Passage 3: The Analysis of Fear', 'day17-p3-the_analysis_of_fear.html', '/practice/reading-single/day17-p3-the_analysis_of_fear.html', 653769, 'Single Reading Passages · Days 16–20', 51),
  ('Day 18 · Passage 1: How to find your way out of a food desert', 'day18-p1-how_to_find_your_way_out_of_a_food_desert.html', '/practice/reading-single/day18-p1-how_to_find_your_way_out_of_a_food_desert.html', 649972, 'Single Reading Passages · Days 16–20', 52),
  ('Day 18 · Passage 2: A study of western celebrity', 'day18-p2-a_study_of_western_celebrity.html', '/practice/reading-single/day18-p2-a_study_of_western_celebrity.html', 650981, 'Single Reading Passages · Days 16–20', 53),
  ('Day 18 · Passage 3: The power of persuasion', 'day18-p3-the_power_of_persuasion.html', '/practice/reading-single/day18-p3-the_power_of_persuasion.html', 654538, 'Single Reading Passages · Days 16–20', 54),
  ('Day 19 · Passage 1: Evolution of the Calculator', 'day19-p1-evolution_of_the_calculator.html', '/practice/reading-single/day19-p1-evolution_of_the_calculator.html', 648905, 'Single Reading Passages · Days 16–20', 55),
  ('Day 19 · Passage 2: Decision Fatigue', 'day19-p2-decision_fatigue.html', '/practice/reading-single/day19-p2-decision_fatigue.html', 652597, 'Single Reading Passages · Days 16–20', 56),
  ('Day 19 · Passage 3: Looking at daily life in ancient Rome', 'day19-p3-looking_at_daily_life_in_ancient_rome.html', '/practice/reading-single/day19-p3-looking_at_daily_life_in_ancient_rome.html', 655385, 'Single Reading Passages · Days 16–20', 57),
  ('Day 20 · Passage 1: A survivor''s story', 'day20-p1-a_survivor_s_story.html', '/practice/reading-single/day20-p1-a_survivor_s_story.html', 648336, 'Single Reading Passages · Days 16–20', 58),
  ('Day 20 · Passage 1 (2nd): The Origins of Weather Forecasting', 'day20-p1b-the_origins_of_weather_forecasting.html', '/practice/reading-single/day20-p1b-the_origins_of_weather_forecasting.html', 650673, 'Single Reading Passages · Days 16–20', 59),
  ('Day 20 · Passage 2: Paternity Leave', 'day20-p2-paternity_leave.html', '/practice/reading-single/day20-p2-paternity_leave.html', 652481, 'Single Reading Passages · Days 16–20', 60),
  ('Day 20 · Passage 2 (2nd): The Myth of the Eight-hour Sleep', 'day20-p2b-the_myth_of_the_eight_hour_sleep.html', '/practice/reading-single/day20-p2b-the_myth_of_the_eight_hour_sleep.html', 653417, 'Single Reading Passages · Days 16–20', 61),
  ('Day 20 · Passage 3: Planet Earth’s blue heart', 'day20-p3-planet_earth_s_blue_heart.html', '/practice/reading-single/day20-p3-planet_earth_s_blue_heart.html', 654358, 'Single Reading Passages · Days 16–20', 62)
) as v(title, file_name, url, size, collection, pos)
where not exists (select 1 from public.materials m where m.url = v.url);
