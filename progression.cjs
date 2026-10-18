const D=require('./game-data');
function startingTier(job){return Math.max(1,Math.floor(D.jobs[job]?.startingTier||1));}
function startingLevel(job){const tier=startingTier(job);return Math.max(1,Math.floor(D.jobs[job]?.startingLevel||D.upgradeLevels[tier-1]||1));}
function automaticTier(h){if(h.tier>=8)return h.tier;return Math.max(startingTier(h.job),Math.min(7,D.upgradeLevels.filter(level=>h.level>=level).length));}
function status(s,h){if(h.tier>=9)return {next:null,ready:false,requirements:[],label:h.tier===10?'10단 융합 직업':'9단 완성 · 합성 진화 준비'};const next=h.tier+1,rule=D.specialPromotions[next],requirements=[{label:'레벨 '+D.upgradeLevels[next-1],ok:h.level>=D.upgradeLevels[next-1]}];if(rule){requirements.push({label:rule.best+'라운드 돌파',ok:s.best>=rule.best},{label:'제작 '+rule.crafted+'회 성공',ok:(s.crafted||0)>=rule.crafted});}return {next,manual:next>=8,ready:requirements.every(r=>r.ok),requirements,label:next<=7?'레벨에 따라 자동 승급':'특별 승급 조건'};}
module.exports={startingTier,startingLevel,automaticTier,status};
