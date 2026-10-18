'use strict';
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
let doc,drawn=[];
class Node {
 constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.dataset={};this.attributes={};this.listeners={};this.open=false;this.isConnected=true;this.hidden=false;}
 append(...nodes){for(const node of nodes.flat()){if(node==null||node===false)continue;this.children.push(node instanceof Node?node:new Text(String(node)));}}
 replaceChildren(...nodes){this.children=[];this.append(...nodes);}
 set textContent(value){this.replaceChildren(String(value));}get textContent(){return this.children.map(n=>n.textContent).join('');}
 setAttribute(name,value){this.attributes[name]=String(value);if(name==='id')this.id=String(value);if(name.startsWith('data-'))this.dataset[name.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(value);}
 addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);}emit(name,event={}){for(const fn of this.listeners[name]||[])fn(event);}
 showModal(){this.open=true;}close(){this.open=false;this.emit('close');}focus(){doc.activeElement=this;}
 getContext(){return {clearRect(){}};}getBoundingClientRect(){return {left:0,right:900,top:0,bottom:800};}
 closest(){return this;}scrollIntoView(){this.scrolled=true;}querySelector(){return this.children[0];}
}
class Text extends Node{constructor(value){super('#text');this.value=value;}get textContent(){return this.value;}set textContent(value){this.value=String(value);}}
const frame=new Node('main'),menuButton=new Node('button'),crest=new Node(),settings=new Node('details'),log=new Node('details');
settings.append(new Node('summary'));log.append(new Node('summary'));menuButton.setAttribute('data-tab','more');
const menuTriggers=[menuButton];
doc={body:{classList:{add(){}}},activeElement:menuButton,querySelector(selector){return {'.game-window':frame,'.crest':crest,'.battle-options':settings,'.battle-log':log}[selector]||null;},querySelectorAll(){return menuTriggers;}};
function h(tag,attributes,...children){const node=new Node(tag);for(const [key,value] of Object.entries(attributes||{})){if(key.startsWith('on'))node.addEventListener(key.slice(2),value);else if(key==='hidden')node.hidden=value;else if(key==='className')node.className=value;else node.setAttribute(key,value);}node.append(...children);return node;}
const context={document:doc,window:null,RPGUI:{h,Icon:()=>h('svg')},IdleEngine:{title:hero=>hero.name,need:()=>100,stats:hero=>({attack:hero.attack})},CharacterSprites:{draw:(ctx,hero)=>drawn.push(hero.id)}};
context.window=context;vm.createContext(context);
for(const file of ['assets/premium-ui/icons.js','fantasy-ui.js'])vm.runInContext(fs.readFileSync(file,'utf8'),context);
const unsafeClass='"><img src=x onerror=alert(1)> &';
const safeIcon=context.PremiumIcons.svg('companions',unsafeClass);
assert(!safeIcon.includes('<img'),'icon class cannot create injected markup');
assert(safeIcon.includes('&quot;&gt;&lt;img'),'icon class is preserved as escaped text');
assert(safeIcon.includes('&amp;'),'icon class ampersand remains literal');
assert.equal(context.PremiumIcons.svg('__proto__'),context.PremiumIcons.svg('spark'),'inherited names fall back to a known icon');
const all=root=>[root,...root.children.flatMap(all)],dialog=all(frame).find(n=>n.id==='fantasy-menu');
const tiles=all(dialog).filter(n=>n.dataset.menuId);
assert.equal(tiles.length,15);assert.equal(new Set(tiles.map(n=>n.dataset.menuId)).size,15);assert.equal(tiles.find(n=>n.dataset.menuId==='school').dataset.tab,'school');assert.equal(tiles.find(n=>n.dataset.menuId==='skills').dataset.tab,'skills');
assert.equal(tiles.find(n=>n.dataset.menuId==='gacha').dataset.tab,'gacha');
assert.equal(tiles.find(n=>n.dataset.menuId==='craft').dataset.tab,'craft');
assert.equal(tiles.find(n=>n.dataset.menuId==='loot').dataset.tab,'loot');
const snapshot={heroes:[{id:1,name:'첫 동료',tier:1,level:10,xp:10,attack:20},{id:2,name:'<img src=x onerror=alert(1)> 에린',tier:2,level:25,xp:50,attack:30}],party:[1,2],gold:3750,materials:{essence:18},best:45};
const before=JSON.stringify(snapshot);
context.FantasyUI.render(snapshot,2,[{ready:true},{ready:true,owned:true},{ready:true,retired:true}]);
context.FantasyUI.openMenu();assert(dialog.open);assert.equal(menuButton.attributes['aria-expanded'],'true');
assert(dialog.textContent.includes(snapshot.heroes[1].name),'the actual selected hero is shown as text');
assert.equal(drawn.at(-1),2,'portrait receives the selected live hero');
assert.equal(all(tiles.find(n=>n.dataset.menuId==='missions')).find(n=>n.className==='fantasy-badge').textContent,'1개');
assert.equal(JSON.stringify(snapshot),before,'presentation cannot modify the server snapshot');
for(const [key,target] of [['settings',settings],['statistics',log]]){context.FantasyUI.openMenu();const tile=tiles.find(n=>n.dataset.menuId===key);assert.equal(tile.dataset.tab,'journey');dialog.emit('click',{target:tile});context.FantasyUI.closeMenu(false);context.FantasyUI.afterNavigate('journey');assert(!dialog.open,'route selection closes menu before focusing destination');assert(target.open);assert(target.scrolled);assert.equal(doc.activeElement,target.children[0]);}
menuButton.focus();context.FantasyUI.openMenu();
context.FantasyUI.closeMenu();assert(!dialog.open);assert.equal(menuButton.attributes['aria-expanded'],'false');assert.equal(doc.activeElement,menuButton);
context.FantasyUI.openMenu();let prevented=false;dialog.emit('cancel',{preventDefault(){prevented=true;}});assert(prevented);assert(!dialog.open);assert.equal(doc.activeElement,menuButton);
const home=all(dialog).find(n=>n.tagName==='FOOTER').children.find(n=>n.tagName==='BUTTON');home.dataset.tab='lobby';
const lateMenuButton=new Node('button');lateMenuButton.setAttribute('data-tab','more');menuTriggers.push(lateMenuButton);lateMenuButton.focus();context.FantasyUI.openMenu();
assert.equal(home.textContent,'로비로','footer label follows the lobby destination installed by the host');assert.equal(lateMenuButton.attributes['aria-controls'],'fantasy-menu','late battle dock opener is connected to menu');assert.equal(lateMenuButton.attributes['aria-haspopup'],'dialog');assert.equal(lateMenuButton.attributes['aria-expanded'],'true');
dialog.emit('click',{target:tiles.find(n=>n.dataset.menuId==='settings')});context.FantasyUI.closeMenu();assert.equal(doc.activeElement,lateMenuButton,'menu dismissal restores the actual late-created opener');assert.equal(lateMenuButton.attributes['aria-expanded'],'false');
settings.open=false;context.FantasyUI.afterNavigate('journey');assert.equal(settings.open,false,'canceled menu detail does not leak into a later journey navigation');
assert(!all(dialog).some(n=>n.tagName==='IMG'),'host text never creates image markup');
console.log('PASS: fifteen live routes including school and skill training, selected companion safely displayed, real mission badge, unchanged snapshots, route-close/detail focus, late menu openers, matching home label and canceled-detail cleanup.');
