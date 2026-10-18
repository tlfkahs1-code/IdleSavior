/* Continuous decorative motion of the original lobby artwork; no battle/economy writes. */
(function(root){
'use strict';
const TAU=Math.PI*2,period=8,sourceSize=[1672,941],maxPixels=1200000;
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
function ellipse(x,y,cx,cy,rx,ry){return 1-smooth(.55,1,Math.hypot((x-cx)/rx,(y-cy)/ry));}
function protect(x,y){return Math.max(ellipse(x,y,584,213,142,139),ellipse(x,y,220,436,63,115),ellipse(x,y,754,584,116,122),ellipse(x,y,650,835,217,207),1-smooth(34,62,Math.abs(x-(145+.07*(y-250)))));}
function displacement(x,y,seconds){
 const p=seconds/period*TAU,free=1-protect(x,y),left=ellipse(x,y,348,374,295,177),right=ellipse(x,y,928,585,330,285),cloth=ellipse(x,y,867,817,500,180),body=ellipse(x,y,418,577,153,192);
 return [(left*(4.8*Math.sin(p-y*.004)+1.2*Math.sin(2*p+y*.008))+right*(5.8*Math.sin(p-y*.0045)+1.4*Math.sin(2*p+x*.005))+cloth*3*Math.sin(p-y*.004))*free,(left*2*Math.sin(p-x*.006)+right*3.1*Math.sin(p-x*.004)+cloth*2.2*Math.sin(p-x*.005)+body*1.3*Math.sin(p))*free];
}
function cover(width,height){const scale=Math.max(width/sourceSize[0],height/sourceSize[1]);return {scale,offsetX:(width-sourceSize[0]*scale)*.35,offsetY:(height-sourceSize[1]*scale)*.44};}
function backing(width,height,dpr=1){const ratio=Math.min(1.25,Math.max(1,dpr),Math.sqrt(maxPixels/Math.max(1,width*height)));return {width:Math.max(1,Math.floor(width*ratio)),height:Math.max(1,Math.floor(height*ratio)),ratio};}
const vertex=`attribute vec2 a_position; varying vec2 v_uv; void main(){v_uv=vec2((a_position.x+1.0)*.5,(1.0-a_position.y)*.5);gl_Position=vec4(a_position,0.,1.);}`;
const fragment=`precision highp float; varying vec2 v_uv; uniform sampler2D u_image; uniform vec2 u_view; uniform vec2 u_crop; uniform float u_scale; uniform float u_phase;
float zone(vec2 p,vec2 c,vec2 r){return 1.-smoothstep(.55,1.,length((p-c)/r));}
void main(){vec2 q=(v_uv*u_view-u_crop)/u_scale;float pin=max(max(zone(q,vec2(584.,213.),vec2(142.,139.)),zone(q,vec2(220.,436.),vec2(63.,115.))),max(zone(q,vec2(754.,584.),vec2(116.,122.)),zone(q,vec2(650.,835.),vec2(217.,207.))));pin=max(pin,1.-smoothstep(34.,62.,abs(q.x-(145.+.07*(q.y-250.)))));
float free=1.-pin,L=zone(q,vec2(348.,374.),vec2(295.,177.)),R=zone(q,vec2(928.,585.),vec2(330.,285.)),C=zone(q,vec2(867.,817.),vec2(500.,180.)),B=zone(q,vec2(418.,577.),vec2(153.,192.));float p=u_phase;
vec2 shift=vec2(L*(4.8*sin(p-q.y*.004)+1.2*sin(2.*p+q.y*.008))+R*(5.8*sin(p-q.y*.0045)+1.4*sin(2.*p+q.x*.005))+C*3.*sin(p-q.y*.004),L*2.*sin(p-q.x*.006)+R*3.1*sin(p-q.x*.004)+C*2.2*sin(p-q.x*.005)+B*1.3*sin(p))*free;
vec3 color=texture2D(u_image,(q+shift)/vec2(1672.,941.)).rgb;float light=zone(q,vec2(1130.,244.),vec2(330.,510.))*(.5+.5*sin(p+q.y*.003));float gem=zone(q,vec2(151.,154.),vec2(58.,72.))*(.5+.5*sin(p*2.));color+=vec3(.038,.027,.013)*light+vec3(.032,.004,.008)*gem;gl_FragColor=vec4(color,1.);}`;
const dustVertex=`attribute vec4 a_seed; uniform vec2 u_view; uniform vec2 u_crop; uniform float u_scale; uniform float u_phase; uniform float u_ratio; varying float v_alpha;
void main(){float p=u_phase+a_seed.z;vec2 source=a_seed.xy+vec2(14.*sin(p)+5.*sin(2.*p),22.*cos(p)+6.*sin(2.*p));vec2 pos=(source*u_scale+u_crop)/u_view;gl_Position=vec4(pos.x*2.-1.,1.-pos.y*2.,0.,1.);gl_PointSize=a_seed.w*u_ratio;v_alpha=.13+.2*(.5+.5*sin(p));}`;
const dustFragment=`precision mediump float;varying float v_alpha;void main(){float d=length(gl_PointCoord-.5);float a=(1.-smoothstep(.08,.5,d))*v_alpha;gl_FragColor=vec4(1.,.85,.62,a);}`;
function mount(env=root){
 const doc=env.document,frame=doc?.querySelector('.game-window.illustration-shell');if(!frame||frame.querySelector('#lobby-ambient'))return null;
 const canvas=doc.createElement('canvas');canvas.id='lobby-ambient';canvas.className='lobby-ambient';canvas.setAttribute('aria-hidden','true');frame.prepend(canvas);
 const reduced=env.matchMedia?.('(prefers-reduced-motion: reduce)'),motion=doc.getElementById('battle-motion');
 let gl,resources=[],program,particles,texture,quad,dust,locations=new Map(),loaded=false,lost=false,destroyed=false,onscreen=true,raf=0,last=0,elapsed=0,frames=0,stamp=0,targetFps=60,slowFrames=0,view={width:0,height:0},ratio=1;
 const image=new env.Image();
 function info(state){canvas.dataset.motionState=state;canvas.dataset.motionFrames=String(frames);canvas.dataset.motionFps=String(targetFps);canvas.dataset.motionSeconds=elapsed.toFixed(3);}
 function stop(state){if(raf)env.cancelAnimationFrame(raf);raf=0;last=0;info(state);}
 function dispose(){if(!gl||lost){resources=[];return;}for(const [kind,item]of resources.reverse())gl['delete'+kind](item);resources=[];}
 function resource(kind,item){if(!item)throw Error('GPU resource unavailable');resources.push([kind,item]);return item;}
 function shader(kind,source){const s=resource('Shader',gl.createShader(kind));gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'Shader failed');return s;}
 function link(v,f){const p=resource('Program',gl.createProgram());gl.attachShader(p,shader(gl.VERTEX_SHADER,v));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)||'Program failed');return p;}
 function buffer(data){const b=resource('Buffer',gl.createBuffer());gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);return b;}
 function initialize(){
  try{gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'low-power'});if(!gl)throw Error('WebGL unavailable');lost=false;dispose();
   program=link(vertex,fragment);particles=link(dustVertex,dustFragment);locations=new Map();for(const p of [program,particles])locations.set(p,Object.fromEntries(['u_view','u_crop','u_scale','u_phase','u_image','u_ratio','a_position','a_seed'].map(key=>[key,key.startsWith('u_')?gl.getUniformLocation(p,key):gl.getAttribLocation(p,key)])));quad=buffer([-1,-1,1,-1,-1,1,1,1]);
   const seeds=[];for(let i=0;i<18;i++)seeds.push(800+(i*173)%800,72+(i*131)%782,i*2.399,2.5+(i%3));dust=buffer(seeds);
   texture=resource('Texture',gl.createTexture());gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);loaded=true;resize();refresh();
  }catch{loaded=false;frame.classList.remove('lobby-ambient-ready');stop('static-fallback');dispose();}
 }
 function uniforms(p,phase){const crop=cover(view.width,view.height),u=locations.get(p);gl.useProgram(p);gl.uniform2f(u.u_view,view.width,view.height);gl.uniform2f(u.u_crop,crop.offsetX,crop.offsetY);gl.uniform1f(u.u_scale,crop.scale);gl.uniform1f(u.u_phase,phase);}
 function draw(){
  if(!loaded||lost||!view.width||!view.height)return;
  const phase=(elapsed%period)/period*TAU;gl.viewport(0,0,canvas.width,canvas.height);gl.disable(gl.BLEND);uniforms(program,phase);gl.bindBuffer(gl.ARRAY_BUFFER,quad);const a=locations.get(program).a_position;gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(locations.get(program).u_image,0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.disableVertexAttribArray(a);
  uniforms(particles,phase);gl.bindBuffer(gl.ARRAY_BUFFER,dust);const d=locations.get(particles).a_seed;gl.enableVertexAttribArray(d);gl.vertexAttribPointer(d,4,gl.FLOAT,false,0,0);gl.uniform1f(locations.get(particles).u_ratio,ratio);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.POINTS,0,18);gl.disableVertexAttribArray(d);gl.disable(gl.BLEND);frames++;frame.classList.add('lobby-ambient-ready');
 }
 function eligible(){return !destroyed&&!lost&&loaded&&!doc.hidden&&onscreen&&frame.dataset.screen==='lobby'&&!reduced?.matches&&!motion?.checked&&!doc.querySelector('dialog[open]')&&view.width>=661&&view.width>view.height;}
 function tick(now){raf=0;if(!eligible()){refresh();return;}if(!last)last=now;const delta=now-last;if(delta>=1000/targetFps-1){elapsed+=Math.min(delta,80)/1000;last=now;draw();if(targetFps===60){slowFrames=delta>28?slowFrames+1:Math.max(0,slowFrames-1);if(slowFrames>=45)targetFps=30;}if(now-stamp>=1000){stamp=now;info('running');}}raf=env.requestAnimationFrame(tick);}
 function refresh(){
  if(!eligible()){const state=destroyed?'destroyed':lost?'context-lost':!loaded?'static-fallback':doc.hidden?'hidden':reduced?.matches||motion?.checked?'reduced':frame.dataset.screen!=='lobby'?'other-screen':!onscreen?'offscreen':doc.querySelector('dialog[open]')?'dialog':'portrait-static';stop(state);if(frame.dataset.screen!=='lobby'||state==='reduced'||state==='portrait-static'||state==='context-lost'||state==='static-fallback')frame.classList.remove('lobby-ambient-ready');return;}
  if(!raf){draw();info('running');raf=env.requestAnimationFrame(tick);}
 }
 function resize(){const rect=frame.getBoundingClientRect();view={width:Math.round(rect.width),height:Math.round(rect.height)};const size=backing(view.width,view.height,env.devicePixelRatio);ratio=size.ratio;const changed=canvas.width!==size.width||canvas.height!==size.height;if(changed){canvas.width=size.width;canvas.height=size.height;}if(changed&&eligible()&&raf)draw();refresh();}
 const resizeObserver=env.ResizeObserver?new env.ResizeObserver(resize):null;resizeObserver?.observe(frame);
 const visibleObserver=env.IntersectionObserver?new env.IntersectionObserver(entries=>{onscreen=entries.some(e=>e.isIntersecting);refresh();},{threshold:.01}):null;visibleObserver?.observe(frame);
 const screenObserver=new env.MutationObserver(refresh);screenObserver.observe(frame,{attributes:true,attributeFilter:['data-screen']});
 const modalObserver=new env.MutationObserver(refresh);modalObserver.observe(doc.body,{subtree:true,attributes:true,attributeFilter:['open']});
 function contextLost(event){event.preventDefault();lost=true;loaded=false;frame.classList.remove('lobby-ambient-ready');stop('context-lost');resources=[];}
 function contextRestored(){if(!destroyed&&image.complete)initialize();}
 function pageHide(event){if(event.persisted)stop('page-hidden');else destroy();}
 function destroy(){if(destroyed)return;destroyed=true;stop('destroyed');frame.classList.remove('lobby-ambient-ready');resizeObserver?.disconnect();visibleObserver?.disconnect();screenObserver.disconnect();modalObserver.disconnect();doc.removeEventListener('visibilitychange',refresh);motion?.removeEventListener('change',refresh);reduced?.removeEventListener?.('change',refresh);env.removeEventListener('resize',resize);env.removeEventListener('pagehide',pageHide);env.removeEventListener('pageshow',refresh);canvas.removeEventListener('webglcontextlost',contextLost);canvas.removeEventListener('webglcontextrestored',contextRestored);image.onload=null;image.onerror=null;dispose();canvas.remove();}
 doc.addEventListener('visibilitychange',refresh);motion?.addEventListener('change',refresh);reduced?.addEventListener?.('change',refresh);env.addEventListener('resize',resize);env.addEventListener('pagehide',pageHide);env.addEventListener('pageshow',refresh);canvas.addEventListener('webglcontextlost',contextLost);canvas.addEventListener('webglcontextrestored',contextRestored);
 image.onload=()=>{if(!destroyed)initialize();};image.onerror=()=>{stop('static-fallback');};image.src='assets/lobby/lobby-scene-v1.webp';info('loading');
 return {destroy,refresh};
}
const api={period,sourceSize,maxPixels,cover,backing,protect,displacement,mount,vertex,fragment,dustVertex,dustFragment};
if(typeof module!=='undefined')module.exports=api;else {root.LobbyAmbient=api;mount();}
})(typeof globalThis!=='undefined'?globalThis:this);
