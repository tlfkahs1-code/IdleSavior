# 전진형 모험 · 지역 배경

2026-10-08. 게임 UI: 진녹색 #123e2d / #145d3d, 화이트 카드, 옅은 녹색 바탕. 큰 아이콘 메뉴, 전투 중심 배치, 성장 상세 접기. 기존 보유 캐릭터·장비·경제 데이터 보존.

스테이지가 바뀌면 1.2초 이동 구간을 재생하며 배경이 흐르고 몬스터가 우측에서 등장한다. 전투 타임라인은 이동이 끝난 뒤 시작하며 카메라는 전투 중 정지한다. 50라운드마다 기존 지역 정의에 따라 6종 배경을 전환한다. 10라운드 보스와 몬스터 구성은 기존 서버 규칙을 유지한다. 패배로 이전 스테이지로 돌아오면 재정비·재도전으로 안내한다. 임의로 성장이나 보상을 초기화하지 않는다.

배경은 built-in image_gen으로 새로 생성했다(transparent_background=false). 원본 region-atlas.png, 분리 결과 region-0.webp ~ region-5.webp. UI 아이콘은 코드 SVG. 원래 보석섬 배경도 보존했고 새 배경 로드 전 대체 화면으로 사용한다.

배경 가장자리 연결은 렌더링 시 교차 미러 타일로 이어 붙여 분리선이 나타나지 않게 했다. 지역이 달라질 때는 1.2초 동안 교차 전환한다. 이것은 전투 화면의 표시 흐름이며 서버 전투·드롭 경제는 변경하지 않았다.

검증: journey.test.cjs의 단계당 1회 이동, 카메라 정지, 누적 전진, 지역 전환 테스트 통과. 브라우저에서 숲→설원 이동과 도착 확인, 실제 전투·장비 메뉴 확인, 오류 로그 없음. 진행에 영향 없는 지역 검토는 ../../journey-preview.html.

## 최종 배경 프롬프트

Game background atlas for a side-scrolling Korean fantasy idle RPG. EXACT six equally sized rectangular panels in 3 columns × 2 rows, NO gutters, NO frames, NO text, NO characters, NO monsters, NO UI. Overall canvas wide 2304x860 if possible, each panel landscape 16:9. Panel row-major 1: lush emerald forest, giant trees, mossy ruined stone path; 2: ancient ruined fortress with broken arches and overgrown stones at warm dusk; 3: icy glacier forest with snowy evergreens and blue ice at twilight; 4: volcanic canyon, basalt path, lava rivers, warm red haze; 5: dark gothic demon citadel, purple moon and towering spires; 6: misty ocean coast, ruined stone causeway and turquoise waves. All six have a clear continuous walkable horizontal stone/earth ground across the bottom 30% of their panel with room for sprites on top, scenic midground, layered atmospheric distant scenery. Attractive polished hand-painted 2D fantasy game art, rich muted colors, softly lit, detailed without clutter, legible silhouettes. No floating islands beneath characters. No labels or border.

## Forward movement and iPhone-inspired dock
Saintess tier 2–9 chart walks and Fallen Saint walks face right while moving; tier 1 Saintess already faces right. Idle and combat poses retain their source orientation. Battle occupies the upper section; character information follows below. White translucent rounded bottom dock uses deep green selection and nine original line icons. Verified equipment/adventure navigation, live travel, and zero browser console errors. Journey, Saintess tier, and Fallen animation tests passed.

