(function(root){
const assets={},base='assets/saints/';
for(const job of ['saint','fallen']){const data=assets[job]={poses:[],skills:[],loaded:0};for(const category of ['poses','skills'])SaintAssets[job][category].forEach((entry,i)=>{const img=new Image();img.onload=()=>{data[category][i]=img;data.loaded++;};img.src=base+entry.file;});}
function has(job){return job==='saint'||job==='fallen';}
function ready(job){return assets[job]?.poses.filter(Boolean).length===7;}
function pose(job,p,attack,skill,hurt){if(hurt)return job==='saint'?4:5;if(!attack)return 0;if(p<.18)return 1;if(skill)return p<.43?3:p<.7?(job==='fallen'&&skill.fx>=2?4:3):0;return p<.32?1:p<.68?2:0;}
function draw(ctx,job,x,y,size,index=0,bob=0){const img=assets[job]?.poses[index];if(!img)return;if(index===6)size*=.45;const ratio=img.width/img.height,w=Math.min(170,size*ratio);ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(img,x-w/2,y-size+6+bob,w,size);ctx.restore();}
function stamp(ctx,img,x,y,width,alpha){if(!img)return;const height=width*img.height/img.width;ctx.globalAlpha=alpha;ctx.globalCompositeOperation='screen';ctx.drawImage(img,x-width/2,y-height,width,height);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;}
function effects(ctx,event,p,positions,active,target){if(!event||p<.13||p>.94)return;for(const attack of event.attacks){if(!has(attack.job))continue;const sk=attack.skill,i=active.findIndex(h=>h.id===attack.id);if(i<0)continue;const [sx,sy]=positions[i],job=attack.job,color=job==='saint'?'#fff2c3':'#ff65b6';ctx.save();
if(!sk){if(p>.25&&p<.58){const t=(p-.25)/.33;ctx.strokeStyle=color;ctx.lineWidth=3;ctx.globalAlpha=Math.sin(t*Math.PI);ctx.beginPath();ctx.moveTo(sx,sy-58);ctx.lineTo(sx+(target[0]-sx)*Math.min(1,t*1.6),sy-58+(target[1]-sy+58)*Math.min(1,t*1.6));ctx.stroke();if(p>.43)stamp(ctx,assets[job].skills[0],target[0],target[1]+28,65,Math.sin(t*Math.PI));}ctx.restore();continue;}
const t=Math.max(0,Math.min(1,(p-.38)/.54)),alpha=Math.sin(t*Math.PI),r=22+sk.rank*12;ctx.strokeStyle=color;ctx.lineWidth=2;ctx.globalAlpha=.6*Math.sin(Math.min(1,(p-.13)/.75)*Math.PI);ctx.beginPath();ctx.ellipse(sx,sy+4,r,r*.32,0,0,Math.PI*2);ctx.stroke();
if(p>=.38){const img=assets[job].skills[sk.fx];const healing=sk.healing>0||sk.shield>0||sk.revive;const targets=healing&&(sk.team||sk.revive)?positions.slice(0,active.length):healing?[[sx,sy]]:[target];for(const [x,y]of targets)stamp(ctx,img,x,y+15,sk.level===1?68:90+sk.rank*22,alpha*.9);
if(sk.aoe||sk.curse||sk.drain)stamp(ctx,img,target[0],target[1]+50,110+sk.rank*31,alpha);
if(sk.level>=60){ctx.strokeStyle=color;ctx.globalAlpha=alpha*.8;for(let n=0;n<Math.min(18,sk.rank*4);n++){const a=n*2.4+t*2,x=target[0]+Math.cos(a)*(50+t*75),y=target[1]+Math.sin(a)*(35+t*48);ctx.fillStyle=color;ctx.fillRect(x,y,3,3);}ctx.beginPath();ctx.ellipse(target[0],target[1]+45,60+t*90,20+t*22,0,0,Math.PI*2);ctx.stroke();}
for(const heal of sk.heals||[]){const j=active.findIndex(h=>h.id===heal.id);if(j>=0){ctx.globalAlpha=alpha;ctx.fillStyle=heal.revived?'#e9c7ff':'#b9f5cf';ctx.font='bold 13px Segoe UI';ctx.textAlign='center';ctx.fillText((heal.revived?'부활 ':'+')+heal.amount,positions[j][0],positions[j][1]-108-t*20);}}
}if(p<.5){ctx.globalAlpha=1;ctx.fillStyle=color;ctx.font='bold 12px Malgun Gothic';ctx.textAlign='left';ctx.fillText(sk.name,35,100+i*20);}ctx.restore();}}
root.SaintArt={has,ready,pose,draw,effects};
})(globalThis);
