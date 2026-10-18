/* Delta-time animator. Locomotion never interrupts a one-shot action. */
(function(root){
const specs={idle:{fps:6,count:8,loop:true},walk:{fps:10,count:12,loop:true},attack:{fps:12,count:8,times:[125,125,83,50,50,83,100,133]},cast:{fps:10,count:8},ultimate:{fps:12,count:16,times:[125,125,100,100,83,67,50,50,67,83,100,100,100,100,125,125]},hurt:{fps:10,count:4}};
for(const spec of Object.values(specs))if(!spec.loop){const duration=spec.times?spec.times.reduce((n,t)=>n+t,0):1000*spec.count/spec.fps;if(duration>720){if(spec.times)spec.times=spec.times.map(t=>t*720/duration);else spec.fps=1000*spec.count/720;}}
class Player{
 constructor(){this.state='idle';this.frame=0;this.elapsed=0;this.moving=false;this.queue=[];this.tokens=new Set();this.previous=null;this.transition=0;}
 switchTo(state){if(state===this.state)return;this.previous={state:this.state,frame:Math.min(this.frame,specs[this.state].count-1)};this.transition=60;this.state=state;this.frame=0;this.elapsed=0;}
 request(state,token){if(!specs[state]||specs[state].loop)return;if(this.tokens.has(token))return;this.tokens.add(token);if(this.tokens.size>80)this.tokens.delete(this.tokens.values().next().value);if(!specs[this.state].loop){this.queue.push(state);if(this.queue.length>2)this.queue.shift();return;}this.switchTo(state);}
 update(dt,moving){this.transition=Math.max(0,this.transition-Math.max(0,dt));this.moving=!!moving;if(specs[this.state].loop)this.switchTo(this.moving?'walk':'idle');this.elapsed+=Math.max(0,dt);let guard=0;
  while(guard++<100){const s=specs[this.state],duration=s.times?.[this.frame]??1000/s.fps;if(this.elapsed+1e-7<duration)break;this.elapsed=Math.max(0,this.elapsed-duration);this.frame++;
   if(this.frame>=s.count){if(s.loop)this.frame=0;else{const rest=this.elapsed;this.switchTo(this.queue.shift()||(this.moving?'walk':'idle'));this.elapsed=rest;}}
  }return {state:this.state,frame:this.frame,elapsed:this.elapsed,previous:this.previous,transition:this.transition};
 }
}
const images={},players=new Map();let revision=0;
if(typeof Image!=='undefined'&&root.FallenAnimationAssets)for(const [kind,entries]of Object.entries(root.FallenAnimationAssets.sequences)){images[kind]=[];entries.forEach((e,i)=>{const im=new Image();im.onload=()=>{images[kind][i]=im;revision++;};im.src=e.file;});}
function ready(){return Object.entries(specs).every(([k,s])=>images[k]?.filter(Boolean).length===s.count);}
function step(id,time,moving,action,token,hurt){let p=players.get(id);if(!p){p=new Player();p.lastTime=time;players.set(id,p);}const dt=Math.max(0,time-p.lastTime);p.lastTime=time;
 if(action)p.request(action,action+':'+token);if(hurt)p.request('hurt','hurt:'+token);return p.update(dt,moving);
}
function draw(ctx,x,y,size,pose){ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 function paint(item,alpha){const e=root.FallenAnimationAssets.sequences[item.state][item.frame],im=images[item.state]?.[item.frame];if(!im)return;const scale=e.headHeight?size*.34/e.headHeight:size/280;ctx.save();ctx.globalAlpha*=alpha;ctx.translate(x,y);if(item.state==='walk')ctx.scale(-1,1);ctx.drawImage(im,-e.anchor[0]*scale,-e.anchor[1]*scale,e.width*scale,e.height*scale);ctx.restore();}
 const fade=pose.previous&&pose.transition>0?pose.transition/60:0;if(fade)paint(pose.previous,fade);paint(pose,1-fade);ctx.restore();}
const api={Player,specs,ready,step,draw,pose:(state,progress)=>({state,frame:root.SheetAnimation.sample(specs[state],progress)}),get revision(){return revision;}};root.FallenAnimation=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
