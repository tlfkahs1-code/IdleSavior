"""Losslessly pack supplied 384px saints. Never execute supplier scripts or edit saves."""
import argparse, hashlib, json, shutil
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/saints-complete-v1'
TARGET_HEIGHT = 141.474  # same idle visible height as the existing fighter profile

def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

def pack(name, clips, base):
    entries = []
    for clip in clips:
        for index, path in enumerate(clip['master_pngs']):
            im = Image.open(base / path).convert('RGBA')
            assert im.size == (384, 384)
            box = im.getbbox()
            assert box
            entries.append((clip, index, im.crop(box), box))
    pages, records = [], {}
    # Shelves preserve native pixels; two transparent pixels separate frames.
    # Larger frames first gives denser packing, reducing GPU memory without scaling.
    for clip, index, im, box in sorted(entries, key=lambda e: (-e[2].height, -e[2].width)):
        w, h = im.size
        placed = None
        for page in pages:
            for shelf in page['shelves']:
                if h + 4 <= shelf['h'] and shelf['x'] + w + 4 <= 2048:
                    placed = (page, shelf); break
            if placed: break
            if page['used'] + h + 4 <= 2048:
                shelf = {'x': 0, 'y': page['used'], 'h': h + 4}
                page['shelves'].append(shelf); page['used'] += h + 4
                placed = (page, shelf); break
        if not placed:
            shelf = {'x': 0, 'y': 0, 'h': h + 4}
            page = {'shelves': [shelf], 'used': h + 4, 'items': [], 'index': len(pages)}
            pages.append(page); placed = (page, shelf)
        page, shelf = placed
        x, y = shelf['x'] + 2, shelf['y'] + 2; shelf['x'] += w + 4
        key = f"{name}/{clip['id']}/{index:02d}"
        texture = f'saints-complete-{name}-{page["index"]}'
        record = {'texture': texture, 'frame': key, 'duration': clip['frame_duration_ms'],
                  'rect': [x, y, w, h], 'sourceRect': [box[0], box[1], w, h],
                  'sourceSize': [384, 384], 'origin': [0.5, 0.90625], 'scale': 1,
                  'sourceFacing': 'right', 'authoredFlip': False}
        records[(clip['id'], index)] = record; page['items'].append((key, im, record))
    atlases = []
    for page in pages:
        width = max(item[2]['rect'][0] + item[1].width + 2 for item in page['items'])
        height = page['used']; canvas = Image.new('RGBA', (width, height))
        frames = {}
        for key, im, record in page['items']:
            x, y, w, h = record['rect']; left, top, _, _ = record['sourceRect']
            canvas.paste(im, (x, y))
            frames[key] = {'frame': {'x': x, 'y': y, 'w': w, 'h': h}, 'rotated': False,
                           'trimmed': True, 'spriteSourceSize': {'x': left, 'y': top, 'w': w, 'h': h},
                           'sourceSize': {'w': 384, 'h': 384}, 'pivot': {'x': .5, 'y': .90625}}
        stem = f'{name}-{page["index"]}'
        canvas.save(OUT / f'{stem}.png', optimize=True)
        write_json(OUT / f'{stem}.json', {'frames': frames, 'meta': {'image': f'{stem}.png',
                    'size': {'w': width, 'h': height}, 'scale': '1', 'format': 'RGBA8888'}})
        atlases.append({'texture': f'saints-complete-{name}-{page["index"]}',
                        'png': f'assets/saints-complete-v1/{stem}.png',
                        'atlas': f'assets/saints-complete-v1/{stem}.json', 'frames': frames,
                        'size': [width, height]})
    return atlases, {clip['id']: [records[(clip['id'], i)] for i in range(clip['frame_count'])] for clip in clips}

def main():
    parser = argparse.ArgumentParser(); parser.add_argument('source', type=Path)
    base = parser.parse_args().source.resolve(); OUT.mkdir(parents=True, exist_ok=True)
    spec = json.loads((base / 'source/spec.json').read_text(encoding='utf-8'))
    manifest = {'version': 'saints-complete-v1-20261018', 'sourceCanvas': [384,384],
                'pivot': [192,348], 'atlases': [], 'variants': {}, 'effects': {}}
    for entry in spec['variants']:
        name = entry['id']; clips = [json.loads((base / f'data/{name}/{s["id"]}.animation.json').read_text(encoding='utf-8')) for s in spec['states']]
        atlases, actions = pack(name, clips, base); manifest['atlases'].extend(atlases)
        idle = Image.open(base / clips[0]['master_pngs'][0]).convert('RGBA')
        bounds = idle.getchannel('A').point(lambda a: 255 if a > 32 else 0).getbbox()
        l,t,r,b = bounds; scale = TARGET_HEIGHT / (b-t)
        variant = {'key': f'saints-complete:{name}', 'job': 'fallen' if name.startswith('fallen') else 'saint',
                   'tiers': entry['tiers'], 'texture': actions['idle'][0]['texture'], 'actions': actions,
                   'clips': {c['id']: {'loop':c['loop'],'holdLast':c['hold_last'],'duration':c['duration_ms']} for c in clips},
                   'displayScale': scale, 'sourceVisibleHeight': b-t, 'nameplateHeight': (348-t)*scale+14,
                   'idleBounds': {'left':(l-192)*scale,'top':(t-348)*scale,'right':(r-192)*scale,
                                  'bottom':(b-348)*scale,'width':(r-l)*scale,'height':TARGET_HEIGHT},
                   'portrait': f'assets/saints-complete-v1/{name}-idle.png'}
        manifest['variants'][name] = variant
        shutil.copyfile(base / clips[0]['master_pngs'][0], OUT / f'{name}-idle.png')
    for name in ['holy_ultimate', 'fallen_ultimate']:
        clip=json.loads((base/f'fx/data/{name}.animation.json').read_text(encoding='utf-8'))
        atlases, actions=pack(name,[clip],base);manifest['atlases'].extend(atlases)
        manifest['effects'][name]=actions[clip['id']]
    write_json(OUT/'runtime.json',manifest)
    (ROOT/'saints-complete-assets.js').write_text('/* Generated from supplied native 384px frames. No resampling. */\n(function(root){root.SaintsCompleteAssets='+json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+';if(typeof module!=="undefined")module.exports=root.SaintsCompleteAssets;})(globalThis);\n',encoding='utf-8')
    print(json.dumps({'atlases':len(manifest['atlases']), 'variants':len(manifest['variants']),
           'bodyFrames':sum(len(a) for v in manifest['variants'].values() for a in v['actions'].values()),
           'textureMiB':round(sum(a['size'][0]*a['size'][1]*4 for a in manifest['atlases'])/1048576,2)},ensure_ascii=False))

if __name__=='__main__':main()
