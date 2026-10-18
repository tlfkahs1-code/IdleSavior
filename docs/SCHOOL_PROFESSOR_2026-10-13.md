# 정준권 교수의 첫 학교 실습

기존 학교에 일회성 `first_school_practice` 미션을 연결했다. 별도 학교, 신규 시설·연구·재화·던전, 교수 원화·대사·영상은 만들지 않았다. 기존 직업 획득 미션과 학교 비용·상한·효과를 유지한다. 기존 첫 학교 배경과 내비게이션에 작은 교수 안내 영역을 추가했다.

## 실제 동작과 저장

학교 → 교수진 또는 학교의 **정준권 교수 / 첫 학교 실습** 영역에서 수락한다. 현재 목표와 완료 여부, 현재 목표의 서버 비용·보유 증표·연구 조건·제한 이유, 증표 획득 방법을 표시한다. 탐험·학교·훈련장·연구 이동 버튼을 연결했다. 재료 부족 상태에서도 탐험 이동은 가능하다.

목표는 기존 지역 탐험 전투 완료 → 전투훈련장 Lv.1 이상 → 공격력 또는 체력 연구 Lv.1 이상 → 학교에서 보고 → 보상 수령이다. 현재 증표 획득 대상은 `school-reward-config.cjs`의 `journey`, 즉 **지역 탐험 → 보통 → 마물의 숲 → 1라운드 반복 사냥**이다. 이것은 별도 유물/심연 던전 완료 보상으로 바꾼 것이 아니다. 기존 정상 전투의 몬스터 무리 처치 완료를 서버가 판정하며, 기존 10마리 처치당 증표5개 지급 규칙을 유지한다. 전투 1회 완료로 첫 목표를 인정하더라도 강화 비용을 충당하려면 정상 사냥을 반복해야 한다.

학교 계정 상태 `school.missions.first_school_practice`에 수락·진행·보고·수령 기록을 저장한다. 기존 실제 건물/연구 레벨이0보다 높으면 실적으로 인정한다. 최대 레벨 계정에도 추가 강화를 요구하지 않는다. 이전 누적 처치 수나 최근 증표 획득 수량만으로 과거 전투 완료를 추정하지 않는다. 이 기능 추가 이후 실제 완료한 전투는 `school.missions.journeyCompletion`에 완료 수와 고유 전투 sequence로 기록하며, 수락 전의 이 검증 가능한 기록은 인정한다.

`POST /api/action`의 `school-mission` 작업과 `{id,verb}`만 허용한다. `verb`는 accept/report/claim이다. 클라이언트 완료·보상 수치 제출은 거부한다. 기존 SQLite BEGIN IMMEDIATE 트랜잭션과 operations 요청 키/내용 해시를 재사용한다. 보상 지급·수령 완료·전용 ledger 이력이 같은 트랜잭션에서 저장된다. 같은 키 재시도에는 원래 결과를 반환하며, 다른 키로 재수령해도 서버가 거부한다.

보상은 `school-mission-config.cjs`의 **학교 증표5개, 개발용 임시값**이다. 기존 강화 비용과 정기 사냥 보상은 기존 설정 파일에 그대로 있다. 증표 직접 지급, 무료 강화, 목표 강제 완료 버튼은 없다. 보상은 계정 학교 재화에만 더하며 캐릭터 성장/SP/장비/파티/융합 상태를 수정하거나 전투를 재구성하지 않는다.

## 실제 수정·생성한 파일

수정:
- `economy.cjs`: 정상 전투 완료 기록, 교수 상태 snapshot, 기존 원자적 action/ledger 연결.
- `farming-app.js`: 학교 실습의 정확한 서버 오류를 학교 UI에 반환.
- `school-ui.js`, `school-ui.css`: 작은 안내 영역, 현재 목표/비용/이동/수락/보고/수령, 중복 클릭·늦은 응답·포커스 보호.
- `school-ui.test.cjs`: 기존 검사를 유지하고 교수 UI·서버 계약·비동기·조건 안내 검사를 추가.
- `school-integration.test.cjs`: 기존 reconnect 검사의 정확한 snapshot 기대값에 교수 필드 추가.
- `package.json`, `verify-v3.cjs`: 학교 미션 검사와 별도 실제 브라우저 검사 명령 등록.

