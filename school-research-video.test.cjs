/* Inert media/DOM only: no browser, server, account or save access. */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const {create}=require('./lobby-video.js'),{mount,presentation}=require('./school-research-video.js');
class Node{
 constructor(){this.children=[];this.dataset={};this.style={};this.attributes=new Map();this.listeners=new Map();this.classes=new Set();this.classList={toggle:(name,on)=>on?this.classes.add(name):this.classes.delete(name)};}
 addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(fn);}
 removeEventListener(type,fn){this.listeners.get(type)?.delete(fn);}
 emit(type,event={}){for(const fn of this.listeners.get(type)||[])fn(event);}
 setAttribute(key,value){this.attributes.set(key,String(value));}getAttribute(key){return this.attributes.get(key)||null;}removeAttribute(key){this.attributes.delete(key);}
 set src(value){this.setAttribute('src',value);}get src(){return this.getAttribute('src');}
 append(node){this.children.push(node);node.parent=this;}prepend(node){this.children.unshift(node);node.parent=this;}remove(){this.parent?.children.splice(this.parent.children.indexOf(this),1);}
 getBoundingClientRect(){return this.bounds||{width:1280,height:720};}
}
function fixture({saved='high',latePage=false,deferred=false,mp4Only=false,unsupported=false,disabledSelect=false}={}){
 const env=new Node(),doc=new Node(),frame=new Node(),select=new Node(),motion=new Node(),media=new Node(),observers=[],requests=[],loads=[],writes=[];let page=latePage?null:new Node(),video,plays=0;
 frame.dataset.screen='school';frame.ownerDocument=doc;frame.querySelector=selector=>frame.children.find(n=>'.'+n.className===selector)||null;
 select.value=disabledSelect?'low':saved;select.disabled=disabledSelect;doc.body=new Node();doc.hidden=false;
 if(page){page.dataset.schoolPanel='school';page.hidden=false;}
 doc.querySelector=selector=>selector==='.game-window.illustration-shell'?frame:selector==='dialog[open]'&&doc.dialogOpen?{}:null;
 doc.getElementById=id=>id==='school-view'?page:id==='lobby-background-quality'?select:id==='battle-motion'?motion:null;
 doc.createElement=tag=>{const node=new Node();if(tag==='video'){
  video=node;node.paused=true;node.readyState=0;node.currentTime=0;
  node.canPlayType=type=>unsupported||mp4Only&&type.includes('webm')?'':'probably';
  node.pause=()=>{node.paused=true;};node.load=()=>{loads.push(node.src);node.readyState=0;};
  node.play=()=>{plays++;node.paused=false;if(deferred)return new Promise((resolve,reject)=>requests.push({resolve,reject}));node.readyState=4;return Promise.resolve();};
 }return node;};
 env.document=doc;env.LobbyVideo={create};env.matchMedia=()=>media;env.localStorage={getItem:()=>saved,setItem:(...args)=>writes.push(args)};
 for(const kind of ['MutationObserver','ResizeObserver','IntersectionObserver'])env[kind]=class{constructor(fn){this.fn=fn;this.kind=kind;observers.push(this);}observe(){}disconnect(){this.dead=true;}};
 const api=mount(env),layer=frame.children[0];
 const refresh=()=>observers.find(o=>o.kind==='MutationObserver').fn();
 return {env,doc,frame,select,motion,media,observers,requests,loads,writes,video,api,layer,refresh,plays:()=>plays,
  enter(){if(!page)page=new Node();page.hidden=false;page.dataset.schoolPanel='research';frame.dataset.screen='school';refresh();},
  panel(value){page.dataset.schoolPanel=value;refresh();},hide(){page.hidden=true;refresh();},
  resize(width,height){frame.bounds={width,height};observers.find(o=>o.kind==='ResizeObserver').fn();},
  finish(index=0){video.readyState=4;requests[index].resolve();}
 };
}
const flush=async()=>{await Promise.resolve();await Promise.resolve();};
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`);

test('late school construction, silent research loop and independent centered cover',async()=>{
 const h=fixture({latePage:true});assert.equal(h.plays(),0);assert.equal(h.video.src,null);assert.equal(h.video.preload,'none');
 h.frame.classes.add('lobby-video-ready');h.enter();await flush();
 assert.equal(h.video.src,presentation.webmUrl);assert.equal(h.layer.dataset.motionState,'running');assert(h.frame.classes.has('school-research-video-ready'));
 assert(h.frame.classes.has('lobby-video-ready'),'research readiness never changes the lobby instance');
 assert.equal(h.video.poster,'assets/school/miku-research-v1.webp');assert.equal(h.video.muted,true);assert.equal(h.video.defaultMuted,true);assert.equal(h.video.autoplay,true);assert.equal(h.video.loop,true);assert.equal(h.video.playsInline,true);
 assert.equal(h.layer.getAttribute('aria-hidden'),'true');assert.equal(h.video.getAttribute('tabindex'),'-1');assert.equal(mount(h.env),null,'repeated mount cannot add another research video');
 for(const [width,height]of [[1280,720],[1600,1000],[1366,768]]){
  h.resize(width,height);const w=parseFloat(h.video.style.width),v=parseFloat(h.video.style.height);near(w/v,16/9);assert(w>=width&&v>=height);assert(Math.abs(w-width)<1e-7||Math.abs(v-height)<1e-7);near(parseFloat(h.video.style.left),(width-w)/2);near(parseFloat(h.video.style.top),(height-v)/2);
 }
 assert.equal(h.plays(),1,'resize does not restart a running loop');
 h.video.currentTime=2.5;h.panel('school');assert(h.video.paused);assert(!h.frame.classes.has('school-research-video-ready'));assert(h.frame.classes.has('lobby-video-ready'));h.enter();await flush();assert(!h.video.paused);assert.equal(h.video.currentTime,2.5,'research return resumes the retained loop');
 h.frame.dataset.screen='lobby';h.refresh();assert(h.video.paused);h.enter();await flush();h.hide();assert(h.video.paused);h.enter();await flush();assert(!h.video.paused);h.api.destroy();
});

test('tab, dialog, offscreen, BFCache and static motion preferences stop and resume safely',async()=>{
 const h=fixture();h.enter();await flush();
 h.doc.hidden=true;h.doc.emit('visibilitychange');assert(h.video.paused);assert.equal(h.layer.dataset.motionState,'hidden');h.doc.hidden=false;h.doc.emit('visibilitychange');await flush();assert(!h.video.paused);
 h.doc.dialogOpen=true;h.refresh();assert(h.video.paused);h.doc.dialogOpen=false;h.refresh();await flush();assert(!h.video.paused);
 const intersection=h.observers.find(o=>o.kind==='IntersectionObserver');intersection.fn([{isIntersecting:false}]);assert(h.video.paused);intersection.fn([{isIntersecting:true}]);await flush();assert(!h.video.paused);
 h.env.emit('pagehide',{persisted:true});assert(h.video.paused);h.env.emit('pageshow');await flush();assert(!h.video.paused);
 for(const value of ['low','off']){h.select.value=value;h.select.emit('change');assert(h.video.paused);assert.equal(h.video.src,null);assert.equal(h.video.preload,'none');assert.equal(h.video.poster,presentation.posterUrl);}
 h.select.value='high';h.select.emit('change');await flush();assert(!h.video.paused);
 h.motion.checked=true;h.motion.emit('change');assert.equal(h.video.src,null);assert.equal(h.layer.dataset.motionState,'reduced');h.motion.checked=false;h.motion.emit('change');await flush();assert(!h.video.paused);
 h.media.matches=true;h.media.emit('change');assert.equal(h.video.src,null);h.media.matches=false;h.media.emit('change');await flush();assert(!h.video.paused);
 h.resize(390,844);assert.equal(h.video.src,null);h.resize(1280,720);await flush();assert(!h.video.paused);assert.equal(h.writes.length,0,'school never writes preferences or game data');
 h.api.destroy();h.api.destroy();assert.equal(h.frame.children.length,0);assert(h.observers.every(o=>o.dead));assert.equal(h.video.src,null);
 assert([...h.doc.listeners.values(),...h.env.listeners.values(),...h.video.listeners.values(),...h.media.listeners.values(),...h.select.listeners.values(),...h.motion.listeners.values()].every(set=>set.size===0),'destroy releases shared preference and lifecycle listeners');
});

test('saved static preference and disabled static lobby control stay independent',async()=>{
 const low=fixture({saved:'low'});low.enter();await flush();assert.equal(low.plays(),0);assert.equal(low.video.src,null);low.api.destroy();
 const staticLobby=fixture({disabledSelect:true});staticLobby.enter();await flush();assert.equal(staticLobby.video.src,presentation.webmUrl,'a disabled static lobby select does not silently disable research');staticLobby.api.destroy();
});

test('own MP4 fallback, denied playback and late play responses retain the original still',async()=>{
 const h=fixture();h.enter();await flush();h.video.emit('error');await flush();assert.equal(h.video.src,presentation.mp4Url);h.video.emit('error');assert.equal(h.video.src,null);assert.equal(h.layer.dataset.motionState,'static-fallback');assert.equal(h.video.poster,presentation.posterUrl);const plays=h.plays();h.refresh();h.doc.emit('visibilitychange');await flush();assert.equal(h.plays(),plays,'failed media does not retry in a polling loop');h.api.retry();await flush();assert(h.loads.filter(Boolean).every(src=>src===presentation.webmUrl||src===presentation.mp4Url));h.api.destroy();
 const mp4=fixture({mp4Only:true});mp4.enter();await flush();assert.equal(mp4.video.src,presentation.mp4Url);mp4.api.destroy();
 const unsupported=fixture({unsupported:true});unsupported.enter();await flush();assert.equal(unsupported.plays(),0);assert.equal(unsupported.video.src,null);unsupported.api.destroy();
 const denied=fixture({deferred:true});denied.enter();denied.requests[0].reject(Object.assign(Error('denied'),{name:'NotAllowedError'}));await flush();assert.equal(denied.layer.dataset.motionState,'static-fallback');assert(!denied.frame.classes.has('school-research-video-ready'));denied.api.destroy();
 const race=fixture({deferred:true});race.enter();race.panel('school');race.finish();await flush();assert(race.video.paused);assert(!race.frame.classes.has('school-research-video-ready'));race.enter();race.finish(1);await flush();assert(!race.video.paused);race.api.destroy();
});

test('runtime media matches the verified archive and preserves research framing rules',()=>{
 for(const [url,hash]of [[presentation.webmUrl,'b95973561c41373b31e111e1581d3afcc4dd828881272fa3feb268da24bad981'],[presentation.mp4Url,'33f4c598ef2937b6ac6902f70de3ca437041d69d6e8fe33580b23e2b35250e62']])assert.equal(crypto.createHash('sha256').update(fs.readFileSync(url)).digest('hex'),hash);
 assert(fs.existsSync(presentation.posterUrl));const css=fs.readFileSync('school-ui.css','utf8');assert(css.includes('padding-left:55%!important'));assert(css.includes("background-image:url('assets/school/miku-research-v1.webp')"));assert(css.includes('pointer-events:none;overflow:hidden;border-radius:inherit;display:none'));assert(css.includes('school-research-video-ready:has(#school-view[data-school-panel=research])'));
 const html=fs.readFileSync('game-v2.html','utf8');assert(html.indexOf('school-research-video.js')>html.indexOf('lobby-video.js'));assert(html.indexOf('school-research-video.js')<html.indexOf('school-ui.js'));
});
