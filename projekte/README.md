# Projekte

Eine Rubrik je Projekt in den Riedel-Tools mit Ablage für Pläne, 3D-Modelle & Tools, Mengen & Abrechnung,
Protokolle & Schriftverkehr, Fotos und Sonstiges. Auf der Startseite stehen die Projekte über den Tools.

- **In der App ablegen:** Projekt öffnen → *Datei hochladen* (PDF, Bilder, Excel, DWG/DXF, ZIP … bis 50 MB,
  auch per Ziehen) oder *Link ablegen* (Claude-Artifact, SharePoint, OneDrive). Liegt in Supabase:
  Tabelle `projekt_dokumente`, privater Bucket `projektablage`. Zugriff hat, wer für die Riedel-Tools
  freigeschaltet ist.
- **Im Repo ablegen** (z. B. HTML-Tools aus Claude-Artifacts): Datei nach `projekte/<projekt-id>/` legen
  und in `projekte.js` unter `docs` eintragen. Seiten bekommen oben `<script src="../../assets/auth-gate.js"></script>`.
- **Neues Projekt:** Eintrag in `projekte.js` ergänzen.

## Einmalige Einrichtung
`supabase-setup.sql` im Supabase SQL Editor ausführen (Projekt riedel-stahllisten). Die Seite zeigt das SQL
für Admins auch direkt an, solange die Tabelle fehlt.

## Dateien
- `index.html` – Übersicht (`projekte/`) und Ablage je Projekt (`projekte/?p=<id>`)
- `projekte.js` – Projekte, Rubriken und Dokumente im Repo
- `supabase-setup.sql` – Tabelle, Zugriffsregeln, Storage-Bucket
- `aushub-setup.sql` – gemeinsamer Stand für Aushub 3D (Tabelle `aushub_stand`, Bucket `aushub-plaene`), einmalig im Supabase SQL Editor ausführen
- `ostermeier-taufkirchen/aushub-3d.html` – Aushub 3D, Baugrube mit Böschungen 45° (Plan 26-24_OST_AH_V00). Höhen, eigene Flächen, Geländehöhe und hinterlegter Plan werden für alle Freigeschalteten gemeinsam gespeichert; ohne Verbindung bleibt der Stand im Browser und wird nachgeholt. Grundleitungen SW, Schächte und Leerrohre aus dem Entwässerungsplan 7470091_ARC_05_EWLP_8010 Index A (01.12.2026) werden als Rohrgräben und Schachtgruben eingerechnet (umschaltbar auf HKLS-Plan EG GL vom 27.10.2026); geänderte Rohrsohlen und Leerrohrhöhen bleiben vorerst nur im eigenen Browser
- `ostermeier-taufkirchen/aushub-abgleich.html` – Aushub-Abgleich: 104 Geländepunkte aus dem VIBW-Aufmaß (19.10.2026) gegen die Aushubsohlen aus Plan 26-24_OST_AH_V00 (±0,00 = 566,10). Zeigt je Stelle Abtrag/Auffüllung, Mengen im Baufeld und die Oberbodenmieten. Gebäudelage ist geschätzt und im Tool verschiebbar (Stand nur im eigenen Browser)
- `ostermeier-taufkirchen/massenermittlung-ifc-rohbau.xlsx` – Massenermittlung Rohbau aus dem STRAKON-IFC-Modell (Stand 05.11.2026), Halle und Verwaltung: Positionen mit Mengen per Formel aus der Bauteilliste, Betongüten, Fertigteile, Einbauteile, Prüfprotokoll. Bewehrung über Bewehrungsgrade geschätzt (Blatt Annahmen)
