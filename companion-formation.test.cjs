'use strict';
const assert=require('node:assert/strict');

let doc;
class Element{
 constructor(tag='div'){
  this.tagName=tag.toUpperCase();this.nodeType=1;this.children=[];this.dataset={};this.attributes={};this.listeners={};this.classes=new Set();this.hidden=false;this.disabled=false;this.open=false;this._text='';this.parentElement=null;
 }
 get className(){return [...this.classes].join(' ');}set className(value){this.classes=new Set(String(value).split(/\s+/).filter(Boolean));}
 get classList(){return {add:(...values)=>values.forEach(value=>this.classes.add(value)),remove:(...values)=>values.forEach(value=>this.classes.delete(value)),contains:value=>this.classes.has(value),toggle:(value,force)=>{const should=force===undefined?!this.classes.has(value):!!force;if(should)this.classes.add(value);else this.classes.delete(value);return should;}};}
 get textContent(){return this._text+this.children.map(child=>child.textContent||'').join('');}set textContent(value){for(const child of this.children)child.parentElement=null;this.children=[];this._text=String(value??'');}
 get isConnected(){return this===doc.body||!!this.parentElement?.isConnected;}
 detach(){if(this.parentElement){const siblings=this.parentElement.children,index=siblings.indexOf(this);if(index>=0)siblings.splice(index,1);this.parentElement=null;}}
 append(...nodes){for(const node of nodes){node.detach?.();node.parentElement=this;this.children.push(node);}}
 prepend(...nodes){for(const node of [...nodes].reverse()){node.detach?.();node.parentElement=this;this.children.unshift(node);}}
 before(node){const parent=this.parentElement,index=parent.children.indexOf(this);node.detach?.();node.parentElement=parent;parent.children.splice(index,0,node);}
 replaceChildren(...nodes){for(const node of this.children)node.parentElement=null;this.children=[];this._text='';this.append(...nodes);}
 setAttribute(key,value){value=String(value);this.attributes[key]=value;if(key==='id')this.id=value;else if(key==='class')this.className=value;else if(key.startsWith('data-'))this.dataset[key.slice(5).replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase())]=value;}
 removeAttribute(key){delete this.attributes[key];if(key.startsWith('data-'))delete this.dataset[key.slice(5).replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase())];}
 matches(selector){
  const tag=selector.match(/^([a-z][\w-]*)/i);if(tag&&this.tagName!==tag[1].toUpperCase())return false;
  const id=selector.match(/#([\w-]+)/);if(id&&this.id!==id[1])return false;
  for(const match of selector.matchAll(/\.([\w-]+)/g))if(!this.classes.has(match[1]))return false;
  for(const match of selector.matchAll(/\[([\w-]+)(?:="([^"\]]*)")?\]/g)){const key=match[1],actual=key.startsWith('data-')?this.dataset[key.slice(5).replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase())]:this.attributes[key];if(actual===undefined||match[2]!==undefined&&actual!==match[2])return false;}
  return true;
 }
 all(){return this.children.filter(child=>child.nodeType===1).flatMap(child=>[child,...child.all()]);}
 querySelectorAll(selector){return this.all().filter(node=>selector.split(',').some(part=>node.matches(part.trim())));}
 querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
 closest(selector){let node=this;while(node){if(node.matches?.(selector))return node;node=node.parentElement;}return null;}
 contains(node){return node===this||this.all().includes(node);}
 addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);}
 emit(name,event={}){event.target??=this;event.preventDefault??=()=>{event.defaultPrevented=true;};event.stopPropagation??=()=>{event.propagationStopped=true;};for(const fn of this.listeners[name]||[])fn(event);return event;}
 click(){if(this.disabled)return;this.emit('click',{target:this});}
 focus(){doc.activeElement=this;}
 showModal(){this.open=true;}
 close(){this.open=false;}
}
const body=new Element('body');
doc={body,activeElement:body,createElement:tag=>new Element(tag),createTextNode:text=>({nodeType:3,textContent:String(text),parentElement:null,detach:Element.prototype.detach}),getElementById:id=>[body,...body.all()].find(node=>node.id===id)||null};
const h=(tag,attrs={},...children)=>{const node=doc.createElement(tag);for(const [key,value]of Object.entries(attrs)){if(key==='className')node.className=value;else node.setAttribute(key,value);}for(const child of children)if(child!==null&&child!==undefined)node.append(typeof child==='object'?child:doc.createTextNode(String(child)));return node;};
const shell=h('aside',{id:'battle-side-panel'}),content=h('div',{className:'battle-side-panel-content'}),page=h('section',{id:'companions-view'}),bench=h('section',{className:'roster-section'}),roster=h('div',{id:'roster'}),count=h('span',{id:'party-count'});
bench.append(h('div',{className:'section-top'},h('h2',{},'동료 ',count)),roster);page.append(bench);content.append(page);shell.append(content);body.append(shell);
const party=[1,2,3],owned=[1,2,3,4,5,6,7],original=JSON.stringify({party,owned});
const cards=owned.map(id=>h('button',{className:'hero-card','data-hero':id},h('canvas',{'data-original-art':id}),h('b',{},'동료 '+id),h('small',{},'Lv. 1')));roster.append(...cards);
let requests=[],resolveAction;
const context={document:doc,RPGUI:{h},IdleEngine:{title:hero=>'동료 '+hero.id},GameData:{maxParty:5},busy:false,console,action:(type,args)=>{requests.push({type,args});return new Promise(resolve=>resolveAction=resolve);}};
const globalKeys=['document','RPGUI','IdleEngine','GameData','action','busy','CompanionFormation'];
const previousGlobals=Object.fromEntries(globalKeys.map(key=>[key,globalThis[key]]));
globalThis.document=doc;globalThis.RPGUI=context.RPGUI;globalThis.IdleEngine=context.IdleEngine;globalThis.GameData=context.GameData;globalThis.action=context.action;globalThis.busy=false;
const Formation=require('./companion-formation.js');

