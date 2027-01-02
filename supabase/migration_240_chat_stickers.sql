-- migration_240_chat_stickers.sql  (2 Jan 2027)
-- Students can send the stickers they collected with Luna and Rex in private and group chats.
-- RUN AFTER migration_221_pet_house.sql (already in). Safe to run twice. Nothing old is changed or deleted.
-- A student can send only a sticker from their own collection; a teacher can send every sticker.
-- Stickers are allowed in a group even when photos are switched off there, the same as emoji.

begin;

-- what the signed-in person can send: {"all": true} for a teacher, {"luna": {"tub": 1767...}, "rex": {...}} for a student
create or replace function public.my_chat_stickers()
 returns jsonb language sql stable security definer set search_path to 'public'
as $f$
  select case when public.is_teacher() then jsonb_build_object('all', true)
    else coalesce((
      select jsonb_object_agg(s.pet, case when jsonb_typeof(s.state -> 'stickers') = 'object' then s.state -> 'stickers' else '{}'::jsonb end)
      from public.pet_house_state s where s.user_id = auth.uid()), '{}'::jsonb) end;
$f$;
revoke all on function public.my_chat_stickers() from public, anon;
grant execute on function public.my_chat_stickers() to authenticated;

-- stops a message whose sticker is not in the sender's collection
create or replace function public.chat_sticker_check(p_url text)
 returns void language plpgsql stable security definer set search_path to 'public'
as $f$
declare m text[] := regexp_match(coalesce(p_url, ''), '^/stickers/(luna|rex)/([a-z_]{2,30})\.webp$');
begin
  if m is null then raise exception 'This sticker cannot be sent.' using errcode = 'P0001'; end if;
  if auth.uid() is null or public.is_teacher() then return; end if;
  if not exists (select 1 from public.pet_house_state s
                 where s.user_id = auth.uid() and s.pet = m[1]
                   and jsonb_typeof(s.state -> 'stickers') = 'object' and (s.state -> 'stickers') ? m[2]) then
    raise exception 'You have not collected this sticker yet.' using errcode = 'P0001';
  end if;
end $f$;
revoke all on function public.chat_sticker_check(text) from public, anon, authenticated;

-- private chats keep a sticker as {"type":"sticker","url":"/stickers/luna/tub.webp","name":"First bath"}
create or replace function public.messages_sticker_guard()
 returns trigger language plpgsql security definer set search_path to 'public'
as $f$
declare j jsonb;
begin
  if tg_op = 'UPDATE' and new.content is not distinct from old.content then return new; end if;
  if left(ltrim(coalesce(new.content, '')), 1) <> '{' then return new; end if;
  begin j := new.content::jsonb; exception when others then return new; end; -- ordinary text that starts with {
  if j ->> 'type' = 'sticker' then perform public.chat_sticker_check(j ->> 'url'); end if;
  return new;
end $f$;
revoke all on function public.messages_sticker_guard() from public, anon, authenticated;
drop trigger if exists messages_sticker_guard on public.messages;
create trigger messages_sticker_guard before insert or update of content on public.messages
  for each row execute function public.messages_sticker_guard();

-- group chats keep it in media_type / media_url / media_name
alter table public.group_messages drop constraint if exists group_messages_media_type_check;
alter table public.group_messages add constraint group_messages_media_type_check
  check (media_type in ('image', 'video', 'audio', 'video_note', 'file', 'sticker'));

create or replace function public.group_messages_sticker_guard()
 returns trigger language plpgsql security definer set search_path to 'public'
as $f$
begin
  if new.media_type = 'sticker'
     and (tg_op = 'INSERT' or new.media_type is distinct from old.media_type or new.media_url is distinct from old.media_url) then
    perform public.chat_sticker_check(new.media_url);
  end if;
  return new;
end $f$;
revoke all on function public.group_messages_sticker_guard() from public, anon, authenticated;
drop trigger if exists group_messages_sticker_guard on public.group_messages;
create trigger group_messages_sticker_guard before insert or update of media_type, media_url on public.group_messages
  for each row execute function public.group_messages_sticker_guard();

-- the same rule as migration_65, plus the first line for stickers
create or replace function public.group_message_allowed(check_group_id uuid, check_media_type text)
 returns boolean language sql stable security definer set search_path to 'public'
as $f$
  select
    check_media_type is null
    or check_media_type = 'sticker'
    or public.is_teacher()
    or public.is_group_admin(check_group_id)
    or (
      check_media_type in ('image', 'video', 'file')
      and coalesce((select allow_media from public.groups where id = check_group_id), true)
    )
    or (
      check_media_type in ('audio', 'video_note')
      and coalesce((select allow_voice_video_notes from public.groups where id = check_group_id), true)
    );
$f$;

-- notifications (site, phone, Telegram) say "Sticker". The rest of both functions is unchanged:
-- the line is added to the live version, so nothing written there later is lost.
do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('public.message_preview_text(text)'::regprocedure);
  if d not like '%''sticker''%' then
    n := replace(d, 'when ''image'' then ''📷 Photo''', 'when ''sticker'' then ''🐾 Sticker'' when ''image'' then ''📷 Photo''');
    if n = d then raise exception 'message_preview_text has changed: tell Claude.'; end if;
    execute n;
  end if;
  d := pg_get_functiondef('public.notify_group_message()'::regprocedure);
  if d not like '%''sticker''%' then
    n := replace(d, 'when new.media_type = ''image'' then ''📷 Photo''', 'when new.media_type = ''sticker'' then ''🐾 Sticker'' when new.media_type = ''image'' then ''📷 Photo''');
    if n = d then raise exception 'notify_group_message has changed: tell Claude.'; end if;
    execute n;
  end if;
end $do$;

commit;
notify pgrst, 'reload schema';
