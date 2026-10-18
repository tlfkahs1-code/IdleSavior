# 캐릭터별 스킬 포인트와 투자

## 적용 범위

현재 공개된 13직업의 실제 스킬 정의를 사용한다. 기존 레벨에 따른 스킬 자동 해금과 순환 시전은 유지하며 포인트는 해금된 기술의 강화와 패시브 수련에 쓴다. 스킬 투자 0인 캐릭터는 이전과 같은 공격력·체력·전투 판정을 사용한다.

캐릭터마다 Lv.2부터 레벨당 1포인트를 얻는다. 지급량은 저장된 `level - 1`(최대 299)로 계산하며 따로 누적 지급 카운터를 사용하지 않는다. 기존 고레벨 캐릭터도 현재 레벨에 해당하는 포인트를 사용할 수 있으며, 부재 중 여러 번 레벨업하거나 재접속·상태 조회를 반복해도 중복 지급하지 않는다. JSON 캐릭터의 `skillRanks`에 투자 결과를 저장하고 `skillPoints`는 지급·사용·남은 포인트를 다시 계산한 표시 값이다.

## 트리와 전투 효과

| 분기 | 노드 | 포인트당 실제 효과 | 최대 랭크 |
|---|---|---|---:|
| 전투 기술 | 기존 개별 액티브 스킬 | 해당 스킬의 위력 +5% | 20 |
| 전투 숙련 | 공격 숙련 | 최종 공격력 +1% | 75 |
| 전투 숙련 | 집중 수련 | 스킬 재사용 시간 −0.4% | 75 |
| 생존 수련 | 생명 수련 | 최종 최대 체력 +2% | 75 |

각 투자 비용은 1포인트다. 액티브는 원래 해금 레벨이 필요하며 해금 레벨 순서의 앞 기술 1랭크를 선행 조건으로 한다. 집중 수련은 Lv.15와 공격 숙련 3랭크가 필요하다. 선행 조건은 투자 조건이며 기존 스킬 자동 해금을 막지 않는다.

액티브 위력은 피해·치유 계수, 보호막·흡수·공격 축복·저주·부활 비율 및 속박 시간에 적용한다. 원래 효과가 없는 항목을 새로 만들지 않는다. 보호막/부활 비율 100%, 흡수/저주 60%, 공격 축복 50%, 속박 5초 상한을 사용한다. 장비의 스킬 레벨 보너스는 투자 강화 뒤에 기존 규칙대로 적용한다. 파이터·나이트·클레릭·소서러의 상위 기술로 교체되는 구조에서는 이전 기술에 쓴 랭크가 현재 상위 기술에도 합산되어 투자 효과를 보존한다.

공격·체력 수련은 기존 레벨·직업 단계·장비와 드래곤나이트 기본 패시브 계산 뒤 최종 값에 곱한다. 집중 수련은 장비의 재사용 시간 감소·시전 속도와 곱해서 적용한다. 전투 판정은 1초 단위지만 재사용 시간의 소수 잔여를 다음 시전에 넘겨 작은 감소도 장기 시전 횟수에 반영한다. 한 캐릭터는 초당 최대 한 번 시전한다. 전투력은 이 평균 시전 간격을 사용한다. 정수 경계의 부동소수점 오차만 보정하며 실제 4.01초를 4초로 잘라내지 않는다.

투자/초기화는 다음 전투에 즉시 반영되도록 현재 전투 객체와 오래된 이벤트를 초기화한다. 골드·장비·출전 구성·캐릭터 UUID·영구 종료 기록은 변경하지 않는다. 전체 스킬 초기화는 명시적 요청으로 무료 진행하며 사용한 포인트를 전부 돌려준다. 무한룡의 60초 도전 중에는 투자/초기화를 막는다.

## 서버 계약

- `GET /api/state`와 모든 정상 액션 응답의 `skillProgression`은 `{version:1, pointsPerLevel:1, heroes:[...]}`를 반환한다. 각 캐릭터의 지급량·사용량·남은량·랭크·보너스·노드 투자 가능 여부와 거부 이유가 포함된다.
- `GET /api/skills`는 세션 소유 캐릭터 전체 목록을 반환한다. `?hero=1`처럼 캐릭터를 지정하면 `{version:1,pointsPerLevel:1,hero:...}`를 반환한다. 이 읽기 API는 진행 정산이나 DB 변경을 수행하지 않는다.
- `POST /api/action`에 `{key,type:'skill-invest',args:{heroId,nodeId,expectedRank}}`를 보낸다. 서버는 보유 캐릭터, 노드의 직업, 현재 랭크, 레벨, 선행 랭크, 최대 랭크, 남은 포인트를 검증한다. `expectedRank`는 반드시 정수이며 실제 현재 랭크와 같아야 한다.
- 초기화는 `{key,type:'skill-reset',args:{heroId}}`다.
- 기존 `BEGIN IMMEDIATE`, 계정별 멱등 요청 키, 내용 해시와 작업 원장을 그대로 사용한다. 같은 요청 재전송은 한 번만 처리하며, 다른 키의 오래된 랭크 요청도 거부한다. 실패 시 진행 정산을 포함한 트랜잭션 전체를 되돌린다.

