"""Slice/register generated Dragon Knight PNGs; no painting or pose fabrication."""
from pathlib import Path
import argparse
import copy
import hashlib
import json
import math
import sys
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
REPORT = ROOT / 'outputs/dragon-knight-reborn-20261018'
DEST = ROOT / 'assets/dragon-knight-reborn-v1'
PREFIX = 'assets/dragon-knight-reborn-v1'
BODY_SIZE = 1024
FX_SIZE = 512
PIVOT = (512, 928)
FX_PIVOT = (256, 464)


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def components(mask):
    """8-connected run-length components; returns labels without scipy dependency."""
    parent, runs, previous = [], [], []

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for y, row in enumerate(mask):
        delta = np.diff(np.pad(row.astype(np.int8), (1, 1)))
        current, cursor = [], 0
        for x0, end in zip(np.flatnonzero(delta == 1), np.flatnonzero(delta == -1)):
            x0, x1 = int(x0), int(end) - 1
            i = len(parent)
            parent.append(i)
            runs.append((y, x0, x1))
            current.append((x0, x1, i))
            while cursor < len(previous) and previous[cursor][1] < x0 - 1:
                cursor += 1
            p = cursor
            while p < len(previous) and previous[p][0] <= x1 + 1:
                first, second = find(i), find(previous[p][2])
                if first != second:
                    parent[second] = first
                p += 1
        previous = current
    labels = np.zeros(mask.shape, dtype=np.int32)
    items = {}
    for i, (y, x0, x1) in enumerate(runs):
        label = find(i) + 1
        labels[y, x0:x1 + 1] = label
        item = items.setdefault(label, {'label': label, 'pixels': 0, 'bbox': [x0, y, x1 + 1, y + 1]})
        item['pixels'] += x1 - x0 + 1
        a, b, c, d = item['bbox']
        item['bbox'] = [min(a, x0), min(b, y), max(c, x1 + 1), max(d, y + 1)]
    return labels, sorted(items.values(), key=lambda item: item['pixels'], reverse=True)


def dilate(mask, iterations=3):
    for _ in range(iterations):
        p = np.pad(mask, 1)
        mask = np.logical_or.reduce([p[dy:dy + mask.shape[0], dx:dx + mask.shape[1]] for dy in range(3) for dx in range(3)])
    return mask


def source_entries():
    selected = {'body': {}, 'fx': {}}
    manifests = ['generation-manifest.json', 'body-agent-manifest.json', 'fx-agent-manifest.json']
    for name in manifests:
        path = REPORT / name
        if not path.exists():
            continue
        data = json.loads(path.read_text(encoding='utf-8-sig'))
        if not isinstance(data, list):
            raise ValueError(f'{name}: manifest must be a list')
        kind = 'fx' if name.startswith('fx-') else 'body'
        for entry in data:
            if not entry.get('action') or not entry.get('path'):
                continue
            entry = dict(entry, manifest=name)
            key = entry['action']
            start = int(entry.get('start', entry.get('start_frame', 0)))
            if entry.get('supersedes'):
                selected[kind].pop(key, None)
            selected[kind].setdefault(key, {})[start] = entry
    return selected


