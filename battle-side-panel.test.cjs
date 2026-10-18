/* Real drawer and host switchTab/frame with inert original pages; no browser or save. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');let checks=0;
function check(value,message){assert(value,message);checks++;}
function fixture(){
 let doc;const routes=[],renders=[],actions=[],navCalls=[],draws=[],resets=[];let quoteCancels=0,menuOpens=0;
 class Node{
  constructor(tag='div',text=''){this.tagName=tag.toUpperCase();this.nodeType=tag==='#comment'?8:tag==='#text'?3:1;this.children=[];this.parentNode=null;this.dataset={};this.attributes={};this.listeners={};this.textContent=text;this.hidden=false;this.disabled=false;this.open=false;this.scrollTop=0;const classes=new Set();this.classList={toggle:(key,on)=>on?classes.add(key):classes.delete(key),contains:key=>classes.has(key)};Object.defineProperty(this,'className',{get:()=>[...classes].join(' '),set:value=>{classes.clear();String(value).split(/\s+/).filter(Boolean).forEach(key=>classes.add(key));}});}
  get parentElement(){return this.parentNode;}get isConnected(){return this===doc.body||!!this.parentNode?.isConnected;}
  appendChild(node){node.remove();node.parentNode=this;this.children.push(node);return node;}append(...nodes){nodes.forEach(node=>this.appendChild(node));}
  insertBefore(node,reference){if(!reference)return this.appendChild(node);assert(reference.parentNode===this);node.remove();node.parentNode=this;this.children.splice(this.children.indexOf(reference),0,node);return node;}
  remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(node=>node!==this);this.parentNode=null;}}
  setAttribute(key,value){this.attributes[key]=String(value);if(key==='id')this.id=String(value);if(key.startsWith('data-'))this.dataset[key.slice(5).replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase())]=String(value);}
  getAttribute(key){return this.attributes[key]??null;}removeAttribute(key){delete this.attributes[key];if(key.startsWith('data-'))delete this.dataset[key.slice(5).replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase())];}
  matches(selector){if(this.nodeType!==1)return false;const pieces=selector.trim().split(/\s+/);if(pieces.length>1){if(!this.matches(pieces.pop()))return false;return !!this.parentNode?.closest(pieces.join(' '));}const not=selector.match(/:not\(([^)]+)\)/);if(not&&this.matches(not[1]))return false;selector=selector.replace(/:not\([^)]+\)/g,'');const id=selector.match(/#([\w-]+)/),cls=selector.match(/\.([\w-]+)/),tag=selector.match(/^\w+/);if(id&&id[1]!==this.id||cls&&!this.classList.contains(cls[1])||tag&&tag[0].toUpperCase()!==this.tagName)return false;for(const [,key,value]of selector.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)){const actual=key==='hidden'?this.hidden?'':null:key==='open'?this.open?'':null:this.getAttribute(key);if(actual===null||value!==undefined&&actual!==value)return false;}return true;}
  closest(selector){return this.matches(selector)?this:this.parentNode?.closest(selector)||null;}all(){return this.children.flatMap(node=>[node,...node.all()]);}querySelectorAll(selector){return this.all().filter(node=>node.matches(selector));}querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
  addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);}emit(name,event={}){event.target??=this;event.defaultPrevented??=false;event.preventDefault=()=>event.defaultPrevented=true;for(const fn of this.listeners[name]||[])fn(event);return event;}click(){if(!this.disabled)this.emit('click');}focus(){doc.activeElement=this;}
 }
 const body=new Node('body');doc={body,activeElement:body,hidden:false,createComment:text=>new Node('#comment',text),getElementById:id=>[body,...body.all()].find(node=>node.id===id)||null,querySelector:selector=>body.querySelector(selector),querySelectorAll:selector=>body.querySelectorAll(selector),addEventListener:(...args)=>body.addEventListener(...args)};
 function h(tag,props={},...children){const node=new Node(tag);for(const [key,value]of Object.entries(props)){if(key==='className')node.className=value;else if(key==='hidden')node.hidden=value;else if(key==='type')node.type=value;else node.setAttribute(key,value);}for(const child of children.flat())if(child!==null&&child!==undefined)node.appendChild(typeof child==='string'?new Node('#text',child):child);return node;}
 const frame=h('main',{className:'game-window'}),host=h('div',{id:'game-content'}),dock=h('nav',{className:'adventure-navigation'});frame.setAttribute('data-screen','battle');frame.append(host,dock);body.append(frame);
 const pages={},ids=['lobby','battle','inventory','craft','classes','loot','saints','gacha','missions','fusion','more','companions','journey','skills','regions','school'];for(const id of ids){const page=pages[id]=h('section',{id:id+'-view',className:'panel page',hidden:id!=='battle'},h('h2',{},id));host.append(page);}
 const canvas=h('canvas',{id:'original-canvas'});pages.battle.append(h('div',{id:'scene'},canvas));
 for(const tab of ['battle','companions','skills','inventory','more'])dock.append(h('button',{'data-tab':tab},tab));
 for(const [tab,id]of [['companions','deploy'],['skills','skill-invest'],['inventory','original-equip']]){const control=h('button',{id});control.addEventListener('click',()=>actions.push({tab,id}));pages[tab].append(control);}
 const modal=h('dialog',{id:'existing-confirm'});body.append(modal);
 const sandbox={document:doc,RPGUI:{h},SkillTreeUI:{setView(view){navCalls.push('growth:'+view);}},console,$:id=>doc.getElementById(id),GameWindow:{activate(tab){routes.push(tab);frame.setAttribute('data-screen',tab);}},BattleArt:{reset:value=>resets.push(value),draw:state=>draws.push(state),snapshot:()=>({})},BattleHUD:{update(){}},sprite(){},battleHUD(){},renderTabs:renders,FantasyUI:{openMenu(){menuOpens++;},closeMenu(){},afterNavigate(tab){navCalls.push(tab);}},LobbyUI:{afterNavigate(tab){navCalls.push('lobby:'+tab);},isBattleVisible:tab=>tab==='lobby'||tab==='battle'},InventoryUI:{cancelQuote(){quoteCancels++;}},SchoolUI:{focusRecruitment(){navCalls.push('recruitment');}},requestAnimationFrame(){},setInterval(){},poll(){}};
 sandbox.globalThis=sandbox;vm.createContext(sandbox);vm.runInContext(read('battle-side-panel.js'),sandbox,{filename:'battle-side-panel.js'});
 vm.runInContext("let activeTab='battle',state={heroes:[{id:1}]},bossAttemptState=null;const mainTabs=['lobby','battle','inventory','missions','gacha','more'];let tutorialNavigation=false;function render(){renderTabs.push(activeTab);BattleSidePanel.sync(activeTab);}\n"+read('farming-app.js').match(/^function switchTab\(tab\).+$/m)[0],sandbox);
 const go=tab=>vm.runInContext('switchTab('+JSON.stringify(tab)+')',sandbox),active=()=>vm.runInContext('activeTab',sandbox),get=id=>doc.getElementById(id),ui=sandbox.BattleSidePanel;
 return {sandbox,doc,body,frame,host,dock,pages,modal,canvas,go,active,get,ui,routes,renders,actions,navCalls,draws,resets,get quoteCancels(){return quoteCancels;},get menuOpens(){return menuOpens;}};
}
{
 const f=fixture(),order=f.host.children.map(node=>node.id),page=f.pages.companions,opener=f.dock.querySelector('[data-tab="companions"]');page.scrollTop=41;opener.focus();f.go('companions');
 check(f.ui.isOpen()&&f.ui.current==='companions'&&f.active()==='companions','battle companion selection retains the actual companion controller context');
 check(f.get('battle-side-panel-content').children.length===1&&page.parentNode===f.get('battle-side-panel-content'),'drawer borrows exactly the original page rather than cloning or creating a controller');
 check(!f.pages.battle.hidden&&!page.hidden&&f.frame.dataset.screen==='battle'&&f.frame.dataset.battlePanel==='companions','native battle and one selected management page are visible together');
 check(f.body.querySelectorAll('#companions-view').length===1&&f.body.querySelectorAll('canvas').length===1&&f.get('original-canvas')===f.canvas,'page IDs and the original Phaser canvas remain unique');
 check(f.get('battle-side-panel').querySelectorAll('nav').length===0,'drawer header does not duplicate the five existing battle navigation controls');
 check(f.resets.length===0&&f.ui.isBattleVisible('companions'),'opening management never resets the battle timeline');
 check(f.doc.activeElement===f.get('battle-side-panel-title')&&page.scrollTop===0,'drawer entry focuses its title and starts its own content at the top');
 f.get('deploy').focus();f.get('battle-side-panel-content').scrollTop=90;for(let n=0;n<4;n++)f.ui.sync('companions');check(f.doc.activeElement===f.get('deploy')&&f.get('battle-side-panel-content').scrollTop===90,'polling keeps user focus and drawer scroll position');
 f.get('deploy').click();check(f.actions.length===1&&f.actions[0].id==='deploy','the existing original companion control still handles its own action');
 f.get('battle-side-panel-close').click();check(!f.ui.isOpen()&&f.active()==='battle'&&f.get('battle-side-panel').hidden,'close returns directly to the existing battle');
 check(page.parentNode===f.host&&page.hidden&&page.scrollTop===41&&JSON.stringify(f.host.children.map(node=>node.id))===JSON.stringify(order),'close restores the exact original DOM position and previous regular-page scroll');
 check(f.doc.activeElement===opener&&f.resets.length===0,'close restores the trigger focus without restarting battle');
}
{
 const f=fixture();for(const tab of ['companions','skills','inventory','more','skills']){const previous=f.ui.current;f.go(tab);check(f.ui.current===tab&&f.get('battle-side-panel-content').children.length===1&&f.get(tab+'-view').parentNode===f.get('battle-side-panel-content'),'one drawer switches to the existing '+tab+' page');if(previous&&previous!==tab)check(f.pages[previous].parentNode===f.host&&f.pages[previous].hidden,'the previous '+previous+' page is returned before replacement');}
 check(f.menuOpens===0&&f.renders.includes('more'),'battle menu uses its existing page in the same drawer rather than a second modal');
 f.get('skill-invest').click();f.go('inventory');f.get('original-equip').click();check(f.actions.map(row=>row.id).join(',')==='skill-invest,original-equip','skill and equipment controls are the same live nodes after repeated panel switches');
 f.go('inventory');check(f.get('battle-side-panel-content').children.length===1&&f.body.querySelectorAll('#inventory-view').length===1,'reselecting the active panel creates neither duplicate pages nor duplicate containers');
 f.go('not-a-route');check(f.ui.current==='inventory'&&f.active()==='inventory','unknown routes do not disturb current management');
 f.go('school');check(!f.ui.isOpen()&&f.pages.inventory.parentNode===f.host&&f.frame.dataset.screen==='school'&&f.pages.battle.hidden,'a regular external destination restores borrowed management DOM before leaving battle');
 check(f.resets.length===1,'leaving battle for a normal external page preserves the original timeline reset rule');
}
{
 const f=fixture();f.go('lobby');f.go('companions');check(!f.ui.isOpen()&&f.frame.dataset.screen==='companions'&&f.pages.companions.parentNode===f.host&&!f.pages.companions.hidden&&f.pages.battle.hidden,'management reached from the lobby remains the original full page');
 f.go('school');f.go('inventory');check(!f.ui.isOpen()&&f.frame.dataset.screen==='inventory'&&f.pages.inventory.parentNode===f.host,'management reached from school remains the original full page');
 f.go('lobby');f.go('more');check(f.menuOpens===1&&!f.ui.isOpen()&&f.active()==='lobby','non-battle menu keeps the existing FantasyUI modal flow');
}
{
 const f=fixture();f.go('skills');f.modal.open=true;const first=f.body.emit('keydown',{key:'Escape'});check(!first.defaultPrevented&&f.ui.isOpen(),'Escape leaves an existing native confirmation in charge');f.modal.open=false;
 f.body.emit('keydown',{key:'Escape',defaultPrevented:true});check(f.ui.isOpen(),'already handled keyboard input cannot close management');
 const last=f.body.emit('keydown',{key:'Escape'});check(last.defaultPrevented&&!f.ui.isOpen()&&f.active()==='battle','Escape closes only the drawer when no native dialog owns the key');
}
{
 const f=fixture();f.go('skills');const source=read('farming-app.js').match(/^let lastFrame=0,lastTutorialUI=0;function frame\(now\).+$/m)[0];vm.runInContext(source,f.sandbox);vm.runInContext('frame(1000)',f.sandbox);check(f.draws.length===1,'the real host frame keeps advancing the native battle while skill management is visible');
 f.go('battle');vm.runInContext('frame(1200)',f.sandbox);check(f.draws.length===2,'closing management continues the same battle frame loop');f.go('lobby');f.go('skills');vm.runInContext('frame(1400)',f.sandbox);check(f.draws.length===2,'ordinary full-page skill management does not pretend to show a battle');
}
{
 const f=fixture(),stats=f.get('battle-side-panel').querySelector('[data-battle-settings="stats"]'),skills=f.get('battle-side-panel').querySelector('[data-battle-settings="skills"]'),formation=f.get('battle-side-panel').querySelector('[data-battle-settings="companions"]');
 f.ui.openSection('stats',{toggle:true});check(f.active()==='skills'&&f.ui.section==='stats'&&f.navCalls.includes('growth:stats'),'stat dock borrows the real skill page and opens its existing stat allocator');
 check(stats.getAttribute('aria-selected')==='true'&&skills.getAttribute('aria-selected')==='false','settings header reflects the real selected growth pane');
 skills.click();check(f.ui.section==='skills'&&f.active()==='skills'&&f.navCalls.at(-1)==='growth:skills','skill header changes only the existing growth pane');
 formation.click();check(f.ui.section==='companions'&&f.pages.companions.parentNode===f.get('battle-side-panel-content'),'formation header reuses the existing formation save controls');
 f.ui.openSection('companions',{toggle:true});check(!f.ui.isOpen()&&f.active()==='battle','repeating the active floating dock closes the settings overlay');
 f.ui.openSection('stats',{toggle:true});f.get('battle-side-panel-close').click();f.ui.openSection('skills',{toggle:true});check(f.ui.section==='skills'&&f.get('battle-side-panel-content').children.length===1&&f.resets.length===0,'reopening a different section preserves the original single-canvas battle lifecycle');
}
{
 const html=read('game-v2.html');check(html.includes('href="battle-side-panel.css"')&&html.indexOf('src="battle-side-panel.js"')<html.indexOf('src="farming-app.js"'),'drawer presentation loads once before its existing host navigation');
 check((html.match(/src="battle-side-panel.js"/g)||[]).length===1,'the drawer has one loaded controller');
}
console.log(JSON.stringify({status:'PASS',checks,scope:'actual drawer, switchTab and frame; original page identity, focus, Escape, lobby/school boundaries and continuous single-canvas battle; no API/save/browser'}));
