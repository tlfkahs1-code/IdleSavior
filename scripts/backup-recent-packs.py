from pathlib import Path
import sqlite3, shutil, json

root = Path(__file__).resolve().parents[1]
target = root / 'backups' / 'recent-packs-20261012'
target.mkdir(parents=True, exist_ok=True)
count = 0
for file in root.iterdir():
    if file.is_file() and file.suffix in ('.js', '.cjs', '.css', '.html', '.json', '.md'):
        dest = target / file.name
        if not dest.exists():
            shutil.copy2(file, dest)
            count += 1
db = root / 'data' / 'farming-v2.sqlite'
out = target / db.name
if db.exists() and not out.exists():
    with sqlite3.connect(db.as_uri() + '?mode=ro', uri=True) as src, sqlite3.connect(out) as dst:
        src.backup(dst)
if out.exists():
    with sqlite3.connect(out.as_uri() + '?mode=ro', uri=True) as con:
        integrity = con.execute('pragma integrity_check').fetchone()[0]
        tables = [r[0] for r in con.execute("select name from sqlite_master where type='table'")]
        counts = {t: con.execute('select count(*) from "' + t.replace('"', '""') + '"').fetchone()[0] for t in tables}
    (target / 'save-backup-audit.json').write_text(json.dumps({'integrity': integrity, 'tables': counts}, indent=2), encoding='utf-8')
    print(json.dumps({'backup': str(target), 'new_code_copies': count, 'integrity': integrity, 'tables': counts}))
else:
    raise SystemExit('Production database not found; inspect its path before edits.')