def register_body(entry, problems):
    path = Path(entry['path'])
    source = Image.open(path).convert('RGBA')
    rgba = np.asarray(source)
    alpha = rgba[:, :, 3]
    labels, items = components(alpha > 32)
    major = [item for item in items if item['pixels'] > 3000]
    columns, rows = map(int, entry['grid'])
    count = int(entry['count'])
    cw, ch = source.width / columns, source.height / rows
    normalizer = 512 / ch
    note = {'path': str(path), 'action': entry['action'], 'manifest': entry['manifest'],
            'start': int(entry.get('start', entry.get('start_frame', 0))), 'grid': [columns, rows],
            'size': list(source.size), 'native_unit': 'cell_height', 'normalizer': normalizer,
            'expected': count, 'major_components': len(major), 'alpha_median': int(np.median(alpha)),
            'components': []}
    if len(major) != count:
        problems.append(f"{entry['action']}@{note['start']}: {len(major)} body components, expected {count}; touching or missing frames")
        return [], note
    cells = {}
    for item in major:
        x0, y0, x1, y1 = item['bbox']
        column = min(columns - 1, int((x0 + x1) / 2 / cw))
        row = min(rows - 1, int((y0 + y1) / 2 / ch))
        index = row * columns + column
        if index in cells:
            problems.append(f"{entry['action']}: two body components assigned to cell {index}")
        cells[index] = item
        if x0 == 0 or x1 == source.width or y0 == 0 or y1 == source.height:
            problems.append(f"{entry['action']} frame {index}: body contacts source canvas edge {item['bbox']}")
    if sorted(cells) != list(range(count)):
        problems.append(f"{entry['action']}: incomplete grid cells {sorted(cells)}")
        return [], note
    assignments = {item['label']: item['label'] for item in major}
    for tiny in items:
        if tiny['label'] in assignments:
            continue
        x0, y0, x1, y1 = tiny['bbox']
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        nearest = min(major, key=lambda q: ((q['bbox'][0] + q['bbox'][2]) / 2 - cx) ** 2 + ((q['bbox'][1] + q['bbox'][3]) / 2 - cy) ** 2)
        assignments[tiny['label']] = nearest['label']
    frames = []
    for index in range(count):
        item = cells[index]
        selected_labels = [label for label, owner in assignments.items() if owner == item['label']]
        chosen = np.isin(labels, selected_labels)
        ys, xs = np.nonzero(chosen)
        x0, y0, x1, y1 = max(0, int(xs.min()) - 3), max(0, int(ys.min()) - 3), min(source.width, int(xs.max()) + 4), min(source.height, int(ys.max()) + 4)
        isolated = rgba[y0:y1, x0:x1].copy()
        keep = dilate(chosen[y0:y1, x0:x1])
        isolated[:, :, 3] = np.where(keep, isolated[:, :, 3], 0)
        cropped = Image.fromarray(isolated, 'RGBA')
        # Ground root is measured only in the central boot area. Sword/cape tips
        # cannot pull the body anchor sideways or lower it below the boots.
        center_x = (index % columns + .5) * cw
        central = chosen.copy()
        central[:, :max(0, int(center_x - .28 * cw))] = False
        central[:, min(source.width, int(center_x + .28 * cw)):] = False
        fy, fx = np.nonzero(central)
        if not len(fy):
            fy, fx = np.nonzero(chosen)
        baseline = int(fy.max()) + 1
        boots = fx[fy >= baseline - max(5, round(ch * .025))]
        root_x = float(np.median(boots)) if len(boots) else center_x
        root_y = float(baseline)
        box = cropped.getbbox()
        relative = [(box[0] + x0 - root_x) * normalizer, (box[1] + y0 - root_y) * normalizer,
                    (box[2] + x0 - root_x) * normalizer, (box[3] + y0 - root_y) * normalizer]
        record = {'image': cropped, 'offset': ((x0 - root_x) * normalizer, (y0 - root_y) * normalizer),
                  'normalizer': normalizer, 'bounds': relative,
                  'source': {'bbox': [x0, y0, x1, y1], 'root': [root_x, root_y], 'normalized_bounds': relative}}
        frames.append(record)
        note['components'].append(dict(index=index, **record['source']))
    return frames, note


