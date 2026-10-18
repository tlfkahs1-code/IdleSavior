'use strict';
// Keep the original controls and IDs: navigation only changes their container.
globalThis.GameWindow=(()=>{
 const shell=document.querySelector('.shell'),header=shell.querySelector('header'),nav=shell.querySelector('nav');
 const frame=document.createElement('main');frame.className='game-window';frame.dataset.screen='battle';frame.setAttribute('aria-label','아홉 번째 새벽 게임 창');
 const content=document.createElement('div');content.id='game-content';
 const bar=document.createElement('div');bar.className='game-screen-bar';bar.innerHTML='<button data-tab="battle" class="game-return" aria-label="모험으로 돌아가기">‹ 모험</button><b id="game-screen-title">모험</b><button data-tab="more" class="game-menu" aria-label="게임 메뉴">▦ 메뉴</button>';
 const screenClose=document.createElement('button');screenClose.id='game-screen-close';screenClose.className='game-screen-close';screenClose.type='button';screenClose.dataset.tab='lobby';screenClose.dataset.closeOwner='game-window';screenClose.setAttribute('aria-label','전투 닫기');screenClose.hidden=true;
 screenClose.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>';bar.append(screenClose);
 shell.prepend(frame);frame.append(header,bar,content,nav);
 const views=[...shell.children].filter(el=>el.matches('section[id$="-view"]'));content.append(...views);
 nav.setAttribute('aria-label','게임 화면 이동');nav.querySelector('[data-tab="more"]').lastChild.textContent='메뉴';
 function page(id,title){const el=document.createElement('section');el.id=id+'-view';el.className='panel page';el.hidden=true;el.innerHTML='<h2>'+title+'</h2>';content.append(el);return el;}
 const companions=page('companions','동료 · 출전 관리');
 companions.append(document.getElementById('battle-hero-info'),document.querySelector('.roster-section'));
 const journey=page('journey','특별 던전 · 전투 설정');
 const destinations=document.querySelector('.destinations');destinations.open=true;
 journey.append(destinations,document.querySelector('.field-bottom'),document.querySelector('.battle-toolbar'),document.querySelector('.battle-options'),document.querySelector('.battle-log'),document.querySelector('.recent-section'));
 document.querySelector('#battle-view .bottom-grid').remove();
 const menu=document.getElementById('more-view');menu.querySelector('h2').textContent='메뉴';menu.querySelector('.section-help').textContent='필요한 곳으로 바로 이동하세요.';
 const primary=document.createElement('div');primary.className='game-menu-grid';
 primary.innerHTML=[['inventory','⚔','장비','장착 · 강화 · 자동분해'],['missions','✓','미션','동료 획득 · 보상 확인'],['gacha','✦','소환','새로운 히든 동료'],['companions','♟','동료','출전 변경 · 스킬 확인'],['regions','⌖','지역 탐험','10라운드 · 난이도 선택'],['journey','⌖','특별 던전','유물 · 심연 · 무한룡'],['school','⌂','학교','건물 발전 · 연구 강화']].map(([tab,icon,title,note])=>'<button class="menu-card" data-tab="'+tab+'"><span class="menu-icon" aria-hidden="true">'+icon+'</span><span><b>'+title+'</b><small>'+note+'</small></span><span aria-hidden="true">›</span></button>').join('');
 menu.querySelector('.section-help').after(primary);
 const extra=document.createElement('details');extra.className='game-extra-menu';extra.innerHTML='<summary>제작 · 합성 · 도감 · 기록</summary>';extra.append(...menu.querySelectorAll('.menu-group'));menu.append(extra);
 const notice=document.getElementById('notice');if(notice)content.prepend(notice);
 const titles={lobby:'로비',battle:'전투',inventory:'장비',missions:'미션',gacha:'소환',more:'메뉴',companions:'동료',skills:'스킬 수련',school:'학교',regions:'지역 탐험',journey:'특별 던전 · 설정',craft:'신화 제작',fusion:'합성',classes:'직업 도감',saints:'성녀 도감',loot:'파밍 기록'};
 return {activate(tab){frame.dataset.screen=tab;const title=titles[tab]||'메뉴';document.getElementById('game-screen-title').textContent=title;screenClose.setAttribute('aria-label',title+' 닫기');screenClose.title=title+' 닫기';screenClose.hidden=tab==='lobby'||tab==='battle';}};
})();
