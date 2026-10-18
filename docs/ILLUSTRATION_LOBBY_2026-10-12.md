# 일러스트 중심 로비 · 2026-10-12

기본 진입 화면을 캐릭터 일러스트, 동료 미션, 실시간 전투 미리보기, 최근 방치 보상으로 구성했다. 실제 로컬 게임에서 데스크톱과 모바일 세로·가로 화면 검증을 완료했다.

## 구현과 연결

| 파일 | 역할 |
| --- | --- |
| `illustration-lobby.js` | 로비 DOM, 실제 서버 상태 표시, 전투 장면 이동, 크기·가시성 관찰 |
| `illustration-lobby.css` | 일러스트 중심 레이아웃, 어두운 패널·금색 강조, 기존 화면과 반응형 스타일 |
| `farming-app.js` | 기본 `lobby` 진입, 내비게이션·render 연결, 전투 feed와 이벤트 가시성 조건 |
| `game-window.js` | `lobby: 로비`, `battle: 전투` 제목 연결 |
| `game-v2.html` | 새 CSS 및 JS 로드. 기존 `premium-ui.js` 뒤, `farming-app.js` 앞에 로비 JS 배치 |

하단은 모험(로비)·장비·미션·소환·메뉴의 기존 5개 버튼을 유지한다. 첫 버튼의 route를 `lobby`로 바꾸고, 확장 전투에서도 같은 버튼을 활성 표시한다. 로비의 ‘전투 화면’은 기존 `battle-view`를 열며 ‘‹ 로비’로 돌아온다. 동료·미션·사냥터·설정·획득 내역은 기존 route와 동작을 사용한다.

기존 `.scene`과 그 안의 `#scene`·Phaser canvas를 로비 오른쪽 `#lobby-battle-host`와 원래 전투 부모 사이에서 reparent한다. 원래 위치는 marker로 보존하며 Phaser 인스턴스·canvas는 하나다. 전환 중 전투 timeline을 reset하지 않는다. 크기가 실제로 바뀌었을 때 다음 RAF에서 `game.scale.getParentBounds()` 후 `game.scale.refresh()`를 호출한다. `ResizeObserver`로 부모 크기 변경도 반영한다. 논리 전투 크기 `760×430`과 기존 FIT 동작을 유지한다.

로비의 상태 feed 상한은 30Hz, 확장 전투는 60Hz다. 이는 `BattleArt.draw()`에 최신 상태를 전달하는 주기이며 Phaser 자체 render FPS 설정을 바꾸는 동작은 아니다. 숨겨진 문서·다른 페이지·화면 밖 로비 미리보기에서는 feed와 새 전투 이벤트 enqueue를 중단한다. 미리보기 가시성은 `#game-content`를 root로 둔 `IntersectionObserver`로 판단한다. 기존 서버 poll은 유지하고, 로비 텍스트는 값이 바뀔 때만 갱신한다.

## 실제 데이터와 경제

배경은 타락성녀 대표 일러스트로 고정한다. 보유 `fallen` 중 단수가 가장 높고, 같은 단수에서는 레벨이 가장 높은 개체를 이름·단수·레벨·출전 상태와 ‘동료 관리’에 연결한다. 미보유 시 대표 일러스트 안내와 일반 동료 관리 진입을 표시한다.

동료 미션은 서버 `recruitMissions`의 공개·미획득·미종료 미션에서 수령 가능한 항목을 우선 표시한다. 진행량과 목표도 서버 조건 값을 사용한다. 전투 지역·라운드는 기존 지도 정의와 `BattleArt.displayEnemy()`의 표시 중인 전투 상태에 연결한다.

방치 보상은 서버 `Economy.settle()`에서 이미 자동 지급한다. 최대 8시간이며 `state.offlineSummary`의 `seconds`, `kills`, `gold`, `items`, `autoDismantled`를 ‘최근 방치 보상 / 지급 완료’로 표시한다. 이 요약은 다음 방치 정산까지 남을 수 있다. ‘획득 내역’은 기존 기록 화면을 열며 추가 보상을 지급하지 않는다. 기존 저장 데이터, 골드·장비·재료, 드롭·성장·미션·소환·합성 처리와 서버 경제 구조를 보존했다.

