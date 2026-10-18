(function(root){
const image=new Image();let loaded=false;image.onload=()=>loaded=true;image.src='assets/mage-motion-v1.png';
function draw(ctx,x,y,height,index=0,bob=0){if(!loaded)return false;const w=image.naturalWidth/3,h=image.naturalHeight/2,baseline=index<3?.982:.945;ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(image,(index%3)*w,Math.floor(index/3)*h,w,h,x-height/2,y-height*baseline+4+bob,height,height);ctx.restore();return true;}
root.MageArt={draw,get ready(){return loaded;}};
})(globalThis);
