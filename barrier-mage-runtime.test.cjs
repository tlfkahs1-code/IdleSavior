/* Pure native-animation/recipient routing checks. No DB, server or browser writes. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const sourceData=require('./barrier-mage-data.js'),requested=[],copy=value=>JSON.parse(JSON.stringify(value));
class TestImage{constructor(){this.complete=true;this.naturalWidth=2048;this.naturalHeight=2048;}set src(value){requested.push(value);this.onload?.();}}
const priorHeroes={'warrior:basic':{marker:'protected-swordsman'},'knight:basic':{marker:'protected-knight'},'grandmaster:dragon':{marker:'protected-dragon'}};
const context={Image:TestImage,BarrierMageData:sourceData,PhaserBattleAssets:{heroes:{...priorHeroes},atlases:[{texture:'protected-atlas'}],heroKey:h=>h.job==='grandmaster'?'grandmaster:dragon':h.job+':basic'}};
context.globalThis=context;vm.createContext(context);
const load=file=>vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),context,{filename:file});
const preloadBefore=JSON.stringify(context.PhaserBattleAssets.atlases);for(const file of ['barrier-mage-assets.js','barrier-mage-motion.js'])load(file);
const A=context.BarrierMageAssets,M=context.BarrierMageMotion,D=A.data;
assert(A&&M);assert.equal(requested.length,0,'descriptors do not request any PNG at startup');assert.equal(JSON.stringify(context.PhaserBattleAssets.atlases),preloadBefore,'new bands/effects stay out of startup preload');
for(const [key,definition]of Object.entries(priorHeroes))assert.equal(context.PhaserBattleAssets.heroes[key],definition,'existing class definition is retained: '+key);
assert(!A.owns('monk'));assert(!A.owns('warrior'));assert(A.owns('barrier_mage'));assert(!D.icons||Object.keys(D.icons).length===0,'no invented supplier icons');
assert.deepEqual([1,3,4,7,8,9].map(tier=>A.variantOf({job:'barrier_mage',tier}).key),['barrier_mage_tier1_3','barrier_mage_tier1_3','barrier_mage_tier4_7','barrier_mage_tier4_7','barrier_mage_tier8_9','barrier_mage_tier8_9']);
let bodyFrames=0,effectFrames=0,motions=0;
for(const [key,item]of Object.entries(D.variants)){
 assert.equal(Object.keys(item.actions).length,18);assert.equal(item.sourceVisibleHeight,190);assert(Math.abs(item.displayScale-141.474/190)<1e-9,'shared body-height scale keeps the high crown from shrinking her anatomy');
 for(const [name,frames]of Object.entries(item.actions)){
  motions++;let elapsed=0;for(let index=0;index<frames.length;index++){
   assert.equal(M.frame(key,name,elapsed),index);assert.equal(M.frame(key,name,elapsed+frames[index].duration-1),index);
   assert.equal(JSON.stringify(frames[index].origin),'[0.5,0.9375]');assert.equal(frames[index].sourceFacing,'right');assert.equal(frames[index].authoredFlip,false);
   elapsed+=frames[index].duration;bodyFrames++;
  }
  assert.equal(M.duration(key,name),item.clips[name].duration);assert.equal(M.frame(key,name,elapsed),item.clips[name].loop?0:frames.length-1);
 }
 const hero={id:1,job:'barrier_mage',tier:item.tiers[0],level:100},manifests=A.manifestsFor(hero,['idle','walk','attack','rune_bolt','barrier_circle','shield_panels','layered_rings','seal_crystals','guardian_dome']);
 assert(manifests.length>0);assert(manifests.some(file=>file.resourceType==='body'));assert(manifests.some(file=>file.resourceType==='effect'));
 assert(manifests.filter(file=>file.resourceType==='body').every(file=>file.variant===key),'only the selected band enters the lazy queue');
 const countBefore=requested.length;assert(A.portrait.ready(hero));assert.equal(requested.length,countBefore+1,'portrait loads one idle atlas for its selected growth band');
 const calls=[],canvas={save(){},restore(){},drawImage(...args){calls.push(args);}};assert(A.portrait.draw(canvas,hero,100,150,80));
 const f=A.resourceGet(hero).actions.idle[0],call=calls[0];assert.equal(call[1],f.rect[0]);assert.equal(call[3],f.rect[2]);assert.equal(call[5],100+(f.sourceRect[0]-192)*(80/190));assert.equal(call[6],150+(f.sourceRect[1]-360)*(80/190));
}
assert.equal(bodyFrames,348);assert.equal(motions,54);
for(const id of Object.keys(D.effects)){
 const clip=A.effectClip(id);assert.equal(clip.frames.length,16);assert.equal(A.effectDuration(id),640);assert.equal(clip.loop,false);
 for(let index=0;index<16;index++){
  const frame=A.effectFrameById(id,index*40),last=A.effectFrameById(id,index*40+39);
  assert.equal(frame.effectIndex,index);assert.equal(last.effectIndex,index);assert.equal(frame.duration,40);assert.equal(frame.scale,1.5);assert.equal(JSON.stringify(frame.origin),'[0.5,0.90625]');effectFrames++;
 }
 assert.equal(A.effectFrameById(id,-1),null);assert.equal(A.effectFrameById(id,640),null);assert.equal(A.effectFrameById(id,64000),null,'non-loop VFX never freeze on their last frame');
}
assert.equal(effectFrames,128);assert.equal(A.effectFrameById('not-a-supplier-effect',0),null);
const expected=[['rune_bolt','basic_attack','rune_bolt_hit','enemy'],['barrier_circle','skill_cast','barrier_circle','allies'],['shield_panels','guard','shield_panels','allies'],['layered_rings','buff','layered_rings','allies'],['seal_crystals','debuff','seal_crystals','enemy'],['guardian_dome','special_skill','guardian_dome','allies']];
let packets=0;
for(const [animation,state,effect,target]of expected){
 const hero={id:1,job:'barrier_mage',tier:8,level:100},attack={id:1,job:'barrier_mage',damage:42,skill:{animation,name:'server-defined-name',shields:[{id:1,amount:15}],heals:[{id:2,amount:20}]}};
 assert.equal(M.action(hero,attack),state);assert.equal(A.effectForAttack(attack).id,effect);assert.equal(A.effectForAttack(attack).target,target);
 const packet={token:packets+1,start:0,attacks:[attack],partyIds:[1,2],partyHpAfter:[80,70],target:2,retaliation:0,enemy:{hp:999}},before=JSON.stringify(packet);
 packet.duration=M.packetDuration(packet,900);const saved=JSON.stringify(packet),time=packet.duration*.48,memory=new Map();
 const pre=M.pose(hero,{x:300,y:340,moving:false},packet,80,time-.01,memory,{});assert.equal(pre.frame,M.impact(hero,state)-1,'last windup frame immediately precedes server impact');
 const pose=M.pose(hero,{x:300,y:340,moving:false},packet,80,time,memory,{});assert.equal(pose.state,state);assert.equal(pose.frame,M.impact(hero,state),'authored release frame aligns to immutable .48 impact');
 assert.equal(JSON.stringify(packet),saved);assert.equal(JSON.stringify(packet).replace(',"duration":'+packet.duration,''),before);assert.equal((packet.duration-time)>=640,true,'the recipient FX has its full native tail');
 assert.equal(pose.effectIds.length,0,'actual-target skills never duplicate caster effects');packets++;
}
assert.equal(A.effectForAttack({id:1,job:'barrier_mage'}).target,'enemy');assert.equal(A.effectForAttack({id:1,job:'warrior'}),null);
assert.equal(A.effectFrame({job:'barrier_mage',tier:8},'hit','front',0),null,'normal recoil never invents a shield absorb');
assert.equal(A.effectFrame({job:'barrier_mage',tier:8},'guard','front',0),null,'recipient shield never duplicates on caster');
assert.equal(A.effectFrame({job:'barrier_mage',tier:4},'special_idle','back',0,{effectIds:['orbital_focus']}),null);
assert.equal(A.effectFrame({job:'barrier_mage',tier:8},'special_idle','back',0,{effectIds:[]}),null);
assert.equal(A.effectFrame({job:'barrier_mage',tier:8},'special_idle','back',0,{effectIds:['orbital_focus']}).effectId,'orbital_focus');
assert.equal(A.effectFrame({job:'barrier_mage',tier:8},'special_idle','back',640,{effectIds:['orbital_focus']}),null);
const memory=new Map(),hero={id:7,job:'barrier_mage',tier:8,level:80},q={x:300,y:340,moving:false};let pose=M.pose(hero,q,null,10,0,memory,{});assert.equal(pose.state,'entry');
pose=M.pose(hero,q,null,10,8001,memory,{});assert.equal(pose.state,'special_idle');assert.equal(pose.effectIds[0],'orbital_focus');
const froze=copy(pose);assert.deepEqual(copy(M.pose(hero,q,null,10,8001,memory,{})),froze,'a paused presentation clock freezes the same native frame without wall-clock drift');
pose=M.pose(hero,q,null,0,9000,memory,{});assert.equal(pose.state,'death');assert.equal(M.pose(hero,q,null,0,20000,memory,{}).frame,5,'death holds the supplied last frame');
hero.tier=4;pose=M.pose(hero,q,null,10,20001,memory,{});assert.equal(memory.get(hero.id).band,A.classKey(hero),'a band change resets only presentation memory');assert.equal(hero.job,'barrier_mage');assert.equal(hero.level,80);

// Exercise the current shared Timeline with genuine engine packets, not only
// the provider's isolated pose helper. No running server or account is opened.
const E=require('./engine.js'),timelineContext={IdleEngine:E,GameData:require('./game-data.js'),BarrierMageData:sourceData,Image:TestImage,document:{hidden:false,getElementById:()=>null,querySelector:()=>null},performance:{now:()=>0},console};
timelineContext.globalThis=timelineContext;vm.createContext(timelineContext);
for(const file of ['monster-profiles.js','battlefield-layout.js','journey.js','combat-motion.js','combat-feedback.js','barrier-mage-assets.js','barrier-mage-motion.js','recent-character-runtime.js','phaser-timeline.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),timelineContext,{filename:file});
function actualPacket(cursor){
 const state=E.fresh();state.version=2;state.stage=10;state.advance=false;
 state.heroes=['barrier_mage','warrior','knight','mage','priest'].map((job,index)=>({...E.fresh().heroes[0],id:index+11,job,level:100,tier:4,cooldown:index?1000:0,skillCursor:cursor,flatHp:50000}));
 state.party=state.heroes.map(unit=>unit.id);state.battle=null;E.tick(state,0);
 state.battle.enemies.forEach(enemy=>{enemy.hp=enemy.max=1e10;enemy.nextAttackAt=100;});state.battle.hp=state.battle.max=state.battle.enemies.reduce((sum,enemy)=>sum+enemy.hp,0);state.battle.partyHp=state.heroes.map(unit=>Math.floor(E.stats(unit).hp*.5));
 let event;E.tick(state,1,packet=>event=packet,()=>.99);assert(event);assert.equal(event.attacks.find(attack=>attack.job==='barrier_mage')?.skill?.animation,E.skillDefs.barrier_mage.spells[cursor].animation);return {state,event};
}
function advanceTimeline(timeline,state,target,current){
 let result=current;while(timeline.clock<target-1e-7){const rate=timelineContext.PhaserTimeline.basePlaybackRate*timeline.speedMultiplier;result=timeline.update(state,Math.min(100,(target-timeline.clock)/rate));}return result;
}
function verifyTimeline(cursor,{forcedHomeWalk=false}={}){
 const {state,event}=actualPacket(cursor),original=JSON.stringify(event),attack=event.attacks.find(entry=>entry.job==='barrier_mage'),timeline=new timelineContext.PhaserTimeline.Timeline();
 assert(timeline.enqueue(event));let current=timeline.update(state,0);const impactAt=timeline.current.start+timeline.current.duration*.48,actionName=timelineContext.BarrierMageMotion.action(state.heroes[0],attack);
 current=advanceTimeline(timeline,state,impactAt-.01,current);assert.equal(current.heroPoses[0].animation.frame,timelineContext.BarrierMageMotion.impact(state.heroes[0],actionName)-1);assert.deepEqual(copy(current.partyHp),event.partyHpAfterOpening);assert.deepEqual(copy(current.partyShield),event.partyShieldAfterOpening);
 current=advanceTimeline(timeline,state,impactAt+.001,current);assert.equal(current.heroPoses[0].animation.state,actionName);assert.equal(current.heroPoses[0].animation.frame,timelineContext.BarrierMageMotion.impact(state.heroes[0],actionName));assert.deepEqual(copy(current.partyHp),event.partyHpAfterAttacks);assert.deepEqual(copy(current.partyShield),event.partyShieldAfterAttacks);assert.equal(current.heroPoses[0].facing,'right');
 current=advanceTimeline(timeline,state,timeline.current.start+timeline.current.duration*.95,current);assert.equal(current.heroPoses[0].facing,'right','shared Timeline keeps '+attack.skill.animation+' enemy-facing at .95 home return');
 const definition=timelineContext.BarrierMageAssets.resourceGet(state.heroes[0]),nativeFrame=definition.actions[current.heroPoses[0].animation.state][current.heroPoses[0].animation.frame];
 assert.equal(timelineContext.CombatMotion.heroFacingFlip(state.heroes[0],current.heroPoses[0].facing==='left',definition.reverseFacing,nativeFrame.authoredFlip,nativeFrame.sourceFacing),false,'the sampled native body renders without an unintended mirror');
 if(forcedHomeWalk)assert.equal(current.heroPoses[0].animation.state,'walk','the controlled legacy return path actually tests a walking pose');
 assert.equal(JSON.stringify(event),original,'Timeline preserves every field of the genuine server packet');
}
for(let cursor=0;cursor<6;cursor++)verifyTimeline(cursor);
// Preserve a regression fixture for providers that supply the historical
// left-facing return walk. This only injects presentation input in this VM;
// current support-class server definitions and real choreography stay intact.
const originalHeroPose=timelineContext.CombatMotion.hero;
timelineContext.CombatMotion.hero=function(unit,index,phase,...args){const result=originalHeroPose(unit,index,phase,...args);return unit.job==='barrier_mage'&&phase>=.70&&phase<.98?{...result,state:'walk',moving:true,facing:'left'}:result;};
for(let cursor=0;cursor<6;cursor++)verifyTimeline(cursor,{forcedHomeWalk:true});
timelineContext.CombatMotion.hero=originalHeroPose;

console.log(JSON.stringify({status:'PASS',realTimelineSkills:6,homeReturnFacingRight:true,legacyHomeDirectionRegression:true,bodyFrames,motions,effectFrames,effectClips:8,skillMappings:packets,fixedPivots:true,selectedBandLazyLoading:true,originalDurations:true,allVFXEndAfter640ms:true,actualRecipientRoutes:true,packetImpactUnchanged:true,noDBOrServerWrites:true}));

