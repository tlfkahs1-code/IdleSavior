#!/usr/bin/env python3
"""Assemble individually drawn articulated poses; never synthesize poses by translation.

Character artwork comes from the reference-guided generated masters. Cropping,
alpha cleanup, common-scale alignment, texture VFX and atlases are deterministic.
"""
from __future__ import annotations

import argparse
import io
import json
import math
import os
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
CELL = 256
ANCHOR = (128, 232)
CATALOG = json.loads((ROOT / 'authoring/catalog.json').read_text(encoding='utf-8'))


def atomic_write(path, raw):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, suffix='.tmp', delete=False) as f:
        tmp = Path(f.name)
        f.write(raw)
        f.flush()
        os.fsync(f.fileno())
    tmp.replace(path)


def write_png(path, image):
    out = io.BytesIO()
    image.save(out, format='PNG', compress_level=9)
    raw = out.getvalue()
    with Image.open(io.BytesIO(raw)) as verify:
        verify.load()
    atomic_write(path, raw)


def clean_alpha(image, effects=False):
    raw = np.asarray(image.convert('RGBA')).copy()
    alpha = raw[:, :, 3]
    if effects:
        alpha[alpha < 10] = 0
    else:
        labels, total = ndimage.label(alpha >= 110)
        if total == 0:
            raise ValueError('No character pixels')
        sizes = np.bincount(labels.ravel())
        # Keep disconnected original halo rays, spirit and hanging crystals.
        support = np.isin(labels, np.flatnonzero(sizes >= 8)) & (labels != 0)
        support = ndimage.binary_dilation(support, iterations=3)
        alpha[~support] = 0
        alpha[alpha < 22] = 0
        alpha[alpha >= 245] = 255
    raw[alpha == 0, :3] = 0
    return Image.fromarray(raw)


def source_cells(path, columns, count):
    im = Image.open(path).convert('RGBA')
    rows = math.ceil(count / columns)
    for i in range(count):
        c, r = i % columns, i // columns
        yield im.crop((round(c*im.width/columns), round(r*im.height/rows),
                       round((c+1)*im.width/columns), round((r+1)*im.height/rows)))


def isolated_character_parts(path, columns, count):
    """Preserve weapons crossing a nominal cell; assign detached accessories by cell."""
    image = Image.open(path).convert('RGBA')
    raw = np.asarray(image)
    labels, total = ndimage.label(raw[:, :, 3] >= 130)
    sizes = np.bincount(labels.ravel())
    sizes[0] = 0
    rows = math.ceil(count / columns)
    cw, ch = image.width/columns, image.height/rows
    used, primary = set(), []
    for i in range(count):
        c, r = i % columns, i // columns
        region = labels[round(r*ch):round((r+1)*ch), round(c*cw):round((c+1)*cw)]
        weights = np.bincount(region.ravel(), minlength=total+1)
        weights[0] = 0
        for old in used:
            weights[old] = 0
        chosen = int(weights.argmax())
        if weights[chosen] < 1200:
            raise ValueError(f'Missing or connected adjacent pose: {path.name}/{i+1}')
        primary.append(chosen)
        used.add(chosen)
    centers = ndimage.center_of_mass(raw[:, :, 3], labels, list(range(1,total+1)))
    for i, chosen in enumerate(primary):
        c, r = i % columns, i // columns
        keep = [chosen]
        for label, (y,x) in enumerate(centers, 1):
            if label in used or sizes[label] < 8:
                continue
            if c*cw <= x < (c+1)*cw and r*ch <= y < (r+1)*ch:
                keep.append(label)
        support = ndimage.binary_dilation(np.isin(labels, keep), iterations=3)
        ys,xs = np.where(support)
        box = (int(xs.min()),int(ys.min()),int(xs.max())+1,int(ys.max())+1)
        if box[2]-box[0] > cw*1.4 or box[3]-box[1] > ch*1.4:
            raise ValueError(f'Adjacent drawings need source repair: {path.name}/{i+1}')
        piece = raw[box[1]:box[3],box[0]:box[2]].copy()
        piece[~support[box[1]:box[3],box[0]:box[2]]] = 0
        yield Image.fromarray(piece), (box[0]-c*cw,box[1]-r*ch), (cw,ch)


