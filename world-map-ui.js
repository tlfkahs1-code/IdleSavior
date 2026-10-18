/* Region previews are local. Only explicit challenge/farm controls select a server route. */
(function(root){
'use strict';
const doc=root.document,U=root.RPGUI,World=root.WorldProgression;
if(!doc||!U||!World)return;
const h=U.h,host=doc.getElementById('game-content');if(!host)return;
const regions=World.definitions,difficulties=World.difficulties,roundsPerRegion=World.roundsPerRegion,regionsPerExpedition=regions.length,roundsPerExpedition=regionsPerExpedition*roundsPerRegion;
let api=null,stamp='',selection=null,preview=false,draftHold=false,pending=false,pendingKind='',pendingHold=null,error='';
const title=h('h2',{},'지역 원정'),summary=h('p',{className:'world-map-subtitle'},'세 지역을 잇는 길 · 지역마다 10개의 라운드');
const live=h('div',{className:'world-live-route','aria-label':'현재 사냥 경로'});
const tabs=h('div',{className:'world-difficulty-tabs',role:'tablist','aria-label':'원정 난이도'});
const expeditionTitle=h('h3',{id:'world-expedition-title'}),expeditionNote=h('span',{className:'world-expedition-note'});
const previous=h('button',{type:'button',id:'world-expedition-previous',className:'world-expedition-nav','aria-label':'이전 원정'},'‹');
const next=h('button',{type:'button',id:'world-expedition-next',className:'world-expedition-nav','aria-label':'다음 원정'},'›');
const cards=h('div',{className:'world-region-cards','aria-label':'원정 지역'});
const routeTitle=h('h3',{id:'world-route-title'}),routeStatus=h('span',{className:'world-route-status'});
const route=h('div',{className:'world-round-route','aria-label':'선택한 지역의 10개 라운드'});
const detail=h('aside',{className:'world-round-detail','aria-label':'선택한 라운드 상세'});
const notice=h('p',{id:'world-map-notice',className:'world-map-notice',role:'status','aria-live':'polite'});
const regionSelection=h('div',{id:'world-region-selection',role:'tabpanel','aria-labelledby':'world-difficulty-normal'},
 h('div',{className:'world-expedition-heading'},h('div',{},expeditionTitle,expeditionNote),h('div',{className:'world-expedition-controls'},previous,next)),cards,
 h('div',{className:'world-map-layout'},h('section',{className:'world-route-panel','aria-labelledby':routeTitle.id},h('div',{className:'world-route-heading'},h('div',{},h('small',{},'선택한 지역'),routeTitle),routeStatus),route,h('div',{className:'world-route-legend'},h('span',{},h('i',{className:'world-legend-dot cleared'}),'완료'),h('span',{},h('i',{className:'world-legend-dot current'}),'사냥 중'),h('span',{},h('i',{className:'world-legend-dot boss'}),'10구간 지역 보스'))),detail));
const page=h('section',{id:'regions-view',className:'panel page world-map-page',hidden:true,'aria-label':'지역과 난이도 선택'},
 h('div',{className:'world-map-heading'},h('div',{},h('small',{className:'world-map-eyebrow'},'ATLAS OF THE NINTH DAWN'),title,summary),live),tabs,regionSelection,notice);
host.append(page);

function svg(tag,attributes,children=[]){const el=doc.createElementNS('http://www.w3.org/2000/svg',tag);for(const [key,value] of Object.entries(attributes||{}))el.setAttribute(key,String(value));el.append(...children);return el;}
const silhouettes=[
 [['path','M0 53 20 32 40 52 56 22 82 53 102 35 126 56 160 52V82H0Z'],['path','M28 61V30m-13 18 13-16 13 16M65 67V23m-17 28 17-24 17 24M110 65V30m-13 18 13-16 13 16']],
 [['path','M0 55Q22 38 46 54T93 54T160 58V82H0Z'],['path','M31 66V43h14v23m-18-23h22M75 61V31h15v30m-21-30h27M118 69V48h15v21m-20-21h25']],
 [['path','M0 71 33 31 54 55 84 15 111 51 129 30 160 66V82H0Z'],['path','M66 37 84 15 99 36 90 31 84 37 78 31ZM18 49 33 31 45 48 34 43Z']],
 [['path','M0 72 37 55 68 18 85 18 119 59 160 72V82H0Z'],['path','M68 18 74 35 81 22 85 18m-11 17 12 14-1 16 10 12M71 12q6-14 13-4m-9-9q9-9 16 2']],
 [['path','M0 65Q40 52 80 65T160 65V82H0Z'],['path','M48 65V42l32-22 32 22v23M43 43h74M59 65V45m14 20V45m14 20V45m14 20V45M76 15h8m-4-4v8']],
 [['path','M0 58Q18 47 37 58T74 58T111 58T160 56V82H0Z'],['path','M0 70q20-11 40 0t40 0 40 0 40 0M95 50V23h14v30M91 23h22l-11-9ZM97 31h10m-30-1 17-4m16 0 20 5']]
];
function landmark(index,large=false){const parts=silhouettes[index%6];return svg('svg',{viewBox:'0 0 160 82',class:large?'world-landmark large':'world-landmark','aria-hidden':'true',focusable:'false'},[
 svg('circle',{cx:index===4?32:126,cy:17,r:index===4?2:8,class:'world-landmark-moon'}),
 ...parts.map(([tag,d],i)=>svg(tag,{d,class:i?'world-landmark-detail':'world-landmark-terrain',...(i?{fill:'none','stroke-linecap':'round','stroke-linejoin':'round'}:{})}))]);}
const positions=[[5,60],[15,34],[25,55],[35,30],[45,50],[55,70],[65,43],[75,64],[85,39],[95,55]];
function line(){return svg('svg',{viewBox:'0 0 1000 180',preserveAspectRatio:'none',class:'world-route-line','aria-hidden':'true',focusable:'false'},[
 svg('path',{d:'M50 108 C85 108 112 61 150 61 S211 99 250 99 S311 54 350 54 S411 90 450 90 S511 126 550 126 S611 77 650 77 S711 115 750 115 S811 70 850 70 S910 99 950 99',fill:'none'})]);}
function integer(value,fallback=1){return Number.isSafeInteger(value)&&value>=0?value:fallback;}
function track(model,id){const row=model.tracks?.[id];return {stage:Math.max(1,integer(row?.stage)),cleared:integer(row?.cleared,0)};}
function unlocked(model,id){return !!model.difficultyUnlocked?.[id];}
function limit(model,id){return Math.min(World.maxStage,track(model,id).cleared+1);}
function sameLive(model){return model.active!==false&&selection.difficulty===model.difficultyId&&selection.stage===model.stage;}
function selectedHold(model){return sameLive(model)?pendingKind==='hold'&&pendingHold!==null?pendingHold:!!model.hold:draftHold;}
function busy(){return pending||!!api?.isBusy();}
function select(difficulty,stage){if(busy())return;draftHold=selectedHold(World.view(api.getContext().state));selection={difficulty,stage};preview=true;error='';stamp='';render();}
function moveExpedition(delta){if(!api||busy())return;const model=World.view(api.getContext().state),current=World.describe(selection.stage,selection.difficulty),expedition=current.expedition+delta,stage=(expedition-1)*roundsPerExpedition+1;if(expedition<1||stage>limit(model,selection.difficulty))return;select(selection.difficulty,stage);}
previous.addEventListener('click',()=>moveExpedition(-1));next.addEventListener('click',()=>moveExpedition(1));
async function commit(type,args,navigate=false){
 if(!api||busy())return;pending=true;pendingKind=type;pendingHold=type==='hold'?args.hold:null;error='';stamp='';render();
 try{const result=await api.action(type,args);if(!result||result.error)throw Error(result?.error||'원정 선택을 저장하지 못했어요. 다시 시도해 주세요.');if(navigate){preview=false;selection=null;api.switchTab('battle');}}
 catch(cause){error=cause?.message||'원정 선택을 저장하지 못했어요. 다시 시도해 주세요.';}
 finally{pending=false;pendingKind='';pendingHold=null;stamp='';render();}
}
function paintTabs(model){
 tabs.replaceChildren(...difficulties.map(def=>{const selected=selection.difficulty===def.id,open=unlocked(model,def.id),button=h('button',{id:'world-difficulty-'+def.id,type:'button',role:'tab',className:'world-difficulty-tab'+(selected?' selected':'')+(!open?' locked':''),'aria-selected':String(selected),'aria-controls':'world-region-selection',tabindex:selected?0:-1,'data-world-difficulty':def.id,disabled:busy()||!open,title:open?def.name+' 난이도':('최고 라운드 '+def.unlockBest+'에서 해금')},h('span',{},def.name),h('small',{},open?track(model,def.id).cleared+'라운드 완료':'최고 '+def.unlockBest+' 해금'));
  button.addEventListener('click',()=>{if(!open||busy()||selection.difficulty===def.id)return;draftHold=!!model.hold;select(def.id,Math.min(limit(model,def.id),track(model,def.id).stage));tabs.querySelector('[data-world-difficulty="'+def.id+'"]')?.focus({preventScroll:true});});return button;}));
}
tabs.addEventListener('keydown',event=>{const id=event.target?.dataset?.worldDifficulty,index=difficulties.findIndex(def=>def.id===id);if(index<0)return;const available=difficulties.filter(def=>!tabs.querySelector('[data-world-difficulty="'+def.id+'"]')?.disabled);let chosen;if(event.key==='Home')chosen=available[0];else if(event.key==='End')chosen=available.at(-1);else if(event.key==='ArrowRight'||event.key==='ArrowLeft'){const offset=event.key==='ArrowRight'?1:-1,at=available.findIndex(def=>def.id===id);chosen=available[(at+offset+available.length)%available.length];}else return;if(!chosen)return;event.preventDefault();tabs.querySelector('[data-world-difficulty="'+chosen.id+'"]')?.click();});
function paintCards(model,chosen){
 const first=(chosen.expedition-1)*roundsPerExpedition+1,row=track(model,selection.difficulty),cap=limit(model,selection.difficulty),liveRoute=World.describe(model.stage,model.difficultyId);
 cards.replaceChildren(...regions.map((def,index)=>{const firstStage=first+index*roundsPerRegion,desc=World.describe(firstStage,selection.difficulty),completed=Math.max(0,Math.min(roundsPerRegion,row.cleared-firstStage+1)),open=unlocked(model,selection.difficulty)&&firstStage<=cap,selected=chosen.regionIndex===index,isCurrent=sameLive(model)&&liveRoute.expedition===chosen.expedition&&liveRoute.regionIndex===index;
  const card=h('button',{type:'button',className:'world-region-card world-biome-'+def.id+(selected?' selected':'')+(isCurrent?' current':'')+(!open?' locked':''),'data-world-region':def.id,'aria-pressed':String(selected),'aria-label':desc.name+' · '+(open?completed+' / 10 완료':'이전 지역 클리어 후 해금')+(isCurrent?' · 사냥 중':''),disabled:busy()||!open},h('span',{className:'world-region-number'},String(index+1).padStart(2,'0')),landmark(index),h('span',{className:'world-region-state'},!open?'잠김':isCurrent?'사냥 중':completed===10?'지역 완료':selected?'선택한 지역':'원정 지역'),h('b',{},desc.name),h('span',{className:'world-region-progress'},h('span',{},open?completed+' / 10 완료':'이전 지역 완료 후 해금'),h('i',{},h('i',{style:{width:completed*10+'%'}}))));
  card.addEventListener('click',()=>{if(!open||busy())return;const saved=row.stage,stage=saved>=firstStage&&saved<firstStage+10?saved:firstStage;select(selection.difficulty,Math.min(stage,cap));cards.querySelector('[data-world-region="'+def.id+'"]')?.focus({preventScroll:true});});return card;}));
}
function paintRoute(model,chosen){
 const first=chosen.stage-chosen.round+1,row=track(model,selection.difficulty),cap=limit(model,selection.difficulty);
 route.className='world-round-route world-biome-'+chosen.regionId;route.replaceChildren(line(),h('span',{className:'world-route-watermark'},landmark(chosen.regionIndex,true)),...positions.map(([left,top],index)=>{
  const stage=first+index,desc=World.describe(stage,selection.difficulty),selected=stage===selection.stage,complete=stage<=row.cleared,open=unlocked(model,selection.difficulty)&&stage<=cap,isCurrent=sameLive(model)&&model.stage===stage,boss=desc.bossKind;
  const button=h('button',{type:'button',className:'world-round-node'+(selected?' selected':'')+(complete?' cleared':'')+(isCurrent?' current':'')+(boss?' boss '+boss:'')+(!open?' locked':''),'data-world-round':String(index+1),'aria-pressed':String(selected),'aria-label':desc.round+'라운드 · '+(boss==='region'?'지역 보스':'일반 전투')+' · '+(open?complete?'완료':'도전 가능':'이전 라운드 완료 후 해금'),disabled:busy()||!open,style:{left:left+'%',top:top+'%'}},h('span',{className:'world-node-ring'},String(index+1).padStart(2,'0')),h('span',{className:'world-node-label'},boss==='region'?'지역 보스':complete?'완료':isCurrent?'사냥 중':!open?'잠김':'라운드 '+(index+1)));
  button.addEventListener('click',()=>{if(!open||busy())return;select(selection.difficulty,stage);route.querySelector('[data-world-round="'+(index+1)+'"]')?.focus({preventScroll:true});});return button;}));
}
function paintDetail(model,chosen){
 const row=track(model,selection.difficulty),canSelect=unlocked(model,selection.difficulty)&&chosen.stage<=limit(model,selection.difficulty),isCurrent=sameLive(model)&&model.stage===chosen.stage,complete=chosen.stage<=row.cleared,boss=chosen.bossKind,hold=selectedHold(model);
 const challenge=h('button',{id:'world-challenge',type:'button',className:'primary world-challenge',disabled:busy()||!canSelect},pendingKind==='adventure-select'?'이동 중…':'도전하기');
 const farm=h('button',{id:'world-farm',type:'button',className:'world-farm',disabled:busy()||!canSelect},'이 라운드 반복 사냥');
 challenge.addEventListener('click',()=>commit('adventure-select',{difficulty:selection.difficulty,stage:selection.stage,hold:selectedHold(World.view(api.getContext().state))},true));
 farm.addEventListener('click',()=>commit('adventure-select',{difficulty:selection.difficulty,stage:selection.stage,hold:true},true));
 const advance=h('input',{id:'world-auto-advance',type:'checkbox',disabled:busy()});advance.checked=!hold;
 advance.addEventListener('change',()=>{if(busy())return;const latest=World.view(api.getContext().state),desired=!advance.checked;if(sameLive(latest))commit('hold',{hold:desired});else{draftHold=desired;stamp='';render();}});
 detail.replaceChildren(h('small',{className:'world-detail-eyebrow'},isCurrent?'현재 사냥 중':preview?'선택 미리보기':'현재 원정'),h('div',{className:'world-detail-identity'},h('h3',{},chosen.name),h('span',{className:'world-detail-difficulty'},chosen.difficultyName)),h('div',{className:'world-detail-round'},h('strong',{},String(chosen.round).padStart(2,'0')),h('span',{},'/ 10',h('small',{},boss==='region'?'지역 보스':'일반 전투'))),h('p',{className:'world-detail-description'},boss==='region'?'이 지역의 마지막 관문이에요. 처치하면 다음 지역의 길이 열립니다.':'파티가 자동으로 적과 싸우며 경험치와 장비를 모아요.'),h('dl',{className:'world-detail-facts'},h('div',{},h('dt',{},'원정'),h('dd',{},chosen.expedition+'번째 원정')),h('div',{},h('dt',{},'전체 라운드'),h('dd',{},chosen.stage.toLocaleString('ko-KR'))),h('div',{},h('dt',{},'진행 상태'),h('dd',{},!canSelect?'이전 라운드 완료 후 해금':isCurrent?'현재 사냥 중':complete?'클리어 · 다시 도전 가능':'새로운 도전'))),h('label',{className:'world-advance-option',for:advance.id},h('span',{},h('b',{},'클리어 후 다음 지역 이동'),h('small',{},sameLive(model)?'현재 사냥에 적용 · 라운드를 따라 자동 진행':'도전할 때 적용 · 라운드를 따라 자동 진행')),advance),challenge,farm,h('p',{className:'world-preview-note'},'지역·라운드 선택은 미리보기예요. 도전하면 사냥 위치가 바뀝니다.'));
}
function render(){
 if(!api)return;const context=api.getContext();if(context.tab!=='regions')return;
 if(!context.state){notice.textContent='원정 정보를 불러오는 중이에요.';page.setAttribute('aria-busy','true');for(const control of [...page.querySelectorAll('button'),...page.querySelectorAll('input')])control.disabled=true;stamp='';return;}
 const model=World.view(context.state);if(!selection||!preview){selection={difficulty:model.difficultyId,stage:model.stage};draftHold=!!model.hold;}
 if(!difficulties.some(def=>def.id===selection.difficulty))selection={difficulty:model.difficultyId,stage:model.stage};
 const chosen=World.describe(selection.stage,selection.difficulty),row=track(model,selection.difficulty);
 const key=JSON.stringify([selection,preview,draftHold,pending,pendingKind,pendingHold,error,api.isBusy(),model.stage,model.difficultyId,model.cleared,model.hold,model.active,model.tracks,model.difficultyUnlocked]);if(stamp===key)return;stamp=key;
 page.setAttribute('aria-busy',String(pending));
 live.replaceChildren(h('small',{},model.active===false?'저장한 원정 경로':'현재 사냥 경로'),h('b',{},model.difficultyName+' · '+model.name+' '+model.round+'라운드'));
 paintTabs(model);regionSelection.setAttribute('aria-labelledby','world-difficulty-'+selection.difficulty);expeditionTitle.textContent=chosen.expedition+'번째 원정';expeditionNote.textContent=chosen.difficultyName+' · 세 지역을 지나 다음 원정으로';
 previous.disabled=busy()||chosen.expedition<=1;next.disabled=busy()||!unlocked(model,selection.difficulty)||chosen.expedition*roundsPerExpedition+1>limit(model,selection.difficulty);next.title=next.disabled&&!busy()?'이번 원정의 세 지역을 완료하면 열립니다.':'다음 원정';
 paintCards(model,chosen);routeTitle.textContent=chosen.name;routeStatus.textContent=Math.max(0,Math.min(10,row.cleared-(chosen.stage-chosen.round)))+' / 10 라운드 완료';paintRoute(model,chosen);paintDetail(model,chosen);
 notice.textContent=error||(pending?'원정 설정을 저장하는 중이에요.':!unlocked(model,selection.difficulty)?'이 난이도는 아직 잠겨 있어요.':row.cleared?'완료한 라운드는 언제든 다시 사냥할 수 있어요.':'첫 라운드에서 원정을 시작하세요.');notice.className='world-map-notice'+(error?' error':'');
}
root.WorldMapUI={init(bridge){api=bridge;},render,previewRegion(difficulty,stage){if(!api||busy()||!World.difficulties.some(d=>d.id===difficulty)||!Number.isInteger(stage)||stage<1||stage>World.maxStage)return false;select(difficulty,stage);return true;}};
})(globalThis);
