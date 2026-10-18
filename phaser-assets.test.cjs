'use strict';
// Verify load.atlas assets, authored clip coverage and preserved art coordinates.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const A = require('./phaser-assets.js');
const root = __dirname;
const legacy = {};
vm.createContext(legacy);
for (const file of ['fighter-assets','saint-animation-assets','saint-tier-assets','fallen-animation-assets','fallen-tier-assets','mage-animation-assets','provided-fx-assets']) {
  vm.runInContext(fs.readFileSync(path.join(root, file + '.js'), 'utf8'), legacy, {filename: file + '.js'});
}
const browser = {};
vm.createContext(browser);
vm.runInContext(fs.readFileSync(path.join(root, 'phaser-assets.js'), 'utf8'), browser);
assert.equal(browser.PhaserBattleAssets.heroKey({job: 'cleric', tier: 8}), 'priest:high');
assert.equal(browser.PhaserBattleAssets.atlases.length, A.atlases.length);

function local(file) {
  const abs = path.resolve(root, file);
  assert.ok(abs.startsWith(root + path.sep), 'asset must stay within the project: ' + file);
  assert.ok(fs.statSync(abs).isFile(), 'asset exists: ' + file);
  return abs;
}
function close(actual, expected, label, tolerance = 1e-6) {
  assert.ok(Math.abs(actual - expected) < tolerance, label + ': ' + actual + ' != ' + expected);
}
const textures = new Map();
let rasterFrames = 0, sequenceFrames = 0;
for (const record of A.atlases) {
  assert.ok(!textures.has(record.texture), 'unique Phaser texture key');
  const png = fs.readFileSync(local(record.png));
  assert.deepEqual(png.subarray(0, 8), Buffer.from([137,80,78,71,13,10,26,10]));
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  assert.ok(width > 0 && height > 0 && width <= 2048 && height <= 2048, 'portable texture dimensions');
  assert.equal(png[25], 6, 'RGBA PNG preserves alpha');
  const atlas = JSON.parse(fs.readFileSync(local(record.atlas), 'utf8'));
  assert.deepEqual(atlas.meta.size, {w: width, h: height});
  assert.equal(atlas.meta.image, path.basename(record.png));
  assert.equal(atlas.meta.format, 'RGBA8888');
  assert.ok(Object.keys(atlas.frames).length > 0, 'nonempty atlas');
  for (const [name, definition] of Object.entries(atlas.frames)) {
    const f = definition.frame;
    assert.ok(f.x >= 2 && f.y >= 2 && f.w > 0 && f.h > 0, 'alpha cropped frame with padding: ' + name);
    assert.ok(f.x + f.w <= width - 2 && f.y + f.h <= height - 2, 'frame stays inside atlas: ' + name);
    assert.equal(definition.rotated, false);
    assert.equal(definition.trimmed, false);
    assert.deepEqual(definition.sourceSize, {w: f.w, h: f.h});
    rasterFrames++;
  }
  textures.set(record.texture, atlas);
}
for (const category of ['heroes', 'monsters', 'fx']) {
  for (const [key, entry] of Object.entries(A[category])) {
    assert.ok(textures.has(entry.texture), 'entry load texture: ' + key);
    assert.ok(entry.baseSize > 0);
    const used = new Set();
    for (const [action, frames] of Object.entries(entry.actions)) {
      assert.ok(frames.length > 0, key + '/' + action + ' has authored frames');
      assert.equal(entry.hitFrames[action], Math.floor(frames.length / 2));
      for (const f of frames) {
        const atlas = textures.get(f.texture);
        assert.ok(atlas, 'multipage texture available: ' + f.texture);
        const definition = atlas.frames[f.frame];
        assert.ok(definition, 'Phaser frame exists: ' + key + '/' + action + '/' + f.frame);
        assert.equal(definition.frame.w, f.width);
        assert.equal(definition.frame.h, f.height);
        assert.ok(f.duration > 0 && Number.isFinite(f.duration));
        assert.ok(f.scale > 0 && Number.isFinite(f.scale));
        assert.ok(f.resize > 0 && f.resize <= 1, 'never upscale source raster');
        assert.ok(f.origin.length === 2 && f.origin.every(Number.isFinite), 'explicit alpha crop origin');
        assert.ok(f.sourceCrop.length === 4 && f.sourceCrop[2] > f.sourceCrop[0] && f.sourceCrop[3] > f.sourceCrop[1]);
        close(f.scale * f.resize, f.sourceScale, key + '/' + action + ' preserves display scale');
        close(f.origin[0] * f.width, (f.sourceAnchor[0] - f.sourceCrop[0]) * f.resize, key + '/' + action + ' preserves x anchor', 1e-5);
        close(f.origin[1] * f.height, (f.sourceAnchor[1] - f.sourceCrop[1]) * f.resize, key + '/' + action + ' preserves feet anchor', 1e-5);
        used.add(f.texture + '/' + f.frame);
        sequenceFrames++;
      }
    }
    assert.equal(used.size, entry.uniqueFrames, 'dedup retains all unique poses: ' + key);
  }
}

