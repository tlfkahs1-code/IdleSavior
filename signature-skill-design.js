/* Deterministic native Graphics art. Points are local foot coordinates, never combat state. */
(function(root){
'use strict';
const profiles={
 breath:Object.freeze({id:'dragon-breath',color:0xffae59,label:'홍염의 숨결',cutin:false}),
 dragon:Object.freeze({id:'dragon-ultimate',color:0xffcf80,label:'홍염천룡참',cutin:true}),
 altar:Object.freeze({id:'fallen-sanctuary',color:0xff5577,label:'영원의 제단',cutin:false}),
 judgment:Object.freeze({id:'fallen-sanctuary',color:0xff5577,label:'흑화한 천벌',cutin:true}),
 scripture:Object.freeze({id:'priest-scripture',color:0xffe5a3,label:'천상의 성서',cutin:true})
};
function profile(attack){
 if(!attack?.skill)return null;
 const name=attack.skill.name;
 if(attack.job==='grandmaster'){
  if(name==='홍염의 숨결')return profiles.breath;
  if(name==='홍염천룡참'||name==='궁극기 · 홍염천룡참'||name==='궁극기·홍염천룡참')return profiles.dragon;
 }
 if(attack.job==='fallen'){
  if(name==='영원의 제단')return profiles.altar;
  if(name==='흑화한 천벌')return profiles.judgment;
 }
 if(attack.job==='high_priest'&&(name==='천상의 성서'||attack.skill.animation==='ultimate_fx'))return profiles.scripture;
 return null;
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=v=>{const p=clamp(v,0,1);return p*p*(3-2*p);};
function point(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?{x:clamp(p.x,-4096,4096),y:clamp(p.y,-4096,4096)}:null;}
function points(value){return Array.isArray(value)?value.slice(0,6).map(point).filter(Boolean):[];}
function average(list){return {x:list.reduce((n,p)=>n+p.x,0)/list.length,y:list.reduce((n,p)=>n+p.y,0)/list.length};}
function extent(list,center,s){return {w:clamp(Math.max(...list.map(p=>Math.abs(p.x-center.x)))*2+92*s,92*s,510*s),h:clamp(Math.max(...list.map(p=>Math.abs(p.y-center.y)))*2+30*s,30*s,112*s)};}
function envelope(t,phase,animated){
 if(!animated)return 1;
 const build=phase==='cast'?ease(t/.20):.70+.30*ease(t/.10);
 return build*(1-ease((t-.76)/.24));
}
function line(g,color,alpha,width){g.lineStyle(width,color,clamp(alpha,0,1));}
function fill(g,color,alpha){g.fillStyle(color,clamp(alpha,0,1));}
function star(g,x,y,size,color,alpha){line(g,color,alpha,1.2);g.lineBetween(x-size,y,x+size,y);g.lineBetween(x,y-size*1.5,x,y+size*1.5);}
function rune(g,x,y,size,color,alpha){fill(g,color,alpha);g.fillTriangle(x,y-size,x+size*.68,y,x,y+size);g.fillTriangle(x,y-size,x-size*.68,y,x,y+size);}
function ribbon(g,color,alpha,width,steps,sample){
 line(g,color,alpha,width);g.beginPath();
 for(let i=0;i<=steps;i++){const q=sample(i/steps);if(i===0)g.moveTo(q.x,q.y);else g.lineTo(q.x,q.y);}
 g.strokePath();
}
function charge(g,p,source,emitter,focusPoint,s,t,a,animated){
 const dragon=p.id.startsWith('dragon'),breath=p.id==='dragon-breath',red=p.id==='fallen-sanctuary';
 const focus=breath?emitter:focusPoint||{x:source.x,y:source.y-43*s},radius=(breath?11:18)*s;
 line(g,p.color,.34*a,1.3*s);g.strokeEllipse(source.x,source.y-2*s,(dragon?62:76)*s,20*s);
 line(g,p.color,.68*a,1.4*s);g.strokeCircle(focus.x,focus.y,radius*(.85+.15*ease(t/.35)));
 fill(g,dragon?0xffedbc:red?0xff9bac:0xfff4ce,.20*a);g.fillCircle(focus.x,focus.y,radius*.56);
 if(!animated){star(g,focus.x,focus.y,5*s,0xffeed6,.6*a);return;}
 // Orbiting motes close to the casting hand/mouth; no target-side judgment before impact.
 for(let i=0;i<5;i++){
  const angle=i*Math.PI*2/5+t*(red?-2:2),distance=radius*(1.55-.45*ease(t/.50));
  fill(g,p.color,(.32+.1*Math.sin(t*7+i))*a);g.fillCircle(focus.x+Math.cos(angle)*distance,focus.y+Math.sin(angle)*distance,1.4*s);
 }
 if(!dragon){line(g,0xffedc2,.35*a,1*s);g.strokeEllipse(source.x,source.y-2*s,104*s,28*s);}
}
function flame(g,p,source,emitter,targets,s,t,a,animated){
 if(!targets.length)return;
 const center=average(targets),end={x:center.x,y:center.y-34*s},dx=end.x-emitter.x,dy=end.y-emitter.y,distance=Math.hypot(dx,dy);
 if(distance<1*s){line(g,p.color,.7*a,2*s);g.strokeCircle(end.x,end.y,16*s);return;}
 const ux=dx/distance,uy=dy/distance,handedness=ux<0?-1:1,nx=-uy*handedness,ny=ux*handedness;
 const spread=clamp(Math.max(...targets.map(q=>Math.abs((q.x-center.x)*nx+(q.y-center.y)*ny)))+22*s,24*s,75*s);
 const layers=animated?3:2,segments=animated?4:2;
 const colors=[0xe85526,0xffa736,0xffeab2];
 for(let layer=0;layer<layers;layer++){
  const factor=1-layer*.29;
  fill(g,colors[layer],[.13,.25,.50][layer]*a);
  for(let i=0;i<segments;i++){
   const start=i/segments,finish=(i+1)/segments;
   const width=u=>{const wave=animated?Math.sin(u*9-t*9+layer)*2.1*s*u:0;return (3*s+spread*Math.pow(u,.76)+wave)*factor;};
   const w0=width(start),w1=width(finish),x0=emitter.x+dx*start,y0=emitter.y+dy*start,x1=emitter.x+dx*finish,y1=emitter.y+dy*finish;
   g.fillTriangle(x0+nx*w0,y0+ny*w0,x0-nx*w0,y0-ny*w0,x1+nx*w1,y1+ny*w1);
   g.fillTriangle(x0-nx*w0,y0-ny*w0,x1-nx*w1,y1-ny*w1,x1+nx*w1,y1+ny*w1);
  }
 }
 if(animated){
  for(let j=0;j<2;j++)ribbon(g,j?0xffe6a3:0xff913a,(j?.78:.6)*a,(j?2:3)*s,7,u=>{
   const wobble=Math.sin(u*10-t*11+j*2)*spread*.23*u;
   return {x:emitter.x+dx*u+nx*wobble,y:emitter.y+dy*u+ny*wobble};
  });
  for(let i=0;i<7;i++){
   const u=(t*1.3+i/7)%1,side=Math.sin(i*2.4+t*4)*spread*u*.72;
   fill(g,i%2?0xffd78b:0xff8242,.65*a);g.fillCircle(emitter.x+dx*u+nx*side,emitter.y+dy*u+ny*side,clamp((1.8-u*.8)*s,.5,5));
  }
 }
 for(const q of targets){
  line(g,p.color,.32*a,1.6*s);g.strokeEllipse(q.x,q.y-2*s,44*s,15*s);
 }
}
function celestialSlash(g,source,focusPoint,targets,s,t,a,animated){
 if(!targets.length)return;
 const from=focusPoint||{x:source.x,y:source.y-43*s},sweep=animated?ease(t/.48):.5;
 for(const [index,q] of targets.entries()){
  const dx=q.x-from.x,dy=q.y-34*s-from.y,distance=Math.hypot(dx,dy),ux=distance>1?dx/distance:1,uy=distance>1?dy/distance:0,direction=dx<0?-1:1;
  const center={x:q.x+direction*(sweep-.5)*12*s,y:q.y-34*s+(sweep-.5)*5*s};
  // The lance trail ends at this victim. It never becomes a second mouth-to-enemy beam.
  line(g,0xffac63,.34*a*(1-t*.45),(animated?2.2:1.2)*s);
  const trail=clamp(distance*.25,12*s,70*s);
  g.lineBetween(center.x-ux*trail,center.y-uy*trail,center.x-ux*5*s,center.y-uy*5*s);
  const curve=u=>{
   const v=1-u;
   return {x:center.x+direction*(v*v*-33+2*v*u*66+u*u*33)*s,y:center.y+(v*v*-45+2*v*u*-20+u*u*36)*s};
  };
  if(animated)ribbon(g,0xed5c29,.35*a,7*s,9,curve);
  ribbon(g,0xffcd81,.90*a,(animated?3.7:2)*s,animated?9:5,curve);
  if(animated)ribbon(g,0xfff6d8,.94*a,1.3*s,9,curve);
  // A tapered white tip gives the crescent a blade edge rather than a circular halo.
  const end=curve(1),tipX=-direction*.51,tipY=.86;
  fill(g,0xfff3ce,.88*a);g.fillTriangle(end.x+tipX*11*s,end.y+tipY*11*s,end.x-tipY*3*s,end.y+tipX*3*s,end.x+tipY*3*s,end.y-tipX*3*s);
  line(g,0xffb35e,.24*a,1*s);g.strokeEllipse(q.x,q.y-2*s,43*s,13*s);
  if(!animated)continue;
  rune(g,q.x,q.y-47*s,4*s,0xffe3a3,.61*a);
  for(let i=0;i<2;i++){
   const drift=ease(t)*24*s,angle=(index*1.1+i*2.3);
   fill(g,i?0xffd28b:0xff934e,.60*a);g.fillCircle(q.x+direction*(Math.cos(angle)*18*s+drift),q.y-29*s-Math.sin(angle)*17*s-drift*.55,(i?1.2:1.8)*s);
  }
 }
}
function roseRecovery(g,allies,s,t,a,animated){
 for(const [i,q] of allies.entries()){
  line(g,0xffb2c4,.66*a,1.1*s);g.strokeEllipse(q.x,q.y-1*s,36*s,12*s);
  const h=(animated?54+ease(t/.4)*12:58)*s;
  fill(g,0xff9bb6,.10*a);g.fillRect(q.x-6*s,q.y-h,12*s,h);
  if(!animated){line(g,0xffd5de,.74*a,1*s);g.strokeCircle(q.x,q.y-34*s,3.5*s);continue;}
  fill(g,0xffe3e8,.15*a);g.fillRect(q.x-1.8*s,q.y-h,3.6*s,h);
  rune(g,q.x,q.y-38*s-ease(t)*8*s,4*s,0xffdfdf,.82*a);
  star(g,q.x+Math.sin(i*1.9+t*2)*7*s,q.y-h+5*s,2.5*s,0xfff1e7,.66*a);
 }
}
function sanctuary(g,targets,allies,s,t,a,animated){
 // These are the server-confirmed heal/revive recipients, independent of enemy targets.
 roseRecovery(g,allies,s,t,a,animated);
 if(!targets.length)return;
 const center=average(targets),size=extent(targets,center,s),grow=.86+.14*ease(t/.14),w=size.w*grow,h=size.h*grow;
 // Elliptical runes follow the ground plane; ribbons rise through, rather than obscure, the actors.
 line(g,0x741f49,.36*a,6*s);g.strokeEllipse(center.x,center.y,w,h);
 line(g,0xff5c78,.84*a,1.4*s);g.strokeEllipse(center.x,center.y,w*.95,h*.95);
 line(g,0xffb2ba,.5*a,.9*s);g.strokeEllipse(center.x,center.y,w*.75,h*.75);
 const count=animated?8:4;
 for(let i=0;i<count;i++){
  const angle=i*Math.PI*2/count+(animated?t*.4:0),x=center.x+Math.cos(angle)*w*.46,y=center.y+Math.sin(angle)*h*.46;
  rune(g,x,y,3.8*s,0xff718a,.68*a);
 }
 if(!animated)return;
 for(let j=0;j<2;j++)ribbon(g,j?0xff93a6:0xee405e,(j?.65:.46)*a,(j?1.2:2.4)*s,12,u=>{
  const angle=u*Math.PI*2+j*Math.PI+t*.7;
  return {x:center.x+Math.cos(angle)*w*(.33+.10*u),y:center.y+Math.sin(angle)*h*.36-u*75*s};
 });
 for(let i=0;i<8;i++){
  const u=(t*.75+i/8)%1,x=center.x+Math.sin(i*2.1+t*.9)*w*.40+Math.sin(u*6+i)*6*s,y=center.y-u*94*s;
  fill(g,i%3?0xf45377:0xffc1c8,(.5+.15*Math.sin(i+t*5))*a);g.fillTriangle(x-2.7*s,y,x+2.7*s,y-2*s,x+1.4*s,y+5*s);
 }
 for(const q of targets){line(g,0xff90a3,.27*a,1*s);g.strokeEllipse(q.x,q.y-1*s,35*s,11*s);}
}
function scripture(g,allies,targets,s,t,a,animated){
 const affected=[];
 for(const q of [...allies,...targets])if(!affected.some(p=>p.x===q.x&&p.y===q.y))affected.push(q);
 if(!affected.length)return;
 const center=average(affected),size=extent(affected,center,s);
 line(g,0xe4b870,.32*a,3*s);g.strokeEllipse(center.x,center.y,size.w,size.h);
 line(g,0xffedb0,.7*a,1*s);g.strokeEllipse(center.x,center.y,size.w*.87,size.h*.87);
 for(const q of affected){
  line(g,0xffe7a0,.72*a,1.2*s);g.strokeEllipse(q.x,q.y-1*s,42*s,13*s);
  // Two translucent bands make a soft narrow pillar, keeping faces and health bars visible.
  const h=animated?(82+7*Math.sin(t*4+q.x*.01))*s:75*s;
  fill(g,0xffd582,(animated?.06:.09)*a);g.fillRect(q.x-9*s,q.y-h,18*s,h);
  if(animated){
   fill(g,0xfff2c7,.14*a);g.fillRect(q.x-2.4*s,q.y-h,4.8*s,h);
   star(g,q.x,q.y-h+8*s,3.8*s,0xfff9db,.72*a);
  }
 }
 if(!animated)return;
 for(let i=0;i<6;i++){
  const angle=i*Math.PI/3+t*.24,x=center.x+Math.cos(angle)*size.w*.41,y=center.y+Math.sin(angle)*size.h*.41;
  rune(g,x,y,4*s,0xffecb9,.73*a);
 }
 for(let j=0;j<2;j++)ribbon(g,j?0xfff6d7:0xffd77b,(j?.42:.25)*a,1*s,12,u=>{
  const angle=u*Math.PI*2+j*Math.PI+t*.45;
  return {x:center.x+Math.cos(angle)*size.w*.40,y:center.y+Math.sin(angle)*size.h*.39-u*42*s};
 });
}
function paint(g,p,phase,geometry,t=0,animated=true){
 g.clear();
 if(!p||!['dragon-breath','dragon-ultimate','fallen-sanctuary','priest-scripture'].includes(p.id)||!['cast','impact'].includes(phase))return;
 const source=point(geometry?.source);if(!source)return;
 const targets=points(geometry?.targets),allies=points(geometry?.allies),s=Number.isFinite(geometry?.scale)?clamp(geometry.scale,.35,2.5):1;
 t=Number.isFinite(t)?clamp(t,0,1):0;animated=!!animated;
 const a=envelope(t,phase,animated);if(a<=.001)return;
 const direction=targets.length&&average(targets).x<source.x?-1:1;
 const emitter=point(geometry?.emitter)||{x:source.x+direction*40*s,y:source.y-42*s};
 const focusPoint=point(geometry?.focus);
 if(phase==='cast'){charge(g,p,source,emitter,focusPoint,s,t,a,animated);return;}
 if(p.id==='dragon-breath')flame(g,p,source,emitter,targets,s,t,a,animated);
 else if(p.id==='dragon-ultimate')celestialSlash(g,source,focusPoint,targets,s,t,a,animated);
 else if(p.id==='fallen-sanctuary')sanctuary(g,targets,allies,s,t,a,animated);
 else scripture(g,allies,targets,s,t,a,animated);
}
const api={profile,paint};root.SignatureSkillDesign=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
