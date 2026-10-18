'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const E=require('./engine.js'),School=require('./school-system.js');
const clone=value=>JSON.parse(JSON.stringify(value));

// Compare unchanged modes against the exact pre-Phase-1 engine, not a duplicate
// implementation of its expected damage/reward calculations.
// Portable golden data contains the initial saves and hashes captured from that
// original engine. Running this test never rewrites its expected results.
const baseline=require('./boss-engine-baseline.json');
for(const map of ['journey','relic','abyss','damageboss'])test('unchanged '+map+' combat, rewards and progression match pre-change engine for 120 ticks',()=>{
 const current=clone(baseline.modes[map].initial),hash=createHash('sha256');School.bind(current);
 for(let i=0;i<baseline.ticks;i++){
  let packet;E.tick(current,1,event=>{packet=event;},()=>.5);hash.update(JSON.stringify({state:current,packet})+'\n');
 }
 assert.equal(hash.digest('hex'),baseline.modes[map].sha256,map+' account state and combat packets must match the original engine');
});