assert.deepEqual(Formation.plan(party,owned,4,{slot:1}),[1,4,3]);
assert.deepEqual(Formation.plan(party,owned,1,{slot:2}),[3,2,1]);
assert.deepEqual(Formation.plan(party,owned,4,{slot:4}),[1,2,3,4]);
assert.deepEqual(Formation.plan(party,owned,1,{slot:4}),[2,3,1]);
assert.deepEqual(Formation.plan(party,owned,1,{benchId:4}),[4,2,3]);
assert.deepEqual(Formation.plan(party,owned,2,{bench:true}),[1,3]);
assert.equal(Formation.plan(party,owned,4,{benchId:5}),null);
assert.equal(Formation.plan(party,owned,4,{bench:true}),null);
assert.equal(Formation.plan(party,owned,2,{slot:1}),null);
assert.deepEqual(Formation.plan([1,2,3,4,5],owned,7,{slot:4}),[1,2,3,4,7]);
assert.throws(()=>Formation.plan([1],owned,1,{bench:true}),/최소 1명/);
assert.throws(()=>Formation.plan(party,owned,8,{slot:1}),/보유/);
assert.throws(()=>Formation.plan([1,1],owned,4,{slot:1}),/최신/);
assert.throws(()=>Formation.plan(party,owned,4,{benchId:1}),/대기/);
assert.equal(JSON.stringify({party,owned}),original,'planning never mutates server arrays');
const state={heroes:owned.map(id=>({id,job:'warrior',level:1,tier:1,uuid:'hero-'+id,gear:{weapon:'item-'+id}})),party:[1,2,3,4,5],map:'journey'};
Formation.init(page,bench);Formation.render(state,'original-art');
assert.equal(page.querySelectorAll('[data-formation-slot]').length,5);
assert.equal(roster.children.length,2);
assert.equal(page.querySelector('.hero-card[data-hero="1"]'),cards[0],'the existing character card and portrait canvas are reused');
assert.equal(cards[0].querySelector('canvas').dataset.originalArt,'1');