def contact_sheet(frames, columns, labels=None):
    rows = math.ceil(len(frames)/columns)
    w = frames[0].width
    gutter, head = (14, 24) if labels else (0,0)
    result = Image.new('RGBA', (columns*(w+gutter),rows*(w+gutter+head)), (23,28,42,255))
    draw = ImageDraw.Draw(result)
    for i,frame in enumerate(frames):
        x,y = i%columns*(w+gutter),i//columns*(w+gutter+head)
        result.alpha_composite(frame, (x,y+head))
        if labels:
            draw.text((x+8,y+5), str(labels[i]), fill=(222,210,186))
    return result


def game_frames(character, spec, alignment):
    cid,key = character['id'],spec['id']
    master = ROOT/f'authoring/generated/{cid}_{key}_master.png'
    parts = list(isolated_character_parts(master,spec['columns'],spec['count']))
    config = alignment.get(cid,{}).get(key,{})
    frames = []
    for i,(piece,origin,source_cell) in enumerate(parts):
        replacement = config.get('overrides',{}).get(str(i))
        if replacement:
            if 'source' in replacement:
                choices = list(isolated_character_parts(ROOT/replacement['source'],replacement['columns'],replacement['count']))
            else:
                other = next(s for s in character['animations'] if s['id']==replacement['animation'])
                choices = list(isolated_character_parts(ROOT/f'authoring/generated/{cid}_{other["id"]}_master.png',other['columns'],other['count']))
            piece,origin,source_cell = choices[replacement['frame']]
        piece = clean_alpha(piece)
        # Isotropic scaling, uniform for the entire clip. No per-pose bbox scaling.
        scale = config.get('scale',0.94)
        k = CELL/max(source_cell)*scale
        piece = piece.resize((max(1,round(piece.width*k)),max(1,round(piece.height*k))),Image.Resampling.LANCZOS)
        offsets = config.get('offsets',[[0,0]]*len(parts))[i]
        x = round((CELL-source_cell[0]*k)/2+origin[0]*k+config.get('dx',0)+offsets[0])
        bbox = piece.getchannel('A').getbbox()
        lifts = config.get('lifts',[0]*len(parts))
        y = round(ANCHOR[1]-bbox[3]-lifts[i]+config.get('dy',0)+offsets[1])
        result = Image.new('RGBA',(CELL,CELL))
        result.alpha_composite(piece,(x,y))
        result = clean_alpha(result)
        bounds = result.getchannel('A').getbbox()
        if not bounds or bounds[0]<2 or bounds[1]<2 or bounds[2]>254 or bounds[3]>254:
            raise ValueError(f'Clipped output; adjust alignment: {cid}/{key}/{i+1}: {bounds}')
        frames.append(result)
    return frames


