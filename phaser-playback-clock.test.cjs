'use strict';
const assert=require('node:assert/strict');
const {ctx,fixture,stateFor,packetFor,F}=require('./phaser-skill-effects.test.cjs');
let checks=0,now=0,shot;
const check=(value,message)=>{assert(value,message);checks++;};
const host={dataset:{}};
ctx.performance.now=()=>now;
ctx.document.hidden=false;
const native=fixture();native.scene.render=value=>{shot=value;};
function submit(state){ctx.document.getElementById=()=>null;ctx.BattleArt.draw(state);ctx.document.getElementById=id=>id==='scene'?host:null;}
const state=stateFor('grandmaster');
const source=[1,2,3].map(sequence=>({...packetFor(state,{name:'홍염천룡참',ultimate:true,rank:6}),sequence}));
const before=JSON.stringify(source);
ctx.BattleArt.reset();ctx.BattleArt.configureEffects({quality:'high'});F.configure(false);submit(state);
source.forEach(event=>ctx.BattleArt.enqueue(event));
let faster=0,heroBoundary=0,enemyBoundary=0;
for(let frame=0;frame<600;frame++){
 native.scene.update(frame*20,20);
 const scale=shot.clockDelta/20;
 check(Math.abs(native.scene.tweens.timeScale-scale)<1e-9,'native movement and effect tweens use actual applied timeline delta');
 check(Math.abs(native.scene.time.timeScale-scale)<1e-9,'native effect lifetime timers use the same clock');
 check(Math.abs(native.scene.anims.globalTimeScale-scale)<1e-9,'native sprite effect animations use the same clock');
 check(Number.isFinite(scale)&&scale>=0&&scale<=3.000001,'applied playback rate is finite and bounded');
 faster+=scale>1?1:0;
 if(shot.signals.some(signal=>signal.kind==='hero')){check(shot.p===.48,'catch-up stops on the exact hero judgment frame');heroBoundary++;}
 if(shot.signals.some(signal=>signal.kind==='enemy')){check(shot.p===.82,'catch-up stops on the exact enemy judgment frame');enemyBoundary++;}
}
check(faster>0,'queued authored ultimate packets actually activate catch-up');
check(heroBoundary===3&&enemyBoundary===3,'each queued skill preserves one hero and one enemy impact boundary');
check(JSON.stringify(source)===before,'native clock integration does not modify authoritative packets');
native.scene.hitPause=34;
const previous=shot.clock;native.scene.update(12020,20);
check(shot.clock===previous&&native.scene.time.timeScale===0,'short hit hold pauses the timeline and every native lifetime clock together');
native.scene.update(12040,20);
check(shot.clock>previous&&Math.abs(native.scene.time.timeScale-shot.clockDelta/20)<1e-9,'remaining hold fraction resumes all clocks by the same amount');
state.paused=true;submit(state);const paused=shot.clock;native.scene.update(12060,20);
check(shot.clock===paused&&host.dataset.playbackFrozenReason==='paused','user pause is distinguished and freezes every visual clock');
state.paused=false;submit(state);native.scene.recentPending.add('test-pending-texture');native.scene.update(12080,20);
check(shot.clock===paused&&host.dataset.playbackFrozenReason==='loading-resources','resource wait is explicit rather than an unexplained frozen battle');
native.scene.recentPending.clear();ctx.document.hidden=true;native.scene.update(12100,20);
check(shot.clock===paused&&host.dataset.playbackFrozenReason==='hidden','hidden page does not advance visual feedback');
ctx.document.hidden=false;now=1000;native.scene.update(12120,20);
check(shot.clock===paused&&host.dataset.playbackFrozenReason==='awaiting-visible-frame','stale host frame is distinguishable from skill cooldown');
submit(state);native.scene.update(12140,20);
check(shot.clock>paused&&host.dataset.playbackFrozenReason==='','a fresh visible frame resumes the existing battle');
console.log('PASS native playback clock: '+checks+' checks; catch-up and timers agree, exact impact frames, fractional hit hold, pause/resource/visibility guards, immutable packets; no browser/network/save access');