## 이미지 기록

- 배포 asset: `assets/lobby/lobby-scene-v1.webp` — `1672×941`, `469,116 bytes`.
- UI를 제거한 생성 원본: `C:/Users/tlfka/.codex/generated_images/01a0f3f0-8ff1-7561-8486-12ee2174f2df/exec-c58765ae-f366-4036-91f9-4ee164eab31c.png`.
- 참조 시안: `C:/Users/tlfka/.codex/generated_images/01a0f3f0-8ff1-7561-8486-12ee2174f2df/exec-89c00897-9ef4-4384-8da2-5194d5b50dc0.png`.

정확한 원문 프롬프트는 `work`와 해당 생성 이미지 폴더에서 확인되지 않았다. 다음은 **재구성 명세(reconstructed specification)**다.

> 참조 시안의 캐릭터와 성당 구도·시각적 일관성을 유지한 배경 plate. 왼쪽에는 성인 금발 타락성녀, 오른쪽에는 조용한 새벽 성당과 UI를 배치할 여백을 둔다. 모든 UI, 글자, 버튼, 카드, 아이콘, 화면 요소를 제거한다. 캐릭터 외형과 분위기는 참조에 맞추고 배경 이미지 자체에는 글자나 인터페이스를 넣지 않는다.

## 검증과 백업

통합 작업에서 아래 Node 회귀 테스트가 통과했다.

- `illustration-lobby.test.cjs`: 단일 scene/canvas 이동, 실제 route, scale·text 캐시, 타락성녀 연결, 미션 진행, 자동 지급 표시, hidden/offscreen feed·event 중단.
- `companion-render-performance.test.cjs`.
- `premium-ui.test.cjs`.
- `inventory-async-state.test.cjs`.

실제 브라우저 `1280×720`에서 모든 로비 카드가 하단 내비게이션 위에 들어가며 콘텐츠의 가로·세로 넘침이 없는 것을 확인했다. 확장 전투에서도 원래 Phaser canvas 한 개를 사용하는 것을 확인했다. `1254×930` 기본 화면으로 복원하고 새 로비를 표시했다. 기존 Chrome 후속 자동화는 PAUSED, 이전 작업은 중단 상태를 유지한다.

| 브라우저 QA | 상태 |
| --- | --- |
| 세로 `390×844` | 통과 — 일러스트 먼저 표시, 창 내부 스크롤로 전투·보상 접근, 가로 넘침 없음, 메뉴 버튼 55px, 카드 버튼 44px |
| 가로 `844×390` | 통과 — 일러스트/전투 좌우 구성, 창 내부 스크롤, 가로 넘침 없음, 메뉴 버튼 44px |
| 동료 관리 | 실제 9단 Lv.300 이터널 폴른 상세·장비10칸 연결 확인 |
| 장비·미션·소환·메뉴 | 기존 실데이터 화면 연결 확인. 소환·장비 변경·미션 수령은 실행하지 않음 |
| 메뉴 접근성 | Esc 닫기·메뉴 버튼 포커스 복귀, ‘모험으로’는 로비 복귀 |
| 콘솔 | 검수 중 error/warn 없음 |

모바일 상단 재화는 아이콘과 축약 숫자로 표시하되 라벨은 접근성 트리에 유지한다. 큰 방치 골드는 억·만 단위로 표시하고 `title`에 정확한 수치를 제공한다. 실물 모바일 기기 성능·터치 검사는 하지 않았다. 대표 배경은 하나의 고정 이미지이며 동료를 바꿀 때 새 일러스트를 자동 생성하거나 교체하지 않는다.

검수 화면은 작업 공간의 `outputs/ui-polish/illustration-lobby-*-20261012.png`에 저장했다. 최종 데스크톱, 720p, 모바일 세로 상단/카드, 가로, 장비창 증거를 포함한다. 독립 검사 기록은 `outputs/ui-polish/illustration-lobby-audit.json`이다.

변경 전 연결 파일 백업: `backups/illustration-lobby-20261012/` (`farming-app.js`, `game-window.js`, `game-v2.html`).
