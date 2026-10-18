'use strict';
const {completeProfessorTutorialBrowser}=require('./professor-tutorial-test-helper.cjs');
// Real browser, own temporary DB/server, fresh isolated profile. No live account
// or running browser is accessed; the main play-through never receives grants.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Economy}=require('./economy.cjs'),{createGameServer}=require('./server-v2.cjs');
const E=require('./engine.js'),School=require('./school-system.js'),Missions=require('./school-missions.cjs');
let pw;try{pw=require('playwright');}catch{pw=require(process.env.IDLESAVIOR_PLAYWRIGHT||'C:/Users/tlfka/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');}
const executable=process.env.IDLESAVIOR_TEST_BROWSER||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',pw.chromium.executablePath()].find(file=>fs.existsSync(file));
assert(executable,'An installed test browser is required');
const out=path.resolve(__dirname,'../ui-polish/school-professor-browser-20261013'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-school-professor-'));
fs.mkdirSync(out,{recursive:true});
const report={status:'running',scope:'One-time professor mission real browser flow',isolation:{temporaryDatabase:true,newBrowserProfile:true,liveServerRequested:false,liveDatabaseOpened:false,mainFlowTokenGrants:false},steps:[],screenshots:[],boundaryChecks:[],pageErrors:[],consoleErrors:[],browserExecutable:executable};
let now=1700000000000,game,server,base,browser,context,page,latest,dbFile=path.join(dir,'new.sqlite'),bodies=[],delay=false;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const stored=()=>game.read('local-player');
function numbers(){const s=stored();School.bind(s);return {tokens:s.school.materials.academy_token,buildings:{...s.school.buildings},research:{...s.school.research},bonuses:{...s.school.bonuses},mission:Missions.view(s),heroStats:s.heroes.map(h=>({id:h.id,level:h.level,...E.stats(h)})),partyHp:s.battle?.partyHp?.slice()};}
async function start(port=0){game=new Economy(dbFile,{now:()=>now,rng:()=>.4});server=createGameServer({game});await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});base='http://127.0.0.1:'+server.address().port;}
async function stop(){if(server){const old=server;server=null;await new Promise((resolve,reject)=>old.close(e=>e?reject(e):resolve()));game=null;}}
async function connect(saved){
 context=await browser.newContext({viewport:{width:1600,height:1000},deviceScaleFactor:1,...(saved?{storageState:saved}:{})});page=await context.newPage();latest=null;
 page.on('pageerror',e=>report.pageErrors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.consoleErrors.push(m.text());});
 page.on('response',async r=>{if(r.url().startsWith(base+'/api/')&&r.ok())try{const d=await r.json();if(d.school?.professorMission)latest=d;}catch{}});
 await page.route('**/*',async route=>{const req=route.request(),url=new URL(req.url());if(url.origin!==base)return route.abort();if(url.pathname==='/api/action'){const body=req.postDataJSON();if(['school-mission','school-upgrade'].includes(body.type)){bodies.push(body);if(delay)await sleep(250);}}return route.continue();});
 await page.goto(base,{waitUntil:'domcontentloaded'});await page.locator('#connection').filter({hasText:'저장 완료 · 연결됨'}).waitFor({timeout:30000});assert(latest);
 if(stored().starterSelection?.status==='pending'){await page.locator('[data-starter-select="warrior"]').click();await page.locator('#starter-selection').waitFor({state:'hidden'});assert.equal(stored().starterSelection.selectedJob,'warrior');report.initialSelection={job:'warrior',actualBrowser:true};}
 if(stored().professorTutorial?.status==='ready'){report.initialTutorial=await completeProfessorTutorialBrowser({page,advance:clock,read:stored});await page.locator('#game-screen-close').click();await page.locator('#lobby-view:visible').waitFor();}
}
async function school(){await page.locator('.game-window nav button[data-tab="more"]:visible').first().click();await page.locator('button[data-tab="school"]:visible').first().click();await page.locator('#school-view:visible').waitFor();}
async function shot(name){const file=path.join(out,name+'.png');await page.screenshot({path:file,fullPage:true});report.screenshots.push({step:name,path:file});}
async function clock(seconds){now+=seconds*1000;for(let i=0;i<150;i++){if(latest?.serverTime===now)return;await sleep(50);}throw Error('Actual page did not poll the test clock');}
async function pause(){await page.locator('#pause').click();for(let i=0;i<100&&!stored().paused;i++)await sleep(20);assert(stored().paused);}
function note(step,extra={}){report.steps.push({step,...numbers(),...extra});}
async function retry(body){const before=JSON.stringify(stored()),r=await context.request.post(base+'/api/action',{headers:{Origin:base},data:body});assert.equal(r.status(),200);assert.equal(JSON.stringify(stored()),before,'exact request retry cannot change saved state twice');}
async function mission(verb){
 const button=page.locator('#school-professor-mission [data-school-mission-verb="'+verb+'"]');await button.waitFor();assert.equal(await button.isDisabled(),false);const n=bodies.length;delay=true;await button.click();
 assert.equal(await button.isDisabled(),true,'mission pending disables duplicate click');
 const wanted={accept:'in_progress',report:'reported',claim:'claimed'}[verb];for(let i=0;i<150&&Missions.view(stored()).status!==wanted;i++)await sleep(20);delay=false;
 assert.equal(Missions.view(stored()).status,wanted);assert.equal(bodies.length,n+1,'one click sends one request');await retry(bodies.at(-1));
}
async function upgrade(kind,id){
 const before=numbers(),button=page.locator('[data-school-kind="'+kind+'"][data-school-id="'+id+'"]');assert.equal(await button.isDisabled(),false);await button.click();await page.locator('#school-upgrade-dialog[open]').waitFor();await page.locator('#school-upgrade-commit').click();await page.locator('#school-upgrade-dialog').waitFor({state:'hidden'});
 assert.equal(numbers()[kind==='building'?'buildings':'research'][id],before[kind==='building'?'buildings':'research'][id]+1);await retry(bodies.at(-1));
}
async function rejection(verb,key){const before=JSON.stringify(stored()),r=await context.request.post(base+'/api/action',{headers:{Origin:base},data:{key,type:'school-mission',args:{id:Missions.config.id,verb}}});assert.equal(r.status(),400);assert.equal(JSON.stringify(stored()),before);return (await r.json()).error;}
(async()=>{
 try{
  await start();browser=await pw.chromium.launch({executablePath:executable,headless:true});await connect();await school();assert.equal(numbers().tokens,0);assert.equal(numbers().mission.status,'available');assert.equal(numbers().mission.objectives[1].complete,false,'default building0 is not an achievement');assert.match(await page.locator('#school-professor-mission').innerText(),/정준권 교수/);assert.equal(await page.locator('#game-screen-close').isVisible(),true);await shot('01-new-account-offer');
  await mission('accept');assert.match(await rejection('claim','browser-premature-claim'),/보고|목표/);note('01 accept, zero materials, premature claim refused');await shot('02-accepted-and-instructions');
  await page.reload({waitUntil:'domcontentloaded'});await page.locator('#connection').filter({hasText:'저장 완료 · 연결됨'}).waitFor();await school();assert.equal(numbers().mission.accepted,true);note('02 reconnect during mission preserves acceptance and objectives');
  await page.locator('#school-professor-mission [data-school-mission-goal="journey_completion"]').click();await page.locator('#regions-view:visible').waitFor();assert.match(await page.locator('#world-route-title').innerText(),/마물의 숲/);await page.locator('#world-farm').click();await page.locator('#battle-view:visible').waitFor();
  const initial=stored().kills;await clock(10);await school();assert.equal(numbers().tokens,5);assert.match(await page.locator('#school-mission-condition').innerText(),/학교 증표.*필요 10.*보유 5/);assert.match(await page.locator('#school-mission-condition').innerText(),/10마리.*5개/);assert.equal(await page.locator('#school-professor-mission [data-school-mission-goal="journey_completion"]').isDisabled(),false,'materials shortage never disables the acquisition route');await shot('03a-earned-five-building-shortage');
  await page.locator('#school-professor-mission [data-school-mission-goal="journey_completion"]').click();await page.locator('#world-farm').click();await page.locator('#battle-view:visible').waitFor();for(let i=0;i<2;i++)await clock(10);assert.equal(stored().kills-initial,30);assert.equal(numbers().tokens,15);assert.equal(numbers().mission.objectives[0].complete,true);await pause();note('03 actual existing encounter completions, 30 normal kills earn15tokens');await shot('03-actual-normal-combat');
  await school();await page.locator('#school-professor-mission [data-school-mission-goal="training_ground"]').click();assert.equal(await page.locator('[data-school-kind="building"][data-school-id="training_ground"]').isVisible(),true);
  const before=numbers();await upgrade('building','training_ground');assert.equal(numbers().tokens,5);assert.equal(numbers().mission.currentObjective.id,'research');note('04 earned tokens pay existing building cost10');
  await page.locator('#school-professor-mission [data-school-mission-goal="research"]').click();await upgrade('research','health');const after=numbers();assert.equal(after.tokens,0);assert.equal(after.mission.status,'ready_to_report');assert.equal(after.bonuses.hpPct,1);assert.equal(after.heroStats[0].hp,Math.round(before.heroStats[0].hp*1.01));assert(after.heroStats[0].hp>before.heroStats[0].hp);assert.deepEqual(after.partyHp,before.partyHp,'research does not grant a free heal');note('05 existing research cost5, health bonus once, ready for report',{baseline:before});await shot('04-ready-for-report');
  await mission('report');assert.equal(numbers().tokens,0);note('06 report does not award tokens');await shot('05-reported-before-claim');await mission('claim');assert.equal(numbers().tokens,5);assert.equal(game.db.prepare("SELECT count(*) AS n FROM ledger WHERE type='school_mission_reward'").get().n,1);assert.match(await rejection('claim','browser-second-claim-new-key'),/이미/);note('07 claim awards temporary5 once; different-key duplicate refused');await shot('06-claimed');
  const final=numbers(),saved=await context.storageState(),port=server.address().port;await context.close();context=null;await stop();await start(port);await connect(saved);await school();assert.deepEqual(numbers(),final);note('08 SQLite/server restart and fresh browser reconnect retain completed mission');await shot('07-reconnect-completed');
  await page.keyboard.press('Escape');await page.locator('#lobby-view:visible').waitFor();await school();await page.locator('#game-screen-close').click();await page.locator('#lobby-view:visible').waitFor();report.boundaryChecks.push({check:'Esc and close retain existing school navigation',status:'PASS'});
  report.main={normalKills:30,earned:15,spent:15,reward:5,beforeResearch:before,afterResearch:after,final};
  // Separate legacy/max-level fixture, never part of the normal acquisition flow.
  await context.close();context=null;await stop();dbFile=path.join(dir,'existing-max.sqlite');await start();
  game.action('local-player','existing-fixture-starter','starter-select',{job:'warrior'});game.transaction(()=>{const s=stored();delete s.starterSelection;delete s.professorTutorial;game.write('local-player',s);});
  game.transaction(()=>{const s=stored();s.paused=true;s.kills=9999;s.school.buildings.training_ground=3;s.school.research.attack=6;s.school.research.health=6;game.write('local-player',s);});
  await connect();await school();assert.equal(numbers().tokens,0);assert.equal(numbers().mission.objectives[0].complete,false,'lifetime kills cannot fabricate an old completion receipt');assert.equal(numbers().mission.objectives[1].complete,true);assert.equal(numbers().mission.objectives[2].complete,true);await mission('accept');assert.equal(numbers().mission.currentObjective.id,'journey_completion');assert.equal(await page.locator('[data-school-kind="building"][data-school-id="training_ground"]').isDisabled(),true);await shot('08-existing-max-no-invented-history');
  await page.locator('#school-professor-mission [data-school-mission-goal="journey_completion"]').click();await page.locator('#world-farm').click();await page.locator('#battle-view:visible').waitFor();await clock(10);assert.equal(numbers().mission.status,'ready_to_report');await pause();await school();await mission('report');await mission('claim');assert.equal(numbers().mission.claimed,true);note('09 existing maxed progression recognized, real new encounter enables report, no repeat upgrade');await shot('09-existing-max-completed');
  report.existingFixture={explicitFixture:true,building:3,attack:6,health:6,historicalKills:9999,noDirectTokenGrant:true,final:numbers()};assert.equal(report.pageErrors.length,0,report.pageErrors.join('\n'));assert.equal(report.consoleErrors.length,0,report.consoleErrors.join('\n'));report.status='PASS';report.command='node school-mission-browser.test.cjs';report.completedAt=new Date().toISOString();
  console.log('PASS actual professor browser flow: accept -> normal combat ->15 earned -> training1 -> health1 -> report ->5 reward -> DB/browser reconnect; existing max-level fixture also completes without repeat upgrades.');
 }catch(e){report.status='FAIL';report.failure=e.stack;if(page)try{await shot('failure');}catch{}console.error(e.stack);process.exitCode=1;}
 finally{if(context)await context.close();if(browser)await browser.close();await stop();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');const target=path.resolve(dir),temp=path.resolve(os.tmpdir())+path.sep;assert(target.startsWith(temp)&&path.basename(target).startsWith('idlesavior-school-professor-'));fs.rmSync(target,{recursive:true,force:true});}
})();
