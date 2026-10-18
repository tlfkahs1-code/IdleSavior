/* The server alone requires, records and confirms the first companion choice. */
(function(root){
'use strict';
const doc=root.document;if(!doc?.body)return;
const allowed=new Set(['warrior','priest','knight']);
let api=null,model=null,revision=-1,active=false,epoch=0,pending=false,awaiting=false,submittedJob='',feedback='',returnFocus=null,choiceStamp='';
const blocked=new Map();
function h(tag,attributes={},...children){
 const element=doc.createElement(tag);
 for(const [key,value] of Object.entries(attributes)){if(value===null||value===undefined)continue;if(key==='className')element.className=value;else if(key==='hidden'||key==='disabled')element[key]=!!value;else element.setAttribute(key,String(value));}
 for(const child of children.flat()){if(child!==null&&child!==undefined)element.appendChild(child?.nodeType?child:doc.createTextNode(String(child)));}return element;
}
const heading=h('h2',{id:'starter-selection-title',tabindex:-1},'첫 직업 선택');
const choices=h('div',{id:'starter-selection-choices',className:'starter-selection-choices'});
const status=h('p',{id:'starter-selection-status',role:'status','aria-live':'polite'});
const help=h('p',{id:'starter-selection-help'},'시작할 직업을 하나 선택하세요.');
const overlay=h('section',{id:'starter-selection',className:'starter-selection',hidden:true,role:'dialog','aria-modal':'true','aria-labelledby':'starter-selection-title','aria-describedby':'starter-selection-help'},h('div',{className:'starter-selection-panel'},heading,help,choices,status));
doc.body.appendChild(overlay);
function context(){return api?.getContext?.()||{};}
function required(){return ['pending','blocked'].includes(model?.status)&&model.required===true;}
function registeredChoices(){
 if(model?.status==='blocked')return [];
 const seen=new Set();return (model?.choices||[]).filter(value=>value&&allowed.has(value.job)&&!seen.has(value.job)&&root.GameData?.jobs?.[value.job]?.acquisition==='mission'&&typeof value.name==='string'&&value.name.trim()&&typeof value.role==='string'&&(seen.add(value.job),true));
}
function busy(){return pending||awaiting||!!api?.isBusy?.();}
function available(job){const hostRevision=context().revision;return !!api&&required()&&model.canSelect===true&&!busy()&&registeredChoices().length===allowed.size&&registeredChoices().some(choice=>choice.job===job)&&(!Number.isSafeInteger(hostRevision)||hostRevision===revision);}
function focusable(node){return !!node?.isConnected&&!node.hidden&&!node.disabled&&!node.inert&&!node.closest?.('[hidden]')&&!node.closest?.('dialog:not([open])');}
function lock(){
 // This section avoids the common native-dialog chrome's dismiss button.
 for(const dialog of doc.querySelectorAll('dialog[open]'))dialog.close?.();
 for(const sibling of doc.body.children){if(sibling===overlay||blocked.has(sibling))continue;blocked.set(sibling,sibling.inert===true);sibling.inert=true;}
}
function unlock(){for(const [node,value] of blocked)node.inert=value;blocked.clear();}
function observe(data){
 const incoming=data?.starterSelection,next=data?.revision;
 if(!Number.isSafeInteger(next)||next<0||next<revision||!incoming||!['pending','blocked','selected','legacy'].includes(incoming.status)||typeof incoming.required!=='boolean'||typeof incoming.canSelect!=='boolean'||!Array.isArray(incoming.choices))return false;
 if(incoming.status==='blocked'?!Number.isSafeInteger(incoming.version)||incoming.version<1:incoming.version!==1)return false;
 if(incoming.status==='pending'&&(incoming.required!==true||incoming.selectedJob!==null))return false;
 if(incoming.status==='blocked'&&(incoming.required!==true||incoming.canSelect!==false))return false;
 if(!['pending','blocked'].includes(incoming.status)&&incoming.required!==false)return false;
 if(incoming.status==='selected'&&(!allowed.has(incoming.selectedJob)||!root.GameData?.jobs?.[incoming.selectedJob]))return false;
 if(next===revision&&['selected','legacy'].includes(model?.status)&&incoming.status==='pending')return false;
 const changed=incoming.status!==model?.status;revision=next;model={...incoming,choices:incoming.choices.filter(value=>value&&typeof value==='object').map(value=>({...value}))};
 if(changed){feedback='';awaiting=false;}return true;
}
async function submit(job){
 if(!available(job))return;
 const operationEpoch=epoch;pending=true;submittedJob=job;feedback='';render();
 try{
  const result=await api.action('starter-select',{job});if(!result||result.error)throw Error(result?.error||'직업 선택을 저장하지 못했어요.');
  if(model?.status==='pending'&&active&&epoch===operationEpoch){awaiting=true;feedback='선택 결과를 확인하고 있어요.';}
 }catch(cause){if(model?.status==='pending'&&active&&epoch===operationEpoch)feedback=(cause?.message||'직업 선택을 저장하지 못했어요.')+' 다시 선택해 주세요.';
 }finally{pending=false;submittedJob='';render();}
}
function render(){
 if(!api)return;
 if(!required()){
  overlay.hidden=true;if(active){active=false;epoch++;unlock();const previous=returnFocus;returnFocus=null;if(focusable(previous))previous.focus?.({preventScroll:true});else if(overlay.contains(doc.activeElement))doc.querySelector('.game-menu')?.focus?.({preventScroll:true});}return;
 }
 const entering=!active;if(entering){active=true;epoch++;returnFocus=doc.activeElement;}
 overlay.hidden=false;lock();
 heading.textContent=model.status==='blocked'?'시작 기록 확인':'첫 직업 선택';help.textContent=model.status==='blocked'?'시작 직업 기록을 확인해 주세요.':'시작할 직업을 하나 선택하세요.';
 const values=registeredChoices(),key=JSON.stringify(values);
 if(key!==choiceStamp){
  const focused=overlay.contains(doc.activeElement)?doc.activeElement?.dataset?.starterSelect:null;choiceStamp=key;
  choices.replaceChildren(...values.map(value=>{
   const button=h('button',{id:'starter-select-'+value.job,type:'button','data-starter-select':value.job,disabled:!available(value.job)},value.name+' 선택');button.addEventListener('click',()=>submit(value.job));
   return h('article',{className:'starter-selection-choice','data-starter-choice':value.job},h('h3',{},value.name),h('p',{className:'starter-selection-role'},value.role),typeof value.description==='string'&&value.description.trim()&&value.description.trim()!==value.role.trim()?h('p',{className:'starter-selection-description'},value.description):null,button);
  }));
  if(focused&&!entering){const target=choices.querySelector('[data-starter-select="'+focused+'"]');if(focusable(target))target.focus({preventScroll:true});else heading.focus({preventScroll:true});}
 }
 for(const button of choices.querySelectorAll('[data-starter-select]')){button.disabled=!available(button.dataset.starterSelect);const value=values.find(choice=>choice.job===button.dataset.starterSelect);button.textContent=pending&&submittedJob===button.dataset.starterSelect?'선택 저장 중…':value.name+' 선택';}
 const stale=Number.isSafeInteger(context().revision)&&context().revision!==revision;
 status.textContent=model.status==='blocked'?model.reason||'시작 직업 기록을 확인해 주세요.':feedback||(pending?'직업 선택을 저장하고 있어요.':awaiting?'선택 결과를 확인하고 있어요.':api.isBusy?.()?'요청 처리 중입니다. 잠시 후 다시 선택해 주세요.':stale?'직업 선택 기록을 새로 불러오는 중입니다.':model.reason||(values.length!==allowed.size?'직업 목록을 불러오고 있어요.':''));
 overlay.setAttribute('aria-busy',String(busy()));
 if(entering)heading.focus({preventScroll:true});
}
doc.addEventListener('keydown',event=>{
 if(!required()||!active)return;
 if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation?.();return;}
 if(event.key!=='Tab')return;
 const buttons=[...choices.querySelectorAll('[data-starter-select]')].filter(button=>!button.disabled),index=buttons.indexOf(doc.activeElement);event.preventDefault();event.stopImmediatePropagation?.();
 if(!buttons.length){heading.focus({preventScroll:true});return;}
 const next=index<0?(event.shiftKey?buttons.at(-1):buttons[0]):buttons[(index+(event.shiftKey?-1:1)+buttons.length)%buttons.length];next.focus({preventScroll:true});
},true);
doc.addEventListener('focusin',event=>{if(required()&&active&&!overlay.contains(event.target))heading.focus({preventScroll:true});},true);
for(const type of ['click','pointerdown'])doc.addEventListener(type,event=>{if(required()&&active&&!overlay.contains(event.target)){event.preventDefault();event.stopImmediatePropagation?.();}},true);
root.StarterSelectionUI={init(bridge){api=bridge;render();},observe,render,required};
})(typeof globalThis!=='undefined'?globalThis:this);
