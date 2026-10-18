'use strict';
const Rules=require('./auto-dismantle-rules.js'),R=require('./loot-rules.js'),D=R.install(require('./game-data.js'));
const {createHash}=require('node:crypto');
function policy(s){try{return s.autoDismantle?Rules.normalize(s.autoDismantle.settings):Rules.defaults();}catch{return Rules.defaults();}}
// Normalizes the in-memory read without granting materials or changing any items.
function migrate(s){s.autoDismantle={...s.autoDismantle,settings:policy(s)};return s;}
function save(game,owner,s,args){
 const settings=Rules.normalize(args);s.autoDismantle={...s.autoDismantle,settings};
 return settings.enabled?'자동분해 켜짐 · 선택한 보관 기준을 새 사냥 장비에 적용합니다.':'자동분해 꺼짐 · 모든 새 장비를 보관합니다.';
}
function preview(game,owner,args){
 const settings=Rules.normalize(args),rows=game.db.prepare("SELECT * FROM items WHERE owner=? AND state='inventory' ORDER BY created DESC,id DESC LIMIT 500").all(owner);
 let dismantle=0;const reasons={},examples=[];
 for(const row of rows){const item={...row,options:JSON.parse(row.options)},decision=Rules.decide(item,D.items[item.definition],settings,R.definitions);if(decision.dismantle)dismantle++;else reasons[decision.reason]=(reasons[decision.reason]||0)+1;if(examples.length<6&&decision.dismantle)examples.push(D.items[item.definition].name);}
 return {examined:rows.length,dismantle,keep:rows.length-dismantle,reasons,examples};
}
// Only Inventory.loot calls this, immediately after rolling a new hunting drop.
// Existing inventory, crafted gear and challenge rewards never enter this path.
function processDrop(game,owner,s,item){
 migrate(s);const settings=s.autoDismantle.settings;if(!settings.enabled)return null;
 const row=game.item(owner,item.id);if(!row||row.state!=='inventory')return null;
 const full={...row,options:JSON.parse(row.options)},decision=Rules.decide(full,D.items[row.definition],settings,R.definitions);
 const auto=s.autoDismantle,stats=auto.stats??={dismantled:0,kept:0,materials:{shard:0,essence:0,sunstone:0}};
 if(!decision.dismantle){stats.kept++;return decision;}
 const changed=game.db.prepare("UPDATE items SET state='dismantled',item_revision=item_revision+1 WHERE owner=? AND id=? AND state='inventory' AND bound=0 AND locked=0 AND enhance=0").run(owner,item.id);
 if(!changed.changes)return null;
 const materials=R.salvage(D.items[row.definition]);
 for(const [id,n]of Object.entries(materials)){s.materials[id]=(s.materials[id]||0)+n;stats.materials[id]=(stats.materials[id]||0)+n;}
 stats.dismantled++;
 auto.history=[{name:D.items[row.definition].name,rarity:D.items[row.definition].rarity,time:game.now(),materials},...(auto.history||[])].slice(0,8);
 // The settings-save action keeps the full policy. Individual item records need
 // only its fingerprint and a compact summary to reconcile the applied policy.
 const settingsFingerprint=createHash('sha256').update(JSON.stringify(settings)).digest('hex'),settingsSummary={version:settings.version,enabled:settings.enabled,grades:[...settings.grades],keepSkills:settings.keepSkills,keepEffects:settings.keepEffects,keepHighRolls:settings.keepHighRolls,selectedOptions:Object.values(settings.thresholds).filter(n=>n!==null).length};
 game.record(owner,item.id,'auto-dismantle-'+item.id,'auto_dismantle',{definition:row.definition,materials,reason:decision.reason,settingsFingerprint,settingsSummary});
 return {...decision,materials};
}
module.exports={policy,migrate,save,preview,processDrop};
