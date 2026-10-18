const assert=require('node:assert/strict'),fs=require('node:fs'),{Player,specs}=require('./fallen-animation');
const p=new Player();p.update(350,false);assert.equal(p.frame,2);const elapsed=p.elapsed;p.update(0,false);assert.equal(p.frame,2);assert.equal(p.elapsed,elapsed);
p.request('attack','a');p.update(130,false);assert.equal(p.frame,1);p.request('attack','a');assert.equal(p.frame,1);p.update(100,true);assert.equal(p.state,'attack');assert.equal(p.frame,1);p.update(1000,true);assert.equal(p.state,'walk');
p.request('ultimate','u');for(let i=0;i<12;i++){p.update(50,i%2===0);assert.equal(p.state,'ultimate');}p.update(2000,false);assert.equal(p.state,'idle');
p.request('hurt','h');p.update(450,false);assert.equal(p.state,'idle');
const a=JSON.parse(fs.readFileSync('assets/fallen-animation/manifest.json'));for(const[k,s]of Object.entries(specs)){assert.equal(a.sequences[k].length,s.count);for(const e of a.sequences[k]){assert.equal(e.width,768);assert.equal(e.height,768);assert.deepEqual(e.anchor,[384,650]);assert(fs.existsSync(e.file));}}
assert.equal(a.walkSource,'5e388573-3d9e-438b-8a0d-df58b4f7024b');
const slow=new Player(),fast=new Player();for(let i=0;i<60;i++)slow.update(1000/60,true);for(let i=0;i<144;i++)fast.update(1000/144,true);assert.equal(slow.frame,fast.frame);
console.log('PASS: 56 frames, latest walk, common canvas/anchor, delta-time, no repeated reset, no locomotion interruption, one-shot return, 60/144Hz equivalence.');
