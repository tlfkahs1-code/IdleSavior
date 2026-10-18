/* Standalone original-art inspection. Static images only: no game API, storage, or DB. */
(function(root){
'use strict';
const D=root.BarrierMageData,A=root.BarrierMageAssets,M=root.BarrierMageMotion,$=id=>document.getElementById(id);
if(!D||!A||!M){$('status').textContent='결계술사 원본 데이터를 읽을 수 없습니다.';$('status').classList.add('error');return;}
const labels={idle:'대기',walk:'걷기',run:'달리기',basic_attack:'기본 공격',attack_variant:'보조 공격',skill_cast:'일반 시전',special_skill:'필살기 동작',hit:'피격',heavy_hit:'강한 피격',guard:'방어',buff:'버프 시전',debuff:'약화 시전',victory:'승리',death:'전투불능',down:'쓰러짐',entry:'등장',select:'선택 반응',special_idle:'특수 대기'};
const suggested={basic_attack:'rune_bolt_hit',skill_cast:'barrier_circle',guard:'shield_panels',buff:'layered_rings',debuff:'seal_crystals',special_skill:'guardian_dome',hit:'shield_resonance',special_idle:'orbital_focus'};
const names=Object.keys(Object.values(D.variants)[0].actions),images=new Map(),failed=new Set(),views=[],ZOOM=2,HEIGHT=141.474,FOOT=430,X=240;
let action='idle',elapsed=0,last=0,paused=false,manual=null,manualFX=null;
const params=new URLSearchParams(root.location.search);
for(const name of names){const option=document.createElement('option');option.value=name;option.textContent=labels[name]||name;$('motion').append(option);const button=document.createElement('button');button.type='button';button.textContent=labels[name]||name;button.dataset.action=name;button.onclick=()=>choose(name);$('motions').append(button);}
for(const clip of Object.values(D.effectClips)){const option=document.createElement('option');option.value=clip.id;option.textContent=clip.label||clip.id;$('effect').append(option);}
function imageFor(texture){if(images.has(texture))return images.get(texture);const resource=D.atlases.find(record=>record.texture===texture);if(!resource)return null;const image=new Image();images.set(texture,image);image.onerror=()=>failed.add(texture);image.src=resource.png;return image;}
for(const [key,variant]of Object.entries(D.variants)){
 const article=document.createElement('article');article.className='band';article.dataset.variant=key;
 const heading=document.createElement('h2');heading.textContent=variant.label;
 const measure=document.createElement('div');measure.className='measure';measure.textContent='몸 141.474 · 왕관 추가 높이 유지';
 const canvas=document.createElement('canvas');canvas.width=480;canvas.height=500;canvas.setAttribute('aria-label',variant.label+' 원본 애니메이션');
 const detail=document.createElement('div');detail.className='detail';detail.textContent='준비 중…';article.append(heading,measure,canvas,detail);$('bands').append(article);
 views.push({key,variant,article,canvas,ctx:canvas.getContext('2d'),detail});
}
function effectId(){const value=$('effect').value;return value==='auto'?suggested[action]||null:value==='none'?null:value;}
function choose(name){action=names.includes(name)?name:'idle';elapsed=0;last=0;manual=null;manualFX=null;paused=false;$('pause').textContent='일시정지';$('motion').value=action;$('frame').max=views[0].variant.actions[action].length-1;for(const button of $('motions').children)button.classList.toggle('active',button.dataset.action===action);}
$('motion').onchange=()=>choose($('motion').value);$('replay').onclick=()=>choose(action);$('effect').onchange=()=>choose(action);
$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'재생':'일시정지';if(!paused){manual=null;manualFX=null;}};
$('frame').oninput=()=>{paused=true;$('pause').textContent='재생';manual=Number($('frame').value);manualFX=null;elapsed=views[0].variant.actions[action].slice(0,manual).reduce((sum,f)=>sum+f.duration,0);};
$('fx-frame').oninput=()=>{paused=true;$('pause').textContent='재생';manualFX=Number($('fx-frame').value);};
choose(params.get('motion')||'idle');if(params.has('effect')&&[...$('effect').options].some(option=>option.value===params.get('effect')))$('effect').value=params.get('effect');
if(params.has('frame')){manual=Math.max(0,Math.min(Number($('frame').max),Number(params.get('frame'))||0));elapsed=views[0].variant.actions[action].slice(0,manual).reduce((sum,f)=>sum+f.duration,0);}
if(params.has('fxFrame'))manualFX=Math.max(0,Math.min(15,Number(params.get('fxFrame'))||0));if(params.get('paused')==='1'||manual!==null||manualFX!==null){paused=true;$('pause').textContent='재생';}
function backdrop(ctx){ctx.clearRect(0,0,480,500);ctx.fillStyle='#1b2a3c';ctx.fillRect(0,0,480,500);ctx.fillStyle='#b8cfee04';for(let y=0;y<500;y+=24)for(let x=0;x<480;x+=24)if((x/24+y/24)%2===0)ctx.fillRect(x,y,24,24);if($('guides').checked){ctx.save();ctx.strokeStyle='#a4c4e64d';ctx.lineWidth=1;ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(X,30);ctx.lineTo(X,470);ctx.stroke();ctx.setLineDash([]);ctx.strokeStyle='#c6ddf680';ctx.beginPath();ctx.moveTo(24,FOOT);ctx.lineTo(456,FOOT);ctx.stroke();ctx.fillStyle='#cfe5ff';ctx.fillRect(X-3,FOOT-3,6,6);ctx.restore();}}
function drawEffect(ctx,frame,displayScale){if(!frame)return true;const image=imageFor(frame.texture);if(!image?.complete||!image.naturalWidth)return false;const rect=frame.rect,source=frame.sourceRect,scale=displayScale*ZOOM*(frame.scale||1.5),origin=frame.origin||[.5,.90625],size=frame.sourceSize||[256,256];ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(image,...rect,X+(source[0]-origin[0]*size[0])*scale,FOOT+(source[1]-origin[1]*size[1])*scale,rect[2]*scale,rect[3]*scale);ctx.restore();return true;}
function paint(now){
 const delta=last?Math.min(100,now-last):0;last=now;
 const id=effectId(),clip=id?D.effectClips[id]:null,bodyDuration=M.duration(views[0].key,action),bodyLoop=!!views[0].variant.clips[action].loop;
 const indices=views.map(view=>manual??M.frame(view.key,action,elapsed));const allBodyReady=views.every((view,i)=>A.ready(view.key,action,indices[i]));
 if(!paused&&allBodyReady)elapsed+=delta*Number($('speed').value);
 if(!bodyLoop&&elapsed>=Math.max(bodyDuration,clip?.duration||0)){paused=true;$('pause').textContent='재생';}
 const effectFrame=clip?(manualFX!==null?{...clip.frames[manualFX],effectIndex:manualFX}:A.effectFrameById(id,elapsed)):null;
 const snapshots=[];
 for(const view of views){
  const index=manual??M.frame(view.key,action,elapsed),body=view.variant.actions[action][index],ctx=view.ctx;backdrop(ctx);
  const fxBefore=['barrier_circle','layered_rings','guardian_dome','orbital_focus'].includes(id);let effectReady=true;
  if(fxBefore)effectReady=drawEffect(ctx,effectFrame,view.variant.displayScale);
  const ready=A.draw(ctx,view.key,X,FOOT,HEIGHT*ZOOM,action,index);
  if(!fxBefore)effectReady=drawEffect(ctx,effectFrame,view.variant.displayScale);
  const snap={variant:view.key,tiers:view.variant.tiers,action,frame:index,frameCount:view.variant.actions[action].length,texture:body.texture,sourceFrame:body.frame,sourceRect:body.sourceRect,rect:body.rect,origin:body.origin,bodyPivot:[192,360],foot:[X,FOOT],sourceFacing:'right',displayScale:view.variant.displayScale,worldBodyHeight:HEIGHT,presentationZoom:ZOOM,effect:id,effectFrame:effectFrame?.effectIndex??null,effectTexture:effectFrame?.texture??null,effectPivot:[128,232],effectOrigin:effectFrame?.origin??null,effectFrameMs:40,ready,effectReady,elapsed:Math.round(elapsed),paused};
  view.canvas.dataset.previewState=JSON.stringify(snap);view.article.dataset.action=action;view.article.dataset.frame=String(index);view.article.dataset.effectFrame=String(snap.effectFrame??'');view.article.dataset.ready=String(ready&&effectReady);
  view.detail.textContent=(labels[action]||action)+' '+(index+1)+' / '+snap.frameCount+' · '+bodyDuration+'ms\n'+(id?(clip.label+' '+(effectFrame?(effectFrame.effectIndex+1)+' / 16':'재생 종료')):'VFX 없음');snapshots.push(snap);
 }
 const first=snapshots[0];$('frame').value=first.frame;$('frame-count').textContent=(first.frame+1)+' / '+first.frameCount;$('fx-frame').disabled=!clip;$('fx-frame').value=first.effectFrame??15;$('fx-count').textContent=clip?(first.effectFrame===null?'종료':(first.effectFrame+1)+' / 16'):'—';
 const allReady=snapshots.every(snap=>snap.ready&&snap.effectReady);$('bands').dataset.previewState=JSON.stringify(snapshots);$('bands').dataset.ready=String(allReady);$('status').textContent=failed.size?'이미지 로드 실패: '+[...failed].join(','):(allReady?'원본 준비 완료':'아틀라스 준비 중')+' · '+(paused?'일시정지':'재생 중')+' · '+(labels[action]||action)+' · 오른쪽 전방 / 동일 발 피벗 / 3외형 공통 배율 0.7446';$('status').classList.toggle('error',failed.size>0);requestAnimationFrame(paint);
}
requestAnimationFrame(paint);
})(globalThis);
