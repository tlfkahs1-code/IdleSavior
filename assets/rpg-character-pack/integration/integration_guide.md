# 기존 프로젝트 적용 안내

이 팩은 엔진에 종속되지 않는 PNG·JSON과 JavaScript 적용 예제를 제공합니다. 프로젝트 소스가 없어 기존 게임 파일은 변경하지 않았습니다.

## 1. 원래 프로젝트 확인·백업

엔진, 캐릭터 식별자, 이미지 경로, 상태 전환, 스킬 처리와 판정 시점을 확인하세요. 수정할 파일만 먼저 백업하거나 버전 관리에 기록합니다. Paladin/, Shaman/, animation_data/를 프로젝트의 리소스 폴더 안에 복사합니다. 다른 캐릭터·UI·스킬 시스템 파일을 통째로 교체하지 않습니다.

## 2. 피벗·시트 등록

모든 프레임은 256×256, 발 기준점 (128,232)입니다. 피벗 정규화는 (0.5,0.90625)이며 엔진이 왼쪽 아래 좌표를 쓰면 y=0.09375로 변환합니다. 시트별 columns/rows와 frames[].rect로 자릅니다. 6프레임은 3×2, 8은 4×2, 12는 4×3, 16은 4×4입니다. 필터는 일러스트 스타일에 맞는 선형 보간, PNG는 straight alpha/source-over를 기준으로 합니다. 압축·텍스처 축소로 얼굴과 금색 문양이 뭉개지지 않도록 확인합니다.

## 3. 기존 상태·스킬 ID 매핑

기존 ID를 바꾸지 않고 기존 ID→이 팩의 animation ID 매핑을 만드세요. 상태는 idle/walk/run/attack/hit/death/victory에 연결합니다. 스킬은 README의 표를 참고합니다. 기존 프로젝트에 다른 스킬 이름·판정 시점이 정의돼 있으면 그것을 우선합니다.

```javascript
import { createCharacterAnimation } from './updated_project_files/game_binding_example.mjs';

const anim = await createCharacterAnimation('/assets/rpg/', 'paladin', {
  skillMap: {
    EXISTING_HOLY_ATTACK_ID: 'holy_strike',
    EXISTING_DEFENSE_ID: 'holy_shield',
  },
  onSkillEffect(existingSkillId, event) {
    // 기존 스킬 시스템에 이미 있는 판정 함수를 한 번 호출합니다.
    // 피해량·범위·쿨다운·대상을 이 애니메이션 코드에 새로 정의하지 않습니다.
    game.skills.resolve(existingSkillId, event);
  },
  onBasicAttack(event) { game.combat.resolveBasicAttack(event); },
});

let lastTime = performance.now();
function render(now) {
  anim.player.update(now - lastTime);
  lastTime = now;
  anim.renderer.draw(ctx, anim.player, actor.x, actor.footY, {
    scale: actor.spriteScale,
    effects: true,
  });
  requestAnimationFrame(render);
}
requestAnimationFrame(render);
```

game/ctx/actor는 사용자의 기존 게임 객체를 뜻하는 예시입니다. 실제 객체 이름과 기존 이벤트 판정 함수에 맞춰 연결해야 합니다. 자바스크립트 모듈 로드 예제는 HTTP 서버에서 실행합니다. preview/index.html은 모든 리소스가 내장되어 파일을 직접 열어도 됩니다.

## 4. 타격·마법 판정과 시간

JSON의 events[].frame은 0부터 시작하고 PNG 이름은 1부터 시작합니다. 기본 공격·일반 스킬의 초기 판정은 frame6=07.png, 궁극기는 frame10=11.png입니다. 이벤트는 프레임 진입 시 한 번 발생하며 느린 렌더링 틱이 여러 프레임을 건너뛰어도 누락되지 않습니다. seekFrame() 미리보기 이동은 게임 판정을 발생시키지 않습니다.

기존 스킬에 시전 시간/판정 시각이 이미 있다면, 판정이 위치한 자세를 유지하고 해당 시각에 맞도록 이전 프레임들의 durations_ms를 조정하거나 기존 판정 이벤트가 애니메이션의 방출 자세를 선택하도록 연결하세요. **기존 게임이 이미 피해를 판정한다면 onSkillEffect/onBasicAttack에서 같은 피해를 다시 적용하지 않습니다.** 애니메이션 이벤트는 연출 신호만 처리하도록 연결할 수 있습니다.

## 5. 캐릭터·VFX 분리

각 스킬의 effects.back/front는 동일한 프레임 수, 피벗, 시간 축을 사용합니다. 렌더링 순서는 뒤 이펙트→캐릭터→앞 이펙트입니다. CanvasSpriteRenderer의 effects:false로 추가 VFX를 끌 수 있습니다. 별도 이미지 객체/엔진 노드로 재생해도 동일한 character frame index를 전달하세요. 보호막/투사체가 게임 내에서 더 오래 지속되는 경우 해당 게임 객체의 수명은 기존 스킬 시스템이 관리하고 시전 이펙트의 종료와 분리합니다.

## 6. 이동·발 접지

walk/run은 제자리 동작입니다. 게임 캐릭터의 월드 이동은 기존 이동 시스템이 담당합니다. stride_px와 nominal_speed_px_s는 1배 출력 크기에서의 초기 보행 프로필입니다. walk는 56px/1초, run은 100px/0.75초를 기준으로 합니다.

```javascript
anim.move(actor.velocityX, actor.isRunning ? 'run' : 'walk', actor.spriteScale);
```

프로젝트에서 바닥 타일과 접지 중인 발을 함께 보면서 stride_px를 실제 발의 후방 이동량과 맞추고, 이동 속도에 비례해 재생 속도를 조정하세요. 첫 6프레임/뒤 6프레임의 접지 구간은 metadata의 초기 접지 프로필을 참고하되 원근 때문에 겹치는 발은 실제 미리보기로 확인합니다. 걷기·달리기·대기 끝에 시작 프레임을 추가하면 루프에 정지 구간이 생기므로 추가하지 않습니다.

## 7. 종료·전환

공격·피격·스킬은 1회 후 idle, 사망·승리는 마지막 자세 유지입니다. 사망 상태에서 play('walk') 등은 거부됩니다. 부활은 게임 규칙이 허용할 때만 force:true로 idle을 재생하세요. 승리 종료 자세는 원하는 시간만 유지한 후 다음 상태를 지정할 수 있습니다. 기존 피격/취소/중단 우선순위는 게임의 기존 상태 관리자가 결정합니다.

## 8. 실제 프로젝트에서 확인할 것

기존 식별자 유지, 경로와 텍스처 등록, 전 상태 전환, 중단된 스킬의 판정 취소, 중복 피해 방지, 이동 속도·발 접지, VFX 위치, 피벗, 사망 유지, 리소스 압축 품질을 확인하세요. 이 팩 안의 테스트는 독립 플레이어와 실제 PNG Canvas 렌더링을 검증하며 프로젝트 소스가 없는 기존 게임 실행을 대신하지 않습니다.
