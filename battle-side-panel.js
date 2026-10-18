/* Battle management borrows the existing page, then returns that exact node. */
(function(root){
'use strict';
const doc=root.document,U=root.RPGUI,frame=doc?.querySelector('.game-window');
if(!doc||!U||!frame)return;
const h=U.h,labels={companions:'파티 편성',skills:'스킬 수련',inventory:'장비 관리',more:'메뉴'};
let current=null,borrowed=null,opener=null,focusPending=false,returnPending=false,section='skills';
const title=h('h2',{id:'battle-side-panel-title',tabindex:-1},'전투 설정');
const crest=h('span',{className:'battle-settings-crest','aria-hidden':'true'});crest.innerHTML=root.PremiumIcons?.svg('settings')||'';
const close=h('button',{id:'battle-side-panel-close',type:'button','aria-label':'전투 관리창 닫기'},'×');
const sectionButtons={};
const sections=h('div',{className:'battle-settings-tabs',role:'tablist','aria-label':'전투 설정 메뉴'},...Object.entries({companions:'편성',stats:'스탯',skills:'스킬'}).map(([key,label])=>sectionButtons[key]=h('button',{type:'button',role:'tab','data-battle-settings':key,'aria-selected':'false','aria-controls':'battle-side-panel-content'},label)));
const content=h('div',{id:'battle-side-panel-content',className:'battle-side-panel-content'});
const panel=h('aside',{id:'battle-side-panel',className:'battle-side-panel',role:'region',hidden:true,'aria-labelledby':title.id},h('header',{className:'battle-side-panel-header'},crest,title,close),sections,content);
frame.append(panel);
function syncSections(){
 for(const [key,button]of Object.entries(sectionButtons))button.setAttribute('aria-selected',String(isOpen()&&key===section));
 for(const button of doc.querySelectorAll('[data-battle-manage]')){const active=isOpen()&&button.dataset.battleManage===section;button.setAttribute('aria-expanded',String(active));button.setAttribute('aria-pressed',String(active));}
 panel.setAttribute('data-settings-section',section);
}
function isOpen(){return current!==null;}
function isBattleVisible(tab){return isOpen()&&tab===current;}
function canOpen(tab,from){return Object.hasOwn(labels,tab)&&(from==='battle'||isOpen())&&!!doc.getElementById(tab+'-view');}
function restore(){
 if(!borrowed)return;
 const {view,marker,parent,scrollTop}=borrowed;view.hidden=true;
 if(marker.parentNode){marker.parentNode.insertBefore(view,marker);marker.remove();}
 else parent.append(view);
 view.scrollTop=scrollTop;borrowed=null;
}
function navigate(tab,from){
 if(!canOpen(tab,from)){
  if(isOpen()){restore();current=null;panel.hidden=true;frame.removeAttribute('data-battle-panel');returnPending=tab==='battle';focusPending=false;syncSections();}
  return false;
 }
 if(!isOpen())opener=doc.activeElement;
 if(current!==tab){
  restore();const view=doc.getElementById(tab+'-view'),parent=view.parentNode,marker=doc.createComment('battle-panel-'+tab);
  parent.insertBefore(marker,view);borrowed={view,parent,marker,scrollTop:view.scrollTop||0};content.append(view);view.hidden=false;view.scrollTop=0;content.scrollTop=0;
 }
 current=tab;section=tab==='skills'?(section==='stats'?'stats':'skills'):tab;returnPending=false;focusPending=true;panel.hidden=false;frame.setAttribute('data-battle-panel',tab);title.textContent=Object.hasOwn(sectionButtons,section)?'전투 설정':labels[tab];syncSections();
 return true;
}
function openSection(next,{toggle=false}={}){
 if(!Object.hasOwn(sectionButtons,next))return false;
 if(toggle&&isOpen()&&section===next){root.switchTab?.('battle');return true;}
 section=next;root.switchTab?.(next==='companions'?'companions':'skills');
 if(current==='skills')root.SkillTreeUI?.setView?.(next==='stats'?'stats':'skills');
 section=next;syncSections();return isOpen();
}
function focusable(node){return !!node?.isConnected&&!node.disabled&&!node.closest?.('[hidden]')&&!node.closest?.('dialog:not([open])');}
function sync(tab){
 if(!isOpen()||tab!==current)return;
 borrowed.view.hidden=false;const battle=doc.getElementById('battle-view');if(battle)battle.hidden=false;
 const stats=tab==='skills'&&doc.getElementById('skill-stats-pane');if(stats){const actual=stats.hidden?'skills':'stats';if(section!==actual){section=actual;syncSections();}}
}
function afterNavigate(tab){
 sync(tab);
 if(isOpen()&&tab===current&&focusPending){focusPending=false;title.focus({preventScroll:true});}
 else if(returnPending&&tab==='battle'){
  returnPending=false;const target=focusable(opener)?opener:frame.querySelector('.adventure-navigation [data-tab="battle"]');
  if(!doc.querySelector('dialog[open]'))target?.focus({preventScroll:true});opener=null;
 }
}
close.addEventListener('click',()=>root.switchTab?.('battle'));
for(const [key,button]of Object.entries(sectionButtons))button.addEventListener('click',()=>openSection(key));
doc.addEventListener('click',event=>{const trigger=event.target.closest('[data-battle-manage]');if(trigger&&frame.dataset.screen==='battle'){event.preventDefault();openSection(trigger.dataset.battleManage,{toggle:true});}});
doc.addEventListener('keydown',event=>{if(event.key!=='Escape'||event.defaultPrevented||!isOpen()||doc.querySelector('dialog[open]'))return;event.preventDefault();root.switchTab?.('battle');});
root.BattleSidePanel={canOpen,navigate,sync,afterNavigate,isOpen,isBattleVisible,openSection,get current(){return current;},get section(){return section;}};
})(typeof globalThis!=='undefined'?globalThis:this);
