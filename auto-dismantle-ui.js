'use strict';
const AutoDismantleUI=(()=>{
 const $=id=>document.getElementById(id),rules=AutoDismantleRules;
 const box=$('auto-dismantle');if(!box)return {render(){}};
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const definitions=rules.optionDefinitions(),recommended=rules.recommendedThresholds(),groups={},dropIds=new Set(LootRules.dropOptionIds||Object.keys(definitions));
 for(const d of Object.values(definitions).sort((a,b)=>Number(dropIds.has(b.id))-Number(dropIds.has(a.id))))(groups[d.category||'utility']??=[]).push(d);
 let dirty=false,saving=false,signature='',previewToken=0,editVersion=0;
 $('auto-option-category').innerHTML='<option value="all">모든 분류</option>'+Object.keys(groups).map(category=>'<option value="'+esc(category)+'">'+esc(rules.categoryNames[category]||'기타 옵션')+'</option>').join('');
 $('auto-option-thresholds').innerHTML=Object.entries(groups).map(([category,options])=>'<details class="auto-option-group" data-auto-group="'+esc(category)+'"'+(category==='basic'?' open':'')+'><summary><span>'+esc(rules.categoryNames[category]||'기타 옵션')+'</span><small data-auto-group-count="'+esc(category)+'"></small></summary><div class="auto-option-group-actions"><button type="button" class="quiet" data-auto-group-action="select" data-auto-group-target="'+esc(category)+'">이 분류 선택</button><button type="button" class="quiet" data-auto-group-action="clear" data-auto-group-target="'+esc(category)+'">이 분류 해제</button></div><div class="auto-option-grid">'+options.map(d=>{
  const m=rules.optionMeta(d),range=(dropIds.has(d.id)?'':'현재 신규 드롭 없음 · ')+Object.entries(d.value_ranges||{}).filter(([g])=>rules.grades.includes(g)).map(([g,r])=>(LootRules.grades[g]||g)+' '+r.min+'~'+r.max).join(' · ');
  return '<div class="auto-option" data-auto-row="'+esc(d.id)+'"><label class="auto-option-name"><input type="checkbox" data-auto-option="'+esc(d.id)+'"><span>'+esc(d.name)+'</span></label><label class="auto-option-minimum"><span>'+(m.fixed?'보관 조건':'최소')+'</span><input type="number" inputmode="decimal" data-auto-value="'+esc(d.id)+'" aria-label="'+esc(d.name)+' 보관 최소 수치" min="'+m.min+'" max="'+m.max+'" step="'+m.step+'" value="'+recommended[d.id]+'"><span>'+esc(m.fixed?'효과가 있으면 보관':m.unitLabel+' 이상')+'</span></label><small class="auto-option-range" title="'+esc(range||'고유 효과는 수치 없이 유무로 판정해요.')+'">'+esc(m.fixed?'고유 효과 유무로 판정':range)+'</small><small class="auto-option-broad" data-auto-broad="'+esc(d.id)+'" hidden>전체 보관도 적용 중</small></div>';
 }).join('')+'</div></details>').join('');
 const entries=Object.keys(definitions).map(id=>({id,definition:definitions[id],check:box.querySelector('[data-auto-option="'+id+'"]'),input:box.querySelector('[data-auto-value="'+id+'"]'),row:box.querySelector('[data-auto-row="'+id+'"]'),badge:box.querySelector('[data-auto-broad="'+id+'"]')}));
 function current(){return rules.normalize({version:2,enabled:$('auto-enabled').checked,grades:[...box.querySelectorAll('[data-auto-grade]:checked')].map(e=>e.dataset.autoGrade),keepSkills:$('auto-keep-skills').checked,keepEffects:$('auto-keep-effects').checked,keepHighRolls:$('auto-keep-high-rolls').checked,thresholds:Object.fromEntries(entries.map(e=>[e.id,e.check.checked?Number(e.input.value):null]))});}
 function fill(settings){
  settings=rules.normalize(settings);
  $('auto-enabled').checked=settings.enabled;box.querySelectorAll('[data-auto-grade]').forEach(e=>e.checked=settings.grades.includes(e.dataset.autoGrade));
  for(const [id,k]of [['auto-keep-skills','keepSkills'],['auto-keep-effects','keepEffects'],['auto-keep-high-rolls','keepHighRolls']])$(id).checked=settings[k];
  entries.forEach(e=>{e.check.checked=settings.thresholds[e.id]!==null;e.input.value=settings.thresholds[e.id]??recommended[e.id];});syncOptions();
 }
 function syncOptions(){
  for(const e of entries){e.input.disabled=!e.check.checked||rules.optionMeta(e.definition).fixed;e.row.classList.toggle('selected',e.check.checked);e.badge.hidden=!(e.definition.category==='skill'&&$('auto-keep-skills').checked||['signature','proc'].includes(e.definition.category)&&$('auto-keep-effects').checked);}
  for(const [category,options]of Object.entries(groups)){const selected=entries.filter(e=>e.definition.category===category&&e.check.checked).length;box.querySelector('[data-auto-group-count="'+category+'"]').textContent=selected+' / '+options.length+' 선택';}
  $('auto-option-selected-count').textContent=entries.filter(e=>e.check.checked).length+' / '+entries.length+'개 옵션 선택';filterOptions();
 }
 function filterOptions(){
  const search=$('auto-option-search').value.trim().toLocaleLowerCase(),category=$('auto-option-category').value,onlySelected=$('auto-option-only-selected').checked;let visible=0;
  for(const e of entries){const searchable=(e.definition.name+' '+e.id+' '+(rules.categoryNames[e.definition.category]||'')).toLocaleLowerCase();e.row.hidden=!!(category!=='all'&&e.definition.category!==category||onlySelected&&!e.check.checked||search&&!searchable.includes(search));if(!e.row.hidden)visible++;}
  box.querySelectorAll('[data-auto-group]').forEach(group=>{group.hidden=!entries.some(e=>e.definition.category===group.dataset.autoGroup&&!e.row.hidden);if((search||category!=='all'||onlySelected)&&!group.hidden)group.open=true;});$('auto-option-empty').hidden=visible>0;
 }
 function change(){dirty=true;editVersion++;previewToken++;$('auto-preview').textContent='바꾼 기준을 미리 확인하고 저장하세요. 기존 장비는 분해되지 않아요.';syncOptions();buttons();}
 function buttons(){$('auto-save').disabled=saving||!dirty;$('auto-save').textContent=saving?'저장 중…':'설정 저장';$('auto-settings-note').textContent=dirty?'변경한 설정은 저장 후 적용돼요.':'저장한 기준으로 새 사냥 장비를 정리해요.';}
 function render(){
  if(!state)return;const data=state.autoDismantle||{};let settings;try{settings=rules.normalize(data.settings||rules.defaults());}catch{settings=rules.defaults();}const sig=JSON.stringify(settings);
  if(!dirty&&sig!==signature){fill(settings);signature=sig;}
  $('auto-status').textContent=settings.enabled?'켜짐':'꺼짐';$('auto-status').classList.toggle('enabled',settings.enabled);
  const stats=data.stats||{},materials=Object.entries(stats.materials||{}).filter(([,n])=>n).map(([k,n])=>esc(D.materials[k])+' '+fmt(n)).join(' · ');
  $('auto-results').innerHTML='<div><span>자동분해 <b>'+fmt(stats.dismantled||0)+'개</b></span><span>보관 <b>'+fmt(stats.kept||0)+'개</b></span></div><small>'+(materials||'자동분해로 얻은 재료가 여기에 쌓여요.')+'</small>';
  $('auto-history').innerHTML=(data.history||[]).slice(0,5).map(h=>'<li><span>'+esc(h.name)+'</span><small>'+Object.entries(h.materials).filter(([,n])=>n).map(([k,n])=>esc(D.materials[k])+' +'+n).join(' · ')+'</small></li>').join('')||'<li>아직 자동분해한 장비가 없어요.</li>';buttons();
 }
 async function preview(){
  const token=++previewToken;try{const settings=current();$('auto-preview').textContent='보관 기준을 확인하는 중…';const r=await fetch('/api/auto-dismantle-preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(settings)}),p=await r.json();if(token!==previewToken)return;if(!r.ok)throw Error(p.error);
   $('auto-preview').innerHTML='<strong>분해 기준 해당 '+fmt(p.dismantle)+'개 · 보관 '+fmt(p.keep)+'개</strong><small>최근 보관 장비 '+fmt(p.examined)+'개로 조건만 확인해요. 실제 분해는 하지 않으며 저장 후 새 사냥 장비에 적용돼요.'+(settings.enabled?'':' 자동분해는 현재 꺼져 있어요.')+'</small>'+Object.entries(p.reasons).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([reason,n])=>'<div><span>'+esc(reason)+'</span><b>'+fmt(n)+'개</b></div>').join('');
  }catch(e){if(token===previewToken)$('auto-preview').textContent=e.message||'보관 기준을 다시 확인하세요.';}
 }
 function disableGroupProtection(category){if(category==='skill')$('auto-keep-skills').checked=false;if(['signature','proc'].includes(category))$('auto-keep-effects').checked=false;}
 box.addEventListener('change',e=>{
  if(['auto-option-search','auto-option-category','auto-option-only-selected'].includes(e.target.id)){filterOptions();return;}
  if(e.target.dataset.autoOption&&!e.target.checked)disableGroupProtection(definitions[e.target.dataset.autoOption].category);
  change();
 });
 box.addEventListener('input',e=>{if(e.target.id==='auto-option-search'){filterOptions();return;}if(e.target.dataset.autoValue)change();});
 box.addEventListener('click',e=>{const button=e.target.closest('[data-auto-group-action]');if(!button)return;const category=button.dataset.autoGroupTarget,selected=button.dataset.autoGroupAction==='select';entries.filter(entry=>entry.definition.category===category).forEach(entry=>entry.check.checked=selected);if(!selected)disableGroupProtection(category);change();});
 box.addEventListener('toggle',e=>{if(e.target===box&&box.open){render();preview();}});
 $('auto-preview-button').onclick=preview;
 $('auto-recommended').onclick=()=>{const settings=rules.defaults();settings.enabled=$('auto-enabled').checked;fill(settings);change();preview();};
 $('auto-clear-options').onclick=()=>{entries.forEach(e=>e.check.checked=false);for(const id of ['auto-keep-skills','auto-keep-effects','auto-keep-high-rolls'])$(id).checked=false;change();};
 $('auto-save').onclick=async()=>{if(saving||busy)return;try{const settings=current(),submittedVersion=editVersion;saving=true;buttons();const result=await action('auto-dismantle-settings',settings);if(result){if(editVersion===submittedVersion){dirty=false;signature='';}preview();}}catch(e){toast(e.message);}finally{saving=false;render();}};
 return {render};
})();
