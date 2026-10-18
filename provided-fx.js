(function(root){
const images={},levels=new Map();let initialized=false,bursts=[];
for(const [sheet,rows]of Object.entries(ProvidedFXAssets)){images[sheet]=rows.map(seq=>seq.map(e=>{const im=new Image();im.src=e.file;return im;}));}
function observe(state,time){for(const h of state.heroes){const old=levels.get(h.id);if(initialized&&old&&h.level>old.level)bursts.push({id:h.id,start:time,sheet:'fx-growth',row:h.tier>old.tier?(h.job==='saint'?1:h.job==='fallen'?3:2):0});levels.set(h.id,{level:h.level,tier:h.tier});}initialized=true;bursts=bursts.slice(-12);}
function image(ctx,sheet,row,frame,x,y,size,ground=false){const im=images[sheet]?.[row]?.[frame];if(!im?.complete||!im.naturalWidth)return;ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.globalAlpha=.85;ctx.drawImage(im,x-size/2,y-(ground?size*.88:size/2),size,size);ctx.restore();}
function draw(ctx,event,p,positions,active,target,time){const wall=performance.now();bursts=bursts.filter(b=>wall-b.start<1050);for(const b of bursts){const i=active.findIndex(h=>h.id===b.id);if(i>=0)image(ctx,b.sheet,b.row,Math.min(5,Math.floor((wall-b.start)/175)),...positions[i],150,true);}
 if(!event||p<.48)return;const age=time-event.start-event.duration*.48,frame=Math.floor(age/95);if(frame<0||frame>5)return;
 for(const a of event.attacks||[]){const sk=a.skill;if(!sk)continue;const size=(sk.rank>=4?155:sk.rank>=3?125:95);for(const heal of sk.heals||[]){const i=active.findIndex(h=>h.id===heal.id);if(i>=0)image(ctx,heal.revived?'fx-impact':'fx-support',heal.revived?2:0,frame,...positions[i],size,true);}for(const shield of sk.shields||[]){const i=active.findIndex(h=>h.id===shield.id);if(i>=0)image(ctx,'fx-support',1,frame,positions[i][0],positions[i][1]-48,size);}
 if(a.damage>0){const sheet=a.job==='fallen'?'fx-support':a.job==='saint'?'fx-support':'fx-impact',row=a.job==='fallen'?3:a.job==='saint'?2:a.job==='mage'||a.job==='archer'?1:0;image(ctx,sheet,row,frame,...target,size);}}
}
root.ProvidedFX={observe,draw};
})(globalThis);
