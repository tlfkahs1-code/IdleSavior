'use strict';
// Production HTML, Chromium, and an OS-temp SQLite DB on an ephemeral port.
// The clock is controlled only to reach the existing server warning windows.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createFixture}=require('./boss-phase2-test-helper.cjs');
const {createGameServer}=require('./server-v2.cjs');
let playwright;try{playwright=require('playwright');}catch{playwright=require(process.env.IDLESAVIOR_PLAYWRIGHT||path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));}
const executable=[process.env.IDLESAVIOR_TEST_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe',playwright.chromium.executablePath()].find(file=>file&&fs.existsSync(file));
assert(executable,'isolated Chromium is required');
const out=path.resolve(__dirname,'../ui-polish/boss-phase3-one-shot-fix-20261016');fs.mkdirSync(out,{recursive:true});
const report={status:'RUNNING',browser:executable,isolated:true,livePortTouched:false,scenarios:[],screenshots:[],pageErrors:[],consoleErrors:[],httpErrors:[]};
let browser;
async function scenario(name,fixtureOptions={},setup){
 const ctx=createFixture(fixtureOptions),server=createGameServer({game:ctx.game});let context,page;
 try{
  if(setup)setup(ctx);
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const port=server.address().port;assert.notEqual(port,4177);const base='http://127.0.0.1:'+port;
  context=await browser.newContext({viewport:{width:1600,height:900}});page=await context.newPage();
  page.on('pageerror',error=>report.pageErrors.push(name+': '+error.message));
  page.on('console',message=>{if(message.type()==='error')report.consoleErrors.push(name+': '+message.text());});
  page.on('response',response=>{if(response.status()>=400&&response.url().startsWith(base))report.httpErrors.push(name+': '+response.status()+' '+response.url());});
  await page.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.locator('#connection').filter({hasText:'저장 완료 · 연결됨'}).waitFor({timeout:30000});
  await page.evaluate(()=>switchTab('battle'));await page.locator('.boss-open:visible').waitFor();
  const shot=async label=>{const file=path.join(out,name+'-'+label+'.png');await page.screenshot({path:file});report.screenshots.push(file);if(name==='five-person-patterns'&&label==='active'){const artOut=path.resolve(__dirname,'../ui-polish/boss-monster-art-20261016');fs.mkdirSync(artOut,{recursive:true});const artFile=path.join(artOut,'boss-monster-art-active.png');fs.copyFileSync(file,artFile);report.bossMonsterScreenshot=artFile;}};
  const tick=async(seconds=1)=>{for(let i=0;i<seconds;i++){ctx.advance(1000);await page.evaluate(async()=>{while(polling||busy)await new Promise(resolve=>setTimeout(resolve,10));await poll();});}};
  const enter=async({difficulty='hell',stage=100,reserve=true,verifyArt=false}={})=>{
   await page.locator('.boss-open').click();await page.locator('.boss-prep:visible').waitFor();
   const initialSelection=await page.locator('[data-boss-candidate]').evaluate(select=>select.value);
   assert.equal(initialSelection,'normal:100','preparation defaults to the highest reachable boss on the current difficulty');
   await page.locator('[data-boss-candidate]').selectOption('hell:105');
   assert.equal(await page.locator('[data-boss-ui="enter"]').isDisabled(),true);
   assert.match(await page.locator('[data-boss-detail]').innerText(),/104라운드 완료 필요/);
   await page.locator('[data-boss-candidate]').selectOption(difficulty+':'+stage);
   assert.match(await page.locator('[data-boss-detail]').innerText(),/입장 가능/);
   assert.equal(await page.locator('.boss-prep-hero').count(),5);
   if(reserve)await page.locator('[data-boss-skill="1"]').selectOption('warrior_skill_3');
   await shot('preparation');await page.locator('[data-boss-ui="enter"]').click();
   await page.waitForFunction(()=>BossHubUI.run?.status==='ACTIVE',null,{timeout:15000});
   let artState=null;if(verifyArt){
    await page.waitForFunction(()=>document.getElementById('scene')?.dataset.bossArtReady==='true'||!!document.getElementById('scene')?.dataset.bossArtMissing,{timeout:20000});
    artState=await page.evaluate(()=>{const host=document.getElementById('scene'),actors=JSON.parse(host.dataset.actors||'[]');return {ready:host.dataset.bossArtReady,artwork:host.dataset.bossArtwork,assets:host.dataset.bossArtAssets?.split(',').filter(Boolean)||[],missing:host.dataset.bossArtMissing,boss:actors.find(actor=>actor.rank==='boss')}});
    assert.equal(artState.ready,'true','all matched encounter sheets finish lazy loading');assert(artState.assets.length>0,'existing boss pack maps to authored art');assert(artState.boss?.texture==='boss-monster-'+artState.artwork,'the rendered boss uses the new Phaser texture');assert(artState.boss.height>100,'boss sheet is individually scaled above ordinary enemy size');
   }
   const result=await page.evaluate(()=>({id:BossHubUI.run.attemptId,boss:BossHubUI.run.bossName,party:BossHubUI.run.party.length}));
   assert.equal(ctx.stored(result.id).status,'ACTIVE');if(artState){report.scenarios.push({name:'lazy authored boss art',status:'PASS',boss:result.boss,artwork:artState.artwork,packArt:artState.assets,bossSpriteHeight:artState.boss.height,missing:artState.missing||''});await shot('active');}else await shot('active');return result;
  };
  await run({ctx,page,shot,tick,enter,base,port});
 }finally{
  if(context)await context.close();await new Promise(resolve=>server.close(resolve));ctx.close();
 }
}
let run;
(async()=>{
 try{
  browser=await playwright.chromium.launch({executablePath:executable,headless:true});
  run=async({ctx,page,shot,tick,enter,port})=>{
   const before=ctx.game.read(ctx.owner),currency={gold:before.gold,kills:before.kills,token:before.school.materials.academy_token};
   const initial=await enter({verifyArt:true});assert.equal(initial.party,5);assert.equal(initial.boss,'고대 엔트');
   await page.locator('#battle-party [data-battle-hero="1"]').click();assert.equal(await page.locator('#battle-quick-detail').isVisible(),true);
   await page.locator('[data-battle-quick-close]').click();assert.equal(await page.locator('.boss-side').isVisible(),true);
   await tick(4);await page.waitForFunction(()=>BossHubUI.run?.patternState?.current?.kind==='A');await shot('pattern-a-warning');
   assert.equal(await page.locator('[data-boss-ui="guard"]').isDisabled(),false);await page.locator('[data-boss-ui="guard"]').click();
   await page.waitForFunction(()=>BossHubUI.run?.patternState?.current?.guarded===true);
   await tick(6);await page.waitForFunction(()=>BossHubUI.run?.patternState?.lastResult?.result==='GUARDED');await shot('guarded');
   await tick(4);await page.waitForFunction(()=>BossHubUI.run?.patternState?.current?.kind==='B');await shot('pattern-b-warning');
   const skill=page.locator('[data-boss-ui="skill"][data-boss-hero="1"]');assert.equal(await skill.isDisabled(),false);await skill.click();
   await page.waitForFunction(()=>BossHubUI.run?.patternState?.lastResult?.result==='INTERRUPTED');await shot('manual-interrupt');
   const details=await page.evaluate(()=>({cooldown:BossHubUI.run.skillState.find(item=>item.heroId===1).cooldown,last:BossHubUI.run.patternState.lastResult.result,visualMap:document.getElementById('scene').dataset.visualMap,visualPacket:document.getElementById('scene').dataset.packet}));
   assert(details.cooldown>0);assert.equal(details.last,'INTERRUPTED');assert.equal(details.visualMap,'journey');assert(Number(details.visualPacket)>0,'Phaser displayed a server combat packet');
   page.once('dialog',dialog=>dialog.accept());await page.locator('[data-boss-ui="forfeit"]').click();await page.waitForFunction(()=>BossHubUI.run?.status==='FORFEIT');await shot('forfeit-result');
   assert.match(await page.locator('.boss-result:visible').innerText(),/보상.*연결되지/);
   await page.locator('[data-boss-ui="return"]').click();await page.waitForFunction(()=>BossHubUI.run?.screen==='RETURNED');
   const after=ctx.game.read(ctx.owner);assert.equal(after.map,before.map);assert.equal(after.stage,before.stage);assert.equal(after.adventure.difficulty,before.adventure.difficulty);assert.deepEqual({gold:after.gold,kills:after.kills,token:after.school.materials.academy_token},currency);
   assert.equal(await page.locator('.boss-open').isDisabled(),false);await shot('returned-farming');
   await page.locator('#pause').click();for(let i=0;i<20&&ctx.game.read(ctx.owner).kills===before.kills;i++)await tick();
   assert(ctx.game.read(ctx.owner).kills>before.kills,'ordinary hunting resumes only after the return action');
   await page.waitForFunction(()=>{const scene=document.getElementById('scene');return scene?.dataset.bossArtEncounter==='false'&&scene?.dataset.bossArtCacheCount==='0';},null,{timeout:15000});
   report.scenarios.push({name:'manual A/B and forfeit',status:'PASS',port,attemptId:initial.id,boss:initial.boss,partySize:initial.party,serverCooldown:details.cooldown,guard:'GUARDED',interrupt:'INTERRUPTED',forfeit:'FORFEIT',return:'RETURNED',normalRewardsUnchangedDuringBoss:true,normalHuntingResumed:true,bossTexturesReleasedAfterEncounter:true});
  };
  await scenario('five-person-patterns');
  run=async({ctx,page,shot,tick,enter,port})=>{
   const {id}=await enter({difficulty:'normal',stage:10,reserve:true});
   await tick(4);await page.waitForFunction(()=>BossHubUI.run?.patternState?.current?.kind==='A');
   assert.equal(await page.evaluate(()=>BossHubUI.run.status),'ACTIVE');
   assert((await page.evaluate(()=>BossHubUI.run.bossHp))>0,'late-game party does not one-shot the preview boss');await shot('strong-party-pattern-a');
   await page.locator('[data-boss-ui="guard"]').click();await page.waitForFunction(()=>BossHubUI.run?.patternState?.current?.guarded===true);
   await tick(6);await page.waitForFunction(()=>BossHubUI.run?.patternState?.lastResult?.result==='GUARDED');
   assert.equal(await page.evaluate(()=>BossHubUI.run.status),'ACTIVE');
   await tick(4);await page.waitForFunction(()=>BossHubUI.run?.patternState?.current?.kind==='B');
   assert.equal(await page.evaluate(()=>BossHubUI.run.status),'ACTIVE');assert((await page.evaluate(()=>BossHubUI.run.bossHp))>0,'late-game party reaches the interrupt window alive');await shot('strong-party-pattern-b');
   const skill=page.locator('[data-boss-ui="skill"][data-boss-hero="1"]');assert.equal(await skill.isDisabled(),false);await skill.click();
   await page.waitForFunction(()=>BossHubUI.run?.patternState?.lastResult?.result==='INTERRUPTED');
   assert.equal(await page.evaluate(()=>BossHubUI.run.status),'ACTIVE');await shot('strong-party-interrupt');
   page.once('dialog',dialog=>dialog.accept());await page.locator('[data-boss-ui="forfeit"]').click();await page.waitForFunction(()=>BossHubUI.run?.status==='FORFEIT');
   await page.locator('[data-boss-ui="return"]').click();await page.waitForFunction(()=>BossHubUI.run?.screen==='RETURNED');
   assert.equal(ctx.stored(id).status,'FORFEIT');report.scenarios.push({name:'strong party sees both warning windows',status:'PASS',port,bossHpAtPatternA:true,bossHpAtPatternB:true,guard:'GUARDED',interrupt:'INTERRUPTED',returned:true});
  };
  await scenario('strong-party-pattern-windows',{strong:true});
  run=async({ctx,page,shot,tick,enter,port})=>{
   const {id}=await enter({difficulty:'normal',stage:10,reserve:false});let result='ACTIVE';for(let i=0;i<200&&result==='ACTIVE';i++){await tick();result=await page.evaluate(()=>BossHubUI.run.status);}
   assert.equal(result,'VICTORY');assert.equal(ctx.stored(id).status,'VICTORY');await shot('victory-result');
   assert.equal(await page.locator('.boss-result:visible').count(),1);await page.locator('[data-boss-ui="return"]').click();await page.waitForFunction(()=>BossHubUI.run?.screen==='RETURNED');
   report.scenarios.push({name:'server victory',status:'PASS',port,attemptId:id,result,returned:true});
  };
  await scenario('victory',{strong:true});
  run=async({ctx,page,shot,tick,enter,port})=>{
   const {id}=await enter({difficulty:'hell',stage:100,reserve:false});let result='ACTIVE';for(let i=0;i<15&&result==='ACTIVE';i++){await tick();result=await page.evaluate(()=>BossHubUI.run.status);}
   assert.equal(result,'DEFEAT');assert.equal(ctx.stored(id).status,'DEFEAT');await shot('defeat-result');
   report.scenarios.push({name:'server party defeat',status:'PASS',port,attemptId:id,result});
  };
  await scenario('defeat',{},ctx=>{ctx.game.transaction(()=>{const s=ctx.game.read(ctx.owner);for(const hero of s.heroes){hero.level=1;hero.gear={};}ctx.game.write(ctx.owner,s);});});
  run=async({ctx,page,shot,enter,port})=>{
   const {id}=await enter();await page.reload({waitUntil:'domcontentloaded'});await page.locator('#connection').filter({hasText:'저장 완료 · 연결됨'}).waitFor({timeout:30000});
   await page.evaluate(()=>switchTab('battle'));await page.waitForFunction(()=>BossHubUI.run?.status==='DEFEAT');
   assert(['client_exit','execution_replaced'].includes(ctx.stored(id).resultReason));await shot('refresh-defeat');
   await page.locator('[data-boss-ui="return"]').click();await page.waitForFunction(()=>BossHubUI.run?.screen==='RETURNED');
   report.scenarios.push({name:'refresh ends attempt',status:'PASS',port,attemptId:id,reason:ctx.stored(id).resultReason,returned:true});
  };
  await scenario('refresh-failure');
  run=async({ctx,page,shot,enter,port})=>{
   const {id}=await enter();ctx.advance(10000);
   await page.evaluate(async()=>{while(polling||busy)await new Promise(resolve=>setTimeout(resolve,10));await poll();});
   await page.waitForFunction(()=>BossHubUI.run?.status==='DEFEAT');assert.equal(ctx.stored(id).resultReason,'connection_timeout');
   await shot('timeout-defeat');report.scenarios.push({name:'lease timeout',status:'PASS',port,attemptId:id,reason:'connection_timeout'});
  };
  await scenario('timeout-failure');
  assert.deepEqual(report.pageErrors,[]);
  assert(report.consoleErrors.every(line=>line.startsWith('timeout-failure: ')&&line.includes('400 (Bad Request)')),report.consoleErrors.join('\n'));
  assert(report.httpErrors.every(line=>line.startsWith('timeout-failure: 400 ')&&line.endsWith('/api/action')),report.httpErrors.join('\n'));
  report.expectedConsoleErrors=report.consoleErrors.length;
  report.status='PASS';report.command='node boss-phase3-browser.test.cjs';report.completedAt=new Date().toISOString();console.log('PASS boss Phase 3 real Chromium: 5-party entry, A guard, B manual interrupt, server cooldown, victory, defeat, forfeit, refresh failure, return.');
 }catch(error){report.status='FAIL';report.error=error.stack;console.error(error.stack);process.exitCode=1;}
 finally{if(browser)await browser.close();fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');}
})();
