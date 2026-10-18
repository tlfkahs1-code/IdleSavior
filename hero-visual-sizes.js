/* Idle alpha >32 bounds are measured once from the preserved native atlases.
   One fixed scale per class/tier keeps every authored action, pivot and split FX aligned.
   Low-tier chibi saints use a smaller fixed profile so their faces do not dominate the row. */
(function(root){
'use strict';
const A=root.PhaserBattleAssets;if(!A)return;
const sizes={
 "warrior:basic": {
  "displayScale": 1.24888771,
  "nameplateHeight": 156.9477,
  "idleVisibleHeight": 141.474,
  "idleBounds": {
   "left": -70.0002,
   "top": -142.9477,
   "right": 56.0001,
   "bottom": -1.4737,
   "width": 126.0003,
   "height": 141.474
  }
 },
 "warrior:mid": {
  "displayScale": 1.24888771,
  "nameplateHeight": 155.474,
  "idleVisibleHeight": 141.474,
  "idleBounds": {
   "left": -74.4212,
   "top": -141.474,
   "right": 67.7896,
   "bottom": 0,
   "width": 142.2108,
   "height": 141.474
  }
 },
 "warrior:high": {
  "displayScale": 1.27545979,
  "nameplateHeight": 157.7316,
  "idleVisibleHeight": 141.474,
  "idleBounds": {
   "left": -82.7773,
   "top": -143.7316,
   "right": 76.7572,
   "bottom": -2.2576,
   "width": 159.5345,
   "height": 141.474
  }
 },
 "mage:basic": {
  "displayScale": 1.15123118,
  "nameplateHeight": 129.1231,
  "idleVisibleHeight": 116.0087,
  "idleBounds": {
   "left": -35.4225,
   "top": -115.1231,
   "right": 33.6514,
   "bottom": 0.8856,
   "width": 69.0739,
   "height": 116.0087
  }
 },
 "mage:mid": {
  "displayScale": 1.15431522,
  "nameplateHeight": 129.423,
  "idleVisibleHeight": 116.0087,
  "idleBounds": {
   "left": -46.6105,
   "top": -115.423,
   "right": 50.9292,
   "bottom": 0.5857,
   "width": 97.5396,
   "height": 116.0087
  }
 },
 "mage:high": {
  "displayScale": 1.14860079,
  "nameplateHeight": 129.1335,
  "idleVisibleHeight": 116.0087,
  "idleBounds": {
   "left": -46.4717,
   "top": -115.1335,
   "right": 74.7057,
   "bottom": 0.8752,
   "width": 121.1774,
   "height": 116.0087
  }
 },
 "saint:high": {
  "displayScale": 1.10526563,
  "nameplateHeight": 155.5891,
  "idleVisibleHeight": 141.474,
  "idleBounds": {
   "left": -70.76,
   "top": -141.5891,
   "right": 89.5035,
   "bottom": -0.1151,
   "width": 160.2635,
   "height": 141.474
  }
 },
 "fallen:high": {
  "displayScale": 1,
  "nameplateHeight": 153.6125,
  "idleVisibleHeight": 141.474,
  "idleBounds": {
   "left": -72.5985,
   "top": -139.6125,
   "right": 65.8971,
   "bottom": 1.8615,
   "width": 138.4956,
   "height": 141.474
  }
 },
 "saint:1": {
  "displayScale": 1.26393015,
  "nameplateHeight": 134.9212,
  "idleVisibleHeight": 124.4971,
  "idleBounds": {
   "left": -53.6882,
   "top": -122.6012,
   "right": 77.7606,
   "bottom": 1.8959,
   "width": 131.4488,
   "height": 124.4971
  }
 },
 "saint:2": {
  "displayScale": 1.236444,
  "nameplateHeight": 121.4682,
  "idleVisibleHeight": 124.4971,
  "idleBounds": {
   "left": -80.1557,
   "top": -109.1482,
   "right": 88.6829,
   "bottom": 15.349,
   "width": 168.8386,
   "height": 124.4971
  }
 },
 "saint:3": {
  "displayScale": 1.236444,
  "nameplateHeight": 121.4682,
  "idleVisibleHeight": 124.4971,
  "idleBounds": {
   "left": -105.7373,
   "top": -109.1482,
   "right": 97.2101,
   "bottom": 15.349,
   "width": 202.9474,
   "height": 124.4971
  }
 },
 "fallen:1": {
  "displayScale": 1.79132547,
  "nameplateHeight": 135.0002,
  "idleVisibleHeight": 124.4971,
  "idleBounds": {
   "left": -77.4109,
   "top": -122.6802,
   "right": 84.7041,
   "bottom": 1.8169,
   "width": 162.1149,
   "height": 124.4971
  }
 },
 "fallen:2": {
  "displayScale": 1.72912667,
  "nameplateHeight": 134.2234,
  "idleVisibleHeight": 124.4971,
  "idleBounds": {
   "left": -85.5918,
   "top": -121.9034,
   "right": 99.4248,
   "bottom": 2.5937,
   "width": 185.0166,
   "height": 124.4971
  }
 },
 "fallen:3": {
  "displayScale": 1.79132547,
  "nameplateHeight": 135.0002,
  "idleVisibleHeight": 124.4971,
  "idleBounds": {
   "left": -98.2926,
   "top": -122.6802,
   "right": 95.1706,
   "bottom": 1.8169,
   "width": 193.4632,
   "height": 124.4971
  }
 },
 "fallen:4": {
  "displayScale": 1.77853028,
  "nameplateHeight": 134.0505,
  "idleVisibleHeight": 124.4971,
  "idleBounds": {
   "left": -103.2536,
   "top": -121.7305,
   "right": 103.0559,
   "bottom": 2.7666,
   "width": 206.3095,
   "height": 124.4971
  }
 },
 "fallen:5": {
  "displayScale": 1.50106136,
  "nameplateHeight": 134.4973,
  "idleVisibleHeight": 124.4971,
  "idleBounds": {
   "left": -82.7403,
   "top": -122.1773,
   "right": 88.9266,
   "bottom": 2.3199,
   "width": 171.6669,
   "height": 124.4971
  }
 },
 "fallen:6": {
  "displayScale": 1.41327998,
  "nameplateHeight": 134.633,
  "idleVisibleHeight": 124.4971,
  "idleBounds": {
   "left": -82.2701,
   "top": -122.313,
   "right": 107.0238,
   "bottom": 2.1842,
   "width": 189.2939,
   "height": 124.4971
  }
 },
 "fallen:7": {
  "displayScale": 1.41327998,
  "nameplateHeight": 134.633,
  "idleVisibleHeight": 124.4971,
  "idleBounds": {
   "left": -101.9275,
   "top": -122.313,
   "right": 96.8311,
   "bottom": 2.1842,
   "width": 198.7586,
   "height": 124.4971
  }
 },
 "priest:basic": {
  "displayScale": 1.50599542,
  "nameplateHeight": 154.0718,
  "idleVisibleHeight": 132.9856,
  "idleBounds": {
   "left": -53.7226,
   "top": -140.9118,
   "right": 66.0524,
   "bottom": -7.9263,
   "width": 119.7751,
   "height": 132.9856
  }
 },
 "priest:mid": {
  "displayScale": 1.61482466,
  "nameplateHeight": 153.0539,
  "idleVisibleHeight": 132.9856,
  "idleBounds": {
   "left": -58.7209,
   "top": -139.8939,
   "right": 68.2198,
   "bottom": -6.9083,
   "width": 126.9408,
   "height": 132.9856
  }
 },
 "priest:high": {
  "displayScale": 1.40672586,
  "nameplateHeight": 151.5265,
  "idleVisibleHeight": 132.9856,
  "idleBounds": {
   "left": -56.1153,
   "top": -138.3665,
   "right": 70.7206,
   "bottom": -5.3809,
   "width": 126.8359,
   "height": 132.9856
  }
 },
 "archer:basic": {
  "displayScale": 1.20403404,
  "nameplateHeight": 149.8236,
  "idleVisibleHeight": 141.474,
  "idleBounds": {
   "left": -60.8363,
   "top": -135.8236,
   "right": 72.8114,
   "bottom": 5.6504,
   "width": 133.6478,
   "height": 141.474
  }
 },
 "spellblade:basic": {
  "displayScale": 0.96724025,
  "nameplateHeight": 150.6378,
  "idleVisibleHeight": 141.474,
  "idleBounds": {
   "left": -62.0696,
   "top": -136.6378,
   "right": 45.8532,
   "bottom": 4.8362,
   "width": 107.9229,
   "height": 141.474
  }
 },
 "knight:basic": {
  "displayScale": 1.44390692,
  "nameplateHeight": 149.8947,
  "idleVisibleHeight": 141.474,
  "idleBounds": {
   "left": -65.0913,
   "top": -135.8947,
   "right": 76.3827,
   "bottom": 5.5793,
   "width": 141.474,
   "height": 141.474
  }
 },
 "knight:mid": {
  "displayScale": 1.55329381,
  "nameplateHeight": 149.4721,
  "idleVisibleHeight": 141.474,
  "idleBounds": {
   "left": -80.0257,
   "top": -135.4721,
   "right": 82.8838,
   "bottom": 6.0019,
   "width": 162.9095,
   "height": 141.474
  }
 },
 "knight:high": {
  "displayScale": 1.29223602,
  "nameplateHeight": 150.4808,
  "idleVisibleHeight": 141.474,
  "idleBounds": {
   "left": -71.9259,
   "top": -136.4808,
   "right": 64.7927,
   "bottom": 4.9932,
   "width": 136.7186,
   "height": 141.474
  }
 },
 "grandmaster:dragon": {
  "displayScale": 1.4121361,
  "nameplateHeight": 184.8299,
  "idleVisibleHeight": 170.8299,
  "idleBounds": {
   "left": -99.1915,
   "top": -170.8299,
   "right": 100.4161,
   "bottom": 0,
   "width": 199.6076,
   "height": 170.8299
  }
 },
 "high-priest": {
  "displayScale": 1.62054983,
  "nameplateHeight": 152.557,
  "idleVisibleHeight": 141.474,
  "idleBounds": {
   "left": -68.5493,
   "top": -138.557,
   "right": 35.0039,
   "bottom": 2.917,
   "width": 103.5531,
   "height": 141.474
  }
 },
 "rpg:paladin": {
  "displayScale": 1,
  "nameplateHeight": 156.1885,
  "idleVisibleHeight": 141.474,
  "idleBounds": {
   "left": -75.0241,
   "top": -142.1885,
   "right": 77.8822,
   "bottom": -0.7145,
   "width": 152.9062,
   "height": 141.474
  }
 },
 "rpg:shaman": {
  "displayScale": 1,
  "nameplateHeight": 156.1995,
  "idleVisibleHeight": 141.474,
  "idleBounds": {
   "left": -68.9232,
   "top": -142.1995,
   "right": 79.8058,
   "bottom": -0.7255,
   "width": 148.7291,
   "height": 141.474
  }
 },
 "sd:priest": {
  "displayScale": 1,
  "nameplateHeight": 155.474,
  "idleVisibleHeight": 141.474,
  "idleBounds": {
   "left": -77.1676,
   "top": -141.474,
   "right": 77.9715,
   "bottom": 0,
   "width": 155.1391,
   "height": 141.474
  }
 },
 "sd:swordsaint": {
  "displayScale": 1,
  "nameplateHeight": 155.474,
  "idleVisibleHeight": 141.474,
  "idleBounds": {
   "left": -73.1485,
   "top": -141.474,
   "right": 64.3064,
   "bottom": 0,
   "width": 137.4549,
   "height": 141.474
  }
 },
 "raphael": {
  "displayScale": 1,
  "nameplateHeight": 155.748,
  "idleVisibleHeight": 142.4787,
  "idleBounds": {
   "left": -73.066,
   "top": -141.748,
   "right": 67.9514,
   "bottom": 0.7307,
   "width": 141.0173,
   "height": 142.4787
  }
 }
};
const monsterBounds={
 "slime": {
  "left": -39.2636,
  "top": -82.9818,
  "right": 44.7364,
  "bottom": 0,
  "width": 84,
  "height": 82.9818
 },
 "demon": {
  "left": -48.0779,
  "top": -83.0327,
  "right": 45.4221,
  "bottom": -0.0327,
  "width": 93.5,
  "height": 83
 },
 "mushroom": {
  "left": -45.5265,
  "top": -81.4941,
  "right": 44.9735,
  "bottom": 0.0059,
  "width": 90.5,
  "height": 81.5
 },
 "bat": {
  "left": -57.8689,
  "top": -83.2131,
  "right": 54.6311,
  "bottom": -0.2131,
  "width": 112.5,
  "height": 83
 },
 "goblin": {
  "left": -39.4221,
  "top": -83.799,
  "right": 41.5779,
  "bottom": 0.201,
  "width": 81,
  "height": 84
 },
 "skeleton": {
  "left": -49.4158,
  "top": -83.4421,
  "right": 52.5842,
  "bottom": -0.4421,
  "width": 102,
  "height": 83
 },
 "golem": {
  "left": -50.0621,
  "top": -83.3698,
  "right": 51.4379,
  "bottom": 0.1302,
  "width": 101.5,
  "height": 83.5
 },
 "wolf": {
  "left": -44.9846,
  "top": -82.1154,
  "right": 52.5154,
  "bottom": -0.1154,
  "width": 97.5,
  "height": 82
 }
};
for(const [key,size]of Object.entries(sizes))if(A.heroes[key])Object.assign(A.heroes[key],size);
for(const [key,bounds]of Object.entries(monsterBounds))if(A.monsters[key])A.monsters[key].idleBounds=bounds;
root.HeroVisualSizes=sizes;
root.ActorVisualPalette=Object.freeze({hero:0xe9e5dc,enemy:0xe2dbcf,shadow:0x15211e,hpHero:0x92ad91,hpEnemy:0xb37572});
})(globalThis);
