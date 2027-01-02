-- migration_210: mock registration (like booking a real IELTS test).
-- Teacher and examiners open times, students register, pay by card, send the
-- receipt, and the exam opens by itself. Safe to run twice. Deletes nothing.
-- Registration stays CLOSED until the teacher opens it in the Mock Center.
begin;

create table if not exists public.mock_settings (
  id int primary key default 1 check (id = 1),
  registration_open boolean not null default false,
  price_uzs int check (price_uzs is null or price_uzs >= 0),   -- null = not decided, 0 = free
  hold_minutes int not null default 30 check (hold_minutes between 5 and 240),
  late_minutes int not null default 10 check (late_minutes between 0 and 60),
  cycle_days int not null default 14 check (cycle_days between 1 and 90),
  rule_on boolean not null default false,
  rule_from date,
  updated_at timestamptz not null default now()
);
insert into public.mock_settings (id) values (1) on conflict do nothing;
-- one full mock, Speaking included: 40 000 so'm. A price that was already set stays.
update public.mock_settings set price_uzs = 40000 where id = 1 and price_uzs is null;

create table if not exists public.mock_exam_times (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null unique,
  place text not null default 'both' check (place in ('home', 'class', 'both')),
  class_seats int not null default 0 check (class_seats between 0 and 500),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.mock_bookings (
  id uuid primary key default gen_random_uuid(),
  ticket_no bigint generated always as identity (start with 1001) unique,
  student_id uuid not null references public.profiles(id) on delete cascade,
  set_id uuid not null references public.full_mock_sets(id),
  exam_time_id uuid not null references public.mock_exam_times(id),
  place text not null check (place in ('home', 'class')),
  pay_examiner_id uuid references public.profiles(id) on delete set null,
  speaking_open_slot_id uuid references public.speaking_open_slots(id) on delete set null,
  speaking_slot_id uuid references public.mock_speaking_slots(id) on delete set null,
  status text not null default 'awaiting_payment' check (status in
    ('awaiting_payment', 'confirmed', 'started', 'finished', 'missed', 'cancelled', 'expired', 'rejected')),
  price_uzs int not null,
  hold_until timestamptz,
  agreed_at timestamptz not null default now(),
  pay_method text,
  paid_at timestamptz,
  receipt_path text,
  receipt_tag text,
  receipt_state text check (receipt_state in ('ok', 'fake')),
  receipt_checked_by uuid references public.profiles(id) on delete set null,
  started_at timestamptz,
  late_minutes int,
  full_attempt_id uuid references public.full_mock_attempts(id) on delete set null,
  moved_count int not null default 0,
  reminded_day boolean not null default false,
  reminded_hour boolean not null default false,
  speaking_reminded_day boolean not null default false,
  speaking_reminded_hour boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists mock_bookings_one_active on public.mock_bookings (student_id)
  where status in ('awaiting_payment', 'confirmed', 'started');
create unique index if not exists mock_bookings_receipt_once on public.mock_bookings (receipt_tag) where receipt_tag is not null;
create index if not exists mock_bookings_time on public.mock_bookings (exam_time_id);
create index if not exists mock_bookings_student on public.mock_bookings (student_id, created_at desc);
create index if not exists mock_bookings_speaking on public.mock_bookings (speaking_slot_id);
create index if not exists mock_bookings_attempt on public.mock_bookings (full_attempt_id);

alter table public.mock_settings enable row level security;
alter table public.mock_exam_times enable row level security;
alter table public.mock_bookings enable row level security;
drop policy if exists mock_settings_read on public.mock_settings;
create policy mock_settings_read on public.mock_settings for select to authenticated using (true);
drop policy if exists mock_settings_teacher on public.mock_settings;
create policy mock_settings_teacher on public.mock_settings for update to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));
drop policy if exists mock_exam_times_read on public.mock_exam_times;
create policy mock_exam_times_read on public.mock_exam_times for select to authenticated using (true);
drop policy if exists mock_bookings_read on public.mock_bookings;
create policy mock_bookings_read on public.mock_bookings for select to authenticated using (
  student_id = (select auth.uid()) or pay_examiner_id = (select auth.uid()) or (select public.is_teacher())
  or exists (select 1 from public.mock_speaking_slots s where s.id = speaking_slot_id and s.examiner_id = (select auth.uid())));
revoke all on public.mock_settings, public.mock_exam_times, public.mock_bookings from anon;
revoke insert, update, delete, truncate on public.mock_exam_times, public.mock_bookings from authenticated;
revoke insert, delete, truncate on public.mock_settings from authenticated;
grant select on public.mock_settings, public.mock_exam_times, public.mock_bookings to authenticated;
grant update on public.mock_settings to authenticated;

-- Receipts: a private place. Only the student, the examiner who was paid and the teacher can open one.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mock-receipts', 'mock-receipts', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists mock_receipts_insert on storage.objects;
create policy mock_receipts_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'mock-receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists mock_receipts_read on storage.objects;
create policy mock_receipts_read on storage.objects for select to authenticated using (
  bucket_id = 'mock-receipts' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_teacher())
    or exists (select 1 from public.mock_bookings b where b.receipt_path = objects.name and b.pay_examiner_id = (select auth.uid()))));

