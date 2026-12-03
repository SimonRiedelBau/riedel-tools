-- ════════════════════════════════════════════════════════════════════
-- Bautagebuch – Fotos am Bericht
-- Einmalig im Supabase SQL Editor des Bautagebuch-Projekts ausführen
-- (Projekt dlypbcdoxlfyyavmrhlr → SQL Editor → New query → Run).
-- Das Skript kann gefahrlos mehrfach ausgeführt werden.
-- ════════════════════════════════════════════════════════════════════

-- 1) Spalten am Bericht: Foto-/Medienliste und Anmerkungen zum Anhang
alter table public.berichte add column if not exists medien jsonb not null default '[]'::jsonb;
alter table public.berichte add column if not exists anhang_text text;

-- 2) Privater Speicher-Bucket für die Fotos (max. 20 MB je Datei, nur Bilder)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bautagebuch-fotos', 'bautagebuch-fotos', false, 20971520,
        array['image/jpeg','image/png','image/webp','image/heic','image/heif'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 3) Zugriff nur für angemeldete Benutzer des Bautagebuchs
drop policy if exists "bautagebuch_fotos_lesen"     on storage.objects;
drop policy if exists "bautagebuch_fotos_hochladen" on storage.objects;
drop policy if exists "bautagebuch_fotos_ersetzen"  on storage.objects;
drop policy if exists "bautagebuch_fotos_loeschen"  on storage.objects;

create policy "bautagebuch_fotos_lesen" on storage.objects
  for select to authenticated using (bucket_id = 'bautagebuch-fotos');
create policy "bautagebuch_fotos_hochladen" on storage.objects
  for insert to authenticated with check (bucket_id = 'bautagebuch-fotos');
create policy "bautagebuch_fotos_ersetzen" on storage.objects
  for update to authenticated using (bucket_id = 'bautagebuch-fotos') with check (bucket_id = 'bautagebuch-fotos');
create policy "bautagebuch_fotos_loeschen" on storage.objects
  for delete to authenticated using (bucket_id = 'bautagebuch-fotos');

-- PostgREST soll die neuen Spalten sofort kennen
notify pgrst, 'reload schema';
