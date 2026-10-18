/* One server quote, one atomic action. No item UUID or score is chosen here. */
(function(root){
'use strict';
const doc=root.document;if(!doc)return;
let hooks=null,dialog=null,quote=null,epoch=0,loading=false,applying=false,contextKey='',opener=null;
const buttons=[];
function element(tag,cls,text){const node=doc.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;}
function fingerprint(context){const hero=context.state?.heroes?.find(h=>h.id===context.heroId);return hero?JSON.stringify([context.tab,hero.id,hero.uuid,hero.job,hero.tier,hero.level,hero.gear]):'';}
function number(value){return Number.isFinite(Number(value))?Math.round(Number(value)).toLocaleString('ko-KR'):'—';}
function dismiss(){epoch++;quote=null;loading=false;contextKey='';if(dialog?.open)dialog.close();if(opener?.isConnected)opener.focus();}
function context(){return hooks.getContext();}
function refreshButtons(){for(const button of buttons){button.disabled=loading||applying||hooks.isBusy();button.setAttribute('aria-busy',String(loading||applying));}}
function install(){
 if(dialog)return;
 dialog=element('dialog','auto-equip-dialog');dialog.id='auto-equip-dialog';
 const heading=element('h2',null,'좋은 장비 자동 장착');heading.id='auto-equip-title';dialog.setAttribute('aria-labelledby',heading.id);
 const status=element('p','auto-equip-status');status.id='auto-equip-status';status.setAttribute('role','status');
 const content=element('div','auto-equip-content');content.id='auto-equip-content';
 const note=element('p','auto-equip-note','현재 동료의 전체 전투력을 비교합니다. 잠금·귀속 보관 장비와 다른 동료의 장비는 추천에서 제외합니다.');
 const actions=element('div','dialog-actions');
 const cancel=element('button','quiet','취소');cancel.type='button';cancel.dataset.dialogCancel='true';cancel.addEventListener('click',dismiss);
 const retry=element('button',null,'다시 추천');retry.id='auto-equip-retry';retry.type='button';retry.hidden=true;retry.addEventListener('click',()=>show(opener));
 const commit=element('button','primary','추천 장비 장착');commit.id='auto-equip-commit';commit.type='button';commit.disabled=true;commit.addEventListener('click',apply);
 actions.append(cancel,retry,commit);dialog.append(heading,status,content,note,actions);doc.body.append(dialog);
 dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
 dialog.addEventListener('close',()=>{if(dialog.open)return;epoch++;quote=null;loading=false;contextKey='';refreshButtons();});
 root.DialogChrome?.install();
}
function gearName(item){return item?item.name+(item.enhance>0?' +'+item.enhance:''):'미장착';}
function renderQuote(q){
 const content=doc.getElementById('auto-equip-content');content.replaceChildren();
 const power=element('div','auto-equip-power');
 for(const [label,value] of [['현재 전투력',q.beforePower?.total],['추천 전투력',q.afterPower?.total]]){const part=element('div');part.append(element('small',null,label),element('strong',null,number(value)));power.append(part);}
 content.append(power);
 const gain=(q.afterPower?.total||0)-(q.beforePower?.total||0);content.append(element('p','auto-equip-gain',gain>0?'전투력 +'+number(gain):'현재 장비가 추천 조합보다 좋거나 같습니다.'));
 if(q.changes.length){const list=element('ul','auto-equip-changes');for(const change of q.changes){const row=element('li');row.append(element('b',null,root.LootRules.slots[change.slot]||change.slot),element('span',null,gearName(change.previous)+' → '+gearName(change.incoming)));list.append(row);}content.append(list);}
 content.append(element('p','auto-equip-note',q.limitation||'스킬·속성 피해·방어·저항·회복을 반영한 기준 상황의 추정값입니다. 현재 조합보다 높을 때만 교체합니다.'));
 doc.getElementById('auto-equip-status').textContent=q.heroName+' · '+q.changes.length+'칸 교체 · 골드 소모 없음';
 doc.getElementById('auto-equip-commit').disabled=!q.changes.length;
}
async function show(button){
 if(hooks.isBusy()||loading||applying)return;
 install();opener=button||opener;
 const current=context(),key=fingerprint(current);if(!key)return;
 const token=++epoch;contextKey=key;quote=null;loading=true;
 doc.getElementById('auto-equip-status').textContent='보관 장비와 세트 효과를 비교하는 중…';
 doc.getElementById('auto-equip-content').replaceChildren();doc.getElementById('auto-equip-commit').disabled=true;doc.getElementById('auto-equip-retry').hidden=true;
 if(!dialog.open)dialog.showModal();refreshButtons();
 try{
  const response=await hooks.request('/api/quote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:'auto-equip',heroId:current.heroId})});
  const data=await response.json();if(token!==epoch||!dialog.open)return;
  if(fingerprint(context())!==key){dismiss();return;}
  if(!response.ok)throw Error(data.error||'추천을 불러오지 못했습니다.');
  if(data.mode!=='auto-equip'||data.heroId!==current.heroId||!Array.isArray(data.changes))throw Error('추천 정보를 다시 확인해 주세요.');
  quote=data;renderQuote(data);
 }catch(error){if(token===epoch&&dialog.open){quote=null;doc.getElementById('auto-equip-status').textContent=error.message||'연결을 확인한 뒤 다시 추천해 주세요.';doc.getElementById('auto-equip-retry').hidden=false;}}
 finally{if(token===epoch)loading=false;refreshButtons();}
}
async function apply(){
 if(!quote?.changes.length||loading||applying||hooks.isBusy())return;
 if(contextKey!==fingerprint(context())){dismiss();return;}
 applying=true;const currentQuote=quote;doc.getElementById('auto-equip-commit').disabled=true;doc.getElementById('auto-equip-status').textContent='추천 장비를 함께 장착하는 중…';refreshButtons();
 try{const result=await hooks.action('auto-equip',{quoteId:currentQuote.id});if(result)dismiss();else if(dialog.open){quote=null;doc.getElementById('auto-equip-status').textContent='장착하지 못했습니다. 최신 장비로 다시 추천해 주세요.';doc.getElementById('auto-equip-retry').hidden=false;}}
 catch(error){if(dialog.open){quote=null;doc.getElementById('auto-equip-status').textContent=error.message||'장착하지 못했습니다. 최신 장비로 다시 추천해 주세요.';doc.getElementById('auto-equip-retry').hidden=false;}}
 finally{applying=false;refreshButtons();}
}
function init(value){
 if(hooks)return;hooks=value;
 for(const [id,parent] of [['companion-auto-equip',doc.querySelector('.companion-actions')],['equipment-auto-equip',doc.querySelector('.equipment-profile')]]){
  if(!parent)continue;const button=element('button','auto-equip-button','좋은 장비 자동 장착');button.id=id;button.type='button';button.addEventListener('click',()=>show(button));
  if(id==='equipment-auto-equip'){const slots=parent.querySelector('.slots');if(slots)slots.before(button);else parent.append(button);}else parent.append(button);buttons.push(button);
 }
}
function render(){if(!hooks)return;refreshButtons();if(dialog?.open&&contextKey!==fingerprint(context()))dismiss();}
root.AutoEquipUI={init,render};
})(globalThis);
