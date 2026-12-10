# Arbeitszeit – Riedel-Tools

Arbeitszeiterfassung als PWA (React + Vite) für den Einsatz am Handy auf der Baustelle.
Veröffentlicht unter **`…/riedel-tools/arbeitszeit/`**, verlinkt auf der Startseite der Riedel-Tools.

- **Ein großer Button:** morgens „Check in“, danach „Check out“. Die Baustelle ist mit der letzten Auswahl vorbelegt.
- **Anzeige:** heutige Arbeitszeit live, Wochensumme und Überstundensaldo.
- **Pausen:** werden automatisch nach ArbZG abgezogen (mehr als 6 h → 30 min, mehr als 9 h → 45 min). Die Regel ist änderbar. Längere Unterbrechungen zählen als Pause.
- **Sollzeit:** je Wochentag einstellbar (Standard Mo–Fr 8 h). An Urlaubs-, Krankheits- und Feiertagen ist das Soll 0.
- **Feiertage Bayern:** werden automatisch erkannt. Mariä Himmelfahrt ist abschaltbar.
- **Vergessenes Check-out:** Am nächsten Tag erscheint ein Hinweis, in dem du die Uhrzeit nachträgst.
- **Einträge:** lassen sich bearbeiten, löschen und manuell anlegen, mit Tagesart Arbeit, Urlaub, Krank oder Feiertag.
- **Speicherung:** offline in IndexedDB. JSON-Sicherung über die Einstellungen.
- **Excel-Export** (ExcelJS): für einen Monat, ein Jahr oder einen freien Zeitraum. Enthält ein Dashboard und je Monat ein Blatt, alle Werte als Formeln.

## Auf dem Handy installieren („Zum Home-Bildschirm hinzufügen“)

Wichtig: das Symbol **auf der Arbeitszeit-Seite** anlegen, nicht auf der Startseite der Riedel-Tools, sonst öffnet es die Übersicht. Die App öffnet sich danach wie eine normale App im Vollbild, startet direkt auf dem Stempel-Bildschirm und funktioniert ohne Netz.

**iPhone / iPad (Safari)**
1. In **Safari** die Riedel-Tools öffnen, auf die Kachel **Arbeitszeit** tippen. Die Adresse endet auf `/riedel-tools/arbeitszeit/`. Andere Browser auf dem iPhone können keine Web-Apps anlegen.
2. Unten auf **Teilen** tippen (Quadrat mit Pfeil nach oben).
3. Nach unten scrollen und **„Zum Home-Bildschirm“** wählen.
4. Den Namen „Arbeitszeit“ übernehmen und auf **Hinzufügen** tippen.

**Android (Chrome)**
1. In **Chrome** die Riedel-Tools öffnen und auf die Kachel **Arbeitszeit** tippen.
2. Oben rechts das Menü **⋮** öffnen.
3. **„App installieren“** oder **„Zum Startbildschirm hinzufügen“** wählen und bestätigen.

**Wichtig**
- Die Daten liegen **nur auf diesem Gerät** im Browser-Speicher der App.
- Vor einem Handywechsel oder dem Löschen der Browserdaten unter *Einstellungen → Datensicherung → Sicherung exportieren* eine JSON-Datei sichern. Auf dem neuen Gerät spielst du sie mit *Sicherung importieren* wieder ein.
- Auf dem iPhone löscht iOS die Daten einer Web-App, wenn sie lange nicht geöffnet wurde. Bei täglicher Nutzung ist das kein Thema, die Sicherung trotzdem ab und zu machen.

## Aufbau

```
_arbeitszeit/                 Quellcode (Unterstrich: Jekyll veröffentlicht den Ordner nicht)
  index.html, vite.config.js  Vite + vite-plugin-pwa (Manifest, Service Worker mit Precache)
  src/
    main.jsx, App.jsx         Einstieg, untere Navigation (Stempeln · Einträge · Excel · Einstellungen)
    components/
      Home.jsx                großer Check-in/Check-out-Button, Baustelle, Live-Zeit, Woche, Saldo,
                              Hinweis „Check-out vergessen“
      Entries.jsx             Monatsliste aller Tage mit Ist/Soll/Differenz
      DayEditor.jsx           Tag bearbeiten: Tagesart, Zeiträume, Baustelle, Pause, Bemerkung
      ExportView.jsx          Zeitraum wählen, Excel erzeugen (ExcelJS wird erst dann geladen)
      Settings.jsx            Sollzeiten, Pausenregel, Saldo, Baustellen, Sicherung, Testdaten
      TimeInput.jsx           24-h-Uhrzeitfeld (Ziffern: „0730“ → 07:30), unabhängig von der Handy-Sprache
      SitePicker.jsx, Sheet.jsx
    data/
      repository.js           einzige Schnittstelle der App zu den Daten
      localStore.js           Speicher-Backend IndexedDB
    lib/
      dates.js                Datumshilfen, TT.MM.JJJJ, 24 h
      holidays.js             Feiertage Bayern (Osterformel)
      calc.js                 Tagesberechnung, Pausen, Soll/Ist, Saldo (reine Funktionen)
      excel.js                Excel-Export
      testdata.js             Testdaten-Generator
  scripts/                    Tests (siehe unten)
arbeitszeit/                  Build-Ausgabe (nicht im Repo, entsteht im Workflow)
```

### Datenmodell

| Speicher | Felder |
|---|---|
| `entries` | `id` (UUID), `date` ('JJJJ-MM-TT'), `type` (`work` · `vacation` · `sick` · `holiday`), `start`/`end` (Millisekunden, `end` leer = eingecheckt), `siteId`, `breakMin` (manuelle Pause, sonst automatisch), `note`, `createdAt`, `updatedAt`, `deleted` |
| `sites` | `id`, `name`, `active`, `updatedAt`, `deleted` |
| `meta/settings` | `targetMinutes[Mo…So]`, `breakRules[{afterMin, breakMin}]`, `trackingStart`, `startBalanceMin`, `lastSiteId`, `askSite`, `theme`, `mariaHimmelfahrt`, `name` |