생성:
- `school-mission-config.cjs`: 미션 정의 및 임시 보상, 기존 획득 대상 설정 재사용.
- `school-missions.cjs`: 서버 검증·완료 기록·수락/보고/수령·저장 상태 view.
- `school-missions.test.cjs`: 순수 모듈/저장/상한/잘못된 입력 경계 검사.
- `school-mission-flow.test.cjs`: 임시 DB·HTTP의 정상 플레이/동시 수령/재접속/기존 미션 보존 검사.
- `school-mission-browser.test.cjs`: 새 프로필의 실제 Chrome과 임시 DB·서버 전체 흐름/스크린샷 검사.
- 이 문서.

게임 외 검수 기록: `../ui-polish/school-professor-browser-20261013/report.json`와 단계별 PNG, `../ui-polish/school-professor-completion-20261013.json`, 기존 작업 상태 `../character-final-zips/status.json`의 schoolProfessorMission. 테스트 계정과 실제 계정은 분리했다.

## 검증 결과

신규 계정의 실제 브라우저 흐름: 증표0 → 수락 → 도중 새로고침에도 진행 유지 → 정상 탐험30마리 처치로 증표15 → 훈련장 건물0→1에10개 사용 → 체력 연구0→1에5개 사용 → 보고(지급0) → 보상5개 수령 → 실제 SQLite/서버 재시작과 새 브라우저 문맥 재접속에도 완료·잔액 유지. 주입된 학교 증표는0개이다. 연구 전후 Lv.2 캐릭터 최대체력156→158, 학교 체력 보너스0→1%; 현재 전투 체력은 연구 전 값 그대로 유지하여 무료 회복하지 않는다.

기존 진행 계정은 별도 명시적 경계 fixture로 훈련장3/공격력6/체력6, 증표0, 과거 누적 처치9999를 설정했다. 실제 완료 기록이 없어서 던전 목표는 미완료였고 기존 건물/연구 목표만 인정됐다. 정상 새 전투 후에는 추가 강화 없이 보고·수령할 수 있었다. 이 fixture는 신규 정상 획득 검증과 구분한다.

학교 검사7개 파일, UI219개 확인, 신규 HTTP3개 그룹, 교수 모듈 경계 검사 통과. 미완료 수령·위조 목표/재화·알 수 없는 ID·같은 키의 다른 내용·다른 키 중복 수령을 거부하고, 동시 수령 경쟁에서도 보상을 한 번만 지급했다. 기존 직업 미션 수령·학교 연구·13직업/출전·대기·신규·융합 효과, 비교/자동 장착/전투력·저장 검사를 유지했다. 실제 브라우저 integration-v3도114개 스크립트와148개 정적 리소스, 기존 패널·장비·Phaser 시작을 확인했다.

추가 회귀 명령의28개 테스트 중26개 성공,2개 실패: `recruitment.test.cjs`는 공개 미션10개를 과거34개로 기대하고, `progression.test.cjs`는 현재 파이터·나이트·클레릭 합성에 없는 과거 도적/장비 조건을 요구한다. 교수 변경 전 경제 코드 백업과 현재 코드를 각각 OS 임시 폴더에 복사하여 **동일 실패를 재현**했다. 이 두 테스트를 삭제·건너뛰거나 조건을 약화하지 않았으며, 기존 성장 규칙도 바꾸지 않았다.

실행 명령(Node24+):

```text
npm run test:school
npm run test:school:professor:browser
node integration-v3.test.cjs
node --test recruitment.test.cjs progression.test.cjs equipment-compare.test.cjs auto-equip.test.cjs combat-power.test.cjs party-limit.test.cjs party-formation.test.cjs world-progression.test.cjs item-combat.test.cjs
```

## 실행 및 한계

실행 폴더는 `C:/Users/tlfka/Documents/Codex/2026-10-01/tofh/outputs/IdleSavior`, 진입은 `server-v2.cjs` → `game-v2.html`이다. 기존4177서버를 정상 종료한 후 이 폴더에서 `npm start` 또는 `node server-v2.cjs`, 브라우저에서 강력 새로고침한다.

실제 계정 DB 조회·수정·증표 지급과 실제 계정 서버 재시작은 수행하지 않았다. 기존 생성자가 재시작 때 실제 저장을 정규화하고 쓰기 때문이다. **현재 실행 중인 실제4177서버의 새 미션 백엔드 반영은 정상 재시작 전까지 대기 상태**다. 테스트는 모두 임시 DB·임시 로컬 서버·독립 브라우저 프로필에서 진행했다. 실제 사용자 계정/모바일 기기/장기 밸런스/공개 서비스 다중 계정 인증은 미검증이다. 전체 역사적 테스트 모두가 통과했다고 보고하지 않는다.
