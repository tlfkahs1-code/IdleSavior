'use strict';
const {prepareProfessorAccount}=require('./professor-tutorial-test-helper.cjs');
let fixtureClock=1000;
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{randomUUID}=require('node:crypto'),{Economy}=require('./economy.cjs'),{createGameServer}=require('./server-v2.cjs'),Rules=require('./auto-dismantle-rules.js');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'idlesavior-auto-api-')),game=new Economy(path.join(dir,'game.sqlite'),{now:()=>fixtureClock}),server=createGameServer({game});
 try{prepareProfessorAccount(game,{advance:seconds=>{fixtureClock+=seconds*1000;},keyPrefix:'compat-auto-dismantle-http'});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port,first=await fetch(origin+'/api/state'),cookie=first.headers.get('set-cookie').split(';')[0],settings={...Rules.defaults(),enabled:true};
  const post=(route,data,extra={})=>fetch(origin+route,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie,...extra},body:JSON.stringify(data)});
  const item=game.createItem('local-player','gear_normal_000','fixture'),before=game.read('local-player');
  assert.equal((await fetch(origin+'/api/auto-dismantle-preview',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(settings)})).status,401);
  assert.equal((await post('/api/auto-dismantle-preview',settings,{Origin:'https://example.com'})).status,403);
  const preview=await post('/api/auto-dismantle-preview',settings);assert.equal(preview.status,200);const p=await preview.json();assert(p.examined>0);assert.equal(game.item('local-player',item.id).state,'inventory');assert.deepEqual(game.read('local-player'),before);
  const body={key:randomUUID(),type:'auto-dismantle-settings',args:settings};const save=await post('/api/action',body);assert.equal(save.status,200);assert.deepEqual((await save.json()).state.autoDismantle.settings,settings);const retry=await post('/api/action',body);assert.equal(retry.status,200);
  const state=await fetch(origin+'/api/state',{headers:{Cookie:cookie}});assert.equal((await state.json()).state.autoDismantle.settings.enabled,true);assert.equal(game.item('local-player',item.id).state,'inventory');assert.equal((await post('/api/action',{key:randomUUID(),type:'auto-dismantle-settings',args:{...settings,grades:['set']}})).status,400);
  const definitions=Rules.optionDefinitions(),level=Object.values(definitions).find(d=>d.unit==='levels'),proc=Object.values(definitions).find(d=>d.unit==='proc_chance_percent'),custom={...settings,keepSkills:false,keepEffects:false,keepHighRolls:false,thresholds:{...settings.thresholds,attack_pct:null,spell_power_pct:null,skill_all_level:null,[level.id]:2,[proc.id]:12.34}};
  const customBody={key:randomUUID(),type:'auto-dismantle-settings',args:custom},customSave=await post('/api/action',customBody);assert.equal(customSave.status,200);assert.deepEqual((await customSave.json()).state.autoDismantle.settings,custom);assert.equal(game.item('local-player',item.id).state,'inventory','selected criteria never bulk-dismantle existing items');
  assert.equal((await post('/api/action',customBody)).status,200);assert.equal((await post('/api/action',{...customBody,args:settings})).status,400,'same idempotency key cannot change policy');
  for(const invalid of [{...custom,thresholds:{...custom.thresholds,[level.id]:1.5}},{...custom,thresholds:{...custom.thresholds,[proc.id]:.001}},{...custom,thresholds:{...custom.thresholds,future_unknown:null}}])assert.equal((await post('/api/auto-dismantle-preview',invalid)).status,400);
  const legacy={enabled:true,grades:['unique'],keepSkills:false,keepEffects:false,keepHighRolls:false,thresholds:{...Rules.thresholds,boss_damage:null}},legacySave=await post('/api/action',{key:randomUUID(),type:'auto-dismantle-settings',args:legacy});assert.equal(legacySave.status,200);assert.deepEqual((await legacySave.json()).state.autoDismantle.settings,Rules.normalize(legacy));assert.equal(game.item('local-player',item.id).state,'inventory');
  console.log('PASS HTTP authentication, origin checks, read-only preview, all-option settings, unit validation, legacy migration, identical retry, key-content protection, persisted state and existing gear preservation');
 }finally{await new Promise(resolve=>server.close(resolve));fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
