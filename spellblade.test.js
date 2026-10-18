const assert=require('node:assert/strict'),fs=require('node:fs'),A=require('./spellblade-art');
const manifest=JSON.parse(fs.readFileSync(__dirname+'/assets/spellblade/frames.json','utf8').replace(/^\uFEFF/,''));assert.equal(manifest.length,12);assert(manifest.every(f=>f.duration===170&&fs.existsSync(__dirname+'/assets/spellblade/'+f.file)));
assert.equal(A.pose(0,false,false,false),0);assert.equal(A.pose(.3,true,false,false),6);assert.equal(A.pose(.5,true,false,false),7);assert.equal(A.pose(.6,true,false,false),8);assert.equal(A.pose(.3,true,true,false),9);assert.equal(A.pose(.5,true,true,false),10);assert.equal(A.pose(.85,true,true,false),11);assert.equal(A.pose(.2,true,true,true),11);
console.log('PASS: all 12 GIF frames, original timing manifest, walk/slash/cast/recovery mapping');
