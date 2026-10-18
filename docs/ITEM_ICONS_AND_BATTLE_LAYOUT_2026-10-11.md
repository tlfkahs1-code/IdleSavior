# 아이템 원화 정리와 전투 비율 조정

## 아이템

- 흰 배경이 포함된 신들의 세트 80개는 두 원화 시트의 배경을 built-in imagegen 편집 도구로 투명 처리했다. 아이템 내부의 흰 천과 금속은 보존하도록 요청했다.
- 세트 80개, 일반 원화 294개, 등급 원화 40개, 신화 10개: 총 424개를 투명 192×192 UI 캔버스에 배치했다. 보이는 장비 모양을 최대 160px에 맞추고 가로·세로 중심 오차는 0.5px 이하로 검사했다.
- 장착칸, 보관함, 동료 장비, 강화, 상세창과 원화 도감은 동일한 시각 리소스 매핑을 사용한다.
- 원화·아이템 정의·UUID·능력치 처리와 저장 구조는 수정하지 않았다. 백업: `backups/item-icons-20261011/`.

수정/추가 파일: `item-art.js`, `equipment-grades.js`, `equipment-room.css`, `item-icon-layout.css`, `item-icon-assets.js`, `game-v2.html`, `assets/item-icons/`.

최종 저장 경로:

- `C:/Users/tlfka/Documents/Codex/2026-10-01/tofh/outputs/IdleSavior/assets/item-icons/` (424개 개별 아이콘)
- `C:/Users/tlfka/Documents/Codex/2026-10-01/tofh/outputs/IdleSavior/assets/item-icons/source-divine-1.png`
- `C:/Users/tlfka/Documents/Codex/2026-10-01/tofh/outputs/IdleSavior/assets/item-icons/source-divine-2.png`
- `C:/Users/tlfka/Documents/Codex/2026-10-01/tofh/outputs/IdleSavior/assets/item-icons/manifest.json` (원본/최종 파일, 투명 처리 요청문, 보이는 영역 측정값)

배경 추출 요청문: uniform white background only → genuine transparent alpha; preserve all 40 icons, 8 columns × 5 rows, original order/design/colors/outlines/glows; preserve internal white cloth and metal; no backdrop, checkerboard, text, frames or extra shadows.

## 전투

- 전투 화면에서 영웅은 기존 표시 배율의 70%, 일반·정예·보스 몬스터는 75%로 조정했다. 직업별 상대 비율과 원본 발 기준점은 유지한다.
- 영웅은 왼쪽 두 행, 몬스터는 오른쪽 두 행으로 배치하고 일반 전투 발 좌표는 대략 y=280~325에 놓았다. 단독 보스도 바닥 안쪽으로 내렸다.
- 이름표 높이, 체력바 폭, 그림자, 세트 오라, 몬스터 위협 오라, 독립 스킬 시트와 투사체 높이를 함께 조정했다. 드래곤나이트·성기사·주술사 분리 효과는 본체 배율을 따른다.
- 성기사·주술사 이동 보폭 계산도 실제 표시 배율을 사용한다. 동료 정보창 일러스트와 전투 판정 시점은 그대로다.

수정 파일: `combat-motion.js`, `phaser-timeline.js`, `phaser-battle.js`, `rpg-character-motion.js`. 백업: `backups/battle-layout-20261011/`.

## 확인

- 424개 PNG: 투명 모서리, 빈 이미지 없음, 정사각 크기, 보이는 모양 중심 오차, 최대 크기 검사 통과.
- 실제 보관함/장착칸/상세창: 새 리소스 로드 성공, 투명 배경, 가로·세로 중앙 오차 0px 확인.
- 실제 전투: 축소한 6명 파티와 일반 몬스터 발 위치, 이름표, 자동 스킬 표시 확인. 자동 사냥 재개.
- `phaser-timeline.test.cjs`: 패킷 불변성, HP/보호막/타격 판정 시점, 정지, 큐, 동작 라우팅 검사 통과.
- `rpg-character.test.cjs`: 268개 프레임, 피벗, 판정, 회복·보호막·저주·사망·부활 검사 통과. 수정 JS 구문 검사 통과.
- 각 지역과 모든 보스 종류의 시각적 배치를 이번 작업에서 전부 재생하지는 않았다. 공통 표시 배율/배치 적용이며 보스·피해 수치는 수정하지 않았다.

화면 확인 이미지: `proof/item-icons-centered-20261011.png`, `proof/battle-grounded-20261011.png`.
