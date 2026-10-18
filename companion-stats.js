/* Read the same engine profile and current server battle snapshot as combat. */
(function(root){
'use strict';
const finite=value=>typeof value==='number'&&Number.isFinite(value)?value:null;
const number=value=>{const n=finite(value);return n===null?'—':n.toLocaleString('ko-KR',{maximumFractionDigits:2});};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rows=[['attack','공격력',''],['hp','최대 체력',''],['basicDps','평균 평타 피해 / 초',''],['criticalChance','치명타 확률','%'],['criticalMultiplier','치명타 배율','배'],['attackSpeed','공격 속도 증가','%'],['skillCooldown','스킬 재사용','초'],['cooldownReduction','재사용 감소','%'],['lifeSteal','흡혈','%'],['regeneration','초당 체력 재생','%'],['evasion','회피 확률','%'],['block','막기 확률','%'],['blockReduction','막기 시 피해 감소','%'],['damageReduction','피해 감소','%'],['defenseReduction','방어의 피해 감소','%'],['flatReduction','고정 피해 감소',''],['physicalResistance','물리 저항','%'],['fireResistance','화염 저항','%'],['coldResistance','냉기 저항','%'],['lightningResistance','번개 저항','%'],['poisonResistance','독 저항','%'],['holyResistance','신성 저항','%'],['darkResistance','암흑 저항','%'],['arcaneResistance','비전 저항','%'],['goldFind','골드 획득 증가','%'],['experienceBonus','경험치 획득 증가','%'],['magicItemFind','장비 발견 증가','%']];
function read(state,hero,E,Combat,D){
 const base=E.stats(hero),profile=Combat.profile(hero,E),index=state.party.indexOf(hero.id),time=finite(state.combatTime)??0,battle=index>=0?state.battle:null;
 const hp=finite(battle?.partyHp?.[index]),shield=finite(battle?.partyShield?.[index]),itemShield=battle?.itemShields?.[index],buff=battle?.attackBuffs?.[hero.id];
 const itemAmount=finite(itemShield?.amount),itemUntil=finite(itemShield?.until),buffPower=finite(buff?.power),buffUntil=finite(buff?.until);
 const activeBuff=buffPower!==null&&buffUntil!==null&&buffUntil>time?buffPower:0;
 const current={deployed:index>=0,battle:!!battle,hp:hp===null?null:Math.max(0,Math.min(finite(base.hp)??hp,hp)),shield:shield===null&&itemAmount===null?null:Math.max(0,shield??0)+(itemUntil!==null&&itemUntil>time?Math.max(0,itemAmount??0):0),attack:activeBuff&&finite(base.attack)!==null?Math.round(base.attack*(1+activeBuff)):finite(base.attack),buff:activeBuff,buffSeconds:activeBuff?buffUntil-time:0,cooldown:finite(hero.cooldown)};
 const stats=Object.fromEntries(Object.entries({...base,...profile.stats}).map(([key,value])=>[key,finite(value)]));
 const source=E.skillDefs[hero.job]||{},spells=source.spells||[],next=E.skill(hero);
 const power=root.CombatPower?.profile(hero,E),growth=root.StatGrowth?.status(hero);
 return {id:hero.id,name:E.title(hero),role:D.jobs[hero.job]?.role||'',tier:hero.tier,level:hero.level,current,stats,power,growth,nextSkill:next.name,
  skills:(profile.skills||[]).map(skill=>{const definition=spells.find((_,i)=>hero.job+'_skill_'+i===skill.id);return {...skill,description:definition?.description||'',level:definition?.level,next:skill.id===next.skillId};}),
  lockedSkills:spells.filter(skill=>hero.level<skill.level).map(skill=>({name:skill.name,level:skill.level,description:skill.description||''})),
  passives:(source.passives||[]).map(passive=>({...passive})),
  sets:(profile.sets||[]).map(set=>({...set,name:D.sets[set.id]?.name||set.id,definition:D.sets[set.id]||{}})),
  procs:(profile.procs||[]).map(proc=>({...proc,remaining:Math.max(0,(finite(hero.procCooldowns?.[proc.group])??0)-time)}))};
}
function value(n,unit=''){return finite(n)===null?'—':number(n)+unit;}
function statRows(model,compareRows=rows){return '<dl class="companion-detail-grid">'+compareRows.map(([key,label,unit])=>'<div><dt>'+esc(label)+'</dt><dd>'+value(model.stats[key],unit)+'</dd></div>').join('')+'</dl>';}
const elementNames={physical:'물리',fire:'화염',cold:'냉기',lightning:'번개',poison:'독',holy:'신성',dark:'암흑',arcane:'비전'};
const setNames={attack:'공격력',hp:'체력',crit:'치명타',haste:'공격 속도',life:'흡혈',find:'발견',ranged:'원거리 공격',melee:'근접 공격',heal:'회복',shield:'보호막'};
function setEffects(set){return [[2,'two'],[3,'three'],[4,'four'],[6,'six'],[8,'eight']].filter(([count,key])=>set.count>=count&&Object.keys(set.definition[key]||{}).length).map(([count,key])=>'<small>'+count+'세트 · '+Object.entries(set.definition[key]).map(([stat,n])=>esc(setNames[stat]||stat)+' '+value(finite(n)===null?null:n*100,'%')).join(' · ')+'</small>').join('');}
function html(model,compareRows){
 const current=model.current;
 const battle=current.deployed?(current.battle?'현재 체력 '+value(current.hp)+' · 보호막 '+value(current.shield):'새 전투 준비 중'):'대기 중';
 const live='<section class="companion-detail-current"><h3>현재 전투 상태</h3><p>'+esc(battle)+'</p><p>현재 공격력 '+value(current.attack)+(current.buff?' · 공격 증가 '+value(current.buff*100,'%')+' · '+value(current.buffSeconds,'초 남음'):'')+'</p><p>다음 스킬 · '+esc(model.nextSkill)+' · '+value(current.cooldown,'초')+'</p></section>';
 const skills=model.skills.map(skill=>'<article><b>'+esc(skill.name)+(skill.next?' <span>다음 시전</span>':'')+'</b><small>'+(skill.level?'Lv. '+value(skill.level)+' · ':'')+esc(elementNames[skill.element]||skill.element)+' · 장비 보너스 '+value(skill.bonusLevels,'레벨')+' · 공격 배율 '+value(skill.multiplier,'배')+(skill.healing?' · 회복 '+value(skill.healing,'배'):'')+(skill.shield?' · 보호막 '+value(skill.shield*100,'%'):'')+'</small>'+(skill.description?'<p>'+esc(skill.description)+'</p>':'')+'</article>').join('');
 const locked=model.lockedSkills.map(skill=>'<article class="detail-locked"><b>'+esc(skill.name)+'</b><small>Lv. '+value(skill.level)+' 해금</small><p>'+esc(skill.description)+'</p></article>').join('');
 const passives=model.passives.map(passive=>'<article><b>패시브 · '+esc(passive.name)+'</b><p>'+esc(passive.description)+'</p></article>').join('');
 const sets=model.sets.length?model.sets.map(set=>'<article><b>'+esc(set.name)+' · '+value(set.count)+'개</b>'+setEffects(set)+'</article>').join(''):'<p class="companion-detail-empty">활성 세트 없음</p>';
 const procs=model.procs.length?model.procs.map(proc=>'<article'+(!proc.active?' class="detail-locked"':'')+'><b>'+esc(proc.name)+'</b><small>'+(proc.active?(proc.remaining>0?'다음 발동까지 '+value(proc.remaining,'초'):'발동 준비'):'대응 스킬 미습득')+' · 재사용 '+value(proc.cooldown,'초')+'</small><p>'+esc(proc.condition)+'</p></article>').join(''):'<p class="companion-detail-empty">장비 발동 효과 없음</p>';
 const power=model.power?'<section><h3>추정 전투력 '+value(model.power.total)+'</h3><p>기준 피해 / 초 '+value(model.power.dps)+' · 유효 체력 '+value(model.power.effectiveHp)+'</p><p class="companion-detail-note">스킬·속성 피해·방어·저항·회복을 함께 비교하는 자동 장착 기준입니다. 적과 파티 구성에 따라 실제 성능은 달라집니다.</p></section>':'';
 const growth=model.growth&&!model.growth.error?'<section><h3>스테이터스 성장</h3><p>물리 피해 +'+value(model.growth.effects.physical*100,'%')+' · 속성 피해 +'+value(model.growth.effects.elemental*100,'%')+' · 스킬 회복·보호막 +'+value(model.growth.effects.wis*100,'%')+'</p><p>스탯 투자 '+model.growth.spent+' / '+model.growth.earned+'점 · 스킬 SP와 별도</p></section>':'';
 return live+power+growth+'<section><h3>능력치</h3>'+statRows(model,compareRows)+'<p class="companion-detail-note">치명타·공격 속도·흡혈·저항은 실제 적용 상한을 반영합니다. 평균 평타 피해는 기본 공격과 속성 부여의 기준값이며 적 저항·스킬·발동 효과는 별도로 적용됩니다.</p></section><section><h3>직업 스킬 · 패시브</h3><div class="companion-detail-list">'+skills+locked+passives+'</div></section><section><h3>세트 효과</h3><div class="companion-detail-list">'+sets+'</div></section><section><h3>장비 발동 효과</h3><div class="companion-detail-list">'+procs+'</div></section>';
}
let dialog,content,title,subtitle,button,snapshot,hero,stamp='';
function refresh(){
 if(!dialog?.open||!snapshot||!hero)return;
 const model=read(snapshot,hero,root.IdleEngine,root.ItemCombat,root.GameData),nextStamp=JSON.stringify(model);if(stamp===nextStamp)return;stamp=nextStamp;
 title.textContent=model.name+' · 상세 능력치';subtitle.textContent=model.tier+'단 · Lv. '+model.level+' · '+model.role+' · '+(model.current.deployed?'출전 중':'대기 중');
 // Reuse the equipment comparison's names/units, adding its missing CDR row.
 const comparison=root.EquipmentCompare?.rows;
 const displayRows=comparison?[...comparison.map(row=>row.slice(0,3)),rows.find(row=>row[0]==='cooldownReduction')]:rows;
 content.innerHTML=html(model,displayRows);
}
function init(sheet){
 if(dialog||!root.document||!sheet)return;const h=root.RPGUI.h;
 button=h('button',{id:'companion-stats-open',type:'button',className:'companion-stats-open','aria-haspopup':'dialog','aria-controls':'companion-stats-dialog'},'상세 능력치');
 sheet.querySelector('.hero-stats').after(button);
 title=h('h2',{id:'companion-stats-title'},'상세 능력치');subtitle=h('p',{className:'companion-detail-subtitle'});content=h('div',{className:'companion-detail-content'});
 const close=h('button',{id:'companion-stats-close',type:'button',className:'quiet','data-dialog-cancel':'true'},'닫기');
 dialog=h('dialog',{id:'companion-stats-dialog',className:'premium-ui premium-dialog companion-stats-dialog','aria-labelledby':title.id},title,subtitle,content,h('div',{className:'dialog-actions'},close));root.document.body.append(dialog);
 button.addEventListener('click',()=>{if(!snapshot||!hero)return;stamp='';dialog.showModal();refresh();root.DialogChrome?.install();});
 close.addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{stamp='';button.focus({preventScroll:true});});
 root.DialogChrome?.install();
}
function render(state,selectedHero){snapshot=state;hero=selectedHero;refresh();}
const api={init,render,read,html,number,rows};root.CompanionStats=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
