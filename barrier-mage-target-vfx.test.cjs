/* Real engine verdicts plus bounded native VFX lifecycle. No DB/server writes. */
'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js'),A=require('./barrier-mage-assets.js'),V=require('./barrier-mage-target-vfx.js');
const copy=value=>JSON.parse(JSON.stringify(value));
function realPacket(cursor){
 const state=E.fresh();state.version=2;state.stage=10;state.advance=false;
 state.heroes=['barrier_mage','warrior','knight','mage','priest'].map((job,index)=>({...E.fresh().heroes[0],id:index+11,job,level:100,tier:4,cooldown:index?1000:0,skillCursor:cursor,flatHp:50000}));
 state.party=state.heroes.map(hero=>hero.id);state.battle=null;E.tick(state,0);
 state.battle.enemies.forEach(enemy=>{enemy.hp=enemy.max=1e10;enemy.nextAttackAt=100;});state.battle.hp=state.battle.max=state.battle.enemies.reduce((sum,enemy)=>sum+enemy.hp,0);state.battle.partyHp=state.heroes.map(hero=>Math.floor(E.stats(hero).hp*.5));
 let event;E.tick(state,1,packet=>event=packet,()=>.99);assert(event);const attack=event.attacks.find(value=>value.job==='barrier_mage');assert(attack?.skill);return {state,event,attack};
}
class Sprite{
 constructor(x,y,key,frame){Object.assign(this,{x,y,key,frame,destroyed:false});}
 setOrigin(x,y){this.origin=[x,y];return this;}setScale(value){this.scale=value;return this;}setDepth(value){this.depth=value;return this;}setAlpha(value){this.alpha=value;return this;}setFlipX(value){this.flip=value;return this;}setBlendMode(value){this.blend=value;return this;}setPosition(x,y){this.x=x;this.y=y;return this;}setTexture(key,frame){this.key=key;this.frame=frame;return this;}destroy(){this.destroyed=true;}
}
function fixture(){
 const sprites=[],settings={quality:'high',loaded:true},scene={textures:{exists:()=>settings.loaded,get:()=>({has:()=>settings.loaded})},add:{sprite:(...args)=>{const sprite=new Sprite(...args);sprites.push(sprite);return sprite;}}};
 const scales=[],runtime=V.create(scene,{quality:()=>settings.quality,scale:(id)=>{scales.push(id);return .4;}});return {runtime,sprites,settings,scales};
}
function shot({clock=480,p=clock/1000,event,active,pack,token=1}={}){
 return {token,clock,p,event:event||{start:0,duration:1000,attacks:[]},active:active||[{id:11,job:'barrier_mage',tier:4},{id:12,job:'warrior'}],pack:pack||[{key:'enemy-a'},{key:'enemy-b'}],heroPoses:[{x:200,y:330},{x:270,y:350,elevation:12},{x:290,y:340},{x:320,y:350},{x:330,y:345}],enemyPoses:[{x:500,y:310,elevation:20},{x:540,y:350}],partyHp:[80,90,70,90,90],journey:{moving:false,camera:30}};
}
let engineSkills=0;
for(let cursor=0;cursor<6;cursor++){
 const record=realPacket(cursor),binding=A.effectForAttack(record.attack);assert.equal(record.attack.skill.animation,E.skillDefs.barrier_mage.spells[cursor].animation);
 const expected=binding.target==='enemy'?[...new Set(record.attack.impacts.filter(hit=>hit.damage>0).map(hit=>hit.id))]:[...new Set([...(record.attack.skill.shields||[]).filter(row=>row.amount>0),...(record.attack.skill.heals||[]).filter(row=>row.amount>0),...(record.attack.skill.buffs||[]).filter(row=>row.power>0)].map(row=>row.id))];
 assert(expected.length>0,'engine actually applies this configured skill');
 assert.deepEqual(V.collect(record.attack).map(entry=>entry.targetId).sort(),expected.sort(),'only authoritative recipients are selected');
 const fixtureData=fixture(),event={...record.event,start:0,duration:1000},current=shot({event,active:record.state.heroes,pack:event.enemy.enemies,token:cursor+1});current.enemyPoses=current.pack.map((_,index)=>({x:500+index*25,y:320+index*8}));const before=JSON.stringify(event);
 fixtureData.runtime.update(current);assert.equal(fixtureData.runtime.size,expected.length);assert.deepEqual(fixtureData.runtime.snapshot().active.map(entry=>entry.targetId).sort(),expected.sort());assert.equal(JSON.stringify(event),before,'rendering does not alter server packets');
 fixtureData.runtime.destroy();engineSkills++;
}
const basic={id:11,job:'barrier_mage',damage:42,impacts:[{id:'enemy-a',damage:42},{id:'enemy-b',damage:0},{id:'unknown',damage:3}]};
assert.equal(V.collect({...basic,job:'warrior'}).length,0);assert.equal(V.collect({...basic,alreadyHandled:true}).length,0);
assert.equal(V.collect({id:11,job:'barrier_mage',skill:{animation:'shield_panels',shield:.2,team:true}}).length,0,'configured shield alone cannot invent recipients');
assert.equal(V.collect({id:11,job:'barrier_mage',skill:{animation:'shield_panels',shields:[{id:12,amount:0},{id:13,amount:-1}]}}).length,0);
const event={start:0,duration:1000,attacks:[basic]},f=fixture(),start=shot({clock:479,p:.479,event});f.runtime.update(start);assert.equal(f.runtime.size,0);
f.runtime.update(shot({event}));assert.equal(f.runtime.size,1,'unknown and zero-damage enemies never receive a sprite');
const sprite=f.sprites[0];assert.equal(sprite.x,530);assert.equal(sprite.y,290);assert(Math.abs(sprite.scale-.6)<1e-12);assert.deepEqual(sprite.origin,[.5,.90625]);assert.equal(sprite.blend,0);assert(f.scales.every(id=>id===11));
let frames=0;for(let index=0;index<16;index++){
 const current=shot({clock:480+index*40,event});f.runtime.update(current);assert.equal(f.runtime.snapshot().active[0].frame,index);assert.equal(sprite.frame,A.effectFrameById('rune_bolt_hit',index*40).frame);frames++;
 const before=copy(f.runtime.snapshot());f.runtime.update(current);assert.deepEqual(f.runtime.snapshot(),before,'paused/same presentation time is stable');assert.equal(f.sprites.length,1,'duplicate packet never adds a sprite');
}
f.runtime.update(shot({clock:1120,event}));assert.equal(f.runtime.size,0);assert(sprite.destroyed);f.runtime.update(shot({clock:2000,event}));assert.equal(f.sprites.length,1,'expired packet cannot replay');
const delayed=fixture();delayed.settings.loaded=false;delayed.runtime.update(shot({event}));assert.equal(delayed.runtime.size,0);delayed.settings.loaded=true;delayed.runtime.update(shot({clock:600,event}));assert.equal(delayed.runtime.snapshot().active[0].frame,3,'late texture catches up to the native clock');delayed.runtime.destroy();
const tooLate=fixture();tooLate.settings.loaded=false;tooLate.runtime.update(shot({event}));tooLate.settings.loaded=true;tooLate.runtime.update(shot({clock:1120,event}));assert.equal(tooLate.runtime.size,0,'loading cannot revive an expired effect');
const moving=fixture();moving.runtime.update(shot({event}));const moved=shot({clock:520,event});moved.journey.camera=70;moved.enemyPoses[0].elevation=28;moving.runtime.update(moved);assert.equal(moving.sprites[0].x,570);assert.equal(moving.sprites[0].y,282);
moving.runtime.update({...moved,pack:[]});assert.equal(moving.runtime.size,0,'a removed target releases its sprite');
const absorb=fixture(),absorbed={start:0,duration:1000,attacks:[],target:12,absorbed:30,retaliation:0};
absorb.runtime.update(shot({clock:819,p:.819,event:absorbed}));assert.equal(absorb.runtime.size,0);absorb.runtime.update(shot({clock:820,p:.82,event:absorbed}));assert.equal(absorb.runtime.size,1);assert.equal(absorb.runtime.snapshot().active[0].assetId,'shield_resonance');assert.equal(absorb.runtime.snapshot().active[0].targetId,12);assert.equal(absorb.sprites[0].y,338);
const noBarrier=fixture();noBarrier.runtime.update(shot({clock:820,p:.82,event:absorbed,active:[{id:11,job:'priest'},{id:12,job:'warrior'}]}));assert.equal(noBarrier.runtime.size,0);
const dead=fixture(),deadShot=shot({clock:820,p:.82,event:absorbed});deadShot.partyHp[1]=0;dead.runtime.update(deadShot);assert.equal(dead.runtime.size,0);
const zero=fixture();zero.runtime.update(shot({clock:820,p:.82,event:{...absorbed,absorbed:0}}));assert.equal(zero.runtime.size,0,'ordinary damage cannot invent shield resonance');
const quality=fixture();quality.runtime.update(shot({event}));quality.settings.quality='off';quality.runtime.update(shot({clock:520,event}));assert.equal(quality.runtime.size,0);assert(quality.sprites.every(value=>value.destroyed));
const travel=fixture();travel.runtime.update(shot({event}));travel.runtime.update({...shot({clock:520,event}),journey:{moving:true,camera:0}});assert.equal(travel.runtime.size,0);
const bounds=fixture();for(let token=0;token<400;token++)bounds.runtime.update(shot({event,token}));assert(bounds.runtime.size<=48);assert(bounds.runtime.snapshot().seen<=256);assert(bounds.runtime.snapshot().history.length<=32);bounds.runtime.destroy();assert.equal(bounds.runtime.size,0);assert(bounds.sprites.every(value=>value.destroyed));bounds.runtime.update(shot({event,token:9999}));assert.equal(bounds.runtime.size,0);
console.log(JSON.stringify({status:'PASS',realEngineSkills:engineSkills,allNativeFrames:frames,actualRecipientsOnly:true,noEmptyShieldEffects:true,enemyAndAllyTiming:true,absorbedOnlyResonance:true,lateTextureExpiry:true,deduplication:true,pauseClock:true,cameraAndElevation:true,normalBlend:true,boundedLifecycle:true,noDBOrServerWrites:true}));

