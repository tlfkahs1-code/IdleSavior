/* New Dragon Knight presentation pack. Combat and saved hero IDs stay server-owned. */
(function(root){
'use strict';
const data=root.DragonKnightRebornData,A=root.PhaserBattleAssets;
if(!data||!A)return;
// Keep the source geometry intact: the shared size table runs after this file.
const definition={...data.definition,actions:data.definition.actions};
A.atlases=(A.atlases||[]).filter(file=>file.texture!=='dragonknight-detail'&&!file.texture.startsWith('dragon-pack-'));
A.atlases.push(...data.atlases);
A.heroes['grandmaster:dragon']=definition;
const previousHeroKey=A.heroKey;
A.heroKey=function(hero){return hero?.job==='grandmaster'?'grandmaster:dragon':previousHeroKey?.(hero)??null;};
root.DragonKnightAnimationConfig=data.config;
root.DragonKnightRebornAssets={definition,version:'dragon-knight-reborn-v1',supports:hero=>hero?.job==='grandmaster'};
})(globalThis);
