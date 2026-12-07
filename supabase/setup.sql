-- JAMZA! complete setup for a NEW project: schema + 2026 content. Paste into Supabase > SQL Editor and Run.
-- Safe to run more than once: nothing is dropped and existing rows are kept.
-- Generated from supabase/migrations (with jamza_ names) — edit the migrations, not this file.

-- JAMZA! database schema (jamza_* names). For a NEW project; existing projects run the migrations.


-- ===== 20261101000000_initial_schema.sql =====
-- picarview: run this entire script in your project's Supabase SQL Editor.
-- It creates only jamza_* tables and the partner-logos bucket.
-- It does not create users or grant anyone administrator access.
begin;

create table if not exists public.jamza_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.jamza_is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists(select 1 from public.jamza_admins where user_id = (select auth.uid())); $$;
revoke all on function public.jamza_is_admin() from public, anon;
grant execute on function public.jamza_is_admin() to authenticated;

create table if not exists public.jamza_artists (
  id text primary key default gen_random_uuid()::text check (length(id) between 1 and 100),
  name text not null check (length(btrim(name)) between 1 and 300),
  role text not null check (length(btrim(role)) between 1 and 300),
  image text not null check (image ~ '^https?://' and length(image) <= 2048),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.jamza_posts (
  id text primary key default gen_random_uuid()::text check (length(id) between 1 and 100),
  title text not null check (length(btrim(title)) between 1 and 300),
  category text not null check (length(btrim(category)) between 1 and 300),
  date date not null default current_date,
  status text not null default 'Draft' check (status in ('Draft','Published')),
  image text not null check (image ~ '^https?://' and length(image) <= 2048),
  excerpt text not null check (length(btrim(excerpt)) between 1 and 350),
  body text not null check (length(btrim(body)) between 1 and 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.jamza_partners (
  id text primary key default gen_random_uuid()::text check (length(id) between 1 and 100),
  name text not null check (length(btrim(name)) between 1 and 300),
  url text not null default '' check (url = '' or (url ~ '^https?://' and length(url) <= 2048)),
  image text not null default '' check (image = '' or (image ~ '^https?://' and length(image) <= 2048)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.jamza_settings (
  id text primary key default 'site' check (id = 'site'),
  title text not null default 'picarview' check (length(btrim(title)) between 1 and 60),
  email text not null default 'hello@picarview.com' check (length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  instagram text not null default '' check (instagram = '' or (instagram ~ '^https?://' and length(instagram) <= 2048)),
  linkedin text not null default '' check (linkedin = '' or (linkedin ~ '^https?://' and length(linkedin) <= 2048)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.jamza_messages (
  id text primary key default gen_random_uuid()::text,
  name text not null check (length(btrim(name)) between 1 and 100),
  email text not null check (length(email) <= 200 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  subject text not null check (length(btrim(subject)) between 1 and 160),
  message text not null check (length(btrim(message)) between 1 and 5000),
  date timestamptz not null default now(),
  read boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists jamza_messages_email_date on public.jamza_messages (lower(email), date desc);
create index if not exists jamza_posts_status_date on public.jamza_posts (status, date desc);

create or replace function public.jamza_touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.created_at := old.created_at;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
revoke all on function public.jamza_touch_updated_at() from public, anon, authenticated;

-- Enable RLS and reset only this application's named policies/triggers.
do $$
declare item text;
begin
  foreach item in array array['artists','posts','partners','settings','messages'] loop
    execute format('alter table public.%I enable row level security', 'jamza_' || item);
    execute format('revoke all on public.%I from anon, authenticated', 'jamza_' || item);
    execute format('grant select, insert, update, delete on public.%I to authenticated', 'jamza_' || item);
    execute format('drop policy if exists jamza_admin_manage on public.%I', 'jamza_' || item);
    execute format('create policy jamza_admin_manage on public.%I for all to authenticated using ((select public.jamza_is_admin())) with check ((select public.jamza_is_admin()))', 'jamza_' || item);
    execute format('drop trigger if exists jamza_updated_at on public.%I', 'jamza_' || item);
    execute format('create trigger jamza_updated_at before update on public.%I for each row execute function public.jamza_touch_updated_at()', 'jamza_' || item);
  end loop;
end;
$$;
alter table public.jamza_admins enable row level security;
revoke all on public.jamza_admins from anon, authenticated;
grant select on public.jamza_admins to authenticated;
drop policy if exists jamza_read_own_admin on public.jamza_admins;
create policy jamza_read_own_admin on public.jamza_admins for select to authenticated using (user_id = (select auth.uid()));

grant select on public.jamza_artists, public.jamza_posts, public.jamza_partners, public.jamza_settings to anon;
drop policy if exists jamza_public_read on public.jamza_artists;
create policy jamza_public_read on public.jamza_artists for select to anon, authenticated using (true);
drop policy if exists jamza_public_read on public.jamza_partners;
create policy jamza_public_read on public.jamza_partners for select to anon, authenticated using (true);
drop policy if exists jamza_public_read on public.jamza_settings;
create policy jamza_public_read on public.jamza_settings for select to anon, authenticated using (true);
drop policy if exists jamza_public_read on public.jamza_posts;
create policy jamza_public_read on public.jamza_posts for select to anon, authenticated using (status = 'Published');

-- No public table access to messages. This function accepts validated submissions
-- without returning IDs or message data, and limits each email to 3 per 15 minutes.
create or replace function public.jamza_submit_message(p_name text, p_email text, p_subject text, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_name is null or p_email is null or p_subject is null or p_message is null
     or length(btrim(p_name)) not between 1 and 100
     or length(btrim(p_email)) not between 3 and 200
     or btrim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     or length(btrim(p_subject)) not between 1 and 160
     or length(btrim(p_message)) not between 1 and 5000 then
    raise exception 'Please provide valid contact details and a message.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(lower(btrim(p_email)), 0));
  if (select count(*) from public.jamza_messages where lower(email) = lower(btrim(p_email)) and date > now() - interval '15 minutes') >= 3 then
    raise exception 'Too many messages. Please wait 15 minutes.' using errcode = 'P0001';
  end if;
  insert into public.jamza_messages (name,email,subject,message)
  values (btrim(p_name),lower(btrim(p_email)),btrim(p_subject),btrim(p_message));
end;
$$;
revoke all on function public.jamza_submit_message(text,text,text,text) from public;
grant execute on function public.jamza_submit_message(text,text,text,text) to anon, authenticated;

insert into public.jamza_settings(id) values ('site') on conflict (id) do nothing;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('partner-logos','partner-logos',true,400000,array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public=true,file_size_limit=400000,allowed_mime_types=array['image/png','image/jpeg','image/webp'];
drop policy if exists jamza_logo_read on storage.objects;
create policy jamza_logo_read on storage.objects for select to anon, authenticated using (bucket_id = 'partner-logos');
drop policy if exists jamza_logo_insert on storage.objects;
create policy jamza_logo_insert on storage.objects for insert to authenticated with check (bucket_id = 'partner-logos' and (select public.jamza_is_admin()));
drop policy if exists jamza_logo_update on storage.objects;
create policy jamza_logo_update on storage.objects for update to authenticated using (bucket_id = 'partner-logos' and (select public.jamza_is_admin())) with check (bucket_id = 'partner-logos' and (select public.jamza_is_admin()));
drop policy if exists jamza_logo_delete on storage.objects;
create policy jamza_logo_delete on storage.objects for delete to authenticated using (bucket_id = 'partner-logos' and (select public.jamza_is_admin()));

commit;
-- NEXT: create a user in Authentication > Users, then approve that exact user ID:
-- insert into public.jamza_admins(user_id) values ('YOUR-USER-UUID') on conflict do nothing;

-- ===== 20261101010000_jamza_brand.sql =====
-- Update public branding without renaming tables, changing access, or touching custom settings.
begin;

alter table public.jamza_settings alter column title set default 'jamza';
alter table public.jamza_settings alter column email set default 'hello@jamza.com';

update public.jamza_settings set title = 'jamza'
where id = 'site' and lower(btrim(title)) = 'picarview';

-- This is placeholder contact information; configure your real address in General Settings.
update public.jamza_settings set email = 'hello@jamza.com'
where id = 'site' and lower(btrim(email)) = 'hello@picarview.com';

update public.jamza_posts
set excerpt = 'An introduction to the ideas and people at the heart of jamza.'
where id = 'p1' and excerpt = 'An introduction to the ideas and people at the heart of picarview.';

commit;

-- ===== 20261101020000_content_image_uploads.sql =====
-- Enable artist photography and announcement/blog cover uploads.
-- Existing tables, content, administrator accounts, and partner-logo rules are unchanged.
begin;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('artist-images', 'artist-images', true, 5000000, array['image/png','image/jpeg','image/webp']),
  ('post-images', 'post-images', true, 5000000, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public=true, file_size_limit=5000000,
  allowed_mime_types=array['image/png','image/jpeg','image/webp'];

drop policy if exists jamza_content_image_read on storage.objects;
create policy jamza_content_image_read on storage.objects for select to anon, authenticated
using (bucket_id in ('artist-images','post-images'));

drop policy if exists jamza_content_image_insert on storage.objects;
create policy jamza_content_image_insert on storage.objects for insert to authenticated
with check (bucket_id in ('artist-images','post-images') and (select public.jamza_is_admin()));

drop policy if exists jamza_content_image_update on storage.objects;
create policy jamza_content_image_update on storage.objects for update to authenticated
using (bucket_id in ('artist-images','post-images') and (select public.jamza_is_admin()))
with check (bucket_id in ('artist-images','post-images') and (select public.jamza_is_admin()));

drop policy if exists jamza_content_image_delete on storage.objects;
create policy jamza_content_image_delete on storage.objects for delete to authenticated
using (bucket_id in ('artist-images','post-images') and (select public.jamza_is_admin()));
commit;

-- ===== 20261119000000_jamza_2026.sql =====
-- JAMZA! 2026: festival settings, lineup pages, partners, shop & merch, vouchers, typed inbox.
-- Additive and re-runnable: no table or row is dropped. Run once in the Supabase SQL Editor,
-- then run supabase/seed/2026_content.sql to load the current lineup, partners and products.
begin;

-- ---------- Inbox: message type and workflow status ----------
alter table public.jamza_messages add column if not exists kind text not null default 'letter';
alter table public.jamza_messages add column if not exists status text not null default 'new';
alter table public.jamza_messages drop constraint if exists jamza_messages_kind_check;
alter table public.jamza_messages add constraint jamza_messages_kind_check
  check (kind in ('letter','shop','merch','shuttle','vendor','sales-team','voucher'));
alter table public.jamza_messages drop constraint if exists jamza_messages_status_check;
alter table public.jamza_messages add constraint jamza_messages_status_check
  check (status in ('new','read','done'));
update public.jamza_messages set status = 'read' where read and status = 'new';

-- Typed submissions (same validation and 3-per-15-minutes limit as jamza_submit_message).
create or replace function public.jamza_submit(p_kind text, p_name text, p_email text, p_subject text, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_kind is null or p_kind not in ('letter','shop','merch','shuttle','vendor','sales-team') then
    raise exception 'Unknown form.' using errcode = '22023';
  end if;
  if p_name is null or p_email is null or p_subject is null or p_message is null
     or length(btrim(p_name)) not between 1 and 100
     or length(btrim(p_email)) not between 3 and 200
     or btrim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     or length(btrim(p_subject)) not between 1 and 160
     or length(btrim(p_message)) not between 1 and 5000 then
    raise exception 'Please provide valid contact details and a message.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(lower(btrim(p_email)), 0));
  if (select count(*) from public.jamza_messages where lower(email) = lower(btrim(p_email)) and date > now() - interval '15 minutes') >= 3 then
    raise exception 'Too many messages. Please wait 15 minutes.' using errcode = 'P0001';
  end if;
  insert into public.jamza_messages (kind,name,email,subject,message)
  values (p_kind,btrim(p_name),lower(btrim(p_email)),btrim(p_subject),btrim(p_message));
end;
$$;
revoke all on function public.jamza_submit(text,text,text,text,text) from public;
grant execute on function public.jamza_submit(text,text,text,text,text) to anon, authenticated;

-- ---------- Settings: festival details editable from the admin ----------
alter table public.jamza_settings add column if not exists ticket_url text not null default '';
alter table public.jamza_settings add column if not exists community_price text not null default '';
alter table public.jamza_settings add column if not exists shop_deadline text not null default '';
alter table public.jamza_settings add column if not exists shuttle_departure text not null default '';
alter table public.jamza_settings add column if not exists shuttle_return text not null default '';
alter table public.jamza_settings add column if not exists vendor_deadline date;
alter table public.jamza_settings drop constraint if exists jamza_settings_ticket_url_check;
alter table public.jamza_settings add constraint jamza_settings_ticket_url_check
  check (ticket_url = '' or (ticket_url ~ '^https://' and length(ticket_url) <= 2048));
update public.jamza_settings set
  email = case when lower(btrim(email)) in ('hello@jamza.com','hello@picarview.com','example@jamza.com') then 'jamzafestival@gmail.com' else email end,
  instagram = case when instagram = '' then 'https://www.instagram.com/jamza_festival/' else instagram end,
  vendor_deadline = coalesce(vendor_deadline, date '2026-11-28')
where id = 'site';

-- ---------- Artists: one page per artist ----------
alter table public.jamza_artists drop constraint if exists jamza_artists_image_check;
alter table public.jamza_artists add constraint jamza_artists_image_check
  check (image = '' or ((image ~ '^https://' or image ~ '^/images/') and length(image) <= 2048));
alter table public.jamza_artists add column if not exists slug text;
alter table public.jamza_artists add column if not exists tier text not null default 'main';
alter table public.jamza_artists add column if not exists handle text not null default '';
alter table public.jamza_artists add column if not exists bio text not null default '';
alter table public.jamza_artists add column if not exists visible boolean not null default true;
alter table public.jamza_artists add column if not exists sort integer not null default 1000;
update public.jamza_artists set slug = id where slug is null;
alter table public.jamza_artists alter column slug set not null;
alter table public.jamza_artists drop constraint if exists jamza_artists_slug_check;
alter table public.jamza_artists add constraint jamza_artists_slug_check
  check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and slug not in ('admin','shop','merch','visit','join','partners','2025'));
create unique index if not exists jamza_artists_slug_key on public.jamza_artists (slug);
alter table public.jamza_artists drop constraint if exists jamza_artists_tier_check;
alter table public.jamza_artists add constraint jamza_artists_tier_check check (tier in ('main','guest'));
alter table public.jamza_artists drop constraint if exists jamza_artists_bio_check;
alter table public.jamza_artists add constraint jamza_artists_bio_check check (length(bio) <= 6000);

-- ---------- Partners ----------
alter table public.jamza_partners drop constraint if exists jamza_partners_image_check;
alter table public.jamza_partners add constraint jamza_partners_image_check
  check (image = '' or ((image ~ '^https://' or image ~ '^/images/') and length(image) <= 2048));
alter table public.jamza_partners add column if not exists tagline text not null default '';
alter table public.jamza_partners add column if not exists visible boolean not null default true;
alter table public.jamza_partners add column if not exists sort integer not null default 1000;

-- ---------- Shop & merch ----------
create table if not exists public.jamza_products (
  id text primary key default gen_random_uuid()::text check (length(id) between 1 and 100),
  name text not null check (length(btrim(name)) between 1 and 120),
  section text not null default 'shop' check (section in ('shop','merch')),
  price numeric(10,2) check (price is null or price >= 0),
  image text not null default '' check (image = '' or ((image ~ '^https://' or image ~ '^/images/') and length(image) <= 2048)),
  sizes text not null default '' check (length(sizes) <= 200),
  blurb text not null default '' check (length(blurb) <= 500),
  visible boolean not null default true,
  sort integer not null default 1000,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Vouchers ----------
create table if not exists public.jamza_vouchers (
  id text primary key default gen_random_uuid()::text,
  code text not null unique check (code ~ '^[A-Z0-9-]{4,24}$'),
  note text not null default '' check (length(note) <= 200),
  max_uses integer not null default 1 check (max_uses between 1 and 10000),
  uses integer not null default 0 check (uses >= 0),
  active boolean not null default true,
  expires_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (uses <= max_uses)
);
create table if not exists public.jamza_voucher_redemptions (
  id bigint generated always as identity primary key,
  voucher_id text not null references public.jamza_vouchers(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  unique (voucher_id, email)
);
create table if not exists public.jamza_voucher_attempts (
  id bigint generated always as identity primary key,
  ok boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists jamza_voucher_attempts_time on public.jamza_voucher_attempts (created_at);

-- Redeem a code: validates, claims one use atomically, and files the request in the inbox.
-- Returns 'ok', 'invalid', 'expired', 'used' or 'already'. Never reveals other codes.
create or replace function public.jamza_redeem_voucher(p_code text, p_name text, p_email text, p_phone text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v public.jamza_vouchers;
  v_code text := upper(regexp_replace(coalesce(p_code,''), '\s', '', 'g'));
  v_mail text := lower(btrim(coalesce(p_email,'')));
begin
  if v_code !~ '^[A-Z0-9-]{4,24}$'
     or length(btrim(coalesce(p_name,''))) not between 1 and 100
     or v_mail !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or length(v_mail) > 200
     or length(btrim(coalesce(p_phone,''))) not between 3 and 30 then
    raise exception 'Please provide a valid code and contact details.' using errcode = '22023';
  end if;
  -- Slow down guessing: at most 30 failed attempts across the site per 10 minutes.
  if (select count(*) from public.jamza_voucher_attempts where not ok and created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'Too many attempts. Please try again later.' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_mail, 0));
  if (select count(*) from public.jamza_messages where lower(email) = v_mail and date > now() - interval '15 minutes') >= 3 then
    raise exception 'Too many messages. Please wait 15 minutes.' using errcode = 'P0001';
  end if;

  select * into v from public.jamza_vouchers where jamza_vouchers.code = v_code for update;
  if not found then
    insert into public.jamza_voucher_attempts(ok) values (false);
    return 'invalid';
  end if;
  if not v.active or (v.expires_at is not null and v.expires_at < (now() at time zone 'Africa/Accra')::date) then
    insert into public.jamza_voucher_attempts(ok) values (false);
    return 'expired';
  end if;
  if exists (select 1 from public.jamza_voucher_redemptions r where r.voucher_id = v.id and r.email = v_mail) then
    return 'already';
  end if;
  if v.uses >= v.max_uses then
    return 'used';
  end if;

  update public.jamza_vouchers set uses = uses + 1 where id = v.id;
  insert into public.jamza_voucher_redemptions(voucher_id, email) values (v.id, v_mail);
  insert into public.jamza_voucher_attempts(ok) values (true);
  insert into public.jamza_messages (kind,name,email,subject,message)
  values ('voucher', btrim(p_name), v_mail, 'Voucher ' || v_code || ' — ' || btrim(p_name),
          '[Ticket voucher]' || chr(10) || chr(10) || 'Voucher code: ' || v_code || chr(10)
          || 'Full name: ' || btrim(p_name) || chr(10) || 'Phone / WhatsApp: ' || btrim(p_phone) || chr(10)
          || 'Claimed automatically (' || (v.uses + 1) || ' of ' || v.max_uses || '). Send their free ticket.');
  return 'ok';
end;
$$;
revoke all on function public.jamza_redeem_voucher(text,text,text,text) from public;
grant execute on function public.jamza_redeem_voucher(text,text,text,text) to anon, authenticated;

-- ---------- Access rules for the new tables (admin-only writes, same as existing tables) ----------
do $$
declare item text;
begin
  foreach item in array array['jamza_products','jamza_vouchers','jamza_voucher_redemptions','jamza_voucher_attempts'] loop
    execute format('alter table public.%I enable row level security', item);
    execute format('revoke all on public.%I from anon, authenticated', item);
    execute format('grant select, insert, update, delete on public.%I to authenticated', item);
    execute format('drop policy if exists jamza_admin_manage on public.%I', item);
    execute format('create policy jamza_admin_manage on public.%I for all to authenticated using ((select public.jamza_is_admin())) with check ((select public.jamza_is_admin()))', item);
  end loop;
  foreach item in array array['jamza_products','jamza_vouchers'] loop
    execute format('drop trigger if exists jamza_updated_at on public.%I', item);
    execute format('create trigger jamza_updated_at before update on public.%I for each row execute function public.jamza_touch_updated_at()', item);
  end loop;
end;
$$;

-- Public reads: visible items only. Admins still see everything through jamza_admin_manage.
grant select on public.jamza_products to anon;
drop policy if exists jamza_public_read on public.jamza_products;
create policy jamza_public_read on public.jamza_products for select to anon, authenticated using (visible);
drop policy if exists jamza_public_read on public.jamza_artists;
create policy jamza_public_read on public.jamza_artists for select to anon, authenticated using (visible);
drop policy if exists jamza_public_read on public.jamza_partners;
create policy jamza_public_read on public.jamza_partners for select to anon, authenticated using (visible);

commit;
-- JAMZA! 2026 starting content, generated from src/content/*.ts.
-- Safe to re-run: existing rows (matched by id) are left untouched, so admin edits are kept.
begin;

insert into public.jamza_artists (id, slug, name, role, tier, handle, image, bio, visible, sort) values
  ('susan-augustt', 'susan-augustt', 'Susan Augustt', 'Neo Afro-soul vocalist', 'main', 'susan_augustt', '/images/artists/susan-augustt.webp', 'Based in Accra, Susan Augustt is a neo Afro-soul powerhouse whose raw, emotive vocals seamlessly bridge the intimacy of jazz and funk with the infectious energy of her Ga-Ewe and Ashanti roots.

A professional performer for over a decade, she does not just sing; she preserves her heritage, weaving English with Twi and Ga to tell stories that resonate across borders.

Susan is a defining figure in Ghana’s alternative music scene and the founder of the “Augustt in August” annual concert series. A true DIY force of nature, she successfully self-managed two tours across Germany, proving her business acumen matches her vocal prowess.', true, 1),
  ('makayy', 'makayy', 'Makayy', 'Singer & guitarist · Founder of JAMZA!', 'main', 'makayy_official', '/images/artists/makayy.webp', 'Makayy is a Ghanaian musician, live performer and events planner with a passion for music, creative expression and the arts. As a singer and guitarist, she is drawn to indie, alternative and acoustic music, with a particular interest in instrumental arrangements and percussive sounds.

She has performed at venues and events including Beda’s, Zen Gardens, Accra Art District and Bella Afrikana. Beyond music, she is the founder of JAMZA!, a Ghanaian Christmas cultural festival spotlighting female artists and creatives, and co-founder of AJL Initiative, an instrument training programme equipping women with practical musical skills.

Makayy continues to explore the intersection of music, culture and creative development, and is preparing to release her debut single, “CaNdY,” in 2027.', true, 2),
  ('sea', 'sea', 'Sea', 'Alternative Afro, dancehall, R&B & soul', 'main', 'sea.ufo', '/images/artists/sea.webp', 'SEA THE UFO is a London-born, Accra-based artist of Ghanaian and Jamaican heritage, weaving alternative Afro, Dancehall, R&B and Soul into a genre-bending sound.

With her ethereal, breathy vocals and captivating presence, she balances softness with sensuality, creating music that celebrates individuality and defies convention.', true, 3),
  ('currie', 'currie', 'Currie', 'Gospel artist', 'main', 'tracy_currie_kanzy', '/images/artists/currie.webp', 'Currie is a rising gospel artist with over nine years of musical experience. Blending contemporary gospel with Afro-inspired sounds, she brings a unique expression to her music, using her gift to inspire, uplift, and connect with people through meaningful songs that reflect faith, hope, and life.', true, 4),
  ('jahzara', 'jahzara', 'Jahzara', 'Co-host & performer', 'main', 'jahzaraagyemang', '/images/artists/jahzara.webp', 'Jahzara! — Diva of Ceremonies and International Host — is bringing the heat from Philadelphia, USA to Ghana! A singer-songwriter, bassist, and frontwoman of The Moonshadow Band, with a wild vibe combination of jazz fusion, funk, yacht rock and house.

Over 20 years of performing, traveling, fashion shows and concerts internationally, she is bringing that big ENERGY to JAMZA! 2026 as our co-host and performer. Jahzara! is affectionately known in Ghana as Obaa Yaa Papabi!', true, 5),
  ('riaboss', 'riaboss', 'Riaboss', 'Vocalist & songwriter', 'main', 'theriaboss', '/images/artists/riaboss.webp', 'A cat that wears many hats, Ria Boss (also known as Cat Mama) is most well known for being a powerhouse vocalist, songwriter and passionate live performer.

She is also deeply rooted in community, having co-founded the live performance showcase and open mic platform “Ria Boss Open Mic”, and serving as the Creative Lead and Programs Facilitator for Black Girls Glow.

Her latest release “Place I go to” is out now, a collaboration with the artist and Black Girls Glow alumni, malaïka. She is currently working on her next album and interdisciplinary project “Heartbreak Hotel” in her home of Accra.', true, 6),
  ('ami', 'ami', 'Ami', 'Sound for healing, feeling & joy', 'main', 'ami_tamakloe', '/images/artists/ami.webp', 'Ami Tamakloe is a multidisciplinary cultural worker who uses sound as a tool for healing, feeling and joy. Whether spoken or sung, hummed or belted.', true, 7),
  ('mvssy', 'mvssy', 'MVSSY', 'Singer & songwriter', 'main', 'saymvssyxo', '/images/artists/mvssy.webp', 'MVSSY is a Ghanaian singer and songwriter. She began singing at age five and launched her career in 2018 as a backing vocalist for Efya, M.anifest, Kwesi Arthur, King Promise and MzVee.

Now recording, she’s shaping a bold contemporary Alternative African sound and tapping into diverse genres. Inspired by R&B and jazz, she likes to fuse them with Afrobeats.

She loves to connect through live music and is driven by connecting with her listeners, believing sound and music is a universal language which speaks to the soul.', true, 8),
  ('duafe-adenkum-palmwine-band', 'duafe-adenkum-palmwine-band', 'Duafe Adenkum Palmwine Band', 'Traditional Akan Adenkum music', 'guest', 'duafe.adenkum.band', '/images/artists/duafe-adenkum-palmwine-band.webp', 'The Duafe Adenkum Band is a traditional Ghanaian music group founded in March 2025 by singer-songwriter Awura-Ama Agyapong, known professionally as Rama Blak.

The group seeks to revive and reintroduce the traditional Akan Adenkum music practice into contemporary spaces, creating performance, skill-building, and income-earning opportunities for young women in Ghana’s music industry.', true, 9),
  ('teniade', 'teniade', 'Teniadé', 'Afrosoul singer & producer', 'guest', 'tenimuse', '/images/artists/teniade.webp', 'Teniadé is a British-Nigerian afrosoul singer and producer. Her music is an eclectic blend of sultry funk, jazz, soul and afrobeat crafted in Lagos and Accra.

She is greatly inspired by artists such as the legendary Sade, Fela Kuti, Ebo Taylor and Bob Marley.', true, 10),
  ('leuce', 'leuce', 'Leuce', 'Poet, writer & artist · Founder of Break Time', 'guest', 'leuce_777', '/images/artists/leuce.webp', 'LEUCE is a poet, writer and artist based in Accra, Ghana. She writes the way she thinks, out loud and a little unruly, about death, food, God, grief, and what it means to feed your soul on purpose. Her work lives where poetry meets philosophy, with fashion, makeup, yoga and, lately, music all folded in, because to her they’re just different languages for the same feelings.

She’s the founder of Break Time, a free monthly community space for art, fun, expression and mental health awareness, and she writes for Abysmal Productions, a creative house that makes theatre and projects that talk about the things people usually whisper. Mental health advocacy isn’t a side topic for her. It’s in everything she makes.

Her philosophy is simple: live freely, love openly, and let others do the same.', true, 12),
  ('seyram', 'seyram', 'Seyram', 'Spoken-word poet', 'guest', 'sey.word', '/images/artists/seyram.webp', 'Seyram Aveh, known as Seyword, is a Ghanaian spoken-word poet, storyteller, and student leader. Her work explores themes of identity, society, patriotism, and personal reflection, with performances including “Gold Coast Echoes” and “Shine Ghana.”

Beyond her creative work, Seyram is passionate about leadership and student advocacy. Through both her art and leadership, she seeks to inspire, empower, and create meaningful conversations within her community.', true, 13),
  ('enam', 'enam', 'Enam', 'Afro-spiritual vocalist', 'guest', 'enammusic__', '/images/artists/enam.webp', 'Enam Keteku Angela, popularly known as Enam (HADZIVODUSHI), is a powerful vocalist from Ghana, West Africa. Her genre of music is called Afro-spiritual, influenced by the Hadzivodushis (sound goddesses) of the “Yeweh shrine”.

Enam started her musical journey from the shrine; her love for music grew stronger when she was singing with her great-grandmothers in the shrines in early childhood. This is not your regular music but chants woven in the frequency and vibrations of a higher dimension, to offer general healing and connection to the cosmic realms and planes.

Enam the HADZIVODUSHI aspires to continue her ancestral genre of music and make it available to the whole world. Despite her versatility over the years, Enam has been mainly consistent and known for her unique smooth vocals and thick blond locs.', true, 14),
  ('qany', 'qany', 'QANY', 'Beatboxer, photographer & drummer', 'guest', 'q.a.n.y_musichub', '/images/artists/qany.webp', 'QANY is a Ghanaian beatboxer, photographer and drummer. She is the CEO of QANY’s Hub, a hub that provides photography, music classes and swimming lessons.', true, 15)
on conflict (id) do nothing;

insert into public.jamza_partners (id, name, url, image, tagline, visible, sort) values
  ('picarview', 'Picarview', 'https://picarview.com', '/images/partners/picarview.webp', '', true, 1),
  ('wafa-house', 'Wafa House', '', '/images/partners/wafa-house.webp', '', true, 2),
  ('beda-s-events-center', 'Beda’s Events Center', '', '/images/partners/bedas.webp', 'Our venue', true, 3),
  ('phyr3haus', 'PHYR3HAUS', '', '/images/partners/phyr3haus.webp', '', true, 4),
  ('afrodite-society', 'Afrodite Society', '', '/images/partners/afrodite-society.webp', '', true, 5),
  ('breaktime-hq', 'Breaktime_hq', '', '/images/partners/breaktime-hq.webp', '', true, 6),
  ('stonehouse', 'Stonehouse', '', '/images/partners/stonehouse.webp', '', true, 7),
  ('kobena-africa', 'Kobena Africa', '', '/images/partners/kobena-africa.webp', '', true, 8),
  ('gtp', 'GTP', '', '/images/partners/gtp.webp', 'Life. Styled.', true, 9),
  ('icewise', 'Icewise', '', '/images/partners/icewise.webp', '', true, 10),
  ('panford', 'Panford', '', '/images/partners/panford.webp', '', true, 11),
  ('world-g3nius', 'World G3nius', '', '/images/partners/world-g3nius.webp', '', true, 12)
on conflict (id) do nothing;

insert into public.jamza_products (id, name, section, price, image, sizes, blurb, visible, sort) values
  ('caxixi', 'Caxixi', 'shop', 80, '/images/shop/caxixi.webp', '', 'A woven basket shaker. Bring your own rhythm to the Concert.', true, 1),
  ('glow-stick', 'JAMZA! glow sticks', 'shop', 5, '/images/shop/glow-sticks.webp', '', 'For the After Party, obviously.', true, 2),
  ('cake', 'JAMZA! cake', 'merch', null, '', '', 'A festive treat, baked for the night.', true, 3),
  ('bracelet', 'JAMZA! bracelet', 'merch', null, '', '', 'Wear the festival on your wrist.', true, 4),
  ('necklace', 'JAMZA! necklace', 'merch', null, '', '', 'A keepsake from the night.', true, 5),
  -- T-shirts are on hold: kept hidden so they can be switched back on from the admin.
  ('tee-purple', 'JAMZA! tee — Purple', 'shop', null, '/images/shop/tee-purple.webp', 'S, M, L, XL, XXL', 'Deep purple with the cream JAMZA! mark and half-moon hem.', false, 10),
  ('tee-cream', 'JAMZA! tee — Cream', 'shop', null, '/images/shop/tee-cream.webp', 'S, M, L, XL, XXL', 'Soft cream fading to lilac, with the purple JAMZA! mark.', false, 11)
on conflict (id) do nothing;

commit;

-- ===== 20261119020000_jamza_shop.sql (photo storage; products are seeded above) =====
begin;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shop-images', 'shop-images', true, 5000000, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5000000,
  allowed_mime_types = array['image/png','image/jpeg','image/webp'];

drop policy if exists jamza_shop_image_read on storage.objects;
create policy jamza_shop_image_read on storage.objects for select to anon, authenticated
using (bucket_id = 'shop-images');

drop policy if exists jamza_shop_image_insert on storage.objects;
create policy jamza_shop_image_insert on storage.objects for insert to authenticated
with check (bucket_id = 'shop-images' and (select public.jamza_is_admin()));

drop policy if exists jamza_shop_image_update on storage.objects;
create policy jamza_shop_image_update on storage.objects for update to authenticated
using (bucket_id = 'shop-images' and (select public.jamza_is_admin()))
with check (bucket_id = 'shop-images' and (select public.jamza_is_admin()));

drop policy if exists jamza_shop_image_delete on storage.objects;
create policy jamza_shop_image_delete on storage.objects for delete to authenticated
using (bucket_id = 'shop-images' and (select public.jamza_is_admin()));
commit;

-- ===== 20261124000000_jamza_voucher_price.sql =====
begin;

alter table public.jamza_vouchers add column if not exists price numeric(10,2);
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'jamza_vouchers_price_check') then
    alter table public.jamza_vouchers add constraint jamza_vouchers_price_check check (price is null or price >= 0);
  end if;
end;
$$;

-- Returns: ok (free ticket), price:<amount> (discounted ticket), invalid, expired, used, already.
create or replace function public.jamza_redeem_voucher(p_code text, p_name text, p_email text, p_phone text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v public.jamza_vouchers;
  v_code text := upper(regexp_replace(coalesce(p_code,''), '\s', '', 'g'));
  v_mail text := lower(btrim(coalesce(p_email,'')));
  v_price text;
begin
  if v_code !~ '^[A-Z0-9-]{4,24}$'
     or length(btrim(coalesce(p_name,''))) not between 1 and 100
     or v_mail !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or length(v_mail) > 200
     or length(btrim(coalesce(p_phone,''))) not between 3 and 30 then
    raise exception 'Please provide a valid code and contact details.' using errcode = '22023';
  end if;
  if (select count(*) from public.jamza_voucher_attempts where not ok and created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'Too many attempts. Please try again later.' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_mail, 0));
  if (select count(*) from public.jamza_messages where lower(email) = v_mail and date > now() - interval '15 minutes') >= 3 then
    raise exception 'Too many messages. Please wait 15 minutes.' using errcode = 'P0001';
  end if;

  select * into v from public.jamza_vouchers where jamza_vouchers.code = v_code for update;
  if not found then
    insert into public.jamza_voucher_attempts(ok) values (false);
    return 'invalid';
  end if;
  if not v.active or (v.expires_at is not null and v.expires_at < (now() at time zone 'Africa/Accra')::date) then
    insert into public.jamza_voucher_attempts(ok) values (false);
    return 'expired';
  end if;
  if exists (select 1 from public.jamza_voucher_redemptions r where r.voucher_id = v.id and r.email = v_mail) then
    return 'already';
  end if;
  if v.uses >= v.max_uses then
    return 'used';
  end if;

  -- 75.00 → 75, 12.50 → 12.5
  v_price := case when v.price is null then null else trim(trailing '.' from trim(trailing '0' from v.price::text)) end;

  update public.jamza_vouchers set uses = uses + 1 where id = v.id;
  insert into public.jamza_voucher_redemptions(voucher_id, email) values (v.id, v_mail);
  insert into public.jamza_voucher_attempts(ok) values (true);
  insert into public.jamza_messages (kind,name,email,subject,message)
  values ('voucher', btrim(p_name), v_mail,
          'Voucher ' || v_code || ' — ' || btrim(p_name) || case when v_price is null then '' else ' (GHC ' || v_price || ')' end,
          '[Ticket voucher]' || chr(10) || chr(10) || 'Voucher code: ' || v_code || chr(10)
          || 'Ticket: ' || case when v_price is null then 'Free' else 'GHC ' || v_price end || chr(10)
          || 'Full name: ' || btrim(p_name) || chr(10) || 'Phone / WhatsApp: ' || btrim(p_phone) || chr(10)
          || 'Claimed automatically (' || (v.uses + 1) || ' of ' || v.max_uses || '). '
          || case when v_price is null then 'Send their free ticket.' else 'Send payment details (GHC ' || v_price || '), then their ticket.' end);
  return case when v_price is null then 'ok' else 'price:' || v_price end;
end;
$$;

revoke all on function public.jamza_redeem_voucher(text,text,text,text) from public;
grant execute on function public.jamza_redeem_voucher(text,text,text,text) to anon, authenticated;

-- Break Time community: GHC 75 tickets (25% off Regular), one per person, until sales close.
insert into public.jamza_vouchers (code, note, max_uses, uses, active, expires_at, price)
values ('BREAKTIME-JAMZA26', 'Break Time community — 25% off Regular', 300, 0, true, '2026-12-18', 75)
on conflict (code) do nothing;

commit;

-- ===== 20261130000000_jamza_tickets.sql =====
begin;

-- ---------- Ticket types ----------
create table if not exists public.jamza_ticket_types (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  name text not null check (length(btrim(name)) between 1 and 60),
  price numeric(10,2) not null check (price >= 0),
  note text not null default '' check (length(note) <= 80),
  starts_at timestamptz,
  ends_at timestamptz,
  capacity integer check (capacity is null or capacity >= 0),
  online boolean not null default true,          -- can be bought on the site
  group_discount boolean not null default false, -- 5% off for 4 or more
  visible boolean not null default true,
  sort integer not null default 100,
  updated_at timestamptz not null default now()
);

insert into public.jamza_ticket_types (id, name, price, note, starts_at, ends_at, capacity, online, group_discount, visible, sort) values
  ('student',   'Student',              55,  'Till 18 Dec · student ID at the gate', null, '2026-12-18T23:59:59Z', null, true,  false, true, 1),
  ('regular',   'Regular',              100, 'Till 18 Dec',                         null, '2026-12-18T23:59:59Z', null, true,  true,  true, 2),
  ('vip',       'VIP',                  200, 'Till 18 Dec',                         null, '2026-12-18T23:59:59Z', null, true,  true,  true, 3),
  ('gate',      'At the Gate',          120, '19 Dec only',                         '2026-12-19T00:00:00Z', null, null, false, false, true, 4),
  ('community', 'Break Time Community', 75,  '25% off · community code',            null, '2026-12-18T23:59:59Z', null, false, false, true, 5)
on conflict (id) do nothing;

-- ---------- Orders & tickets ----------
create table if not exists public.jamza_orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  access_key uuid not null default gen_random_uuid(),
  ticket_type text not null references public.jamza_ticket_types(id),
  quantity integer not null check (quantity between 1 and 10),
  unit_price numeric(10,2) not null check (unit_price >= 0),
  discount numeric(10,2) not null default 0 check (discount >= 0),
  total numeric(10,2) not null check (total >= 0),
  voucher_id text references public.jamza_vouchers(id) on delete set null,
  name text not null check (length(btrim(name)) between 1 and 100),
  email text not null check (length(email) between 3 and 200),
  phone text not null check (length(btrim(phone)) between 3 and 30),
  status text not null default 'pending' check (status in ('pending','submitted','confirmed','rejected')),
  payer_name text check (payer_name is null or length(payer_name) <= 100),
  payer_number text check (payer_number is null or length(payer_number) <= 40),
  payment_ref text check (payment_ref is null or length(payment_ref) <= 60),
  submitted_at timestamptz,
  confirmed_at timestamptz,
  confirmed_by uuid,
  reject_reason text check (reject_reason is null or length(reject_reason) <= 300),
  email_sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists jamza_orders_status on public.jamza_orders (status, created_at desc);
create index if not exists jamza_orders_email on public.jamza_orders (lower(email), created_at desc);
-- One payment can only pay for one order.
create unique index if not exists jamza_orders_payment_ref on public.jamza_orders (upper(payment_ref))
  where payment_ref is not null and status <> 'rejected';

create table if not exists public.jamza_tickets (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.jamza_orders(id) on delete cascade,
  code text not null unique,
  seat integer not null,            -- 1..quantity within the order
  checked_in_at timestamptz,
  checked_in_by uuid,
  created_at timestamptz not null default now(),
  unique (order_id, seat)
);

-- Admin-only table access. Visitors use the functions below.
do $$
declare t text;
begin
  foreach t in array array['jamza_ticket_types','jamza_orders','jamza_tickets'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists jamza_admin_manage on public.%I', t);
    execute format('create policy jamza_admin_manage on public.%I for all to authenticated using ((select public.jamza_is_admin())) with check ((select public.jamza_is_admin()))', t);
  end loop;
end;
$$;
-- Ticket types are public information (prices on the site).
grant select on public.jamza_ticket_types to anon;
drop policy if exists jamza_public_read on public.jamza_ticket_types;
create policy jamza_public_read on public.jamza_ticket_types for select to anon, authenticated using (visible);

-- ---------- Helpers ----------
-- Seats held by a ticket type: confirmed and submitted orders, plus pending ones from the last 48h.
create or replace function public.jamza_ticket_held(p_type text)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(sum(quantity), 0)::integer from public.jamza_orders
  where ticket_type = p_type
    and (status in ('confirmed','submitted') or (status = 'pending' and created_at > now() - interval '48 hours'));
$$;
revoke all on function public.jamza_ticket_held(text) from public, anon, authenticated;

-- What's on sale right now (for the checkout page).
create or replace function public.jamza_ticket_availability()
returns table (id text, on_sale boolean, remaining integer)
language sql stable security definer set search_path = '' as $$
  select t.id,
         t.online and t.visible
           and (t.starts_at is null or t.starts_at <= now())
           and (t.ends_at is null or t.ends_at >= now()),
         case when t.capacity is null then null else greatest(t.capacity - public.jamza_ticket_held(t.id), 0) end
  from public.jamza_ticket_types t;
$$;
revoke all on function public.jamza_ticket_availability() from public;
grant execute on function public.jamza_ticket_availability() to anon, authenticated;

-- ---------- Create an order ----------
create or replace function public.jamza_create_order(
  p_type text, p_quantity integer, p_name text, p_email text, p_phone text, p_code text default null
) returns table (reference text, access_key uuid, total numeric)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  t public.jamza_ticket_types;
  v public.jamza_vouchers;
  v_mail text := lower(btrim(coalesce(p_email,'')));
  v_code text := nullif(upper(regexp_replace(coalesce(p_code,''), '\s', '', 'g')), '');
  v_qty integer := coalesce(p_quantity, 0);
  v_unit numeric(10,2);
  v_discount numeric(10,2) := 0;
  v_ref text;
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  o public.jamza_orders;
begin
  if length(btrim(coalesce(p_name,''))) not between 1 and 100
     or v_mail !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or length(v_mail) > 200
     or length(btrim(coalesce(p_phone,''))) not between 3 and 30
     or v_qty not between 1 and 10 then
    raise exception 'Please check your details and the number of tickets.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('jamza-order:' || v_mail, 0));
  if (select count(*) from public.jamza_orders where lower(email) = v_mail and created_at > now() - interval '15 minutes') >= 3 then
    raise exception 'Too many orders. Please wait 15 minutes.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.jamza_orders where created_at > now() - interval '1 minute') >= 60 then
    raise exception 'Too many orders right now. Please try again in a minute.' using errcode = 'P0001';
  end if;

  select * into t from public.jamza_ticket_types where id = p_type;
  if not found or not t.online or not t.visible then
    raise exception 'That ticket isn’t on sale online.' using errcode = 'P0001';
  end if;
  if (t.starts_at is not null and t.starts_at > now()) or (t.ends_at is not null and t.ends_at < now()) then
    raise exception 'That ticket isn’t on sale right now.' using errcode = 'P0001';
  end if;

  -- Serialise orders per ticket type so capacity can't be oversold.
  perform pg_advisory_xact_lock(hashtextextended('jamza-type:' || t.id, 0));
  if t.capacity is not null and public.jamza_ticket_held(t.id) + v_qty > t.capacity then
    raise exception 'Not enough % tickets left.', t.name using errcode = 'P0001';
  end if;

  v_unit := t.price;

  -- Discount code: a voucher with a price sets the ticket price. One ticket per person.
  if v_code is not null then
    select * into v from public.jamza_vouchers where code = v_code for update;
    if not found or v.price is null then
      insert into public.jamza_voucher_attempts(ok) values (false);
      raise exception 'That code isn’t valid for online tickets.' using errcode = 'P0001';
    end if;
    if not v.active or (v.expires_at is not null and v.expires_at < (now() at time zone 'Africa/Accra')::date) then
      raise exception 'That code has expired.' using errcode = 'P0001';
    end if;
    if v.uses >= v.max_uses then
      raise exception 'That code has been fully used.' using errcode = 'P0001';
    end if;
    if exists (select 1 from public.jamza_voucher_redemptions r where r.voucher_id = v.id and r.email = v_mail) then
      raise exception 'You’ve already used this code.' using errcode = 'P0001';
    end if;
    if v_qty <> 1 then
      raise exception 'Discount codes are for one ticket per person.' using errcode = 'P0001';
    end if;
    if v.price < v_unit then v_unit := v.price; end if;
    update public.jamza_vouchers set uses = uses + 1 where id = v.id;
    insert into public.jamza_voucher_redemptions(voucher_id, email) values (v.id, v_mail);
    insert into public.jamza_voucher_attempts(ok) values (true);
  elsif t.group_discount and v_qty >= 4 then
    v_discount := round(v_unit * v_qty * 0.05, 2);
  end if;

  loop
    v_ref := 'JMZ-' || (
      select string_agg(substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1), '')
      from generate_series(1, 5)
    );
    exit when not exists (select 1 from public.jamza_orders x where x.reference = v_ref);
  end loop;

  insert into public.jamza_orders (reference, ticket_type, quantity, unit_price, discount, total, voucher_id, name, email, phone)
  values (v_ref, t.id, v_qty, v_unit, v_discount, v_unit * v_qty - v_discount, v.id, btrim(p_name), v_mail, btrim(p_phone))
  returning * into o;

  return query select o.reference, o.access_key, o.total;
end;
$$;
revoke all on function public.jamza_create_order(text,integer,text,text,text,text) from public;
grant execute on function public.jamza_create_order(text,integer,text,text,text,text) to anon, authenticated;

-- ---------- Read an order (buyer's private link) ----------
create or replace function public.jamza_get_order(p_reference text, p_key uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'reference', o.reference, 'status', o.status, 'name', o.name, 'email', o.email,
    'ticketType', o.ticket_type, 'ticketName', t.name, 'quantity', o.quantity,
    'unitPrice', o.unit_price, 'discount', o.discount, 'total', o.total,
    'code', (select vv.code from public.jamza_vouchers vv where vv.id = o.voucher_id),
    'payerName', o.payer_name, 'payerNumber', o.payer_number, 'paymentRef', o.payment_ref,
    'submittedAt', o.submitted_at, 'confirmedAt', o.confirmed_at, 'rejectReason', o.reject_reason,
    'createdAt', o.created_at,
    'tickets', case when o.status = 'confirmed' then coalesce((
      select jsonb_agg(jsonb_build_object('code', k.code, 'seat', k.seat, 'checkedInAt', k.checked_in_at) order by k.seat)
      from public.jamza_tickets k where k.order_id = o.id), '[]'::jsonb) else '[]'::jsonb end
  )
  from public.jamza_orders o join public.jamza_ticket_types t on t.id = o.ticket_type
  where o.reference = upper(btrim(p_reference)) and o.access_key = p_key;
$$;
revoke all on function public.jamza_get_order(text,uuid) from public;
grant execute on function public.jamza_get_order(text,uuid) to anon, authenticated;

-- ---------- Buyer: "I've paid" ----------
create or replace function public.jamza_submit_payment(
  p_reference text, p_key uuid, p_payer_name text, p_payer_number text, p_payment_ref text
) returns text language plpgsql security definer set search_path = '' as $$
declare
  o public.jamza_orders;
  v_ref text := upper(btrim(coalesce(p_payment_ref,'')));
begin
  if length(btrim(coalesce(p_payer_name,''))) not between 1 and 100
     or length(btrim(coalesce(p_payer_number,''))) not between 3 and 40
     or length(v_ref) not between 4 and 60 then
    raise exception 'Please fill in the payment details.' using errcode = '22023';
  end if;
  select * into o from public.jamza_orders where reference = upper(btrim(p_reference)) and access_key = p_key for update;
  if not found then return 'not-found'; end if;
  if o.status = 'confirmed' then return 'confirmed'; end if;
  if exists (select 1 from public.jamza_orders x where upper(x.payment_ref) = v_ref and x.id <> o.id and x.status <> 'rejected') then
    return 'duplicate';
  end if;
  update public.jamza_orders
     set status = 'submitted', payer_name = btrim(p_payer_name), payer_number = btrim(p_payer_number),
         payment_ref = v_ref, submitted_at = now(), reject_reason = null
   where id = o.id;
  return 'ok';
end;
$$;
revoke all on function public.jamza_submit_payment(text,uuid,text,text,text) from public;
grant execute on function public.jamza_submit_payment(text,uuid,text,text,text) to anon, authenticated;

-- ---------- Read a ticket (ticket page / QR) ----------
create or replace function public.jamza_get_ticket(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'code', k.code, 'seat', k.seat, 'quantity', o.quantity, 'name', o.name,
    'ticketName', t.name, 'reference', o.reference, 'checkedInAt', k.checked_in_at
  )
  from public.jamza_tickets k
  join public.jamza_orders o on o.id = k.order_id and o.status = 'confirmed'
  join public.jamza_ticket_types t on t.id = o.ticket_type
  where k.code = upper(btrim(p_code));
$$;
revoke all on function public.jamza_get_ticket(text) from public;
grant execute on function public.jamza_get_ticket(text) to anon, authenticated;

-- ---------- Admin: confirm / reject / check in ----------
create or replace function public.jamza_confirm_order(p_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  o public.jamza_orders;
  i integer;
begin
  if not public.jamza_is_admin() then raise exception 'Not allowed.' using errcode = '42501'; end if;
  select * into o from public.jamza_orders where id = p_id for update;
  if not found then return 'not-found'; end if;
  if o.status = 'confirmed' then return 'already'; end if;
  for i in 1..o.quantity loop
    insert into public.jamza_tickets (order_id, seat, code)
    values (o.id, i, upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)))
    on conflict (order_id, seat) do nothing;
  end loop;
  update public.jamza_orders set status = 'confirmed', confirmed_at = now(), confirmed_by = auth.uid(), reject_reason = null where id = o.id;
  return 'ok';
end;
$$;
revoke all on function public.jamza_confirm_order(uuid) from public, anon;
grant execute on function public.jamza_confirm_order(uuid) to authenticated;

create or replace function public.jamza_reject_order(p_id uuid, p_reason text)
returns text language plpgsql security definer set search_path = '' as $$
declare o public.jamza_orders;
begin
  if not public.jamza_is_admin() then raise exception 'Not allowed.' using errcode = '42501'; end if;
  select * into o from public.jamza_orders where id = p_id for update;
  if not found then return 'not-found'; end if;
  if o.status = 'confirmed' then return 'confirmed'; end if;
  if o.status = 'rejected' then return 'already'; end if;
  -- Give the discount code back so the buyer can use it on a new order.
  if o.voucher_id is not null then
    update public.jamza_vouchers set uses = greatest(uses - 1, 0) where id = o.voucher_id;
    delete from public.jamza_voucher_redemptions where voucher_id = o.voucher_id and email = lower(o.email);
  end if;
  update public.jamza_orders set status = 'rejected', reject_reason = nullif(left(btrim(coalesce(p_reason,'')), 300), '') where id = o.id;
  return 'ok';
end;
$$;
revoke all on function public.jamza_reject_order(uuid,text) from public, anon;
grant execute on function public.jamza_reject_order(uuid,text) to authenticated;

create or replace function public.jamza_check_in(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  k public.jamza_tickets;
  info jsonb;
begin
  if not public.jamza_is_admin() then raise exception 'Not allowed.' using errcode = '42501'; end if;
  info := public.jamza_get_ticket(p_code);
  if info is null then return jsonb_build_object('result', 'invalid'); end if;
  select * into k from public.jamza_tickets where code = upper(btrim(p_code)) for update;
  if k.checked_in_at is not null then
    return info || jsonb_build_object('result', 'already');
  end if;
  update public.jamza_tickets set checked_in_at = now(), checked_in_by = auth.uid() where id = k.id;
  return info || jsonb_build_object('result', 'ok', 'checkedInAt', now());
end;
$$;
revoke all on function public.jamza_check_in(text) from public, anon;
grant execute on function public.jamza_check_in(text) to authenticated;

-- Discount codes are now used at checkout; the voucher box only redeems free-ticket codes.
create or replace function public.jamza_redeem_voucher(p_code text, p_name text, p_email text, p_phone text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v public.jamza_vouchers;
  v_code text := upper(regexp_replace(coalesce(p_code,''), '\s', '', 'g'));
  v_mail text := lower(btrim(coalesce(p_email,'')));
begin
  if v_code !~ '^[A-Z0-9-]{4,24}$'
     or length(btrim(coalesce(p_name,''))) not between 1 and 100
     or v_mail !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or length(v_mail) > 200
     or length(btrim(coalesce(p_phone,''))) not between 3 and 30 then
    raise exception 'Please provide a valid code and contact details.' using errcode = '22023';
  end if;
  if (select count(*) from public.jamza_voucher_attempts where not ok and created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'Too many attempts. Please try again later.' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_mail, 0));
  if (select count(*) from public.jamza_messages where lower(email) = v_mail and date > now() - interval '15 minutes') >= 3 then
    raise exception 'Too many messages. Please wait 15 minutes.' using errcode = 'P0001';
  end if;

  select * into v from public.jamza_vouchers where jamza_vouchers.code = v_code for update;
  if not found then
    insert into public.jamza_voucher_attempts(ok) values (false);
    return 'invalid';
  end if;
  if v.price is not null then
    return 'checkout';
  end if;
  if not v.active or (v.expires_at is not null and v.expires_at < (now() at time zone 'Africa/Accra')::date) then
    insert into public.jamza_voucher_attempts(ok) values (false);
    return 'expired';
  end if;
  if exists (select 1 from public.jamza_voucher_redemptions r where r.voucher_id = v.id and r.email = v_mail) then
    return 'already';
  end if;
  if v.uses >= v.max_uses then
    return 'used';
  end if;

  update public.jamza_vouchers set uses = uses + 1 where id = v.id;
  insert into public.jamza_voucher_redemptions(voucher_id, email) values (v.id, v_mail);
  insert into public.jamza_voucher_attempts(ok) values (true);
  insert into public.jamza_messages (kind,name,email,subject,message)
  values ('voucher', btrim(p_name), v_mail, 'Voucher ' || v_code || ' — ' || btrim(p_name),
          '[Ticket voucher]' || chr(10) || chr(10) || 'Voucher code: ' || v_code || chr(10)
          || 'Ticket: Free' || chr(10)
          || 'Full name: ' || btrim(p_name) || chr(10) || 'Phone / WhatsApp: ' || btrim(p_phone) || chr(10)
          || 'Claimed automatically (' || (v.uses + 1) || ' of ' || v.max_uses || '). Send their free ticket.');
  return 'ok';
end;
$$;
revoke all on function public.jamza_redeem_voucher(text,text,text,text) from public;
grant execute on function public.jamza_redeem_voucher(text,text,text,text) to anon, authenticated;

commit;

-- ===== 20261203000000_jamza_djs.sql =====
begin;

alter table public.jamza_artists drop constraint if exists jamza_artists_tier_check;
alter table public.jamza_artists add constraint jamza_artists_tier_check check (tier in ('main','guest','dj'));

update public.jamza_artists set visible = false where id = 'akoto';

insert into public.jamza_artists (id, slug, name, role, tier, handle, image, bio, visible, sort) values
  ('eazy-d', 'eazy-d', 'Eazy D', 'DJ & curator · Eazy D Soundsystem', 'dj', '', '/images/artists/eazy-d.webp',
   'Eazy D is an Enby creative, DJ and curator from Accra, Ghana. They’re rooted in the creative ecosystem and alternative underground scene in Accra, working and collaborating with women and queer creatives.

Sonically, Eazy D plays African Electronic Dance Music with a highlight on Ghanaian electronic and alternative music, blending genres with a focus on pushing the sounds of young and seasoned Ghanaian artists.

Eazy D owns and runs one of the only women-led sound systems in Accra, Eazy D Soundsystem, which also facilitates DJ workshops and trainings for women and nonbinary DJs and women in sound. They also curate GBUSHKE, an alternative rave experience.',
   true, 20)
on conflict (id) do update set name = excluded.name, role = excluded.role, tier = excluded.tier, image = excluded.image, bio = excluded.bio, visible = true;

commit;

-- ===== 20261207000000_jamza_open_decks.sql =====
begin;

alter table public.jamza_messages drop constraint if exists picarview_messages_kind_check;
alter table public.jamza_messages drop constraint if exists jamza_messages_kind_check;
alter table public.jamza_messages add constraint jamza_messages_kind_check
  check (kind in ('letter','shop','merch','shuttle','vendor','sales-team','voucher','open-decks'));

create or replace function public.jamza_submit(p_kind text, p_name text, p_email text, p_subject text, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_kind is null or p_kind not in ('letter','shop','merch','shuttle','vendor','sales-team','open-decks') then
    raise exception 'Unknown form.' using errcode = '22023';
  end if;
  if p_name is null or p_email is null or p_subject is null or p_message is null
     or length(btrim(p_name)) not between 1 and 100
     or length(btrim(p_email)) not between 3 and 200
     or btrim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     or length(btrim(p_subject)) not between 1 and 160
     or length(btrim(p_message)) not between 1 and 5000 then
    raise exception 'Please provide valid contact details and a message.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(lower(btrim(p_email)), 0));
  if (select count(*) from public.jamza_messages where lower(email) = lower(btrim(p_email)) and date > now() - interval '15 minutes') >= 3 then
    raise exception 'Too many messages. Please wait 15 minutes.' using errcode = 'P0001';
  end if;
  insert into public.jamza_messages (kind,name,email,subject,message)
  values (p_kind,btrim(p_name),lower(btrim(p_email)),btrim(p_subject),btrim(p_message));
end;
$$;
revoke all on function public.jamza_submit(text,text,text,text,text) from public;
grant execute on function public.jamza_submit(text,text,text,text,text) to anon, authenticated;

-- DJs (the site reads the lineup from its content files; this keeps the database in step).
-- DJs need the 'dj' billing tier (also set by 20261203000000_jamza_djs.sql; repeated here so this
-- file works on its own).
alter table public.jamza_artists drop constraint if exists picarview_artists_tier_check;
alter table public.jamza_artists drop constraint if exists jamza_artists_tier_check;
alter table public.jamza_artists add constraint jamza_artists_tier_check check (tier in ('main','guest','dj'));

insert into public.jamza_artists (id, slug, name, role, tier, handle, image, bio, visible, sort) values
  ('safo-np', 'safo-np', 'Safo NP', 'DJ, producer & artist · Queen Mother of Highlife Techno', 'dj', '', '/images/artists/safo-np.webp',
   'DJ. Artist. Producer. Queen Mother of Highlife Techno.

Safo NP is a Ghanaian DJ, music producer and artist whose musical identity sits at the intersection of electronic production and Ghanaian musical expression.

With a production catalogue dating back to 2017 and projects spanning original productions, collaborations and reinterpretations, she has steadily developed a sound she identifies as Highlife Techno.

From her NP Instrumentalz projects to releases such as Black Wifey and her Highlife Techno Edit of Fake Love, her work offers an interesting perspective on the possibilities of African electronic music.

Experience her signature sound, Highlife Techno, through original productions, exclusive edits, abstract textures and trippy rhythms. Expect a journey that starts deep and ends somewhere else entirely.',
   true, 21),
  ('supa-sed', 'supa-sed', 'SUPA.SED', 'Electronic DJ duo · SUPASAMA & DAVINA.SED', 'dj', '', '/images/artists/supa-sed.webp',
   'Meet SUPASAMA and DAVINA.SED, an electronic music DJ duo based in Ghana.

SUPA.SED believes that music is a journey of feeling, and each set is bound to have you dancing between the peaks and the lows: the lightness, depth and moments of release and reflection.',
   true, 22)
on conflict (id) do update set name = excluded.name, role = excluded.role, tier = excluded.tier, image = excluded.image, bio = excluded.bio, visible = true;

commit;
