'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),Preview=require('./recent-packs-preview');
global.IdleEngine=require('./engine');global.CombatMotion=require('./combat-motion');global.CombatFeedback=require('./combat-feedback');global.JourneyDirector=require('./journey');
global.SDCharacterAssets=require('./sd-character-assets');global.SDCharacterMotion=require('./sd-character-motion');global.RaphaelAssets=require('./raphael-assets');global.RaphaelMotion=require('./raphael-motion');global.RecentCharacterPack=require('./recent-character-runtime');
const {Timeline}=require('./phaser-timeline');
let checked=0;
for(const [job,heal]of [['priest_sd',3],['sword_saint',3],['raphael',2]])for(const index of [-1,heal,4]){
 const {state,event}=Preview.makePacket(job,index),attack=event.attacks.find(a=>a.job===job),pack=global.RecentCharacterPack.provider(job),motion=pack.motion;
 assert.equal(state.heroes.length,3);assert.equal(state.heroes.find(h=>h.job===job).level,100);assert(state.battle.max>=1e12);
 if(index<0)assert(!attack.skill);if(index===heal)assert(attack.skill.heals.length);if(index===4)assert(attack.skill.ultimate);
 const saved=JSON.stringify(state),packet=JSON.stringify(event),timeline=new Timeline();timeline.enqueue(event);timeline.update(state,0);
 const point=timeline.current.duration*.48;while(timeline.clock<point)timeline.update(state,Math.min(100,point-timeline.clock));
 const i=timeline.last.active.findIndex(h=>h.job===job),pose=timeline.last.heroPoses[i].animation,action=motion.action(job,attack);
 assert.equal(timeline.last.p,.48);assert.equal(pose.state,action);assert.equal(pose.frame,motion.impact(job,action),'authored impact frame must align with actual timeline judgment');
 assert.deepEqual(timeline.last.partyHp,event.partyHpAfterAttacks);assert.equal(JSON.stringify(state),saved);assert.equal(JSON.stringify(event),packet);checked++;
}
for(const reaction of ['hurt','death','victory']){const {event}=Preview.makePacket('raphael',-1,reaction);assert.equal(event.target,903);if(reaction==='hurt'){assert(event.retaliation>0);assert(event.partyHpAfter[0]>0);}if(reaction==='death')assert.equal(event.partyHpAfter[0],0);if(reaction==='victory')assert.equal(event.enemy.hp,0);}
const source=fs.readFileSync('recent-packs-preview.js','utf8');assert(!/\bfetch\s*\(|localStorage|sessionStorage|\/api\//.test(source));
// Drive the callback that Phaser Systems cached, rather than calling Scene.update directly.
const playback=Preview.makePacket('priest_sd',3),model=new Timeline();model.enqueue(playback.event);model.update(playback.state,0);
const layer={visible:true,setVisible(value){this.visible=value;}},scene={actors:new Map([['hero',{recentLayers:{front:layer}}]]),recentPending:new Set(),update(time,delta){model.update(playback.state,delta);},render(){layer.visible=true;},sys:{}};
scene.sys.sceneUpdate=scene.update;const originalCached=scene.sys.sceneUpdate;let speed=.5,effects=false,stops=0;
const controls=Preview.installSceneControls(scene,{speed:()=>speed,impact:()=>true,effects:()=>effects,snapshot:()=>model.last,paused:()=>playback.state.paused,onStop:()=>{playback.state.paused=true;stops++;}});
assert.equal(scene.sys.sceneUpdate,scene.update);assert.notEqual(scene.sys.sceneUpdate,originalCached);
scene.sys.sceneUpdate.call(scene,0,100);assert.equal(model.clock,50,'the actual cached callback applies slow playback');
for(let tick=1;tick<100&&!playback.state.paused;tick++)scene.sys.sceneUpdate.call(scene,tick*100,100);
assert.equal(stops,1);assert(playback.state.paused);assert.equal(model.last.p,.48,'the cached callback stops at the exact judgment');
const stoppedClock=model.clock;scene.sys.sceneUpdate.call(scene,10000,100);assert.equal(model.clock,stoppedClock);
playback.state.paused=false;scene.sys.sceneUpdate.call(scene,10100,100);assert.equal(stops,1);assert.equal(model.clock,stoppedClock+50,'resume advances beyond the stopped judgment');
scene.render(model.last);assert.equal(layer.visible,false,'source FX switch remains effective');effects=true;scene.render(model.last);assert.equal(layer.visible,true);
controls.resetImpact();speed=.25;scene.sys.sceneUpdate.call(scene,10200,100);assert.equal(model.clock,stoppedClock+75,'changing speed affects the cached callback');
console.log('PASS '+checked+' real-engine attack/heal/ultimate packets at .48 native impact frames, cached Scene callback speed/stop/resume, FX switch, reactions and no API/persistence.');
