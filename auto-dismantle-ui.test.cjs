/* Actual automatic-dismantle UI, inert DOM and deferred responses. No database or real API writes. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Rules=require('./auto-dismantle-rules.js'),Loot=require('./loot-rules.js'),D=Loot.install(require('./game-data.js'));
const source=fs.readFileSync(path.join(__dirname,'auto-dismantle-ui.js'),'utf8'),html=fs.readFileSync(path.join(__dirname,'game-v2.html'),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(){
 const elements=new Map(),requests=[],saves=[],toasts=[];
 const dataKey=key=>key.slice(5).replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase());
 const decode=value=>String(value).replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
 class Element{
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.id='';this.attributes={};this.dataset={};this.children=[];this.listeners={};this.value='';this.checked=false;this.hidden=false;this.disabled=false;this.open=false;this.textContent='';this._html='';this.classList={toggle(){}};}
  setAttribute(key,value){this.attributes[key]=value;if(key.startsWith('data-'))this.dataset[dataKey(key)]=value;if(key==='id'){this.id=value;elements.set(value,this);}if(key==='value')this.value=value;if(['checked','hidden','disabled','open'].includes(key))this[key]=true;}
  matches(selector){let s=selector,checked=false;if(s.endsWith(':checked')){s=s.slice(0,-8);checked=true;}const m=s.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);return !!m&&Object.hasOwn(this.attributes,m[1])&&(m[2]===undefined||this.attributes[m[1]]===m[2])&&(!checked||this.checked);}
  closest(selector){return this.matches(selector)?this:this.parentElement?.closest(selector)||null;}
  querySelectorAll(selector){const result=[];for(const child of this.children){if(child.matches(selector))result.push(child);result.push(...child.querySelectorAll(selector));}return result;}
  querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
  set innerHTML(value){this._html=String(value);this.children=[];for(const match of this._html.matchAll(/<([a-z][a-z0-9]*)\b([^>]*)>/gi)){const child=new Element(match[1]);child.parentElement=this;for(const a of match[2].matchAll(/([\w-]+)(?:="([^"]*)")?/g))child.setAttribute(a[1],decode(a[2]??''));this.children.push(child);}if(this.tagName==='SELECT'&&this.children.length)this.value=this.children[0].value;}
  get innerHTML(){return this._html;}
 }
 const box=new Element('details');box.innerHTML=html.slice(html.indexOf('<details id="auto-dismantle"'),html.indexOf('<details class="inventory-cleanup"'));const root=elements.get('auto-dismantle');root.children=box.children.filter(child=>child!==root);for(const child of root.children)child.parentElement=root;
 const context={console,document:{getElementById:id=>elements.get(id)||null},AutoDismantleRules:Rules,LootRules:Loot,D,fmt:String,busy:false,state:{autoDismantle:{settings:Rules.defaults()}},toast:message=>toasts.push(message),
 fetch(url,args){assert.equal(url,'/api/auto-dismantle-preview');return new Promise(resolve=>requests.push({args:JSON.parse(args.body),resolve:payload=>resolve({ok:true,json:async()=>payload})}));},
 action(type,args){assert.equal(type,'auto-dismantle-settings');return new Promise(resolve=>saves.push({args,resolve:()=>{context.state.autoDismantle.settings=args;resolve({state:context.state});}}));}};
 vm.createContext(context);vm.runInContext(source+'\nglobalThis.autoUI=AutoDismantleUI;',context);context.autoUI.render();
 function dispatch(type,target){const event={type,target};target['on'+type]?.(event);for(const fn of root.listeners[type]||[])fn(event);}
 const get=id=>elements.get(id),option=id=>root.querySelector('[data-auto-option="'+id+'"]'),value=id=>root.querySelector('[data-auto-value="'+id+'"]'),row=id=>root.querySelector('[data-auto-row="'+id+'"]');
 return {get,option,value,row,context,requests,saves,toasts,dispatch,box:root};
}
(async()=>{
 const f=fixture(),supported=Rules.optionDefinitions(),firstSkill=Object.values(supported).find(d=>d.category==='skill'),firstProc=Object.values(supported).find(d=>d.category==='proc');
 assert.equal(f.box.querySelectorAll('[data-auto-option]').length,Object.keys(supported).length,'every supported option is rendered');
 assert.equal(f.value(firstSkill.id).attributes.step,'1');assert.equal(f.value(firstProc.id).attributes.step,'0.01');
 assert.equal(f.get('auto-save').disabled,true);f.get('auto-option-search').value='공격력';f.dispatch('change',f.get('auto-option-search'));assert.equal(f.row('attack_pct').hidden,false);assert.equal(f.row(firstSkill.id).hidden,true);assert.equal(f.get('auto-save').disabled,true,'native search change filters options without dirtying saved settings');assert.equal(f.get('auto-settings-note').textContent,'저장한 기준으로 새 사냥 장비를 정리해요.');f.get('auto-option-search').value='';f.dispatch('change',f.get('auto-option-search'));
 f.option(firstSkill.id).checked=false;f.dispatch('change',f.option(firstSkill.id));assert.equal(f.get('auto-keep-skills').checked,false,'individual skill deselection disables whole-group override');assert.equal(f.value(firstSkill.id).disabled,true);
 f.option(firstProc.id).checked=false;f.dispatch('change',f.option(firstProc.id));assert.equal(f.get('auto-keep-effects').checked,false,'individual proc deselection disables whole-group override');
 f.get('auto-option-search').value='공격력';f.dispatch('input',f.get('auto-option-search'));assert.equal(f.row('attack_pct').hidden,false);assert.equal(f.row(firstSkill.id).hidden,true);assert.equal(f.get('auto-option-empty').hidden,true);
 f.get('auto-option-search').value='there-is-no-option-like-this';f.dispatch('input',f.get('auto-option-search'));assert.equal(f.get('auto-option-empty').hidden,false);
 f.get('auto-option-search').value='';f.dispatch('input',f.get('auto-option-search'));f.get('auto-option-category').value='proc';f.dispatch('change',f.get('auto-option-category'));assert.equal(f.row(firstProc.id).hidden,false);assert.equal(f.row('attack_pct').hidden,true);
 f.get('auto-clear-options').onclick();assert(f.box.querySelectorAll('[data-auto-option]').every(e=>!e.checked));for(const id of ['auto-keep-skills','auto-keep-effects','auto-keep-high-rolls'])assert.equal(f.get(id).checked,false,'clear all removes separate overrides');
 f.get('auto-option-category').value='all';f.dispatch('change',f.get('auto-option-category'));f.option('attack_pct').checked=true;f.dispatch('change',f.option('attack_pct'));f.value('attack_pct').value='12.34';f.dispatch('input',f.value('attack_pct'));
 f.get('auto-preview-button').onclick();const stale=f.requests.at(-1);assert.equal(stale.args.thresholds.attack_pct,12.34);f.value('attack_pct').value='13.21';f.dispatch('input',f.value('attack_pct'));stale.resolve({dismantle:987,keep:0,examined:987,reasons:{}});await flush();assert(!f.get('auto-preview').innerHTML.includes('987'),'old preview cannot overwrite an edited rule');
 f.get('auto-preview-button').onclick();f.requests.at(-1).resolve({dismantle:2,keep:1,examined:3,reasons:{'보호':1}});await flush();assert(f.get('auto-preview').innerHTML.includes('실제 분해는 하지 않으며'));
 f.get('auto-save').onclick();const save=f.saves.at(-1);assert.equal(save.args.version,2);assert.equal(save.args.thresholds.attack_pct,13.21);f.value('attack_pct').value='14.21';f.dispatch('input',f.value('attack_pct'));assert.equal(save.args.thresholds.attack_pct,13.21,'editing the UI does not mutate the submitted current() snapshot');save.resolve();await flush();assert.equal(f.value('attack_pct').value,'14.21');assert.equal(f.get('auto-save').disabled,false,'editing while saving preserves the pending changes');
 f.get('auto-save').onclick();f.saves.at(-1).resolve();await flush();assert.equal(f.get('auto-save').disabled,true,'latest saved criteria clear the dirty state');
 f.value('attack_pct').value='-1';f.dispatch('input',f.value('attack_pct'));const before=f.requests.length;f.get('auto-preview-button').onclick();await flush();assert.equal(f.requests.length,before,'invalid minimum never reaches API');assert(f.get('auto-preview').textContent.includes('보관 수치는'));
 f.get('auto-recommended').onclick();assert.equal(f.option(firstSkill.id).checked,true);assert.equal(f.get('auto-keep-high-rolls').checked,true);
 console.log('PASS automatic option UI: all definitions, unit inputs, individual override removal, search/category filters, clear/recommend, preview freshness, validation, and edits during save (inert DOM; no live save writes)');
})().catch(error=>{console.error(error);process.exitCode=1;});
