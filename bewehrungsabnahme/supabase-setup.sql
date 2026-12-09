-- ============================================================
-- Riedel-Tools – Bewehrungsabnahme (Supabase)
-- Läuft im Supabase-Projekt riedel-stahllisten. Voraussetzung:
-- zugang-setup.sql (Freigabeliste tools_zugang) ist eingerichtet.
--
-- Die Pläne kommen aus den Stahllisten (Tabelle stahl_objekte,
-- Bucket stahllisten) und werden nur gelesen. Dafür muss die Person
-- zusätzlich in stahl_zugang freigeschaltet sein.
--
-- Zugriff auf die Abnahmen hat, wer für die Riedel-Tools
-- freigeschaltet ist (tools_berechtigt()). Geprüft wird in der
-- Datenbank (Row Level Security), nicht im Browser.
--
-- Einmalig im Supabase SQL Editor ausführen. Das Skript kann
-- gefahrlos erneut ausgeführt werden.
-- ============================================================

-- ---------- Abnahmeprotokolle ----------
-- projekt = id des Projekts in den Stahllisten (stahl_objekte, art 'projekt')
create table if not exists public.ba_abnahmen (
  id            uuid primary key default gen_random_uuid(),
  projekt       text not null,
  datum         date not null,
  daten         jsonb not null default '{}'::jsonb,  -- Bauteil, Pläne mit Index, Teilnehmer, Prüfpunkte, Mängel, Fotos, Ergebnis …
  angelegt_am   timestamptz not null default now(),
  angelegt_von  uuid default auth.uid(),
  angelegt_mail text default (auth.jwt() ->> 'email'),
  geaendert_am  timestamptz,
  geaendert_mail text
);
create index if not exists ba_abnahmen_projekt on public.ba_abnahmen (projekt, datum desc);

create or replace function public.ba_stempel()
returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' then
    new.geaendert_am   := now();
    new.geaendert_mail := auth.jwt() ->> 'email';
  end if;
  return new;
end $$;
drop trigger if exists ba_abnahmen_stempel on public.ba_abnahmen;
create trigger ba_abnahmen_stempel before update on public.ba_abnahmen
  for each row execute function public.ba_stempel();

alter table public.ba_abnahmen enable row level security;
drop policy if exists "ba abnahmen team" on public.ba_abnahmen;
create policy "ba abnahmen team" on public.ba_abnahmen
  for all to authenticated using (public.tools_berechtigt()) with check (public.tools_berechtigt());
revoke all on public.ba_abnahmen from anon;
grant select, insert, update, delete on public.ba_abnahmen to authenticated;

-- ---------- Blitzschutzpläne (werden im Tool selbst hochgeladen) ----------
-- projekt = id des Projekts in den Stahllisten; daten = Plan-Nr., Index, Planstand,
-- Inhalt, Ebene, Datei im Bucket bewehrungsabnahme, frühere Indizes (versionen)
create table if not exists public.ba_plaene (
  id            uuid primary key default gen_random_uuid(),
  projekt       text not null,
  daten         jsonb not null default '{}'::jsonb,
  angelegt_am   timestamptz not null default now(),
  angelegt_von  uuid default auth.uid(),
  angelegt_mail text default (auth.jwt() ->> 'email'),
  geaendert_am  timestamptz,
  geaendert_mail text
);
create index if not exists ba_plaene_projekt on public.ba_plaene (projekt);
drop trigger if exists ba_plaene_stempel on public.ba_plaene;
create trigger ba_plaene_stempel before update on public.ba_plaene
  for each row execute function public.ba_stempel();

alter table public.ba_plaene enable row level security;
drop policy if exists "ba plaene team" on public.ba_plaene;
create policy "ba plaene team" on public.ba_plaene
  for all to authenticated using (public.tools_berechtigt()) with check (public.tools_berechtigt());
revoke all on public.ba_plaene from anon;
grant select, insert, update, delete on public.ba_plaene to authenticated;

-- ---------- Fotos und Blitzschutzpläne (privater Bucket, max. 50 MB je Datei) ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('bewehrungsabnahme', 'bewehrungsabnahme', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists "ba fotos lesen"    on storage.objects;
drop policy if exists "ba fotos anlegen"  on storage.objects;
drop policy if exists "ba fotos loeschen" on storage.objects;
create policy "ba fotos lesen" on storage.objects
  for select to authenticated using (bucket_id = 'bewehrungsabnahme' and public.tools_berechtigt());
create policy "ba fotos anlegen" on storage.objects
  for insert to authenticated with check (bucket_id = 'bewehrungsabnahme' and public.tools_berechtigt());
create policy "ba fotos loeschen" on storage.objects
  for delete to authenticated using (bucket_id = 'bewehrungsabnahme' and public.tools_berechtigt());
