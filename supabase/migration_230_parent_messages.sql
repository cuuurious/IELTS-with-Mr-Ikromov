-- migration_230_parent_messages.sql (2 Jan 2027)
-- Parent SMS before every lesson. Sends NOTHING by itself: the new switch starts OFF, on trial, in test mode.
--   1. switches off the old 9:00 homework SMS job;  2. new columns, tables and settings;
--   3. the 200 texts;  4. parent_msg_facts(): which parent gets which kind of message.
-- The timer that calls it is a separate file: migration_231_parent_messages_timer.sql (run it last).
-- Safe to run more than once.

begin;

-- PART 1: tables and settings -------------------------------------------
select cron.unschedule(jobid) from cron.job where jobname = 'parent-sms-daily';

update public.parent_sms_settings
   set enabled = false,
       -- a test line is cleared, a real missed-homework text stays
       template = case when template like '%{student}%' then template else '' end
 where id = 1;

-- 2. parent_phones: language, child name, pause, confirmation -----------------
alter table public.parent_phones
  add column if not exists lang text not null default 'uz',
  add column if not exists child_name text not null default '',
  add column if not exists paused boolean not null default false,
  add column if not exists confirmed_at timestamptz;

alter table public.parent_phones drop constraint if exists parent_phones_lang_check;
alter table public.parent_phones
  add constraint parent_phones_lang_check check (lang in ('uz', 'ru'));

