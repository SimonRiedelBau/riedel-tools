-- ============================================================
-- Riedel-Tools – Betoniertagebuch (Supabase)
-- Läuft im Supabase-Projekt riedel-stahllisten. Voraussetzung:
-- zugang-setup.sql (Freigabeliste tools_zugang) ist eingerichtet.
--
-- Zugriff hat, wer für die Riedel-Tools freigeschaltet ist
-- (tools_berechtigt()). Geprüft wird in der Datenbank (Row Level
-- Security), nicht im Browser.
--
-- Einmalig im Supabase SQL Editor ausführen. Das Skript kann
-- gefahrlos erneut ausgeführt werden.
-- ============================================================

-- ---------- Betonagen (je Bauteil und Tag) ----------
create table if not exists public.bt_betonagen (
  id            uuid primary key default gen_random_uuid(),
  projekt       text not null,
  datum         date not null,
  daten         jsonb not null default '{}'::jsonb,  -- Bauteil, Zeiten, Soll-Sorte, Witterung, Nachbehandlung …
  angelegt_am   timestamptz not null default now(),
  angelegt_von  uuid default auth.uid(),
  angelegt_mail text default (auth.jwt() ->> 'email'),
  geaendert_am  timestamptz
);
create index if not exists bt_betonagen_projekt on public.bt_betonagen (projekt, datum desc);

-- ---------- Lieferscheine (je Fahrmischer) ----------
create table if not exists public.bt_lieferscheine (
  id            uuid primary key default gen_random_uuid(),
  projekt       text not null,
  betonage      uuid not null references public.bt_betonagen (id) on delete cascade,
  foto          text,                                 -- Pfad im Bucket betoniertagebuch
  daten         jsonb not null default '{}'::jsonb,  -- LS-Nr., Sorte, Menge, Zeiten, Frischbeton, Würfel, 28-Tage-Werte …
  angelegt_am   timestamptz not null default now(),
  angelegt_von  uuid default auth.uid(),
  angelegt_mail text default (auth.jwt() ->> 'email'),
  geaendert_am  timestamptz
);
create index if not exists bt_lieferscheine_projekt on public.bt_lieferscheine (projekt);
create index if not exists bt_lieferscheine_betonage on public.bt_lieferscheine (betonage);

-- ---------- Berichtskopf je Projekt ----------
create table if not exists public.bt_projekt (
  projekt      text primary key,
  daten        jsonb not null default '{}'::jsonb,
  geaendert_am timestamptz
);

alter table public.bt_betonagen     enable row level security;
alter table public.bt_lieferscheine enable row level security;
alter table public.bt_projekt       enable row level security;
drop policy if exists "bt betonagen team"     on public.bt_betonagen;
drop policy if exists "bt lieferscheine team" on public.bt_lieferscheine;
drop policy if exists "bt projekt team"       on public.bt_projekt;
create policy "bt betonagen team" on public.bt_betonagen
  for all to authenticated using (public.tools_berechtigt()) with check (public.tools_berechtigt());
create policy "bt lieferscheine team" on public.bt_lieferscheine
  for all to authenticated using (public.tools_berechtigt()) with check (public.tools_berechtigt());
create policy "bt projekt team" on public.bt_projekt
  for all to authenticated using (public.tools_berechtigt()) with check (public.tools_berechtigt());
revoke all on public.bt_betonagen, public.bt_lieferscheine, public.bt_projekt from anon;
grant select, insert, update, delete on public.bt_betonagen, public.bt_lieferscheine, public.bt_projekt to authenticated;

-- ---------- Lieferscheinfotos (privater Bucket, max. 20 MB je Datei) ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('betoniertagebuch', 'betoniertagebuch', false, 20971520)
on conflict (id) do update set public = false, file_size_limit = 20971520;

drop policy if exists "bt fotos lesen"    on storage.objects;
drop policy if exists "bt fotos anlegen"  on storage.objects;
drop policy if exists "bt fotos loeschen" on storage.objects;
create policy "bt fotos lesen" on storage.objects
  for select to authenticated using (bucket_id = 'betoniertagebuch' and public.tools_berechtigt());
create policy "bt fotos anlegen" on storage.objects
  for insert to authenticated with check (bucket_id = 'betoniertagebuch' and public.tools_berechtigt());
create policy "bt fotos loeschen" on storage.objects
  for delete to authenticated using (bucket_id = 'betoniertagebuch' and public.tools_berechtigt());
