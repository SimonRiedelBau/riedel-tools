"""Korrektur-Test: ändert Rohdaten in einem Monatsblatt und prüft, dass alle Formeln mitziehen.
Aufruf: python3 verify-edit.py original.xlsx neu_berechnet.xlsx ausgabeordner"""
import datetime as dt
import os
import subprocess
import sys

import openpyxl

src, base_recalc, outdir = sys.argv[1:4]


def m(v):
    if isinstance(v, dt.timedelta):
        return round(v.total_seconds() / 60)
    if isinstance(v, dt.time):
        return v.hour * 60 + v.minute
    return round(float(v or 0) * 1440)


before = openpyxl.load_workbook(base_recalc, data_only=True)
wb = openpyxl.load_workbook(src)
first = wb.sheetnames[1]
ws = wb[first]
# erster Arbeitstag mit Zeiten und Regelpause: Ende um 1 h verlängern; nächster Arbeitstag → Urlaub
rows = [r for r in range(11, 42) if ws.cell(r, 11).value == 'Arbeit' and ws.cell(r, 5).value is not None
        and isinstance(ws.cell(r, 7).value, str) and ws.cell(r, 7).value.startswith('=')]
r1, r2 = rows[0], rows[1]
end = ws.cell(r1, 6).value  # Bruchteil eines Tages
ws.cell(r1, 6).value = (end if isinstance(end, float) else (end.hour * 60 + end.minute) / 1440) + 1 / 24
ws.cell(r1, 6).number_format = 'hh:mm'
ws.cell(r2, 5).value = None
ws.cell(r2, 6).value = None
ws.cell(r2, 11).value = 'Urlaub'
os.makedirs(outdir, exist_ok=True)
edited = os.path.join(outdir, 'bearbeitet.xlsx')
wb.save(edited)
subprocess.run(['soffice', '--headless', '--calc', '--convert-to', 'xlsx', '--outdir', os.path.join(outdir, 'recalc'), edited],
               check=True, capture_output=True)
after = openpyxl.load_workbook(os.path.join(outdir, 'recalc', 'bearbeitet.xlsx'), data_only=True)

b, a = before[first], after[first]
old_net1 = m(b.cell(r1, 8).value)
new_net1 = m(a.cell(r1, 8).value)
old_net2 = m(b.cell(r2, 8).value)
target2 = m(b.cell(r2, 9).value)
span_old = m(b.cell(r1, 6).value) - m(b.cell(r1, 5).value)
# Pause kann sich durch die längere Anwesenheit ändern (Regel > 9 h)
pause_new = m(a.cell(r1, 7).value)
expect_net1 = span_old + 60 - pause_new
delta_ist = (new_net1 - old_net1) - old_net2
delta_soll = -target2
res = []
res.append(('Netto geänderter Tag', new_net1, expect_net1))
res.append(('Soll am Urlaubstag', m(a.cell(r2, 9).value), 0))
res.append(('Monat Ist', m(a['B5'].value), m(b['B5'].value) + delta_ist))
res.append(('Monat Soll', m(a['B4'].value), m(b['B4'].value) + delta_soll))
res.append(('Monat Urlaubstage', a['E5'].value, b['E5'].value + 1))
res.append(('Dashboard Ist', m(after['Dashboard']['B5'].value), m(before['Dashboard']['B5'].value) + delta_ist))
res.append(('Dashboard Saldo', m(after['Dashboard']['B9'].value), m(before['Dashboard']['B9'].value) + delta_ist - delta_soll))
last = after.sheetnames[-1]
res.append(('Saldo letzter Monat (Übertragskette)', m(after[last]['B8'].value), m(before[last]['B8'].value) + delta_ist - delta_soll))
res.append(('Dashboard Urlaubstage', after['Dashboard']['B14'].value, before['Dashboard']['B14'].value + 1))
bad = [x for x in res if x[1] != x[2]]
for name, got, want in res:
    print(('  ✓ ' if got == want else '  ✗ ') + f'{name}: {got} (erwartet {want})')
print(f'Korrektur-Test: {len(res)} Prüfungen, {len(bad)} Abweichungen')
sys.exit(1 if bad else 0)
