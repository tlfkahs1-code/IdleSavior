/* The original GIF's 12 frames, synchronized with combat instead of looping independently. */
(function(root){
const frames=[],count=12;let loaded=0;
function prepare(image){const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(image,0,0,256,256);
 // Key only near-white pixels connected to the frame edge; keep enclosed sword/armor highlights.
 const bitmap=ctx.getImageData(0,0,256,256),pixels=bitmap.data,seen=new Uint8Array(65536),queue=new Int32Array(65536);let head=0,tail=0;
 const add=i=>{if(i<0||i>=65536||seen[i])return;seen[i]=1;const p=i*4;if(pixels[p]>=238&&pixels[p+1]>=238&&pixels[p+2]>=238){pixels[p+3]=0;queue[tail++]=i;}};
 for(let n=0;n<256;n++){add(n);add(65280+n);add(n*256);add(n*256+255);}while(head<tail){const i=queue[head++];if(i%256)add(i-1);if(i%256<255)add(i+1);add(i-256);add(i+256);}
 // GIF paper dithering leaves tiny neutral islands; retain colorful magic sparks.
 seen.fill(0);for(let start=0;start<65536;start++){if(seen[start]||pixels[start*4+3]===0)continue;head=0;tail=1;queue[0]=start;seen[start]=1;let colorful=false;const visit=i=>{if(i<0||i>=65536||seen[i]||!pixels[i*4+3])return;seen[i]=1;queue[tail++]=i;};while(head<tail){const i=queue[head++],p=i*4;const hi=Math.max(pixels[p],pixels[p+1],pixels[p+2]),lo=Math.min(pixels[p],pixels[p+1],pixels[p+2]);if(hi-lo>30)colorful=true;if(i%256)visit(i-1);if(i%256<255)visit(i+1);visit(i-256);visit(i+256);}if(tail<24&&!colorful)for(let n=0;n<tail;n++)pixels[queue[n]*4+3]=0;}
 ctx.putImageData(bitmap,0,0);return c;
}
function pose(p,attack,skill,hurt){if(hurt)return 11;if(!attack)return 0;if(p<.28)return 1+Math.floor(p/.28*5);if(skill){return p<.45?9:p<.68?10:11;}return p<.45?6:p<.57?7:p<.7?8:11;}
function draw(ctx,x,y,size,index=0,bob=0){if(!frames[index])return;ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(frames[index],x-size/2,y-size+5+bob,size,size);ctx.restore();}
if(typeof Image!=='undefined')for(let i=0;i<count;i++){const image=new Image();image.onload=()=>{frames[i]=prepare(image);loaded++;};image.src='assets/spellblade/frame-'+String(i).padStart(2,'0')+'.png';}
const api={pose,draw,count,get ready(){return loaded===count;}};root.SpellbladeArt=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
