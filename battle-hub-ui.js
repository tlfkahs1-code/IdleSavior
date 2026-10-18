/* Reference composition for the real battle HUD. No account or combat writes. */
(function(root){
'use strict';
const doc=root.document,E=root.IdleEngine;
let view=null,logKey='',contextKey='',logRows=[],portraitCache=new Map(),footerKey='';
const n=value=>Math.max(0,Math.round(Number(value)||0)).toLocaleString('ko-KR');
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=name=>root.PremiumIcons?.svg(name)||'';
function regionModel(state,shot){
 const stage=shot?.enemy?.stage||state.stage||1;
 const region=state.map==='journey'&&root.WorldProgression?shot?.enemy?.adventure||root.WorldProgression.describe(stage,state.adventure?.difficulty):null;
 return {stage,region,name:state.map==='relic'?'고대 유물 정원':state.map==='abyss'?'심연의 틈':state.map==='damageboss'?'무한룡의 시험':region?.name||E.zone(stage).name,
  wave:state.map==='relic'?(shot?.enemy?.boss?6:state.dungeonWave||1):region?.round||(stage-1)%10+1,total:state.map==='relic'?6:10,difficulty:region?.difficultyName||'특별 던전'};
}
function recentRewards(state){return (state.lootHistory||[]).slice(0,3).map(item=>({id:item.id,name:String(item.name||'장비'),rarity:item.rarity||'normal',icon:item.icon||null,dismantled:!!item.autoDismantled,time:item.time}));}
function experienceProgress(hero){const level=Math.max(1,Number(hero?.level)||1);if(level>=300)return {current:0,required:0,percent:100,max:true};const required=E.need(hero),current=Math.max(0,Number(hero?.xp)||0);return {current,required,percent:required>0?Math.min(100,current/required*100):0,max:false};}
function mount(){
 if(view?.scene.isConnected)return view;
 const scene=doc?.querySelector('#battle-view .scene');if(!scene)return null;
 scene.classList.add('battle-hub-scene');
 const node=(tag,cls,html='')=>{const e=doc.createElement(tag);e.className=cls;e.innerHTML=html;return e;};
 const top=node('header','hub-topbar hub-glass',
  '<div class="hub-location"><span class="hub-compass">'+svg('dawn')+'</span><div><b data-hub-region></b><small>REGION EXPEDITION</small></div></div>'+
  '<div class="hub-top-progress"><span data-hub-wave></span><i></i><span data-hub-round></span></div>'+
  '<button type="button" class="hub-difficulty hub-button" data-hub-action="difficulty" aria-expanded="false" aria-controls="hub-difficulty-picker"><span data-hub-difficulty></span><span>⌄</span></button>'+
  '<div class="hub-top-actions"><span class="hub-auto" data-hub-auto>'+svg('battle')+'<small>AUTO</small></span><span class="hub-existing-repeat"></span><span class="hub-existing-pause"></span><button type="button" class="hub-button" data-battle-shortcut="regions">'+svg('maps')+'<span>지역</span></button><button type="button" class="hub-icon-button" data-battle-shortcut="inventory" data-selected-equipment="true" aria-label="장비 관리">'+svg('inventory')+'</button><button type="button" class="hub-icon-button" data-battle-shortcut="skills" aria-label="스킬 수련">'+svg('classes')+'</button><span class="hub-existing-sound"></span><button type="button" class="hub-icon-button" data-battle-shortcut="more" aria-label="전투 메뉴">'+svg('menu')+'</button><span class="hub-existing-exit"></span></div>');
 const difficulty=node('div','hub-difficulty-picker hub-glass');difficulty.id='hub-difficulty-picker';difficulty.hidden=true;difficulty.setAttribute('aria-label','난이도 선택');
 const route=node('button','hub-route hub-glass',svg('maps')+'<strong data-hub-route-name></strong><span data-hub-route-step></span><b>⌄</b>');route.type='button';route.dataset.battleShortcut='regions';
 const overview=node('section','hub-route-overview hub-glass','<div class="hub-route-preview"><div class="hub-route-orbit"><span>◇</span><i></i><span>✧</span><i></i><span>◇</span></div><button type="button" data-battle-shortcut="regions">지역 경로 '+svg('maps')+'</button></div><div class="hub-route-caption"><span><i></i><small>현재 사냥 중</small><b data-hub-overview-place></b></span><button type="button" data-battle-shortcut="regions">변경</button></div>');
 const footer=node('div','hub-footer',
  '<section class="hub-log hub-glass" aria-label="실시간 전투 기록"><header><b>'+svg('battle')+' 전투 로그</b><span>실시간</span></header><ol data-hub-log></ol></section>'+
  '<section class="hub-formation hub-glass" aria-label="현재 파티 편성"><header><b>'+svg('companions')+' 전투 진형</b><button type="button" data-battle-shortcut="companions">편성 관리</button></header><div class="hub-formation-members" data-hub-formation></div><small>앞줄 2명 · 뒷줄 3명</small></section>'+
  '<section class="hub-rewards hub-glass" aria-label="실제 획득 기록"><header><b>'+svg('farming')+' 획득 보상</b><button type="button" data-tab="loot">더보기 ›</button></header><div class="hub-reward-items" data-hub-rewards></div><small data-hub-balances></small></section>');
 const nav=node('nav','hub-bottom-nav hub-glass','<button type="button" data-battle-manage="companions" aria-controls="battle-side-panel" aria-expanded="false">'+svg('companions')+'<span>편성</span></button><button type="button" data-battle-manage="stats" aria-controls="battle-side-panel" aria-expanded="false">'+svg('farming')+'<span>스탯</span></button><button type="button" data-battle-manage="skills" aria-controls="battle-side-panel" aria-expanded="false">'+svg('classes')+'<span>스킬</span></button>');nav.setAttribute('aria-label','전투 중 빠른 관리');
 const history=node('section','hub-history hub-glass','<header><b>전투 정보</b><button type="button" data-hub-action="log" aria-label="전투 정보 닫기">×</button></header><p data-hub-power></p><ol data-hub-history></ol>');history.hidden=true;
 scene.append(top,difficulty,route,overview,footer,nav,history);
 const move=(selector,destination)=>{const e=scene.querySelector(selector);if(e)top.querySelector(destination).append(e);};
 move('#pause','.hub-existing-pause');move('.adventure-repeat','.hub-existing-repeat');move('.adventure-sound','.hub-existing-sound');move('.lobby-exit-combat','.hub-existing-exit');const exit=top.querySelector('.lobby-exit-combat');if(exit)exit.textContent='×';
 const choices=scene.querySelector('.adventure-difficulties');if(choices)difficulty.append(choices);
 view={scene,top,difficulty,route,overview,footer,nav,history};
 doc.addEventListener('click',event=>{
  if(event.target.closest('#battle-party [data-battle-hero]'))root.setTimeout(()=>{root.BattleHUD?.closeQuick();const section=root.BattleSidePanel?.section;root.BattleSidePanel?.openSection(section==='stats'?'stats':'skills');},0);
  const button=event.target.closest('[data-hub-action]');
  if(button?.dataset.hubAction==='difficulty'){difficulty.hidden=!difficulty.hidden;button.setAttribute('aria-expanded',String(!difficulty.hidden));}
  if(button?.dataset.hubAction==='log'){history.hidden=!history.hidden;button.setAttribute('aria-expanded',String(!history.hidden));}
  if(event.target.closest('.adventure-difficulty')){difficulty.hidden=true;top.querySelector('[data-hub-action="difficulty"]').setAttribute('aria-expanded','false');}
  if(!event.target.closest('.hub-difficulty,.hub-difficulty-picker')){difficulty.hidden=true;top.querySelector('[data-hub-action="difficulty"]').setAttribute('aria-expanded','false');}
 });
 doc.addEventListener('keydown',event=>{if(event.key!=='Escape'||event.defaultPrevented||doc.querySelector('dialog[open]'))return;if(!difficulty.hidden||!history.hidden){difficulty.hidden=true;history.hidden=true;top.querySelector('[data-hub-action="difficulty"]').setAttribute('aria-expanded','false');event.preventDefault();return;}const detail=doc.getElementById('battle-quick-detail');if(detail&&!detail.hidden){root.BattleHUD.closeQuick();event.preventDefault();}});
 return view;
}
function artRevision(){return ['SaintsCompleteArt','FighterArt','KnightArt','ClericPortrait','SaintTierArt','FallenTierArt','FallenRightPortrait','RPGPortrait','SDCharacterPortrait','RecentCharacterPack','DragonKnightArt','MageAnimation'].reduce((sum,key)=>sum+(Number(root[key]?.revision)||0),0);}
function portrait(hero){
 const key=hero.job+':'+hero.tier+':'+artRevision();if(portraitCache.has(key))return portraitCache.get(key);
 const source=doc.createElement('canvas');source.width=600;source.height=700;const ctx=source.getContext('2d',{willReadFrequently:true});
 root.CharacterSprites?.draw(ctx,hero,300,640,13);const pixels=ctx.getImageData(0,0,600,700).data;let left=600,top=700,right=-1,bottom=-1;
 for(let y=0;y<700;y+=2)for(let x=0;x<600;x+=2)if(pixels[(y*600+x)*4+3]>20){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
 const result={source,left,top,width:right-left+2,height:bottom-top+2};if(right>=left)portraitCache.set(key,result);if(portraitCache.size>50)portraitCache.delete(portraitCache.keys().next().value);return result;
}
function paint(canvas,hero,wide=false){
 if(!canvas||!hero)return;const p=portrait(hero),ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);if(p.width<=0)return;
 const height=Math.min(p.height,wide?p.height*.67:p.height*.48),width=height*(canvas.width/canvas.height),x=p.left+p.width*.5-width*.5,y=p.top+p.height*.025;
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(p.source,x,y,width,height,0,0,canvas.width,canvas.height);
}
function resolveSkill(hero,name,liveSkill){
 if(liveSkill?.name===name)return liveSkill;
 const next=E.skill(hero),definition=root.GameData?.skills?.[hero.job],found=definition?.spells?.find(s=>s.name===name),index=definition?.names?.indexOf(name)??-1;
 return found||(index>=0?{name,fx:index,rank:index+1}:next);
}
function skillStyle(node,hero,name,liveSkill){
 if(!node)return;const skill=resolveSkill(hero,name,liveSkill);
 const url=name&&root.BattleHUD.skillIcon(hero,skill);node.style.backgroundImage=url?'url("'+url.replace(/"/g,'')+'")':'';node.classList.toggle('hub-skill-fallback',!url);node.style.backgroundSize=(root.RPGCharacterMotion?.owns(hero.job)||hero.job==='grandmaster')?'cover':'800% 200%';node.style.backgroundPosition=(root.RPGCharacterMotion?.owns(hero.job)||hero.job==='grandmaster')?'center':'14.2857% 100%';node.textContent=url?'':'✧';
}
function decorateDetail(state,shot){
 const panel=doc.getElementById('battle-quick-detail');if(!panel)return;
 if(!panel.dataset.hubDecorated){
  panel.dataset.hubDecorated='true';panel.classList.add('hub-glass');
  panel.innerHTML='<div class="hub-detail-portrait"><canvas width="512" height="300" aria-hidden="true"></canvas><div class="hub-detail-identity"><b data-quick-name></b><span data-quick-job></span></div><button type="button" data-battle-quick-close aria-label="동료 정보 닫기">×</button></div>'+
   '<div class="hub-detail-level"><span data-quick-growth></span><span data-quick-xp></span><i data-quick-xp-track role="progressbar" aria-label="다음 레벨 경험치" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><em data-quick-xp-bar></em></i></div><div class="quick-hp"><i><em data-quick-hp-bar></em></i><div><b data-quick-hp></b><small>HP</small></div></div><div class="quick-shield"><span>보호막</span><b data-quick-shield></b></div>'+ 
   '<section class="hub-detail-action"><small>현재 행동</small><strong data-quick-action></strong><div class="hub-detail-skill"><i data-hub-current-icon></i><span><small>현재 스킬</small><b data-quick-current></b></span></div></section>'+
   '<section class="hub-detail-next"><small>다음 자동 스킬</small><div class="hub-detail-skill"><i data-hub-next-icon></i><span><b data-quick-next></b><small>서버 기준 쿨타임</small></span><strong data-quick-cooldown></strong></div></section>'+
   '<div class="quick-links"><button type="button" data-battle-shortcut="companions">'+svg('companions')+' 편성</button><button type="button" data-battle-shortcut="inventory" data-selected-equipment="true">'+svg('inventory')+' 장비</button><button type="button" data-battle-shortcut="skills">'+svg('classes')+' 스킬</button></div><small class="quick-warning">편성·장비 조작은 기존 규칙을 따르며, 지역 화면으로 이동하면 전투 표시가 다시 그려질 수 있습니다.</small>';
 }
 const info=root.BattleHUD.describeHero(state,shot,Number(panel.dataset.heroId));if(!info)return;
 const set=(key,value)=>{const e=panel.querySelector('[data-quick-'+key+']');if(e)e.textContent=value;};
 const xp=experienceProgress(info.hero),xpTrack=panel.querySelector('[data-quick-xp-track]');set('name',info.name);set('job',info.job);set('growth',info.tier+'단 · Lv. '+info.level);set('xp',xp.max?'최대 레벨':n(xp.current)+' / '+n(xp.required)+' XP');set('hp',n(info.hp)+' / '+n(info.maxHp));set('shield',n(info.shield));set('action',info.action);set('current',info.currentSkill||'사용 중 없음');set('next',info.nextSkill||'확인 불가');set('cooldown',info.cooldown===null?'—':info.cooldown>0?info.cooldown.toFixed(1)+'s':'준비');
 panel.querySelector('[data-quick-hp-bar]').style.width=Math.min(100,Math.max(0,info.hp/info.maxHp*100))+'%';
 panel.querySelector('[data-quick-xp-bar]').style.width=xp.percent+'%';xpTrack?.setAttribute('aria-valuenow',String(Math.round(xp.percent)));
 paint(panel.querySelector('canvas'),info.hero,true);skillStyle(panel.querySelector('[data-hub-current-icon]'),info.hero,info.currentSkill,shot?.event?.attacks?.find(a=>a.id===info.id)?.skill);skillStyle(panel.querySelector('[data-hub-next-icon]'),info.hero,info.nextSkill);
}
function recordLog(state,shot){
 const context=[state.map,state.adventure?.difficulty,state.party.join(',')].join(':');if(contextKey!==context){contextKey=context;logRows=[];logKey='';}
 const event=shot?.event;if(!event||shot.p<.48||shot.token===logKey)return;logKey=shot.token;
 const at=n(Math.floor((event.combatTime||0)/60)).padStart(2,'0')+':'+n((event.combatTime||0)%60).padStart(2,'0');
 for(const attack of event.attacks||[]){const hero=state.heroes.find(h=>h.id===attack.id);if(!hero)continue;logRows.unshift({at,text:E.title(hero)+' · '+(attack.skill?.name||'기본 공격')+(attack.damage>0?' · '+n(attack.damage)+' 피해':''),skill:!!attack.skill});}
 if(event.incoming>0)logRows.unshift({at,text:'적의 반격 · '+n(event.retaliation)+' 피해',skill:false});logRows=logRows.slice(0,16);
}
function render(state,shot){
 if(!state?.party?.length||!doc)return;const v=mount();if(!v)return;
 const model=regionModel(state,shot),boss=root.BossHubUI?.run,bossMode=boss&&boss.screen!=='RETURNED',set=(key,value)=>{for(const e of v.scene.querySelectorAll('[data-hub-'+key+']'))if(e.textContent!==value)e.textContent=value;};
 set('region',bossMode?boss.bossName:model.name);set('wave',bossMode?'보스 도전':'WAVE '+model.wave+' / '+model.total);set('round',bossMode?'라운드 '+n(boss.stage):'ROUND '+n(model.stage));set('difficulty',model.difficulty);set('route-name',model.name);set('route-step',(model.region?model.region.expedition+'차 원정 · ':'')+model.wave+' / '+model.total+' 라운드');set('overview-place',model.name+' · '+model.wave+'구간');
 v.top.querySelector('.hub-location small').textContent=bossMode?'BOSS CHALLENGE':'REGION EXPEDITION';
 const paused=!!state.paused;v.top.querySelector('[data-hub-auto]').classList.toggle('paused',paused);v.top.querySelector('[data-hub-auto] small').textContent=paused?'PAUSED':'AUTO';
 const field=root.BattlefieldLayout?.resolve(shot?.journey||{map:state.map,region:model.region?.biome||0,adventure:model.region});
 v.scene.style.setProperty('--hub-landscape','url("'+(field?.url||'assets/backgrounds/'+(state.map==='abyss'?'abyss.png':model.region?.biome===1?'ruins.png':'dawn-expedition-v2.webp'))+'")');
 for(const card of doc.getElementById('battle-party')?.children||[]){
  const info=root.BattleHUD.describeHero(state,shot,Number(card.dataset.battleHero));if(!info)continue;
  card.querySelector('[data-companion-vitals]').textContent=n(info.hp)+' / '+n(info.maxHp);
  paint(card.querySelector('canvas'),info.hero);card.title=info.name+' · '+info.job+' · Lv.'+info.level+' · HP '+n(info.hp)+' / '+n(info.maxHp);card.classList.toggle('hub-casting',!!info.currentSkill);
 }
 decorateDetail(state,shot);
 recordLog(state,shot);const logMarkup=logRows.length?logRows.map(row=>'<li'+(row.skill?' class="skill"':'')+'><time>'+esc(row.at)+'</time><span>'+esc(row.text)+'</span></li>').join(''):'<li class="hub-empty-line">전투 기록을 수신하는 중입니다.</li>';
 const log=v.footer.querySelector('[data-hub-log]');if(log.dataset.key!==logMarkup){log.dataset.key=logMarkup;log.innerHTML=logMarkup;v.history.querySelector('[data-hub-history]').innerHTML=logMarkup;}
 v.history.querySelector('[data-hub-power]').textContent='파티 전투력 '+n(state.party.reduce((sum,id)=>sum+(root.CombatPower?.score(state.heroes.find(h=>h.id===id),E)||0),0))+' · 최고 라운드 '+n(state.best);
 const active=state.party.map(id=>state.heroes.find(h=>h.id===id)).filter(Boolean),rewards=recentRewards(state),key=JSON.stringify([active.map(h=>[h.id,h.tier,h.level]),rewards]);
 if(key!==footerKey){footerKey=key;v.footer.querySelector('[data-hub-formation]').innerHTML=active.map((hero,i)=>'<button type="button" data-battle-hero="'+hero.id+'" aria-label="'+esc(E.title(hero))+' 전투 정보"><small>'+(i+1)+'</small><canvas width="120" height="120" aria-hidden="true"></canvas><span>'+(i<2?'앞줄':'뒷줄')+'</span></button>').join('');
  v.footer.querySelector('[data-hub-rewards]').innerHTML='<div class="hub-balance gold"><span>'+svg('gold')+'</span><b data-hub-held-gold></b><small>골드 · 보유</small></div><div class="hub-balance essence"><span>'+svg('essence')+'</span><b data-hub-held-essence></b><small>정수 · 보유</small></div>'+(rewards.length?rewards.map(item=>'<button type="button" data-tab="loot" class="hub-loot '+esc(item.rarity)+'" title="'+esc(item.name)+'"><span>'+(item.icon?'<img src="'+esc(root.ItemIconAssets?.source(item.icon)||item.icon)+'" alt="">':svg(item.rarity==='material'||item.name==='태양석'?'summon':'inventory'))+'</span><small>'+esc(item.name)+'</small><em>'+(item.dismantled?'분해':'획득')+'</em></button>').join(''):'<p class="hub-empty-rewards">아직 획득한 보상이 없습니다.</p>');
 }
 for(const button of v.footer.querySelectorAll('[data-hub-formation] button'))paint(button.querySelector('canvas'),state.heroes.find(h=>h.id===Number(button.dataset.battleHero)));
 set('held-gold',n(state.gold));set('held-essence',n(state.materials?.essence));set('balances','실제 보유 재화 및 최근 획득 기록');
}
// Camera framing is presentation only. The same world positions, trajectories,
// packet timing, sprites and background painting are used by the existing Scene.
function cameraLayout(){const active=doc?.querySelector('.game-window')?.dataset.screen==='battle';return active?{zoom:.72,panX:0,backdropScale:1.39,backdropY:(340-215)*(.72-1.39)/.72}:{zoom:1,panX:0,backdropScale:1,backdropY:0};}
root.BattleHubUI={render,regionModel,recentRewards,experienceProgress,cameraLayout,resolveSkill};
})(typeof globalThis!=='undefined'?globalThis:this);
