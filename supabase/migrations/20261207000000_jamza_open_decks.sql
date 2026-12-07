-- Female open decks sign-ups (Get involved → Open Decks) land in the inbox as their own type,
-- and DJs Safo NP and SUPA.SED join the lineup. Until this runs, open-decks sign-ups still
-- arrive in the inbox as ordinary letters. Safe to re-run. Run in the Supabase SQL Editor.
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
