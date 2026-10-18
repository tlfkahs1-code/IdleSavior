'use strict';

// Build Phaser atlases and normalized action definitions from the checked-in,
// read-only monster sprite sheets. This script never edits the source PNGs.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const project = path.resolve(__dirname, '..');
const root = path.join(project, 'assets/phaser/boss-monsters/v1');
const registry = JSON.parse(fs.readFileSync(path.join(root, 'registry.json'), 'utf8'));
const metrics = JSON.parse(fs.readFileSync(path.join(root, 'frame-metrics.json'), 'utf8'));
const atlasDir = path.join(root, 'atlases');
fs.mkdirSync(atlasDir, { recursive: true });

const fps = n => 1000 / n;
const ranges = (start, count) => Array.from({ length: count }, (_, i) => start + i);
const generic = {
  idle: { indices: ranges(0, 4), duration: 180, loop: true },
  walk: { indices: ranges(4, 4), duration: 100, loop: true },
  attack: { indices: ranges(8, 4), duration: 180 },
  skill: { indices: ranges(12, 4), duration: 180 },
  hurt: { indices: ranges(16, 4), duration: 180 },
  death: { indices: ranges(20, 4), duration: 180 },
};
const kaen = {
  idle: { indices: ranges(0, 4), duration: 120, loop: true },
  walk: { indices: ranges(4, 4), duration: 100, loop: true },
  attack: { indices: ranges(8, 8), duration: 80 },
  skill: { indices: ranges(8, 8), duration: 80 },
  hurt: { indices: ranges(16, 4), duration: 80 },
  death: { indices: ranges(20, 4), duration: 140 },
};
const magye = {
  idle: { indices: ranges(0, 4), duration: fps(6), loop: true },
  walk: { indices: ranges(4, 6), duration: fps(8), loop: true },
  attack: { indices: ranges(10, 6), duration: fps(10) },
  skill: { indices: ranges(10, 6), duration: fps(10) },
  hurt: { indices: ranges(16, 4), duration: fps(10) },
  death: { indices: ranges(20, 6), duration: fps(8) },
};

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function buildAtlas(record, metric) {
  const pngPath = path.resolve(project, record.png);
  if (!pngPath.startsWith(project + path.sep)) throw new Error('PNG path escaped project: ' + record.png);
  const bytes = fs.readFileSync(pngPath);
  if (sha256(bytes) !== record.sourceMemberSha256) throw new Error('Source PNG hash mismatch: ' + record.png);
  if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('Invalid PNG: ' + record.png);
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  if (width !== record.pixelWidth || height !== record.pixelHeight) throw new Error('PNG dimensions changed: ' + record.png);
  const frameWidth = metric.frameWidth, frameHeight = metric.frameHeight;
  if (frameWidth * metric.columns !== width || frameHeight * metric.rows !== height || metric.frameCount !== metric.frames.length) {
    throw new Error('Invalid fixed-grid metadata: ' + record.texture);
  }

  const frames = {};
  for (let index = 0; index < metric.frameCount; index++) {
    const x = (index % metric.columns) * frameWidth;
    const y = Math.floor(index / metric.columns) * frameHeight;
    frames['pose-' + index] = {
      frame: { x, y, w: frameWidth, h: frameHeight },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: frameWidth, h: frameHeight },
      sourceSize: { w: frameWidth, h: frameHeight },
    };
  }
  const atlas = {
    frames,
    meta: {
      app: 'IdleSavior boss-monster atlas builder',
      version: '1.0',
      image: path.basename(record.png),
      format: 'RGBA8888',
      size: { w: width, h: height },
      scale: '1',
    },
  };
  const atlasPath = path.join(atlasDir, path.basename(record.atlas));
  fs.writeFileSync(atlasPath, JSON.stringify(atlas, null, 2) + '\n');

  const clips = record.texture === 'boss-monster-kaen' ? kaen
    : record.texture === 'boss-monster-magye_gunju' ? magye
      : generic;
  const stableScale = 112 / metric.idleBodyHeight;
  const actions = {};
  for (const [action, clip] of Object.entries(clips)) {
    actions[action] = clip.indices.map((index, actionIndex) => {
      if (index >= metric.frameCount) throw new Error('Clip exceeds sheet: ' + record.texture + '/' + action);
      const pose = metric.frames[index];
      return {
        duration: clip.duration,
        origin: pose.origin,
        width: frameWidth,
        height: frameHeight,
        scale: stableScale,
        sourceScale: stableScale,
        sourceAnchor: [pose.origin[0] * frameWidth, pose.origin[1] * frameHeight],
        sourceCrop: [0, 0, frameWidth, frameHeight],
        resize: 1,
        source: record.png,
        authoredFlip: false,
        frame: 'pose-' + index,
        texture: record.texture,
        actionIndex,
      };
    });
  }
  const uniqueFrames = new Set(Object.values(actions).flat().map(frame => frame.texture + '/' + frame.frame));
  const definition = {
    id: record.texture.replace(/^boss-monster-/, ''),
    title: record.title,
    texture: record.texture,
    png: record.png,
    atlas: record.atlas,
    baseSize: 112,
    idleBounds: metric.idleBounds,
    actions,
    hitFrames: Object.fromEntries(Object.entries(actions).map(([action, frames]) => [action, Math.floor(frames.length / 2)])),
    holdLast: ['death'],
    uniqueFrames: uniqueFrames.size,
    reference: {
      formula: '112 / idleBodyHeight',
      idleBodyHeight: metric.idleBodyHeight,
      sourceSize: [width, height],
      sourceFacing: 'left',
      authoredFrames: metric.frameCount,
      sourceArchive: record.sourceArchive,
      sourceArchiveSha256: record.sourceArchiveSha256,
      sourceMemberSha256: record.sourceMemberSha256,
    },
  };
  return definition;
}

const definitions = {};
for (const [key, record] of Object.entries(registry.assets)) {
  const metric = metrics[key];
  if (!metric) throw new Error('Missing frame metrics: ' + key);
  definitions[key] = buildAtlas(record, metric);
}
if (Object.keys(definitions).length !== 24) throw new Error('Expected 24 monster sheets');
const output = `/* Generated by scripts/build-boss-monster-art.cjs; do not edit by hand. */\n(function(root){'use strict';root.BossMonsterArtData=${JSON.stringify(definitions)};})(globalThis);\n`;
fs.writeFileSync(path.join(project, 'boss-monster-art-data.js'), output);
console.log(`Built ${Object.keys(definitions).length} lazy boss monster atlases (${Object.values(definitions).reduce((n, d) => n + d.uniqueFrames, 0)} authored poses).`);
