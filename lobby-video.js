/* One silent background video. Presentation only; never touches game state. */
(function(root){
'use strict';
function create({container,webmUrl,mp4Url,posterUrl,mediaSize,className='lobby-video',position={x:.35,y:.44},quality='high',env=root}){
 const doc=container.ownerDocument||env.document,layer=doc.createElement('div'),video=doc.createElement('video');
 layer.className=className+'-layer';layer.setAttribute('aria-hidden','true');
 video.className=className;video.muted=true;video.defaultMuted=true;video.loop=true;video.autoplay=true;video.playsInline=true;video.preload='none';video.poster=posterUrl;
 video.setAttribute('muted','');video.setAttribute('playsinline','');video.setAttribute('tabindex','-1');layer.append(video);container.prepend(layer);
 const reduced=env.matchMedia?.('(prefers-reduced-motion: reduce)');
 const candidates=[{url:webmUrl,type:'video/webm; codecs="vp9"'},{url:mp4Url,type:'video/mp4; codecs="avc1.42E01E"'}].filter(x=>x.url&&video.canPlayType(x.type));
 let active=false,onscreen=true,destroyed=false,failed=false,revision=0,pending=false,source=-1,motionReduced=false,view={width:0,height:0};
 function state(name){layer.dataset.motionState=name;}
 function ready(value){container.classList.toggle(className+'-ready',value);}
 function reason(){return destroyed?'destroyed':quality!=='high'?'quality-static':reduced?.matches||motionReduced?'reduced':!active?'other-screen':doc.hidden?'hidden':!onscreen?'offscreen':view.width<661||view.width<=view.height?'portrait-static':failed?'static-fallback':null;}
 function stop(name,release=false){revision++;pending=false;video.pause();ready(false);state(name);if(release&&video.getAttribute('src')){source=-1;video.removeAttribute('src');video.preload='none';video.load();}}
 function attach(index){source=index;revision++;pending=false;ready(false);video.pause();video.preload='auto';video.src=candidates[index].url;video.load();layout();}
 function refresh(){
  const why=reason();if(why){stop(why,['destroyed','quality-static','reduced','portrait-static'].includes(why));return;}
  if(!candidates.length){failed=true;stop('unsupported');return;}
  if(source<0)attach(0);
  if(pending||!video.paused)return;
  const request=++revision;pending=true;state('loading');
  try{Promise.resolve(video.play()).then(()=>{if(request!==revision){if(reason())video.pause();return;}pending=false;if(reason()){stop(reason());return;}if(video.readyState>=2){ready(true);state('running');}}).catch(error=>{if(request!==revision)return;pending=false;if(error?.name==='AbortError')return;failed=true;stop('static-fallback');});}
  catch{pending=false;failed=true;stop('static-fallback');}
 }
 function playing(){if(reason()||source<0){video.pause();return;}ready(true);state('running');}
 function mediaError(){if(destroyed||source<0)return;if(source+1<candidates.length&&!reason()){attach(source+1);refresh();}else{failed=true;stop('static-fallback',true);}}
 function layout(){
  // Share the poster's cover crop; exclude encoder padding from visible height.
  const mediaWidth=mediaSize?.width||1280,contentHeight=mediaSize?.contentHeight||941*mediaWidth/1672;
  const encodedHeight=mediaSize?.height||(source>=0&&candidates[source].url===mp4Url?722:721);
  const scale=Math.max(view.width/mediaWidth,view.height/contentHeight),width=mediaWidth*scale,height=encodedHeight*scale;
  video.style.width=width+'px';video.style.height=height+'px';video.style.left=(view.width-width)*position.x+'px';video.style.top=(view.height-contentHeight*scale)*position.y+'px';
 }
 function resize(){const bounds=container.getBoundingClientRect();view={width:bounds.width,height:bounds.height};layout();refresh();}
 function visibility(){refresh();}
 function pageHide(event){if(event.persisted)stop('hidden');else destroy();}
 function destroy(){if(destroyed)return;destroyed=true;stop('destroyed',true);resizeObserver?.disconnect();visibleObserver?.disconnect();doc.removeEventListener('visibilitychange',visibility);reduced?.removeEventListener?.('change',refresh);env.removeEventListener('pagehide',pageHide);env.removeEventListener('pageshow',refresh);video.removeEventListener('playing',playing);video.removeEventListener('error',mediaError);layer.remove();}
 const resizeObserver=env.ResizeObserver?new env.ResizeObserver(resize):null;resizeObserver?.observe(container);
 const visibleObserver=env.IntersectionObserver?new env.IntersectionObserver(entries=>{onscreen=entries.some(x=>x.isIntersecting);refresh();},{threshold:.01}):null;visibleObserver?.observe(container);
 doc.addEventListener('visibilitychange',visibility);reduced?.addEventListener?.('change',refresh);env.addEventListener('pagehide',pageHide);env.addEventListener('pageshow',refresh);video.addEventListener('playing',playing);video.addEventListener('error',mediaError);resize();
 return {setActive(value){value=!!value;if(active===value)return;active=value;refresh();},setQuality(value){value=['high','low','off'].includes(value)?value:'low';if(quality===value)return;quality=value;refresh();},setReduced(value){value=!!value;if(motionReduced===value)return;motionReduced=value;refresh();},retry(){if(destroyed)return;failed=false;stop('loading',true);refresh();},destroy};
}
function mount(env=root){
 const doc=env.document,frame=doc?.querySelector('.game-window.illustration-shell');if(!frame||frame.querySelector('.lobby-video-layer'))return null;
 const select=doc.getElementById('lobby-background-quality'),motion=doc.getElementById('battle-motion'),presentation=env.LobbyUI?.presentation;
 if(presentation?.mode==='static'){
  frame.dataset.lobbyMedia='static';frame.classList.toggle('lobby-video-ready',false);
  if(select){select.value='low';select.disabled=true;select.setAttribute('aria-label','로비 대표 일러스트 · 정지 화면');select.title=presentation.name+' 대표 일러스트는 정지 화면으로 표시합니다.';}
  return null;
 }
 frame.dataset.lobbyMedia='video';let quality='high';
 try{const saved=env.localStorage?.getItem('ninth-dawn-lobby-background');if(['high','low','off'].includes(saved))quality=saved;}catch{}
 if(select){select.value=quality;select.disabled=false;}
 // A theme may supply MP4 only; never borrow another character's WebM fallback.
 const media=presentation||{webmUrl:'assets/lobby/media-v2/lobby_1280.webm',mp4Url:'assets/lobby/media-v2/lobby_1280.mp4',posterUrl:'assets/lobby/media-v2/poster_1280.webp'};
 const controller=create({container:frame,webmUrl:media.webmUrl,mp4Url:media.mp4Url,posterUrl:media.posterUrl||media.backgroundImage,mediaSize:media.mediaSize,quality,env});
 function refresh(){controller.setReduced(!!motion?.checked);controller.setActive(frame.dataset.screen==='lobby'&&!doc.querySelector('dialog[open]'));}
 function change(){controller.setQuality(select.value);try{env.localStorage?.setItem('ninth-dawn-lobby-background',select.value);}catch{}refresh();}
 const observer=new env.MutationObserver(refresh);observer.observe(frame,{attributes:true,attributeFilter:['data-screen']});
 const modalObserver=new env.MutationObserver(refresh);modalObserver.observe(doc.body,{subtree:true,attributes:true,attributeFilter:['open']});
 select?.addEventListener('change',change);motion?.addEventListener('change',refresh);refresh();
 return {retry:controller.retry,destroy(){observer.disconnect();modalObserver.disconnect();select?.removeEventListener('change',change);motion?.removeEventListener('change',refresh);controller.destroy();}};
}
const api={create,mount};if(typeof module!=='undefined')module.exports=api;else{root.LobbyVideo=api;mount();}
})(typeof globalThis!=='undefined'?globalThis:this);
