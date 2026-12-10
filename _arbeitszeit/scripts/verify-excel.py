"""Prüft einen von LibreOffice neu berechneten Excel-Export gegen die Werte der App.

Ablauf (siehe README):
  node scripts/excel-testexport.js out/test.xlsx
  soffice --headless --calc --convert-to xlsx --outdir out/recalc out/test.xlsx
  python3 scripts/verify-excel.py out/recalc/test.xlsx out/test.expected.json
"""
import datetime as dt
import json
import sys

import openpyxl

xlsx, exp_path = sys.argv[1], sys.argv[2]
exp = json.load(open(exp_path, encoding='utf-8'))
wb = openpyxl.load_workbook(xlsx, data_only=True)
fails, checks = [], 0


def minutes(v):
    """Zellwert (Zeitdauer, Uhrzeit oder Zahl in Tagen) → Minuten"""
    if v is None or v == '':
        return 0
    if isinstance(v, dt.timedelta):
        return round(v.total_seconds() / 60)
    if isinstance(v, dt.time):
        return v.hour * 60 + v.minute + round(v.second / 60)
    if isinstance(v, dt.datetime):  # Zeiten über 24 h kommen ggf. als Datum ab 1904
        return round((v - dt.datetime(1904, 1, 1)).total_seconds() / 60)
    return round(float(v) * 1440)


def check(what, got, want, tol=0):
    global checks
    checks += 1
    if got is None or abs(got - want) > tol:
        fails.append(f'{what}: Excel {got} ≠ App {want}')


d = wb['Dashboard']
t = exp['totals']
check('Dashboard Ist', minutes(d['B5'].value), t['actual'])
check('Dashboard Soll', minutes(d['B6'].value), t['target'])
check('Dashboard Differenz', minutes(d['B7'].value), t['diff'])
check('Dashboard Übertrag', minutes(d['B8'].value), exp['carry0'])
check('Dashboard Saldo', minutes(d['B9'].value), t['balance'])
check('Dashboard Arbeitstage', d['B10'].value, t['workDays'])
check('Dashboard Ø Arbeitszeit', minutes(d['B11'].value), round(t['actual'] / t['workDays']), 1)
check('Dashboard Ø Beginn', minutes(d['B12'].value), round(t['avgStart']), 1)
check('Dashboard Ø Ende', minutes(d['B13'].value), round(t['avgEnd']), 1)
check('Dashboard Urlaub', d['B14'].value, t['vacation'])
check('Dashboard Krank', d['B15'].value, t['sick'])
check('Dashboard >10h', d['B16'].value, t['over10'])

for i, mo in enumerate(exp['months']):
    s = wb[mo['name']]
    n = mo['name']
    check(f'{n} Soll', minutes(s['B4'].value), mo['target'])
    check(f'{n} Ist', minutes(s['B5'].value), mo['actual'])
    check(f'{n} Differenz', minutes(s['B6'].value), mo['diff'])
    check(f'{n} Übertrag', minutes(s['B7'].value), mo['carry'])
    check(f'{n} Saldo', minutes(s['B8'].value), mo['balance'])
    check(f'{n} Arbeitstage', s['E4'].value, mo['workDays'])
    check(f'{n} Urlaub', s['E5'].value, mo['vacation'])
    check(f'{n} Krank', s['E6'].value, mo['sick'])
    check(f'{n} >10h', s['E7'].value, mo['over10'])
    check(f'{n} Feiertage', s['E8'].value, mo['holidays'])
    r = 26 + i  # Monatsübersicht auf dem Dashboard
    check(f'Dashboard {n} Ist', minutes(d.cell(r, 2).value), mo['actual'])
    check(f'Dashboard {n} Saldo', minutes(d.cell(r, 5).value), mo['balance'])
    for j, day in enumerate(mo['days']):
        row = 11 + j
        date = s.cell(row, 1).value
        check(f'{n} Datum Z{row}', date.date().toordinal(), dt.date.fromisoformat(day['date']).toordinal())
        wd = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'][dt.date.fromisoformat(day['date']).weekday()]
        checks_wd = s.cell(row, 2).value == wd
        if not checks_wd:
            fails.append(f'{n} Wochentag Z{row}: {s.cell(row, 2).value} ≠ {wd}')
        check(f'{n} KW Z{row}', s.cell(row, 3).value, dt.date.fromisoformat(day['date']).isocalendar()[1])
        check(f'{n} Pause {day["date"]}', minutes(s.cell(row, 7).value), day['pause'])
        check(f'{n} Netto {day["date"]}', minutes(s.cell(row, 8).value), day['net'])
        check(f'{n} Soll {day["date"]}', minutes(s.cell(row, 9).value), day['target'])
        check(f'{n} Diff {day["date"]}', minutes(s.cell(row, 10).value), day['net'] - day['target'])
    tot = 11 + len(mo['days'])
    if s.cell(tot, 1).value != 'Summe':
        fails.append(f'{n}: Summenzeile fehlt in Zeile {tot}')
    check(f'{n} Summenzeile Netto', minutes(s.cell(tot, 8).value), mo['actual'])
    check(f'{n} Summenzeile Differenz', minutes(s.cell(tot, 10).value), mo['diff'])

# Stunden je Baustelle
row = None
for r in range(1, d.max_row + 1):
    if d.cell(r, 1).value == 'Stunden je Baustelle':
        row = r + 2
        break
while row and d.cell(row, 1).value:
    name = d.cell(row, 1).value
    want = exp['sites'].get('' if name == '(ohne Baustelle)' else name, 0)
    check(f'Baustelle {name}', minutes(d.cell(row, 2).value), want)
    row += 1

# Reihenfolge der Blätter
names = wb.sheetnames
check('Blattanzahl', len(names), len(exp['months']) + 1)
if names[0] != 'Dashboard' or names[1:] != [m['name'] for m in exp['months']]:
    fails.append(f'Blattreihenfolge: {names}')

# Fehlerwerte irgendwo?
for ws in wb.worksheets:
    for rowc in ws.iter_rows():
        for c in rowc:
            if isinstance(c.value, str) and c.value.startswith('#') and c.value.endswith(('!', '?', 'A')):
                fails.append(f'{ws.title}!{c.coordinate}: Fehlerwert {c.value}')

print(f'{checks} Prüfungen, {len(fails)} Abweichungen')
for f in fails[:40]:
    print('  ✗', f)
sys.exit(1 if fails else 0)