for (const [band, variant] of [['basic','fighter'],['mid','gladiator'],['high','emperor']]) {
  const entry = A.heroes['warrior:' + band];
  let count = 0;
  for (const [row, action] of ['idle','walk','attack','cast','ultimate','hurt'].entries()) {
    assert.equal(entry.actions[action].length, 6);
    entry.actions[action].forEach((f, i) => {
      assert.equal(f.source, legacy.FighterAssets[variant].frames[row * 6 + i].file);
      close(f.sourceScale, 118 / 200, 'fighter fixed body scale');
    });
    count += entry.actions[action].length;
  }
  assert.equal(count, 36);
}
for (const [key, source] of [
  ...Object.entries(legacy.MageAnimationAssets).map(([band, asset]) => ['mage:' + band, asset]),
  ['saint:high', legacy.SaintAnimationAssets], ['fallen:high', legacy.FallenAnimationAssets],
]) {
  for (const [action, originals] of Object.entries(source.sequences)) {
    const frames = A.heroes[key].actions[action];
    assert.equal(frames.length, originals.length, 'complete authored sequence: ' + key + '/' + action);
    originals.forEach((e, i) => {
      assert.equal(frames[i].source, e.file);
      close(frames[i].sourceScale, e.headHeight ? 34 / e.headHeight : 100 / (e.bodyHeight || 280), 'head/body reference formula');
      assert.equal(frames[i].authoredFlip, key === 'fallen:high' && action === 'walk', 'preserved original Art facing');
    });
  }
}
for (const [job, metadata, cap] of [['saint',legacy.SaintTierAssets,3],['fallen',legacy.FallenTierAssets,7]]) {
  for (let tier = 1; tier <= cap; tier++) {
    const entry = A.heroes[job + ':' + tier], source = metadata[String(tier)];
    for (const [row, action] of ['idle','walk','attack','cast','ultimate','hurt'].entries()) {
      const expected = source[action + 'Sequence'] || [source.poses[row]];
      assert.equal(entry.actions[action].length, expected.length);
      expected.forEach((e, i) => {
        assert.equal(entry.actions[action][i].source, e.file);
        close(entry.actions[action][i].sourceScale, e.headHeight ? 34 / e.headHeight : 100 / (e.bodyHeight || 280), 'low tier body/head formula');
      });
    }
  }
}

