/* Native all-action inspection. No requests to the player's economy API. */
(function(root){
'use strict';
const M=root.RPGCharacterMotion,$=id=>document.getElementById(id);let job='paladin',selected='idle',requested='idle',elapsed=0,paused=false,sprite,scene,layers={},missing=[];
function choose(name){requested=selected=name;elapsed=0;paused=false;$('pause').textContent='일시정지';$('timeline').max=M.duration(job,name)-1;for(const b of $('actions').children)b.classList.toggle('active',b.dataset.action===name);paint();}
function buttons(){ $('actions').replaceChildren();for(const [name,c] of Object.entries(M.clips(job))){const b=document.createElement('button');b.dataset.action=name;b.textContent=c.name;b.onclick=()=>choose(name);$('actions').append(b);}choose('idle');}
$('character').onchange=()=>{job=$('character').value;buttons();};
$('replay').onclick=()=>choose(requested);$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'재생':'일시정지';};$('timeline').oninput=()=>{paused=true;selected=requested;elapsed=Number($('timeline').value);$('pause').textContent='재생';paint();};$('flip').onchange=paint;$('effects').onchange=paint;
$('bright').onchange=()=>scene?.cameras.main.setBackgroundColor($('bright').checked?0xe8ede5:0x243d35);
function paint(){if(!sprite)return;const c=M.clips(job)[selected],frame=M.frame(job,selected,elapsed),key='rpg-'+job+'-'+selected,def=root.PhaserBattleAssets.heroes['rpg:'+job],flip=def.reverseFacing!==$('flip').checked;
 sprite.setTexture(key,String(frame)).setFlipX(flip).setScale(def.actions.idle[0].scale);
 for(const [name,s] of Object.entries(layers)){s.setVisible(!!c.effects[name]&&$('effects').checked);if(s.visible)s.setTexture(key+'-'+name,String(frame));s.setFlipX(flip).setScale(sprite.scaleX);}
 $('timeline').value=Math.min(M.duration(job,selected)-1,c.loop?elapsed%M.duration(job,selected):elapsed);$('motion-status').textContent=c.name+' · '+(frame+1)+' / '+c.frame_count+'프레임 · '+M.duration(job,selected)+'ms'+(M.impact(job,selected)===frame&&!c.loop&&selected!=='death'?' · 전투 판정 프레임':'')+(c.end_behavior==='hold'&&elapsed>=M.duration(job,selected)?' · 마지막 프레임 유지':'');
 $('motion-stage').dataset.motion=JSON.stringify({job,action:selected,frame,elapsed,origin:[sprite.originX,sprite.originY],scale:sprite.scaleX,texture:key,flip,layers:Object.entries(layers).map(([name,s])=>({name,visible:s.visible,frame:s.frame.name,flip:s.flipX,scale:s.scaleX})),missing});
}
class Preview extends Phaser.Scene{
 constructor(){super('RPGCharacterInspection');}
 preload(){this.load.on('loaderror',f=>missing.push(f.key));for(const a of root.PhaserBattleAssets.atlases)this.load.atlas(a.texture,a.png,a.atlas);}
 create(){scene=this;this.add.ellipse(380,344,140,16,0x10251b,.25);this.add.line(0,0,0,342,760,342,0xd6dfcc,.25).setOrigin(0);layers.back=this.add.sprite(380,342,'rpg-paladin-attack-back','0').setOrigin(.5,232/256).setDepth(0);sprite=this.add.sprite(380,342,'rpg-paladin-idle','0').setOrigin(.5,232/256).setDepth(1);layers.front=this.add.sprite(380,342,'rpg-paladin-attack-front','0').setOrigin(.5,232/256).setDepth(2);buttons();}
 update(_,delta){if(!sprite)return;if(!paused)elapsed+=Math.min(100,delta)*Number($('speed').value);paint();const c=M.clips(job)[selected];if(!c.loop&&c.end_behavior!=='hold'&&elapsed>=M.duration(job,selected)){selected='idle';elapsed=0;}}
}
new Phaser.Game({type:Phaser.AUTO,parent:'motion-stage',width:760,height:430,backgroundColor:'#243d35',scene:Preview,audio:{noAudio:true},render:{antialias:true,roundPixels:false},scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH}});
})(globalThis);
