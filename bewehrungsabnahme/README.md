# Bewehrungsabnahme

Abnahme der verlegten Bewehrung je Bauteil bzw. Betonierabschnitt. Die Pläne kommen direkt aus dem Tool
**Stahllisten**: Projekte, Bewehrungspläne mit Index und Planstand sowie die Stahlmengen werden dort gelesen,
hier aber nie geändert.

## Pläne
- Alle Bewehrungspläne des gewählten Stahllisten-Projekts, gruppiert nach Ebene (Gründung, UG, EG …), mit
  Index, Planstand (Vorabzug lila), Inhalt, Bereich und Stahl in t laut gültigen Stahllisten.
- **Plan** öffnet das Plan-PDF aus den Stahllisten (Link 1 Stunde gültig) – auf der Baustelle am Handy/Tablet.
- Status je Plan: nicht abgenommen · Abnahme läuft · freigegeben · Auflagen offen · Nachabnahme nötig ·
  **neuer Index seit Abnahme** (in den Stahllisten liegt ein höherer Index oder die Freigabe nach einem Vorabzug).
- Mehrere Pläne ankreuzen (oder „alle wählen“ je Ebene) → **Gemeinsam abnehmen**: ein Protokoll für den ganzen
  Betonierabschnitt.

## Abnahme
- Datum, Uhrzeit, Bauteil/Abschnitt, Ebene, Achsen, wer abnimmt, geplante Betonage.
- Pläne mit dem Index **zum Zeitpunkt der Abnahme** (wird festgehalten). Ändert sich der Plan später, zeigt das
  Tool den Unterschied an.
- **Prüfhilfe**: Stahl je Sorte (Ø, Matten), Unterstützungskörbe (Stück, lfm) und Dübelleisten der gewählten Pläne
  aus den Stahllisten.
- Teilnehmer (werden von der letzten Abnahme vorgeschlagen).
- 13 Prüfpunkte (Plan/Index, Stabstahl, Matten, Stöße/Verankerung, Betondeckung/Abstandhalter, Körbe, Bügel/
  Dübelleisten, Anschlussbewehrung, Einbauteile, Arbeitsfugen, Biegeformen, Lagestabilität, Sauberkeit) je
  i. O. / Mangel / entfällt mit Bemerkung. „Mangel“ legt automatisch einen Mangel an.
- Mängel mit Ort, Zuständigkeit, Frist, Fotos und „erledigt“.
- **Mängel im Plan verorten**: Der Plan aus den Stahllisten öffnet sich direkt im Tool (pdf.js, Zoom, ganzer Plan).
  Tippen auf eine Stelle legt dort einen neuen Mangel an („+ Mangel im Plan“ oder „Mängel im Plan“ beim Plan);
  vorhandene Mängel lassen sich mit „Im Plan verorten“ nachträglich setzen. Nummern im Plan = Mangel-Nr.,
  rot offen, grün erledigt. Gespeichert wird Plan, Index, Seite und Lage relativ zur Planseite – ist der Plan
  inzwischen auf neuerem Index, weist das Tool darauf hin. Im Reiter „Offene Mängel“ zeigt „Im Plan“ alle offenen
  Mängel dieses Plans (Nummer = Blatt-Nr..Mangel-Nr.).
- **Blitzschutzpläne** (Reiter „Blitzschutz“): PDF-Pläne werden direkt im Tool hochgeladen (mehrere auf einmal,
  bis 50 MB je Datei). Plan-Nr., Index, Planstand, Inhalt und Ebene werden aus dem Dateinamen vorgeschlagen und
  sind änderbar. „Neuer Index“ lädt eine neue Fassung hoch, die alte bleibt als frühere Version gespeichert;
  Abnahmen gegen den alten Index zeigen dann „neuer Index seit Abnahme“. Blitzschutzpläne lassen sich allein oder
  zusammen mit Bewehrungsplänen abnehmen. Ist ein Blitzschutzplan in der Abnahme, kommt der Prüfpunkt
  „Blitzschutz / Fundamenterder“ dazu. Mängel lassen sich auch im Blitzschutzplan verorten; im PDF stehen sie mit
  dem Vermerk „Blitzschutz“. Gespeichert in der Tabelle `ba_plaene`, Dateien im Bucket `bewehrungsabnahme`
  unter `<Projekt>/blitzschutz/`.
- Übersichtsfotos und Mängelfotos: „Kamera“ (direkt aufnehmen) oder „Galerie“ (vorhandene Bilder auswählen), verkleinert auf 2000 px.
- Ergebnis: offen (Entwurf) · freigegeben · mit Auflagen · nicht freigegeben. „Freigegeben“ geht nur ohne offene Mängel.
- Unterschriften Bauleitung/Polier und Abnehmer direkt auf dem Gerät.
- **PDF zum Ablegen** (im Protokoll und in der Liste „Abnahmen“): A4-Blatt im Stil des Bautagesberichts –
  Logo-Kasten, Blatt-Nr., Datum, Baustelle/Bau-Nr., rote Abschnittsbalken für Pläne, Teilnehmer, Prüfpunkte
  (Kästchen i. O. / Mangel / entfällt), Mängel, Ergebnis und Unterschriften auf einer Seite; Fotos als Anhang
  (zwei je Zeile). Verortete Mängel: je Plan eine Querseite „Mängel im Plan“ mit Nummern und eine Seite mit
  vergrößerten Ausschnitten je Mangel. Dateiname `Bewehrungsabnahme_007_2026-12-09_Bodenplatte-BA-2.pdf`.
- **Blatt-Nr.**: fortlaufend je Projekt, wird beim ersten Speichern vergeben.
- `assets/vendor/jspdf.umd.min.js` (jsPDF 2.5.1) wird erst beim Erstellen des PDFs geladen.

## Offene Mängel
Alle offenen Mängel des Projekts nach Frist, überfällige rot, mit Knopf „Erledigt“.

## Datenbank und Zugriff
- Tabellen `ba_abnahmen` und `ba_plaene` (Blitzschutzpläne) und privater Bucket `bewehrungsabnahme` im Supabase-Projekt riedel-stahllisten
  (`supabase-setup.sql`, einmalig von einem Admin auszuführen – das Tool zeigt das SQL an, solange die Tabelle fehlt).
- Zugriff auf die Abnahmen: wer für die Riedel-Tools freigeschaltet ist (`tools_berechtigt()`).
- Die Pläne werden aus `stahl_objekte` und dem Bucket `stahllisten` gelesen. Dafür muss die Person zusätzlich in
  den Stahllisten freigeschaltet sein (`stahl_zugang`); sonst zeigt das Tool einen Hinweis.
