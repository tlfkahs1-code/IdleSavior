/* Server-owned skill ranks. Repaint the tree only when its visible model changes. */
(function(root){
'use strict';
const doc=root.document,U=root.RPGUI,E=root.IdleEngine;if(!doc||!U||!E)return;
const h=U.h,host=doc.getElementById('game-content');if(!host)return;
let api=null,catalog=null,bossAttempt=null,stamp='',heroStamp='',pending=false,currentHero=null,currentModel=null,challengeLocked=false;
const selectedNodes=new Map(),branchIcons={skills:'battle',power:'spark',guard:'saints'},branchTitles={skills:'액티브 스킬',power:'공격 패시브',guard:'생존 패시브'};
function icon(name){const el=h('span',{className:'skill-symbol','aria-hidden':'true'});el.innerHTML=root.PremiumIcons.svg(name);return el;}
function art(hero,node,size=''){let url=null,sheet=false;
 if(node.kind==='active'){
  const skill={name:node.name,fx:node.fx,animation:node.animation,rank:node.skillIndex+1};
  if(root.RPGCharacterMotion?.owns(hero.job))url='assets/rpg-character-pack/icon-'+hero.job+'-'+root.RPGCharacterMotion.action(hero.job,{skill})+'.png';
  else if(hero.job==='grandmaster'&&root.DragonKnightMotion)url=root.DragonKnightRebornData?.icons?.[root.DragonKnightMotion.action({skill})]||null;
  else{const folder={warrior:'fighter',knight:'knight',priest:'cleric',mage:'sorcerer',saint:'saint',fallen:'fallen'}[hero.job];if(folder){url='assets/'+folder+'-skills/'+(node.skillIndex+1)+'.png';sheet=true;}}
 }
 const box=h('span',{className:'skill-node-art '+size},icon(node.kind==='active'?'spark':branchIcons[node.branch]));
 if(url){const img=h('img',{src:url,className:sheet?'skill-sheet-icon':'',alt:'',loading:'lazy',decoding:'async'});img.addEventListener('error',()=>img.remove(),{once:true});box.append(img);}return box;
}
const title=h('h2',{},'스킬 수련'),subtitle=h('p',{className:'skill-tree-subtitle'},'스킬을 누르면 포인트 1점으로 바로 강화');
const points=h('strong',{id:'skill-points'},'—'),pointsBox=h('div',{className:'skill-point-total'},icon('spark'),h('span',{},h('small',{},'사용 가능한 포인트'),points));
const heroPortrait=h('canvas',{className:'skill-hero-portrait',width:112,height:88,'aria-hidden':'true'}),heroSelect=h('select',{id:'skill-tree-hero','aria-label':'스킬을 수련할 캐릭터'}),heroMeta=h('small',{className:'skill-hero-meta'});
const heroPicker=h('div',{className:'skill-hero-picker'},heroPortrait,h('label',{},h('small',{},'수련할 캐릭터'),heroSelect,heroMeta));
let activeView='skills';
const viewSkills=h('button',{type:'button',className:'skill-view-tab selected','data-skill-view':'skills','aria-pressed':'true'},'스킬 수련');
const viewStats=h('button',{type:'button',className:'skill-view-tab','data-skill-view':'stats','aria-pressed':'false'},'스탯 분배');
const viewTabs=h('div',{className:'skill-view-tabs','role':'tablist','aria-label':'성장 메뉴'},viewSkills,viewStats);
const summary=h('div',{className:'skill-training-summary'}),branches=h('div',{className:'skill-branches','aria-label':'스킬 트리'});
const detail=h('aside',{className:'skill-detail','aria-label':'선택한 스킬 상세'});
const notice=h('p',{id:'skill-tree-notice',className:'skill-tree-notice',role:'status'});
const reset=h('button',{type:'button',className:'quiet skill-reset'},'투자 초기화');
const layout=h('div',{className:'skill-tree-layout'},h('div',{className:'skill-tree-center'},summary,branches),detail);
const skillsPane=h('div',{id:'skill-training-pane','data-skill-pane':'skills'},layout,
 h('footer',{className:'skill-tree-footer'},h('span',{},'기술은 기존 레벨에서 자동 해금 · 투자한 강화는 실제 전투에 적용'),reset),notice);
const statsPane=h('div',{id:'skill-stats-pane','data-skill-pane':'stats',hidden:true,'aria-label':'캐릭터 스탯 분배'});
const page=h('section',{id:'skills-view',className:'panel page skill-tree-page',hidden:true,'aria-label':'스킬 포인트와 스킬 트리'},
 h('div',{className:'skill-tree-heading'},h('div',{},h('small',{className:'skill-eyebrow'},'GROWTH ATELIER'),title,subtitle),h('div',{className:'skill-tree-controls'},heroPicker,pointsBox)),
 viewTabs,skillsPane,statsPane);
host.append(page);
function setView(view){activeView=view==='stats'?'stats':'skills';const stats=activeView==='stats';viewSkills.classList.toggle('selected',!stats);viewSkills.setAttribute('aria-pressed',String(!stats));viewStats.classList.toggle('selected',stats);viewStats.setAttribute('aria-pressed',String(stats));skillsPane.hidden=stats;statsPane.hidden=!stats;pointsBox.hidden=stats;title.textContent=stats?'스탯 분배':'스킬 수련';subtitle.textContent=stats?'캐릭터별 포인트를 배분하고 전투 능력 변화를 확인':'스킬을 누르면 포인트 1점으로 바로 강화';root.StatGrowthUI?.setVisible?.(stats);}
viewSkills.addEventListener('click',()=>setView('skills'));viewStats.addEventListener('click',()=>setView('stats'));
heroSelect.addEventListener('change',()=>{const id=Number(heroSelect.value);if(!Number.isSafeInteger(id)||!api)return;api.select(id);if(activeView==='stats')root.StatGrowthUI?.selectHero?.(id);});
const resetTitle=h('h2',{id:'skill-reset-title'},'스킬 투자를 초기화할까요?'),resetText=h('p');
const resetCommit=h('button',{type:'button',className:'primary'},'포인트 반환'),resetCancel=h('button',{type:'button','data-dialog-cancel':'true'},'돌아가기');
const resetDialog=h('dialog',{id:'skill-reset-dialog',className:'premium-ui premium-dialog','aria-labelledby':resetTitle.id},resetTitle,resetText,h('div',{className:'dialog-actions'},resetCancel,resetCommit));
doc.body.append(resetDialog);let resetHero=null;
resetCancel.addEventListener('click',()=>resetDialog.close());resetDialog.addEventListener('close',()=>{resetHero=null;reset.focus({preventScroll:true});});
reset.addEventListener('click',()=>{if(pending||challengeLocked||!currentHero||!currentModel?.spent)return;resetHero=currentHero.id;resetText.textContent=E.title(currentHero)+'에게 투자한 '+currentModel.spent+'점을 모두 돌려받아요. 장비와 레벨은 유지됩니다.';resetDialog.showModal();root.DialogChrome?.install();resetCancel.focus();});
resetCommit.addEventListener('click',async()=>{const id=resetHero;if(!id||pending)return;resetDialog.close();await commit('skill-reset',{heroId:id});});
async function commit(type,args){if(pending||api?.isBusy())return;pending=true;stamp='';render();try{await api.action(type,args);}finally{pending=false;stamp='';render();if(api.getContext().tab==='skills'&&api.getContext().heroId===args.heroId)detail.querySelector('#skill-invest')?.focus({preventScroll:true});}}
function nodeStatus(node){if(node.rank>=node.maxRank)return '최대 랭크';if(currentHero.level<node.level)return 'Lv. '+node.level+' 해금';if(challengeLocked&&node.canInvest)return '도전 종료 후 수련';if(node.lockReason==='스킬 포인트 부족')return '스킬 포인트 부족';if(node.lockReason)return node.lockReason;if(node.canInvest)return '클릭해 강화 · '+node.cost+' SP';return node.kind==='active'?'자동 시전 · 포인트 강화':'항상 적용';}
function paintDetail(node){
 if(!node){detail.replaceChildren(h('p',{},'스킬 정보를 불러오는 중이에요.'));return;}
 const hero=currentHero,model=currentModel,defs=new Map(model.nodes.map(n=>[n.id,n]));
 const invest=h('button',{id:'skill-invest',type:'button',className:'primary skill-invest',disabled:pending||api?.isBusy()||!node.canInvest||challengeLocked},pending?'저장 중…':challengeLocked?'도전 종료 후 강화':node.rank>=node.maxRank?'최대 랭크':'강화 · '+node.cost+' SP');
 invest.addEventListener('click',()=>commit('skill-invest',{heroId:hero.id,nodeId:node.id,expectedRank:node.rank}));
 const requirements=node.prerequisites.length?node.prerequisites.map(p=>(defs.get(p.id)?.name||'이전 기술')+' '+p.rank+'랭크').join(' · '):'선행 스킬 없음';
 const preview=root.SkillGrowth.preview(hero,node,E),format=(value,unit)=>value.toLocaleString('ko-KR',{maximumFractionDigits:unit==='초'?3:unit?2:0})+unit;
 const growth=preview.length?h('dl',{className:'skill-growth-preview','aria-label':'전투 성장 미리보기'},h('strong',{},'전투 성장 미리보기'),preview.map(row=>h('div',{},h('dt',{},row.label),h('dd',{},format(row.before,row.unit)+' → '+format(row.after,row.unit))))):null;
 detail.replaceChildren(...[h('div',{className:'skill-detail-crest'},art(hero,node,'large'),h('small',{},node.ultimate?'궁극기':node.kind==='active'?'액티브 스킬':'패시브 스킬')),
 h('h3',{},node.name),h('span',{className:'skill-detail-rank'},'랭크 '+node.rank+' / '+node.maxRank),h('p',{className:'skill-detail-description'},node.description),
 h('div',{className:'skill-effect-comparison'},h('div',{},h('small',{},'현재 강화'),h('b',{},node.effect)),h('div',{className:'next'},h('small',{},'다음 랭크'),h('b',{},node.nextEffect))),
 growth,preview.length?h('p',{className:'skill-automatic-note'},node.kind==='active'?'현재 장비 기준 · 실제 회복은 잃은 체력, 피해는 적 저항에 따라 달라집니다.':node.effectPerRank.cooldownReduction?'현재 장비 기준 · 작은 시전 시간 감소도 반복 전투에 누적됩니다.':'현재 장비 기준 · 수련 효과는 최종 능력치에 적용됩니다.'):null,
 h('dl',{className:'skill-requirements'},h('div',{},h('dt',{},'해금 레벨'),h('dd',{},'Lv. '+node.level)),h('div',{},h('dt',{},'투자 조건'),h('dd',{},requirements))),
 invest,h('p',{className:'skill-invest-note'},challengeLocked?'무한룡의 60초 도전 중에는 스킬 변경이 잠겨 있어요. 도전 종료 후 투자할 수 있습니다.':node.canInvest?'강화 즉시 적용 · 포인트 1점 사용':node.lockReason||''),
 node.kind==='passive'?h('p',{className:'skill-automatic-note'},'이 패시브는 '+E.title(hero)+'에게 적용됩니다. 다른 캐릭터의 능력은 변경하지 않습니다.'):null,
 node.kind==='active'?h('p',{className:'skill-automatic-note'},'투자하지 않아도 해금된 기술은 자동으로 사용합니다.'+(!root.GameData.skills[hero.job].spells?' 이전 단계 기술의 투자도 상위 기술에 이어집니다.':'')):null].filter(child=>child!=null));
}
function paintTree(){
 branches.replaceChildren(...currentModel.branches.map(branch=>{
  const nodes=currentModel.nodes.filter(n=>n.branch===branch.id),nodeById=new Map(currentModel.nodes.map(node=>[node.id,node])),sum=nodes.reduce((n,s)=>n+s.rank,0);
  const branchNote=branch.id==='skills'?'액티브 · 해금 후 자동 사용':'패시브 · 캐릭터 개별 적용';
  return h('section',{className:'skill-branch branch-'+branch.id,'aria-label':branchTitles[branch.id]||branch.name},h('div',{className:'skill-branch-heading'},icon(branchIcons[branch.id]),h('div',{},h('h3',{},branchTitles[branch.id]||branch.name),h('small',{},branchNote)),h('span',{className:'skill-branch-spent'},sum+' SP')),
   h('div',{className:'skill-node-chain'},nodes.map(node=>{
    const selected=selectedNodes.get(currentHero.id)===node.id;
    const prerequisites=node.prerequisites||[],prerequisitesMet=prerequisites.every(p=>(nodeById.get(p.id)?.rank||0)>=p.rank);
    const button=h('button',{type:'button',className:'skill-node '+(node.kind==='active'?'active-node':'passive-node')+(selected?' selected':'')+(node.rank?' trained':'')+(!node.canInvest?' restricted':'')+(prerequisites.length?' has-prerequisite':'')+(prerequisites.length&&prerequisitesMet?' prerequisite-met':''),'data-skill-node':node.id,'data-skill-kind':node.kind,'data-prerequisite-count':prerequisites.length,'aria-pressed':String(selected),'aria-label':node.name+' · '+(node.kind==='active'?'액티브':'패시브')+' · 랭크 '+node.rank+' / '+node.maxRank+' · '+nodeStatus(node)},
     art(currentHero,node),h('span',{className:'skill-node-copy'},h('b',{},node.name),h('small',{},nodeStatus(node))),h('span',{className:'skill-node-rank'},node.rank,h('small',{},'/ '+node.maxRank)));
    button.addEventListener('click',()=>{selectedNodes.set(currentHero.id,node.id);if(node.canInvest&&!pending&&!api?.isBusy()&&!challengeLocked){commit('skill-invest',{heroId:currentHero.id,nodeId:node.id,expectedRank:node.rank});return;}stamp='';render();branches.querySelector('[data-skill-node="'+node.id+'"]')?.focus({preventScroll:true});});return button;
   })));
 }));
}
function portraitReady(hero){
 if(root.SaintsCompleteArt?.supports(hero))return root.SaintsCompleteArt.ready(hero);
 if(root.RecentCharacterPack?.owns(hero))return root.RecentCharacterPack.portraitReady(hero);
 if(hero.job==='grandmaster')return !!root.DragonKnightArt?.ready();
 if(hero.job==='high_priest')return !!root.HighPriestPortrait?.ready();
 if(['paladin','shaman'].includes(hero.job))return !!root.RPGPortrait?.ready(hero.job);
 if(hero.job==='fallen'&&hero.tier>=8)return !!root.FallenRightPortrait?.ready();
 return true;
}
function paintHeroPicker(state){
 const key=JSON.stringify([state.heroes.map(hero=>[hero.id,hero.job,hero.tier,hero.level]),root.RecentCharacterPack?.revision,root.DragonKnightArt?.ready(),root.HighPriestPortrait?.ready(),root.RPGPortrait?.ready('paladin'),root.RPGPortrait?.ready('shaman')]);
 if(key!==heroStamp){heroStamp=key;heroSelect.replaceChildren(...state.heroes.map(hero=>h('option',{value:hero.id},E.title(hero)+' · '+hero.tier+'단 · Lv.'+hero.level)));}
 heroSelect.value=String(currentHero.id);heroMeta.textContent=currentHero.tier+'단 · Lv. '+currentHero.level+' · '+(currentModel?.available??'—')+' SP';
 const canvas=heroPortrait.getContext('2d');canvas.clearRect(0,0,heroPortrait.width,heroPortrait.height);if(portraitReady(currentHero))root.CharacterSprites.draw(canvas,currentHero,56,82,2.1);
}
function updateBadges(context){
 const model=catalog?.heroes.find(m=>m.heroId===context.heroId),available=model?.available;
 const button=doc.getElementById('companion-skill-tree');if(button)button.textContent='스킬 트리'+(available?' · '+available+' SP':'');
 const badge=doc.getElementById('skill-menu-badge');if(badge){badge.hidden=!available;badge.textContent=available?available+' SP':'';}
}
function render(){
 if(!api)return;const context=api.getContext();updateBadges(context);if(context.tab!=='skills'||!context.state)return;
 currentHero=context.state.heroes.find(hero=>hero.id===context.heroId)||context.state.heroes[0];if(!currentHero)return;
 const infiniteDragonLocked=context.state.map==='damageboss'&&context.state.damageBoss?.complete!==true;
 const serverBossLocked=!!bossAttempt&&bossAttempt.screen!=='RETURNED';
 challengeLocked=infiniteDragonLocked||serverBossLocked;
 currentModel=catalog?.heroes.find(m=>m.heroId===currentHero.id);title.textContent=E.title(currentHero)+' · '+(activeView==='stats'?'스탯 분배':'스킬 수련');
 points.textContent=currentModel?currentModel.available+' SP':'—';
 if(!currentModel){notice.textContent='스킬 서버 연결을 기다리고 있어요.';reset.disabled=true;return;}
 notice.textContent='Lv. '+currentHero.level+' · 획득 '+currentModel.earned+'점 · 투자 '+currentModel.spent+'점'+(challengeLocked?' · 도전 종료 후 수련 가능':'');reset.disabled=pending||api.isBusy()||!currentModel.spent||challengeLocked;
 paintHeroPicker(context.state);
 const next=JSON.stringify([currentHero.id,currentHero.level,currentHero.tier,currentHero.flatAttack,currentHero.flatHp,currentHero.attackPct,currentHero.hpPct,currentHero.itemEffects?.stats,currentHero.statGrowth,currentModel.ranks,currentModel.available,selectedNodes.get(currentHero.id),pending,api.isBusy(),challengeLocked,bossAttempt?.attemptId,bossAttempt?.screen]);if(stamp===next)return;stamp=next;
 if(!currentModel.nodes.some(n=>n.id===selectedNodes.get(currentHero.id)))selectedNodes.set(currentHero.id,(currentModel.nodes.find(n=>n.canInvest)||currentModel.nodes[0])?.id);
 const bonus=currentModel.bonuses;
 summary.replaceChildren(h('span',{},'현재 수련 효과'),h('b',{},'공격 +'+(bonus.attackPct*100).toFixed(0)+'%'),h('b',{},'체력 +'+(bonus.hpPct*100).toFixed(0)+'%'),h('b',{},'재사용 −'+(bonus.cooldownReduction*100).toFixed(1)+'%'));
 paintTree();paintDetail(currentModel.nodes.find(n=>n.id===selectedNodes.get(currentHero.id)));
}
function init(bridge){api=bridge;const panel=doc.getElementById('companion-panel-skills');if(panel&&!doc.getElementById('companion-skill-tree'))panel.prepend(h('button',{id:'companion-skill-tree',type:'button',className:'primary companion-skill-tree','data-tab':'skills'},'스킬 트리'));}
root.SkillTreeUI={init,observe(data){catalog=data.skillProgression||null;bossAttempt=data.bossAttempt||null;},render,setView,openStats(){setView('stats');}};
})(globalThis);
