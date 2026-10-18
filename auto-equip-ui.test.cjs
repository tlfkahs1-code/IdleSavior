/* Actual AutoEquipUI event handlers; deferred synthetic HTTP only. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'auto-equip-ui.js'),'utf8'),flush=()=>new Promise(resolve=>setImmediate(resolve));
let checks=0;function check(condition,message){assert(condition,message);checks++;}
function fixture(){
 let document,modalShows=0,htmlWrites=0,chromeInstalls=0;const requests=[],actions=[];
 class Element{
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.nodeType=1;this.children=[];this.attributes={};this.dataset={};this.classes=new Set();this.listeners=new Map();this.textContent='';this.hidden=false;this.disabled=false;this.open=false;}
  get className(){return [...this.classes].join(' ');}set className(value){this.classes=new Set(String(value).split(/\s+/).filter(Boolean));}
  get isConnected(){return this===document.body||!!this.parentElement?.isConnected;}
  set innerHTML(value){htmlWrites++;this._html=String(value);}get innerHTML(){return this._html||'';}
  setAttribute(key,value){this.attributes[key]=String(value);if(key==='id')this.id=String(value);if(key.startsWith('data-'))this.dataset[key.slice(5).replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase())]=String(value);}
  getAttribute(key){return this.attributes[key]??null;}
  detach(){if(this.parentElement){const siblings=this.parentElement.children,index=siblings.indexOf(this);if(index>=0)siblings.splice(index,1);this.parentElement=null;}}
  append(...children){for(const child of children){child.detach?.();child.parentElement=this;this.children.push(child);}}
  before(child){const parent=this.parentElement,index=parent.children.indexOf(this);child.detach?.();child.parentElement=parent;parent.children.splice(index,0,child);}
  replaceChildren(...children){for(const child of this.children)child.parentElement=null;this.children=[];this.append(...children);}
  all(){return this.children.flatMap(child=>[child,...child.all()]);}
  matches(selector){const id=selector.match(/#([\w-]+)/),cls=selector.match(/\.([\w-]+)/),tag=selector.match(/^\w+/);return (!id||this.id===id[1])&&(!cls||this.classes.has(cls[1]))&&(!tag||this.tagName===tag[0].toUpperCase());}
  querySelectorAll(selector){return this.all().filter(child=>child.matches(selector));}querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
  addEventListener(type,fn){const list=this.listeners.get(type)||[];list.push(fn);this.listeners.set(type,list);}
  emit(type,event={}){event.target=this;event.defaultPrevented=false;event.preventDefault=()=>event.defaultPrevented=true;const results=(this.listeners.get(type)||[]).map(fn=>fn(event));return {event,promise:Promise.all(results)};}
  showModal(){this.open=true;modalShows++;document.activeElement=this;}
  close(){if(!this.open)return;this.open=false;document.activeElement=document.body;setImmediate(()=>this.emit('close'));}
  focus(){document.activeElement=this;}
 }
 const body=new Element('body');document={body,activeElement:body,createElement:tag=>new Element(tag),getElementById:id=>[body,...body.all()].find(node=>node.id===id)||null,querySelector:selector=>body.querySelector(selector)};
 const companion=new Element();companion.className='companion-actions';const equipment=new Element();equipment.className='equipment-profile';const slots=new Element();slots.className='slots';equipment.append(slots);body.append(companion,equipment);
 const current={tab:'companions',heroId:1,busy:false,state:{heroes:[{id:1,uuid:'hero-A',job:'warrior',tier:1,level:25,gear:{weapon:'worn-A'}},{id:2,uuid:'hero-B',job:'mage',tier:2,level:50,gear:{weapon:'worn-B'}}],retiredClasses:['priest']}};
 const hooks={getContext:()=>({tab:current.tab,heroId:current.heroId,state:current.state}),isBusy:()=>current.busy,
  request(url,options){check(url==='/api/quote','quote is the only read endpoint');return new Promise((resolve,reject)=>requests.push({url,options,body:JSON.parse(options.body),resolve:payload=>resolve({ok:true,json:async()=>payload}),httpError:message=>resolve({ok:false,json:async()=>({error:message})}),reject}));},
  action(type,args){return new Promise((resolve,reject)=>actions.push({type,args,resolve,reject}));}};
 const sandbox={document,LootRules:{slots:{weapon:'무기',armor:'갑옷'}},DialogChrome:{install(){chromeInstalls++;}},console};vm.createContext(sandbox);vm.runInContext(source,sandbox,{filename:'auto-equip-ui.js'});sandbox.AutoEquipUI.init(hooks);
 function click(node,{force=false}={}){if(node.disabled&&!force)return Promise.resolve();return node.emit('click').promise;}
 function quote(heroId=1,overrides={}){return {mode:'auto-equip',heroId,id:'signed-quote-'+heroId,heroName:heroId===1?'파이터':'소서러',beforePower:{total:1000},afterPower:{total:1200},changes:[{slot:'weapon',previous:{id:'worn-'+heroId,name:'현재 검'},incoming:{id:'inventory-'+heroId,name:'추천 검'}}],limitation:'실제 엔진 기준 상황의 추정 전투력',...overrides};}
 const get=id=>document.getElementById(id),show=()=>click(get('companion-auto-equip'));
 async function ready(q=quote()){const task=show();requests.at(-1).resolve(q);await task;return get('auto-equip-dialog');}
 const text=node=>[node.textContent,...node.children.map(text)].join(' ');
 return {current,hooks,document,get,click,show,ready,quote,requests,actions,text,ui:sandbox.AutoEquipUI,get modalShows(){return modalShows;},get htmlWrites(){return htmlWrites;},get chromeInstalls(){return chromeInstalls;}};
}
(async()=>{
 {
  const f=fixture();check(!!f.get('companion-auto-equip')&&!!f.get('equipment-auto-equip'),'both existing character sheets get one button');f.ui.init(f.hooks);check(f.document.body.querySelectorAll('.auto-equip-button').length===2,'init is idempotent');
  const saved=JSON.stringify(f.current.state),task=f.show();check(f.requests.length===1&&f.actions.length===0,'opening requests a server quote and does not equip');assert.deepEqual(f.requests[0].body,{mode:'auto-equip',heroId:1});
  check(f.get('auto-equip-dialog').open&&f.modalShows===1,'loading modal opens once');check(f.get('companion-auto-equip').disabled&&f.get('equipment-auto-equip').disabled,'both openers are disabled while loading');check(f.get('auto-equip-commit').disabled,'loading cannot confirm');check(f.get('companion-auto-equip').getAttribute('aria-busy')==='true','loading state is exposed');
  await f.click(f.get('companion-auto-equip'),{force:true});check(f.requests.length===1,'repeat click cannot create a second quote');f.requests[0].resolve(f.quote());await task;
  check(!f.get('auto-equip-commit').disabled,'server recommendation enables confirmation');check(!f.get('companion-auto-equip').disabled,'openers recover after loading');check(f.text(f.get('auto-equip-content')).includes('추천 검'),'server item names are displayed');check(f.chromeInstalls===1,'new dialog asks shared chrome to install');check(JSON.stringify(f.current.state)===saved,'preview preserves every item UUID and character field');
  const confirm=f.click(f.get('auto-equip-commit')),repeat=f.click(f.get('auto-equip-commit'),{force:true});await repeat;check(f.actions.length===1,'double confirm produces one action');assert.equal(f.actions[0].type,'auto-equip');assert.deepEqual(JSON.parse(JSON.stringify(f.actions[0].args)),{quoteId:'signed-quote-1'});check(f.get('auto-equip-commit').disabled&&f.get('companion-auto-equip').disabled,'applying locks confirmation and openers');check(JSON.stringify(f.current.state)===saved,'applying does not predict new gear locally');
  f.actions[0].resolve({message:'장착 완료'});await confirm;await flush();check(!f.get('auto-equip-dialog').open,'successful action closes the quote');check(f.document.activeElement===f.get('companion-auto-equip'),'successful close restores opener focus');check(!f.get('companion-auto-equip').disabled,'successful save releases busy controls');check(JSON.stringify(f.current.state)===saved,'the UI delegates all state changes to host action');
 }
 for(const kind of ['cancel','escape','native-close']){
  const f=fixture(),task=f.show(),pending=f.requests.at(-1),dialog=f.get('auto-equip-dialog');
  if(kind==='cancel')await f.click(dialog.querySelector('.quiet'));else if(kind==='escape'){const event=dialog.emit('cancel').event;check(event.defaultPrevented,'Escape follows explicit cancel cleanup');}else dialog.close();
  await flush();check(!dialog.open,'loading quote closes via '+kind);pending.resolve(f.quote());await task;check(!dialog.open&&f.modalShows===1,'late reply after '+kind+' never reopens modal');check(f.get('auto-equip-commit').disabled,'late reply after '+kind+' cannot enable old confirmation');check(f.actions.length===0,'cancelled preview performs no action');
 }
 for(const kind of ['hero','tab','gear','level']){
  const f=fixture(),task=f.show(),old=f.requests.at(-1);
  if(kind==='hero')f.current.heroId=2;else if(kind==='tab')f.current.tab='inventory';else if(kind==='gear')f.current.state.heroes[0].gear.weapon='different-uuid';else f.current.state.heroes[0].level++;
  old.resolve(f.quote());await task;await flush();check(!f.get('auto-equip-dialog').open,'late reply after '+kind+' change is discarded');check(f.actions.length===0,'context-invalid preview never writes');
 }
 {
  const f=fixture();await f.ready();f.current.heroId=2;f.ui.render();check(!f.get('auto-equip-dialog').open,'host render closes an already loaded quote when hero changes');await f.click(f.get('auto-equip-commit'),{force:true});check(f.actions.length===0,'stale confirmation cannot apply after context change');await flush();const fresh=f.show();check(f.requests.at(-1).body.heroId===2,'explicit reopen captures the new hero');f.requests.at(-1).resolve(f.quote(2));await fresh;check(f.get('auto-equip-status').textContent.includes('소서러'),'new hero recommendation has the new identity');
 }
 {
  // Native close is a queued event. It must not invalidate a newly opened quote.
  const f=fixture();await f.ready();await f.click(f.get('auto-equip-dialog').querySelector('.quiet'));const fresh=f.show(),request=f.requests.at(-1);check(f.requests.length===2,'immediate explicit reopen starts a new generation');await flush();request.resolve(f.quote());await fresh;check(f.get('auto-equip-dialog').open&&!f.get('auto-equip-commit').disabled,'queued old close preserves the freshly requested quote');
 }
 {
  const f=fixture(),older=f.show(),oldRequest=f.requests.at(-1);await f.click(f.get('auto-equip-dialog').querySelector('.quiet'));await flush();const latest=f.show(),newRequest=f.requests.at(-1);newRequest.resolve(f.quote(1,{id:'latest-generation',heroName:'최신 동료'}));await latest;oldRequest.resolve(f.quote(1,{id:'stale-generation',heroName:'오래된 동료'}));await older;
  check(f.get('auto-equip-status').textContent.includes('최신 동료')&&!f.get('auto-equip-status').textContent.includes('오래된'),'old response cannot overwrite reopened latest preview');const apply=f.click(f.get('auto-equip-commit'));check(f.actions[0].args.quoteId==='latest-generation','reopened confirmation uses only the latest quote');f.actions[0].resolve({message:'완료'});await apply;
 }
 for(const kind of ['http','network']){
  const f=fixture(),task=f.show(),request=f.requests.at(-1);if(kind==='http')request.httpError('fixture service unavailable');else request.reject(Error('fixture service unavailable'));await task;
  check(f.get('auto-equip-status').textContent.includes('fixture service unavailable'),'quote failure is visible');check(!f.get('auto-equip-retry').hidden&&f.get('auto-equip-commit').disabled,'failure offers an explicit retry and cannot confirm');
  const count=f.requests.length;for(let n=0;n<10;n++)f.ui.render();await flush();check(f.requests.length===count,'repeated render does not retry automatically');
  const retry=f.click(f.get('auto-equip-retry'));check(f.requests.length===count+1,'one explicit retry starts one new quote');f.requests.at(-1).resolve(f.quote());await retry;check(!f.get('auto-equip-commit').disabled&&f.get('auto-equip-retry').hidden,'explicit retry recovers');check(f.actions.length===0,'retry still performs no economic action');
 }
 {
  const f=fixture();await f.ready();const apply=f.click(f.get('auto-equip-commit'));f.actions[0].resolve(undefined);await apply;check(f.get('auto-equip-dialog').open&&f.get('auto-equip-commit').disabled,'undefined action result retains a failed preview with confirmation disabled');check(!f.get('auto-equip-retry').hidden,'failed action requires explicit new quote');const count=f.requests.length;for(let n=0;n<5;n++)f.ui.render();check(f.requests.length===count,'failed action is not retried by polling');await f.click(f.get('auto-equip-commit'),{force:true});check(f.actions.length===1,'failed quote cannot be confirmed twice');const retry=f.click(f.get('auto-equip-retry'));f.requests.at(-1).resolve(f.quote(1,{id:'fresh-signed-quote'}));await retry;const second=f.click(f.get('auto-equip-commit'));assert.equal(f.actions[1].args.quoteId,'fresh-signed-quote');f.actions[1].resolve({message:'완료'});await second;
 }
 {
  const f=fixture();await f.ready();const apply=f.click(f.get('auto-equip-commit'));f.actions[0].reject(Error('fixture action failed'));await assert.doesNotReject(apply,'rejected host action must recover inside UI');check(f.get('auto-equip-dialog').open&&f.get('auto-equip-commit').disabled&&!f.get('auto-equip-retry').hidden,'rejected action recovers to explicit retry');check(!f.get('companion-auto-equip').disabled,'rejected action clears applying guard');check(f.actions.length===1,'rejected action is never retried automatically');
 }
 {
  const f=fixture();f.current.busy=true;f.ui.render();await f.click(f.get('companion-auto-equip'),{force:true});check(f.requests.length===0,'host busy prevents preview');check(f.get('companion-auto-equip').disabled&&f.get('equipment-auto-equip').disabled,'host busy disables both openers');f.current.busy=false;f.ui.render();await f.ready();f.current.busy=true;await f.click(f.get('auto-equip-commit'),{force:true});check(f.actions.length===0,'host busy prevents applying a loaded quote');f.current.busy=false;
 }
 {
  const f=fixture();await f.ready();const apply=f.click(f.get('auto-equip-commit'));await f.click(f.get('auto-equip-dialog').querySelector('.quiet'));await flush();check(!f.get('auto-equip-dialog').open,'pending action can dismiss its preview');check(f.get('companion-auto-equip').disabled,'one in-flight action still locks a second apply');f.actions[0].resolve(undefined);await apply;check(!f.get('auto-equip-dialog').open,'late failed action does not reopen a cancelled preview');check(!f.get('companion-auto-equip').disabled,'late action completion releases lock');check(f.actions.length===1,'cancel does not repeat the submitted action');
 }
 {
  const f=fixture();await f.ready(f.quote(1,{changes:[],afterPower:{total:1000}}));check(f.get('auto-equip-commit').disabled,'zero changes cannot confirm');await f.click(f.get('auto-equip-commit'),{force:true});check(f.actions.length===0,'empty recommendation never submits an action');
 }
 {
  const f=fixture(),task=f.show();f.requests.at(-1).resolve(f.quote(2));await task;check(f.get('auto-equip-commit').disabled&&!f.get('auto-equip-retry').hidden,'wrong hero reply is rejected');check(f.actions.length===0,'wrong hero reply never applies');
 }
 {
  const unsafe='<img src=x onerror=alert(1)><script>unsafe</script>',f=fixture();await f.ready(f.quote(1,{heroName:unsafe,limitation:unsafe,beforePower:{total:Infinity},afterPower:{total:NaN},changes:[{slot:'weapon',previous:{name:unsafe},incoming:{name:unsafe}}]}));check(f.text(f.get('auto-equip-dialog')).includes(unsafe),'untrusted names and notes are shown as literal text');check(f.htmlWrites===0,'untrusted quote text never reaches innerHTML');check(f.text(f.get('auto-equip-content')).includes('—'),'non-finite powers use unavailable marker');await f.click(f.get('auto-equip-dialog').querySelector('.quiet'));await flush();const fail=f.show();f.requests.at(-1).httpError(unsafe);await fail;check(f.get('auto-equip-status').textContent===unsafe&&f.htmlWrites===0,'error messages also remain literal text');
 }
 console.log(JSON.stringify({status:'PASS',checks,scope:'Actual AutoEquipUI event handlers; deferred quote/action fixtures, no network/browser/SQLite/save writes'}));
})().catch(error=>{console.error(error);process.exitCode=1;});
