-- migration_208_ikrocoin.sql  (2027-01-02)
-- The IkroCoin pack with its number changed (207 was taken) and fixes, each marked "FIX" below.
-- IkroCoin: the new virtual currency. Everyone starts at 0. Old coins stay in coin_ledger as an archive and are NOT counted.
--
-- >>> REMINDER FOR MAVLUDA <<<
-- >>> The EARNING side is finished here. The SPENDING side is yours: decide what students can BUY with IkroCoin
-- >>> (shop items, backgrounds, courses, mock slots, speaking mock, ...), and at what prices. See IKROCOIN_SHOP_TO_DECIDE.md.
--
-- How it works
--  * ikro_ledger        every movement of IkroCoin (earn, spend, gift, refund). Students read only their own rows.
--  * ikro_prices        the price of every earning item (top-score price). Change a price here, nowhere else.
--  * ikro_settings      score levels, the AI-check floor, gift limit, and the coin NAME (one place in the database).
--  * ikro_paid          how much one student has already been paid for one item (first time full pay; a better retake pays only the difference).
--  * ikro_award()       the only function that pays for results. Called by the triggers below, never by the browser.
--  * Old code paths keep working: coin_add() / coin_balance_of() / coin_balances() now use the NEW ledger.
--    So group prize, homework on time, streak, buy_course, buy_speaking_mock and the mock slots all run in IkroCoin from 0.
--  * Old "earn" triggers on homework_attempts are removed (they paid the old amounts).
-- Nothing here touches students' homework, attempts, points (fcourse_points / pcourse_points) or stars.

begin;

-- ============ 1. Settings and prices ============
create table if not exists public.ikro_settings (
  id              integer primary key check (id = 1),
  coin_name       text    not null default 'IkroCoin',
  pct_full        numeric not null default 90,   -- 90-100% pays the full price
  pct_good        numeric not null default 70,   -- 70-89% pays mult_good
  pct_fair        numeric not null default 50,   -- 50-69% pays mult_fair, below pays 0
  mult_good       numeric not null default 0.70,
  mult_fair       numeric not null default 0.40,
  band_full       numeric not null default 7,    -- band 7+ full
  band_good       numeric not null default 6,    -- 6-6.5
  band_fair       numeric not null default 5,    -- 5-5.5
  floor_mult      numeric not null default 0.20, -- AI-checked Writing/Speaking below band 5 still pay this share
  word_review_daily_cap integer not null default 3,
  gift_max        integer not null default 500,
  updated_at      timestamptz not null default now()
);
insert into public.ikro_settings (id) values (1) on conflict do nothing;

create table if not exists public.ikro_prices (
  item_key   text primary key,
  area       text    not null,
  label      text    not null,
  top_amount integer not null check (top_amount >= 0),
  mode       text    not null check (mode in ('pct', 'band', 'auto', 'flat')),
  ai_floor   boolean not null default false,
  enabled    boolean not null default true,
  hooked     boolean not null default true,   -- false = decided but not connected to a trigger yet
  sort_order integer not null default 0,
  note       text,
  updated_at timestamptz not null default now()
);

