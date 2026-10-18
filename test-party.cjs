const E=require('./engine');
module.exports=function(){const s=E.fresh();s.heroes.push({id:2,job:'mage',tier:1,level:1,xp:0,growth:0,cooldown:4},{id:3,job:'archer',tier:1,level:1,xp:0,growth:0,cooldown:2});s.party=[1,2,3];s.nextId=4;return s;};
