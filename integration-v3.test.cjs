'use strict';
const {completeProfessorTutorial}=require('./professor-tutorial-test-helper.cjs');
let fixtureClock=1000;
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Economy}=require('./economy.cjs'),{createGameServer}=require('./server-v2.cjs'),D=require('./game-data'),E=require('./engine');

// Isolated temporary economy and a fresh browser profile: no existing browser,
// shared profile, live development server or real database is used by this suite.
function browserRuntime(){
 let playwright;try{playwright=require('playwright');}catch(error){if(error.code!=='MODULE_NOT_FOUND')throw error;playwright=require(process.env.IDLESAVIOR_PLAYWRIGHT_MODULE||path.join(os.homedir(),'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules','playwright'));}
 const candidates=[process.env.IDLESAVIOR_BROWSER_EXECUTABLE,playwright.chromium.executablePath(),'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'];
 const executablePath=candidates.find(file=>file&&fs.existsSync(file));assert(executablePath,'Install a Playwright browser or set IDLESAVIOR_BROWSER_EXECUTABLE for isolated browser verification.');
 return {playwright,executablePath};
}

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-http-')),game=new Economy(path.join(dir,'test.sqlite'),{now:()=>fixtureClock,rng:()=>.4});
assert.equal(game.read('local-player').heroes.length,0);
game.action('local-player','integration-starter-once','starter-select',{job:'warrior'});completeProfessorTutorial(game,{advance:seconds=>{fixtureClock+=seconds*1000;},keyPrefix:'compat-integration-v3'});
game.transaction(()=>{const s=game.read('local-player');E.tick(s,0);s.paused=true;s.gold=10000;game.write('local-player',s);});
const candidate=game.createItem('local-player','gear_normal_000','ui-fixture'),server=createGameServer({game});

