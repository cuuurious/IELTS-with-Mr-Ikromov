-- =============================================================================================
-- migration_180: sign-in without showing anyone a student's email (Jasur, 29 Dec 2026: "fix everything")
--
-- Before: auth_email_for_username(username) and password_reset_target(login) gave ANYONE, even
-- someone not signed in, the real email of any student whose username they typed.
--
-- PART A (safe to run any time; the old site keeps working):
--   * login_email(username, password) returns the email ONLY when the password is right, so only
--     the student can learn it. Wrong passwords are counted: after 10 wrong tries in 15 minutes
--     for one username, it waits 15 minutes (stops guessing passwords this way).
--   * Password reset links are sent by the password-reset-link Edge Function, which never shows
--     the full email (only m***@gmail.com).
-- PART B (run ONLY after the new site is pushed and live): takes the old two lookups away from
--   visitors who are not signed in / not the server.
-- =============================================================================================

-- ---------------------------------------------------------------- PART A
create table if not exists public.login_fail (
  id bigint generated always as identity primary key,
  username text not null,
  at timestamptz not null default now()
);
create index if not exists login_fail_user_at_idx on public.login_fail (username, at);
alter table public.login_fail enable row level security;
revoke all on public.login_fail from anon, authenticated;

create or replace function public.login_email(p_username text, p_password text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_user text := lower(trim(coalesce(p_username, ''))); v_email text; v_hash text;
begin
  if v_user = '' or coalesce(p_password, '') = '' then return null; end if;
  if (select count(*) from public.login_fail f where f.username = v_user and f.at > now() - interval '15 minutes') >= 10 then
    raise exception 'Too many wrong passwords. Please wait 15 minutes and try again.';
  end if;
  select u.email, u.encrypted_password into v_email, v_hash
    from public.profiles p join auth.users u on u.id = p.id
   where lower(trim(p.username)) = v_user and u.email is not null
   limit 1;
  if v_email is not null and v_hash is not null and v_hash <> '' and extensions.crypt(p_password, v_hash) = v_hash then
    delete from public.login_fail f where f.username = v_user;
    return v_email;
  end if;
  insert into public.login_fail (username) values (v_user);
  delete from public.login_fail f where f.at < now() - interval '1 day';
  return null;
end $$;
revoke all on function public.login_email(text, text) from public;
grant execute on function public.login_email(text, text) to anon, authenticated;

-- ---------------------------------------------------------------- PART B (after the push only)
-- revoke execute on function public.auth_email_for_username(text) from public, anon, authenticated;
-- revoke execute on function public.password_reset_target(text) from public, anon, authenticated;
-- grant execute on function public.password_reset_target(text) to service_role;
