/* Shared native-dialog chrome. Dismissal delegates to host-owned cancel/close
   buttons, so pending quotes and inspection state keep their existing cleanup. */
(function(root){
'use strict';
const doc=root.document;
if(!doc)return;
if(root.DialogChrome){root.DialogChrome.install();return;}
const closeIcon='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const routes={
 'item-detail':['item-detail-close','장비 상세 닫기'],
 'item-confirm':['item-confirm-cancel','장비 작업 확인 닫기'],
 'item-art-dialog':['item-art-close','장비 원화 닫기'],
 'fusion-confirm':['fusion-cancel','합성 확인 닫기'],
 'summon-result':['summon-close','소환 결과 닫기'],
 'school-upgrade-dialog':['school-upgrade-cancel','학교 강화 확인 닫기']
};
const screenNames={lobby:'모험',battle:'전투',inventory:'장비',missions:'미션',gacha:'소환',more:'메뉴',companions:'동료',skills:'스킬 수련',school:'학교',regions:'지역 탐험',journey:'특별 던전 · 설정',craft:'신화 제작',fusion:'합성',classes:'직업 도감',saints:'성녀 도감',loot:'파밍 기록'};
const enhanced=new WeakSet();
let serial=0;
function uniqueId(base){let id=base;while(doc.getElementById(id))id=base+'-'+(++serial);return id;}
function closeButton(dialog){
 const route=routes[dialog.id];
 if(route){const button=doc.getElementById(route[0]);return button&&dialog.contains(button)?button:null;}
 // Unknown dialogs can opt into a safe cancel control. Never infer a primary
 // action as dismissal: it may spend resources or permanently alter a save.
 return dialog.querySelector('[data-dialog-cancel], button.quiet');
}
function enhance(dialog){
 if(enhanced.has(dialog))return;
 enhanced.add(dialog);
 if(dialog.id==='fantasy-menu')return; // Already has its own top X and focus owner.
 dialog.classList.add('managed-dialog');
 if(!dialog.id)dialog.id=uniqueId(dialog.classList.contains('grade-art-dialog')?'grade-art-dialog':'native-dialog');
 const heading=dialog.querySelector('h2');
 if(heading&&!dialog.hasAttribute('aria-label')&&!dialog.hasAttribute('aria-labelledby')){
  if(!heading.id)heading.id=uniqueId(dialog.id+'-heading');
  dialog.setAttribute('aria-labelledby',heading.id);
 }
 const bar=doc.createElement('div');bar.className='dialog-chrome-bar';
 const button=doc.createElement('button');button.id=uniqueId(dialog.id+'-dismiss');button.className='dialog-dismiss';button.type='button';
 const label=routes[dialog.id]?.[1]||(dialog.classList.contains('grade-art-dialog')?'장비 도감 원화 닫기':'창 닫기');
 button.setAttribute('aria-label',label);button.title=label;button.innerHTML=closeIcon;
 bar.append(button);dialog.prepend(bar);
 function dismiss(){
  const host=closeButton(dialog);
  if(host&&!host.disabled)host.click();
  else if(!host)dialog.close();
 }
 button.addEventListener('click',dismiss);
 dialog.addEventListener('cancel',event=>{
  if(event.defaultPrevented)return;
  const host=closeButton(dialog);
  // A disabled host cancel means its async operation still owns the dialog.
  // Prevent the browser's default Escape dismissal even while it is disabled.
  if(host){event.preventDefault();if(!host.disabled)host.click();}
 });
 // Native showModal/close retains normal focus restoration. Only fill the
 // fallback when native close has left focus on the body/closed dialog.
 let opener=null;
 dialog.addEventListener('beforetoggle',event=>{
  if(event.newState==='open'&&!dialog.contains(doc.activeElement))opener=doc.activeElement;
 });
 dialog.addEventListener('close',()=>{
  if(!opener?.isConnected||doc.querySelector('dialog[open]'))return;
  if(doc.activeElement===doc.body||doc.activeElement===dialog||dialog.contains(doc.activeElement))opener.focus();
  opener=null;
 });
}
function installScreenClose(){
 const frame=doc.querySelector('.game-window'),bar=frame?.querySelector('.game-screen-bar');
 if(!bar)return;
 let button=doc.getElementById('game-screen-close');
 if(button?.dataset.closeOwner==='game-window')return;
 if(!button){
  button=doc.createElement('button');button.id='game-screen-close';button.className='game-screen-close';button.type='button';button.dataset.tab='lobby';button.innerHTML=closeIcon;bar.append(button);
 }
 const update=()=>{
  const screen=frame.dataset.screen,label=(screenNames[screen]||'화면')+' 닫기';
  button.setAttribute('aria-label',label);button.title=label;button.hidden=screen==='lobby'||screen==='battle';
 };
 update();
 if(!frame.dataset.dialogScreenChrome&&root.MutationObserver){
  frame.dataset.dialogScreenChrome='true';
  new root.MutationObserver(update).observe(frame,{attributes:true,attributeFilter:['data-screen']});
 }
}
function install(){doc.querySelectorAll('dialog').forEach(enhance);installScreenClose();}
root.DialogChrome={install};
install();
// Existing dialogs are installed once; observe only newly appended body nodes,
// not inventory list replacements, animation frames or unrelated state edits.
if(root.MutationObserver&&doc.body)new root.MutationObserver(records=>{
 for(const record of records)for(const node of record.addedNodes){
  if(node.nodeType!==1)continue;
  if(node.matches('dialog'))enhance(node);
  else node.querySelectorAll('dialog').forEach(enhance);
 }
}).observe(doc.body,{childList:true});
})(globalThis);
