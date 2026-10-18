/* Authored presentation timing for the replacement saint sprites.
   The existing packet's .48 is the only damage cue; these offsets never
   schedule an attack, change a cooldown or invoke the combat engine. */
(function(root){
'use strict';
let data=root.SaintsCompleteAssets;
if(!data&&typeof module!=='undefined'&&module.exports){const loaded=require('./saints-complete-assets.js');data=root.SaintsCompleteAssets||loaded;}
if(!data)return;
const variants=Array.isArray(data.variants)?data.variants:Object.entries(data.variants||{}).map(([key,value])=>({key,...value}));
const fallbackMemory=new Map(),heroImpact=.48,enemyImpact=.82;
const aliases={attack:'basic_attack',cast:'skill_cast',skill:'skill_cast',ultimate:'special_skill',hurt:'hit',heal:'buff',shield:'buff',dodge:'guard',battle_idle:'idle',back_walk:'walk',windup:'idle'};
const loops=new Set(['idle','walk','run']);
// The supplied clip metadata has no engine events. These are visual pose
// release indices, aligned to an already-authoritative packet impact.
const impactFrames={basic_attack:3,attack_variant:3,skill_cast:4,special_skill:7,buff:4,debuff:4};
const names={saint:{'빛의 치유':'buff','천사의 축복':'buff','신성한 심판':'skill_cast','천국의 문':'buff','천상의 강림':'special_skill'},fallen:{'타락의 구속':'skill_cast','어둠의 치유':'buff','타락한 날개':'buff','저주받은 심판':'debuff','영원의 제단':'buff','흑화한 천벌':'special_skill'}};
const jobOf=value=>typeof value==='string'?value:value?.job;
const owns=value=>['saint','fallen'].includes(jobOf(value));
function variant(value='saint'){
 const supplied=root.SaintsCompleteArt?.variant(value);if(supplied)return supplied;
 const byKey=typeof value==='string'&&variants.find(v=>v.key===value);if(byKey)return byKey;
 const job=jobOf(value),tier=Number(value?.tier)||4,available=variants.filter(v=>v.job===job);
 return available.find(v=>v.tiers?.includes(tier))||available.find(v=>Array.isArray(v.tiers)&&(Math.min(...v.tiers)>=8)===(tier>=8))||available[0]||null;
}
function clips(value='saint'){return variant(value)?.actions||{};}
function resolve(value,name){const available=clips(value);return available[name]?.length?name:available[aliases[name]]?.length?aliases[name]:available.idle?.length?'idle':null;}
function argumentsFor(value,name){return name===undefined?['saint',value]:[value,name];}
function duration(value,name){[value,name]=argumentsFor(value,name);const key=resolve(value,name);return (clips(value)[key]||[]).reduce((sum,frame)=>sum+(Number(frame.duration)||100),0);}
function impact(value,name){[value,name]=argumentsFor(value,name);const key=aliases[name]||name,count=clips(value)[resolve(value,name)]?.length||0;return Math.min(Math.max(0,count-1),impactFrames[key]??Math.floor(count/2));}
function strike(value,name){[value,name]=argumentsFor(value,name);return (clips(value)[resolve(value,name)]||[]).slice(0,impact(value,name)).reduce((sum,frame)=>sum+(Number(frame.duration)||100),0);}
function frame(value,name,elapsed){
 if(elapsed===undefined){elapsed=name;name=value;value='saint';}
 const frames=clips(value)[resolve(value,name)]||[];if(!frames.length)return 0;
 const total=duration(value,name),loop=loops.has(aliases[name]||name);let time=Math.max(0,Number(elapsed)||0);if(loop&&total>0)time%=total;
 for(let i=0;i<frames.length;i++){const ms=Number(frames[i].duration)||100;if(time<ms-1e-7||i===frames.length-1)return i;time-=ms;}return 0;
}
function action(attack,hero){
 const owner=hero||attack||'saint',job=jobOf(owner),skill=attack?.skill;
 if(!skill)return resolve(owner,(Number(attack?.swings)||1)>1?'attack_variant':'basic_attack');
 if(skill.animation&&clips(owner)[skill.animation]?.length)return skill.animation;
 if(skill.ultimate)return resolve(owner,'special_skill');
 const named=names[job]?.[skill.name];if(named)return resolve(owner,named);
 if(skill.curse>0||skill.kind==='debuff')return resolve(owner,'debuff');
 if(skill.healing>0||skill.shield>0||skill.revive>0||skill.heals?.length||skill.shields?.length||['heal','shield','buff'].includes(skill.kind))return resolve(owner,'buff');
 return resolve(owner,'skill_cast');
}
function packetDuration(event,base=900){let ms=Math.max(0,Number(base)||0);for(const attack of event?.attacks||[])if(owns(attack)){const name=action(attack),hit=strike(attack,name);ms=Math.max(ms,hit/heroImpact,(duration(attack,name)-hit)/(1-heroImpact));}return Math.ceil(ms);}
function holdAfter(event){let ms=0;for(const attack of event?.attacks||[])if(owns(attack)){
 if(event?.enemy?.hp<=0)ms=Math.max(ms,duration(attack,'victory'));
 if(event.target===attack.id&&event.retaliation>0){const index=event.partyIds?.indexOf(attack.id)??-1;ms=Math.max(ms,duration(attack,index>=0&&event.partyHpAfter?.[index]<=0?'death':'hit'));}
}return ms;}
function preview(value,name='idle',elapsed=0){const state=resolve(value,name);return {state,frame:frame(value,state,elapsed),elapsed:Math.max(0,Number(elapsed)||0),loop:loops.has(state),sourceFacing:'right'};}
function pose(hero,q,event,hp,clock,memory=fallbackMemory,journey={}){
 if(!owns(hero))return q?.animation||{state:'idle',frame:0,loop:true};
 const time=Math.max(0,Number(clock)||0);let track=memory.get(hero.id);
 if(!track){track={entry:time,variant:variant(hero)?.key};memory.set(hero.id,track);}
 if(track.variant!==variant(hero)?.key){track.variant=variant(hero)?.key;delete track.action;delete track.victory;track.entry=time;}
 const result=(name,start=0)=>preview(hero,name,time-start);
 if(hp<=0){if(track.death===undefined)track.death=time;delete track.action;return result('death',track.death);}delete track.death;
 if(journey.moving){delete track.action;delete track.victory;delete track.hit;delete track.entry;return result(journey.retry?'run':'walk');}
 const eventStart=Number(event?.start)||0,eventDuration=Math.max(0,Number(event?.duration)||0);
 const hurtAt=eventStart+enemyImpact*eventDuration;
 if(event&&event.target===hero.id&&event.retaliation>0&&time>=hurtAt&&track.hitToken!==event.token){track.hitToken=event.token;track.hit=hurtAt;}
 if(track.hit!==undefined&&time<track.hit+duration(hero,'hit'))return result('hit',track.hit);
 const attack=event?.attacks?.find(value=>value.id===hero.id);
 if(attack){
  delete track.entry;
  const name=action(attack,hero),start=eventStart+heroImpact*eventDuration-strike(hero,name),end=start+duration(hero,name);
  if(time>=start&&time<end)track.action={name,start,end,token:event.token};
  if(time>=end&&event.enemy?.hp<=0&&track.victoryToken!==event.token){track.victoryToken=event.token;track.victory=end;}
 }
 if(track.victory!==undefined&&event&&track.victoryToken!==event.token)delete track.victory;
 if(track.action&&time<track.action.end)return result(track.action.name,track.action.start);
 if(track.victory!==undefined)return result('victory',track.victory);
 if(q?.moving){delete track.entry;return result('walk');}
 // Only a quiet, newly visible sprite uses entry. Showcase/select/emotion
 // animations remain explicitly previewable rather than inventing timers.
 if(track.entry!==undefined&&time<track.entry+duration(hero,'entry'))return result('entry',track.entry);
 delete track.entry;return result('idle');
}
const api={owns,supports:owns,variant,clips,aliases,impactFrames,duration,impact,strike,action,frame,packetDuration,holdAfter,preview,pose};
root.SaintsCompleteMotion=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
