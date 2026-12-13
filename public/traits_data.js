(() => {
  // ===========================================================================
  // Steel Gear Rogue v1.8 — 140-Trait Master Database (7 Attributes × 20)
  // + 12 Legendary Lv.5 Fusion Traits + Build Stat/Mechanic Aggregator
  // ===========================================================================

  const ROUTES = {
    BLAST:    { id: 'BLAST',    name: '범위 공격', sub: '고폭·포격·충격파', color: '#fb923c' },
    DEBUFF:   { id: 'DEBUFF',   name: '디버프',   sub: '소이·부식·빙결',   color: '#4ade80' },
    MG:       { id: 'MG',       name: '보조무기', sub: '개틀링·도탄·유도', color: '#facc15' },
    MELEE:    { id: 'MELEE',    name: '근접 공격', sub: '포신대검·참격·패링', color: '#38bdf8' },
    MOBILITY: { id: 'MOBILITY', name: '기동',     sub: '부스터·충각·궤적', color: '#f97316' },
    SUMMON:   { id: 'SUMMON',   name: '소환',     sub: '전술 드론·분대',   color: '#34d399' },
    SUPPORT:  { id: 'SUPPORT',  name: '지원',     sub: '폭격·궤도 레이저', color: '#a78bfa' }
  };

  // Compact builder for clean, consistent trait definitions
  // t(id, route, rarity, name, tag, desc, perLvText, fx)
  function t(id, route, rarity, name, tag, desc, perLvText, fx) {
    return { id, route, rarity, name, tag, desc, perLvText, maxLv: 5, fx };
  }

  const TRAITS = [
    // =========================================================================
    // 1. BLAST (범위 공격) — 20종 (일반 6 / 희귀 6 / 영웅 5 / 전설 3)
    // =========================================================================
    t('BL_01', 'BLAST', 'common', '확장 고폭 약실', '폭발 반경', '포탄 폭발 반경이 크게 확장됩니다.', 'Lv당 폭발 반경 +14%', { blastRad: 0.14 }),
    t('BL_02', 'BLAST', 'common', '고밀도 장약', '포격 화력', '범위 공격 및 주포 피해량이 증가합니다.', 'Lv당 범위 피해 +12%', { blastDmg: 0.12 }),
    t('BL_03', 'BLAST', 'common', '자동 장전 피스톤', '장전 가속', '주포 발사 간격이 단축됩니다.', 'Lv당 주포 공속 +10%', { blastAspd: 0.10 }),
    t('BL_04', 'BLAST', 'common', '고속 강선 포신', '탄속 증가', '주포 포탄의 비행 속도가 빨라집니다.', 'Lv당 포탄 속도 +14%', { blastSpd: 0.14 }),
    t('BL_05', 'BLAST', 'common', '파편 탄두 케이스', '외곽 파편', '폭발 시 주변에 철갑 파편 3발이 비산합니다.', 'Lv당 파편 +1발', { blastShrapnel: 1 }),
    t('BL_06', 'BLAST', 'common', '반동 제어 완충기', '치명 포격', '폭발 공격의 치명타 확률이 증가합니다.', 'Lv당 치명타 +4%', { crit: 0.04 }),

    t('BL_07', 'BLAST', 'rare', '클러스터 자탄', '자탄 분열', '폭발 지점에서 소형 자탄이 분열해 2차 폭발을 일으킵니다.', 'Lv당 자탄 +1발 (피해 45%)', { blastCluster: 1 }),
    t('BL_08', 'BLAST', 'rare', '충격파 넉백 신관', '밀쳐내기', '폭발에 휘말린 적을 강하게 밀쳐내고 0.4초 경직시킵니다.', 'Lv당 스턴 +0.2s · 넉백 강화', { blastStun: 0.2 }),
    t('BL_09', 'BLAST', 'rare', '2연장 포격 모듈', '다연발', '주포 사격 시 확률적으로 포탄을 1발 더 동시 발사합니다.', 'Lv당 추가 발사 확률 +18%', { blastMultiChance: 0.18 }),
    t('BL_10', 'BLAST', 'rare', '연쇄 유폭 신관', '연쇄 폭발', '폭발로 적을 처치하면 해당 위치에서 2차 연쇄 폭발이 발생합니다.', 'Lv당 연쇄 폭발 피해 +25%', { blastChain: 0.25 }),
    t('BL_11', 'BLAST', 'rare', '철갑 관통 유탄', '장갑 관통', '포탄이 첫 적을 관통하며 폭발을 일으킵니다.', 'Lv당 관통 +1회 (최대 5)', { blastPierce: 1 }),
    t('BL_12', 'BLAST', 'rare', '잔열 분화구', '화염 장판', '폭발 지점에 2.5초간 불타는 분화구 장판을 남깁니다.', 'Lv당 장판 피해 +18%', { blastCrater: 0.18 }),

    t('BL_13', 'BLAST', 'epic', '중력 집탄 탄두', '중력 흡인', '폭발 직전 주변 적을 폭발 중심으로 강하게 끌어당깁니다.', 'Lv당 흡인 반경 +28px', { blastPull: 28 }),
    t('BL_14', 'BLAST', 'epic', '이중 충격파 코어', '2중 폭발', '폭발 0.35초 뒤 더 넓은 2차 여진 폭발이 연달아 터집니다.', 'Lv당 여진 피해 +20%', { blastAftershock: 0.20 }),
    t('BL_15', 'BLAST', 'epic', '공성 거대 포탄', '초대형 탄두', '포탄 크기와 폭발 반경이 1.35배 커지고 보스 피해가 증가합니다.', 'Lv당 보스 피해 +14% · 크기 확대', { bossDmg: 0.14, blastRad: 0.10 }),
    t('BL_16', 'BLAST', 'epic', '지진 궤도 타격', '지진파', '4회 사격마다 전차 중심으로 광역 지진 충격파를 방출합니다.', 'Lv당 지진파 피해 +25%', { blastQuake: 0.25 }),
    t('BL_17', 'BLAST', 'epic', '과압 실드 분쇄탄', '실드 특효', '보스 파일런과 실드에 2배에 가까운 추가 피해를 입힙니다.', 'Lv당 실드/파일런 피해 +22%', { shieldDmg: 0.22 }),

    t('BL_18', 'BLAST', 'legendary', '열핵 시즈 브레이커', '초광역 핵폭발', '주포 폭발이 1.6배 거대해지며 화면을 뒤흔드는 열핵 충격파를 일으킵니다.', 'Lv당 폭발 반경 +20% · 화력 +22%', { blastRad: 0.20, blastDmg: 0.22, blastAftershock: 0.22 }),
    t('BL_19', 'BLAST', 'legendary', '중력자 붕괴 포탑', '블랙홀 집탄', '폭발마다 특이점 중력장을 생성해 적을 중앙에 결박하고 분쇄합니다.', 'Lv당 중력 흡인 +42px · 스턴 +0.25s', { blastPull: 42, blastStun: 0.25, blastDmg: 0.16 }),
    t('BL_20', 'BLAST', 'legendary', '오메가 클러스터 폭격', '다연장 자탄비', '매 사격 시 포탄 2발 동시 발사 + 폭발마다 자탄 3발이 쏟아집니다.', 'Lv당 자탄 +1발 · 추가 탄환 +1', { blastMultiChance: 0.25, blastCluster: 1.5, blastDmg: 0.15 }),

    // =========================================================================
    // 2. DEBUFF (디버프) — 20종 (일반 6 / 희귀 6 / 영웅 5 / 전설 3)
    // =========================================================================
    t('DB_01', 'DEBUFF', 'common', '백린 소이탄두', '화상 부여', '모든 공격이 적에게 지속 화상 피해를 입힙니다.', 'Lv당 화상 DPS +10', { burnDps: 10 }),
    t('DB_02', 'DEBUFF', 'common', '황산 부식 코팅', '방어 감소', '부식된 적이 받는 모든 피해가 증가합니다.', 'Lv당 부식 취약 +10%', { acidAmp: 0.10 }),
    t('DB_03', 'DEBUFF', 'common', '극저온 냉각 분사', '이동 둔화', '피격된 적의 이동 및 공격 속도를 둔화시킵니다.', 'Lv당 둔화율 +10%', { slowPct: 0.10 }),
    t('DB_04', 'DEBUFF', 'common', '지속 촉매제', '지속 연장', '모든 상태이상(화상·부식·둔화)의 지속 시간이 늘어납니다.', 'Lv당 지속시간 +1.0초', { debuffDur: 1.0 }),
    t('DB_05', 'DEBUFF', 'common', '신경 독소 침투', '공격 약화', '디버프에 걸린 적의 공격력이 감소합니다.', 'Lv당 적 공격력 -7%', { enemyWeaken: 0.07 }),
    t('DB_06', 'DEBUFF', 'common', '약점 분석 센서', '상태이상 특효', '상태이상에 걸린 적에게 치명타 확률이 증가합니다.', 'Lv당 디버프 대상 치명타 +6%', { debuffCrit: 0.06 }),

    t('DB_07', 'DEBUFF', 'rare', '화상 전염성 연료', '화상 전염', '화상 상태인 적이 주변 110px 내 다른 적에게 불을 옮깁니다.', 'Lv당 전염 범위 +24px · 화상 +6', { debuffSpread: 24, burnDps: 6 }),
    t('DB_08', 'DEBUFF', 'rare', '부식성 시체 폭발', '시체 독폭발', '디버프 상태인 적이 사망하면 산성 폭발로 주변을 부식시킵니다.', 'Lv당 시체 폭발 피해 +30', { corpseBlast: 30 }),
    t('DB_09', 'DEBUFF', 'rare', '고압 감전 코일', '연쇄 감전', '공격 시 확률적으로 주변 적 3명에게 연쇄 번개를 튀깁니다.', 'Lv당 감전 피해 +18 · 확률 +12%', { chainLightning: 18 }),
    t('DB_10', 'DEBUFF', 'rare', '빙결 결정화', '완전 빙결', '둔화 중첩 시 적을 1.2초간 완전히 얼려 이동 불가로 만듭니다.', 'Lv당 빙결 시간 +0.35초', { freezeDur: 0.35 }),
    t('DB_11', 'DEBUFF', 'rare', '독성 안개 분출기', '독가스 오라', '전차 주변에 상시 부식성 독성 안개를 전개합니다.', 'Lv당 오라 반경 +22px · DPS +8', { toxicAura: 22, burnDps: 8 }),
    t('DB_12', 'DEBUFF', 'rare', '부식 장갑 용해', '초고속 용해', '적의 체력이 35% 이하일 때 도트 피해가 2배로 증폭됩니다.', 'Lv당 처형 도트 +30%', { dotExecute: 0.30 }),

    t('DB_13', 'DEBUFF', 'epic', '원소 연쇄 붕괴', '원소 폭발', '화상과 부식이 동시에 걸린 적에게 원소 붕괴 폭발이 터집니다.', 'Lv당 붕괴 폭발 피해 +40', { elemCollapse: 40 }),
    t('DB_14', 'DEBUFF', 'epic', '나노 침식 흡혈', '침식 회복', '디버프 걸린 적을 처치할 때마다 전차 내구도를 회복합니다.', 'Lv당 처치 회복 +2 HP', { debuffHeal: 2 }),
    t('DB_15', 'DEBUFF', 'epic', '열화 플라즈마 장판', '산성 화염지대', '적 사망 위치에 3초간 화상+부식 복합 장판을 생성합니다.', 'Lv당 장판 반경 +14px', { acidPool: 14 }),
    t('DB_16', 'DEBUFF', 'epic', '신경 마비 포자', '보스 약화', '보스에게 걸린 디버프 수당 받는 피해가 추가로 증가합니다.', 'Lv당 디버프당 피해 +8%', { bossDebuffAmp: 0.08 }),
    t('DB_17', 'DEBUFF', 'epic', '극한 냉동 파쇄', '빙결 파쇄', '둔화/빙결 상태인 적에게 치명타 적중 시 파쇄 폭발이 발생합니다.', 'Lv당 파쇄 피해 +35', { shatterDmg: 35 }),

    t('DB_18', 'DEBUFF', 'legendary', '연금술 반응로 배기관', '다중 원소 붕괴', '모든 공격이 화상·부식·둔화를 동시 부여하고 연쇄 원소 붕괴를 일으킵니다.', 'Lv당 붕괴 피해 +55 · 전염 +30px', { elemCollapse: 55, debuffSpread: 30, burnDps: 14, acidAmp: 0.10 }),
    t('DB_19', 'DEBUFF', 'legendary', '나노 분자 침식장', '전장 침식', '전차 주변 광역 나노 침식장을 전개해 접근하는 적을 녹이고 HP를 흡수합니다.', 'Lv당 침식 반경 +36px · 회복 +2.5', { toxicAura: 36, debuffHeal: 2.5, acidAmp: 0.12 }),
    t('DB_20', 'DEBUFF', 'legendary', '절대영도 전격 코어', '빙결+감전 폭풍', '주변 적을 동결시키고 연쇄 전격 폭풍으로 파쇄합니다.', 'Lv당 감전 +35 · 빙결 +0.5초', { chainLightning: 35, freezeDur: 0.5, shatterDmg: 40 }),

    // =========================================================================
    // 3. MG (보조무기 / 개틀링) — 20종 (일반 6 / 희귀 6 / 영웅 5 / 전설 3)
    // =========================================================================
    t('MG_01', 'MG', 'common', '고속 회전 베어링', '연사 가속', '기관총 및 개틀링의 연사 속도가 상승합니다.', 'Lv당 MG 연사 +14%', { mgAspd: 0.14 }),
    t('MG_02', 'MG', 'common', '텅스텐 철갑탄', 'MG 화력', '기관총 탄환의 기본 피해량이 증가합니다.', 'Lv당 MG 피해 +14%', { mgDmg: 0.14 }),
    t('MG_03', 'MG', 'common', '정밀 조준 자이로', '집탄율 향상', '탄 퍼짐이 줄어들고 치명타 확률이 증가합니다.', 'Lv당 치명타 +4% · 탄속 +12%', { crit: 0.04, mgSpd: 0.12 }),
    t('MG_04', 'MG', 'common', '확장 드럼 탄창', '탄속·사거리', '기관총 사거리와 탄환 속도가 늘어납니다.', 'Lv당 사거리 +60px', { mgRange: 60 }),
    t('MG_05', 'MG', 'common', '강화 총열 냉각핀', '연속 가속', '사격을 지속할수록 공속이 점진적으로 빨라집니다.', 'Lv당 최대 가속 +8%', { mgAspd: 0.08 }),
    t('MG_06', 'MG', 'common', '경량 제압 사격', '경직 부여', '기관총 적중 시 적의 이동 속도를 순간 둔화시킵니다.', 'Lv당 경직 둔화 +6%', { slowPct: 0.06 }),

    t('MG_07', 'MG', 'rare', '경사 도탄 탄두', '도탄(리코셰)', '기관총 탄환이 적에게 맞은 뒤 근처 다른 적으로 튕겨 나갑니다.', 'Lv당 도탄 횟수 +1회', { mgRicochet: 1 }),
    t('MG_08', 'MG', 'rare', '열화우라늄 관통탄', '다중 관통', '기관총 탄환이 적을 뚫고 직선으로 관통합니다.', 'Lv당 관통 +1회', { mgPierce: 1 }),
    t('MG_09', 'MG', 'rare', '트윈 동축 배럴', '멀티 배럴', '기관총 발사 시 추가 탄환을 부채꼴로 동시 발사합니다.', 'Lv당 추가 탄환 +0.6발 (2Lv +1, 4Lv +2)', { mgExtra: 0.6 }),
    t('MG_10', 'MG', 'rare', '5타 폭발 예광탄', '주기 폭발탄', '매 5번째 기관총 탄환이 적중 시 소형 폭발을 일으킵니다.', 'Lv당 폭발 반경 +14px', { mgExpEvery: 5, blastRad: 0.06 }),
    t('MG_11', 'MG', 'rare', '스마트 유도 탄두', '미세 유도', '발사된 기관총 탄환이 가장 가까운 적을 향해 휘어지며 추적합니다.', 'Lv당 유도 선회력 +1.8', { mgHoming: 1.8 }),
    t('MG_12', 'MG', 'rare', '소이 철갑 예광탄', '화상 연사', '기관총 탄환이 적에게 화상 디버프를 부여합니다.', 'Lv당 화상 DPS +7', { burnDps: 7 }),

    t('MG_13', 'MG', 'epic', '후방 방어 포탑', '전방위 사격', '정면 사격과 동시에 후방 적을 향해 보조 기관총을 발사합니다.', 'Lv당 후방 탄환 +1발', { mgRear: 1 }),
    t('MG_14', 'MG', 'epic', '치명 연쇄 분열탄', '치명 분열', '기관총 치명타 적중 시 탄환이 2갈래로 분열합니다.', 'Lv당 분열 피해 +20% · 치명 +4%', { mgSplit: 0.20, crit: 0.04 }),
    t('MG_15', 'MG', 'epic', '과열 오버드라이브', '폭주 연사', '연사 속도가 폭발적으로 증가하고 모든 탄환이 관통합니다.', 'Lv당 연사 +18% · 관통 +1', { mgAspd: 0.18, mgPierce: 1 }),
    t('MG_16', 'MG', 'epic', '전격 플라즈마 볼트', '감전 연사', '기관총 탄환이 적중 시 주변 적에게 전격을 방출합니다.', 'Lv당 감전 피해 +14', { chainLightning: 14 }),
    t('MG_17', 'MG', 'epic', '집중 사격 록온', '보스 연타 증폭', '같은 적을 연속 명중할수록 피해량이 누적 증가합니다.', 'Lv당 보스/단일 피해 +16%', { bossDmg: 0.16, mgDmg: 0.10 }),

    t('MG_18', 'MG', 'legendary', '쿼드 벌컨 오버드라이브', '4총열 탄막 폭풍', '초고속 4총열 연사로 관통·도탄 탄막을 전방에 퍼붓습니다.', 'Lv당 추가 탄환 +1 · 연사 +20% · 관통 +1', { mgExtra: 1, mgAspd: 0.20, mgPierce: 1 }),
    t('MG_19', 'MG', 'legendary', '위상 플라즈마 스톰', '유도 플라즈마', '모든 기관총 탄환이 적을 자동 추적하며 3타마다 플라즈마 폭발을 일으킵니다.', 'Lv당 유도 +3.0 · 3타 폭발 · 피해 +20%', { mgHoming: 3.0, mgExpEvery: 3, mgDmg: 0.20 }),
    t('MG_20', 'MG', 'legendary', '팬텀 리코셰 매트릭스', '무한 도탄', '탄환이 최대 5회 도탄되며 튕길 때마다 피해량이 25%씩 증폭됩니다.', 'Lv당 도탄 +2회 · MG 피해 +18%', { mgRicochet: 2, mgDmg: 0.18, crit: 0.06 }),

    // =========================================================================
    // 4. MELEE (근접 공격 / 포신대검) — 20종 (일반 6 / 희귀 6 / 영웅 5 / 전설 3)
    // =========================================================================
    t('ML_01', 'MELEE', 'common', '고주파 칼날 연장', '칼날 1.5배+', '포신 대검의 칼날 길이와 참격 반경이 눈에 띄게 길어집니다.', 'Lv당 칼날 길이 +15% (5Lv +75%)', { meleeReach: 0.15 }),
    t('ML_02', 'MELEE', 'common', '초경합금 연마날', '참격 화력', '근접 참격의 기본 피해량이 상승합니다.', 'Lv당 근접 피해 +15%', { meleeDmg: 0.15 }),
    t('ML_03', 'MELEE', 'common', '경량 서보 액추에이터', '휘두르기 가속', '근접 참격의 공격 속도가 빨라집니다.', 'Lv당 근접 공속 +12%', { meleeAspd: 0.12 }),
    t('ML_04', 'MELEE', 'common', '진동 톱날 에지', '출혈·화상', '참격 적중 시 적에게 지속 열상 피해를 입힙니다.', 'Lv당 지속 피해 +10', { burnDps: 10 }),
    t('ML_05', 'MELEE', 'common', '견고한 검신 가드', '피격 경감', '근접전 시 받는 피해가 감소합니다.', 'Lv당 피해 경감 +4%', { dmgReduce: 0.04 }),
    t('ML_06', 'MELEE', 'common', '급소 절단 각도', '참격 치명타', '근접 공격의 치명타 확률이 높아집니다.', 'Lv당 치명타 +5%', { crit: 0.05 }),

    t('ML_07', 'MELEE', 'rare', '이중 회전 연참', '2연속 참격', '근접 공격 시 반대 방향으로 즉시 2번째 참격을 연달아 휘두릅니다.', 'Lv당 2타 피해 +20% (1Lv 해금)', { meleeDouble: 0.20 }),
    t('ML_08', 'MELEE', 'rare', '탄환 패링 반사막', '탄환 반사', '참격으로 적 탄환을 베어 소멸시키고 적에게 1.8배 위력으로 되돌려 보냅니다.', 'Lv당 반사 탄환 피해 +25%', { meleeReflect: 0.25 }),
    t('ML_09', 'MELEE', 'rare', '흡혈 나노 블레이드', '참격 흡혈', '근접 참격으로 적을 처치하거나 치명타 적중 시 HP를 회복합니다.', 'Lv당 회복 +2.5 HP', { meleeLifesteal: 2.5 }),
    t('ML_10', 'MELEE', 'rare', '초승달 검기 방출', '원거리 검기', '휘두를 때마다 전방으로 관통하는 플라즈마 초승달 검기를 발사합니다.', 'Lv당 검기 피해 +20% · 크기 확대', { meleeWave: 0.20 }),
    t('ML_11', 'MELEE', 'rare', '충격 파쇄 베기', '방어 파괴', '참격에 맞은 적은 3초간 부식 상태가 되어 받는 피해가 증가합니다.', 'Lv당 방어 파괴 +10%', { acidAmp: 0.10 }),
    t('ML_12', 'MELEE', 'rare', '처형자 단두대', '처형 보너스', '체력이 40% 이하인 적에게 근접 참격 피해가 대폭 증가합니다.', 'Lv당 처형 피해 +25%', { meleeExecute: 0.25 }),

    t('ML_13', 'MELEE', 'epic', '거신 대검 오버사이즈', '칼날 2배 거대화', '칼날이 압도적으로 거대해져(1.5~2.2배) 360° 전방위 적을 쓸어버립니다.', 'Lv당 칼날 길이 +22% · 피해 +12%', { meleeReach: 0.22, meleeDmg: 0.12 }),
    t('ML_14', 'MELEE', 'epic', '회오리 블레이드 스톰', '상시 회전참', '참격 시 360° 광역 회전 폭풍이 발생해 주변 적을 연속 타격합니다.', 'Lv당 회전참 피해 +22% · 반경 +10%', { meleeSpin: 0.22, meleeReach: 0.10 }),
    t('ML_15', 'MELEE', 'epic', '폭쇄 임팩트 에지', '영거리 폭발', '참격이 적중할 때마다 칼날 끝에서 고폭 충격파가 동시 격발됩니다.', 'Lv당 폭발 피해 +24%', { meleeExplode: 0.24 }),
    t('ML_16', 'MELEE', 'epic', '전광석화 발도술', '초고속 참격', '근접 공속이 크게 상승하고 검기가 2갈래로 발사됩니다.', 'Lv당 근접 공속 +18% · 검기 +1', { meleeAspd: 0.18, meleeWave: 0.25 }),
    t('ML_17', 'MELEE', 'epic', '광전사 공명 칼날', '체력 비례 화력', '최대 HP가 증가하며 손실 체력에 비례해 참격 화력이 폭증합니다.', 'Lv당 최대 HP +18 · 근접 피해 +16%', { maxHp: 18, meleeDmg: 0.16 }),

    t('ML_18', 'MELEE', 'legendary', '엑스칼리버 고주파 대검', '초거대 광선검', '칼날이 극한으로 길어지고 관통 대형 검기 + 탄환 완전 반사를 상시 발동합니다.', 'Lv당 칼날 길이 +26% · 검기 +30% · 반사', { meleeReach: 0.26, meleeWave: 0.30, meleeReflect: 0.35 }),
    t('ML_19', 'MELEE', 'legendary', '차원 절단 발도 코어', '360° 차원 연참', '초고속 2연속 360° 회전 참격이 공간을 베어 적을 즉사급으로 절단합니다.', 'Lv당 2연참 +30% · 회전참 +28% · 공속 +15%', { meleeDouble: 0.30, meleeSpin: 0.28, meleeAspd: 0.15 }),
    t('ML_20', 'MELEE', 'legendary', '블러드 리퍼 플라즈마검', '흡혈·처형 폭주', '참격마다 강력한 흡혈과 처형 폭발을 일으켜 난전 속에서도 불사신처럼 버팁니다.', 'Lv당 흡혈 +4 · 처형 +35% · 피해 +20%', { meleeLifesteal: 4, meleeExecute: 0.35, meleeDmg: 0.20 }),

    // =========================================================================
    // 5. MOBILITY (기동 / 충각·부스터) — 20종 (일반 6 / 희귀 6 / 영웅 5 / 전설 3)
    // =========================================================================
    t('MB_01', 'MOBILITY', 'common', '고출력 궤도 모터', '이동 속도', '전차의 기본 주행 속도가 증가합니다.', 'Lv당 이동속도 +16', { spd: 16 }),
    t('MB_02', 'MOBILITY', 'common', '터보 부스터 냉각기', '부스터 쿨감', 'Space 부스터 대시의 재충전 시간이 단축됩니다.', 'Lv당 부스터 쿨 -10%', { dashCd: 0.10 }),
    t('MB_03', 'MOBILITY', 'common', '스파이크 충각 도저', '충돌 화력', '적과 충돌하거나 돌진할 때 입히는 충각 피해가 증가합니다.', 'Lv당 충각 피해 +24%', { ramDmg: 0.24 }),
    t('MB_04', 'MOBILITY', 'common', '회피 기동 서스펜션', '회피·경감', '이동 중 피격 피해가 경감됩니다.', 'Lv당 피해 경감 +4%', { dmgReduce: 0.04 }),
    t('MB_05', 'MOBILITY', 'common', '고속 회수 자석', '자석 반경', '경험치 크리스탈과 고철 회수 반경이 넓어집니다.', 'Lv당 자석 반경 +32px', { magRad: 32 }),
    t('MB_06', 'MOBILITY', 'common', '연장 애프터버너', '대시 지속', '부스터 돌진 지속시간과 무적 판정이 늘어납니다.', 'Lv당 대시 지속 +0.06초', { dashDur: 0.06 }),

    t('MB_07', 'MOBILITY', 'rare', '화염 궤적 배기구', '화염 궤적', '주행 시 전차 뒤에 불타는 화염 장판을 연속으로 깔아 적을 태웁니다.', 'Lv당 화염 궤적 피해 +20', { trailFire: 20 }),
    t('MB_08', 'MOBILITY', 'rare', '살포식 대전차 지뢰', '주행 지뢰', '이동하는 경로에 자동으로 감응식 폭발 지뢰를 매설합니다.', 'Lv당 지뢰 피해 +28', { trailMine: 28 }),
    t('MB_09', 'MOBILITY', 'rare', '돌진 충격파 방출', '부스터 폭발', 'Space 부스터 발동 시 출발·도착 지점에 광역 충격파를 터뜨립니다.', 'Lv당 충격파 피해 +35', { dashShock: 35 }),
    t('MB_10', 'MOBILITY', 'rare', '기동 사격 안정기', '이동 중 공속', '빠르게 기동할수록 모든 무기의 연사 속도가 빨라집니다.', 'Lv당 전체 공속 +9%', { allAspd: 0.09 }),
    t('MB_11', 'MOBILITY', 'rare', '돌파 보호막 발전기', '대시 실드', '부스터 사용 시 짧은 시간 HP를 회복하고 피해를 흡수합니다.', 'Lv당 대시 회복 +5 HP', { dashHeal: 5 }),
    t('MB_12', 'MOBILITY', 'rare', '중장갑 돌파 충각', '적 관통 넉백', '돌진 시 적을 뚫고 지나가며 강하게 밀쳐내고 스턴시킵니다.', 'Lv당 충각 피해 +30% · 스턴', { ramDmg: 0.30, blastStun: 0.15 }),

    t('MB_13', 'MOBILITY', 'epic', '트윈 부스터 탱크', '부스터 +1스택', '부스터 최대 충전 횟수가 늘어나 연속 회피와 돌진이 가능합니다.', 'Lv1 +1스택 · Lv당 쿨 -8%', { extraDash: 0.4, dashCd: 0.08 }),
    t('MB_14', 'MOBILITY', 'epic', '기병 회전 돌격', '대시 360° 참격', '부스터 발동 즉시 전차 주변에 360° 근접 회전 참격을 자동 발동합니다.', 'Lv당 대시 참격 피해 +25%', { dashSlash: 0.25 }),
    t('MB_15', 'MOBILITY', 'epic', '드리프트 전격 방전', '주행 번개', '일정 거리를 이동할 때마다 주변 적에게 고압 전격을 내리칩니다.', 'Lv당 전격 피해 +26', { chainLightning: 26, spd: 10 }),
    t('MB_16', 'MOBILITY', 'epic', '초음속 잔상 탄막', '대시 탄환 발사', '부스터 돌진 중 8방향으로 유도 탄환을 자동 살포합니다.', 'Lv당 살포 탄환 +2발', { dashVolley: 2 }),
    t('MB_17', 'MOBILITY', 'epic', '약탈 가속 기어', '처치 가속', '이동속도와 고철·경험치 획득 효율이 크게 상승합니다.', 'Lv당 이속 +18 · 자석 +35px', { spd: 18, magRad: 35 }),

    t('MB_18', 'MOBILITY', 'legendary', '트윈 제트 애프터버너', '무한 화염 돌진', '부스터 +2스택, 초고속 주행, 화염 궤적과 돌진 충격파를 동시 발동합니다.', 'Lv당 이속 +22 · 화염 궤적 +30 · 충격파 +45', { extraDash: 0.5, spd: 22, trailFire: 30, dashShock: 45 }),
    t('MB_19', 'MOBILITY', 'legendary', '반중력 워프 스러스터', '워프 기동', '초고속 기동 + 대시 쿨타임 대폭 단축 + 대시마다 8방향 탄막 및 회복을 발동합니다.', 'Lv당 쿨 -12% · 탄막 +2 · 회복 +8', { dashCd: 0.12, dashVolley: 2, dashHeal: 8, spd: 18 }),
    t('MB_20', 'MOBILITY', 'legendary', '저거너트 철갑 충각', '분쇄 돌파', '돌진 시 거대한 충격파와 지뢰를 뿌리며 닿는 적을 분쇄합니다.', 'Lv당 충각 +50% · 지뢰 +40 · 최대 HP +25', { ramDmg: 0.50, trailMine: 40, maxHp: 25 }),

    // =========================================================================
    // 6. SUMMON (소환 / 강습 드론·분대) — 20종 (일반 6 / 희귀 6 / 영웅 5 / 전설 3)
    // =========================================================================
    t('SM_01', 'SUMMON', 'common', '추가 정찰 드론', '드론 증원', '전차 주변을 호위하며 자동 사격하는 전술 드론이 추가됩니다.', 'Lv당 드론 +1기', { extraDrones: 1 }),
    t('SM_02', 'SUMMON', 'common', '드론 화력 모듈', '드론 공격력', '모든 소환 드론의 사격 피해량이 증가합니다.', 'Lv당 드론 피해 +18%', { droneDmg: 0.18 }),
    t('SM_03', 'SUMMON', 'common', '드론 고속 사격칩', '드론 연사', '소환 드론의 사격 간격이 단축됩니다.', 'Lv당 드론 공속 +14%', { droneAspd: 0.14 }),
    t('SM_04', 'SUMMON', 'common', '확장 편대 궤도', '궤도 회전 가속', '드론의 선회 속도와 공격 사거리가 늘어납니다.', 'Lv당 드론 회전/사거리 +15%', { droneOrbit: 0.15 }),
    t('SM_05', 'SUMMON', 'common', '야전 수리 드론', '지속 HP 회복', '소환 분대가 3초마다 본체 전차의 장갑을 수리합니다.', 'Lv당 3초당 회복 +4 HP', { droneHeal: 4 }),
    t('SM_06', 'SUMMON', 'common', '회수 보조 드론', '자석 범위 확대', '드론들이 주변 고철과 경험치 코어를 더 멀리서 끌어옵니다.', 'Lv당 자석 반경 +30px', { magRad: 30 }),

    t('SM_07', 'SUMMON', 'rare', '폭발 미사일 드론', '드론 폭발탄', '소환 드론의 사격이 적중 시 소형 폭발 피해를 입힙니다.', 'Lv당 드론 폭발 반경 +16px', { droneBlast: 16 }),
    t('SM_08', 'SUMMON', 'rare', '이지스 방어 드론', '피해 흡수 실드', '호위 드론들이 전차 대신 적의 피해를 일부 흡수합니다.', 'Lv당 피해 경감 +6%', { dmgReduce: 0.06 }),
    t('SM_09', 'SUMMON', 'rare', '부식 산성 드론', '드론 디버프', '드론 사격에 맞은 적이 화상 및 부식 상태에 빠집니다.', 'Lv당 부식 취약 +8% · 화상 +6', { acidAmp: 0.08, burnDps: 6 }),
    t('SM_10', 'SUMMON', 'rare', '도탄 펄스 드론', '드론 도탄', '드론이 발사하는 탄환이 적 사이를 튕기며 타격합니다.', 'Lv당 드론 도탄 +1회', { droneRicochet: 1 }),
    t('SM_11', 'SUMMON', 'rare', '화력 유도 링크', '지원 쿨 가속', '드론이 사격할 때마다 지원(폭격) 재사용 대기시간이 줄어듭니다.', 'Lv당 사격당 쿨 -0.06초', { droneSupCd: 0.06 }),
    t('SM_12', 'SUMMON', 'rare', '자폭 요격기 사출', '자폭 드론', '주기적으로 가장 가까운 적에게 돌진해 자폭하는 요격 드론을 발사합니다.', 'Lv당 자폭 피해 +45', { kamikazeDmg: 45 }),

    t('SM_13', 'SUMMON', 'epic', '중장갑 건십 편대', '대형 드론화', '드론 크기가 커지고 한 번에 2발의 강화 탄환을 동시 발사합니다.', 'Lv당 드론 피해 +24% · 2연발', { droneDmg: 0.24, droneDouble: 1 }),
    t('SM_14', 'SUMMON', 'epic', '전격 아크 링크', '드론 전기줄', '드론과 전차 사이에 고압 전류가 흘러 스치는 적을 감전시킵니다.', 'Lv당 전격 피해 +22', { chainLightning: 22, droneDmg: 0.12 }),
    t('SM_15', 'SUMMON', 'epic', '기계화 강습 오라', '본체·분대 가속', '보유 드론 1기당 본체 이동속도와 공속이 함께 상승합니다.', 'Lv당 전체 공속 +8% · 이속 +10', { allAspd: 0.08, spd: 10 }),
    t('SM_16', 'SUMMON', 'epic', '보스 집중 요격기', '보스 특효 드론', '드론들이 보스와 파일런을 최우선 조준하며 추가 피해를 입힙니다.', 'Lv당 보스 피해 +18% · 드론 +1기', { bossDmg: 0.18, extraDrones: 0.5 }),
    t('SM_17', 'SUMMON', 'epic', '나노 재생 편대', '최대 HP + 수리', '최대 체력이 증가하고 드론의 자가 수리 효율이 대폭 상승합니다.', 'Lv당 최대 HP +20 · 수리 +6', { maxHp: 20, droneHeal: 6 }),

    t('SM_18', 'SUMMON', 'legendary', '이동식 기갑 사령부', '정예 드론 군단', '드론 +3기 대량 증원, 2연발 사격 및 본체 피해 흡수 실드를 전개합니다.', 'Lv당 드론 +1기 · 피해 +25% · 경감 +6%', { extraDrones: 1, droneDmg: 0.25, droneDouble: 1, dmgReduce: 0.06 }),
    t('SM_19', 'SUMMON', 'legendary', '제노 스웜 자율 군체', '미사일·자폭 스웜', '폭발 미사일과 자폭 요격기를 끊임없이 쏟아내는 자율 드론 군체입니다.', 'Lv당 자폭 +65 · 폭발 반경 +22 · 공속 +18%', { kamikazeDmg: 65, droneBlast: 22, droneAspd: 0.18 }),
    t('SM_20', 'SUMMON', 'legendary', '오메가 이지스 호위대', '불굴의 수호 편대', '막대한 수리량과 피해 경감, 보스 집중 타격으로 완벽한 공수 밸런스를 완성합니다.', 'Lv당 수리 +10 · 보스 피해 +22% · 드론 +1', { droneHeal: 10, bossDmg: 0.22, extraDrones: 0.6, maxHp: 22 }),

    // =========================================================================
    // 7. SUPPORT (지원 / 폭격·궤도 레이저) — 20종 (일반 6 / 희귀 6 / 영웅 5 / 전설 3)
    // =========================================================================
    t('SP_01', 'SUPPORT', 'common', '전술 폭격 좌표 보정', '폭격 화력', '지원 포격 및 궤도 레이저의 피해량이 증가합니다.', 'Lv당 지원 피해 +18%', { supDmg: 0.18 }),
    t('SP_02', 'SUPPORT', 'common', '위성 업링크 가속', '지원 쿨감', '지원 폭격 호출 대기시간이 단축됩니다.', 'Lv당 지원 쿨 -10%', { supCd: 0.10 }),
    t('SP_03', 'SUPPORT', 'common', '광역 폭격 유도탄', '폭격 범위', '지원 폭격의 타격 반경이 넓어집니다.', 'Lv당 폭격 반경 +16%', { supRad: 0.16 }),
    t('SP_04', 'SUPPORT', 'common', '전술 보급 낙하산', '고철 보급', '지원 폭격 시 확률적으로 전장에 고철·경험치 보급을 투하합니다.', 'Lv당 보급 고철 +3', { supScrap: 3 }),
    t('SP_05', 'SUPPORT', 'common', '레이저 표적 지시기', '보스 표식', '지원 타격을 받은 보스는 4초간 받는 모든 피해가 증가합니다.', 'Lv당 표식 피해 +10%', { supMark: 0.10 }),
    t('SP_06', 'SUPPORT', 'common', '야전 의무 보급탄', '지원 회복', '지원 폭격이 떨어질 때마다 전차 HP를 소량 회복합니다.', 'Lv당 호출당 회복 +4 HP', { supHeal: 4 }),

    t('SP_07', 'SUPPORT', 'rare', '이중 융단 폭격', '다연속 투하', '지원 호출 시 폭격 지점이 추가되어 연달아 폭격합니다.', 'Lv당 추가 폭격 +0.5회 (2Lv +1, 4Lv +2)', { supStrikes: 0.5 }),
    t('SP_08', 'SUPPORT', 'rare', 'EMP 마비 폭격탄', '광역 EMP 스턴', '폭격 범위 내 모든 적을 강하게 감전시키고 기절시킵니다.', 'Lv당 스턴 +0.45초', { supStun: 0.45 }),
    t('SP_09', 'SUPPORT', 'rare', '네이팜 소이 폭격', '화염 융단', '폭격 지점에 넓은 화염 장판을 남겨 지속 화상 피해를 입힙니다.', 'Lv당 화상 DPS +12', { burnDps: 12, supRad: 0.08 }),
    t('SP_10', 'SUPPORT', 'rare', '전술 버프 비콘', '공속 오버클럭', '지원 폭격 발동 후 3초간 본체 모든 무장의 연사 속도가 상승합니다.', 'Lv당 전체 공속 +10%', { allAspd: 0.10 }),
    t('SP_11', 'SUPPORT', 'rare', '궤도 저격 빔', '보스 우선 저격', '지원 공격이 보스·엘리트를 최우선 조준하며 치명타로 적중합니다.', 'Lv당 보스 피해 +16% · 치명 +4%', { bossDmg: 0.16, crit: 0.04 }),
    t('SP_12', 'SUPPORT', 'rare', '중력 앵커 폭격', '광역 결박', '폭격 지점으로 주변 적을 끌어모아 이동을 봉쇄합니다.', 'Lv당 흡인 반경 +34px', { blastPull: 34 }),

    t('SP_13', 'SUPPORT', 'epic', '전술 위성 궤도 레이저', '수직 극초단파 빔', '폭격이 초고온 수직 궤도 레이저로 진화해 관통 극딜을 퍼붓습니다.', 'Lv당 지원 피해 +28% · 범위 +14%', { supDmg: 0.28, supRad: 0.14 }),
    t('SP_14', 'SUPPORT', 'epic', '연쇄 융단 폭격망', '3연속 융단폭격', '한 번의 호출로 전장 곳곳에 다발성 연속 폭격을 퍼붓습니다.', 'Lv당 추가 폭격 +0.8회 · 쿨 -8%', { supStrikes: 0.8, supCd: 0.08 }),
    t('SP_15', 'SUPPORT', 'epic', '시드 코어 해킹 파동', '실드 무력화', '지원 공격이 보스 파일런과 실드에 치명적인 추가 피해를 입힙니다.', 'Lv당 실드/파일런 피해 +28%', { shieldDmg: 0.28 }),
    t('SP_16', 'SUPPORT', 'epic', '전장 긴급 보급선', '대량 회복·고철', '호출마다 체력을 크게 회복하고 고철과 경험치 코어를 드랍합니다.', 'Lv당 회복 +8 HP · 고철 +5', { supHeal: 8, supScrap: 5 }),
    t('SP_17', 'SUPPORT', 'epic', '전술 사령부 증폭기', '전 무장 화력', '지원 레이더가 본체와 모든 소환수의 공격력을 영구 증폭시킵니다.', 'Lv당 전체 화력 +12%', { allDmg: 0.12 }),

    t('SP_18', 'SUPPORT', 'legendary', '전술 위성 업링크 안테나', '궤도 포격 지배', '초고속 쿨타임으로 다연발 궤도 레이저를 투하하고 보스 표식을 각인합니다.', 'Lv당 추가 폭격 +1 · 피해 +30% · 표식 +15%', { supStrikes: 1, supDmg: 0.30, supMark: 0.15 }),
    t('SP_19', 'SUPPORT', 'legendary', '모선 해킹 심판의 빛', '초대형 궤도 빔', '외계 모선을 해킹해 전장을 태우는 초대형 수직 레이저와 EMP 마비를 일으킵니다.', 'Lv당 피해 +35% · 범위 +25% · 스턴 +0.6s', { supDmg: 0.35, supRad: 0.25, supStun: 0.6 }),
    t('SP_20', 'SUPPORT', 'legendary', '아르카디아 전술 보급망', '완벽한 전장 지원', '지속 회복·고철 보급·전 무장 화력/공속 버프를 동시에 제공합니다.', 'Lv당 전체 화력 +15% · 공속 +10% · 회복 +10', { allDmg: 0.15, allAspd: 0.10, supHeal: 10, supScrap: 6 })
  ];

  // ===========================================================================
  // 12 Mythic Fusion Traits (Requires BOTH Legendary Traits at Lv.5!)
  // ===========================================================================
  const FUSIONS = [
    {
      id: 'FUS_01', name: '폭쇄 성검 엑스칼리버', routes: ['BLAST', 'MELEE'],
      req: ['BL_18', 'ML_18'], icon: 'MELEE',
      desc: '초거대 광선검(2.4배) 참격마다 열핵 충격파 + 3갈래 관통 검기가 동시 폭발합니다.',
      fx: { meleeReach: 0.85, meleeExplode: 1.2, meleeWave: 1.0, blastRad: 0.45, allDmg: 0.30 }
    },
    {
      id: 'FUS_02', name: '열압력 원소 붕괴로', routes: ['BLAST', 'DEBUFF'],
      req: ['BL_19', 'DB_18'], icon: 'BLAST',
      desc: '블랙홀 폭발이 적을 중앙에 모은 뒤 화상·부식·둔화 원소 붕괴를 연쇄 기폭합니다.',
      fx: { blastPull: 110, elemCollapse: 180, debuffSpread: 80, blastDmg: 0.45 }
    },
    {
      id: 'FUS_03', name: '발칸 플라즈마 태풍', routes: ['MG', 'DEBUFF'],
      req: ['MG_19', 'DB_20'], icon: 'MG',
      desc: '유도 플라즈마 개틀링이 적을 동결시키고 무한 연쇄 전격 폭풍을 퍼붓습니다.',
      fx: { mgExtra: 2, mgHoming: 4.5, chainLightning: 90, freezeDur: 1.2, mgAspd: 0.35 }
    },
    {
      id: 'FUS_04', name: '광속 기병 차원참', routes: ['MOBILITY', 'MELEE'],
      req: ['MB_18', 'ML_19'], icon: 'MOBILITY',
      desc: '부스터 돌진과 상시 360° 초고속 2연참이 융합되어 전장을 빛의 속도로 절단합니다.',
      fx: { extraDash: 2, spd: 65, dashSlash: 1.2, meleeDouble: 0.8, meleeAspd: 0.35 }
    },
    {
      id: 'FUS_05', name: '기계화 스웜 사령부', routes: ['MOBILITY', 'SUMMON'],
      req: ['MB_19', 'SM_18'], icon: 'SUMMON',
      desc: '워프 기동과 정예 드론 군단이 동기화되어 본체·드론 전체 공속과 탄막이 폭주합니다.',
      fx: { extraDrones: 4, droneDouble: 1, allAspd: 0.30, dashVolley: 6, spd: 50 }
    },
    {
      id: 'FUS_06', name: '궤도 합동 화력망', routes: ['SUMMON', 'SUPPORT'],
      req: ['SM_19', 'SP_18'], icon: 'SUPPORT',
      desc: '자폭·미사일 스웜의 매 사격이 궤도 레이저를 가속해 하늘에서 심판의 빛이 끊이지 않습니다.',
      fx: { extraDrones: 3, droneSupCd: 0.22, supStrikes: 2, supDmg: 0.8, kamikazeDmg: 140 }
    },
    {
      id: 'FUS_07', name: '초중력 심판 폭격기', routes: ['BLAST', 'SUPPORT'],
      req: ['BL_20', 'SP_19'], icon: 'BLAST',
      desc: '오메가 클러스터 포격과 외계 모선 심판 레이저가 융합해 전역을 초토화합니다.',
      fx: { blastCluster: 4, supStrikes: 2, supRad: 0.6, supStun: 1.5, allDmg: 0.35 }
    },
    {
      id: 'FUS_08', name: '팬텀 벌컨 오버드라이브', routes: ['MG', 'MOBILITY'],
      req: ['MG_20', 'MB_20'], icon: 'MG',
      desc: '무한 도탄 탄막과 저거너트 충각 돌파가 결합해 전방위 탄막 폭풍을 생성합니다.',
      fx: { mgRicochet: 5, mgExtra: 2, ramDmg: 1.5, trailMine: 90, mgDmg: 0.45 }
    },
    {
      id: 'FUS_09', name: '나노 침식 불사 군단', routes: ['DEBUFF', 'SUMMON'],
      req: ['DB_19', 'SM_20'], icon: 'DEBUFF',
      desc: '광역 나노 침식장과 오메가 호위대가 적의 생명력을 흡수해 완벽한 불사 편대를 이룹니다.',
      fx: { toxicAura: 110, debuffHeal: 8, droneHeal: 22, maxHp: 90, dmgReduce: 0.18 }
    },
    {
      id: 'FUS_10', name: '천공 절단 궤도 대검', routes: ['MELEE', 'SUPPORT'],
      req: ['ML_20', 'SP_20'], icon: 'MELEE',
      desc: '흡혈 대검 참격마다 하늘에서 수직 궤도 레이저가 동시 낙하해 보스를 분쇄합니다.',
      fx: { meleeLifesteal: 10, meleeReach: 0.65, supStrikes: 2, allDmg: 0.35, bossDmg: 0.45 }
    },
    {
      id: 'FUS_11', name: '아르콘 붕괴 4총열포', routes: ['MG', 'BLAST'],
      req: ['MG_18', 'BL_18'], icon: 'MG',
      desc: '쿼드 벌컨의 모든 탄환이 초광역 고폭탄으로 변환되어 화면 전체를 폭발로 뒤덮습니다.',
      fx: { mgExtra: 2, mgExpEvery: 2, blastRad: 0.5, mgAspd: 0.35, allDmg: 0.25 }
    },
    {
      id: 'FUS_12', name: '영원의 시드 코어 공명', routes: ['SUMMON', 'MELEE'],
      req: ['SM_18', 'ML_18'], icon: 'SUMMON',
      desc: '정예 드론 군단과 엑스칼리버 대검이 공명해 근접·원거리 완벽한 제압력을 발휘합니다.',
      fx: { extraDrones: 4, meleeReach: 0.65, meleeWave: 0.8, droneDmg: 0.65, dmgReduce: 0.15 }
    }
  ];

  const TRAIT_MAP = {};
  TRAITS.forEach(tr => { TRAIT_MAP[tr.id] = tr; });

  // Aggregate all owned traits (Lv.1~5) + awakened Fusions into fast numeric/boolean combat modifiers
  function computeBuildStats(traitLvs = {}, unlockedFusions = new Set()) {
    const b = {
      // Global
      allDmg: 0, allAspd: 0, crit: 0, bossDmg: 0, shieldDmg: 0, maxHp: 0, spd: 0, magRad: 0, dmgReduce: 0,
      // BLAST
      blastRad: 0, blastDmg: 0, blastAspd: 0, blastSpd: 0, blastShrapnel: 0, blastCluster: 0,
      blastStun: 0, blastMultiChance: 0, blastChain: 0, blastPierce: 0, blastCrater: 0,
      blastPull: 0, blastAftershock: 0, blastQuake: 0,
      // DEBUFF
      burnDps: 0, acidAmp: 0, slowPct: 0, debuffDur: 0, enemyWeaken: 0, debuffCrit: 0,
      debuffSpread: 0, corpseBlast: 0, chainLightning: 0, freezeDur: 0, toxicAura: 0,
      dotExecute: 0, elemCollapse: 0, debuffHeal: 0, acidPool: 0, bossDebuffAmp: 0, shatterDmg: 0,
      // MG
      mgAspd: 0, mgDmg: 0, mgSpd: 0, mgRange: 0, mgRicochet: 0, mgPierce: 0, mgExtra: 0,
      mgExpEvery: 0, mgHoming: 0, mgRear: 0, mgSplit: 0,
      // MELEE
      meleeReach: 0, meleeDmg: 0, meleeAspd: 0, meleeDouble: 0, meleeReflect: 0,
      meleeLifesteal: 0, meleeWave: 0, meleeExecute: 0, meleeSpin: 0, meleeExplode: 0,
      // MOBILITY
      dashCd: 0, ramDmg: 0, dashDur: 0, trailFire: 0, trailMine: 0, dashShock: 0,
      dashHeal: 0, extraDash: 0, dashSlash: 0, dashVolley: 0,
      // SUMMON
      extraDrones: 0, droneDmg: 0, droneAspd: 0, droneOrbit: 0, droneHeal: 0,
      droneBlast: 0, droneRicochet: 0, droneSupCd: 0, kamikazeDmg: 0, droneDouble: 0,
      // SUPPORT
      supDmg: 0, supCd: 0, supRad: 0, supScrap: 0, supMark: 0, supHeal: 0, supStrikes: 0, supStun: 0,
      // Route investment counts
      routePoints: { BLAST: 0, DEBUFF: 0, MG: 0, MELEE: 0, MOBILITY: 0, SUMMON: 0, SUPPORT: 0 },
      hasLv5: false
    };

    const applyFx = (fx, mult) => {
      for (const k in fx) {
        if (k === 'mgExpEvery') {
          b.mgExpEvery = b.mgExpEvery === 0 ? fx[k] : Math.min(b.mgExpEvery, fx[k]);
        } else if (k === 'droneDouble') {
          b.droneDouble = Math.max(b.droneDouble, fx[k]);
        } else if (typeof b[k] === 'number') {
          b[k] += fx[k] * mult;
        }
      }
    };

    for (const id in traitLvs) {
      const lv = traitLvs[id] | 0;
      if (lv <= 0) continue;
      const tr = TRAIT_MAP[id];
      if (!tr) continue;
      b.routePoints[tr.route] = (b.routePoints[tr.route] || 0) + lv;
      if (lv >= 5) b.hasLv5 = true;
      applyFx(tr.fx, lv);
    }

    for (const fus of FUSIONS) {
      if (unlockedFusions.has(fus.id)) {
        b.hasLv5 = true;
        applyFx(fus.fx, 1);
      }
    }

    // Clamp safety caps
    b.dmgReduce = Math.min(0.60, b.dmgReduce);
    b.dashCd = Math.min(0.65, b.dashCd);
    b.supCd = Math.min(0.65, b.supCd);
    b.slowPct = Math.min(0.70, b.slowPct);
    return b;
  }

  function checkFusionUnlocks(traitLvs, unlockedFusions) {
    const newly = [];
    for (const f of FUSIONS) {
      if (unlockedFusions.has(f.id)) continue;
      if ((traitLvs[f.req[0]] || 0) >= 5 && (traitLvs[f.req[1]] || 0) >= 5) {
        unlockedFusions.add(f.id);
        newly.push(f);
      }
    }
    return newly;
  }

  window.SGR_TRAITS = {
    ROUTES,
    TRAITS,
    TRAIT_MAP,
    FUSIONS,
    computeBuildStats,
    checkFusionUnlocks
  };
})();
