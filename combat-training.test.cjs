'use strict';
const assert=require('node:assert/strict'),E=require('./engine.js'),C=require('./combat-effects.js'),Power=require('./combat-power.js'),Rules=require('./combat-rules.js'),A=require('./combat-training-audit.cjs'),Tree=require('./skill-tree-data.js'),Growth=require('./skill-growth-preview.js');
function casts(h,seconds=180){const s=A.state([structuredClone(h)]);A.initializePressure(s,0,1e9);let trace=[];for(let i=0;i<seconds;i++)E.tick(s,1,event=>{if(event.attacks[0]?.skill)trace.push(event.combatTime);},()=>.9);return trace;}
for(const job of require('./class-release.json').released){
 const base=A.hero(job),trained=A.training(A.hero(job),'focus30'),zero=casts(base),withFocus=casts(trained);
 assert(withFocus.length>zero.length,job+' focus has a real casting benefit');
 assert(Power.profile(trained,E).stats.skillCooldown<C.profile(base,E).stats.skillCooldown,job+' rating uses the effective average interval');
 const before=structuredClone(base);A.simulate(A.state([base]),60);assert.deepEqual(base,before,'simulation preserves caller hero');
 const seconds=600,interval=C.profile(trained,E).stats.skillCooldown,times=casts(trained,seconds);
 for(let i=0;i<times.length;i++)assert(Math.abs(times[i]-(1+i*interval))<1+1e-8,job+' does not discard accumulated fractional time');
 assert.equal(new Set(times).size,times.length,'at most one skill per combat tick');
}
const base=A.hero('warrior');assert.deepEqual(casts(base,30),[1,7,13,19,25],'integer untrained cadence is preserved');
const boundary=A.hero('grandmaster',1,60);boundary.skillRanks={grandmaster_passive_attack:3,grandmaster_passive_focus:20};boundary.itemEffects={stats:{cast_speed:15},procs:[]};
assert.equal(C.profile(boundary,E).stats.skillCooldown,4);assert.deepEqual(casts(boundary,21),[1,5,9,13,17,21],'floating-point noise cannot add a full-second delay');
assert.equal(Rules.cooldownSeconds(4.000000000000001),4);assert.equal(Rules.cooldownSeconds(4.01),4.01,'real fractions are preserved');
const rapid=A.hero('grandmaster');rapid.skillRanks={grandmaster_passive_attack:3,grandmaster_passive_focus:75};rapid.itemEffects={stats:{cooldown_reduction:40,cast_speed:100},procs:[]};
const rapidTimes=casts(rapid,600);assert.equal(new Set(rapidTimes).size,rapidTimes.length);assert(rapidTimes.length<=600);assert(rapidTimes.length>=570,'combined haste remains limited to one cast per second');
// Persist the fractional remainder and continue the exact same attack timeline.
const h=A.training(A.hero('warrior'),'focus30'),s=A.state([h]);A.initializePressure(s,0,1e9);E.tick(s,11,()=>{},()=>.9);const resumed=JSON.parse(JSON.stringify(s)),a=[],b=[];E.tick(s,60,e=>a.push(e),()=>.9);E.tick(resumed,60,e=>b.push(e),()=>.9);assert.deepEqual(a,b,'JSON save retains the cooldown remainder without granting extra casts');
for(const job of require('./class-release.json').released){
 const hero=A.hero(job),original=structuredClone(hero);for(const node of Tree.definitions(job)){
  const rows=Growth.preview(hero,node,E);assert(rows.every(r=>Number.isFinite(r.before)&&Number.isFinite(r.after)&&r.after>=0),'finite one-point preview');
  if(node.id.endsWith('passive_attack'))assert(rows[0].after>rows[0].before);
  if(node.id.endsWith('passive_focus'))assert(rows[0].after<rows[0].before);
  if(node.id.endsWith('passive_vitality'))assert(rows[0].after>rows[0].before);
 }assert.deepEqual(hero,original,'preview never spends points or changes gear/combat state');
}
const healer=A.hero('priest'),healNode=Tree.definitions('priest').find(n=>n.id==='priest_skill_3'),healRow=Growth.preview(healer,healNode,E).find(r=>r.label==='치유량');
const wounded=A.state([{...healer,skillRanks:{priest_skill_3:1}}]);E.tick(wounded,0);wounded.battle.partyHp[0]=1;let healed;E.tick(wounded,1,e=>healed=e.attacks[0].skill.heals[0].amount,()=>.9);assert.equal(Math.min(E.stats(healer).hp-1,healRow.after),healed,'preview uses actual healing formula with target missing-HP cap');
const fs=require('node:fs'),html=fs.readFileSync(require.resolve('./game-v2.html'),'utf8');assert(html.indexOf('src="combat-rules.js"')<html.indexOf('src="combat-effects.js"'));assert(html.indexOf('src="skill-growth-preview.js"')<html.indexOf('src="skill-tree-ui.js"'),'browser dependency order');
console.log('PASS: real focus benefit for all13 classes; exact fractional average / at most one cast per tick; integer compatibility; boundary precision; caps; JSON resume and immutable audit inputs');
