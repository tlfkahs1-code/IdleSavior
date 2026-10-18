const D=require('./game-data');
function normal(id){return D.jobs[id]?.acquisition==='mission';}
function owned(s){return [...new Set([...(s.unlockedClasses||[]),...s.heroes.filter(h=>normal(h.job)).map(h=>h.job)])];}
function progress(s,key){return key==='level'?Math.max(0,...s.heroes.map(h=>h.level)):key==='crafted'?(s.crafted||0):key==='bosses'?(s.progress?.bosses||0):(s[key]||0);}
function missions(s,config){const unlocked=owned(s);return D.recruitMissions.filter(m=>!config.activeOnly||config.released.includes(m.job)).map(m=>{const conditions=m.conditions.map(c=>({...c,current:progress(s,c.key)})),released=config.released.includes(m.job),isOwned=unlocked.includes(m.job);return {...m,conditions,released,owned:isOwned,retired:(s.retiredClasses||[]).includes(m.job),ready:released&&!isOwned&&!(s.retiredClasses||[]).includes(m.job)&&conditions.every(c=>c.current>=c.target)};});}
function validate(s,config,id){const m=missions(s,config).find(m=>m.id===id);if(!m||!m.released)throw Error('아직 공개되지 않은 직업 미션입니다');if(m.retired)throw Error('합성으로 영구 종료된 직업은 다시 획득할 수 없습니다');if(m.owned)throw Error('이미 영구 획득한 직업입니다');if(!m.ready)throw Error('미션 조건을 먼저 완료하세요');return m;}
module.exports={normal,owned,missions,validate};
