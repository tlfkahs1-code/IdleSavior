# 설치·교체·연결 순서

## 범위와 가정

원본 JS/CSS/HTML을 열어보지 않았습니다. 제공된 ID와 로드 순서만 확정 계약입니다.
기존 파일에 대한 diff나 이미 적용된 결과가 아니며, 아래 절차는 통합 담당자가 수행해야 합니다.
`.game-window`와 `#game-content`가 화면의 소유 영역이고 `game-window.js`가 DOM을 이동한다는 설명을 기준으로 합니다.
실제 노드 유형, 상위 wrapper, 미디어쿼리, 이벤트 전파 순서, 서버 응답 이름은 연결 과제입니다.

## 권장 순서

1. 실제 프로젝트의 변경 대상 HTML/템플릿/CSS/JS를 백업합니다. 이 kit는 원본 게임 파일을 수정하지 않아 게임 백업을 포함하지 않습니다.
2. 기존 파일 순서 **game-window.js → assets/fantasy-ui/icons.js → common.js → fantasy-ui.js → companion-ui.js → farming-app.js**를 유지합니다.
3. 기존 `assets/fantasy-ui/icons.js`를 이 kit 파일로 무조건 덮어쓰지 마세요. 실제 파일을 확인한 뒤 `PremiumIcons`를 병합하거나 이 kit 파일을 `premium-icons.js`로 이름을 바꿔 별도 로드하세요. 기존 아이콘 API는 보존합니다.
4. 스타일은 기존 전투/동료/장비용 블록을 아래 표에 따라 제거 또는 비활성화한 뒤 `tokens.css → ui.css` 순서로 로드합니다. 토큰을 최종 테마값으로 바꾸고 선택자 충돌을 정리합니다.
5. `components.js → premium-adapter.js → host 초기화`를 `farming-app.js` 뒤에 로드합니다. 실제 DOM 생성 완료 이벤트/호출 위치에서 `attach()`를 한 번 실행합니다. 임의의 `setTimeout`이나 polling으로 기다리지 않습니다.
6. 기존 `.game-window`에 `premium-ui`를 붙이는 것은 adapter가 수행합니다. **`premium-shell`은 wrapper 구조를 아래대로 맞춘 경우에만 직접 붙입니다.** 미확인 기존 DOM에 자동 적용하지 않습니다.
7. 기존 화면의 leaf 템플릿을 필요한 컴포넌트로 단계적으로 교체하되, 기존 노드 ID·UUID·위임 이벤트 계약을 보존합니다. 화면 renderer를 바꿀 때는 그 renderer가 소유한 영역만 교체하세요.
8. 게임의 이미 존재하는 `view:opened`와 `hud:changed`에 해당하는 실제 이벤트를 연결합니다. 예제 이름은 계약 제안을 위한 facade이며 실제 함수가 존재한다고 가정하지 않습니다.

```html
<!-- 기존 스크립트의 상대적 순서는 그대로 유지 -->
<script src="game-window.js"></script>
<script src="assets/fantasy-ui/icons.js"></script>
<script src="common.js"></script>
<script src="fantasy-ui.js"></script>
<script src="companion-ui.js"></script>
<script src="farming-app.js"></script>
<!-- 기존 아이콘 파일을 보존한 경우 이 kit의 icons.js를 별도 파일명으로 로드 -->
<script src="assets/fantasy-ui/premium-icons.js"></script>
<script src="assets/fantasy-ui/components.js"></script>
<script src="integration/premium-adapter.js"></script>
```

## shell 레이아웃

`.premium-shell`의 직접 자식은 상단 `.game-top`, 선택적 `.demo-notice`(실서비스에서는 같은 행 wrapper를 없애고 grid도 조정),
`.screen-navigation`, 스크롤되는 `#game-content`, `.bottom-navigation` 순서입니다.
데모의 5행 grid를 실제 게임에 쓰면서 데모 안내행을 제거할 경우
`grid-template-rows:auto auto minmax(0,1fr) auto`의 4행으로 바꾸세요.
뒤로/모험 복귀/주요 행동은 화면 내용 스크롤 영역 밖의 `.screen-navigation`에 둡니다.
게임 내용 안에서 fixed를 남발하지 않습니다. 작은 가로 화면에서는 내용만 세로로 스크롤되고 탐색과 dialog footer는 남습니다.

