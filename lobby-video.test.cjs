'use strict';
const assert=require('node:assert/strict'),{create,mount}=require('./lobby-video.js');
class Target{
 constructor(){this.listeners=new Map();this.children=[];this.dataset={};this.style={};this.attrs=new Map();this.classes=new Set();this.classList={toggle:(name,on)=>on?this.classes.add(name):this.classes.delete(name)};}
 addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(fn);}
 removeEventListener(type,fn){this.listeners.get(type)?.delete(fn);}
 emit(type,event={}){for(const fn of this.listeners.get(type)||[])fn(event);}
 setAttribute(name,value){this.attrs.set(name,String(value));}
 getAttribute(name){return this.attrs.get(name)||null;}
 removeAttribute(name){this.attrs.delete(name);}
 set src(value){this.setAttribute('src',value);}get src(){return this.getAttribute('src');}
 append(node){this.children.push(node);node.parent=this;}prepend(node){this.children.unshift(node);node.parent=this;}
 remove(){if(this.parent)this.parent.children.splice(this.parent.children.indexOf(this),1);}
 getBoundingClientRect(){return this.bounds||{width:1200,height:700};}
}
function fixture({support=true,quality='high'}={}){
 const doc=new Target(),env=new Target(),container=new Target(),media=new Target(),observers=[],requests=[];let video;
 doc.hidden=false;doc.createElement=tag=>{const node=new Target();if(tag==='video'){video=node;node.paused=true;node.readyState=0;node.loads=0;node.canPlayType=()=>support?'probably':'';node.pause=()=>node.paused=true;node.load=()=>{node.loads++;node.readyState=0;};node.play=()=>{node.paused=false;return new Promise((resolve,reject)=>requests.push({resolve,reject}));};}return node;};
 env.document=doc;container.ownerDocument=doc;env.matchMedia=()=>media;
 env.ResizeObserver=class{constructor(fn){this.fn=fn;observers.push(this);}observe(){}disconnect(){this.dead=true;}};
 env.IntersectionObserver=env.ResizeObserver;
 const api=create({container,webmUrl:'background.webm',mp4Url:'background.mp4',posterUrl:'poster.webp',quality,env});
 const layer=container.children[0];return {api,doc,env,container,media,video,observers,requests,layer,finish(index=0){video.readyState=4;requests[index].resolve();}};
}
const flush=async()=>{await Promise.resolve();await Promise.resolve();};
function portraitFixture({quality='high'}={}){
 const frame=new Target(),select=new Target(),motion=new Target(),doc=new Target(),env=new Target(),media=new Target(),observers=[],loads=[],writes=[];let video,plays=0;
 const presentation={mode:'video',name:'백하린',heroJob:null,backgroundImage:'assets/lobby/baek-harin-lobby-v1.webp',posterUrl:'assets/lobby/baek-harin-lobby-v1.webp',mp4Url:'assets/lobby/baek-harin-motion-v1/queen_living_portrait.mp4',mediaSize:{width:1672,height:942,contentHeight:941}};
 frame.dataset.screen='lobby';frame.querySelector=()=>frame.children.find(child=>child.className==='lobby-video-layer')||null;doc.hidden=false;doc.body=new Target();doc.querySelector=selector=>selector==='.game-window.illustration-shell'?frame:selector==='dialog[open]'&&doc.dialogOpen?{}:null;doc.getElementById=id=>id==='lobby-background-quality'?select:id==='battle-motion'?motion:null;
 doc.createElement=tag=>{const node=new Target();if(tag==='video'){video=node;node.paused=true;node.readyState=0;node.canPlayType=()=> 'probably';node.pause=()=>node.paused=true;node.load=()=>{loads.push(node.src);node.readyState=0;};node.play=()=>{plays++;node.paused=false;node.readyState=4;return Promise.resolve();};}return node;};
 env.document=doc;env.LobbyUI={presentation};env.localStorage={getItem:()=>quality,setItem:(key,value)=>writes.push([key,value])};env.matchMedia=()=>media;
 function observer(kind){return class{constructor(fn){this.fn=fn;this.kind=kind;observers.push(this);}observe(){}disconnect(){this.dead=true;}};}
 env.ResizeObserver=observer('resize');env.IntersectionObserver=observer('intersection');env.MutationObserver=observer('mutation');
 const api=mount(env);return {api,frame,select,motion,doc,env,media,observers,loads,writes,video,presentation,plays:()=>plays,resize(width,height){frame.bounds={width,height};observers.find(observer=>observer.kind==='resize').fn();}};
}
const close=(actual,expected,message)=>assert(Math.abs(actual-expected)<1e-7,message+': '+actual+' != '+expected);
(async()=>{
 const h=fixture();assert.equal(h.video.src,null,'no download on unopened lobby');assert.equal(h.video.preload,'none');assert.equal(h.video.muted,true);assert.equal(h.video.loop,true);assert.equal(h.video.playsInline,true);
 h.api.setActive(true);assert.equal(h.video.src,'background.webm');assert.equal(h.requests.length,1);h.finish();await flush();assert.equal(h.layer.dataset.motionState,'running');assert(h.container.classes.has('lobby-video-ready'));
 h.api.setActive(false);assert(h.video.paused);assert(!h.container.classes.has('lobby-video-ready'));assert.equal(h.layer.dataset.motionState,'other-screen');
 h.api.setActive(true);h.finish(1);await flush();h.doc.hidden=true;h.doc.emit('visibilitychange');assert(h.video.paused);assert.equal(h.layer.dataset.motionState,'hidden');h.doc.hidden=false;h.doc.emit('visibilitychange');h.finish(2);await flush();
 h.observers[1].fn([{isIntersecting:false}]);assert(h.video.paused);assert.equal(h.layer.dataset.motionState,'offscreen');h.observers[1].fn([{isIntersecting:true}]);h.finish(3);await flush();
 h.api.setQuality('low');assert.equal(h.video.src,null,'static preference releases decoder');assert.equal(h.video.preload,'none');assert(h.video.paused);h.api.setQuality('off');assert.equal(h.video.src,null);h.api.setQuality('high');h.finish(4);await flush();
 h.media.matches=true;h.media.emit('change');assert.equal(h.video.src,null,'OS reduced-motion releases decoder');assert.equal(h.layer.dataset.motionState,'reduced');h.media.matches=false;h.media.emit('change');h.finish(5);await flush();
 h.api.setReduced(true);assert.equal(h.video.src,null);h.api.setReduced(false);h.finish(6);await flush();h.container.bounds={width:390,height:844};h.observers[0].fn();assert.equal(h.video.src,null);assert.equal(h.layer.dataset.motionState,'portrait-static');h.container.bounds={width:1200,height:700};h.observers[0].fn();h.finish(7);await flush();
 h.api.destroy();h.api.destroy();assert.equal(h.container.children.length,0);assert.equal(h.video.src,null);assert(h.observers.every(o=>o.dead));assert([...h.doc.listeners.values(),...h.env.listeners.values(),...h.video.listeners.values(),...h.media.listeners.values()].every(s=>s.size===0),'idempotent destroy removes listeners');
 const race=fixture();race.api.setActive(true);race.api.setActive(false);race.finish();await flush();assert(race.video.paused);assert(!race.container.classes.has('lobby-video-ready'),'late play response cannot revive closed lobby');race.api.destroy();
 const reopen=fixture();reopen.api.setActive(true);reopen.api.setActive(false);reopen.api.setActive(true);reopen.finish(1);await flush();reopen.finish(0);await flush();assert(!reopen.video.paused,'stale response must not stop new valid playback');reopen.api.destroy();
 const fallback=fixture();fallback.api.setActive(true);fallback.video.emit('error');assert.equal(fallback.video.src,'background.mp4');fallback.finish(1);await flush();assert.equal(fallback.layer.dataset.motionState,'running');fallback.video.emit('error');assert(fallback.video.paused);assert.equal(fallback.video.src,null);assert.equal(fallback.layer.dataset.motionState,'static-fallback');const before=fallback.requests.length;fallback.doc.emit('visibilitychange');assert.equal(fallback.requests.length,before,'no automatic failed-play retry loop');fallback.api.retry();assert.equal(fallback.video.src,'background.webm');fallback.api.destroy();
 const denied=fixture();denied.api.setActive(true);denied.requests[0].reject(Object.assign(Error('denied'),{name:'NotAllowedError'}));await flush();assert.equal(denied.layer.dataset.motionState,'static-fallback');assert(!denied.container.classes.has('lobby-video-ready'));denied.api.destroy();
 const unsupported=fixture({support:false});unsupported.api.setActive(true);assert.equal(unsupported.requests.length,0);assert.equal(unsupported.video.src,null);unsupported.api.destroy();
 const staticStart=fixture({quality:'low'});staticStart.api.setActive(true);assert.equal(staticStart.video.src,null);assert.equal(staticStart.requests.length,0);staticStart.api.destroy();
 {
  const frame=new Target(),select=new Target(),doc=new Target();frame.querySelector=()=>null;doc.querySelector=selector=>selector==='.game-window.illustration-shell'?frame:null;doc.getElementById=id=>id==='lobby-background-quality'?select:null;doc.createElement=()=>{throw Error('Static representative theme must never create a video');};frame.classes.add('lobby-video-ready');
  const env={document:doc,LobbyUI:{presentation:{mode:'static',name:'정지 일러스트'}},localStorage:{getItem(){throw Error('Static theme must not consume or overwrite video preferences');},setItem(){throw Error('Static theme must not overwrite video preferences');}},MutationObserver:class{constructor(){throw Error('Static theme must not start video observers');}}};
  assert.equal(mount(env),null);assert.equal(frame.dataset.lobbyMedia,'static');assert(!frame.classes.has('lobby-video-ready'));assert.equal(frame.children.length,0);assert.equal(select.value,'low');assert.equal(select.disabled,true);assert(select.title.includes('정지 일러스트'));assert.equal(select.getAttribute('aria-label'),'로비 대표 일러스트 · 정지 화면');
 }
 {
  const frame=new Target(),select=new Target(),doc=new Target(),env=new Target(),media=new Target(),observers=[];let video;
  frame.dataset.screen='lobby';frame.querySelector=()=>frame.children.find(child=>child.className==='lobby-video-layer')||null;doc.querySelector=selector=>selector==='.game-window.illustration-shell'?frame:null;doc.getElementById=id=>id==='lobby-background-quality'?select:null;
  doc.createElement=tag=>{const node=new Target();if(tag==='video'){video=node;node.paused=true;node.readyState=0;node.canPlayType=()=> 'probably';node.pause=()=>node.paused=true;node.load=()=>node.readyState=0;node.play=()=>{node.paused=false;node.readyState=4;return Promise.resolve();};}return node;};
  env.document=doc;env.LobbyUI={presentation:{mode:'video',webmUrl:'preserved.webm',mp4Url:'preserved.mp4',posterUrl:'preserved.webp'}};env.localStorage={getItem:()=> 'high'};env.matchMedia=()=>media;env.MutationObserver=class{constructor(fn){this.fn=fn;observers.push(this);}observe(){}disconnect(){this.dead=true;}};
  const legacy=mount(env);await flush();assert(legacy);assert.equal(frame.dataset.lobbyMedia,'video');assert.equal(video.src,'preserved.webm');assert.equal(video.poster,'preserved.webp');assert.equal(select.disabled,false);assert.equal(mount(env),null,'repeated mount cannot duplicate the retained video');frame.dataset.screen='inventory';observers[0].fn();assert(video.paused);legacy.destroy();assert.equal(frame.children.length,0);assert(observers.every(observer=>observer.dead));
 }
 {
  const portrait=portraitFixture();await flush();assert(portrait.api);assert.equal(portrait.frame.dataset.lobbyMedia,'video');assert.equal(portrait.video.src,portrait.presentation.mp4Url,'MP4-only theme starts its own character animation');assert.equal(portrait.video.poster,portrait.presentation.posterUrl);assert.equal(portrait.select.disabled,false);assert.equal(portrait.frame.children.length,1);assert.equal(portrait.frame.children[0].getAttribute('aria-hidden'),'true');assert.equal(portrait.video.getAttribute('tabindex'),'-1');assert.equal(portrait.video.muted,true);assert.equal(portrait.video.loop,true);assert.equal(portrait.video.playsInline,true);
  for(const [viewWidth,viewHeight]of [[1920,780],[1280,720],[1200,700]]){
   portrait.resize(viewWidth,viewHeight);await flush();
   const width=parseFloat(portrait.video.style.width),height=parseFloat(portrait.video.style.height),left=parseFloat(portrait.video.style.left),top=parseFloat(portrait.video.style.top),scale=width/1672,contentHeight=941*scale;
   close(width/height,1672/942,'encoded frame keeps its aspect ratio');assert(width>=viewWidth-1e-7&&contentHeight>=viewHeight-1e-7,'unpadded artwork covers the viewport');assert(Math.abs(width-viewWidth)<1e-7||Math.abs(contentHeight-viewHeight)<1e-7,'cover uses one viewport edge without unnecessary zoom');close(left,(viewWidth-width)*.35,'horizontal crop matches poster');close(top,(viewHeight-contentHeight)*.44,'vertical crop uses artwork height');close(height-contentHeight,scale,'only one encoded padding row is excluded');assert(top+contentHeight>=viewHeight-1e-7,'encoder padding starts outside the viewport');assert.equal(portrait.video.src,portrait.presentation.mp4Url);
  }
  assert.equal(portrait.plays(),1,'resizing running animation does not restart playback');portrait.doc.dialogOpen=true;portrait.observers.filter(observer=>observer.kind==='mutation')[1].fn();assert(portrait.video.paused,'open dialog pauses mounted portrait');portrait.doc.dialogOpen=false;portrait.observers.filter(observer=>observer.kind==='mutation')[1].fn();await flush();assert(!portrait.video.paused);
  portrait.video.emit('error');assert.equal(portrait.video.src,null);assert.equal(portrait.video.poster,portrait.presentation.posterUrl,'own poster remains on media failure');assert(!portrait.frame.classes.has('lobby-video-ready'));assert.equal(portrait.frame.children[0].dataset.motionState,'static-fallback');const plays=portrait.plays();portrait.doc.emit('visibilitychange');await flush();assert.equal(portrait.plays(),plays,'failed portrait does not enter a retry loop');portrait.api.retry();await flush();assert.equal(portrait.video.src,portrait.presentation.mp4Url);assert(portrait.loads.filter(Boolean).every(url=>url===portrait.presentation.mp4Url),'initial load, failure and retry never borrow another character video');assert.equal(portrait.writes.length,0,'mounting does not rewrite the stored background preference');portrait.api.destroy();assert.equal(portrait.frame.children.length,0);assert(portrait.observers.every(observer=>observer.dead));
 }
 {
  const portrait=portraitFixture({quality:'low'});await flush();assert.equal(portrait.video.src,null,'saved static preference does not download the portrait');assert.equal(portrait.video.preload,'none');assert.equal(portrait.plays(),0);assert.equal(portrait.select.value,'low');assert.equal(portrait.video.poster,portrait.presentation.posterUrl);portrait.select.value='high';portrait.select.emit('change');await flush();assert.equal(portrait.video.src,portrait.presentation.mp4Url);assert.deepEqual(portrait.writes,[['ninth-dawn-lobby-background','high']]);portrait.api.destroy();
 }
 console.log('PASS: MP4-only Baek Harin portrait, matching poster crop/aspect and excluded encoder padding, own-media fallback, static preferences, preserved legacy/static themes, silent loop, hidden/offscreen/dialog pause, reduced motion, portrait fallback, play races and cleanup.');
})().catch(error=>{console.error(error);process.exitCode=1;});
