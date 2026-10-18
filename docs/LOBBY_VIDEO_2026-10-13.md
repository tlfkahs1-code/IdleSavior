# 로비 배경 영상 연결 · 2026-10-13

기존 일러스트 중심 로비에 확보한 `IdleSavior_Lobby_Animation_v2_Fresh.zip`의
1280폭 무음 8초 영상을 연결했다. 원본 ZIP과 기존 정지 배경은 보존했다.
ZIP의 제작·검사 스크립트나 데모 코드는 실행하지 않았다.

## 실제 연결

- `lobby-video.js`: 로비 DOM 뒤에 영상 하나를 배치한다. VP9 WebM 우선,
  지원하지 않거나 미디어 로딩에 실패하면 H264 MP4를 사용한다.
  준비되기 전이나 재생 실패 시 WebP 정지 배경이 남는다.
- `lobby-video.css`: 기존 배경과 같은 cover/35%·44% 기준으로 자른다.
  런타임은 원본 `1672/941` 비율로 크기를 계산하고 인코더가 추가한
  맨 아래 패딩을 컨테이너 밖으로 잘라 캐릭터를 늘리지 않는다.
- `game-v2.html`: CSS/JS 및 독립된 ‘로비 배경 움직임’ 설정을 연결한다.
  스킬 이펙트 품질 설정과 분리한다.
- `server-v2.cjs`: WebM/MP4 MIME, 파일 스트리밍, GET byte Range 206,
  범위 오류 416, HEAD/Content-Length를 제공한다. 영상 외 응답은 유지한다.
- `assets/lobby/media-v2/`: 1280 WebM·MP4·WebP 세 파일만 포함한다.
  원본 ZIP의 240 PNG나 작업용 자료를 게임에서 로딩하지 않는다.

모험에서 ‘전투와 화면 설정’ → ‘로비 배경’을 선택한다.
‘자연스럽게’는 영상, ‘정지 화면’/‘움직임 끄기’는 같은 일러스트의 정지
화면이다. 설정은 로컬 표현 설정으로 기억한다. ‘흔들림 줄이기’ 또는 OS
reduced-motion도 정지 화면을 사용한다. 재생 실패 시 반복 재시도하지 않는다.
다시 재생을 시도하려면 페이지를 새로고침한다.

장비 등 다른 화면, 열린 메뉴/모달, 숨겨진 문서, 화면 밖에서는 pause한다.
정지 설정·움직임 줄이기·세로 화면·destroy에서는 src를 제거하고 load하여
디코더를 해제한다. 단일 Phaser 전투 캔버스와 서버 상태/경제 API는 유지한다.
이전 `lobby-ambient.js`와 `.css`는 보관되어 있지만 HTML에는 연결하지 않는다.
세로모드 정식 개발은 보류 상태이며 영상은 세로에서 정지 이미지로 대체한다.

## 확인한 결과

- `node lobby-video.test.cjs`: 지연 로딩, 무음 반복, route/hidden/offscreen,
  정지·OS reduced-motion·사용자 reduced·세로 시 디코더 해제, 늦은 play 응답,
  재진입 중 오래된 응답, MP4 fallback, 실패 재시도 억제, idempotent destroy 통과.
- `node illustration-lobby.test.cjs`: 기존 화면 전환, 단일 캔버스,
  미션·지급 완료 보상·캐시·숨겨진 화면 갱신 규칙 통과.
- `node server-video.test.cjs`: DB를 사용하지 않는 임시 HTTP fixture 91개 통과.
- 실제 IAB: WebM 1280×721/duration 8/readyState 4, muted/loop/playing 확인.
  시간 진행 0.142775 → 6.943464 → 4.230290 및 마지막에도 재생 상태/표시 유지를
  확인하여 8초 루프 복귀를 확인했다.
- 장비 화면·확장 전투·로비의 메뉴 팝업에서 실제 pause 및 숨김 확인.
  닫거나 로비에 복귀하면 재개한다. 실제 정지 설정에서 src가 제거된다.
- 기본 화면 및 1280×720 가로 화면에서 정상 표시.
  720p 콘텐츠 가로/세로 넘침 없음. 단일 `#scene canvas` 유지.
- 마지막 브라우저 오류·경고 없음. 임시 뷰포트 설정을 해제하고 로비 복원.

실제 MP4 fallback, OS reduced-motion·숨김·화면 밖 시나리오는 브라우저에서
강제하지 않았으며 해당 분기는 Node fixture로 확인했다. 모든 프레임의
독립 디코딩·정량 화질 평가·실물 저사양 PC CPU/GPU/FPS 측정은 미실행이다.
전체 레거시 테스트도 이번 변경에서 재실행하지 않았다.

읽기 전용 원본 검사 기록: 작업 공간
`outputs/ui-polish/lobby-v2-fresh-independent-audit-20261013.json`.
적용 검사 기록: 작업 공간 `outputs/ui-polish/lobby-video-integration-audit-20261013.json`.
화면 증거: 같은 폴더 `lobby-video-720p-20261013.png`, `lobby-video-live-20261013.png`.
백업: `backups/lobby-video-20261013/` (HTML·서버 변경 전 파일).

Chrome의 런타임/검수 패치 ZIP은 다운로드와 독립 파일·소스 검사를 완료했다.
현재 게임은 기존 `lobby-video.js`를 유지한다. 공급자의 예제 컨트롤러를
중복 연결하거나 ZIP 안의 스크립트를 실행하지 않았다. 후속 예약은 중지 상태다.

추가 표시 수정: `lobby-video.css`의 영상/포스터/내용을 0/1/2의 표시 계층으로
맞췄다. 영상이 준비되어도 밑의 포스터를 제거하지 않아 배경 공백을 방지한다.
실제 IAB에서 영상 readyState 4, 1280×721, 재생 상태와 일러스트 표시를 확인했다.
모험 화면에는 별도의 `dawn-expedition-v2.webp` 풍경과 투명 HUD를 적용했다.
이번 화면 증거 및 지원 VFX 연결 기록은 작업 공간
`outputs/ui-polish/scene-visibility-and-vfx-20261013.json`에 기록한다.
