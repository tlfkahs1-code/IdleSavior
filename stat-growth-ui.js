/* One server-backed allocator shared by the companion shortcut and skill workspace. */
(function(root){
'use strict';
const doc=root.document,U=root.RPGUI,G=root.StatGrowth,E=root.IdleEngine;if(!doc||!U||!G)return;
const h=U.h,fmt=n=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:2});
let api,catalog,boss,hero,model,draft,mode,baseRevision,pending=false,confirmation=null;
const summary=h('p',{className:'stat-growth-summary'}),open=h('button',{id:'stat-growth-open',type:'button',className:'primary'},'스테이터스 분배');
const mount=h('section',{className:'stat-growth-entry',hidden:true},h('h3',{},'스테이터스 성장'),summary,open);
doc.getElementById('companion-panel-growth')?.append(mount);
const title=h('h2',{id:'stat-growth-title'},'스테이터스 성장'),selector=h('select',{id:'stat-growth-hero','aria-label':'스탯을 분배할 동료'});
const totals=h('p',{className:'stat-growth-total'}),description=h('p',{className:'stat-growth-muted'},'스킬 SP와 별도 · 미리보기 후 저장하면 적용됩니다.'),legacy=h('p',{className:'stat-growth-legacy'});
const auto=h('button',{id:'stat-growth-auto',type:'button',className:'stat-growth-auto',role:'switch','aria-checked':'false'},h('span',{},h('b',{},'자동 분배'),h('small',{},'남은 포인트와 이후 성장을 직업 추천 비율로 배정')),h('i',{'aria-hidden':'true'}));
const reload=h('button',{id:'stat-growth-reload',type:'button',className:'stat-growth-secondary stat-growth-undo','aria-label':'최신 저장 상태로 되돌리기',title:'최신 저장 상태로 되돌리기'},'↶');
const rows={},grid=h('div',{className:'stat-growth-grid'});
const effectText={str:'물리 피해 +0.1% / 점',dex:'공속 +0.05%p · 치명타 +0.02%p / 점',int:'속성 피해 +0.1% / 점',vit:'최대 HP +0.15% / 점',wis:'스킬 회복·보호막 +0.15% / 점'};
for(const key of G.keys){
 const input=h('input',{id:'stat-growth-'+key,type:'number',min:0,max:299,step:1,'aria-label':G.labels[key]+' 투자 포인트'}),minus=h('button',{type:'button','aria-label':G.labels[key]+' 감소'},'−'),plus=h('button',{type:'button','aria-label':G.labels[key]+' 증가'},'+'),weight=h('small');
 rows[key]={input,minus,plus,weight};grid.append(h('div',{className:'stat-growth-row'},h('div',{},h('b',{},key.toUpperCase()+' · '+G.labels[key]),h('small',{},effectText[key]),weight),h('div',{className:'stat-growth-counter'},minus,input,plus)));
 minus.onclick=()=>adjust(key,-1);plus.onclick=()=>adjust(key,1);
 const updateInput=()=>{if(!draft||!model||pending||input.value==='')return;const n=Number(input.value),others=G.keys.filter(k=>k!==key).reduce((v,k)=>v+draft[k],0);draft[key]=Number.isSafeInteger(n)?Math.max(model.allocation[key],Math.min(model.earned-others,n)):draft[key];renderDialog();};input.addEventListener('input',updateInput);input.addEventListener('change',()=>{updateInput();input.value=draft?.[key]??0;});
}
const preview=h('div',{className:'stat-growth-preview','aria-label':'분배 전후 효과'}),notice=h('p',{id:'stat-growth-notice',role:'status'}),save=h('button',{id:'stat-growth-save',type:'button',className:'primary'},'분배 저장'),reset=h('button',{id:'stat-growth-reset',type:'button',className:'stat-growth-secondary'},'스탯 초기화');
const workspace=h('section',{id:'stat-growth-workspace',className:'stat-growth-workspace','aria-labelledby':title.id},h('div',{className:'stat-growth-heading'},title),description,legacy,totals,h('div',{className:'stat-growth-tools'},auto),grid,preview,notice,h('div',{className:'dialog-actions stat-growth-actions'},reload,reset,save));
const confirmTitle=h('h2',{id:'stat-growth-confirm-title'}),confirmText=h('p'),yes=h('button',{id:'stat-growth-confirm-save',type:'button',className:'primary'},'확인'),no=h('button',{type:'button',className:'stat-growth-secondary','data-dialog-cancel':'true'},'취소');
const confirm=h('dialog',{id:'stat-growth-confirm',className:'premium-ui premium-dialog','aria-labelledby':confirmTitle.id},confirmTitle,confirmText,h('div',{className:'dialog-actions'},no,yes));doc.getElementById('skill-stats-pane')?.append(workspace);doc.body.append(confirm);
function locked(){const s=api?.getContext().state;return !!(boss&&boss.screen!=='RETURNED')||s?.map==='damageboss'&&!s.damageBoss?.complete;}
function load(id){
 const s=api?.getContext().state;hero=s?.heroes.find(x=>x.id===Number(id));model=catalog?.heroes.find(x=>x.heroId===hero?.id);
 if(!hero||!model)return;draft={...model.allocation};mode=model.mode;baseRevision=model.revision;notice.textContent='';renderDialog();
}
function launch(){if(!api||pending)return;if(api.getContext().tab!=='skills'){const nav=doc.querySelector('nav [data-tab="skills"]')||doc.getElementById('companion-skill-tree');nav?.click();}root.SkillTreeUI?.openStats?.();load(api.getContext().heroId);if(!hero||!model)return;workspace.hidden=false;renderDialog();}
function adjust(key,n){if(!draft||!model||model.error||pending)return;const available=model.earned-G.keys.reduce((v,k)=>v+draft[k],0);draft[key]+=n>0?Math.min(n,available):-Math.min(-n,draft[key]-model.allocation[key]);renderDialog();}
function renderDialog(){
 if(workspace.hidden||!hero||!model)return;
 const s=api.getContext().state,live=catalog?.heroes.find(x=>x.heroId===hero.id),current=s.heroes.find(x=>x.id===hero.id);
 if(!current||!live){notice.textContent='현재 보유한 캐릭터를 다시 선택하세요.';save.disabled=true;return;}
 if(live.revision===baseRevision){model=live;hero=current;}selector.disabled=pending;
 const stale=live.revision!==baseRevision,blocked=locked(),invalid=!!model.error,spent=G.keys.reduce((v,k)=>v+draft[k],0),available=live.earned-spent;
 if(selector.dataset.roster!==JSON.stringify(s.heroes.map(x=>[x.id,x.tier]))){selector.replaceChildren(...s.heroes.map(x=>h('option',{value:x.id},E.title(x))));selector.dataset.roster=JSON.stringify(s.heroes.map(x=>[x.id,x.tier]));}selector.value=hero.id;
 title.textContent=E.title(current)+' · 스테이터스';totals.textContent='Lv. '+current.level+' · 획득 '+live.earned+'점 · 분배 '+spent+'점 · 남음 '+available+'점';
 legacy.hidden=!model.needsConfirmation;legacy.textContent='기존 캐릭터의 성장·장비·스킬 SP를 보존했습니다. 누적 포인트는 확인 전까지 미분배 상태입니다.';
 for(const key of G.keys){const r=rows[key];if(doc.activeElement!==r.input)r.input.value=draft[key];r.input.min=model.allocation[key];r.weight.textContent='추천 비중 '+(model.weights?.[G.keys.indexOf(key)]??0)+'%';r.minus.disabled=pending||invalid||stale||draft[key]<=model.allocation[key];r.plus.disabled=pending||invalid||stale||available<=0;r.input.disabled=pending||invalid||stale;}
 const changed=mode!==live.mode||G.keys.some(k=>draft[k]!==live.allocation[k])||live.needsConfirmation;
 auto.setAttribute('aria-checked',String(mode==='auto'));auto.disabled=pending||invalid||stale||blocked||!model.weights;reload.disabled=pending;reset.disabled=pending||invalid||stale||blocked||api.isBusy()||live.spent===0;save.disabled=pending||invalid||stale||blocked||api.isBusy()||!changed;
 const projected={...current,statGrowth:{...current.statGrowth,allocation:{...draft},mode}};root.School?.inherit(current,projected);const before=G.effects(current),after=G.effects(projected),beforeHp=E.stats(current).hp,afterHp=E.stats(projected).hp;
 const change=(label,a,b,unit='%')=>h('div',{},h('span',{},label),h('b',{},fmt(a)+' → '+fmt(b)+unit));
 preview.replaceChildren(change('물리 피해 증가',before.physical*100,after.physical*100),change('속성 피해 증가',before.elemental*100,after.elemental*100),change('최대 HP',beforeHp,afterHp,''),change('공속 추가',before.attackSpeed,after.attackSpeed,'%p'),change('치명타 추가',before.criticalChance,after.criticalChance,'%p'),change('스킬 회복·보호막 증가',before.wis*100,after.wis*100));
 const combat=root.ItemCombat.profile(projected,E).stats,capNote=(combat.attackSpeed>=100||combat.criticalChance>=60)?' · 공속 또는 치명타 상한에 도달하여 일부 보너스가 제한됩니다.':'';
 if(stale)notice.textContent='다른 요청 또는 레벨업으로 성장 정보가 변경되었습니다. 최신 상태로 되돌려 주세요.';
 else if(invalid)notice.textContent=model.error;
 else if(blocked)notice.textContent='보스 도전 결과 확인 및 일반 사냥 복귀 후 저장할 수 있습니다.';
 else if(!notice.dataset.error)notice.textContent='저장 시 현재 일반 전투를 새로 시작합니다. 스킬 SP·장비·레벨은 유지됩니다.'+capNote;
}
open.onclick=launch;selector.onchange=()=>load(selector.value);reload.onclick=()=>{delete notice.dataset.error;load(hero.id);};
auto.onclick=()=>{if(auto.disabled||!hero||!model)return;mode=mode==='auto'?'manual':'auto';if(mode==='auto')draft=G.distribute(api.getContext().state.heroes.find(x=>x.id===hero.id),draft);renderDialog();};
function ask(verb){
 if(pending||locked()||!model||model.error||api.isBusy())return;
 const live=catalog.heroes.find(x=>x.heroId===hero.id);if(live.revision!==baseRevision)return renderDialog();
 if(verb==='reset'&&live.spent===0)return;
 confirmation={heroId:hero.id,expectedRevision:baseRevision,verb,...(verb==='save'?{mode,allocation:{...draft}}:{})};
 confirmTitle.textContent=verb==='save'?'이 분배를 저장할까요?':'스탯 투자를 초기화할까요?';no.textContent=verb==='save'?'취소':'아니요';yes.textContent=verb==='save'?'예, 저장':'예, 초기화';confirmText.textContent=E.title(hero)+' · '+(verb==='save'?G.keys.map(k=>k.toUpperCase()+' '+draft[k]).join(' / ')+' · '+(mode==='auto'?'자동 추천':'수동 분배'):live.spent+'점을 반환하고 수동 분배로 전환합니다.')+'\n현재 일반 전투는 새로 시작합니다. 기존 스킬 SP·장비·레벨은 유지됩니다.';confirm.showModal();root.DialogChrome?.install();
}
save.onclick=()=>ask('save');reset.onclick=()=>ask('reset');no.onclick=()=>{confirmation=null;confirm.close();};
confirm.addEventListener('close',()=>{confirmation=null;});
yes.onclick=async()=>{const args=confirmation;if(!args||pending)return;confirmation=null;confirm.close();pending=true;renderDialog();try{const result=await api.action('stat-growth',args);if(result?.error){notice.dataset.error='true';notice.textContent=result.error;}else{delete notice.dataset.error;load(args.heroId);}}finally{pending=false;renderDialog();}};
function selectHero(id){if(workspace.hidden)return;load(id);}
function setVisible(visible){workspace.hidden=!visible;if(visible&&api){const id=api.getContext().heroId;if(!hero||hero.id!==id)load(id);renderDialog();}}
function render(){
 if(!api)return;const context=api.getContext(),m=catalog?.heroes.find(x=>x.heroId===context.heroId);mount.hidden=!m;
 if(m){summary.textContent=m.error||'획득 '+m.earned+' · 투자 '+m.spent+' · 미사용 '+m.available+'점 · '+(m.mode==='auto'?'자동 추천':'수동 분배');open.disabled=api.isBusy();}
 renderDialog();
}
root.StatGrowthUI={init(bridge){api=bridge;},observe(data){catalog=data.statGrowth||null;boss=data.bossAttempt||null;},render,setVisible,selectHero};
})(globalThis);
