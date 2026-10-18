#!/usr/bin/env python3
"""Validate, hash and deterministically archive the entire deliverable."""
import argparse
import hashlib
import json
import zipfile
from pathlib import Path
from validate_assets import validate

ROOT=Path(__file__).resolve().parents[1]

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--output',type=Path,default=ROOT.parent/(ROOT.name+'.zip'))
    args=p.parse_args()
    report=validate(ROOT)
    if not report['ok']:
        raise SystemExit(json.dumps(report,ensure_ascii=False,indent=2))
    (ROOT/'qa/validation_report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    files=sorted(p for p in ROOT.rglob('*') if p.is_file() and '__pycache__' not in p.parts
                 and p.name!='asset_manifest.json' and p.suffix!='.zip')
    manifest={'algorithm':'sha256','files':[]}
    for file in files:
        if file.is_symlink(): raise SystemExit(f'Refusing symlink: {file}')
        raw=file.read_bytes()
        manifest['files'].append({'path':file.relative_to(ROOT).as_posix(),'size':len(raw),'sha256':hashlib.sha256(raw).hexdigest()})
    manifest_path=ROOT/'asset_manifest.json'
    manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
    files.append(manifest_path)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(args.output,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as zf:
        for file in sorted(files):
            info=zipfile.ZipInfo(ROOT.name+'/'+file.relative_to(ROOT).as_posix(),date_time=(2026,10,10,0,0,0))
            info.compress_type=zipfile.ZIP_DEFLATED
            info.external_attr=0o100644 << 16
            zf.writestr(info,file.read_bytes(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    check=validate(ROOT,args.output)
    if not check['ok']: raise SystemExit(json.dumps(check,ensure_ascii=False,indent=2))
    raw=args.output.read_bytes()
    print(json.dumps({'zip':str(args.output),'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),
                      'validation':check},ensure_ascii=False,indent=2))

if __name__=='__main__': main()
