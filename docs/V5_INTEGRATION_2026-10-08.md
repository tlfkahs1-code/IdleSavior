# v5 원본 프로젝트 통합 결과 · 2026-10-08

적용 대상: 기존 outputs/IdleSavior. 입력 수정본: Downloads/IdleSavior (2).zip.

## 실제 적용

- README.md와 HANDOFF.md를 확인한 후 적용 전 전체 프로젝트 ZIP과 일관된 SQLite 스냅샷을 만들었다.
- 수정 ZIP의 149개 파일을 같은 경로에 덮어썼다. assets/, incoming/, data/ 및 ZIP에 없는 기존 파일은 유지했다.
- 기존 SQLite에 locked/enhance/item_revision 열과 견적 저장 구조를 추가하는 v5 마이그레이션을 실행했다. 실제 저장을 초기화하거나 테스트 DB로 바꾸지 않았다.
- 판매·분해 확인, 장비 보호·잠금·페이지 처리, 능력치 비교, 강화·제작·세트와 실제 전투 옵션, 전투 시점·효과음 기능이 현재 서버·화면에 연결됐다.
- ZIP이 되돌린 초기 직업과 이름을 최신 사용자 결정으로 다시 합쳤다. 초기 일반 직업 4개, 1~4 / 5~7 / 8~9단의 이름·그림 구간. 클레릭 미션은 실제 보스 처치 수를 읽도록 보완했다.
- 기존 encounter ID를 유지하면서 25개 몬스터 ID를 제공된 새 8종 그림에 연결했다. 옛 ID의 그림이 남는 문제를 고쳤으며 자동 검사에 전체 ID 경로 검증을 추가했다.

## 저장 보존 확인

읽기 전용으로 실제 DB를 일관된 메모리 스냅샷에 복사해 적용 전 데이터와 비교했다.

- 아이템 11,634개: id/owner/definition/options/state/bound/created 모두 동일. 누락·변경 0개.
- 캐릭터 53명: ID·직업·착용 장비 및 파티 보존. 성장·최고 라운드·처치·재화 감소 없음.
- assets/incoming 1,234개 파일: 적용 전 ZIP과 SHA256 모두 일치.
- 이전 백업의 파일 1,457개 모두 현재 프로젝트에 존재. 수정 ZIP에 없는 1,343개 파일도 유지.
- SQLite integrity_check: ok.
- 실제 자동 사냥은 계속 실행되어 신규 아이템과 진행 증가가 있다. 감사 시 신규 아이템 31개였으며 기존 아이템 손실은 없다.

상세 값은 v5-preservation-report.json에 있다. 실제 플레이 장비를 검사 목적으로 판매·분해·강화·제작하지 않았다. 판매 확인창은 견적을 확인한 뒤 취소했다.

## 검사 결과

- Node.js v24.19.0, 추가 npm 설치 없음.
- `node verify-v3.cjs`: 임시 DB 18개 검사 묶음 전부 통과. 최종 로그는 verify-v3-final.log.
- `node class-bands.test.cjs`: 4개 초기 직업, 세 이름 구간, 실제 보스 미션·멱등 요청·기존 소유권 검사 통과.
- `node fighter-art.test.cjs`: 108개 그림, 새 1~4 / 5~7 / 8~9 경계와 동작 검사 통과.
- `node server-v2.cjs`: 실제 data/farming-v2.sqlite로 포트 4177 실행 성공.
- 실제 데스크톱 브라우저: 저장 연결, 기존 동료·장비, 자동 전투, 새 몬스터 그림·공격, 장비 목록·등급 판매 확인창 확인. 브라우저 오류 로그 없음.
- 증빙: ../v5-battle-verified.png, ../v5-inventory-confirmation.png.

자동 검사의 화면 부분은 DOM/Canvas 대체 객체를 사용한다. 별도로 실제 브라우저에서 위 범위까지 확인했다. 모든 PNG 프레임의 미술 품질, 모바일 화면, 스피커 청감, 장기 밸런스는 미검증이다. 등급 일괄 처리의 1회 최대 개수는 500개다.

## 통합 ZIP 실행

IdleSavior-v5-integrated.zip에는 IdleSavior 폴더 아래 코드, 기존 assets/incoming, 현재 data/farming-v2.sqlite 스냅샷이 들어 있다. 다른 컴퓨터에서 압축을 풀고 Node.js 24 이상으로 start-game.cmd 또는 `node server-v2.cjs`를 실행한 뒤 http://127.0.0.1:4177/ 을 연다. 기존의 다른 플레이 저장에 코드만 적용하려면 그 컴퓨터의 data/는 덮어쓰지 않는다.

현재 DB는 실행 중인 서버에서 SQLite backup API로 복사하여 일관성을 확보한다. 계정·아이템·진행·Ledger를 포함한 모든 테이블을 보존한다. 원본 파일의 백업 이력, 임시 검사 DB, node_modules/.git은 통합 ZIP에 넣지 않으며 현재 프로젝트에서 삭제하지도 않는다. 적용 전 백업 ZIP은 별도 보관한다.