insert into public.ikro_prices (item_key, area, label, top_amount, mode, ai_floor, enabled, hooked, sort_order, note) values
 ('reading_page',    'Practice bank', 'Reading question-type page',            5, 'pct',  false, true,  true,  10, null),
 ('reading_passage', 'Practice bank', 'Reading single passage',               10, 'pct',  false, true,  true,  11, null),
 ('reading_full',    'Practice bank', 'Full Reading test',                    30, 'pct',  false, true,  true,  12, null),
 ('listening_part',  'Practice bank', 'Listening part',                        5, 'pct',  false, true,  true,  20, null),
 ('listening_full',  'Practice bank', 'Full Listening test',                  20, 'pct',  false, true,  true,  21, 'a listening page with 30+ questions'),
 ('grammar_lesson',  'Practice bank', 'Grammar lesson',                        8, 'pct',  false, true,  true,  30, null),
 ('vocab_unit',      'Practice bank', 'Vocabulary unit',                       6, 'pct',  false, true,  true,  31, null),
 ('word_review',     'Practice bank', 'Word review session (max 3 a day)',     1, 'flat', false, true,  true,  32, 'cap in ikro_settings.word_review_daily_cap'),
 ('marathon',        'Practice bank', 'Daily marathon',                        2, 'pct',  false, true,  true,  33, null),
 ('writing_task1',   'AI checks',     'Writing Task 1 with AI check',         15, 'band', true,  true,  true,  40, null),
 ('writing_task2',   'AI checks',     'Writing Task 2 with AI check',         20, 'band', true,  true,  true,  41, null),
 ('speaking_part',   'AI checks',     'Speaking, one part with AI check',      8, 'band', true,  true,  true,  42, null),
 ('speaking_full',   'AI checks',     'Speaking, full practice test',         25, 'band', true,  false, false, 43, 'OPEN: how a full practice test is recorded; parts pay 8 each for now'),
 ('shadowing_clip',  'AI checks',     'Shadowing clip',                        5, 'pct',  false, false, false, 44, 'no clips yet'),
 ('mock_reading',    'Mocks',         'Reading mock',                         30, 'pct',  false, true,  true,  50, null),
 ('mock_listening',  'Mocks',         'Listening mock',                       30, 'pct',  false, true,  true,  51, null),
 ('mock_writing',    'Mocks',         'Writing mock',                         25, 'band', false, true,  true,  52, null),
 ('mock_speaking',   'Mocks',         'Speaking mock with examiner',          10, 'band', false, true,  true,  53, null),
 ('mock_full',       'Mocks',         'Full mock, all parts done (bonus)',    25, 'flat', false, true,  true,  54, null),
 ('f_read',          'Foundation',    'Reading section',                      10, 'pct',  false, true,  true,  60, 'class and workbook each pay'),
 ('f_listen',        'Foundation',    'Listening section',                    10, 'pct',  false, true,  true,  61, null),
 ('f_write',         'Foundation',    'Writing section',                      10, 'auto', true,  true,  true,  62, null),
 ('f_speak',         'Foundation',    'Speaking section',                     10, 'auto', true,  true,  true,  63, null),
 ('f_script',        'Foundation',    'Script section',                        6, 'pct',  false, true,  true,  64, null),
 ('f_translation',   'Foundation',    'Translation section',                   6, 'pct',  false, true,  true,  65, null),
 ('f_lb',            'Foundation',    'Language Box part',                     5, 'pct',  false, true,  true,  66, null),
 ('f_task1',         'Foundation',    'Task 1 part',                           6, 'auto', true,  true,  true,  67, null),
 ('f_article',       'Foundation',    'Article section',                       6, 'auto', false, true,  true,  68, null),
 ('f_lab',           'Foundation',    'Workbook Lab',                          6, 'pct',  false, true,  true,  69, null),
 ('f_ontime',        'Foundation',    'Lesson finished on time (bonus)',       5, 'flat', false, true,  true,  70, null),
 ('i_reading',       'Intensive',     'Reading part',                         20, 'pct',  false, true,  true,  80, null),
 ('i_listening',     'Intensive',     'Listening part',                       20, 'pct',  false, true,  true,  81, null),
 ('i_writing',       'Intensive',     'Writing part',                         25, 'band', true,  true,  true,  82, null),
 ('i_speaking',      'Intensive',     'Speaking part',                        25, 'band', true,  true,  true,  83, null),
 ('i_lb',            'Intensive',     'Language Box part',                     5, 'flat', false, true,  true,  84, null),
 ('i_finish',        'Intensive',     'All parts of a lesson finished',       20, 'flat', false, true,  true,  85, null),
 ('i_ontime',        'Intensive',     'Lesson handed in on time',             10, 'flat', false, true,  true,  86, null),
 ('best_band',       'Bonuses',       'New personal best IELTS band',         10, 'flat', false, false, false, 90, 'OPEN: the band is typed in by the student, so it is not checked; off until decided')
on conflict (item_key) do nothing;

-- ============ 2. The ledger ============
create table if not exists public.ikro_ledger (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  amount     integer not null check (amount <> 0),
  reason     text not null,
  ref_type   text not null,
  ref_key    text not null,
  item_key   text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  constraint ikro_ledger_once unique (user_id, ref_type, ref_key)
);
create index if not exists ikro_ledger_user_time on public.ikro_ledger (user_id, created_at desc);
create index if not exists ikro_ledger_type_time on public.ikro_ledger (ref_type, created_at);

create table if not exists public.ikro_paid (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  item_key   text not null,
  ref_key    text not null,
  paid       integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, item_key, ref_key)
);

alter table public.ikro_settings enable row level security;
alter table public.ikro_prices   enable row level security;
alter table public.ikro_ledger   enable row level security;
alter table public.ikro_paid     enable row level security;

drop policy if exists ikro_settings_read on public.ikro_settings;
create policy ikro_settings_read on public.ikro_settings for select to authenticated using (true);
drop policy if exists ikro_prices_read on public.ikro_prices;
create policy ikro_prices_read on public.ikro_prices for select to authenticated using (true);
drop policy if exists ikro_ledger_read on public.ikro_ledger;
create policy ikro_ledger_read on public.ikro_ledger for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_teacher()));
drop policy if exists ikro_paid_read on public.ikro_paid;
create policy ikro_paid_read on public.ikro_paid for select to authenticated using ((select public.is_teacher()));

