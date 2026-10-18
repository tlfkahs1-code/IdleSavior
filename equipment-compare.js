/* Pure formatting shared by the live comparison dialog and its preview. */
(function(root){
'use strict';
const rows=[['attack','공격력','',false],['hp','최대 체력','',false],['basicDps','평균 평타 피해 / 초','',false],['criticalChance','치명타 확률','%',false],['criticalMultiplier','치명타 배율','배',false],['attackSpeed','공격 속도 증가','%',false],['lifeSteal','흡혈','%',false],['skillCooldown','스킬 재사용','초',true],['regeneration','초당 체력 재생','%',false],['damageReduction','피해 감소','%',false],['defenseReduction','방어의 피해 감소','%',false],['evasion','회피 확률','%',false],['block','막기 확률','%',false],['fireResistance','화염 저항','%',false],['coldResistance','냉기 저항','%',false],['lightningResistance','번개 저항','%',false],['poisonResistance','독 저항','%',false],['holyResistance','신성 저항','%',false],['darkResistance','암흑 저항','%',false],['arcaneResistance','비전 저항','%',false],['physicalResistance','물리 저항','%',false],['blockReduction','막기 시 피해 감소','%',false],['flatReduction','고정 피해 감소','',false],['goldFind','골드 획득','%',false],['experienceBonus','경험치 획득','%',false],['magicItemFind','장비 발견','%',false]];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n||0).toLocaleString('ko-KR',{maximumFractionDigits:1});
function render(data,D){
 const before={...data.before,...data.beforeCombat?.stats},after={...data.after,...data.afterCombat?.stats};
 const powerRow=data.beforePower&&data.afterPower?'<tr><th scope="row">추정 전투력</th><td>'+fmt(data.beforePower.total)+'</td><td>'+fmt(data.afterPower.total)+'</td><td class="'+(data.afterPower.total>data.beforePower.total?'gain':data.afterPower.total<data.beforePower.total?'loss':'same')+'">'+(data.afterPower.total>data.beforePower.total?'+':'')+fmt(data.afterPower.total-data.beforePower.total)+'</td></tr>':'';
 const body=rows.filter(([key])=>['attack','hp','basicDps','criticalChance','attackSpeed','lifeSteal','skillCooldown'].includes(key)||Math.abs((after[key]||0)-(before[key]||0))>.005).map(([key,label,unit,lower])=>{
  const a=before[key]||0,b=after[key]||0,delta=b-a,kind=Math.abs(delta)<.005?'same':(lower?delta<0:delta>0)?'gain':'loss';
  return '<tr><th scope="row">'+label+'</th><td>'+fmt(a)+unit+'</td><td>'+fmt(b)+unit+'</td><td class="'+kind+'">'+(Math.abs(delta)<.005?'—':(delta>0?'+':'')+fmt(delta)+unit)+'</td></tr>';
 }).join('');
 const sets=side=>(data[side+'Combat']?.sets||[]).map(s=>(D.sets[s.id]?.name||s.id)+' '+s.count+'개').join(' · ')||'없음';
 const old=new Set((data.beforeCombat?.procs||[]).map(p=>p.id)),now=new Set((data.afterCombat?.procs||[]).map(p=>p.id)),changes=[...(data.afterCombat?.procs||[]).filter(p=>!old.has(p.id)).map(p=>'<li class="'+(p.active?'gain':'inactive')+'">추가 · '+esc(p.name)+(p.active?'':' · 대응 스킬 미습득')+'<small>'+esc(p.condition)+'</small></li>'),...(data.beforeCombat?.procs||[]).filter(p=>!now.has(p.id)).map(p=>'<li class="loss">해제 · '+esc(p.name)+'</li>')];
 const oldSkills=new Map((data.beforeCombat?.skills||[]).map(sk=>[sk.id,sk]));
 const skills=(data.afterCombat?.skills||[]).filter(sk=>sk.bonusLevels!==(oldSkills.get(sk.id)?.bonusLevels||0)).map(sk=>{const prev=oldSkills.get(sk.id)?.bonusLevels||0;return '<li class="'+(sk.bonusLevels>prev?'gain':'loss')+'">'+esc(sk.name)+' · 장비 보너스 '+prev+' → '+sk.bonusLevels+'레벨</li>';});
 return '<p class="comparison-owner">'+esc(data.heroName||'선택한 동료')+' · 현재 장비 → 선택 장비</p><div class="comparison-scroll"><table class="comparison-table"><thead><tr><th>능력치</th><th>현재</th><th>장착 후</th><th>변화</th></tr></thead><tbody>'+powerRow+body+'</tbody></table></div><p class="comparison-note">치명타·공격 속도·흡혈은 실제 적용 상한을 반영합니다. 평균 평타 피해는 기본 공격 강화와 속성 부여를 포함한 기준값입니다. 적 저항·보스 조건·스킬·발동 효과는 별도로 적용됩니다.</p><div class="comparison-sets"><b>세트 구성</b><p>'+esc(sets('before'))+' → '+esc(sets('after'))+'</p></div>'+(skills.length?'<div class="comparison-skills"><b>전용 스킬 변화</b><ul>'+skills.join('')+'</ul></div>':'')+(changes.length?'<ul class="comparison-effects">'+changes.join('')+'</ul>':'');
}
const api={render,rows};root.EquipmentCompare=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
