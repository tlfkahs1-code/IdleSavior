/* Combat HUD uses the displayed packet for HP and the real server cooldowns. */
(function(root){
'use strict';
const $=id=>document.getElementById(id),E=root.IdleEngine;
let partySignature='',skillSignature='',lastUpdate=-Infinity,selectedHeroId=null;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const glyph={warrior:'⚔',knight:'♜',priest:'✚',saint:'✧',fallen:'✦',mage:'♨',grandmaster:'♜',high_priest:'✚',paladin:'♜',shaman:'☾'};
const folders={warrior:'fighter',knight:'knight',priest:'cleric',saint:'saint',fallen:'fallen',mage:'sorcerer',grandmaster:'dragon'};
const dragonNames=['용창연격','홍염의숨결','비룡돌진','생명의용맥','용린결계','천룡의심판','궁극기·홍염천룡참'];
const actionName={idle:'대기',battle_idle:'대기',walk:'이동',back_walk:'이동',run:'이동',sprint:'이동',windup:'공격 준비',attack:'공격',cast:'스킬 사용',ultimate:'궁극기 사용',heal:'회복 스킬',shield:'보호 스킬',hit:'피격',hurt:'피격',dodge:'회피',death:'전투불능'};
let quickHeroId=null,quickPanel=null;
function icon(h,skill){if(root.RPGCharacterMotion?.owns(h.job))return 'assets/rpg-character-pack/icon-'+h.job+'-'+root.RPGCharacterMotion.action(h.job,{skill})+'.png';if(h.job==='grandmaster'){const action=root.DragonKnightMotion?.action({skill});return action?root.DragonKnightRebornData?.icons?.[action]||null:null;}const folder=folders[h.job],rank=Number(skill.fx??(skill.rank-1))+1;return folder&&rank>0?'assets/'+folder+'-skills/'+rank+'.png':null;}
function describeHero(state,shot,heroId){
 const id=Number(heroId),hero=state?.heroes?.find(h=>h.id===id),party=state?.party||[],partyIndex=party.indexOf(id);if(!hero||partyIndex<0)return null;
 const shotIndex=shot?.active?.findIndex(h=>h.id===id)??-1,index=shotIndex>=0?shotIndex:partyIndex,stats=E.stats(hero),hp=shotIndex>=0?shot.partyHp?.[shotIndex]:state.battle?.partyHp?.[partyIndex],shield=shotIndex>=0?shot.partyShield?.[shotIndex]:state.battle?.partyShield?.[partyIndex];
 const pose=shot?.heroPoses?.[index],poseState=pose?.animation?.state||pose?.state,attack=(shot?.event?.attacks||[]).find(a=>a.id===id&&a.skill),motion=root.CombatMotion,skillActive=!!(attack&&Number.isFinite(shot?.p)&&shot.p>=(motion?.actionStart??.34)&&shot.p<(motion?.actionEnd??.72));
 const nextSkill=typeof E.skill==='function'?E.skill(hero):null,job=E.jobs?.[hero.job]?.name||root.GameData?.jobs?.[hero.job]?.name||hero.job;
 return {id,hero,name:E.title(hero),job,tier:hero.tier,level:hero.level,maxHp:stats.hp,hp:Number.isFinite(hp)?hp:stats.hp,shield:Number.isFinite(shield)?shield:0,action:state.paused?'일시정지':shot?.journey?.moving?'이동':actionName[poseState]|| (poseState?'동작 중':'대기'),currentSkill:skillActive?attack.skill.name:null,nextSkill:nextSkill?.name||null,cooldown:Number.isFinite(hero.cooldown)?Math.max(0,hero.cooldown):null};
}
function ensureQuickPanel(){
 if(quickPanel?.isConnected)return quickPanel;
 const host=document.querySelector('#battle-view .scene');if(!host)return null;
 quickPanel=document.createElement('aside');quickPanel.id='battle-quick-detail';quickPanel.className='battle-quick-detail';quickPanel.hidden=true;quickPanel.setAttribute('aria-label','전투 동료 빠른 정보');quickPanel.setAttribute('aria-live','off');
 quickPanel.innerHTML='<header><div><small>PARTY STATUS</small><b data-quick-name></b></div><button type="button" data-battle-quick-close aria-label="동료 정보 닫기">×</button></header><p class="quick-job" data-quick-job></p><div class="quick-hp"><div><span>HP</span><b data-quick-hp></b></div><i><em data-quick-hp-bar></em></i></div><div class="quick-shield"><span>보호막</span><b data-quick-shield></b></div><dl><div><dt>성장 · 레벨</dt><dd data-quick-growth></dd></div><div><dt>현재 행동</dt><dd data-quick-action></dd></div><div><dt>사용 중 스킬</dt><dd data-quick-current></dd></div><div><dt>다음 자동 스킬</dt><dd data-quick-next></dd></div><div><dt>쿨다운</dt><dd data-quick-cooldown></dd></div></dl><div class="quick-links"><button type="button" data-battle-shortcut="companions">편성</button><button type="button" data-battle-shortcut="inventory">장비</button><button type="button" data-battle-shortcut="skills">스킬</button><button type="button" data-battle-shortcut="regions">지역</button></div><small class="quick-warning">편성·장비 조작은 기존 규칙을 따르며, 지역 화면으로 이동하면 전투 표시가 다시 그려질 수 있습니다.</small>';
 host.append(quickPanel);return quickPanel;
}
function closeQuick(){quickHeroId=null;if(quickPanel)quickPanel.hidden=true;}
function toggleQuick(id,state,shot){if(quickHeroId===Number(id)){closeQuick();return false;}if(!state?.party?.includes(Number(id)))return false;quickHeroId=Number(id);const panel=ensureQuickPanel();if(!panel)return false;panel.hidden=false;updateQuick(state,shot);return true;}
function updateQuick(state,shot){if(quickHeroId===null)return;const panel=ensureQuickPanel(),info=describeHero(state,shot,quickHeroId);if(!panel||!info){closeQuick();return;}panel.hidden=false;panel.dataset.heroId=String(info.id);
 const set=(selector,value)=>{const node=panel.querySelector(selector);if(node)node.textContent=value;};
 set('[data-quick-name]',info.name);set('[data-quick-job]',info.job+' · '+info.tier+'단 · Lv.'+info.level);set('[data-quick-hp]',Math.max(0,Math.round(info.hp)).toLocaleString('ko-KR')+' / '+info.maxHp.toLocaleString('ko-KR'));set('[data-quick-shield]',Math.max(0,Math.round(info.shield)).toLocaleString('ko-KR'));set('[data-quick-growth]',info.tier+'단 · Lv.'+info.level);set('[data-quick-action]',info.action);set('[data-quick-current]',info.currentSkill||'사용 중 없음');set('[data-quick-next]',info.nextSkill||'확인 불가');set('[data-quick-cooldown]',info.cooldown===null?'확인 불가':info.cooldown>0?Math.ceil(info.cooldown)+'초':'준비');
 const bar=panel.querySelector('[data-quick-hp-bar]');if(bar)bar.style.width=Math.max(0,Math.min(100,info.hp/info.maxHp*100))+'%';
}
function render(state,selected,draw){
 const host=$('battle-party');if(!host)return;
 selectedHeroId=selected;
 const active=state.party.map(id=>state.heroes.find(h=>h.id===id)).filter(Boolean),hero=state.heroes.find(h=>h.id===selected);
 $('battle-selected-name').textContent=hero?E.title(hero):'';
 const sig=JSON.stringify(active.map(h=>[h.id,h.job,h.tier,h.level]));
 if(sig!==partySignature){partySignature=sig;host.innerHTML=active.map(h=>'<button class="battle-companion" data-battle-hero="'+h.id+'" aria-label="'+esc(E.title(h)+' · '+(E.jobs?.[h.job]?.name||h.job)+' · 정보 보기')+'"><span class="companion-class" aria-hidden="true">'+(glyph[h.job]||'✦')+'</span><canvas width="140" height="110" aria-hidden="true"></canvas><span class="companion-name">'+esc(E.title(h))+'</span><span class="companion-job">'+esc(E.jobs?.[h.job]?.name||h.job)+' · '+h.tier+'단</span><span class="companion-level">Lv.'+h.level+'</span><span class="companion-action" data-companion-action>대기</span><span class="companion-vitals" data-companion-vitals></span><span class="companion-health"><i></i></span><span class="companion-shield"><i></i></span></button>').join('');}
 for(let i=0;i<active.length;i++){const card=host.children[i],canvas=card.querySelector('canvas'),ctx=canvas.getContext('2d');ctx.clearRect(0,0,140,110);draw(ctx,active[i],70,102,2.5);card.classList.toggle('selected',active[i].id===selected||active[i].id===quickHeroId);card.setAttribute('aria-pressed',String(active[i].id===quickHeroId));}
 const skills=active.map(h=>({h,s:E.skill(h)})),skSig=JSON.stringify(skills.map(({h,s})=>[h.id,s.name,s.fx]));
 if(skSig!==skillSignature){skillSignature=skSig;$('combat-skills').innerHTML=skills.map(({h,s})=>{const url=icon(h,s);return '<button type="button" class="combat-skill" data-job="'+h.job+'" data-battle-hero="'+h.id+'" title="'+esc(s.name+' · '+E.title(h)+' · 다음 자동 스킬')+'" aria-label="'+esc(s.name+' · 다음 자동 스킬')+'"><span class="combat-icon" aria-hidden="true"'+(url?' style="background-image:url('+url+')"':'')+'>'+(url?'':glyph[h.job]||'✦')+'</span><span class="skill-cooldown"></span><span class="skill-current">다음 자동 스킬</span><small>'+esc(s.name)+'</small></button>';}).join('');}
 update(state,root.BattleArt?.snapshot?.(),true);
}
function update(state,shot,force=false){
 const now=performance.now();if(!force&&now-lastUpdate<100)return;lastUpdate=now;
 if(!$('battle-party')||!state)return;
 const active=state.party.map(id=>state.heroes.find(h=>h.id===id)).filter(Boolean);
 for(const card of $('battle-party').children){const id=Number(card.dataset.battleHero),info=describeHero(state,shot,id);if(!info)continue;card.querySelector('.companion-health i').style.width=Math.max(0,Math.min(100,info.hp/info.maxHp*100))+'%';card.querySelector('.companion-shield i').style.width=Math.max(0,Math.min(100,info.shield/info.maxHp*100))+'%';card.classList.toggle('fallen',info.hp<=0);card.classList.toggle('selected',id===quickHeroId);const action=card.querySelector('[data-companion-action]'),vitals=card.querySelector('[data-companion-vitals]');if(action)action.textContent=info.action;if(vitals)vitals.textContent='HP '+Math.max(0,Math.round(info.hp)).toLocaleString('ko-KR')+(info.shield>0?' · 보호 '+Math.round(info.shield).toLocaleString('ko-KR'):'');card.setAttribute('aria-label',info.name+' · '+info.job+' · '+info.tier+'단 Lv.'+info.level+' · '+info.action+' · HP '+Math.max(0,Math.round(info.hp))+' / '+info.maxHp+' · 보호막 '+Math.max(0,Math.round(info.shield)));}
 for(const tile of $('combat-skills').children){const info=describeHero(state,shot,Number(tile.dataset.battleHero));if(!info)continue;const cooldown=info.cooldown===null?null:Math.ceil(info.cooldown);tile.querySelector('.skill-cooldown').textContent=cooldown===null?'—':cooldown?cooldown+'초':'준비';tile.querySelector('.skill-current').textContent=info.currentSkill?'현재 사용 · '+info.currentSkill:'다음 자동 스킬';tile.classList.toggle('ready',cooldown===0);tile.classList.toggle('casting',!!info.currentSkill);}
 for(const card of $('battle-party').children){const info=describeHero(state,shot,Number(card.dataset.battleHero));if(info)card.classList.toggle('selected',info.id===selectedHeroId||info.id===quickHeroId);}
 updateQuick(state,shot);
 $('combat-auto').classList.toggle('paused',!!state.paused);$('combat-auto').querySelector('small').textContent=state.paused?'정지':'AUTO';
 const stage=shot?.enemy?.stage||state.stage;
 const region=state.map==='journey'&&state.adventure&&root.WorldProgression?(shot?.enemy?.adventure||root.WorldProgression.describe(stage,state.adventure.difficulty)):null;
 const wave=state.map==='relic'?(shot?.enemy?.boss?6:Number(shot?.enemy?.name?.match(/(\d+)웨이브/)?.[1])||state.dungeonWave||1):(region?.round||(stage-1)%10+1),total=state.map==='relic'?6:10;
 $('zone-name').textContent=state.map==='damageboss'?'무한룡의 시험':state.map==='relic'?'고대 유물 정원':state.map==='abyss'?'심연의 틈':region?.name||E.zone(stage).name;
 $('chapter').textContent=state.map==='damageboss'?'DAMAGE CHALLENGE':state.map==='relic'?'ANCIENT SANCTUARY':state.map==='abyss'?'ABYSS':region?region.difficultyName+' · '+region.expedition+'차 원정':'제'+(Math.floor((stage-1)/50)+1)+'장';
 $('stage').textContent=region?'라운드 '+wave+' / 10':'ROUND '+stage.toLocaleString('ko-KR');
 $('battle-wave').textContent=state.map==='damageboss'?Math.max(0,60-(state.damageBoss?.elapsed||0))+'초 · '+Math.floor(state.damageBoss?.damage||0).toLocaleString('ko-KR')+' 피해':state.map==='abyss'?'BOSS · '+(shot?.pack?.[0]?.bossPhase||1)+'페이즈':region?(region.bossKind==='region'?'지역 보스':state.hold?'현재 라운드 반복':'다음 지역을 향해'):'WAVE '+wave+' / '+total;
 const regionButton=document.querySelector('.world-region-shortcut');if(regionButton)regionButton.setAttribute('aria-label',(region?.name||'모험')+' · '+(region?.difficultyName||'현재 난이도')+' · '+(region?'라운드 '+wave+' / 10':'웨이브 '+wave+' / '+total)+' · 지역 및 난이도 선택');
 const progress=$('battle-progress'),key=state.map+':'+(region?.difficultyId||'')+':'+(region?.regionIndex||0)+':'+wave+':'+total;if(progress.dataset.key!==key){progress.dataset.key=key;progress.innerHTML=Array.from({length:total},(_,i)=>'<i data-round="'+(i+1)+'" class="'+(i<wave-1?'complete':i===wave-1?'current':'')+(region&&i===9?' boss':'')+'" title="'+(i+1)+'라운드'+(region&&i===9?' · 지역 보스':'')+'"></i>').join('');progress.setAttribute('aria-label','진행 '+wave+' / '+total+(region?' · 10라운드 지역 보스':''));}
 root.AdventurePresentation?.render(state,shot);
 root.BattleHubUI?.render(state,shot);
}
root.BattleHUD={render,update,describeHero,toggleQuick,closeQuick,skillIcon:icon};
})(globalThis);
