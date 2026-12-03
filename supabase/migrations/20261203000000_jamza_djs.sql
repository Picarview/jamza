-- Lineup update (3 Dec): DJs get their own billing tier; Akoto is out; Eazy D joins as a DJ.
-- The public site still reads the lineup from its content files, so this keeps the database in
-- step for when the lineup moves to the admin. Safe to re-run. Run in the Supabase SQL Editor.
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
