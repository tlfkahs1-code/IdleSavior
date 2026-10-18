/* Native Phaser inspection of the exact same assets and clock used by battle. No player API. */
(function(root){
'use strict';
const M=root.HighPriestMotion,$=id=>document.getElementById(id),names=Object.keys(M.clips);let selected='idle',requested='idle',elapsed=0,paused=false,sprite,scene,missing=[];
function choose(name){requested=name;selected=name;elapsed=0;paused=false;$('pause').textContent='일시정지';$('timeline').max=M.duration(name)-1;for(const b of $('actions').children)b.classList.toggle('active',b.dataset.action===name);paint();}
for(const name of names){const b=document.createElement('button');b.dataset.action=name;b.textContent=M.clips[name].name_ko;b.onclick=()=>choose(name);$('actions').append(b);}
$('replay').onclick=()=>choose(requested);$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'재생':'일시정지';};$('timeline').oninput=()=>{paused=true;selected=requested;elapsed=Number($('timeline').value);$('pause').textContent='재생';paint();};
$('bright').onchange=()=>scene?.cameras.main.setBackgroundColor($('bright').checked?0xe8ede5:0x243d35);
function paint(){if(!sprite)return;const clip=M.clips[selected],frame=M.frame(selected,elapsed),f=clip.frames[frame],sheet=root.HighPriestAtlasMap.routes[f.image.split('/').pop()];sprite.setTexture(sheet,f.image.split('/').pop()).setFlipX($('flip').checked);$('timeline').value=Math.min(M.duration(selected)-1,clip.loop_in_game?elapsed%M.duration(selected):elapsed);$('motion-status').textContent=clip.name_ko+' · '+(frame+1)+' / '+clip.frame_count+'프레임 · '+M.duration(selected)+'ms'+(M.impactFrames[selected]===frame?' · 전투 판정 프레임':'')+(selected==='death'&&elapsed>=M.duration(selected)?' · 마지막 프레임 유지':'');$('motion-stage').dataset.motion=JSON.stringify({action:selected,frame,elapsed,origin:[sprite.originX,sprite.originY],scale:sprite.scaleX,texture:sheet,missing});}
class Preview extends Phaser.Scene{
 constructor(){super('HighPriestInspection');}
 preload(){this.load.on('loaderror',f=>missing.push(f.key));for(const sheet of root.HighPriestAtlasMap.atlases)this.load.atlas(sheet.tag,sheet.png,sheet.atlas);}
 create(){scene=this;this.add.ellipse(380,342,100,20,0x10251b,.25);this.add.line(0,0,380,330,380,352,0xd6dfcc,.5).setOrigin(0);sprite=this.add.sprite(380,340,'A_movement_0','idle_01.png').setOrigin(.5,.84375).setScale(.68);choose('idle');}
 update(_,delta){if(!sprite)return;if(!paused)elapsed+=Math.min(100,delta)*Number($('speed').value);paint();const clip=M.clips[selected];if(!clip.loop_in_game&&selected!=='death'&&elapsed>=M.duration(selected)){selected='idle';elapsed=0;}}
}
new Phaser.Game({type:Phaser.AUTO,parent:'motion-stage',width:760,height:430,resolution:2,backgroundColor:'#243d35',scene:[Preview],audio:{noAudio:true},render:{antialias:true,roundPixels:false},scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH}});
})(globalThis);
