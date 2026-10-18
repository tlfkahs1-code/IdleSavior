# 적용 안내

## 1. 필요한 파일만 복사

기존 프로젝트에서 수정할 파일을 Git 브랜치 또는 별도 폴더에 먼저 백업합니다.
패키지 전체로 기존 프로젝트를 덮어쓰지 마세요.
`DragonKnight/`, `animation_data/dragon_knight.json`과 필요한 재생 코드를 에셋 폴더에 복사합니다.
JSON의 경로는 패키지 루트 기준이므로 하위 폴더 구조를 보존합니다.

## 2. Canvas/JavaScript 연결

`sprite_player.mjs`와 `game_binding_example.mjs`는 ES 모듈입니다.
다음 예제는 패키지 루트 폴더를 `/assets/dragon-knight/`에 둔 경우입니다.

```javascript
import { loadPack, SpritePlayer } from './sprite_player.mjs';

const { data, renderer } = await loadPack('/assets/dragon-knight/');
const player = new SpritePlayer(data, {
  onEvent(event) {
    // 이 지점에서 기존 게임의 피해·브레스·치유 판정을 호출하세요.
    // event.animation, event.name, event.frame은 애니메이션과 정확히 동기화됩니다.
    existingSkillSystem.handleAnimationEvent(actor, event);
  },
});

let previous = performance.now();
function tick(now) {
  const deltaMs = now - previous;
  previous = now;
  player.update(deltaMs);
  // actor.footY는 실제 바닥 좌표입니다. 이미지 중앙을 바닥으로 사용하지 마세요.
  renderer.draw(context, player, actor.x, actor.footY, { scale: 1 });
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
```

`loadPack()`은 HTTP/HTTPS에서 동작하는 게임용 로더입니다.
`file://`에서 JSON fetch가 차단될 수 있으므로 게임 예제는 개발 서버에서 실행합니다.
`preview/index.html`은 모든 시트를 내장한 별도 오프라인 파일이라 서버 없이 열 수 있습니다.

512px 버전을 원하면 `loadPack(baseURL, {highResolution:true})`를 사용합니다.
같은 월드 크기를 유지하려면 256px 버전 scale=1에 대응하여 512px 버전 scale=0.5로 표시합니다.
512px JSON의 기준점은 `(256,464)`이고 이펙트 레이어는 같은 월드 좌표로 자동 확대됩니다.

## 3. 기존 상태·스킬 식별자 유지

기존 상태 머신의 대기·걷기·달리기·공격·피격·사망·승리를 각 JSON 애니메이션 ID에 연결합니다.
스킬 식별자를 새 문자열로 교체하지 말고 별도 매핑을 둡니다.

```javascript
const skillAnimationById = {
  [existingSkills.lanceCombo.id]: 'dragon_lance_combo',
  [existingSkills.fireBreath.id]: 'crimson_breath',
  [existingSkills.charge.id]: 'wyvern_charge',
  [existingSkills.heal.id]: 'life_dragon_vein',
  [existingSkills.barrier.id]: 'dragon_scale_barrier',
  [existingSkills.judgment.id]: 'heaven_dragon_judgment',
  [existingSkills.ultimate.id]: 'crimson_celestial_slash',
};
player.play(skillAnimationById[existingSkillId], { restart: true, rate: 1 });
```

기존 게임이 이미 정한 타격 시간은 우선 유지합니다.
필요하면 JSON `durations_ms`와 `events[].frame`을 기존 판정 시점에 맞춥니다.
판정 이벤트는 해당 프레임에 진입할 때 한 번 발생하며 느린 화면 갱신에서도 누락되지 않습니다.
연격은 세 개 이벤트를 갖습니다. 한 이벤트에서 전체 연격 피해를 다시 적용하지 않도록 연결하세요.
브레스는 시작/종료 이벤트 사이에서 기존 게임의 지속 판정을 사용합니다.
결계의 시각 연출 종료는 버프 만료가 아닙니다. 버프 수명은 기존 시스템이 관리합니다.

## 4. 이동과 접지

모든 PNG의 발 기준점은 `(128,232)`입니다. 좌우 반전 시 캐릭터와 VFX를 함께 반전합니다.
루프 끝에 첫 프레임을 추가로 붙이지 마세요. 프레임 수는 4·6·6입니다.
`player.setMovementSpeed(speed,'walk' 또는 'run')`은 JSON 보행 주기와 거리로 재생 배속을 계산합니다.
`locomotion.stride_px`는 게임 월드 스케일에 맞춰 조정하는 초기 보행 프로필입니다.
256px 스프라이트를 2배로 표시하면 실제 보행 거리도 2배가 되므로,
해당 월드 속도를 `setMovementSpeed`에 전달할 때 스프라이트 확대율로 나누세요.
월드상의 접지 테스트는 캐릭터를 이동시키며 발이 바닥에 있는 구간의 좌표를 비교해 수행합니다.

돌진은 선택적 `root_motion_px`를 제공합니다. `player.update(deltaMs)`가 프레임 시간에 비례한 이동량을 반환합니다.
기존 스킬 코드가 이미 이동을 처리하면 이 이동량을 추가 적용하지 않습니다.
장애물·맵 경계·충돌 처리는 기존 물리 시스템을 거쳐야 합니다.

## 5. 종료와 중단

- 대기·걷기·달리기: 무한 반복.
- 일반 공격·피격·7개 스킬: 완료 후 대기.
- 사망·승리: 마지막 자세 유지.
- 사망 상태에서 다른 동작으로 전환하려면 부활 등 의도적인 처리에서 `{force:true}`를 전달합니다.
- 스킬 취소·피격 우선순위·이동 잠금·무적·쿨다운은 기존 상태 머신이 결정합니다.
- `seekFrame()`은 검수용 탐색이며 게임 판정 이벤트를 발생시키지 않습니다.

## 6. 이펙트 분리

`effects.back` → 캐릭터 → `effects.front` 순서로 재생합니다.
각 레이어는 캐릭터와 동일한 프레임 수·시간·기준점을 사용합니다.
준비·복귀 시 빈 투명 프레임은 정상입니다. 이펙트만 별도 텍스처로 바꾸거나 숨길 수 있습니다.
Canvas 렌더러의 `{effects:false}` 옵션으로 순수 캐릭터 애니메이션을 확인합니다.
제공된 브레스는 캐릭터 캔버스 안의 근거리 연출입니다. 멀리 뻗는 공격 범위는 기존 게임의
브레스/투사체 렌더링에서 별도의 이펙트를 같은 `breath_start` 이벤트에 연결하세요.

## 7. 다른 엔진

Godot·Unity·Phaser 등에서는 PNG를 프레임 크기 256px, 시트 열 수 2·3·4로 분할하여 등록합니다.
엔진의 프레임별 시간 또는 Animation Track에서 `durations_ms / 1000`을 사용합니다.
발 기준점은 정규화 좌표 `(0.5,0.90625)`입니다.
엔진의 y축 방향과 피벗 표기법에 맞춰 변환하세요.
단순 FPS 재생만 지원하는 엔진에서는 핵심 타격 자세를 반복 유지하는 별도 트랙을 둡니다.

이 프로젝트에는 기존 엔진 소스가 없으므로 특정 엔진 프로젝트의 수정을 수행하지 않았습니다.
검증 범위는 제공된 독립 재생기·오프라인 미리보기와 실제 패키지 파일입니다.
