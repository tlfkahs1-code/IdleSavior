# 직업 획득과 순차 공개

일반 직업은 game-data.js의 acquisition=mission 및 recruitMissions 조건으로 한 번 영구 획득합니다. 히든은 acquisition=hidden이며 히든 소환에서만 등장합니다. class-release.json이 공개 목록입니다. 공개 목록에 일반 직업을 추가해도 가챠에는 들어가지 않고 직업 미션이 열립니다.

공개: node manage-classes.cjs release necromancer
예약: node manage-classes.cjs reserve necromancer
서버를 재시작하면 반영됩니다. 기존 보유 캐릭터는 유지됩니다.

히든 소환: 1회 240골드 / 10회 2,400골드. 현재 성녀와 타락한 성녀 각 50%. 중복은 개별 동료로 보관합니다. 히든 보관 50칸과 일반 영구 직업을 별도로 계산하여 히든 중복이 일반 직업 획득을 막지 않습니다. 일반 미션에는 골드 비용이나 만료가 없습니다.
