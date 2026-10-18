/* Separate local fixture -> actual engine packet -> production Phaser BattleArt. No API or saves. */
(function(root){
'use strict';
const E=root.IdleEngine||(typeof module!=='undefined'?require('./engine'):null),D=root.GameData||(typeof module!=='undefined'?require('./game-data'):null);
const jobs=['priest_sd','sword_saint','raphael'];
function makeFixture(){
 const s=E.fresh(),base=s.heroes[0];s.stage=1;s.map='journey';s.paused=false;s.advance=false;
 s.heroes=jobs.map((job,i)=>({...base,id:901+i,job,tier:9,level:100,cooldown:1000,skillCursor:0,gear:{},sets:[],flatHp:1000000}));s.party=s.heroes.map(h=>h.id);s.battle=null;E.tick(s,0);
 s.battle.partyHp=s.heroes.map(h=>Math.floor(E.stats(h).hp*.45));
 for(const enemy of s.battle.enemies){enemy.hp=enemy.max=1e12;enemy.nextAttackAt=(s.combatTime||0)+1;enemy.damageScale=1;}
 s.battle.hp=s.battle.max=s.battle.enemies.reduce((sum,enemy)=>sum+enemy.hp,0);return s;
}
function makePacket(job='priest_sd',index=-1,reaction=''){
 const s=makeFixture(),h=s.heroes.find(hero=>hero.job===job)||s.heroes[0];
 if(index>=0){h.skillCursor=index;h.cooldown=0;}
 if(reaction){s.party=[h.id,...s.party.filter(id=>id!==h.id)];s.battle.partyHp=s.party.map(id=>Math.floor(E.stats(s.heroes.find(hero=>hero.id===id)).hp*.45));h.cooldown=1000;
  if(reaction==='death')s.battle.partyHp[0]=1;
  for(const enemy of s.battle.enemies){if(reaction==='victory')enemy.hp=enemy.max=1;else enemy.damageScale=reaction==='death'?100000:1000;}
  s.battle.hp=s.battle.max=s.battle.enemies.reduce((sum,enemy)=>sum+enemy.hp,0);
 }
 let event;E.tick(s,1,packet=>{event=packet;},()=>.99);return {state:s,event};
}
function installSceneControls(scene,{speed,impact,effects,snapshot,paused,onStop}){
 const update=scene.update.bind(scene),render=scene.render.bind(scene);let impactStopped=false;
 scene.update=function(time,delta){let dt=delta*Number(speed()),stop=false;const shot=snapshot();
  if(impact()&&!impactStopped&&!paused()&&!scene.recentPending?.size&&shot?.event){const left=shot.event.start+shot.event.duration*.48-shot.clock;if(left>=0&&dt>=left){dt=left;stop=true;}}
  update(time,dt);if(stop&&!paused()&&snapshot()?.p>=.48){impactStopped=true;onStop();}
 };
 // Phaser Systems caches the Scene update callback when the Scene is created.
 scene.sys.sceneUpdate=scene.update;
 scene.render=function(shot){render(shot);if(!effects())for(const actor of scene.actors.values())for(const layer of Object.values(actor.recentLayers||{}))layer.setVisible(false);};
 return {resetImpact(){impactStopped=false;}};
}
const api={jobs:[...jobs],makeFixture,makePacket,installSceneControls};root.RecentPacksPreview=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof document==='undefined'||!document.getElementById('preview-job'))return;
const $=id=>document.getElementById(id);let state=makeFixture(),packet=null,attached=null,controls=null;
// The production Scene and descriptors remain intact; this page preloads only its current sources.
const Pack=root.RecentCharacterPack,A=root.PhaserBattleAssets;
Pack.manifestsFor=(hero,extra=[])=>Pack.provider(hero)?.assets.manifestsFor(hero,['idle',...extra])||[];
const initial=state.battle.enemies,Akeys=new Set(initial.map(enemy=>A.monsters[A.monsterKey(enemy)]?.texture));
A.atlases=A.atlases.filter(file=>Akeys.has(file.texture));
root.IdleSaviorBattleScene.prototype.preload=function(){
 this.load.on('loaderror',file=>this.missing.push(file.key));
 for(const file of A.atlases)this.load.atlas(file.texture,file.png,file.atlas);
 for(const hero of state.heroes)for(const file of Pack.manifestsFor(hero,['attack']))this.load.atlas(file.texture,file.png,file.atlas);
 this.load.image('landscape-forest','assets/backgrounds/forest.png');
};
function skills(){const job=$('preview-job').value,select=$('preview-skill');select.replaceChildren();for(const [value,label]of [[-1,'기본 공격'],...D.skills[job].spells.map((spell,i)=>[i,spell.name+(spell.ultimate?' · 궁극기':'')])]){const option=document.createElement('option');option.value=String(value);option.textContent=label;select.append(option);}}
function play(reaction=''){const result=makePacket($('preview-job').value,Number($('preview-skill').value),reaction);state=result.state;packet=result.event;controls?.resetImpact();root.BattleArt.reset();root.BattleArt.draw(state);root.BattleArt.enqueue(packet,1);$('preview-pause').textContent='일시정지';return packet;}
$('preview-job').onchange=()=>{skills();play();};$('preview-play').onclick=()=>play();
$('preview-pause').onclick=()=>{state.paused=!state.paused;$('preview-pause').textContent=state.paused?'재생':'일시정지';};
for(const name of ['hurt','victory','death'])$('preview-'+name).onclick=()=>play(name);
$('preview-impact').onchange=()=>controls?.resetImpact();
function attachScene(){const scene=root.BattleArt.scene;if(!scene||scene===attached)return;attached=scene;
 controls=installSceneControls(scene,{speed:()=>$('preview-speed').value,impact:()=>$('preview-impact').checked,effects:()=>$('preview-effects').checked,snapshot:()=>root.BattleArt.snapshot(),paused:()=>state.paused,onStop:()=>{state.paused=true;$('preview-pause').textContent='재생';}});
}
const cards=new Map();for(const job of jobs){const card=document.createElement('article'),title=document.createElement('h2'),copy=document.createElement('p');title.textContent=D.jobs[job].name;card.append(title,copy);$('preview-debug').append(card);cards.set(job,copy);}
function audit(){const shot=root.BattleArt.snapshot(),scene=root.BattleArt.scene;return {renderer:$('scene').dataset.renderer,missing:scene?.missing||[],pending:[...scene?.recentPending||[]],phase:shot?.p||0,paused:state.paused,heroes:shot?.active.map((hero,i)=>{const actor=scene?.actors.get('h:'+hero.id),pose=shot.heroPoses[i].animation;return {job:hero.job,action:pose.state,frame:actor?.frame,texture:actor?.sprite.texture.key,origin:actor?[actor.sprite.originX,actor.sprite.originY]:null,scale:actor?.sprite.scaleX,layers:Object.entries(actor?.recentLayers||{}).map(([layer,sprite])=>({layer,visible:sprite.visible,frame:sprite.frame.name,texture:sprite.texture.key,origin:[sprite.originX,sprite.originY],scale:sprite.scaleX}))};})||[]};}
Object.assign(api,{play:(job,index)=>{$('preview-job').value=job;skills();$('preview-skill').value=String(index);return play();},audit,getState:()=>state,getPacket:()=>packet});
let lastText=0;
function frame(now){root.BattleArt.draw(state);attachScene();if(now-lastText>70){lastText=now;const shot=root.BattleArt.snapshot(),status=audit();$('scene').dataset.recentPreview=JSON.stringify(status);
 if(shot){$('preview-status').textContent=(status.renderer||'Phaser')+' · '+(state.paused?'일시정지':shot.event?'전투 동작 재생':'대기')+' · 패킷 '+(shot.token||0)+' · '+Math.round(shot.p*100)+'%'+(status.pending.length?' · 동작 시트 불러오는 중':'');
  const selected=shot.event?.attacks.find(attack=>attack.job===$('preview-job').value),skill=selected?.skill;
  $('preview-judgment').textContent=(skill?.name||'기본 공격')+' · '+(shot.p>=.48?'판정 표시 완료':'판정 전')+' · 아군 체력 '+shot.partyHp.join(' / ')+' · 보호막 '+shot.partyShield.join(' / ')+(skill?.heals?.length?' · 회복 '+skill.heals.reduce((n,heal)=>n+heal.amount,0):'');
 }
 for(const hero of status.heroes){const provider=Pack.provider(hero.job),count=provider?.motion.clips(hero.job)?.[hero.action]?.frameCount||provider?.motion.clips(hero.job)?.[hero.action]?.frame_count;
  cards.get(hero.job).textContent=hero.action+' · '+((hero.frame??0)+1)+' / '+(count||'?')+'프레임 · '+(hero.texture||'준비 중')+'\n발 기준점 '+(hero.origin?.map(n=>Math.round(n*256)).join(', ')||'준비 중')+' · 배율 '+(hero.scale?.toFixed(4)||'—')+'\n'+hero.layers.map(layer=>layer.layer+': '+(layer.visible?'표시':'숨김')+' / '+layer.frame+'프레임').join(' · ');
 }
 }requestAnimationFrame(frame);}
skills();root.BattleArt.draw(state);requestAnimationFrame(frame);
})(globalThis);
