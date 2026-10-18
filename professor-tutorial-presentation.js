/* A projection of the server's isolated encounter into the existing Phaser scene. */
(function(root){
'use strict';
let revision=-1,view=null,virtual=null,run=null,seen=new Set(),counterAt=null;
const now=()=>root.performance?.now?.()||0,copy=value=>JSON.parse(JSON.stringify(value));
function observe(data){
 const next=data?.professorTutorial;if(!Number.isSafeInteger(data?.revision)||data.revision<revision||!next)return false;
 revision=data.revision;view=next;
 const live=['running','result'].includes(next.status)&&next.runId&&next.battle;
 if(!live){if(run){root.BattleArt?.reset(false);run=null;}virtual=null;seen.clear();counterAt=null;return true;}
 const hero=data.state?.heroes?.find(hero=>hero.id===next.heroId&&hero.uuid===next.heroUuid);if(!hero)return false;
 if(run!==next.runId){run=next.runId;seen.clear();counterAt=null;root.BattleArt?.reset(false);}
 virtual={...data.state,heroes:[copy(hero)],party:[hero.id],battle:copy(next.battle),stage:1,map:'professor_tutorial',adventure:undefined,paused:false};
 // A result loaded on reconnect needs no replay. Live packets are replayed only
 // after this page has observed the running encounter, never to authorize it.
 const packets=(next.packets||[]).filter(packet=>packet?.professorTutorial?.runId===run&&[1,2].includes(packet.professorTutorial.phase));
 for(const packet of packets){const phase=packet.professorTutorial.phase;if(seen.has(phase))continue;seen.add(phase);root.BattleArt?.enqueue(copy(packet),1);if(phase===2)counterAt=now();}
 return true;
}
function getState(){return virtual;}
function getVisual(){const shot=root.BattleArt?.snapshot?.(),counter=shot?.event?.professorTutorial?.phase===2,settled=shot?.partyHp?.length===1&&shot.partyHp[0]===0&&!shot.event;
 return {runId:run,complete:counterAt!==null&&now()-counterAt>=1700&&(settled||counter&&shot.p>=.98)};
}
function draw(){if(!virtual)return false;root.BattleArt?.draw(virtual);const host=root.document?.getElementById('scene');if(host){host.dataset.professorRun=run;host.dataset.professorPhase=String(view.phase);host.dataset.professorVisualComplete=String(getVisual().complete);const shot=root.BattleArt?.snapshot?.();host.dataset.professorVisualPhase=String(shot?.event?.professorTutorial?.phase||0);host.dataset.professorTemporary='true';}return true;}
function reset(){root.BattleArt?.reset(false);run=null;virtual=null;seen.clear();counterAt=null;}
root.ProfessorTutorialPresentation={observe,getState,getVisual,draw,reset};
})(typeof globalThis!=='undefined'?globalThis:this);
