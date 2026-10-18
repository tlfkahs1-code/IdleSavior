# 학교 콘텐츠 실제 플레이 흐름 복구 · 2026-10-13

기존 학교를 보완했다. 새 학교·시설·연구·던전·교수 미션·재화를 만들지 않았다. 두 시설/세 연구, 첫 학교 화면 구성, 기존 일러스트와 상단·하단 내비게이션, 비용·상한·증가량을 유지한다.

## 실제 원인과 수정

1. 건물 비용/조건과 연구 조건은 DOM에 있었지만 `school-ui.css`의 후반 규칙이 숨겼다. 획득 안내도 기본적으로 접힌 상세 정보 안에 있었다. 필요한 정보와 기존 획득 버튼을 기본 화면에 표시한다.
2. 학교 전용 스타일이 기존 닫기 X를 포함하는 화면 바를 숨겼다. 원래 X만 다시 클릭 가능하게 했다. 장식 프레임·배경은 원래부터 `pointer-events:none`이며, 실제 브라우저 클릭으로 확인했다.
3. 호스트 요청 완료 시 전체 학교가 busy 상태에서 즉시 벗어나지 않았고, 실패 이유는 토스트로만 소비됐다. 요청 시작/종료에 학교 상태를 다시 계산하며, 학교 요청에 한해 정확한 서버 실패 이유를 돌려준다.
4. 실제 서버에는 60초 보스 강화 제한이 있었으나 학교 조회 화면은 잠금 이유를 전달하지 않았다. 서버 조회와 직접 강화 함수도 동일한 제한을 표시/검증한다. 재료 부족/선행 건물/연구 상한/최대 레벨 검증은 유지한다.
5. 연구 강화에서 `battle=null`을 설정하여 진행 중 적/파티가 재구성될 수 있었다. 공통 능력치만 갱신하고 현재 전투, 적 체력, 절대 파티 체력, 보호막·타이머·진행을 보존한다. 최대 체력이 늘어도 현재 체력을 채우지 않는다.
6. 멱등 응답의 저장된 JSON을 읽으면 WeakMap 계정 연구 연결이 사라졌다. 응답 캐릭터를 기존 학교 객체에 다시 bind한다.
7. 실제 화면에서 전투 전용 하단 메뉴가 학교의 원래 내비게이션 밑에 중복 노출됐다. 학교 범위에서만 전투 메뉴를 숨겼다.

학교 화면은 실제 DOM 버튼/텍스트이며 통이미지 UI가 아니다. 사진은 배경/시설 장식이다. 라이브 서버의 정적 `/`, `school-ui.js`, `school-ui.css`, `farming-app.js`가 이 폴더의 수정 파일과 동일하고 `no-cache`로 제공되는 것도 확인했다. 실제 계정 `/api/state`는 호출하지 않았다.

## 획득 경로와 기존 임시 설정

`school-reward-config.cjs`의 기존 설정을 유지한다: **journey 지역 탐험의 실제 몬스터 10처치마다 학교 증표 5개**. 새로운 던전 클리어 보상을 중복 추가하지 않았다. 특별 던전 relic/abyss/damageboss에서는 지급하지 않는다. 최종 밸런스가 아니다.

진입: 메뉴 → 학교 → 지역 탐험으로 이동 → 보통 / 마물의 숲 1라운드 → 이 라운드 반복 사냥. 획득 안내는 초반 지역을 로컬로 미리 선택하며, 도전/반복 사냥을 직접 누르기 전에는 실제 사냥 경로를 바꾸지 않는다. 모든 journey 지역도 같은 기존 지급 대상이다.

기존 `Economy.settle` → `IdleEngine.tick`의 실제 처치 증가분 → `SchoolRewards.award` → 트랜잭션 저장/보상 ledger를 재사용한다. 학교 전용 `school.materials.academy_token`을 사용한다. 서버가 지급한 최근 획득 결과와 현재 보유량을 학교 화면에 표시한다. 학교 증표를 장비 아이템/정수로 바꾸지 않았다.

기존 건물 비용: 다음 건물 레벨 ×10개, 최대3레벨. 연구 비용: 다음 연구 레벨 ×5개, 최대6레벨, 건물1레벨당 연구2레벨까지. 연구1레벨당 해당 효과 +1%. 모두 기존 임시 설정을 그대로 유지했다.

## 전체 플레이 검증

HTTP 흐름과 실제 Chromium 브라우저 흐름을 각각 새 임시 SQLite/서버/테스트 계정에서 실행했다. 정상 흐름에서는 증표·처치·장비·레벨을 직접 지급/수정하지 않았다. 테스트용 경과 시간을 진행시켜 실제 엔진의 정상 전투 판정을 받았다. 경계조건·장비 제작 테스트에서만 별도 격리 fixture를 사용한다.

| 단계 | 실제 결과 |
|---|---|
| ① 학교 0개 진입 | 건물/연구0, 부족·잠금 버튼, 필요10/보유0 표시 |
| ② 이유·획득 방법 | 보이는 획득 안내와 실제 지역 이동 버튼, 기존 X 확인 |
| ③ 기존 사냥 진입 | 마물의 숲1라운드 반복 사냥 실제 버튼 실행 |
| ④⑤ 획득·정상 반복 | 실제90처치/테스트 경과90초로45개 획득, 보상 기록9개 |
| ⑥ 건물 발전 | 전투훈련장/마법연구동 각각1레벨, 각10개 차감 |
| ⑦ 연구 강화 | 공격력2레벨, 체력/스킬 피해 각각1레벨 |
| ⑧ 차감·능력치 | 총45개 소비, 잔액0; 보너스 공격력2%/체력1%/스킬 피해1% |
| ⑨ 재접속 | 실제 새로고침, SQLite/서버 재시작, 새 브라우저 세션에서 유지 |

