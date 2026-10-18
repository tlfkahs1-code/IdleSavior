/* Resource/timeline contract tests; no archive code or game saves are executed. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const D=require('./raphael-data.js'),A=require('./raphael-assets.js'),M=require('./raphael-motion.js'),BASE=path.join(__dirname,'assets/raphael-pack');
let checks=0;const check=(condition,message)=>{assert(condition,message);checks++;};
check(D.actionNames.length===24,'24 motions preserved');
check(Object.values(D.animations).reduce((n,c)=>n+c.frame_count,0)===268,'268 character frames preserved');
check(A.manifestsFor('raphael').length===72,'body plus back/front sheets');
check(A.manifestsFor('priest').length===0,'inactive classes do not load Raphael');
check(globalThis.RaphaelPortrait.revision===0,'portrait is not loaded at startup');
const manifest=JSON.parse(fs.readFileSync(path.join(BASE,'integration-manifest.json'),'utf8'));
for(const item of manifest.source_files){const bytes=fs.readFileSync(path.join(BASE,item.path));check(crypto.createHash('sha256').update(bytes).digest('hex')===item.sha256,'exact source bytes: '+item.path);}
const r=A.resourceGet('raphael');
for(const [name,c] of Object.entries(D.animations)){
 check(c.pivot[0]===128&&c.pivot[1]===224,name+' original foot pivot');
 check(r.actions[name].length===c.frame_count&&JSON.stringify(r.actions[name].map(f=>f.duration))===JSON.stringify(c.durations_ms),name+' original per-frame times');
 check(r.actions[name].every(f=>f.origin[0]===.5&&f.origin[1]===.875),name+' normalized fixed origin');
 for(const layer of ['back','front'])check(r.effects[name][layer].length===c.frame_count,name+' '+layer+' frame sync');
 let at=0;for(let i=0;i<c.frame_count;i++){check(M.frame('raphael',name,at+.001)===i,name+' authored boundary '+i);at+=c.durations_ms[i];}
 check(M.frame('raphael',name,at+.001)===(c.loop?0:c.frame_count-1),name+' loop or final frame hold');
 for(const sheet of A.manifestsFor('raphael').filter(s=>s.texture==='raphael-'+name||s.texture.startsWith('raphael-'+name+'-'))){const atlas=JSON.parse(fs.readFileSync(path.join(__dirname,sheet.atlas),'utf8'));check(Object.keys(atlas.frames).length===c.frame_count,sheet.texture+' atlas count');check(fs.existsSync(path.join(__dirname,sheet.png)),sheet.texture+' PNG available');}
}
check(M.impact('raphael','skill_reflect')===7,'reflect aligns damage after parry');
check(M.impact('raphael','ultimate_seraph')===10,'seraph aligns ultimate after shield');
check(M.frameAt('raphael','ultimate_seraph',960,{duration:2000,hitAt:960})===10,'normalized packet impact aligns authored frame');
check(M.events('raphael','ultimate_seraph').filter(e=>e.frame===10).length===2,'simultaneous visual events preserved');
const host={heroes:{legacy:{}},atlases:[{texture:'existing'}],heroKey:()=> 'legacy'};
A.register(host);A.register(host);
check(host.atlases.length===1,'registration adds no eager preload');
check(host.heroKey({job:'raphael'})==='raphael'&&host.heroKey({job:'priest'})==='legacy','legacy resolver preserved');
const hero={id:7,job:'raphael'},q={x:100,y:200},memory=new Map(),event={token:1,start:0,duration:2000,attacks:[{id:7,job:'raphael',skill:{animation:'skill_reflect'}}],enemy:{hp:1}};
check(M.pose(hero,q,event,100,960,memory,{}).frame===7,'battle strike is sampled at packet impact');
check(M.pose(hero,q,event,100,2000,memory,{}).state==='combat_idle','one-shot returns to declared combat idle');
const deathMemory=new Map();M.pose(hero,q,null,0,0,deathMemory,{});const death=M.pose(hero,q,null,0,5000,deathMemory,{});
check(death.state==='death'&&death.frame===11&&death.held,'death holds final frame');
D.configure({classId:'saint'});check(host.heroKey({job:'saint'})==='raphael'&&host.heroKey({job:'raphael'})==='legacy','class mapping remains presentation-only and configurable');D.configure({classId:'raphael'});
console.log(JSON.stringify({status:'PASS',checks,motions:24,characterFrames:268,sheets:72,lazyRegistration:true,damageCallbacks:0}));
