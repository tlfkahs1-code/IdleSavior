(function(root){const data={
  "schemaVersion": 2,
  "releaseTier": 9,
  "maxLevel": 300,
  "drawCost": 240,
  "drawPool": [
    "warrior",
    "knight",
    "rogue",
    "mage",
    "archer",
    "priest",
    "spellblade",
    "saint",
    "fallen"
  ],
  "maxHeroes": 50,
  "maxParty": 5,
  "upgradeLevels": [
    1,
    10,
    30,
    60,
    100,
    150,
    200,
    240,
    300
  ],
  "jobs": {
    "warrior": {
      "name": "검사",
      "color": "#75b8d6",
      "role": "전열 · 검",
      "base": 12,
      "hp": 110,
      "titles": [
        "검사",
        "검사",
        "검사",
        "검사",
        "글라디에이터",
        "글라디에이터",
        "글라디에이터",
        "엠퍼러",
        "엠퍼러"
      ],
      "family": "근접",
      "weapon": "sword",
      "wave": 0,
      "acquisition": "mission",
      "legacyTitles": [
        "파이터",
        "글라디에이터",
        "워로드",
        "소드마스터",
        "엠퍼러",
        "그레이트 엠퍼러",
        "소드 로드",
        "소드 엠퍼러",
        "이터널 소드"
      ],
      "titleStages": [
        {
          "name": "검사",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "글라디에이터",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "엠퍼러",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "mage": {
      "name": "소서러",
      "color": "#b99ae9",
      "role": "후열 · 마법",
      "base": 17,
      "hp": 65,
      "titles": [
        "소서러",
        "소서러",
        "소서러",
        "소서러",
        "아크 소서러",
        "아크 소서러",
        "아크 소서러",
        "아크메이지",
        "아크메이지"
      ],
      "family": "마법",
      "weapon": "orb",
      "wave": 0,
      "acquisition": "mission",
      "legacyTitles": [
        "메이지",
        "위자드",
        "소서러",
        "엘리멘탈리스트",
        "아크메이지",
        "그랜드 메이지",
        "스타 위버",
        "아스트럴 로드",
        "이터널 아크"
      ],
      "titleStages": [
        {
          "name": "소서러",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "아크 소서러",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "아크메이지",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "archer": {
      "name": "궁수",
      "color": "#91c58f",
      "role": "후열 · 활",
      "base": 14,
      "hp": 80,
      "titles": [
        "아처",
        "아처",
        "아처",
        "아처",
        "호크아이",
        "호크아이",
        "호크아이",
        "이터널 윈드",
        "이터널 윈드"
      ],
      "family": "원거리",
      "weapon": "bow",
      "wave": 0,
      "acquisition": "mission",
      "legacyTitles": [
        "아처",
        "레인저",
        "헌터",
        "스나이퍼",
        "호크아이",
        "윈드마스터",
        "스카이 로드",
        "스타 시커",
        "이터널 윈드"
      ],
      "titleStages": [
        {
          "name": "아처",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "호크아이",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 윈드",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "priest": {
      "name": "클레릭",
      "color": "#ecd098",
      "role": "지원 · 치유",
      "base": 10,
      "hp": 90,
      "titles": [
        "클레릭",
        "클레릭",
        "클레릭",
        "클레릭",
        "비숍",
        "비숍",
        "비숍",
        "하이 비숍",
        "하이 비숍"
      ],
      "family": "지원",
      "weapon": "staff",
      "wave": 0,
      "acquisition": "mission",
      "legacyTitles": [
        "클레릭",
        "프리스트",
        "비숍",
        "하이 비숍",
        "세인트",
        "아크 세인트",
        "홀리 로드",
        "세라핌",
        "이터널 라이트"
      ],
      "titleStages": [
        {
          "name": "클레릭",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "비숍",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "하이 비숍",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "rogue": {
      "name": "도적",
      "color": "#d18f9a",
      "role": "전열 · 단검",
      "base": 16,
      "hp": 75,
      "titles": [
        "로그",
        "로그",
        "로그",
        "로그",
        "나이트 스토커",
        "나이트 스토커",
        "나이트 스토커",
        "이터널 쉐도우",
        "이터널 쉐도우"
      ],
      "family": "근접",
      "weapon": "sword",
      "wave": 0,
      "acquisition": "mission",
      "legacyTitles": [
        "로그",
        "스카우트",
        "어쌔신",
        "쉐도우",
        "나이트 스토커",
        "팬텀",
        "쉐도우 로드",
        "어비스 마스터",
        "이터널 쉐도우"
      ],
      "titleStages": [
        {
          "name": "로그",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "나이트 스토커",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 쉐도우",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "spellblade": {
      "name": "마검사",
      "color": "#87d5ed",
      "role": "융합 · 검과 마법",
      "base": 30,
      "hp": 150,
      "titles": [
        "스펠블레이드",
        "스펠블레이드",
        "스펠블레이드",
        "스펠블레이드",
        "아크 블레이드",
        "아크 블레이드",
        "아크 블레이드",
        "이터널 룬",
        "이터널 룬"
      ],
      "family": "근접",
      "weapon": "sword",
      "wave": 0,
      "acquisition": "mission",
      "legacyTitles": [
        "스펠블레이드",
        "룬 나이트",
        "매직 나이트",
        "룬마스터",
        "아크 블레이드",
        "차원 기사",
        "룬 엠퍼러",
        "아스트럴 블레이드",
        "이터널 룬"
      ],
      "titleStages": [
        {
          "name": "스펠블레이드",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "아크 블레이드",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 룬",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "paladin": {
      "name": "성기사",
      "color": "#f5d889",
      "role": "근접 · 성검과 수호",
      "base": 25,
      "hp": 210,
      "titles": [
        "팔라딘",
        "팔라딘",
        "팔라딘",
        "팔라딘",
        "그랜드 팔라딘",
        "그랜드 팔라딘",
        "그랜드 팔라딘",
        "이터널 가디언",
        "이터널 가디언"
      ],
      "family": "근접",
      "weapon": "sword",
      "wave": 1,
      "acquisition": "mission",
      "legacyTitles": [
        "팔라딘",
        "홀리 나이트",
        "크루세이더",
        "템플러",
        "그랜드 팔라딘",
        "성역 수호자",
        "홀리 엠퍼러",
        "세라핌 나이트",
        "이터널 가디언"
      ],
      "titleStages": [
        {
          "name": "팔라딘",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "그랜드 팔라딘",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 가디언",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "arcane": {
      "name": "마법 궁수",
      "color": "#b0a5ee",
      "role": "원거리 · 마법 화살",
      "base": 32,
      "hp": 120,
      "titles": [
        "아케인 아처",
        "아케인 아처",
        "아케인 아처",
        "아케인 아처",
        "스타 아처",
        "스타 아처",
        "스타 아처",
        "이터널 스타",
        "이터널 스타"
      ],
      "family": "원거리",
      "weapon": "bow",
      "wave": 1,
      "acquisition": "mission",
      "legacyTitles": [
        "아케인 아처",
        "룬 레인저",
        "스펠 헌터",
        "아케인 스나이퍼",
        "스타 아처",
        "그랜드 아케인",
        "별의 추적자",
        "아스트럴 시커",
        "이터널 스타"
      ],
      "titleStages": [
        {
          "name": "아케인 아처",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "스타 아처",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 스타",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "assassin": {
      "name": "그림자 궁수",
      "color": "#dd9ec7",
      "role": "원거리 · 암영 사격",
      "base": 34,
      "hp": 120,
      "titles": [
        "섀도 아처",
        "섀도 아처",
        "섀도 아처",
        "섀도 아처",
        "다크 아이",
        "다크 아이",
        "다크 아이",
        "이터널 나이트",
        "이터널 나이트"
      ],
      "family": "원거리",
      "weapon": "bow",
      "wave": 1,
      "acquisition": "mission",
      "legacyTitles": [
        "섀도 아처",
        "나이트 레인저",
        "사일런트 헌터",
        "팬텀 스나이퍼",
        "다크 아이",
        "황혼 추적자",
        "섀도 엠퍼러",
        "어비스 시커",
        "이터널 나이트"
      ],
      "titleStages": [
        {
          "name": "섀도 아처",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "다크 아이",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 나이트",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "oracle": {
      "name": "성현",
      "color": "#b9dfd9",
      "role": "지원 · 성역 마법",
      "base": 27,
      "hp": 180,
      "titles": [
        "오라클",
        "오라클",
        "오라클",
        "오라클",
        "성역의 현자",
        "성역의 현자",
        "성역의 현자",
        "이터널 던",
        "이터널 던"
      ],
      "family": "지원",
      "weapon": "staff",
      "wave": 1,
      "acquisition": "mission",
      "legacyTitles": [
        "오라클",
        "라이트 시어",
        "세이지",
        "그랜드 세이지",
        "성역의 현자",
        "아크 오라클",
        "여명의 인도자",
        "셀레스티얼",
        "이터널 던"
      ],
      "titleStages": [
        {
          "name": "오라클",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "성역의 현자",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 던",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "berserker": {
      "name": "광전사",
      "color": "#ed927c",
      "role": "근접 · 쌍검과 분노",
      "base": 36,
      "hp": 155,
      "titles": [
        "버서커",
        "버서커",
        "버서커",
        "버서커",
        "워 엠퍼러",
        "워 엠퍼러",
        "워 엠퍼러",
        "이터널 레이지",
        "이터널 레이지"
      ],
      "family": "근접",
      "weapon": "sword",
      "wave": 1,
      "acquisition": "mission",
      "legacyTitles": [
        "버서커",
        "블러드 워리어",
        "레이지 나이트",
        "블러드마스터",
        "워 엠퍼러",
        "그랜드 버서커",
        "크림슨 로드",
        "어비스 워로드",
        "이터널 레이지"
      ],
      "titleStages": [
        {
          "name": "버서커",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "워 엠퍼러",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 레이지",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "knight": {
      "name": "나이트",
      "color": "#e5ca89",
      "role": "전열 · 방패",
      "base": 11,
      "hp": 145,
      "titles": [
        "나이트",
        "나이트",
        "나이트",
        "나이트",
        "가디언",
        "가디언",
        "가디언",
        "로열 가디언",
        "로열 가디언"
      ],
      "family": "근접",
      "weapon": "sword",
      "wave": 0,
      "acquisition": "mission",
      "legacyTitles": [
        "나이트",
        "가디언",
        "템플러",
        "로열 나이트",
        "하이 가디언",
        "그랜드 나이트",
        "임페리얼 가드",
        "가디언 로드",
        "이터널 가디언"
      ],
      "titleStages": [
        {
          "name": "나이트",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "가디언",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "로열 가디언",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "grandmaster": {
      "name": "드래곤나이트",
      "color": "#ffe4aa",
      "role": "10단 · 검·방패·암영",
      "base": 42,
      "hp": 240,
      "acquisition": "fusion",
      "family": "근접",
      "weapon": "sword",
      "titles": [
        "드래곤나이트",
        "드래곤나이트",
        "드래곤나이트",
        "드래곤나이트",
        "드래곤나이트",
        "드래곤나이트",
        "드래곤나이트",
        "드래곤나이트",
        "드래곤나이트",
        "드래곤나이트"
      ]
    },
    "saint": {
      "name": "성녀",
      "color": "#ffe4a0",
      "role": "지원 · 빛 · 치유와 보호",
      "base": 10,
      "hp": 105,
      "startingTier": 4,
      "startingLevel": 60,
      "titles": [
        "성녀",
        "성녀",
        "성녀",
        "성녀",
        "낙원의 성녀",
        "낙원의 성녀",
        "낙원의 성녀",
        "이터널 세인트",
        "이터널 세인트"
      ],
      "family": "지원",
      "weapon": "staff",
      "wave": 0,
      "acquisition": "hidden",
      "legacyTitles": [
        "성녀",
        "빛의 성녀",
        "축복의 성녀",
        "천상의 성녀",
        "낙원의 성녀",
        "성역의 성녀",
        "천국의 인도자",
        "빛의 세라핌",
        "이터널 세인트"
      ],
      "titleStages": [
        {
          "name": "성녀",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "낙원의 성녀",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 세인트",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "fallen": {
      "name": "타락한 성녀",
      "color": "#ff69ad",
      "role": "후열 · 어둠 · 흡수와 저주",
      "base": 13,
      "hp": 98,
      "startingTier": 4,
      "startingLevel": 60,
      "titles": [
        "타락한 성녀",
        "타락한 성녀",
        "타락한 성녀",
        "타락한 성녀",
        "흑화한 성녀",
        "흑화한 성녀",
        "흑화한 성녀",
        "이터널 폴른",
        "이터널 폴른"
      ],
      "family": "마법",
      "weapon": "orb",
      "wave": 0,
      "acquisition": "hidden",
      "legacyTitles": [
        "타락한 성녀",
        "어둠의 성녀",
        "가시의 성녀",
        "저주의 성녀",
        "흑화한 성녀",
        "심연의 성녀",
        "영원의 지배자",
        "타락한 세라핌",
        "이터널 폴른"
      ],
      "titleStages": [
        {
          "name": "타락한 성녀",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "흑화한 성녀",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 폴른",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "monk": {
      "name": "격투가",
      "color": "#e7bb83",
      "role": "근접 · 격투가",
      "base": 13,
      "hp": 112,
      "titles": [
        "격투가",
        "격투가",
        "격투가",
        "격투가",
        "권성",
        "권성",
        "권성",
        "이터널 피스트",
        "이터널 피스트"
      ],
      "family": "근접",
      "weapon": "fist",
      "wave": 2,
      "acquisition": "mission",
      "legacyTitles": [
        "격투가",
        "권사",
        "무도가",
        "기공사",
        "권성",
        "무신",
        "천무왕",
        "무극왕",
        "이터널 피스트"
      ],
      "titleStages": [
        {
          "name": "격투가",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "권성",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 피스트",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "gunner": {
      "name": "총잡이",
      "color": "#b9cad7",
      "role": "원거리 · 총잡이",
      "base": 13,
      "hp": 88,
      "titles": [
        "총잡이",
        "총잡이",
        "총잡이",
        "총잡이",
        "데드아이",
        "데드아이",
        "데드아이",
        "이터널 불릿",
        "이터널 불릿"
      ],
      "family": "원거리",
      "weapon": "gun",
      "wave": 2,
      "acquisition": "mission",
      "legacyTitles": [
        "총잡이",
        "슈터",
        "건슬링어",
        "마크스맨",
        "데드아이",
        "건마스터",
        "블랙 호크",
        "팬텀 슈터",
        "이터널 불릿"
      ],
      "titleStages": [
        {
          "name": "총잡이",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "데드아이",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 불릿",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "spearman": {
      "name": "창술사",
      "color": "#ed9569",
      "role": "근접 · 창술사",
      "base": 14,
      "hp": 108,
      "titles": [
        "창술사",
        "창술사",
        "창술사",
        "창술사",
        "용창사",
        "용창사",
        "용창사",
        "이터널 스피어",
        "이터널 스피어"
      ],
      "family": "근접",
      "weapon": "spear",
      "wave": 2,
      "acquisition": "mission",
      "legacyTitles": [
        "창술사",
        "랜서",
        "스피어맨",
        "창기사",
        "용창사",
        "창성",
        "용창왕",
        "천창제",
        "이터널 스피어"
      ],
      "titleStages": [
        {
          "name": "창술사",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "용창사",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 스피어",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "duelist": {
      "name": "결투가",
      "color": "#d899b7",
      "role": "근접 · 결투가",
      "base": 14,
      "hp": 93,
      "titles": [
        "결투가",
        "결투가",
        "결투가",
        "결투가",
        "로열 펜서",
        "로열 펜서",
        "로열 펜서",
        "이터널 듀얼",
        "이터널 듀얼"
      ],
      "family": "근접",
      "weapon": "rapier",
      "wave": 2,
      "acquisition": "mission",
      "legacyTitles": [
        "결투가",
        "펜서",
        "블레이드 댄서",
        "듀얼리스트",
        "로열 펜서",
        "소드 아티스트",
        "팬텀 듀얼",
        "검무제",
        "이터널 듀얼"
      ],
      "titleStages": [
        {
          "name": "결투가",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "로열 펜서",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 듀얼",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "necromancer": {
      "name": "강령술사",
      "color": "#a79ad6",
      "role": "마법 · 강령술사",
      "base": 12,
      "hp": 92,
      "titles": [
        "강령술사",
        "강령술사",
        "강령술사",
        "강령술사",
        "리치",
        "리치",
        "리치",
        "이터널 데스",
        "이터널 데스"
      ],
      "family": "마법",
      "weapon": "skull",
      "wave": 2,
      "acquisition": "mission",
      "legacyTitles": [
        "강령술사",
        "영혼술사",
        "네크로맨서",
        "언데드 로드",
        "리치",
        "아크 리치",
        "망자의 왕",
        "사령제",
        "이터널 데스"
      ],
      "titleStages": [
        {
          "name": "강령술사",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "리치",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 데스",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "summoner": {
      "name": "소환사",
      "color": "#89d5c2",
      "role": "마법 · 소환사",
      "base": 11,
      "hp": 105,
      "titles": [
        "소환사",
        "소환사",
        "소환사",
        "소환사",
        "게이트 키퍼",
        "게이트 키퍼",
        "게이트 키퍼",
        "이터널 게이트",
        "이터널 게이트"
      ],
      "family": "마법",
      "weapon": "orb",
      "wave": 2,
      "acquisition": "mission",
      "legacyTitles": [
        "소환사",
        "정령사",
        "비스트 콜러",
        "소환술사",
        "게이트 키퍼",
        "차원술사",
        "차원의 왕",
        "게이트 엠퍼러",
        "이터널 게이트"
      ],
      "titleStages": [
        {
          "name": "소환사",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "게이트 키퍼",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 게이트",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "druid": {
      "name": "드루이드",
      "color": "#9ccd83",
      "role": "지원 · 드루이드",
      "base": 10,
      "hp": 112,
      "titles": [
        "드루이드",
        "드루이드",
        "드루이드",
        "드루이드",
        "숲의 현자",
        "숲의 현자",
        "숲의 현자",
        "이터널 네이처",
        "이터널 네이처"
      ],
      "family": "지원",
      "weapon": "leaf",
      "wave": 3,
      "acquisition": "mission",
      "legacyTitles": [
        "드루이드",
        "숲의 수호자",
        "자연술사",
        "와일드 세이지",
        "숲의 현자",
        "아크 드루이드",
        "자연의 왕",
        "가이아의 대행자",
        "이터널 네이처"
      ],
      "titleStages": [
        {
          "name": "드루이드",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "숲의 현자",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 네이처",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "bard": {
      "name": "음유시인",
      "color": "#f0b0c5",
      "role": "지원 · 음유시인",
      "base": 9,
      "hp": 98,
      "titles": [
        "음유시인",
        "음유시인",
        "음유시인",
        "음유시인",
        "스피릿 싱어",
        "스피릿 싱어",
        "스피릿 싱어",
        "이터널 하모니",
        "이터널 하모니"
      ],
      "family": "지원",
      "weapon": "harp",
      "wave": 3,
      "acquisition": "mission",
      "legacyTitles": [
        "음유시인",
        "민스트럴",
        "트루바두르",
        "멜로디스트",
        "스피릿 싱어",
        "마에스트로",
        "별의 가수",
        "천상의 지휘자",
        "이터널 하모니"
      ],
      "titleStages": [
        {
          "name": "음유시인",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "스피릿 싱어",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 하모니",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "alchemist": {
      "name": "연금술사",
      "color": "#c6cd82",
      "role": "지원 · 연금술사",
      "base": 11,
      "hp": 94,
      "titles": [
        "연금술사",
        "연금술사",
        "연금술사",
        "연금술사",
        "아크 알케미스트",
        "아크 알케미스트",
        "아크 알케미스트",
        "이터널 골드",
        "이터널 골드"
      ],
      "family": "지원",
      "weapon": "bottle",
      "wave": 3,
      "acquisition": "mission",
      "legacyTitles": [
        "연금술사",
        "포션 메이커",
        "케미스트",
        "트랜스뮤터",
        "아크 알케미스트",
        "황금의 현자",
        "현자의 돌",
        "연금왕",
        "이터널 골드"
      ],
      "titleStages": [
        {
          "name": "연금술사",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "아크 알케미스트",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 골드",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "engineer": {
      "name": "기계공",
      "color": "#ceaa7f",
      "role": "원거리 · 기계공",
      "base": 12,
      "hp": 110,
      "titles": [
        "기계공",
        "기계공",
        "기계공",
        "기계공",
        "아크 엔지니어",
        "아크 엔지니어",
        "아크 엔지니어",
        "이터널 머신",
        "이터널 머신"
      ],
      "family": "원거리",
      "weapon": "gear",
      "wave": 3,
      "acquisition": "mission",
      "legacyTitles": [
        "기계공",
        "메카닉",
        "테크니션",
        "머신 마스터",
        "아크 엔지니어",
        "메카 로드",
        "기계왕",
        "스틸 엠퍼러",
        "이터널 머신"
      ],
      "titleStages": [
        {
          "name": "기계공",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "아크 엔지니어",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 머신",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "ice_mage": {
      "name": "빙결술사",
      "color": "#98d8ef",
      "role": "마법 · 빙결술사",
      "base": 12,
      "hp": 92,
      "titles": [
        "빙결술사",
        "빙결술사",
        "빙결술사",
        "빙결술사",
        "프로스트 로드",
        "프로스트 로드",
        "프로스트 로드",
        "이터널 프로스트",
        "이터널 프로스트"
      ],
      "family": "마법",
      "weapon": "ice",
      "wave": 3,
      "acquisition": "mission",
      "legacyTitles": [
        "빙결술사",
        "프로스트 메이지",
        "아이스 위버",
        "빙결술사",
        "프로스트 로드",
        "빙하의 현자",
        "아이스 킹",
        "빙결제",
        "이터널 프로스트"
      ],
      "titleStages": [
        {
          "name": "빙결술사",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "프로스트 로드",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 프로스트",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "lightning_mage": {
      "name": "번개술사",
      "color": "#dfd791",
      "role": "마법 · 번개술사",
      "base": 14,
      "hp": 84,
      "titles": [
        "번개술사",
        "번개술사",
        "번개술사",
        "번개술사",
        "썬더 로드",
        "썬더 로드",
        "썬더 로드",
        "이터널 썬더",
        "이터널 썬더"
      ],
      "family": "마법",
      "weapon": "bolt",
      "wave": 3,
      "acquisition": "mission",
      "legacyTitles": [
        "번개술사",
        "스파크 메이지",
        "썬더 위버",
        "스톰 콜러",
        "썬더 로드",
        "뇌전의 현자",
        "스톰 킹",
        "뇌전제",
        "이터널 썬더"
      ],
      "titleStages": [
        {
          "name": "번개술사",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "썬더 로드",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 썬더",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "pyromancer": {
      "name": "화염술사",
      "color": "#ef976a",
      "role": "마법 · 화염술사",
      "base": 14,
      "hp": 85,
      "titles": [
        "화염술사",
        "화염술사",
        "화염술사",
        "화염술사",
        "플레임 로드",
        "플레임 로드",
        "플레임 로드",
        "이터널 플레임",
        "이터널 플레임"
      ],
      "family": "마법",
      "weapon": "flame",
      "wave": 4,
      "acquisition": "mission",
      "legacyTitles": [
        "화염술사",
        "플레임 메이지",
        "파이어 위버",
        "파이로맨서",
        "플레임 로드",
        "홍염의 현자",
        "파이어 킹",
        "홍염제",
        "이터널 플레임"
      ],
      "titleStages": [
        {
          "name": "화염술사",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "플레임 로드",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 플레임",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "geomancer": {
      "name": "대지술사",
      "color": "#c6b08b",
      "role": "마법 · 대지술사",
      "base": 11,
      "hp": 120,
      "titles": [
        "대지술사",
        "대지술사",
        "대지술사",
        "대지술사",
        "어스 로드",
        "어스 로드",
        "어스 로드",
        "이터널 어스",
        "이터널 어스"
      ],
      "family": "마법",
      "weapon": "stone",
      "wave": 4,
      "acquisition": "mission",
      "legacyTitles": [
        "대지술사",
        "스톤 메이지",
        "어스 위버",
        "지오맨서",
        "어스 로드",
        "대지의 현자",
        "어스 킹",
        "대지제",
        "이터널 어스"
      ],
      "titleStages": [
        {
          "name": "대지술사",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "어스 로드",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 어스",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "windmage": {
      "name": "바람술사",
      "color": "#a7dece",
      "role": "마법 · 바람술사",
      "base": 12,
      "hp": 92,
      "titles": [
        "바람술사",
        "바람술사",
        "바람술사",
        "바람술사",
        "윈드 로드",
        "윈드 로드",
        "윈드 로드",
        "이터널 스카이",
        "이터널 스카이"
      ],
      "family": "마법",
      "weapon": "wind",
      "wave": 4,
      "acquisition": "mission",
      "legacyTitles": [
        "바람술사",
        "윈드 메이지",
        "에어 위버",
        "게일 콜러",
        "윈드 로드",
        "창공의 현자",
        "스카이 킹",
        "창공제",
        "이터널 스카이"
      ],
      "titleStages": [
        {
          "name": "바람술사",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "윈드 로드",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 스카이",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "witch": {
      "name": "마녀",
      "color": "#c2a0da",
      "role": "마법 · 마녀",
      "base": 12,
      "hp": 95,
      "titles": [
        "마녀",
        "마녀",
        "마녀",
        "마녀",
        "나이트 위치",
        "나이트 위치",
        "나이트 위치",
        "이터널 위치",
        "이터널 위치"
      ],
      "family": "마법",
      "weapon": "hat",
      "wave": 4,
      "acquisition": "mission",
      "legacyTitles": [
        "마녀",
        "헥스 위버",
        "문 위치",
        "커스 마스터",
        "나이트 위치",
        "아크 위치",
        "달의 여왕",
        "밤의 지배자",
        "이터널 위치"
      ],
      "titleStages": [
        {
          "name": "마녀",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "나이트 위치",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 위치",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "warlock": {
      "name": "흑마술사",
      "color": "#ae86bc",
      "role": "마법 · 흑마술사",
      "base": 15,
      "hp": 80,
      "titles": [
        "흑마술사",
        "흑마술사",
        "흑마술사",
        "흑마술사",
        "다크 로드",
        "다크 로드",
        "다크 로드",
        "이터널 어비스",
        "이터널 어비스"
      ],
      "family": "마법",
      "weapon": "horn",
      "wave": 4,
      "acquisition": "mission",
      "legacyTitles": [
        "흑마술사",
        "다크 메이지",
        "워록",
        "어비스 위버",
        "다크 로드",
        "아크 워록",
        "심연의 왕",
        "어비스 엠퍼러",
        "이터널 어비스"
      ],
      "titleStages": [
        {
          "name": "흑마술사",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "다크 로드",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 어비스",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "dragonknight": {
      "name": "용기사",
      "color": "#d9a786",
      "role": "근접 · 용기사",
      "base": 14,
      "hp": 116,
      "titles": [
        "용기사",
        "용기사",
        "용기사",
        "용기사",
        "용혈 기사",
        "용혈 기사",
        "용혈 기사",
        "이터널 드래곤",
        "이터널 드래곤"
      ],
      "family": "근접",
      "weapon": "dragon",
      "wave": 4,
      "acquisition": "mission",
      "legacyTitles": [
        "용기사",
        "드라군",
        "드레이크 나이트",
        "드래곤 라이더",
        "용혈 기사",
        "드래곤 로드",
        "용왕의 기사",
        "드래곤 엠퍼러",
        "이터널 드래곤"
      ],
      "titleStages": [
        {
          "name": "용기사",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "용혈 기사",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 드래곤",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "guardian": {
      "name": "중갑수호자",
      "color": "#a6bccc",
      "role": "근접 · 중갑수호자",
      "base": 9,
      "hp": 160,
      "titles": [
        "중갑수호자",
        "중갑수호자",
        "중갑수호자",
        "중갑수호자",
        "아이기스",
        "아이기스",
        "아이기스",
        "이터널 실드",
        "이터널 실드"
      ],
      "family": "근접",
      "weapon": "shield",
      "wave": 5,
      "acquisition": "mission",
      "legacyTitles": [
        "중갑수호자",
        "실드 가드",
        "아이언 가드",
        "포트리스",
        "아이기스",
        "아크 가디언",
        "철벽의 왕",
        "아이기스 엠퍼러",
        "이터널 실드"
      ],
      "titleStages": [
        {
          "name": "중갑수호자",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "아이기스",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 실드",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "beastmaster": {
      "name": "야수조련사",
      "color": "#c2b183",
      "role": "원거리 · 야수조련사",
      "base": 12,
      "hp": 103,
      "titles": [
        "야수조련사",
        "야수조련사",
        "야수조련사",
        "야수조련사",
        "비스트 마스터",
        "비스트 마스터",
        "비스트 마스터",
        "이터널 와일드",
        "이터널 와일드"
      ],
      "family": "원거리",
      "weapon": "claw",
      "wave": 5,
      "acquisition": "mission",
      "legacyTitles": [
        "야수조련사",
        "비스트 테이머",
        "와일드 헌터",
        "팩 리더",
        "비스트 마스터",
        "와일드 로드",
        "야수왕",
        "프라이멀 엠퍼러",
        "이터널 와일드"
      ],
      "titleStages": [
        {
          "name": "야수조련사",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "비스트 마스터",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 와일드",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "chronomancer": {
      "name": "시간술사",
      "color": "#a5b5ed",
      "role": "마법 · 시간술사",
      "base": 11,
      "hp": 92,
      "titles": [
        "시간술사",
        "시간술사",
        "시간술사",
        "시간술사",
        "시간의 현자",
        "시간의 현자",
        "시간의 현자",
        "이터널 타임",
        "이터널 타임"
      ],
      "family": "마법",
      "weapon": "clock",
      "wave": 5,
      "acquisition": "mission",
      "legacyTitles": [
        "시간술사",
        "타임 위버",
        "크로노맨서",
        "타임 키퍼",
        "시간의 현자",
        "크로노 로드",
        "시간의 왕",
        "크로노 엠퍼러",
        "이터널 타임"
      ],
      "titleStages": [
        {
          "name": "시간술사",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "시간의 현자",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 타임",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    },
    "reaper": {
      "name": "사신",
      "color": "#b59acc",
      "role": "근접 · 사신",
      "base": 15,
      "hp": 86,
      "titles": [
        "사신",
        "사신",
        "사신",
        "사신",
        "소울 로드",
        "소울 로드",
        "소울 로드",
        "이터널 리퍼",
        "이터널 리퍼"
      ],
      "family": "근접",
      "weapon": "scythe",
      "wave": 5,
      "acquisition": "mission",
      "legacyTitles": [
        "사신",
        "소울 헌터",
        "데스 리퍼",
        "그림 리퍼",
        "소울 로드",
        "데스 로드",
        "죽음의 왕",
        "사신제",
        "이터널 리퍼"
      ],
      "titleStages": [
        {
          "name": "사신",
          "minTier": 1,
          "maxTier": 4
        },
        {
          "name": "소울 로드",
          "minTier": 5,
          "maxTier": 7
        },
        {
          "name": "이터널 리퍼",
          "minTier": 8,
          "maxTier": 9
        }
      ]
    }
  },
  "skills": {
    "warrior": {
      "kind": "slash",
      "color": "#a8ddf5",
      "cooldown": 6,
      "names": [
        "강타",
        "반월참",
        "질풍검무",
        "천공절단"
      ],
      "multipliers": [
        1.4,
        1.9,
        2.6,
        3.5
      ],
      "hits": [
        1,
        1,
        3,
        5
      ]
    },
    "mage": {
      "kind": "fire",
      "color": "#ffad71",
      "cooldown": 8,
      "names": [
        "작은 불꽃",
        "화염구",
        "화염폭풍",
        "유성우"
      ],
      "multipliers": [
        1.8,
        2.5,
        3.4,
        4.6
      ],
      "hits": [
        1,
        1,
        3,
        5
      ]
    },
    "archer": {
      "kind": "arrow",
      "color": "#b9e79b",
      "cooldown": 7,
      "names": [
        "정밀 사격",
        "연속 사격",
        "바람의 화살",
        "천궁 화살비"
      ],
      "multipliers": [
        1.5,
        2.1,
        2.9,
        3.8
      ],
      "hits": [
        1,
        2,
        3,
        6
      ]
    },
    "priest": {
      "kind": "heal",
      "color": "#e6efae",
      "cooldown": 7,
      "names": [
        "작은 치유",
        "치유의 빛",
        "성역",
        "새벽의 기적"
      ],
      "multipliers": [
        0,
        0,
        0,
        0
      ],
      "healing": [
        0.8,
        1.2,
        1.8,
        2.6
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "rogue": {
      "kind": "shadow",
      "color": "#d5a2db",
      "cooldown": 5,
      "names": [
        "급소 찌르기",
        "기습",
        "그림자 습격",
        "암영난무"
      ],
      "multipliers": [
        1.5,
        2,
        2.7,
        3.6
      ],
      "hits": [
        1,
        2,
        3,
        5
      ]
    },
    "spellblade": {
      "kind": "rune",
      "color": "#88e4f4",
      "cooldown": 7,
      "names": [
        "마력 베기",
        "빙염검",
        "룬검무",
        "차원절단"
      ],
      "multipliers": [
        1.7,
        2.4,
        3.2,
        4.3
      ],
      "hits": [
        1,
        2,
        3,
        4
      ]
    },
    "paladin": {
      "kind": "holy",
      "color": "#ffe49a",
      "cooldown": 9,
      "names": [
        "빛의 일격",
        "성검",
        "수호의 심판",
        "심판의 성역"
      ],
      "multipliers": [
        1.3,
        1.8,
        2.5,
        3.4
      ],
      "shield": [
        0.06,
        0.09,
        0.13,
        0.18
      ],
      "hits": [
        1,
        1,
        2,
        3
      ]
    },
    "arcane": {
      "kind": "arcane",
      "color": "#b6adff",
      "cooldown": 7,
      "names": [
        "마법 화살",
        "룬 화살",
        "별빛 추적",
        "별의 폭격"
      ],
      "multipliers": [
        1.7,
        2.3,
        3.1,
        4.2
      ],
      "hits": [
        1,
        2,
        4,
        6
      ]
    },
    "assassin": {
      "kind": "assassin",
      "color": "#ed9fc9",
      "cooldown": 6,
      "names": [
        "암영 사격",
        "그림자 연사",
        "밤의 추격",
        "황혼의 처형"
      ],
      "multipliers": [
        1.8,
        2.5,
        3.3,
        4.4
      ],
      "hits": [
        1,
        2,
        3,
        5
      ]
    },
    "oracle": {
      "kind": "sanctuary",
      "color": "#a5f0df",
      "cooldown": 10,
      "names": [
        "빛의 파동",
        "회복의 진",
        "성역 공명",
        "여명의 축복"
      ],
      "multipliers": [
        0.6,
        0.9,
        1.2,
        1.6
      ],
      "healing": [
        0.6,
        0.9,
        1.3,
        1.9
      ],
      "hits": [
        1,
        1,
        2,
        3
      ]
    },
    "berserker": {
      "kind": "rage",
      "color": "#ff8c78",
      "cooldown": 6,
      "names": [
        "내려찍기",
        "이중 참격",
        "분노의 난격",
        "붉은 폭풍"
      ],
      "multipliers": [
        1.8,
        2.5,
        3.4,
        4.5
      ],
      "hits": [
        1,
        2,
        4,
        6
      ]
    },
    "knight": {
      "kind": "holy",
      "color": "#ffe2a0",
      "cooldown": 8,
      "names": [
        "방패 밀치기",
        "수호의 검",
        "왕실의 심판",
        "불멸의 성벽"
      ],
      "multipliers": [
        1.1,
        1.5,
        2.1,
        3
      ],
      "shield": [
        0.08,
        0.12,
        0.16,
        0.22
      ],
      "hits": [
        1,
        1,
        2,
        3
      ]
    },
    "grandmaster": {
      "kind": "fire",
      "color": "#ffae59",
      "cooldown": 5,
      "spells": [
        {
          "name": "용창 연격",
          "level": 1,
          "multiplier": 8,
          "aoe": false
        },
        {
          "name": "홍염의 숨결",
          "level": 1,
          "multiplier": 10,
          "aoe": true
        },
        {
          "name": "비룡 돌진",
          "level": 1,
          "multiplier": 12,
          "aoe": true
        },
        {
          "name": "생명의 용맥",
          "level": 1,
          "multiplier": 4,
          "healing": 6,
          "team": true,
          "aoe": true
        },
        {
          "name": "용린 결계",
          "level": 1,
          "multiplier": 6,
          "shield": 0.6,
          "team": true,
          "aoe": true
        },
        {
          "name": "천룡의 심판",
          "level": 1,
          "multiplier": 16,
          "aoe": true,
          "curse": 0.4
        },
        {
          "name": "궁극기 · 홍염천룡참",
          "level": 1,
          "multiplier": 40,
          "aoe": true,
          "ultimate": true,
          "shield": 1,
          "team": true
        }
      ],
      "passives": [
        {
          "name": "진룡의 혈통",
          "description": "자신의 공격력 +100%, 최대 체력 +150%"
        },
        {
          "name": "용황의 가호",
          "description": "아군 받는 피해 20% 감소, 자신은 추가 50% 감소"
        },
        {
          "name": "불멸의 용맥",
          "description": "매초 최대 체력의 8% 회복"
        },
        {
          "name": "영원의 계약",
          "description": "치명 피해 시 체력 100%로 부활, 90초 재사용"
        }
      ]
    },
    "saint": {
      "kind": "saint",
      "color": "#ffe4a0",
      "cooldown": 7,
      "spells": [
        {
          "name": "빛의 치유",
          "level": 1,
          "multiplier": 0,
          "healing": 1.2,
          "shield": 0,
          "fx": 1,
          "description": "체력이 낮은 아군 한 명 치유"
        },
        {
          "name": "천사의 축복",
          "level": 15,
          "multiplier": 0.4,
          "healing": 0.8,
          "shield": 0.18,
          "fx": 2,
          "team": true,
          "description": "아군 전체 치유와 보호막"
        },
        {
          "name": "신성한 심판",
          "level": 30,
          "multiplier": 2.3,
          "healing": 0.5,
          "shield": 0,
          "aoe": true,
          "fx": 3,
          "description": "빛의 광역 공격과 치유"
        },
        {
          "name": "천국의 문",
          "level": 60,
          "multiplier": 2.8,
          "healing": 2.8,
          "shield": 0.3,
          "team": true,
          "aoe": true,
          "fx": 4,
          "description": "아군 전체 치유·보호막과 광역 피해"
        },
        {
          "name": "천상의 강림",
          "level": 100,
          "multiplier": 4.5,
          "healing": 3.5,
          "shield": 0.4,
          "team": true,
          "aoe": true,
          "fx": 5,
          "description": "천상의 빛으로 전장을 보호하는 궁극기"
        }
      ],
      "names": [
        "빛의 치유",
        "천사의 축복",
        "신성한 심판",
        "천국의 문",
        "천상의 강림"
      ],
      "multipliers": [
        0,
        0.4,
        2.3,
        2.8,
        4.5
      ],
      "hits": [
        1,
        1,
        1,
        1,
        1
      ]
    },
    "fallen": {
      "kind": "fallen",
      "color": "#ff69ad",
      "cooldown": 8,
      "spells": [
        {
          "name": "타락의 구속",
          "level": 1,
          "multiplier": 1.1,
          "drain": 0.15,
          "fx": 0,
          "description": "어둠의 공격으로 자신의 체력 흡수"
        },
        {
          "name": "어둠의 치유",
          "level": 15,
          "multiplier": 1.2,
          "healing": 1.2,
          "team": true,
          "fx": 1,
          "description": "아군 전체 치유와 적 공격"
        },
        {
          "name": "타락한 날개",
          "level": 30,
          "multiplier": 2,
          "shield": 0.2,
          "team": true,
          "fx": 2,
          "description": "검은 날개로 아군을 보호"
        },
        {
          "name": "저주받은 심판",
          "level": 45,
          "multiplier": 2.8,
          "aoe": true,
          "curse": 0.2,
          "fx": 3,
          "description": "광역 피해와 적 공격력 20% 감소, 4초"
        },
        {
          "name": "영원의 제단",
          "level": 60,
          "multiplier": 2,
          "healing": 1.8,
          "team": true,
          "revive": 0.4,
          "fx": 4,
          "description": "쓰러진 아군 한 명 부활과 전체 치유"
        },
        {
          "name": "흑화한 천벌",
          "level": 100,
          "multiplier": 5.5,
          "aoe": true,
          "curse": 0.3,
          "drain": 0.25,
          "fx": 5,
          "description": "거대 광역 피해·흡수·적 공격력 감소"
        }
      ],
      "names": [
        "타락의 구속",
        "어둠의 치유",
        "타락한 날개",
        "저주받은 심판",
        "영원의 제단",
        "흑화한 천벌"
      ],
      "multipliers": [
        1.1,
        1.2,
        2,
        2.8,
        2,
        5.5
      ],
      "hits": [
        1,
        1,
        1,
        1,
        1,
        1
      ]
    },
    "monk": {
      "kind": "slash",
      "color": "#e7bb83",
      "cooldown": 8,
      "spells": [
        {
          "name": "연타",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "기공탄",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "백열권",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        },
        {
          "name": "천무폭격",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "연타",
        "기공탄",
        "백열권",
        "천무폭격"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "gunner": {
      "kind": "arrow",
      "color": "#b9cad7",
      "cooldown": 8,
      "spells": [
        {
          "name": "정밀 사격",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "속사",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "관통탄",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        },
        {
          "name": "포화의 시간",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "정밀 사격",
        "속사",
        "관통탄",
        "포화의 시간"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "spearman": {
      "kind": "slash",
      "color": "#ed9569",
      "cooldown": 8,
      "spells": [
        {
          "name": "찌르기",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "회전창",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "용의 찌르기",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        },
        {
          "name": "천창폭풍",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "찌르기",
        "회전창",
        "용의 찌르기",
        "천창폭풍"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "duelist": {
      "kind": "slash",
      "color": "#d899b7",
      "cooldown": 8,
      "spells": [
        {
          "name": "급소 찌르기",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "검무",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "달빛 연격",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        },
        {
          "name": "백화난무",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "급소 찌르기",
        "검무",
        "달빛 연격",
        "백화난무"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "necromancer": {
      "kind": "shadow",
      "color": "#a79ad6",
      "cooldown": 8,
      "spells": [
        {
          "name": "영혼 화살",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "생명 수확",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "피해의 25%를 자신에게 흡수",
          "drain": 0.25
        },
        {
          "name": "망자의 저주",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 피해와 적 공격력 20% 감소",
          "curse": 0.2
        },
        {
          "name": "죽음의 의식",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "영혼 화살",
        "생명 수확",
        "망자의 저주",
        "죽음의 의식"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "summoner": {
      "kind": "arcane",
      "color": "#89d5c2",
      "cooldown": 8,
      "spells": [
        {
          "name": "정령탄",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "소환의 파동",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "차원 폭발",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        },
        {
          "name": "만상의 문",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "정령탄",
        "소환의 파동",
        "차원 폭발",
        "만상의 문"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "druid": {
      "kind": "sanctuary",
      "color": "#9ccd83",
      "cooldown": 7,
      "spells": [
        {
          "name": "생명의 잎",
          "level": 1,
          "multiplier": 0,
          "healing": 0.9,
          "shield": 0,
          "aoe": false,
          "description": "아군 치유와 보호",
          "team": false
        },
        {
          "name": "숲의 보호",
          "level": 15,
          "multiplier": 0,
          "healing": 1.2,
          "shield": 0.15,
          "aoe": false,
          "description": "아군 치유와 보호",
          "team": true
        },
        {
          "name": "가시 폭풍",
          "level": 35,
          "multiplier": 1.3,
          "healing": 0.7,
          "shield": 0,
          "aoe": true,
          "description": "광역 피해와 아군 치유",
          "team": true
        },
        {
          "name": "가이아의 축복",
          "level": 60,
          "multiplier": 0,
          "healing": 2.8,
          "shield": 0.3,
          "aoe": true,
          "description": "아군 치유와 보호",
          "team": true
        }
      ],
      "names": [
        "생명의 잎",
        "숲의 보호",
        "가시 폭풍",
        "가이아의 축복"
      ],
      "multipliers": [
        0,
        0,
        1.3,
        0
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "bard": {
      "kind": "heal",
      "color": "#f0b0c5",
      "cooldown": 7,
      "spells": [
        {
          "name": "치유의 선율",
          "level": 1,
          "multiplier": 0,
          "healing": 0.9,
          "shield": 0,
          "aoe": false,
          "description": "아군 치유와 보호",
          "team": false
        },
        {
          "name": "보호의 찬가",
          "level": 15,
          "multiplier": 0,
          "healing": 1.2,
          "shield": 0.15,
          "aoe": false,
          "description": "아군 치유와 보호",
          "team": true
        },
        {
          "name": "음파 파동",
          "level": 35,
          "multiplier": 1.3,
          "healing": 0.7,
          "shield": 0,
          "aoe": true,
          "description": "광역 피해와 아군 치유",
          "team": true
        },
        {
          "name": "천상의 교향곡",
          "level": 60,
          "multiplier": 0,
          "healing": 2.8,
          "shield": 0.3,
          "aoe": true,
          "description": "아군 치유와 보호",
          "team": true
        }
      ],
      "names": [
        "치유의 선율",
        "보호의 찬가",
        "음파 파동",
        "천상의 교향곡"
      ],
      "multipliers": [
        0,
        0,
        1.3,
        0
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "alchemist": {
      "kind": "fire",
      "color": "#c6cd82",
      "cooldown": 7,
      "spells": [
        {
          "name": "연성탄",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "회복 포션",
          "level": 15,
          "multiplier": 1.5,
          "healing": 1.4,
          "shield": 0,
          "aoe": false,
          "description": "전체 치유와 공격",
          "team": true
        },
        {
          "name": "독성 폭발",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        },
        {
          "name": "현자의 연성",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "연성탄",
        "회복 포션",
        "독성 폭발",
        "현자의 연성"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "engineer": {
      "kind": "fire",
      "color": "#ceaa7f",
      "cooldown": 8,
      "spells": [
        {
          "name": "기계탄",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "강화 장갑",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0.25,
          "aoe": false,
          "description": "아군 전체 보호막과 공격",
          "team": true
        },
        {
          "name": "폭발 포격",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        },
        {
          "name": "메카 캐논",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "기계탄",
        "강화 장갑",
        "폭발 포격",
        "메카 캐논"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "ice_mage": {
      "kind": "arcane",
      "color": "#98d8ef",
      "cooldown": 8,
      "spells": [
        {
          "name": "서리 화살",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "냉기 파동",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "빙하 심판",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        },
        {
          "name": "절대영도",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "서리 화살",
        "냉기 파동",
        "빙하 심판",
        "절대영도"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "lightning_mage": {
      "kind": "holy",
      "color": "#dfd791",
      "cooldown": 8,
      "spells": [
        {
          "name": "번개탄",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "연쇄 뇌전",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "천둥 폭발",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        },
        {
          "name": "뇌신의 심판",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "번개탄",
        "연쇄 뇌전",
        "천둥 폭발",
        "뇌신의 심판"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "pyromancer": {
      "kind": "fire",
      "color": "#ef976a",
      "cooldown": 8,
      "spells": [
        {
          "name": "불꽃탄",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "화염 폭발",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "홍염 폭풍",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        },
        {
          "name": "태양의 분노",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "불꽃탄",
        "화염 폭발",
        "홍염 폭풍",
        "태양의 분노"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "geomancer": {
      "kind": "rune",
      "color": "#c6b08b",
      "cooldown": 8,
      "spells": [
        {
          "name": "돌가시",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "대지의 방벽",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0.25,
          "aoe": false,
          "description": "아군 전체 보호막과 공격",
          "team": true
        },
        {
          "name": "지진 파동",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        },
        {
          "name": "대륙의 심판",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "돌가시",
        "대지의 방벽",
        "지진 파동",
        "대륙의 심판"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "windmage": {
      "kind": "arcane",
      "color": "#a7dece",
      "cooldown": 8,
      "spells": [
        {
          "name": "바람 칼날",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "회오리",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "폭풍의 눈",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        },
        {
          "name": "창공의 분노",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "바람 칼날",
        "회오리",
        "폭풍의 눈",
        "창공의 분노"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "witch": {
      "kind": "shadow",
      "color": "#c2a0da",
      "cooldown": 8,
      "spells": [
        {
          "name": "마력탄",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "가시 저주",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "달빛 의식",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        },
        {
          "name": "마녀의 밤",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "마력탄",
        "가시 저주",
        "달빛 의식",
        "마녀의 밤"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "warlock": {
      "kind": "shadow",
      "color": "#ae86bc",
      "cooldown": 8,
      "spells": [
        {
          "name": "암흑탄",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "생명 흡수",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "피해의 25%를 자신에게 흡수",
          "drain": 0.25
        },
        {
          "name": "심연의 저주",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 피해와 적 공격력 20% 감소",
          "curse": 0.2
        },
        {
          "name": "어둠의 종말",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "암흑탄",
        "생명 흡수",
        "심연의 저주",
        "어둠의 종말"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "dragonknight": {
      "kind": "rage",
      "color": "#d9a786",
      "cooldown": 8,
      "spells": [
        {
          "name": "용아 찌르기",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "용혈의 방벽",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0.25,
          "aoe": false,
          "description": "아군 전체 보호막과 공격",
          "team": true
        },
        {
          "name": "용의 분노",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        },
        {
          "name": "천룡 강림",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "용아 찌르기",
        "용혈의 방벽",
        "용의 분노",
        "천룡 강림"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "guardian": {
      "kind": "holy",
      "color": "#a6bccc",
      "cooldown": 8,
      "spells": [
        {
          "name": "방패 강타",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "철벽 방어",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0.25,
          "aoe": false,
          "description": "아군 전체 보호막과 공격",
          "team": true
        },
        {
          "name": "수호의 맹세",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        },
        {
          "name": "절대 방벽",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0.5,
          "aoe": true,
          "description": "아군 전체 대형 보호막과 광역 피해",
          "team": true
        }
      ],
      "names": [
        "방패 강타",
        "철벽 방어",
        "수호의 맹세",
        "절대 방벽"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "beastmaster": {
      "kind": "rage",
      "color": "#c2b183",
      "cooldown": 8,
      "spells": [
        {
          "name": "야수의 발톱",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "야생의 포효",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "무리의 돌진",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        },
        {
          "name": "원시의 분노",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "야수의 발톱",
        "야생의 포효",
        "무리의 돌진",
        "원시의 분노"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "chronomancer": {
      "kind": "rune",
      "color": "#a5b5ed",
      "cooldown": 8,
      "spells": [
        {
          "name": "시간 파동",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "시간 압박",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "적 공격력 25% 감소",
          "curse": 0.25
        },
        {
          "name": "역행의 치유",
          "level": 35,
          "multiplier": 2.5,
          "healing": 1.8,
          "shield": 0,
          "aoe": true,
          "description": "전체 치유와 광역 피해",
          "team": true
        },
        {
          "name": "시간의 심판",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "시간 파동",
        "시간 압박",
        "역행의 치유",
        "시간의 심판"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    },
    "reaper": {
      "kind": "shadow",
      "color": "#b59acc",
      "cooldown": 8,
      "spells": [
        {
          "name": "영혼 베기",
          "level": 1,
          "multiplier": 0.8,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "단일 공격"
        },
        {
          "name": "생명 수확",
          "level": 15,
          "multiplier": 1.5,
          "healing": 0,
          "shield": 0,
          "aoe": false,
          "description": "피해의 25%를 자신에게 흡수",
          "drain": 0.25
        },
        {
          "name": "사신의 낙인",
          "level": 35,
          "multiplier": 2.5,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 피해와 적 공격력 20% 감소",
          "curse": 0.2
        },
        {
          "name": "죽음의 문",
          "level": 60,
          "multiplier": 4,
          "healing": 0,
          "shield": 0,
          "aoe": true,
          "description": "광역 공격"
        }
      ],
      "names": [
        "영혼 베기",
        "생명 수확",
        "사신의 낙인",
        "죽음의 문"
      ],
      "multipliers": [
        0.8,
        1.5,
        2.5,
        4
      ],
      "hits": [
        1,
        1,
        1,
        1
      ]
    }
  },
  "sets": {
    "apollo": {
      "name": "아폴론",
      "level": 10,
      "theme": "태양 · 원거리 · 치명타",
      "two": {
        "crit": 0.12
      },
      "three": {
        "ranged": 0.25
      },
      "color": "#e6c98d",
      "artReady": true,
      "statsPending": false
    },
    "ares": {
      "name": "아레스",
      "level": 30,
      "theme": "전쟁 · 근접 · 강타",
      "two": {
        "attack": 0.15
      },
      "three": {
        "melee": 0.3
      },
      "color": "#b35354",
      "artReady": true,
      "statsPending": false
    },
    "hermes": {
      "name": "헤르메스",
      "level": 50,
      "theme": "바람 · 속도 · 발견",
      "two": {
        "find": 0.2
      },
      "three": {
        "haste": 0.25,
        "find": 0.15
      },
      "color": "#8cbdb2",
      "artReady": true,
      "statsPending": false
    },
    "athena": {
      "name": "아테나",
      "level": 70,
      "theme": "지혜 · 수호 · 반격",
      "color": "#b7c6df",
      "artReady": true,
      "statsPending": true,
      "two": {},
      "three": {}
    },
    "poseidon": {
      "name": "포세이돈",
      "level": 100,
      "theme": "심해 · 파도 · 제어",
      "color": "#73bbc5",
      "artReady": true,
      "statsPending": true,
      "two": {},
      "three": {}
    },
    "hades": {
      "name": "하데스",
      "level": 130,
      "theme": "명계 · 영혼 · 흡혈",
      "color": "#a58ab9",
      "artReady": true,
      "statsPending": true,
      "two": {},
      "three": {}
    },
    "thor": {
      "name": "토르",
      "level": 160,
      "theme": "천둥 · 충격 · 번개",
      "color": "#94b8ec",
      "artReady": true,
      "statsPending": true,
      "two": {},
      "three": {}
    },
    "odin": {
      "name": "오딘",
      "level": 200,
      "theme": "룬 · 예지 · 암흑",
      "color": "#a195c0",
      "artReady": true,
      "statsPending": true,
      "two": {},
      "three": {}
    },
    "ra": {
      "name": "라",
      "level": 250,
      "theme": "태양왕 · 화염 · 왕권",
      "color": "#e3b96b",
      "artReady": true,
      "statsPending": true,
      "two": {},
      "three": {}
    },
    "zeus": {
      "name": "제우스",
      "level": 300,
      "theme": "천공 · 번개 · 지배",
      "color": "#d4c3eb",
      "artReady": true,
      "statsPending": true,
      "two": {},
      "three": {}
    }
  },
  "items": {
    "iron_blade": {
      "name": "여행자의 검",
      "slot": "weapon",
      "level": 1,
      "rarity": "normal",
      "attack": 4
    },
    "leather_armor": {
      "name": "여행자의 갑옷",
      "slot": "armor",
      "level": 1,
      "rarity": "normal",
      "hp": 35
    },
    "copper_charm": {
      "name": "동빛 부적",
      "slot": "charm",
      "level": 1,
      "rarity": "normal",
      "attack": 2,
      "hp": 12
    },
    "light_sword": {
      "name": "빛의 검",
      "slot": "weapon",
      "level": 50,
      "rarity": "mythic",
      "attack": 130,
      "crit": 0.18,
      "life": 0.08,
      "icon": "assets/mythic/weapon.png",
      "craftOnly": true
    },
    "apollo_weapon": {
      "name": "태양의 활",
      "slot": "weapon",
      "level": 10,
      "rarity": "set",
      "setId": "apollo",
      "attack": 15,
      "hp": 20,
      "icon": "assets/god-items/apollo-weapon-v3.png"
    },
    "apollo_armor": {
      "name": "아폴론 갑옷",
      "slot": "armor",
      "level": 10,
      "rarity": "set",
      "setId": "apollo",
      "attack": 0,
      "hp": 80,
      "icon": "assets/god-items/apollo-armor-v3.png"
    },
    "apollo_charm": {
      "name": "아폴론 문장",
      "slot": "charm",
      "level": 10,
      "rarity": "set",
      "setId": "apollo",
      "attack": 5,
      "hp": 20,
      "icon": "assets/god-items/apollo-charm-v3.png"
    },
    "ares_weapon": {
      "name": "전쟁의 대검",
      "slot": "weapon",
      "level": 30,
      "rarity": "set",
      "setId": "ares",
      "attack": 45,
      "hp": 60,
      "icon": "assets/god-items/ares-weapon-v3.png"
    },
    "ares_armor": {
      "name": "아레스 갑옷",
      "slot": "armor",
      "level": 30,
      "rarity": "set",
      "setId": "ares",
      "attack": 0,
      "hp": 240,
      "icon": "assets/god-items/ares-armor-v3.png"
    },
    "ares_charm": {
      "name": "아레스 문장",
      "slot": "charm",
      "level": 30,
      "rarity": "set",
      "setId": "ares",
      "attack": 15,
      "hp": 60,
      "icon": "assets/god-items/ares-charm-v3.png"
    },
    "hermes_weapon": {
      "name": "질풍의 쌍단검",
      "slot": "weapon",
      "level": 50,
      "rarity": "set",
      "setId": "hermes",
      "attack": 75,
      "hp": 100,
      "icon": "assets/god-items/hermes-weapon-v3.png"
    },
    "hermes_armor": {
      "name": "헤르메스 갑옷",
      "slot": "armor",
      "level": 50,
      "rarity": "set",
      "setId": "hermes",
      "attack": 0,
      "hp": 400,
      "icon": "assets/god-items/hermes-armor-v3.png"
    },
    "hermes_charm": {
      "name": "헤르메스 문장",
      "slot": "charm",
      "level": 50,
      "rarity": "set",
      "setId": "hermes",
      "attack": 25,
      "hp": 100,
      "icon": "assets/god-items/hermes-charm-v3.png"
    },
    "athena_weapon": {
      "name": "지혜의 창과 방패",
      "slot": "weapon",
      "level": 70,
      "rarity": "set",
      "setId": "athena",
      "icon": "assets/god-items/athena-weapon-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "athena_armor": {
      "name": "아테나 갑옷",
      "slot": "armor",
      "level": 70,
      "rarity": "set",
      "setId": "athena",
      "icon": "assets/god-items/athena-armor-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "athena_charm": {
      "name": "아테나 문장",
      "slot": "charm",
      "level": 70,
      "rarity": "set",
      "setId": "athena",
      "icon": "assets/god-items/athena-charm-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "poseidon_weapon": {
      "name": "심해의 삼지창",
      "slot": "weapon",
      "level": 100,
      "rarity": "set",
      "setId": "poseidon",
      "icon": "assets/god-items/poseidon-weapon-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "poseidon_armor": {
      "name": "포세이돈 갑옷",
      "slot": "armor",
      "level": 100,
      "rarity": "set",
      "setId": "poseidon",
      "icon": "assets/god-items/poseidon-armor-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "poseidon_charm": {
      "name": "포세이돈 문장",
      "slot": "charm",
      "level": 100,
      "rarity": "set",
      "setId": "poseidon",
      "icon": "assets/god-items/poseidon-charm-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "hades_weapon": {
      "name": "명계의 낫",
      "slot": "weapon",
      "level": 130,
      "rarity": "set",
      "setId": "hades",
      "icon": "assets/god-items/hades-weapon-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "hades_armor": {
      "name": "하데스 갑옷",
      "slot": "armor",
      "level": 130,
      "rarity": "set",
      "setId": "hades",
      "icon": "assets/god-items/hades-armor-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "hades_charm": {
      "name": "하데스 문장",
      "slot": "charm",
      "level": 130,
      "rarity": "set",
      "setId": "hades",
      "icon": "assets/god-items/hades-charm-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "thor_weapon": {
      "name": "폭풍의 망치",
      "slot": "weapon",
      "level": 160,
      "rarity": "set",
      "setId": "thor",
      "icon": "assets/god-items/thor-weapon-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "thor_armor": {
      "name": "토르 갑옷",
      "slot": "armor",
      "level": 160,
      "rarity": "set",
      "setId": "thor",
      "icon": "assets/god-items/thor-armor-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "thor_charm": {
      "name": "토르 문장",
      "slot": "charm",
      "level": 160,
      "rarity": "set",
      "setId": "thor",
      "icon": "assets/god-items/thor-charm-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "odin_weapon": {
      "name": "예언의 창",
      "slot": "weapon",
      "level": 200,
      "rarity": "set",
      "setId": "odin",
      "icon": "assets/god-items/odin-weapon-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "odin_armor": {
      "name": "오딘 갑옷",
      "slot": "armor",
      "level": 200,
      "rarity": "set",
      "setId": "odin",
      "icon": "assets/god-items/odin-armor-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "odin_charm": {
      "name": "오딘 문장",
      "slot": "charm",
      "level": 200,
      "rarity": "set",
      "setId": "odin",
      "icon": "assets/god-items/odin-charm-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "ra_weapon": {
      "name": "태양왕의 지팡이",
      "slot": "weapon",
      "level": 250,
      "rarity": "set",
      "setId": "ra",
      "icon": "assets/god-items/ra-weapon-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "ra_armor": {
      "name": "라 갑옷",
      "slot": "armor",
      "level": 250,
      "rarity": "set",
      "setId": "ra",
      "icon": "assets/god-items/ra-armor-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "ra_charm": {
      "name": "라 문장",
      "slot": "charm",
      "level": 250,
      "rarity": "set",
      "setId": "ra",
      "icon": "assets/god-items/ra-charm-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "zeus_weapon": {
      "name": "천벌의 창",
      "slot": "weapon",
      "level": 300,
      "rarity": "set",
      "setId": "zeus",
      "icon": "assets/god-items/zeus-weapon-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "zeus_armor": {
      "name": "제우스 갑옷",
      "slot": "armor",
      "level": 300,
      "rarity": "set",
      "setId": "zeus",
      "icon": "assets/god-items/zeus-armor-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "zeus_charm": {
      "name": "제우스 문장",
      "slot": "charm",
      "level": 300,
      "rarity": "set",
      "setId": "zeus",
      "icon": "assets/god-items/zeus-charm-v3.png",
      "obtainable": false,
      "statsPending": true
    },
    "mythic_celestial_offhand": {
      "name": "천명의 방패",
      "slot": "offhand",
      "level": 50,
      "rarity": "mythic",
      "hp": 500,
      "icon": "assets/mythic/offhand.png",
      "obtainable": true,
      "craftOnly": true
    },
    "mythic_celestial_helmet": {
      "name": "천명의 왕관",
      "slot": "helmet",
      "level": 50,
      "rarity": "mythic",
      "hp": 300,
      "icon": "assets/mythic/helmet.png",
      "obtainable": true,
      "craftOnly": true
    },
    "mythic_celestial_armor": {
      "name": "천명의 성갑",
      "slot": "armor",
      "level": 50,
      "rarity": "mythic",
      "hp": 800,
      "icon": "assets/mythic/armor.png",
      "obtainable": true,
      "craftOnly": true
    },
    "mythic_celestial_gloves": {
      "name": "천명의 장갑",
      "slot": "gloves",
      "level": 50,
      "rarity": "mythic",
      "hp": 160,
      "icon": "assets/mythic/gloves.png",
      "obtainable": true,
      "craftOnly": true
    },
    "mythic_celestial_boots": {
      "name": "천명의 장화",
      "slot": "boots",
      "level": 50,
      "rarity": "mythic",
      "hp": 220,
      "icon": "assets/mythic/boots.png",
      "obtainable": true,
      "craftOnly": true
    },
    "mythic_celestial_belt": {
      "name": "천명의 허리띠",
      "slot": "belt",
      "level": 50,
      "rarity": "mythic",
      "hp": 200,
      "icon": "assets/mythic/belt.png",
      "obtainable": true,
      "craftOnly": true
    },
    "mythic_celestial_cape": {
      "name": "천명의 망토",
      "slot": "cape",
      "level": 50,
      "rarity": "mythic",
      "hp": 260,
      "icon": "assets/mythic/cape.png",
      "obtainable": true,
      "craftOnly": true
    },
    "mythic_celestial_ring": {
      "name": "천명의 반지",
      "slot": "ring",
      "level": 50,
      "rarity": "mythic",
      "hp": 120,
      "icon": "assets/mythic/ring.png",
      "obtainable": true,
      "craftOnly": true
    },
    "mythic_celestial_charm": {
      "name": "천명의 성휘",
      "slot": "charm",
      "level": 50,
      "rarity": "mythic",
      "hp": 180,
      "icon": "assets/mythic/charm.png",
      "obtainable": true,
      "craftOnly": true
    }
  },
  "materials": {
    "shard": "유물 파편",
    "sunstone": "태양석",
    "essence": "정령의 정수"
  },
  "recipes": [
    {
      "id": "travel_blade",
      "name": "여행자의 검",
      "result": "iron_blade",
      "materials": {
        "shard": 4
      },
      "gold": 60,
      "chance": 1
    },
    {
      "id": "apollo_charm",
      "name": "아폴론 문장",
      "result": "apollo_charm",
      "materials": {
        "shard": 18,
        "essence": 2
      },
      "gold": 300,
      "chance": 1
    },
    {
      "id": "light_sword",
      "name": "빛의 검",
      "result": "light_sword",
      "materials": {
        "shard": 60,
        "sunstone": 5,
        "essence": 12
      },
      "gold": 3000,
      "chance": 0.03,
      "failure": "실패 시 재료의 절반(올림)과 골드를 소모"
    }
  ],
  "maps": [
    {
      "id": "journey",
      "name": "모험 사냥터",
      "description": "높은 경험치 · 라운드 돌파",
      "unlock": 1,
      "xp": 1,
      "loot": 0.28,
      "setRate": 0.035,
      "advance": true
    },
    {
      "id": "relic",
      "name": "고대 유물 정원",
      "description": "경험치 15% · 세트·파편 집중 파밍",
      "unlock": 10,
      "xp": 0.15,
      "loot": 0.5,
      "setRate": 0.12,
      "advance": false
    },
    {
      "id": "abyss",
      "name": "심연의 틈",
      "description": "경험치 3% · 태양석·희귀 재료",
      "unlock": 30,
      "xp": 0.03,
      "loot": 0.4,
      "setRate": 0.08,
      "advance": false
    },
    {
      "id": "damageboss",
      "name": "무한룡의 시험",
      "description": "60초 누적 피해 도전 · 종료 후 피해 단계별 장비 자동 지급",
      "unlock": 1,
      "xp": 0,
      "loot": 0,
      "setRate": 0,
      "advance": false
    }
  ],
  "classLibrary": [
    "warrior",
    "mage",
    "archer",
    "priest",
    "rogue",
    "spellblade",
    "paladin",
    "arcane",
    "assassin",
    "oracle",
    "berserker",
    "knight",
    "saint",
    "fallen",
    "monk",
    "gunner",
    "spearman",
    "duelist",
    "necromancer",
    "summoner",
    "druid",
    "bard",
    "alchemist",
    "engineer",
    "ice_mage",
    "lightning_mage",
    "pyromancer",
    "geomancer",
    "windmage",
    "witch",
    "warlock",
    "dragonknight",
    "guardian",
    "beastmaster",
    "chronomancer",
    "reaper"
  ],
  "gacha": {
    "banners": [
      {
        "id": "hidden",
        "name": "히든의 부름",
        "description": "공개된 히든 캐릭터만 소환합니다. 일반 직업은 미션으로 영구 획득합니다.",
        "cost": 240,
        "pool": "released-hidden"
      }
    ]
  },
  "recruitMissions": [
    {
      "id": "recruit-warrior",
      "job": "warrior",
      "name": "검사의 시험",
      "conditions": []
    },
    {
      "id": "recruit-mage",
      "job": "mage",
      "name": "소서러의 시험",
      "conditions": [
        {
          "key": "kills",
          "target": 10
        }
      ],
      "questType": "mission"
    },
    {
      "id": "recruit-archer",
      "job": "archer",
      "name": "궁수의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 3
        }
      ]
    },
    {
      "id": "recruit-priest",
      "job": "priest",
      "name": "클레릭의 보스 토벌 퀘스트",
      "conditions": [
        {
          "key": "bosses",
          "target": 1
        }
      ],
      "questType": "raid",
      "description": "10라운드마다 등장하는 보스를 1회 처치하고 클레릭을 영구 획득합니다."
    },
    {
      "id": "recruit-rogue",
      "job": "rogue",
      "name": "도적의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 5
        }
      ]
    },
    {
      "id": "recruit-spellblade",
      "job": "spellblade",
      "name": "마검사의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 15
        },
        {
          "key": "crafted",
          "target": 1
        }
      ]
    },
    {
      "id": "recruit-paladin",
      "job": "paladin",
      "name": "성기사의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 60
        },
        {
          "key": "kills",
          "target": 260
        },
        {
          "key": "level",
          "target": 15
        }
      ]
    },
    {
      "id": "recruit-arcane",
      "job": "arcane",
      "name": "마법 궁수의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 65
        },
        {
          "key": "kills",
          "target": 290
        },
        {
          "key": "level",
          "target": 15
        }
      ]
    },
    {
      "id": "recruit-assassin",
      "job": "assassin",
      "name": "그림자 궁수의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 70
        },
        {
          "key": "kills",
          "target": 320
        },
        {
          "key": "level",
          "target": 20
        }
      ]
    },
    {
      "id": "recruit-oracle",
      "job": "oracle",
      "name": "성현의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 75
        },
        {
          "key": "kills",
          "target": 350
        },
        {
          "key": "level",
          "target": 20
        }
      ]
    },
    {
      "id": "recruit-berserker",
      "job": "berserker",
      "name": "광전사의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 80
        },
        {
          "key": "kills",
          "target": 380
        },
        {
          "key": "level",
          "target": 20
        }
      ]
    },
    {
      "id": "recruit-knight",
      "job": "knight",
      "name": "나이트의 시험",
      "conditions": [
        {
          "key": "kills",
          "target": 20
        }
      ],
      "questType": "mission"
    },
    {
      "id": "recruit-monk",
      "job": "monk",
      "name": "격투가의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 90
        },
        {
          "key": "kills",
          "target": 440
        },
        {
          "key": "level",
          "target": 25
        }
      ]
    },
    {
      "id": "recruit-gunner",
      "job": "gunner",
      "name": "총잡이의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 95
        },
        {
          "key": "kills",
          "target": 470
        },
        {
          "key": "level",
          "target": 25
        }
      ]
    },
    {
      "id": "recruit-spearman",
      "job": "spearman",
      "name": "창술사의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 100
        },
        {
          "key": "kills",
          "target": 500
        },
        {
          "key": "level",
          "target": 25
        }
      ]
    },
    {
      "id": "recruit-duelist",
      "job": "duelist",
      "name": "결투가의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 105
        },
        {
          "key": "kills",
          "target": 530
        },
        {
          "key": "level",
          "target": 25
        }
      ]
    },
    {
      "id": "recruit-necromancer",
      "job": "necromancer",
      "name": "강령술사의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 110
        },
        {
          "key": "kills",
          "target": 560
        },
        {
          "key": "level",
          "target": 30
        }
      ]
    },
    {
      "id": "recruit-summoner",
      "job": "summoner",
      "name": "소환사의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 115
        },
        {
          "key": "kills",
          "target": 590
        },
        {
          "key": "level",
          "target": 30
        }
      ]
    },
    {
      "id": "recruit-druid",
      "job": "druid",
      "name": "드루이드의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 120
        },
        {
          "key": "kills",
          "target": 620
        },
        {
          "key": "level",
          "target": 30
        }
      ]
    },
    {
      "id": "recruit-bard",
      "job": "bard",
      "name": "음유시인의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 125
        },
        {
          "key": "kills",
          "target": 650
        },
        {
          "key": "level",
          "target": 30
        }
      ]
    },
    {
      "id": "recruit-alchemist",
      "job": "alchemist",
      "name": "연금술사의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 130
        },
        {
          "key": "kills",
          "target": 680
        },
        {
          "key": "level",
          "target": 35
        }
      ]
    },
    {
      "id": "recruit-engineer",
      "job": "engineer",
      "name": "기계공의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 135
        },
        {
          "key": "kills",
          "target": 710
        },
        {
          "key": "level",
          "target": 35
        }
      ]
    },
    {
      "id": "recruit-ice_mage",
      "job": "ice_mage",
      "name": "빙결술사의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 140
        },
        {
          "key": "kills",
          "target": 740
        },
        {
          "key": "level",
          "target": 35
        }
      ]
    },
    {
      "id": "recruit-lightning_mage",
      "job": "lightning_mage",
      "name": "번개술사의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 145
        },
        {
          "key": "kills",
          "target": 770
        },
        {
          "key": "level",
          "target": 35
        }
      ]
    },
    {
      "id": "recruit-pyromancer",
      "job": "pyromancer",
      "name": "화염술사의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 150
        },
        {
          "key": "kills",
          "target": 800
        },
        {
          "key": "level",
          "target": 40
        }
      ]
    },
    {
      "id": "recruit-geomancer",
      "job": "geomancer",
      "name": "대지술사의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 155
        },
        {
          "key": "kills",
          "target": 830
        },
        {
          "key": "level",
          "target": 40
        }
      ]
    },
    {
      "id": "recruit-windmage",
      "job": "windmage",
      "name": "바람술사의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 160
        },
        {
          "key": "kills",
          "target": 860
        },
        {
          "key": "level",
          "target": 40
        }
      ]
    },
    {
      "id": "recruit-witch",
      "job": "witch",
      "name": "마녀의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 165
        },
        {
          "key": "kills",
          "target": 890
        },
        {
          "key": "level",
          "target": 40
        }
      ]
    },
    {
      "id": "recruit-warlock",
      "job": "warlock",
      "name": "흑마술사의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 170
        },
        {
          "key": "kills",
          "target": 920
        },
        {
          "key": "level",
          "target": 45
        }
      ]
    },
    {
      "id": "recruit-dragonknight",
      "job": "dragonknight",
      "name": "용기사의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 175
        },
        {
          "key": "kills",
          "target": 950
        },
        {
          "key": "level",
          "target": 45
        }
      ]
    },
    {
      "id": "recruit-guardian",
      "job": "guardian",
      "name": "중갑수호자의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 180
        },
        {
          "key": "kills",
          "target": 980
        },
        {
          "key": "level",
          "target": 45
        }
      ]
    },
    {
      "id": "recruit-beastmaster",
      "job": "beastmaster",
      "name": "야수조련사의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 185
        },
        {
          "key": "kills",
          "target": 1010
        },
        {
          "key": "level",
          "target": 45
        }
      ]
    },
    {
      "id": "recruit-chronomancer",
      "job": "chronomancer",
      "name": "시간술사의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 190
        },
        {
          "key": "kills",
          "target": 1040
        },
        {
          "key": "level",
          "target": 50
        }
      ]
    },
    {
      "id": "recruit-reaper",
      "job": "reaper",
      "name": "사신의 시험",
      "conditions": [
        {
          "key": "best",
          "target": 195
        },
        {
          "key": "kills",
          "target": 1070
        },
        {
          "key": "level",
          "target": 50
        }
      ]
    }
  ],
  "specialPromotions": {
    "8": {
      "best": 300,
      "crafted": 3
    },
    "9": {
      "best": 500,
      "crafted": 5
    }
  },
  "fusionRecipes": [
    {
      "id": "dragonmaster",
      "name": "드래곤나이트 · 10단",
      "result": "grandmaster",
      "gold": 0,
      "materials": {},
      "inputs": [
        {
          "job": "warrior"
        },
        {
          "job": "knight"
        },
        {
          "job": "priest"
        }
      ]
    }
  ],
  "initialClasses": [
    "warrior",
    "knight",
    "priest",
    "mage"
  ],
  "damageBossRewards": [
    {
      "damage": 1000,
      "count": 1,
      "grade": "magic"
    },
    {
      "damage": 10000,
      "count": 2,
      "grade": "rare"
    },
    {
      "damage": 100000,
      "count": 3,
      "grade": "rare"
    },
    {
      "damage": 1000000,
      "count": 4,
      "grade": "unique"
    },
    {
      "damage": 10000000,
      "count": 5,
      "grade": "set"
    },
    {
      "damage": 100000000,
      "count": 6,
      "grade": "set"
    }
  ]
};const highPriest=typeof module!=='undefined'?require('./high-priest-data.js'):root.HighPriestData;if(highPriest)highPriest.install(data);const rpg=typeof module!=='undefined'?require('./rpg-character-data.js'):root.RPGCharacterData;if(rpg)rpg.install(data);const recent=typeof module!=='undefined'?require('./recent-character-data.js'):root.RecentCharacterData;if(recent)recent.install(data);const powerPolicy=typeof module!=='undefined'?require('./character-power-policy.js'):root.CharacterPowerPolicy;if(!powerPolicy)throw Error('캐릭터 기본 능력치 설정을 불러오지 못했습니다.');powerPolicy.install(data);if(typeof module!=='undefined')module.exports=data;else root.GameData=data;})(typeof globalThis!=='undefined'?globalThis:this);
