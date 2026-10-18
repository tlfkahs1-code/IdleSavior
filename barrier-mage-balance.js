/* Initial tuning for the new free Barrier Mage. Values remain separately adjustable. */
(function(root){'use strict';const config={version:1,trial:true,job:'barrier_mage',recruitLevel:35,baseAttack:14,baseHp:125,cooldown:8,weights:[0,5,30,30,35],spells:[
 {name:'룬 탄환',animation:'rune_bolt',level:1,multiplier:1.6},
 {name:'결계 전개',animation:'barrier_circle',level:15,multiplier:0,shield:.12,team:true},
 {name:'다중 보호막',animation:'shield_panels',level:30,multiplier:0,shield:.20,team:true},
 {name:'결계 공명',animation:'layered_rings',level:35,multiplier:0,attackBuff:.12,buffSeconds:5,team:true},
 {name:'봉인 수정',animation:'seal_crystals',level:50,multiplier:2.1,aoe:true,curse:.12},
 {name:'수호의 대결계',animation:'guardian_dome',level:60,multiplier:0,healing:1.2,shield:.30,team:true,ultimate:true}
]};root.BarrierMageBalance=config;if(typeof module!=='undefined'&&module.exports)module.exports=config;})(globalThis);
