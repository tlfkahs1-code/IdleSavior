/* Real atlas + shared progression + real RPGUI.h; inert DOM, no live save writes. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),World=require('./world-progression.js');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8'),flush=()=>new Promise(resolve=>setImmediate(resolve)),plain=value=>JSON.parse(JSON.stringify(value));
function fixture({tab='regions',unsafe=false,hold=false}={}){
 let writes=0,views=0,currentTab=tab,externalBusy=false;const requests=[],navigation=[];
 const walk=node=>[node,...(node.children||[]).flatMap(walk)];
 class Text{constructor(value){this.nodeType=3;this.value=String(value);this.children=[];}get textContent(){return this.value;}set textContent(value){this.value=String(value);}}
 class Element{
  constructor(tag){this.nodeType=1;this.tagName=tag.toUpperCase();this.children=[];this.attributes={};this.dataset={};this.listeners={};this.disabled=false;this.hidden=false;this.checked=false;this.className='';this.style={setProperty(name,value){this[name]=String(value);}};}
  appendChild(node){node.parentNode=this;this.children.push(node);writes++;return node;}append(...nodes){nodes.flat().forEach(node=>this.appendChild(node?.nodeType?node:new Text(node)));}
  replaceChildren(...nodes){this.children=[];writes++;this.append(...nodes);}
  set textContent(value){this.replaceChildren(new Text(value));}get textContent(){return this.children.map(node=>node.textContent).join('');}
  setAttribute(name,value){value=String(value);this.attributes[name]=value;if(name==='class')this.className=value;if(name==='id')this.id=value;if(name==='checked')this.checked=true;if(name.startsWith('data-'))this.dataset[name.slice(5).replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase())]=value;}
  matches(selector){if(selector[0]==='#')return this.id===selector.slice(1);const attr=selector.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);if(attr)return Object.hasOwn(this.attributes,attr[1])&&(attr[2]===undefined||this.attributes[attr[1]]===attr[2]);return this.tagName.toLowerCase()===selector;}
  querySelector(selector){return walk(this).slice(1).find(node=>node.nodeType===1&&node.matches(selector))||null;}
  querySelectorAll(selector){return walk(this).slice(1).filter(node=>node.nodeType===1&&node.matches(selector));}
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}emit(type,event={}){for(const fn of this.listeners[type]||[])fn({target:this,...event});}
  click(){if(!this.disabled)this.emit('click');}focus(){document.activeElement=this;}
 }
 const body=new Element('body'),host=new Element('main');host.setAttribute('id','game-content');body.append(host);
 const document={body,activeElement:null,createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag),createTextNode:value=>new Text(value),getElementById:id=>walk(body).find(node=>node.id===id)||null};
 const state={stage:16,best:100,map:'journey',hold,adventure:{version:1,difficulty:'normal',tracks:Object.fromEntries(World.difficulties.map(def=>[def.id,{stage:1,cleared:0}])),travelSerial:0,travel:null}};
 state.adventure.tracks.normal={stage:16,cleared:17};state.adventure.tracks.easy={stage:5,cleared:33};
 const world={...World,view(value){views++;return World.view(value);},describe(stage,diff){const result=World.describe(stage,diff);if(unsafe)result.name='<img src=x onerror=alert(1)> & 지역';return result;}};
 let snapshot=state;const context={document,RPGUI:{},WorldProgression:world,console};context.window=context;vm.createContext(context);
 vm.runInContext(read('assets/fantasy-ui/common.js'),context);vm.runInContext(read('world-map-ui.js'),context);
 context.WorldMapUI.init({getContext:()=>({state:snapshot,tab:currentTab,heroId:1}),isBusy:()=>externalBusy,action(type,args){return new Promise((resolve,reject)=>requests.push({type,args:plain(args),resolve,reject}));},switchTab(value){navigation.push(value);currentTab=value;document.getElementById('regions-view').hidden=value!=='regions';}});
 const get=id=>document.getElementById(id),query=selector=>host.querySelector(selector),all=()=>walk(host),render=()=>context.WorldMapUI.render(),open=()=>{currentTab='regions';get('regions-view').hidden=false;render();};
 render();return {state,context,document,get,query,all,render,open,requests,navigation,writes:()=>writes,views:()=>views,setBusy(value){externalBusy=value;render();},setLoaded(value){snapshot=value?state:null;render();},close(){currentTab='battle';get('regions-view').hidden=true;render();},resolve(index=requests.length-1){const request=requests[index];if(request.type==='adventure-select')World.select(state,request.args);if(request.type==='hold')state.hold=request.args.hold;request.resolve({state});}};
}
(async()=>{
 const f=fixture(),saved=JSON.stringify(f.state),get=f.get,query=f.query;
 assert.equal(f.all().filter(node=>node.dataset?.worldDifficulty).length,5,'five shared difficulty definitions');
 assert.equal(f.all().filter(node=>node.dataset?.worldRegion).length,3,'three region cards per expedition');
 assert.equal(f.all().filter(node=>node.dataset?.worldRound).length,10,'exactly ten route nodes');
 assert(!query('[data-world-round="5"]').className.includes('boss'));assert(query('[data-world-round="10"]').className.includes('region'));
 assert(!query('[data-world-round="8"]').disabled);assert(query('[data-world-round="9"]').disabled,'per difficulty cleared + 1 is the last reachable node');
 assert(query('[data-world-region="frost"]').disabled);assert(!query('[data-world-region="graveyard"]').disabled);
 assert(get('world-expedition-next').disabled);assert(get('world-expedition-previous').disabled);
 query('[data-world-region="forest"]').click();query('[data-world-round="5"]').click();
 assert(get('world-route-title').textContent.includes('마물의 숲'));assert(f.all().some(node=>node.className==='world-detail-description'&&node.textContent.includes('자동으로 적과 싸우며')));
 assert.equal(f.requests.length,0,'map and node previews never call action');assert.equal(JSON.stringify(f.state),saved,'local preview never mutates server state');
 const earlierToggle=get('world-auto-advance');earlierToggle.checked=false;earlierToggle.emit('change');assert.equal(f.requests.length,0,'a past-round preview in the live difficulty never changes current farming');assert.equal(JSON.stringify(f.state),saved);assert.equal(get('world-auto-advance').checked,false);
 query('[data-world-difficulty="nightmare"]').click();assert.equal(get('world-region-selection').attributes['aria-labelledby'],'world-difficulty-nightmare');
 const previewToggle=get('world-auto-advance');previewToggle.checked=false;previewToggle.emit('change');assert.equal(f.requests.length,0,'foreign difficulty hold preference is local');assert.equal(get('world-auto-advance').checked,false);
 query('[data-world-difficulty="easy"]').click();assert(query('[data-world-round="5"]').className.includes('selected'),'difficulty switch reads that difficulty saved stage');
 assert.equal(get('world-expedition-next').disabled,false,'next expedition unlock matches the selected difficulty track');get('world-expedition-next').click();
 assert.equal(get('world-expedition-title').textContent,'2번째 원정');assert(!get('world-expedition-previous').disabled);assert(get('world-expedition-next').disabled);assert(query('[data-world-round="4"]').disabled===false);assert(query('[data-world-round="5"]').disabled);assert(query('[data-world-region="graveyard"]').disabled);
 query('[data-world-round="4"]').click();get('world-challenge').click();get('world-challenge').click();
 assert.deepEqual(f.requests.map(row=>[row.type,row.args]),[['adventure-select',{difficulty:'easy',stage:34,hold:false}]]);
 assert.equal(f.navigation.length,0,'wait for server success before navigation');assert(get('world-challenge').disabled);assert(get('world-farm').disabled);assert(get('world-auto-advance').disabled);assert.equal(get('regions-view').attributes['aria-busy'],'true');
 f.resolve();await flush();assert.deepEqual(f.navigation,['battle']);assert.equal(f.state.stage,34);assert.equal(f.state.adventure.difficulty,'easy');
 const hiddenWrites=f.writes(),hiddenViews=f.views();for(let index=0;index<30;index++){f.state.stage=34;f.render();}assert.equal(f.writes(),hiddenWrites);assert.equal(f.views(),hiddenViews,'closed snapshots do no progression/DOM work');
 f.open();assert.equal(get('world-expedition-title').textContent,'2번째 원정');get('world-farm').click();assert.deepEqual(f.requests.at(-1).args,{difficulty:'easy',stage:34,hold:true});f.resolve();await flush();assert.equal(f.state.hold,true);

 const locked=fixture();locked.state.stage=20;locked.state.best=29;locked.state.adventure.tracks.normal={stage:20,cleared:19};locked.state.adventure.tracks.easy={stage:5,cleared:19};locked.render();assert(locked.query('[data-world-difficulty="nightmare"]').disabled);assert(locked.query('[data-world-difficulty="hell"]').disabled);assert(locked.query('[data-world-difficulty="corruption"]').disabled);locked.query('[data-world-difficulty="nightmare"]').click();assert.equal(locked.requests.length,0);assert.equal(locked.get('world-region-selection').attributes['aria-labelledby'],'world-difficulty-normal');
 locked.setBusy(true);assert(locked.get('world-challenge').disabled);locked.get('world-challenge').click();assert.equal(locked.requests.length,0);locked.setBusy(false);
 locked.setLoaded(false);assert(locked.get('world-challenge').disabled);assert(locked.get('world-farm').disabled);assert(locked.get('world-auto-advance').disabled);assert(locked.get('world-map-notice').textContent.includes('불러오는 중'));locked.setLoaded(true);assert(!locked.get('world-challenge').disabled);

 const held=fixture({hold:true});assert.equal(held.get('world-auto-advance').checked,false,'the real h does not create checked=false HTML attributes');held.get('world-auto-advance').checked=true;held.get('world-auto-advance').emit('change');assert.deepEqual(held.requests[0].args,{hold:false});assert.equal(held.requests[0].type,'hold');assert(held.get('world-auto-advance').disabled);assert.equal(held.get('world-auto-advance').checked,true,'pending checkbox reflects requested hold');held.resolve();await flush();assert.equal(held.state.hold,false);assert.equal(held.get('world-auto-advance').checked,true);
 held.get('world-auto-advance').checked=false;held.get('world-auto-advance').emit('change');held.requests.at(-1).reject(Error('저장 실패 <img src=x>'));await flush();assert.equal(held.get('world-auto-advance').checked,true,'failed toggle restores the server setting');assert(held.get('world-map-notice').textContent.includes('저장 실패 <img src=x>'));assert(!held.all().some(node=>node.tagName==='IMG'),'server error is text, never injected HTML');

 const failure=fixture();failure.get('world-challenge').click();failure.requests.at(-1).resolve(undefined);await flush();assert.equal(failure.navigation.length,0,'swallowed app action failure never enters battle');assert(failure.get('world-map-notice').textContent.includes('저장하지 못했어요'));assert(!failure.get('world-challenge').disabled);
 const absent=fixture({tab:'battle'}),beforeViews=absent.views();absent.render();assert.equal(absent.views(),beforeViews);absent.open();assert.equal(absent.get('world-expedition-title').textContent,'1번째 원정');
 const safe=fixture({unsafe:true});assert(safe.get('world-route-title').textContent.includes('<img'));assert(!safe.all().some(node=>node.tagName==='IMG'),'region names are DOM text');
 const keyboard=fixture();let prevented=false;keyboard.query('[data-world-difficulty="normal"]').emit('keydown');keyboard.all().find(node=>node.className==='world-difficulty-tabs').emit('keydown',{target:keyboard.query('[data-world-difficulty="normal"]'),key:'ArrowLeft',preventDefault(){prevented=true;}});assert(prevented);assert.equal(keyboard.get('world-region-selection').attributes['aria-labelledby'],'world-difficulty-easy');assert.equal(keyboard.requests.length,0);assert.equal(keyboard.document.activeElement.dataset.worldDifficulty,'easy');
 console.log('PASS world atlas UI: 3 regions/10 nodes/5 difficulties, single regional boss gate, shared locks, local previews, saved tracks, expedition gates, explicit challenge/farm commits, pending/error/hold safety, keyboard focus, text safety, and 30 hidden snapshots without DOM work.');
})().catch(error=>{console.error(error);process.exitCode=1;});