def compose_effects(character, atlas, spec):
    """Animate authored VFX textures independently, using the character timeline."""
    n,key,cid = spec['count'],spec['id'],character['id']
    blank = lambda: Image.new('RGBA',(CELL,CELL))
    back,front = [blank() for _ in range(n)],[blank() for _ in range(n)]
    trigger = spec.get('trigger_frame',6)
    def place(canvas,index,center,width,opacity=1,angle=0,bottom=False):
        texture = atlas[index]
        box = texture.getchannel('A').getbbox()
        if not box or opacity<=0:
            return
        texture = texture.crop(box)
        size=(max(1,round(width)),max(1,round(texture.height*width/texture.width)))
        texture=texture.resize(size,Image.Resampling.LANCZOS)
        if angle:
            texture=texture.rotate(angle,resample=Image.Resampling.BICUBIC,expand=True)
        if texture.width>248 or texture.height>248:
            k=min(248/texture.width,248/texture.height)
            texture=texture.resize((round(texture.width*k),round(texture.height*k)),Image.Resampling.LANCZOS)
        texture.putalpha(texture.getchannel('A').point(lambda a:round(a*opacity)))
        x=round(center[0]-texture.width/2)
        y=round(center[1]-texture.height*(1 if bottom else .5))
        x=max(3,min(CELL-texture.width-3,x))
        y=max(3,min(CELL-texture.height-3,y))
        canvas.alpha_composite(texture,(x,y))
    for i in range(n):
        if i<=trigger:
            energy=.12+.88*(i/max(1,trigger))**1.4
        else:
            energy=max(0,1-(i-trigger)/(n-1-trigger))
        if i==n-1:
            energy=0
        if cid=='paladin':
            if key in ('attack','holy_strike'):
                if key=='holy_strike':
                    place(back[i],3,(128,246),185,energy*.6,bottom=True)
                if 4<=i<=8:
                    place(front[i],0,(62,166),104,energy*.85,-12*(i-6))
                    if i in (6,7):place(front[i],1,(36,194),48,.9)
            elif key=='light_judgment':
                place(back[i],3,(128,246),186,energy*.7,bottom=True)
                if 6<=i<=8:
                    place(back[i],5,(55,135),96,energy)
                    place(front[i],1,(58,210),55,energy*.8)
            elif key=='holy_shield':
                place(back[i],2,(137,148),212,energy*.8)
                place(back[i],3,(128,246),187,energy*.65,bottom=True)
                place(front[i],7,(179,174),69,energy*.45)
            elif key=='sacred_heal':
                place(back[i],3,(128,246),186,energy*.8,bottom=True)
                place(back[i],4,(132,164),156,energy*.75)
                place(front[i],6,(131,215),113,energy*.45)
            elif key=='heaven_judgment':
                place(back[i],3,(128,247),211,energy*.9,bottom=True)
                if i>=7:
                    place(back[i],5,(54,132),112,energy)
                if 9<=i<=12:
                    place(front[i],0,(63,177),118,energy*.9,-25*(i-10))
                    place(front[i],1,(42,214),65,energy)
        else:
            if key in ('attack','soul_arrow'):
                place(back[i],4,(70,98),64,energy*.4,i*13)
                if 6<=i<=9:
                    # Launch beyond the extended palm; leave the face silhouette clear.
                    place(front[i],0,(228+(i-6)*4,148),46,energy*.9)
            elif key=='hex_burst':
                place(back[i],3,(128,246),185,energy*.75,bottom=True)
                if 5<=i<=8:
                    place(front[i],1,(219,190),69,energy*.85,(i-6)*18)
            elif key=='soul_barrier':
                place(back[i],2,(130,148),213,energy*.8)
                place(back[i],3,(128,247),190,energy*.7,bottom=True)
                place(front[i],7,(191,193),57,energy*.5)
            elif key=='spirit_summon':
                place(back[i],3,(128,247),196,energy*.85,bottom=True)
                if i>=3:
                    place(back[i],5,(201,164),73,energy*.85)
                    place(front[i],6,(184,221),73,energy*.45)
            elif key=='abyss_ritual':
                place(back[i],3,(128,247),218,energy*.9,bottom=True)
                place(back[i],4,(143,159),190,energy*.7,i*14)
                if 9<=i<=12:
                    place(front[i],1,(216,194),72,energy*.9,(i-10)*23)
                    place(back[i],5,(208,151),76,energy*.85)
        back[i]=clean_alpha(back[i],effects=True)
        front[i]=clean_alpha(front[i],effects=True)
    return back,front


def save_gif(path,frames,durations,loop):
    rgb=[]
    for frame in frames:
        bg=Image.new('RGBA',(320,320),(24,29,43,255))
        bg.alpha_composite(frame.resize((320,320),Image.Resampling.LANCZOS))
        rgb.append(bg.convert('RGB'))
    options=dict(duration=[round(d/10)*10 for d in durations],disposal=2,optimize=False)
    if loop:options['loop']=0
    output=io.BytesIO()
    rgb[0].save(output,format='GIF',save_all=True,append_images=rgb[1:],**options)
    raw=output.getvalue()
    if not raw.startswith((b'GIF87a',b'GIF89a')):raise ValueError('Invalid GIF')
    atomic_write(path,raw)


