/* Legacy mission navigation compatibility; inert hooks, no account or network. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');let checks=0;
function check(value,message){assert(value,message);checks++;}
const definition=(id,overrides={})=>({id,job:'knight',name:'기존 동료 미션',released:true,ready:false,owned:false,retired:false,conditions:[{key:'kills',current:0,target:10}],...overrides});
function fixture(missions,{school=true,navigate=true,focusResult=true,state={heroes:[{id:1,uuid:'preserved',gear:{weapon:'item-uuid'}}],gold:123,materials:{essence:7},school:{revision:2}}}={}){
 const calls=[],sandbox={state,recruitMissions:missions,console,MissionUI:{unrelatedHook:'preserved'},document:{getElementById(id){calls.push({kind:'dom',id});throw Error('Removed recruitment DOM must never be accessed');}},fetch(){calls.push({kind:'api'});throw Error('Navigation must not request recruitment');},action(){calls.push({kind:'action'});throw Error('Navigation must not claim a companion');}};
 if(navigate)sandbox.switchTab=tab=>calls.push({kind:'navigate',tab});
 if(school)sandbox.SchoolUI={focusRecruitment:id=>{calls.push({kind:'school-focus',id});return focusResult;}};
 vm.createContext(sandbox);vm.runInContext(read('mission-ui.js'),sandbox,{filename:'mission-ui.js'});
 return {sandbox,ui:sandbox.MissionUI,calls,render:sandbox.renderRecruitMissions};
}
{
 const missions=[definition('recruit-knight',{ready:true}),definition('recruit-priest')],f=fixture(missions),before=JSON.stringify({state:f.sandbox.state,missions});
 check(f.ui.unrelatedHook==='preserved','legacy compatibility keeps unrelated MissionUI hooks');
 check(f.ui.focusMission('recruit-knight'),'registered ready recruitment alias succeeds');
 assert.deepEqual(f.calls,[{kind:'navigate',tab:'school'},{kind:'school-focus',id:'recruit-knight'}]);checks++;
 check(JSON.stringify({state:f.sandbox.state,missions})===before,'guidance changes no school, hero, gear, currency or recruitment authority');
 check(f.ui.focusMission('recruit-priest'),'registered unfinished target also reaches school guidance');
 assert.deepEqual(f.calls.slice(-2),[{kind:'navigate',tab:'school'},{kind:'school-focus',id:'recruit-priest'}]);checks++;
 for(const id of ['not-a-mission','"] [data-recruit]','',null,undefined,42,{}]){const beforeCalls=f.calls.length;check(!f.ui.focusMission(id)&&f.calls.length===beforeCalls,'invalid or selector-like mission ID has no navigation or focus side effects');}
 for(let render=0;render<5;render++)f.render();check(f.calls.every(call=>call.kind==='navigate'||call.kind==='school-focus'),'compatibility rendering and focus perform no old DOM access, API request or claim action');
 check(JSON.stringify({state:f.sandbox.state,missions})===before,'polling compatibility calls never change recruitment or saved state');
}
for(const flags of [{owned:true},{retired:true},{released:false}]){
 const id=flags.owned?'owned-target':flags.retired?'retired-target':'future-target',missions=[definition(id,flags)],f=fixture(missions),before=JSON.stringify(missions);
 check(f.ui.focusMission(id),'registered owned, retired or unreleased IDs are delegated to school presentation');
 assert.deepEqual(f.calls,[{kind:'navigate',tab:'school'},{kind:'school-focus',id}]);checks++;
 check(JSON.stringify(missions)===before,'school guidance cannot release, reacquire or change a completed target');
}
for(const options of [{school:false},{navigate:false},{state:null}]){
 const f=fixture([definition('recruit-knight')],options);check(!f.ui.focusMission('recruit-knight')&&f.calls.length===0,'missing school/navigation/state makes the alias inert');
}
{
 const f=fixture([definition('recruit-knight')],{focusResult:false});check(!f.ui.focusMission('recruit-knight'),'school rejection is returned to the existing caller');
 assert.deepEqual(f.calls,[{kind:'navigate',tab:'school'},{kind:'school-focus',id:'recruit-knight'}]);checks++;
 f.sandbox.recruitMissions=[definition('replacement-target')];const before=f.calls.length;check(!f.ui.focusMission('recruit-knight')&&f.calls.length===before,'alias validates the current registered mission catalog');
 check(f.ui.focusMission('replacement-target')===false&&f.calls.at(-1).id==='replacement-target','newly registered IDs use the current school focus hook');
}
{
 const html=read('game-v2.html'),panel=html.match(/<section id="missions-view"[^>]*>[\s\S]*?<\/section>/)?.[0];
 check(!!panel,'missions panel remains available as its own page');
 check(/기본 동료 모집은 학교에서 진행합니다/.test(panel)&&/id="missions-open-school"[^>]*data-tab="missions"/.test(panel),'old panel uses the preserved missions navigation alias to open and focus school recruitment');
 check(!/data-recruit|recruit-missions|mission-filter|mission-summary|completed-missions|recruit-card/.test(panel),'old panel contains no duplicate recruitment cards, filter, list or receive controls');
 check((html.match(/id="missions-view"/g)||[]).length===1,'the preserved missions page has one stable ID');
 check(/<nav\b[\s\S]*?data-tab="missions"[\s\S]*?<\/nav>/.test(html),'existing lower missions navigation remains');
 check(/id="fusion-view"/.test(html)&&/id="gacha-view"/.test(html)&&/id="more-view"/.test(html),'other mission destinations and pages remain');
 check(!/data-recruit=/.test(html),'static HTML introduces no second recruitment receive button');
}
console.log(JSON.stringify({status:'PASS',checks,scope:'legacy registered-ID school navigation and preserved guidance panel; inert hooks only, no account/save/network'}));
