# 검성 — SD 애니메이션 RPG 패키지

사용자가 제공한 `authoring/style_reference.webp`의 큰 머리, 짧은 몸통·팔다리, 약 3~3.5등신 애니메이션풍을 기준으로 새로 제작한 버전입니다. `authoring/reference.png`가 이 패키지의 디자인 기준입니다.

## 확인 방법

압축을 풀고 `preview/index.html`을 브라우저에서 여세요. 이미지와 설정을 HTML에 내장해 설치·서버 없이 동작을 선택하고 재생할 수 있습니다. 동작별 GIF는 `preview/`, 실제 Canvas 재생 코드로 출력한 전체 영상은 `qa/runtime-playback.mp4`에 있습니다.

## 구성

- `Character/frames/`: 24개 동작, 268개 256×256 RGBA PNG
- `Character/spritesheets/`: 6프레임 3×2, 8프레임 4×2, 12프레임 4×3, 16프레임 4×4의 시트 24개
- `Character/effects/`: 별도 앞·뒤 투명 이펙트 PNG와 시트
- `animation_data/swordsaint.json`: 경로·프레임별 시간·반복·종료 상태·기준점·스킬 이벤트
- `integration/`: 재사용 가능한 JavaScript 재생기와 이벤트 연결 예제
- `authoring/`: 기준 이미지, 원화, 전체 프롬프트, 수정 자료
- `tools/`: 프레임 추출·미리보기·검증·ZIP 생성 도구
- `qa/`: 파일 검사, 코드 검사, 시각 검수 기록

## 제작 자료 재사용

포즈는 내장 이미지 생성 도구로 실제 팔·다리·몸통 자세를 새로 그렸습니다. Python은 원화 분리, 알파 정리, 크기·기준점 정렬, 시트 출력과 독립 이펙트에 사용했습니다. 정지 캐릭터 이동만으로 동작을 만들지 않았습니다. 원화 재생성 프롬프트는 `authoring/production-prompts.json`에 있습니다. 이미지 생성은 확률적이어서 동일 프롬프트만으로 동일 픽셀의 원화를 보장하지 않습니다. 포함된 원화에서 최종 에셋을 다시 빌드하는 과정은 재현 가능합니다.

Python 3와 Pillow, NumPy, SciPy가 필요합니다. `python tools/build_assets.py`, `python tools/build_previews.py`를 순서대로 실행하세요. Node.js에서 `node tools/test_player.cjs`로 재생기 테스트를 실행합니다. 영상 재출력은 `@napi-rs/canvas`와 ffmpeg를 설치한 후 `node tools/render_runtime.cjs`로 실행합니다. 마지막으로 `python tools/validate_assets.py`, `python tools/build_zip.py`를 실행하면 부모 폴더에 ZIP과 검증 JSON이 생성됩니다.

## 적용 및 확인 범위

`integration/integration_guide.md`를 참고하세요. 게임 원본 소스가 제공되지 않아 기존 게임을 수정하거나 백업하지 않았습니다. 독립 재생 코드·실제 PNG 렌더링 검사와 기존 엔진 내 테스트는 서로 다릅니다. 기존 엔진 내 테스트와 대화형 브라우저 프레임 페이싱 검사는 수행하지 않았습니다.

AI 원화의 작은 갑옷·의복 문양이나 머리카락 선은 프레임 사이에 미세하게 달라질 수 있습니다. 이동량·발 접지 구간은 초기 설정이며, 대상 게임의 좌표·이동 속도에 맞춰 보정해야 합니다. 픽셀 단위로 동일한 문양이나 물리적으로 완전한 발 잠금을 보장하지 않습니다. 실제 검수 내용과 수정 이력은 `qa/visual-review.md`에 기록합니다.
