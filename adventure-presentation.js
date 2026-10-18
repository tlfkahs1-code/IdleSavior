/* Reference landscape HUD; saved progress, locks and actions remain host-owned. */
(function(root){
'use strict';
const doc=root.document,U=root.RPGUI,World=root.WorldProgression,scene=doc?.getElementById('scene')?.parentElement;
if(!doc||!U||!World||!scene)return;
const h=U.h,ribbon=scene.querySelector('.journey-ribbon');if(!ribbon)return;
let api=null,latest=null,stamp='',nextRoute=null,difficultyChoice=null,difficultyPending=false,difficultyError='',difficultyStamp='',difficultyGeneration=0,difficultyOpener=null;
const icon=name=>{const span=h('span',{'aria-hidden':'true',className:'adventure-icon'});span.innerHTML=root.PremiumIcons?.svg(name)||'✧';return span;};
const controls=[],difficultyBar=h('div',{className:'adventure-difficulties','aria-label':'모험 난이도'});
for(const definition of World.difficulties){
 const control=h('button',{type:'button',className:'adventure-difficulty','data-adventure-difficulty':definition.id,disabled:true,'aria-pressed':'false'},definition.name);
 control.addEventListener('click',()=>openDifficulty(definition,control));
 controls.push({definition,control});difficultyBar.append(control);
}
ribbon.prepend(difficultyBar);
// This compact confirmation uses the existing server action and independent
// difficulty tracks. Previewing never changes a battle, HP, rewards or a save.
const difficultyTitle=h('h2',{id:'adventure-difficulty-title',tabindex:-1}),difficultyClose=h('button',{type:'button','aria-label':'난이도 선택 닫기',className:'adventure-difficulty-close'},'×');
const difficultyRoute=h('p',{id:'adventure-difficulty-route'}),difficultyFacts=h('p',{className:'adventure-difficulty-facts'}),difficultyNote=h('p',{id:'adventure-difficulty-note',role:'status','aria-live':'polite'});
const difficultyApply=h('button',{id:'adventure-difficulty-apply',type:'button'},'이 난이도로 사냥'),difficultyCancel=h('button',{type:'button',className:'adventure-difficulty-cancel'},'취소');
const difficultyPanel=h('section',{id:'adventure-difficulty-panel',className:'adventure-difficulty-panel',role:'region',hidden:true,'aria-labelledby':difficultyTitle.id},h('header',{},difficultyTitle,difficultyClose),difficultyRoute,difficultyFacts,difficultyNote,h('div',{className:'adventure-difficulty-actions'},difficultyCancel,difficultyApply));scene.append(difficultyPanel);
function closeDifficulty(restoreFocus=false){
 if(!difficultyChoice&&difficultyPanel.hidden)return;difficultyGeneration++;difficultyChoice=null;difficultyError='';difficultyStamp='';difficultyPanel.hidden=true;
 for(const {control}of controls)control.setAttribute('aria-expanded','false');
 if(restoreFocus){const target=difficultyOpener?.isConnected!==false&&!difficultyOpener?.disabled?difficultyOpener:doc.querySelector('.adventure-navigation')?.querySelector('[data-tab="battle"]');target?.focus?.({preventScroll:true});}difficultyOpener=null;
}
function choiceView(state){
 const model=World.view(state),definition=World.difficulty(difficultyChoice.difficulty),track=model.tracks[definition.id],chosen=World.describe(difficultyChoice.stage,definition.id),open=model.difficultyUnlocked[definition.id]===true;
 const valid=chosen.stage<=Math.min(World.maxStage,track.cleared+1),same=state.map==='journey'&&model.difficultyId===definition.id;
 return {model,definition,track,chosen,open,valid,same};
}
function renderDifficulty(state){
 if(!difficultyChoice||difficultyPanel.hidden||!state)return;
 const view=choiceView(state),{model,definition,track,chosen,open,valid,same}=view,blocked=difficultyPending||!!api?.isBusy();
 const key=JSON.stringify([difficultyChoice,state.map,model.difficultyId,model.stage,track.cleared,open,valid,same,blocked,difficultyPending,difficultyError]);if(key===difficultyStamp)return;difficultyStamp=key;
 difficultyTitle.textContent=model.difficultyId===definition.id?definition.name+' 난이도':World.difficulty(model.difficultyId).name+' → '+definition.name;
 const location=same?World.describe(model.stage,definition.id):chosen;difficultyRoute.textContent=location.name+' · '+location.round+'라운드 · 저장 위치 '+location.stage+' / 완료 '+track.cleared+'라운드';
 difficultyFacts.textContent='적 체력 ×'+definition.hp+' · 적 공격 ×'+definition.damage+'\n골드 ×'+definition.gold+' · 경험치 ×'+definition.xp+' · 정수 ×'+definition.essence;
 difficultyNote.textContent=difficultyError||(difficultyPending?'서버에 난이도를 적용하는 중…':!open?'최고 라운드 '+definition.unlockBest+'에서 해금 · 현재 '+(state.best||1)+'라운드':!valid?'저장된 위치의 이전 라운드를 먼저 완료해 주세요.':same?'현재 사냥 중인 난이도와 위치입니다. 전투를 다시 시작하지 않습니다.':'난이도별 진행은 따로 저장됩니다. 적용하면 현재 전투를 끝내고 이 위치에서 사냥합니다.');
 difficultyApply.disabled=blocked||!open||!valid||same||typeof api?.action!=='function';difficultyApply.textContent=difficultyPending?'적용 중…':same?'현재 사냥 중':'이 난이도로 사냥';difficultyPanel.setAttribute('aria-busy',String(difficultyPending));
}
function openDifficulty(definition,control){
 if(control.disabled||!api||api.isBusy()||difficultyPending||api.getContext().tab!=='battle')return;
 const state=api.getContext().state||latest;if(!state)return;const model=World.view(state),track=model.tracks[definition.id];
 difficultyGeneration++;difficultyChoice={difficulty:definition.id,stage:track.stage};difficultyError='';difficultyStamp='';difficultyOpener=control;difficultyPanel.hidden=false;
 for(const item of controls)item.control.setAttribute('aria-expanded',String(item.control===control));renderDifficulty(state);difficultyTitle.focus?.({preventScroll:true});
}
async function applyDifficulty(){
 if(!api||!difficultyChoice||difficultyPending||api.isBusy()||api.getContext().tab!=='battle')return;
 const state=api.getContext().state||latest,{open,valid,same}=choiceView(state);if(!open||!valid||same||typeof api.action!=='function')return;
 const generation=difficultyGeneration,choice={...difficultyChoice};let confirmed=false;difficultyPending=true;difficultyError='';difficultyStamp='';stamp='';render(state);
 try{
  const result=await api.action('adventure-select',{difficulty:choice.difficulty,stage:choice.stage,hold:!!state.hold});
  if(!result||result.error)throw Error(result?.error||'난이도를 적용하지 못했습니다. 다시 시도해 주세요.');
  if(!result.state||result.state.map!=='journey'||World.view(result.state).difficultyId!==choice.difficulty)throw Error('서버의 난이도 적용 상태를 확인하지 못했습니다. 다시 확인해 주세요.');
  confirmed=true;
 }catch(cause){if(generation===difficultyGeneration&&api.getContext().tab==='battle')difficultyError=cause?.message||'난이도를 적용하지 못했습니다. 다시 시도해 주세요.';}
 finally{difficultyPending=false;difficultyStamp='';stamp='';const context=api.getContext();if(context.state)render(context.state);if(confirmed&&generation===difficultyGeneration&&context.tab==='battle')closeDifficulty(true);}
}
difficultyApply.addEventListener('click',applyDifficulty);difficultyCancel.addEventListener('click',()=>closeDifficulty(true));difficultyClose.addEventListener('click',()=>closeDifficulty(true));
doc.addEventListener('keydown',event=>{if(event.key!=='Escape'||event.defaultPrevented||difficultyPanel.hidden||doc.querySelector('dialog[open]'))return;event.preventDefault();closeDifficulty(true);});
for(const {control}of controls){control.setAttribute('aria-controls',difficultyPanel.id);control.setAttribute('aria-expanded','false');}
const compass=icon('battle');compass.innerHTML='<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M32 2l8 14 12-4-4 12 14 8-14 8 4 12-12-4-8 14-8-14-12 4 4-12-14-8 14-8-4-12 12 4Z" stroke="currentColor" stroke-width="1.3"/><circle cx="32" cy="32" r="18" stroke="currentColor" stroke-width=".8"/><path d="M32 7l5 19 20 6-20 5-5 20-5-20-20-5 20-6Z" fill="#f3d596"/><path d="M32 17v30M17 32h30M21 21l22 22M43 21L21 43" stroke="#fff3d5" stroke-width="1.2"/></svg>';
const subtitle=h('p',{id:'adventure-location'}),brand=h('div',{className:'adventure-brand'},compass,h('div',{},h('h1',{},'아홉 번째 새벽'),subtitle));scene.append(brand);
const nextName=h('strong',{id:'adventure-next-name'}),nextNote=h('small',{id:'adventure-next-status'},'경로 확인');
const repeat=h('button',{type:'button',className:'adventure-repeat',disabled:true,'aria-pressed':'false'},h('span',{'aria-hidden':'true'},'⟳'),'반복 사냥');
// The route name, entry gate and existing map action belong to one control.
// Keep the established classes/IDs so host styling and accessibility hooks survive.
const regionLabel=h('span',{className:'adventure-action-label','aria-hidden':'true'},'경로 확인');
const regions=h('button',{type:'button',className:'adventure-region-select adventure-next-region',disabled:true,'aria-label':'다음 지역 경로와 진입 조건 확인'},h('span',{'aria-hidden':'true'},'»'),h('span',{className:'adventure-route-copy'},h('span',{className:'adventure-route-heading'},nextName,regionLabel),nextNote));
const nextCard=regions;
scene.append(h('div',{className:'adventure-actions'},repeat,regions));
// Read the displayed packet, not the next server encounter. No reward or HP writes.
const foeName=h('strong'),foeKind=h('span'),foeFill=h('i'),foeRail=h('div',{className:'adventure-foe-rail',role:'progressbar','aria-label':'현재 적 체력','aria-valuemin':'0','aria-valuemax':'100'},foeFill);
const foe=h('div',{className:'adventure-encounter',hidden:true},h('div',{className:'adventure-foe-title'},foeKind,foeName),foeRail);
const milestone=h('p',{className:'adventure-milestone',hidden:true,role:'status','aria-live':'polite'});
const receipt=h('p',{className:'adventure-receipt',hidden:true,role:'status','aria-live':'polite'});scene.append(foe,milestone,receipt);
const sound=h('button',{type:'button',className:'adventure-sound','aria-label':'전투 소리 켜기','aria-pressed':'false'},'♪');scene.append(sound);
sound.innerHTML='<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M16 8c2 2 2 6 0 8m3-11c4 4 4 10 0 14" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
sound.addEventListener('click',()=>doc.getElementById('battle-sound')?.click());
let soundStamp='';
let encounterStamp='',foeContext='',lastDefeated=false,bossSeen=false,cueUntil=0,receiptUntil=0,lootReady=false,lootSeen=new Set();
function encounterView(state,shot){
 const pack=shot?.pack||shot?.enemy?.enemies||[],event=shot?.healthEvent||shot?.event;
 if(state?.map!=='journey'||!shot?.enemy||!pack.length)return null;
 const health=pack.reduce((n,e)=>n+Math.max(0,root.CombatFeedback?.enemyHealth?.(e,shot.p||0,event)??e.hp??0),0),max=pack.reduce((n,e)=>n+Math.max(0,e.max||0),0);
 const boss=!!shot.enemy.boss,region=shot.enemy.adventure||World.describe(shot.enemy.stage||state.stage,state.adventure?.difficulty),moving=!!shot.journey?.moving;
 const bossLabel='지역 보스';
 return {name:shot.enemy.name||'몬스터',ratio:max>0?Math.max(0,Math.min(1,health/max)):0,boss,bossLabel,defeated:health<=0,moving,context:[state.map,region.difficultyId,shot.enemy.stage].join(':'),kind:state.paused?'일시정지':moving?'다음 전투로 이동':health<=0?'격파':boss?bossLabel:'자동 전투'};
}
function renderEncounter(state,shot){
 const audio=root.BattleAudio,audioEnabled=!!audio?.enabled,soundKey=String(audioEnabled)+':'+String(!!audio?.available?.());
 if(soundStamp!==soundKey){soundStamp=soundKey;sound.disabled=!audio?.available?.();sound.setAttribute('aria-pressed',String(audioEnabled));sound.setAttribute('aria-label',audioEnabled?'전투 소리 끄기':'전투 소리 켜기');sound.classList.toggle('muted',!audioEnabled);}
 const view=encounterView(state,shot),clock=Number.isFinite(shot?.clock)?shot.clock:0;
 if(!view){foe.hidden=true;milestone.hidden=true;receipt.hidden=true;encounterStamp='';foeContext='';bossSeen=false;lastDefeated=false;cueUntil=0;receiptUntil=0;return;}
 if(view.context!==foeContext){foeContext=view.context;bossSeen=false;lastDefeated=false;}
 if(view.boss&&!view.moving){
  if(!view.defeated&&(!bossSeen||lastDefeated)){milestone.textContent=view.bossLabel+' 출현 · '+view.name;cueUntil=clock+2200;bossSeen=true;}
  if(view.defeated&&!lastDefeated&&bossSeen){milestone.textContent='보스 격파 · '+view.name;cueUntil=clock+2600;}
 }
 lastDefeated=view.defeated;
 const key=JSON.stringify([view.name,view.kind,view.boss,Math.round(view.ratio*1000)]);
 if(key!==encounterStamp){encounterStamp=key;foeName.textContent=view.name;foeKind.textContent=view.kind;foe.classList.toggle('boss',view.boss);foeFill.style.setProperty('--foe-health',String(view.ratio));foeRail.setAttribute('aria-valuenow',String(Math.round(view.ratio*100)));foeRail.setAttribute('aria-valuetext',Math.round(view.ratio*100)+'%');}
 foe.hidden=view.moving;milestone.hidden=clock>=cueUntil;
 // Actual accepted loot UUIDs only; never infer gold/XP or replay the initial history.
 const rows=Array.isArray(state.lootHistory)?state.lootHistory:[],fresh=lootReady?rows.filter(row=>row.id&&!lootSeen.has(row.id)):[];
 lootSeen=new Set(rows.map(row=>row.id).filter(Boolean));lootReady=true;
 if(fresh.length){const item=fresh[0];receipt.textContent=(item.autoDismantled?'자동분해 · ':'획득 · ')+String(item.name||'장비')+(fresh.length>1?' 외 '+(fresh.length-1)+'개':'');receiptUntil=clock+3600;}
 receipt.hidden=clock>=receiptUntil;
}
repeat.addEventListener('click',()=>{if(!api||api.isBusy()||difficultyPending||!latest||latest.map==='damageboss')return;doc.getElementById('hold')?.click();});
function openNext(){if(!api||api.isBusy()||difficultyPending||!latest)return;root.switchTab('regions');if(nextRoute)root.WorldMapUI?.previewRegion?.(nextRoute.difficulty,nextRoute.stage);}
regions.addEventListener('click',openNext);
const frame=doc.querySelector('.game-window');
if(frame){const dock=h('nav',{className:'adventure-navigation','aria-label':'전투 화면 메뉴'});for(const [tab,glyph,label]of [['battle','battle','모험'],['companions','companions','동료'],['skills','classes','스킬'],['inventory','inventory','장비'],['more','menu','메뉴']])dock.append(h('button',{type:'button','data-tab':tab,className:tab==='battle'?'active':'',...(tab==='battle'?{'aria-current':'page'}:{})},icon(glyph),h('span',{},label)));frame.append(dock);}
function render(state,shot){
 if(!api||!state)return;const tab=api.getContext().tab;if(tab!=='battle')closeDifficulty(false);if(tab!=='battle'&&!root.BattleSidePanel?.isBattleVisible(tab))return;
 latest=state;renderEncounter(state,shot);renderDifficulty(state);const model=World.view(state),shown=state.map==='journey'?(shot?.enemy?.adventure||World.describe(shot?.enemy?.stage||state.stage,state.adventure?.difficulty)):null;
 const selected=shown?.difficultyId||model.difficultyId,blocked=difficultyPending||!!api.isBusy(),stage=shown?.stage||shot?.enemy?.stage||state.stage;
 const nextStage=(Math.floor((Math.max(1,stage)-1)/World.roundsPerRegion)+1)*World.roundsPerRegion+1,atEnd=!!shown&&nextStage>World.maxStage,next=shown&&!atEnd?World.describe(nextStage,selected):null;
 const entryReady=!!next&&model.difficultyUnlocked[selected]===true&&nextStage<=Math.min(World.maxStage,(model.tracks[selected]?.cleared||0)+1);
 const nextHint=atEnd?'마지막 지역 도달':!next?'지역과 난이도 선택':model.difficultyUnlocked[selected]!==true?'난이도 해금 후 입장':entryReady?'입장 가능 · '+nextStage+'라운드':'전체 '+(nextStage-1)+'라운드 완료 필요';
 const place=state.map==='relic'?'고대 유물 정원 · '+(state.dungeonWave||1)+'웨이브':state.map==='damageboss'?'무한룡의 시험 · 60초 도전':state.map==='abyss'?'심연의 틈 · 보스전':(shown?.name||model.name)+' · '+(shown?.round||model.round)+'라운드';
 const key=JSON.stringify([state.map,selected,model.difficultyUnlocked,state.hold,blocked,place,next?.name,nextStage,nextHint]);if(stamp===key)return;stamp=key;
 subtitle.textContent=place;nextName.textContent=atEnd?'원정의 끝':next?.name||'지역 탐험';nextNote.textContent=nextHint;nextRoute=next?{difficulty:selected,stage:nextStage}:null;
 nextCard.classList.toggle('route-ready',entryReady);nextCard.classList.toggle('route-locked',!!next&&!entryReady);
 regionLabel.textContent=atEnd?'지역 선택':next?'경로 확인':'지역 선택';
 for(const {definition,control}of controls){const current=state.map==='journey'&&definition.id===selected,open=!!model.difficultyUnlocked[definition.id];control.disabled=blocked;control.classList.toggle('selected',current);control.classList.toggle('locked',!open);control.setAttribute('aria-pressed',String(current));control.title=open?definition.name+' · 난이도와 저장 위치 확인':'최고 라운드 '+definition.unlockBest+'에서 해금 · 조건 확인';}
 repeat.disabled=blocked||state.map==='damageboss';repeat.setAttribute('aria-pressed',String(!!state.hold));repeat.classList.toggle('selected',!!state.hold);repeat.title=state.map==='damageboss'?'무한룡 도전 중에는 반복 사냥을 바꿀 수 없습니다.':state.hold?'현재 라운드 반복 중 · 해제하기':'현재 라운드를 반복해서 사냥';
 // At the end there is no next route, but this is still the existing map entry.
 // Keep earlier regions and difficulties reachable without inventing a target.
 regions.disabled=blocked;regions.title=atEnd?'마지막 지역에 도달했습니다. 이전 지역과 난이도를 선택하세요.':next?next.name+' · '+nextHint+' · 경로와 진입 조건 확인':'지역과 난이도 선택';nextCard.setAttribute('aria-label',nextName.textContent+' · '+nextHint+' · '+(next?'경로 확인':'지역과 난이도 선택'));
}
root.AdventurePresentation={init(bridge){api=bridge;stamp='';const context=api.getContext();if(context.state)render(context.state,root.BattleArt?.snapshot?.());},render,encounterView,afterNavigate(tab){if(tab!=='battle')closeDifficulty(false);}};
})(typeof globalThis!=='undefined'?globalThis:this);
