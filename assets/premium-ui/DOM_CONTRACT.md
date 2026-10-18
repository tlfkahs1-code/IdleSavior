# 기존 DOM 연결 표와 API

원본 소스를 받지 않은 **계약 기반 연결 명세**입니다. 실제 파일에 대한 수정 diff가 아닙니다.
기계가 읽을 수 있는 같은 계약은 `integration/dom-contract.json`에 있습니다.

| 영역 | 기존 ID / 속성 | 소유자와 연결 방식 |
|---|---|---|
| 창 | `.game-window`, `#game-content` | 기존 game-window.js가 소유. adapter는 theme class만 추가 |
| 기본 화면 | `#journey-view`, `#scene` | 기존 section과 Phaser canvas를 유지. 760×430 논리 크기 유지 |
| 화면명 | `#game-screen-title`, `#companions-view` | 기존 생성 노드를 재사용, 두 번째 ID 생성 금지 |
| 지역/진행 | `zone-name`, `stage`, `battle-wave`, `battle-progress` | 서버 snapshot으로 텍스트/progress 갱신 |
| 적/정지 | `enemy-name`, `enemy-hp`, `enemy-value`, `pause` | HP는 표시만 갱신. 정지 이벤트는 기존 엔진 담당 |
| 파티/스킬 | `battle-party`, `combat-skills` | 최대 6명 초상화와 자동 발동 상태. 수동 시전 버튼 없음 |
| 메뉴 | `fantasy-menu`, `[data-tab="more"]` | 기존 `FantasyUI.openMenu()` 유지. adapter가 legacy click을 가로채지 않음 |
| 동료 장비 | `companion-equipment` | 10칸 DOM 생성 시 실제 UUID를 전달 |
| 동료 탭 | `companion-tab-equipment`, `companion-tab-skills`, `companion-tab-growth` | 기존 handler 유지 또는 그 소유 renderer에서 교체 |
| 동료 패널 | `companion-panel-equipment`, `companion-panel-skills`, `companion-panel-growth` | 탭 aria-controls와 연결, hidden으로 전환 |
| 장비 | `equipment-hero`, `slots`, `inventory`, `item-filter`, `item-search` | 기존 선택 동료/소유 장비/필터에 연결 |
| 장비 dialog | `item-detail`, `item-confirm` | 기존 존재 여부 확인 후 재사용. 같은 ID append 금지 |
| 미션 | `recruit-missions` | 서버 진행/완료/수령 상태 표시 |
| 소환 | `gacha-banners`, `gacha-rates`, `gacha-history` | 서버 배너/확률/기록/소환 결과 표시 |
| 제작/합성 | `materials`, `recipes`, `fusion-panel` | 서버 조건·재료·결과 preview 표시 |
| 도감 | `class-catalog`, `saint-gallery` | 실제 직업/성녀 레코드와 이미지 URL |
| 파밍/사냥터 | `maps`, `all-loot`, `offline-summary` | 기존 지역 전환, 전리품·오프라인 정산 표시 |

설정/전투 기록의 기존 ID는 제공되지 않았습니다. 데모의 `settings-view`, `log-view`는 예시 이름입니다.
실제 화면 ID와 메뉴 key를 확인해 host facade에서 매핑하세요. 메뉴 key 전체는 JSON에 있습니다.

## 장비 클릭 계약

슬롯 키: `weapon / offhand / helmet / armor / gloves / boots / belt / cape / ring / charm`.

```html
<!-- UUID는 host가 제공한 실제 값. 데모 UUID를 복사하지 마세요. -->
<button data-inspect-item="ACTUAL_UUID" data-companion-equipment="true">장착 장비</button>
<button data-tab="inventory" data-selected-equipment="true" data-slot-filter="weapon">빈 무기 슬롯</button>
```

`PremiumComponents.slot(slotKey, itemOrNull, slotNames)`가 위 속성을 출력합니다.
item의 uuid/name/icon/illustration/visibleBounds/enhancement는 실제 presentation DTO에서 전달합니다.
문자열을 출력할 때 escape하고 이미지를 비율 유지해 배치합니다. 템플릿의 출력은 **소유 renderer**에서만 삽입하세요.

## 연결 어댑터

```js
const bridge = PremiumGameAdapter.attach({
  root: document.querySelector('.game-window'),
  navigate: view => host.openExistingView(view),
  readView: (view, { signal }) => host.getPresentationSnapshot(view, { signal }),
  onSnapshot: (view, data) => host.renderOwnedView(view, data),
  onError: (error, view) => host.showViewError(view, error),
  services: {
    previewCleanup: input => host.previewCleanup(input),
    commitCleanup: input => host.commitCleanup(input)
  },
  onAction: ({ action, uuid, element }) => host.handleUIAction(action, { uuid, element })
});
```

위 `host.*`는 제안 인터페이스입니다. 실제 게임에 존재한다고 가정하지 않습니다.

| API | 의미 |
|---|---|
| `audit(document?)` | 계약 ID의 중복·미생성 목록. 늦게 만드는 화면은 missing이 정상일 수 있음 |
| `attach(options)` | 기존 창에 한 번 연결. 기존 이벤트나 canvas를 교체하지 않음 |
| `openView(view)` | host 이동 요청 후 열린 화면 snapshot 갱신 |
| `notifyViewOpened(view)` | 기존 이동 이벤트 수신용. 재이동하지 않고 snapshot 갱신 |
| `refresh()` | 현재 화면만 명시적으로 다시 읽음. 이전 요청 abort·오래된 응답 무시 |
| `updateHUD(snapshot)` | 전달된 수치만 표시. `battle.progress`는 0–100 표시값 |
| `openMenu()` | 기존 `FantasyUI.openMenu()` 호출 |
| `previewCleanup(input)` | host 서버 preview 전달. 대상 선정/보상 계산 없음 |
| `commitCleanup({previewToken,idempotencyKey,confirmed})` | 확인 true와 서버 토큰/host 요청 키를 요구 |
| `fitItemArt(img, bounds, options)` | 투명 그림의 보이는 bbox 중심 배치 |
| `destroy()` | 이 연결이 추가한 listener·요청·theme class만 정리 |

새 버튼은 `data-premium-view` 또는 `data-premium-action`을 명시적으로 사용합니다.
기존 `data-tab`, `data-inspect-item`은 기존 handler가 담당합니다. 같은 버튼에 두 경로를 중복 연결하지 마세요.
`PremiumUI.shell()`와 `demo/app.js`는 독립 데모의 DOM 소유자입니다. 실제 게임에서 실행하지 마세요.
컴포넌트 템플릿만 선택적으로 도입한다면 `ui-kit.js`도 components 뒤에 로드할 수 있으나 기존 노드의 재생성은 금지합니다.
