# 사냥 드롭 · 옵션별 자동분해 · 통일 UI (2026-10-12)

실제 `outputs/IdleSavior`의 서버와 게임 화면에 적용했다. 가로모드 우선이며 세로모드 정식 개발은 계속 보류한다.

## 드롭

`hunting-loot-rules.js`를 서버와 사냥터 안내에서 공유한다. 일반/정예/보스의 무작위 장비 생성 확률은 기존 확률의 10%로, 90% 감소했다. 발견 옵션과 정예/보스 배율을 계산한 뒤 기존 상한 85%에 0.1을 곱하므로 최대 확률도 8.5%다. 장비 발견은 출전 동료 평균이며 옵션은 동료별 200% 상한을 반영한다. 재료·골드 기본 수급과 별도 무한룡 도전/유물 던전 확정 보상은 유지했다. 이미 보관한 장비를 삭제하거나 옵션을 다시 굴리지 않았다.

## 옵션

Blizzard 공식 Arreat Summit의 [접두 옵션](https://classic.battle.net/diablo2exp/items/magic/pre.shtml)과 [접미 옵션](https://classic.battle.net/diablo2exp/items/magic/suf.shtml)의 전용/개별 스킬, 원소 피해, 저항, 속도, 회복, 파밍, 발동 효과 범주를 참고하여 우리 전투에 맞게 확장했다. Diablo II와 수치·전체 시스템이 동일한 구현은 아니다.

- 정의 등록 358개 / 실행 지원 354개 / 현재 출시 13직업 신규 드롭 201개.
- 현재 생성: 기본11, 전투·회복·파밍30, 원소29, 스킬99, 확률 발동18, 고유14.
- 출시 직업별 스킬13 + 개별 스킬81 + 전체1 + 계열4. 한 장비의 전용 옵션은 같은 직업으로 묶인다.
- 화염·냉기·번개·독·신성·암흑·비전 속성 부여가 실제 추가 피해를 만들며 피해 강화·관통·저항도 적용된다.
- 기본/스킬/광역/마무리 피해, 적중·처치·막기 회복, 반사, 확률 발동과 보호 효과, 골드·경험치 보너스를 실제 판정에 연결했다.
- 미출시 직업 옵션은 새 드롭에서 제외했다. 마나3종과 이동속도1종(총4개)의 미지원 정의는 기존 저장 호환을 위해 남기고 새 생성에서 제외했다.
- 기존 제우스 무기 고정 공격력35% / 전체 스킬+3을 유지한다. 새 롤에서 등급별 옵션 개수도 지킨다.
- 장비 비교는 실제 상한, 새 저항·파밍 보너스 및 개별 스킬 레벨 변화를 표시한다.

## 자동분해 조작

장비 → 자동분해 → 옵션별 보관 기준에서 옵션을 검색하거나 분류를 고른다. 체크한 옵션은 최소 수치를 입력할 수 있고 하나라도 만족하면 보관한다. 분류 선택/해제, 전체 해제, 추천 기준 버튼을 제공한다. 개별 스킬/고유 효과를 해제하면 해당 전체 보관 규칙도 해제된다. 별도 ‘추가 전체 보관 기준’의 상위80% 규칙은 독립적인 OR 보호이므로 같이 확인한다. 미출시 저장 호환 옵션은 ‘현재 신규 드롭 없음’을 표시한다.

‘기준 미리보기’는 최근 보관500개로 조건만 확인하며 실제 분해하지 않는다. ‘설정 저장’ 이후 새 사냥 드롭에 적용된다. 장착·귀속·잠금·강화·세트·신화는 보호한다. 원본 계정의 보존 옵션/등급 설정은 호환 변환했으며 검수 중 임의로 새 정책을 저장하지 않았다.

옵션 정의/단위/추천값은 읽기 전용 캐시를 사용한다. 각 분해 이력에 354개 전체 정책을 중복 저장하는 대신 SHA256 지문과 요약을 저장한다. 전체 정책은 설정 저장 이력에 남는다. 정책 부분의 예시 직렬화 크기는10,438→261바이트로 감소했다.

## UI

`management-seamless.css`, `auto-option-select.css`로 장비·미션·소환·메뉴와 내부 페이지를 모험의 동일한 배경, SUIT, 크림색 글자, 얇은 금빛 강조, 어두운 반투명 읽기면으로 통일했다. 활성 메뉴는 채움 박스 없이 작은 표시선으로 맞췄다. 같은 이미지 URL을 재사용하고 비싼 blur와 추가 전투 인스턴스를 만들지 않았다. 장비 아이콘 중앙정렬과10슬롯을 보존했다.

## 검증

독립 임시 SQLite 및 모형 UI 테스트:

- hunting-loot-balance.test.cjs: 서버 드롭 경계, 정확한90% 감소, 출전 발견 옵션 상한, 유물 확정 보상, SQLite 무결성.
- affix-expansion.test.cjs: 출시 개별81스킬 실제 engine.tick 효과, 타직업 미적용, 7원소 피해/관통/저항, 신규 발동/전용 고유, 골드/XP, 저장/장착/재시작 호환.
- auto-dismantle.test.cjs / auto-dismantle-http.test.cjs / auto-dismantle-ui.test.cjs: 최소 단위·모든 선택/해제·legacy 호환·인증/멱등·보호·일회재료·실제 사냥/방치·미리보기 경쟁·검색만 했을 때 저장상태 유지·compact 감사 기록.
- loot.test.cjs(5,658회 롤), item-combat.test.cjs, saints.test.cjs, enhancement.test.cjs, equipment-compare.test.cjs, zeus-fixed.test.cjs, damage-boss.test.cjs, inventory-async-state.test.cjs(37체크), illustration-lobby.test.cjs 통과.
- 오래된 전체 검증의3인 제한/1초 적공격/유니크 제작/과거 DOM 모형 단언은 현재 게임 규칙과 달라 실패한다. 이 테스트들을 통과했다고 기록하지 않았다.

실제 브라우저:

- 기본1101×930에서 장비·미션·소환·메뉴와 자동분해 검색/최소값 화면을 확인했다.
-1280×720에서 가로 넘침 없음,10슬롯,68px 하단 메뉴, 단일 전투 캔버스 확인.
- SUIT 실제 family, 공통 배경 URL, 활성 메뉴 투명화,354개 옵션 입력 및 드래곤나이트8개 검색 결과 확인.
- 검색만 해도 저장 버튼이 활성화되던 문제 및 옵션창 흰 배경을 수정 후 재확인. 마지막 콘솔 경고/오류 없음.
- 실물 모바일 및 세로모드 정식 QA는 수행하지 않았다.

## 파일·백업

핵심 수정: hunting-loot-rules.js, inventory-economy.cjs, economy.cjs, item-option-config.json, item-option-data.js, loot-rules.js, combat-effects.js, engine.js, auto-dismantle-rules.js, auto-dismantle.cjs, auto-dismantle-ui.js, equipment-compare.js, item-fx.js, combat-feedback.js, farming-app.js, game-v2.html, management-seamless.css, auto-option-select.css.

SQLite 백업: backups/loot-options-ui-20261012-125841/farming-v2.sqlite (PRAGMA integrity_check=ok).
작업 검수 화면: outputs/ui-polish/unified-equipment-20261012.png, unified-missions-20261012.png, unified-summon-20261012.png, unified-menu-20261012.png, auto-option-skills-20261012.png.

## Chrome 배경 애니메이션

사용자가 기존 ‘새로운작업할곳’에서 모험 원본을 주고 자연스러운 애니메이션을 제작하라고 요청했다. 정확한 대화는 확인했으나 파일URL 접근 권한이 꺼져 첨부가 차단됐다. 설정을 임의로 켜지 않았다. 제작 요청서는 별도로 준비했으며 원본/새 지시 전송 완료를 주장하지 않는다. 기존 중지된 UI 패치와 자동 확인 예약을 재개하지 않는다.
