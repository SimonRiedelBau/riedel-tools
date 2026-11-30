# Betoniertagebuch

Betonagen je Bauteil und Tag erfassen, Lieferscheine fotografieren und daraus die Dokumentation
für Überwachungsklasse 2 (DIN 1045-3) ableiten. Projekte kommen aus `projekte/projekte.js`.

## Tag
- **+ Betonage**: Bauteil, Achsen, Beginn/Ende, ÜK, Soll-Sorte (Festigkeits-, Expositions-,
  Feuchtigkeitsklasse), Witterung, Förderart, Verdichtung, Nachbehandlung, Ausschalen.
- **+ LS**: Foto des Lieferscheins (am Handy direkt die Kamera, verkleinert auf 2000 px), LS-Nr., Werk,
  Sorte, Menge, Zeiten (Beladen, Ankunft, Entladen), Frischbetonprüfung (Augenschein, Ausbreitmaß,
  Temperatur, LP), Probewürfel. Sorte und Werk werden von der letzten Fuhre übernommen.
- **Tagesleiste**: jeder Fahrmischer als Balken auf der Uhrzeit, je Bauteil eine Spur, Farbe = Sorte.
- **Hinweise**: Sorte weicht vom Soll ab, > 90 min zwischen Beladen und Entladeende, Frischbeton-
  temperatur außerhalb 5–30 °C bzw. nicht gemessen bei Lufttemperatur < 5 °C / > 30 °C, keine
  Konsistenzprüfung je Sorte, LP-Beton ohne LP-Messung, Nachbehandlung/Foto fehlt, 28-Tage-Ergebnis
  fällig oder nicht erfüllt.

## Druckfestigkeit nach 28 Tagen
Je Lieferschein Prüfdatum (automatisch Betoniertag + 28), drei Würfelwerte in N/mm² und
Prüfbericht-Nr. Orientierung: Mittel ≥ fck,cube + 1 und jeder Einzelwert ≥ fck,cube − 4.
Maßgebend ist der Prüfbericht der Betonprüfstelle.

## ÜK 2-Doku
Zeitraum wählen → Bericht als HTML herunterladen (im Browser öffnen, als PDF drucken): Berichtskopf,
Probekörper-Bilanz je Sorte (3 Würfel je 300 m³ oder je 3 Betoniertage, größere Anzahl; ÜK 3: je 50 m³
oder je Tag), Betonierprotokolle, Lieferscheinverzeichnis, Druckfestigkeit, offene Punkte,
Unterschriftenfelder und Lieferscheinfotos als Anlage.

## Einbauliste
Welcher Beton wann in welchem Bauteil steckt, Summen je Sorte, Excel-Export.

Daten in Supabase: Tabellen `bt_betonagen`, `bt_lieferscheine`, `bt_projekt`, privater Bucket
`betoniertagebuch` (`supabase-setup.sql`, einmalig von einem Admin auszuführen – das Tool zeigt das SQL an).
