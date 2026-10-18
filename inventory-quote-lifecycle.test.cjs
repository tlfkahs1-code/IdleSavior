/* Actual quote UI with deferred synthetic HTTP/actions; no browser or save/database writes. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'inventory-ui.js'),'utf8'),flush=()=>new Promise(resolve=>setImmediate(resolve));
let checks=0;const check=(value,message)=>{assert(value,message);checks++;};
function fixture({synchronousClose=false}={}){
 const elements=new Map(),handlers=new Map(),requests=[],calls=[],toasts=[];let shows=0,actionResult=()=>({message:'작업 완료'});
 class Element{
  constructor(id='',tag='div'){this.id=id;this.tagName=tag.toUpperCase();this.dataset={};this.style={};this.listeners=new Map();this.disabled=false;this.hidden=false;this.open=false;this.value='';this.innerHTML='';this.textContent='';}
  addEventListener(type,fn){const list=this.listeners.get(type)||[];list.push(fn);this.listeners.set(type,list);}
  setAttribute(){} append(){} querySelector(){return this;} closest(selector){return selector==='button'&&this.tagName==='BUTTON'?this:null;} contains(target){return target===this;}
  showModal(){this.open=true;shows++;}
  close(){if(!this.open)return;this.open=false;if(synchronousClose)dispatch('close',this);else setImmediate(()=>dispatch('close',this));}
 }
 const get=id=>{if(!elements.has(id))elements.set(id,new Element(id,/^(?:item-detail-(?:close|equip|unequip|upgrade|sell)|item-confirm-(?:cancel|commit))$/.test(id)?'button':id==='item-confirm'||id==='item-detail'?'dialog':'div'));return elements.get(id);};
 const document={getElementById:get,createElement:()=>new Element(),body:{append(){}},querySelector:()=>null,querySelectorAll:()=>[],addEventListener(type,fn,options){const list=handlers.get(type)||[];list.push({fn,capture:options===true});handlers.set(type,list);}};
 function dispatch(type,target){const event={target,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;}};for(const h of handlers.get(type)||[])if(h.capture)h.fn(event);for(const fn of target.listeners?.get(type)||[])fn(event);const result=target['on'+type]?.(event);if(!['close','cancel'].includes(type))for(const h of handlers.get(type)||[])if(!h.capture)h.fn(event);if(type==='cancel'&&!event.defaultPrevented)target.close();return result;}
 const first={id:'item-A',definition:'blade',enhance:0,options:{},state:'inventory'},second={id:'item-B',definition:'staff',enhance:0,options:{},state:'inventory'};
 const context={console,document,URLSearchParams,setTimeout,clearTimeout,innerWidth:1000,innerHeight:800,state:{heroes:[{id:1,level:100,gear:{}},{id:2,level:100,gear:{}}],gold:10000,materials:{shard:100}},items:[first,second],equipmentHero:1,selected:1,activeTab:'inventory',busy:false,
  D:{items:{blade:{name:'첫째 검',level:1,rarity:'normal',attack:10},staff:{name:'둘째 지팡이',level:1,rarity:'normal',attack:5}},materials:{shard:'조각'},sets:{}},LootRules:{describe:()=>[],grades:{normal:'노말'},definitions:{},slots:{}},EnhancementRules:{primary:d=>d,options:v=>v},EquipmentCompare:{render:()=>'<b>비교</b>'},itemArtwork:()=>'<img>',fmt:String,toast:m=>toasts.push(m),
  fetch(url,options){return new Promise((resolve,reject)=>requests.push({url:String(url),body:options?.body?JSON.parse(options.body):null,resolve:value=>resolve({ok:true,json:async()=>value}),httpError:error=>resolve({ok:false,json:async()=>({error})}),reject}));},
  action(type,args){calls.push({type,args});return actionResult(type,args);},localStorage:{setItem(){throw Error('Save writes are forbidden');}}
 };
 vm.createContext(context);vm.runInContext(source+'\nglobalThis.ui=InventoryUI;',context);
 const quote=(request,id='quote-A',canAfford=true)=>request.resolve({id,mode:request.body.mode,rows:[{id:request.body.ids?.[0]||first.id,name:'장비'}],count:1,gold:100,materials:{shard:2},canAfford});
 const open=(id=first.id,mode='upgrade')=>{const result=context.ui.openQuote(mode,{ids:[id]});return {result,request:requests.at(-1)};};
 const ready=async(id=first.id,mode='upgrade')=>{const pending=open(id,mode);quote(pending.request);await pending.result;return get('item-confirm');};
 const navigate=tab=>{const button=new Element('','button');button.dataset.tab=tab;dispatch('click',button);context.activeTab=tab;};
 return {context,get,dispatch,requests,calls,toasts,first,second,ui:context.ui,quote,open,ready,navigate,setAction:fn=>{actionResult=fn;},get shows(){return shows;}};
}
(async()=>{
 // A fresh request resets old commit state; every completed operation closes its confirmation.
 for(const mode of ['upgrade','sell','dismantle','craft-target']){
  const f=fixture();f.get('item-confirm-commit').disabled=true;await f.ready(f.first.id,mode);check(!f.get('item-confirm-commit').disabled,'fresh '+mode+' quote enables its button');await f.dispatch('click',f.get('item-confirm-commit'));check(!f.get('item-confirm').open&&f.calls.length===1,'successful '+mode+' closes confirmation');check(f.requests.length===1,'successful '+mode+' requests no comparison or next quote');
  await f.ready(f.first.id,mode);check(!f.get('item-confirm-commit').disabled,'explicit next '+mode+' remains usable');
 }
 {
  const f=fixture(),older=f.open(f.first.id),latest=f.open(f.second.id);f.quote(latest.request,'latest');await latest.result;f.quote(older.request,'older');await older.result;await f.dispatch('click',f.get('item-confirm-commit'));check(f.calls[0].args.quoteId==='latest'&&f.shows===1,'late quote cannot replace latest confirmation');
 }
 for(const cancel of ['host','navigation','hero','invalidate']){
  const f=fixture(),pending=f.open();if(cancel==='host')f.ui.cancelQuote();if(cancel==='navigation'){f.navigate('school');f.navigate('inventory');}if(cancel==='hero'){f.context.equipmentHero=2;f.dispatch('change',f.get('equipment-hero'));f.context.equipmentHero=1;f.dispatch('change',f.get('equipment-hero'));}if(cancel==='invalidate'){f.context.activeTab='battle';f.ui.invalidate();}f.quote(pending.request);await pending.result;check(!f.get('item-confirm').open&&f.shows===0,cancel+' prevents late quote reappearance');
 }
 for(const cancel of ['button','cancel','close']){
  const f=fixture();await f.ready();if(cancel==='button')f.dispatch('click',f.get('item-confirm-cancel'));else if(cancel==='cancel')f.dispatch('cancel',f.get('item-confirm'));else f.get('item-confirm').close();await flush();await f.dispatch('click',f.get('item-confirm-commit'));check(f.calls.length===0&&!f.get('item-confirm').open,cancel+' clears pending economic action');
  const fresh=f.open();await flush();f.quote(fresh.request);await fresh.result;check(f.get('item-confirm').open,'queued old '+cancel+' preserves fresh explicit quote');
 }
 {
  const f=fixture();await f.ready();f.get('item-confirm-cancel').disabled=true;f.dispatch('cancel',f.get('item-confirm'));check(f.get('item-confirm').open,'Escape preserves a disabled host cancellation lock');f.get('item-confirm-cancel').disabled=false;f.dispatch('cancel',f.get('item-confirm'));check(!f.get('item-confirm').open,'Escape uses cancellation after the host unlocks');
 }
 for(const failure of ['error-result','undefined','throw']){
  const f=fixture();await f.ready();f.setAction(()=>{if(failure==='throw')throw Error('연결 실패');return failure==='error-result'?{error:'조건 변경'}:undefined;});await f.dispatch('click',f.get('item-confirm-commit'));check(f.get('item-confirm').open&&!f.get('item-confirm-commit').disabled,failure+' preserves enabled retry');f.setAction(()=>({message:'완료'}));await f.dispatch('click',f.get('item-confirm-commit'));check(f.calls.length===2&&!f.get('item-confirm').open,failure+' retries original quote and closes on success');
 }
 {
  const f=fixture();await f.ready();let resolveAction;f.setAction(()=>new Promise(resolve=>{resolveAction=resolve;}));const commit=f.dispatch('click',f.get('item-confirm-commit'));await f.dispatch('click',f.get('item-confirm-commit'));check(f.calls.length===1&&f.get('item-confirm-commit').disabled,'pending commit cannot submit twice');f.ui.cancelQuote();const next=f.open(f.second.id);f.quote(next.request,'next');await next.result;resolveAction({error:'late rejection'});await commit;check(f.get('item-confirm').open&&!f.get('item-confirm-commit').disabled,'canceled operation cannot disable or close new quote');f.setAction(()=>({message:'완료'}));await f.dispatch('click',f.get('item-confirm-commit'));check(f.calls[1].args.quoteId==='next','canceled operation cannot restore old quote');
 }
 {
  const f=fixture();await f.ready();let resolveAction;f.setAction(()=>new Promise(resolve=>{resolveAction=resolve;}));const commit=f.dispatch('click',f.get('item-confirm-commit'));f.get('item-confirm').close();await flush();resolveAction({error:'late rejection'});await commit;await f.dispatch('click',f.get('item-confirm-commit'));check(f.calls.length===1&&!f.get('item-confirm').open,'direct close during commit never restores a hidden pending action');
 }
 {
  const f=fixture(),pending=f.open();f.ui.cancelQuote();pending.request.reject(Error('stale error'));await pending.result;check(f.toasts.length===0,'canceled quote does not toast stale failure');const unaffordable=f.open();f.quote(unaffordable.request,'poor',false);await unaffordable.result;check(f.get('item-confirm-commit').disabled,'unaffordable quote remains disabled');
 }
 // A synchronous close listener must not erase the chosen item before the quote request is built.
 for(const buttonId of ['item-detail-upgrade','item-detail-sell']){
  const f=fixture({synchronousClose:true}),button={dataset:{inspectItem:f.first.id},closest(){return this;}};f.dispatch('click',button);f.requests.at(-1).resolve({canEquip:true});await flush();check(f.get('item-detail').open,'comparison opens before '+buttonId);f.dispatch('click',f.get(buttonId));check(f.requests.at(-1).body.ids[0]===f.first.id&& !f.get('item-detail').open,buttonId+' captures item before closing detail');
 }
 console.log(JSON.stringify({status:'PASS',checks,scope:'Deferred quote/action lifecycle, explicit repeat upgrades, cancellation/context changes, retry and duplicate protection, stale errors and detail handoff; no browser or real economy/save writes'}));
})().catch(error=>{console.error(error);process.exitCode=1;});
