/* Grounded choreography. Coordinates are feet; body lean never moves the shadow. */
(function(root){
'use strict';
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);},between=(p,a,b)=>clamp((p-a)/(b-a));
const party=[[320,-33],[346,23],[100,-28],[170,25],[232,-3]],enemies=[[510,-26],[622,16],[540,20],[650,-22],[710,12]],heroImpact=.48,enemyImpact=.82,actionStart=.28,actionEnd=.68;
function actionProgress(p){return between(p,actionStart,actionEnd);}
// Legacy pose sets recover at .87; fit that recovery into the stationary action.
function artProgress(p){return p<heroImpact?p:p<actionEnd?heroImpact+between(p,heroImpact,actionEnd)*(.87-heroImpact):1;}
// Compact battle silhouettes use the authored floor; coordinates remain fixed foot pivots.
const presentation=root.BattlefieldLayout?.presentation||Object.freeze({heroScale:.45,monsterScale:.40,bossScale:.85,effectScale:.60});
const species=typeof module!=='undefined'?require('./monster-profiles.js'):root.MonsterProfiles;
// Slots are assigned from the authoritative state.party order: 1–2 front,
// 3–5 rear. Two rear wings and a center anchor create a readable triangle.
// Coordinates are foot pivots on the same authored ground plane as before.
const legacyBattleParty=[[326,4],[382,18],[108,-22],[208,0],[160,20]],legacyBattleEnemies=[[506,-4],[565,9],[615,-3],[672,10],[716,0]],legacyBattleBoss=[596,3];
const battleParty=root.BattlefieldLayout?.party||legacyBattleParty,battleEnemies=root.BattlefieldLayout?.enemies||legacyBattleEnemies,battleBoss=root.BattlefieldLayout?.boss||legacyBattleBoss;
function heroDestination(home,focus,i,staged=false){return staged?[home[0]+Math.min(root.BattlefieldLayout?.meleeTravel??144,Math.max(0,focus[0]-home[0]-(i%2?32:80))),home[1]]:[focus[0]-68-i*17,focus[1]+9+i*11];}
function enemyDestination(home,victim,i,staged=false){const toward=victim[0]>=home[0]?1:-1,advance=Math.max(0,Math.abs(victim[0]-home[0])-44-i*18);return staged?[home[0]+toward*Math.min(28,advance),home[1]]:[home[0]+toward*advance,advance?victim[1]-2+(i%3-1)*13:home[1]];}
function formation(entries,camera,world){return entries.map(([x,lane])=>[x,world.ground(x,lane,camera)]);}
function partyFormation(members,camera,world,slots=battleParty){return members.slice(0,slots.length).map((member,index)=>{const [x,lane]=slots[index];return {id:member&&typeof member==='object'?member.id:member,slot:index+1,row:index<2?'front':'rear',x,y:world.ground(x,lane,camera),lane};});}
function monsterScale(entity={},boundsHeight=84,definition={}){const height=entity.kind==='tutorial_professor'?88:entity.boss?Number(presentation.bossHeight??definition?.bossHeight??entity.bossHeight??78):Number(presentation.monsterHeight??(entity.elite?58:46));return height/Math.max(1,boundsHeight)*(entity.boss&&entity.kind!=='tutorial_professor'?presentation.bossScale:1)*(species?.size(entity)??1);}
function facingFlipX(targetsLeft,reverseFacing=false,authoredFlip=false){return (!!targetsLeft^!!reverseFacing^!!authoredFlip)===1;}
function heroFacingFlip(hero,targetsLeft,reverseFacing,authoredFlip=false,sourceFacing){
 // Artwork can face differently in idle, attack and even individual frames.
 // authoredFlip is the mirror already baked into the atlas, so compensate
 // for it only after resolving the selected frame's original direction.
 const sourceReversed=sourceFacing==='left'?true:sourceFacing==='right'?false:!!reverseFacing;
 return facingFlipX(targetsLeft,sourceReversed,authoredFlip);
}
function melee(h,E){return ['warrior','knight','grandmaster','rogue','spellblade','paladin','berserker'].includes(h.job)||E.jobs[h.job]?.family==='근접';}
function hero(h,i,p,event,home,focus,E,moving=false,time=0,staged=false){const attack=event?.attacks?.find(a=>a.id===h.id),front=melee(h,E),targeted=event?.target===h.id&&(event.incoming??event.retaliation)>0;let travel=0,departure=0,state=moving?'walk':'idle';
 if(attack&&front&&!moving){const arrival=smooth(between(p,.035,actionStart));departure=smooth(between(p,targeted?.87:.70,targeted?1:.98));travel=arrival*(1-departure);state=p<actionStart?'walk':p<.46?'windup':p<actionEnd?'attack':departure>0&&departure<1?'walk':'idle';}
 else if(attack&&!moving)state=p<.44?'windup':p<actionEnd?'attack':'idle';
 const destination=heroDestination(home,focus,i,staged),x=home[0]+(destination[0]-home[0])*travel,y=home[1]+(destination[1]-home[1])*travel,bob=state==='walk'?Math.sin(time/78+i)*1.2:Math.sin(time/250+i)*.35;
 const recoil=targeted&&p>=enemyImpact&&p<.89?Math.sin(between(p,enemyImpact,.89)*Math.PI)*5:0;
 const hurtEnd=attack&&front?.87:.91,hurt=targeted&&event.retaliation>0&&p>=enemyImpact&&p<hurtEnd;
 // Keep the party oriented toward enemies while backpedaling from a melee strike.
 return {x:x-recoil,y,bob,state,moving:state==='walk',attack,melee:front,travel,hurt,hurtProgress:between(p,enemyImpact,hurtEnd),facing:'right'};
}
function enemy(e,i,p,event,home,victim,moving=false,time=0,hurt=false,staged=false){const participates=!!event?.enemyAttackers?.some(a=>a.key===e.key),ranged=['spirit','mage'].includes(e.kind)||['dark_mage','demon_lord','phoenix','kraken','red_dragon'].includes(e.id),offset=Math.min(i,4)*.012,hit=enemyImpact+offset,approach=between(p,.55+offset,.73+offset),returning=between(p,.90+offset,1),travel=participates&&!ranged&&!moving?smooth(approach)*(1-smooth(returning)):0;
 let state=moving?'walk':'idle',progress=0,lean=0,bob=e.kind==='bat'||e.kind==='spirit'?Math.sin(time/130+i)*2:0;
 const deathAt=e.hpAfterOpening===0?.12:heroImpact;
 if(e.hp<=0&&p>=deathAt){state='death';progress=between(p,deathAt,.86);}
 else if(hurt){state='hurt';progress=between(p,p<heroImpact?.12:heroImpact,p<heroImpact?.21:.57);}
 else if(participates&&!moving){if(p>=.55+offset&&p<.73+offset){state=ranged?'idle':'walk';}else if(p>=.73+offset&&p<.90+offset){state=e.boss?'skill':'attack';progress=between(p,.73+offset,.90+offset);lean=Math.sin(progress*Math.PI)*.045;}else if(returning>0&&returning<1){state=ranged?'idle':'walk';}}
 else if(e.preparing&&!moving){state='windup';lean=-.018;}
 const toward=victim[0]>=home[0]?1:-1,advance=Math.max(0,Math.abs(victim[0]-home[0])-44-i*18),contact=enemyDestination(home,victim,i,staged),x=home[0]+(contact[0]-home[0])*travel,y=home[1]+(contact[1]-home[1])*travel;if(state==='walk'&&!moving&&advance===0)state='idle';if(state==='walk'){if(e.kind==='slime')bob-=Math.abs(Math.sin(time/85))*3;else if(e.kind!=='bat')bob-=Math.abs(Math.sin(time/75+i))*(e.kind==='golem'?.7:1.4);}
 const direction=state==='walk'&&returning>0?-toward:toward,facing=participates&&!moving?(direction>0?'right':'left'):'left';
 const elevation=species?.elevation(e,time,i,state==='death'?smooth(progress):0)||0;
 return {x,y,bob,elevation,state,progress,lean,ranged,participates,hit,projectile:ranged&&participates&&p>=.76+offset&&p<=hit?between(p,.76+offset,hit):null,facing,alpha:state==='death'?1-smooth(between(p,.80,1)):1,travel};
}
const api={party,enemies,battleParty,battleEnemies,battleBoss,legacyBattleParty,legacyBattleEnemies,legacyBattleBoss,presentation,heroDestination,enemyDestination,formation,partyFormation,monsterScale,facingFlipX,heroFacingFlip,hero,enemy,melee,heroImpact,enemyImpact,actionStart,actionEnd,actionProgress,artProgress,between,smooth};root.CombatMotion=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
