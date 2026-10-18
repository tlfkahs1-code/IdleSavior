/* Actual inventory UI with deferred HTTP fixtures and DOM events. No economy/save writes. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'inventory-ui.js'),'utf8');
let checks=0;const check=(condition,message)=>{assert(condition,message);checks++;};
const flush=()=>new Promise(resolve=>setImmediate(resolve));

function fixture({manualClose=false}={}){
 const elements=new Map(),handlers=new Map(),requests=[],toasts=[],closeEvents=[];let economicCalls=0,modalShows=0;
 const dataKey=key=>key.slice(5).replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase());
 const decode=text=>String(text).replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
 class Element{
  constructor(tag='div',id=''){this.tagName=tag.toUpperCase();this.id=id;this.dataset={};this.style={};this.attributes={};this.children=[];this.listeners=new Map();this.value='';this.hidden=false;this.disabled=false;this.open=false;this.isConnected=true;this.offsetHeight=240;this._html='';this.textContent='';}
  set innerHTML(html){this._html=String(html);this.children=[];
   // Parse only inert button attributes so tests can click the actual rendered retry control.
   for(const match of this._html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)){
    const button=new Element('button');button.parentElement=this;button.textContent=decode(match[2].replace(/<[^>]+>/g,''));
    for(const attr of match[1].matchAll(/([\w-]+)(?:="([^"]*)")?/g))button.setAttribute(attr[1],decode(attr[2]??''));
    this.children.push(button);
   }
  }
  get innerHTML(){return this._html;}
  setAttribute(key,value){this.attributes[key]=String(value);if(key.startsWith('data-'))this.dataset[dataKey(key)]=String(value);if(key==='id')this.id=String(value);if(key==='disabled')this.disabled=true;}
  getAttribute(key){return this.attributes[key]??null;}
  addEventListener(type,fn,options){const list=this.listeners.get(type)||[];list.push({fn,capture:options===true||!!options?.capture});this.listeners.set(type,list);}
  matches(selector){return selector.split(',').some(part=>{const s=part.trim();if(s==='button')return this.tagName==='BUTTON';if(s.startsWith('#'))return this.id===s.slice(1);const attr=s.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);return !!attr&&(Object.hasOwn(this.attributes,attr[1])||(attr[1].startsWith('data-')&&Object.hasOwn(this.dataset,dataKey(attr[1]))))&&(attr[2]===undefined||this.getAttribute(attr[1])===attr[2]);});}
  closest(selector){return this.matches(selector)?this:this.parentElement?.closest(selector)||null;}
  querySelector(selector){return this.children.find(child=>child.matches(selector))||null;}
  querySelectorAll(selector){return this.children.filter(child=>child.matches(selector));}
  append(...children){for(const child of children){child.parentElement=this;this.children.push(child);}}
  contains(target){return target===this||this.children.some(child=>child.contains(target));}
  showModal(){this.open=true;modalShows++;}
  close(){if(!this.open)return;this.open=false;const notify=()=>dispatch('close',this);if(manualClose)closeEvents.push(notify);else setImmediate(notify);}
  focus(){document.activeElement=this;}
  getContext(){return {clearRect(){}};}
 }
 const get=id=>{if(!elements.has(id)){
  const tag=id==='equipment-hero'?'select':['item-detail','item-confirm'].includes(id)?'dialog':/^(?:item-detail-(?:close|equip|unequip|upgrade|sell)|item-confirm-(?:cancel|commit)|inventory-refresh|sell-selected|dismantle-selected|sell-grade|dismantle-grade|select-page|clear-selection|item-search-button)$/.test(id)?'button':'div';
  const element=new Element(tag,id);elements.set(id,element);if(tag==='button'&&id.startsWith('item-detail-'))element.parentElement=get('item-detail');
 }return elements.get(id);};
 const document={activeElement:null,body:new Element('body'),getElementById:get,createElement:tag=>new Element(tag),querySelector:()=>null,querySelectorAll:()=>[],addEventListener(type,fn,options){const list=handlers.get(type)||[];list.push({fn,capture:options===true||!!options?.capture});handlers.set(type,list);}};
 function dispatch(type,target){const event={type,target,bubbles:!['close','cancel'].includes(type),defaultPrevented:false,preventDefault(){this.defaultPrevented=true;}};
  for(const entry of handlers.get(type)||[])if(entry.capture)entry.fn(event);
  for(const entry of target.listeners.get(type)||[])entry.fn(event);
  target['on'+type]?.(event);
  if(event.bubbles)for(const entry of handlers.get(type)||[])if(!entry.capture)entry.fn(event);
  if(type==='cancel'&&!event.defaultPrevented)target.close();return event;
 }
 const first={id:'item-A',definition:'blade',enhance:0,options:{},state:'inventory'},second={id:'item-B',definition:'staff',enhance:0,options:{},state:'inventory'};
 const context={console,document,URLSearchParams,setTimeout,clearTimeout,innerWidth:1000,innerHeight:800,
  state:{heroes:[{id:1,level:100,gear:{}},{id:2,level:1,gear:{weapon:second.id}}],gold:100000,materials:{shard:10}},items:[first,second],selected:1,equipmentHero:1,activeTab:'inventory',busy:false,
  D:{items:{blade:{name:'첫째 검',rarity:'normal',level:5,attack:10,hp:0},staff:{name:'둘째 지팡이',rarity:'normal',level:1,attack:5,hp:5}},materials:{shard:'조각'},sets:{}},
  E:{stats:()=>({attack:10,hp:100}),title:hero=>'동료 '+hero.id},EnhancementRules:{primary:definition=>definition,options:value=>value},LootRules:{describe:()=>[],grades:{normal:'노말'},definitions:{},slots:{weapon:'무기'}},
  EquipmentCompare:{render:data=>'<b>'+data.marker+'</b>'},itemArtwork:definition=>'<span>'+definition+'</span>',fmt:String,uiNumber:String,renderGodSets:()=>'',toast:message=>toasts.push(message),
  action(){economicCalls++;throw Error('Economic actions are forbidden in this test');},localStorage:{setItem(){throw Error('Production saves are forbidden in this test');}},
  fetch(url,options){if(!/^\/api\/(?:items\?|item-compare\?|quote$)/.test(String(url)))throw Error('Unexpected API request: '+url);return new Promise((resolve,reject)=>requests.push({url:String(url),body:options?.body?JSON.parse(options.body):null,resolve:payload=>resolve({ok:true,json:async()=>payload}),httpError:message=>resolve({ok:false,json:async()=>({error:message})}),reject}));}
 };
 get('item-filter').value='all';get('item-search').value='';
 vm.createContext(context);vm.runInContext(source+'\nglobalThis.inventoryPublic=InventoryUI;',context,{filename:'inventory-ui.js'});
 function button(dataset){const element=new Element('button');for(const [key,value]of Object.entries(dataset))element.setAttribute('data-'+key.replace(/[A-Z]/g,letter=>'-'+letter.toLowerCase()),value);return element;}
 const click=dataset=>{const target=button(dataset);dispatch('click',target);return target;};
 const inspect=id=>{click({inspectItem:id});return requests.at(-1);};
 const compare=(request,marker)=>{request.resolve({canEquip:true,marker});};
 const list=(request,rows)=>request.resolve({items:rows,total:rows.length,owned:2,nextOffset:null});
 // Host navigation/selection happens after the UI's capture listeners, as in the live delegates.
 const changeHero=id=>{context.equipmentHero=id;get('equipment-hero').value=String(id);dispatch('change',get('equipment-hero'));};
 const navigate=tab=>{click({tab});context.activeTab=tab;};
 return {context,document,get,dispatch,click,inspect,compare,list,changeHero,navigate,requests,toasts,first,second,ui:context.inventoryPublic,flushCloseEvents(){while(closeEvents.length)closeEvents.shift()();},get economicCalls(){return economicCalls;},get modalShows(){return modalShows;}};
}

(async()=>{
 // Hero selector invalidates the old comparison; it never paints new buttons using an old hero reply.
 {
  const f=fixture(),pending=f.inspect(f.first.id);check(new URLSearchParams(pending.url.split('?')[1]).get('hero')==='1','comparison request captures hero A');
  f.changeHero(2);f.compare(pending,'STALE HERO A');await flush();check(!f.get('item-detail').open&&f.modalShows===0,'hero B selection prevents late A modal');
  const latest=f.inspect(f.second.id);f.compare(latest,'LATEST HERO B');await flush();check(f.get('item-detail').open&&f.get('item-detail-compare').innerHTML.includes('LATEST HERO B'),'latest hero B comparison is shown');check(!f.get('item-detail-unequip').hidden&&f.get('item-detail-equip').hidden,'equipped buttons use captured hero B context');
 }
 {
  const f=fixture(),pending=f.inspect(f.first.id);f.click({hero:'2'});f.context.selected=2;f.compare(pending,'STALE COMPANION');await flush();check(!f.get('item-detail').open,'companion roster change invalidates pending comparison');
 }
 {
  const f=fixture(),pending=f.inspect(f.first.id);f.navigate('missions');f.compare(pending,'STALE VIEW');await flush();check(!f.get('item-detail').open&&f.modalShows===0,'screen navigation prevents late inventory modal');
 }
 {
  const f=fixture(),older=f.inspect(f.first.id),latest=f.inspect(f.second.id);f.compare(latest,'LATEST ITEM B');await flush();check(f.get('item-detail-title').textContent==='둘째 지팡이','latest requested item is displayed');
  f.compare(older,'STALE ITEM A');await flush();check(f.modalShows===1&&f.get('item-detail-title').textContent==='둘째 지팡이'&&!f.get('item-detail-compare').innerHTML.includes('STALE ITEM A'),'older reply cannot overwrite or reopen latest item modal');
 }
 for(const closeKind of ['button','close','cancel']){
  // Both requests start before the modal opens: the native modal's background would then be inert.
  const f=fixture(),older=f.inspect(f.first.id),latest=f.inspect(f.second.id);f.compare(latest,'INITIAL LATEST');await flush();check(f.get('item-detail').open,'latest modal opens for '+closeKind);
  if(closeKind==='button')f.dispatch('click',f.get('item-detail-close'));else if(closeKind==='close')f.get('item-detail').close();else f.dispatch('cancel',f.get('item-detail'));
  check(!f.get('item-detail').open,'visible modal closes via '+closeKind);
  const fresh=f.inspect(f.first.id);await flush(); // Queued close of the old modal must not cancel this new request.
  f.compare(older,'LATE AFTER CLOSE');await flush();check(!f.get('item-detail').open,'older reply stays closed after '+closeKind);
  f.compare(fresh,'FRESH AFTER CLOSE');await flush();check(f.get('item-detail').open&&f.get('item-detail-compare').innerHTML.includes('FRESH AFTER CLOSE'),'queued old close preserves new explicit inspect after '+closeKind);
 }
 {
  const f=fixture({manualClose:true}),initial=f.inspect(f.first.id);f.compare(initial,'INITIAL DETAIL');await flush();f.dispatch('click',f.get('item-detail-close'));
  const fresh=f.inspect(f.second.id);f.compare(fresh,'REOPENED DETAIL');await flush();check(f.get('item-detail').open&&f.get('item-detail-title').textContent==='둘째 지팡이','fresh detail opens before the old queued close event');
  f.flushCloseEvents();const count=f.requests.length;f.dispatch('click',f.get('item-detail-upgrade'));const request=f.requests.at(-1);check(f.requests.length===count+1&&request.url==='/api/quote'&&request.body.ids[0]===f.second.id,'old close event preserves reopened detail identity and upgrade action');
  request.resolve({id:'reopened-detail-quote',mode:'upgrade',rows:[{id:f.second.id,name:'둘째 지팡이'}],count:1,gold:100,materials:{shard:2},canAfford:true});await flush();check(f.get('item-confirm').open&&f.economicCalls===0,'reopened detail can preview upgrade without an economic action');
 }
 // Failure remains an error, rather than changing into an empty list or repeated automatic requests.
 for(const retryKind of ['rendered-retry','refresh']){
  const f=fixture(),load=f.ui.load(),first=f.requests.at(-1);check(f.get('inventory').innerHTML.includes('불러오는 중'),'list loading state is visible');
  if(retryKind==='refresh')first.httpError('fixture service unavailable');else first.reject(Error('fixture service unavailable'));
  await load;const errorMarkup=f.get('inventory').innerHTML,retry=f.get('inventory').querySelector('[data-inventory-retry]');
  check(!!retry&&!errorMarkup.includes('조건에 맞는 보관 장비가 없습니다.'),'fetch failure renders an error and an explicit retry');
  const count=f.requests.length;for(let index=0;index<10;index++)f.ui.render();await flush();check(f.requests.length===count&&f.get('inventory').innerHTML===errorMarkup,'repeated render retains error without automatic retry');
  if(retryKind==='refresh')f.dispatch('click',f.get('inventory-refresh'));else f.dispatch('click',retry);
  check(f.requests.length===count+1,'explicit '+retryKind+' starts one new request');f.list(f.requests.at(-1),[f.second]);await flush();check(f.get('inventory').innerHTML.includes('둘째 지팡이')&&!f.get('inventory').querySelector('[data-inventory-retry]'),'explicit '+retryKind+' recovers to data');
  const empty=f.ui.load();f.list(f.requests.at(-1),[]);await empty;check(f.get('inventory').innerHTML.includes('조건에 맞는 보관 장비가 없습니다.')&&!f.get('inventory').querySelector('[data-inventory-retry]'),'successful empty response displays actual empty state');
  const emptyCount=f.requests.length;for(let index=0;index<10;index++)f.ui.render();await flush();check(f.requests.length===emptyCount,'loaded empty list does not retry itself');check(f.economicCalls===0,'list-state test performs no economic actions');
 }
 {
  const f=fixture(),old=f.ui.load(),older=f.requests.at(-1),current=f.ui.load(),latest=f.requests.at(-1);f.list(latest,[f.first]);await current;older.reject(Error('STALE LIST ERROR'));await old;check(f.get('inventory').innerHTML.includes('첫째 검')&&!f.get('inventory').querySelector('[data-inventory-retry]'),'old list failure cannot replace latest successful list');
 }
 console.log(JSON.stringify({status:'PASS',checks,scope:'Actual InventoryUI public methods and document click/change/dialog cancel/close events; deferred synthetic HTTP; no browser or economic/save writes'}));
})().catch(error=>{console.error(error);process.exitCode=1;});
