'use strict';
// Shared setup for isolated test accounts. This helper uses only the real
// tutorial action and authoritative clock settlement; it never edits progress.
const assert=require('node:assert/strict');
const clone=value=>JSON.parse(JSON.stringify(value));
function preserved(snapshot){const s=snapshot.state;return clone({heroes:s.heroes,party:s.party,gold:s.gold,essence:s.essence,materials:s.materials,school:s.school,stage:s.stage,best:s.best,kills:s.kills,progress:s.progress,unlockedClasses:s.unlockedClasses,retiredClasses:s.retiredClasses,items:snapshot.items});}
function ready(snapshot){assert.equal(snapshot.professorTutorial.status,'ready','newly selected test account must enter the actual professor tutorial');assert.equal(snapshot.professorTutorial.required,true);assert.equal(snapshot.professorTutorial.canStart,true);assert.equal(snapshot.state.heroes.length,1);return snapshot.state.heroes[0].id;}
function phaseOne(snapshot,heroId,baseline){
 const tutorial=snapshot.professorTutorial;assert.equal(tutorial.status,'running');assert.equal(tutorial.phase,1);assert(tutorial.packets.some(packet=>packet.professorTutorial?.phase===1),'real elapsed time emits the first tutorial packet');
 const packet=tutorial.packets.find(packet=>packet.professorTutorial?.phase===1);assert(packet.attacks.some(attack=>attack.id===heroId&&!attack.skill),'selected character actually performs the scripted basic attack');assert.deepEqual(preserved(snapshot),baseline,'first tutorial phase changes no ordinary character/currency/gear/school progression');
}
function phaseTwo(snapshot,baseline){const tutorial=snapshot.professorTutorial;assert.equal(tutorial.status,'result');assert.equal(tutorial.phase,2);assert.equal(tutorial.result.winner,'professor');assert.equal(tutorial.result.loser,'player');assert.equal(tutorial.canSchool,true);assert(tutorial.packets.some(packet=>packet.professorTutorial?.phase===2),'real elapsed time emits the professor counter packet');assert.deepEqual(preserved(snapshot),baseline,'professor victory supplies no ordinary combat progression or reward');}
function completed(snapshot,baseline){assert.equal(snapshot.professorTutorial.status,'completed');assert.equal(snapshot.professorTutorial.required,false);assert.deepEqual(preserved(snapshot),baseline,'entering school after the tutorial grants or spends no resources');assert.equal(snapshot.school.professorMission.accepted,false,'tutorial completion does not accept the independent first school practice');return snapshot;}
function completeProfessorTutorial(game,{owner='local-player',advance,keyPrefix='fixture-professor-tutorial',initial=game.get(owner)}={}){
 const heroId=ready(initial),baseline=preserved(initial);
 if(!advance){
  // Frozen-clock fixtures keep a permanent forward-only offset. Their provider
  // is never restored backwards, and no account state is injected or rewritten.
  const previousNow=game.now;let offset=0;game.now=()=>previousNow()+offset;advance=seconds=>{offset+=seconds*1000;};
 }
 const started=game.action(owner,keyPrefix+'-start','professor-tutorial',{verb:'start',heroId});assert.equal(started.professorTutorial.status,'running');
 advance(2);const first=game.get(owner);phaseOne(first,heroId,baseline);
 advance(2);const result=game.get(owner);phaseTwo(result,baseline);
 return completed(game.action(owner,keyPrefix+'-school','professor-tutorial',{verb:'school',heroId,runId:result.professorTutorial.runId}),baseline);
}
async function completeProfessorTutorialHTTP(ctx,{keyPrefix='http-professor-tutorial',initial}={}){
 initial??=await ctx.get();const heroId=ready(initial),baseline=preserved(initial);
 const started=await ctx.action('professor-tutorial',{verb:'start',heroId},keyPrefix+'-start');assert.equal(started.professorTutorial.status,'running');
 const first=await ctx.advance(2);phaseOne(first,heroId,baseline);const result=await ctx.advance(2);phaseTwo(result,baseline);
 return completed(await ctx.action('professor-tutorial',{verb:'school',heroId,runId:result.professorTutorial.runId},keyPrefix+'-school'),baseline);
}
function prepareProfessorAccount(game,{owner='local-player',keyPrefix='fixture-professor-account',...options}={}){const pending=game.get(owner);assert.equal(pending.starterSelection.status,'pending');assert.equal(pending.state.heroes.length,0);const initial=game.action(owner,keyPrefix+'-choice','starter-select',{job:'warrior'});return completeProfessorTutorial(game,{owner,keyPrefix,initial,...options});}
async function completeProfessorTutorialBrowser({page,advance,read}){
 const initial=read(),hero=initial.heroes[0],baseline=preserved({state:initial});assert.equal(initial.professorTutorial.status,'ready');assert.equal(initial.heroes.length,1);
 await page.locator('[data-professor-tutorial-verb="start"]:visible').waitFor();await page.locator('[data-professor-tutorial-verb="start"]').click();await page.waitForFunction(()=>state.professorTutorial.status==='running');const runId=read().professorTutorial.runId;
 // Capture the matching visual frame atomically: a separate read can land after
 // that animation ends on a loaded machine, when snapshot().event is null.
 await advance(2);assert.equal(read().professorTutorial.phase,1);
 const basicFrame=await page.waitForFunction(()=>{const visual=BattleArt.snapshot();return visual?.event?.professorTutorial?.phase===1&&visual.p>=.48?{phase:visual.event.professorTutorial.phase,partyHp:visual.partyHp}:false;},null,{timeout:15000});
 const basic=await basicFrame.jsonValue();await basicFrame.dispose();assert(basic.partyHp[0]>0);
 await advance(2);assert.equal(read().professorTutorial.status,'result');
 const counterFrame=await page.waitForFunction(()=>{const visual=BattleArt.snapshot();return visual?.event?.professorTutorial?.phase===2&&visual.p>=.82?{phase:visual.event.professorTutorial.phase,partyHp:visual.partyHp}:false;},null,{timeout:15000});
 const counter=await counterFrame.jsonValue();await counterFrame.dispose();assert.equal(counter.partyHp[0],0);await page.locator('[data-professor-tutorial-verb="school"]:visible').waitFor({timeout:15000});
 assert.match(await page.locator('#professor-tutorial-outcome').innerText(),/정준권 교수 승리/);assert.match(await page.locator('#professor-tutorial-dialogue').innerText(),/약해 역시 마탑 사무직들/);
 await page.locator('[data-professor-tutorial-verb="school"]').click();await page.waitForFunction(()=>state.professorTutorial.status==='completed');await page.locator('#school-view:visible').waitFor();assert.deepEqual(preserved({state:read()}),baseline,'actual browser professor entry leaves ordinary progression unchanged');assert.equal(require('./school-missions.cjs').view(read()).accepted,false);
 return {actualBrowser:true,heroId:hero.id,heroUuid:hero.uuid,runId,phases:[basic,counter],professorWins:true,firstPracticeAccepted:false,noNormalRewards:true};
}
module.exports={completeProfessorTutorial,completeProfessorTutorialHTTP,prepareProfessorAccount,completeProfessorTutorialBrowser};
