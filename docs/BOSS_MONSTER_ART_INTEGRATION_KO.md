# 보스전 몬스터 아트 연결

기존 적 엔티티의 `id`와 보스 회차 패킷을 기준으로 Phaser 표시 스프라이트만 교체한다. 이름, 체력, 공격력, 전투 판정, 처치 진행도, 보상, 저장 데이터와 서버 API는 변경하지 않는다. 교수 튜토리얼과 무한룡 피해 시험도 기존 표시를 유지한다.

## 에셋 구성

- `Monster_20_Sprite_Atlases.zip`: 일반 몬스터 20종
- `Primordial_Bull_Boss.zip`, `Abyss_Sovereign_Boss.zip`, `Kaen_Boss_24Frames_v1.zip`, `IdleSavior_Boss_MagyeGunju_v1_0.zip`: 보스 4종
- 원본 투명 PNG 24장, 총 81,994,963 bytes. 원본 SHA-256과 포즈 경계·알파 메트릭은 같은 폴더의 `registry.json`, `frame-metrics.json`에 보관한다.
- 액션은 기존 Phaser `idle/walk/attack/skill/hurt/death` 경로에 맞춘다. 각 에셋은 고유한 발 기준점과 보스 표시 높이를 사용하고, 한 에셋 안에서는 프레임 확대율을 고정한다.

## 기존 엔티티와 외형 연결

| 새 외형 | 기존 엔티티 ID / 조건 |
| --- | --- |
| 수정 슬라임 왕, 포자 버섯인간 | `green_slime`, `mushroom` |
| 숲 고블린 약탈자, 강철엄니 오크 | `goblin`, `orc` |
| 서리 트롤 | `ogre`, `yeti` |
| 망령 리치, 공허 망령 | `dark_mage`, `skeleton`, `ghost`, `vampire`의 기존 지역별 표시 |
| 달그림자 늑대인간 | `werewolf` |
| 흑수정 아라크네 | `cyclops` |
| 비취 비늘 라미아 / 독안개 바실리스크 | 기존 `lizardman` ID의 지역별 표시 |
| 폭풍깃 하피 | `harpy`, 비행형 `bat` |
| 흑철 미노타우로스 / 태고의 우왕 | `minotaur`; 지옥 이상 보스는 우왕 외형 |
| 고목 엔트 | `ent` |
| 자수정 골렘 | `stone_golem` |
| 탐식 미믹 / 황금 갑충왕 | `mech_golem`; 지옥 이상 보스 및 고단수는 갑충왕 외형. 기존 유물 맵의 골렘 보스는 미믹 외형 |
| 심해 크라켄 | `kraken` |
| 새벽 와이번 | `phoenix`, `red_dragon` |
| 청람 진 / 카엔 | 기존 `demon`; 난이도에 따라 외형 선택 |
| 심연의 군주 / 마계 군주 | 기존 `demon_lord`; `abyss` 맵은 심연의 군주, 기존 지역 보스는 마계 군주 |

외형 선택은 보스전 패킷에서만 적용된다. 서버가 실제로 제공하는 기존 엔티티만 표시하며 새 보스나 지역은 만들지 않는다. 현재 Chromium 검증은 실제 격리 보스전의 고목 엔트와 해당 회차에 서버가 생성한 두 부하를 사용했다. 나머지 외형 연결은 ID·난이도·지역 조합 단위로 검사했다.

## 메모리와 재현

게임 시작 때 24장을 한꺼번에 읽지 않는다. 현재 보스 회차에 나타난 적의 시트만 동적으로 읽고, 로딩 중 Phaser 표시 시간을 잠시 멈춘다. 보스전 화면을 벗어나고 스프라이트가 더는 쓰지 않으면 해당 아틀라스와 애니메이션 정의를 해제한다.

```sh
npm run build:boss:art
npm run test:boss:art
node phaser-loader-lifecycle.test.cjs
node boss-phase3-browser.test.cjs
```
