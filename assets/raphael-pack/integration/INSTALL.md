# 라파엘 적용 안내

## 바로 재생

ZIP을 모두 해제하고 `preview/index.html`을 최신 데스크톱 브라우저에서 여세요.
PNG 시트가 `preview/embedded_assets.js`에 내장되어 있어 인터넷이나 서버가 필요하지 않습니다.
동작 24개 선택, 정지/한 프레임 이동, 배속, 프레임 탐색, 앞/뒤 이펙트, 종료 상태, 이동 속도를 조절할 수 있습니다.
`embedded_assets.js`, `animation_data/raphael.js`, `integration/raphael_player.js`를 HTML과 함께 유지하세요.

파일 URL을 제한하는 브라우저에서는 프로젝트 루트에서 다음을 실행합니다.

```sh
python -m http.server 8000
```

그다음 `http://localhost:8000/preview/`를 엽니다.

## 웹 게임에 적용

`Character/`, `animation_data/raphael.json`, `integration/raphael_player.js`를 게임의 정적 리소스 경로로 복사합니다.
아래 예제의 `/assets/raphael/`은 그 루트 URL입니다. ES 모듈/프레임워크 의존성이 없습니다.

```html
<canvas id="game" width="800" height="480"></canvas>
<script src="/assets/raphael/integration/raphael_player.js"></script>
<script>
(async () => {
  const baseURL = new URL('/assets/raphael/', location.href).href;
  const data = await fetch(baseURL + 'animation_data/raphael.json').then(r => r.json());
  const ctx = document.getElementById('game').getContext('2d');
  const actor = await new RaphaelPlayer(data, {
    baseURL,
    onEvent(event) {
      // 이 콜백에서 게임의 실제 전투/스킬 시스템을 호출하세요.
      // event.type: hit, projectile, heal, shield, cleanse,
      // ultimate, parry, buff, bind
      // event.id: 스킬/타격 식별자, event.frame: 0부터 시작
      // event.local: 256px 이미지 좌표, event.world: 월드 좌표
      console.log(event.type, event.id, event.world);
    }
  }).load();
  actor.position = {x: 400, y: 360};
  let previous = performance.now();
  function tick(now) {
    actor.update((now - previous) / 1000);
    previous = now;
    ctx.clearRect(0, 0, 800, 480);
    actor.render(ctx); // 뒤 이펙트 → 캐릭터 → 앞 이펙트
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  window.actor = actor;
})();
</script>
```

### 상태와 이동

```js
actor.play('attack');
actor.play('skill_heal');
actor.play('ultimate_dawn');
actor.play('death'); // 끝 프레임에서 정지, idle로 자동 복귀하지 않음
actor.setVelocity(90, 0); // 걷기 및 실제 월드 이동
actor.setVelocity(180, 0); // 달리기
actor.setVelocity(270, 0, {sprint: true});
actor.setVelocity(-60, 0); // 오른쪽을 바라보며 뒤로 걷기
actor.setVelocity(0, 0); // 대기
actor.speed = 0.75; // 전체 시간 배율
```

이동 속도 / `nominal_speed_px_s`를 재생 배율에 적용합니다. 공격/스킬 도중에는 이동 애니메이션으로 덮어쓰지 않고, 반복 이동 상태에서만 위치를 적분합니다.
임의의 비반복 동작을 중단하려면 `play()`를 명시적으로 호출하세요.
기절·사망·승리·세리머니는 `hold`입니다. 복귀는 게임이 `play('idle')` 등으로 결정합니다.
긴 탭 정지 후에는 한 번의 시간 간격을 250ms로 제한합니다. 게임 서버의 시간 보정 정책은 별도로 적용하세요.

### 이벤트와 분리 이펙트

이벤트는 해당 0 기반 프레임에 들어갈 때 한 번 발동합니다. 큰 dt라도 사이의 이벤트 프레임을 순서대로 통과합니다.
같은 프레임의 복수 이벤트(궁극기+치유 등)를 모두 호출합니다. 프레임 탐색은 이벤트를 발생시키지 않습니다.
재생기는 시각 데모용 투사체만 이동시킵니다. 피해량, 적 탐색, HP, 보호막 지속시간, 쿨다운, 충돌 판정은 기존 게임의 책임입니다.
`effects`의 back/front PNG는 캐릭터와 동일한 256×256 좌표와 `(128,224)` 기준점입니다.
`durations_ms`가 재생 시간의 기준이며 효과도 같은 프레임 인덱스로 동기화합니다.
PNG는 일반 알파 합성(`source-over`)을 사용합니다. 가산 합성은 선택 사항이며 기본값이 아닙니다.
`staff_gem` 좌표는 녹색 보석 영역에서 추정한 부착점입니다. 정밀 발사구가 필요한 게임에서는 해당 좌표를 수동 미세 조정하세요.

### 다른 엔진

Unity/Godot 등의 엔진에서는 JSON의 순서대로 256×256 칸을 잘라 스프라이트를 구성하세요.
이미지 좌표는 왼쪽 위 원점이고, 픽셀 기준점은 `(128,224)`입니다. 아래쪽 원점으로 변환할 때는 y를 `256 - 224 = 32`로 바꿉니다.
격자는 6장=3×2, 8장=4×2, 12장=4×3, 16장=4×4입니다.
보간은 artwork에 맞춰 bilinear를 기본으로 권장하며 mipmap/atlas padding은 게임 화면에 맞게 결정하세요.
동작별 셀 순서는 왼쪽→오른쪽, 위→아래입니다. 프레임별 시간과 이벤트를 각각 연결해야 합니다.
실제 엔진 프로젝트가 제공되지 않았으므로 엔진별 가져오기/전투 로직 변경 및 실게임 테스트는 수행하지 않았습니다.

## 재생성 및 검사

```sh
python -m pip install -r tools/requirements.txt
python tools/build_assets.py
node tools/test_player.cjs
python tools/validate_assets.py
python tools/build_zip.py
```

`authoring/generated/`의 각 동작 원본 시트로부터 재생성합니다. 새 이미지 생성 API 호출은 필요하지 않습니다.
프롬프트로 이미지를 새로 생성하면 비결정적 결과가 나오므로 원본 PNG를 유지해야 정확히 재현할 수 있습니다.
