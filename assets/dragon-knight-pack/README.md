# 홍염의 용기사 애니메이션 패키지

붉은 용을 탄 금발 여기사의 **14개 동작, 총 80개 캐릭터 프레임**입니다.
원본의 적금색 갑옷·포니테일·붉은 리본·창·망토·붉은 용·크림색 배와 날개막을 기준으로 제작했습니다.
오른쪽을 향한 측면 게임 시점이며, 상세한 일러스트 표현을 유지했습니다.

## 먼저 미리보기

압축을 푼 뒤 `preview/index.html`을 브라우저로 열면 인터넷 연결 없이 재생됩니다.
동작 선택, 일시정지, 프레임 탐색, 속도 조절, 이펙트 분리, 밝은/어두운 배경과 투명도 검사가 가능합니다.
`preview/gifs/`에는 동작별 GIF 14개가 있습니다. GIF는 검수용 어두운 배경이며 실제 게임 PNG는 투명합니다.

## 파일 규격

- 게임 프레임: **256×256 RGBA PNG**, 공통 발 기준점 **(128, 232)**.
- 선명한 고해상도 버전: **512×512 RGBA PNG**, 기준점 **(256, 464)**.
  같은 80개 자세를 생성 원본에서 직접 조립했습니다. 256px 파일을 확대해서 만들지 않았습니다.
  `DragonKnight/hd/`와 `animation_data/dragon_knight_hd.json`에 별도로 있습니다.
  오프라인 미리보기는 이 512px 시트를 사용합니다.
- 방향: 오른쪽. 왼쪽 이동이 필요하면 게임에서 전체 레이어를 함께 반전합니다.
- 프레임 파일명: `01.png`부터 시작. 시트는 왼쪽→오른쪽, 위→아래 순서입니다.
- 4프레임 시트: 2열×2행, 512×512px.
- 6프레임 시트: 3열×2행, 768×512px.
- 8프레임 시트: 4열×2행, 1024×512px.
- 시트에는 번호·구분선·텍스트가 없습니다. 번호가 있는 QA 이미지는 `qa/`에 분리했습니다.
- `authoring/generated/`에는 고해상도 생성 원본 시트와 별도 VFX 원본 아틀라스가 있습니다.
  생성 원본은 게임용 정렬 이전 자료입니다. 게임에서는 `DragonKnight/`의 검수·정렬된 파일을 사용하세요.

## 동작과 타이밍

| 동작 | 애니메이션 ID | 프레임 | 한 주기/재생 시간 | 종료 | 주요 이벤트 (PNG 번호) |
|---|---|---:|---:|---|---|
| 대기 | idle | 4 | 1.00초 | 반복 | — |
| 걷기 | walk | 6 | 0.75초 | 반복 | — |
| 달리기 | run | 6 | 0.50초 | 반복 | — |
| 일반 공격 | attack | 6 | 0.57초 | 대기로 복귀 | 03 타격 |
| 피격 | hit | 4 | 0.365초 | 대기로 복귀 | — |
| 사망 | death | 6 | 1.01초 | 마지막 자세 유지 | 06 전투불능 |
| 승리 | victory | 4 | 0.91초 | 마지막 자세 유지 | — |
| 용창 연격 | dragon_lance_combo | 6 | 0.60초 | 대기로 복귀 | 02·03·04 연속 타격 |
| 홍염의 숨결 | crimson_breath | 6 | 0.81초 | 대기로 복귀 | 03 방출 시작, 05 방출 종료 |
| 비룡 돌진 | wyvern_charge | 6 | 0.685초 | 대기로 복귀 | 03 돌진 시작, 04 타격, 05 제동 |
| 생명의 용맥 | life_dragon_vein | 6 | 0.96초 | 대기로 복귀 | 04 치유 |
| 용린 결계 | dragon_scale_barrier | 6 | 1.00초 | 대기로 복귀 | 03 결계 발동 |
| 천룡의 심판 | heaven_dragon_judgment | 6 | 0.87초 | 대기로 복귀 | 04 심판 |
| 홍염천룡참 | crimson_celestial_slash | 8 | 1.05초 | 대기로 복귀 | 05 궁극기 타격 |

