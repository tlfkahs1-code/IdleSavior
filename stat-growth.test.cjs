'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{randomUUID}=require('node:crypto');
const G=require('./stat-growth.js'),E=require('./engine.js'),C=require('./combat-effects.js'),P=require('./combat-power.js'),{Economy}=require('./economy.cjs'),{createGameServer}=require('./server-v2.cjs');
const {prepareProfessorAccount}=require('./professor-tutorial-test-helper.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
function hero(job='warrior',level=100,allocation={}){const h={id:1,uuid:randomUUID(),job,level,tier:1,xp:17,cooldown:0,skillRanks:{},gear:{}};G.initialize(h,{legacy:true});Object.assign(h.statGrowth.allocation,allocation);return h;}
function fixture(fn){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'idle-growth-')),file=path.join(dir,'test.sqlite');let now=1000000;const game=new Economy(file,{now:()=>now,rng:()=>.99});try{prepareProfessorAccount(game,{advance:n=>now+=n*1000,keyPrefix:'growth-professor'});game.transaction(()=>{const s=game.read('local-player');s.paused=true;s.heroes[0].level=100;s.heroes[0].tier=5;s.heroes[0].statGrowth.mode='manual';s.heroes[0].statGrowth.allocation=G.empty();s.lastTick=now;game.write('local-player',s);});return fn({game,file,advance:n=>now+=n*1000,now:()=>now});}finally{game.close();fs.rmSync(dir,{recursive:true,force:true});}}
test('point budgets use level, never tier; new hidden heroes get 59 points, all presets spend exact integer budgets',()=>{
 for(const level of [1,2,10,60,100,300])for(const job of Object.keys(G.weights)){
  const h={job,level,tier:4};G.initialize(h);assert.equal(G.status(h).spent,level-1);assert.equal(G.status(h).available,0);assert.equal(G.issue(h),'');assert(G.keys.every(k=>Number.isSafeInteger(h.statGrowth.allocation[k])));
 }
 const h=hero('saint',60);assert.equal(G.status(h).available,59);h.tier=9;assert.equal(G.status(h).earned,59);
 for(const job of Object.keys(G.weights))assert.equal(G.weights[job].reduce((a,b)=>a+b,0),100);
});
test('legacy migration is idempotent, preserves every existing field, grants only unallocated points',()=>{
 const s={party:[9],retiredClasses:['knight'],heroes:[{id:9,uuid:randomUUID(),job:'warrior',level:100,tier:5,xp:37,gear:{weapon:'item-uuid'},skillRanks:{warrior_passive_attack:5},skillPoints:{earned:99,spent:5,available:94},unknown:{keep:true}}]},before=copy(s);
 G.migrate(s);assert.equal(s.heroes[0].statGrowth.mode,'manual');assert.equal(G.status(s.heroes[0]).available,99);assert.deepEqual(G.effects(s.heroes[0]),{physical:0,elemental:0,hp:0,wis:0,attackSpeed:0,criticalChance:0});
 const once=copy(s);G.migrate(s);assert.deepEqual(s,once);const restored=copy(s);delete restored.heroes[0].statGrowth;assert.deepEqual(restored,before);
});
test('invalid and future growth records are preserved without effects or silent refunds',()=>{
 for(const mutate of [h=>h.statGrowth.version=9,h=>h.statGrowth.allocation.str=-1,h=>h.statGrowth.allocation.str=100,h=>h.statGrowth.allocation.extra=5,h=>h.statGrowth.revision='1']){
  const h=hero();mutate(h);const before=copy(h);G.migrate({heroes:[h]});assert.deepEqual(h,before);assert(G.issue(h));assert.equal(G.effects(h).physical,0);assert.throws(()=>G.perform({heroes:[h]},{heroId:1,verb:'reset',expectedRevision:0}));
 }
});
test('auto allocation is stable across batch/offline and incremental levels; manual mode banks points',()=>{
 const a=hero('knight',1),b=copy(a);a.statGrowth.mode=b.statGrowth.mode='auto';for(let level=2;level<=300;level++){a.level=level;G.sync(a);}b.level=300;G.sync(b);assert.deepEqual(a.statGrowth.allocation,b.statGrowth.allocation);
 const c=hero('knight',1);c.level=60;G.sync(c);assert.equal(G.status(c).available,59);assert.equal(G.status(c).spent,0);
});
test('save, mode change, reset preserve SP and reject stale/over-budget/negative/noninteger/reallocation requests',()=>{
 const h=hero(),s={heroes:[h],events:[],battle:{}};h.skillRanks={warrior_passive_attack:3};const before=copy(h.skillRanks);
 G.perform(s,{heroId:1,verb:'save',mode:'manual',allocation:{...G.empty(),str:10},expectedRevision:0});assert.equal(G.status(h).available,89);assert.deepEqual(h.skillRanks,before);
 assert.throws(()=>G.perform(s,{heroId:1,verb:'reset',expectedRevision:0}),/변경/);
 for(const allocation of [{...G.empty(),str:9},{...G.empty(),str:100},{...G.empty(),str:-1},{...G.empty(),str:10.1}])assert.throws(()=>G.perform(s,{heroId:1,verb:'save',mode:'manual',allocation,expectedRevision:1}));
 G.perform(s,{heroId:1,verb:'save',mode:'auto',allocation:{...h.statGrowth.allocation},expectedRevision:1});assert.equal(G.status(h).available,0);assert(h.statGrowth.allocation.str>=10);
 G.perform(s,{heroId:1,verb:'reset',expectedRevision:2});assert.equal(G.status(h).available,99);assert.equal(h.statGrowth.mode,'manual');assert.deepEqual(h.skillRanks,before);
});
test('milestone curve is derived once; legacy synthetic heroes and tier 10 keep their existing curve',()=>{
 const h=hero('warrior',100);h.statGrowth.allocation=G.empty();for(let tier=1;tier<=9;tier++){h.tier=tier;assert.equal(G.tierMultiplier(h),G.tierMultipliers[tier-1]);}
 assert(Math.abs(G.tierMultipliers[8]-1.856670603046875)<1e-12);h.tier=10;assert.equal(G.tierMultiplier(h),1.05**9);
 const before=copy(h);E.stats(h);E.stats(h);assert.deepEqual(h,before);delete h.statGrowth;h.tier=9;assert.equal(G.tierMultiplier(h),1.05**8);
});
test('empty resets and unchanged saves cannot restart ordinary encounters repeatedly',()=>{
 const h=hero(),s={heroes:[h],battle:{marker:'same'},events:[1]};assert.throws(()=>G.perform(s,{heroId:1,expectedRevision:0,verb:'reset'}),/투자가 없습니다/);
 h.statGrowth.needsConfirmation=false;assert.throws(()=>G.perform(s,{heroId:1,expectedRevision:0,verb:'save',mode:'manual',allocation:G.empty()}),/변경한/);assert.deepEqual(s.battle,{marker:'same'});assert.deepEqual(s.events,[1]);assert.equal(h.statGrowth.revision,0);
});
test('STR and INT modify only their outgoing components, not shared attack or healing power',()=>{
 const h=hero('mage',200,{str:100,int:50});assert.equal(E.stats(h).attack,E.stats({...h,statGrowth:undefined}).attack);assert.equal(C.amount(h,100,'physical'),110);assert.equal(C.amount(h,100,'fire'),105);
 const b={enemies:[{key:'target',hp:10000,max:10000,resistances:{}}],partyHp:[E.stats(h).hp],partyShield:[0],itemEvents:[]},atk={damage:200,swings:1,skill:{damage:100,element:'fire'}};
 C.hit({combatTime:1},b,h,atk,[h],0,E,()=>.99);assert.deepEqual(atk.damageComponents,[{element:'physical',power:110},{element:'fire',power:105}]);assert.equal(atk.damage,215);
});
test('DEX uses existing caps and changes real attack/crit profile, never cooldown; VIT scales HP once',()=>{
 const a=hero('warrior',300),b=hero('warrior',300,{dex:299});assert(Math.abs(C.profile(b,E).stats.attackSpeed-14.95)<1e-10);assert(Math.abs(C.profile(b,E).stats.criticalChance-5.98)<1e-10);assert.equal(C.profile(a,E).stats.skillCooldown,C.profile(b,E).stats.skillCooldown);
 b.itemEffects={stats:{attack_speed:100,critical_chance:60},procs:[]};assert.equal(C.profile(b,E).stats.attackSpeed,100);assert.equal(C.profile(b,E).stats.criticalChance,60);
 const v=hero('warrior',101,{vit:100});assert.equal(E.stats(v).hp,Math.round(E.stats({...v,statGrowth:undefined}).hp*1.15));
});
function castSupport(job,kind,wis,manual=false){
 const h=hero(job,200,{wis}),s=E.fresh();s.heroes=[h];s.party=[h.id];s.combatTime=0;E.tick(s,0,null,()=>.99,{encounterOnly:true});s.battle.partyHp[0]=1;s.battle.enemies.forEach(e=>{e.hp=e.max=1000000;e.nextAttackAt=999;});s.battle.hp=s.battle.max=3000000;
 const skills=E.activeSkills(h),raw=skills.find(sk=>sk[kind]>0);assert(raw);const index=skills.indexOf(raw);h.skillCursor=index;
 let packet;if(manual){const control={reservations:{1:raw.skillId},castAtMs:{}};packet=E.manualSkill(s,{heroId:1,heroUuid:h.uuid,skillId:raw.skillId,targetId:s.battle.enemies[0].key,elapsedMs:1000},control,()=>.99);}else E.tick(s,1,p=>packet=p,()=>.99,{encounterOnly:true});return {skill:packet.attacks[0].skill,h};
}
test('WIS boosts actual caster skill heals/shields identically for automatic and manual casts, no double application',()=>{
 for(const [job,kind,list]of [['priest','healing','heals'],['saint','shield','shields']]){
  const a=castSupport(job,kind,0),b=castSupport(job,kind,100),m=castSupport(job,kind,100,true);
  const before=a.skill[list][0].amount,after=b.skill[list][0].amount;assert(Math.abs(after-before*1.15)<=1);assert.deepEqual(m.skill[list],b.skill[list]);assert.equal(E.stats(a.h).attack,E.stats(b.h).attack);
 }
});
test('power estimate and equipment comparisons see allocations and invalidate caches after changed investment',()=>{
 const h=hero('warrior',100),base=P.score(h,E);h.statGrowth.allocation.str=99;assert(P.score(h,E)>base);h.statGrowth.allocation=G.empty();assert.equal(P.score(h,E),base);
 const cleric=hero('priest',100);const before=P.profile(cleric,E).sustainPerSecond;cleric.statGrowth.allocation.wis=99;assert(P.profile(cleric,E).sustainPerSecond>before);
});
test('actual level-up earns separate stat points and SP while auto and manual modes behave correctly',()=>{
 for(const mode of ['auto','manual']){
  const s=E.fresh(),h=s.heroes[0];G.initialize(h,{legacy:mode==='manual'});h.skillRanks={};E.simulate(s,120);assert(h.level>1);assert.equal(h.skillPoints.earned,h.level-1);assert.equal(G.status(h).earned,h.level-1);assert.equal(mode==='auto'?G.status(h).spent:G.status(h).available,h.level-1);
 }
});
test('DEX increases real basic swings without advancing more server time or reducing skill cooldown',()=>{
 const run=dex=>{const h=hero('warrior',300,{dex}),s=E.fresh();s.heroes=[h];s.party=[1];s.combatTime=0;h.cooldown=9999;E.tick(s,0,null,()=>.99,{encounterOnly:true});s.battle.enemies.forEach(e=>{e.hp=e.max=1e15;e.nextAttackAt=Infinity;});s.battle.hp=s.battle.max=1e16;let swings=0;E.tick(s,120,p=>swings+=p.attacks[0].swings,()=>.99,{encounterOnly:true});return {swings,time:s.combatTime,cooldown:h.cooldown};};
 const a=run(0),b=run(299);assert(b.swings>a.swings);assert.equal(a.time,b.time);assert.equal(a.cooldown,b.cooldown);
});
test('proc DOT captures INT once and does not compound it on later ticks; WIS leaves gear healing unchanged',()=>{
 const h=hero('mage',101,{int:100}),proc={id:'growth-dot',name:'test dot',value:100,trigger:{event:'on_battle_start',chance_percent:100,internal_cooldown_seconds:99},effect:{action:'damage_over_time',element:'fire',power_percent:100,duration_seconds:3}};
 h.itemEffects={stats:{},procs:[proc]};const s={combatTime:0},b={enemies:[{key:'target',hp:1000000,max:1000000,resistances:{}}],partyHp:[E.stats(h).hp],partyShield:[0]};
 const damage=C.amount(h,E.stats(h).attack,'fire');for(let n=0;n<3;n++){const hp=b.enemies[0].hp;C.begin(s,b,[h],E,()=>0);assert.equal(hp-b.enemies[0].hp,damage);}
 const heal=wis=>{const unit=hero('priest',101,{wis});unit.itemEffects={stats:{},procs:[{id:'growth-heal',name:'test heal',value:100,trigger:{event:'on_battle_start',chance_percent:100,internal_cooldown_seconds:9},effect:{action:'heal',amount:5}}]};const battle={enemies:[],partyHp:[1],partyShield:[0]};C.begin({combatTime:0},battle,[unit],E,()=>0);return battle.partyHp[0];};assert.equal(heal(0),heal(100));
});
test('SQLite migration/reopen preserves identity, gear, XP, SP, school, retirement and new allocations',()=>fixture(({game,file,now})=>{
 game.transaction(()=>{const s=game.read('local-player');s.heroes[0].xp=73;s.heroes[0].skillRanks={warrior_passive_attack:4};s.retiredClasses=['mage'];delete s.heroes[0].statGrowth;game.write('local-player',s);});
 const row=game.db.prepare('SELECT state FROM accounts').get(),before=JSON.parse(row.state),items=game.db.prepare('SELECT * FROM items ORDER BY id').all();
 const migrated=game.get('local-player'),h=migrated.state.heroes[0];assert.equal(h.statGrowth.mode,'manual');assert.equal(migrated.statGrowth.heroes[0].available,99);assert.deepEqual(migrated.state.retiredClasses,before.retiredClasses);assert.deepEqual(h.gear,before.heroes[0].gear);assert.equal(h.uuid,before.heroes[0].uuid);assert.equal(h.xp,73);assert.equal(h.skillPoints.spent,4);assert.deepEqual(game.db.prepare('SELECT * FROM items ORDER BY id').all(),items);
 const key='growth-save-'+randomUUID(),args={heroId:h.id,expectedRevision:0,verb:'save',mode:'manual',allocation:{...G.empty(),str:30,vit:20}};
 game.action('local-player',key,'stat-growth',args);game.action('local-player',key,'stat-growth',args);assert.equal(game.read('local-player').heroes[0].statGrowth.revision,1);assert.equal(game.db.prepare("SELECT count(*) n FROM ledger WHERE type='stat-growth'").get().n,1);
 const other=new Economy(file,{now});try{assert.deepEqual(other.read('local-player').heroes[0].statGrowth.allocation,args.allocation);}finally{other.close();}
 const quote=game.compare('local-player',Object.values(h.gear)[0],h.id);assert(quote.beforePower.total>0);assert(quote.afterPower.total>0);
}));
test('new summons auto-distribute their starting-level points and boss attempts lock mutation server-side',()=>fixture(({game})=>{
 game.transaction(()=>{const s=game.read('local-player');s.gold=10000;s.best=100;s.adventure.tracks.easy.cleared=99;game.write('local-player',s);});
 // A deterministic summon can pick either hidden saint; both start at Lv.60.
 const drawn=game.action('local-player','growth-hidden-summon-key','summon',{banner:'hidden'}),hidden=drawn.state.heroes.at(-1);assert.equal(hidden.level,60);assert.equal(G.status(hidden).spent,59);assert.equal(hidden.statGrowth.mode,'auto');
 const context={executionId:randomUUID(),sessionId:'isolated-growth'},run=game.action('local-player','growth-boss-enter-key','boss-attempt',{verb:'enter',stage:50,difficulty:'easy'},context).bossAttempt;assert.equal(run.status,'ACTIVE');
 const h=game.read('local-player').heroes[0];assert.throws(()=>game.action('local-player','growth-boss-reject-key','stat-growth',{heroId:h.id,expectedRevision:h.statGrowth.revision,verb:'reset'},context),/보스/);
}));
test('normal offline settlement grants level-based points once and growth changes invalidate old auto-equip quotes',()=>fixture(({game,advance})=>{
 game.transaction(()=>{const s=game.read('local-player'),h=s.heroes[0];s.paused=false;h.level=1;h.tier=1;h.xp=0;h.statGrowth.allocation=G.empty();h.statGrowth.mode='auto';game.write('local-player',s);});advance(120);
 const data=game.get('local-player'),h=data.state.heroes[0];assert(h.level>1);assert.equal(h.skillPoints.earned,h.level-1);assert.equal(G.status(h).spent,h.level-1);const before=copy(h.statGrowth);game.get('local-player');assert.deepEqual(game.read('local-player').heroes[0].statGrowth,before);
 game.transaction(()=>{const s=game.read('local-player');s.paused=true;game.write('local-player',s);});
 const q=game.quote('local-player',{mode:'auto-equip',heroId:h.id});game.action('local-player','growth-reset-after-quote','stat-growth',{heroId:h.id,expectedRevision:h.statGrowth.revision,verb:'reset'});assert.throws(()=>game.action('local-player','growth-stale-auto-equip','auto-equip',{quoteId:q.id}),/바뀌/);
}));
test('HTTP action validates origin, races, request replay and stale revision against an isolated DB',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'idle-growth-http-')),file=path.join(dir,'fixture.sqlite');let now=1000000;const game=new Economy(file,{now:()=>now}),server=createGameServer({game});
 try{
  prepareProfessorAccount(game,{advance:n=>now+=n*1000,keyPrefix:'growth-http-professor'});game.transaction(()=>{const s=game.read('local-player');s.paused=true;s.heroes[0].level=100;s.heroes[0].statGrowth.mode='manual';s.heroes[0].statGrowth.allocation=G.empty();game.write('local-player',s);});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port,state=await fetch(base+'/api/state'),cookie=state.headers.get('set-cookie').split(';')[0],snapshot=await state.json(),h=snapshot.state.heroes[0];
  const args={heroId:h.id,expectedRevision:h.statGrowth.revision,verb:'save',mode:'manual',allocation:{...G.empty(),str:10}},send=(key,origin=base)=>fetch(base+'/api/action',{method:'POST',headers:{cookie,origin,'Content-Type':'application/json'},body:JSON.stringify({key,type:'stat-growth',args})});
  assert.equal((await send('growth-http-invalid-origin','https://invalid.test')).status,403);
  const replies=await Promise.all([send('growth-http-race-a'),send('growth-http-race-b')]);assert.deepEqual(replies.map(r=>r.status).sort(),[200,400]);
  const winner=replies[0].status===200?'growth-http-race-a':'growth-http-race-b';assert.equal((await send(winner)).status,200);assert.equal(game.read('local-player').heroes[0].statGrowth.allocation.str,10);
 }finally{if(server.listening)await new Promise(resolve=>server.close(resolve));else game.close();fs.rmSync(dir,{recursive:true,force:true});}
});
