# 학교·미션·창 전환 실제 플레이 오류 수정 — 2026-10-14

## 범위와 격리

학교, 일반 동료 모집, 교수 실습, 메뉴 이동, 장비 확인창의 실제 실행 경로를 점검했다. 새 콘텐츠나 별도 미션 상태를 추가하지 않았다. 서버의 지급·보상·미션 완료 판정은 변경하지 않았다.

실계정 DB `data/farming-v2.sqlite`를 열거나 변경하지 않았으며, 실행 중인 4177 서버에 요청하거나 재시작하지 않았다. 브라우저 검증은 별도 SQLite·서버·테스트 계정을 사용했다. 수동 검증 주소는 `http://localhost:52498/`였으며 검증 후 테스트 탭과 해당 서버만 종료했다.

## 확인한 원인과 수정

| 원인 | 수정 결과 |
| --- | --- |
| 교수 실습 화면이 완료된 항목도 진행 단계로 계속 렌더링하고, 완료 후 선택된 단계가 유지됨 | 첫 실습은 실제 보상 수령 `claimed`, 후속 실습은 보고 `reported` 후 완료 기록으로 이동. 다음 미완료 의뢰를 선택. 전부 끝나면 진행 영역을 숨김 |
| 일반 동료 모집의 영구 획득·영구 종료 카드가 진행 목록에 남음 | 서버의 `owned`/`retired`를 이용해 완료 기록으로 이동. 보상 수령 가능 `ready`는 진행 목록에 유지. 기존 링크는 해당 완료 기록을 열 수 있음 |
| 장비 강화 성공 후 다음 확인창을 자동으로 열며, 취소·동료 변경·화면 이동 뒤 도착한 응답이 창을 다시 열 수 있음 | 성공 후 확인창 종료. 추가 강화는 명시적 클릭. 요청 세대와 선택 문맥 검증, 중복 실행 방지, 실패 시 재시도 유지 |
| 이전 상세창의 지연된 `close` 이벤트가 새로 열린 상세창의 아이템 선택을 지울 수 있음 | 현재 창이 닫혀 있을 때만 이전 선택을 해제. 수정 전 실패/수정 후 통과하는 회귀 검사 추가 |
| Esc가 호스트의 비활성 취소 버튼을 우회해 처리 중인 창을 닫을 수 있음 | X와 Esc 모두 기존 호스트 취소 경로·잠금·포커스 복구를 따름 |
| 페이지 X에 대한 중복 소유, 늦게 만들어지는 메뉴 버튼의 오래된 접근성 상태, 취소한 설정/기록 이동 문맥 잔류 | 페이지 X 소유권 단일화. 메뉴 버튼을 매번 조회. 취소된 이동 문맥 제거. 실제 목적지에 맞게 복귀 문구 갱신 |
| 학교 진입 시 하단 ‘미션’ 대신 ‘메뉴’가 선택되고 이전 화면 스크롤이 유지됨 | 학교를 미션 내비게이션과 일치시킴. 실제 화면 변경 시 스크롤 초기화 및 진행 중 장비 견적 취소 |

반복 가능한 학교 증표 획득은 `모험 실습 · 반복`으로 구분했다. 완료 기록에는 새 지급 버튼을 만들지 않았다. 저장된 수락·보고·수령·영구 획득·영구 종료 기록을 삭제하거나 추정으로 바꾸지 않았다.

## 실제 수정·생성 파일

게임 루트 `C:/Users/tlfka/Documents/Codex/2026-10-01/tofh/outputs/IdleSavior/` 기준:

- 실행 파일 7개: `school-ui.js`, `school-ui.css`, `inventory-ui.js`, `dialog-chrome.js`, `game-window.js`, `fantasy-ui.js`, `farming-app.js`
- 검사·검사 보조 파일: `school-ui.test.cjs`, `school-continuation-browser.test.cjs`, `school-recruitment-browser.test.cjs`, `inventory-interaction.test.cjs`, **신규** `inventory-quote-lifecycle.test.cjs`, `inventory-async-state.test.cjs`, `dialog-chrome.test.cjs`, `premium-ui.test.cjs`, `illustration-lobby.test.cjs`, `professor-tutorial-test-helper.cjs`
- 이 보고서 `docs/PLAYABILITY_REPAIR_2026-10-14.md`
- 별도 검증 산출물: `outputs/ui-polish/playability-repair-20261014/`의 격리 실행 보조 코드, 실제 요청 기록, 스크린샷, 요약 JSON

브라우저 검사 보조 코드는 이미 선택된 숨겨진 탭을 다시 클릭하지 않도록 수정했다. 모의전 애니메이션 검사는 같은 프레임에서 조건 확인과 HP 표본을 함께 얻도록 수정했다. 기존 단계·HP 검증 기준은 낮추지 않았다.

## 실제 브라우저 진행 결과

두 격리 자동 브라우저 흐름 모두 PASS, 페이지 오류·콘솔 오류 0개:

1. 신규 계정 최초 선택·정상 모의전 → 첫 실습 수락 → 정상 전투 증표 → 건물·연구 → 보고·보상 수령 → 완료 기록.
2. 기존 `claim-character` 경로로 소서러 영입 → 진행 카드 제거·완료 카드 표시 → 교수 보고 → 다음 현장 실습 자동 선택 → 실제 보통 11라운드 완료 → 보고 → 세 실습 완료 기록.
3. SQLite·서버·브라우저 재시작 뒤 완료 기록 유지. 동일 수령 재요청 및 다른 키 재요청으로 이중 지급되지 않음.
4. 학교 의뢰를 수락하지 않은 계정도 기존 처치 조건으로 소서러 영입 가능. 기존 영구 획득 후 현재 보유 목록에 없는 경우, 영구 종료 경우, 기본 직업 전부 획득한 경우를 별도 경계조건 계정으로 확인.

