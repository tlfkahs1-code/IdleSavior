#!/usr/bin/env python3
"""Verify the requested 268 poses, transparent layers, previews, JSON and ZIP bytes."""
from __future__ import annotations
import argparse
import hashlib
import json
import math
import zipfile
from pathlib import Path, PurePosixPath
from PIL import Image, ImageChops, ImageStat

BASE = {'idle':8,'walk':12,'run':12,'attack':12,'hit':6,'death':12,'victory':8}
SKILLS = {
    'paladin': {'holy_strike':12,'light_judgment':12,'holy_shield':12,'sacred_heal':12,'heaven_judgment':16},
    'shaman': {'soul_arrow':12,'hex_burst':12,'soul_barrier':12,'spirit_summon':12,'abyss_ritual':16},
}


def validate(root, archive=None):
    errors,warnings,referenced=[],[],set()
    counts=dict(characters=0,animations=0,character_frames=0,character_sheets=0,
                effect_frames=0,effect_sheets=0,effect_source_textures=0,gifs=0,zip_crc='not_requested')
    def require(condition,message):
        if not condition:errors.append(message)
    def resolve(relative):
        path=PurePosixPath(relative)
        require(not path.is_absolute() and '..' not in path.parts,f'Unsafe reference: {relative}')
        target=root/relative
        require(target.is_file(),f'Missing file: {relative}')
        referenced.add(relative)
        return target
    def rgba(relative,size=None,nonempty=True):
        path=resolve(relative)
        if not path.exists():return None
        try:
            with Image.open(path) as original:
                original.load()
                require(original.format=='PNG' and original.mode=='RGBA',f'Not RGBA PNG: {relative}')
                if size:require(original.size==tuple(size),f'Wrong size: {relative}: {original.size}')
                image=original.convert('RGBA')
        except Exception as error:
            errors.append(f'PNG read failed: {relative}: {error}');return None
        lo,hi=image.getchannel('A').getextrema()
        require(lo==0,f'No transparent background: {relative}')
        if nonempty:require(hi>=230,f'Empty character: {relative}')
        if size:
            a=image.getchannel('A')
            require(all(a.getpixel(p)==0 for p in [(0,0),(image.width-1,0),(0,image.height-1),(image.width-1,image.height-1)]),f'Opaque cell corner: {relative}')
        return image
    per_character={}
    for cid in ['paladin','shaman']:
        metadata=resolve(f'animation_data/{cid}.json')
        if not metadata.exists():continue
        data=json.loads(metadata.read_text(encoding='utf-8'))
        expected={**BASE,**SKILLS[cid]}
        require(data['character_id']==cid,f'Wrong character identity in JSON: {cid}')
        require(data['frame_size']==[256,256] and data['anchor_px']==[128,232],f'Wrong canvas/origin: {cid}')
        require(data['event_index_base']==0 and data['frame_filename_index_base']==1,f'Wrong index conventions: {cid}')
        require(set(data['animations'])==set(expected),f'Animation inventory mismatch: {cid}')
        counts['characters']+=1
        char_files,fx_files,seen=set(),set(),set()
        for key,n in expected.items():
            clip=data['animations'].get(key)
            if not clip:continue
            prefix=f'{cid}/{key}'
            cols=3 if n==6 else 4;rows=math.ceil(n/cols)
            require(clip['frame_count']==n and len(clip['frames'])==n,f'Wrong count: {prefix}')
            require(clip['columns']==cols and clip['rows']==rows,f'Wrong grid: {prefix}')
            require(len(clip['durations_ms'])==n and all(isinstance(d,(int,float)) and d>0 and math.isfinite(d) for d in clip['durations_ms']),f'Invalid timing: {prefix}')
            require(clip['loop']==(key in ('idle','walk','run')),f'Wrong loop: {prefix}')
            require(clip['end_behavior']==('hold' if key in ('death','victory') else 'loop' if clip['loop'] else 'idle'),f'Wrong end behavior: {prefix}')
            for event in clip['events']:
                require(isinstance(event['frame'],int) and 0<=event['frame']<n,f'Invalid event frame: {prefix}')
            if key in SKILLS[cid]:
                releases=[e for e in clip['events'] if e['type'] in ('hit','projectile','aoe','shield','heal','summon')]
                require(len(releases)==1,f'Missing/duplicate skill release: {prefix}')
                require(set(clip['effects'])=={'back','front'},f'Missing separate VFX layers: {prefix}')
            sheet=rgba(clip['sheet'],(cols*256,rows*256))
            counts['animations']+=1;counts['character_sheets']+=1
            images,hashes=[],[]
            for i,entry in enumerate(clip['frames']):
                relative=entry['file'];char_files.add(relative)
                require(relative not in seen,f'Duplicate PNG path: {relative}');seen.add(relative)
                require(entry['index']==i and Path(relative).name==f'{i+1:02}.png',f'Wrong frame order: {relative}')
                rect=[i%cols*256,i//cols*256,256,256]
                require(entry['rect']==rect,f'Wrong crop rectangle: {relative}')
                image=rgba(relative,(256,256));counts['character_frames']+=1
                if image is None:continue
                images.append(image);hashes.append(hashlib.sha256(image.tobytes()).hexdigest())
                x,y,w,h=rect
                if sheet:require(sheet.crop((x,y,x+w,y+h)).tobytes()==image.tobytes(),f'Sheet/frame bytes differ: {relative}')
                bounds=image.getchannel('A').getbbox()
                if bounds:require(bounds[0]>=1 and bounds[1]>=1 and bounds[2]<=255 and bounds[3]<=255,f'Clipped pose: {relative}')
            require(len(set(hashes))==n,f'Duplicate or missing drawings: {prefix}')
            if clip['loop'] and images:
                require(hashes[0]!=hashes[-1],f'Duplicated loop endpoint: {prefix}')
                differences=[]
                for i,image in enumerate(images):
                    other=images[(i+1)%len(images)]
                    differences.append(sum(ImageStat.Stat(ImageChops.difference(image.convert('RGB'),other.convert('RGB'))).mean)/3)
                if differences[-1]>1.7*max(1,sum(differences[:-1])/(len(differences)-1)):
                    warnings.append(f'Visual loop seam review: {prefix}')
            for layer,fx in clip['effects'].items():
                require(len(fx['frames'])==n and fx['frame_size']==[256,256] and fx['anchor_px']==[128,232],f'Effect timeline/origin mismatch: {prefix}/{layer}')
                fxs=rgba(fx['sheet'],(cols*256,rows*256),False);counts['effect_sheets']+=1
                for i,relative in enumerate(fx['frames']):
                    image=rgba(relative,(256,256),False);fx_files.add(relative);counts['effect_frames']+=1
                    if image is not None and fxs is not None:
                        x,y=i%cols*256,i//cols*256
                        require(fxs.crop((x,y,x+256,y+256)).tobytes()==image.tobytes(),f'Effect sheet/frame mismatch: {relative}')
            gif=resolve(clip['preview'])
            if gif.exists():
                try:
                    with Image.open(gif) as image:
                        require(image.format=='GIF' and image.n_frames==n,f'GIF frame count: {prefix}')
                        require((image.info.get('loop')==0) if clip['loop'] else 'loop' not in image.info,f'GIF repeat flag: {prefix}')
                        for i,duration in enumerate(clip['durations_ms']):
                            image.seek(i)
                            require(abs(image.info.get('duration',0)-duration)<=10,f'GIF timing: {prefix}/{i}')
                    counts['gifs']+=1
                except Exception as error:errors.append(f'GIF read failed: {prefix}: {error}')
        folder=cid.title()
        on_disk={p.relative_to(root).as_posix() for p in (root/folder/'frames').rglob('*.png')}
        require(on_disk==char_files,f'Unreferenced/missing character PNGs: {cid}')
        actual_fx={p.relative_to(root).as_posix() for p in (root/folder/'effects').glob('*/**/*.png') if 'source' not in p.parts and not p.name.endswith('_sheet.png')}
        require(actual_fx==fx_files,f'Unreferenced/missing effect PNGs: {cid}')
        textures=list((root/folder/'effects/source').glob('*.png'))
        require(len(textures)==8,f'Missing original effect textures: {cid}')
        for texture in textures:
            rgba(texture.relative_to(root).as_posix(),nonempty=False);counts['effect_source_textures']+=1
        per_character[cid]=dict(base_frames=sum(BASE.values()),skill_frames=sum(SKILLS[cid].values()),total=len(char_files))
    require(counts['character_frames']==268 and counts['character_sheets']==24,'Expected 268 poses and 24 character sheets')
    require(counts['effect_frames']==304 and counts['effect_sheets']==24,'Expected 304 VFX layer frames and 24 VFX sheets')
    require(counts['gifs']==24,'Expected 24 animation GIF previews')
    for relative in ['README.md','integration/integration_guide.md','integration/updated_project_files/sprite_player.mjs',
                     'integration/updated_project_files/game_binding_example.mjs','integration/original_backup/README.md',
                     'tools/build_zip.py','tools/test_player.mjs','tools/test_offline_preview.cjs',
                     'preview/index.html','authoring/prompts.json','qa/visual_review.md',
                     'qa/player_test_report.json','qa/offline_preview_test_report.json']:
        resolve(relative)
    for test in ['player_test_report','offline_preview_test_report']:
        path=root/f'qa/{test}.json'
        if path.exists():require(json.loads(path.read_text())['ok'],f'Runtime test failed: {test}')
    if archive:
        try:
            with zipfile.ZipFile(archive) as zipped:
                names=zipped.namelist();prefix=root.name+'/'
                require(len(names)==len(set(names)),'Duplicate ZIP paths')
                require(all(not PurePosixPath(p).is_absolute() and '..' not in PurePosixPath(p).parts for p in names),'Unsafe ZIP path')
                bad=zipped.testzip();require(bad is None,f'ZIP CRC failed: {bad}');counts['zip_crc']='pass' if bad is None else 'fail'
                for relative in referenced:require(prefix+relative in names,f'ZIP missing JSON reference: {relative}')
                manifest=json.loads(zipped.read(prefix+'asset_manifest.json'))
                for record in manifest['files']:
                    member=prefix+record['path'];require(member in names,f'ZIP missing manifest path: {member}')
                    if member in names:
                        raw=zipped.read(member)
                        require(len(raw)==record['size'] and hashlib.sha256(raw).hexdigest()==record['sha256'],f'ZIP hash failed: {member}')
                counts['zip_members']=len(names)
        except Exception as error:errors.append(f'ZIP inspection failed: {error}')
    return dict(ok=not errors,errors=errors,warnings=warnings,counts=counts,per_character=per_character,
                scope='file_structure_and_runtime_playback; visual_quality_reviewed_separately',
                unverified=['existing_game_project_no_source_provided','actual_browser_CSS_layout_and_mobile_viewport'])


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1])
    parser.add_argument('--zip',type=Path)
    parser.add_argument('--write-report',action='store_true')
    args=parser.parse_args();report=validate(args.root,args.zip)
    if args.write_report:(args.root/'qa/validation_report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(report,ensure_ascii=False,indent=2))
    raise SystemExit(0 if report['ok'] else 1)
