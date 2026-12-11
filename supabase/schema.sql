-- Run once in the Supabase SQL Editor before using sign-up.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 2 and 24),
  email text not null,
  points integer not null default 500 check (points >= 0),
  created_at timestamptz not null default now()
);

-- Immutable ledger. balance_after is the user's accumulated point balance.
create table if not exists public.point_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  point_change integer not null,
  balance_after integer not null check (balance_after >= 0),
  reason text not null,
  created_at timestamptz not null default now()
);
create index if not exists point_history_user_created_at_idx on public.point_history (user_id, created_at desc);

-- Safe to run after the first version of this schema as well.
alter table public.profiles add column if not exists nickname text;
update public.profiles
set nickname = case
  when char_length(split_part(email, '@', 1)) between 2 and 24 then split_part(email, '@', 1)
  else '라이더'
end
where nickname is null;
alter table public.profiles alter column nickname set not null;
alter table public.profiles alter column points set default 500;
alter table public.profiles drop constraint if exists profiles_nickname_length;
alter table public.profiles add constraint profiles_nickname_length check (char_length(nickname) between 2 and 24);

-- Backfill accounts created before this trigger was installed.
insert into public.profiles (id, nickname, email, points)
select
  id,
  case when char_length(coalesce(raw_user_meta_data ->> 'nickname', split_part(email, '@', 1))) between 2 and 24
    then coalesce(raw_user_meta_data ->> 'nickname', split_part(email, '@', 1)) else '라이더' end,
  email,
  0
from auth.users
on conflict (id) do nothing;

alter table public.profiles enable row level security;
drop policy if exists "Users read their own profile" on public.profiles;
create policy "Users read their own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);

alter table public.point_history enable row level security;
drop policy if exists "Users read their own point history" on public.point_history;
create policy "Users read their own point history" on public.point_history for select to authenticated using ((select auth.uid()) = user_id);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, nickname, email, points)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'nickname', ''), '라이더'), new.email, 500);
  insert into public.point_history (user_id, point_change, balance_after, reason)
  values (new.id, 500, 500, 'welcome_signup');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