`#scene` 안에 데모 SVG를 복사하지 마세요. 기존 Phaser canvas 노드를 그 자리에 유지합니다.
`.scene-frame`은 `aspect-ratio:760/430`이며 canvas는 `object-fit:contain`입니다.
Phaser Scale Manager 설정은 host의 기존 설정을 유지하고, CSS에 맞춘 resize가 필요한지는 원본에서 확인하세요.
배경과 캐릭터의 X/Y 배율을 다르게 적용하지 않습니다.

## CSS 충돌 정리 표

| 기존 규칙 유형 | 조치 | 새 규칙 |
|---|---|---|
| `.game-window`의 고정 높이·큰 상하 padding·중복 금색 frame | 실제 wrapper 확인 후 해당 블록 교체 | `.premium-shell`, `.game-top`, `#game-content` |
| 화면마다 다른 `font-size`, button padding, radius | 화면 전용 override를 제거하고 상태별 예외만 남김 | `tokens.css`, `.btn`, `.panel`, `.tabs` |
| 동료 상세의 폭/높이 고정, 일러스트 `object-fit:cover` | 상세 레이아웃 블록 교체 | `.companion-layout`, `.illustration-stage`, `.character-art` |
| 장비 슬롯·강화 배지가 그림 위 중앙에 중첩 | badge 위치를 item header/footer로 분리 | `.item-badges`, `.item-bottom-badges` |
| `#inventory`, `#slots`의 이전 grid/media 규칙 | 하나만 활성화 | `.item-grid`, `.equipment-grid` |
| 기존 dialog의 `z-index`, opacity, 별도 keydown | native dialog를 새로 도입하는 영역에서만 기존 구현을 교체 | `createDialogs()` |
| 전역 `button`, `input`, `svg`, `img` 규칙 | 새 scope와 충돌하는 선언만 제거/범위 축소 | `.premium-ui …` |
| 미디어쿼리의 `display`가 `[hidden]`을 무시 | 상태 숨김 규칙을 마지막에 유지 | `.premium-ui [hidden]` |

`!important`를 덧붙이는 해결을 하지 않았습니다. 기존 DOM에 kit의 화면 전체 HTML을 다시 append하면 ID가 중복되므로 금지합니다.
`PremiumGameAdapter.audit()`의 `missing`은 아직 열리지 않은 화면일 수 있습니다. `duplicates`는 먼저 수정해야 합니다.

## 서버와 UI의 경계

- `updateHUD()`는 받은 체력과 최대 체력의 비율을 표시할 뿐 전투 피해·회복·전리품을 계산하지 않습니다.
- `readView(view, {signal})`는 열려 있는 화면의 snapshot 요청 인터페이스입니다. 자동 polling이 없고 `refresh()`는 명시 호출입니다.
- 기존 화면 이동 후에는 `notifyViewOpened(view)`를 호출합니다. 이것은 다시 navigate하지 않으므로 재귀 이동을 막습니다.
- 새 namespace 버튼만 `[data-premium-action]`, `[data-premium-view]`로 bridge에 연결합니다. 기존 `[data-tab]`와 `[data-inspect-item]`를 이 bridge가 가로채지 않습니다.
- 미션/소환/제작/합성/강화의 버튼은 기존 명령 API를 호출하고 서버 성공 응답 뒤 snapshot을 갱신합니다. 클라이언트가 임의 보상을 추가하거나 소유 아이템을 삭제하지 않습니다.

정리 흐름은 `previewCleanup(input)` → 서버가 계산한 `previewToken/candidateIds/excluded/rewards` 표시 → 사용자 확인 →
`commitCleanup({previewToken,idempotencyKey,confirmed:true})`입니다. 만료·소유 변경·잠금 변경·보상 재계산은 서버에서 다시 검증해야 합니다.
좋은 옵션의 기준값, 귀속/강화 보호, 실제 UUID 목록은 모두 서버의 권한과 규칙을 사용합니다.
클라이언트 버튼 비활성화는 보안 경계가 아닙니다.
