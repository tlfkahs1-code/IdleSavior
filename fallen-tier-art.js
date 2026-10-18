(function(root){const images={};let revision=0;const indices={idle:0,walk:1,attack:2,cast:3,ultimate:4,hurt:5};
if(typeof Image!=='undefined')for(const[tier,def]of Object.entries(root.FallenTierAssets)){images[tier]=[];def.poses.forEach((e,i)=>{const im=new Image();im.onload=()=>{images[tier][i]=im;revision++;};im.src=e.file;});}
function ready(tier){return images[tier]?.filter(Boolean).length===6;}
function draw(ctx,h,x,y,size,pose){const i=indices[pose.state],e=root.FallenTierAssets[h.tier||1].poses[i],im=images[h.tier||1]?.[i];if(!im)return;const scale=e.headHeight?size*.34/e.headHeight:size/e.bodyHeight;ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.translate(x,y);if(pose.state==='walk')ctx.scale(-1,1);ctx.drawImage(im,-e.anchor[0]*scale,-e.anchor[1]*scale,e.width*scale,e.height*scale);ctx.restore();}
root.FallenTierArt={ready,draw,get revision(){return revision;}};
})(globalThis);
