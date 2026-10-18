const assert=require('node:assert/strict'),E=require('./engine');
let s=E.fresh();assert.equal(s.heroes.length,1);assert.equal(E.title(s.heroes[0]),'검사');
for(const job of Object.keys(E.jobs).filter(job=>job!=='grandmaster')){assert.equal(E.jobs[job].titles.length,9);assert.equal(new Set(E.jobs[job].titles).size,1);}
const drawn=new Set();for(let i=0;i<E.baseJobs.length;i++){const a=E.fresh(),gold=a.gold,h=E.summon(a,()=>(i+.5)/E.baseJobs.length);drawn.add(h.job);assert.equal(h.tier,1);assert.equal(a.gold,gold-E.drawCost);assert.equal(a.progress.recruits,1);assert.equal(h.growth,0);}assert.equal(drawn.size,E.baseJobs.length);
const count=s.heroes.length;s.gold=0;assert(!E.summon(s));assert.equal(s.heroes.length,count);
s.gold=1e8;s.essence=1e8;s.heroes[0].level=99;assert(!E.evolve(s,1));E.grow(s,299);assert(!E.evolve(s,1));E.grow(s,1);assert(E.evolve(s,1));assert.equal(E.title(s.heroes[0]),'검사');assert(!E.evolve(s,1));
const before=s.heroes[0].growth;E.tick(s,20);assert.equal(s.heroes[0].growth,before,'Combat speed cannot skip real growth time');
E.grow(s,E.growthSeconds[8]);for(let i=2;i<9;i++)assert(E.evolve(s,1));assert.equal(s.heroes[0].tier,9);
const old=E.fresh();old.heroes[0].tier=6;delete old.heroes[0].growth;const loaded=E.load(E.save(old,10000),10000);assert.equal(loaded.heroes[0].tier,6);assert.equal(loaded.heroes[0].growth,E.growthSeconds[5]);
const offline=E.load(E.save(E.fresh(),10000),10000+3600000);assert.equal(offline.heroes[0].growth,3600);assert(E.need({level:80})>E.need({level:10})*10);
console.log('PASS: starter, all named evolution chains, five draw outcomes, costs, real time gates, speed independence, offline growth and migration');
