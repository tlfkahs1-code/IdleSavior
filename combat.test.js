const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),E=require('./engine');
let now=0,monsters=[],transforms=[];
const ctx=new Proxy({translate:(x,y)=>transforms.push([x,y]),createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>k in o?o[k]:(()=>{})});
const canvas={dataset:{},getContext:()=>ctx};
const sandbox={performance:{now:()=>now},Image:class{},document:{getElementById:()=>canvas,createElement:()=>canvas,querySelector:()=>({classList:{toggle(){}}})},IdleEngine:E,JourneyDirector:require('./journey'),CanvasQuality:{begin:()=>ctx},JourneyBackground:{draw:()=>false},BattleBackground:{draw:()=>true},MonsterArt:{draw:(c,e,x,y)=>monsters.push(e.key)},SkillFX:{draw(){}},ProvidedFX:{draw(){}},SaintArt:{has:()=>false,ready:()=>false,effects(){}},SaintAnimation:{ready:()=>false},SaintTierArt:{ready:()=>false},FallenAnimation:{ready:()=>false},FallenTierArt:{ready:()=>false},FighterArt:{ready:()=>false},MageAnimation:{ready:()=>false},SpellbladeArt:{ready:false},ArcherArt:{ready:false},MageArt:{ready:false}};
vm.createContext(sandbox);for(const file of ['world-scene.js','combat-motion.js','monster-motion.js','item-fx.js','combat-feedback.js','combat.js'])vm.runInContext(fs.readFileSync(__dirname+'/'+file,'utf8'),sandbox);
const s=E.fresh();s.stage=10;E.tick(s,0);sandbox.BattleArt.draw(s,()=>{});let event;E.tick(s,1,e=>event=e);
assert(event.enemyAttackers.length>0);assert(event.partyHpBefore[0]>event.partyHpAfter[0]);
assert.equal(event.enemy.enemies.reduce((n,e)=>n+e.hpBefore,0),event.enemy.max);
sandbox.BattleArt.enqueue(event,1);const first=sandbox.BattleArt.displayEnemy(s);assert.equal(first.hp,first.max);
s.stage=11;assert.equal(sandbox.BattleArt.displayEnemy(s).stage,10,'Keep old round while its attack finishes');
for(let i=0;i<33;i++){now+=25;transforms=[];sandbox.BattleArt.draw(s,()=>{});}
assert.equal(canvas.dataset.monsterPhase,'attack');assert(sandbox.BattleArt.snapshot().enemyPoses.some(q=>q.participates&&q.travel>.5),'Attacking guards visibly approach the party');
assert.equal(sandbox.BattleArt.displayEnemy(s).hp,event.enemy.hp);
const pausedHealth=sandbox.BattleArt.displayEnemy(s).hp;s.paused=true;now+=200;sandbox.BattleArt.draw(s,()=>{});assert.equal(canvas.dataset.attackPhase,'paused');assert.equal(sandbox.BattleArt.displayEnemy(s).hp,pausedHealth);assert(monsters.length>0,'missing new monster sheets use original renderer');
console.log('PASS: enemy attack motion, pre/post impact health, visual round synchronization, pause and monster fallback in canvas test doubles');
