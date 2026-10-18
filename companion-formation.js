/* Tap-to-select party composition with an explicit server-confirmed save. */
(function(root){
'use strict';
const maxParty=root.GameData?.maxParty||root.IdleEngine?.maxParty||5;
function plan(party,owned,source,target){
 if(!Array.isArray(party)||!Array.isArray(owned)||!Number.isInteger(source)||source<1||!owned.includes(source))throw Error('보유한 동료를 선택하세요.');
 if(party.length<1||party.length>maxParty||new Set(party).size!==party.length||party.some(id=>!Number.isInteger(id)||id<1||!owned.includes(id)))throw Error('최신 출전 편성을 확인하세요.');
 const next=[...party],from=next.indexOf(source);
 if(Number.isInteger(target?.slot)&&target.slot>=0&&target.slot<maxParty){
  const to=target.slot;
  if(to<next.length){if(from>=0)[next[from],next[to]]=[next[to],next[from]];else next[to]=source;}
  else if(from>=0){next.splice(from,1);next.push(source);}
  else{if(next.length>=maxParty)throw Error('최대 '+maxParty+'명까지 출전할 수 있습니다.');next.push(source);}
 }else if(Number.isInteger(target?.benchId)){
  if(!owned.includes(target.benchId)||next.includes(target.benchId))throw Error('대기 중인 동료를 선택하세요.');
  if(from<0)return null;
  next[from]=target.benchId;
 }else if(target?.bench){
  if(from<0)return null;
  if(next.length===1)throw Error('최소 1명은 출전해야 합니다.');
  next.splice(from,1);
 }else return null;
 return next.every((id,i)=>id===party[i])&&next.length===party.length?null:next;
}

let page,bench,roster,grid,status,hint,partyCount,benchCount,saveButton,cancelButton,confirmDialog,confirmText,confirmCancel,confirmButton;
let snapshot=null,baseParty=null,draftParty=null,stamp='',pending=false,selectedSlot=null;
const slots=[];
const doc=root.document;
const sameParty=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((id,index)=>id===b[index]);
function announce(text){if(status)status.textContent=text;}
function locked(){return snapshot?.map==='damageboss'&&!snapshot.damageBoss?.complete;}
function isBusy(){return pending||(typeof busy!=='undefined'&&busy);}
function equalToBase(){return sameParty(draftParty,baseParty);}
function name(id){const hero=snapshot?.heroes?.find(entry=>entry.id===id);return hero?root.IdleEngine.title(hero):'동료';}
function heroCard(target){return target?.closest?.('.hero-card[data-hero]');}
function showDialog(){
 if(!snapshot||isBusy()||locked())return;
 if(!sameParty(snapshot.party,baseParty)){reconcile();announce('서버 편성이 바뀌었습니다. 최신 편성에서 다시 선택하세요.');paint();return;}
 if(equalToBase()){announce('저장할 변경 사항이 없습니다.');return;}
 confirmText.textContent=changeSummary();
 if(typeof confirmDialog.showModal==='function')confirmDialog.showModal();else confirmDialog.setAttribute('open','');
 confirmButton?.focus?.({preventScroll:true});
}
function closeDialog(){if(typeof confirmDialog.close==='function')confirmDialog.close();else confirmDialog.removeAttribute('open');}
function changeSummary(){
 const changed=[];
 for(let index=0;index<Math.max(baseParty?.length||0,draftParty?.length||0);index++){
  const before=baseParty?.[index],after=draftParty?.[index];
  if(before!==after)changed.push((index+1)+'번 · '+(before?name(before):'빈 자리')+' → '+(after?name(after):'대기'));
 }
 return changed.length<=2?changed.join('  /  '):'총 '+changed.length+'개 자리의 편성을 변경합니다.';
}
function reconcile(){
 if(!snapshot)return;
 const latest=Array.isArray(snapshot.party)?[...snapshot.party]:[];
 if(!baseParty){baseParty=latest;draftParty=[...latest];return;}
 if(pending)return;
 if(!sameParty(latest,baseParty)){
  baseParty=latest;draftParty=[...latest];selectedSlot=null;
  announce('다른 화면에서 편성이 바뀌어 최신 상태로 갱신했습니다.');
  return;
 }
 const owned=new Set(snapshot.heroes?.map(hero=>hero.id)||[]);
 if(draftParty?.some(id=>!owned.has(id))){draftParty=[...latest];selectedSlot=null;announce('보유 동료가 바뀌어 편성 선택을 초기화했습니다.');}
 if(selectedSlot!==null&&selectedSlot>=latest.length&&selectedSlot>=maxParty)selectedSlot=null;
}
function collectCards(){
 const cards=new Map();
 for(const card of grid?.querySelectorAll('.hero-card[data-hero]')||[])cards.set(Number(card.dataset.hero),card);
 for(const card of roster?.querySelectorAll('.hero-card[data-hero]')||[])cards.set(Number(card.dataset.hero),card);
 return cards;
}
function slotNumber(index){return root.RPGUI.h('span',{className:'formation-slot-number','aria-hidden':'true'},String(index+1));}
function emptySlot(index){return root.RPGUI.h('button',{type:'button',className:'formation-empty','data-empty-slot':index,'aria-label':(index+1)+'번 빈 출전 자리'},root.RPGUI.h('span',{'aria-hidden':'true'},'＋'));}
function paint(){
 if(!page||!snapshot||!draftParty)return;
 const cards=collectCards();
 const owned=snapshot.heroes||[];
 roster.replaceChildren();
 for(let index=0;index<maxParty;index++){
  const slot=slots[index],heroId=draftParty[index],card=heroId?cards.get(heroId):null;
  slot.classList.toggle('is-selected',selectedSlot===index);
  slot.classList.toggle('is-empty',!heroId);
  slot.setAttribute('aria-label',(index+1)+'번 '+(index<2?'앞줄':'뒷줄')+' 자리'+(heroId?' · '+name(heroId):' · 비어 있음'));
  if(card){
   card.type='button';card.draggable=false;card.dataset.partySlot=String(index);
   card.setAttribute('aria-pressed',String(selectedSlot===index));
   card.setAttribute('aria-label',(index+1)+'번 자리 · '+name(heroId)+(selectedSlot===index?' · 선택됨':' · 선택'));
   card.removeAttribute('aria-disabled');
   slot.replaceChildren(slotNumber(index),card);
  }else slot.replaceChildren(slotNumber(index),emptySlot(index));
 }
 for(const hero of owned){
  if(draftParty.includes(hero.id))continue;
  const card=cards.get(hero.id);if(!card)continue;
  card.type='button';card.draggable=false;delete card.dataset.partySlot;
  card.setAttribute('aria-pressed','false');
  card.setAttribute('aria-label',root.IdleEngine.title(hero)+' · 대기 동료 · 선택하여 교체');
  roster.append(card);
 }
 if(partyCount)partyCount.textContent=draftParty.length+' / '+maxParty;
 if(benchCount)benchCount.textContent=(owned.length-draftParty.length)+'명';
 updateControls();
}
function updateControls(){
 if(!page)return;
 const disabled=pending||locked();
 for(const card of page.querySelectorAll('.hero-card[data-hero], .formation-empty'))card.disabled=disabled;
 if(saveButton)saveButton.disabled=disabled||equalToBase();
 if(cancelButton)cancelButton.disabled=pending||equalToBase();
 if(confirmButton)confirmButton.disabled=pending;
 if(confirmCancel)confirmCancel.disabled=pending;
 if(hint)hint.textContent=locked()?'보스 도전 중에는 편성을 바꿀 수 없습니다.':'출전 자리를 누르고 교체할 동료를 고르세요. 저장을 눌러야 적용됩니다.';
 page.classList.toggle('formation-saving',pending);
 page.setAttribute('aria-busy',String(pending));
}
function applyDraft(next,selected,message){
 if(!next)return;
 draftParty=[...next];selectedSlot=selected;
 paint();
 announce(message);
}
function chooseSlot(index){
 if(!snapshot||isBusy())return;
 if(locked()){announce('보스 도전 중에는 편성을 바꿀 수 없습니다.');return;}
 if(!Number.isInteger(index)||index<0||index>=maxParty)return;
 if(selectedSlot===null||selectedSlot===index){
  selectedSlot=selectedSlot===index?null:index;paint();
  announce(selectedSlot===null?'선택을 해제했습니다.':(index+1)+'번 자리를 선택했습니다. 보유 동료를 누르면 교체됩니다.');
  return;
 }
 const source=draftParty[selectedSlot],to=index;
 if(!source){selectedSlot=index;paint();announce((index+1)+'번 자리를 선택했습니다.');return;}
 try{
  const next=plan(draftParty,snapshot.heroes.map(hero=>hero.id),source,{slot:to});
  if(next)applyDraft(next,to,(selectedSlot+1)+'번과 '+(to+1)+'번 자리 순서를 바꿨습니다.');
  else{selectedSlot=to;paint();}
 }catch(error){announce(error.message);}
}
function chooseCandidate(id){
 if(!snapshot||isBusy())return;
 if(locked()){announce('보스 도전 중에는 편성을 바꿀 수 없습니다.');return;}
 if(selectedSlot===null){announce('먼저 바꿀 출전 자리를 선택하세요.');return;}
 try{
  const next=plan(draftParty,snapshot.heroes.map(hero=>hero.id),id,{slot:selectedSlot});
  if(next)applyDraft(next,selectedSlot,(selectedSlot+1)+'번 자리에 '+name(id)+'을(를) 선택했습니다.');
 }catch(error){announce(error.message);}
}
function cancelDraft(){
 if(pending||!baseParty)return;
 draftParty=[...baseParty];selectedSlot=null;paint();announce('편성 변경을 취소했습니다.');
}
async function saveDraft(){
 if(!snapshot||pending||locked()||equalToBase())return;
 if(!sameParty(snapshot.party,baseParty)){closeDialog();reconcile();paint();announce('서버 편성이 바뀌었습니다. 최신 편성에서 다시 선택하세요.');return;}
 const submitted=[...draftParty],expected=[...baseParty];
 pending=true;updateControls();announce('편성을 저장하는 중…');
 try{
  const result=await root.action('party-formation',{party:submitted,expectedParty:expected});
  const authoritative=result?.state?.party;
  if(!result||result.error||!sameParty(authoritative,submitted)){
   if(Array.isArray(snapshot?.party)&&!sameParty(snapshot.party,expected))reconcile();
   announce(result?.error||'저장하지 못했습니다. 현재 편성은 유지했습니다. 다시 시도할 수 있어요.');
   return;
  }
  baseParty=[...authoritative];draftParty=[...authoritative];selectedSlot=null;
  announce('파티 편성을 저장했습니다.');
 }catch(error){
  announce(error?.message||'저장하지 못했습니다. 현재 편성은 유지했습니다. 다시 시도할 수 있어요.');
 }finally{
  pending=false;closeDialog();reconcile();paint();
  saveButton?.focus?.({preventScroll:true});
 }
}
function render(state,artStamp=''){
 if(!page||!state)return;
 snapshot=state;
 const nextStamp=JSON.stringify([artStamp,state.party,state.heroes.map(hero=>[hero.id,hero.job,hero.level,hero.tier])]);
 reconcile();
 if(nextStamp!==stamp){stamp=nextStamp;paint();}
 else updateControls();
}
function init(host,rosterSection){
 if(page||!doc||!host||!rosterSection)return;
 page=host;bench=rosterSection;roster=doc.getElementById('roster');const h=root.RPGUI.h;
 partyCount=doc.getElementById('party-count');
 hint=h('p',{id:'companion-formation-hint',className:'formation-hint'});
 status=h('p',{id:'companion-formation-status',className:'formation-status',role:'status','aria-live':'polite','aria-atomic':'true'});
 grid=h('div',{className:'formation-slots','aria-label':'앞줄 2명, 뒷줄 3명 출전 자리'});
 for(let index=0;index<maxParty;index++){const slot=h('div',{className:'formation-slot','data-formation-slot':index},slotNumber(index),emptySlot(index));slots.push(slot);grid.append(slot);}
 const heading=h('div',{className:'formation-heading'},h('h3',{},'출전 파티 ',partyCount),h('span',{className:'formation-capacity'},'앞 2 · 뒤 3'));
 const formation=h('section',{className:'companion-formation','aria-label':'파티 편성'},heading,hint,grid,status);bench.before(formation);
 benchCount=h('span',{className:'formation-bench-count'});
 bench.querySelector('h2')?.replaceChildren(doc.createTextNode('보유 동료 '),benchCount);
 bench.classList.add('companion-roster');
 const footer=h('div',{className:'formation-actions'},
  h('button',{type:'button',className:'formation-cancel'},'취소'),
  h('button',{type:'button',className:'formation-save'},'변경 저장'));
 bench.append(footer);
 saveButton=footer.querySelector('.formation-save');cancelButton=footer.querySelector('.formation-cancel');
 confirmText=h('p',{className:'formation-confirm-summary'});
 confirmCancel=h('button',{type:'button',className:'formation-confirm-cancel'},'취소');
 confirmButton=h('button',{type:'button',className:'formation-confirm-commit primary'},'확인');
 confirmDialog=h('dialog',{id:'party-formation-confirm','aria-labelledby':'party-formation-confirm-title'},
  h('section',{className:'formation-confirm-card'},
   h('span',{className:'formation-confirm-icon','aria-hidden':'true'},'✦'),
   h('h2',{id:'party-formation-confirm-title'},'파티 편성을 저장하시겠습니까?'),
   confirmText,
   h('div',{className:'formation-confirm-actions'},confirmCancel,confirmButton)));
 doc.body.append(confirmDialog);
 saveButton.addEventListener('click',showDialog);
 cancelButton.addEventListener('click',cancelDraft);
 confirmCancel.addEventListener('click',closeDialog);
 confirmButton.addEventListener('click',saveDraft);
 confirmDialog.addEventListener('click',event=>{if(event.target===confirmDialog)closeDialog();});
 page.addEventListener('click',event=>{
  const insidePanel=!!page.closest('#battle-side-panel');
  if(!insidePanel)return;
  const slot=event.target?.closest?.('[data-formation-slot]');
  if(slot&&grid.contains(slot)){
   event.preventDefault();event.stopPropagation();chooseSlot(Number(slot.dataset.formationSlot));return;
  }
  const empty=event.target?.closest?.('[data-empty-slot]');
  if(empty&&grid.contains(empty)){
   event.preventDefault();event.stopPropagation();chooseSlot(Number(empty.dataset.emptySlot));return;
  }
  const card=heroCard(event.target);
  if(card&&roster.contains(card)){
   event.preventDefault();event.stopPropagation();chooseCandidate(Number(card.dataset.hero));
  }
 });
 updateControls();
}
const api={init,render,plan,maxParty};root.CompanionFormation=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
