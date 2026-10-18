'use strict';
// Run the real decorative module with inert DOM/WebGL mocks. No browser, server,
// economic action, save, or original application module is opened or modified.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ambient=require('./lobby-ambient.js');
let checks=0;
function test(name,run){try{run();checks++;console.log('PASS: '+name);}catch(error){console.error('FAIL: '+name);throw error;}}
const close=(a,b,epsilon=1e-9)=>assert(Math.abs(a-b)<=epsilon,`${a} != ${b}`);

class Events {
 constructor(){this.listeners=new Map();}
 addEventListener(name,fn){if(!this.listeners.has(name))this.listeners.set(name,new Set());this.listeners.get(name).add(fn);}
 removeEventListener(name,fn){this.listeners.get(name)?.delete(fn);}
 emit(name,event={}){for(const fn of [...(this.listeners.get(name)||[])])fn(event);}
 listenerCount(){return [...this.listeners.values()].reduce((sum,set)=>sum+set.size,0);}
}
class Element extends Events {
 constructor(tag){super();this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.attributes={};this.parentNode=null;this.width=300;this.height=150;this.checked=false;const set=new Set();this.classList={add:(...names)=>names.forEach(name=>set.add(name)),remove:(...names)=>names.forEach(name=>set.delete(name)),contains:name=>set.has(name)};}
 setAttribute(name,value){this.attributes[name]=String(value);}
 getAttribute(name){return this.attributes[name]??null;}
 prepend(node){node.remove();node.parentNode=this;this.children.unshift(node);}
 append(node){node.remove();node.parentNode=this;this.children.push(node);}
 remove(){if(this.parentNode){this.parentNode.children.splice(this.parentNode.children.indexOf(this),1);this.parentNode=null;}}
 querySelector(selector){if(selector==='#lobby-ambient')return this.children.find(node=>node.id==='lobby-ambient')||null;return null;}
 getBoundingClientRect(){return {width:this.rect?.width||0,height:this.rect?.height||0};}
}
function mockGL(failure){
 let id=0,generation=0,currentProgram;
 const live=new Map(),created=[],deleted=[],draws=[],uniforms=[],parameters=[],uploads=[],contextOptions=[],lookup={uniform:0,attribute:0};
 const gl={live,created,deleted,draws,uniforms,parameters,uploads,contextOptions,lookup};
 const names=['VERTEX_SHADER','FRAGMENT_SHADER','COMPILE_STATUS','LINK_STATUS','ARRAY_BUFFER','STATIC_DRAW','TEXTURE_2D','UNPACK_FLIP_Y_WEBGL','TEXTURE_WRAP_S','TEXTURE_WRAP_T','CLAMP_TO_EDGE','TEXTURE_MIN_FILTER','TEXTURE_MAG_FILTER','LINEAR','RGBA','UNSIGNED_BYTE','BLEND','FLOAT','TEXTURE0','TRIANGLE_STRIP','POINTS','SRC_ALPHA','ONE_MINUS_SRC_ALPHA'];
 names.forEach((name,index)=>gl[name]=index+1);
 const create=kind=>{if(failure==='create'+kind)return null;const item={id:++id,kind,generation};created.push(item);live.set(item.id,item);return item;};
 const valid=item=>{assert(item&&item.generation===generation&&live.has(item.id),'GPU operation used a stale or deleted resource');};
 for(const kind of ['Shader','Program','Buffer','Texture']){gl['create'+kind]=()=>create(kind);gl['delete'+kind]=item=>{valid(item);live.delete(item.id);deleted.push(item);};}
 gl.shaderSource=(item,source)=>{valid(item);assert.equal(typeof source,'string');};
 gl.compileShader=valid;
 gl.getShaderParameter=item=>{valid(item);return failure!=='compile';};
 gl.getShaderInfoLog=()=> 'mock shader failure';
 gl.attachShader=(program,shader)=>{valid(program);valid(shader);};
 gl.linkProgram=valid;
 gl.getProgramParameter=item=>{valid(item);return failure!=='link';};
 gl.getProgramInfoLog=()=> 'mock program failure';
 gl.bindBuffer=(target,item)=>valid(item);
 gl.bufferData=(target,data)=>assert(data instanceof Float32Array);
 gl.bindTexture=(target,item)=>valid(item);
 gl.texParameteri=(...args)=>parameters.push(args);
 gl.pixelStorei=()=>{};
 gl.texImage2D=(...args)=>{if(failure==='upload')throw Error('mock texture upload failure');uploads.push(args);};
 gl.getUniformLocation=(program,name)=>{valid(program);lookup.uniform++;return {program,name};};
 gl.getAttribLocation=(program,name)=>{valid(program);lookup.attribute++;return name==='a_position'?0:1;};
 gl.useProgram=program=>{valid(program);currentProgram=program;};
 const uniform=(location,...values)=>{valid(location.program);uniforms.push({program:location.program.id,name:location.name,values});};
 gl.uniform1f=uniform;gl.uniform1i=uniform;gl.uniform2f=uniform;
 gl.drawArrays=(mode,start,count)=>{valid(currentProgram);draws.push({program:currentProgram.id,mode,start,count,generation});};
 for(const name of ['viewport','disable','enable','enableVertexAttribArray','disableVertexAttribArray','vertexAttribPointer','activeTexture','blendFunc'])gl[name]=()=>{};
 gl.lose=()=>{live.clear();generation++;};
 return gl;
}
function harness({width=1200,height=700,dpr=2,hidden=false,screen='lobby',reduced=false,motion=false,dialog=false,failure=null}={}){
 const env=new Events(),doc=new Events(),media=new Events(),frame=new Element('main'),body=new Element('body'),motionControl=new Element('input');
 const gl=mockGL(failure),images=[],observers=[],raf=new Map(),cancelled=[];let rafId=0,economicCalls=0;
 frame.className='game-window illustration-shell';frame.rect={width,height};frame.dataset.screen=screen;body.append(frame);
 motionControl.id='battle-motion';motionControl.checked=motion;media.matches=reduced;doc.hidden=hidden;doc.body=body;doc.dialogOpen=dialog;
 doc.querySelector=selector=>selector==='.game-window.illustration-shell'?frame:selector==='dialog[open]'&&doc.dialogOpen?{open:true}:null;
 doc.getElementById=id=>id==='battle-motion'?motionControl:null;
 doc.createElement=tag=>{const element=new Element(tag);if(tag==='canvas')element.getContext=(name,options)=>{assert.equal(name,'webgl');gl.contextOptions.push(options);return failure==='unavailable'?null:gl;};return element;};
 env.document=doc;env.devicePixelRatio=dpr;env.matchMedia=query=>{assert.equal(query,'(prefers-reduced-motion: reduce)');return media;};
 env.requestAnimationFrame=fn=>{const token=++rafId;raf.set(token,fn);return token;};
 env.cancelAnimationFrame=token=>{cancelled.push(token);raf.delete(token);};
 env.Image=class {constructor(){this.complete=false;images.push(this);}set src(value){this.source=value;}get src(){return this.source;}};
 function observer(type){return class {constructor(callback,options){this.type=type;this.callback=callback;this.options=options;this.targets=[];this.disconnected=false;observers.push(this);}observe(target,options){this.targets.push({target,options});}disconnect(){this.disconnected=true;}fire(entries=[]){if(!this.disconnected)this.callback(entries);}};}
 env.ResizeObserver=observer('resize');env.IntersectionObserver=observer('intersection');env.MutationObserver=observer('mutation');
 env.fetch=()=>{economicCalls++;throw Error('Decorative motion must not fetch economic data');};
 env.action=()=>{economicCalls++;throw Error('Decorative motion must not send economic actions');};
 const mounted=ambient.mount(env),canvas=frame.querySelector('#lobby-ambient');
 const screenObserver=observers.find(item=>item.type==='mutation'&&item.targets[0]?.target===frame);
 const modalObserver=observers.find(item=>item.type==='mutation'&&item.targets[0]?.target===body);
 const resizeObserver=observers.find(item=>item.type==='resize');
 const intersectionObserver=observers.find(item=>item.type==='intersection');
 const api={env,doc,frame,canvas,mounted,gl,images,media,motionControl,observers,raf,cancelled,screenObserver,modalObserver,resizeObserver,intersectionObserver,
  load(){const image=images[0];image.complete=true;image.naturalWidth=1672;image.naturalHeight=941;image.onload?.();},
  advance(now){assert.equal(raf.size,1,'Exactly one animation callback must be pending');const [token,fn]=raf.entries().next().value;raf.delete(token);fn(now);},
  route(value){frame.dataset.screen=value;screenObserver.fire();},
  visibility(value){doc.hidden=value;doc.emit('visibilitychange');},
  intersect(value){intersectionObserver.fire([{isIntersecting:value}]);},
  reduce(value){media.matches=value;media.emit('change');},
  setMotion(value){motionControl.checked=value;motionControl.emit('change');},
  modal(value){doc.dialogOpen=value;modalObserver.fire();},
  resize(nextWidth,nextHeight){frame.rect={width:nextWidth,height:nextHeight};resizeObserver.fire();},
  assertPaused(state){assert.equal(raf.size,0);assert.equal(canvas.dataset.motionState,state);},
  assertRunning(){assert.equal(raf.size,1);assert.equal(canvas.dataset.motionState,'running');assert(frame.classList.contains('lobby-ambient-ready'));},
  get economicCalls(){return economicCalls;}
 };
 return api;
}

