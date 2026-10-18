'use strict';
// Read-only account comparison. Ordinary farming counters may advance.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const root=path.resolve(__dirname,'..');
const cases=[['4177','data/farming-v2.sqlite'],['4186','work/stat-growth-demo-5de7b0bb-9062-428e-9f0e-e8b250fd2cc8/isolated.sqlite']];
const report={checkedAt:new Date().toISOString(),readOnly:true,accounts:[]};
for(const [port,file]of cases){
 const before=JSON.parse(fs.readFileSync(path.join(root,'outputs/knight-basic-apply-20261018',port+'-before.json'),'utf8'));
 const db=new DatabaseSync(path.join(root,file),{readOnly:true});
 const rows=db.prepare('SELECT id,state FROM accounts ORDER BY id').all();db.close();
 assert.deepEqual(rows.map(r=>r.id),before.map(r=>r.id));
 for(const row of rows){
  const a=before.find(r=>r.id===row.id).state,b=JSON.parse(row.state);
  assert.deepEqual(b.party,a.party,port+' party');
  assert.deepEqual(b.heroes.map(h=>[h.id,h.uuid,h.job]),a.heroes.map(h=>[h.id,h.uuid,h.job]),port+' hero identities');
  for(const key of ['retiredClasses','fusionHistory','unlockedClasses'])assert.deepEqual(b[key],a[key],port+' '+key);
  for(const h of a.heroes){const actual=b.heroes.find(q=>q.id===h.id);
   for(const key of ['gear','skillRanks','equipment','source'])assert.deepEqual(actual[key],h[key],port+' hero '+h.id+' '+key);
   assert.ok(actual.level>=h.level&&actual.tier>=h.tier,port+' non-decreasing progression');
   // At a fixed level, the UI art update must not allocate or reset any stats.
   if(actual.level===h.level)assert.deepEqual(actual.statGrowth,h.statGrowth,port+' stat allocation '+h.id);
  }
  report.accounts.push({port,id:row.id,heroes:b.heroes.length,party:b.party,identitiesPreserved:true,gearAndSkillsPreserved:true,statAllocationsPreserved:true,fusionHistoryPreserved:true});
 }
}
fs.writeFileSync(path.join(root,'outputs/dragon-knight-reborn-20261018/save-preservation.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
