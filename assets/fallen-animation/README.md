# 타락한 성녀 교체 · 2026-10-08

기존 전투·동료·직업 도감의 타락한 성녀 동작을 새 자료로 교체했다. 진행 데이터와 별도 원화 컬렉션은 보존했다. 코드 백업: ../../backups/before-fallen-replacement.

## 연속 동작

대기 8 (6fps), 이동 12 (10fps), 공격 8 (12fps 기준 가변 유지 시간), 시전 8 (10fps), 궁극기 16 (12fps 기준 가변 유지 시간), 피격 4 (10fps). 이동은 마지막 수정본 5e388573을 사용. 앞서 보낸 이동 초안 6d067fe0은 사용하지 않는다.

768×768 RGBA 공통 캔버스, 발 기준점 (384,650), 몸체 높이 약 280px. 프레임은 왼쪽→오른쪽, 다음 줄 순서. 보간 없는 원본 크롭 후 고품질 리샘플링으로 정렬. 원본 PNG도 보관했다.

Player는 delta time으로 누적하며 동작이 바뀔 때만 초기화한다. 대기/이동은 반복, 나머지는 1회 후 현재 이동 여부로 복귀. 공격 중 이동 요청으로 끊지 않으며 같은 전투 이벤트는 중복 재시작하지 않는다. 준비/타격/회복의 프레임 유지 시간은 fallen-animation.js specs에 명시했다. 60/144Hz 동등 재생과 단발 복귀 테스트 통과.

연속 시트는 상위 단계 외형으로 판단해 8~9단에 연결했다. 1~7단은 별도 단계표의 외형/자세를 사용한다. 단계표의 단일 자세를 다수의 서로 다른 프레임이라고 설명하지 않는다. 사용자 답변에 따라 연결 범위는 변경 가능.

## 이미지 점검과 한계

원본의 붉은 가장자리 잔색, 칸 경계에 닿거나 옆 칸으로 넘어가는 궤적을 확인했다. manifest.json qa에 프레임별 경계 접촉을 기록했다. 공통 캔버스는 충분히 넓지만 원본 칸 밖으로 넘어간 그림의 복구까지 완전히 끝났다는 뜻은 아니다. 투명 여백 보정 시도는 포즈/경계 보존이 충분하지 않아 연속 동작에는 채택하지 않았다. 원본 동작을 우선 보존했다.

단계표는 built-in image_gen(transparent_background=true)으로 검은 배경과 라벨을 분리했다. 생성 편집으로 작은 디테일이 원본과 달라질 수 있다. 결과는 ../fallen-tiers에 저장했다. 기존 스킬 수치/판정은 바꾸지 않았다.

## 단계표 추출 프롬프트

Edit target: attached Fallen Saint evolution chart. Background extraction only. Remove black background, all text labels, heading, gold table borders and left row labels. Retain the EXACT 4 columns of tier 1-4 and six rows of character poses (idle, walking, normal attack, casting, ultimate, hurt), same row-major placement. Transparent RGBA background. No redesign, no new costume, preserve blonde hair, red eyes, black/red clothing and each tier's halo/wing progression. Layout equal 4 columns and six rows over the full output with NO header padding. Within every cell shrink contents sufficiently to leave 15% empty padding on all edges, full feet, staff, halo and effects uncut. No neighboring sprite overlap.

Edit target: attached Fallen Saint evolution chart. Background extraction only. Remove black background, all text labels, heading, gold table borders and left row labels. Retain the EXACT 3 columns of tier 5-7 and six rows of character poses (idle, walking, normal attack, casting, ultimate, hurt), same row-major placement. Transparent RGBA background. No redesign, no new costume, preserve blonde hair, red eyes, black/red clothing and each tier's halo/wing progression. Layout equal 3 columns and six rows over the full output with NO header padding. Within every cell shrink contents sufficiently to leave 15% empty padding on all edges, full feet, staff, halo and effects uncut. No neighboring sprite overlap.

Edit target: attached Fallen Saint evolution chart. Background extraction only. Remove black background, all text labels, heading, gold table borders and left row labels. Retain the EXACT 2 columns of tier 8-9 and six rows of character poses (idle, walking, normal attack, casting, ultimate, hurt), same row-major placement. Transparent RGBA background. No redesign, no new costume, preserve blonde hair, red eyes, black/red clothing and each tier's halo/wing progression. Layout equal 2 columns and six rows over the full output with NO header padding. Within every cell shrink contents sufficiently to leave 15% empty padding on all edges, full feet, staff, halo and effects uncut. No neighboring sprite overlap.

## 연속 시트 보정 시도 프롬프트

Repair only sprite-atlas gutters and clipped edges. Preserve exact frame count and row-major pose sequence, costume, face, staff, halo and effects. Put each complete sprite in its own cell with at least 15% transparent padding; restore clipped tips/arcs, remove neighboring fragments and stray edge fringes, preserve intentional red glow. Fixed body scale and foot baseline, true RGBA. Three variants: attack 4×2/8; cast 4×2/8; ultimate 4×4/16. These candidates were inspected but not adopted.

## GIF 참고 적용

사용자 GIF는 motion-reference.gif로 보존했다. 900×640, 75프레임, 프레임당 80ms(총 6초). 비교용으로 보관하며 게임 위에 패널 배경을 올리지 않는다. GIF의 흐름을 참고해 공통 발 기준점, 실제 동작 전환 시 60ms 연결, 궁극기 완주 표시 시간을 적용했다. 동작 속도는 사용자가 지정한 fps를 우선했다. 동작 테스트 미리보기는 ../../fallen-motion-preview.html에 있다.
