(function(root){
const frames=[{id:'idle',name:'대기'},{id:'ready',name:'사격 준비'},{id:'arrow',name:'화살 꺼내기'},{id:'nock',name:'화살 걸기'},{id:'draw',name:'활 당기기'},{id:'release',name:'발사'},{id:'recover',name:'자세 회복'},{id:'hurt',name:'피격'}];
const image=new Image();let loaded=false;image.onload=()=>loaded=true;image.src='assets/archer-motion-v1.png';
function pose(p,attacking,hurt=false){if(hurt)return 7;if(!attacking)return 0;return p<.08?1:p<.14?2:p<.22?3:p<.34?4:p<.63?5:p<.87?6:1;}
function draw(ctx,x,y,height,index=0,bob=0){if(!loaded)return false;const w=image.naturalWidth/4,h=image.naturalHeight/2,width=height*w/h,baseline=index<4?.98:.925;ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(image,(index%4)*w,Math.floor(index/4)*h,w,h,x-width/2,y-height*baseline+4+bob,width,height);ctx.restore();return true;}
root.ArcherArt={draw,pose,frames,get ready(){return loaded;}};
})(globalThis);