-- nobody writes these tables from the browser: only the functions below (security definer)
revoke insert, update, delete on public.ikro_ledger, public.ikro_paid, public.ikro_prices, public.ikro_settings from anon, authenticated;

-- ============ 3. The maths ============
-- amount for a result: pct (0-100) or IELTS band
create or replace function public.ikro_amount(p_item text, p_pct numeric, p_band numeric)
 returns integer language plpgsql stable security definer set search_path to 'public'
as $f$
declare p public.ikro_prices%rowtype; s public.ikro_settings%rowtype; m numeric := 0; v_mode text;
begin
  select * into p from public.ikro_prices where item_key = p_item and enabled;
  if not found then return 0; end if;
  select * into s from public.ikro_settings where id = 1;
  v_mode := p.mode;
  if v_mode = 'auto' then v_mode := case when p_band is not null then 'band' else 'pct' end; end if;
  if v_mode = 'flat' then
    m := 1;
  elsif v_mode = 'pct' then
    if p_pct is null then return 0; end if;
    m := case when p_pct >= s.pct_full then 1 when p_pct >= s.pct_good then s.mult_good when p_pct >= s.pct_fair then s.mult_fair else 0 end;
  else
    if p_band is null then return 0; end if;
    m := case when p_band >= s.band_full then 1 when p_band >= s.band_good then s.mult_good when p_band >= s.band_fair then s.mult_fair
              when p.ai_floor then s.floor_mult else 0 end;
  end if;
  if m <= 0 or p.top_amount <= 0 then return 0; end if;
  return greatest(1, round(p.top_amount * m)::integer);
end $f$;

-- The one place that pays for results. First time: full pay for the result. Better retake: only the difference.
create or replace function public.ikro_award(p_user uuid, p_item text, p_ref text, p_pct numeric, p_band numeric, p_reason text)
 returns integer language plpgsql security definer set search_path to 'public'
as $f$
declare v_target integer; v_paid integer; v_diff integer;
begin
  if p_user is null or p_ref is null then return 0; end if;
  if not exists (select 1 from public.profiles where id = p_user and role = 'student') then return 0; end if;
  v_target := public.ikro_amount(p_item, p_pct, p_band);
  if v_target <= 0 then return 0; end if;
  insert into public.ikro_paid (user_id, item_key, ref_key, paid) values (p_user, p_item, p_ref, 0) on conflict do nothing;
  select paid into v_paid from public.ikro_paid where user_id = p_user and item_key = p_item and ref_key = p_ref for update;
  v_diff := v_target - coalesce(v_paid, 0);
  if v_diff <= 0 then return 0; end if;
  insert into public.ikro_ledger (user_id, amount, reason, ref_type, ref_key, item_key)
  values (p_user, v_diff, left(p_reason, 200), p_item, p_ref || '#' || v_target, p_item)
  on conflict on constraint ikro_ledger_once do nothing;
  update public.ikro_paid set paid = v_target, updated_at = now() where user_id = p_user and item_key = p_item and ref_key = p_ref;
  return v_diff;
end $f$;
revoke all on function public.ikro_award(uuid, text, text, numeric, numeric, text) from public, anon, authenticated;
revoke all on function public.ikro_amount(text, numeric, numeric) from public, anon;

-- ============ 4. Old coin functions now use the new ledger ============
create or replace function public.coin_add(p_user uuid, p_amount integer, p_reason text, p_ref_type text, p_ref_key text)
 returns boolean language plpgsql security definer set search_path to 'public'
as $f$
declare v_rows integer;
begin
  if p_amount = 0 then return false; end if;
  insert into public.ikro_ledger (user_id, amount, reason, ref_type, ref_key)
  values (p_user, p_amount, p_reason, p_ref_type, p_ref_key)
  on conflict on constraint ikro_ledger_once do nothing;
  get diagnostics v_rows = row_count;
  return v_rows > 0;
end $f$;

create or replace function public.coin_balance_of(p_user uuid)
 returns integer language sql stable security definer set search_path to 'public'
as $f$ select coalesce(sum(amount), 0)::integer from public.ikro_ledger where user_id = p_user; $f$;

-- FIX 1: history that starts before IkroCoin. Month reports for December, old weekly tables and "was last week's prize
-- already paid?" must still see the old coins, or December shows 0 and last week's prize is paid a second time.
create or replace view public.ikro_ledger_all as
  select user_id, amount, reason, ref_type, ref_key, created_at from public.coin_ledger
  union all
  select user_id, amount, reason, ref_type, ref_key, created_at from public.ikro_ledger;
