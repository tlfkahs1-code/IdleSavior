/* Native recipient accents. Read-only verdict packets; all time comes from shot.clock (ms). */
(function(root){
'use strict';
const strikeProfiles=Object.freeze({
 high_priest:Object.freeze({form:'feather',color:0xffd781,light:0xfff5d0,shade:0xcf9d50}),
 grandmaster:Object.freeze({form:'ember',color:0xff9c45,light:0xffe5a4,shade:0xec542e}),
 paladin:Object.freeze({form:'crescent',color:0x88d9ff,light:0xffedb3,shade:0x3e81ce}),
 shaman:Object.freeze({form:'spiral',color:0x79efc3,light:0xddc1ff,shade:0x9d6bd0}),
 priest_sd:Object.freeze({form:'feather',color:0xffe6ad,light:0xffffe2,shade:0xdcb2a4}),
 sword_saint:Object.freeze({form:'crescent',color:0x7ff3db,light:0xeaffff,shade:0x66aee6}),
 raphael:Object.freeze({form:'feather',color:0xb4efd2,light:0xfff4c6,shade:0x68bca3})
});
const durations=Object.freeze({buff:880,curse:760,strike:560}),compactDurations=Object.freeze({buff:320,curse:300,strike:240});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),positive=v=>Number.isFinite(v)&&v>0;
const validId=id=>typeof id==='string'?id.length>0:typeof id==='number'&&Number.isFinite(id);
const handled=value=>!!(value?.alreadyProvided||value?.alreadyHandled);
const ease=v=>{const p=clamp(v,0,1);return p*p*(3-2*p);};
function hash(value){let n=2166136261;for(const c of String(value)){n^=c.charCodeAt(0);n=Math.imul(n,16777619);}return n>>>0;}
function collect(attack,{skipStrike=false,skipKinds=[]}={}){
 if(!attack?.skill||handled(attack)||handled(attack.skill))return [];
 const skill=attack.skill,job=attack.job,skillId=skill.skillId??skill.id??skill.animation??skill.name??'skill',result=new Map();
 function add(kind,value){
  if(!validId(value?.id)||handled(value))return;
  const key=kind+':'+value.id,prior=result.get(key),entry={kind,id:value.id,job,skillId,seed:hash(attack.id+'|'+skillId+'|'+kind+'|'+value.id)};
  if(kind==='buff'){
   if(!positive(value.power))return;entry.power=Math.max(value.power,prior?.power||0);
   if(positive(value.duration))entry.duration=Math.max(value.duration,prior?.duration||0);
  }else{
   if(!positive(value.damage))return;entry.damage=Math.min(Number.MAX_VALUE,(prior?.damage||0)+value.damage);
   if(kind==='curse')entry.power=skill.curse;
  }
  result.set(key,entry);
 }
 for(const value of (Array.isArray(skill.buffs)?skill.buffs:[]).slice(0,24))add('buff',value);
 const impacts=(Array.isArray(attack.impacts)?attack.impacts:[]).slice(0,24);
 if(positive(skill.curse)&&!skipKinds.includes('curse'))for(const value of impacts)add('curse',value);
 if(!skipStrike&&strikeProfiles[job]&&(!Number.isFinite(skill.multiplier)||skill.multiplier>0))for(const value of impacts)add('strike',value);
 return [...result.values()];
}
function line(g,color,alpha,width=1){g.lineStyle(width,color,clamp(alpha,0,1));}
function fill(g,color,alpha){g.fillStyle(color,clamp(alpha,0,1));}
function ribbon(g,color,alpha,width,steps,sample){
 line(g,color,alpha,width);g.beginPath();
 for(let i=0;i<=steps;i++){const q=sample(i/steps);if(!i)g.moveTo(q.x,q.y);else g.lineTo(q.x,q.y);}g.strokePath();
}
function star(g,x,y,size,color,alpha){
 line(g,color,alpha,1.1);g.lineBetween(x-size,y,x+size,y);g.lineBetween(x,y-size*1.55,x,y+size*1.55);
 fill(g,color,alpha*.7);g.fillTriangle(x,y-size*.65,x-size*.35,y,x+size*.35,y);g.fillTriangle(x,y+size*.65,x-size*.35,y,x+size*.35,y);
}
function shard(g,x,y,size,angle,color,alpha){
 const ux=Math.cos(angle),uy=Math.sin(angle),nx=-uy,ny=ux;fill(g,color,alpha);
 g.fillTriangle(x+ux*size,y+uy*size,x-ux*size*.55+nx*size*.34,y-uy*size*.55+ny*size*.34,x-ux*size*.55-nx*size*.34,y-uy*size*.55-ny*size*.34);
}
function ground(g,color,light,a,t,animated){
 const grow=animated?.87+.16*ease(t/.32):1;
 line(g,color,.21*a,3);g.strokeEllipse(0,-1,60*grow,17*grow);
 line(g,light,.60*a,1);g.strokeEllipse(0,-1,52*grow,14*grow);
}
function buff(g,entry,t,a,animated,phase){
 const p=strikeProfiles[entry.job]||{color:0xa6efd1,light:0xfff0b0,shade:0x5da9a8},rise=animated?ease(t)*13:4;
 ground(g,p.color,p.light,a,t,animated);
 // Thin open ribbons and orbiting motes keep the recipient's body readable.
 const count=animated?3:2;
 for(let i=0;i<count;i++){
  const side=i%2?-1:1,offset=i===2?Math.PI:0;
  ribbon(g,i===1?p.light:p.color,(i===1?.69:.44)*a,i===1?1.35:1.8,animated?11:6,u=>{
   const angle=u*Math.PI*1.85+phase+offset+(animated?t*1.3:0);
   return {x:side*Math.cos(angle)*(19-u*5),y:-3-u*62-rise+Math.sin(angle)*5};
  });
 }
 const crownY=-64-rise;
 star(g,0,crownY,animated?4.4:3.3,p.light,.76*a);
 line(g,p.color,.62*a,1.2);g.lineBetween(-8,crownY+5,-4,crownY-1);g.lineBetween(8,crownY+5,4,crownY-1);
 if(!animated)return;
 for(let i=0;i<7;i++){
  const u=(t*.85+i/7)%1,angle=phase+i*2.399+t*.45,x=Math.cos(angle)*(18-u*4),y=-7-u*65-rise*.35;
  if(i%3===0)shard(g,x,y,2.5,angle,p.light,.72*a*(1-u*.25));
  else{fill(g,i%2?p.color:p.light,.63*a*(1-u*.25));g.fillCircle(x,y,i%2?1.35:1.8);}
 }
}
function curse(g,entry,t,a,animated,phase){
 const jade=entry.job==='shaman',color=jade?0xb88be7:0xd27ca4,light=jade?0xdbbcff:0xffb5ce,angle=phase+(animated?t*.65:0),radius=animated?21+ease(t)*5:23;
 line(g,color,.36*a,1.4);g.strokeEllipse(0,-1,48,13);
 // Broken arcs signify only the packet's attack-reduction curse, never binding.
 for(let layer=0;layer<(animated?2:1);layer++)for(let i=0;i<3;i++){
  const start=angle+i*Math.PI*2/3+layer*.45,r=radius+layer*7;
  ribbon(g,layer?color:light,(layer?.35:.76)*a,layer?1.1:1.7,animated?7:4,u=>{const theta=start+u*1.29;return {x:Math.cos(theta)*r,y:-33+Math.sin(theta)*r*.77};});
 }
 // Three small descending sigils live outside the torso silhouette.
 for(let i=0;i<(animated?3:2);i++){
  const theta=angle+i*Math.PI*2/3,x=Math.cos(theta)*(radius+5),y=-33+Math.sin(theta)*(radius+5)*.77;
  shard(g,x,y,3.5,theta+Math.PI*.5,color,.7*a);
 }
 line(g,light,.49*a,1.2);g.lineBetween(-6,-59,-2,-55);g.lineBetween(2,-55,6,-59);
 if(!animated)return;
 for(let i=0;i<5;i++){
  const u=(t*.8+i/5)%1,theta=phase+i*2.399;
  shard(g,Math.cos(theta)*(27+u*9),-31+Math.sin(theta)*16-u*18,1.8,theta,light,.52*a*(1-u*.5));
 }
}
function crescent(g,entry,p,t,a,animated,phase){
 const sweep=animated?ease(t/.64):.42,shift=(sweep-.4)*14,tilt=entry.job==='sword_saint'?-.18:.17;
 const curve=(u,offset=0)=>{
  const theta=-2.36+u*3.53,rx=31+offset,ry=38+offset*.8,x=Math.cos(theta)*rx,y=Math.sin(theta)*ry;
  return {x:x*Math.cos(tilt)-y*Math.sin(tilt)+shift,y:-33+x*Math.sin(tilt)+y*Math.cos(tilt)};
 };
 if(animated)ribbon(g,p.shade,.28*a,8,14,u=>curve(u));
 ribbon(g,p.color,.91*a,animated?3.6:2.4,animated?14:8,u=>curve(u));
 ribbon(g,p.light,.94*a,1.25,animated?14:8,u=>curve(u,-2));
 if(entry.job==='sword_saint')ribbon(g,p.shade,.49*a,1.1,animated?12:6,u=>curve(1-u,9));
 const tip=curve(1),previous=curve(.95),angle=Math.atan2(tip.y-previous.y,tip.x-previous.x);
 shard(g,tip.x,tip.y,7,angle,p.light,.89*a);
 line(g,p.light,.8*a,1.1);g.lineBetween(-6,-42,6,-27);g.lineBetween(-6,-27,6,-42);
 ground(g,p.color,p.light,a,t,animated);
 if(!animated)return;
 for(let i=0;i<5;i++){
  const u=ease(t),theta=phase+i*2.399,x=Math.cos(theta)*(12+u*23)+shift,y=-33+Math.sin(theta)*(10+u*20)-u*9;
  shard(g,x,y,2.3*(1-t*.5),theta,p.light,.64*a);
 }
}
function feather(g,x,y,size,angle,p,a,animated){
 const ux=Math.cos(angle),uy=Math.sin(angle),nx=-uy,ny=ux;
 const q=u=>({x:x+ux*(u-.5)*size,y:y+uy*(u-.5)*size});
 const tail=q(0),tip=q(1),middle=q(.53);
 fill(g,p.color,.16*a);g.fillTriangle(tail.x,tail.y,middle.x+nx*size*.21,middle.y+ny*size*.21,tip.x,tip.y);
 fill(g,p.light,.28*a);g.fillTriangle(tail.x,tail.y,middle.x-nx*size*.16,middle.y-ny*size*.16,tip.x,tip.y);
 line(g,p.light,.82*a,1);g.lineBetween(tail.x,tail.y,tip.x,tip.y);
 if(!animated)return;
 line(g,p.color,.52*a,.75);
 for(let i=1;i<=3;i++){
  const v=i/5,base=q(v),end=q(v+.18),width=Math.sin(v*Math.PI)*size*.18;
  g.lineBetween(base.x,base.y,end.x+nx*width,end.y+ny*width);g.lineBetween(base.x,base.y,end.x-nx*width*.8,end.y-ny*width*.8);
 }
}
function holyFeathers(g,entry,p,t,a,animated,phase){
 const spread=animated?ease(t)*13:5;
 ground(g,p.color,p.light,a,t,animated);
 const count=animated?4:2;
 for(let i=0;i<count;i++){
  const side=i%2?-1:1,row=Math.floor(i/2),x=side*(15+row*10+spread),y=-34-row*16-(animated?ease(t)*8:0);
  feather(g,x,y,18-row*3,side*.52-Math.PI*.5+row*.3,p,a*(1-row*.14),animated);
 }
 const pulse=animated?.88+.12*Math.sin(t*9):1;
 star(g,0,-36,6*pulse,p.light,.93*a);
 line(g,p.color,.49*a,1.2);g.lineBetween(-11,-56,0,-62);g.lineBetween(0,-62,11,-56);
 if(!animated)return;
 for(let i=0;i<5;i++){
  const theta=phase+i*2.399,u=ease(t),x=Math.cos(theta)*(12+u*22),y=-34+Math.sin(theta)*18-u*18;
  if(i%2)star(g,x,y,1.9,p.light,.61*a);else{fill(g,p.color,.66*a);g.fillCircle(x,y,1.45);}
 }
}
function spiral(g,entry,p,t,a,animated,phase){
 const turn=phase+(animated?t*2.2:0);
 ground(g,p.color,p.light,a,t,animated);
 for(let layer=0;layer<2;layer++){
  const angle=turn+layer*Math.PI;
  const sample=u=>{const theta=angle+u*Math.PI*2.15,r=7+u*22;return {x:Math.cos(theta)*r,y:-33+Math.sin(theta)*r*.8-u*7};};
  if(animated)ribbon(g,layer?p.shade:p.color,.16*a,6,13,sample);
  ribbon(g,layer?p.shade:p.color,.79*a,layer?1.8:2.2,animated?13:7,sample);
  const tip=sample(1);shard(g,tip.x,tip.y,3.5,angle+Math.PI*.6,p.light,.88*a);
 }
 star(g,0,-35,4,p.light,.67*a);
 if(!animated)return;
 for(let i=0;i<6;i++){
  const theta=turn+i*Math.PI/3,r=29+ease(t)*7;
  shard(g,Math.cos(theta)*r,-33+Math.sin(theta)*r*.8,2.1,theta+Math.PI*.5,i%2?p.shade:p.color,.65*a);
 }
}
function embers(g,entry,p,t,a,animated,phase){
 const spread=animated?ease(t)*15:6;
 ground(g,p.shade,p.color,a,t,animated);
 for(let i=0;i<(animated?3:2);i++){
  const x=(i-1)*13,curve=u=>({x:x+(u-.5)*25+Math.sin(u*Math.PI)*7,y:-56+u*40+i*3});
  if(animated)ribbon(g,p.shade,.29*a,6.2,9,curve);
  ribbon(g,p.color,.85*a,2.6,animated?9:5,curve);ribbon(g,p.light,.83*a,1,animated?9:5,u=>{const q=curve(u);return {x:q.x-1.4,y:q.y-1};});
  const tip=curve(1);shard(g,tip.x,tip.y,5.5,Math.PI*.30,p.light,.81*a);
 }
 if(!animated)return;
 for(let i=0;i<7;i++){
  const theta=phase+i*2.399,r=10+spread*(.75+(i%3)*.25),x=Math.cos(theta)*r,y=-33+Math.sin(theta)*r*.7-ease(t)*(9+i);
  shard(g,x,y,i%3?2.3:3.2,theta+Math.PI*.35,i%2?p.color:p.light,.76*a);
 }
}
function paint(g,entry,progress=0,animated=true){
 g.clear();if(!entry||!['buff','curse','strike'].includes(entry.kind)||entry.kind==='strike'&&!strikeProfiles[entry.job])return;
 const t=Number.isFinite(progress)?clamp(progress,0,1):0;if(t>=1)return;
 animated=!!animated;const a=(animated?.68+.32*ease(t/.14):.84)*(1-ease((t-.60)/.40));
 if(a<.001)return;
 const phase=(Number.isFinite(entry.seed)?entry.seed>>>0:hash(entry.kind+'|'+entry.id+'|'+entry.skillId))%10000/10000*Math.PI*2;
 if(entry.kind==='buff'){buff(g,entry,t,a,animated,phase);return;}
 if(entry.kind==='curse'){curse(g,entry,t,a,animated,phase);return;}
 const p=strikeProfiles[entry.job];
 if(p.form==='crescent')crescent(g,entry,p,t,a,animated,phase);
 else if(p.form==='feather')holyFeathers(g,entry,p,t,a,animated,phase);
 else if(p.form==='spiral')spiral(g,entry,p,t,a,animated,phase);
 else embers(g,entry,p,t,a,animated,phase);
}
function create(scene,options={}){
 const active=new Map(),seen=new Map(),history=[];let disposed=false,currentStage;
 const option=(name,fallback)=>typeof options[name]==='function'?options[name]():options[name]??fallback;
 const quality=()=>option('quality','high'),animated=()=>quality()==='high'&&!option('reduced',false),clock=shot=>Number.isFinite(shot?.clock)?shot.clock:0;
 const scale=()=>{const value=option('scale',1);return Number.isFinite(value)?clamp(value,.15,3):1;};
 function point(entry,shot){
  let q;
  if(typeof options.point==='function')q=options.point(entry,shot);
  else{
   const enemy=entry.kind!=='buff',index=(enemy?shot.pack:shot.active)?.findIndex(entity=>(enemy?entity.key:entity.id)===entry.id),pose=(enemy?shot.enemyPoses:shot.heroPoses)?.[index];
   if(pose)q={x:pose.x+(shot.journey?.camera||0),y:pose.y,depth:pose.y+.5,flip:pose.facing==='left'};
  }
  return q&&Number.isFinite(q.x)&&Number.isFinite(q.y)?q:null;
 }
 function release(handle){if(!handle||!active.has(handle.key))return;active.delete(handle.key);handle.graphics.destroy();}
 function clear(){for(const handle of [...active.values()])release(handle);seen.clear();history.length=0;currentStage=undefined;}
 function syncStage(shot){
  const stage=shot.enemy?.stage??shot.stage??shot.event?.enemy?.stage??shot.event?.stage;
  if(currentStage!==undefined&&stage!==undefined&&stage!==currentStage)clear();
  if(stage!==undefined)currentStage=stage;
 }
 function position(handle,q){
  const s=scale(),g=handle.graphics;g.setPosition(q.x,q.y).setDepth(Number.isFinite(q.depth)?q.depth:q.y+.5).setScale(q.flip?-s:s,s);
 }
 function render(handle){
  const moving=animated(),g=handle.graphics;
  if(moving){
   g.setAlpha?.(1);
   if(handle.renderAnimated!==true||handle.renderedProgress!==handle.progress)paint(g,handle.entry,handle.progress,true);
  }
  else{
   if(handle.renderAnimated!==false)paint(g,handle.entry,0,false);
   // Compact/reduced cues keep their geometry still; only a brief opacity fade changes.
   g.setAlpha?.(1-ease((handle.progress-.60)/.40));
  }
  handle.renderAnimated=moving;handle.renderedProgress=handle.progress;
 }
 function emit(attack,shot,{skipStrike=false,skipKinds=[]}={}){
  const result=new Set();if(disposed||!shot)return result;syncStage(shot);
  if(quality()==='off'||shot.journey?.moving){clear();return result;}
  if(!Number.isFinite(shot.p)||shot.p<.48)return result;
  const token=shot.token??shot.event?.sequence;if(token===undefined||token===null)return result;
  for(const entry of collect(attack,{skipStrike,skipKinds})){
   const q=point(entry,shot);if(!q)continue;
   const key=String(token)+':'+entry.kind+':'+entry.id,tag=entry.kind+':'+entry.id;
   if(seen.has(key)){result.add(tag);continue;}
   const duration=Number.isFinite(shot.event?.duration)&&shot.event.duration>0?shot.event.duration:1000;
   const impact=clock(shot)-Math.max(0,(shot.p-.48)*duration),ttl=(animated()?durations:compactDurations)[entry.kind];
   seen.set(key,true);while(seen.size>256)seen.delete(seen.keys().next().value);
   result.add(tag);
   // Missed frames advance the cue rather than replaying an old hit on a later packet.
   if(clock(shot)-impact>=ttl)continue;
   const previous=[...active.values()].find(h=>h.entry.kind===entry.kind&&h.entry.id===entry.id);
   if(previous)release(previous);while(active.size>=24)release(active.values().next().value);
   const graphics=scene.add.graphics(),handle={key,token,entry,graphics,impact,progress:clamp((clock(shot)-impact)/ttl,0,1)};
   graphics.skillFx=true;graphics.recipientFx=true;graphics.setBlendMode?.(0);position(handle,q);render(handle);active.set(key,handle);
   history.push({token,heroId:attack.id,kind:entry.kind,targetId:entry.id,job:entry.job,skillId:entry.skillId,phase:'impact'});if(history.length>32)history.shift();
  }
  return result;
 }
 function update(shot){
  if(disposed||!shot)return;syncStage(shot);
  if(quality()==='off'||shot.journey?.moving){clear();return;}
  for(const handle of [...active.values()]){
   const q=point(handle.entry,shot);if(!q){release(handle);continue;}
   const age=Math.max(0,clock(shot)-handle.impact),ttl=(animated()?durations:compactDurations)[handle.entry.kind];
   if(age>=ttl){release(handle);continue;}
   handle.progress=clamp(age/ttl,0,1);position(handle,q);render(handle);
  }
 }
 function destroy(){if(disposed)return;clear();disposed=true;scene.events?.off?.('shutdown',destroy);scene.events?.off?.('destroy',destroy);}
 scene.events?.once?.('shutdown',destroy);scene.events?.once?.('destroy',destroy);
 return {emit,update,clear,destroy,get size(){return active.size;},snapshot:()=>({active:[...active.values()].map(h=>({kind:h.entry.kind,targetId:h.entry.id,job:h.entry.job,skillId:h.entry.skillId,phase:'impact',progress:h.progress,token:h.token})),history:history.map(h=>({...h}))})};
}
const api={strikeProfiles,durations,compactDurations,collect,paint,create};root.RecipientSkillVFX=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
