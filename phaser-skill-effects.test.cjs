/* Exercise the active native scene and its immutable timeline. No HTTP or saves. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{EventEmitter}=require('node:events');
const E=require('./engine'),M=require('./combat-motion'),F=require('./combat-feedback');
const recent=[require('./sd-character-motion'),require('./raphael-motion')];
const host={dataset:{}},ctx={console,performance:{now:()=>0},document:{hidden:false,getElementById:id=>id==='scene'?host:null,querySelector:()=>null,querySelectorAll:()=>[]},
 Phaser:{Scene:class{},BlendModes:{ADD:1},WEBGL:2},IdleEngine:E,CombatMotion:M,CombatFeedback:F,JourneyDirector:require('./journey'),PhaserBattleAssets:require('./phaser-assets'),SignatureSkillDesign:require('./signature-skill-design'),
 HighPriestMotion:require('./high-priest-motion'),DragonKnightMotion:require('./dragonknight-motion'),RPGCharacterMotion:require('./rpg-character-motion'),
 RecentCharacterPack:{owns:value=>recent.some(p=>p.owns(typeof value==='string'?value:value?.job)),provider:job=>{const motion=recent.find(p=>p.owns(job));return motion?{motion}:null;},packetDuration:(event,base)=>recent.reduce((ms,p)=>p.packetDuration(event,ms),base),holdAfter:event=>Math.max(...recent.map(p=>p.holdAfter(event))),pose:(hero,...args)=>recent.find(p=>p.owns(hero.job)).pose(hero,...args)},
 fetch(){throw Error('No network');},localStorage:{setItem(){throw Error('No saves');}}};
ctx.globalThis=ctx;vm.createContext(ctx);for(const file of ['phaser-timeline.js','phaser-battle.js'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
let checks=0;const check=(condition,message)=>{assert(condition,message);checks++;};
check(ctx.BattleArt.presentationSpeedMultiplier===1&&ctx.BattleArt.setPresentationSpeedMultiplier(2)&&ctx.BattleArt.presentationSpeedMultiplier===2,'battle presentation exposes the future 2x speed multiplier');check(ctx.BattleArt.setPresentationSpeedMultiplier(4)&&ctx.BattleArt.setPresentationSpeedMultiplier(8),'battle presentation accepts future 4x and 8x multipliers');check(!ctx.BattleArt.setPresentationSpeedMultiplier(3),'unsupported presentation multipliers are rejected');ctx.BattleArt.setPresentationSpeedMultiplier(1);
class Object2D{
 constructor(type,x=0,y=0,key=''){Object.assign(this,{type,x,y,key,width:256,alpha:1,scaleX:1,scaleY:1,visible:true,draws:[],destroyed:false});this.anims={setCurrentFrame:f=>{this.frame=f;return this;}};}
 setPosition(x,y){this.x=x;this.y=y;return this;}setDepth(depth){this.depth=depth;return this;}setAlpha(alpha){this.alpha=alpha;return this;}setScale(x,y=x){this.scaleX=x;this.scaleY=y;return this;}setVisible(visible){this.visible=visible;return this;}
 setOrigin(){return this;}setCrop(...crop){this.crop=crop;return this;}setScrollFactor(){return this;}setStrokeStyle(){return this;}setFontSize(){return this;}setRotation(){return this;}setBlendMode(mode){this.blendMode=mode;return this;}on(){return this;}play(key){this.played=key;return this;}
 destroy(){this.destroyed=true;}clear(){this.draws=[];return this;}
}
for(const method of ['lineStyle','fillStyle','strokeEllipse','strokeCircle','lineBetween','beginPath','moveTo','lineTo','closePath','strokePath','arc','fillRect','fillCircle','fillTriangle'])Object2D.prototype[method]=function(...args){this.draws.push({method,args});return this;};
function fixture(){
 const scene=new ctx.IdleSaviorBattleScene(),objects=[],timers=new Set(),tweens=new Set(),animations=new Map();let clock=0;
 scene.add=Object.fromEntries(['graphics','text','sprite','ellipse','rectangle','image','circle'].map(type=>[type,(x,y,key)=>{const object=new Object2D(type,x,y,key);objects.push(object);return object;}]));
 scene.textures={exists:()=>true};scene.anims={exists:key=>animations.has(key),get:key=>animations.get(key),create:config=>{const anim={...config,frames:config.frames.map((f,index)=>({...f,index:index+1}))};animations.set(config.key,anim);return anim;}};
 scene.time={timeScale:1,delayedCall:(ttl,fn)=>{const timer={at:clock+ttl,fn,remove(){timers.delete(timer);}};timers.add(timer);return timer;}};
 scene.tweens={timeScale:1,add:config=>{const tween={...config,start:clock};tweens.add(tween);return tween;},killTweensOf:object=>{for(const tween of tweens)if(tween.targets===object)tweens.delete(tween);}};
 scene.cameras={main:{shakes:[],setBackgroundColor(){},setViewport(){},shake(...args){this.shakes.push(args);},resetFX(){}}};scene.events=new EventEmitter();scene.scale={on(){}};scene.game={renderer:{type:2}};
 scene.createFallbacks=()=>{};scene.registerAnimations=()=>{};scene.create();
 scene.advance=ms=>{clock+=ms;for(const tween of [...tweens]){const t=Math.min(1,(clock-tween.start)/(tween.duration||1));if(tween.fxProgress!==undefined)tween.targets.fxProgress=t;if(tween.alpha!==undefined)tween.targets.alpha=1-t;tween.onUpdate?.();if(t===1)tweens.delete(tween);}for(const timer of [...timers])if(timer.at<=clock){timers.delete(timer);timer.fn();}};
 return {scene,objects,timers,tweens};
}
function stateFor(job){const state=E.fresh(),hero={...state.heroes[0],id:1,job,level:100,tier:5};state.heroes=[hero];state.party=[1];state.paused=false;state.stage=1;state.battle={enemies:[{id:'green_slime',kind:'slime',key:'target',hp:90,max:100,hpBefore:100,hpAfterOpening:100,wasAlive:true}],partyHp:[100],partyShield:[0],stage:1};return state;}
function packetFor(state,skill){return {sequence:1,enemy:{...state.battle,stage:1},attacks:[{id:1,job:state.heroes[0].job,damage:10,element:'holy',impacts:[{id:'target',damage:10}],skill}],partyHpBefore:[100],partyHpAfterOpening:[100],partyHpAfterAttacks:[100],partyHpAfter:[100],partyShieldBefore:[0],partyShieldAfterOpening:[0],partyShieldAfterAttacks:[0],partyShieldAfter:[0],enemyAttackers:[],itemEffects:[]};}
// A long packet must retain its skill sheet at the actual hit and through a readable fade.
ctx.BattleArt.configureEffects({quality:'high'});F.configure(false);
check(M.presentation.effectScale===.60,'skill and support effects use the enlarged presentation scale');
const native=fixture(),state=stateFor('mage'),packet=packetFor(state,{name:'작은 불꽃',kind:'fire',rank:1,color:'#ffad71'}),before=JSON.stringify(packet),timeline=new ctx.PhaserTimeline.Timeline();timeline.enqueue(packet);timeline.current.duration=3000;
let shot;function to(ms){while(timeline.clock<ms){const dt=Math.min(20,ms-timeline.clock);native.scene.advance(dt);shot=timeline.update(state,dt);native.scene.signals(shot);}return shot;}
to(840);check(native.scene.skillCasts===1,'cast sigil starts with the legacy actor action at .28');
to(900);check(!native.objects.some(o=>o.played==='sorcerer-skill-1'),'sheet is not prematurely emitted at the old fixed .30');
to(1280);check(native.objects.some(o=>o.played==='sorcerer-skill-1'&&!o.destroyed),'provided skill sheet starts 160ms before hit');
to(1440);check(native.objects.some(o=>o.played==='sorcerer-skill-1'&&!o.destroyed),'provided sheet remains visible at actual damage judgment');check(native.scene.skillHits===1,'one target glyph is emitted at .48');check(native.scene.skillHistory.at(-1).targets[0]==='target','impact targets the server-reported enemy');
const sheet=native.objects.find(o=>o.played==='sorcerer-skill-1'&&!o.destroyed),expires=native.scene.effectTimers.get(sheet)?.at;check(sheet?.scaleX===110*.60/256,'provided skill sheet renders at the larger presentation scale');check(expires>1600+150,'provided skill sheet remains through the longer fade window');
to(1600);check(native.scene.skillHits===1&&native.scene.skillCasts===1,'continued render never repeats cast or impact');check(JSON.stringify(packet)===before,'native FX never changes the caller packet');
native.scene.advance(2000);check(native.scene.effects.size===0&&native.timers.size===0,'all transient effects and timers expire');
// Every recently integrated pack receives hit feedback without another body sheet.
for(const [job,animation]of [['grandmaster',undefined],['high_priest','cast'],['paladin','holy_strike'],['shaman','soul_arrow'],['priest_sd','skill_holy_bolt'],['sword_saint','skill_moon_cut'],['raphael','skill_lance']]){
 const fx=fixture(),s=stateFor(job),event=packetFor(s,{name:job==='grandmaster'?'용창 연격':'테스트 스킬',animation,rank:3}),m=new ctx.PhaserTimeline.Timeline();m.enqueue(event);let casts=0,hits=0;
 const expected=ctx.PhaserTimeline.skillCastAt(m.current.attacks[0],m.current);
 check(expected>=0&&expected<=.48,job+' cast phase comes from source timing');
 for(let i=0;i<150&&m.clock<m.current.duration*.51;i++){fx.scene.advance(20);const q=m.update(s,20);casts+=q.signals.filter(c=>c.kind==='skill-cast').length;hits+=q.signals.filter(c=>c.kind==='hero').length;fx.scene.signals(q);}
 check(casts===1&&hits===1&&fx.scene.skillCasts===1&&fx.scene.skillHits===1,job+' gets one cast and one hit cue');check(fx.scene.skillHistory.at(-1).targets.includes('target'),job+' shows target feedback');check(!fx.objects.some(o=>o.type==='sprite'&&o.played),job+' does not spawn duplicate character or authored sheets');fx.scene.clearEffects();
}
// Healing/shields/buffs are located on actual allies, never inferred from class rank.
const support=fixture(),a={id:1,job:'raphael',skill:{name:'은총',rank:4,heals:[{id:2,amount:20}],shields:[{id:3,amount:40}],buffs:[{id:1,power:.1}]}},supportShot={token:9,p:.48,journey:{camera:50},active:[{id:1},{id:2},{id:3}],heroPoses:[{x:100,y:300},{x:200,y:300},{x:300,y:300}],pack:[],enemyPoses:[]};
support.scene.skillImpact(a,supportShot.heroPoses[0],supportShot);check(support.objects.filter(o=>o.type==='graphics'&&o.skillFx).map(o=>o.x).sort().join(',')==='150,250,350','heal, shield and buff use exact server ally IDs and camera offset');support.scene.clearEffects();
// Compact and reduced settings retain legible static symbols with fewer draw calls.
ctx.BattleArt.configureEffects({quality:'low'});const compact=fixture();compact.scene.impactGlyph(500,270,{color:0xffcc88,rank:4},'fire');const lowGlyph=compact.objects.at(-1);check(![...compact.tweens].some(t=>t.fxProgress!==undefined),'compact effect has no moving geometry');
ctx.BattleArt.configureEffects({quality:'high'});F.configure(true);const reduced=fixture();reduced.scene.impactGlyph(500,270,{color:0xffcc88,rank:4},'fire');check(![...reduced.tweens].some(t=>t.fxProgress!==undefined),'reduced motion keeps a static hit symbol');reduced.scene.burst(500,270,'fire',true);check(reduced.scene.effects.size===4,'reduced motion bounds spark count');
ctx.BattleArt.configureEffects({quality:'off'});const quiet=fixture();quiet.scene.castSkill(packet.attacks[0],{x:100,y:300},{...shot,p:.28});quiet.scene.skillImpact(packet.attacks[0],{x:100,y:300},shot);quiet.scene.burst(500,270);quiet.scene.sheetFX('fx-support',0,100,300);check(quiet.scene.effects.size===0,'off setting suppresses skill glyphs, provided sheets and sparks');
ctx.BattleArt.configureEffects({quality:'high'});F.configure(false);const bounded=fixture();for(let i=0;i<140;i++)bounded.scene.tracked(new Object2D('graphics'),1000);check(bounded.scene.effects.size===80&&bounded.timers.size===80,'object culling also removes its lifetime timer');ctx.BattleArt.configureEffects({quality:'off'});check(bounded.scene.effects.size===0&&bounded.timers.size===0&&bounded.tweens.size===0,'quality change immediately clears existing transient effects');
ctx.BattleArt.configureEffects({quality:'high'});const stopped=fixture();stopped.scene.impactGlyph(500,270,{color:0xffcc88,rank:4},'holy');ctx.BattleArt.reset();check(stopped.scene.effects.size===0&&stopped.timers.size===0&&stopped.tweens.size===0,'battle reset removes effects, timers and their tweens');
console.log('phaser-skill-effects: '+checks+' native timing, targeting, pack, quality and lifetime checks passed');
module.exports={ctx,fixture,stateFor,packetFor,Object2D,E,M,F};
