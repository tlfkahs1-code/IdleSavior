/* Research background only. Reuse the silent video lifecycle without game writes. */
(function(root){
'use strict';
const presentation=Object.freeze({
 webmUrl:'assets/school/miku-research-motion-v1/miku_research.webm',
 mp4Url:'assets/school/miku-research-motion-v1/miku_research.mp4',
 posterUrl:'assets/school/miku-research-v1.webp',
 mediaSize:{width:1280,height:720,contentHeight:720}
});
function mount(env=root){
 const doc=env.document,frame=doc?.querySelector('.game-window.illustration-shell');
 if(!frame||!env.LobbyVideo?.create||frame.querySelector('.school-research-video-layer'))return null;
 const select=doc.getElementById('lobby-background-quality'),motion=doc.getElementById('battle-motion');
 let savedQuality='high',destroyed=false;
 try{const value=env.localStorage?.getItem('ninth-dawn-lobby-background');if(['high','low','off'].includes(value))savedQuality=value;}catch{}
 const controller=env.LobbyVideo.create({...presentation,container:frame,className:'school-research-video',position:{x:.5,y:.5},quality:savedQuality,env});
 function refresh(){
  if(destroyed)return;
  // A static lobby theme may disable its select; keep the actual saved preference.
  controller.setQuality(select&&!select.disabled?select.value:savedQuality);
  controller.setReduced(!!motion?.checked);
  const page=doc.getElementById('school-view');
  controller.setActive(frame.dataset.screen==='school'&&!!page&&!page.hidden&&page.dataset.schoolPanel==='research'&&!doc.querySelector('dialog[open]'));
 }
 const observer=new env.MutationObserver(refresh);
 observer.observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-screen','data-school-panel','hidden','open']});
 function pageHide(event){if(!event.persisted)destroy();}
 function destroy(){
  if(destroyed)return;destroyed=true;observer.disconnect();
  select?.removeEventListener('change',refresh);motion?.removeEventListener('change',refresh);env.removeEventListener('pagehide',pageHide);
  controller.destroy();
 }
 select?.addEventListener('change',refresh);motion?.addEventListener('change',refresh);env.addEventListener('pagehide',pageHide);refresh();
 return {retry:controller.retry,destroy};
}
const api={mount,presentation};if(typeof module!=='undefined')module.exports=api;else{root.SchoolResearchVideo=api;mount();}
})(typeof globalThis!=='undefined'?globalThis:this);