let clericFrames = 0;
for (const [band, directory] of [['basic','tier_1_4'],['mid','tier_5_7'],['high','tier_8_9']]) {
  const entry = A.heroes['priest:' + band];
  const original = JSON.parse(fs.readFileSync(local('incoming/cleric_game_pack_v2/' + directory + '/animations.json'), 'utf8'));
  for (const [action, definition] of Object.entries(original.actions)) {
    assert.equal(entry.actions[action].length, definition.frame_count);
    entry.actions[action].forEach((f, i) => {
      assert.equal(f.duration, definition.frames[i].duration_ms);
      assert.deepEqual(f.sourceAnchor, [128,236]);
      close(f.sourceScale, 100 / entry.reference.idleBodyHeight, 'cleric calibrated body scale');
    });
    clericFrames += entry.actions[action].length;
  }
  assert.ok(entry.holdLast.includes('death'));
  assert.equal(entry.reference.authoredFrames, 40);
}
assert.equal(clericFrames, 120, 'three cleric bands retain all 120 authored frames');
const monsters = ['slime','demon','mushroom','bat','goblin','skeleton','golem','wolf'];
assert.deepEqual(Object.keys(A.monsters).sort(), monsters.sort());
let monsterFrames = 0;
for (const entry of Object.values(A.monsters)) {
  assert.equal(entry.reference.sourceFacing, 'left');
  for (const action of ['idle','walk','attack','skill','hurt','death']) {
    assert.equal(entry.actions[action].length, 4);
    for (const f of entry.actions[action]) close(f.sourceScale, 84 / entry.reference.idleBodyHeight, 'monster preserves body size');
    monsterFrames += entry.actions[action].length;
  }
}
assert.equal(monsterFrames, 192);
assert.deepEqual(A.monsters.slime.reference.sourceSize, [1024,1535], 'non-divisible atlas retains last row');
for (const e of require('./engine.js').monsters) assert.ok(A.monsters[A.monsterKey(e)], 'legacy saved enemy is routed: ' + e.id);
for (const [sheet, entry] of Object.entries(A.fx)) {
  assert.equal(entry.baseSize, 130);
  for (let row = 0; row < 4; row++) {
    assert.equal(entry.actions['row-' + row].length, 6);
    const ground = sheet === 'fx-growth' || sheet === 'fx-support' && row === 0 || sheet === 'fx-impact' && row === 2;
    for (const f of entry.actions['row-' + row]) {
      close(f.sourceScale, 130 / 256, 'FX baseline for renderer size multiplier');
      close(f.sourceAnchor[0], 128, 'FX horizontal center');
      close(f.sourceAnchor[1], ground ? 256 * .88 : 128, 'FX ground/center origin');
    }
  }
  for (const alias of Object.values(entry.namedActions)) assert.ok(entry.actions[alias]);
}
for (const job of ['warrior','mage','priest','cleric']) for (const [tier, band] of [[1,'basic'],[4,'basic'],[5,'mid'],[7,'mid'],[8,'high'],[9,'high']]) {
  assert.equal(A.heroKey({job,tier}), (job === 'cleric' ? 'priest' : job) + ':' + band);
}
for (let tier = 1; tier <= 9; tier++) {
  assert.equal(A.heroKey({job:'saint',tier}), 'saint:' + (tier >= 4 ? 'high' : tier));
  assert.equal(A.heroKey({job:'fallen',tier}), 'fallen:' + (tier >= 8 ? 'high' : tier));
}
assert.equal(A.heroKey({job:'knight',tier:9}), null, 'unsupported hero leaves fallback to renderer');
assert.equal(A.monsterKey({id:'unknown',kind:'unknown'}), null);

const manifest = JSON.parse(fs.readFileSync(local('assets/phaser/build-manifest.json'), 'utf8'));
assert.equal(manifest.build.originalsUnchanged, true);
assert.equal(manifest.build.atlasPages, A.atlases.length);
assert.equal(Object.keys(manifest.sources).length, manifest.build.sourceFiles);
for (const [file, digest] of Object.entries(manifest.sources)) {
  const mapped = file.startsWith('cleric-pack/') ? 'incoming/cleric_game_pack_v2/' + file.slice(12) : file;
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(local(mapped))).digest('hex'), digest, 'source art preserved: ' + mapped);
}
console.log('PASS Phaser atlases: ' + A.atlases.length + ' textures, ' + rasterFrames + ' raster poses, ' + sequenceFrames + ' sequence entries; cleric ' + clericFrames + ', monster ' + monsterFrames + '; all ' + manifest.build.sourceFiles + ' source images unchanged.');
