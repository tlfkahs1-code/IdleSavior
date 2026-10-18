'use strict';

const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const project=__dirname,assetRoot=path.join(project,'assets/phaser/boss-monsters/v1');
const registry=JSON.parse(fs.readFileSync(path.join(assetRoot,'registry.json'),'utf8'));
const metrics=JSON.parse(fs.readFileSync(path.join(assetRoot,'frame-metrics.json'),'utf8'));
const sandbox={};sandbox.globalThis=sandbox;vm.createContext(sandbox);
for(const file of ['boss-monster-art-data.js','boss-monster-art.js'])vm.runInContext(fs.readFileSync(path.join(project,file),'utf8'),sandbox,{filename:file});
const Art=sandbox.BossMonsterArt,definitions=Art.definitions;
const sha=buffer=>crypto.createHash('sha256').update(buffer).digest('hex');
const insideProject=file=>{const resolved=path.resolve(project,file);assert.ok(resolved.startsWith(project+path.sep),'path stays within project');return resolved;};

assert.equal(Object.keys(definitions).length,24,'all received monster sheets are registered');
let totalFrames=0,totalPngBytes=0,totalAtlasBytes=0;
for(const [key,record]of Object.entries(registry.assets)){
 const def=definitions[key],metric=metrics[key];assert.ok(def&&metric,key+' has runtime definition and alpha metrics');
 const png=fs.readFileSync(insideProject(record.png));totalPngBytes+=png.length;
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.equal(png.readUInt32BE(16),record.pixelWidth);assert.equal(png.readUInt32BE(20),record.pixelHeight);assert.equal(png[25],6,'sheet retains RGBA alpha');
 assert.equal(sha(png),record.sourceMemberSha256,'copied source is byte-identical: '+key);
 assert.equal(def.reference.sourceArchiveSha256,record.sourceArchiveSha256);
 assert.equal(def.reference.sourceMemberSha256,record.sourceMemberSha256);
 assert.equal(def.uniqueFrames,metric.frameCount,'all authored poses are retained: '+key);
 assert.ok(def.bossHeight>=100&&def.bossHeight<=180,'boss-sized silhouette has calibrated display height: '+key);
 const atlasPath=insideProject(record.atlas),atlas=JSON.parse(fs.readFileSync(atlasPath,'utf8'));totalAtlasBytes+=fs.statSync(atlasPath).size;
 assert.deepEqual(atlas.meta.size,{w:record.pixelWidth,h:record.pixelHeight});
 assert.equal(Object.keys(atlas.frames).length,metric.frameCount);
 for(let index=0;index<metric.frameCount;index++){
  const f=atlas.frames['pose-'+index],x=(index%metric.columns)*metric.frameWidth,y=Math.floor(index/metric.columns)*metric.frameHeight;
  assert.deepEqual(f.frame,{x,y,w:metric.frameWidth,h:metric.frameHeight},key+' fixed-cell frame '+index);
  assert.equal(metric.frames[index].alphaPixels>0,true,key+' nonempty authored pose '+index);
 }
 const expectedScale=112/metric.idleBodyHeight,used=new Set();
 for(const [action,frames]of Object.entries(def.actions)){
  assert.ok(frames.length>0,key+'/'+action+' clip exists');
  for(const f of frames){assert.ok(atlas.frames[f.frame],key+'/'+action+' frame registered');assert.equal(f.texture,record.texture);assert.ok(Number.isFinite(f.duration)&&f.duration>0);assert.ok(Number.isFinite(f.scale)&&f.scale>0);assert.ok(Math.abs(f.scale-expectedScale)<1e-9,'one stable per-asset scale prevents frame jitter');assert.ok(f.origin.every(value=>Number.isFinite(value)&&value>=0&&value<=1));used.add(f.frame);}
 }
 assert.equal(used.size,metric.frameCount,'all source poses appear in at least one clip: '+key);
 totalFrames+=metric.frameCount;
}
assert.equal(totalFrames,578);
assert.equal(definitions.kaen.actions.attack.length,8,'Kaen keeps the authored 8-frame strike');
assert.equal(definitions.magye_gunju.actions.walk.length,6,'Magye Gunju keeps the authored 6-frame move');
assert.equal(definitions.magye_gunju.actions.death.length,6,'Magye Gunju keeps the authored 6-frame fall');

function encounter(id,{difficulty='normal',region=1,map='journey',stage=100}={}){
 const entity={id,key:id+'-0',boss:true,stage};
 const enemy={boss:true,map,stage,adventure:{regionIndex:region,difficultyId:difficulty}};
 return {entity,context:{enemy,pack:[entity]}};
}
const cases=[
 ['mutated_slime_king','green_slime'],['forest_goblin_raider','goblin'],['steel_fang_orc','orc'],['frost_troll','yeti'],
 ['wraith_lich','dark_mage',{region:1}],['moonshadow_werewolf','werewolf'],['black_crystal_arachne','cyclops'],
 ['jade_scale_lamia','lizardman',{region:1}],['stormfeather_harpy','harpy'],['black_iron_minotaur','minotaur'],
 ['ancient_ent','ent'],['amethyst_golem','stone_golem'],['spore_mushroom','mushroom'],['devourer_mimic','mech_golem'],
 ['deepsea_kraken','kraken'],['dawn_wyvern','red_dragon'],['poison_mist_basilisk','lizardman',{region:0}],
 ['golden_beetle_king','mech_golem',{difficulty:'hell'}],['azure_jinn','demon'],['void_wraith','ghost'],
 ['primordial_bull','minotaur',{difficulty:'hell'}],['abyss_sovereign','demon_lord',{map:'abyss'}],
 ['kaen','demon',{difficulty:'hell'}],['magye_gunju','demon_lord'],
];
const resolved=new Set();
for(const [asset,id,options]of cases){const item=encounter(id,options);assert.equal(Art.resolve(item.entity,item.context)?.id,asset,id+' selects '+asset);resolved.add(asset);}
assert.deepEqual([...resolved].sort(),Object.keys(definitions).sort(),'every one of the 24 received assets is reachable in an existing boss pack');
const ordinary=encounter('red_dragon');ordinary.entity.boss=false;ordinary.context.enemy.boss=false;assert.equal(Art.resolve(ordinary.entity,ordinary.context),null,'ordinary farming keeps the original monster atlas');
const professor=encounter('demon_lord');professor.entity.kind='tutorial_professor';assert.equal(Art.resolve(professor.entity,professor.context),null,'tutorial professor never receives monster art');
const damageBoss=encounter('demon_lord');damageBoss.entity.key='damageboss-0';assert.equal(Art.resolve(damageBoss.entity,damageBoss.context),null,'infinite-dragon damage test keeps its existing art');
const pack=[{id:'ent',key:'ent-0',boss:true},{id:'mushroom',key:'mushroom-1',boss:false}];
assert.equal(Art.list({enemy:{boss:true,map:'journey',stage:10,adventure:{regionIndex:0,difficultyId:'normal'}},pack}).length,2,'boss and existing minions can use art together');
console.log(`boss-monster-art: PASS · 24 assets / ${totalFrames} authored poses / ${Math.round(totalPngBytes/1024/1024)} MiB PNG / ${Math.round(totalAtlasBytes/1024)} KiB atlas JSON · all mappings and scope guards verified.`);
