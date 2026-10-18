'use strict';
// Captured from the exact source backup immediately before stat-growth edits.
// The older boss-engine-baseline predates other already-landed game changes.
const test=require('node:test'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),E=require('./engine.js'),School=require('./school-system.js');
const fixtures=require('./boss-engine-baseline.json');
const before={journey:'996bd068085014bce92bfb3a7139bc05bd5513e5ab4f78b9e93f95ad5c3b248f',relic:'bb59fabfec3feb14419858393dd380b9e9d8ca9727d36433a7aa49e71163f255',abyss:'45dd35ad4f824f880d03a18686839bfe9f83fba853a39f27ea2f4a68d6b88115',damageboss:'d6d747f18d7c1b9738016c5a5c53de4a328b737761c5150a0052b32182a5e135'};
for(const map of Object.keys(before))test('zero-allocation legacy '+map+' matches the immediate pre-change engine for 120 ticks',()=>{
 const s=structuredClone(fixtures.modes[map].initial),hash=createHash('sha256');School.bind(s);for(let n=0;n<fixtures.ticks;n++){let packet;E.tick(s,1,p=>packet=p,()=>.5);hash.update(JSON.stringify({state:s,packet})+'\n');}assert.equal(hash.digest('hex'),before[map]);
});
