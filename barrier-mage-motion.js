/* Native timing follows immutable server packets; this module never grants effects. */
(function(root){
'use strict';
const A=root.BarrierMageAssets||(typeof module!=='undefined'&&module.exports?require('./barrier-mage-assets.js'):null);if(!A)return;
const loops=new Set(['idle','walk','run']),releaseFrames=Object.freeze({basic_attack:3,attack_variant:3,skill_cast:4,special_skill:7,buff:4,debuff:4,guard:2});
const names=Object.freeze({'룬 탄환':'basic_attack','결계진':'skill_cast','결계 전개':'skill_cast','수호 방패':'guard','다중 보호막':'guard','다층 결계':'buff','결계 공명':'buff','봉인 결정':'debuff','봉인 수정':'debuff','수호 결계':'special_skill','수호의 대결계':'special_skill'});
const owns=A.owns,variant=A.variantOf,native=name=>A.aliases[name]||name;
function clips(value='barrier_mage'){return A.resourceGet(value)?.actions||{};}
function resolve(value,name){const available=clips(value);return available[native(name)]?.length?native(name):available[name]?.length?name:'idle';}
const metadata=(value,name)=>variant(value)?.clips?.[resolve(value,name)]||{};
const duration=(value,name)=>(clips(value)[resolve(value,name)]||[]).reduce((sum,frame)=>sum+(Number(frame.duration)||100),0);
function impact(value,name){const frames=clips(value)[resolve(value,name)]||[];return Math.min(Math.max(0,frames.length-1),releaseFrames[native(name)]??Math.floor(frames.length/2));}
const strike=(value,name)=>(clips(value)[resolve(value,name)]||[]).slice(0,impact(value,name)).reduce((sum,frame)=>sum+(Number(frame.duration)||100),0);
function frame(value,name,elapsed){const available=clips(value)[resolve(value,name)]||[],total=duration(value,name);let time=Math.max(0,Number(elapsed)||0);if((metadata(value,name).loop??loops.has(native(name)))&&total)time%=total;for(let index=0;index<available.length;index++){const ms=Number(available[index].duration)||100;if(time<ms-1e-7||index===available.length-1)return index;time-=ms;}return 0;}
function action(value,attack){const skill=attack?.skill,requested=skill?.animation||attack?.animation;if(requested&&clips(value)[requested]?.length)return resolve(value,requested);if(!skill)return resolve(value,(Number(attack?.swings)||1)>1?'attack_variant':'basic_attack');if(names[skill.name])return resolve(value,names[skill.name]);if(skill.ultimate)return resolve(value,'special_skill');if(skill.healing>0||skill.heals?.length||skill.buffs?.length)return resolve(value,'buff');if(skill.shield>0||skill.shields?.length)return resolve(value,'guard');if(skill.curse>0||skill.bindSeconds>0||skill.bindings?.length)return resolve(value,'debuff');return resolve(value,'skill_cast');}
function packetDuration(event,base=900){let ms=Math.max(0,Number(base)||0);for(const attack of event?.attacks||[])if(owns(attack.job)){const binding=A.effectForAttack(attack),tail=binding?A.effectDuration(binding.id):0;for(const item of Object.keys(A.data.variants||{})){const name=action(item,attack),hit=strike(item,name);ms=Math.max(ms,hit/.48,(duration(item,name)-hit)/.52,tail/.52);}}return Math.ceil(ms);}
function holdAfter(event){let ms=0;for(const attack of event?.attacks||[])if(owns(attack.job)){if(event.enemy?.hp<=0)ms=Math.max(ms,duration(attack.job,'victory'));if(event.target===attack.id&&event.retaliation>0){const i=event.partyIds?.indexOf(attack.id);ms=Math.max(ms,duration(attack.job,i>=0&&event.partyHpAfter?.[i]<=0?'death':'hit'));}}return ms;}
function pose(hero,q,event,hp,clock,memory,journey={}){
 const band=A.classKey(hero);let m=memory.get(hero.id);if(!m||m.band!==band){m={band,idleSince:clock,entryStart:clock};memory.set(hero.id,m);}
 const result=(name,start,details={})=>{name=resolve(hero,name);const elapsed=Math.max(0,clock-start),meta=metadata(hero,name);return {state:name,frame:frame(hero,name,elapsed),elapsed,loop:meta.loop??loops.has(name),held:!!meta.holdLast&&elapsed>=duration(hero,name),effectIds:[],...details};};
 if(hp<=0){if(m.death===undefined)m.death=clock;delete m.action;delete m.hit;delete m.victory;delete m.specialIdle;return result('death',m.death);}delete m.death;
 if(journey.moving){delete m.action;delete m.hit;delete m.victory;delete m.specialIdle;m.idleSince=clock;return result(journey.retry?'run':'walk',0);}
 if(event&&m.eventToken!==event.token){m.eventToken=event.token;delete m.victory;}
 const attack=event?.attacks?.find(value=>value.id===hero.id);
 if(attack){
  const name=action(hero,attack),hit=strike(hero,name),start=event.start+.48*event.duration-hit,binding=A.effectForAttack(attack),bodyEnd=start+duration(hero,name),selfEffect=binding?.target==='self'&&attack.skill?.shields?.some(entry=>entry.amount>0)?binding.id:null,end=Math.max(bodyEnd,selfEffect?start+hit+A.effectDuration(selfEffect):bodyEnd);
  if(clock>=start&&clock<end){m.action={name,start,end,token:event.token,effectIds:selfEffect?[selfEffect]:[],effectOffsets:selfEffect?{[selfEffect]:hit}:{}};delete m.specialIdle;m.idleSince=end;}
  if(clock>=end&&event.enemy?.hp<=0&&m.winToken!==event.token){m.winToken=event.token;m.victory=end;}
 }
 if(event&&event.target===hero.id&&event.retaliation>0&&clock>=event.start+.82*event.duration&&m.hitToken!==event.token){m.hitToken=event.token;m.hit=Math.max(event.start+.82*event.duration,m.action?.end||0);m.idleSince=m.hit+duration(hero,'hit');}
 if(m.action&&clock<m.action.end)return result(m.action.name,m.action.start,{effectIds:m.action.effectIds,effectOffsets:m.action.effectOffsets});
 if(m.hit!==undefined&&clock>=m.hit&&clock<m.hit+duration(hero,'hit'))return result('hit',m.hit);
 if(m.victory!==undefined&&event?.token===m.winToken)return result('victory',m.victory);
 if(q.moving){m.idleSince=clock;return result('walk',0);}
 if(m.entryStart!==undefined&&!event&&clock<m.entryStart+duration(hero,'entry'))return result('entry',m.entryStart);delete m.entryStart;
 if(m.specialIdle!==undefined){if(clock<m.specialIdle+duration(hero,'special_idle'))return result('special_idle',m.specialIdle,{effectIds:Number(hero.tier)>=8?['orbital_focus']:[],effectOffsets:{orbital_focus:0}});delete m.specialIdle;m.idleSince=clock;}
 if(clock-(m.idleSince??clock)>=8000){m.specialIdle=clock;return result('special_idle',clock,{effectIds:Number(hero.tier)>=8?['orbital_focus']:[],effectOffsets:{orbital_focus:0}});}
 return result('idle',m.idleSince||0);
}
const api={owns,variant,clips,resolve,duration,impact,strike,frame,action,packetDuration,holdAfter,pose,releaseFrames,names};
root.BarrierMageMotion=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);

