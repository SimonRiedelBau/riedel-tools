# Arbeitszeit

Arbeitszeiterfassung als App (PWA) für die Baustelle, gebaut mit React + Vite.

- **Stempeln:** ein großer Knopf – morgens **Check in**, danach **Check out**. Baustelle optional (wird gemerkt). Nach dem Auschecken 10 Sekunden „Rückgängig“.
- **Check out vergessen:** Ist am nächsten Tag noch ein Eintrag offen, fragt die App nach dem Feierabend.
- **Verlauf:** nach Kalenderwoche und Tag, mit Summen. Einträge antippen zum Korrigieren oder Löschen (geänderte Einträge werden markiert).
- **Export:** CSV für Excel (Semikolon, deutsches Zahlenformat) mit Name, Datum, Beginn, Ende, Stunden, Baustelle.
- **Offline:** Service Worker (vite-plugin-pwa) speichert die App auf dem Gerät. Die Zeiten liegen im Speicher des Browsers (`localStorage`, Schlüssel `riedel-arbeitszeit-v1`) – nur auf diesem Gerät.

## Entwickeln

```bash
cd arbeitszeit-app
npm install
npm run dev     # lokale Vorschau
npm test        # Rechenlogik (src/zeiten.js)
npm run build   # baut nach ../arbeitszeit/
```

## Veröffentlichen

Nach jeder Änderung `npm run build` ausführen und den Ordner `arbeitszeit/` **mit einchecken**. GitHub Pages veröffentlicht das Repository ohne eigenen Build-Schritt (neben dem Workflow läuft auch der Pages-Build direkt aus dem Branch), deshalb muss die fertige App im Repo liegen. Die App hat ein eigenes Manifest und lässt sich als eigene App „Arbeitszeit“ auf den Home-Bildschirm legen.