def build(only=None,partial=False):
    alignment_file=ROOT/'authoring/alignment.json'
    alignment=json.loads(alignment_file.read_text()) if alignment_file.exists() else {}
    overview=[]
    for character in CATALOG['characters']:
        cid,folder=character['id'],character['folder']
        if only and only!=cid:continue
        effect_path=ROOT/f'authoring/generated/{cid}_effect_atlas_master.png'
        atlas=[clean_alpha(im,effects=True) for im in source_cells(effect_path,4,8)] if effect_path.exists() else None
        if atlas:
            for i,im in enumerate(atlas):write_png(ROOT/f'{folder}/effects/source/{i+1:02}.png',im)
        data=dict(schema_version='1.0.0',character_id=cid,display_name=character['name'],facing=character['facing'],
                  frame_size=[CELL,CELL],anchor_px=list(ANCHOR),event_index_base=0,frame_filename_index_base=1,
                  project_integration='standalone_adapter_no_existing_project_source',animations={})
        totals=0
        for spec in character['animations']:
            key,n,cols=spec['id'],spec['count'],spec['columns']
            if partial and not (ROOT/f'authoring/generated/{cid}_{key}_master.png').exists():continue
            frames=game_frames(character,spec,alignment)
            rows=math.ceil(n/cols)
            skill_dir='skills/' if spec['skill'] else ''
            entries=[]
            sheet=Image.new('RGBA',(cols*CELL,rows*CELL))
            for i,frame in enumerate(frames):
                relative=f'{folder}/frames/{skill_dir}{key}/{i+1:02}.png'
                write_png(ROOT/relative,frame)
                entries.append(dict(index=i,file=relative,rect=[i%cols*CELL,i//cols*CELL,CELL,CELL]))
                sheet.alpha_composite(frame,(i%cols*CELL,i//cols*CELL))
            sheet_path=f'{folder}/spritesheets/{key}.png'
            write_png(ROOT/sheet_path,sheet)
            clip=dict(name=spec['name'],frame_count=n,columns=cols,rows=rows,sheet=sheet_path,frames=entries,
                      durations_ms=spec['durations_ms'],loop=spec['loop'],end_behavior=spec['end'],
                      next_animation=None if spec['end']=='hold' else 'idle',events=spec['events'],effects={})
            if spec['skill']:clip['skill_id']=key
            if 'stride_px' in spec:
                cycle=sum(spec['durations_ms'])
                clip['locomotion']=dict(cycle_ms=cycle,stride_px=spec['stride_px'],
                  nominal_speed_px_s=spec['stride_px']*1000/cycle,foot_contacts=spec['foot_contacts'],
                  calibration='initial_profile_tune_to_project_world_scale')
            combined=frames
            if atlas and (spec['skill'] or key=='attack'):
                back,front=compose_effects(character,atlas,spec)
                for layer,fxframes in [('back',back),('front',front)]:
                    fx_sheet=Image.new('RGBA',sheet.size)
                    paths=[]
                    for i,fx in enumerate(fxframes):
                        rel=f'{folder}/effects/{key}/{layer}/{i+1:02}.png'
                        paths.append(rel);write_png(ROOT/rel,fx)
                        fx_sheet.alpha_composite(fx,(i%cols*CELL,i//cols*CELL))
                    rel=f'{folder}/effects/{key}/{layer}_sheet.png'
                    write_png(ROOT/rel,fx_sheet)
                    clip['effects'][layer]=dict(sheet=rel,frames=paths,frame_size=[CELL,CELL],columns=cols,
                        anchor_px=list(ANCHOR),scale=1,synchronized_to='character_frame',blend='source-over')
                combined=[]
                for i,frame in enumerate(frames):
                    merged=back[i].copy();merged.alpha_composite(frame);merged.alpha_composite(front[i]);combined.append(merged)
            gif=f'preview/{cid}_previews/{key}.gif'
            save_gif(ROOT/gif,combined,spec['durations_ms'],spec['loop'])
            clip['preview']=gif
            data['animations'][key]=clip
            totals+=n
            write_png(ROOT/f'qa/{cid}_{key}_contact.png',contact_sheet(frames,cols,[f'{cid} {key} {i+1:02}' for i in range(n)]))
            overview.append(combined[min(n-1,spec.get('trigger_frame',3))])
        atomic_write(ROOT/f'animation_data/{cid}.json',json.dumps(data,ensure_ascii=False,indent=2).encode())
        print(json.dumps(dict(character=cid,animations=len(data['animations']),frames=totals)))
    if overview:write_png(ROOT/'preview/overview.png',contact_sheet(overview,4))
    prompts=[]
    for file in sorted((ROOT/'authoring/generated').glob('*_prompt.json')):
        prompts.append(json.loads(file.read_text()))
    atomic_write(ROOT/'authoring/prompts.json',json.dumps(prompts,ensure_ascii=False,indent=2).encode())


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--character',choices=['paladin','shaman'])
    parser.add_argument('--partial',action='store_true')
    args=parser.parse_args()
    build(args.character,args.partial)
