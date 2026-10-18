/* Tier-specific user artwork; true 8-frame idle/walk supplied for tier 1. */
(function(root){
const pictures={},sequences={},states=new WeakMap();let revision=0;
function tierOf(h){return Math.max(1,Math.min(9,h.tier||1));}
function ready(tier){return pictures[Math.max(1,Math.min(9,tier||1))]?.filter(Boolean).length===6;}
function pose(p,attack,skill,hurt,dead){
 if(hurt||dead)return 5;
 if(!attack||p>=.86)return 0;
 if(p<.22)return 1;
 if(skill)return p<.43?3:p<.73?((skill.fx>=3||skill.rank>=4)?4:3):3;
 return p<.36?0:p<.7?2:0;
}
function animationFrame(kind,time){return Math.floor(time/(kind==='idle'?170:90))%8;}
function entryFor(tier,index,time,animate){
 const def=root.SaintTierAssets[tier];let key=index,entry=def.poses[index],img=pictures[tier]?.[index];
 const kind=index===0?'idle':index===1?'walk':null;
 if(tier===1&&kind&&sequences[kind]?.filter(Boolean).length===8){const frame=animate?animationFrame(kind,time):0;entry=def[kind+'Sequence'][frame];img=sequences[kind][frame];key=kind+frame;}
 return {key,entry,img};
}
function draw(ctx,h,x,y,size,index=0,bob=0,p=0,skill=null,time=0,animate=true){
 const tier=tierOf(h);index=Math.min(5,index);
 const next=entryFor(tier,index,time,animate);if(!next.img)return;
 let map=states.get(ctx);if(!map){map=new Map();states.set(ctx,map);}const key=h.id??tier;
 let track=map.get(key);
 if(!track||track.tier!==tier){track={tier,index,next,previous:null,start:time};map.set(key,track);}
 if(index!==track.index){track.previous=track.next;track.index=index;track.start=time;}
 track.next=next;
 const mix=animate?Math.min(1,Math.max(0,(time-track.start)/85)):1;
 ctx.save();ctx.imageSmoothingEnabled=false;
 const breath=animate&&index===0?Math.sin(time/420)*.65:0;
 const stride=animate&&index===1?Math.sin(time/100)*.7:0;
 const lean=index===2?Math.sin(Math.max(0,(p-.36)/.34)*Math.PI)*.035:index===3?-.01:0;
 ctx.translate(x,y+bob-breath-stride);if(index===1&&tier>1)ctx.scale(-1,1);ctx.rotate(lean);
 function paint(item,alpha){if(!item?.img||alpha<=0)return;const e=item.entry,scale=size/e.bodyHeight;ctx.save();ctx.globalAlpha*=alpha;ctx.drawImage(item.img,-e.anchor[0]*scale,-e.anchor[1]*scale,e.width*scale,e.height*scale);ctx.restore();}
 if(mix<1)paint(track.previous,1-mix);paint(next,mix);ctx.restore();
}
if(typeof Image!=='undefined'){
 for(const [tier,def]of Object.entries(root.SaintTierAssets)){
  pictures[tier]=[];def.poses.forEach((e,i)=>{const im=new Image();im.onload=()=>{pictures[tier][i]=im;revision++;};im.src=e.file;});
 }
 for(const kind of ['idle','walk']){sequences[kind]=[];root.SaintTierAssets[1][kind+'Sequence'].forEach((e,i)=>{const im=new Image();im.onload=()=>{sequences[kind][i]=im;revision++;};im.src=e.file;});}
}
const api={ready,pose,draw,tierOf,animationFrame,get revision(){return revision;}};root.SaintTierArt=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