공유 정의는 `skill-tree-data.js`, 서버 검증은 `skill-progression.cjs`에 분리했다. 브라우저는 기존 직업/스킬 정의 로딩 후 엔진 전에 공유 파일을 불러온다. 전투력 캐시는 투자 랭크를 포함하고 장비 비교/자동 장착은 같은 강화된 스킬·능력치를 사용한다. 자동 장착 확인 사이에 투자 상태가 달라지면 예전 추천을 다시 확인하도록 거부한다.

## 검증

`node skill-progression.test.cjs`는 모든 공개 직업 정의, 0포인트 전체 전투 이벤트 보존, 실제 피해·치유·보호막·공격 축복·시전 주기 변화, 전투력 캐시, 자동 장착 추천 반영/오래된 추천 거부, 레벨 지급량, 잘못된 인자/보유권/선행 조건/랭크/예산 검증, 멱등 요청, 재접속/저장 보존, 무료 초기화, 도전 잠금과 HTTP 세션/출처 검증을 확인한다. SQLite 검증은 OS 임시 디렉터리에서만 실행한다.

기존 `combat-power.test.cjs`, `item-combat.test.cjs`, `equipment-compare.test.cjs`, `auto-equip.test.cjs`, `party-formation.test.cjs`, `recent-character.test.cjs`, `saints.test.cjs`, `dragonknight.test.cjs`도 통과했다. 기존 `progression.test.cjs`는 현재 중단된 도적/옛 그레이트마스터 합성과 삭제된 아이템 조건을 기대하여 실패하는 구형 테스트다.

## Live screen and controls

Menu → 스킬 opens the transparent skill screen; 동료 → 스킬 → 스킬 트리 opens the same screen for the selected companion. Choose a node to see current/next investment, unlock level and prerequisites, then 강화 · 1 SP. 투자 초기화 asks for confirmation and returns that companion's allocated points for free. Existing automatically unlocked spells remain usable at rank zero. Character image readiness invalidates the thumbnail cache; the hidden screen performs only the lightweight point badge update.

The screen uses skill-tree-ui.js / skill-tree-ui.css with the existing local font, lobby background, menu routing and dialog X/Escape behavior. Existing skill sheet frames and pack icons are reused. A small landscape viewport uses vertical scrolling without horizontal overflow; portrait development remains deferred. skill-growth-preview.js adds a pure, one-point before/after preview using current equipment and actual combat formulas. Healing is nominal healing before missing-HP capping; skill damage coefficients do not promise effective damage against every enemy.

Settings → 스킬 이펙트: 화려하게 / 간소하게 / 끄기. Reduced motion stays supported. Quality controls affect presentation only.

## Executed browser verification

- Isolated temporary SQLite fixture at localhost:4188: saint 79→78 SP, rank 0→1, next prerequisite available; retained 78 SP after reload. Dragon Knight had a separate 89 SP budget; its second skill stayed locked until first rank; first investment reduced to88; cancel/Escape kept88; confirmed free reset returned89. Live user points were not spent.
- Actual save at127.0.0.1:4177: Lv300 heroes show299 SP and Lv295 heroes294 SP. Selected fallen hero, owned roster, tree icons and detail matched. No browser warnings/errors were captured during the checked session.
- Actual native battle: high quality, observed23 cast /22 impact records and2 live skill objects during a cast; target records advanced through the real judgment phase. Off cleared live skill objects to0; low displayedlow andhigh was restored. Screenshots in ../ui-polish/skill-tree-live-20261012.png and skill-effects-live-20261012.png.
- 844×390 landscape: no document or skill-page horizontal overflow; investment control width184px. Default live viewport1101×930 also had no horizontal overflow. Temporary viewport override was reset.
- Native FX, skill progression, premium menu, hidden companion render, dialog and lobby routing suites passed. Backend checks use temporary databases and cover actual damage/heal/shield/buff/cadence, idempotency and save preservation.

## Verification limits

Long-term balance and every class/skill combination in the browser were not exhaustively played. Automated tests cover all13 released classes and newer pack effects. Legacy progression fixtures reference retired classes; legacy provided-fx expiry targets the unused Canvas path. presentation.test.cjs has an existing boss-cadence assertion failure: both the saved pre-change engine and current engine returnfalse for the second-packet preparation/third-packet strike fixture. These failures were not hidden or repaired as part of this feature.

Before restarting the actual server, SQLite and existing WAL/SHM files were copied to backups/skills-live-20261012-2300 without resetting progress. Server is running on4177.
