-- jsr database. Paste this whole file into Supabase > SQL Editor and press Run, once, in a NEW empty project.
-- Visitors can read published places only. Signed-in people can send updates. Only admins can publish, edit or delete.

create schema if not exists app_private;
grant usage on schema app_private to anon, authenticated;

-- ---------- people ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'admin')),
  points int not null default 0,
  created_at timestamptz not null default now()
);
create function app_private.new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.profiles (id) values (new.id) on conflict do nothing; return new; end $$;
create trigger jsr_new_user after insert on auth.users for each row execute function app_private.new_user();
insert into public.profiles (id) select id from auth.users on conflict do nothing;

create function app_private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin') $$;
revoke all on function app_private.is_admin() from public;
grant execute on function app_private.is_admin() to anon, authenticated;

-- ---------- places and menus ----------
create table public.places (
  id text primary key check (id ~ '^[A-Za-z0-9-]{1,64}$'),
  name text not null check (length(name) between 1 and 80),
  type text not null check (type in ('Restaurant', 'Cafe', 'Bar', 'Hotel restaurant', 'Dhaba', 'Food stall')),
  area text not null check (length(area) between 1 and 60),
  zone text,
  lat double precision not null check (lat between 14.8 and 15.9),
  lng double precision not null check (lng between 73.6 and 74.5),
  status text not null default 'draft' check (status in ('draft', 'published', 'hidden')),
  sample boolean not null default false,
  gst numeric not null default 5 check (gst between 0 and 40),
  tax_included boolean not null default false,
  hours jsonb, fssai jsonb not null default '{}', extras jsonb not null default '{}', offers jsonb not null default '[]',
  phone text, checked date, updated_at timestamptz not null default now()
);
create table public.menu_items (
  id text primary key check (id ~ '^[A-Za-z0-9-]{1,80}$'),
  place_id text not null references public.places (id) on delete cascade,
  section text not null default 'Menu', name text not null check (length(name) between 1 and 80),
  price numeric not null check (price > 0 and price < 100000), student_price numeric check (student_price > 0),
  serves int not null default 1 check (serves between 1 and 50),
  cat text not null check (cat in ('main', 'starter', 'side', 'drink', 'dessert')),
  veg boolean not null default false, alcohol boolean not null default false,
  source text not null default 'owner' check (source in ('owner', 'user', 'bill')),
  checked date not null default current_date, checks int not null default 1, sort int not null default 0
);
create index on public.menu_items (place_id);

-- Every price we ever had. Filled by the database itself, so nothing is lost or changed later.
create table public.price_checks (
  id bigint generated always as identity primary key,
  item_id text not null, place_id text not null, item_name text not null, price numeric not null,
  source text not null, checked date not null, checks int not null, created_at timestamptz not null default now()
);
create index on public.price_checks (item_id, created_at);
create function app_private.log_price() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.price is distinct from old.price or new.checked is distinct from old.checked or new.checks is distinct from old.checks then
    insert into public.price_checks (item_id, place_id, item_name, price, source, checked, checks) values (new.id, new.place_id, new.name, new.price, new.source, new.checked, new.checks);
  end if; return new;
end $$;
create trigger jsr_log_price after insert or update on public.menu_items for each row execute function app_private.log_price();
create function app_private.touch() returns trigger language plpgsql set search_path = '' as $$ begin new.updated_at := now(); return new; end $$;
create trigger jsr_touch before update on public.places for each row execute function app_private.touch();

-- ---------- fares, routes and rules ----------
create table public.settings (key text primary key, value jsonb not null);

-- ---------- updates from visitors ----------
create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('confirm', 'price', 'correction', 'bill', 'photo', 'place')),
  place_id text references public.places (id) on delete cascade,
  item_id text references public.menu_items (id) on delete set null,
  payload jsonb not null default '{}' check (pg_column_size(payload) < 12000),
  photo_path text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note text, created_at timestamptz not null default now(), reviewed_at timestamptz,
  check (kind = 'place' or place_id is not null)
);
create index on public.submissions (status, created_at desc);
create index on public.submissions (user_id, created_at desc);
create unique index one_bill_once on public.submissions ((payload ->> 'key')) where kind = 'bill' and status <> 'rejected';
create unique index one_confirm_waiting on public.submissions (user_id, item_id) where kind = 'confirm' and status = 'pending';

create function app_private.limit_submissions() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.submissions where user_id = new.user_id and created_at > now() - interval '1 day') >= 30 then raise exception 'You have sent a lot today. Try again tomorrow.'; end if;
  if new.kind = 'bill' and (select count(*) from public.submissions where user_id = new.user_id and kind = 'bill' and created_at > now() - interval '1 day') >= 5 then raise exception 'You can send 5 bills a day.'; end if;
  return new;
end $$;
create trigger jsr_limit before insert on public.submissions for each row execute function app_private.limit_submissions();