-- ---------------------------------------------------------------- helpers
create or replace function public.mock_when(p timestamptz) returns text language sql stable set search_path to 'public' as $$
  select to_char(p at time zone 'Asia/Tashkent', 'FMDD Mon, HH24:MI') $$;

create or replace function public._mock_tell(p_user uuid, p_type text, p_title text, p_body text)
returns void language sql security definer set search_path to 'public' as $$
  insert into public.notifications (user_id, type, title, body, link)
  select p_user, p_type, p_title, p_body, '/app' where p_user is not null $$;

create or replace function public._mock_tell_teachers(p_type text, p_title text, p_body text)
returns void language sql security definer set search_path to 'public' as $$
  insert into public.notifications (user_id, type, title, body, link)
  select id, p_type, p_title, p_body, '/app' from public.profiles where role = 'teacher' and status = 'approved' $$;

create or replace function public._mock_name(p uuid) returns text language sql stable security definer set search_path to 'public' as $$
  select coalesce(nullif(full_name, ''), username, 'A student') from public.profiles where id = p $$;

-- Notifications used to show speaking times in London time (UTC).
do $$ declare f record; begin
  for f in select oid::regprocedure::text s from pg_proc where pronamespace = 'public'::regnamespace
     and proname in ('notify_speaking_slot_change', 'request_speaking_slot', 'respond_speaking_request', 'cancel_speaking_request', 'notify_open_slot_removed')
  loop execute 'alter function ' || f.s || ' set timezone to ''Asia/Tashkent'''; end loop;
end $$;

-- Open exam times and how many class seats are left. No names shown.
create or replace function public.mock_times_open()
returns table (id uuid, starts_at timestamptz, place text, class_seats int, class_left int, booked int, mine boolean)
language sql stable security definer set search_path to 'public' as $$
  select t.id, t.starts_at, t.place, t.class_seats,
         case when t.place = 'home' then null else greatest(0, t.class_seats - count(b.id) filter (where b.place = 'class'))::int end,
         count(b.id)::int, coalesce(t.created_by = auth.uid(), false)
    from public.mock_exam_times t
    left join public.mock_bookings b on b.exam_time_id = t.id and b.status in ('awaiting_payment', 'confirmed', 'started', 'finished', 'missed')
   where auth.uid() is not null and t.starts_at > now() - interval '12 hours'
   group by t.id order by t.starts_at $$;

-- Examiners who can be paid (have added their card).
create or replace function public.mock_examiners_with_card() returns setof uuid
language sql stable security definer set search_path to 'public' as $$
  select user_id from public.examiner_payout_details where auth.uid() is not null and coalesce(card_number, '') <> '' $$;

-- ------------------------------------------------- opening exam times
create or replace function public.open_mock_times(p_times timestamptz[], p_place text, p_class_seats int)
returns int language plpgsql security definer set search_path to 'public' as $$
declare v int;
begin
  if not (public.is_teacher() or public.is_speaking_examiner()) then
    raise exception 'Only a teacher or an examiner can open exam times.'; end if;
  if coalesce(array_length(p_times, 1), 0) not between 1 and 200 then raise exception 'Choose between 1 and 200 times.'; end if;
  if p_place is null or p_place not in ('home', 'class', 'both') then raise exception 'Choose home, class or both.'; end if;
  if p_place <> 'home' and coalesce(p_class_seats, 0) < 1 then raise exception 'Enter how many seats the class has.'; end if;
  insert into public.mock_exam_times (starts_at, place, class_seats, created_by)
  select distinct x, p_place, case when p_place = 'home' then 0 else p_class_seats end, auth.uid()
    from unnest(p_times) x where x > now()
  on conflict (starts_at) do nothing;
  get diagnostics v = row_count;
  return v;
end $$;