Rechenregeln:
- Ein Tag besteht aus beliebig vielen Arbeitszeiträumen.
- **Beginn** ist der früheste Start, **Ende** das späteste Ende.
- **Pause** ist die manuelle Pause oder, falls größer, die Unterbrechung zwischen den Zeiträumen. Sonst greift die Regelpause, bezogen auf die Anwesenheit von Beginn bis Ende.
- **Netto** = Ende − Beginn − Pause.
- **Soll** zählt ab dem Erfassungsbeginn (Standard: erster Eintrag) und bis heute.

### Später Supabase anbinden

Die App liest und schreibt nur über `src/data/repository.js`. Ein Speicher-Backend braucht diese Funktionen:
- `listEntries`, `putEntry`
- `listSites`, `putSite`
- `getSettings`, `putSettings`
- `replaceAll`

Für Supabase zum Beispiel einen `syncStore.js` schreiben. Er schreibt lokal weiter in IndexedDB und schiebt Änderungen mit `updatedAt` nach dem letzten Sync in eine Tabelle `arbeitszeit_entries` mit denselben Spalten und RLS auf `auth.uid()`. Eingeschaltet wird er mit `useStore(syncStore)`.

Für den Abgleich ist schon alles vorbereitet: UUIDs, `updatedAt` an jedem Datensatz und Löschen nur als Markierung (`deleted`). Die Anmeldung der Riedel-Tools (`assets/auth-gate.js`) wird bewusst nicht eingebunden, damit das Stempeln auch ohne Netz sofort geht.

## Excel-Export

**Blatt 1 „Dashboard“**
- **Kennzahlen:** Ist, Soll, Differenz, Übertrag, Überstundensaldo, Arbeitstage, Ø Arbeitszeit, Ø Beginn und Ende, Urlaubs- und Krankheitstage, Tage über 10 h (rot).
- **Monatsübersicht:** Ist, Soll, Differenz, kumulierter Saldo und Link zum jeweiligen Monatsblatt.
- **Stunden je Baustelle** und eine **Liste der Tage über 10 h**.
- Alles sind Formeln auf die Monatsblätter.
- Rechts (gelb hinterlegt) stehen die **Parameter**, die die Formeln verwenden: Erfassungsbeginn, Stichtag, Sollzeit je Wochentag, Pausenregel.

**Ab Blatt 2: ein Blatt je Monat** („Sep 2026“, „Okt 2026“, …), chronologisch und alle mit identischem Aufbau.

| Zelle | Inhalt |
|---|---|
| B3 | Monat |
| B4 | Soll |
| B5 | Ist |
| B6 | Differenz |
| B7 | Übertrag Vormonat (Formel auf `B8` des Vormonatsblatts, beim ersten Monat auf das Dashboard) |
| B8 | neuer Saldo |
| E4–E8 | Arbeits-, Urlaubs-, Krankheits- und Feiertage, Tage über 10 h |
| H4–H8 | Σ und Ø Beginn/Ende |

Darunter:
- **Ab Zeile 10:** eine formatierte Excel-Tabelle mit Filter, die Kopfzeile ist fixiert. Sie enthält alle Kalendertage mit den Spalten Datum, Wochentag, KW, Baustelle, Beginn, Ende, Pause, Netto, Soll, Differenz, Tagesart (Auswahlliste) und Bemerkung. Danach folgt die Summenzeile.
- **Formeln:** Pause (nach Regel), Netto, Soll und Differenz sind Formeln. Wer in Excel Beginn, Ende oder Tagesart korrigiert, bekommt Netto, Summen, Salden und Dashboard automatisch neu berechnet.
- **Format:** Zeiten im Format `[h]:mm`. Wochenenden und Feiertage sind grau, eine negative Differenz rot, Tage über 10 h rot hinterlegt.
- **Druck:** Druckbereich A4 hoch, eine Seite pro Monat.
- **Minusstunden:** Die Datei nutzt das 1904-Datumssystem, damit Excel Minusstunden als `-1:30` statt `#####` anzeigt.

## Entwickeln und testen

```bash
cd _arbeitszeit
npm install
npm run dev            # Entwicklungsserver
npm test               # Unit-Tests (Feiertage, Pausen, Saldo, vergessenes Check-out)
npm run build          # → ../arbeitszeit
```

Excel-Formeln prüfen (braucht LibreOffice und Python mit `openpyxl`):

```bash
bash scripts/verify-excel.sh out
```

Das Skript
1. erzeugt mit dem Testdaten-Generator drei Monate Daten und einen Export,
2. lässt LibreOffice alle Formeln rechnen und vergleicht jede Kennzahl, jeden Tag (Pause, Netto, Soll, Differenz, KW, Wochentag) und jede Baustellensumme mit den Werten der App,
3. ändert anschließend Rohdaten (Ende +1 h, Arbeitstag → Urlaub) und prüft, dass Monatsblatt, Übertragskette und Dashboard korrekt mitrechnen.

In der App erzeugt *Einstellungen → Testdaten* dieselben Daten. *Testdaten löschen* entfernt sie wieder.

## Deployment

`.github/workflows/jekyll-gh-pages.yml` baut bei jedem Push auf den Standard-Branch zuerst die App (`npm ci`, `npm test`, `npm run build` → `arbeitszeit/`) und danach die ganze Seite mit Jekyll. Anschließend wird sie auf GitHub Pages veröffentlicht.
