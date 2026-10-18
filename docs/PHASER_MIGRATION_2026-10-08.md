# IdleSavior 6.1 · Phaser 전투 전환

## 실행
Node.js 24 이상에서 이 폴더의 `node server-v2.cjs`를 실행하고 http://127.0.0.1:4177/ 을 연다. Windows에서는 start-game.cmd도 사용할 수 있다. Phaser 3.90.0 실행 파일과 라이선스를 vendor/phaser에 포함하여 게임 실행에 npm 설치나 외부 CDN이 필요하지 않다. 일반 npm 환경에서는 `npm ci`, `npm run vendor`, `npm start`로 동일한 고정 버전을 복원할 수 있다. 검사 명령은 `node verify-v3.cjs` 또는 `npm test`이다.

## 변경
전투 화면을 Phaser Scene, Sprite, Animation, Tween, Camera, Graphics, Text로 교체했다. 기존 combat.js의 Canvas 렌더러는 실제 게임에서 로드하지 않는다. 인벤토리 및 메뉴는 기존 HTML UI를 유지하고, 메뉴의 작은 초상화는 기존 Canvas 방식이다.

phaser-timeline.js는 서버 결과를 복사해 중복 시퀀스를 제거하고 표시 시간을 관리한다. 피해·회복·보호막 표시는 기존 서버 결과의 개시(.12), 아군 적중(.48), 적군 적중(.82) 시점에 적용한다. 이동, 준비, 공격, 피격, 사망 프레임과 발사체를 같은 표시 시계에 맞추었다. 일시정지 시 이동·애니메이션·이펙트가 멈춘다. 전투 계산, 드롭, 골드, 판매, 강화, 분해, 제작, 세트, UUID와 요청 중복 방지는 서버가 담당한다.

기존 모든 assets/incoming 파일을 유지하고 원본 이미지 568개로 Phaser 아틀라스 36장을 구성했다. 807개 고유 포즈와 993개 동작 참조, 새 클레릭 120프레임, 몬스터 8종 192프레임을 연결했다. 기존 캐릭터 성장별 그림, 성녀와 타락 성녀, 아이템 목록과 등급별 장비, 레벨업 및 스킬 효과를 재사용한다. 이미지가 없는 나이트 등은 Phaser 대체 캐릭터로 표시한다. 원본의 크롭·발 위치를 유지하면서 기존 크기 보정값을 적용했다. 원화 자체의 얼굴 비율 차이는 다시 그린 것이 아니다.

클레릭 팩은 incoming/cleric_game_pack_v2에 원본 전체를 포함한다. 기본 직업과 1–4/5–7/8–9단 전직 이름 규칙 및 기존 최대 레벨 300을 유지한다. 팩에 포함된 레벨 500/새 스킬 기획은 참고 자료로 보존하며 별도 승인 없이 서버 성장 규칙을 교체하지 않았다.

정지한 배우가 화면 밖에 나타나던 Phaser seek(0) 문제, 다중 아틀라스 페이지의 고단계 캐릭터 표시, 회복·보호막 시점, 사망 유지, 패킷 중복, 빈 전투 시작, 미리보기의 파티 선택 유지, 선택 정보의 오래된 능력치, FX 마지막 프레임 및 일시정지를 수정했다. v6 경제 입력 검증·압축 응답·인벤토리 요청 경쟁 처리도 반영했다.

## 확인 범위
임시 저장을 쓰는 기능 검사 22개 통과. 항목별 로그는 phaser-verify-phaser.log. SQLite 읽기 전용 비교로 기존 아이템 전체 필드·UUID, 거래 기록, 캐릭터와 진행, 원본 assets/incoming 파일 보존 및 integrity_check를 확인했다. 결과는 phaser-preservation-report.json.

실제 브라우저에서 WebGL Phaser 전투와 원본 텍스처 로드, 고단계 성녀·타락 성녀·클레릭, 일시정지, 390px 모바일 폭의 넘침 여부, 이미지 대체 모드를 확인했다. 별도 미리보기는 /scene-preview.html이며 실제 저장을 읽거나 변경하지 않는다. /scene-preview.html?fallback=1은 이미지 대체 검사다.

실물 휴대폰 터치·GPU별 호환성, 실제 스피커 재생 및 npm ci 실행은 확인하지 않았다. 모든 아이템 종류와 모든 프레임을 각각 육안 검수한 것은 아니며 자동 아틀라스 검증으로 경로·프레임·원본 보존을 확인했다. 브라우저 확인 결과는 phaser-browser-qa.json에 기록한다.

## 파일 구성
phaser-battle.js: 실제 Scene과 표시 객체. phaser-timeline.js: 서버 결과 표시 시계. phaser-assets.js 및 assets/phaser: 프레임 정보와 아틀라스. cleric-portrait.js: 메뉴 초상화. package.json/lock, vendor/phaser: 실행 의존성. work/build-phaser-assets.py: 기존 원본으로 아틀라스 재구성. README/HANDOFF의 아래쪽 v5·v6 내용은 이전 작업 기록이다.
