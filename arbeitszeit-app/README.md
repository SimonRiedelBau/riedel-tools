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

Der Ordner `arbeitszeit/` wird **nicht** eingecheckt. Der GitHub-Pages-Workflow (`.github/workflows/jekyll-gh-pages.yml`) baut die App bei jedem Push und legt sie unter `/arbeitszeit/` ab. Die App ist auch auf der Startseite der Riedel-Tools verlinkt; sie hat ein eigenes Manifest und lässt sich daher als eigene App „Arbeitszeit“ auf den Home-Bildschirm legen.
