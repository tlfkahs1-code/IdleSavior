(function(root){
// Keep every supplied frame, with its strike frame sampled at progress 0.5.
function sample(spec,progress){const p=Math.max(0,Math.min(1,progress)),times=spec.times||Array(spec.count).fill(1),total=times.reduce((n,t)=>n+t,0),hit=Math.min(spec.count-1,spec.hitFrame??Math.floor(spec.count/2)),strike=times.slice(0,hit).reduce((n,t)=>n+t,0)/total,target=(p<=.5?p*2*strike:strike+(p-.5)*2*(1-strike))*total;let sum=0;for(let i=0;i<spec.count;i++){sum+=times[i];if(target+1e-7<sum||i===spec.count-1)return i;}return spec.count-1;}
class Player{
 constructor(specs){this.specs=specs;this.state='idle';this.frame=0;this.elapsed=0;this.tokens=new Set();this.queue=[];}
 switchTo(s){if(s===this.state)return;this.state=s;this.frame=0;this.elapsed=0;}
 request(s,token){if(!this.specs[s]||this.specs[s].loop||this.tokens.has(token))return;this.tokens.add(token);if(this.tokens.size>80)this.tokens.delete(this.tokens.values().next().value);if(!this.specs[this.state].loop){this.queue.push(s);if(this.queue.length>2)this.queue.shift();return;}this.switchTo(s);}
 update(dt,moving){if(this.specs[this.state].loop)this.switchTo(moving?'walk':'idle');this.elapsed+=Math.max(0,dt);let n=0;while(n++<300){let spec=this.specs[this.state],ms=spec.times?.[this.frame]??1000/spec.fps;if(this.elapsed+1e-7<ms)break;this.elapsed-=ms;this.frame++;if(this.frame>=spec.count){if(spec.loop)this.frame=0;else{const rest=this.elapsed;this.switchTo(this.queue.shift()||(moving?'walk':'idle'));this.elapsed=rest;}}}return {state:this.state,frame:this.frame};}
}
function create(assets,overrides={}){
 const images={},players=new Map(),specs={};let revision=0;
 for(const[k,entries]of Object.entries(assets.sequences)){specs[k]={count:entries.length,fps:k==='idle'?6:k==='walk'||k==='cast'||k==='hurt'?10:12,loop:k==='idle'||k==='walk',...overrides[k]};if(!specs[k].loop){const duration=specs[k].times?specs[k].times.reduce((n,t)=>n+t,0):1000*specs[k].count/specs[k].fps;if(duration>720){if(specs[k].times)specs[k].times=specs[k].times.map(t=>t*720/duration);else specs[k].fps=1000*specs[k].count/720;}}images[k]=[];if(typeof Image!=='undefined')entries.forEach((e,i)=>{const im=new Image();im.onload=()=>{images[k][i]=im;revision++;};im.src=e.file;});}
 function ready(){return Object.entries(specs).every(([k,s])=>images[k].filter(Boolean).length===s.count);}
 function step(id,time,moving,action,token,hurt){let p=players.get(id);if(!p){p=new Player(specs);p.lastTime=time;players.set(id,p);}const dt=Math.max(0,time-p.lastTime);p.lastTime=time;if(action)p.request(action,action+':'+token);if(hurt)p.request('hurt','hurt:'+token);return p.update(dt,moving);}
 function draw(ctx,x,y,size,pose){const e=assets.sequences[pose.state][pose.frame],im=images[pose.state]?.[pose.frame];if(!im)return;const scale=e.headHeight?size*.34/e.headHeight:size/e.bodyHeight;ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(im,x-e.anchor[0]*scale,y-e.anchor[1]*scale,e.width*scale,e.height*scale);ctx.restore();}
 const pose=(state,progress)=>({state,frame:sample(specs[state],progress)});
 return {ready,step,draw,pose,specs,get revision(){return revision;}};
}
const api={Player,create,sample};root.SheetAnimation=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
