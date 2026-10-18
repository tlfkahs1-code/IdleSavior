/* Uses the real battle HUD and engine skill/stat calculations with immutable packets. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const E=require('./engine'),source=fs.readFileSync(path.join(__dirname,'battle-hud.js'),'utf8');
const sandbox={IdleEngine:E,GameData:require('./game-data'),CombatMotion:{actionStart:.34,actionEnd:.72},document:{getElementById(){return null;},querySelector(){return null;}}};sandbox.globalThis=sandbox;vm.createContext(sandbox);vm.runInContext(source,sandbox,{filename:'battle-hud.js'});
const base=E.fresh().heroes[0],heroes=['warrior','knight','priest','mage','saint'].map((job,index)=>({...base,id:index+1,job,tier:index+1,level:70,cooldown:index,skillCursor:index%2}));
const state={...E.fresh(),heroes,party:heroes.map(hero=>hero.id),paused:false,battle:{partyHp:[700,800,500,400,600],partyShield:[0,120,0,55,0]}};
const shot={active:heroes,partyHp:[680,790,470,350,590],partyShield:[0,140,0,75,0],journey:{moving:false},heroPoses:heroes.map(()=>({state:'idle',animation:{state:'idle'}})),event:null,p:.1};
let checks=0;function check(value,message){assert(value,message);checks++;}
for(let index=0;index<heroes.length;index++){
 const info=sandbox.BattleHUD.describeHero(state,shot,heroes[index].id);
 check(info&&info.name===E.title(heroes[index]),'party member '+(index+1)+' uses the engine character title');
 check(info.job===E.jobs[heroes[index].job].name&&info.tier===index+1&&info.level===70,'job and growth are read from existing account data');
 check(info.hp===shot.partyHp[index]&&info.shield===shot.partyShield[index]&&info.maxHp===E.stats(heroes[index]).hp,'HP, shield and max HP come from combat snapshot and existing stat calculation');
 check(info.nextSkill===E.skill(heroes[index]).name&&info.cooldown===heroes[index].cooldown,'next skill and cooldown use the current engine skill and server state');
}
shot.heroPoses[3].animation.state='cast';shot.event={attacks:[{id:4,skill:{name:'실제 이벤트 스킬'}}]};shot.p=.5;
const casting=sandbox.BattleHUD.describeHero(state,shot,4);check(casting.action==='스킬 사용'&&casting.currentSkill==='실제 이벤트 스킬','currently using skill is shown only from the active battle event and animation phase');
shot.p=.8;check(sandbox.BattleHUD.describeHero(state,shot,4).currentSkill===null,'completed skills are not falsely shown as currently casting');
state.paused=true;check(sandbox.BattleHUD.describeHero(state,shot,1).action==='일시정지','paused combat is labeled from real state');state.paused=false;
check(sandbox.BattleHUD.describeHero(state,null,2).hp===state.battle.partyHp[1],'when no render packet exists, HUD falls back to the server state HP');
check(sandbox.BattleHUD.describeHero(state,shot,99)===null,'heroes outside the active party have no party quick profile');
const html=fs.readFileSync(path.join(__dirname,'game-v2.html'),'utf8'),app=fs.readFileSync(path.join(__dirname,'farming-app.js'),'utf8'),css=fs.readFileSync(path.join(__dirname,'battle-layout.css'),'utf8'),presentation=fs.readFileSync(path.join(__dirname,'adventure-presentation.css'),'utf8'),hud=fs.readFileSync(path.join(__dirname,'battle-hud.js'),'utf8');
check(html.includes('href="battle-layout.css"')&&html.includes('href="battle-side-panel.css"'),'the existing battle and management glass styles are loaded');
check(app.includes('BattleHUD.toggleQuick(id,state,BattleArt.snapshot?.())')&&app.includes('switchTab(d.battleShortcut)')&&app.includes("Object.hasOwn(d,'battleQuickClose')"),'quick party selection, close control and actions route through the existing client navigation');
check(css.includes('.battle-quick-detail')&&css.includes('backdrop-filter:blur(18px)'),'the quick detail is a scoped glass overlay');
check(hud.includes('tile.dataset.battleHero')&&!hud.includes('tile.dataset.hero'),'skill cooldown tiles use the same hero identifier as their rendered buttons');
check(hud.includes('지역 화면으로 이동하면 전투 표시가 다시 그려질 수 있습니다.'),'the quick route button keeps the existing battle-render reset notice visible');
check(presentation.includes('.battle-dock.battle-dock{bottom:calc(10.5% + 7px)}')&&presentation.includes('.adventure-actions{top:20%;bottom:auto}'),'the battle HUD and route actions clear the fixed bottom navigation');
console.log(JSON.stringify({status:'PASS',checks,scope:'five active characters, live HP/shield/action/current skill/engine next skill/cooldown, paused and fallback state, quick navigation and scoped HUD'}));