revoke all on public.ikro_ledger_all from public, anon, authenticated;

-- every other function that reads the old ledger by name (month report, weekly points, to-do list, refunds, group prize)
do $mig$
declare r record; d text;
begin
  for r in select p.oid, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
            and p.proname not in ('coin_add', 'coin_balance_of')
            and pg_get_functiondef(p.oid) like '%coin_ledger%' loop
    d := replace(pg_get_functiondef(r.oid), 'coin_ledger',
                 case when r.proname in ('_month_report', 'weekly_points', 'claim_weekly_prizes') then 'ikro_ledger_all' else 'ikro_ledger' end);
    execute d;
    raise notice 'IkroCoin: % now reads ikro_ledger', r.proname;
  end loop;
end $mig$;

-- teacher list of balances (same columns as before)
create or replace function public.coin_balances()
 returns table(user_id uuid, full_name text, avatar_url text, balance integer, earned integer, spent integer)
 language plpgsql stable security definer set search_path to 'public'
as $f$
begin
  if not public.is_teacher() then raise exception 'Teachers only.'; end if;
  return query
  select p.id, p.full_name, p.avatar_url,
         coalesce(sum(l.amount), 0)::integer,
         coalesce(sum(l.amount) filter (where l.amount > 0), 0)::integer,
         coalesce(-sum(l.amount) filter (where l.amount < 0), 0)::integer
    from public.profiles p left join public.ikro_ledger l on l.user_id = p.id
   where p.role = 'student' and p.status = 'approved'
   group by p.id, p.full_name, p.avatar_url
   order by 4 desc, p.full_name;
end $f$;

-- ============ 5. Spending helpers for the shop (Mavluda) ============
-- student spends their own coins; raises if there is not enough. Returns the new balance.
create or replace function public.ikro_spend(p_amount integer, p_reason text, p_ref_type text, p_ref_key text)
 returns integer language plpgsql security definer set search_path to 'public'
as $f$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Please sign in again.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Bad amount.'; end if;
  if coalesce(btrim(p_ref_type), '') = '' or coalesce(btrim(p_ref_key), '') = '' then raise exception 'Missing reference.'; end if;
  perform pg_advisory_xact_lock(hashtext('coins:' || v_uid::text));
  if public.coin_balance_of(v_uid) < p_amount then
    raise exception 'You need % IkroCoin for this.', p_amount using errcode = 'P0001';
  end if;
  -- FIX 2: the same reference twice used to take nothing and still look like a successful purchase
  if not public.coin_add(v_uid, -p_amount, left(p_reason, 200), p_ref_type, p_ref_key) then
    raise exception 'You already bought this.' using errcode = 'P0001';
  end if;
  return public.coin_balance_of(v_uid);
end $f$;
revoke all on function public.ikro_spend(integer, text, text, text) from public, anon;
grant execute on function public.ikro_spend(integer, text, text, text) to authenticated;

-- teacher gives (or takes back) coins by hand, always with a reason
create or replace function public.ikro_gift(p_student uuid, p_amount integer, p_reason text)
 returns integer language plpgsql security definer set search_path to 'public'
as $f$
declare s public.ikro_settings%rowtype;
begin
  if not public.is_teacher() then raise exception 'Teachers only.'; end if;
  select * into s from public.ikro_settings where id = 1;
  if p_amount is null or p_amount = 0 or abs(p_amount) > s.gift_max then raise exception 'Amount must be between 1 and % (plus or minus).', s.gift_max; end if;
  if coalesce(length(btrim(p_reason)), 0) < 3 then raise exception 'Write a reason (at least 3 letters).'; end if;
  if not exists (select 1 from public.profiles where id = p_student and role = 'student') then raise exception 'Not a student.'; end if;
  insert into public.ikro_ledger (user_id, amount, reason, ref_type, ref_key, created_by)
  values (p_student, p_amount, left(btrim(p_reason), 200), 'gift', gen_random_uuid()::text, auth.uid());
  return public.coin_balance_of(p_student);
end $f$;
revoke all on function public.ikro_gift(uuid, integer, text) from public, anon;
grant execute on function public.ikro_gift(uuid, integer, text) to authenticated;

-- my wallet: balance, earned, spent
create or replace function public.ikro_my_wallet()
 returns jsonb language sql stable security definer set search_path to 'public'
as $f$
  select jsonb_build_object(
    'balance', coalesce(sum(amount), 0)::integer,
    'earned',  coalesce(sum(amount) filter (where amount > 0), 0)::integer,
    'spent',   coalesce(-sum(amount) filter (where amount < 0), 0)::integer,
    'name',    (select coin_name from public.ikro_settings where id = 1))
    from public.ikro_ledger where user_id = auth.uid();
