/* Shared catalog tuning. This class list is not a payment or ownership check.
   Only intrinsic ATK/HP change; gear, skill coefficients, SP and saves do not. */
(function(root){
'use strict';
const version=1,minimumBonusPercent=30,roundingGuard=1;
const freeJobs=Object.freeze(['warrior','knight','shaman','priest','mage','barrier_mage']);
function minimumBase(jobs){
 const free=freeJobs.map(id=>{const job=jobs?.[id];if(!job||!Number.isFinite(job.base)||job.base<=0||!Number.isFinite(job.hp)||job.hp<=0)throw Error('무료 직업 기본 능력치를 확인하세요: '+id);return job;});
 const baseline={attack:Math.max(...free.map(job=>job.base)),hp:Math.max(...free.map(job=>job.hp))};
 // +1 native point covers rounding at both ends of the shared level/tier
 // calculation. 24/189 alone falls just below 30% in some early levels.
 // With the current free values this yields ATK25/HP190, and the exhaustive
 // level1..300/tier1..9 tests verify the displayed naked-stat minimum too.
 const floor={attack:Math.ceil(baseline.attack*(1+minimumBonusPercent/100)+roundingGuard),hp:Math.ceil(baseline.hp*(1+minimumBonusPercent/100)+roundingGuard)};
 return {baseline,floor,roundingGuard};
}
function install(data){
 const {baseline,floor}=minimumBase(data?.jobs);
 for(const [id,job]of Object.entries(data.jobs)){
  if(freeJobs.includes(id))continue;
  if(!Number.isFinite(job.base)||!Number.isFinite(job.hp))throw Error('유료 직업 기본 능력치를 확인하세요: '+id);
  // A minimum, not a stacking multiplier: repeated installs are idempotent
  // and already stronger classes (including the fusion class) stay intact.
  job.base=Math.max(job.base,floor.attack);job.hp=Math.max(job.hp,floor.hp);
 }
 data.characterPowerPolicy={version,freeJobs:[...freeJobs],minimumBonusPercent,baseline,floor,roundingGuard,basis:'strongest-free-per-stat-before-equipment',scope:'intrinsic-attack-and-hp'};
 return data;
}
const api={version,freeJobs,minimumBonusPercent,roundingGuard,minimumBase,install};
root.CharacterPowerPolicy=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
