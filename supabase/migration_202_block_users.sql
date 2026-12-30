-- migration_202: block a person in private chats, like Telegram (30 Dec 2026).
-- A student can block another student; nobody can block a teacher.
-- While a block stands, neither side can send the other a private message.
-- Group chats are not affected. Safe to run twice.

create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists user_blocks_blocked_idx on public.user_blocks (blocked_id);

alter table public.user_blocks enable row level security;
revoke all on public.user_blocks from anon;
drop policy if exists user_blocks_select_own on public.user_blocks;
create policy user_blocks_select_own on public.user_blocks
  for select to authenticated using (blocker_id = (select auth.uid()));
-- No insert/delete policies: changes go through the two functions below.

-- true when either person has blocked the other
create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;
revoke all on function public.is_blocked_between(uuid, uuid) from public, anon;
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;

create or replace function public.block_user(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Not signed in'; end if;
  if p_user is null or p_user = me then raise exception 'You cannot block yourself'; end if;
  if exists (select 1 from public.profiles where id = p_user and role = 'teacher') then
    raise exception 'Teachers cannot be blocked';
  end if;
  insert into public.user_blocks (blocker_id, blocked_id) values (me, p_user)
  on conflict do nothing;
end $$;

create or replace function public.unblock_user(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.user_blocks where blocker_id = auth.uid() and blocked_id = p_user;
end $$;

revoke all on function public.block_user(uuid) from public, anon;
revoke all on function public.unblock_user(uuid) from public, anon;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;

-- private messages: refuse when a block stands between the two people
drop policy if exists msg_insert_participant on public.messages;
create policy msg_insert_participant on public.messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and not public.is_blocked_between(sender_id, receiver_id)
  );