$f$;
revoke all on function public.ikro_my_wallet() from public, anon;
grant execute on function public.ikro_my_wallet() to authenticated;

-- ============ 6. Helpers for the hooks ============
create or replace function public.ikro_page_item(p_url text, p_max integer)
 returns text language sql stable security definer set search_path to 'public'
as $f$
  select case h.kind
           when 'reading' then 'reading_page'
           when 'reading-single' then 'reading_passage'
           when 'reading-full' then 'reading_full'
           when 'listening' then case when coalesce(p_max, 0) >= 30 then 'listening_full' else 'listening_part' end
           when 'grammar' then 'grammar_lesson'
           when 'vocabulary' then 'vocab_unit'
           when 'vocabulary-old' then 'vocab_unit'
         end
    from public.homework_pages h where h.page_path = regexp_replace(coalesce(p_url, ''), '[?#].*$', '');
$f$;

-- ============ 7. Hooks: every one is wrapped so a coin problem can never block a student's hand-in ============
-- 7a. Practice bank page checked and saved (book_practice), server-marked
create or replace function public.ikro_on_book_practice() returns trigger
 language plpgsql security definer set search_path to 'public'
as $f$
declare v_url text; v_item text;
begin
  begin
    if new.verified is true and coalesce(new.max_score, 0) > 0 and new.score is not null then
      select url into v_url from public.materials where id = new.material_id;
      v_item := public.ikro_page_item(v_url, new.max_score);
      if v_item is not null then
        perform public.ikro_award(new.user_id, v_item, regexp_replace(v_url, '[?#].*$', ''), 100.0 * new.score / new.max_score, null,
               'Practice ' || new.score || '/' || new.max_score);
      end if;
    end if;
  exception when others then raise warning 'ikro book_practice: %', sqlerrm; end;
  return null;
end $f$;
drop trigger if exists ikro_book_practice on public.book_practice;
create trigger ikro_book_practice after insert or update of verified on public.book_practice
  for each row execute function public.ikro_on_book_practice();

-- 7b. Homework page handed in (homework_attempts, server-marked score). Same reference as 7a, so one page never pays twice.
create or replace function public.ikro_on_homework_attempt() returns trigger
 language plpgsql security definer set search_path to 'public'
as $f$
declare v_url text; v_item text;
begin
  begin
    if new.submitted_at is not null and new.score is not null and coalesce(new.max_score, 0) > 0 then
      select t.html_url into v_url from public.homework_tasks t where t.id = new.task_id;
      v_item := public.ikro_page_item(v_url, new.max_score);
      if v_item is not null then
        perform public.ikro_award(new.user_id, v_item, regexp_replace(v_url, '[?#].*$', ''), 100.0 * new.score / new.max_score, null,
               'Homework ' || new.score || '/' || new.max_score);
      end if;
    end if;
  exception when others then raise warning 'ikro homework: %', sqlerrm; end;
  return null;
end $f$;
drop trigger if exists ikro_homework_attempt on public.homework_attempts;
create trigger ikro_homework_attempt after insert or update of submitted_at, score on public.homework_attempts
  for each row execute function public.ikro_on_homework_attempt();

-- 7c. Foundation book sections (fcourse_attempts)
create or replace function public.ikro_on_fcourse_attempt() returns trigger
 language plpgsql security definer set search_path to 'public'
as $f$
declare v_item text; v_mode text; v_pct numeric; v_band numeric;
begin
  begin
    if new.marked_at is null then return null; end if;
    v_item := case new.part
      when 'read' then 'f_read' when 'listen' then 'f_listen' when 'write' then 'f_write' when 'speak' then 'f_speak'
      when 'script' then 'f_script' when 'translation' then 'f_translation' when 'lb_read' then 'f_lb' when 'lb_listen' then 'f_lb'
      when 'art' then 'f_article' when 't1intro' then 'f_task1' when 't1ov' then 'f_task1' when 't1' then 'f_task1' when 'lab' then 'f_lab' end;
    if v_item is null then return null; end if;
    v_mode := public.fcourse_part_mode(new.kind, new.part);
    if v_mode in ('pct', 'ai_pct') then v_pct := new.pct;
    elsif v_mode = 'ai_band' then v_band := new.band;
    else v_pct := case when new.passed then 100 end;     -- ai_check / ai_free: passed = full price
    end if;
    perform public.ikro_award(new.student_id, v_item, new.lesson || ':' || new.kind || ':' || new.part, v_pct, v_band,
            'Foundation lesson ' || new.lesson || ' · ' || new.kind || ' ' || new.part);
  exception when others then raise warning 'ikro foundation: %', sqlerrm; end;
  return null;