자동 전체 플레이 계정에는 학교 증표를 직접 지급하지 않았다. 기존 진행 계정 경계조건 검사는 명시적인 별도 fixture이며 정상 신규 플레이 검증과 구분했다.

수동 브라우저에서도 실제 UI로 별도 계정을 검증했다:

| 단계 | 관찰 결과 |
| --- | --- |
| 정상 반복 전투 | 135 처치, 학교 증표 65개 획득. 직접 지급 없음 |
| 전투훈련장 발전 | 증표 65→55, 건물 0→1. 확인창 종료 |
| 공격력 연구 | 증표 55→50, 연구 0→1, 계정 공격력 보너스 +1%. 확인창 종료 |
| 첫 실습 보고·수령 | 증표 50→55, `claimed`, 완료 기록 이동 |
| 소서러 영입·교수 보고 | 기존 무료 영입 1명. 진행 목록에서 제거, 기록으로 이동, 다음 실습 선택 |
| 다음 현장 실습 | 정상 플레이로 저장된 보통 19라운드 진행 기록이 기존 정책대로 11라운드 목표를 충족. 보고 후 세 의뢰 기록, 추가 보상 없음 |
| 새로고침·학교 재진입 | 완료 기록 3개, 활성 교수 실습 버튼 0개, 증표 55 유지 |
| 학교 X·Esc, 메뉴 이동 | 로비 복귀, 열린 dialog 0개. 전투 canvas 1개 유지 |
| 장비 강화 연속 클릭 | 여행자의 검 +0→+1→+2. 골드 2,901→2,797→2,589. 매 성공 후 dialog 0개 |
| 장비 상세 재열기·X·Esc 취소 후 화면 이동 | 새 상세의 강화 버튼 정상, 취소로 +3 실행되지 않음. 골드 2,589·장비 +2 유지, 불필요한 창 없음 |

자동 흐름은 실제 수락 후 목표 지역을 새로 완료하는 경우를, 수동 흐름은 실제로 이미 진행한 지역 기록이 인정되는 경우를 각각 검증한다.

## 실행한 검사와 결과

- `node --test school-missions.test.cjs school-continuation.test.cjs school-rewards.test.cjs school-recruitment-flow.test.cjs school-mission-flow.test.cjs school-continuation-flow.test.cjs recruitment.test.cjs` — 학교 관련 6개 PASS. 기존 모집 정의 개수 단언 1개 FAIL(아래 참조).
- `node --test school-rules.test.cjs school-integration.test.cjs school-play-flow.test.cjs starter-selection.test.cjs starter-selection-flow.test.cjs` — 5개 PASS.
- `node --test illustration-lobby.test.cjs school-ui.test.cjs mission-ui.test.cjs inventory-quote-lifecycle.test.cjs inventory-interaction.test.cjs inventory-async-state.test.cjs dialog-chrome.test.cjs premium-ui.test.cjs companion-formation.test.cjs` — 9개 PASS.
- 상세창 close 경쟁 수정 후 `node --test inventory-async-state.test.cjs inventory-quote-lifecycle.test.cjs inventory-interaction.test.cjs dialog-chrome.test.cjs` — 4개 PASS. async 40, quote 45개 세부 검사.
- `node --test integration-v3.test.cjs` — PASS. 별도 실제 브라우저에서 117개 실행 스크립트, 정적 자원, 시작 화면, 장비 확인·판매, 필터·기존 화면·Phaser 확인.
- 마지막 상세창 수정 후 `node --test inventory-async-state.test.cjs integration-v3.test.cjs` — 2개 PASS, 건너뛴 검사 0개.
- `node school-continuation-browser.test.cjs` — PASS, 진행 단계 12개와 스크린샷 15장.
- `node school-recruitment-browser.test.cjs` — PASS, 신규 정상 플레이와 기존 기록/중복 수령/기존 링크 경계 검증, 스크린샷 6장.

중복 실행을 제외하면 관련 검사 파일 23개가 통과했다. 별도 기존 실패 `recruitment.test.cjs:5`는 활성 모집 정의 10개를 과거 34개로 가정하는 단언 `10 !== 34`이다. 이번 수정으로 정의 수를 바꾸거나 검사를 삭제·건너뛰지 않았고 이 실패는 남아 있다. 전체 프로젝트의 모든 검사를 다시 실행한 것은 아니다.

## 증거와 남은 범위

- `outputs/ui-polish/school-continuation-browser-20261013/report.json`
- `outputs/ui-polish/school-recruitment-browser-20261013/report.json`
- `outputs/ui-polish/playability-repair-20261014/manual-state.json`
- 대표 화면: `school-continuation-browser-20261013/15-continuation-completed.png`, `16-reconnected-continuation.png`, 수동 검증 폴더 `03-all-practices-after-reconnect.jpg`, `04-upgrade-success-closed.jpg`, `05-final-quote-cancelled.jpg`

실제 사용자 계정·4177에서의 플레이, 이번 범위 밖의 모든 직업·던전·소환·융합 전체 조합, 모바일 실기기는 **미검증**이다. 관련 회귀 검사와 격리 브라우저 흐름에서 새 충돌은 발견되지 않았다. 기존 모집 개수 검사 실패를 전체 게임 기능 실패나 전체 검사 통과로 바꿔 설명하지 않는다.

실행 코드 변경은 정적 JavaScript/CSS뿐이므로 서버 재시작은 필요하지 않다. 사용자가 실행 중 게임을 확인할 때 새로고침으로 최신 정적 UI를 읽으면 된다. 이번 작업에서는 실제 계정 화면의 새로고침도 수행하지 않았다.
