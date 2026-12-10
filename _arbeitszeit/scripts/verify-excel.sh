#!/usr/bin/env bash
# Kompletter Excel-Test: Testdaten → Export → LibreOffice rechnet alle Formeln → Vergleich mit der App.
# Danach Korrektur-Test: Rohdaten im Monatsblatt ändern und prüfen, dass Dashboard und Salden mitrechnen.
set -euo pipefail
OUT=${1:-out}
mkdir -p "$OUT/recalc" "$OUT/edit"
node scripts/excel-testexport.js "$OUT/Arbeitszeit_Testdaten.xlsx" 2026-12-10
soffice --headless --calc --convert-to xlsx --outdir "$OUT/recalc" "$OUT/Arbeitszeit_Testdaten.xlsx" >/dev/null 2>&1
python3 scripts/verify-excel.py "$OUT/recalc/Arbeitszeit_Testdaten.xlsx" "$OUT/Arbeitszeit_Testdaten.expected.json"
python3 scripts/verify-edit.py "$OUT/Arbeitszeit_Testdaten.xlsx" "$OUT/recalc/Arbeitszeit_Testdaten.xlsx" "$OUT/edit"
