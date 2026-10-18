# 제공 원화 적용

- 성녀 4–9단: 대기8 / 이동12 / 공격8 / 시전8 / 궁극기16 / 피격4. 원본 RGBA 유지, 768 공통 캔버스 및 발 앵커. 동작 변경 시만 초기화하는 delta-time 재생. 대기6, 이동10, 공격12, 시전10, 궁극기12, 피격10fps 기본; 공격/궁극기는 프레임별 시간 적용.
- 마법사: 1–3단 모자 없는 원화, 4–7단 기본 모자, 8–9단 자수 망토. 연속 동작 원본의 반복된 외형 변형은 별도 사이클로 구분했다. 1–3단의 별도 걷기/피격 연속 시트는 제공되지 않아 기본 자세를 사용한다. 고단 원본 일부 최하단 프레임은 원본부터 발이 잘려 첫 완전 사이클을 사용했다.
- 레벨업/스킬: 3시트 각 6열4행, 72개 프레임. 최초 접속 시 레벨업 연출 없음. 실제 레벨 상승에 1회, 치유/보호막은 실제 대상, 속성 타격은 전투 패킷에 맞춰 유한 재생.
- 장비: 등급별 40개 + 종합 목록 294개(노말168/매직63/레어42/유니크21) 원화 등록. 21종류의 필터와 등급 색상, 확대 보기. 노말500/매직200/레어100/유니크50은 전체 구성 계획이며, 850개 서로 다른 장비 능력치/드롭 정의 구현을 뜻하지 않는다. 현재 3슬롯 보유 장비는 검/갑옷/부적 원화 연결. 신규 슬롯/옵션/등급별 드롭은 미확정. 마지막 표 열10/4/2/1의 의미도 미확정이다.
- 시트가 촘촘해 효과가 인접 셀과 닿거나 원본에서 잘린 부분이 있다. 네이티브 경계 및 가장 큰 캐릭터/장비 영역을 기준으로 자르고 픽셀을 보존했다. 없는 픽셀을 임의 재생성하지 않았다. 작은 종합 목록 아이콘은 원본 해상도 한계가 있다.

## 저장 경로

`assets/saint-animation`, `assets/mage-animation`, `assets/provided-fx`, `assets/equipment-grades`, `assets/item-list`에 원본/프레임/manifest 보존. 재현 스크립트는 `work/import-*.py`, 연결 코드는 `work/connect-*.cjs`. 테스트는 `sheet-animation.test.cjs`, `provided-fx.test.cjs`.

## 이미지 편집 도구 및 최종 프롬프트

Imagegen skill / built-in image_gen 사용. 불투명 마법사8시트와 효과3시트에 다음 프롬프트를 적용하고 RGBA alpha를 그대로 저장했다. 각 결과를 원본 크기·포즈·배치와 확인한 후 네이티브 프레임 분리했다.

“Edit this exact supplied game sprite sheet ONLY to remove the opaque colored background, producing true transparent RGBA. Preserve every individual character/effect frame, colors, pose, face, limbs, staff, fine outline, glow. Keep EXACT original image aspect ratio, grid positions, count and spacing: [해당 시트 열/행]. Do not redraw, add frames, remove frames, merge frames, move cells, enlarge a character, crop edges, add shadows, text, panels or checkerboard. For luminous effects preserve local glow alpha but remove the broad background gradients. Output a single transparent sprite sheet.”

설정: `transparent_background=true`, `referenced_image_paths` 원본. 원본/도구 결과 경로 목록은 `work/clean-assets.json`. 프로젝트가 외부 임시 경로를 참조하지 않도록 최종 결과를 assets에 복사했다.