같은 Lv.4 파이터/장비의 강화 전후: 공격력27→28, 최대 체력167→169, 스킬 계수1.4→1.414. 실제 현재 체력은167 유지. 공격력1레벨의 +1%는 정수 반올림 때문에27에 그대로 보일 수 있어2레벨까지 비교했다. 수치를 바꾸어 이를 숨기지 않았다.

재료 부족/잠금/잘못된 요청/다른 내용의 동일 키는 거부되어 저장이 변하지 않는다. 같은 강화 요청을 재전송하면 추가 차감되지 않는다. 같은 완료 시간 재조회/새로고침/재접속에서 보상이 늘지 않고, 새로운 정상 반복에는 다시 지급된다. 반복 능력치 계산, 13출시 직업·대기·신규 미션 획득·융합, 장비 비교·자동 장착·전투력과 stale quote를 별도 회귀 검증했다. 골드·경험치 획득과 모든 장비 UUID/상태를 보존한다.

실제 브라우저는 설치된 Chrome을 **새 테스트 프로필**로 실행했으며 기존 로그인 Chrome/Edge와 연결하지 않았다. 테스트 서버 외 요청도 차단했다. 1600×1000 가로 화면, 실제 버튼·확인창·요청 중 잠금·Esc·X·탭·잔액을 검증했고 콘솔/페이지/요청 오류0이다. 다른 실기기·세로 화면·장기 경제 밸런스는 검증하지 않았다.

## 테스트와 과거 integration 오류

- `node --test school-rules.test.cjs school-integration.test.cjs school-ui.test.cjs school-rewards.test.cjs school-play-flow.test.cjs`: 5파일 PASS, UI152검사, 서버10그룹.
- `node school-browser-flow.test.cjs`: 실제 브라우저 전체 흐름 PASS, 화면6장.
- `node integration-v3.test.cjs`: 실제 격리 브라우저 PASS, 실제114스크립트/148리소스, 보안·비교·판매·필터·제작·fallback·10슬롯·Phaser 검증.
- `node --test equipment-compare.test.cjs auto-equip.test.cjs combat-power.test.cjs item-combat.test.cjs party-limit.test.cjs party-formation.test.cjs phaser-timeline.test.cjs world-map-ui.test.cjs adventure-presentation.test.cjs skill-vfx-coverage.test.cjs`: 관련10파일/29테스트 PASS, fail/skip0.

위 명령은 번들 Node24+로 실행했다. `npm run test:school`, `npm run test:school:browser`도 같은 학교 명령을 제공한다. 브라우저 테스트의 Playwright/실행 파일은 이 환경의 번들/기존 설치를 사용하며 환경 변수 `IDLESAVIOR_PLAYWRIGHT`, `IDLESAVIOR_TEST_BROWSER`로 지정 가능하다.

기존 integration 실패는 가짜 DOM의 `createElement` 누락이었다. 이어서 발견된 숨긴 체크박스 접근과 유니크 제작 기대값도 오래된 테스트 가정이었다. 실제 물품 정리 동선을 사용하고, 현재 신화 전용 제작의 저레벨 잠금/정확한10개 대상/유니크 클라이언트·서버 거부/실제 확인창을 더 엄격히 검증했다. 검증을 삭제하거나 skip하지 않았다. 전체 역사적 `verify-v3`의 모든 무관한 테스트를 실행한 것은 아니다.

## 변경 파일

게임: `school-ui.js`, `school-ui.css`, `school-system.js`, `school-rewards.cjs`, `economy.cjs`, `farming-app.js`.

검증 수정: `school-ui.test.cjs`, `school-rules.test.cjs`, `school-integration.test.cjs`, `school-rewards.test.cjs`, `integration-v3.test.cjs`. 신규: `school-play-flow.test.cjs`, `school-browser-flow.test.cjs`. 테스트 명령: `package.json`, `verify-v3.cjs`.

문서: 이 파일. 기록: `../ui-polish/school-playflow-audit-20261013.json`, `../ui-polish/school-browser-20261013/report.json`, `../ui-polish/school-playable-completion-20261013.json` 및 기존 작업 상태 JSON. 위 기록 경로는 게임 폴더 기준이다.

원본 보존: `backups/school-flow-root-20261013-210602`, `backups/school-playable-ui-20261013`, `backups/school-backend-confirmed-20261013-210234`.

## 실행·미검증 한계

실제 게임 폴더는 `C:/Users/tlfka/Documents/Codex/2026-10-01/tofh/outputs/IdleSavior`, 진입은 `server-v2.cjs` → `game-v2.html`이다. Node24+로 `node server-v2.cjs` 또는 `npm start`, 주소는 `http://127.0.0.1:4177/`.

기존4177서버를 정상 종료 후 이 폴더에서 재시작하고 브라우저를 강력 새로고침하면 새 서버 모듈/UI가 함께 적용된다. 실제 계정 서버는 이번에 재시작하지 않았다: 시작 시 Economy 생성자가 실제 저장을 정규화하고 쓰므로 실계정 DB 변경 금지 범위를 지켰다. 실제 계정에 대한 증표 지급/조회/마이그레이션을 실행하지 않았다. **격리된 최신 코드의 전체 흐름은 검증했지만, 현재 실제 계정 서버의 새 백엔드 반영은 정상 재시작 전까지 미완료**이다.

교수진/상점의 기존 후속 표시, 신규 시설/연구/던전/교수 미션, 최종 밸런스 확정은 이번에 구현하지 않는다.
