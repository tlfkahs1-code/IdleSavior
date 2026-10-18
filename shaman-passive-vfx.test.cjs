'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),V=require('./shaman-passive-vfx.js');
const root=__dirname,assetRoot=path.join(root,'assets/shaman-passive-vfx-v1');let checks=0;
const check=(value,label)=>{assert(value,label);checks++;};
for(const [id,def] of Object.entries(V.definitions)){
 const animation=JSON.parse(fs.readFileSync(path.join(assetRoot,id,id+'_animation.json'),'utf8'));
 const atlas=JSON.parse(fs.readFileSync(path.join(assetRoot,id,id+'_atlas.json'),'utf8'));
 const png=fs.readFileSync(path.join(assetRoot,id,id+'_sheet.png'));
 assert.deepEqual(animation.canvas_px,[256,256]);assert.equal(animation.frame_count,16);assert.equal(animation.frame_duration_ms,40);assert.equal(animation.total_duration_ms,640);assert.equal(animation.loop,false);
 assert.deepEqual(Object.keys(atlas.frames),Array.from({length:16},(_,i)=>V.frameName(id,i)));
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(png.readUInt32BE(16),1024);assert.equal(png.readUInt32BE(20),1024);assert.equal(png[25],6);
 for(const frame of Object.values(atlas.frames)){assert.deepEqual([frame.frame.w,frame.frame.h],[256,256]);assert.deepEqual(frame.footPivotPx,[128,232]);assert.equal(frame.duration,40);}
 assert.equal(def.frameCount,16);assert.equal(def.frameMs,40);checks++;
}
const curse={id:3,job:'shaman',skill:{name:'주술 폭발',animation:'hex_burst',curse:.12},impacts:[{id:'enemy-a',damage:21},{id:'enemy-b',damage:0}]};
const barrier={id:3,job:'shaman',skill:{name:'영혼의 보호막',animation:'soul_barrier',shields:[{id:4,amount:12},{id:5,amount:0}]}};
const summon={id:3,job:'shaman',skill:{name:'정령 소환',animation:'spirit_summon',heals:[{id:4,amount:5},{id:5,amount:0}]}};
assert.deepEqual(V.collect(curse),[{id:'curse_echo',kind:'curse',targetId:'enemy-a',recipientKind:'curse'}]);
assert.deepEqual(V.collect(barrier),[{id:'spirit_guard',kind:'shield',targetId:4,recipientKind:'shield'}]);
assert.deepEqual(V.collect(summon),[{id:'soul_resonance',kind:'heal',targetId:4,recipientKind:'heal'}]);
check(V.collect({...curse,job:'mage'}).length===0,'non-Shaman curses do not use Shaman art');
check(V.collect({...barrier,skill:{...barrier.skill,animation:'unknown'}}).length===0,'unrelated shield sources are not relabelled as Shaman');
check(V.collect({...summon,skill:{...summon.skill,heals:[{id:4,amount:0}]}}).length===0,'empty healing results do not create art');
check(V.handles({kind:'shield',id:4},barrier),'Shaman-authored shield packet can replace the generic shield cue');
class Sprite{constructor(x,y,key,frame){Object.assign(this,{x,y,key,frame,destroyed:false});}setOrigin(x,y){this.origin=[x,y];return this;}setScale(value){this.scale=value;return this;}setDepth(value){this.depth=value;return this;}setAlpha(value){this.alpha=value;return this;}setBlendMode(value){this.blend=value;return this;}setFlipX(value){this.flip=value;return this;}setPosition(x,y){this.x=x;this.y=y;return this;}setTexture(key,frame){this.key=key;this.frame=frame;return this;}destroy(){this.destroyed=true;}}
function fixture(){const sprites=[],loads=[],options={quality:'high',reduced:false},scene={load:{atlas:(...args)=>loads.push(args)},textures:{exists:()=>true,get:()=>({has:()=>true})},add:{sprite:(...args)=>{const s=new Sprite(...args);sprites.push(s);return s;}}};const runtime=V.create(scene,{quality:()=>options.quality,reduced:()=>options.reduced,scale:()=>.46,point:(entry,shot)=>{const enemy=entry.kind==='curse',list=enemy?shot.pack:shot.active,poses=enemy?shot.enemyPoses:shot.heroPoses,i=list.findIndex(e=>(enemy?e.key:e.id)===entry.targetId),p=poses[i];return p&&{x:p.x+(shot.journey?.camera||0),y:p.y,depth:p.y+.7};}});return {scene,runtime,sprites,loads,options};}
function shot(clock=500,p=.5){return {token:42,clock,p,event:{duration:1000},journey:{camera:25,moving:false},active:[{id:3},{id:4},{id:5}],heroPoses:[{x:100,y:300},{x:200,y:320},{x:300,y:330}],pack:[{key:'enemy-a'},{key:'enemy-b'}],enemyPoses:[{x:500,y:310},{x:600,y:320}]};}
const f=fixture();V.preload(f.scene);check(f.loads.length===3,'the supplied assets load as three shared atlas textures');
const fallback=fixture();fallback.scene.textures.exists=()=>false;check(!fallback.runtime.handles({kind:'heal',id:4},summon),'missing supplier texture leaves the existing generic support effect enabled');
check(f.runtime.emit(curse,shot()).has('curse:enemy-a')&&f.runtime.size===1,'curse animation binds only to an actual damaged cursed target');
check(f.sprites[0].key===V.definitions.curse_echo.texture&&f.sprites[0].frame===V.frameName('curse_echo',0),'the real sprite starts at the supplied first frame');
check(f.sprites[0].origin[1]===232/256&&f.sprites[0].scale===.46&&f.sprites[0].blend===0,'fixed foot pivot, project scale and straight-alpha normal blend are respected');
f.runtime.update(shot(540));check(f.sprites[0].frame===V.frameName('curse_echo',1),'40ms visual clock advances one supplied frame');
f.runtime.update(shot(1120));check(f.runtime.size===0&&f.sprites[0].destroyed,'one-shot reaches 640ms and releases its sprite');
f.runtime.emit(barrier,shot());check(f.runtime.snapshot().active[0].assetId==='spirit_guard','shield art follows the real Shaman shield grant');
f.runtime.clear();f.runtime.emit(summon,shot());check(f.runtime.snapshot().active[0].assetId==='soul_resonance','healing art follows an actual Spirit Summon healing result');
const before=f.sprites.length;f.runtime.emit(summon,shot(700));check(f.sprites.length===before,'duplicate packet/target does not spawn a second visual');
f.runtime.update({...shot(710),journey:{camera:25,moving:true}});check(f.runtime.size===0,'scene travel clears active sprites');
f.options.quality='low';f.runtime.emit(barrier,shot());check(f.sprites.at(-1).frame===V.frameName('spirit_guard',0),'low quality uses a static frame');f.runtime.update(shot(700));check(f.runtime.size===0,'low quality uses a short bounded lifetime');
f.options.quality='high';f.runtime.emit(curse,shot());f.runtime.destroy();check(f.runtime.size===0&&f.sprites.every(s=>s.destroyed),'scene disposal destroys every effect sprite');
const native=require('./phaser-skill-effects.test.cjs');native.ctx.ShamanPassiveVFX=V;native.ctx.RecipientSkillVFX=require('./recipient-skill-vfx.js');native.ctx.SupportVFX=require('./support-vfx.js');native.Object2D.prototype.setTexture=function(key,frame){this.key=key;this.frame=frame;return this;};
const n=native.fixture(),realCurseShot={token:77,clock:600,p:.5,event:{duration:1000},journey:{camera:20,moving:false},active:[{id:3}],heroPoses:[{x:120,y:300}],pack:[{key:'enemy-a'}],enemyPoses:[{x:500,y:310}]};
n.scene.skillImpact(curse,{x:120,y:300},realCurseShot);
check(n.scene.shamanPassiveVfx.size===1,'native Phaser skillImpact routes the real Shaman curse event to the supplied atlas');
check(n.objects.some(o=>o.shamanPassiveVfx&&o.key===V.definitions.curse_echo.texture),'native Phaser owns the target effect sprite');
check(!n.scene.recipientVfx.snapshot().active.some(effect=>effect.kind==='curse')&&n.scene.recipientVfx.snapshot().active.some(effect=>effect.kind==='strike'),'supplied curse art replaces the old duplicate curse cue while retaining hit feedback');
n.scene.clearEffects();check(n.scene.shamanPassiveVfx.size===0,'native battle clear releases Shaman VFX');
const html=fs.readFileSync(path.join(root,'game-v2.html'),'utf8');
check(html.indexOf('shaman-passive-vfx.js')<html.indexOf('phaser-battle.js'),'runtime loads the adapter before BattleScene');
console.log('PASS shaman-passive-vfx:',checks,'asset contract, event routing, timing, deduplication, quality, lifecycle and native Phaser integration checks');
