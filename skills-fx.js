/* Bounded, code-drawn effects: no image allocation or random particles per frame. */
(function(root){
const clamp=v=>Math.max(0,Math.min(1,v));
function ring(ctx,x,y,r,color,alpha=1){ctx.strokeStyle=color;ctx.globalAlpha=alpha;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y,r,r*.4,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;}
function cross(ctx,x,y,size,color){ctx.fillStyle=color;ctx.fillRect(x-size/2,y-size*1.5,size,size*3);ctx.fillRect(x-size*1.5,y-size/2,size*3,size);}
function star(ctx,x,y,r,color){ctx.fillStyle=color;ctx.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,rr=i%2?r*.32:r;const px=x+Math.cos(a)*rr,py=y+Math.sin(a)*rr;if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);}ctx.closePath();ctx.fill();}
function motes(ctx,x,y,r,n,t,color){ctx.fillStyle=color;for(let i=0;i<n;i++){const a=i*2.4,radius=r*(.25+t*.75);ctx.globalAlpha=1-t;ctx.fillRect(x+Math.cos(a)*radius,y+Math.sin(a)*radius*.7,3+i%2,3+i%2);}ctx.globalAlpha=1;}
function slash(ctx,x,y,r,n,t,color){ctx.strokeStyle=color;for(let i=0;i<n;i++){ctx.lineWidth=i===0?5:2;ctx.globalAlpha=Math.max(0,Math.sin(t*Math.PI)-i*.08);ctx.beginPath();ctx.ellipse(x+(i%2?10:-10),y,r+i*7,r*.65+i*5,(i%2?1:-1)*.6,-2+t+i*.35,1.3+t+i*.35);ctx.stroke();}ctx.globalAlpha=1;}
function arrow(ctx,sx,sy,x,y,t,color,offset=0){const a=clamp(t),px=sx+(x-sx)*a,py=sy+(y-sy)*a+offset*Math.sin(a*Math.PI);ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(px-19,py+3);ctx.lineTo(px+7,py-2);ctx.stroke();ctx.fillStyle='#f2eedb';ctx.beginPath();ctx.moveTo(px+12,py-3);ctx.lineTo(px+2,py-7);ctx.lineTo(px+3,py+3);ctx.fill();}
function draw(ctx,event,p,positions,active,target=[535,240]){if(!event||p<.12||p>.93)return;const charge=clamp((p-.12)/.36),t=clamp((p-.48)/.45);
 for(const attack of event.attacks){const sk=attack.skill;if(!sk||sk.kind==='saint'||sk.kind==='fallen')continue;const i=active.findIndex(h=>h.id===attack.id);if(i<0)continue;const [sx,sy]=positions[i],x=target[0],y=target[1],rank=sk.rank,r=20+rank*19,color=sk.color,impact=p>=.48;
 ctx.save();
 if(p<.53){ctx.font=(rank===4?'bold 13px':'11px')+' Malgun Gothic';ctx.textAlign='left';ctx.strokeStyle='#152129';ctx.lineWidth=4;ctx.fillStyle=color;const label=(rank===4?'✦ ':'')+sk.name;ctx.strokeText(label,35,100+i*20);ctx.fillText(label,35,100+i*20);}
 if(rank>=3&&p<.46){ring(ctx,sx,sy+5,20+charge*12,color,.5);for(let j=0;j<rank+2;j++)star(ctx,sx+Math.cos(j*6/(rank+2)+charge)*28,sy-12+Math.sin(j*6/(rank+2)+charge)*9,3,color);}
 switch(sk.kind){
 case 'slash':if(impact){slash(ctx,x,y,r,rank===1?1:rank*2-1,t,color);if(rank>=3)motes(ctx,x,y,r,rank*5,t,color);}break;
 case 'fire':
  if(rank<3&&p<.5){const px=sx+(x-sx)*charge,py=sy-65+(y-sy+65)*charge;ctx.fillStyle='#db6c50';ctx.fillRect(px-6*rank,py-7*rank,12*rank,14*rank);ctx.fillStyle='#ffe4a4';ctx.fillRect(px-3*rank,py-4*rank,6*rank,8*rank);}
  if(impact){if(rank>=3)for(let j=0;j<(rank===4?5:3);j++){const fall=clamp(t*2-j*.13),mx=x+(j-2)*24,my=65+fall*185;ctx.strokeStyle='#d46d57';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(mx-18,my-35);ctx.lineTo(mx,my);ctx.stroke();star(ctx,mx,my,8,'#ffdf95');}ring(ctx,x,y+28,Math.max(8,r*t),color,1-t);motes(ctx,x,y,r,rank*6,t,'#ffbf7b');}break;
 case 'arrow':case 'arcane':case 'assassin':
  if(p<.65)for(let j=0;j<sk.hits;j++){if(sk.kind==='arrow'&&rank===4){if(p>=.34)arrow(ctx,x-90+j*31,90,x+(j-2)*13,y,clamp((p-.34)/.14-j*.025),color);}else{const launch=sk.kind==='arrow'?.34:.15;if(p>=launch)arrow(ctx,sx,sy-65,x,y,clamp((p-launch)/(.48-launch)-j*.025),color,(j-(sk.hits-1)/2)*15);}}
  if(impact){if(sk.kind==='arcane'){star(ctx,x,y,Math.max(8,r*(1-t)),color);if(rank>=3)ring(ctx,x,y+25,r*t,color,1-t);}else if(sk.kind==='assassin'){slash(ctx,x,y,r*.8,rank,t,color);if(rank===4){ctx.fillStyle='#1d153977';ctx.beginPath();ctx.ellipse(x,y,r*(1-t),r*.7,0,0,6.29);ctx.fill();}}motes(ctx,x,y,r,rank*4,t,color);}break;
 case 'heal':case 'sanctuary':
  if(impact){const ids=sk.heals.map(h=>h.id);const targets=rank>=3||sk.kind==='sanctuary'?positions:ids.length?ids.map(id=>positions[active.findIndex(h=>h.id===id)]).filter(Boolean):[[sx,sy]];targets.forEach(([hx,hy],j)=>{ring(ctx,hx,hy+6,(12+rank*8)*(1-t*.35),color,1-t);cross(ctx,hx,hy-64-t*35,rank===1?3:4,color);if(rank>=3)motes(ctx,hx,hy-48,30,rank*3,t,color);});if(rank===4){ctx.globalAlpha=(1-t)*.12;ctx.fillStyle=color;ctx.fillRect(150,155,250,170);ctx.globalAlpha=1;ring(ctx,280,300,125,color,1-t);}if(sk.kind==='sanctuary'){star(ctx,x,y,r*(1-t),color);motes(ctx,x,y,r,rank*3,t,color);}}
  break;
 case 'rune':
  if(impact){ring(ctx,x,y+25,r,color,1-t);slash(ctx,x,y,r,rank+1,t,color);if(rank>=2)for(let j=0;j<rank*3;j++)star(ctx,x+Math.cos(j*6.29/(rank*3)+t)*r,y+Math.sin(j*6.29/(rank*3)+t)*r*.6,4,color);if(rank===4){ctx.strokeStyle='#e3fbff';ctx.lineWidth=9;ctx.globalAlpha=1-t;ctx.beginPath();ctx.moveTo(x-95,y-100);ctx.lineTo(x+80,y+75);ctx.stroke();}}break;
 case 'holy':
  if(impact){const w=10+rank*9;ctx.globalAlpha=(1-t)*.5;ctx.fillStyle=color;ctx.fillRect(x-w/2,y-50-rank*22,w,90+rank*22);ctx.globalAlpha=1;cross(ctx,x,y-18,5+rank*2,'#fff6cc');ring(ctx,x,y+27,r*t,color,1-t);positions.forEach(([hx,hy])=>ring(ctx,hx,hy+5,18+rank*5,color,(1-t)*.6));if(rank===4)motes(ctx,x,y,r,18,t,color);}break;
 case 'shadow':
  if(impact){slash(ctx,x,y,r,rank+1,t,color);if(rank>=2)for(let j=0;j<rank;j++){ctx.globalAlpha=(1-t)*.4;ctx.fillStyle='#7661a7';ctx.fillRect(x-80+j*36,y-45,12,45);ctx.fillRect(x-77+j*36,y-56,8,10);}ctx.globalAlpha=1;if(rank===4){ring(ctx,x,y+27,90,color,1-t);motes(ctx,x,y,90,20,t,color);}}break;
 case 'rage':
  if(impact){slash(ctx,x,y,r,sk.hits,t,color);if(rank>=2){ctx.fillStyle='#d95b57';ctx.globalAlpha=(1-t)*.6;for(let j=0;j<rank*4;j++)ctx.fillRect(x-r+j*12,y+30-Math.sin(j*2.1)*14,14,3);ctx.globalAlpha=1;}if(rank===4){ring(ctx,x,y+27,r*t,color,1-t);motes(ctx,x,y,110,24,t,color);}}break;
 }
 if(impact){for(const heal of sk.heals){const j=active.findIndex(h=>h.id===heal.id);if(j>=0){ctx.fillStyle='#b9e9b0';ctx.textAlign='center';ctx.font='bold 12px Segoe UI';ctx.fillText('+'+heal.amount.toLocaleString('ko-KR'),positions[j][0],positions[j][1]-96-t*22);}}}
 ctx.restore();
 }
}
root.SkillFX={draw};
})(globalThis);
