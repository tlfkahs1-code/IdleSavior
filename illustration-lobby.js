/* Illustration-led home. Reuses the host's single battle canvas and server snapshot. */
(function(root){
'use strict';
const doc=root.document,frame=doc.querySelector('.game-window'),content=doc.getElementById('game-content');
if(!frame||!content)return;
const h=root.RPGUI.h,byId=id=>doc.getElementById(id);
// Presentation themes never add a playable hero or change account data.
const themes=Object.freeze({
 baekHarin:Object.freeze({id:'baek-harin-v1',mode:'video',name:'백하린',meta:'유라시아 제국의 황녀 · 대표 일러스트',heroJob:null,backgroundImage:'assets/lobby/baek-harin-lobby-v1.webp',posterUrl:'assets/lobby/baek-harin-lobby-v1.webp',mp4Url:'assets/lobby/baek-harin-motion-v1/queen_living_portrait.mp4',mediaSize:Object.freeze({width:1672,height:942,contentHeight:941})}),
 eternalFallen:Object.freeze({id:'eternal-fallen-v2',mode:'video',name:'이터널폴른',meta:'타락성녀 · 대표 일러스트',heroJob:'fallen',backgroundImage:'assets/lobby/media-v2/poster_1280.webp',posterUrl:'assets/lobby/media-v2/poster_1280.webp',webmUrl:'assets/lobby/media-v2/lobby_1280.webm',mp4Url:'assets/lobby/media-v2/lobby_1280.mp4'})
});
const presentation=themes.baekHarin;
frame.dataset.lobbyTheme=presentation.id;frame.dataset.lobbyMedia=presentation.mode;
frame.style.setProperty('--lobby-art-image','url("'+presentation.backgroundImage+'")');
function icon(name){const el=h('span',{className:'lobby-icon','aria-hidden':'true'});el.innerHTML=root.PremiumIcons.svg(name);return el;}
function button(label,attrs,kind='quiet'){return h('button',{className:kind,...attrs},label);}
function heading(name,title,aside){return h('div',{className:'lobby-card-heading'},h('div',{},icon(name),h('h2',{},title)),aside);}
const lobby=h('section',{id:'lobby-view',className:'illustration-lobby','aria-label':'일러스트 중심 로비'});
const art=h('div',{className:'lobby-art','aria-hidden':'true'});
const left=h('div',{className:'lobby-left'},
 h('div',{className:'lobby-hero-copy'},h('span',{className:'lobby-eyebrow'},'HERO OF THE DAWN'),
 h('h2',{id:'lobby-hero-name'},presentation.name),h('p',{id:'lobby-hero-meta'},presentation.meta),
 button('동료 관리',{id:'lobby-companion-button','data-tab':'companions'},'lobby-companion-action')),
 h('article',{className:'lobby-mission-card'},heading('missions','동료 미션',button('미션 보기',{'data-tab':'missions'})),
 h('p',{id:'lobby-mission-title'},'동료 획득 미션을 확인하세요'),
 h('div',{className:'lobby-mission-status'},h('progress',{id:'lobby-mission-progress',max:1,value:0,'aria-label':'동료 미션 진행'}),h('span',{id:'lobby-mission-count'},'—'))));
const battleHost=h('div',{id:'lobby-battle-host','aria-label':'실시간 전투 미리보기'});
const battleCard=h('article',{className:'lobby-battle-card'},heading('battle','진행 중인 전투',h('small',{id:'lobby-battle-place'},'모험 준비 중')),battleHost,
 h('div',{className:'lobby-battle-footer'},h('span',{id:'lobby-battle-state'},'서버 연결 중'),button('전투 화면  ›',{'data-lobby-action':'open-battle'})));
const rewardItems=h('div',{className:'lobby-reward-items'},
 h('div',{},icon('gold'),h('small',{},'골드'),h('b',{id:'lobby-gold-earned'},'—')),
 h('div',{},icon('inventory'),h('small',{},'보관 장비'),h('b',{id:'lobby-item-earned'},'—')),
 h('div',{},icon('inventory'),h('small',{},'자동분해'),h('b',{id:'lobby-essence-earned'},'—')));
const rewards=h('article',{className:'lobby-reward-card'},heading('reward','최근 방치 보상',h('span',{className:'lobby-paid'},'자동 지급')),
 h('p',{id:'lobby-reward-summary'},'최대 8시간의 방치 보상이 자동으로 지급됩니다.'),rewardItems,
 h('div',{className:'lobby-reward-actions'},button('지역 탐험',{'data-tab':'regions'}),button('획득 내역  ›',{'data-tab':'loot'},'primary')));
lobby.append(art,h('div',{className:'lobby-grid'},left,h('div',{className:'lobby-right'},battleCard,rewards)));
content.prepend(lobby);doc.body.classList.add('illustration-game');frame.classList.add('illustration-shell');
const battleView=byId('battle-view'),scene=battleView.querySelector('.scene'),originalParent=scene.parentNode,marker=doc.createComment('single battle scene home');
originalParent.insertBefore(marker,scene);
scene.append(button('‹ 로비',{'data-tab':'lobby',className:'lobby-exit-combat','aria-label':'전투 닫기 · 로비로 돌아가기',title:'로비로 돌아가기'}));
// The adventure dock opens the full battlefield; the menu and back control retain lobby access.
const menuHome=doc.querySelector('.fantasy-menu-footer [data-tab="battle"]');if(menuHome)menuHome.dataset.tab='lobby';
const back=frame.querySelector('.game-return');back.dataset.tab='lobby';back.setAttribute('aria-label','로비로 돌아가기');back.querySelector('span:not(.premium-icon)').textContent='로비';
const settings=button('설정',{'data-lobby-action':'settings','aria-label':'전투와 화면 설정',className:'lobby-settings'});settings.replaceChildren(icon('settings'));frame.querySelector('header').append(settings);
let previewVisible=true,current='lobby',refreshPending=false,sizeKey='',refreshes=0;
function refreshScale(){if(refreshPending)return;refreshPending=true;root.requestAnimationFrame(()=>{refreshPending=false;const game=root.BattleArt?.game;if(!game)return;const bounds=byId('scene').getBoundingClientRect();if(!bounds.width||!bounds.height)return;const key=Math.round(bounds.width)+'/'+Math.round(bounds.height);if(key===sizeKey)return;sizeKey=key;game.scale.getParentBounds?.();game.scale.refresh();refreshes++;});}
function afterNavigate(tab){current=tab;if(tab==='lobby'&&scene.parentNode!==battleHost)battleHost.append(scene);else if(tab==='battle'&&scene.parentNode!==originalParent)originalParent.insertBefore(scene,marker.nextSibling);if(tab==='lobby'||tab==='battle')refreshScale();}
if(typeof root.ResizeObserver==='function'){const observer=new root.ResizeObserver(()=>{if(current==='lobby'||current==='battle')refreshScale();});observer.observe(battleHost);observer.observe(battleView);}
if(typeof root.IntersectionObserver==='function'){const observer=new root.IntersectionObserver(entries=>{previewVisible=entries.some(e=>e.isIntersecting);},{root:content,threshold:.05});observer.observe(battleHost);}
const textCache=new Map();let writes=0;
function set(id,value){value=String(value);if(textCache.get(id)===value)return;textCache.set(id,value);byId(id).textContent=value;writes++;}
const number=n=>Math.floor(Number(n)||0).toLocaleString('ko-KR');
function shortNumber(n){const value=Math.floor(Number(n)||0);for(const [scale,unit] of [[1e12,'조'],[1e8,'억'],[1e4,'만']])if(value>=scale)return (Math.floor(value/scale*100)/100).toLocaleString('ko-KR')+unit;return number(value);}
const conditionNames={kills:'몬스터 처치',best:'최고 라운드',crafted:'제작 성공',level:'동료 최고 레벨',bosses:'보스 토벌'};
function render(snapshot,selected,missions=[]){
 if(current!=='lobby'||!snapshot)return;
 const hero=presentation.heroJob?snapshot.heroes.filter(x=>x.job===presentation.heroJob).sort((a,b)=>b.tier-a.tier||b.level-a.level)[0]:null;
 set('lobby-hero-name',hero?root.IdleEngine.title(hero):presentation.name);
 set('lobby-hero-meta',hero?hero.tier+'단 · Lv. '+number(hero.level)+(snapshot.party.includes(hero.id)?' · 출전 중':' · 대기 중'):presentation.meta);
 const companion=byId('lobby-companion-button');
 if(hero){companion.dataset.hero=String(hero.id);companion.dataset.inspect='true';delete companion.dataset.tab;}else{companion.dataset.tab='companions';delete companion.dataset.hero;delete companion.dataset.inspect;}
 const map=root.GameData.maps.find(m=>m.id===snapshot.map),shown=root.BattleArt?.displayEnemy(snapshot),stage=shown?.stage||snapshot.stage;
 const region=snapshot.map==='journey'&&snapshot.adventure&&root.WorldProgression?(shown?.adventure||root.WorldProgression.describe(stage,snapshot.adventure.difficulty)):null;
 set('lobby-battle-place',region?region.name+' '+region.round+'/10 · '+region.difficultyName:snapshot.map==='relic'?'고대 유물 정원 · '+(snapshot.dungeonWave||1)+'/6 웨이브':snapshot.map==='damageboss'?'무한룡의 시험 · '+Math.max(0,60-(snapshot.damageBoss?.elapsed||0))+'초':snapshot.map==='abyss'?'심연의 틈 · 보스 도전':(map?.name||'모험')+' · '+number(stage)+' 라운드');
 set('lobby-battle-state',snapshot.paused?'사냥 일시정지':snapshot.map==='damageboss'&&snapshot.damageBoss?.complete?'도전 완료':'자동 전투 중');
 const pending=missions.filter(m=>m.released&&!m.owned&&!m.retired),mission=pending.find(m=>m.ready)||pending[0];
 const progress=byId('lobby-mission-progress');
 if(mission){const condition=mission.conditions.find(c=>c.current<c.target)||mission.conditions[0],goal=Math.max(1,Number(condition?.target)||1),done=Math.max(0,Math.min(goal,Number(condition?.current)||0));
  set('lobby-mission-title',mission.name+(condition?' · '+(conditionNames[condition.key]||'진행'):' '));set('lobby-mission-count',mission.ready?'보상 수령 가능':number(done)+' / '+number(goal));
  if(progress.max!==goal)progress.max=goal;if(progress.value!==done)progress.value=done;
 }else{set('lobby-mission-title','현재 동료 미션을 모두 완료했어요');set('lobby-mission-count','완료');if(progress.max!==1)progress.max=1;if(progress.value!==1)progress.value=1;}
 const offline=snapshot.offlineSummary;
 set('lobby-reward-summary',offline?'최근 방치 '+number(Math.floor(offline.seconds/60))+'분 · '+number(offline.kills)+' 처치 · 지급 완료':'접속하지 않은 동안의 보상도 자동 지급 · 최대 8시간');
 set('lobby-gold-earned',offline?shortNumber(offline.gold):'—');const gold=byId('lobby-gold-earned'),exactGold=offline?number(offline.gold):'';if(gold.title!==exactGold)gold.title=exactGold;set('lobby-item-earned',offline?number(offline.items)+'개':'—');set('lobby-essence-earned',offline?number(offline.autoDismantled)+'개':'—');
 const paid=lobby.querySelector('.lobby-paid');if(paid.textContent!==(offline?'지급 완료':'자동 지급'))paid.textContent=offline?'지급 완료':'자동 지급';
}
doc.addEventListener('click',event=>{const trigger=event.target.closest('[data-lobby-action]');if(!trigger)return;
 if(trigger.dataset.lobbyAction==='open-battle')root.switchTab('battle');
 if(trigger.dataset.lobbyAction==='settings'){root.switchTab('journey');const panel=doc.querySelector('.battle-options');panel.open=true;panel.scrollIntoView({block:'nearest'});panel.querySelector('summary').focus();}
});
root.LobbyUI={render,afterNavigate,presentation,themes,isBattleVisible:tab=>tab==='battle'||tab==='lobby'&&previewVisible,audit:()=>({screen:current,textWrites:writes,scaleRefreshes:refreshes,sceneCount:doc.querySelectorAll('#scene').length,canvasCount:byId('scene').querySelectorAll('canvas').length})};
battleView.hidden=true;lobby.hidden=false;root.GameWindow.activate('lobby');afterNavigate('lobby');
})(globalThis);
