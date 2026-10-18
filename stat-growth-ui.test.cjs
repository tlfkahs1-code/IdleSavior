/* The real stat allocator UI against its real budget rules; no server or DB. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const G=require('./stat-growth.js'),E=require('./engine.js'),C=require('./combat-effects.js');
let checks=0;const check=(value,message)=>{assert(value,message);checks++;};
function fixture({spent=10}={}){
 const elements=new Map();let doc;
 class Node{
  constructor(tag,props={}){this.tagName=tag;this.children=[];this.parentNode=null;this.dataset={};this.attributes={};this.listeners={};this.hidden=false;this.disabled=false;this.value='';this._text='';this.open=false;for(const [key,value]of Object.entries(props)){if(key==='id'){this.id=value;elements.set(value,this);}if(key==='className')this.className=value;else if(['hidden','value','disabled','type'].includes(key))this[key]=value;else this.setAttribute(key,value);}}
  append(...nodes){for(const node of nodes.flat()){if(node==null)continue;const item=typeof node==='string'?Object.assign(new Node('#text'),{textContent:node}):node;item.parentNode=this;this.children.push(item);}}
  replaceChildren(...nodes){this.children=[];this.append(...nodes);}
  set textContent(text){this._text=String(text);this.children=[];}get textContent(){return this._text+this.children.map(node=>node.textContent).join('');}
  setAttribute(key,value){this.attributes[key]=String(value);if(key.startsWith('data-'))this.dataset[key.slice(5).replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase())]=String(value);}
  getAttribute(key){return this.attributes[key]??null;}addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
  emit(type){for(const fn of this.listeners[type]||[])fn({target:this});}click(){if(!this.disabled)return this.onclick?.();}
  showModal(){this.open=true;}close(){this.open=false;this.emit('close');}
 }
 const h=(tag,props={},...children)=>{const node=new Node(tag,props);node.append(...children);return node;};
 doc={body:h('body'),activeElement:null,getElementById:id=>elements.get(id)||null,querySelector:()=>null};
 doc.body.append(h('div',{id:'companion-panel-growth'}),h('div',{id:'skill-stats-pane'}));
 const hero={id:1,uuid:'existing-hero',job:'warrior',level:100,tier:5,xp:21,cooldown:0,skillRanks:{},gear:{}};G.initialize(hero,{legacy:true});hero.statGrowth.allocation.str=spent;hero.statGrowth.needsConfirmation=false;
 const state={map:'journey',heroes:[hero]},calls=[];
 const sandbox={document:doc,RPGUI:{h},StatGrowth:G,IdleEngine:E,ItemCombat:C};sandbox.globalThis=sandbox;vm.createContext(sandbox);vm.runInContext(fs.readFileSync(__dirname+'/stat-growth-ui.js','utf8'),sandbox);
 const ui=sandbox.StatGrowthUI,observe=boss=>ui.observe({statGrowth:G.catalog(state),bossAttempt:boss||null});
 ui.init({getContext:()=>({state,tab:'skills',heroId:1}),isBusy:()=>false,action:async(type,args)=>{calls.push({type,args:JSON.parse(JSON.stringify(args))});G.perform(state,args);observe();return {};}});observe();ui.setVisible(true);
 const all=()=>{const walk=node=>[node,...node.children.flatMap(walk)];return walk(doc.body);};
 return {hero,state,calls,ui,observe,get:id=>elements.get(id),byLabel:label=>all().find(node=>node.getAttribute('aria-label')===label),all};
}
(async()=>{
 {
  const f=fixture(),auto=f.get('stat-growth-auto'),before=JSON.stringify(f.state),expected=G.distribute(f.hero,{...f.hero.statGrowth.allocation});
  check(auto.getAttribute('aria-checked')==='false'&&!auto.disabled,'existing manual mode exposes one enabled automatic-distribution switch');
  auto.click();check(auto.getAttribute('aria-checked')==='true','switch activates existing auto mode');
  for(const key of G.keys)check(Number(f.get('stat-growth-'+key).value)===expected[key],'recommended '+key+' draft follows the real existing distributor');
  check(JSON.stringify(f.state)===before&&f.calls.length===0,'automatic preview never mutates the hero or calls the server');
  f.get('stat-growth-reload').click();check(auto.getAttribute('aria-checked')==='false'&&Number(f.get('stat-growth-str').value)===10&&f.calls.length===0,'undo restores the latest saved allocation and mode without an API request');
  const minus=f.byLabel('힘 감소');check(minus.disabled,'saved investment floor remains protected');
  f.byLabel('힘 증가').click();check(Number(f.get('stat-growth-str').value)===11,'one click stages one available point');
  f.get('stat-growth-save').click();check(f.get('stat-growth-confirm').open&&f.calls.length===0,'save opens a separate confirmation without applying a draft');
  await f.get('stat-growth-confirm-save').click();check(f.calls.length===1&&f.calls[0].args.verb==='save'&&f.calls[0].args.expectedRevision===0&&f.calls[0].args.allocation.str===11,'save keeps the exact server verb, revision, and allocation contract');
  check(!f.all().some(node=>node.textContent==='스킬 수련으로 돌아가기')&&!f.get('stat-growth-mode')&&!f.get('stat-growth-recommend'),'redundant return and duplicate mode/recommend controls are removed');
 }
 {
  const f=fixture();check(!f.get('stat-growth-reset').disabled,'a valid spent allocation can be reset');
  f.get('stat-growth-reset').click();const dialog=f.get('stat-growth-confirm'),no=f.all().find(node=>node.getAttribute('data-dialog-cancel')==='true');
  check(dialog.open&&no.textContent==='아니요'&&f.get('stat-growth-confirm-save').textContent==='예, 초기화'&&f.calls.length===0,'reset asks explicit yes/no before any mutation');
  no.click();check(!dialog.open&&f.calls.length===0&&f.hero.statGrowth.allocation.str===10,'No preserves the original allocation and sends no command');
  f.get('stat-growth-reset').click();await f.get('stat-growth-confirm-save').click();check(f.calls.length===1&&f.calls[0].args.verb==='reset'&&f.calls[0].args.expectedRevision===0,'Yes invokes only the existing reset contract');
  check(G.status(f.hero).spent===0&&G.status(f.hero).available===99&&f.get('stat-growth-reset').disabled,'real reset refunds only the original budget and disables empty resets');
 }
 {
  const f=fixture({spent:0});f.get('stat-growth-auto').click();f.get('stat-growth-save').click();
  check(f.calls.length===0&&f.get('stat-growth-confirm-save').textContent==='예, 저장','automatic mode also requires the separate save confirmation');
  await f.get('stat-growth-confirm-save').click();check(f.calls[0].args.mode==='auto'&&G.status(f.hero).spent===99&&G.status(f.hero).available===0,'saved automatic mode spends the exact existing level budget through G.perform');
 }
 {
  const f=fixture();f.observe({screen:'ACTIVE'});f.ui.render();check(f.get('stat-growth-reset').disabled&&f.get('stat-growth-auto').disabled,'boss lock remains enforced for resets and automatic draft changes');
  f.get('stat-growth-reset').onclick();check(f.calls.length===0&&!f.get('stat-growth-confirm').open,'direct reset handler cannot bypass the boss guard');
  f.observe();f.hero.statGrowth.revision++;f.observe();f.ui.render();check(f.get('stat-growth-reset').disabled&&f.get('stat-growth-auto').disabled,'stale revisions still require restoring the latest saved state');
  f.get('stat-growth-reload').click();check(!f.get('stat-growth-reset').disabled,'undo refreshes the exact existing revision before allowing reset');
 }
 console.log(JSON.stringify({status:'PASS',checks,scope:'real stat UI, existing G.distribute/G.perform rules; no HTTP, account or DB writes'}));
})().catch(error=>{console.error(error);process.exitCode=1;});
