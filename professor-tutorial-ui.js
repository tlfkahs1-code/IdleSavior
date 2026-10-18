/* Server-owned tutorial state; battle presentation remains with the host. */
(function(root){
'use strict';
const doc=root.document;if(!doc?.body)return;
const statuses=new Set(['awaiting_choice','ready','running','result','invalid','completed','exempt']);
const mandatory=new Set(['ready','running','result','invalid']);
let api=null,model=null,revision=-1,epoch=0,pending=false,awaiting=false,feedback='',modalActive=false,returnFocus=null,battleShownRun=null,schoolIntent=null;
const inertNodes=new Map(),seenRunning=new Set();
function h(tag,attributes={},...children){const node=doc.createElement(tag);for(const [key,value]of Object.entries(attributes)){if(value==null)continue;if(key==='className')node.className=value;else if(key==='hidden'||key==='disabled')node[key]=!!value;else node.setAttribute(key,String(value));}for(const child of children.flat())if(child!=null)node.appendChild(child?.nodeType?child:doc.createTextNode(String(child)));return node;}
const title=h('h2',{id:'professor-tutorial-title',tabindex:-1});
const instruction=h('p',{id:'professor-tutorial-instruction'});
const outcome=h('p',{id:'professor-tutorial-outcome'});
const dialogue=h('p',{id:'professor-tutorial-dialogue'});
const button=h('button',{id:'professor-tutorial-action',type:'button'});
const status=h('p',{id:'professor-tutorial-status',role:'status','aria-live':'polite'});
const overlay=h('section',{id:'professor-tutorial',className:'professor-tutorial',hidden:true,role:'dialog','aria-modal':'true','aria-labelledby':'professor-tutorial-title','aria-describedby':'professor-tutorial-instruction'},h('div',{className:'professor-tutorial-panel'},title,instruction,outcome,dialogue,button,status));
const progress=h('aside',{id:'professor-tutorial-progress',className:'professor-tutorial-progress',hidden:true,role:'status','aria-live':'polite',tabindex:-1},h('b',{},'정준권 교수의 첫 모의전'),h('span',{id:'professor-tutorial-phase'}));
doc.body.appendChild(overlay);doc.body.appendChild(progress);
function context(){return api?.getContext?.()||{};}
function required(){return mandatory.has(model?.status)&&model.required===true;}
function busy(){return pending||awaiting||!!api?.isBusy?.();}
function runKey(value=model){return value?.runId==null?null:String(value.runId);}
function identity(value){return [value?.status,value?.heroId,runKey(value)].join('|');}
function observe(data){
 const value=data?.professorTutorial,next=data?.revision;
 if(!Number.isSafeInteger(next)||next<0||next<revision||!value||value.version!==1||!statuses.has(value.status)||typeof value.required!=='boolean'||value.required!==!['exempt','completed'].includes(value.status))return false;
 if(value.status==='result'&&(value.result?.winner!=='professor'||value.result?.loser!=='player'))return false;
 if(next===revision&&['completed','exempt'].includes(model?.status)&&value.required)return false;
 const changed=identity(value)!==identity(model);revision=next;model=JSON.parse(JSON.stringify(value));
 if(changed){epoch++;feedback='';awaiting=false;}
 if(schoolIntent&&(model.heroId!==schoolIntent.heroId||runKey()!==schoolIntent.key||!['result','completed'].includes(model.status)))schoolIntent=null;
 if(model.status==='running'&&runKey())seenRunning.add(runKey());return true;
}
function visualPending(){
 const key=runKey();if(model?.status!=='result'||!key||!seenRunning.has(key))return false;
 const visual=api?.getVisual?.();return !visual||String(visual.runId)!==key||visual.complete!==true;
}
function available(verb){
 const expected={start:'ready',school:'result',restart:'invalid'}[verb],hostRevision=context().revision;
 if(!api||!required()||model.status!==expected||busy()||!Number.isSafeInteger(model.heroId)||model.heroId<1||(verb!=='start'&&!runKey())||verb==='school'&&visualPending()||Number.isSafeInteger(hostRevision)&&hostRevision!==revision)return false;
 const permission={start:'canStart',school:'canSchool',restart:'canRestart'}[verb];return model[permission]===true;
}
function focusable(node){return !!node?.isConnected&&!node.hidden&&!node.disabled&&!node.closest?.('[hidden]')&&!node.closest?.('dialog:not([open])');}
function lock(){for(const dialog of doc.querySelectorAll('dialog[open]'))dialog.close?.();for(const node of doc.body.children){if(node===overlay||node===progress||inertNodes.has(node))continue;inertNodes.set(node,node.inert===true);node.inert=true;}}
function closeModal(restore=true){overlay.hidden=true;if(!modalActive)return;modalActive=false;for(const [node,value]of inertNodes)node.inert=value;inertNodes.clear();const previous=returnFocus;returnFocus=null;if(restore&&focusable(previous))previous.focus?.({preventScroll:true});}
function showBattle(){const key=runKey();if(key&&battleShownRun!==key){battleShownRun=key;api?.showBattle?.();progress.focus({preventScroll:true});}}
function render(){
 if(!api)return;
 if(!required()){progress.hidden=true;closeModal();if(model?.status==='completed'&&schoolIntent&&!pending&&!api.isBusy?.()){schoolIntent=null;api.goSchool?.();}return;}
 if(model.status==='running'||visualPending()){
  closeModal(false);progress.hidden=false;progress.dataset.runId=runKey()||'';
  doc.getElementById('professor-tutorial-phase').textContent=model.status==='result'?'마지막 반격을 확인하고 있어요.':model.systemInstruction||(model.phase>=1?'정준권 교수의 반격을 확인하고 있어요.':'기본 공격을 확인하고 있어요.');
  showBattle();return;
 }
 progress.hidden=true;const entering=!modalActive;if(entering){modalActive=true;returnFocus=doc.activeElement;}overlay.hidden=false;lock();
 const verb={ready:'start',result:'school',invalid:'restart'}[model.status];
 title.textContent=model.status==='ready'?'정준권 교수의 첫 모의전':model.status==='result'?'모의전 종료':'모의전 확인';
 instruction.textContent=model.status==='invalid'?'비정상 전투 결과가 확인되었습니다. 모의전을 다시 시작해 주세요.':model.status==='ready'?'전투는 자동으로 진행됩니다.':'';
 outcome.hidden=model.status!=='result';outcome.textContent=model.status==='result'?'정준권 교수 승리':'';
 dialogue.hidden=model.status!=='result';dialogue.textContent=model.status==='result'?'약해 역시 마탑 사무직들…':'';
 button.dataset.professorTutorialVerb=verb;button.textContent=pending?'기록 저장 중…':{start:'모의전 시작',school:'학교로 이동',restart:'모의전 다시 시작'}[verb];button.disabled=!available(verb);
 const stale=Number.isSafeInteger(context().revision)&&context().revision!==revision;
 status.textContent=feedback||(pending?'모의전 기록을 저장하고 있어요.':awaiting?'모의전 기록을 확인하고 있어요.':api.isBusy?.()?'요청 처리 중입니다. 잠시 후 다시 시도해 주세요.':stale?'모의전 기록을 새로 불러오는 중입니다.':!available(verb)?model.systemInstruction||'':'');
 overlay.setAttribute('aria-busy',String(busy()));if(entering)title.focus({preventScroll:true});
}
async function submit(verb){
 if(!available(verb))return;
 const operationEpoch=epoch,heroId=model.heroId,key=runKey(),args={verb,heroId};if(verb!=='start')args.runId=model.runId;
 if(verb==='school')schoolIntent={heroId,key};pending=true;feedback='';render();
 try{const result=await api.action('professor-tutorial',args);if(!result||result.error)throw Error(result?.error||'모의전 기록을 저장하지 못했어요.');
  if(epoch===operationEpoch&&required()){awaiting=true;feedback='모의전 기록을 확인하고 있어요.';}
 }catch(cause){if(epoch===operationEpoch&&required())feedback=(cause?.message||'모의전 기록을 저장하지 못했어요.')+' 다시 시도해 주세요.';
 }finally{pending=false;render();}
}
button.addEventListener('click',()=>submit(button.dataset.professorTutorialVerb));
doc.addEventListener('keydown',event=>{if(!required())return;if(!modalActive||event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation?.();return;}if(event.key==='Tab'){event.preventDefault();event.stopImmediatePropagation?.();(button.disabled?title:button).focus({preventScroll:true});}},true);
doc.addEventListener('focusin',event=>{if(!required())return;const owner=modalActive?overlay:progress;if(!owner.contains(event.target))(modalActive?title:progress).focus({preventScroll:true});},true);
for(const type of ['click','pointerdown'])doc.addEventListener(type,event=>{if(required()&&(!modalActive||!overlay.contains(event.target))){event.preventDefault();event.stopImmediatePropagation?.();}},true);
root.ProfessorTutorialUI={init(bridge){api=bridge;render();},observe,render,required};
})(typeof globalThis!=='undefined'?globalThis:this);
