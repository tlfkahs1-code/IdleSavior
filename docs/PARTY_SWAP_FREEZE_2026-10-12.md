# 동료 교체 후 전투 화면 정지 수정

`phaser-battle.js`의 초기 로딩 진행률 콜백이 완료 후에도 Loader에 남아 있었다. 로딩용 Phaser Text는 이미 파괴된 상태였으며, 처음 출전하는 프리스트·라파엘 등의 동적 atlas 로딩에서 `Loader.start()`가 진행률을 동기 발행하면 해당 Text를 다시 갱신했다. 이 예외로 Phaser 표시가 이전 동료에서 멈췄다. 서버 편성과 전투 저장은 정상적으로 진행되었다.

초기 로딩 완료 때 등록했던 진행률 콜백을 제거한 후 로딩 Text를 파괴하도록 수정했다. 동적 캐릭터 자원 로딩과 서버 전투 처리는 유지한다.

검증:

- `phaser-loader-lifecycle.test.cjs`: 실제 preload와 동적 loader 경로 35개 통과. 수정 전 코드 백업은 파괴된 Text 재사용 지점에서 실패함을 확인했다.
- `recent-pack-integration.test.cjs`: 283개 통과. 로딩 완료 및 일부 자원 실패 후 전투 표시 시계 재개 포함.
- `phaser-timeline.test.cjs`, `party-formation.test.cjs`, `companion-formation.test.cjs`: 통과.
- 별도 임시 SQLite 및 localhost:4181에서 사냥 중 프리스트·라파엘·검성을 차례로 처음 투입하고 전투 화면으로 복귀했다. 각 실제 sprite와 진행 packet/프레임 변화, 오류 로그 없음 확인.
- 실제 4177 게임 새로고침 후 사용자 편성 `[2,60,56,57,58,3]`과 표시 actor가 일치하며 packet 14 → 310 진행 확인.

이 수정은 서버·경제·아이템·성장·편성 데이터를 직접 변경하지 않는다. 원본 코드 백업: `backups/party-swap-freeze-20261012/`. 증거 화면: `../ui-polish/party-swap-fixed-20261012.png`.