-- Names already saved: curly apostrophes become plain, Cyrillic names mean a Russian SMS.
update public.parent_phones set parent_name = translate(parent_name, '‘’ʻʼ`', repeat('''', 5)) where parent_name !~ '^[ -~]*$';
update public.parent_phones set lang = 'ru' where lang = 'uz' and parent_name !~ '^[ -~]*$';

-- Uzbek rows: only plain ASCII (letters, digits, space, apostrophe, hyphen...). A Cyrillic or curly-apostrophe
-- name would turn a 1-part Uzbek SMS into a 70-character Unicode SMS. Russian rows may use Cyrillic names
-- (a Russian SMS is Unicode anyway). Russian texts use the name only in the nominative case, so type it as
-- it is said when addressing someone, e.g. "Марина" or "Марина Ивановна".
alter table public.parent_phones drop constraint if exists parent_phones_child_name_ascii;
alter table public.parent_phones
  add constraint parent_phones_child_name_ascii check (lang = 'ru' or child_name ~ '^[ -~]*$');
alter table public.parent_phones drop constraint if exists parent_phones_parent_name_ascii;
alter table public.parent_phones
  add constraint parent_phones_parent_name_ascii check (lang = 'ru' or parent_name ~ '^[ -~]*$');

comment on column public.parent_phones.child_name is
  'First name of the student exactly as written in the SMS (profiles.full_name has no fixed order).';
comment on column public.parent_phones.parent_name is
  'How the parent is addressed, e.g. "Dilnoza opa" or "Karim aka". Used as is after "Hurmatli".';

-- 3. Templates -----------------------------------------------------------------
create table if not exists public.parent_msg_templates (
  id uuid primary key default gen_random_uuid(),
  -- A all done, B one lesson left, C two or more left, D not active for 7+ days, E record / progress
  situation text not null check (situation in ('A', 'B', 'C', 'D', 'E')),
  lang text not null check (lang in ('uz', 'ru')),
  pos smallint not null check (pos between 1 and 20),
  -- only for E: streak = needs 3+ lessons in a row on time, progress = needs a higher score than the lesson before,
  -- either = true in both cases
  e_kind text check (e_kind in ('streak', 'progress', 'either')),
  -- facts that must exist for this text to be allowed: ball (points of the last lesson, > 0),
  -- oldingi (points of the lesson before), seriya (length of the on-time streak)
  needs text[] not null default '{}' check (needs <@ array['ball', 'oldingi', 'seriya']::text[]),
  body text not null check (char_length(body) between 20 and 400),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (situation, lang, pos),
  -- Uzbek texts must stay plain ASCII so that one SMS = 160 characters
  check (lang <> 'uz' or body ~ '^[ -~]*$')
);

alter table public.parent_msg_templates enable row level security;

drop policy if exists parent_msg_templates_select on public.parent_msg_templates;
create policy parent_msg_templates_select on public.parent_msg_templates
  for select to authenticated using ((select public.is_teacher()));

grant select on public.parent_msg_templates to authenticated;

-- 4. Log: what was sent and why ------------------------------------------------
alter table public.parent_sms_log
  add column if not exists template_id uuid references public.parent_msg_templates(id) on delete set null,
  add column if not exists situation text,
  add column if not exists lang text,
  add column if not exists segments smallint,
  add column if not exists facts jsonb;

create index if not exists parent_sms_log_template_idx on public.parent_sms_log (template_id);
create index if not exists parent_sms_log_student_created_idx on public.parent_sms_log (student_id, created_at desc);

alter table public.parent_sms_log drop constraint if exists parent_sms_log_kind_check;
alter table public.parent_sms_log
  add constraint parent_sms_log_kind_check
  check (kind in ('auto', 'manual', 'test', 'thanks', 'custom', 'report', 'lesson', 'dry_run'));   -- 'report' = monthly reports (migration_107), must stay

alter table public.parent_sms_log drop constraint if exists parent_sms_log_status_check;
alter table public.parent_sms_log
  add constraint parent_sms_log_status_check
  check (status in ('sending', 'sent', 'failed', 'skipped'));

-- One lesson message per student per day, and one dry-run row per student per day.
create unique index if not exists parent_sms_log_lesson_once_per_day
  on public.parent_sms_log (student_id, for_date) where kind = 'lesson' and status <> 'failed';   -- a refused SMS does not block a new try
create unique index if not exists parent_sms_log_dry_run_once_per_day
  on public.parent_sms_log (student_id, for_date) where kind = 'dry_run';

-- 5. Settings (one row) --------------------------------------------------------------
create table if not exists public.parent_msg_settings (
  id smallint primary key default 1 check (id = 1),
  -- kill switch: nothing is sent while false
  enabled boolean not null default false,
  -- dry run: decide and write the log, but send nothing
  dry_run boolean not null default true,
  -- test mode: every SMS goes to test_phone instead of the parent
  test_mode boolean not null default true,
  test_phone text check (test_phone is null or test_phone ~ '^998[0-9]{9}$'),
  -- send this many hours before the lesson, but never earlier than not_before (Tashkent time)
  hours_before smallint not null default 3 check (hours_before between 1 and 12),
  not_before time not null default '08:00',
  -- at most this many "B/C/D" (not good news) messages per parent per week
  max_negative_per_week smallint not null default 2 check (max_negative_per_week between 0 and 7),
  -- A student whose ONLY unfinished lesson is the one due at today's class:
  --   false = no message (we cannot truthfully say "all done"); true = a "one lesson left" (B) message
  due_today_as_b boolean not null default false,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.parent_msg_settings (id) values (1) on conflict (id) do nothing;
create index if not exists parent_msg_settings_updated_by_idx on public.parent_msg_settings (updated_by);

create or replace function public.touch_parent_msg_settings()
returns trigger
language plpgsql
set search_path = public
as $function$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$function$;

drop trigger if exists trg_touch_parent_msg_settings on public.parent_msg_settings;
create trigger trg_touch_parent_msg_settings
  before update on public.parent_msg_settings
  for each row execute function public.touch_parent_msg_settings();

alter table public.parent_msg_settings enable row level security;

drop policy if exists parent_msg_settings_select on public.parent_msg_settings;
create policy parent_msg_settings_select on public.parent_msg_settings
  for select to authenticated using ((select public.is_teacher()));

drop policy if exists parent_msg_settings_update on public.parent_msg_settings;
create policy parent_msg_settings_update on public.parent_msg_settings
  for update to authenticated
  using ((select public.is_teacher()))
  with check ((select public.is_teacher()));

grant select, update on public.parent_msg_settings to authenticated;

notify pgrst, 'reload schema';

-- PART 2: the 200 texts --------------------------------------------------
insert into public.parent_msg_templates (situation, lang, pos, e_kind, needs, body) values
('A','uz',1,null,array['ball']::text[],$m${ota}, assalomu alaykum! {ism} barcha dars topshiriqlarini tugatdi va oxirgi darsda {ball} ball to'pladi. Ofarin! MrIkromov's IELTS$m$),
('A','uz',2,null,array['ball']::text[],$m$Assalomu alaykum, {ota}! {ism} hamma darslarni to'liq tugatgan. Oxirgi darsdagi natijasi: {ball} ball. Qoyil! MrIkromov's IELTS$m$),
('A','uz',3,null,array['ball']::text[],$m${ota}, {ism} juda yaxshi ishlayapti: oxirgi darsda {ball} ball to'pladi. Uni ko'proq maqtab qo'ying! MrIkromov's IELTS$m$),
('A','uz',4,null,array['ball']::text[],$m$Hurmatli {ota}! {ism} barcha topshiriqlarni bajardi, {dars}ga tayyor. Oxirgi dars uchun {ball} ball oldi. MrIkromov's IELTS$m$),
('A','uz',5,null,array['ball']::text[],$m${ota}, yaxshi xabar: {ism} hamma dars topshiriqlarini tugatdi va {ball} ball oldi. Sizga ham rahmat! MrIkromov's IELTS$m$),
('A','uz',6,null,'{}'::text[],$m$Assalomu alaykum! {ism} dars topshiriqlarini to'liq bajardi. {ota}, farzandingiz bilan faxrlansa arziydi. MrIkromov's IELTS$m$),
('A','uz',7,null,array['ball']::text[],$m${ota}, {ism}ning topshiriqlari tayyor, oxirgi darsda {ball} ball to'pladi. U {dars}ga ishonch bilan keladi. Rahmat! MrIkromov's IELTS$m$),
('A','uz',8,null,array['ball']::text[],$m$Hurmatli {ota}! {ism} barcha darslarni tugatdi va {ball} ball yig'di. Ajoyib natija, tabriklaymiz! MrIkromov's IELTS$m$),
('A','uz',9,null,'{}'::text[],$m$Assalomu alaykum, {ota}! {ism} hamma dars topshiriqlarini bajardi. Unga bir og'iz yaxshi so'z ayting. MrIkromov's IELTS$m$),
('A','uz',10,null,array['ball']::text[],$m${ota}, {ism} darsga yaxshi tayyorlandi: topshiriqlar tugagan, oxirgi dars uchun {ball} ball. Bunday o'quvchi bilan ishlash quvonch! MrIkromov's IELTS$m$),
('A','uz',11,null,array['ball']::text[],$m$Hurmatli {ota}, {ism} hamma darslarni to'liq tugatdi va {ball} ball oldi. Doimiy mehnat natija beradi! MrIkromov's IELTS$m$),
('A','uz',12,null,'{}'::text[],$m${ota}, assalomu alaykum. {ism} barcha dars topshiriqlarini tugatdi. Uning mas'uliyati yoqdi! MrIkromov's IELTS$m$),
('A','uz',13,null,array['ball']::text[],$m$Assalomu alaykum! {ism} oxirgi darsda {ball} ball to'pladi, {ota}. {dars}da uni kutamiz. Bravo! MrIkromov's IELTS$m$),
('A','uz',14,null,'{}'::text[],$m${ota}, {ism} dars topshiriqlarida hech narsani qoldirmadi. Shunday o'quvchi bilan ishlash yoqimli! MrIkromov's IELTS$m$),
('A','uz',15,null,array['ball']::text[],$m$Hurmatli {ota}! {ism} barcha topshiriqlarni bajarib, {ball} ball to'pladi. Sizning yordamingiz seziladi! MrIkromov's IELTS$m$),
('A','uz',16,null,array['ball']::text[],$m$Assalomu alaykum, {ota}! {ism} topshiriqlarni tugatib, darsga tayyor. Oxirgi dars: {ball} ball. Ofarin, tabriklaymiz! MrIkromov's IELTS$m$),
('A','uz',17,null,'{}'::text[],$m${ota}, {ism} o'z ustida yaxshi ishlayapti: hamma topshiriq tugagan. Shunday davom etsin! MrIkromov's IELTS$m$),
('A','uz',18,null,array['ball']::text[],$m$Hurmatli {ota}, {ism} hamma topshiriqni tugatdi, oxirgi darsda {ball} ball oldi. Yordamingiz katta o'rin tutadi! MrIkromov's IELTS$m$),
('A','uz',19,null,array['ball']::text[],$m${ota}, assalomu alaykum! {ism} barcha darslarni bajardi va {ball} ball to'pladi. Ajoyib natija, katta rahmat! MrIkromov's IELTS$m$),
('A','uz',20,null,'{}'::text[],$m$Assalomu alaykum! {ism} dars topshiriqlarini to'liq bajardi, {ota}. Shunday davom etsa, yutuqlar ko'p bo'ladi! MrIkromov's IELTS$m$),
('B','uz',1,null,'{}'::text[],$m${ota}, assalomu alaykum! {ism} yaxshi ishlayapti, bitta dars qoldi. Iltimos, {dars}gacha tugatishini eslatib qo'ying. MrIkromov's IELTS$m$),
('B','uz',2,null,'{}'::text[],$m$Assalomu alaykum, {ota}! {ism}ning bitta darsi tugallanmagan. Iltimos, bugun 20 daqiqa vaqt ajratishiga yordam bering. MrIkromov's IELTS$m$),
('B','uz',3,null,'{}'::text[],$m${ota}, {ism} deyarli hammasini bajardi. Iltimos, qolgan bitta darsni {dars}gacha tugatishini eslatib qo'ying. Rahmat! MrIkromov's IELTS$m$),
('B','uz',4,null,'{}'::text[],$m$Hurmatli {ota}! Ozgina qoldi: {ism}ning bitta darsi tugallanmagan. Iltimos, bugun tugatishiga e'tibor bering. Ishonamiz! MrIkromov's IELTS$m$),
('B','uz',5,null,'{}'::text[],$m${ota}, {ism} bitta darsning topshiriqlarini tugatmagan. Iltimos, bugun tugatishiga e'tibor bering, hammasi joyida bo'ladi. MrIkromov's IELTS$m$),
('B','uz',6,null,'{}'::text[],$m$Assalomu alaykum! {ism} deyarli tugatdi, {ota}: bitta dars qoldi. Iltimos, kichik eslatma bilan yordam bering. Rahmat! MrIkromov's IELTS$m$),
('B','uz',7,null,'{}'::text[],$m${ota}, {ism}ning bitta darsi tugallanmagan. Iltimos, unga ozgina vaqt ajratib bering, {dars}ga to'liq tayyor bo'ladi. MrIkromov's IELTS$m$),
('B','uz',8,null,'{}'::text[],$m$Hurmatli {ota}! {ism} darslarning deyarli hammasini tugatdi. Iltimos, oxirgisini ham tugatishiga yordam bering. MrIkromov's IELTS$m$),
('B','uz',9,null,'{}'::text[],$m$Assalomu alaykum, {ota}! {ism} yaxshi ishladi, bitta dars qoldi. Iltimos, unga dalda bering, u buni qila oladi! MrIkromov's IELTS$m$),
('B','uz',10,null,'{}'::text[],$m${ota}, {ism} yaxshi ketyapti, lekin bitta dars hali tugamagan. Iltimos, bugun tugatishini eslatib qo'ying, bu katta yordam. MrIkromov's IELTS$m$),
('B','uz',11,null,'{}'::text[],$m$Hurmatli {ota}! {ism} {dars}gacha bitta darsni tugatsa bas. Iltimos, unga ishonch bildiring va eslatib qo'ying. Rahmat! MrIkromov's IELTS$m$),
('B','uz',12,null,'{}'::text[],$m${ota}, {ism} deyarli hammasini qildi: faqat bitta dars qoldi. Iltimos, bir eslatma qiling, shu yetarli. Rahmat! MrIkromov's IELTS$m$),
('B','uz',13,null,'{}'::text[],$m$Assalomu alaykum, {ota}! {ism}ning ishi deyarli tugadi. Iltimos, bitta darsni tugatishiga ozgina e'tibor bering. MrIkromov's IELTS$m$),
('B','uz',14,null,'{}'::text[],$m${ota}, {ism} maqsadga juda yaqin: bitta dars qoldi. Iltimos, darsga to'liq tayyor kelishiga yordam bering! MrIkromov's IELTS$m$),
('B','uz',15,null,'{}'::text[],$m$Hurmatli {ota}! {ism} darslarning ko'pini tugatgan. Iltimos, qolgan bittasini {dars}gacha tugatishiga e'tibor bering. MrIkromov's IELTS$m$),
('B','uz',16,null,'{}'::text[],$m$Assalomu alaykum! {ism}ning bitta darsi tugallanmagan, {ota}. Iltimos, bugun eslatib qo'ysangiz, juda minnatdor bo'lamiz. MrIkromov's IELTS$m$),
('B','uz',17,null,'{}'::text[],$m${ota}, {ism} yaxshi o'qiyapti. Faqat bitta dars hali tugamagan. Iltimos, yumshoq qilib eslatib qo'ying. Rahmat! MrIkromov's IELTS$m$),
('B','uz',18,null,'{}'::text[],$m$Hurmatli {ota}! Oz qoldi: {ism} bitta darsni tugatsa, hammasi a'lo bo'ladi. Iltimos, unga dalda bering. Ishonamiz! MrIkromov's IELTS$m$),
('B','uz',19,null,'{}'::text[],$m$Assalomu alaykum, {ota}! {ism}ning bitta darsi hali kutyapti. Iltimos, unga dalda bering, tezda tugatadi. MrIkromov's IELTS$m$),
('B','uz',20,null,'{}'::text[],$m${ota}, {ism} deyarli hammasini tugatdi. Iltimos, bitta dars uchun ozgina vaqt ajratishini eslatib qo'ying. Qoyil unga! MrIkromov's IELTS$m$),
('C','uz',1,null,'{}'::text[],$m${ota}, assalomu alaykum! {ism}ning {qolgan} ta darsi tugallanmagan. Biz darsda yordam beramiz. Iltimos, uyda ham e'tibor bering. MrIkromov's IELTS$m$),
('C','uz',2,null,'{}'::text[],$m$Assalomu alaykum, {ota}! {ism} biroz ortda qolyapti: {qolgan} ta dars tugallanmagan. Iltimos, unga dalda bering, birga yetib olamiz. MrIkromov's IELTS$m$),
('C','uz',3,null,'{}'::text[],$m${ota}, {ism} {qolgan} ta darsdan ortda. Iltimos, kuniga 20 daqiqa ajratishiga yordam bering, yetib oladi. Birgalikda hal qilamiz! MrIkromov's IELTS$m$),
('C','uz',4,null,'{}'::text[],$m$Hurmatli {ota}! {ism}ning {qolgan} ta darsi qoldi. Iltimos, {dars}gacha unga ko'proq e'tibor bering. Yordamingiz muhim. MrIkromov's IELTS$m$),
('C','uz',5,null,'{}'::text[],$m${ota}, {ism}ning {qolgan} ta darsi tugallanmagan. Iltimos, uni koyimang, yumshoq gapiring: shunda yetib oladi. Biz ham yordam beramiz. MrIkromov's IELTS$m$),
('C','uz',6,null,'{}'::text[],$m$Assalomu alaykum, {ota}! {ism} {qolgan} ta darsda ortda qolmoqda. Biz yordam beramiz. Iltimos, siz ham unga dalda bering. MrIkromov's IELTS$m$),
('C','uz',7,null,'{}'::text[],$m$Hurmatli {ota}! {ism}ning {qolgan} ta darsi qolgan. Iltimos, bugun birga o'tirib, bittasini boshlashiga yordam bering. Rahmat! MrIkromov's IELTS$m$),
('C','uz',8,null,'{}'::text[],$m${ota}, {ism} {qolgan} ta darsni tugatmadi. U buni qila oladi, faqat odat kerak. Iltimos, kunda ozgina mashq qilishiga yordam bering. MrIkromov's IELTS$m$),
('C','uz',9,null,'{}'::text[],$m$Assalomu alaykum, {ota}! {ism} {qolgan} ta darsdan ortda. Iltimos, bugun bittasini boshlashiga yordam bering, bu katta qadam. MrIkromov's IELTS$m$),
('C','uz',10,null,'{}'::text[],$m${ota}, {ism}ning darslari yig'ilib qolgan ({qolgan} ta). Iltimos, vaqtini rejalashtirishga yordam bering. Biz ham yordam beramiz. MrIkromov's IELTS$m$),
('C','uz',11,null,'{}'::text[],$m$Hurmatli {ota}! {ism} {dars}gacha {qolgan} ta darsni tugatishi kerak. Iltimos, unga eslatib turing. Rahmat! MrIkromov's IELTS$m$),
('C','uz',12,null,'{}'::text[],$m${ota}, assalomu alaykum. {ism} ortda qolmasin deymiz: {qolgan} ta dars tugallanmagan. Iltimos, birgalikda hal qilaylik. MrIkromov's IELTS$m$),
('C','uz',13,null,'{}'::text[],$m$Assalomu alaykum! {ism}ning {qolgan} ta darsi tugallanmagan, {ota}. Iltimos, unga ishoning va dalda bering, u yetib oladi. MrIkromov's IELTS$m$),
('C','uz',14,null,'{}'::text[],$m$Hurmatli {ota}! {ism}ning {qolgan} ta darsi qolib ketdi. Iltimos, bugun unga vaqt ajrating, biz darsda yordam beramiz. MrIkromov's IELTS$m$),
('C','uz',15,null,'{}'::text[],$m${ota}, {ism} oxirgi darslarni tugatmadi ({qolgan} ta). Iltimos, yonida bo'ling: kichik qadamlar bilan yetib oladi. MrIkromov's IELTS$m$),
('C','uz',16,null,'{}'::text[],$m$Assalomu alaykum, {ota}! {ism}ning {qolgan} ta darsi tugallanmagan. Iltimos, har bir kichik qadamini maqtab turing, bu dalda beradi. MrIkromov's IELTS$m$),
('C','uz',17,null,'{}'::text[],$m${ota}, {ism} ortda qolmasligi uchun {qolgan} ta darsni tugatishi muhim. Iltimos, unga e'tibor bering, biz ham yordam beramiz. MrIkromov's IELTS$m$),
('C','uz',18,null,'{}'::text[],$m$Hurmatli {ota}! {qolgan} ta dars {ism}ni ortga tortyapti. Iltimos, kuniga 20 daqiqa ajratishiga yordam bering, bu katta yordam. MrIkromov's IELTS$m$),
('C','uz',19,null,'{}'::text[],$m$Assalomu alaykum, {ota}! {ism}ning {qolgan} ta darsi qolgan. Iltimos, o'qishga qaytishiga yordam bering, biz ham yordam beramiz. MrIkromov's IELTS$m$),
('C','uz',20,null,'{}'::text[],$m${ota}, {ism}ning {qolgan} ta darsi tugallanmagan. Iltimos, unga e'tibor bering, biz ham yonida bo'lamiz. Rahmat! MrIkromov's IELTS$m$),
('D','uz',1,null,'{}'::text[],$m${ota}, assalomu alaykum! {ism}ni saytda bir necha kundir ko'rmayapmiz. Hammasi joyidami? Darsga qaytishiga yordam bering. MrIkromov's IELTS$m$),
('D','uz',2,null,'{}'::text[],$m$Assalomu alaykum, {ota}! {ism} bir haftadan beri saytga kirmadi. Uni kutyapmiz, darsga qaytishiga yordam bering. MrIkromov's IELTS$m$),
('D','uz',3,null,'{}'::text[],$m${ota}, {ism} darslardan uzoqlashib qolmasin. Bugun kirib, bitta topshiriq qilsa ham, bu yaxshi boshlanish. MrIkromov's IELTS$m$),
('D','uz',4,null,'{}'::text[],$m$Hurmatli {ota}! {ism} saytga bir necha kundir kirmayapti. Qiyinchilik bo'lsa, birga hal qilamiz. Darsga kirishini eslating. MrIkromov's IELTS$m$),
('D','uz',5,null,'{}'::text[],$m${ota}, {ism} uzoq vaqtdan beri saytga kirmagan. Uni {dars}ga qaytishga undasangiz, xursand bo'lamiz. MrIkromov's IELTS$m$),
('D','uz',6,null,'{}'::text[],$m$Assalomu alaykum! {ism} darslardan chetda qolmasin, {ota}. Yana darsga qo'shilishiga yordam bersangiz, xursand bo'lamiz. MrIkromov's IELTS$m$),
('D','uz',7,null,'{}'::text[],$m$Hurmatli {ota}! {ism} bir necha kundan beri saytga kirmayapti. Iltimos, bugun darsga kirishiga e'tibor bering. MrIkromov's IELTS$m$),
('D','uz',8,null,'{}'::text[],$m${ota}, {ism} darsdan uzilib qolyapti. Hozir qaytsa, yetib olish oson. Iltimos, unga ayting! MrIkromov's IELTS$m$),
('D','uz',9,null,'{}'::text[],$m$Assalomu alaykum, {ota}! {ism} bir haftadan ko'p saytga kirmadi. Vaqt topolmasa, rejani birga tuzamiz. MrIkromov's IELTS$m$),
('D','uz',10,null,'{}'::text[],$m${ota}, {ism}ning o'qishi to'xtab qolgandek. Bugun 10 daqiqa bo'lsa ham kirsin, boshlash muhim. MrIkromov's IELTS$m$),
('D','uz',11,null,'{}'::text[],$m$Hurmatli {ota}! {ism} uzoq vaqt saytda ishlamadi. Uni yana izga solishga yordam bering. MrIkromov's IELTS$m$),
('D','uz',12,null,'{}'::text[],$m$Assalomu alaykum! {ism} saytga kirmayapti, {ota}. Hammasi yaxshimi? Biz yordamga tayyormiz. MrIkromov's IELTS$m$),
('D','uz',13,null,'{}'::text[],$m${ota}, {ism}ni darslarda ko'rmay qoldik. Qaytishi uchun eshik doim ochiq. Iltimos, u bilan gaplashing. MrIkromov's IELTS$m$),
('D','uz',14,null,'{}'::text[],$m$Hurmatli {ota}! {ism} bir necha kundan beri saytga kirmadi. Uning qaytishini kutyapmiz, dalda bering. MrIkromov's IELTS$m$),
('D','uz',15,null,'{}'::text[],$m$Assalomu alaykum, {ota}! {ism}ning o'qishi biroz sustlashdi. Iltimos, unga dalda bering, biz darsda yordam beramiz. MrIkromov's IELTS$m$),
('D','uz',16,null,'{}'::text[],$m${ota}, {ism} uzoq vaqtdan beri darslarni ochmagan. Bugun qaytsa, hammasini tushuntirib beramiz. MrIkromov's IELTS$m$),
('D','uz',17,null,'{}'::text[],$m$Hurmatli {ota}! {ism} bir necha kundan beri saytga kirmadi, unga eslatma kerak. Sizning eslatmangiz katta yordam bo'ladi. MrIkromov's IELTS$m$),
('D','uz',18,null,'{}'::text[],$m$Assalomu alaykum, {ota}! Biz {ism}ni uzoq vaqtdan beri saytda ko'rmadik. Darslarga qaytishiga yordam bering. MrIkromov's IELTS$m$),
('D','uz',19,null,'{}'::text[],$m${ota}, {ism}ning o'rni bizda saqlanib turibdi. Darsga qaytishiga dalda bering, biz hamma yordamni beramiz. MrIkromov's IELTS$m$),
('D','uz',20,null,'{}'::text[],$m$Hurmatli {ota}! {ism} uchun qaytish hech qachon kech emas. Bugun boshlasa, yetib oladi. Yordam bering! MrIkromov's IELTS$m$),
('E','uz',1,'streak',array['ball','seriya']::text[],$m$Assalomu alaykum, {ota}! {ism} {seriya} ta darsni ketma-ket o'z vaqtida tugatdi va oxirgisida {ball} ball oldi. Ajoyib odat! MrIkromov's IELTS$m$),
('E','uz',2,'streak',array['seriya']::text[],$m${ota}, {ism} {seriya} ta darsni ketma-ket o'z vaqtida tugatdi. Bu ajoyib natija. Biz u bilan faxrlanamiz! MrIkromov's IELTS$m$),
('E','uz',3,'streak',array['ball','seriya']::text[],$m${ota}, {ism} yaxshi ishlayapti: {seriya} ta dars ketma-ket o'z vaqtida, oxirgisida {ball} ball. Yordamingiz uchun rahmat! MrIkromov's IELTS$m$),
('E','uz',4,'streak',array['ball','seriya']::text[],$m${ota}, {ism} yangi marraga erishdi: {seriya} ta dars ketma-ket o'z vaqtida, oxirgisida {ball} ball. U bilan faxrlansa arziydi! MrIkromov's IELTS$m$),
('E','uz',5,'streak',array['seriya']::text[],$m${ota}, {ism}ning yaxshi odati shakllanyapti: {seriya} ta darsni ketma-ket o'z vaqtida tugatdi. Ofarin! MrIkromov's IELTS$m$),
('E','uz',6,'streak',array['ball','seriya']::text[],$m$Hurmatli {ota}! {ism} {seriya} ta darsni ketma-ket kechiktirmadi va {ball} ball oldi. Bunday mas'uliyatga qoyil! MrIkromov's IELTS$m$),
('E','uz',7,'streak',array['ball','seriya']::text[],$m$Assalomu alaykum! {ism} {seriya} ta darsni ketma-ket o'z vaqtida tugatdi, {ota}. Oxirgi dars: {ball} ball. Bravo! MrIkromov's IELTS$m$),
('E','uz',8,'streak',array['seriya']::text[],$m$Hurmatli {ota}! {ism} {seriya} ta darsni ketma-ket o'z vaqtida tugatdi. Bir og'iz maqtov unga yanada kuch beradi. MrIkromov's IELTS$m$),
('E','uz',9,'progress',array['ball','oldingi']::text[],$m${ota}, assalomu alaykum! {ism} oxirgi darsda {ball} ball to'pladi, oldingisida {oldingi} ball edi. Zo'r, biz u bilan faxrlanamiz! MrIkromov's IELTS$m$),
('E','uz',10,'progress',array['ball','oldingi']::text[],$m$Assalomu alaykum, {ota}! {ism}ning natijasi {oldingi} balldan {ball} ballga ko'tarildi. Qoyil! MrIkromov's IELTS$m$),
('E','uz',11,'progress',array['ball','oldingi']::text[],$m${ota}, {ism}ning natijasi yaxshilandi: {oldingi} balldan {ball} ballga. Uni qo'llab turganingiz uchun rahmat! MrIkromov's IELTS$m$),
('E','uz',12,'progress',array['ball']::text[],$m$Hurmatli {ota}! {ism} oxirgi darsda oldingisidan ko'proq ball to'pladi: {ball}. Bir og'iz maqtov unga yanada kuch beradi. MrIkromov's IELTS$m$),
('E','uz',13,'progress',array['ball','oldingi']::text[],$m${ota}, {ism} yaxshi rivojlanmoqda! Oxirgi dars: {ball} ball, oldingisi: {oldingi}. Biz u bilan faxrlanamiz. MrIkromov's IELTS$m$),
('E','uz',14,'progress',array['ball','oldingi']::text[],$m$Hurmatli {ota}! {ism}ning o'sishi ko'zga tashlanmoqda: {oldingi} balldan {ball} ballga. Bir yaxshi so'z unga yanada kuch beradi. MrIkromov's IELTS$m$),
('E','uz',15,'progress',array['ball','oldingi']::text[],$m${ota}, {ism} natijasini yaxshiladi: {oldingi} ball o'rniga {ball} ball. Bravo! Tabriklaymiz va sizga rahmat! MrIkromov's IELTS$m$),
('E','uz',16,'progress',array['ball']::text[],$m$Assalomu alaykum! {ism} so'nggi darsda {ball} ball to'pladi, bu oldingisidan yuqori, {ota}. Shu ruhda davom etsin! MrIkromov's IELTS$m$),
('E','uz',17,'progress',array['ball']::text[],$m$Assalomu alaykum, {ota}! {ism}ning o'z ustida ishlagani natijada ko'rinmoqda: {ball} ball. Ofarin unga! MrIkromov's IELTS$m$),
('E','uz',18,'either',array['ball']::text[],$m$Hurmatli {ota}! {ism}ning mehnati natija bermoqda: oxirgi darsda {ball} ball. Qoyil, birga shu yo'lda davom etamiz. MrIkromov's IELTS$m$),
('E','uz',19,'either','{}'::text[],$m${ota}, {ism} hamma darsni tugatib, oldinga ketyapti. Sizning yordamingiz bunda katta o'rin tutadi. MrIkromov's IELTS$m$),
('E','uz',20,'either','{}'::text[],$m$Hurmatli {ota}! {ism} a'lo natijaga yaqinlashyapti. Bir og'iz maqtov unga yanada kuch beradi. MrIkromov's IELTS$m$),
('A','ru',1,null,array['ball']::text[],$m$Здравствуйте, {ota}! Все уроки завершены, {ism} — молодец! Баллы за последний урок: {ball}. Браво! MrIkromov's IELTS$m$),
('A','ru',2,null,array['ball']::text[],$m${ota}, добрый день! {ism} выполняет все уроки полностью. Баллы за последний урок: {ball}. Поздравляем! MrIkromov's IELTS$m$),
('A','ru',3,null,array['ball']::text[],$m${ota}, {ism} занимается очень хорошо: баллы за последний урок — {ball}. Пожалуйста, похвалите ребёнка! MrIkromov's IELTS$m$),
('A','ru',4,null,array['ball']::text[],$m$Здравствуйте, {ota}! {ism} успевает по всем заданиям. Баллы за последний урок: {ball}. MrIkromov's IELTS$m$),
('A','ru',5,null,array['ball']::text[],$m${ota}, хорошая новость: {ism} успевает по всем урокам, баллы за последний: {ball}. Спасибо за поддержку! MrIkromov's IELTS$m$),
('A','ru',6,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} полностью выполняет все уроки. Вашим ребёнком действительно можно гордиться! MrIkromov's IELTS$m$),
('A','ru',7,null,array['ball']::text[],$m${ota}, {ism} идёт на занятие {den} с готовыми заданиями. Баллы за последний урок: {ball}. Спасибо! MrIkromov's IELTS$m$),
('A','ru',8,null,array['ball']::text[],$m$Здравствуйте, {ota}! {ism} успевает по всем урокам, баллы: {ball}. Прекрасный результат! MrIkromov's IELTS$m$),
('A','ru',9,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} выполняет все задания. Пожалуйста, скажите ребёнку пару тёплых слов! MrIkromov's IELTS$m$),
('A','ru',10,null,array['ball']::text[],$m${ota}, {ism} хорошо готовится к занятиям: баллы за последний урок — {ball}. Работать вместе — радость! MrIkromov's IELTS$m$),
('A','ru',11,null,array['ball']::text[],$m$Здравствуйте, {ota}! {ism} успевает по всем урокам, баллы: {ball}. Труд приносит результат! MrIkromov's IELTS$m$),
('A','ru',12,null,'{}'::text[],$m$Здравствуйте, {ota}! Все уроки завершены. Нам очень нравится, как ответственно {ism} занимается! MrIkromov's IELTS$m$),
('A','ru',13,null,array['ball']::text[],$m$Здравствуйте, {ota}! {ism}: баллы за последний урок — {ball}. Ждём на занятии {den}. Браво! MrIkromov's IELTS$m$),
('A','ru',14,null,'{}'::text[],$m${ota}, {ism} не оставляет ни одного незавершённого урока! Работать вместе — большое удовольствие! MrIkromov's IELTS$m$),
('A','ru',15,null,array['ball']::text[],$m$Здравствуйте, {ota}! {ism} выполняет все уроки, баллы: {ball}. Ваша поддержка чувствуется! MrIkromov's IELTS$m$),
('A','ru',16,null,array['ball']::text[],$m${ota}, здравствуйте! {ism} успевает по всем заданиям. Баллы за последний урок: {ball}. Поздравляем! MrIkromov's IELTS$m$),
('A','ru',17,null,'{}'::text[],$m${ota}, {ism} хорошо работает над собой: все задания выполнены. Так держать! MrIkromov's IELTS$m$),
('A','ru',18,null,array['ball']::text[],$m$Здравствуйте, {ota}! {ism} выполняет все задания, баллы: {ball}. Ваша помощь очень важна! MrIkromov's IELTS$m$),
('A','ru',19,null,array['ball']::text[],$m${ota}, здравствуйте! {ism} завершает все уроки, баллы: {ball}. Отличный результат, спасибо вам! MrIkromov's IELTS$m$),
('A','ru',20,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} выполняет все задания. Если так пойдёт и дальше, успехов будет много! MrIkromov's IELTS$m$),
('B','ru',1,null,'{}'::text[],$m${ota}, здравствуйте! {ism}: остался один урок. Пожалуйста, напомните завершить его до занятия. MrIkromov's IELTS$m$),
('B','ru',2,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism}: остался один урок. Пожалуйста, помогите выделить 20 минут сегодня. MrIkromov's IELTS$m$),
('B','ru',3,null,'{}'::text[],$m${ota}, {ism} почти у цели! Пожалуйста, напомните завершить последний урок до занятия. Спасибо! MrIkromov's IELTS$m$),
('B','ru',4,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism}: остался всего один урок. Пожалуйста, поддержите сегодня. Мы верим! MrIkromov's IELTS$m$),
('B','ru',5,null,'{}'::text[],$m${ota}, {ism}: остался один урок. Пожалуйста, уделите этому внимание сегодня, и всё будет в порядке. MrIkromov's IELTS$m$),
('B','ru',6,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} почти у цели: остался один урок. Пожалуйста, мягко напомните. Спасибо! MrIkromov's IELTS$m$),
('B','ru',7,null,'{}'::text[],$m${ota}, {ism}: остался один урок. Пожалуйста, помогите найти время, и к занятию всё будет готово. MrIkromov's IELTS$m$),
('B','ru',8,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism}: почти все уроки завершены. Пожалуйста, помогите завершить последний. MrIkromov's IELTS$m$),
('B','ru',9,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} хорошо занимается, остался один урок. Пожалуйста, подбодрите: всё получится! MrIkromov's IELTS$m$),
('B','ru',10,null,'{}'::text[],$m${ota}, {ism} идёт вперёд, но один урок не завершён. Пожалуйста, напомните о нём: это большая помощь. MrIkromov's IELTS$m$),
('B','ru',11,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism}: до занятия остался один урок. Пожалуйста, скажите, что верите в успех. MrIkromov's IELTS$m$),
('B','ru',12,null,'{}'::text[],$m${ota}, {ism}: почти всё готово, остался один урок. Пожалуйста, напомните о нём. Спасибо! MrIkromov's IELTS$m$),
('B','ru',13,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} почти у финиша. Пожалуйста, уделите внимание последнему уроку. MrIkromov's IELTS$m$),
('B','ru',14,null,'{}'::text[],$m${ota}, {ism} совсем близко к цели: остался один урок. Пожалуйста, помогите подготовиться к занятию! MrIkromov's IELTS$m$),
('B','ru',15,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism}: большинство уроков завершено. Пожалуйста, напомните про последний. MrIkromov's IELTS$m$),
('B','ru',16,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism}: остался один урок. Пожалуйста, напомните сегодня, будем благодарны. MrIkromov's IELTS$m$),
('B','ru',17,null,'{}'::text[],$m${ota}, {ism} хорошо учится, не завершён лишь один урок. Пожалуйста, мягко напомните о нём. Спасибо! MrIkromov's IELTS$m$),
('B','ru',18,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism}: остался один урок. Пожалуйста, подбодрите ребёнка. Мы верим в него! MrIkromov's IELTS$m$),
('B','ru',19,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism}: один урок ещё ждёт. Пожалуйста, подбодрите, и всё быстро получится. MrIkromov's IELTS$m$),
('B','ru',20,null,'{}'::text[],$m${ota}, {ism} почти у цели. Пожалуйста, напомните выделить время на один урок. Так держать! MrIkromov's IELTS$m$),
('C','ru',1,null,'{}'::text[],$m${ota}, здравствуйте! {ism}: незавершённых уроков — {qolgan}. Мы поможем. Пожалуйста, поддержите. MrIkromov's IELTS$m$),
('C','ru',2,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} немного отстаёт: незавершённых уроков — {qolgan}. Пожалуйста, подбодрите! MrIkromov's IELTS$m$),
('C','ru',3,null,'{}'::text[],$m${ota}, {ism}: незавершённых уроков — {qolgan}. Пожалуйста, помогите выделять по 20 минут в день. MrIkromov's IELTS$m$),
('C','ru',4,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism}: незавершённых уроков — {qolgan}. Пожалуйста, уделите больше внимания. MrIkromov's IELTS$m$),
('C','ru',5,null,'{}'::text[],$m${ota}, {ism}: незавершённых уроков — {qolgan}. Пожалуйста, без упрёков, мягко поддержите ребёнка. MrIkromov's IELTS$m$),
('C','ru',6,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} отстаёт: незавершённых уроков — {qolgan}. Мы поможем. Пожалуйста, подбодрите. MrIkromov's IELTS$m$),
('C','ru',7,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism}: незавершённых уроков — {qolgan}. Пожалуйста, помогите начать один. MrIkromov's IELTS$m$),
('C','ru',8,null,'{}'::text[],$m${ota}, {ism}: незавершённых уроков — {qolgan}. Нужна лишь привычка. Пожалуйста, помогите её создать. MrIkromov's IELTS$m$),
('C','ru',9,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism}: незавершённых уроков — {qolgan}. Пожалуйста, начните сегодня с одного. MrIkromov's IELTS$m$),
('C','ru',10,null,'{}'::text[],$m${ota}, {ism}: уроки накопились (незавершённых: {qolgan}). Пожалуйста, помогите спланировать время. MrIkromov's IELTS$m$),
('C','ru',11,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism}: осталось завершить уроков — {qolgan}. Пожалуйста, напоминайте. Спасибо! MrIkromov's IELTS$m$),
('C','ru',12,null,'{}'::text[],$m${ota}, здравствуйте! {ism}: нужно завершить уроков — {qolgan}. Пожалуйста, помогите. Мы рядом! MrIkromov's IELTS$m$),
('C','ru',13,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism}: незавершённых уроков — {qolgan}. Пожалуйста, подбодрите: всё получится. MrIkromov's IELTS$m$),
('C','ru',14,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism}: незавершённых уроков — {qolgan}. Пожалуйста, найдите время сегодня. MrIkromov's IELTS$m$),
('C','ru',15,null,'{}'::text[],$m${ota}, {ism}: не завершены последние уроки ({qolgan}). Пожалуйста, будьте рядом: шаг за шагом догоним. MrIkromov's IELTS$m$),
('C','ru',16,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism}: незавершённых уроков — {qolgan}. Пожалуйста, хвалите за каждый шаг. MrIkromov's IELTS$m$),
('C','ru',17,null,'{}'::text[],$m${ota}, {ism}: незавершённых уроков — {qolgan}. Важно не отстать. Пожалуйста, уделите внимание. MrIkromov's IELTS$m$),
('C','ru',18,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism}: незавершённых уроков — {qolgan}. Пожалуйста, помогите: 20 минут в день. MrIkromov's IELTS$m$),
('C','ru',19,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism}: незавершённых уроков — {qolgan}. Пожалуйста, помогите вернуться к учёбе. MrIkromov's IELTS$m$),
('C','ru',20,null,'{}'::text[],$m${ota}, {ism}: незавершённых уроков — {qolgan}. Пожалуйста, уделите внимание, мы рядом. Спасибо! MrIkromov's IELTS$m$),
('D','ru',1,null,'{}'::text[],$m${ota}, здравствуйте! {ism} несколько дней не на сайте. Всё хорошо? Пожалуйста, помогите вернуться. MrIkromov's IELTS$m$),
('D','ru',2,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} не заходит на сайт уже неделю. Мы ждём. Пожалуйста, помогите вернуться. MrIkromov's IELTS$m$),
('D','ru',3,null,'{}'::text[],$m${ota}, {ism} давно не занимается. Пожалуйста, помогите сделать сегодня хотя бы одно задание. MrIkromov's IELTS$m$),
('D','ru',4,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} несколько дней не на сайте. Решим трудности вместе. Напомните, пожалуйста. MrIkromov's IELTS$m$),
('D','ru',5,null,'{}'::text[],$m${ota}, {ism} давно не заходит на сайт. Мы будем рады, если вы поддержите ребёнка и он вернётся. MrIkromov's IELTS$m$),
('D','ru',6,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} давно не на сайте. Пожалуйста, помогите вернуться к урокам. Мы рядом. MrIkromov's IELTS$m$),
('D','ru',7,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} несколько дней не заходит на сайт. Пожалуйста, напомните сегодня об уроках. MrIkromov's IELTS$m$),
('D','ru',8,null,'{}'::text[],$m${ota}, {ism} пока не занимается. Догнать сейчас легко. Пожалуйста, напомните зайти хотя бы на 10 минут! MrIkromov's IELTS$m$),
('D','ru',9,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} больше недели не заходит на сайт. Если не хватает времени, составим план. MrIkromov's IELTS$m$),
('D','ru',10,null,'{}'::text[],$m${ota}, {ism}: похоже, занятия остановились. Пусть сегодня будет хотя бы 10 минут: главное начать. MrIkromov's IELTS$m$),
('D','ru',11,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} давно не занимается на сайте. Пожалуйста, помогите вернуться к занятиям. MrIkromov's IELTS$m$),
('D','ru',12,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} не заходит на сайт. Всё ли хорошо? Мы готовы помочь. MrIkromov's IELTS$m$),
('D','ru',13,null,'{}'::text[],$m${ota}, {ism} давно не заходит к нам. Двери всегда открыты. Пожалуйста, поговорите о возвращении. MrIkromov's IELTS$m$),
('D','ru',14,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} несколько дней не заходит на сайт. Мы ждём ребёнка. Пожалуйста, поддержите. MrIkromov's IELTS$m$),
('D','ru',15,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} занимается реже. Пожалуйста, подбодрите, а на занятии мы поможем. MrIkromov's IELTS$m$),
('D','ru',16,null,'{}'::text[],$m${ota}, {ism} давно не открывает уроки. Если ребёнок вернётся сегодня, мы всё объясним. MrIkromov's IELTS$m$),
('D','ru',17,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} несколько дней не заходит на сайт. Ваше напоминание очень поможет ребёнку. MrIkromov's IELTS$m$),
('D','ru',18,null,'{}'::text[],$m$Здравствуйте, {ota}! {ism} давно не заходит на сайт. Пожалуйста, помогите ребёнку вернуться к урокам. MrIkromov's IELTS$m$),
('D','ru',19,null,'{}'::text[],$m${ota}, {ism}: место в группе сохранено. Пожалуйста, помогите вернуться к урокам, мы поддержим. MrIkromov's IELTS$m$),
('D','ru',20,null,'{}'::text[],$m$Здравствуйте, {ota}! Вернуться никогда не поздно. Если {ism} начнёт сегодня, догонит. Поддержите! MrIkromov's IELTS$m$),
('E','ru',1,'streak',array['ball','seriya']::text[],$m$Здравствуйте, {ota}! {ism}: уроков подряд вовремя — {seriya}, баллы за последний: {ball}. Отлично! MrIkromov's IELTS$m$),
('E','ru',2,'streak',array['seriya']::text[],$m${ota}, {ism}: уроков подряд вовремя — {seriya}. Прекрасный результат. Мы гордимся вашим ребёнком! MrIkromov's IELTS$m$),
('E','ru',3,'streak',array['ball','seriya']::text[],$m${ota}, {ism} занимается стабильно хорошо: уроков подряд вовремя — {seriya}, баллы за последний: {ball}. Спасибо! MrIkromov's IELTS$m$),
('E','ru',4,'streak',array['ball','seriya']::text[],$m${ota}, {ism}: новый рекорд! Уроков подряд вовремя: {seriya}, баллы: {ball}. Есть чем гордиться! MrIkromov's IELTS$m$),
('E','ru',5,'streak',array['seriya']::text[],$m${ota}, {ism} формирует хорошую привычку: уроков подряд вовремя — {seriya}. Браво! MrIkromov's IELTS$m$),
('E','ru',6,'streak',array['ball','seriya']::text[],$m$Здравствуйте, {ota}! {ism}: уроков подряд без опозданий — {seriya}, баллы: {ball}. Так держать! MrIkromov's IELTS$m$),
('E','ru',7,'streak',array['ball','seriya']::text[],$m$Здравствуйте, {ota}! {ism}: уроков подряд вовремя — {seriya}. Баллы за последний: {ball}. Браво! MrIkromov's IELTS$m$),
('E','ru',8,'streak',array['seriya']::text[],$m$Здравствуйте, {ota}! {ism}: уроков подряд вовремя — {seriya}. Доброе слово от вас добавит сил. MrIkromov's IELTS$m$),
('E','ru',9,'progress',array['ball','oldingi']::text[],$m${ota}, здравствуйте! {ism}: баллы за последний урок — {ball}, за предыдущий — {oldingi}. Мы гордимся! MrIkromov's IELTS$m$),
('E','ru',10,'progress',array['ball','oldingi']::text[],$m$Здравствуйте, {ota}! {ism} улучшает результат. Баллы: было {oldingi}, стало {ball}. Браво! MrIkromov's IELTS$m$),
('E','ru',11,'progress',array['ball','oldingi']::text[],$m${ota}, {ism} повышает результат. Баллы: было {oldingi}, стало {ball}. Спасибо за вашу поддержку! MrIkromov's IELTS$m$),
('E','ru',12,'progress',array['ball']::text[],$m$Здравствуйте, {ota}! {ism}: баллы выше, чем за прошлый урок: {ball}. Доброе слово даст сил. MrIkromov's IELTS$m$),
('E','ru',13,'progress',array['ball','oldingi']::text[],$m${ota}, {ism} делает заметные успехи! Баллы за последний урок: {ball}, за предыдущий: {oldingi}. Гордимся! MrIkromov's IELTS$m$),
('E','ru',14,'progress',array['ball','oldingi']::text[],$m$Здравствуйте, {ota}! {ism} заметно растёт: баллы были {oldingi}, стали {ball}. Похвалите ребёнка! MrIkromov's IELTS$m$),
('E','ru',15,'progress',array['ball','oldingi']::text[],$m${ota}, {ism} идёт вверх. Баллы: было {oldingi}, стало {ball}. Браво! Поздравляем и благодарим вас! MrIkromov's IELTS$m$),
('E','ru',16,'progress',array['ball']::text[],$m$Здравствуйте, {ota}! {ism}: баллы за последний урок — {ball}, это выше предыдущего. Так держать! MrIkromov's IELTS$m$),
('E','ru',17,'progress',array['ball']::text[],$m$Здравствуйте, {ota}! {ism} работает над собой, и это видно: баллы — {ball}. Отлично! MrIkromov's IELTS$m$),
('E','ru',18,'either',array['ball']::text[],$m$Здравствуйте, {ota}! {ism} трудится не зря: баллы за последний урок — {ball}. Продолжим вместе! MrIkromov's IELTS$m$),
('E','ru',19,'either','{}'::text[],$m${ota}, {ism} завершает все уроки и идёт вперёд. Ваша помощь здесь очень важна. MrIkromov's IELTS$m$),
('E','ru',20,'either','{}'::text[],$m$Здравствуйте, {ota}! {ism} приближается к отличному результату. Доброе слово даст ещё больше сил. MrIkromov's IELTS$m$)
on conflict (situation, lang, pos) do update set body = excluded.body, needs = excluded.needs, e_kind = excluded.e_kind;

-- PART 3: who gets which message ------------------------------------------
create or replace function public.parent_msg_facts(p_now timestamptz default now())
returns table (
  student_id uuid, group_id uuid, group_name text, child_name text, parent_name text, phone text, lang text,
  next_class timestamptz, not_before_at timestamptz, send_at timestamptz, situation text,
  e_kinds text[], has text[], qolgan int, streak int, ball int, oldingi int, inactive_days int, skip text
)
language sql
stable
security definer
set search_path = public
as $fn$
with cfg as (
  select coalesce((select hours_before from public.parent_msg_settings where id = 1), 3) as hours_before,
         coalesce((select not_before from public.parent_msg_settings where id = 1), time '08:00') as not_before,
         coalesce((select due_today_as_b from public.parent_msg_settings where id = 1), false) as due_today_as_b
),
enr as (
  select e.student_id, e.group_id, e.start_lesson, g.name as group_name,
         s.course_start, s.course_end,
         public.foundation_next_slot(e.group_id, p_now) as next_class,
         p.full_name, p.username
  from public.foundation_enrolment e
  join public.profiles p on p.id = e.student_id and p.role = 'student' and p.status = 'approved'
  join public.groups g on g.id = e.group_id and coalesce(g.parent_sms_enabled, true)
  join public.foundation_group_schedule s on s.group_id = e.group_id
  where g.name not in ('test', 'Practice Group')
),
les as (
  select e.student_id, e.group_id, l as lesson, e.next_class,
         public.foundation_lesson_status(e.student_id, e.group_id, l, p_now) as st,
         public.foundation_is_finished(e.student_id, l) as fin,
         public.foundation_due(e.student_id, e.group_id, l) as due
  from enr e cross join lateral generate_series(e.start_lesson, 36) as l
),
cnt as (
  select student_id, group_id,
         count(*) filter (where st <> 'locked' and not fin and due is not null and due < p_now) as due_unfinished,
         count(*) filter (where st <> 'locked' and not fin and due >= p_now and due <= next_class) as due_next,
         count(*) filter (where st <> 'locked' and not fin) as open_unfinished
  from les group by student_id, group_id
),
fin_l as (
  select fp.student_id, e.group_id, fp.lesson, fp.late,
         row_number() over (partition by fp.student_id, e.group_id order by fp.lesson desc) as rn,
         max(fp.lesson) over (partition by fp.student_id, e.group_id) as top
  from public.foundation_progress fp
  join enr e on e.student_id = fp.student_id and fp.lesson >= e.start_lesson
  where fp.finished_at is not null
),
streak as (
  select student_id, group_id, count(*) as n from (
    select f.*, min(case when f.late or f.lesson <> f.top - (f.rn - 1) then f.rn end)
                  over (partition by f.student_id, f.group_id) as firstbad
    from fin_l f
  ) u
  where rn < coalesce(firstbad, 100000)
  group by student_id, group_id
),
pts as (
  select f.student_id, f.group_id, f.rn,
         coalesce((select sum(cp.points) from public.fcourse_points cp
                   where cp.student_id = f.student_id and cp.lesson = f.lesson), 0) as p
  from fin_l f where f.rn <= 2
),
act as (
  select i.student_id, greatest(
           (select max(greatest(fp.opened_at, fp.class_done_at, fp.workbook_done_at)) from public.foundation_progress fp where fp.student_id = i.student_id),
           (select max(a.created_at) from public.fcourse_attempts a where a.student_id = i.student_id),
           (select max(cp.updated_at) from public.fcourse_progress cp where cp.student_id = i.student_id),
           (select max(r.started_at) from public.fcourse_essay_runs r where r.student_id = i.student_id),
           (select max(ds.last_seen_at) from public.device_sessions ds where ds.user_id = i.student_id)   -- site visits: the D texts say "not on the site"
         ) as last_act
  from (select distinct student_id from enr) i
),
base as (
  select e.*, c.due_unfinished, c.due_next, c.open_unfinished,
         coalesce(st.n, 0) as streak,
         (select p from pts where pts.student_id = e.student_id and pts.group_id = e.group_id and rn = 1) as last_pts,
         (select p from pts where pts.student_id = e.student_id and pts.group_id = e.group_id and rn = 2) as prev_pts,
         (select max(lesson) from fin_l f where f.student_id = e.student_id and f.group_id = e.group_id) as last_lesson,
         a.last_act,
         case when a.last_act is null then null else
           greatest(0,
             ((p_now at time zone 'Asia/Tashkent')::date - (a.last_act at time zone 'Asia/Tashkent')::date)
             - (select count(*) from generate_series((a.last_act at time zone 'Asia/Tashkent')::date,
                                                      (p_now at time zone 'Asia/Tashkent')::date - 1, interval '1 day') d
                where exists (select 1 from public.foundation_days_off o
                              where (o.group_id is null or o.group_id = e.group_id)
                                and d::date between o.from_date and o.to_date)))
         end as inactive_days
  from enr e
  left join cnt c on c.student_id = e.student_id and c.group_id = e.group_id
  left join streak st on st.student_id = e.student_id and st.group_id = e.group_id
  left join act a on a.student_id = e.student_id
),
sit as (
  select b.*,
    case
      when b.inactive_days >= 7 and b.open_unfinished > 0 then 'D'
      when b.due_unfinished >= 2 then 'C'
      when b.due_unfinished = 1 then 'B'
      when b.last_lesson is null then null
      when b.due_next = 1 and cfg.due_today_as_b then 'B'
      when b.due_next > 0 then null
      when b.streak >= 3 or (coalesce(b.last_pts, 0) > 0 and coalesce(b.prev_pts, 0) > 0 and b.last_pts >= b.prev_pts * 1.20) then 'E'
      else 'A'
    end as situation
  from base b cross join cfg
)
select s.student_id, s.group_id, s.group_name,
       coalesce(nullif(pp.child_name, ''), '') as child_name,
       coalesce(pp.parent_name, '') as parent_name,
       pp.phone, coalesce(pp.lang, 'uz') as lang,
       s.next_class,
       (((s.next_class at time zone 'Asia/Tashkent')::date + cfg.not_before) at time zone 'Asia/Tashkent') as not_before_at,
       greatest(s.next_class - make_interval(hours => cfg.hours_before),
                ((s.next_class at time zone 'Asia/Tashkent')::date + cfg.not_before) at time zone 'Asia/Tashkent') as send_at,
       s.situation,
       array_remove(array[
         case when s.streak >= 3 then 'streak' end,
         case when coalesce(s.last_pts, 0) > 0 and coalesce(s.prev_pts, 0) > 0 and s.last_pts >= s.prev_pts * 1.20 then 'progress' end
       ], null) as e_kinds,
       array_remove(array[
         case when coalesce(s.last_pts, 0) > 0 then 'ball' end,
         case when coalesce(s.prev_pts, 0) > 0 then 'oldingi' end,
         case when s.streak >= 3 then 'seriya' end
       ], null) as has,
       (case when s.situation = 'B' and s.due_unfinished = 0 then s.due_next else coalesce(s.due_unfinished, 0) end)::int as qolgan,
       s.streak::int as streak, coalesce(s.last_pts, 0)::int as ball, coalesce(s.prev_pts, 0)::int as oldingi,
       s.inactive_days::int as inactive_days,
       case
         when s.next_class is null then 'no_next_class'
         when (s.next_class at time zone 'Asia/Tashkent')::date > s.course_end then 'after_course_end'
         when (s.next_class at time zone 'Asia/Tashkent')::date <> (p_now at time zone 'Asia/Tashkent')::date then 'no_class_today'
         when pp.phone is null then 'no_phone'
         when not coalesce(pp.sms_enabled, true) or coalesce(pp.paused, false) then 'paused'
         when pp.confirmed_at is null then 'not_confirmed'
         when coalesce(pp.child_name, '') = '' then 'no_child_name'
         when s.situation is null and s.last_lesson is not null and s.due_next > 0 then 'today_lesson_open'
         when s.situation is null then 'no_situation'
         when p_now < greatest(s.next_class - make_interval(hours => cfg.hours_before),
                ((s.next_class at time zone 'Asia/Tashkent')::date + cfg.not_before) at time zone 'Asia/Tashkent') then 'too_early'
         when p_now >= s.next_class then 'class_started'
         else null
       end as skip
from sit s
cross join cfg
left join public.parent_phones pp on pp.student_id = s.student_id
$fn$;

revoke all on function public.parent_msg_facts(timestamptz) from public, anon, authenticated;
grant execute on function public.parent_msg_facts(timestamptz) to service_role;

commit;
