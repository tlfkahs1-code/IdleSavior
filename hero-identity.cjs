'use strict';

const {randomUUID}=require('node:crypto');
const UUID_V4=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuidV4(value){return typeof value==='string'&&UUID_V4.test(value);}

// Keep legacy hero IDs and all progression fields intact. Only missing,
// malformed, or duplicate identities receive a new stable server UUID.
function repairState(state,createUUID=randomUUID){
 if(!state||!Array.isArray(state.heroes))return 0;
 const used=new Set();let repaired=0;
 for(const hero of state.heroes){
  if(!hero||typeof hero!=='object')continue;
  if(!isUuidV4(hero.uuid)||used.has(hero.uuid)){
   let next;do{next=createUUID();}while(!isUuidV4(next)||used.has(next));
   hero.uuid=next;repaired++;
  }
  used.add(hero.uuid);
 }
 return repaired;
}

// Call inside the caller's SQLite transaction during server startup.
function migrateAccounts(db){
 const rows=db.prepare('SELECT id,state FROM accounts').all();
 const update=db.prepare('UPDATE accounts SET state=?,revision=revision+1 WHERE id=?');
 let changed=0;
 for(const row of rows){
  let state;try{state=JSON.parse(row.state);}catch{continue;}
  if(repairState(state)>0){update.run(JSON.stringify(state),row.id);changed++;}
 }
 return changed;
}

module.exports={isUuidV4,repairState,migrateAccounts};