end $f$;
drop trigger if exists ikro_fcourse_attempt on public.fcourse_attempts;
create trigger ikro_fcourse_attempt after insert or update of pct, band, passed, marked_at on public.fcourse_attempts
  for each row execute function public.ikro_on_fcourse_attempt();

-- 7d. Foundation lesson finished on time (class and workbook both done, before the lesson's deadline)
create or replace function public.ikro_on_foundation_progress() returns trigger
 language plpgsql security definer set search_path to 'public'
as $f$
declare g uuid;
begin
  begin
    if new.class_done_at is not null and new.workbook_done_at is not null then
      g := public.foundation_my_group(new.student_id);
      if g is null or public.foundation_points_allowed(new.student_id, g, new.lesson, greatest(new.class_done_at, new.workbook_done_at)) then
        perform public.ikro_award(new.student_id, 'f_ontime', new.lesson::text, null, null, 'Foundation lesson ' || new.lesson || ' on time');
      end if;
    end if;
  exception when others then raise warning 'ikro foundation on time: %', sqlerrm; end;
  return null;
end $f$;
drop trigger if exists ikro_foundation_progress on public.foundation_progress;
create trigger ikro_foundation_progress after insert or update of class_done_at, workbook_done_at on public.foundation_progress
  for each row execute function public.ikro_on_foundation_progress();

-- 7e. Intensive book: one function re-checks a whole step; runs on results, progress and when the teacher decides a flag
create or replace function public.ikro_sync_pcourse(p_student uuid, p_step uuid) returns void
 language plpgsql security definer set search_path to 'public'
as $f$
declare st record; r record; pr record; v_item text; t text; v_band numeric;
begin
  select s.course_id, s.title into st from public.pcourse_steps s where s.id = p_step;
  if not found or not exists (select 1 from public.pcourse_enrolments where student_id = p_student and course_id = st.course_id) then return; end if;
  for r in
    select part, max(case when max_score > 0 then 100.0 * score / max_score end) pct
      from public.pcourse_results where student_id = p_student and step_id = p_step group by part
  loop
    v_item := case r.part when 'reading' then 'i_reading' when 'listening' then 'i_listening' end;
    continue when v_item is null;
    perform public.ikro_award(p_student, v_item, p_step::text, r.pct, null, st.title || ' · ' || r.part || ' · Intensive IELTS');
  end loop;
  -- FIX 3: the site saves Writing as writing1 + writing2 and Speaking as speaking1, speaking2, so 'writing' and 'speaking'
  -- never matched and nobody would have been paid. Same formula as pcourse_part_band, with the best try of each task.
  foreach t in array array['writing', 'speaking'] loop
    continue when public.pcourse_part_held(p_student, p_step, t);   -- held until the teacher decides
    if t = 'writing' then
      select case when count(*) = 2 then public.pcourse_half(sum(b * case when part = 'writing2' then 2 else 1 end) / 3) end into v_band
        from (select part, max(band) b from public.pcourse_results where student_id = p_student and step_id = p_step
                and part in ('writing1', 'writing2') and band is not null group by part) x;
    else
      select case when count(*) > 0 and count(*) >= (select speaking_count from public.pcourse_steps where id = p_step) then public.pcourse_half(avg(b)) end into v_band
        from (select part, max(band) b from public.pcourse_results where student_id = p_student and step_id = p_step
                and part like 'speaking%' and band is not null group by part) x;
    end if;
    if v_band is not null then
      perform public.ikro_award(p_student, 'i_' || t, p_step::text, null, v_band, st.title || ' · ' || t || ' · Intensive IELTS');
    end if;
  end loop;
  select parts, finished_at into pr from public.pcourse_progress where student_id = p_student and step_id = p_step;
  if found then
    foreach t in array array['lb_reading', 'lb_listening'] loop
      if t = any (pr.parts) then
        perform public.ikro_award(p_student, 'i_lb', t || ':' || p_step::text, null, null, 'Language Box · ' || st.title || ' · Intensive IELTS');
      end if;
    end loop;
    if pr.finished_at is not null then
      perform public.ikro_award(p_student, 'i_finish', p_step::text, null, null, st.title || ' finished · Intensive IELTS');
      if public.pcourse_was_on_time(p_student, p_step) then
        perform public.ikro_award(p_student, 'i_ontime', p_step::text, null, null, st.title || ' on time · Intensive IELTS');
      end if;
    end if;
  end if;
end $f$;
revoke all on function public.ikro_sync_pcourse(uuid, uuid) from public, anon, authenticated;

create or replace function public.ikro_on_pcourse() returns trigger
 language plpgsql security definer set search_path to 'public'
as $f$
begin
  begin perform public.ikro_sync_pcourse(new.student_id, new.step_id);
  exception when others then raise warning 'ikro intensive: %', sqlerrm; end;
  return null;
end $f$;
drop trigger if exists ikro_pcourse_result on public.pcourse_results;
create trigger ikro_pcourse_result after insert or update of band, score, results on public.pcourse_results for each row execute function public.ikro_on_pcourse();
drop trigger if exists ikro_pcourse_progress on public.pcourse_progress;
create trigger ikro_pcourse_progress after insert or update of parts, finished_at on public.pcourse_progress for each row execute function public.ikro_on_pcourse();
drop trigger if exists ikro_pcourse_flag on public.pcourse_flags;
create trigger ikro_pcourse_flag after insert or update of status on public.pcourse_flags for each row execute function public.ikro_on_pcourse();

-- 7f. Daily marathon
create or replace function public.ikro_on_marathon() returns trigger language plpgsql security definer set search_path to 'public'
as $f$
begin
  begin
    if coalesce(new.total, 0) > 0 then
      perform public.ikro_award(new.user_id, 'marathon', new.day::text, 100.0 * new.score / new.total, null, 'Marathon ' || new.score || '/' || new.total);
    end if;
  exception when others then raise warning 'ikro marathon: %', sqlerrm; end;
  return null;
end $f$;
drop trigger if exists ikro_marathon on public.marathon_results;
create trigger ikro_marathon after insert or update of score, total on public.marathon_results for each row execute function public.ikro_on_marathon();

-- 7g. Word review (max per day from ikro_settings)
create or replace function public.ikro_on_word_review() returns trigger language plpgsql security definer set search_path to 'public'
as $f$
declare v_cap integer; v_today integer; v_day_start timestamptz;
begin
  begin
    select word_review_daily_cap into v_cap from public.ikro_settings where id = 1;
    v_day_start := date_trunc('day', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent';
    select count(*) into v_today from public.ikro_ledger where user_id = new.student_id and item_key = 'word_review' and created_at >= v_day_start;
    if v_today < v_cap then
      perform public.ikro_award(new.student_id, 'word_review', new.id::text, null, null, 'Word review');
    end if;
  exception when others then raise warning 'ikro word review: %', sqlerrm; end;
  return null;
end $f$;
drop trigger if exists ikro_word_review on public.word_review_sessions;
create trigger ikro_word_review after insert on public.word_review_sessions for each row execute function public.ikro_on_word_review();

-- 7h. Writing / Speaking AI checks (held or rejected checks pay nothing; a teacher clearing one pays it)
create or replace function public.ikro_on_ai_check() returns trigger language plpgsql security definer set search_path to 'public'
as $f$
declare v_item text;
begin
  begin
    if new.status = 'done' and new.band is not null and coalesce(new.review, '') not in ('held', 'rejected') then
      v_item := case new.kind when 'task1' then 'writing_task1' when 'task2' then 'writing_task2' when 'speaking' then 'speaking_part' end;
      if v_item is not null then
        perform public.ikro_award(new.student_id, v_item, coalesce(new.source, new.id::text) || ':' || coalesce(new.part::text, '0'), null, new.band,
               'AI check · band ' || to_char(new.band, 'FM9.0'));
      end if;
    end if;
  exception when others then raise warning 'ikro ai check: %', sqlerrm; end;
  return null;
end $f$;
drop trigger if exists ikro_ai_check on public.practice_ai_checks;
create trigger ikro_ai_check after insert or update of status, band, review on public.practice_ai_checks for each row execute function public.ikro_on_ai_check();

-- 7i. Mocks (teacher code): paid when the result is released
create or replace function public.ikro_on_mock_attempt() returns trigger language plpgsql security definer set search_path to 'public'
as $f$
declare v_mod text;
begin
  begin
    if new.released_at is not null and new.score is not null and coalesce(new.max_score, 0) > 0 then
      select module into v_mod from public.mock_exams where id = new.exam_id;
      if v_mod in ('reading', 'listening') then
        perform public.ikro_award(new.user_id, 'mock_' || v_mod, new.exam_id::text, 100.0 * new.score / new.max_score, null, 'Mock ' || v_mod || ' ' || new.score || '/' || new.max_score);
      end if;
    end if;
  exception when others then raise warning 'ikro mock: %', sqlerrm; end;
  return null;
end $f$;
drop trigger if exists ikro_mock_attempt on public.mock_attempts;
create trigger ikro_mock_attempt after insert or update of released_at, score on public.mock_attempts for each row execute function public.ikro_on_mock_attempt();

create or replace function public.ikro_on_writing_mock() returns trigger language plpgsql security definer set search_path to 'public'
as $f$
begin
  begin
    if new.released_at is not null and new.examiner_band is not null then
      perform public.ikro_award(new.student_id, 'mock_writing', new.exam_id::text, null, new.examiner_band, 'Writing mock · band ' || to_char(new.examiner_band, 'FM9.0'));
    end if;
  exception when others then raise warning 'ikro writing mock: %', sqlerrm; end;
  return null;
end $f$;
drop trigger if exists ikro_writing_mock on public.writing_mock_attempts;
create trigger ikro_writing_mock after insert or update of released_at, examiner_band on public.writing_mock_attempts for each row execute function public.ikro_on_writing_mock();

create or replace function public.ikro_on_speaking_mock() returns trigger language plpgsql security definer set search_path to 'public'
as $f$
begin
  begin
    if new.status = 'done' and new.band is not null then
      perform public.ikro_award(new.user_id, 'mock_speaking', new.id::text, null, new.band, 'Speaking mock · band ' || to_char(new.band, 'FM9.0'));
    end if;
  exception when others then raise warning 'ikro speaking mock: %', sqlerrm; end;
  return null;
end $f$;
drop trigger if exists ikro_speaking_mock on public.speaking_mocks;
create trigger ikro_speaking_mock after insert or update of status, band on public.speaking_mocks for each row execute function public.ikro_on_speaking_mock();

create or replace function public.ikro_on_full_mock() returns trigger language plpgsql security definer set search_path to 'public'
as $f$
begin
  begin
    if new.stage = 'done' then
      perform public.ikro_award(new.student_id, 'mock_full', new.id::text, null, null, 'Full mock finished');
    end if;
  exception when others then raise warning 'ikro full mock: %', sqlerrm; end;
  return null;
end $f$;
drop trigger if exists ikro_full_mock on public.full_mock_attempts;
create trigger ikro_full_mock after insert or update of stage on public.full_mock_attempts for each row execute function public.ikro_on_full_mock();

-- ============ 8. Switch the OLD earners off (they paid old amounts) ============
drop trigger if exists trg_coins_for_task_score on public.homework_attempts;
drop trigger if exists trg_coins_for_task_band  on public.homework_attempts;
drop trigger if exists trg_coins_for_repractice on public.homework_attempts;
-- Intensive: its own coin_add calls (30 per lesson, 5 per box) are replaced by ikro_sync_pcourse
update public.pcourse_courses set rules = coalesce(rules, '{}'::jsonb) || '{"coins_finish":0,"coins_box":0}'::jsonb;
-- homework late pays nothing now; on time (+5), the streak (10) and the weekly group prize (20) stay as they are in coin_settings
update public.coin_settings set homework_late = 0, speaking_warmup = false, mock_slot_price = 0, speaking_mock_price = 0 where id = 1;  -- Jasur 2 Jan: mocks free until Mavluda sets shop prices

-- FIX 4: the speaking mock is marked by AI and pays up to 10 coins. Free with no limit, one student could open it all day,
-- earning every time. While it is free, a student can open one by themselves every 7 days (Mr Ikromov can always open more).
do $lim$
declare d text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'buy_speaking_mock';
  if d is not null and d not like '%ikro_free_week%' then
    if position('if public.coin_balance_of(v_uid) < v_price then' in d) = 0 then raise exception 'buy_speaking_mock has changed: check FIX 4'; end if;
    d := replace(d, 'if public.coin_balance_of(v_uid) < v_price then', $x$-- ikro_free_week
  if v_price = 0 and exists (select 1 from public.speaking_mocks where user_id = v_uid and source = 'coins' and unlocked_at > now() - interval '7 days') then
    raise exception 'You can open one free speaking mock a week.' using errcode = 'P0001';
  end if;
  if public.coin_balance_of(v_uid) < v_price then$x$);
    execute d;
  end if;
end $lim$;

commit;

-- ============ Printed when this file runs ============
do $note$
begin
  raise notice '------------------------------------------------------------';
  raise notice 'IkroCoin earning side is installed. Everyone starts at 0.';
  raise notice 'REMINDER FOR MAVLUDA: decide WHAT STUDENTS CAN BUY and the prices.';
  raise notice 'Read IKROCOIN_SHOP_TO_DECIDE.md. Until then coins can only be collected.';
  raise notice 'Mock slot and speaking mock are FREE (price 0) until Mavluda decides shop prices (coin_settings). To-do list pays 3 a day (kept by Jasur). DECIDE THE SHOP: see IKROCOIN_SHOP_TO_DECIDE.md';
  raise notice '------------------------------------------------------------';
end $note$;