-- Approve or refuse one update. Only admins can run it. Prices change here and nowhere else.
create function public.review_submission(p_id uuid, p_approve boolean, p_note text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare s public.submissions; l jsonb; v numeric; pts int;
begin
  if not app_private.is_admin() then raise exception 'permission denied'; end if;
  select * into s from public.submissions where id = p_id and status = 'pending' for update;
  if not found then raise exception 'This update was already checked.'; end if;
  if p_approve then
    if s.kind = 'confirm' then
      update public.menu_items set checks = checks + 1, checked = current_date where id = s.item_id and place_id = s.place_id;
    elsif s.kind = 'price' then
      v := (s.payload ->> 'price')::numeric;
      update public.menu_items set price = v, checks = 1, checked = current_date, source = case when coalesce((s.payload ->> 'owner')::boolean, false) then 'owner' else 'user' end where id = s.item_id and place_id = s.place_id;
    elsif s.kind = 'bill' then
      for l in select * from jsonb_array_elements(s.payload -> 'lines') loop
        v := (l ->> 'each')::numeric;
        update public.menu_items set checks = case when price = v then checks + 1 else 1 end, price = v, checked = least((s.payload ->> 'date')::date, current_date), source = 'bill' where id = l ->> 'itemId' and place_id = s.place_id;
      end loop;
    end if;
    pts := case s.kind when 'confirm' then 1 when 'price' then 2 when 'correction' then 2 when 'bill' then 3 else 5 end;
    update public.profiles set points = points + pts where id = s.user_id;
  end if;
  update public.submissions set status = case when p_approve then 'approved' else 'rejected' end, note = left(p_note, 200), reviewed_at = now(), photo_path = null where id = p_id;
end $$;
revoke all on function public.review_submission(uuid, boolean, text) from public, anon;
grant execute on function public.review_submission(uuid, boolean, text) to authenticated;

-- ---------- who may do what ----------
alter table public.profiles enable row level security;
alter table public.places enable row level security;
alter table public.menu_items enable row level security;
alter table public.price_checks enable row level security;
alter table public.settings enable row level security;
alter table public.submissions enable row level security;

revoke all on public.profiles, public.places, public.menu_items, public.price_checks, public.settings, public.submissions from anon, authenticated;
grant select on public.places, public.menu_items, public.settings to anon, authenticated;
grant insert, update, delete on public.places, public.menu_items, public.settings to authenticated;
grant select on public.profiles, public.price_checks to authenticated;
grant select, delete on public.submissions to authenticated;
grant insert (user_id, kind, place_id, item_id, payload, photo_path) on public.submissions to authenticated;

create policy "read published" on public.places for select to anon, authenticated using (status = 'published' or (select app_private.is_admin()));
create policy "admin adds" on public.places for insert to authenticated with check ((select app_private.is_admin()));
create policy "admin edits" on public.places for update to authenticated using ((select app_private.is_admin())) with check ((select app_private.is_admin()));
create policy "admin deletes" on public.places for delete to authenticated using ((select app_private.is_admin()));

create policy "read published" on public.menu_items for select to anon, authenticated using ((select app_private.is_admin()) or exists (select 1 from public.places p where p.id = place_id and p.status = 'published'));
create policy "admin adds" on public.menu_items for insert to authenticated with check ((select app_private.is_admin()));
create policy "admin edits" on public.menu_items for update to authenticated using ((select app_private.is_admin())) with check ((select app_private.is_admin()));
create policy "admin deletes" on public.menu_items for delete to authenticated using ((select app_private.is_admin()));

create policy "read settings" on public.settings for select to anon, authenticated using (true);
create policy "admin adds" on public.settings for insert to authenticated with check ((select app_private.is_admin()));
create policy "admin edits" on public.settings for update to authenticated using ((select app_private.is_admin())) with check ((select app_private.is_admin()));

create policy "admin reads history" on public.price_checks for select to authenticated using ((select app_private.is_admin()));
create policy "read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()) or (select app_private.is_admin()));

create policy "read own updates" on public.submissions for select to authenticated using (user_id = (select auth.uid()) or (select app_private.is_admin()));
create policy "send updates" on public.submissions for insert to authenticated with check (
  user_id = (select auth.uid())
  and (photo_path is null or photo_path like (select auth.uid())::text || '/%')
  and (kind <> 'price' or coalesce((payload ->> 'price')::numeric between 1 and 99999, false))
  and (kind <> 'bill' or (jsonb_typeof(payload -> 'lines') = 'array' and jsonb_array_length(payload -> 'lines') between 1 and 40 and coalesce(length(payload ->> 'key'), 0) > 3)));
create policy "remove own updates" on public.submissions for delete to authenticated using (user_id = (select auth.uid()) or (select app_private.is_admin()));

-- ---------- menu photos: private, only the sender and admins can open them ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('menu-photos', 'menu-photos', false, 3145728, array['image/jpeg']) on conflict (id) do nothing;
create policy "jsr send photo" on storage.objects for insert to authenticated with check (bucket_id = 'menu-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "jsr read photo" on storage.objects for select to authenticated using (bucket_id = 'menu-photos' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select app_private.is_admin())));
create policy "jsr delete photo" on storage.objects for delete to authenticated using (bucket_id = 'menu-photos' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select app_private.is_admin())));

-- ---------- make yourself admin ----------
-- 1. Supabase > Authentication > Users > Add user. Type your email and a strong password, and tick "Auto Confirm User".
-- 2. Put your email in the line below, remove the two dashes at its start, and run only that line.
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'you@example.com');
