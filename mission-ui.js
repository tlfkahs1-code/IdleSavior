// Legacy mission callers remain compatible. Basic companion recruitment is
// rendered and confirmed by SchoolUI; this panel contains school guidance only.
function renderRecruitMissions(){}
function focusRecruitMission(id){
 if(typeof id!=='string'||typeof state==='undefined'||!state||typeof recruitMissions==='undefined'||!Array.isArray(recruitMissions)||!recruitMissions.some(m=>m.id===id))return false;
 if(typeof switchTab!=='function'||typeof globalThis.SchoolUI?.focusRecruitment!=='function')return false;
 switchTab('school');
 return globalThis.SchoolUI.focusRecruitment(id)===true;
}
globalThis.MissionUI={...(globalThis.MissionUI||{}),focusMission:focusRecruitMission};
