/* DOM + real world-rule regression; no network, database or saved accounts. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),World=require('./world-progression.js');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');let checks=0;
function check(value,label){assert(value,label);checks++;}
function fixture(){
  let document,writes=0,holdClicks=0,actionHandler=null;const routes=[],previews=[],regionPreviews=[],actions=[],documentListeners={};
 class Node{
  constructor(tag='div',text=''){this.tagName=tag.toUpperCase();this.nodeType=tag==='#text'?3:1;this.children=[];this.parentNode=null;this.dataset={};this.attributes={};this.listeners={};this._text=text;this.disabled=false;this.style={setProperty(){}};const classes=new Set();this.classList={add:(...values)=>values.forEach(value=>classes.add(value)),contains:value=>classes.has(value),toggle:(value,on)=>{writes++;on?classes.add(value):classes.delete(value);}};Object.defineProperty(this,'className',{get:()=>[...classes].join(' '),set:value=>{classes.clear();String(value).split(/\s+/).forEach(name=>classes.add(name));}});}
  get parentElement(){return this.parentNode;}get textContent(){return this._text+this.children.map(child=>child.textContent).join('');}set textContent(value){writes++;this._text=String(value);this.children=[];}
  set innerHTML(value){writes++;this.html=String(value);}get innerHTML(){return this.html||'';}
  appendChild(child){child.parentNode=this;this.children.push(child);return child;}append(...children){children.forEach(child=>this.appendChild(child));}prepend(...children){children.forEach(child=>{child.parentNode=this;});this.children.unshift(...children);}
  setAttribute(name,value){writes++;this.attributes[name]=String(value);if(name==='id')this.id=String(value);if(name.startsWith('data-'))this.dataset[name.slice(5).replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase())]=String(value);}
  getAttribute(name){return this.attributes[name]??null;}
  addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);}click(){if(!this.disabled){document.activeElement=this;for(const fn of this.listeners.click||[])fn({target:this});}}focus(){document.activeElement=this;}
  all(){return this.children.flatMap(child=>[child,...child.all()]);}
  matches(selector){const cls=selector.match(/\.([\w-]+)/),tag=selector.match(/^\w+/),id=selector.match(/#([\w-]+)/);if((cls&&!this.classList.contains(cls[1]))||(tag&&this.tagName!==tag[0].toUpperCase())||(id&&this.id!==id[1]))return false;for(const match of selector.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)){const actual=this.getAttribute(match[1]);if(actual===null||(match[2]!==undefined&&actual!==match[2]))return false;}return this.nodeType===1;}
  querySelectorAll(selector){return this.all().filter(child=>child.matches(selector));}querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
 }
 const body=new Node('body');document={body,createElement:tag=>new Node(tag),createTextNode:text=>new Node('#text',text),getElementById:id=>[body,...body.all()].find(node=>node.id===id)||null,querySelector:selector=>body.querySelector(selector),addEventListener(name,fn){(documentListeners[name]??=[]).push(fn);}};
 const h=(tag,id,cls)=>{const node=new Node(tag);if(id)node.setAttribute('id',id);if(cls)node.className=cls;return node;};
  const frame=h('main',null,'game-window'),field=h('div',null,'scene'),canvasHost=h('div','scene'),canvas=h('canvas'),ribbon=h('div',null,'journey-ribbon'),progress=h('span','battle-progress');ribbon.append(h('span','journey-status'),progress);canvasHost.append(canvas);field.append(canvasHost,ribbon);frame.append(field);body.append(frame);
 for(const id of ['battle-party','combat-skills','battle-selected-name','zone-name','chapter','stage','battle-wave'])body.append(h('div',id));const auto=h('span','combat-auto');auto.append(h('small'));body.append(auto);
 const hold=h('input','hold');hold.addEventListener('click',()=>{holdClicks++;});body.append(hold);
 const atlas=h('section','regions-view');for(const definition of World.difficulties){const control=h('button');control.setAttribute('data-world-difficulty',definition.id);control.addEventListener('click',()=>previews.push(definition.id));atlas.append(control);}body.append(atlas);
 const state={map:'journey',stage:6,best:6,party:[],heroes:[],hold:false,paused:false,adventure:{version:1,difficulty:'normal',tracks:Object.fromEntries(World.difficulties.map(def=>[def.id,{stage:def.id==='normal'?6:1,cleared:def.id==='normal'?5:0}]))}},current={tab:'battle',busy:false};
  const sandbox={document,window:null,RPGUI:{},WorldProgression:World,CombatFeedback:require('./combat-feedback.js'),WorldMapUI:{previewRegion(difficulty,stage){regionPreviews.push({difficulty,stage});}},IdleEngine:{zone:()=>({name:'마물의 숲'}),stats:()=>({hp:100})},performance:{now:()=>1000},switchTab(tab){routes.push(tab);current.tab=tab;},console};sandbox.window=sandbox;vm.createContext(sandbox);vm.runInContext(read('assets/fantasy-ui/common.js'),sandbox);vm.runInContext(read('adventure-presentation.js'),sandbox);vm.runInContext(read('battle-hud.js'),sandbox);sandbox.AdventurePresentation.init({getContext:()=>({state,tab:current.tab}),isBusy:()=>current.busy,action(type,args){actions.push({type,args:JSON.parse(JSON.stringify(args))});if(actionHandler)return actionHandler(type,args);World.select(state,args);return Promise.resolve({state});}});
 const get=id=>document.getElementById(id),difficulty=id=>field.querySelector('[data-adventure-difficulty="'+id+'"]'),update=shot=>sandbox.BattleHUD.update(state,shot,true);
  return {state,current,body,field,get,difficulty,update,ui:sandbox.AdventurePresentation,routes,previews,regionPreviews,actions,document,setAction(fn){actionHandler=fn;},key(key){const event={key,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;}};for(const fn of documentListeners.keydown||[])fn(event);return event;},get writes(){return writes;},get holdClicks(){return holdClicks;}};
}
{
 const f=fixture(),saved=JSON.stringify(f.state);check(f.field.querySelectorAll('.adventure-difficulty').length===5,'five difficulty controls use the world definitions');check(f.difficulty('normal').getAttribute('aria-pressed')==='true'&&!f.difficulty('normal').disabled,'server normal difficulty is active');check(!f.difficulty('nightmare').disabled&&f.difficulty('nightmare').title.includes('30'),'locked difficulty remains inspectable and retains server unlock threshold');f.difficulty('nightmare').click();check(f.routes.length===0&&!f.get('adventure-difficulty-panel').hidden&&f.get('adventure-difficulty-apply').disabled,'locked difficulty exposes its gate inside battle without changing anything');
 f.difficulty('easy').click();assert.deepEqual(f.routes,[]);assert.deepEqual(f.previews,[]);checks+=2;check(!f.get('adventure-difficulty-panel').hidden&&!f.get('adventure-difficulty-apply').disabled&&JSON.stringify(f.state)===saved,'difficulty opens an in-battle confirmation and never merely navigates to a separate map preview');check(f.body.querySelectorAll('canvas').length===1,'presentation preserves the single existing canvas');
 f.current.tab='battle';f.update({enemy:{stage:6,adventure:World.describe(6,'normal')},pack:[]});const progress=f.get('battle-progress').innerHTML;check((progress.match(/data-round=/g)||[]).length===10,'actual journey renders ten numbered rounds');check(!progress.includes('data-round="5" class="complete boss"')&&progress.includes('data-round="10" class=" boss"'),'only round ten is the regional boss');check(progress.includes('data-round="6" class="current"'),'displayed packet determines the current round');check(f.get('battle-progress').getAttribute('aria-label').includes('10라운드 지역 보스')&&!f.get('battle-progress').getAttribute('aria-label').includes('중간 보스'),'progress exposes the single boss gate');
 const repeat=f.field.querySelector('.adventure-repeat');repeat.click();check(f.holdClicks===1,'repeat delegates once to the existing host checkbox');check(JSON.stringify(f.state)===saved,'repeat does not predict or mutate saved state');f.current.busy=true;f.ui.render(f.state);repeat.click();f.difficulty('easy').click();check(f.holdClicks===1&&f.routes.length===0,'host busy blocks every delegated change');check(repeat.disabled&&f.difficulty('normal').disabled,'busy status disables visible controls');
 f.current.busy=false;f.state.hold=true;f.ui.render(f.state);check(repeat.getAttribute('aria-pressed')==='true','repeat status comes from accepted server hold');const writes=f.writes;for(let n=0;n<100;n++)f.ui.render(f.state);check(f.writes===writes,'unchanged render avoids repeated DOM work');f.current.tab='lobby';f.state.hold=false;f.ui.render(f.state);check(f.get('adventure-difficulty-panel').hidden,'leaving battle closes its inline choice');const hiddenWrites=f.writes;f.ui.render(f.state);check(f.writes===hiddenWrites,'hidden lobby HUD causes no further presentation updates');
}
{
 const f=fixture();f.state.best=100;f.state.adventure.difficulty='hell';f.ui.render(f.state,{enemy:{adventure:World.describe(15,'nightmare')}});check(f.difficulty('nightmare').getAttribute('aria-pressed')==='true','visible packet difficulty takes precedence during transition');check(!f.difficulty('corruption').disabled,'actual unlocked progress opens the fifth difficulty');f.state.map='damageboss';f.state.damageBoss={elapsed:12,damage:1234};f.ui.render(f.state);check(f.field.querySelector('.adventure-repeat').disabled,'timed challenge cannot change repeat');f.update({enemy:{stage:6},pack:[]});check(f.get('battle-wave').textContent.includes('48초'),'special challenge retains actual timer');
 f.state.map='relic';f.state.dungeonWave=3;f.update({enemy:{stage:6,name:'3웨이브'},pack:[]});check((f.get('battle-progress').innerHTML.match(/data-round=/g)||[]).length===6,'special dungeon retains its real six waves');
}
{
 const f=fixture(),saved=JSON.stringify(f.state),nav=f.body.querySelector('.adventure-navigation');
 assert.deepEqual(nav.children.map(b=>b.dataset.tab),['battle','companions','skills','inventory','more']);checks++;
 check(f.get('adventure-location').textContent==='마물의 숲 · 6라운드','reference location uses actual journey stage');
 check(f.get('adventure-next-name').textContent==='황야의 무덤','next region is derived from the live journey');
 f.field.querySelector('.adventure-region-select').click();assert.deepEqual(f.regionPreviews,[{difficulty:'normal',stage:11}]);checks++;
 check(JSON.stringify(f.state)===saved,'next region only previews; uncleared routes cannot silently skip or mutate the save');
 f.current.tab='battle';f.current.busy=true;f.ui.render(f.state);f.field.querySelector('.adventure-next-region').click();check(f.regionPreviews.length===1,'pending host action blocks next-region shortcut');
 f.current.busy=false;f.state.map='relic';f.ui.render(f.state);check(f.get('adventure-next-name').textContent==='지역 탐험','special dungeon does not pretend to be a journey region');
 f.state.map='journey';f.state.stage=World.maxStage;const finalSaved=JSON.stringify(f.state);f.ui.render(f.state);check(f.get('adventure-next-name').textContent==='원정의 끝','the final region never advertises its last round as another region');
 const finalEntry=f.field.querySelector('.adventure-region-select'),routeCount=f.routes.length;
 check(!finalEntry.disabled&&finalEntry.title.includes('이전 지역과 난이도')&&finalEntry.querySelector('.adventure-action-label').textContent==='지역 선택','the final-region control remains an explained entry to earlier regions and difficulties');
 finalEntry.click();check(f.routes.length===routeCount+1&&f.routes.at(-1)==='regions'&&f.regionPreviews.length===1,'the final-region entry opens the map exactly once without previewing a nonexistent region');
 check(JSON.stringify(f.state)===finalSaved,'opening the map from the final region preserves all saved progression');
 f.current.tab='battle';f.current.busy=true;f.ui.render(f.state);finalEntry.click();check(finalEntry.disabled&&f.routes.length===routeCount+1&&f.regionPreviews.length===1,'the final-region map entry still obeys the host busy guard');
}
{
 const f=fixture(),card=f.field.querySelector('.adventure-next-region'),regions=f.field.querySelector('.adventure-region-select'),arrow=regions.children[0],label=regions.querySelector('.adventure-action-label'),saved=JSON.stringify(f.state);
 check(card===regions&&f.field.querySelectorAll('.adventure-next-region').length===1&&regions.parentElement.classList.contains('adventure-actions'),'the route preview and route action are one control below the field, with no duplicate floating card');
 check(regions.querySelector('#adventure-next-name')===f.get('adventure-next-name')&&regions.querySelector('#adventure-next-status')===f.get('adventure-next-status'),'consolidation preserves the actual next-region name and gate on the usable map control');
 check(f.get('adventure-next-status').textContent==='전체 10라운드 완료 필요'&&card.classList.contains('route-locked')&&!card.disabled,'next-route note shows its real entry prerequisite while its preview remains usable');
 check(label.textContent==='경로 확인'&&card.getAttribute('aria-label').includes('황야의 무덤 · 전체 10라운드 완료 필요'),'the quieter action and accessible preview describe the actual route instead of repeating a next-region headline');
 check(JSON.stringify(f.state)===saved,'route entry presentation neither normalizes nor changes the source save');
 // A canonical clear receipt can change entry eligibility without moving the
 // displayed stage or changing the next region name.
 f.state.adventure.tracks.normal.cleared=10;const cleared=JSON.stringify(f.state);f.ui.render(f.state);
 check(f.get('adventure-next-status').textContent==='입장 가능 · 11라운드'&&card.classList.contains('route-ready')&&!card.classList.contains('route-locked'),'entry receipt changes refresh the note even when the displayed stage and next region stay the same');
 check(regions.children[0]===arrow&&arrow.textContent==='»'&&regions.querySelector('.adventure-action-label')===label,'status updates preserve the existing action icon, text node and click handler');
 regions.click();assert.deepEqual(f.regionPreviews,[{difficulty:'normal',stage:11}]);checks++;check(f.routes.length===1,'the consolidated map control delegates exactly once rather than retaining both old handlers');check(JSON.stringify(f.state)===cleared,'eligible route preview still performs no travel, reward, combat or save action');
 f.current.tab='battle';f.state.map='relic';f.ui.render(f.state);check(label.textContent==='지역 선택'&&f.get('adventure-next-status').textContent==='지역과 난이도 선택','special dungeons advertise the existing region picker rather than a false next journey');
}
{
 const f=fixture();f.state.best=1;const saved=JSON.stringify(f.state);f.ui.render(f.state,{enemy:{adventure:World.describe(15,'nightmare')}});
 check(f.get('adventure-next-status').textContent==='난이도 해금 후 입장'&&f.difficulty('nightmare').classList.contains('locked'),'a displayed transition packet never removes an authoritative difficulty gate');
 f.field.querySelector('.adventure-next-region').click();assert.deepEqual(f.regionPreviews,[{difficulty:'nightmare',stage:21}]);checks++;check(JSON.stringify(f.state)===saved,'locked next-route navigation only opens the existing preview and changes no saved progression');
}
{
 const css=read('adventure-presentation.css'),rules=[...css.matchAll(/([^{}]+)\{([^{}]+)\}/g)],hasStyle=(selector,...patterns)=>rules.some(([,current,body])=>current.includes(selector)&&patterns.every(pattern=>pattern.test(body)));
 check(hasStyle('.adventure-brand h1',/color:\s*var\(--adventure-gold\)/),'the native battle title declares its own gold color so global dark h1 rules cannot defeat inherited HUD color');
 check(hasStyle('[data-screen=battle]>.adventure-navigation button.active',/background:\s*linear-gradient\([^;]+!important/,/color:\s*var\(--adventure-gold\)!important/,/box-shadow:\s*none!important/),'the battle dock explicitly defeats legacy important cream selections with a small gold tint');
 check(hasStyle('.adventure-navigation button>span',/background:\s*transparent!important/,/padding:\s*0/)&&hasStyle('.adventure-navigation button svg',/background:\s*none!important/,/padding:\s*0/),'legacy nav label and icon surfaces cannot create cream or orange tiles inside the battle dock');
 check(hasStyle('.adventure-navigation button.active::after',/height:\s*2px/,/background:\s*var\(--adventure-gold\)/)&&hasStyle('.adventure-navigation button.active::before',/content:\s*none/),'one quiet gold underline replaces inherited duplicate active indicators');
 check(hasStyle('.adventure-difficulty',/min-height:\s*44px/)&&hasStyle('.adventure-actions button',/min-height:\s*44px/)&&hasStyle('.adventure-navigation button',/min-height:\s*44px/)&&hasStyle('.scene .lobby-exit-combat',/width:\s*44px/,/height:\s*44px/),'difficulty, route, repeat, menu and combat-close controls retain usable targets');
 const shade=rules.filter(([,selector])=>/\.scene::after\s*$/.test(selector));check(shade.length===1&&/transparent 35%/.test(shade[0][2]),'a single subtle upper-HUD shade leaves the lower character field transparent');
 check(hasStyle('.adventure-actions .adventure-next-region',/position:\s*static/,/max-width:\s*280px/)&&hasStyle('.adventure-next-region strong',/font-size:\s*clamp\(12px,1.05vw,14px\)/),'the route name and gate stay compact in the existing action row, without a landscape overlay');
 check(!hasStyle('.adventure-next-region',/position:\s*absolute/)&&hasStyle('.adventure-actions',/bottom:\s*max\(61px,calc\(10.5% \+ 9px\)\)/),'the only route action clears the fixed bottom dock and leaves the distant landscape unobstructed');
}
{
 const f=fixture(),enemy={name:'숲의 수호자 <test>',stage:10,boss:true,enemies:[{key:'boss',hp:0,hpBefore:100,hpAfterOpening:100,max:100}]};
 f.state.stage=11;f.state.battle={hp:999,max:999};f.state.lootHistory=[{id:'old',name:'이전 장비'}];
 const shot={clock:1000,p:.47,enemy,pack:enemy.enemies,event:{sequence:1},journey:{moving:false}};
 const saved=JSON.stringify([f.state,shot]),before=f.ui.encounterView(f.state,shot);check(before.name===enemy.name&&before.ratio===1&&!before.defeated,'enemy strip follows displayed boss and pre-impact HP even when live state has moved on');
 f.ui.render(f.state,shot);const cue=f.field.querySelector('.adventure-milestone'),foe=f.field.querySelector('.adventure-encounter'),receipt=f.field.querySelector('.adventure-receipt');
 check(cue.textContent.includes('지역 보스 출현')&&!cue.hidden&&foe.textContent.includes('<test>'),'boss cue appears once and names remain literal text');check(receipt.hidden,'initial accepted loot history is not announced as a new reward');
 f.ui.render(f.state,{...shot,clock:3300});check(cue.hidden,'repeated snapshots do not restart the boss entrance cue');
 shot.p=.48;shot.clock=3500;f.ui.render(f.state,shot);check(f.ui.encounterView(f.state,shot).ratio===0&&cue.textContent.includes('보스 격파')&&!cue.hidden,'defeat cue waits until actual displayed impact rather than future server HP');
 f.ui.render(f.state,{...shot,clock:6200});check(cue.hidden,'repeated defeated packet cannot endlessly replay the cue');
 f.state.lootHistory.unshift({id:'new',name:'빛나는 검 <test>'});f.ui.render(f.state,{...shot,clock:6300});check(receipt.textContent==='획득 · 빛나는 검 <test>'&&!receipt.hidden,'only a newly accepted actual loot UUID produces a safe reward receipt');
 f.ui.render(f.state,{...shot,clock:10000});check(receipt.hidden,'polling the same accepted loot does not restart its receipt');
 f.state.map='relic';f.ui.render(f.state,shot);check(foe.hidden&&cue.hidden&&receipt.hidden&&f.ui.encounterView(f.state,shot)===null,'non-journey maps do not reuse forest/boss claims');
 const original=JSON.parse(saved);check(original[0].stage===11&&original[1].enemy.enemies[0].hp===0&&enemy.enemies[0].hpBefore===100,'encounter projection never changes packet HP or progression');
}
async function difficultyActions(){
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 {
  const f=fixture(),apply=f.get('adventure-difficulty-apply'),panel=f.get('adventure-difficulty-panel');f.state.hold=true;f.state.adventure.tracks.easy={stage:3,cleared:4};f.ui.render(f.state);const saved=JSON.stringify(f.state);
  f.difficulty('easy').click();check(panel.textContent.includes('저장 위치 3')&&panel.textContent.includes('적 체력 ×0.65')&&panel.textContent.includes('골드 ×0.85'),'confirmation reads actual saved target track and existing world multipliers');check(JSON.stringify(f.state)===saved&&f.routes.length===0&&f.actions.length===0,'preview does not leave battle or alter HP, progress or rewards');
  apply.click();apply.click();await settle();assert.deepEqual(f.actions,[{type:'adventure-select',args:{difficulty:'easy',stage:3,hold:true}}]);checks++;
  check(f.state.adventure.difficulty==='easy'&&f.state.stage===3&&f.state.hold&&f.state.adventure.tracks.normal.stage===6,'existing authoritative selection preserves separate tracks and repeat preference');check(panel.hidden&&f.document.activeElement===f.difficulty('easy')&&f.difficulty('easy').getAttribute('aria-pressed')==='true','accepted server state updates the HUD, closes choice and returns focus');
  f.state.battle={hp:31,enemy:'still alive'};const same=JSON.stringify(f.state);f.difficulty('easy').click();check(apply.disabled&&panel.textContent.includes('전투를 다시 시작하지 않습니다'),'the current accepted track has an explicit no-reset state');apply.click();await settle();check(f.actions.length===1&&JSON.stringify(f.state)===same,'reapplying the current track cannot reset HP or create another server action');
  f.state.stage=4;f.state.adventure.tracks.easy.stage=4;f.ui.render(f.state);const advanced=JSON.stringify(f.state);check(apply.disabled&&f.get('adventure-difficulty-route').textContent.includes('저장 위치 4'),'normal auto-progress while the current difficulty is open cannot turn it into a rewind');apply.click();await settle();check(f.actions.length===1&&JSON.stringify(f.state)===advanced,'same-difficulty click remains a no-op even after the ongoing battle advances');
  f.key('Escape');check(panel.hidden&&f.document.activeElement===f.difficulty('easy'),'Escape closes the modeless choice and restores its opener');
 }
 {
  const f=fixture();f.state.best=100;f.ui.render(f.state);for(const definition of World.difficulties){f.difficulty(definition.id).click();const text=f.get('adventure-difficulty-panel').textContent;check(text.includes('적 체력 ×'+definition.hp)&&text.includes('적 공격 ×'+definition.damage)&&text.includes('경험치 ×'+definition.xp)&&text.includes('정수 ×'+definition.essence),'all five difficulty details reflect actual world rules: '+definition.id);}
  f.get('adventure-difficulty-panel').querySelector('.adventure-difficulty-cancel').click();check(f.get('adventure-difficulty-panel').hidden&&f.actions.length===0,'Cancel never commits a difficulty');
 }
 {
  const f=fixture(),before=JSON.stringify(f.state);f.difficulty('nightmare').click();check(f.get('adventure-difficulty-note').textContent.includes('최고 라운드 30')&&f.get('adventure-difficulty-note').textContent.includes('현재 6'),'locked choice describes actual required and achieved progress');f.get('adventure-difficulty-apply').click();await settle();check(f.actions.length===0&&JSON.stringify(f.state)===before,'inspecting or attempting a locked difficulty cannot bypass the server gate');
 }
 {
  const f=fixture();let reject;f.setAction(()=>new Promise((resolve,fail)=>{reject=fail;}));f.difficulty('easy').click();f.get('adventure-difficulty-apply').click();f.get('adventure-difficulty-apply').click();f.difficulty('normal').click();f.field.querySelector('.adventure-repeat').click();check(f.actions.length===1&&f.difficulty('normal').disabled&&f.get('adventure-difficulty-apply').disabled&&f.holdClicks===0,'a pending selection prevents duplicate and competing difficulty/repeat requests');
  reject(Error('서버가 요청을 거부했습니다 <literal>'));await settle();check(!f.get('adventure-difficulty-panel').hidden&&f.get('adventure-difficulty-note').textContent==='서버가 요청을 거부했습니다 <literal>'&&!f.get('adventure-difficulty-apply').disabled,'a rejected server request stays inspectable, renders literal error text and allows explicit retry');check(f.state.adventure.difficulty==='normal','failure never predicts a new difficulty');
  f.setAction(()=>({error:'연결 상태를 확인하세요.'}));f.get('adventure-difficulty-apply').click();await settle();check(f.get('adventure-difficulty-note').textContent==='연결 상태를 확인하세요.','host error return preserves its actual reason');
 }
 {
  const f=fixture();let finish;f.setAction(()=>new Promise(resolve=>{finish=resolve;}));f.difficulty('easy').click();f.get('adventure-difficulty-apply').click();f.current.tab='school';f.ui.afterNavigate('school');const active=f.document.activeElement;finish({error:'늦은 오류'});await settle();check(f.get('adventure-difficulty-panel').hidden&&f.document.activeElement===active&&f.current.tab==='school'&&f.routes.length===0,'late response after navigation neither reopens a choice nor moves focus or the user');f.current.tab='battle';f.ui.render(f.state);f.difficulty('normal').click();check(!f.get('adventure-difficulty-panel').textContent.includes('늦은 오류'),'a later visit does not inherit a stale request error');
 }
 {
  const f=fixture();let finish;f.setAction(()=>new Promise(resolve=>{finish=resolve;}));f.difficulty('easy').click();f.get('adventure-difficulty-apply').click();f.get('adventure-difficulty-panel').querySelector('.adventure-difficulty-close').click();check(f.document.activeElement===f.body.querySelector('.adventure-navigation').querySelector('[data-tab="battle"]'),'closing during a request restores a usable battle control instead of leaving focus hidden');finish({error:'닫힌 창의 오류'});await settle();check(f.get('adventure-difficulty-panel').hidden&&!f.get('adventure-difficulty-note').textContent.includes('닫힌 창의 오류'),'closing a pending choice does not allow its late result to revive it');
 }
 console.log(JSON.stringify({status:'PASS',checks,scope:'Actual HUD with inert DOM, existing World.select rule and mocked async host responses; no network, DB or saved accounts'}));
}
difficultyActions().catch(cause=>{console.error(cause);process.exitCode=1;});