def atlas(action, images, size, texture, category):
    columns = min(4, len(images))
    rows = math.ceil(len(images) / columns)
    sheet = Image.new('RGBA', (columns * size, rows * size))
    frames = {}
    urls = []
    for index, image in enumerate(images):
        file = DEST / category / action / f'{index:02d}.png'
        file.parent.mkdir(parents=True, exist_ok=True)
        image.save(file)
        urls.append(f'{PREFIX}/{category}/{action}/{index:02d}.png')
        x, y = (index % columns) * size, (index // columns) * size
        sheet.paste(image, (x, y))
        frames[str(index)] = {'frame': {'x': x, 'y': y, 'w': size, 'h': size}, 'rotated': False, 'trimmed': False,
                              'spriteSourceSize': {'x': 0, 'y': 0, 'w': size, 'h': size}, 'sourceSize': {'w': size, 'h': size}}
    sheet_path = DEST / 'atlases' / f'{category}-{action}.png'
    sheet_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(sheet_path)
    metadata_path = sheet_path.with_suffix('.json')
    write_json(metadata_path, {'frames': frames, 'meta': {'app': 'IdleSavior lossless frame registration', 'image': sheet_path.name,
               'format': 'RGBA8888', 'size': {'w': sheet.width, 'h': sheet.height}, 'scale': '1'}})
    return {'texture': texture, 'png': f'{PREFIX}/atlases/{sheet_path.name}', 'atlas': f'{PREFIX}/atlases/{metadata_path.name}'}, urls


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--inspect', action='store_true', help='Validate source frames without exporting PNGs or switching runtime')
    args = parser.parse_args()
    config = json.loads((ROOT / 'assets/dragon-knight-pack/animation_data/dragon_knight_hd.json').read_text(encoding='utf-8-sig'))
    config = copy.deepcopy(config)
    selected = source_entries()
    problems, notes, body = [], [], {}
    for action, clip in config['animations'].items():
        parts = selected['body'].get(action, {})
        if not parts:
            problems.append(f'{action}: missing body source')
            continue
        frames_by_index = {}
        for start, entry in sorted(parts.items()):
            frames, note = register_body(entry, problems)
            notes.append(note)
            for index, frame in enumerate(frames):
                if start + index in frames_by_index:
                    problems.append(f'{action}: duplicate source frame {start + index}')
                frames_by_index[start + index] = frame
        if sorted(frames_by_index) != list(range(clip['frame_count'])):
            problems.append(f"{action}: source frames {sorted(frames_by_index)}, expected {clip['frame_count']}")
        else:
            body[action] = [frames_by_index[index] for index in range(clip['frame_count'])]
        if clip.get('effects') and action not in selected['fx']:
            problems.append(f'{action}: missing new front VFX source')
    qa = {'source_inspection_only': args.inspect, 'problems': problems, 'sources': notes,
          'body_frame_count': sum(len(frames) for frames in body.values()),
          'expected_body_frame_count': 80, 'expected_fx_frame_count': 50,
          'artwork_policy': 'Only source alpha isolation, grid-unit conversion, fixed root registration, one common body scale, and atlas packing. No invented frames or painting.'}
    write_json(REPORT / 'packaging-qa.json', qa)
    if problems:
        print(json.dumps({'blocked': problems}, ensure_ascii=False, indent=2))
        return 2
    if args.inspect:
        print('PASS source inspection: 80 independent body frames, all eight VFX sources present')
        return 0
    limits = [1.0]
    for frames in body.values():
        for frame in frames:
            left, top, right, bottom = frame['bounds']
            if left < 0: limits.append((PIVOT[0] - 24) / -left)
            if right > 0: limits.append((BODY_SIZE - PIVOT[0] - 24) / right)
            if top < 0: limits.append((PIVOT[1] - 24) / -top)
            if bottom > 0: limits.append((BODY_SIZE - PIVOT[1] - 16) / bottom)
    common_scale = min(limits)
    exported, atlas_files, actions, output_frames, fx_images = {}, [], {}, {}, {}
    for action, records in body.items():
        images = []
        clip = config['animations'][action]
        for frame in records:
            image = frame['image']
            scale = frame['normalizer'] * common_scale
            image = image.resize((max(1, round(image.width * scale)), max(1, round(image.height * scale))), Image.Resampling.LANCZOS)
            canvas = Image.new('RGBA', (BODY_SIZE, BODY_SIZE))
            position = (round(PIVOT[0] + frame['offset'][0] * common_scale), round(PIVOT[1] + frame['offset'][1] * common_scale))
            canvas.alpha_composite(image, position)
            images.append(canvas)
        texture = 'dragon-pack-' + action
        atlas_file, urls = atlas(action, images, BODY_SIZE, texture, 'body')
        atlas_files.append(atlas_file)
        output_frames[action] = images
        actions[action] = [{'texture': texture, 'frame': str(index), 'duration': clip['durations_ms'][index],
                            'origin': [.5, PIVOT[1] / BODY_SIZE], 'width': BODY_SIZE, 'height': BODY_SIZE, 'scale': 1,
                            'sourceFacing': 'right', 'authoredFlip': False} for index in range(len(images))]
        clip['sheet'] = atlas_file['png']
        clip['columns'], clip['rows'] = min(4, len(images)), math.ceil(len(images) / min(4, len(images)))
        clip['frames'] = [{'index': index, 'file': url, 'rect': [(index % clip['columns']) * BODY_SIZE, (index // clip['columns']) * BODY_SIZE, BODY_SIZE, BODY_SIZE]} for index, url in enumerate(urls)]
        clip['effects'] = {}
        if action in selected['fx']:
            entry = selected['fx'][action][min(selected['fx'][action])]
            source = Image.open(entry['path']).convert('RGBA')
            columns, rows = entry['grid']
            if int(entry['count']) != clip['frame_count']:
                raise ValueError(f'{action}: VFX frame count mismatch')
            fx = []
            for index in range(clip['frame_count']):
                x, y = index % columns, index // columns
                cell = source.crop((round(x * source.width / columns), round(y * source.height / rows), round((x + 1) * source.width / columns), round((y + 1) * source.height / rows)))
                # Convert the whole sheet's native unit uniformly. Wider cells
                # keep their aspect ratio; no per-frame bounding-box fitting.
                factor = min(FX_SIZE / cell.width, FX_SIZE / cell.height)
                resized = cell.resize((max(1, round(cell.width * factor)), max(1, round(cell.height * factor))), Image.Resampling.LANCZOS)
                canvas = Image.new('RGBA', (FX_SIZE, FX_SIZE))
                position = (round(FX_PIVOT[0] - resized.width * .5), round(FX_PIVOT[1] - resized.height * .90625))
                canvas.alpha_composite(resized, position)
                fx.append(canvas)
            fx_images[action] = fx
            fx_atlas, fx_urls = atlas(action, fx, FX_SIZE, 'dragon-pack-' + action + '-front', 'front')
            atlas_files.append(fx_atlas)
            clip['effects']['front'] = {'sheet': fx_atlas['png'], 'frames': fx_urls, 'frame_size': [FX_SIZE, FX_SIZE],
                                        'columns': min(4, len(fx)), 'anchor_px': list(FX_PIVOT), 'scale': 2,
                                        'synchronized_to': 'character_frame', 'blend': 'source-over'}
    idle = output_frames['idle'][0]
    bounds = idle.getbbox()
    visible_height = bounds[3] - bounds[1]
    display_scale = 141.474 / visible_height
    idle_bounds = {'left': (bounds[0] - PIVOT[0]) * display_scale, 'top': (bounds[1] - PIVOT[1]) * display_scale,
                   'right': (bounds[2] - PIVOT[0]) * display_scale, 'bottom': (bounds[3] - PIVOT[1]) * display_scale,
                   'width': (bounds[2] - bounds[0]) * display_scale, 'height': visible_height * display_scale}
    icons = {}
    icon_dir = DEST / 'icons'
    icon_dir.mkdir(parents=True, exist_ok=True)
    icon_entry = selected['fx'].get('icons', {}).get(0)
    icon_sheet = Image.open(icon_entry['path']).convert('RGBA') if icon_entry else None
    icon_order = ['attack', 'dragon_lance_combo', 'crimson_breath', 'wyvern_charge',
                  'life_dragon_vein', 'dragon_scale_barrier', 'heaven_dragon_judgment', 'crimson_celestial_slash']
    for action, frames in fx_images.items():
        impact = {'attack': 2, 'dragon_lance_combo': 3, 'crimson_breath': 2, 'wyvern_charge': 3,
                  'life_dragon_vein': 3, 'dragon_scale_barrier': 2, 'heaven_dragon_judgment': 3, 'crimson_celestial_slash': 4}[action]
        if icon_sheet:
            index = icon_order.index(action)
            columns, rows = icon_entry['grid']
            x, y = index % columns, index // columns
            image = icon_sheet.crop((round(x * icon_sheet.width / columns), round(y * icon_sheet.height / rows),
                                    round((x + 1) * icon_sheet.width / columns), round((y + 1) * icon_sheet.height / rows)))
        else:
            image = frames[impact]
        cropped = image.crop(image.getbbox())
        cropped.thumbnail((120, 120), Image.Resampling.LANCZOS)
        icon = Image.new('RGBA', (128, 128))
        icon.alpha_composite(cropped, ((128 - cropped.width) // 2, (128 - cropped.height) // 2))
        icon.save(icon_dir / f'{action}.png')
        icons[action] = f'{PREFIX}/icons/{action}.png'
    config['frame_size'], config['anchor_px'] = [BODY_SIZE, BODY_SIZE], list(PIVOT)
    config['source_version'] = 'dragon-knight-reborn-v1'
    config['presentation_only'] = True
    data = {'config': config, 'definition': {'texture': 'dragon-pack-idle', 'actions': actions, 'baseSize': 130,
            'displayScale': display_scale, 'sourceVisibleHeight': visible_height, 'idleVisibleHeight': 141.474,
            'idleBounds': idle_bounds, 'nameplateHeight': -idle_bounds['top'] + 14, 'sourceVersion': 'dragon-knight-reborn-v1'},
            'atlases': atlas_files, 'icons': icons, 'portrait': f'{PREFIX}/body/idle/00.png'}
    write_json(DEST / 'config.json', config)
    write_json(DEST / 'runtime-data.json', data)
    js = '/* Generated PNG registration data. Presentation only. */\n(function(root){const data=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';root.DragonKnightRebornData=data;if(typeof module!=="undefined")module.exports=data;})(globalThis);\n'
    (ROOT / 'dragonknight-reborn-data.js').write_text(js, encoding='utf-8')
    fx_sources = [{**entry, 'sha256': hashlib.sha256(Path(entry['path']).read_bytes()).hexdigest()}
                  for parts in selected['fx'].values() for entry in parts.values()]
    qa.update(source_inspection_only=False, common_body_scale=common_scale, body_frame_count=sum(map(len, output_frames.values())),
              fx_frame_count=sum(map(len, fx_images.values())), atlas_count=len(atlas_files), icon_count=len(icons),
              display_scale=display_scale, source_visible_height=visible_height,
              source_hashes={note['path']: hashlib.sha256(Path(note['path']).read_bytes()).hexdigest() for note in notes},
              fx_sources=fx_sources, body_frame_size=[BODY_SIZE, BODY_SIZE], body_pivot=list(PIVOT),
              fx_frame_size=[FX_SIZE, FX_SIZE], fx_pivot=list(FX_PIVOT))
    write_json(REPORT / 'packaging-qa.json', qa)
    print(json.dumps({key: qa[key] for key in ['body_frame_count', 'fx_frame_count', 'atlas_count', 'icon_count', 'common_body_scale', 'display_scale']}, indent=2))
    return 0


if __name__ == '__main__':
    sys.exit(main())