function pageClick(target){return page.emit('click',{target,preventDefault(){this.defaultPrevented=true;},stopPropagation(){this.propagationStopped=true;}});}
pageClick(cards[2]);
assert.equal(requests.length,0,'selecting a party slot never saves');
assert.equal(page.querySelector('[data-formation-slot="2"]').classList.contains('is-selected'),true);
pageClick(cards[5]);
assert.equal(requests.length,0,'choosing a reserve companion only changes the local draft');
assert.deepEqual(state.party,[1,2,3,4,5],'the authoritative party remains unchanged until confirmation');
const partyIds=()=>page.querySelectorAll('[data-formation-slot]').map(slot=>Number(slot.querySelector('.hero-card')?.dataset.hero)).filter(Boolean);
assert.deepEqual(partyIds(),[1,2,6,4,5]);
assert.equal(page.querySelector('.hero-card[data-hero="3"]'),cards[2],'the replaced companion moves to the reserve roster');
assert.equal(roster.querySelectorAll('.hero-card[data-hero]').length,2);

const dialog=doc.getElementById('party-formation-confirm'),save=page.querySelector('.formation-save'),saveCancel=page.querySelector('.formation-cancel'),confirm=dialog.querySelector('.formation-confirm-commit'),confirmCancel=dialog.querySelector('.formation-confirm-cancel');
assert.match(dialog.querySelector('h2').textContent,/파티 편성을 저장하시겠습니까/);
save.click();assert.equal(dialog.open,true);assert.equal(requests.length,0);
confirmCancel.click();assert.equal(dialog.open,false);assert.equal(requests.length,0,'dialog cancel never saves');
save.click();confirm.click();
assert.equal(requests.length,1);assert.equal(requests[0].type,'party-formation');
assert.deepEqual(requests[0].args,{party:[1,2,6,4,5],expectedParty:[1,2,3,4,5]});
assert.equal(save.disabled,true,'saving blocks duplicate submissions');confirm.click();assert.equal(requests.length,1);

async function checks(){
 resolveAction(undefined);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(dialog.open,false);assert.deepEqual(state.party,[1,2,3,4,5],'failed save does not change the server party');
 assert.match(doc.getElementById('companion-formation-status').textContent,/저장하지 못했습니다/);
 assert.equal(save.disabled,false,'failed save leaves the draft retryable');

 save.click();confirm.click();assert.equal(requests.length,2);
 const authoritative={...state,party:[1,2,6,4,5]};
 state.party=[...authoritative.party];Formation.render(authoritative,'accepted-party');
 resolveAction({state:authoritative});await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(state.party,[1,2,6,4,5]);assert.match(doc.getElementById('companion-formation-status').textContent,/저장했습니다/);
 assert.equal(dialog.open,false);assert.equal(save.disabled,true,'the saved party has no unsaved draft');

 // A stale browser snapshot must replace the local draft rather than overwrite a newer party.
pageClick(cards[5]);pageClick(cards[6]);assert.equal(requests.length,2);
 const newer={...authoritative,party:[2,1,6,4,5]};Formation.render(newer,'newer-server-party');
assert.deepEqual(partyIds(),newer.party);
 assert.match(doc.getElementById('companion-formation-status').textContent,/최신 상태로 갱신/);

 const locked={...newer,map:'damageboss',damageBoss:{complete:false}};Formation.render(locked,'active-boss');
const before=partyIds();
pageClick(cards[6]);assert.deepEqual(partyIds(),before);
 assert.equal(requests.length,2);assert.match(doc.getElementById('companion-formation-status').textContent,/보스 도전 중/);

saveCancel.disabled=false;saveCancel.click();assert.deepEqual(partyIds(),before);
 console.log('PASS: tap slot + reserve companion, draft-only edits, save confirmation/cancel, one server commit, retry after failure, authoritative refresh and boss lock.');
}
checks().finally(()=>{for(const [key,value] of Object.entries(previousGlobals)){if(value===undefined)delete globalThis[key];else globalThis[key]=value;}}).catch(error=>{console.error(error);process.exitCode=1;});
