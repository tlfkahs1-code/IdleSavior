"""Read user archives as data; preserve native sheets and derive Phaser atlas metadata."""
from pathlib import Path
from io import BytesIO
import hashlib
import json
import zipfile
from PIL import Image, ImageChops

GAME = Path(__file__).resolve().parents[2]
BASE = GAME / 'assets/sd-character-pack'
PACKS = [('Priest', 'priest'), ('SwordSaint', 'swordsaint')]
configs = {}
reports = {}
for archive_name, pack in PACKS:
    archive = Path('C:/Users/tlfka/Downloads') / f'{archive_name}_SD_Animation_Pack.zip'
    prefix = f'{archive_name}_SD_Animation_Pack/'
    target = BASE / pack
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None, f'CRC failed: {archive}'
        source = json.loads(z.read(prefix + f'animation_data/{pack}.json'))
        assert len(source['animations']) == 24
        assert sum(c['frameCount'] for c in source['animations']) == 268
        assert source['frameSize'] == {'width': 256, 'height': 256}
        assert source['origin'] == {'x': 110, 'y': 232}
        docs = ['README.md', f'animation_data/{pack}.json', 'integration/integration_guide.md',
                'qa/asset-validation.json', 'qa/runtime-test-report.json', 'qa/render-test-report.json',
                'qa/visual-review.md', 'qa/zip-verification.json']
        for name in docs:
            if prefix + name not in z.namelist():
                continue
            dest = target / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(z.read(prefix + name))
        runtime = {k:v for k,v in source.items() if k != 'animations'}
        runtime['animations'] = {}
        runtime['baseUrl'] = f'assets/sd-character-pack/{pack}/'
        report = {'archive': archive.name, 'archiveSha256': hashlib.sha256(archive.read_bytes()).hexdigest(),
                  'archiveMembers': len(z.infolist()), 'crc': 'all members verified',
                  'motions': 24, 'characterFrames': 268, 'sheets': [], 'matchingSourceFrameCells': 0,
                  'bodyEdgeContactFrames': []}
        idle_height = None
        for clip in source['animations']:
            assert len(clip['durationsMs']) == clip['frameCount'] and all(t > 0 for t in clip['durationsMs'])
            assert clip['origin'] == source['origin']
            c = {k:v for k,v in clip.items() if k != 'frames'}
            c['texture'] = f'sd-{pack}-{clip["id"]}'
            c['sheet'] = runtime['baseUrl'] + clip['sheet']
            c['effects'] = {}
            assets = [('body', clip)] + list(clip.get('effects', {}).items())
            for layer, sheet_data in assets:
                blob = z.read(prefix + sheet_data['sheet'])
                dest = target / sheet_data['sheet']
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(blob)
                im = Image.open(BytesIO(blob)); im.load()
                assert im.mode == 'RGBA', (pack, clip['id'], layer, im.mode)
                cols, rows = sheet_data['grid']['columns'], sheet_data['grid']['rows']
                assert im.size == (cols * 256, rows * 256)
                alpha = im.getchannel('A')
                assert alpha.getextrema()[0] == 0, (pack, clip['id'], layer, 'no transparent pixel')
                texture = c['texture'] + ('' if layer == 'body' else '-' + layer)
                atlas = {'frames': {}, 'meta': {'app': 'IdleSavior source-preserving SD adapter',
                          'version': '1', 'image': dest.name, 'format': 'RGBA8888',
                          'size': {'w': im.width, 'h': im.height}, 'scale': '1'}}
                for i in range(clip['frameCount']):
                    x, y = (i % cols) * 256, (i // cols) * 256
                    cell = im.crop((x, y, x+256, y+256))
                    original = Image.open(BytesIO(z.read(prefix + sheet_data['frames'][i]))).convert('RGBA')
                    assert ImageChops.difference(cell, original).getbbox(alpha_only=False) is None, (pack, clip['id'], layer, i)
                    report['matchingSourceFrameCells'] += 1
                    bounds = cell.getchannel('A').getbbox()
                    if layer == 'body':
                        assert bounds is not None, (pack, clip['id'], i)
                        if bounds[0] == 0 or bounds[1] == 0 or bounds[2] == 256 or bounds[3] == 256:
                            report['bodyEdgeContactFrames'].append({'clip': clip['id'], 'frame': i, 'bounds': list(bounds)})
                        if clip['id'] == 'idle' and i == 0:
                            idle_height = bounds[3] - bounds[1]
                            runtime['idleBounds'] = list(bounds)
                    atlas['frames'][str(i)] = {'frame': {'x': x, 'y': y, 'w': 256, 'h': 256},
                          'rotated': False, 'trimmed': False, 'spriteSourceSize': {'x':0,'y':0,'w':256,'h':256},
                          'sourceSize': {'w':256,'h':256}, 'pivot': {'x':110/256,'y':232/256}}
                atlas_dest = target / 'atlases' / (texture + '.json')
                atlas_dest.parent.mkdir(parents=True, exist_ok=True)
                atlas_dest.write_text(json.dumps(atlas, separators=(',', ':')), encoding='utf-8')
                report['sheets'].append({'clip': clip['id'], 'layer': layer, 'sheet': sheet_data['sheet'],
                          'sha256': hashlib.sha256(blob).hexdigest(), 'size': list(im.size),
                          'mode': im.mode, 'alphaRange': list(alpha.getextrema())})
                if layer != 'body':
                    c['effects'][layer] = {k:v for k,v in sheet_data.items() if k != 'frames'}
                    c['effects'][layer]['texture'] = texture
                    c['effects'][layer]['sheet'] = runtime['baseUrl'] + sheet_data['sheet']
            runtime['animations'][clip['id']] = c
        runtime['scale'] = 141.474 / idle_height
        runtime['idleVisibleHeight'] = 141.474
        runtime['nameplateHeight'] = (232-runtime['idleBounds'][1]) * runtime['scale'] + 12
        configs[pack] = runtime
        reports[pack] = report
        (target / 'qa/integration-validation.json').write_text(json.dumps(report, indent=2), encoding='utf-8')

data_js = """/* Runtime metadata only. Native sheets/source JSON are preserved under assets/sd-character-pack. */
(function(root){
'use strict';
const configs=__CONFIGS__;
let classMap={priest_sd:'priest',sword_saint:'swordsaint'};
const jobOf=value=>typeof value==='string'?value:value?.job;
function packOf(value){const job=jobOf(value);if(job?.startsWith('sd:'))return Object.hasOwn(configs,job.slice(3))?job.slice(3):null;return Object.hasOwn(classMap,job)?classMap[job]:null;}
function configureClassMap(mapping,{replace=false}={}){if(!mapping||typeof mapping!=='object')throw new TypeError('Class mapping must be an object.');const next=replace?{}:{...classMap};for(const [job,pack]of Object.entries(mapping)){if(pack===null){delete next[job];continue;}if(!Object.hasOwn(configs,pack))throw new RangeError('Unknown SD pack: '+pack);next[job]=pack;}classMap=next;return {...classMap};}
const api={configs,jobOf,packOf,owns:value=>!!packOf(value),classKey:value=>{const pack=packOf(value);return pack?'sd:'+pack:null;},config:value=>configs[packOf(value)]||null,clips:value=>configs[packOf(value)]?.animations||null,configureClassMap,get classMap(){return {...classMap};}};
root.SDCharacterData=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
""".replace('__CONFIGS__', json.dumps(configs, ensure_ascii=False, separators=(',', ':')))
(GAME / 'sd-character-data.js').write_text(data_js, encoding='utf-8')
print(json.dumps({p:{'sheets':len(r['sheets']),'cellsMatched':r['matchingSourceFrameCells'],
                       'edgeFrames':len(r['bodyEdgeContactFrames']),'scale':configs[p]['scale']} for p,r in reports.items()}))