JSON의 `frame`은 **0부터 시작**합니다. 예: JSON frame=2는 PNG `03.png`입니다.
`durations_ms`가 재생 시간의 기준이며 고정 FPS보다 우선합니다.
공격·궁극기의 타격 자세에는 별도의 유지 시간이 있습니다.

## 디렉터리

- `DragonKnight/spritesheets/`: 캐릭터 시트 14개.
- `DragonKnight/frames/`: 개별 캐릭터 PNG 80개, 스킬은 `skills/` 아래.
- `DragonKnight/hd/`: 같은 80개 자세의 512px 개별 PNG 80개와 시트 14개.
- `DragonKnight/effects/`: 공격과 7개 스킬의 전/후면 VFX 레이어, 100개 PNG와 16개 시트.
  준비·복귀 프레임에는 의도적으로 비어 있는 투명 VFX 파일이 포함됩니다.
- `animation_data/dragon_knight.json`: 파일 경로, 프레임 영역, 시간, 종료 동작, 판정 이벤트와 레이어 참조.
- `integration/updated_project_files/`: 새로 작성한 엔진 독립 JavaScript 재생기와 게임 연결 예제.
- `integration/integration_guide.md`: 설치, 기존 ID 보존, 타격 이벤트 연결과 이동 속도 조절 안내.
- `integration/original_backup/`: 프로젝트 소스 미제공 상태 안내. 기존 코드 백업으로 오인하지 마세요.
- `authoring/`: 원본 참고 이미지, 생성 원본, 프롬프트, 정렬 규칙.
- `qa/`: 접촉 시트, 시각 검수 기록, 파일 검증과 재생기 테스트 결과.
- `tools/`: 에셋 조립, 미리보기 생성, 검증, 재생기 테스트, ZIP 자동 생성 코드.
- `asset_manifest.json`: 압축에 포함된 파일의 크기와 SHA-256.

## 기존 프로젝트 적용 상태

기존 게임 프로젝트 소스와 게임 엔진은 제공되지 않았습니다.
따라서 기존 프로젝트를 수정하거나 그 게임에서 실행·검증했다고 주장하지 않습니다.
새로 작성한 재생기는 실제 에셋과 함께 독립 HTML 미리보기에서 동작하며 별도 자동 검사를 제공합니다.
HTML5/Canvas 프로젝트는 제공된 모듈을 연결할 수 있고, 다른 엔진은 PNG와 JSON 타이밍을 가져와 사용합니다.
프로젝트 고유 스킬 ID·피해량·버프 지속 시간·충돌 판정은 기존 게임에서 유지해야 합니다.

## 검증과 ZIP 재생성

실행 환경: Python 3.10 이상, Pillow. 에셋 재조립은 NumPy·SciPy도 필요합니다.
재생기 검사는 Node.js 18 이상에서 실행할 수 있습니다.

```bash
python3 tools/validate_assets.py
node tools/test_player.mjs
node tools/test_offline_preview.cjs
python3 tools/build_zip.py
python3 tools/validate_assets.py --zip ../Dragon_Knight_Animation_Pack.zip
```

생성 원본에서 다시 조립하려면:

```bash
python3 tools/build_assets.py
python3 tools/build_preview.py
```

자동 검사는 지정된 프레임 수, RGBA·투명도, 캔버스·기준점, 파일 경로, JSON 참조,
시트/개별 프레임 일치, 중복 그림, GIF 프레임·시간, 이벤트 범위, ZIP CRC·SHA-256을 확인합니다.
그림의 의미·사족 보행의 해부학적 자연스러움은 자동 파일 검사만으로 증명할 수 없으므로
`qa/visual_review.md`와 실제 미리보기도 함께 확인하세요. 프로젝트 단위 발 접지·이동 속도는 월드 스케일에 맞춰 조절합니다.

`test_offline_preview.cjs`는 `@napi-rs/canvas`로 실제 PNG를 읽어 내장 HTML의 JavaScript를 실행하고
80개 자세·레이어와 재생 컨트롤을 검사합니다. CSS·모바일 브라우저 레이아웃 검사는 별도입니다.
`test_preview.cjs`는 Playwright와 Chromium이 설치된 환경에서 브라우저 검사를 다시 실행하는 선택 도구입니다.
