'use strict';
const fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),assert=require('node:assert/strict');
// Read the complete image stream: dimensions alone did not catch the supplied truncated atlas.
function validatePNG(file){const bytes=fs.readFileSync(file),chunks=[];assert.equal(bytes.subarray(1,4).toString(),'PNG');let w,h,bits,type,end=false;for(let p=8;p<bytes.length;){const size=bytes.readUInt32BE(p),tag=bytes.toString('ascii',p+4,p+8),data=bytes.subarray(p+8,p+8+size);assert(p+12+size<=bytes.length,file+' truncated chunk');if(tag==='IHDR'){w=data.readUInt32BE(0);h=data.readUInt32BE(4);bits=data[8];type=data[9];}if(tag==='IDAT')chunks.push(data);if(tag==='IEND')end=true;p+=12+size;}assert(end,file+' missing end');assert.equal(bits,8);assert.equal(type,6);assert.equal(zlib.inflateSync(Buffer.concat(chunks)).length,h*(1+w*4));return [w,h];}
const box={Image:class{},PhaserBattleAssets:{atlases:[],heroes:{'fallen:7':{sentinel:true}},heroKey:h=>h.job==='fallen'&&h.tier>=8?'fallen:high':'fallen:'+h.tier}};vm.createContext(box);
vm.runInContext(fs.readFileSync('high-priest-atlas-map.js','utf8'),box);const map=box.HighPriestAtlasMap;assert.equal(Object.keys(map.routes).length,80);let count=0;
for(const page of map.atlases){const [w,h]=validatePNG(page.png);assert(w<=2048&&h<=2048);const atlas=JSON.parse(fs.readFileSync(page.atlas));for(const [name,cell] of Object.entries(atlas.frames)){assert.equal(map.routes[name],page.tag);assert.equal(cell.frame.w,512);assert.equal(cell.frame.h,512);count++;}}
assert.equal(count,80);
vm.runInContext(fs.readFileSync('fallen-right-assets.js','utf8'),box);const hero=box.PhaserBattleAssets.heroes['fallen:high'];assert(box.PhaserBattleAssets.heroes['fallen:7'].sentinel);assert.equal(hero.actions.attack.length,8);
for(const frames of Object.values(hero.actions))for(const f of frames){assert.equal(f.authoredFlip,false);assert.equal(f.duration,130);assert.equal(f.scale,.3723);assert.equal(f.origin[0],.5);assert.equal(f.origin[1],.84375);}
validatePNG('assets/fallen-right/atlas.png');for(let i=0;i<8;i++)validatePNG('assets/fallen-right/frame-'+i+'.png');
console.log('PASS: full PNG streams decode, all 80 priest cells route to complete pages; eight right-facing GIF attack frames; lower tiers preserved.');
