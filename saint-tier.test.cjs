const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const box={Image:class{set src(file){this.file=file;this.onload();}}};vm.createContext(box);
vm.runInContext(fs.readFileSync('saint-tier-assets.js','utf8'),box);vm.runInContext(fs.readFileSync('saint-tier-motion.js','utf8'),box);
const A=box.SaintTierArt;
for(let tier=1;tier<=9;tier++){
 assert(A.ready(tier));assert.equal(box.SaintTierAssets[tier].poses.length,6);
 for(const entry of box.SaintTierAssets[tier].poses)assert(fs.existsSync(entry.file));
 assert.equal(A.pose(.1,true,null,false,false),1);assert.equal(A.pose(.5,true,null,false,false),2);assert.equal(A.pose(.3,true,{fx:1},false,false),3);assert.equal(A.pose(.5,true,{fx:5},false,false),4);assert.equal(A.pose(.98,true,null,false,false),0);assert.equal(A.pose(.5,true,null,true,false),5);
 const calls=[],ctx={globalAlpha:1,save(){},restore(){},translate(){},rotate(){},drawImage(...args){calls.push(args);}};
 A.draw(ctx,{tier},0,0,100,0,0,0,null,200,false);assert(calls[0][0].file.includes('tier-'+tier+'-idle'));
}
for(const kind of ['idle','walk']){
 const s=box.SaintTierAssets[1][kind+'Sequence'];assert.equal(s.length,8);assert(new Set(s.map(e=>e.file)).size===8);
 assert.deepEqual(Array.from({length:8},(_,i)=>A.animationFrame(kind,i*(kind==='idle'?170:90))),[0,1,2,3,4,5,6,7]);assert.equal(A.animationFrame(kind,8*(kind==='idle'?170:90)),0);
}
console.log('PASS: all 9 tiers and 54 states, correct state timing, 8-frame row-major idle/walk loops, tier image bindings.');
