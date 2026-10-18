/* Native Phaser inspector using the production atlas, pivot and clip sampler. No API writes. */
(function(root){
'use strict';
const M=root.DragonKnightMotion,$=id=>document.getElementById(id);let selected='idle',requested='idle',elapsed=0,paused=false,sprite,scene,layers={},missing=[];
function choose(name){requested=selected=name;elapsed=0;paused=false;$('pause').textContent='일시정지';$('timeline').max=M.duration(name)-1;for(const b of $('actions').children)b.classList.toggle('active',b.dataset.action===name);paint();}
for(const name of Object.keys(M.clips)){const b=document.createElement('button');b.dataset.action=name;b.textContent=M.clips[name].name;b.onclick=()=>choose(name);$('actions').append(b);}
$('replay').onclick=()=>choose(requested);$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'재생':'일시정지';};$('timeline').oninput=()=>{paused=true;selected=requested;elapsed=Number($('timeline').value);$('pause').textContent='재생';paint();};$('flip').onchange=paint;$('effects').onchange=paint;
$('bright').onchange=()=>scene?.cameras.main.setBackgroundColor($('bright').checked?0xe8ede5:0x243d35);
function paint(){if(!sprite)return;const clip=M.clips[selected],frame=M.frame(selected,elapsed),key='dragon-pack-'+selected;
 sprite.setTexture(key,String(frame)).setFlipX($('flip').checked);
 for(const [name,s] of Object.entries(layers)){s.setVisible(!!clip.effects[name]&&$('effects').checked);if(s.visible)s.setTexture(key+'-'+name,String(frame)).setFlipX(sprite.flipX);}
 $('timeline').value=Math.min(M.duration(selected)-1,clip.loop?elapsed%M.duration(selected):elapsed);$('motion-status').textContent=clip.name+' · '+(frame+1)+' / '+clip.frame_count+'프레임 · '+M.duration(selected)+'ms'+(M.impactFrames[selected]===frame?' · 전투 판정 프레임':'')+(clip.end_behavior==='hold'&&elapsed>=M.duration(selected)?' · 마지막 프레임 유지':'');
 $('motion-stage').dataset.motion=JSON.stringify({action:selected,frame,elapsed,origin:[sprite.originX,sprite.originY],scale:sprite.scaleX,texture:key,layers:Object.entries(layers).map(([name,s])=>({name,visible:s.visible,frame:s.frame.name,flip:s.flipX,scale:s.scaleX})),missing});
}
class Preview extends Phaser.Scene{
 constructor(){super('DragonKnightInspection');}
 preload(){this.load.on('loaderror',f=>missing.push(f.key));for(const a of root.PhaserBattleAssets.atlases)this.load.atlas(a.texture,a.png,a.atlas);}
 create(){scene=this;const scale=235/root.DragonKnightRebornData.definition.sourceVisibleHeight;this.add.ellipse(372,367,200,18,0x10251b,.25);this.add.line(0,0,0,365,760,365,0xd6dfcc,.25).setOrigin(0);sprite=this.add.sprite(372,365,'dragon-pack-idle','0').setOrigin(.5,.90625).setScale(scale).setDepth(1);layers.front=this.add.sprite(372,365,'dragon-pack-attack-front','0').setOrigin(.5,.90625).setScale(scale*2).setDepth(2);choose('idle');}
 update(_,delta){if(!sprite)return;if(!paused)elapsed+=Math.min(100,delta)*Number($('speed').value);paint();const clip=M.clips[selected];if(!clip.loop&&clip.end_behavior!=='hold'&&elapsed>=M.duration(selected)){selected='idle';elapsed=0;}}
}
new Phaser.Game({type:Phaser.AUTO,parent:'motion-stage',width:760,height:430,backgroundColor:'#243d35',scene:Preview,audio:{noAudio:true},render:{antialias:true,roundPixels:false},scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH}});
})(globalThis);
