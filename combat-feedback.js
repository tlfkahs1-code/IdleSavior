/* One presentation timeline for health, numbers, sounds and hit reactions. */
(function(root){
'use strict';
const opening=.12,heroImpact=.48,enemyImpact=.82,clamp=x=>Math.max(0,Math.min(1,x)),bars=new Map();let reduced=false;
function phase(effect){return effect.phase==='opening'?opening:effect.phase==='enemy'||['block','evade'].includes(effect.kind)?enemyImpact:heroImpact;}
function partyHealth(event,p,i,fallback){if(!event)return fallback;return (p<opening?event.partyHpBefore:p<heroImpact?event.partyHpAfterOpening||event.partyHpBefore:p<enemyImpact?event.partyHpAfterAttacks||event.partyHpBefore:event.partyHpAfter)?.[i]??fallback;}
function partyShield(event,p,i,fallback=0){if(!event)return fallback;return (p<opening?event.partyShieldBefore:p<heroImpact?event.partyShieldAfterOpening:p<enemyImpact?event.partyShieldAfterAttacks:event.partyShieldAfter)?.[i]??fallback;}
function enemyHealth(e,p,event){if(!event)return e.hp;return p<opening?(e.hpBefore??e.hp):p<heroImpact?(e.hpAfterOpening??e.hpBefore??e.hp):e.hp;}
function enemyHits(event,key,at=heroImpact){if(!event)return {damage:0,critical:false,element:'physical'};let damage=0,critical=false,element='physical';if(at===heroImpact)for(const a of event.attacks||[])for(const hit of a.impacts||[])if(hit.id===key){damage+=hit.damage;critical||=!!a.critical;element=a.element||element;}for(const e of event.itemEffects||[])if(phase(e)===at)for(const hit of e.impacts||[])if(hit.id===key){damage+=hit.damage;element=e.element||element;}return {damage,critical,element};}
function reactions(event,p,key){for(const at of [opening,heroImpact]){const h=enemyHits(event,key,at);if(h.damage>0&&p>=at&&p<at+.09)return {...h,age:(p-at)/.09};}return null;}
// Native Phaser consumes this plan at the existing authoritative impact cues.
// It groups display labels only: packet damage, target membership and HP are never changed.
const positive=value=>Number.isFinite(value)&&value>0?value:0;
function visualOptions(options={}){return {quality:['high','low','off'].includes(options.quality)?options.quality:'high',quiet:reduced||!!options.reduced};}
function impactFeedback(event,at=heroImpact,options={}){
 const {quality,quiet}=visualOptions(options),hits=[],supports=[],supportGroups=new Map();
 if(!event||![opening,heroImpact,enemyImpact].includes(at))return {hits,supports,retaliation:null,holdMs:0,shake:{duration:0,intensity:0}};
 // Tutorial basic packets name their sole receiver through focusId instead of impacts.
 const tutorialFocus=event.professorTutorial?.phase===1&&event.enemy?.map==='professor_tutorial'&&event.enemy.enemies?.length===1&&event.enemy.enemies[0].key===event.enemy.focusId;
 if(at!==enemyImpact)for(const target of event.enemy?.enemies||[]){
  let damage=0,critical=false,element='physical',count=0;const sourceIds=[];
  const append=(impact,source,id)=>{const amount=positive(impact.damage);if(impact.id!==target.key||!amount)return;damage+=amount;count++;critical||=!!source.critical;element=source.element||element;if(id!==undefined&&id!==null&&!sourceIds.includes(id))sourceIds.push(id);};
  if(at===heroImpact)for(const attack of event.attacks||[]){const impacts=Array.isArray(attack.impacts)?attack.impacts:tutorialFocus?[{id:event.enemy.focusId,damage:attack.damage}]:[];for(const impact of impacts)append(impact,attack,attack.id);}
  for(const effect of event.itemEffects||[])if(phase(effect)===at)for(const impact of effect.impacts||[])append(impact,effect,effect.heroId);
  if(damage>0)hits.push({targetId:target.key,damage,critical,element,sourceIds,count});
 }
 for(const effect of event.itemEffects||[]){
  if(phase(effect)!==at||!['heal','barrier','evade','block'].includes(effect.kind)||effect.heroId===undefined||effect.heroId===null)continue;
  const key=JSON.stringify([effect.heroId,effect.kind]);let group=supportGroups.get(key);if(!group){group={heroId:effect.heroId,kind:effect.kind,amount:0,count:0};supportGroups.set(key,group);supports.push(group);}group.amount+=positive(effect.amount);group.count++;
 }
 let retaliation=null;
 if(at===enemyImpact&&(positive(event.incoming)||positive(event.retaliation))&&event.target!==undefined&&event.target!==null){
  const defenderEffects=(event.itemEffects||[]).filter(effect=>effect.heroId===event.target&&phase(effect)===enemyImpact),validTargets=new Set((event.enemy?.enemies||[]).map(enemy=>enemy.key));
  retaliation={heroId:event.target,damage:positive(event.retaliation),sourceIds:[...new Set((event.enemyAttackers||[]).map(source=>source.key).filter(id=>validTargets.has(id)))],evade:defenderEffects.some(effect=>effect.kind==='evade'),blocked:positive(event.absorbed)>0||defenderEffects.some(effect=>effect.kind==='block')};
 }
 const critical=hits.some(hit=>hit.critical),damage=hits.some(hit=>hit.damage>0),enemyDamage=!!retaliation?.damage,animated=quality==='high'&&!quiet;
 const holdMs=!animated?0:at===heroImpact&&damage?critical?34:20:at===enemyImpact&&enemyDamage?18:0;
 const shake=!animated?{duration:0,intensity:0}:at===heroImpact&&damage?{duration:critical?65:45,intensity:critical?.0015:.0006}:at===enemyImpact&&enemyDamage?{duration:35,intensity:.0004}:{duration:0,intensity:0};
 return {hits,supports,retaliation,holdMs,shake};
}
// Keep every target, but allocate short, separate text lanes inside the scene.
function layoutNumbers(entries,options={}){
 const {quality,quiet}=visualOptions(options),width=Number.isFinite(options.width)&&options.width>=160?options.width:760,height=Number.isFinite(options.height)&&options.height>=100?options.height:430,placed=[];
 return (entries||[]).map(entry=>{
  const fontSize=quality==='high'?(entry.critical?14:12):11,lines=String(entry.text??'').split('\n'),textWidth=Math.max(...lines.map(line=>Array.from(line).reduce((sum,char)=>sum+(char.charCodeAt(0)>255?1:.6)*fontSize,0))),half=Math.min(154,Math.max(34,textWidth))/2,halfHeight=Math.max(9,lines.length*(fontSize+2)/2),step=halfHeight*2;
  const minY=Math.max(18,halfHeight+8),maxY=height-Math.max(16,halfHeight+8),x=Math.max(half+8,Math.min(width-half-8,Number.isFinite(entry.x)?entry.x:width/2)),y=Math.max(minY,Math.min(maxY,Number.isFinite(entry.y)?entry.y:height/2));let best=null;
  for(const lane of [0,-step,-step*2,-step*3,step,step*2])for(const shift of [0,-22,22,-44,44]){
   const px=Math.max(half+8,Math.min(width-half-8,x+shift)),py=Math.max(minY,Math.min(maxY,y+lane)),box={left:px-half-3,right:px+half+3,top:py-halfHeight,bottom:py+halfHeight};
   const overlap=placed.reduce((total,old)=>total+Math.max(0,Math.min(box.right,old.right)-Math.max(box.left,old.left))*Math.max(0,Math.min(box.bottom,old.bottom)-Math.max(box.top,old.top)),0),score=overlap*1000+Math.abs(lane)+Math.abs(shift)*.3;
   if(!best||score<best.score)best={x:px,y:py,box,score};
  }
  placed.push(best.box);return {...entry,x:best.x,y:best.y,fontSize,ttl:quality==='high'?(entry.critical?620:520):440,rise:quiet||quality==='off'?0:quality==='low'?10:18};
 });
}
// Source and receiver are supplied from the actual packet IDs by the renderer.
function strikeCue(source,target,options={}){
 const {quality,quiet}=visualOptions(options);if(quality==='off'||![source?.x,source?.y,target?.x,target?.y].every(Number.isFinite))return null;
 const distance=Math.hypot(target.x-source.x,target.y-source.y);if(distance<1)return null;const dx=(target.x-source.x)/distance,dy=(target.y-source.y)/distance,recoil=quiet?0:options.critical?3.2:2,length=Math.min(24,distance*.25);
 return {dx,dy,angle:Math.atan2(dy,dx),start:{x:target.x-dx*length,y:target.y-dy*length},end:{x:target.x+dx*5,y:target.y+dy*5},recoil:{x:dx*recoil,y:dy*recoil},ttl:quality==='high'?90:60,alpha:options.critical?.65:.45,animated:!quiet};
}
function sync(event,p){
 if(!event)return 0;const last=event.presentationPhase??-1;let hold=0;
 const crossed=at=>last<at&&p>=at,play=(kind,details)=>root.BattleAudio?.play(kind,details);
 if(crossed(opening)&&(event.itemEffects||[]).some(e=>e.kind==='heal'&&phase(e)===opening&&e.name!=='재생'))play('heal');
 if(crossed(.30)&&event.attacks?.length)play('windup');
 if(crossed(heroImpact)){const attacks=(event.attacks||[]).filter(a=>a.damage>0),critical=attacks.some(a=>a.critical),strong=attacks.find(a=>a.skill)||attacks[0];if(attacks.length){play('hit',{critical,element:strong.element,skill:!!strong.skill,ultimate:!!strong.skill?.ultimate});hold=reduced?0:critical?52:28;}if(event.attacks?.some(a=>a.skill?.heals?.length)||(event.itemEffects||[]).some(e=>e.kind==='heal'&&phase(e)===heroImpact))play('heal');}
 if(crossed(enemyImpact)&&event.incoming>0){const e=(event.itemEffects||[]).find(e=>e.kind==='evade'||e.kind==='block');play(e?.kind==='evade'?'evade':e?.kind==='block'||event.absorbed>0?'block':'enemy');if(event.retaliation>0)hold=Math.max(hold,reduced?0:22);}
 if(crossed(.74)&&event.loot?.some(i=>['unique','set','mythic'].includes(i.rarity)))play('loot');
 event.presentationPhase=p;return hold;
}
function camera(event,p,duration){if(reduced||!event)return [0,0];const critical=event.attacks?.some(a=>a.critical),at=p>=enemyImpact?enemyImpact:heroImpact,damage=at===enemyImpact?event.retaliation:event.attacks?.reduce((n,a)=>n+a.damage,0);const elapsed=(p-at)*duration;if(!damage||elapsed<0||elapsed>110)return [0,0];const power=(at===heroImpact?(critical?2.3:1.1):.8)*(1-elapsed/110);return [Math.sin(elapsed*.13)*power,Math.cos(elapsed*.17)*power*.4];}
function healthBar(ctx,key,x,y,width,hp,max,shield,time){
 const ratio=clamp(hp/Math.max(1,max));let b=bars.get(key);if(!b||Math.abs(b.max-max)>.01){b={max,value:ratio,trail:ratio,last:time};bars.set(key,b);}const dt=Math.max(0,Math.min(100,time-b.last));b.last=time;b.value+=(ratio-b.value)*(1-Math.exp(-dt/55));if(ratio>b.trail)b.trail=ratio;else b.trail+=(ratio-b.trail)*(1-Math.exp(-dt/240));if(bars.size>64)bars.delete(bars.keys().next().value);
 ctx.fillStyle='#20362bd9';ctx.fillRect(x-width/2-1,y-1,width+2,6);ctx.fillStyle='#dfad79';ctx.fillRect(x-width/2,y,width*b.trail,4);ctx.fillStyle=hp>0?'#b7d39a':'#85685c';ctx.fillRect(x-width/2,y,width*b.value,4);if(shield>0){ctx.fillStyle='#9fdbe9';ctx.fillRect(x-width/2,y-3,width*clamp(shield/Math.max(1,max)),2);}
}
const colors={physical:'#f6e7c6',fire:'#ffd18a',cold:'#bfeaff',lightning:'#e1cdff',holy:'#fff0b0',poison:'#c3e99c',dark:'#e4b5f5',arcane:'#b3d0ff'};
function sparks(ctx,x,y,reaction){if(!reaction||reduced)return;const t=reaction.age,color=colors[reaction.element]||colors.physical,n=reaction.critical?10:6;ctx.save();ctx.strokeStyle=color;ctx.lineWidth=reaction.critical?2.5:1.5;ctx.globalAlpha=1-t;for(let i=0;i<n;i++){const a=i*2.399,r=4+t*(reaction.critical?28:19);ctx.beginPath();ctx.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r*.65);ctx.lineTo(x+Math.cos(a)*(r+4),y+Math.sin(a)*(r+4)*.65);ctx.stroke();}ctx.restore();}
function number(ctx,text,x,y,age,color,critical=false,lane=0){if(age<0||age>1)return;ctx.save();ctx.globalAlpha=1-Math.pow(age,1.6);ctx.font=(critical?'bold 18px':'bold 14px')+' Segoe UI, sans-serif';ctx.textAlign='center';ctx.fillStyle=color;ctx.strokeStyle='#243c30';ctx.lineWidth=3;const y2=y-96-(reduced?0:age*26)-lane*16;ctx.strokeText(text,x,y2);ctx.fillText(text,x,y2);ctx.restore();}
function draw(ctx,event,p,heroes,enemies,active,duration){if(!event)return;
 const pack=event.enemy.enemies||[];
 for(let i=0;i<pack.length;i++)if(pack[i].preparing&&enemies[i].state==='windup'){const q=enemies[i];ctx.save();ctx.strokeStyle='#ecb87f';ctx.lineWidth=2;ctx.globalAlpha=.65;ctx.beginPath();ctx.ellipse(q.x,q.y+2,32,10,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillStyle='#f9d9a1';ctx.strokeStyle='#304532';ctx.lineWidth=3;ctx.strokeText('강공 준비',q.x,q.y-112);ctx.fillText('강공 준비',q.x,q.y-112);ctx.restore();}
 for(let i=0;i<pack.length;i++)for(const at of [opening,heroImpact]){const hit=enemyHits(event,pack[i].key,at),pose=enemies[i],reaction=p>=at&&p<at+.09&&hit.damage?{...hit,age:(p-at)/.09}:null;sparks(ctx,pose.x,pose.y-43,reaction);if(hit.damage>0)number(ctx,(hit.critical?'치명 ':'')+hit.damage.toLocaleString('ko-KR'),pose.x,pose.y,(p-at)/.32,colors[hit.element]||colors.physical,hit.critical);}
 for(const effect of event.itemEffects||[]){if(!['heal','barrier','evade','block'].includes(effect.kind))continue;const i=active.findIndex(h=>h.id===effect.heroId);if(i<0)continue;const pose=heroes[i],text=effect.kind==='heal'?'+'+effect.amount:effect.kind==='evade'?'회피':effect.kind==='block'?'막기':'보호막 +'+effect.amount;number(ctx,text,pose.x,pose.y,(p-phase(effect))/.20,effect.kind==='heal'?'#c1e5a3':'#bce4ef',false,1);}
 if(event.retaliation>0){const i=active.findIndex(h=>h.id===event.target);if(i>=0){const q=heroes[i];number(ctx,'-'+event.retaliation,q.x,q.y,(p-enemyImpact)/.18,'#ffc0a3');sparks(ctx,q.x,q.y-44,p>=enemyImpact&&p<enemyImpact+.07?{age:(p-enemyImpact)/.07,element:'physical'}:null);}}
}
const api={opening,heroImpact,enemyImpact,phase,partyHealth,partyShield,enemyHealth,enemyHits,reactions,impactFeedback,layoutNumbers,strikeCue,sync,camera,healthBar,draw,configure:value=>reduced=!!value,reset:()=>bars.clear(),get reduced(){return reduced;}};root.CombatFeedback=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