test('8-second motion joins with continuous position and velocity',()=>{
 assert.equal(ambient.period,8);assert.deepEqual(ambient.sourceSize,[1672,941]);
 const delta=.0001;
 for(const [x,y]of [[348,374],[940,610],[867,817],[418,577],[1500,200]]){
  const start=ambient.displacement(x,y,0),end=ambient.displacement(x,y,8);
  start.forEach((value,index)=>close(value,end[index],1e-10));
  const before=ambient.displacement(x,y,-delta),after=ambient.displacement(x,y,delta),endBefore=ambient.displacement(x,y,8-delta),endAfter=ambient.displacement(x,y,8+delta);
  start.forEach((_,index)=>close((after[index]-before[index])/(delta*2),(endAfter[index]-endBefore[index])/(delta*2),1e-7));
 }
});
test('face, both hands, lower anchor, and weapon stay pinned throughout the loop',()=>{
 const pins=[[584,213],[584,180],[630,230],[220,436],[754,584],[650,835],...[50,154,350,600,900].map(y=>[145+.07*(y-250),y])];
 for(const [x,y]of pins){close(ambient.protect(x,y),1);for(let time=0;time<=8;time+=.25)for(const value of ambient.displacement(x,y,time))close(value,0,1e-12);}
});
test('free hair and cloth have distinct smooth samples with bounded displacement',()=>{
 for(const [x,y]of [[348,374],[940,610],[867,817]]){
  const samples=[0,1,2,3,4,5,6,7].map(time=>ambient.displacement(x,y,time));
  assert(new Set(samples.map(value=>value.map(number=>number.toFixed(5)).join('/'))).size>=6,'Free artwork needs continuously distinct motion');
  for(let time=0;time<8;time+=.05){const value=ambient.displacement(x,y,time),next=ambient.displacement(x,y,time+.001);assert(Math.hypot(...value)<20);assert(Math.hypot(next[0]-value[0],next[1]-value[1])<.025);}
 }
});
test('cover matches CSS 35%/44% and backing stays within 1.2 million pixels',()=>{
 for(const [width,height]of [[1200,700],[1672,941],[1920,1080],[3840,2160],[900,540],[0,0]]){
  const crop=ambient.cover(width,height),scale=Math.max(width/1672,height/941);close(crop.scale,scale);close(crop.offsetX,(width-1672*scale)*.35);close(crop.offsetY,(height-941*scale)*.44);
  for(const dpr of [1,1.25,2,4]){const size=ambient.backing(width,height,dpr);assert(size.width>=1&&size.height>=1);assert(size.width*size.height<=ambient.maxPixels);assert(size.ratio<=1.25);}
 }
 assert.equal(ambient.maxPixels,1200000);
});
test('mount is inert and deduplicated, uses one NPOT texture, and caches GPU locations',()=>{
 const h=harness();assert(h.mounted);assert.equal(h.frame.children.length,1);assert.equal(h.canvas.tagName,'CANVAS');assert.equal(h.canvas.getAttribute('aria-hidden'),'true');assert.equal(h.canvas.getAttribute('tabindex'),null);assert.equal(ambient.mount(h.env),null);assert.equal(h.images.length,1);assert.equal(h.images[0].src,'assets/lobby/lobby-scene-v1.webp');assert.equal(h.raf.size,0);
 assert.deepEqual(h.screenObserver.targets[0].options,{attributes:true,attributeFilter:['data-screen']});assert.equal(h.intersectionObserver.targets[0].target,h.frame);
 h.load();h.assertRunning();assert.equal(h.gl.uploads.length,1);assert.equal(h.gl.created.filter(item=>item.kind==='Texture').length,1);assert(h.canvas.width*h.canvas.height<=1200000);
 const options=h.gl.contextOptions[0];for(const name of ['alpha','antialias','depth','stencil','preserveDrawingBuffer'])assert.equal(options[name],false);
 assert(h.gl.parameters.some(args=>args[1]===h.gl.TEXTURE_WRAP_S&&args[2]===h.gl.CLAMP_TO_EDGE));assert(h.gl.parameters.some(args=>args[1]===h.gl.TEXTURE_WRAP_T&&args[2]===h.gl.CLAMP_TO_EDGE));assert(h.gl.parameters.some(args=>args[1]===h.gl.TEXTURE_MIN_FILTER&&args[2]===h.gl.LINEAR));
 const lookup={...h.gl.lookup};for(let i=0;i<10;i++)h.mounted.refresh();assert.equal(h.raf.size,1);h.advance(1000);h.advance(1017);h.advance(1034);assert.deepEqual(h.gl.lookup,lookup,'GPU locations must not be queried on each frame');assert.equal(h.economicCalls,0);h.mounted.destroy();
});
test('hidden, offscreen, screen, reduced motion, modal, and resize transitions pause cleanly',()=>{
 const h=harness();h.load();h.assertRunning();h.advance(1000);h.advance(1017);
 const pause=(state,operation,ready)=>{operation();h.assertPaused(state);assert.equal(h.frame.classList.contains('lobby-ambient-ready'),ready);const draws=h.gl.draws.length;for(let i=0;i<3;i++)h.mounted.refresh();h.resize(h.frame.rect.width+1,h.frame.rect.height);assert.equal(h.gl.draws.length,draws,'Paused state must not draw, including resize');};
 pause('hidden',()=>h.visibility(true),true);h.visibility(false);h.assertRunning();
 pause('offscreen',()=>h.intersect(false),true);h.intersect(true);h.assertRunning();
 for(const route of ['inventory','battle','companions','missions']){pause('other-screen',()=>h.route(route),false);h.route('lobby');h.assertRunning();}
 pause('reduced',()=>h.reduce(true),false);h.reduce(false);h.assertRunning();
 pause('reduced',()=>h.setMotion(true),false);h.setMotion(false);h.assertRunning();
 pause('dialog',()=>h.modal(true),true);h.modal(false);h.assertRunning();
 pause('portrait-static',()=>h.resize(600,800),false);h.resize(1200,700);h.assertRunning();
 const draws=h.gl.draws.length;h.resize(1200,700);assert.equal(h.gl.draws.length,draws,'Unchanged resize must not repaint');assert.equal(h.raf.size,1);assert.equal(h.economicCalls,0);h.mounted.destroy();
});
test('initial hidden, management, portrait, or reduced views defer all drawing',()=>{
 for(const [options,state]of [[{hidden:true},'hidden'],[{screen:'battle'},'other-screen'],[{reduced:true},'reduced'],[{motion:true},'reduced'],[{dialog:true},'dialog'],[{width:600,height:800},'portrait-static']]){
  const h=harness(options);h.load();h.assertPaused(state);assert.equal(h.gl.draws.length,0);assert(!h.frame.classList.contains('lobby-ambient-ready'));h.mounted.destroy();
 }
});
test('resuming does not advance animation by time spent hidden',()=>{
 const h=harness();h.load();h.advance(1000);h.advance(1017);h.visibility(true);
 const lastPhase=h.gl.uniforms.filter(item=>item.name==='u_phase').at(-1).values[0];h.visibility(false);h.advance(900000);h.advance(900017);
 const nextPhase=h.gl.uniforms.filter(item=>item.name==='u_phase').at(-1).values[0];close(nextPhase-lastPhase,.017/8*Math.PI*2,1e-8);h.mounted.destroy();
});
test('context loss restores static art and rebuilds resources once without stale handles',()=>{
 const h=harness();h.load();const created=h.gl.created.length,draws=h.gl.draws.length;let prevented=0;h.gl.lose();h.canvas.emit('webglcontextlost',{preventDefault(){prevented++;}});h.assertPaused('context-lost');assert.equal(prevented,1);assert(!h.frame.classList.contains('lobby-ambient-ready'));h.mounted.refresh();h.resize(1300,700);assert.equal(h.gl.draws.length,draws);
 h.canvas.emit('webglcontextrestored');h.assertRunning();assert.equal(h.gl.created.length,created*2);assert.equal(h.gl.live.size,created);assert.equal(h.gl.uploads.length,2);h.mounted.refresh();assert.equal(h.raf.size,1);h.mounted.destroy();assert.equal(h.gl.live.size,0);
});
test('context restore obeys reduced motion until it is enabled again',()=>{
 const h=harness();h.load();h.gl.lose();h.canvas.emit('webglcontextlost',{preventDefault(){}});h.reduce(true);const draws=h.gl.draws.length;h.canvas.emit('webglcontextrestored');h.assertPaused('reduced');assert.equal(h.gl.draws.length,draws);assert(!h.frame.classList.contains('lobby-ambient-ready'));h.reduce(false);h.assertRunning();h.mounted.destroy();
});
test('WebGL/compile/link/resource/upload failures leave static fallback and release partial resources',()=>{
 for(const failure of ['unavailable','compile','link','createProgram','createShader','createBuffer','createTexture','upload']){
  const h=harness({failure});h.load();h.assertPaused('static-fallback');assert(!h.frame.classList.contains('lobby-ambient-ready'));assert.equal(h.gl.live.size,0,'Failed GPU initialization must release partially allocated objects');assert.equal(h.gl.draws.length,0);h.mounted.destroy();assert.equal(h.frame.children.length,0);assert.equal(h.economicCalls,0);
 }
 const imageFailure=harness();imageFailure.images[0].onerror();imageFailure.assertPaused('static-fallback');assert.equal(imageFailure.gl.created.length,0);imageFailure.mounted.destroy();
});
test('BFCache pause preserves resources and destruction removes every callback and observer',()=>{
 const h=harness();h.load();const allocations=h.gl.created.length;h.env.emit('pagehide',{persisted:true});h.assertPaused('page-hidden');assert.equal(h.gl.live.size,allocations);h.env.emit('pageshow');h.assertRunning();assert.equal(h.gl.created.length,allocations);
 h.env.emit('pagehide',{persisted:false});h.assertPaused('destroyed');assert.equal(h.gl.live.size,0);assert.equal(h.frame.children.length,0);assert.equal(h.doc.listenerCount(),0);assert.equal(h.env.listenerCount(),0);assert.equal(h.media.listenerCount(),0);assert.equal(h.motionControl.listenerCount(),0);assert.equal(h.canvas.listenerCount(),0);assert(h.observers.every(item=>item.disconnected));assert.equal(h.images[0].onload,null);assert.equal(h.images[0].onerror,null);const deleted=h.gl.deleted.length;h.mounted.destroy();assert.equal(h.gl.deleted.length,deleted);
 h.mounted.refresh();assert.equal(h.raf.size,0);assert.equal(h.gl.live.size,0);const recreated=ambient.mount(h.env);assert(recreated,'A destroyed mount may be mounted again');recreated.destroy();
 const pending=harness();pending.mounted.destroy();pending.load();assert.equal(pending.gl.created.length,0,'Late image completion must not allocate GPU resources after destroy');
});
test('CSS keeps the canvas decorative and fallback suppression scoped to the lobby',()=>{
 const css=fs.readFileSync(path.join(__dirname,'lobby-ambient.css'),'utf8');assert.match(css,/pointer-events:\s*none/);assert.match(css,/z-index:\s*-2/);assert.match(css,/\.game-window\.illustration-shell\[data-screen=lobby\]\.lobby-ambient-ready::before\s*\{\s*background-image:\s*none/);assert.match(css,/@media\s*\(prefers-reduced-motion:\s*reduce\)/);assert(!css.includes('[data-screen=inventory]'));assert(!css.includes('[data-screen=battle]'));
});
console.log(`PASS: ${checks} real-module math, GPU, fallback, and lifecycle checks; no browser, server, or saved-state access.`);
