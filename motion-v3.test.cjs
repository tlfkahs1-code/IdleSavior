'use strict';
const assert=require('node:assert/strict'),{create,Player}=require('./sheet-animation');
const sequences={idle:Array(8).fill({}),walk:Array(12).fill({}),attack:Array(8).fill({}),cast:Array(8).fill({}),ultimate:Array(16).fill({}),hurt:Array(4).fill({})};
const animation=create({sequences},{ultimate:{times:Array.from({length:16},(_,i)=>i%2?150:100)}});
assert.equal(animation.specs.idle.count,8);assert.equal(animation.specs.walk.count,12);assert.equal(animation.specs.idle.fps,6);assert.equal(animation.specs.walk.fps,10);
assert(Math.abs(animation.specs.ultimate.times.reduce((n,t)=>n+t,0)-720)<.001);assert.equal(animation.specs.ultimate.times[1]/animation.specs.ultimate.times[0],1.5,'relative source timing is preserved');
for(const state of ['attack','cast','ultimate','hurt']){
 const p=new Player(animation.specs),visited=new Set();p.request(state,'once');
 for(let i=0;i<721;i++){if(p.state===state)visited.add(p.frame);p.request(state,'once');p.update(1,false);}
 assert.equal(visited.size,sequences[state].length,state+' keeps every source frame');assert.equal(p.state,'idle',state+' completes within one event');
}
for(const dt of [10,25,50,100]){const p=new Player(animation.specs);for(let t=0;t<1000;t+=dt)p.update(dt,true);assert.equal(p.state,'walk');assert.equal(p.frame,10);}
const p=new Player(animation.specs);for(let i=0;i<20;i++)p.request('ultimate','event-'+i);assert(p.queue.length<=2,'long sessions cannot accumulate an unbounded animation backlog');p.update(3000,false);assert.equal(p.state,'idle');
const Fallen=require('./fallen-animation');for(const state of ['attack','cast','ultimate','hurt']){const p=new Fallen.Player(),visited=new Set();p.request(state,'once');for(let i=0;i<721;i++){if(p.state===state)visited.add(p.frame);p.request(state,'once');p.update(1,false);}assert.equal(visited.size,Fallen.specs[state].count,'fallen '+state+' preserves every source frame');assert.equal(p.state,'idle');}const fallen=new Fallen.Player();for(let i=0;i<20;i++)fallen.request('ultimate','fallen-'+i);assert(fallen.queue.length<=2);fallen.update(3000,false);assert.equal(fallen.state,'idle');
console.log('PASS: all source frames, bounded action duration/backlog, relative frame timing, no event restart and delta-time independent walk');
