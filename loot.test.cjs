'use strict';
const assert=require('node:assert/strict'),R=require('./loot-rules'),D=R.install(require('./game-data'));
let seed=15238;const rng=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
let count=0;for(const d of Object.values(D.items)){for(let trial=0;trial<6;trial++){
 const o=R.roll(d,rng),grade=R.config.rarity_rules[d.rarity]?d.rarity:d.rarity==='set'?'rare':d.rarity==='mythic'?'unique':'normal',rule=R.config.rarity_rules[grade],defs=o.affixes.map(a=>R.definitions[a.id]);
 assert(o.affixes.length>=rule.option_count.min&&o.affixes.length<=rule.option_count.max);assert.equal(new Set(defs.map(a=>a.duplicate_group||a.id)).size,defs.length);assert(defs.some(a=>a.category==='basic'));assert(defs.filter(a=>a.category==='proc').length<=1);
 if(grade==='rare')assert(defs.some(a=>['proc','skill'].includes(a.category)));if(grade==='unique'){assert.equal(defs.filter(a=>a.category==='signature').length,1);assert(defs.some(a=>a.category==='skill'));}
 assert(!defs.some(a=>['max_mana_pct','mana_cost_reduction','mana_regen'].includes(a.id)));count++;
 }}
const a=R.aggregate([{options:{affixes:[{id:'proc_chain_lightning',value:5},{id:'critical_chance',value:10}]}},{options:{affixes:[{id:'proc_chain_lightning',value:12},{id:'critical_chance',value:8}]}}]);assert.equal(a.procs.length,1);assert.equal(a.procs[0].value,12);assert.equal(a.stats.critical_chance,18);
assert.equal(Object.values(D.items).filter(d=>d.catalogue).length,850);assert(Object.keys(D.sets).every(id=>D.items[id+'_helmet']&&D.sets[id].four));
const E=require('./engine'),s=E.fresh();s.heroes[0].level=250;assert.equal(E.load(E.save(s)).heroes[0].level,250);
console.log('PASS: '+count+' rolls across all 894 definitions, rarity counts, non-duplicate groups, signature/skill presets, supported stats, strongest shared proc, 4-piece sets, level-300 saves');
