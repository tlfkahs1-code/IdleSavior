const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');let time=100,calls=0;
const context={Image:class{constructor(){this.complete=true;this.naturalWidth=256;}},performance:{now:()=>time}};vm.createContext(context);vm.runInContext(fs.readFileSync('provided-fx-assets.js','utf8'),context);vm.runInContext(fs.readFileSync('provided-fx.js','utf8'),context);
const ctx={save(){},restore(){},drawImage(){calls++;}},active=[{id:1}],positions=[[100,300]],state=level=>({heroes:[{id:1,level,tier:4,job:'saint'}]});
context.ProvidedFX.observe(state(5),time);context.ProvidedFX.draw(ctx,null,0,positions,active,[500,250],time);assert.equal(calls,0);
time=200;context.ProvidedFX.observe(state(6),time);context.ProvidedFX.observe(state(6),time);context.ProvidedFX.draw(ctx,null,0,positions,active,[500,250],time);assert.equal(calls,1);
time=1400;calls=0;context.ProvidedFX.draw(ctx,null,0,positions,active,[500,250],time);assert.equal(calls,0);
const event={start:0,duration:1000,attacks:[{job:'saint',damage:5,skill:{rank:1,heals:[{id:1}],shields:[{id:1}]}}]};context.ProvidedFX.draw(ctx,event,.5,positions,active,[500,250],500);assert.equal(calls,3);calls=0;context.ProvidedFX.draw(ctx,event,.99,positions,active,[500,250],1000);assert.equal(calls,0);console.log('PASS: initial load is quiet, level-up once, expiration, correct ally targets, bounded skill effects.');
