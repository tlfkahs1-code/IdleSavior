'use strict';
const {completeProfessorTutorialBrowser}=require('./professor-tutorial-test-helper.cjs');
// Browser verification uses a new profile, a temporary SQLite DB and our local
// ephemeral server only. It never connects to running Chrome/Edge or live :4177.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Economy}=require('./economy.cjs'),{createGameServer}=require('./server-v2.cjs');
const E=require('./engine.js'),School=require('./school-system.js'),Reward=require('./school-reward-config.cjs');
let pw;try{pw=require('playwright');}catch{pw=require(process.env.IDLESAVIOR_PLAYWRIGHT||'C:/Users/tlfka/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');}
const executable=process.env.IDLESAVIOR_TEST_BROWSER||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',pw.chromium.executablePath()].find(file=>fs.existsSync(file));
assert(executable,'A local test browser executable is required');
const out=path.resolve(__dirname,'../ui-polish/school-browser-20261013'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-school-browser-')),dbFile=path.join(dir,'test.sqlite');
fs.mkdirSync(out,{recursive:true});
const report={status:'running',scope:'Actual browser normal school acquisition and upgrade flow',isolation:{newBrowserProfile:true,newTemporaryDatabase:true,liveServerRequested:false,liveAccountOpened:false,directTokenGrant:false},acquisition:{...Reward},steps:[],screenshots:[],consoleErrors:[],pageErrors:[],failedRequests:[],boundaryChecks:[],browserExecutable:executable};
let now=1700000000000,game,server,base,browser,context,page,latest,actionBodies=[],delaySchool=false;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function stored(){return game.read('local-player');}
function schoolNumbers(){const state=stored();School.bind(state);return {tokens:state.school.materials.academy_token,buildings:{...state.school.buildings},research:{...state.school.research},bonuses:{...state.school.bonuses},heroStats:state.heroes.map(h=>({id:h.id,level:h.level,...E.stats(h),skillMultiplier:E.skill(h).multiplier})),partyHp:state.battle?.partyHp?.slice()};}
async function start(port=0){game=new Economy(dbFile,{now:()=>now,rng:()=>.4});server=createGameServer({game});await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});base='http://127.0.0.1:'+server.address().port;}
async function stop(){if(server){const current=server;server=null;await new Promise((resolve,reject)=>current.close(e=>e?reject(e):resolve()));game=null;}}
async function connect(saved){
 context=await browser.newContext({viewport:{width:1600,height:1000},deviceScaleFactor:1,...(saved?{storageState:saved}:{})});page=await context.newPage();latest=null;
 page.on('console',m=>{if(m.type()==='error')report.consoleErrors.push(m.text());});page.on('pageerror',e=>report.pageErrors.push(e.message));page.on('requestfailed',r=>report.failedRequests.push({url:r.url().replace(base,'<test-server>'),failure:r.failure()?.errorText}));
 page.on('response',async r=>{if(r.url().startsWith(base+'/api/')&&r.ok())try{const data=await r.json();if(data.state&&data.school)latest=data;}catch{}});
 await page.route('**/*',async route=>{const req=route.request(),url=new URL(req.url());if(url.origin!==base)return route.abort();if(url.pathname==='/api/action'){const body=req.postDataJSON();if(body.type==='school-upgrade'){actionBodies.push(body);if(delaySchool)await sleep(250);}}return route.continue();});
 await page.goto(base,{waitUntil:'domcontentloaded'});await page.locator('#connection').filter({hasText:'저장 완료 · 연결됨'}).waitFor({timeout:30000});assert(latest,'Actual page must receive the server school snapshot');
 if(stored().starterSelection?.status==='pending'){await page.locator('[data-starter-select="warrior"]').click();await page.locator('#starter-selection').waitFor({state:'hidden'});assert.equal(stored().starterSelection.selectedJob,'warrior');report.initialSelection={job:'warrior',actualBrowser:true};}
 if(stored().professorTutorial?.status==='ready'){report.initialTutorial=await completeProfessorTutorialBrowser({page,advance:refreshByClock,read:stored});await page.locator('#game-screen-close').click();await page.locator('#lobby-view:visible').waitFor();}
}
async function school(){await page.locator('.bottom-navigation button[data-tab="more"]:visible').click();await page.locator('button[data-tab="school"]:visible').first().click();await page.locator('#school-view:visible').waitFor();}
async function shot(name){const file=path.join(out,name+'.png');await page.screenshot({path:file,fullPage:true});report.screenshots.push({step:name,path:file});}
async function refreshByClock(seconds){const previous=latest?.serverTime;now+=seconds*1000;for(let i=0;i<100;i++){if(latest?.serverTime===now&&latest?.serverTime!==previous)return;await sleep(50);}throw Error('The page did not poll the controlled test clock');}
function note(step,extra={}){report.steps.push({step,...schoolNumbers(),...extra});}
async function upgrade(kind,id){
 const before=schoolNumbers(),button=page.locator('[data-school-kind="'+kind+'"][data-school-id="'+id+'"]');assert.equal(await button.isDisabled(),false,'earned tokens and server prerequisites enable '+id);
 await button.click();await page.locator('#school-upgrade-dialog[open]').waitFor();delaySchool=true;const bodyCount=actionBodies.length;
 await page.locator('#school-upgrade-commit').click();assert.equal(await page.locator('#school-upgrade-commit').isDisabled(),true,'pending request disables confirmation');
 await page.locator('#school-upgrade-dialog').waitFor({state:'hidden'});delaySchool=false;assert.equal(actionBodies.length,bodyCount+1,'one click creates one mutation');
 const after=schoolNumbers();assert.equal(after[kind==='building'?'buildings':'research'][id],before[kind==='building'?'buildings':'research'][id]+1);
 assert.equal(Number((await page.locator('#school-materials b').innerText()).replace(/,/g,'')),after.tokens,'visible wallet matches saved server balance');
 const body=actionBodies.at(-1),unchanged=JSON.stringify(stored()),response=await context.request.post(base+'/api/action',{headers:{Origin:base},data:body});assert.equal(response.status(),200);assert.equal(JSON.stringify(stored()),unchanged,'exact browser request retry cannot spend twice');report.boundaryChecks.push({kind,id,check:'same-key retry preserves saved wallet/level',status:'PASS'});
 return {before,after};
}
(async()=>{
 try{
  await start();browser=await pw.chromium.launch({executablePath:executable,headless:true});await connect();await school();
  assert.equal(schoolNumbers().tokens,0);assert.equal(await page.locator('[data-school-id="training_ground"]').isDisabled(),true);
  assert.match(await page.locator('[data-school-card="training_ground"] .school-cost').innerText(),/필요 10 \/ 보유 0/);assert.equal(await page.locator('[data-school-card="training_ground"] .school-cost').isVisible(),true);
  assert.equal(await page.locator('[data-school-card="attack"] .school-condition').isVisible(),true);assert.match(await page.locator('[data-school-card="attack"] .school-condition').innerText(),/전투훈련장|건물/);
  assert.equal(await page.locator('#school-acquisition').isVisible(),true);assert.match(await page.locator('#school-acquisition-progress').innerText(),/10마리.*5개/);assert.equal(await page.locator('#game-screen-close').isVisible(),true);assert.equal(await page.locator('.adventure-navigation').isVisible(),false,'battle-only menu does not duplicate the approved school navigation');note('01 zero tokens: visible cost, lock reason, acquisition and existing close');await shot('01-zero-and-rules');
  const beforeRejected=JSON.stringify(stored()),rejected=await context.request.post(base+'/api/action',{headers:{Origin:base},data:{key:'browser-no-token-build',type:'school-upgrade',args:{kind:'building',id:'training_ground',expectedLevel:0}}});assert.equal(rejected.status(),400);assert.match((await rejected.json()).error,/학교 증표/);assert.equal(JSON.stringify(stored()),beforeRejected);report.boundaryChecks.push({check:'insufficient materials do not change server state',status:'PASS'});
  await page.locator('#school-acquisition button').click();await page.locator('#regions-view:visible').waitFor();assert.match(await page.locator('#world-route-title').innerText(),/마물의 숲/);await page.locator('#world-farm').click();await page.locator('#battle-view:visible').waitFor();note('02 actual acquisition route enters the existing first journey round');
  const initialKills=stored().kills;
  for(let i=0;i<9;i++){await refreshByClock(10);assert(stored().kills>initialKills,'normal server combat advances');}
  const earned=schoolNumbers();assert.equal(earned.tokens,45);assert.equal(stored().kills-initialKills,90);note('03 real server combat earns existing tokens without grants',{normalKills:90,controlledElapsedSeconds:90});await shot('02-normal-repeat-combat');
  await page.locator('#pause').click();for(let i=0;i<50&&!stored().paused;i++)await sleep(20);assert.equal(stored().paused,true);
  const rewardCount=game.db.prepare("SELECT count(*) AS n FROM ledger WHERE type='school_reward'").get().n;
  await page.reload({waitUntil:'domcontentloaded'});await page.locator('#connection').filter({hasText:'저장 완료 · 연결됨'}).waitFor();assert.equal(schoolNumbers().tokens,45);assert.equal(game.db.prepare("SELECT count(*) AS n FROM ledger WHERE type='school_reward'").get().n,rewardCount,'refresh of the same completed combat cannot pay twice');
  await school();await page.locator('#school-materials b').filter({hasText:'45'}).waitFor();assert.match(await page.locator('#school-acquisition-progress').innerText(),/최근 획득: 학교 증표 5개/);note('04 returning school shows actual earned balance and server reward result');await shot('03-earned-wallet');
  const baseline=schoolNumbers();await upgrade('building','training_ground');note('05 training ground advances with earned tokens');
  await upgrade('research','attack');await upgrade('research','attack');await upgrade('research','health');await upgrade('building','magic_lab');await upgrade('research','skill_damage');
  const final=schoolNumbers();assert.equal(final.tokens,0);assert.deepEqual(final.bonuses,{attackPct:2,hpPct:1,skillDamagePct:1});assert.equal(final.heroStats[0].attack,28);assert.equal(final.heroStats[0].hp,169);assert.equal(final.heroStats[0].skillMultiplier,1.414);assert.deepEqual(final.partyHp,baseline.partyHp,'health research raises max HP without granting a free heal');
  assert.match(await page.locator('#school-status').innerText(),/강화|레벨|학교 증표/);note('06 all research applies immediately',{baseline,spentTokens:45});await shot('04-upgraded-school');
  await page.locator('[data-school-panel-target="research"]').click();assert.equal(await page.locator('#school-view').getAttribute('data-school-panel'),'research');await shot('05-research-tab');
  await page.keyboard.press('Escape');await page.locator('#lobby-view:visible').waitFor();await school();await page.locator('#game-screen-close').click();await page.locator('#lobby-view:visible').waitFor();report.boundaryChecks.push({check:'existing research tab, Esc and close X really navigate',status:'PASS'});
  await page.reload({waitUntil:'domcontentloaded'});await page.locator('#connection').filter({hasText:'저장 완료 · 연결됨'}).waitFor();await school();assert.deepEqual(schoolNumbers(),final);note('07 actual browser refresh preserves balance/levels/stats');
  const saved=await context.storageState();const port=server.address().port;await context.close();context=null;await stop();await start(port);await connect(saved);await school();assert.deepEqual(schoolNumbers(),final);note('08 actual SQLite/server restart and fresh browser context preserve the same account');await shot('06-reconnected-school');
  const read=stored();for(let i=0;i<20;i++){game.bonuses('local-player',read);assert.deepEqual(E.stats(read.heroes[0]),{attack:28,hp:169});}report.boundaryChecks.push({check:'repeated full account bonus calculation never accumulates research',status:'PASS'});
  assert.equal(report.pageErrors.length,0,report.pageErrors.join('\n'));assert.equal(report.consoleErrors.length,0,report.consoleErrors.join('\n'));
  report.status='PASS';report.baseline=baseline;report.final=final;report.normalKills=90;report.earnedTokens=45;report.spentTokens=45;report.command='node school-browser-flow.test.cjs';report.completedAt=new Date().toISOString();
  console.log('PASS actual school browser flow: 0 tokens -> existing first-round repeats -> 45 earned -> two buildings/three research -> stats -> refresh -> DB/server/browser reconnect; real screenshots saved.');
 }catch(error){report.status='FAIL';report.failure=error.stack;if(page)try{await shot('failure');}catch{}console.error(error.stack);process.exitCode=1;}
 finally{if(context)await context.close();if(browser)await browser.close();await stop();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');const target=path.resolve(dir),temp=path.resolve(os.tmpdir())+path.sep;assert(target.startsWith(temp)&&path.basename(target).startsWith('idlesavior-school-browser-'),'cleanup is restricted to the isolated test directory');fs.rmSync(target,{recursive:true,force:true});}
})();
