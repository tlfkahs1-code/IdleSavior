/* Actual tutorial handlers on an inert DOM: no account, renderer or network. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
let checks=0;function check(value,message){assert(value,message);checks++;}
function view(status='ready',extra={}){return {version:1,status,required:!['exempt','completed'].includes(status),canStart:status==='ready',canRestart:status==='invalid',canFinish:false,canSchool:status==='result',heroId:1,heroUuid:'server-hero-1',runId:status==='ready'?null:'run-1',phase:status==='ready'?0:status==='running'?1:2,battle:null,packets:[],result:status==='result'||status==='completed'?{winner:'professor',loser:'player'}:null,systemInstruction:'',presenterView:null,...extra};}
function fixture(initial=view(),job='warrior',initialRevision=1){
 let document,htmlWrites=0;const actions=[];
 class Element{
  constructor(tag='div',text=''){this.tagName=tag.toUpperCase();this.nodeType=tag==='#text'?3:1;this._text=text;this.children=[];this.parentElement=null;this.attributes={};this.dataset={};this.className='';this.hidden=false;this.disabled=false;this.inert=false;this.open=false;this.listeners=new Map();this.closes=0;}
  get textContent(){return this._text;}set textContent(value){this._text=String(value);for(const child of this.children)child.parentElement=null;this.children=[];}
  get isConnected(){return this===document.body||!!this.parentElement?.isConnected;}
  set innerHTML(value){htmlWrites++;throw Error('Tutorial must render literal text');}
  setAttribute(key,value){this.attributes[key]=String(value);if(key==='id')this.id=String(value);if(key.startsWith('data-'))this.dataset[key.slice(5).replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase())]=String(value);}
  getAttribute(key){return this.attributes[key]??null;}
  appendChild(child){child.parentElement=this;this.children.push(child);return child;}
  all(){return this.children.flatMap(child=>[child,...child.all()]);}
  contains(node){return node===this||this.all().includes(node);}
  matches(selector){if(this.nodeType!==1)return false;const not=selector.match(/:not\(([^)]+)\)/);if(not&&this.matches(not[1]))return false;selector=selector.replace(/:not\([^)]+\)/g,'');const id=selector.match(/#([\w-]+)/),tag=selector.match(/^\w+/);if(id&&id[1]!==this.id||tag&&tag[0].toUpperCase()!==this.tagName)return false;for(const[,key,value]of selector.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)){const actual=key==='hidden'?this.hidden?'':null:key==='open'?this.open?'':null:this.getAttribute(key);if(actual===null||value!==undefined&&actual!==value)return false;}return true;}
  querySelectorAll(selector){return this.all().filter(child=>child.matches(selector));}
  querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
  closest(selector){return this.matches(selector)?this:this.parentElement?.closest(selector)||null;}
  addEventListener(type,listener){this.listeners.set(type,[...(this.listeners.get(type)||[]),listener]);}
  emit(type,event={}){event.target??=this;event.defaultPrevented??=false;event.preventDefault=()=>{event.defaultPrevented=true;};event.stopImmediatePropagation=()=>{event.stopped=true;};return {event,promise:Promise.all((this.listeners.get(type)||[]).map(listener=>listener(event)))};}
  focus(){if(this.hidden||this.disabled)return;for(let node=this;node;node=node.parentElement)if(node.inert)return;document.activeElement=this;document.body.emit('focusin',{target:this});}
  close(){this.open=false;this.closes++;}
 }
 const body=new Element('body');document={body,activeElement:body,createElement:tag=>new Element(tag),createTextNode:text=>new Element('#text',text),getElementById:id=>[body,...body.all()].find(node=>node.id===id)||null,querySelector:selector=>body.querySelector(selector),querySelectorAll:selector=>body.querySelectorAll(selector),addEventListener:(...args)=>body.addEventListener(...args)};
 const frame=new Element('main'),menu=new Element('button'),modal=new Element('dialog'),preserved=new Element('aside');frame.appendChild(menu);preserved.inert=true;body.appendChild(frame);body.appendChild(modal);body.appendChild(preserved);menu.focus();
 const current={revision:initialRevision,busy:false,visual:null,state:{heroes:[{id:1,uuid:'server-hero-1',job,tier:1,level:1,hp:100}],party:[1],gold:720,kills:0,best:1}},calls={battle:0,school:0};
 const hooks={getContext:()=>current,isBusy:()=>current.busy,getVisual:()=>current.visual,showBattle(){calls.battle++;},goSchool(){calls.school++;},action(type,args){return new Promise((resolve,reject)=>actions.push({type,args,resolve,reject}));}};
 const sandbox={document,console};vm.createContext(sandbox);vm.runInContext(read('professor-tutorial-ui.js'),sandbox);if(initial)sandbox.ProfessorTutorialUI.observe({revision:initialRevision,professorTutorial:initial});sandbox.ProfessorTutorialUI.init(hooks);
 const get=id=>document.getElementById(id),text=node=>[node.textContent,...node.children.map(text)].join(' '),click=({force=false}={})=>!force&&get('professor-tutorial-action').disabled?Promise.resolve():get('professor-tutorial-action').emit('click').promise;
 function update(value,revision=current.revision+1){const accepted=sandbox.ProfessorTutorialUI.observe({revision,professorTutorial:value});if(accepted)current.revision=revision;sandbox.ProfessorTutorialUI.render();return accepted;}
 return {ui:sandbox.ProfessorTutorialUI,current,hooks,calls,actions,document,frame,menu,modal,preserved,get,text,click,update,get htmlWrites(){return htmlWrites;}};
}
(async()=>{
 for(const job of ['warrior','priest','knight']){
  const f=fixture(view(),job),saved=JSON.stringify(f.current.state);check(f.ui.required()&&!f.get('professor-tutorial').hidden&&f.frame.inert,'new '+job+' sees required ready instructions');
  check(f.text(f.get('professor-tutorial')).includes('정준권 교수의 첫 모의전')&&f.text(f.get('professor-tutorial')).includes('전투는 자동으로 진행됩니다.')&&f.get('professor-tutorial-action').textContent==='모의전 시작','ready '+job+' uses only approved title and instruction');
  check(f.actions.length===0&&f.document.activeElement===f.get('professor-tutorial-title'),'opening '+job+' focuses instructions without automatic battle');
  const task=f.click();await f.click({force:true});check(f.actions.length===1&&f.actions[0].type==='professor-tutorial','one explicit '+job+' start is sent');assert.deepEqual(JSON.parse(JSON.stringify(f.actions[0].args)),{verb:'start',heroId:1});checks++;
  check(f.get('professor-tutorial-action').disabled&&f.text(f.get('professor-tutorial-status')).includes('저장'),'pending '+job+' prevents duplicate starts visibly');
  f.update(view('running'));check(f.get('professor-tutorial').hidden&&!f.get('professor-tutorial-progress').hidden&&!f.frame.inert&&f.preserved.inert&&f.calls.battle===1,'running '+job+' restores original inert state and shows the existing battle once');
  f.ui.render();f.update(view('running',{phase:1}));check(f.calls.battle===1&&f.actions.length===1,'polling '+job+' does not navigate or request extra battle actions');
  f.actions[0].resolve({message:'모의전 시작'});await task;check(JSON.stringify(f.current.state)===saved,'presentation never predicts '+job+' HP, gold, kills or growth');
  f.update(view('result'));check(f.get('professor-tutorial').hidden&&f.calls.school===0&&f.text(f.get('professor-tutorial-progress')).includes('마지막 반격'),'server result waits for observed '+job+' counter presentation');
  f.current.visual={runId:'other-run',complete:true};f.ui.render();check(f.get('professor-tutorial').hidden,'wrong run visual completion cannot release '+job+' result');
  f.current.visual={runId:'run-1',complete:true};f.ui.render();check(!f.get('professor-tutorial').hidden&&f.frame.inert&&f.get('professor-tutorial-progress').hidden,'matching completed '+job+' counter opens result');
  check(f.get('professor-tutorial-title').textContent==='모의전 종료'&&f.get('professor-tutorial-outcome').textContent==='정준권 교수 승리'&&f.get('professor-tutorial-dialogue').textContent==='약해 역시 마탑 사무직들…','result '+job+' uses the exact approved ending and quote');
  check(f.get('professor-tutorial-action').textContent==='학교로 이동'&&f.get('professor-tutorial').querySelectorAll('button').length===1,'result '+job+' offers only school transition');
  const school=f.click();await f.click({force:true});check(f.actions.length===2&&f.calls.school===0,'school '+job+' remains pending until server confirmation');assert.deepEqual(JSON.parse(JSON.stringify(f.actions[1].args)),{verb:'school',heroId:1,runId:'run-1'});checks++;
  f.update(view('completed'));f.actions[1].resolve({message:'학교 이동'});await school;check(!f.ui.required()&&f.get('professor-tutorial').hidden&&!f.frame.inert&&f.preserved.inert&&f.calls.school===1,'confirmed '+job+' completion navigates to school once without auto accepting a mission');
  await f.click({force:true});check(f.actions.length===2&&f.calls.school===1,'completed '+job+' cannot repeat school transition');
 }
 {
  const f=fixture();for(const type of ['click','pointerdown']){const event=f.document.body.emit(type,{target:f.menu}).event;check(event.defaultPrevented&&event.stopped,'ready blocks outside '+type+' actions');}
  for(const key of ['Escape','Tab']){const event=f.document.body.emit('keydown',{key}).event;check(event.defaultPrevented&&event.stopped,'ready traps '+key+' without dismissal');}
  f.menu.focus();check(f.document.activeElement===f.get('professor-tutorial-title')||f.document.activeElement===f.get('professor-tutorial-action'),'ready keeps focus inside its mandatory overlay');f.modal.open=true;f.ui.render();check(!f.modal.open&&f.modal.closes===1,'native dialog cannot cover the tutorial instructions');
  f.update(view('running'));for(const type of ['click','pointerdown']){const event=f.document.body.emit(type,{target:f.menu}).event;check(event.defaultPrevented&&event.stopped,'running blocks ordinary '+type+' without inert battle canvas');}for(const key of ['Escape','Tab','Enter',' ','ArrowRight']){const event=f.document.body.emit('keydown',{key}).event;check(event.defaultPrevented&&event.stopped,'running blocks ordinary '+key+' navigation');}
  f.menu.focus();check(f.document.activeElement===f.get('professor-tutorial-progress')&&!f.frame.inert,'running returns keyboard focus to progress while battle remains available to the host');
 }
 for(const status of ['exempt','completed','awaiting_choice']){
  const f=fixture(view(status));check(!f.ui.required()&&f.get('professor-tutorial').hidden&&f.get('professor-tutorial-progress').hidden&&!f.frame.inert&&f.calls.battle===0&&f.actions.length===0,status+' account receives no tutorial or mutation');const event=f.document.body.emit('keydown',{key:'Escape'}).event;check(!event.defaultPrevented,status+' leaves normal input intact');
 }
 {
  const f=fixture(view('result'));check(!f.get('professor-tutorial').hidden&&!f.get('professor-tutorial-action').disabled&&f.calls.battle===0,'reconnected saved result displays immediately without replaying battle');
  const task=f.click();f.actions[0].resolve({message:'요청 완료'});await task;check(f.ui.required()&&f.get('professor-tutorial-action').disabled&&f.calls.school===0,'unconfirmed school success cannot navigate or repeat');
  f.update(view('completed'));check(!f.ui.required()&&f.calls.school===1&&f.actions.length===1,'later confirmed completion honors the school request without inventing another request');
 }
 for(const status of ['ready','result','invalid'])for(const failure of ['error','reject']){
  const f=fixture(view(status)),task=f.click(),message='서버 원문 '+status+' 오류';if(failure==='error')f.actions[0].resolve({error:message});else f.actions[0].reject(Error(message));await task;check(f.ui.required()&&!f.get('professor-tutorial-action').disabled&&f.text(f.get('professor-tutorial-status')).includes(message)&&f.text(f.get('professor-tutorial-status')).includes('다시 시도'),'exact '+failure+' for '+status+' stays visible and permits explicit retry');check(f.calls.school===0&&f.actions.length===1,'failed '+status+' never navigates or retries automatically');
 }
 {
  const f=fixture(view('invalid'));check(f.get('professor-tutorial-instruction').textContent==='비정상 전투 결과가 확인되었습니다. 모의전을 다시 시작해 주세요.'&&f.get('professor-tutorial-dialogue').hidden,'invalid result uses the exact retry instruction without a victory quote');const task=f.click();assert.deepEqual(JSON.parse(JSON.stringify(f.actions[0].args)),{verb:'restart',heroId:1,runId:'run-1'});checks++;f.update(view('running',{runId:'run-2',phase:0}));f.actions[0].reject(Error('이전 실행의 늦은 오류'));await task;check(f.get('professor-tutorial').hidden&&f.calls.battle===1&&!f.text(f.get('professor-tutorial-status')).includes('늦은'),'new run ignores previous retry response errors');
 }
 {
  const f=fixture(),task=f.click();f.update(view('exempt'));f.menu.focus();f.actions[0].reject(Error('늦은 시작 오류'));await task;check(!f.ui.required()&&!f.frame.inert&&f.document.activeElement===f.menu&&!f.text(f.get('professor-tutorial-status')).includes('늦은'),'late start failure cannot reopen exempt accounts or steal current focus');
  check(!f.update(view(),1)&&!f.update(view(),f.current.revision)&&!f.ui.required(),'older or same-revision required status cannot undo confirmed exemption');
 }
 for(const [status,permission]of [['ready','canStart'],['result','canSchool'],['invalid','canRestart']]){
  const f=fixture(view(status,{[permission]:false}));await f.click({force:true});check(f.get('professor-tutorial-action').disabled&&f.actions.length===0,'server '+permission+' is required for '+status);f.update(view(status,{[permission]:undefined}));await f.click({force:true});check(f.actions.length===0,'missing '+permission+' cannot authorize an action');
 }
 {
  const f=fixture();f.current.revision=20;f.ui.render();await f.click({force:true});check(f.actions.length===0&&f.get('professor-tutorial-action').disabled&&f.text(f.get('professor-tutorial-status')).includes('새로 불러오는'),'host/view revision mismatch blocks stale tutorial actions');f.current.revision=1;f.current.busy=true;f.ui.render();check(f.get('professor-tutorial-action').disabled&&f.text(f.get('professor-tutorial-status')).includes('요청 처리 중'),'host busy blocks tutorial actions with a visible reason');
  check(!f.update(view('result',{result:{winner:'player',loser:'professor'}}))&&!f.update(view('result',{result:null}))&&f.get('professor-tutorial-outcome').hidden,'unverified result cannot invent professor victory');check(!f.update(view('ready',{required:false}))&&!f.update({...view(),version:99})&&f.ui.required(),'malformed required/version cannot dismiss mandatory tutorial');
 }
 {
  const incoming=view('running',{packets:[{sequence:1,enemy:{name:'정준권 교수'},attacks:[]}]}),f=fixture(incoming);incoming.phase=2;incoming.runId='external';incoming.packets.push({sequence:2});f.ui.render();check(f.get('professor-tutorial-progress').dataset.runId==='run-1'&&f.calls.battle===1,'caller mutation cannot rewrite the copied authoritative run');
  check(f.htmlWrites===0&&f.get('professor-tutorial').querySelectorAll('img').length===0&&f.get('professor-tutorial').querySelectorAll('canvas').length===0,'tutorial controls add no art, engine canvas or HTML interpolation');f.ui.init(f.hooks);check(f.document.querySelectorAll('#professor-tutorial').length===1&&f.calls.battle===1,'repeated initialization does not duplicate controls or restart battle');
 }
 {
  const f=fixture(null);check(!f.ui.required()&&f.actions.length===0&&f.get('professor-tutorial').hidden,'missing tutorial view does not guess a new account or start battle');const css=read('professor-tutorial-ui.css');check(/min-height:48px/.test(css)&&/pointer-events:none/.test(css)&&!/(?:url\(|@import)/.test(css),'plain tutorial controls preserve battle pointer layout and add no external assets');
 }
 {
  const Backend=require('./professor-tutorial.cjs');
  for(const job of ['warrior','priest','knight']){
   const hero={id:1,uuid:'00112233-4455-4677-8899-aabbccddeeff',job,tier:1,level:1,xp:0,cooldown:3,gear:{},source:'starter'},state={heroes:[],party:[],gold:720};Backend.initialize(state);
   const f=fixture(Backend.view(state),job);check(!f.ui.required()&&f.get('professor-tutorial').hidden,'actual awaiting_choice server view delegates '+job+' to first selection');
   state.heroes=[hero];state.party=[1];state.starterSelection={version:1,status:'selected',selectedJob:job};Backend.bindSelected(state,hero);f.update(Backend.view(state));check(f.ui.required()&&!f.get('professor-tutorial-action').disabled,'actual bound '+job+' server view enables start');
   const task=f.click();Backend.perform(state,JSON.parse(JSON.stringify(f.actions[0].args)),1000);f.update(Backend.view(state));f.actions[0].resolve({message:'시작'});await task;
   Backend.settle(state,5000);f.update(Backend.view(state));check(state.professorTutorial.packets.length===2&&f.get('professor-tutorial').hidden,'actual two '+job+' combat packets still wait for presentation');
   f.current.visual={runId:state.professorTutorial.runId,complete:true};f.ui.render();check(!f.get('professor-tutorial-action').disabled,'actual verified '+job+' result enables school after presentation');
   const school=f.click();Backend.perform(state,JSON.parse(JSON.stringify(f.actions[1].args)),5000);f.update(Backend.view(state));f.actions[1].resolve({message:'학교'});await school;check(f.calls.school===1&&!f.ui.required()&&state.gold===720&&hero.level===1&&hero.uuid==='00112233-4455-4677-8899-aabbccddeeff','actual '+job+' completed snapshot routes once without economic or identity changes');
  }
 }
 console.log(JSON.stringify({status:'PASS',checks,scope:'actual ProfessorTutorialUI handlers, pure server views and deferred responses on an inert DOM; no account, save, renderer or network'}));
})().catch(error=>{console.error(error);process.exitCode=1;});
