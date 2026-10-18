/* Validate the supplied Shaman hit atlases against actual engine attack packets and Phaser routing. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const E=require('./engine'),V=require('./shaman-target-vfx.js');
const root=__dirname,assetRoot=path.join(root,'assets/shaman-target-vfx-v1');
let checks=0;
function check(value,label){assert(value,label);checks++;}
function equal(actual,expected,label){assert.deepEqual(actual,expected,label);checks++;}

for(const [id,def] of Object.entries(V.definitions)){
 const folder=path.join(assetRoot,id),animation=JSON.parse(fs.readFileSync(path.join(folder,id+'_animation.json'),'utf8'));
 const atlas=JSON.parse(fs.readFileSync(path.join(folder,id+'_atlas.json'),'utf8')),png=fs.readFileSync(path.join(folder,id+'_sheet.png'));
 equal(animation.canvas_px,[256,256],id+' frame dimensions');
 check(animation.frame_count===16&&animation.frame_duration_ms===40&&animation.total_duration_ms===640&&!animation.loop,id+' one-shot timing contract');
 equal(Object.keys(atlas.frames),Array.from({length:16},(_,i)=>V.frameName(id,i)),id+' atlas frame names');
 check(png.subarray(0,8).toString('hex')==='89504e470d0a1a0a'&&png.readUInt32BE(16)===1024&&png.readUInt32BE(20)===1024&&png[25]===6,id+' transparent 1024px RGBA sheet');
 for(const frame of Object.values(atlas.frames))check(frame.frame.w===256&&frame.frame.h===256&&frame.duration===40&&frame.footPivotPx?.[0]===128&&frame.footPivotPx?.[1]===232,id+' frame geometry and pivot');
 check(def.frameCount===16&&def.frameMs===40&&def.durationMs===640,id+' runtime matches supplied animation metadata');
}

function realPacket(index){
 const def=E.skillDefs.shaman,state=E.fresh();state.map='damageboss';state.advance=false;
 const caster={...state.heroes[0],id:47,job:'shaman',level:300,tier:9,cooldown:0,skillCursor:index};
 state.heroes=[caster,...[23,99,6,7].map(id=>({id,job:'warrior',level:100,tier:5,xp:0,cooldown:100}))];state.party=state.heroes.map(h=>h.id);
 E.tick(state,0);state.battle.partyHp=state.heroes.map(h=>Math.round(E.stats(h).hp*.2));
 let packet;E.tick(state,1,value=>{packet=value;},()=>.5);
 const attack=packet?.attacks?.find(value=>value.id===caster.id);
 return {state,packet,attack,expected:def.spells[index].animation};
}
for(const [index,id] of [[1,'hex_burst'],[4,'abyss_ritual']]){
 const actual=realPacket(index);
 check(actual.attack?.job==='shaman'&&actual.attack.skill.animation===actual.expected&&actual.expected===id,'server emits the configured '+id+' skill');
 const expectedTargets=actual.attack.impacts.filter(hit=>hit.damage>0).map(hit=>({id,targetId:hit.id,kind:'strike',recipientKind:'strike'}));
 equal(V.collect(actual.attack),expectedTargets,id+' visuals follow only positive-damage server targets');
 check(V.collect({...actual.attack,job:'mage'}).length===0&&V.collect({...actual.attack,skill:{...actual.attack.skill,animation:'unknown'}}).length===0,id+' rejects unrelated job or skill');
 check(V.collect({...actual.attack,impacts:actual.attack.impacts.map(hit=>({...hit,damage:0}))}).length===0,id+' rejects zero-damage targets');
}

class Sprite{
 constructor(x,y,key,frame){Object.assign(this,{x,y,key,frame,destroyed:false});}
 setOrigin(x,y){this.origin=[x,y];return this;}setScale(value){this.scale=value;return this;}setDepth(value){this.depth=value;return this;}
 setAlpha(value){this.alpha=value;return this;}setBlendMode(value){this.blend=value;return this;}setFlipX(value){this.flip=value;return this;}
 setPosition(x,y){this.x=x;this.y=y;return this;}setTexture(key,frame){this.key=key;this.frame=frame;return this;}destroy(){this.destroyed=true;}
}
function vfxFixture(){
 const sprites=[],loads=[],settings={quality:'high',reduced:false};
 const scene={load:{atlas:(...args)=>loads.push(args)},textures:{exists:()=>true,get:()=>({has:()=>true})},add:{sprite:(...args)=>{const value=new Sprite(...args);sprites.push(value);return value;}}};
 const runtime=V.create(scene,{quality:()=>settings.quality,reduced:()=>settings.reduced,scale:()=>.6,point:(entry,shot)=>{const index=shot.pack.findIndex(enemy=>enemy.key===entry.targetId),p=shot.enemyPoses[index];return p&&{x:p.x+(shot.journey?.camera||0),y:p.y,depth:p.y+.7};}});
 return {scene,runtime,sprites,loads,settings};
}
function shot(clock=480,p=.48){return {token:8,clock,p,event:{duration:1000},journey:{camera:30,moving:false},pack:[{key:'target-a'}],enemyPoses:[{x:400,y:310}]};}
const direct=vfxFixture();V.preload(direct.scene);
check(direct.loads.length===2,'only the two missing target-hit atlases are loaded');
const sample=realPacket(1).attack;sample.impacts=[{id:'target-a',damage:10}];
check(direct.runtime.emit(sample,shot()).has('strike:target-a')&&direct.runtime.size===1,'real skill packet creates a target hit sprite at the server impact beat');
const sprite=direct.sprites[0];
check(sprite.key===V.definitions.hex_burst.texture&&sprite.frame===V.frameName('hex_burst',0),'target hit begins at supplied first atlas frame');
check(sprite.origin[1]===232/256&&sprite.scale===.6&&sprite.x===430&&sprite.y===310,'supplied foot pivot and existing project scale/camera coordinates are used');
direct.runtime.update(shot(520));check(sprite.frame===V.frameName('hex_burst',1),'40ms clock advances the supplied atlas by one frame');
check(direct.runtime.emit(sample,shot(520)).has('strike:target-a')&&direct.sprites.length===1,'duplicate event and target do not spawn twice');
direct.runtime.update({...shot(560),journey:{camera:45,moving:false}});check(sprite.x===445,'effect follows the target pose and camera offset');
direct.runtime.update({...shot(600),journey:{camera:45,moving:true}});check(direct.runtime.size===0&&sprite.destroyed,'scene travel clears target VFX');
direct.settings.quality='low';direct.runtime.emit(sample,shot());check(direct.sprites.at(-1).frame===V.frameName('hex_burst',0),'low quality uses a static frame');
direct.runtime.update(shot(660));check(direct.runtime.size===0,'low quality cue has a bounded lifetime');
direct.settings.quality='high';direct.runtime.emit(sample,shot());direct.runtime.destroy();check(direct.runtime.size===0&&direct.sprites.every(value=>value.destroyed),'runtime disposal releases all sprites');

const native=require('./phaser-skill-effects.test.cjs'),Recipient=require('./recipient-skill-vfx.js');
native.ctx.ShamanTargetVFX=V;native.ctx.RecipientSkillVFX=Recipient;native.ctx.SupportVFX=require('./support-vfx.js');
native.ctx.ShamanPassiveVFX=require('./shaman-passive-vfx.js');native.Object2D.prototype.setTexture=function(key,frame){this.key=key;this.frame=frame;return this;};
native.ctx.BattleArt.configureEffects({quality:'high'});native.F.configure(false);
for(const [index,id] of [[1,'hex_burst'],[4,'abyss_ritual']]){
 const record=realPacket(index),fx=native.fixture(),attack=record.attack;
 attack.impacts=[{id:'target-a',damage:attack.impacts.find(hit=>hit.damage>0)?.damage||10}];
 const event={...record.packet,sequence:91,duration:1000};
 const battleShot={token:91,clock:480,p:.48,event,journey:{camera:30,moving:false},active:record.state.heroes,
  heroPoses:record.state.heroes.map((_,i)=>({x:100+i*70,y:300+i*10})),pack:[{key:'target-a'}],enemyPoses:[{x:400,y:310}],
  partyHp:[...event.partyHpAfterAttacks],partyShield:[...event.partyShieldAfterAttacks]};
 fx.scene.skillImpact(attack,{x:100,y:300},battleShot);
 check(fx.scene.shamanTargetVfx.size===1&&fx.scene.shamanTargetVfx.snapshot().active[0].assetId===id,'native BattleScene routes '+id+' to supplied target atlas');
 check(fx.objects.some(object=>object.shamanTargetVfx&&object.key===V.definitions[id].texture),'native BattleScene owns the '+id+' target sprite');
 check(!fx.scene.recipientVfx.snapshot().active.some(value=>value.kind==='strike'),'new authored hit VFX suppresses the duplicate generic strike accent');
 fx.scene.clearEffects();check(fx.scene.shamanTargetVfx.size===0,'battle clear releases '+id+' target effect');
}
const html=fs.readFileSync(path.join(root,'game-v2.html'),'utf8');
check(html.indexOf('shaman-target-vfx.js')<html.indexOf('phaser-battle.js')&&html.includes('<script src="shaman-target-vfx.js"></script>'),'HTML loads the target adapter before Phaser BattleScene');
console.log('PASS shaman-target-vfx:',checks,'asset contract, real server impacts, timing, deduplication, quality, native Phaser routing and lifecycle checks');
