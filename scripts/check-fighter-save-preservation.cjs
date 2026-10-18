'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const root=path.resolve(__dirname,'..'),report={checkedAt:new Date().toISOString(),readOnly:true,accounts:[]};
for(const [port,file]of [[4177,'data/farming-v2.sqlite'],[4186,'work/stat-growth-demo-5de7b0bb-9062-428e-9f0e-e8b250fd2cc8/isolated.sqlite']]){
 const before=JSON.parse(fs.readFileSync(path.join(root,'outputs/fighter-apply-20261018',port+'-before.json'),'utf8'));
 const db=new DatabaseSync(path.join(root,file),{readOnly:true}),rows=db.prepare('SELECT id,state FROM accounts ORDER BY id').all();db.close();
 assert.deepEqual(rows.map(r=>r.id),before.map(r=>r.id));
 for(const row of rows){const a=before.find(r=>r.id===row.id).state,b=JSON.parse(row.state);
  assert.deepEqual(b.party,a.party);assert.deepEqual(b.heroes.map(h=>[h.id,h.uuid,h.job]),a.heroes.map(h=>[h.id,h.uuid,h.job]));
  for(const key of ['retiredClasses','fusionHistory','unlockedClasses'])assert.deepEqual(b[key],a[key],key);
  for(const h of a.heroes){const now=b.heroes.find(q=>q.id===h.id);for(const key of ['gear','skillRanks','statGrowth','source'])assert.deepEqual(now[key],h[key],key);assert(now.level>=h.level&&now.tier>=h.tier);}
  assert.equal(b.heroes.filter(h=>h.job==='monk').length,a.heroes.filter(h=>h.job==='monk').length,'live recruitment must remain unclaimed');
  report.accounts.push({port,heroes:b.heroes.length,party:b.party,identitiesGearSkillsStatsFusionPreserved:true,unclaimedFighter:true});
 }
}
fs.writeFileSync(path.join(root,'outputs/fighter-apply-20261018/save-preservation.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
