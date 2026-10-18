/* Supplied Barrier Mage VFX follow actual server recipients and the presentation clock. */
(function(root){
'use strict';
const A=root.BarrierMageAssets||(typeof module!=='undefined'&&module.exports?require('./barrier-mage-assets.js'):null);if(!A)return;
const positive=value=>Number.isFinite(Number(value))&&Number(value)>0;
const validId=id=>typeof id==='string'?id.length>0:typeof id==='number'&&Number.isFinite(id);
const handled=value=>!!(value?.alreadyProvided||value?.alreadyHandled);
function collect(attack){
 if(attack?.job!=='barrier_mage'||handled(attack)||handled(attack?.skill))return [];
 const binding=A.effectForAttack(attack);if(!binding)return [];const recipients=new Map();
 if(binding.target==='enemy')for(const hit of (Array.isArray(attack.impacts)?attack.impacts:[]).slice(0,24)){if(validId(hit?.id)&&positive(hit.damage)&&!handled(hit))recipients.set(hit.id,{id:binding.id,kind:'enemy',targetId:hit.id,sourceHeroId:attack.id,phase:.48});}
 else for(const [key,amount]of [['shields','amount'],['heals','amount'],['buffs','power']])for(const row of (Array.isArray(attack.skill?.[key])?attack.skill[key]:[]).slice(0,24)){if(validId(row?.id)&&positive(row[amount])&&!handled(row)&&(binding.target!=='self'||row.id===attack.id))recipients.set(row.id,{id:binding.id,kind:'ally',targetId:row.id,sourceHeroId:attack.id,phase:.48});}
 return [...recipients.values()];
}
function pointFor(entry,shot,options={}){
 if(options.point){const point=options.point(entry,shot);return point&&Number.isFinite(point.x)&&Number.isFinite(point.y)?point:null;}
 const list=entry.kind==='enemy'?shot.pack:shot.active,index=list?.findIndex(value=>(entry.kind==='enemy'?value.key:value.id)===entry.targetId);if(!(index>=0))return null;
 if(entry.kind==='ally'&&Array.isArray(shot.partyHp)&&!(shot.partyHp[index]>0))return null;
 const pose=(entry.kind==='enemy'?shot.enemyPoses:shot.heroPoses)?.[index];if(!pose||!Number.isFinite(pose.x)||!Number.isFinite(pose.y))return null;
 return {x:pose.x+(Number(shot.journey?.camera)||0),y:pose.y-(Number(pose.elevation)||0),depth:pose.y+.7,flip:pose.facing==='left'};
}
function impactAt(shot,phase){const duration=Number(shot.event?.duration)>0?Number(shot.event.duration):1000;return Number.isFinite(shot.event?.start)?shot.event.start+phase*duration:shot.clock-(Number(shot.p)-phase)*duration;}
function create(scene,options={}){
 const active=new Map(),seen=new Map(),history=[];let disposed=false;
 const quality=()=>typeof options.quality==='function'?options.quality():(options.quality??'high');
 function remember(key){seen.set(key,true);while(seen.size>256)seen.delete(seen.keys().next().value);}
 function release(handle){if(!handle||!active.has(handle.key))return;active.delete(handle.key);handle.sprite.destroy();}
 function clear(){for(const handle of [...active.values()])release(handle);}
 function scaleFor(entry,shot,frame){const source=shot.active?.find(hero=>hero.id===entry.sourceHeroId),fallback=(Number(A.resourceGet(source)?.displayScale)||1)*(Number(root.CombatMotion?.presentation?.heroScale)||.57),provided=typeof options.scale==='function'?options.scale(entry.sourceHeroId,shot):options.scale,scale=Number(provided)>0?Number(provided):fallback;return scale*(Number(frame.scale)||1.5);}
 function validTexture(frame){if(!frame||!scene.textures?.exists?.(frame.texture))return false;const texture=scene.textures.get?.(frame.texture);return !texture?.has||texture.has(frame.frame);}
 function emit(entry,shot,token,sourceKey){
  const key=String(token)+':'+String(sourceKey)+':'+entry.id+':'+entry.kind+':'+String(entry.targetId);if(seen.has(key))return;
  const at=impactAt(shot,entry.phase),age=Number(shot.clock)-at,duration=A.effectDuration(entry.id);if(!Number.isFinite(age)||age<0)return;if(age>=duration){remember(key);return;}
  const point=pointFor(entry,shot,options);if(!point)return;
  const frame=A.effectFrameById(entry.id,age);if(!validTexture(frame))return;
  while(active.size>=48)release(active.values().next().value);remember(key);
  const sprite=scene.add.sprite(point.x,point.y,frame.texture,frame.frame);sprite.setOrigin(...frame.origin).setScale(scaleFor(entry,shot,frame)).setDepth(point.depth??point.y+.7).setAlpha(1);sprite.setFlipX?.(!!point.flip);sprite.setBlendMode?.(root.Phaser?.BlendModes?.NORMAL??0);sprite.skillFx=true;sprite.barrierMageVfx=true;
  const handle={key,token,entry,sprite,at,frame:frame.effectIndex,texture:frame.texture,scale:scaleFor(entry,shot,frame)};active.set(key,handle);
  history.push({token,assetId:entry.id,targetId:entry.targetId,sourceHeroId:entry.sourceHeroId,kind:entry.kind,phase:entry.phase,at});while(history.length>32)history.shift();
 }
 function update(shot){
  if(disposed||!shot)return;
  if(quality()==='off'||shot.journey?.moving){clear();return;}
  const clock=Number(shot.clock);if(!Number.isFinite(clock))return;
  for(const handle of [...active.values()]){
   const age=clock-handle.at,point=pointFor(handle.entry,shot,options),frame=A.effectFrameById(handle.entry.id,age);
   if(!point||!frame||!validTexture(frame)){release(handle);continue;}
   if(frame.effectIndex!==handle.frame||frame.texture!==handle.texture){handle.frame=frame.effectIndex;handle.texture=frame.texture;handle.sprite.setTexture(frame.texture,frame.frame);}
   handle.scale=scaleFor(handle.entry,shot,frame);handle.sprite.setOrigin(...frame.origin).setScale(handle.scale).setPosition(point.x,point.y).setDepth(point.depth??point.y+.7).setFlipX?.(!!point.flip);
  }
  const token=shot.token??shot.event?.token??shot.event?.sequence;if(token===undefined||token===null||!shot.event||!Number.isFinite(shot.p))return;
  if(shot.p>=.48)for(const attack of (shot.event.attacks||[]).slice(0,24))for(const entry of collect(attack))emit(entry,shot,token,attack.id);
  if(shot.p>=.82&&positive(shot.event.absorbed)&&validId(shot.event.target)){
   const source=shot.active?.find(hero=>hero.job==='barrier_mage'),index=shot.active?.findIndex(hero=>hero.id===shot.event.target);
   if(source&&index>=0&&shot.partyHp?.[index]>0)emit({id:'shield_resonance',kind:'ally',targetId:shot.event.target,sourceHeroId:source.id,phase:.82},shot,token,'absorb');
  }
 }
 function snapshot(){return {active:[...active.values()].map(handle=>({assetId:handle.entry.id,targetId:handle.entry.targetId,sourceHeroId:handle.entry.sourceHeroId,kind:handle.entry.kind,frame:handle.frame,token:handle.token,at:handle.at,x:handle.sprite.x,y:handle.sprite.y,scale:handle.scale})),history:history.map(entry=>({...entry})),seen:seen.size};}
 function destroy(){if(disposed)return;clear();seen.clear();history.length=0;disposed=true;}
 return {update,clear,snapshot,destroy,get size(){return active.size;}};
}
const api={collect,pointFor,impactAt,create};root.BarrierMageTargetVfx=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);

