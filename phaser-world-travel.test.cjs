'use strict';
// Native camera/backdrop/banner sampling using real progression descriptors; no HTTP or saves.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const E=require('./engine'),W=require('./world-progression'),F=require('./combat-feedback');
const context={console,IdleEngine:E,WorldProgression:W,JourneyDirector:require('./journey'),CombatMotion:require('./combat-motion'),CombatFeedback:F,Phaser:{Scene:class{},WEBGL:2},document:{getElementById:()=>null},performance:{now:()=>0}};
context.globalThis=context;vm.createContext(context);for(const file of ['world-scene.js','phaser-timeline.js','phaser-battle.js'])vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
class Object2D{
 constructor(type,x,y,key,style){Object.assign(this,{type,x,y,key,style,alpha:1,visible:true,frame:{source:{width:810,height:430}}});}
 setPosition(x,y){this.x=x;this.y=y;return this;}setTexture(key){this.key=key;return this;}setAlpha(value){this.alpha=value;return this;}setVisible(value){this.visible=value;return this;}setText(value){this.text=value;return this;}
 setScrollFactor(value){this.scrollFactor=value;return this;}setDepth(value){this.depth=value;return this;}setScale(value){this.scale=value;return this;}setOrigin(){return this;}setStrokeStyle(){return this;}clearTint(){this.tint=null;return this;}setTint(value){this.tint=value;return this;}clear(){this.paintCount=(this.paintCount||0)+1;return this;}fillStyle(){return this;}fillRect(){return this;}fillPoints(){return this;}fillEllipse(){return this;}
}
const native=new context.IdleSaviorBattleScene(),objects=[];native.add=Object.fromEntries(['graphics','image','rectangle','text'].map(type=>[type,(x,y,key,style)=>{const object=new Object2D(type,x,y,key,style);objects.push(object);return object;}]));
native.cameras={main:{setBackgroundColor(){},setViewport(){},setZoom(value){this.zoom=value;},setScroll(x,y){this.scroll=[x,y];},resetFX(){}}};native.textures={exists:()=>true};native.anims={create(){}};native.events={once(){}};native.scale={on(){}};native.game={renderer:{type:2}};native.createFallbacks=()=>{};native.registerAnimations=()=>{};native.create();
const state=E.fresh();state.stage=10;state.map='journey';W.ensure(state,{fresh:true});state.battle={stage:10,enemies:[],partyHp:[100]};
const timeline=new context.PhaserTimeline.Timeline();let shot=timeline.update(state,0);native.world(shot);native.travelBanner(shot);assert(!native.travelName.visible);assert(native.travelName.style.fontFamily.includes('SUIT Variable'),'banner reuses the locally loaded font');
const gradeState=Object.freeze({map:'journey',region:0}),gradeBefore=JSON.stringify(gradeState),woodland=context.BattleWorld.fieldTreatment(gradeState),veil=native.fieldVeil;
assert.equal(JSON.stringify(gradeState),gradeBefore,'field grading never alters progression');assert(Object.isFrozen(woodland));assert.equal(native.backdrops[0].tint,woodland.tint,'the real native backdrop receives the field grade');assert.equal(veil.depth,-250,'the field veil stays behind actors and the floor');assert.equal(veil.scrollFactor,0,'static scenery treatment does not drift across feet');
const paints=veil.paintCount;for(let n=0;n<120;n++)native.world(shot);assert.equal(native.fieldVeil,veil);assert.equal(veil.paintCount,paints,'a stable region does not allocate or repaint its haze each frame');
for(const value of [-1,0,1,2,3,4,5,99,NaN,Infinity]){const profile=context.BattleWorld.fieldTreatment({map:'journey',region:value});assert(profile.hazeAlpha>=0&&profile.hazeAlpha<=.12);assert(profile.floorAlpha>=0&&profile.floorAlpha<=.15);assert(Number.isInteger(profile.tint));}
assert.equal(context.BattleWorld.fieldTreatment({map:'relic',region:4}).id,'woodland');assert.equal(context.BattleWorld.fieldTreatment({map:'abyss',region:0}).id,'abyss');
const enemy={key:'slime-1',id:'green_slime',kind:'slime',hp:50,max:100,hpBefore:100,hpAfterOpening:100,wasAlive:true};state.stage=11;state.battle={stage:11,enemies:[enemy],partyHp:[80]};state.adventure.travelSerial=1;
const descriptor={...W.describe(11,'normal'),travelSerial:1},packet={sequence:1,partyIds:[1],enemy:{...state.battle,map:'journey',adventure:descriptor,travelSerial:1},attacks:[],partyHpBefore:[100],partyHpAfter:[80],enemyAttackers:[],itemEffects:[]};timeline.enqueue(packet);shot=timeline.update(state,100);
// Sample presentation time, independent of the approved slower playback baseline.
const objectCount=objects.length,travelHalfway=timeline.clock+800;while(timeline.clock<travelHalfway-1e-7){shot=timeline.update(state,Math.min(100,(travelHalfway-timeline.clock)/context.PhaserTimeline.basePlaybackRate));native.world(shot);native.travelBanner(shot);}
assert.equal(shot.journey.progress,.5);assert.deepEqual(native.cameras.main.scroll,[shot.journey.camera,0]);assert(shot.journey.camera>0);assert.equal(native.backdrops[0].key,'landscape-dawn');assert.equal(native.backdrops[1].key,'landscape-ruins');assert(native.backdrops[0].x<native.backdrops[1].x,'old and arriving landscapes physically slide along the path');assert.equal(native.backdrops[1].alpha,.5);
assert.equal(native.travelName.text,W.describe(11).name);assert.equal(native.travelDetails.text,'보통  ·  1 / 10 라운드  ·  1차 원정');assert(native.travelName.visible);assert.equal(native.travelName.alpha,1);assert.equal(native.travelName.scrollFactor,0,'banner stays readable while the camera travels');assert.equal(timeline.displayEnemy(state).hp,100,'incoming monsters retain pre-impact health while walking');assert.equal(shot.signals.length,0);
state.paused=true;const paused=shot.journey.progress;shot=timeline.update(state,100);native.travelBanner(shot);assert.equal(shot.journey.progress,paused);assert.equal(native.travelName.alpha,1);state.paused=false;
while(shot.journey.moving){shot=timeline.update(state,100);native.world(shot);native.travelBanner(shot);}assert.equal(shot.p,0);assert(!native.travelName.visible);assert.equal(objects.length,objectCount,'banner frames reuse four native objects');assert.equal(shot.journey.transition,1);
// Packet-origin special maps are rendered even when the live state differs.
native.world({...shot,journey:{...shot.journey,map:'relic'}});assert(native.backdrops.every(image=>image.key==='landscape-dawn'));native.world({...shot,journey:{...shot.journey,map:'abyss'}});assert(native.backdrops.every(image=>image.key==='landscape-abyss'));
// Selecting an earlier region still uses the arrival banner and camera direction.
const cameraBeforeReturn=shot.journey.camera;state.stage=1;state.battle={stage:1,enemies:[enemy],partyHp:[100]};state.adventure.travelSerial=2;state.adventure.travel={serial:2,reason:'select'};
shot=timeline.update(state,100);for(let i=0;i<8;i++)shot=timeline.update(state,100);
native.world(shot);native.travelBanner(shot);assert(shot.journey.regionTransition);assert(!shot.journey.retry);
assert(shot.journey.camera>cameraBeforeReturn,'earlier-region selection keeps the forward camera direction');
assert.equal(native.travelEyebrow.text,'새로운 지역으로','manual selection never claims the party was defeated');
assert.equal(native.travelName.text,W.describe(1).name);assert(shot.heroPoses.every(pose=>pose.facing==='right'));
F.configure(true);native.travelBanner({...shot,journey:{...shot.journey,regionTransition:true,banner:descriptor,progress:.5}});assert(!native.travelName.visible);F.configure(false);context.BattleArt.reset();assert(!native.travelPlate.visible);
console.log('PASS: real world metadata, native camera and landscape motion, one readable local-font banner, pause, travel health, persistent objects, reduced motion, special-map origin and reset.');
