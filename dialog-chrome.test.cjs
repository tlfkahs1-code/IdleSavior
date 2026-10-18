'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let doc;
class Element {
 constructor(tag='div'){this.tagName=tag.toUpperCase();this.nodeType=1;this.children=[];this.dataset={};this.attributes={};this.listeners={};this.open=false;this.hidden=false;this.disabled=false;this.isConnected=true;this.classes=new Set();this.textContent='';}
 get className(){return [...this.classes].join(' ');}set className(value){this.classes=new Set(value.split(/\s+/).filter(Boolean));}
 get classList(){return {add:(...values)=>values.forEach(value=>this.classes.add(value)),contains:value=>this.classes.has(value)};}
 append(...nodes){for(const node of nodes){node.parentElement=this;this.children.push(node);}}
 prepend(...nodes){for(const node of nodes)node.parentElement=this;this.children.unshift(...nodes);}
 setAttribute(name,value){this.attributes[name]=String(value);if(name==='id')this.id=String(value);}
 hasAttribute(name){return Object.hasOwn(this.attributes,name);}
 contains(node){return node===this||this.children.some(child=>child.contains(node));}
 matches(selector){return selector.split(',').some(part=>{const value=part.trim();if(value==='dialog[open]')return this.tagName==='DIALOG'&&this.open;if(value==='[data-dialog-cancel]')return this.hasAttribute('data-dialog-cancel');const match=value.match(/^(\w+)?(?:\.([\w-]+))?$/);return !!match&&(!match[1]||this.tagName===match[1].toUpperCase())&&(!match[2]||this.classes.has(match[2]));});}
 querySelectorAll(selector){return this.children.flatMap(child=>[...(child.matches(selector)?[child]:[]),...child.querySelectorAll(selector)]);}
 querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
 addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);}
 emit(name,event={}){event.defaultPrevented??=false;event.preventDefault=()=>event.defaultPrevented=true;for(const fn of this.listeners[name]||[])fn(event);return event;}
 click(){if(this.disabled)return;this.emit('click');this.onclick?.();}
 focus(){doc.activeElement=this;}
 showModal(){this.emit('beforetoggle',{newState:'open'});this.open=true;this.querySelector('button')?.focus();}
 close(){if(!this.open)return;this.open=false;doc.activeElement=doc.body;this.emit('close');}
 escape(){const event=this.emit('cancel');if(!event.defaultPrevented)this.close();return event;}
}
const body=new Element('body'),observers=[];
doc={body,activeElement:body,createElement:tag=>new Element(tag),getElementById(id){return [body,...body.querySelectorAll('')].find(node=>node.id===id)||null;},querySelector:selector=>body.querySelector(selector),querySelectorAll:selector=>body.querySelectorAll(selector)};
// Traversal without a selector is used only for the document's live ID index.
const queryAll=Element.prototype.querySelectorAll;
Element.prototype.querySelectorAll=function(selector){return selector?queryAll.call(this,selector):this.children.flatMap(child=>[child,...child.querySelectorAll('')]);};
const frame=new Element('main');frame.className='game-window';frame.dataset.screen='inventory';const bar=new Element('div');bar.className='game-screen-bar';frame.append(bar);body.append(frame);
const opener=new Element('button');opener.id='inspect-opener';body.append(opener);
const autoEnabled=new Element('input');autoEnabled.checked=true;body.append(autoEnabled);
let economicCalls=0,pendingQuote={id:'uncommitted'},cancelCalls=0;
const routeIds={'item-detail':'item-detail-close','item-confirm':'item-confirm-cancel','item-art-dialog':'item-art-close','fusion-confirm':'fusion-cancel','summon-result':'summon-close'};
const dialogs={};
for(const [id,closeId]of Object.entries(routeIds)){
 const dialog=new Element('dialog');dialog.id=id;const heading=new Element('h2');heading.textContent=id;
 const hostClose=new Element('button');hostClose.id=closeId;hostClose.onclick=()=>{cancelCalls++;if(id==='item-confirm')pendingQuote=null;dialog.close();};
 const commit=new Element('button');commit.className='primary';commit.onclick=()=>economicCalls++;
 dialog.append(heading,hostClose,commit);body.append(dialog);dialogs[id]=dialog;
}
const menu=new Element('dialog');menu.id='fantasy-menu';const menuClose=new Element('button');menuClose.className='fantasy-close';menu.append(menuClose);frame.append(menu);
const observersClass=class{constructor(callback){this.callback=callback;observers.push(this);}observe(target,options){this.target=target;this.options=options;}};
const context={document:doc,MutationObserver:observersClass};vm.createContext(context);
const source=fs.readFileSync('dialog-chrome.js','utf8');vm.runInContext(source,context);
assert.equal(autoEnabled.checked,true,'installation preserves unsaved auto settings');
const pageClose=doc.getElementById('game-screen-close');assert.equal(pageClose.dataset.tab,'lobby');assert.equal(pageClose.attributes['aria-label'],'장비 닫기');assert.equal(pageClose.hidden,false);
assert.equal(menu.querySelectorAll('button').length,1,'menu keeps its existing top X and focus owner');
const generatedIds=[];
for(const [id,dialog]of Object.entries(dialogs)){
 const close=dialog.querySelector('button.dialog-dismiss');assert(close,'top X is installed for '+id);generatedIds.push(close.id);
 assert(dialog.contains(doc.getElementById(routeIds[id])),'original footer close is preserved');
 opener.focus();dialog.showModal();const host=doc.getElementById(routeIds[id]),beforeCancel=cancelCalls,beforeQuote=pendingQuote;host.disabled=true;
 close.click();assert(dialog.open,'top X respects pending host operation for '+id);const busyEscape=dialog.escape();assert(busyEscape.defaultPrevented,'Escape cannot bypass disabled host cancel for '+id);assert(dialog.open,'pending host operation keeps '+id+' open');assert.equal(cancelCalls,beforeCancel);assert.equal(pendingQuote,beforeQuote,'busy dismissal cannot clear an uncommitted quote');
 host.disabled=false;close.click();assert(!dialog.open,'top X dismisses '+id+' once host is ready');assert.equal(doc.activeElement,opener,'top X restores opener focus');
 opener.focus();dialog.showModal();const event=dialog.escape();assert(event.defaultPrevented,'Escape delegates through host cleanup');assert(!dialog.open);assert.equal(doc.activeElement,opener);
}
assert.equal(pendingQuote,null,'quote X/Escape executes the existing cancellation cleanup');
assert.equal(economicCalls,0,'no dismiss path clicks economic commit buttons');
assert.equal(cancelCalls,10,'each X and Escape delegates once');
assert.equal(new Set(generatedIds).size,generatedIds.length,'top X IDs are unique');
context.DialogChrome.install();vm.runInContext(source,context);
for(const dialog of Object.values(dialogs))assert.equal(dialog.querySelectorAll('button.dialog-dismiss').length,1,'reinstallation is idempotent');
assert.equal(bar.querySelectorAll('button').length,1,'current page close is installed once');
frame.dataset.screen='missions';observers.find(observer=>observer.target===frame).callback([]);assert.equal(pageClose.attributes['aria-label'],'미션 닫기');
frame.dataset.screen='lobby';observers.find(observer=>observer.target===frame).callback([]);assert(pageClose.hidden,'lobby has no redundant page close');
const grade=new Element('dialog');grade.className='grade-art-dialog';const gradeHeading=new Element('h2'),gradeClose=new Element('button');gradeClose.className='quiet';gradeClose.onclick=()=>grade.close();grade.append(gradeHeading,gradeClose);body.append(grade);
observers.find(observer=>observer.target===body).callback([{addedNodes:[grade]}]);assert(grade.id);assert.equal(grade.querySelector('button.dialog-dismiss').attributes['aria-label'],'장비 도감 원화 닫기');
opener.focus();grade.showModal();grade.querySelector('button.dialog-dismiss').click();assert(!grade.open);assert.equal(doc.activeElement,opener);
assert.equal(economicCalls,0);
pageClose.dataset.closeOwner='game-window';pageClose.setAttribute('aria-label','게임 창 소유 닫기');pageClose.hidden=false;const ownerObservers=observers.length;
context.DialogChrome.install();assert.equal(pageClose.attributes['aria-label'],'게임 창 소유 닫기','dialog chrome does not overwrite the host-owned page X');assert.equal(pageClose.hidden,false);assert.equal(observers.length,ownerObservers,'host-owned page X does not add a second screen observer');assert.equal(bar.querySelectorAll('button').length,1);
console.log('PASS: native dialog X/Escape with host async protection, existing cancel cleanup, unique IDs, focus restoration, dynamic art dialogs, one page-close owner and unsaved settings preservation.');
