# 게임 적용 안내

미리보기는 `preview/index.html`을 직접 열면 됩니다. 실제 게임에서는 `Character/`, `animation_data/swordsaint.json`, `integration/animation-player.js`를 리소스 경로에 복사하세요.

브라우저 전역 클래스는 `RPGAnimator`이며 CommonJS에서는 `require('./animation-player.js')`로 가져올 수 있습니다. JSON을 읽어 `new RPGAnimator(data, {onEvent: handler})`를 생성하고 `await player.preload(path => loadImage(assetBase + path))`로 PNG 시트를 로드합니다. 브라우저 Image 객체나 사용 중인 엔진의 텍스처 로더에 맞게 `loadImage` 함수를 연결하세요.

매 프레임 `player.update(deltaSeconds)`와 `player.draw(context, footX, footY)`를 호출합니다. 기준점은 프레임 좌상단에서 `(110,232)`입니다. 캐릭터 크기를 바꿀 때 앞·뒤 이펙트에도 같은 배율을 적용하세요.

`player.play('attack')`으로 상태를 바꿉니다. 대기·이동은 반복하고 사망·기절·승리는 마지막 자세를 유지합니다. 다른 일회성 동작은 JSON의 다음 상태로 전환됩니다. 자동 전환을 끄려면 `autoTransition:false`를 사용하세요.

`player.move(speed, 'walk')`, `player.move(speed, 'run')`, `player.move(speed, 'sprint')`로 이동 속도와 보행 주기를 연동합니다. 음수 속도는 뒤로 걷기입니다. 기존 엔진이 위치를 갱신한다면 기본값인 `applyRootMotion:false`를 유지해 중복 이동을 방지하세요. JSON의 이동량은 초기 보폭 설정이므로 실제 맵 스케일로 보정해야 합니다.

프레임 번호는 JSON 이벤트에서 0부터, PNG 파일명에서 001부터입니다. damage/projectile/heal/shield/buff/charge/hitstop 이벤트는 해당 프레임 진입 시 전달됩니다. `game-adapter-example.js`에 기존 스킬 ID와 판정 함수를 연결하세요. 실제 피해량이나 서버 상태 변경은 이 패키지가 임의로 수행하지 않습니다.

앞·뒤 이펙트는 독립 투명 PNG이며 `player.draw`의 `effects`, `character`, `effectLayers` 옵션으로 개별 제어할 수 있습니다. 기본 순서는 뒤 이펙트 → 캐릭터 → 앞 이펙트입니다.

기존 프로젝트 파일을 수정하지 않았으며 실제 게임 내 테스트는 미수행입니다.
