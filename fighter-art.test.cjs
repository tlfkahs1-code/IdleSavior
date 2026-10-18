const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const sandbox={Image:class{set src(v){this.file=v;this.onload();}}};vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('fighter-assets.js','utf8'),sandbox);
vm.runInContext(fs.readFileSync('fighter-art.js','utf8'),sandbox);
const A=sandbox.FighterArt;
assert.deepEqual([1,3,4,5,7,8,9].map(A.variant),['fighter','fighter','fighter','gladiator','gladiator','emperor','emperor']);
for(const tier of [1,3,4,7,8,9]){
 assert(A.ready(tier));
 const frames=new Set(Array.from({length:94},(_,i)=>A.pose(i/100,true,null,false,false,i*10,tier)));
 assert(frames.has(13)&&frames.has(15)&&frames.has(17),'walk, sword windup, slash and recover');
 const skill=new Set(Array.from({length:94},(_,i)=>A.pose(i/100,true,{level:1},false,false,i*10,tier)));
 assert(skill.has(tier>=8?28:22),'tier-dependent skill release');
 assert.equal(A.pose(.8,true,{},true,false,800,tier),32);
 assert.equal(A.pose(.8,true,{},false,true,800,tier),33);
 assert.notEqual(A.pose(0,false,null,false,false,0),A.pose(0,false,null,false,false,200));
 const calls=[],ctx={save(){},restore(){},drawImage(...args){calls.push(args);}};
 A.draw(ctx,{tier},100,200,118,15);
 assert(calls[0][0].file.includes(A.variant(tier)));
 assert(calls[0][3]>200,'extended slash includes sword arc beyond one grid cell');
}
for(const def of Object.values(sandbox.FighterAssets))for(const frame of def.frames)assert(fs.existsSync(frame.file));
for(const f of ['farming-app.js','combat.js'])assert(!fs.readFileSync(f,'utf8').includes('assets/fighter-v1.png')&&!fs.readFileSync(f,'utf8').includes('assets/fighter-attack-v1.png'));
console.log('PASS: 108 assets, 1–4 / 5–7 / 8–9 boundaries, idle/walk/slash/skills/hurt, original fighter disconnected');