(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;let browser;
 try{
  assert.equal((await fetch(base+'/api/items')).status,401);const home=await fetch(base+'/'),html=await home.text();assert.equal(home.status,200);
  const resources=[...html.matchAll(/(?:src|href)="([^"#]+\.(?:js|css))"/g)].map(match=>match[1]);
  for(const file of resources)assert.equal((await fetch(base+'/'+file)).status,200,file);
  assert.equal((await fetch(base+'/data/farming-v2.sqlite')).status,404);assert.equal((await fetch(base+'/work/anything.js')).status,404);
  const first=await fetch(base+'/api/state'),cookie=first.headers.get('set-cookie').split(';')[0];
  const post=(url,data,origin=base)=>fetch(base+url,{method:'POST',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(data)});
  assert.equal((await post('/api/quote',{mode:'sell',ids:[candidate.id]},'https://example.invalid')).status,403);
  assert.equal((await post('/api/quote',{mode:'sell',ids:[candidate.id]},'http://localhost:'+server.address().port)).status,200);
  for(const args of [null,[],42])assert.equal((await post('/api/action',{key:'invalid-v6-arguments',type:'pause',args})).status,400);
  assert.equal((await fetch(base+'/api/items?limit=9000',{headers:{Cookie:cookie}})).status,400);

  // The former VM document double could not execute current tooltip creation,
  // SVG attributes or dialog behavior. The full production page uses native
  // DOM, canvas and Phaser, preserving every original integration check.
  const runtime=browserRuntime();browser=await runtime.playwright.chromium.launch({executablePath:runtime.executablePath,headless:true});
  const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage(),pageErrors=[],loadedScripts=new Map();
  page.on('pageerror',error=>pageErrors.push(error.message));
  page.on('response',response=>{if(response.request().resourceType()==='script')loadedScripts.set(new URL(response.url()).pathname.slice(1),response.status());});
  await page.goto(base+'/',{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>document.getElementById('hero-name')?.textContent&&document.getElementById('connection')?.textContent==='저장 완료 · 연결됨',{},{timeout:30000});
  assert.equal(await page.locator('#connection').textContent(),'저장 완료 · 연결됨');
  const scripts=[...html.matchAll(/<script src="([^"]+)"/g)].map(match=>match[1]);
  assert.deepEqual(await page.evaluate(()=>[...document.scripts].map(script=>new URL(script.src).pathname.slice(1))),scripts,'all production scripts retain their HTML load order');
  for(const file of scripts)assert.equal(loadedScripts.get(file),200,'production script loaded in the actual browser: '+file);
  assert(await page.evaluate(()=>!!globalThis.Phaser&&typeof InventoryUI.render==='function'&&typeof CharacterSprites.draw==='function'&&typeof SchoolUI.render==='function'),'actual Phaser, inventory, sprites and school scripts initialized');

  await page.evaluate(()=>switchTab('inventory'));await page.waitForSelector('#inventory [data-inspect-item="'+candidate.id+'"]');
  await page.evaluate(()=>{equipmentHero=999;accept({state,items,revision,gacha:catalog,recruitMissions,promotions,fusion:fusionState});});
  assert.equal(await page.evaluate(()=>equipmentHero),1,'invalid equipment selection falls back to the existing hero');
  const beforeCompare=game.read('local-player');await page.locator('#inventory [data-inspect-item="'+candidate.id+'"]').first().click();
  await page.waitForFunction(()=>document.getElementById('item-detail').open);
  const comparison=await page.locator('#item-detail-compare').innerHTML();assert(comparison.includes('치명타 확률'));assert(comparison.includes('흡혈'));
  assert.deepEqual(game.read('local-player'),beforeCompare,'comparison dialog does not change server state');await page.locator('#item-detail-close').click();
  await page.locator('.inventory-cleanup > summary').click();await page.locator('.cleanup-manual > summary').click();
  await page.locator('#inventory [data-select-item="'+candidate.id+'"]').check();assert.equal(await page.locator('#selection-count').textContent(),'1개 선택');
  await page.locator('#sell-selected').click();await page.waitForFunction(()=>document.getElementById('item-confirm').open);
  assert((await page.locator('#item-confirm-description').textContent()).includes('1개'));const oldGold=game.read('local-player').gold;
  await page.locator('#item-confirm-commit').click();await page.waitForFunction(()=>!document.getElementById('item-confirm').open);
  assert.equal(game.item('local-player',candidate.id).state,'sold');assert(game.read('local-player').gold>oldGold);

  await page.locator('#item-filter').selectOption('rare');await page.waitForFunction(()=>document.getElementById('inventory').textContent.includes('조건에 맞는'));
  assert((await page.locator('#inventory').innerHTML()).includes('조건에 맞는'));await page.evaluate(()=>switchTab('craft'));
  assert.equal(await page.locator('#forge-item option').count(),0,'level-one starter cannot craft level-50 mythics yet');assert(await page.locator('#forge-preview').isDisabled());
  // This explicit crafting fixture changes only the temporary account level;
  // ordinary zero-token school progression is verified by its separate suite.
  const firstMythicLevel=Math.min(...Object.values(D.items).filter(definition=>definition.rarity==='mythic'&&definition.obtainable!==false).map(definition=>definition.level));
  game.transaction(()=>{const s=game.read('local-player');s.heroes[0].level=firstMythicLevel-10;game.write('local-player',s);});await page.evaluate(()=>poll());await page.waitForFunction(level=>state.heroes[0].level===level,firstMythicLevel-10,{timeout:10000});
  const heroLevel=Math.max(...game.read('local-player').heroes.map(hero=>hero.level)),allowedMythics=Object.entries(D.items).filter(([,definition])=>definition.rarity==='mythic'&&definition.obtainable!==false&&definition.level<=heroLevel+10).map(([id])=>id);
  assert(allowedMythics.length>0,'fixture has level-appropriate registered mythic crafting options');
  assert.deepEqual(await page.locator('#forge-item option').evaluateAll(options=>options.map(option=>option.value)),allowedMythics,'forge lists every currently allowed mythic and no non-mythic recipe');
  assert(!(await page.locator('#forge-item').innerHTML()).includes('gear_unique_000'),'the retired non-mythic forge expectation must not be restored');
  assert.equal((await post('/api/quote',{mode:'craft-target',definition:'gear_unique_000'})).status,400,'server rejects the same outdated unique craft request');
  const mythicQuote=await post('/api/quote',{mode:'craft-target',definition:allowedMythics[0]});assert.equal(mythicQuote.status,200);assert.equal((await mythicQuote.json()).mode,'craft-target');
  await page.locator('#forge-preview').click();await page.waitForFunction(()=>document.getElementById('item-confirm').open);
  assert((await page.locator('#item-confirm-title').textContent()).includes('제작'));await page.locator('#item-confirm-cancel').click();

  const fallback=await page.evaluate(()=>{
   const saved=[];function replace(target,key,value){saved.push([target,key,target[key]]);target[key]=value;}
   try{
    // Force only missing-art providers; the renderer and canvas remain real.
    if(globalThis.RecentCharacterPack)replace(RecentCharacterPack,'portrait',()=>false);
    replace(FighterArt,'ready',()=>false);replace(ClassArt,'has',()=>false);replace(SaintArt,'has',()=>false);
    const canvas=document.createElement('canvas');canvas.width=160;canvas.height=160;const ctx=canvas.getContext('2d'),fill=ctx.fillRect.bind(ctx);let painted=0;
    ctx.fillRect=(...args)=>{painted++;fill(...args);};sprite(ctx,state.heroes[0],80,120,2);
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;let visiblePixels=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i])visiblePixels++;
    return {painted,visiblePixels};
   }finally{for(const [target,key,value]of saved.reverse())target[key]=value;}
  });
  assert(fallback.painted>0&&fallback.visiblePixels>0,'missing art renders the actual fallback character into a native canvas');

  for(const tab of ['inventory','craft','classes','loot','saints','gacha','missions','fusion']){
   await page.evaluate(tab=>switchTab(tab),tab);const destination=tab==='missions'?'school':tab;assert.equal(await page.evaluate(()=>activeTab),destination);assert(await page.locator('#'+destination+'-view').isVisible(),tab+' panel or its unified school destination is visible');if(tab==='missions'){assert(await page.locator('#school-recruitment').isVisible(),'legacy missions navigation opens the actual school recruitment');assert.equal(await page.locator('#missions-view [data-recruit]').count(),0,'removed recruitment panel cannot duplicate claim controls');}
  }
  await page.evaluate(()=>switchTab('inventory'));assert.equal(await page.locator('#slots .slot').count(),10);await page.evaluate(()=>switchTab('battle'));
  await page.waitForFunction(()=>document.getElementById('scene')?.dataset.attackPhase==='paused'&&globalThis.BattleArt?.scene,{},{timeout:60000});
  assert.equal(await page.locator('#scene').getAttribute('data-engine'),'phaser');assert.equal(await page.locator('#scene').getAttribute('data-attack-phase'),'paused');
  assert(await page.locator('#scene canvas').count()>0,'the full Phaser vendor renders a real battle canvas');assert.deepEqual(pageErrors,[],'full production page and interactions have no uncaught browser errors');
  console.log('PASS: HTTP sessions/origins, '+resources.length+' script/style resources, protected routes and page limits; all '+scripts.length+' production scripts load in HTML order including Phaser in a fresh isolated real browser; client startup, read-only comparison, selection/confirmation/sale, filters, current mythic-only forge, native missing-art fallback, ten slots, every original panel and paused Phaser battle');
 }finally{
  try{if(browser)await browser.close();}finally{await new Promise(resolve=>server.close(resolve));assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));fs.rmSync(dir,{recursive:true,force:true});}
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
