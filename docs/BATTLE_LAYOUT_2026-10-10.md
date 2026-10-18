# 전투 화면 배치 변경

사용자 참고 이미지에 맞춰 전투를 가로 화면 중심으로 구성했다.

- 왼쪽 아군 최대 6명, 오른쪽 실제 몬스터 무리를 엇갈린 행에 배치.
- 근접 동작은 행을 유지하는 짧은 전진과 복귀로 구성. 공격 판정 시점은 유지.
- 각 캐릭터 위에 이름과 체력/보호막 표시. 적 체력은 붉은색.
- 상단 지역/라운드/웨이브, 진행 표시, 적 전체 체력, 일시정지.
- 하단 출전 초상화, 자동 스킬 대기시간, 메뉴. 초상화/스킬을 누르면 동료 정보가 열린다.
- 좁은 화면은 초상화와 스킬을 전투 화면 아래에 배치. 390px 화면에서 가로 넘침 없이 64px 영웅 카드 확인.
- 웨이브는 표시 중인 전투 패킷의 이름/보스 상태를 기준으로 표시해 적 이름과 맞춘다.
- UI 갱신은 100ms 간격. 게임 전투 시간/스킬 규칙/저장 데이터는 변경하지 않았다.

변경 파일: game-v2.html, farming-app.js, combat-motion.js, phaser-timeline.js, phaser-battle.js.
추가 파일: battle-layout.css, battle-hud.js, battle-layout.test.cjs.
이전 파일: backups/battle-layout-20261010/.

검증: battle-layout, phaser-timeline, world-motion, choreography, high-priest 검사 통과.
실제 브라우저에서 화면, 영웅 정보 열기, 모바일 가로 넘침, Phaser 준비 상태 확인.
기존 scene-preview.test.cjs는 현재 초기 5명 파티를 과거 3명으로 기대해 실패한다. 이번 변경 이전부터 미리보기 fixture가 5명이어서 해당 검사는 전투 배치 검증 근거로 사용하지 않았다.
