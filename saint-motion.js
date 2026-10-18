(function(root){
const assets={},base='assets/saints/';
for(const job of ['saint','fallen']){const data=assets[job]={poses:[],skills:[]};for(const category of ['poses','skills']){if(job==='fallen'&&category==='poses')continue;SaintAssets[job][category].forEach((entry,i)=>{const img=new Image();img.onload=()=>data[category][i]=img;img.src=base+entry.file;});}}
function has(job){return job==='saint'||job==='fallen';}
function ready(job){return assets[job]?.poses.filter(Boolean).length===7;}
function pose(job,p,attack,skill,hurt){if(hurt)return job==='saint'?4:5;if(!attack||p<.08)return 0;if(p<.28)return 1;if(skill){const cast=job==='fallen'?[2,3,4,3,4,4][skill.fx]:[2,3,5,3,3,3][skill.fx];return p<.48?3:p<.7?cast:p<.87?1:0;}return p<.38?1:p<.7?2:p<.87?1:0;}
// All poses use the idle pixel scale and a stable foot anchor, rather than stretching each cell.
function draw(ctx,job,x,y,size,index=0,bob=0,p=0,skill=null){const img=assets[job]?.poses[index];if(!img)return;const b=SaintAssets[job].poses[index].bounds||[0,0,img.width,img.height],idle=SaintAssets[job].poses[0].bounds,scale=size/(idle?idle[3]-idle[1]:img.height),w=(b[2]-b[0])*scale,h=(b[3]-b[1])*scale;ctx.save();ctx.imageSmoothingEnabled=false;const cast=skill&&p>=.28&&p<.72,lift=cast?Math.sin((p-.28)/.44*Math.PI)*(job==='fallen'&&skill.fx>=2?5:1):0;ctx.translate(Math.round(x),Math.round(y+6+bob-lift));if(index!==6&&p>.28&&p<.68)ctx.rotate(Math.sin((p-.28)/.4*Math.PI)*(skill?-.025:.025));// Keep the original pose sprite visible throughout the release.
ctx.drawImage(img,b[0],b[1],b[2]-b[0],b[3]-b[1],-w/2,-h,w,h);ctx.restore();}
function ring(ctx,x,y,r,color,alpha){ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y+4,r,r*.3,0,0,Math.PI*2);ctx.stroke();ctx.restore();}
function cross(ctx,x,y,r,color){ctx.fillStyle=color;ctx.fillRect(x-2,y-r,4,r*2);ctx.fillRect(x-r*.7,y-r*.45,r*1.4,4);}
function column(ctx,x,y,r,t,color){ctx.save();ctx.globalAlpha=Math.sin(t*Math.PI)*.7;ctx.fillStyle=color;ctx.fillRect(x-r*.15,y-r*2,r*.3,r*2);cross(ctx,x,y-r,r*.35,'#fff5df');ring(ctx,x,y,r,color,1);ctx.restore();}
function effects(ctx,event,p,positions,active,target,enemyPositions=[]){if(!event||p<.15||p>.93)return;for(const attack of event.attacks){if(!has(attack.job))continue;const i=active.findIndex(h=>h.id===attack.id);if(i<0)continue;const [sx,sy]=positions[i],job=attack.job,color=job==='saint'?'#ffe9a1':'#ff388d',sk=attack.skill;ctx.save();ctx.imageSmoothingEnabled=false;
if(!sk){const t=(p-.28)/.20;if(t>0&&t<1){const x=sx+(target[0]-sx)*t,y=sy-72+(target[1]-sy+72)*t;ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-12,y);ctx.lineTo(x+4,y);ctx.stroke();cross(ctx,x,y,5,color);}ctx.restore();continue;}
const t=Math.max(0,Math.min(1,(p-.48)/.45)),alpha=Math.sin(t*Math.PI),radius=24+sk.rank*13;
ring(ctx,sx,sy,18+sk.rank*5,color,p<.48?(p-.15)*2:alpha*.8);
if(p>=.48){
// Sample only the upper VFX region of the reference panel. Its caster never replaces
// the animated sprite or appears a second time at the enemy position.
const art=assets[job].skills[sk.fx];if(art&&sk.fx>0){const fraction=job==='saint'?[0,.35,.35,.3,.3,.25][sk.fx]:[0,.3,.25,.35,.25,.25][sk.fx],sourceH=Math.floor(art.height*fraction),width=60+sk.rank*28,height=sourceH*width/art.width;ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=alpha*.75;ctx.drawImage(art,0,0,art.width,sourceH,sx-width/2,sy-118-height,width,height);ctx.restore();}
const heals=sk.heals||[],shields=sk.shields||[];const allyIds=[...new Set([...heals,...shields].map(v=>v.id))],allies=allyIds.map(id=>positions[active.findIndex(h=>h.id===id)]).filter(Boolean);
if(sk.healing||sk.shield||sk.revive){for(const [x,y]of allies.length?allies:[[sx,sy]]){ring(ctx,x,y,radius,color,alpha*.8);if(sk.fx===1||sk.revive)column(ctx,x,y,radius,t,color);else{ctx.save();ctx.globalAlpha=alpha*.6;ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y-45,32+sk.rank*4,Math.PI,Math.PI*2);ctx.stroke();cross(ctx,x,y-88-t*10,10,color);ctx.restore();}}}
const pack=event.enemy.enemies||[],hits=(attack.impacts||[]).filter(hit=>hit.damage>0),targets=sk.aoe?hits.map(hit=>{const i=Math.max(0,pack.findIndex(e=>e.key===hit.id)),q=enemyPositions[i];return q?[q[0],q[1]-37]:target;}):sk.damage>0?[target]:[];
for(const [x,y]of targets){ctx.save();ctx.globalAlpha=alpha;const fx=sk.fx;
if(job==='saint'){if(fx>=4){column(ctx,x,y+25,radius*1.5,t,color);ctx.strokeStyle=color;ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y-40,radius,Math.PI,Math.PI*2);ctx.stroke();}else column(ctx,x,y+20,radius,t,color);}
else if(fx===0){ctx.strokeStyle=color;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(sx,sy-65);ctx.quadraticCurveTo((sx+x)/2,sy-105,x,y);ctx.stroke();ring(ctx,x,y+30,radius*.7,color,alpha);}
else if(fx===2){ctx.fillStyle='#641e4d';for(const direction of [-1,1]){ctx.beginPath();ctx.moveTo(sx,sy-45);ctx.lineTo(sx+direction*(35+sk.rank*13),sy-105);ctx.lineTo(sx+direction*22,sy-25);ctx.fill();}ring(ctx,x,y+25,radius,color,alpha);}
else if(fx===3){cross(ctx,x,y-10,radius*.7,color);ring(ctx,x,y+25,radius,color,alpha);}
else if(fx===4){for(let n=0;n<3;n++)ring(ctx,x,y+20-n*22,radius*.8,color,alpha);}
else{for(let n=0;n<7;n++){const a=n*Math.PI*2/7+t*.5;ctx.strokeStyle=color;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*radius*1.8,y+Math.sin(a)*radius*1.2);ctx.lineTo(x,y);ctx.stroke();}cross(ctx,x,y,radius,color);}
if(sk.rank>=3){ctx.fillStyle=color;for(let n=0;n<sk.rank*4;n++){const a=n*2.4;ctx.fillRect(x+Math.cos(a)*radius*t,y+Math.sin(a)*radius*t*.65,2,2);}}ctx.restore();}
for(const heal of heals){const j=active.findIndex(h=>h.id===heal.id);if(j>=0){ctx.globalAlpha=alpha;ctx.fillStyle=heal.revived?'#e9c7ff':'#b9f5cf';ctx.font='bold 13px Segoe UI';ctx.textAlign='center';ctx.fillText((heal.revived?'부활 ':'+')+heal.amount,positions[j][0],positions[j][1]-120-t*12);}}
}if(p<.48){ctx.globalAlpha=1;ctx.fillStyle=color;ctx.font='bold 12px Malgun Gothic';ctx.textAlign='left';ctx.fillText(sk.name,35,100+i*20);}ctx.restore();}}
function enemyPoint(i){const p=[[530,272],[630,255],[705,286],[505,218],[665,209]][Math.max(0,i)];return [p[0],p[1]-37];}
root.SaintArt={has,ready,pose,draw,effects};
})(globalThis);