create or replace function public.close_mock_time(p_time uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
declare t public.mock_exam_times%rowtype;
begin
  select * into t from public.mock_exam_times where id = p_time for update;
  if not found then return; end if;
  if not (public.is_teacher() or (public.is_speaking_examiner() and t.created_by = auth.uid())) then
    raise exception 'Only the teacher or the examiner who opened this time can remove it.'; end if;
  if exists (select 1 from public.mock_bookings where exam_time_id = p_time) then
    raise exception 'Students have used this time, so it cannot be removed.'; end if;
  delete from public.mock_exam_times where id = p_time;
end $$;

-- --------------------------------------------------------- checks
create or replace function public._mock_check_time(p_time uuid, p_place text, p_ignore uuid)
returns timestamptz language plpgsql security definer set search_path to 'public' as $$
declare t public.mock_exam_times%rowtype;
begin
  select * into t from public.mock_exam_times where id = p_time for update;
  if not found then raise exception 'This exam time is not open any more. Please choose another.'; end if;
  if t.starts_at < now() + interval '30 minutes' then raise exception 'This exam time is too soon. Please choose a later one.'; end if;
  if t.place <> 'both' and t.place <> p_place then raise exception 'This exam time is not held there. Please choose another.'; end if;
  if p_place = 'class' and (select count(*) from public.mock_bookings b where b.exam_time_id = p_time and b.place = 'class'
       and b.status in ('awaiting_payment', 'confirmed', 'started') and b.id is distinct from p_ignore) >= t.class_seats then
    raise exception 'The class is full at this time. Please choose another time, or take it at home.'; end if;
  return t.starts_at;
end $$;

create or replace function public._mock_check_gap(p_main timestamptz, p_speaking timestamptz, p_minutes int)
returns void language plpgsql immutable set search_path to 'public' as $$
begin
  if p_speaking < p_main + interval '180 minutes' and p_speaking + p_minutes * interval '1 minute' > p_main then
    raise exception 'Speaking cannot be at the same time as the main exam. The main exam takes about 3 hours.'; end if;
  if abs(extract(epoch from p_speaking - p_main)) > 7 * 86400 + 43200 then
    raise exception 'Speaking has to be within 7 days of the main exam.'; end if;
end $$;

-- ---------------------------------------------------------- confirm
create or replace function public._mock_confirm(p_booking uuid, p_method text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare b public.mock_bookings%rowtype; o public.speaking_open_slots%rowtype; v_slot uuid; v_main timestamptz; v_set text;
begin
  select * into b from public.mock_bookings where id = p_booking for update;
  if b.status <> 'awaiting_payment' then return; end if;
  select * into o from public.speaking_open_slots where id = b.speaking_open_slot_id for update;
  if found then
    insert into public.mock_speaking_slots (student_id, examiner_id, scheduled_at, duration_minutes, status)
    values (b.student_id, o.examiner_id, o.starts_at, o.duration_minutes, 'scheduled') returning id into v_slot;
    update public.speaking_open_slots set status = 'booked', booked_slot_id = v_slot where id = o.id;
  end if;
  update public.mock_bookings set status = 'confirmed', paid_at = now(), pay_method = p_method, speaking_slot_id = v_slot, hold_until = null where id = b.id;
  select starts_at into v_main from public.mock_exam_times where id = b.exam_time_id;
  select title into v_set from public.full_mock_sets where id = b.set_id;
  perform public._mock_tell(b.student_id, 'mock_booking', 'Your mock is booked',
    v_set || ': ' || public.mock_when(v_main) || '. Speaking: ' || coalesce(public.mock_when(o.starts_at), 'your examiner will set the time')
    || '. THERE ARE NO BREAKS between Listening, Reading and Writing. The money is not refunded.');
  perform public._mock_tell(b.pay_examiner_id, 'mock_booking', 'New mock booking',
    public._mock_name(b.student_id) || ' booked Speaking for ' || coalesce(public.mock_when(o.starts_at), 'a time you set') || '.'
    || case when p_method = 'card' then ' Please check the receipt.' else '' end);
end $$;

create or replace function public._mock_release(p_booking uuid, p_status text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare b public.mock_bookings%rowtype;
begin
  select * into b from public.mock_bookings where id = p_booking for update;
  if b.status <> 'awaiting_payment' then return; end if;
  update public.mock_bookings set status = p_status, hold_until = null where id = b.id;
  update public.speaking_open_slots set status = 'open'
   where id = b.speaking_open_slot_id and status = 'booked' and booked_slot_id is null;
end $$;

-- -------------------------------------------------------- student actions
create or replace function public.register_mock(p_set uuid, p_time uuid, p_place text, p_speaking uuid, p_agree boolean)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); st public.mock_settings%rowtype; o public.speaking_open_slots%rowtype; v_main timestamptz; v_id uuid; v_max int;
begin
  if not exists (select 1 from public.profiles where id = me and role = 'student' and status = 'approved') then
    raise exception 'Only students can register for a mock.'; end if;
  if p_agree is not true then raise exception 'Please read and accept the exam rules first.'; end if;
  if p_place is null or p_place not in ('home', 'class') then raise exception 'Choose home or class.'; end if;
  select * into st from public.mock_settings where id = 1;
  if not st.registration_open or st.price_uzs is null then raise exception 'Registration is not open yet.'; end if;
  perform pg_advisory_xact_lock(hashtext('mock-booking:' || me::text));
  if exists (select 1 from public.mock_bookings where student_id = me and status in ('awaiting_payment', 'confirmed', 'started')) then
    raise exception 'You already have a mock booked. Finish it before you register for another.'; end if;
  select max_attempts into v_max from public.full_mock_sets where id = p_set and is_active;
  if not found then raise exception 'This mock is not available. Please choose another.'; end if;
  if v_max is not null and (select count(*) from public.full_mock_attempts where student_id = me and set_id = p_set) >= v_max then
    raise exception 'You have already used all your tries for this mock. Please choose another.'; end if;
  if exists (select 1 from public.full_mock_attempts where student_id = me and set_id = p_set and stage <> 'done') then
    raise exception 'You have an unfinished try of this mock. Please finish it or choose another mock.'; end if;
  if exists (select 1 from public.mock_speaking_slots where student_id = me and status = 'scheduled' and scheduled_at > now()) then
    raise exception 'You already have a Speaking session booked. Please finish or cancel it first.'; end if;
  v_main := public._mock_check_time(p_time, p_place, null);
  select * into o from public.speaking_open_slots where id = p_speaking for update;
  if not found or o.status <> 'open' then raise exception 'That Speaking time has just been taken. Please choose another.'; end if;
  if o.starts_at < now() + interval '30 minutes' then raise exception 'That Speaking time is too soon. Please choose a later one.'; end if;
  if st.price_uzs > 0 and not exists (select 1 from public.examiner_payout_details where user_id = o.examiner_id and coalesce(card_number, '') <> '') then
    raise exception 'This examiner has not added a card number yet. Please choose another examiner.'; end if;
  perform public._mock_check_gap(v_main, o.starts_at, o.duration_minutes);
  update public.speaking_open_slots set status = 'booked' where id = o.id;
  insert into public.mock_bookings (student_id, set_id, exam_time_id, place, pay_examiner_id, speaking_open_slot_id, price_uzs, hold_until)
  values (me, p_set, p_time, p_place, o.examiner_id, o.id, st.price_uzs, now() + st.hold_minutes * interval '1 minute') returning id into v_id;
  if st.price_uzs = 0 then perform public._mock_confirm(v_id, 'free'); end if;
  return v_id;
end $$;

-- The receipt books the seat at once. The same file cannot be used twice.
create or replace function public.submit_mock_receipt(p_booking uuid, p_path text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare b public.mock_bookings%rowtype; v_tag text; v_size bigint;
begin
  select * into b from public.mock_bookings where id = p_booking for update;
  if not found or b.student_id is distinct from auth.uid() then raise exception 'Booking not found.'; end if;
  if b.status in ('confirmed', 'started', 'finished') then return; end if;
  if b.status <> 'awaiting_payment' then raise exception 'The time to pay is over and the seat is free again. Please register again and send the same receipt.'; end if;
  if p_path is null or split_part(p_path, '/', 1) <> auth.uid()::text then raise exception 'Please upload the receipt again.'; end if;
  select metadata->>'eTag', (metadata->>'size')::bigint into v_tag, v_size from storage.objects where bucket_id = 'mock-receipts' and name = p_path;
  if v_tag is null then raise exception 'The receipt did not upload. Please try again.'; end if;
  if coalesce(v_size, 0) < 3000 then raise exception 'This file is too small to be a receipt. Please send a clear photo or screenshot.'; end if;
  if exists (select 1 from public.mock_bookings where receipt_tag = v_tag and id <> b.id) then
    raise exception 'This receipt has already been used for another booking.'; end if;
  update public.mock_bookings set receipt_path = p_path, receipt_tag = v_tag where id = b.id;
  perform public._mock_confirm(b.id, 'card');
end $$;

-- The examiner who was paid, or the teacher, checks the receipt.
create or replace function public.check_mock_receipt(p_booking uuid, p_ok boolean)
returns void language plpgsql security definer set search_path to 'public' as $$
declare b public.mock_bookings%rowtype;
begin
  select * into b from public.mock_bookings where id = p_booking for update;
  if not found or not (public.is_teacher() or (b.pay_examiner_id = auth.uid() and public.is_speaking_examiner())) then
    raise exception 'Only the examiner who was paid or the teacher can check this receipt.'; end if;
  if b.pay_method is distinct from 'card' or b.status not in ('confirmed', 'started', 'finished', 'missed') then
    raise exception 'There is no receipt to check.'; end if;
  update public.mock_bookings set receipt_state = case when p_ok then 'ok' else 'fake' end, receipt_checked_by = auth.uid() where id = b.id;
  if p_ok then return; end if;
  if b.status = 'confirmed' then
    update public.mock_bookings set status = 'rejected' where id = b.id;
    update public.mock_speaking_slots set status = 'cancelled' where id = b.speaking_slot_id and status = 'scheduled';
    perform public._mock_tell(b.student_id, 'mock_booking', 'Your mock was cancelled', 'The money for your receipt did not arrive, so your seat was cancelled. If you did pay, please write to your examiner.');
  else
    perform public._mock_tell(b.student_id, 'mock_booking', 'Problem with your receipt', 'The money for your mock did not arrive. Please write to your examiner.');
  end if;
  perform public._mock_tell_teachers('mock_booking', 'Receipt refused', public._mock_name(b.student_id) || ': the money did not arrive (ticket ' || b.ticket_no || ').');
end $$;

create or replace function public.cancel_mock_booking(p_booking uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
declare b public.mock_bookings%rowtype;
begin
  select * into b from public.mock_bookings where id = p_booking for update;
  if not found or b.student_id is distinct from auth.uid() then raise exception 'Booking not found.'; end if;
  if b.status <> 'awaiting_payment' then raise exception 'A paid mock cannot be cancelled. You can move the main exam up to 2 hours before it.'; end if;
  perform public._mock_release(p_booking, 'cancelled');
end $$;

create or replace function public.move_mock_booking(p_booking uuid, p_time uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
declare b public.mock_bookings%rowtype; v_old timestamptz; v_new timestamptz; s public.mock_speaking_slots%rowtype;
begin
  select * into b from public.mock_bookings where id = p_booking for update;
  if not found or (b.student_id is distinct from auth.uid() and not public.is_teacher()) then raise exception 'Booking not found.'; end if;
  if b.status <> 'confirmed' then raise exception 'Only a paid mock that has not started can be moved.'; end if;
  if b.exam_time_id = p_time then return; end if;
  select starts_at into v_old from public.mock_exam_times where id = b.exam_time_id;
  if not public.is_teacher() and v_old < now() + interval '2 hours' then
    raise exception 'The main exam can only be moved up to 2 hours before it starts.'; end if;
  v_new := public._mock_check_time(p_time, b.place, b.id);
  select * into s from public.mock_speaking_slots where id = b.speaking_slot_id;
  if found and s.status = 'scheduled' then perform public._mock_check_gap(v_new, s.scheduled_at, s.duration_minutes); end if;
  update public.mock_bookings set exam_time_id = p_time, moved_count = moved_count + 1, reminded_day = false, reminded_hour = false where id = b.id;
  perform public._mock_tell(b.student_id, 'mock_booking', 'Your main exam was moved', 'New time: ' || public.mock_when(v_new) || '.');
end $$;

-- Only the examiner of that session or the teacher can change Speaking.
create or replace function public.move_mock_speaking(p_booking uuid, p_open_slot uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
declare b public.mock_bookings%rowtype; o public.speaking_open_slots%rowtype; s public.mock_speaking_slots%rowtype; v_main timestamptz; v_id uuid;
begin
  select * into b from public.mock_bookings where id = p_booking for update;
  if not found or b.status not in ('confirmed', 'started', 'finished', 'missed') then raise exception 'Booking not found.'; end if;
  select * into s from public.mock_speaking_slots where id = b.speaking_slot_id for update;
  if not public.is_teacher() and (s.examiner_id is distinct from auth.uid() or not public.is_speaking_examiner()) then
    raise exception 'Only the examiner or the teacher can change the Speaking time.'; end if;
  if s.status in ('completed', 'no_show') then raise exception 'This Speaking exam is already over.'; end if;
  select * into o from public.speaking_open_slots where id = p_open_slot for update;
  if not found or o.status <> 'open' or o.starts_at < now() then raise exception 'That time is not free any more.'; end if;
  if not public.is_teacher() and o.examiner_id <> auth.uid() then raise exception 'Choose one of your own free times.'; end if;
  select starts_at into v_main from public.mock_exam_times where id = b.exam_time_id;
  if b.status in ('confirmed', 'started') then perform public._mock_check_gap(v_main, o.starts_at, o.duration_minutes); end if;
  update public.speaking_open_slots set booked_slot_id = null, status = case when starts_at > now() then 'open' else 'booked' end
   where booked_slot_id = s.id;
  if s.status = 'scheduled' then
    v_id := s.id;
    update public.mock_speaking_slots set scheduled_at = o.starts_at, duration_minutes = o.duration_minutes, examiner_id = o.examiner_id,
           notified_5min = false, meeting_link = case when examiner_id = o.examiner_id then meeting_link end where id = s.id;
  else
    insert into public.mock_speaking_slots (student_id, examiner_id, scheduled_at, duration_minutes, status)
    values (b.student_id, o.examiner_id, o.starts_at, o.duration_minutes, 'scheduled') returning id into v_id;
  end if;
  update public.speaking_open_slots set status = 'booked', booked_slot_id = v_id where id = o.id;
  update public.mock_bookings set speaking_slot_id = v_id, speaking_open_slot_id = o.id, speaking_reminded_day = false, speaking_reminded_hour = false where id = b.id;
  perform public._mock_tell(b.student_id, 'mock_booking', 'Your Speaking time was changed', 'New time: ' || public.mock_when(o.starts_at) || '.');
  if o.examiner_id is distinct from auth.uid() then
    perform public._mock_tell(o.examiner_id, 'mock_booking', 'Speaking exam moved to you', public._mock_name(b.student_id) || ': ' || public.mock_when(o.starts_at) || '.');
  end if;
end $$;

-- Opens the exam. No code to type: the booking is the ticket.
create or replace function public.start_mock_booking(p_booking uuid)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare b public.mock_bookings%rowtype; v_start timestamptz; v_late int; v_allowed int;
begin
  select * into b from public.mock_bookings where id = p_booking for update;
  if not found or b.student_id is distinct from auth.uid() then raise exception 'Booking not found.'; end if;
  if b.status = 'started' then return b.set_id; end if;
  if b.status <> 'confirmed' then raise exception 'This mock cannot be started.'; end if;
  select starts_at into v_start from public.mock_exam_times where id = b.exam_time_id;
  select late_minutes into v_allowed from public.mock_settings where id = 1;
  if now() < v_start then raise exception 'The exam opens at %.', public.mock_when(v_start); end if;
  if now() >= v_start + v_allowed * interval '1 minute' then
    raise exception 'Entry is closed. It closes % minutes after the start.', v_allowed; end if;
  v_late := floor(extract(epoch from now() - v_start) / 60);
  insert into public.mock_access_codes (code, student_id, full_mock_set_id, used_at, entered_full_name)
  values ('BOOK-' || b.ticket_no, b.student_id, b.set_id, now(), public._mock_name(b.student_id));
  update public.mock_bookings set status = 'started', started_at = now(), late_minutes = v_late where id = b.id;
  if v_late >= 1 then
    perform public._mock_tell_teachers('mock_late', 'Late for the mock',
      public._mock_name(b.student_id) || ' started ' || v_late || ' min late (' || public.mock_when(v_start) || ').');
  end if;
  return b.set_id;
end $$;

-- ------------------------------------------------ one clock, no breaks
create or replace function public._mock_link_attempt() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_op = 'INSERT' then
    update public.mock_bookings set full_attempt_id = new.id
     where student_id = new.student_id and set_id = new.set_id and status = 'started' and full_attempt_id is null;
  elsif new.stage = 'done' and old.stage <> 'done' then
    update public.mock_bookings set status = 'finished' where full_attempt_id = new.id and status = 'started';
  end if;
  return null;
end $$;
drop trigger if exists trg_mock_link_attempt on public.full_mock_attempts;
create trigger trg_mock_link_attempt after insert or update of stage on public.full_mock_attempts
  for each row execute function public._mock_link_attempt();

-- When the current part has to begin at the latest: 10 minutes for the sound
-- check before Listening, 3 minutes between the other parts.
create or replace function public._mock_part_start(p_full uuid) returns timestamptz
language sql stable security definer set search_path to 'public' as $$
  select case f.stage
    when 'listening' then f.started_at + interval '10 minutes'
    when 'reading' then coalesce((select submitted_at from public.mock_attempts where id = f.listening_attempt_id), f.updated_at, f.started_at) + interval '3 minutes'
    when 'writing' then coalesce((select submitted_at from public.mock_attempts where id = f.reading_attempt_id), f.updated_at, f.started_at) + interval '3 minutes'
  end from public.full_mock_attempts f where f.id = p_full $$;

create or replace function public._mock_booking_clock() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare v_student uuid; v_full uuid;
begin
  v_student := case when tg_table_name = 'mock_attempts' then (to_jsonb(new)->>'user_id')::uuid else (to_jsonb(new)->>'student_id')::uuid end;
  select f.id into v_full from public.mock_bookings b
    join public.full_mock_attempts f on f.id = b.full_attempt_id
    join public.full_mock_sets s on s.id = b.set_id
   where b.student_id = v_student and b.status = 'started'
     and new.exam_id = case f.stage when 'listening' then s.listening_exam_id when 'reading' then s.reading_exam_id when 'writing' then s.writing_exam_id end;
  if v_full is not null then
    new.deadline_at := least(new.deadline_at, public._mock_part_start(v_full) + (new.deadline_at - new.started_at));
  end if;
  return new;
end $$;
drop trigger if exists trg_zz_mock_booking_clock on public.mock_attempts;
create trigger trg_zz_mock_booking_clock before insert on public.mock_attempts for each row execute function public._mock_booking_clock();
drop trigger if exists trg_zz_mock_booking_clock on public.writing_mock_attempts;
create trigger trg_zz_mock_booking_clock before insert on public.writing_mock_attempts for each row execute function public._mock_booking_clock();

-- Ends the current part and moves on. Same marking as a normal hand-in
-- (the old "End section now" ignored accepted answers and "Choose TWO").
create or replace function public._mock_advance(p_full_id uuid)
returns text language plpgsql security definer set search_path to 'public' as $$
declare f public.full_mock_attempts%rowtype; s public.full_mock_sets%rowtype; v_kind text; v_id uuid; v_next text;
  v_exam uuid; v_answers jsonb; a text; ok boolean; m int; v_score int := 0; v_max int := 0; q record;
begin
  select * into f from public.full_mock_attempts where id = p_full_id for update;
  if not found then raise exception 'That sitting no longer exists.'; end if;
  if f.stage = 'done' then raise exception 'This sitting is already finished.'; end if;
  select * into s from public.full_mock_sets where id = f.set_id;
  select kind, attempt_id into v_kind, v_id from public._full_mock_live_section(p_full_id);
  v_next := public.full_mock_next_stage(f.stage, f.sections);

  if v_kind is null and f.stage in ('listening', 'reading') then
    select x.id into v_id from public.mock_attempts x
     where x.user_id = f.student_id and x.submitted_at is not null and x.started_at >= f.started_at
       and x.exam_id = case f.stage when 'listening' then s.listening_exam_id else s.reading_exam_id end
     order by x.submitted_at desc limit 1;
  elsif v_kind is null then
    select w.id into v_id from public.writing_mock_attempts w
     where w.student_id = f.student_id and w.submitted_at is not null and w.started_at >= f.started_at and w.exam_id = s.writing_exam_id
     order by w.submitted_at desc limit 1;
  end if;

  if v_kind = 'rl' then
    select exam_id, coalesce(draft_answers->'answers', '{}'::jsonb) into v_exam, v_answers from public.mock_attempts where id = v_id;
    for q in select mq.id, mq.type, mq.correct_answer, mq.accepted_answers, mq.points, mq.options, g.word_limit
               from public.mock_questions mq join public.mock_sections ms on ms.id = mq.section_id
               left join public.mock_question_groups g on g.id = mq.group_id where ms.exam_id = v_exam
    loop
      a := v_answers ->> q.id::text;
      if q.type = 'multi_select' then
        m := least(q.points, public.mock_multi_select_marks(a, q.correct_answer, q.options)); ok := m >= q.points;
      else
        ok := public.mock_answer_is_correct(a, q.correct_answer, q.accepted_answers, q.word_limit); m := case when ok then q.points else 0 end;
      end if;
      insert into public.mock_answers (attempt_id, question_id, student_answer, is_correct, points_awarded) values (v_id, q.id, a, ok, m)
      on conflict (attempt_id, question_id) do update set student_answer = excluded.student_answer, is_correct = excluded.is_correct, points_awarded = excluded.points_awarded;
      v_max := v_max + q.points; v_score := v_score + m;
    end loop;
    perform set_config('app.mock_grading', 'on', true);
    update public.mock_attempts set submitted_at = now(), score = v_score, max_score = v_max, paused_at = null where id = v_id;
    perform set_config('app.mock_grading', 'off', true);
  elsif v_kind = 'w' then
    update public.writing_mock_attempts set submitted_at = now(), auto_submitted = true, paused_at = null where id = v_id;
  end if;

  update public.full_mock_attempts set stage = v_next,
         listening_attempt_id = case when f.stage = 'listening' then coalesce(v_id, listening_attempt_id) else listening_attempt_id end,
         reading_attempt_id = case when f.stage = 'reading' then coalesce(v_id, reading_attempt_id) else reading_attempt_id end,
         writing_attempt_id = case when f.stage = 'writing' then coalesce(v_id, writing_attempt_id) else writing_attempt_id end,
         completed_at = case when v_next = 'done' then now() else completed_at end, updated_at = now()
   where id = p_full_id;
  return v_next;
end $$;

create or replace function public.teacher_advance_full_mock(p_full_id uuid)
returns text language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_teacher() then raise exception 'Only teachers can end a section.'; end if;
  return public._mock_advance(p_full_id);
end $$;

-- ----------------------------------------------- the clock, every minute
create or replace function public.mock_clock() returns void language plpgsql security definer set search_path to 'public' as $$
declare r record; v_late int; v_dead timestamptz; v_done timestamptz;
begin
  if not pg_try_advisory_xact_lock(hashtext('mock-clock')) then return; end if;
  select late_minutes into v_late from public.mock_settings where id = 1;

  -- unpaid seats go back
  for r in select id, student_id from public.mock_bookings where status = 'awaiting_payment' and hold_until < now() loop
    perform public._mock_release(r.id, 'expired');
    perform public._mock_tell(r.student_id, 'mock_booking', 'Your mock was not paid', 'We did not get a receipt in time, so the seat is free again. If you already paid, register again and send the same receipt.');
  end loop;

  -- reminders, one day and one hour before
  for r in select b.id, b.student_id, t.starts_at from public.mock_bookings b join public.mock_exam_times t on t.id = b.exam_time_id
            where b.status = 'confirmed' and t.starts_at > now() and ((not b.reminded_day and t.starts_at <= now() + interval '1 day') or (not b.reminded_hour and t.starts_at <= now() + interval '1 hour')) loop
    update public.mock_bookings set reminded_day = true, reminded_hour = reminded_hour or r.starts_at <= now() + interval '1 hour' where id = r.id;
    perform public._mock_tell(r.student_id, 'mock_reminder', case when r.starts_at <= now() + interval '1 hour' then 'Your mock starts soon' else 'Your mock is less than a day away' end,
      public.mock_when(r.starts_at) || '. Entry closes ' || v_late || ' minutes after the start. THERE ARE NO BREAKS between Listening, Reading and Writing.');
  end loop;
  for r in select b.id, b.student_id, s.scheduled_at from public.mock_bookings b join public.mock_speaking_slots s on s.id = b.speaking_slot_id
            where s.status = 'scheduled' and s.scheduled_at > now() and ((not b.speaking_reminded_day and s.scheduled_at <= now() + interval '1 day') or (not b.speaking_reminded_hour and s.scheduled_at <= now() + interval '1 hour')) loop
    update public.mock_bookings set speaking_reminded_day = true, speaking_reminded_hour = speaking_reminded_hour or r.scheduled_at <= now() + interval '1 hour' where id = r.id;
    perform public._mock_tell(r.student_id, 'mock_reminder', case when r.scheduled_at <= now() + interval '1 hour' then 'Your Speaking exam is soon' else 'Your Speaking exam is less than a day away' end, public.mock_when(r.scheduled_at) || '.');
  end loop;

  -- nobody came: the exam counts as used
  for r in select b.id, b.student_id, t.starts_at from public.mock_bookings b join public.mock_exam_times t on t.id = b.exam_time_id
            where b.status = 'confirmed' and t.starts_at + v_late * interval '1 minute' <= now() loop
    update public.mock_bookings set status = 'missed' where id = r.id;
    perform public._mock_tell(r.student_id, 'mock_late', 'You missed your mock', 'The exam started at ' || public.mock_when(r.starts_at) || ' and entry is closed. The money is not refunded.');
    perform public._mock_tell_teachers('mock_late', 'Missed the mock', public._mock_name(r.student_id) || ' did not come (' || public.mock_when(r.starts_at) || ').');
  end loop;

  -- time is up: hand in the part and go on, even if the student is offline
  for r in select f.id, f.stage, f.student_id, f.started_at, s.listening_exam_id l, s.reading_exam_id rd, s.writing_exam_id w
             from public.mock_bookings b join public.full_mock_attempts f on f.id = b.full_attempt_id join public.full_mock_sets s on s.id = f.set_id
            where b.status = 'started' and f.stage <> 'done' and f.paused_at is null loop
    begin
      v_dead := null; v_done := null;
      if r.stage = 'writing' then
        select max(deadline_at) filter (where submitted_at is null), max(submitted_at) into v_dead, v_done from public.writing_mock_attempts
         where student_id = r.student_id and exam_id = r.w and started_at >= r.started_at;
      else
        select max(deadline_at) filter (where submitted_at is null), max(submitted_at) into v_dead, v_done from public.mock_attempts
         where user_id = r.student_id and exam_id = case r.stage when 'listening' then r.l else r.rd end and started_at >= r.started_at;
      end if;
      if (v_dead is not null and v_dead + interval '3 minutes' < now())
         or (v_dead is null and v_done is not null and v_done + interval '3 minutes' < now())
         or (v_dead is null and v_done is null and public._mock_part_start(r.id) + interval '60 minutes' < now()) then
        perform public._mock_advance(r.id);
      end if;
    exception when others then raise warning 'mock clock %: %', r.id, sqlerrm;
    end;
  end loop;
  update public.mock_bookings set status = 'missed' where status = 'started' and full_attempt_id is null and started_at < now() - interval '4 hours';
end $$;

-- ------------------------------------------------- a mock every two weeks
create or replace function public._mock_rule()
returns table (student_id uuid, name text, last_mock timestamptz, next_mock timestamptz, due date)
language sql stable security definer set search_path to 'public' as $$
  select p.id, coalesce(nullif(p.full_name, ''), p.username), l.t, n.t,
         (greatest(l.t, s.rule_from::timestamptz, p.created_at) at time zone 'Asia/Tashkent')::date + s.cycle_days
    from public.profiles p cross join public.mock_settings s
    left join lateral (select max(f.started_at) t from public.full_mock_attempts f where f.student_id = p.id) l on true
    left join lateral (select min(t.starts_at) t from public.mock_bookings b join public.mock_exam_times t on t.id = b.exam_time_id
                        where b.student_id = p.id and b.status in ('confirmed', 'started')) n on true
   where p.role = 'student' and p.status = 'approved' $$;

create or replace function public.mock_rule_list()
returns table (student_id uuid, name text, last_mock timestamptz, next_mock timestamptz, due date)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_teacher() then raise exception 'Only the teacher can see this.'; end if;
  return query select * from public._mock_rule() x order by x.due, x.name;
end $$;

create or replace function public.my_mock_due() returns date language sql stable security definer set search_path to 'public' as $$
  select due from public._mock_rule() where student_id = auth.uid() and (select rule_on from public.mock_settings where id = 1) $$;

create or replace function public.mock_rule_daily() returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not (select rule_on and registration_open from public.mock_settings where id = 1) then return; end if;
  insert into public.notifications (user_id, type, title, body, link)
  select x.student_id, 'mock_rule', 'Time for your mock',
         case when x.due < (now() at time zone 'Asia/Tashkent')::date then 'You are late. Every student takes a mock every two weeks. Please register now.'
              else 'Every student takes a mock every two weeks. Please register by ' || to_char(x.due, 'FMDD Mon') || '.' end, '/app'
    from public._mock_rule() x
   where x.next_mock is null and x.due <= (now() at time zone 'Asia/Tashkent')::date + 3
     and not exists (select 1 from public.notifications n where n.user_id = x.student_id and n.type = 'mock_rule' and n.created_at > now() - interval '70 hours');
end $$;

-- -------------------------------------------------------------- who may call
do $$ declare f record; begin
  for f in select oid::regprocedure::text s, proname n from pg_proc where pronamespace = 'public'::regnamespace and proname in
    ('_mock_tell','_mock_tell_teachers','_mock_name','_mock_check_time','_mock_check_gap','_mock_confirm','_mock_release','_mock_link_attempt','_mock_part_start',
     '_mock_booking_clock','_mock_advance','mock_clock','_mock_rule','mock_rule_daily','mock_times_open','mock_examiners_with_card','open_mock_times','close_mock_time',
     'register_mock','submit_mock_receipt','check_mock_receipt','cancel_mock_booking','move_mock_booking','move_mock_speaking','start_mock_booking','mock_rule_list','my_mock_due','teacher_advance_full_mock')
  loop
    execute 'revoke all on function ' || f.s || ' from public, anon, authenticated';
    if f.n !~ '^_' and f.n not in ('mock_clock', 'mock_rule_daily') then execute 'grant execute on function ' || f.s || ' to authenticated'; end if;
  end loop;
end $$;

select cron.unschedule(jobid) from cron.job where jobname in ('mock-clock', 'mock-rule-daily');
select cron.schedule('mock-clock', '* * * * *', 'select public.mock_clock()');
select cron.schedule('mock-rule-daily', '10 4 * * *', 'select public.mock_rule_daily()');
commit;

select 'Ready. Registration is closed until you open it in the Mock Center.' as result, (select count(*) from cron.job where jobname in ('mock-clock', 'mock-rule-daily')) as clocks;
