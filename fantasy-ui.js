/* Premium menu presentation. Existing navigation and server renderers own actions. */
(function(root){
'use strict';
const U=root.RPGUI,E=root.IdleEngine,h=U.h,frame=document.querySelector('.game-window');
if(!frame)return;
document.body.classList.add('fantasy-ui');
const entries=[
 ['companions','companions','동료','출전 · 성장'],['skills','spark','스킬','포인트 · 기술 수련'],['inventory','inventory','장비','강화 · 자동분해'],
 ['missions','missions','미션','동료 획득 · 보상'],['gacha','summon','소환','히든 동료'],
 ['school','classes','학교','건물 발전 · 연구 강화'],['craft','workshop','제작소','신화 장비 제작'],['fusion','fusion','합성','드래곤나이트'],
 ['classes','classes','직업 도감','전직 · 스킬'],['saints','saints','성녀 도감','빛과 어둠'],
 ['loot','farming','파밍 기록','획득 · 방치 보상'],['regions','maps','지역 탐험','10라운드 · 난이도 선택'],['journey','maps','특별 던전','유물 · 심연 · 무한룡'],
 ['settings','settings','설정','소리 · 화면 효과'],['statistics','log','전투 기록','공격 · 회복 기록']
];
const fallback={companions:'hero',inventory:'bag',missions:'scroll',summon:'summon',workshop:'sword',fusion:'orbit',classes:'book',saints:'sun',farming:'trophy',maps:'banner',settings:'settings',log:'chart',dawn:'star',battle:'sword',gold:'coin',essence:'gem'};
function icon(name){if(!root.PremiumIcons)return U.Icon(fallback[name]||name,24);const box=h('span',{className:'premium-icon','aria-hidden':'true'});box.innerHTML=root.PremiumIcons.svg(name);return box;}
let latest=null,opener=null,hint=null;
const dialog=h('dialog',{id:'fantasy-menu',className:'premium-ui premium-menu','aria-labelledby':'fantasy-menu-title'});
const closeButton=h('button',{type:'button',className:'fantasy-close','aria-label':'메뉴 닫기',onclick:()=>closeMenu()},icon('close'));
const portrait=h('canvas',{width:180,height:160,'aria-hidden':'true'});
const heroName=h('b'),heroLevel=h('small'),xp=h('i');
const profile=h('section',{className:'fantasy-profile','aria-label':'선택한 동료'},
 h('div',{className:'fantasy-portrait'},portrait),
 h('div',{className:'fantasy-profile-copy'},h('small',{},'현재 선택한 동료'),heroName,heroLevel,
 h('div',{className:'fantasy-xp','aria-label':'경험치'},xp),
 h('button',{type:'button','data-tab':'companions'},'동료 관리 ',icon('chevron'))));
const counters={};
const resources=h('section',{className:'fantasy-resources','aria-label':'현재 보유 재화와 전력'},
 [['power','battle','추정 전투력'],['gold','gold','골드'],['essence','essence','정수'],['best','maps','최고 라운드']].map(([key,name,label])=>{
  const value=h('b',{},'—');counters[key]=value;
  return h('div',{className:'fantasy-resource'},icon(name),h('span',{},h('small',{},label),value));
 }));
const grid=h('div',{className:'fantasy-menu-grid','aria-label':'게임 메뉴'}),tiles={};
for(const [id,name,title,subtitle] of entries){
 const detail=['settings','statistics'].includes(id);
 const tile=h('button',{type:'button',className:'premium-menu-tile','data-menu-id':id,'data-tab':detail?'journey':id,'aria-label':title+' · '+subtitle},
  h('span',{className:'premium-menu-symbol'},icon(name)),h('span',{className:'premium-menu-copy'},h('b',{},title),h('small',{},subtitle)),icon('chevron'));
 if(detail)tile.dataset.fantasyDetail=id;
 tiles[id]=tile;grid.append(tile);
}
const skillBadge=h('span',{id:'skill-menu-badge',className:'fantasy-badge',hidden:true});tiles.skills.append(skillBadge);
const missionBadge=h('span',{className:'fantasy-badge',hidden:true});tiles.missions.append(missionBadge);
const homeLabel=h('span',{},'모험으로'),homeButton=h('button',{type:'button','data-tab':'battle'},icon('battle'),homeLabel);
dialog.append(
 h('header',{className:'fantasy-menu-header'},h('div',{},icon('dawn'),h('div',{},h('small',{},'THE NINTH DAWN'),h('h2',{id:'fantasy-menu-title'},'메뉴'))),closeButton),
 h('div',{className:'fantasy-menu-body'},h('div',{className:'fantasy-menu-summary'},profile,resources),grid),
 h('footer',{className:'fantasy-menu-footer'},h('span',{},'동료와 함께 다음 새벽으로'),homeButton)
);
frame.append(dialog);
function menuButtons(){return Array.from(document.querySelectorAll('button[data-tab="more"]'));}
for(const b of menuButtons()){b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-controls',dialog.id);b.setAttribute('aria-expanded','false');}
for(const b of document.querySelectorAll('.battle-controls button[data-tab="more"],.game-menu'))b.replaceChildren(icon('menu'),h('small',{},'메뉴'));
const crest=document.querySelector('.crest');if(crest)crest.replaceChildren(icon('dawn'));
function text(el,value){const s=String(value);if(el.textContent!==s)el.textContent=s;}
function number(value){const n=Math.floor(Number(value)||0);for(const [scale,unit] of [[1e12,'조'],[1e8,'억'],[1e4,'만']])if(n>=scale)return (Math.floor(n/scale*100)/100).toLocaleString('ko-KR')+unit;return n.toLocaleString('ko-KR');}
function render(state,selected,missions=[]){
 latest={state,selected,missions};if(!dialog.open)return;
 const hero=state.heroes.find(p=>p.id===selected)||state.heroes[0];
 if(hero){text(heroName,E.title(hero));text(heroLevel,hero.tier+'단 · Lv. '+hero.level);xp.style.width=Math.min(100,hero.xp/Math.max(1,E.need(hero))*100)+'%';
  const ctx=portrait.getContext('2d');ctx.clearRect(0,0,180,160);root.CharacterSprites.draw(ctx,hero,90,149,2.8);
 }
 const power=state.party.reduce((sum,id)=>{const member=state.heroes.find(p=>p.id===id);return sum+(member?(root.CombatPower?.score(member,E)??E.stats(member).attack):0);},0);
 for(const [key,value] of Object.entries({power,gold:state.gold,essence:state.materials?.essence,best:state.best})){text(counters[key],number(value));counters[key].title=Math.floor(value||0).toLocaleString('ko-KR');}
 const ready=missions.filter(m=>m.ready&&!m.owned&&!m.retired).length;
 missionBadge.hidden=!ready;text(missionBadge,ready+'개');
 tiles.missions.setAttribute('aria-label','미션 · '+(ready?'받을 보상 '+ready+'개':'동료 획득 · 보상'));
}
function expanded(value){for(const b of menuButtons()){b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-controls',dialog.id);b.setAttribute('aria-expanded',String(value));}}
function openMenu(){if(dialog.open)return;opener=document.activeElement;homeLabel.textContent=homeButton.dataset.tab==='lobby'?'로비로':'모험으로';dialog.showModal();expanded(true);if(latest)render(latest.state,latest.selected,latest.missions);closeButton.focus();}
function closeMenu(restoreFocus=true){if(!dialog.open)return;if(restoreFocus)hint=null;dialog.close();expanded(false);if(restoreFocus&&opener?.isConnected)opener.focus();}
dialog.addEventListener('cancel',e=>{e.preventDefault();closeMenu();});
dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeMenu();});
dialog.addEventListener('close',()=>expanded(false));
dialog.addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(b)hint=b.dataset.fantasyDetail||null;},true);
function afterNavigate(tab){
 if(tab!=='journey'||!hint){hint=null;return;}
 const target=document.querySelector(hint==='settings'?'.battle-options':'.battle-log');hint=null;
 if(target){if(target.tagName==='DETAILS')target.open=true;target.scrollIntoView({block:'start',behavior:'instant'});target.querySelector('summary,input,button')?.focus({preventScroll:true});}
}
root.FantasyUI={openMenu,closeMenu,render,afterNavigate,isOpen:()=>dialog.open};
})(globalThis);
