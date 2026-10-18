/* Phase 3 presentation and controls for the existing server-owned boss attempt. */
(function(root){
'use strict';
const doc=root.document,$=id=>doc.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const number=value=>Math.max(0,Math.round(Number(value)||0)).toLocaleString('ko-KR');
const terminal=new Set(['VICTORY','DEFEAT','FORFEIT']);
const labels={VICTORY:'승리',DEFEAT:'패배',FORFEIT:'도전 포기'};
const reasons={boss_defeated:'보스를 쓰러뜨렸습니다.',party_defeated:'출전 파티가 전투불능이 되었습니다.',connection_timeout:'연결 유지 시간이 만료되었습니다.',execution_replaced:'새 실행으로 접속해 도전이 종료되었습니다.',server_restart:'서버가 재시작되어 도전이 종료되었습니다.',client_exit:'게임 종료로 도전이 종료되었습니다.',player_forfeit:'도전을 포기했습니다.'};
let bindings=null,run=null,options=null,view=null,open=false,selectedKey='',attemptId='',eventSequence=0,pending=false,serverTime=0;
function init(value){bindings=value;}
function pendingRun(){return !!run&&run.screen!=='RETURNED';}
function display(state){if(!pendingRun())return state;return {...state,map:'journey',stage:run.stage,adventure:{...state.adventure,difficulty:run.difficulty,travel:null},heroes:run.heroes,party:run.party,battle:run.battle,paused:run.connection==='grace',events:run.events};}
function observe(data){
 const next=data.bossAttempt||null,previous=pendingRun();options=data.bossOptions||null;serverTime=data.serverTime||Date.now();
 if(next?.attemptId!==attemptId){attemptId=next?.attemptId||'';eventSequence=0;if(previous||next?.screen==='ACTIVE')root.BattleArt?.reset?.(true);}
 if(previous&&(!next||next.screen==='RETURNED'))root.BattleArt?.reset?.(true);
 run=next;
 if(pendingRun()){
  const events=run.events||[];
  // A completed attempt opened in a fresh browser shows the saved result,
  // without pretending old packets are a resumed fight.
  if(run.screen==='RESULT'&&eventSequence===0){eventSequence=events.at(-1)?.sequence||0;return;}
  for(const event of events)if(event.sequence>eventSequence){eventSequence=event.sequence;root.BattleArt?.enqueue?.(event,1);}
 }
}
function mount(){
 if(view?.scene.isConnected)return view;
 const scene=doc.querySelector('#battle-view .battle-hub-scene');if(!scene)return null;
 const top=scene.querySelector('.hub-top-actions'),footer=scene.querySelector('.hub-footer');if(!top||!footer)return null;
 const opener=doc.createElement('button');opener.type='button';opener.className='hub-button boss-open';opener.dataset.bossUi='open';opener.textContent='보스 도전';top.insertBefore(opener,top.querySelector('[data-battle-shortcut="regions"]'));
 const node=(tag,className,html)=>{const element=doc.createElement(tag);element.className=className;element.innerHTML=html;return element;};
 const banner=node('section','boss-status hub-glass','<div class="boss-status-title"><span>보스 도전 · <b data-boss-name></b></span><span data-boss-difficulty></span><button type="button" data-boss-ui="forfeit">도전 포기</button></div><div class="boss-hp"><i data-boss-hp-fill></i></div><div class="boss-status-meta"><b data-boss-hp></b><span data-boss-phase></span><span data-boss-connection></span></div>');banner.hidden=true;
 const warning=node('section','boss-warning hub-glass','<b data-boss-warning-title></b><span data-boss-warning-description></span><strong data-boss-warning-time></strong>');warning.hidden=true;
 const side=node('aside','boss-side hub-glass','<header><b>보스 상태</b><button type="button" data-boss-ui="hide-info" aria-label="보스 정보 접기">×</button></header><p data-boss-side-name></p><div class="boss-side-hp"><i data-boss-side-fill></i></div><small data-boss-side-health></small><section><b>현재 패턴</b><p data-boss-pattern></p><small data-boss-pattern-result></small></section><p class="boss-side-note">서버 판정 전투 · 보상 지급 미연결</p>');side.hidden=true;
 const quick=node('section','boss-quick hub-glass','<header><b>수동 스킬 · 방어 지시</b><span>서버 판정</span></header><div class="boss-quick-actions" data-boss-actions></div><p data-boss-quick-help></p>');quick.hidden=true;footer.append(quick);
 const prep=node('section','boss-prep-shell','<div class="boss-prep-backdrop" data-boss-ui="close"></div><div class="boss-prep hub-glass" role="dialog" aria-modal="true" aria-label="보스 도전 준비"><header><div><small>BOSS CHALLENGE</small><h2>보스 도전 준비</h2></div><button type="button" data-boss-ui="close" aria-label="준비 닫기">×</button></header><p>기존 지역 보스를 선택하세요. 입장 조건과 실제 스킬은 서버 기록을 기준으로 표시됩니다.</p><label>보스 · 난이도 <select data-boss-candidate></select></label><p class="boss-candidate-detail" data-boss-detail></p><div class="boss-prep-party" data-boss-party></div><p class="boss-no-rewards">전투 확인용 임시 체력 보정이 적용됩니다. 보스 보상은 연결되지 않았습니다.</p><p class="boss-error" data-boss-error role="alert" hidden></p><div class="boss-prep-actions"><button type="button" data-boss-ui="close">취소</button><button type="button" data-boss-ui="enter">도전 시작</button></div></div>');prep.hidden=true;
 const result=node('section','boss-result-shell','<div class="boss-result hub-glass" role="status"><small>보스 도전 결과</small><h2 data-boss-result-title></h2><p data-boss-result-reason></p><p>클리어 보상·학교 의뢰는 아직 연결되지 않았습니다.</p><button type="button" data-boss-ui="return">결과 확인 · 기존 사냥터로 복귀</button></div>');result.hidden=true;
 scene.append(banner,warning,side,prep,result);view={scene,opener,banner,warning,side,quick,prep,result};
 doc.addEventListener('click',event=>{const button=event.target.closest('[data-boss-ui]');if(!button||!scene.contains(button))return;event.preventDefault();handle(button.dataset.bossUi,button);});
 prep.querySelector('[data-boss-candidate]').addEventListener('change',event=>{selectedKey=event.target.value;renderPrep();});
 prep.addEventListener('change',event=>{if(event.target.matches('[data-boss-skill]'))renderPrep();});
 doc.addEventListener('keydown',event=>{if(event.key==='Escape'&&open){open=false;render();event.preventDefault();}});
 return view;
}
function eligible(){return options?.candidates||[];}
function candidate(){return eligible().find(item=>item.difficulty+':'+item.stage===selectedKey)||null;}
function showPrep(){if(!options||pendingRun())return;const unlocked=eligible().filter(item=>item.available),difficulty=bindings?.getContext()?.state?.adventure?.difficulty,current=unlocked.filter(item=>item.difficulty===difficulty),pool=current.length?current:unlocked,available=pool.reduce((best,item)=>!best||item.stage>best.stage?item:best,null)||eligible()[0];selectedKey=available?available.difficulty+':'+available.stage:'';open=true;render();view?.prep.querySelector('[data-boss-candidate]')?.focus();}
function renderPrep(){
 if(!view)return;view.prep.hidden=!open;if(!open)return;
 const selector=view.prep.querySelector('[data-boss-candidate]'),values=eligible(),signature=JSON.stringify(values.map(item=>[item.stage,item.difficulty,item.available,item.reason]));
 if(selector.dataset.signature!==signature){selector.dataset.signature=signature;selector.innerHTML=values.map(item=>'<option value="'+esc(item.difficulty+':'+item.stage)+'">'+esc(item.difficultyName+' · '+item.regionName+' '+item.stage+'라운드 · '+item.bossName+(item.available?'':' · 잠김'))+'</option>').join('');}
 if(!values.some(item=>item.difficulty+':'+item.stage===selectedKey))selectedKey=values.find(item=>item.available)?.difficulty+':'+values.find(item=>item.available)?.stage||values[0]?.difficulty+':'+values[0]?.stage||'';
 selector.value=selectedKey;const item=candidate();view.prep.querySelector('[data-boss-detail]').textContent=item?(item.available?'입장 가능 · '+item.regionName+' '+item.stage+'라운드 · '+item.bossName:item.reason||'입장 조건 미충족'):'입장 가능한 기존 보스 정보가 없습니다.';
 const party=view.prep.querySelector('[data-boss-party]'),ids=(options.party||[]).map(hero=>hero.heroId+':'+hero.heroUuid+':'+hero.skills.map(skill=>skill.skillId).join(',')),partySignature=ids.join('|');
 if(party.dataset.signature!==partySignature){party.dataset.signature=partySignature;party.innerHTML=(options.party||[]).map((hero,index)=>'<label class="boss-prep-hero"><span><b>'+esc(hero.name)+'</b><small>'+esc(hero.jobName)+' · '+hero.tier+'단 · Lv.'+hero.level+' · HP '+number(hero.hp)+' · '+(index<2?'앞줄':'뒷줄')+'</small></span><select data-boss-skill="'+hero.heroId+'" aria-label="'+esc(hero.name)+' 수동 예약 스킬"><option value="">자동만 사용</option>'+hero.skills.map(skill=>'<option value="'+esc(skill.skillId)+'">'+esc(skill.name)+(skill.canInterrupt?' · 시전 차단 가능':'')+'</option>').join('')+'</select></label>').join('');}
 view.prep.querySelector('[data-boss-ui="enter"]').disabled=pending||!item?.available||!options?.party?.length;
}
function set(key,value){const element=view?.scene.querySelector('[data-boss-'+key+']');if(element)element.textContent=value;}
function render(){
 const v=mount();if(!v)return;const active=pendingRun();v.scene.classList.toggle('boss-attempt-active',active);v.opener.textContent=active?'보스 진행':'보스 도전';v.opener.disabled=active;renderPrep();
 if(active&&!v.scene.dataset.bossAttemptShown){root.BattleHUD?.closeQuick?.();v.scene.dataset.bossAttemptShown=run.attemptId;}else if(!active)delete v.scene.dataset.bossAttemptShown;
 v.banner.hidden=!active;v.side.hidden=!active;v.quick.hidden=!active;v.result.hidden=!(active&&terminal.has(run.status));
 if(!active){v.warning.hidden=true;return;}
 set('name',run.bossName);set('difficulty',root.WorldProgression?.difficulty(run.difficulty)?.name||run.difficulty);set('hp',number(run.bossHp)+' / '+number(run.bossMaxHp));
 const pct=Math.max(0,Math.min(100,run.bossHp/Math.max(1,run.bossMaxHp)*100));for(const bar of v.scene.querySelectorAll('[data-boss-hp-fill],[data-boss-side-fill]'))bar.style.width=pct+'%';
 const boss=run.battle?.enemies?.find(enemy=>enemy.boss);set('phase',Number.isFinite(boss?.bossPhase)?boss.bossPhase+'페이즈':'페이즈 정보 미제공');
 set('connection',run.status!=='ACTIVE'?'결과 확정':run.connection==='grace'?'접속 확인 대기 · 전투 보류':'접속 유지 중');
 set('side-name',run.bossName);set('side-health','HP '+number(run.bossHp)+' / '+number(run.bossMaxHp));
 const sideNote=v.side.querySelector('.boss-side-note');if(sideNote)sideNote.textContent=(run.healthTuning?.mode==='temporary_party_scaled'?'임시 테스트 체력 보정 · ':'')+'서버 판정 전투 · 보상 미연결';
 const pattern=run.patternState?.current,last=run.patternState?.lastResult;
 set('pattern',pattern?pattern.kind==='A'?'광역 공격 예고 · 방어 지시 가능':'특수 시전 예고 · 수동 스킬로 차단':'대응할 패턴 없음');
 set('pattern-result',last?'최근 판정 · '+({GUARDED:'방어 성공',UNGUARDED:'방어 실패',INTERRUPTED:'시전 차단',MISSED:'차단 실패'}[last.result]||last.result):'서버 패턴 대기 중');
 v.warning.hidden=!(pattern&&run.status==='ACTIVE');if(!v.warning.hidden){set('warning-title',pattern.kind==='A'?'광역 공격 경고':'시전 차단 경고');set('warning-description',pattern.kind==='A'?'방어 지시를 누르면 이번 광역 피해가 감소합니다.':'예약된 공격 스킬로 보스를 맞혀 시전을 차단하세요.');set('warning-time',Math.ceil(pattern.remainingMs/1000)+'초');}
 const allowed=run.status==='ACTIVE'&&run.connection==='connected';
 const skills=(run.skillState||[]).filter(item=>run.party.includes(item.heroId)),controls=v.quick.querySelector('[data-boss-actions]');controls.innerHTML=skills.map(item=>{const hero=run.heroes.find(value=>value.id===item.heroId),skill=item.availableSkills.find(value=>value.skillId===item.reservedSkillId),lock=run.manualState?.find(value=>value.heroId===item.heroId),canUse=allowed&&!!item.reservedSkillId&&lock?.canUseManual&&!!boss&&boss.hp>0;
  return '<button type="button" data-boss-ui="skill" data-boss-hero="'+item.heroId+'" '+(canUse?'':'disabled')+' title="'+esc(item.reservedSkillId?lock?.lockReason||'서버 기준 수동 스킬 발동':'수동 스킬 미예약 · 기존 자동 순환')+'"><b>'+esc(hero?root.IdleEngine.title(hero):'동료')+'</b><span>'+esc(skill?.name||'자동 사용')+'</span><small>'+(!item.reservedSkillId?'수동 미예약':!allowed?'접속 확인 대기':item.cooldown>0?'쿨타임 '+item.cooldown.toFixed(1)+'초':lock?.lockReason||'발동 가능')+'</small></button>';}).join('')+'<button type="button" data-boss-ui="guard" '+(allowed&&pattern?.kind==='A'&&pattern.canGuard?'':'disabled')+'><b>방어 지시</b><span>광역 공격 대응</span><small>'+(pattern?.kind==='A'&&pattern.guarded?'적용 완료':pattern?.kind==='A'?'지금 대응 가능':'패턴 대기')+'</small></button>';
 v.quick.querySelector('[data-boss-quick-help]').textContent='수동 미예약 스킬은 기존 자동 순환으로 사용됩니다. · 보스 보상 미연결';
 v.banner.querySelector('[data-boss-ui="forfeit"]').disabled=run.status!=='ACTIVE'||pending;
 if(terminal.has(run.status)){set('result-title',labels[run.status]||run.status);set('result-reason',reasons[run.resultReason]||'서버가 전투 결과를 확정했습니다.');v.result.querySelector('[data-boss-ui="return"]').disabled=pending||!run.canReturn;}
}
async function command(args){if(pending)return null;pending=true;render();try{const response=await bindings.action('boss-attempt',args);if(response?.error){const error=view?.prep.querySelector('[data-boss-error]');if(error&&open){error.hidden=false;error.textContent=response.error;}return null;}return response;}finally{pending=false;render();}}
async function handle(verb,button){
 if(verb==='open'){showPrep();return;}if(verb==='close'){open=false;render();return;}
 if(verb==='hide-info'){root.BattleHUD?.toggleQuick?.(run?.party?.[0],display(bindings.getContext().state),root.BattleArt?.snapshot?.());render();return;}
 if(verb==='enter'){const item=candidate();if(!item?.available)return;const choices=(options?.party||[]).flatMap(hero=>{const id=view.prep.querySelector('[data-boss-skill="'+hero.heroId+'"]').value;return id?[{heroId:hero.heroId,heroUuid:hero.heroUuid,skillId:id}]:[];});const result=await command({verb:'enter',stage:item.stage,difficulty:item.difficulty,bossId:item.bossId,manualSkills:choices});if(result){open=false;bindings.switchTab('battle');render();}return;}
 if(!run||!pendingRun())return;const id=run.attemptId;
 if(verb==='forfeit'){if(root.confirm('보스 도전을 포기하고 결과를 확인할까요?'))await command({verb:'forfeit',attemptId:id});return;}
 if(verb==='return'){const result=await command({verb:'return',attemptId:id});if(result)bindings.switchTab('battle');return;}
 if(run.status!=='ACTIVE'||run.connection!=='connected')return;
 if(verb==='guard'){const pattern=run.patternState?.current;if(pattern?.kind==='A'&&pattern.canGuard)await command({verb:'guard',attemptId:id,patternId:pattern.patternId});return;}
 if(verb==='skill'){const heroId=Number(button?.dataset.bossHero),skill=run.skillState?.find(value=>value.heroId===heroId),lock=run.manualState?.find(value=>value.heroId===heroId),boss=run.battle?.enemies?.find(value=>value.boss&&value.hp>0);if(!skill?.reservedSkillId||!lock?.canUseManual||!boss)return;const choice=skill.availableSkills.find(value=>value.skillId===skill.reservedSkillId),pattern=run.patternState?.current;await command({verb:'manual-skill',attemptId:id,heroId,heroUuid:skill.heroUuid,skillId:skill.reservedSkillId,targetId:boss.key,...(pattern?.kind==='B'&&pattern.canInterrupt&&choice?.canInterrupt?{patternId:pattern.patternId}:{})});}
}
root.BossHubUI={init,observe,display,render,get run(){return run;},get options(){return options;}};
})(globalThis);
