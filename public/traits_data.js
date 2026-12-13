(() => {
  // ===========================================================================
  // Steel Gear Rogue v1.8 — 140-Trait Master Database (7 Attributes × 20)
  // + 12 Legendary Lv.5 Fusion Traits (Concise & Intuitive Naming)
  // ===========================================================================

  const ROUTES = {
    BLAST:    { id: 'BLAST',    name: '범위 공격', sub: '고폭·포격·충격파', color: '#fb923c' },
    DEBUFF:   { id: 'DEBUFF',   name: '디버프',   sub: '화상·부식·빙결',   color: '#4ade80' },
    MG:       { id: 'MG',       name: '보조무기', sub: '개틀링·도탄·유도', color: '#facc15' },
    MELEE:    { id: 'MELEE',    name: '근접 공격', sub: '포신대검·참격·반사', color: '#38bdf8' },
    MOBILITY: { id: 'MOBILITY', name: '기동',     sub: '부스터·충각·궤적', color: '#f97316' },
    SUMMON:   { id: 'SUMMON',   name: '소환',     sub: '전술 드론·편대',   color: '#34d399' },
    SUPPORT:  { id: 'SUPPORT',  name: '지원',     sub: '폭격·궤도 레이저', color: '#a78bfa' }
  };

  function t(id, route, rarity, name, tag, desc, perLvText, fx) {
    return { id, route, rarity, name, tag, desc, perLvText, maxLv: 5, fx };
  }

  const TRAITS = [
    // =========================================================================
    // 1. BLAST (범위 공격) — 20종
    // =========================================================================
    t('BL_01', 'BLAST', 'common', '폭발 범위', '반경 확장', '포탄 폭발 범위가 넓어집니다.', 'Lv당 폭발 반경 +14%', { blastRad: 0.14 }),
    t('BL_02', 'BLAST', 'common', '폭발 화력', '피해 증가', '범위 공격 및 주포 피해량이 증가합니다.', 'Lv당 범위 피해 +12%', { blastDmg: 0.12 }),
    t('BL_03', 'BLAST', 'common', '빠른 장전', '공속 증가', '주포 발사 간격이 짧아집니다.', 'Lv당 주포 공속 +10%', { blastAspd: 0.10 }),
    t('BL_04', 'BLAST', 'common', '고속 포탄', '탄속 증가', '주포 포탄이 더 빠르게 날아갑니다.', 'Lv당 포탄 속도 +14%', { blastSpd: 0.14 }),
    t('BL_05', 'BLAST', 'common', '파편탄', '파편 비산', '폭발 시 주변에 철갑 파편이 사방으로 튑니다.', 'Lv당 파편 +1발', { blastShrapnel: 1 }),
    t('BL_06', 'BLAST', 'common', '치명 포격', '치명타', '폭발 공격의 치명타 확률이 증가합니다.', 'Lv당 치명타 +4%', { crit: 0.04 }),

    t('BL_07', 'BLAST', 'rare', '분열 자탄', '자탄 분열', '폭발 지점에서 소형 자탄이 분열해 2차 폭발합니다.', 'Lv당 자탄 +1발 (피해 45%)', { blastCluster: 1 }),
    t('BL_08', 'BLAST', 'rare', '충격 스턴', '밀쳐내기', '폭발에 맞은 적을 밀쳐내고 기절시킵니다.', 'Lv당 스턴 +0.2초', { blastStun: 0.2 }),
    t('BL_09', 'BLAST', 'rare', '2연발 포격', '다연발', '주포 사격 시 확률적으로 포탄을 1발 더 쏩니다.', 'Lv당 추가 발사 확률 +18%', { blastMultiChance: 0.18 }),
    t('BL_10', 'BLAST', 'rare', '연쇄 폭발', '처치 폭발', '폭발로 적을 처치하면 2차 연쇄 폭발이 터집니다.', 'Lv당 연쇄 폭발 피해 +25%', { blastChain: 0.25 }),
    t('BL_11', 'BLAST', 'rare', '관통 유탄', '적 관통', '포탄이 적을 뚫고 지나가며 연속 폭발합니다.', 'Lv당 관통 +1회', { blastPierce: 1 }),
    t('BL_12', 'BLAST', 'rare', '화염 장판', '잔열 지대', '폭발 지점에 2.5초간 불타는 장판을 남깁니다.', 'Lv당 장판 피해 +18%', { blastCrater: 0.18 }),

    t('BL_13', 'BLAST', 'epic', '중력 흡인탄', '적 모으기', '폭발 직전 주변 적을 중심으로 끌어당깁니다.', 'Lv당 흡인 반경 +28px', { blastPull: 28 }),
    t('BL_14', 'BLAST', 'epic', '이중 폭발', '2차 여진', '폭발 직후 더 넓은 2차 여진 폭발이 터집니다.', 'Lv당 여진 피해 +20%', { blastAftershock: 0.20 }),
    t('BL_15', 'BLAST', 'epic', '거대 포탄', '보스 특효', '포탄이 커지고 보스에게 추가 피해를 줍니다.', 'Lv당 보스 피해 +14% · 범위 +10%', { bossDmg: 0.14, blastRad: 0.10 }),
    t('BL_16', 'BLAST', 'epic', '지진 충격파', '광역 지진', '4회 사격마다 전차 중심으로 지진파를 방출합니다.', 'Lv당 지진파 피해 +25%', { blastQuake: 0.25 }),
    t('BL_17', 'BLAST', 'epic', '실드 분쇄탄', '실드 특효', '보스 파일런과 실드에 큰 추가 피해를 줍니다.', 'Lv당 실드·파일런 피해 +22%', { shieldDmg: 0.22 }),

    t('BL_18', 'BLAST', 'legendary', '핵폭발 포격', '초광역 핵', '폭발이 거대해지고 강력한 여진 충격파를 일으킵니다.', 'Lv당 폭발 반경 +20% · 화력 +22%', { blastRad: 0.20, blastDmg: 0.22, blastAftershock: 0.22 }),
    t('BL_19', 'BLAST', 'legendary', '블랙홀 포탄', '강력 흡인', '폭발마다 적을 중앙으로 강하게 끌어모아 기절시킵니다.', 'Lv당 흡인 +42px · 스턴 +0.25초', { blastPull: 42, blastStun: 0.25, blastDmg: 0.16 }),
    t('BL_20', 'BLAST', 'legendary', '자탄 폭격비', '다연발 자탄', '다연발 포격과 대량의 분열 자탄이 쏟아집니다.', 'Lv당 자탄 +1.5발 · 추가 발사', { blastMultiChance: 0.25, blastCluster: 1.5, blastDmg: 0.15 }),

    // =========================================================================
    // 2. DEBUFF (디버프) — 20종
    // =========================================================================
    t('DB_01', 'DEBUFF', 'common', '화상탄', '지속 화상', '공격 적중 시 적에게 지속 화상 피해를 줍니다.', 'Lv당 화상 DPS +10', { burnDps: 10 }),
    t('DB_02', 'DEBUFF', 'common', '부식탄', '방어 감소', '부식된 적이 받는 모든 피해가 증가합니다.', 'Lv당 받는 피해 +10%', { acidAmp: 0.10 }),
    t('DB_03', 'DEBUFF', 'common', '냉각탄', '이동 둔화', '맞은 적의 이동 속도를 느리게 만듭니다.', 'Lv당 둔화율 +10%', { slowPct: 0.10 }),
    t('DB_04', 'DEBUFF', 'common', '지속 연장', '시간 증가', '모든 상태이상의 지속 시간이 길어집니다.', 'Lv당 지속시간 +1.0초', { debuffDur: 1.0 }),
    t('DB_05', 'DEBUFF', 'common', '약화 독소', '공격 약화', '디버프에 걸린 적의 공격력이 줄어듭니다.', 'Lv당 적 공격력 -7%', { enemyWeaken: 0.07 }),
    t('DB_06', 'DEBUFF', 'common', '약점 포착', '치명타', '디버프에 걸린 적에게 치명타 확률이 증가합니다.', 'Lv당 치명타 +6%', { debuffCrit: 0.06 }),

    t('DB_07', 'DEBUFF', 'rare', '화상 전염', '불길 확산', '화상 걸린 적이 주변 적에게 불을 옮깁니다.', 'Lv당 전염 범위 +24px', { debuffSpread: 24, burnDps: 6 }),
    t('DB_08', 'DEBUFF', 'rare', '독성 시체폭발', '사망 폭발', '디버프 적 사망 시 주변에 산성 폭발이 터집니다.', 'Lv당 폭발 피해 +30', { corpseBlast: 30 }),
    t('DB_09', 'DEBUFF', 'rare', '연쇄 번개', '3인 감전', '공격 시 주변 적 3명에게 연쇄 번개가 튑니다.', 'Lv당 번개 피해 +18', { chainLightning: 18 }),
    t('DB_10', 'DEBUFF', 'rare', '완전 빙결', '적 동결', '둔화 적을 확률적으로 얼려 움직이지 못하게 합니다.', 'Lv당 빙결 +0.35초', { freezeDur: 0.35 }),
    t('DB_11', 'DEBUFF', 'rare', '독가스 오라', '주변 장판', '전차 주변에 상시 독가스 오라를 전개합니다.', 'Lv당 오라 반경 +22px · DPS +8', { toxicAura: 22, burnDps: 8 }),
    t('DB_12', 'DEBUFF', 'rare', '고속 용해', '빈사 증폭', 'HP 35% 이하 적에게 도트 피해가 급증합니다.', 'Lv당 도트 피해 +30%', { dotExecute: 0.30 }),

    t('DB_13', 'DEBUFF', 'epic', '원소 폭발', '복합 폭발', '화상과 부식이 동시에 걸리면 원소 폭발이 터집니다.', 'Lv당 폭발 피해 +40', { elemCollapse: 40 }),
    t('DB_14', 'DEBUFF', 'epic', '부식 흡혈', '처치 회복', '디버프 걸린 적을 처치할 때마다 HP를 회복합니다.', 'Lv당 처치 회복 +2 HP', { debuffHeal: 2 }),
    t('DB_15', 'DEBUFF', 'epic', '산성 화염지대', '처치 장판', '적 사망 위치에 3초간 화염+부식 장판을 남깁니다.', 'Lv당 장판 반경 +14px', { acidPool: 14 }),
    t('DB_16', 'DEBUFF', 'epic', '보스 취약', '보스 특효', '보스에게 걸린 디버프 수당 피해가 증가합니다.', 'Lv당 디버프당 피해 +8%', { bossDebuffAmp: 0.08 }),
    t('DB_17', 'DEBUFF', 'epic', '빙결 파쇄', '치명 파쇄', '둔화·빙결 적에게 치명타 시 파쇄 폭발이 터집니다.', 'Lv당 파쇄 피해 +35', { shatterDmg: 35 }),

    t('DB_18', 'DEBUFF', 'legendary', '원소 붕괴로', '3중 디버프', '화상·부식·둔화를 동시 부여하고 연쇄 원소 폭발을 일으킵니다.', 'Lv당 붕괴 +55 · 전염 +30px', { elemCollapse: 55, debuffSpread: 30, burnDps: 14, acidAmp: 0.10 }),
    t('DB_19', 'DEBUFF', 'legendary', '나노 침식장', '광역 흡혈', '전차 주변 넓은 침식장을 전개해 적을 녹이고 회복합니다.', 'Lv당 반경 +36px · 회복 +2.5', { toxicAura: 36, debuffHeal: 2.5, acidAmp: 0.12 }),
    t('DB_20', 'DEBUFF', 'legendary', '빙결 뇌전폭풍', '동결+번개', '적을 얼리고 연쇄 번개와 파쇄 폭발을 퍼붓습니다.', 'Lv당 번개 +35 · 빙결 +0.5초', { chainLightning: 35, freezeDur: 0.5, shatterDmg: 40 }),

    // =========================================================================
    // 3. MG (보조무기 / 개틀링) — 20종
    // =========================================================================
    t('MG_01', 'MG', 'common', '빠른 연사', '공속 증가', '기관총·개틀링의 연사 속도가 빨라집니다.', 'Lv당 MG 연사 +14%', { mgAspd: 0.14 }),
    t('MG_02', 'MG', 'common', '강화 총알', '피해 증가', '기관총 탄환의 기본 피해량이 증가합니다.', 'Lv당 MG 피해 +14%', { mgDmg: 0.14 }),
    t('MG_03', 'MG', 'common', '정밀 사격', '치명·탄속', '치명타 확률과 탄환 속도가 함께 오릅니다.', 'Lv당 치명타 +4% · 탄속 +12%', { crit: 0.04, mgSpd: 0.12 }),
    t('MG_04', 'MG', 'common', '긴 사거리', '사거리', '기관총의 사거리가 길어집니다.', 'Lv당 사거리 +60px', { mgRange: 60 }),
    t('MG_05', 'MG', 'common', '연속 가속', '추가 공속', '지속 사격 시 연사 속도가 더 빨라집니다.', 'Lv당 연사 +8%', { mgAspd: 0.08 }),
    t('MG_06', 'MG', 'common', '제압 사격', '적중 둔화', '총알에 맞은 적이 느려집니다.', 'Lv당 둔화 +6%', { slowPct: 0.06 }),

    t('MG_07', 'MG', 'rare', '도탄 사격', '탄환 튕김', '총알이 적에게 맞은 뒤 주변 적으로 튕깁니다.', 'Lv당 도탄 +1회', { mgRicochet: 1 }),
    t('MG_08', 'MG', 'rare', '관통 탄환', '적 관통', '총알이 적을 직선으로 뚫고 지나갑니다.', 'Lv당 관통 +1회', { mgPierce: 1 }),
    t('MG_09', 'MG', 'rare', '멀티 배럴', '동시 발사', '한 번에 여러 발의 총알을 부채꼴로 쏩니다.', 'Lv당 추가 탄환 +0.6발', { mgExtra: 0.6 }),
    t('MG_10', 'MG', 'rare', '5타 폭발탄', '주기 폭발', '매 5번째 총알이 적중 시 폭발합니다.', 'Lv당 폭발 반경 +14px', { mgExpEvery: 5, blastRad: 0.06 }),
    t('MG_11', 'MG', 'rare', '유도 탄환', '자동 추적', '총알이 가까운 적을 향해 휘어지며 추적합니다.', 'Lv당 유도력 +1.8', { mgHoming: 1.8 }),
    t('MG_12', 'MG', 'rare', '화염 기관총', '화상 부여', '기관총 총알이 적에게 화상을 입힙니다.', 'Lv당 화상 DPS +7', { burnDps: 7 }),

    t('MG_13', 'MG', 'epic', '후방 기관총', '후방 사격', '정면과 동시에 뒤쪽 적에게도 총알을 쏩니다.', 'Lv당 후방 탄환 +1발', { mgRear: 1 }),
    t('MG_14', 'MG', 'epic', '치명 분열탄', '탄환 분열', '치명타 적중 시 총알이 2갈래로 갈라집니다.', 'Lv당 분열 피해 +20% · 치명 +4%', { mgSplit: 0.20, crit: 0.04 }),
    t('MG_15', 'MG', 'epic', '폭주 연사', '초고속 관통', '연사 속도가 크게 오르고 관통 횟수가 늘어납니다.', 'Lv당 연사 +18% · 관통 +1', { mgAspd: 0.18, mgPierce: 1 }),
    t('MG_16', 'MG', 'epic', '번개 기관총', '감전 사격', '총알 적중 시 주변 적에게 번개가 튑니다.', 'Lv당 번개 피해 +14', { chainLightning: 14 }),
    t('MG_17', 'MG', 'epic', '보스 집중사격', '보스 특효', '보스에게 입히는 기관총 피해가 크게 증가합니다.', 'Lv당 보스 피해 +16% · MG +10%', { bossDmg: 0.16, mgDmg: 0.10 }),

    t('MG_18', 'MG', 'legendary', '4총열 개틀링', '탄막 폭풍', '다발 탄환과 초고속 관통 연사로 전방을 쓸어버립니다.', 'Lv당 탄환 +1 · 연사 +20% · 관통 +1', { mgExtra: 1, mgAspd: 0.20, mgPierce: 1 }),
    t('MG_19', 'MG', 'legendary', '유도 플라즈마총', '유도+폭발', '강력한 유도 총알이 3발마다 플라즈마 폭발을 일으킵니다.', 'Lv당 유도 +3.0 · 3타 폭발 · 피해 +20%', { mgHoming: 3.0, mgExpEvery: 3, mgDmg: 0.20 }),
    t('MG_20', 'MG', 'legendary', '무한 도탄총', '연쇄 도탄', '총알이 여러 번 튕기며 튕길 때마다 더 강해집니다.', 'Lv당 도탄 +2회 · 피해 +18%', { mgRicochet: 2, mgDmg: 0.18, crit: 0.06 }),

    // =========================================================================
    // 4. MELEE (근접 공격 / 포신대검) — 20종
    // =========================================================================
    t('ML_01', 'MELEE', 'common', '긴 칼날', '칼날 1.75배', '포신 대검의 칼날 길이와 베기 범위가 길어집니다.', 'Lv당 칼날 길이 +15%', { meleeReach: 0.15 }),
    t('ML_02', 'MELEE', 'common', '강한 베기', '피해 증가', '근접 참격의 기본 피해량이 증가합니다.', 'Lv당 근접 피해 +15%', { meleeDmg: 0.15 }),
    t('ML_03', 'MELEE', 'common', '빠른 베기', '공속 증가', '근접 참격 휘두르기 속도가 빨라집니다.', 'Lv당 근접 공속 +12%', { meleeAspd: 0.12 }),
    t('ML_04', 'MELEE', 'common', '출혈 톱날', '지속 출혈', '베인 적에게 지속 출혈·화상 피해를 줍니다.', 'Lv당 지속 피해 +10', { burnDps: 10 }),
    t('ML_05', 'MELEE', 'common', '검신 방어', '피해 감소', '전차가 받는 모든 피해가 줄어듭니다.', 'Lv당 피해 경감 +4%', { dmgReduce: 0.04 }),
    t('ML_06', 'MELEE', 'common', '치명 참격', '치명타', '근접 공격의 치명타 확률이 오릅니다.', 'Lv당 치명타 +5%', { crit: 0.05 }),

    t('ML_07', 'MELEE', 'rare', '2연속 베기', '2연참', '휘두른 직후 반대 방향으로 한 번 더 벱니다.', 'Lv당 2타 피해 +20%', { meleeDouble: 0.20 }),
    t('ML_08', 'MELEE', 'rare', '탄환 반사', '패링 반사', '적 탄환을 베어 없애고 1.8배 위력으로 되돌립니다.', 'Lv당 반사 피해 +25%', { meleeReflect: 0.25 }),
    t('ML_09', 'MELEE', 'rare', '흡혈 칼날', '체력 회복', '참격으로 적을 처치하거나 치명타 시 HP를 회복합니다.', 'Lv당 회복 +2.5 HP', { meleeLifesteal: 2.5 }),
    t('ML_10', 'MELEE', 'rare', '검기 발사', '원거리 검기', '휘두를 때마다 전방으로 관통하는 검기를 날립니다.', 'Lv당 검기 피해 +20%', { meleeWave: 0.20 }),
    t('ML_11', 'MELEE', 'rare', '방어 파괴 베기', '부식 부여', '베인 적은 부식되어 받는 피해가 증가합니다.', 'Lv당 받는 피해 +10%', { acidAmp: 0.10 }),
    t('ML_12', 'MELEE', 'rare', '처형 베기', '빈사 처형', 'HP 40% 이하 적에게 훨씬 큰 피해를 줍니다.', 'Lv당 처형 피해 +25%', { meleeExecute: 0.25 }),

    t('ML_13', 'MELEE', 'epic', '거대 대검', '칼날 2배+', '칼날이 압도적으로 거대해져 넓은 범위를 쓸어버립니다.', 'Lv당 칼날 길이 +22% · 피해 +12%', { meleeReach: 0.22, meleeDmg: 0.12 }),
    t('ML_14', 'MELEE', 'epic', '360° 회전참', '전방위 베기', '주변 360도 전방위 회전 참격을 일으킵니다.', 'Lv당 회전참 +22% · 길이 +10%', { meleeSpin: 0.22, meleeReach: 0.10 }),
    t('ML_15', 'MELEE', 'epic', '폭발 베기', '적중 폭발', '칼날이 적에게 닿을 때마다 영거리 폭발이 터집니다.', 'Lv당 폭발 피해 +24%', { meleeExplode: 0.24 }),
    t('ML_16', 'MELEE', 'epic', '초고속 발도', '고속·다중검기', '공속이 크게 빨라지고 검기가 여러 갈래로 나갑니다.', 'Lv당 공속 +18% · 검기 강화', { meleeAspd: 0.18, meleeWave: 0.25 }),
    t('ML_17', 'MELEE', 'epic', '광전사 칼날', '체력+화력', '최대 체력과 근접 피해량이 동시에 크게 오릅니다.', 'Lv당 최대 HP +18 · 피해 +16%', { maxHp: 18, meleeDmg: 0.16 }),

    t('ML_18', 'MELEE', 'legendary', '엑스칼리버', '초거대 광선검', '극한으로 긴 칼날, 대형 관통 검기, 탄환 반사를 모두 발동합니다.', 'Lv당 길이 +26% · 검기 +30% · 반사', { meleeReach: 0.26, meleeWave: 0.30, meleeReflect: 0.35 }),
    t('ML_19', 'MELEE', 'legendary', '차원 2연참', '360° 연참', '초고속 360도 2연속 참격으로 주변 적을 갈아버립니다.', 'Lv당 2연참 +30% · 회전참 +28%', { meleeDouble: 0.30, meleeSpin: 0.28, meleeAspd: 0.15 }),
    t('ML_20', 'MELEE', 'legendary', '블러드 대검', '흡혈·처형', '강력한 흡혈과 처형 피해로 난전에서도 죽지 않습니다.', 'Lv당 흡혈 +4 · 처형 +35% · 피해 +20%', { meleeLifesteal: 4, meleeExecute: 0.35, meleeDmg: 0.20 }),

    // =========================================================================
    // 5. MOBILITY (기동 / 부스터·충각) — 20종
    // =========================================================================
    t('MB_01', 'MOBILITY', 'common', '이동 속도', '이속 증가', '전차의 기본 이동 속도가 빨라집니다.', 'Lv당 이동속도 +16', { spd: 16 }),
    t('MB_02', 'MOBILITY', 'common', '빠른 부스터', '쿨타임 감소', 'Space 부스터 재충전 시간이 짧아집니다.', 'Lv당 부스터 쿨 -10%', { dashCd: 0.10 }),
    t('MB_03', 'MOBILITY', 'common', '강화 충각', '충돌 피해', '적과 부딪힐 때 입히는 충각 피해가 증가합니다.', 'Lv당 충각 피해 +24%', { ramDmg: 0.24 }),
    t('MB_04', 'MOBILITY', 'common', '기동 회피', '피해 감소', '전차가 받는 피해가 경감됩니다.', 'Lv당 피해 경감 +4%', { dmgReduce: 0.04 }),
    t('MB_05', 'MOBILITY', 'common', '넓은 자석', '회수 반경', '경험치와 고철을 끌어오는 범위가 넓어집니다.', 'Lv당 자석 반경 +32px', { magRad: 32 }),
    t('MB_06', 'MOBILITY', 'common', '긴 대시', '무적 연장', '부스터 돌진과 무적 지속 시간이 길어집니다.', 'Lv당 대시 지속 +0.06초', { dashDur: 0.06 }),

    t('MB_07', 'MOBILITY', 'rare', '화염 궤적', '불길 장판', '이동하는 뒤에 불타는 화염 장판을 남깁니다.', 'Lv당 화염 피해 +20', { trailFire: 20 }),
    t('MB_08', 'MOBILITY', 'rare', '주행 지뢰', '지뢰 매설', '이동 경로에 자동으로 폭발 지뢰를 설치합니다.', 'Lv당 지뢰 피해 +28', { trailMine: 28 }),
    t('MB_09', 'MOBILITY', 'rare', '대시 충격파', '돌진 폭발', '부스터 사용 시 주변에 광역 폭발을 일으킵니다.', 'Lv당 충격파 피해 +35', { dashShock: 35 }),
    t('MB_10', 'MOBILITY', 'rare', '기동 연사', '전체 공속', '모든 무기의 공격 속도가 함께 빨라집니다.', 'Lv당 전체 공속 +9%', { allAspd: 0.09 }),
    t('MB_11', 'MOBILITY', 'rare', '대시 회복', '돌진 수리', '부스터를 쓸 때마다 전차 HP를 회복합니다.', 'Lv당 대시 회복 +5 HP', { dashHeal: 5 }),
    t('MB_12', 'MOBILITY', 'rare', '돌파 넉백', '충돌 스턴', '적과 충돌 시 더 강하게 밀쳐내고 기절시킵니다.', 'Lv당 충각 +30% · 스턴', { ramDmg: 0.30, blastStun: 0.15 }),

    t('MB_13', 'MOBILITY', 'epic', '부스터 +1회', '스택 증가', '부스터 최대 충전 횟수가 늘어나 연속 회피합니다.', '부스터 스택 증가 · 쿨 -8%', { extraDash: 0.4, dashCd: 0.08 }),
    t('MB_14', 'MOBILITY', 'epic', '대시 회전베기', '돌진 참격', '부스터 발동 시 주변에 360도 참격을 휘두릅니다.', 'Lv당 대시 참격 +25%', { dashSlash: 0.25 }),
    t('MB_15', 'MOBILITY', 'epic', '질주 번개', '주행 감전', '이동하면서 주변 적에게 고압 번개를 내리칩니다.', 'Lv당 번개 +26 · 이속 +10', { chainLightning: 26, spd: 10 }),
    t('MB_16', 'MOBILITY', 'epic', '대시 탄막', '8방향 유도탄', '부스터 사용 시 사방으로 유도 탄환을 발사합니다.', 'Lv당 탄환 +2발', { dashVolley: 2 }),
    t('MB_17', 'MOBILITY', 'epic', '약탈 가속', '이속+자석', '이동 속도와 아이템 회수 범위가 크게 늘어납니다.', 'Lv당 이속 +18 · 자석 +35px', { spd: 18, magRad: 35 }),

    t('MB_18', 'MOBILITY', 'legendary', '트윈 제트엔진', '화염 돌진', '다중 부스터 + 초고속 주행 + 화염 궤적 + 충격파를 발동합니다.', 'Lv당 이속 +22 · 화염 +30 · 충격파 +45', { extraDash: 0.5, spd: 22, trailFire: 30, dashShock: 45 }),
    t('MB_19', 'MOBILITY', 'legendary', '워프 부스터', '초고속 탄막', '짧은 쿨타임의 부스터로 8방향 유도탄과 회복을 반복합니다.', 'Lv당 쿨 -12% · 탄막 +2 · 회복 +8', { dashCd: 0.12, dashVolley: 2, dashHeal: 8, spd: 18 }),
    t('MB_20', 'MOBILITY', 'legendary', '파괴 충각', '지뢰 돌파', '강력한 충돌 화력과 지뢰 살포로 적진을 뚫고 지나갑니다.', 'Lv당 충각 +50% · 지뢰 +40 · HP +25', { ramDmg: 0.50, trailMine: 40, maxHp: 25 }),

    // =========================================================================
    // 6. SUMMON (소환 / 전술 드론) — 20종
    // =========================================================================
    t('SM_01', 'SUMMON', 'common', '드론 추가', '드론 +1기', '전차 주변을 호위하며 자동 사격하는 드론이 늘어납니다.', 'Lv당 드론 +1기', { extraDrones: 1 }),
    t('SM_02', 'SUMMON', 'common', '드론 화력', '피해 증가', '모든 소환 드론의 공격력이 증가합니다.', 'Lv당 드론 피해 +18%', { droneDmg: 0.18 }),
    t('SM_03', 'SUMMON', 'common', '드론 연사', '공속 증가', '소환 드론이 더 빠르게 사격합니다.', 'Lv당 드론 공속 +14%', { droneAspd: 0.14 }),
    t('SM_04', 'SUMMON', 'common', '빠른 궤도', '회전 가속', '드론의 선회 속도와 반경이 넓어집니다.', 'Lv당 궤도 가속 +15%', { droneOrbit: 0.15 }),
    t('SM_05', 'SUMMON', 'common', '수리 드론', '지속 회복', '3초마다 드론이 전차 체력을 수리합니다.', 'Lv당 3초당 회복 +4 HP', { droneHeal: 4 }),
    t('SM_06', 'SUMMON', 'common', '회수 드론', '자석 확대', '드론들이 경험치와 고철을 더 멀리서 끌어옵니다.', 'Lv당 자석 반경 +30px', { magRad: 30 }),

    t('SM_07', 'SUMMON', 'rare', '미사일 드론', '폭발 사격', '드론의 사격이 적중 시 폭발 피해를 입힙니다.', 'Lv당 폭발 반경 +16px', { droneBlast: 16 }),
    t('SM_08', 'SUMMON', 'rare', '방어 드론', '피해 흡수', '드론들이 전차 대신 피해의 일부를 흡수합니다.', 'Lv당 피해 경감 +6%', { dmgReduce: 0.06 }),
    t('SM_09', 'SUMMON', 'rare', '독성 드론', '화상·부식', '드론 사격에 맞은 적이 화상과 부식에 걸립니다.', 'Lv당 부식 +8% · 화상 +6', { acidAmp: 0.08, burnDps: 6 }),
    t('SM_10', 'SUMMON', 'rare', '도탄 드론', '탄환 튕김', '드론 탄환이 적 사이를 튕기며 타격합니다.', 'Lv당 도탄 +1회', { droneRicochet: 1 }),
    t('SM_11', 'SUMMON', 'rare', '폭격 유도 드론', '지원 쿨감', '드론이 쏠 때마다 지원 폭격 대기시간이 줄어듭니다.', 'Lv당 사격당 쿨 -0.06초', { droneSupCd: 0.06 }),
    t('SM_12', 'SUMMON', 'rare', '자폭 드론', '유도 자폭', '주기적으로 적에게 돌진해 자폭하는 드론을 보냅니다.', 'Lv당 자폭 피해 +45', { kamikazeDmg: 45 }),

    t('SM_13', 'SUMMON', 'epic', '2연발 건십', '드론 2연발', '드론이 한 번에 2발씩 강화 탄환을 발사합니다.', 'Lv당 드론 피해 +24% · 2연발', { droneDmg: 0.24, droneDouble: 1 }),
    t('SM_14', 'SUMMON', 'epic', '번개 드론', '연쇄 감전', '드론이 주변 적에게 연쇄 번개를 방출합니다.', 'Lv당 번개 +22 · 드론 +12%', { chainLightning: 22, droneDmg: 0.12 }),
    t('SM_15', 'SUMMON', 'epic', '강습 가속 오라', '본체 가속', '드론 편대가 본체의 공속과 이동속도를 높여줍니다.', 'Lv당 전체 공속 +8% · 이속 +10', { allAspd: 0.08, spd: 10 }),
    t('SM_16', 'SUMMON', 'epic', '보스 사냥 드론', '보스 특효', '보스에게 입히는 피해가 늘고 드론이 추가됩니다.', 'Lv당 보스 피해 +18% · 드론 증원', { bossDmg: 0.18, extraDrones: 0.5 }),
    t('SM_17', 'SUMMON', 'epic', '재생 편대', '체력+수리', '최대 체력과 드론 수리량이 함께 크게 오릅니다.', 'Lv당 최대 HP +20 · 수리 +6', { maxHp: 20, droneHeal: 6 }),

    t('SM_18', 'SUMMON', 'legendary', '드론 사령부', '정예 군단', '대량의 2연발 드론과 피해 흡수 방어막을 전개합니다.', 'Lv당 드론 +1기 · 피해 +25% · 경감 +6%', { extraDrones: 1, droneDmg: 0.25, droneDouble: 1, dmgReduce: 0.06 }),
    t('SM_19', 'SUMMON', 'legendary', '자폭 스웜 군단', '미사일·자폭', '폭발 미사일과 유도 자폭 드론을 쉴 새 없이 퍼붓습니다.', 'Lv당 자폭 +65 · 폭발 +22 · 공속 +18%', { kamikazeDmg: 65, droneBlast: 22, droneAspd: 0.18 }),
    t('SM_20', 'SUMMON', 'legendary', '수호 드론 편대', '수리·보스딜', '강력한 지속 수리와 보스 집중 화력을 제공합니다.', 'Lv당 수리 +10 · 보스 +22% · HP +22', { droneHeal: 10, bossDmg: 0.22, extraDrones: 0.6, maxHp: 22 }),

    // =========================================================================
    // 7. SUPPORT (지원 / 폭격·궤도 레이저) — 20종
    // =========================================================================
    t('SP_01', 'SUPPORT', 'common', '폭격 화력', '피해 증가', '지원 폭격과 궤도 레이저 피해량이 오릅니다.', 'Lv당 지원 피해 +18%', { supDmg: 0.18 }),
    t('SP_02', 'SUPPORT', 'common', '빠른 지원', '쿨타임 감소', '지원 폭격 호출 대기시간이 짧아집니다.', 'Lv당 지원 쿨 -10%', { supCd: 0.10 }),
    t('SP_03', 'SUPPORT', 'common', '넓은 폭격', '범위 확장', '지원 폭격의 타격 범위가 넓어집니다.', 'Lv당 폭격 반경 +16%', { supRad: 0.16 }),
    t('SP_04', 'SUPPORT', 'common', '고철 보급', '자원 획득', '지원 폭격마다 고철을 추가로 보급받습니다.', 'Lv당 고철 +3', { supScrap: 3 }),
    t('SP_05', 'SUPPORT', 'common', '보스 표식', '보스 약화', '폭격 맞은 보스가 받는 모든 피해가 증가합니다.', 'Lv당 표식 피해 +10%', { supMark: 0.10 }),
    t('SP_06', 'SUPPORT', 'common', '의무 보급', '체력 회복', '지원 폭격이 떨어질 때마다 HP를 회복합니다.', 'Lv당 호출당 회복 +4 HP', { supHeal: 4 }),

    t('SP_07', 'SUPPORT', 'rare', '연속 폭격', '다중 투하', '한 번 호출할 때 폭격이 여러 번 연달아 떨어집니다.', 'Lv당 추가 폭격 +0.5회', { supStrikes: 0.5 }),
    t('SP_08', 'SUPPORT', 'rare', 'EMP 폭격', '광역 스턴', '폭격 범위 내 모든 적을 감전시켜 기절시킵니다.', 'Lv당 스턴 +0.45초', { supStun: 0.45 }),
    t('SP_09', 'SUPPORT', 'rare', '화염 폭격', '불바다', '폭격 지점에 넓은 화염 장판을 남깁니다.', 'Lv당 화상 +12 · 범위 +8%', { burnDps: 12, supRad: 0.08 }),
    t('SP_10', 'SUPPORT', 'rare', '공속 버프', '전체 공속', '본체 모든 무기의 연사 속도가 상승합니다.', 'Lv당 전체 공속 +10%', { allAspd: 0.10 }),
    t('SP_11', 'SUPPORT', 'rare', '보스 저격빔', '보스 우선', '보스를 최우선 조준해 강력한 피해를 입힙니다.', 'Lv당 보스 피해 +16% · 치명 +4%', { bossDmg: 0.16, crit: 0.04 }),
    t('SP_12', 'SUPPORT', 'rare', '중력 폭격', '적 모으기', '폭격 지점으로 주변 적을 강하게 끌어모읍니다.', 'Lv당 흡인 반경 +34px', { blastPull: 34 }),

    t('SP_13', 'SUPPORT', 'epic', '궤도 레이저', '수직 극딜빔', '폭격이 강력한 수직 궤도 레이저로 진화합니다.', 'Lv당 지원 피해 +28% · 범위 +14%', { supDmg: 0.28, supRad: 0.14 }),
    t('SP_14', 'SUPPORT', 'epic', '융단 폭격', '다발 폭격', '전장 곳곳에 연속 폭격을 빠르게 퍼붓습니다.', 'Lv당 추가 폭격 +0.8회 · 쿨 -8%', { supStrikes: 0.8, supCd: 0.08 }),
    t('SP_15', 'SUPPORT', 'epic', '실드 해킹파', '실드 특효', '보스 파일런과 실드에 치명적인 피해를 줍니다.', 'Lv당 실드·파일런 피해 +28%', { shieldDmg: 0.28 }),
    t('SP_16', 'SUPPORT', 'epic', '긴급 보급선', '회복+고철', '호출마다 체력을 크게 회복하고 고철을 얻습니다.', 'Lv당 회복 +8 HP · 고철 +5', { supHeal: 8, supScrap: 5 }),
    t('SP_17', 'SUPPORT', 'epic', '화력 증폭기', '전체 화력', '본체와 소환수의 모든 공격력이 영구 증가합니다.', 'Lv당 전체 화력 +12%', { allDmg: 0.12 }),

    t('SP_18', 'SUPPORT', 'legendary', '위성 포격망', '다연발 빔', '다연발 궤도 레이저를 퍼붓고 보스 표식을 각인합니다.', 'Lv당 폭격 +1 · 피해 +30% · 표식 +15%', { supStrikes: 1, supDmg: 0.30, supMark: 0.15 }),
    t('SP_19', 'SUPPORT', 'legendary', '심판의 레이저', '초대형 빔', '전장을 태우는 초대형 수직 레이저와 EMP 마비를 일으킵니다.', 'Lv당 피해 +35% · 범위 +25% · 스턴 +0.6초', { supDmg: 0.35, supRad: 0.25, supStun: 0.6 }),
    t('SP_20', 'SUPPORT', 'legendary', '완벽 보급망', '올라운드 버프', '전체 화력·공속 버프와 대량 회복·고철을 동시 제공합니다.', 'Lv당 화력 +15% · 공속 +10% · 회복 +10', { allDmg: 0.15, allAspd: 0.10, supHeal: 10, supScrap: 6 })
  ];

  // ===========================================================================
  // 12 Mythic Fusion Traits (Requires BOTH Legendary Traits at Lv.5!)
  // ===========================================================================
  const FUSIONS = [
    {
      id: 'FUS_01', name: '핵폭발 대검', routes: ['BLAST', 'MELEE'],
      req: ['BL_18', 'ML_18'], icon: 'MELEE',
      desc: '초거대 광선검(2.4배) 참격마다 핵폭발 충격파 + 3갈래 관통 검기가 터집니다.',
      fx: { meleeReach: 0.85, meleeExplode: 1.2, meleeWave: 1.0, blastRad: 0.45, allDmg: 0.30 }
    },
    {
      id: 'FUS_02', name: '블랙홀 원소폭발', routes: ['BLAST', 'DEBUFF'],
      req: ['BL_19', 'DB_18'], icon: 'BLAST',
      desc: '블랙홀로 적을 모은 뒤 화상·부식·둔화 원소 폭발을 연쇄 기폭합니다.',
      fx: { blastPull: 110, elemCollapse: 180, debuffSpread: 80, blastDmg: 0.45 }
    },
    {
      id: 'FUS_03', name: '빙결 번개 개틀링', routes: ['MG', 'DEBUFF'],
      req: ['MG_19', 'DB_20'], icon: 'MG',
      desc: '유도 플라즈마 총알이 적을 얼리고 연쇄 번개 폭풍을 퍼붓습니다.',
      fx: { mgExtra: 2, mgHoming: 4.5, chainLightning: 90, freezeDur: 1.2, mgAspd: 0.35 }
    },
    {
      id: 'FUS_04', name: '광속 2연참', routes: ['MOBILITY', 'MELEE'],
      req: ['MB_18', 'ML_19'], icon: 'MOBILITY',
      desc: '부스터 돌진과 상시 360도 초고속 2연참이 합쳐져 전장을 휩씁니다.',
      fx: { extraDash: 2, spd: 65, dashSlash: 1.2, meleeDouble: 0.8, meleeAspd: 0.35 }
    },
    {
      id: 'FUS_05', name: '워프 드론 군단', routes: ['MOBILITY', 'SUMMON'],
      req: ['MB_19', 'SM_18'], icon: 'SUMMON',
      desc: '워프 기동과 정예 드론 군단이 동기화되어 본체·드론 탄막이 폭주합니다.',
      fx: { extraDrones: 4, droneDouble: 1, allAspd: 0.30, dashVolley: 6, spd: 50 }
    },
    {
      id: 'FUS_06', name: '궤도 스웜 폭격', routes: ['SUMMON', 'SUPPORT'],
      req: ['SM_19', 'SP_18'], icon: 'SUPPORT',
      desc: '드론 스웜 사격마다 궤도 레이저가 가속되어 하늘에서 빔이 끊이지 않습니다.',
      fx: { extraDrones: 3, droneSupCd: 0.22, supStrikes: 2, supDmg: 0.8, kamikazeDmg: 140 }
    },
    {
      id: 'FUS_07', name: '심판 자탄 폭격', routes: ['BLAST', 'SUPPORT'],
      req: ['BL_20', 'SP_19'], icon: 'BLAST',
      desc: '분열 자탄비와 초대형 심판 레이저가 합쳐져 전역을 초토화합니다.',
      fx: { blastCluster: 4, supStrikes: 2, supRad: 0.6, supStun: 1.5, allDmg: 0.35 }
    },
    {
      id: 'FUS_08', name: '무한 도탄 돌격', routes: ['MG', 'MOBILITY'],
      req: ['MG_20', 'MB_20'], icon: 'MG',
      desc: '무한 도탄 탄막과 파괴 충각·지뢰 돌파가 결합됩니다.',
      fx: { mgRicochet: 5, mgExtra: 2, ramDmg: 1.5, trailMine: 90, mgDmg: 0.45 }
    },
    {
      id: 'FUS_09', name: '불사 침식 편대', routes: ['DEBUFF', 'SUMMON'],
      req: ['DB_19', 'SM_20'], icon: 'DEBUFF',
      desc: '광역 침식 오라와 대량 흡혈·수리 드론으로 완벽한 불사 편대를 이룹니다.',
      fx: { toxicAura: 110, debuffHeal: 8, droneHeal: 22, maxHp: 90, dmgReduce: 0.18 }
    },
    {
      id: 'FUS_10', name: '천공 궤도 대검', routes: ['MELEE', 'SUPPORT'],
      req: ['ML_20', 'SP_20'], icon: 'MELEE',
      desc: '흡혈 대검 참격마다 하늘에서 수직 궤도 레이저가 동시 낙하합니다.',
      fx: { meleeLifesteal: 10, meleeReach: 0.65, supStrikes: 2, allDmg: 0.35, bossDmg: 0.45 }
    },
    {
      id: 'FUS_11', name: '핵폭발 4총열포', routes: ['MG', 'BLAST'],
      req: ['MG_18', 'BL_18'], icon: 'MG',
      desc: '4총열 개틀링이 2발마다 초대형 고폭탄으로 터지며 화면을 뒤덮습니다.',
      fx: { mgExtra: 2, mgExpEvery: 2, blastRad: 0.5, mgAspd: 0.35, allDmg: 0.25 }
    },
    {
      id: 'FUS_12', name: '성검 드론 편대', routes: ['SUMMON', 'MELEE'],
      req: ['SM_18', 'ML_18'], icon: 'SUMMON',
      desc: '정예 드론 군단과 초거대 광선검이 공명해 근·원거리를 완벽 제압합니다.',
      fx: { extraDrones: 4, meleeReach: 0.65, meleeWave: 0.8, droneDmg: 0.65, dmgReduce: 0.15 }
    }
  ];

  const TRAIT_MAP = {};
  TRAITS.forEach(tr => { TRAIT_MAP[tr.id] = tr; });

  function computeBuildStats(traitLvs = {}, unlockedFusions = new Set()) {
    const b = {
      allDmg: 0, allAspd: 0, crit: 0, bossDmg: 0, shieldDmg: 0, maxHp: 0, spd: 0, magRad: 0, dmgReduce: 0,
      blastRad: 0, blastDmg: 0, blastAspd: 0, blastSpd: 0, blastShrapnel: 0, blastCluster: 0,
      blastStun: 0, blastMultiChance: 0, blastChain: 0, blastPierce: 0, blastCrater: 0,
      blastPull: 0, blastAftershock: 0, blastQuake: 0,
      burnDps: 0, acidAmp: 0, slowPct: 0, debuffDur: 0, enemyWeaken: 0, debuffCrit: 0,
      debuffSpread: 0, corpseBlast: 0, chainLightning: 0, freezeDur: 0, toxicAura: 0,
      dotExecute: 0, elemCollapse: 0, debuffHeal: 0, acidPool: 0, bossDebuffAmp: 0, shatterDmg: 0,
      mgAspd: 0, mgDmg: 0, mgSpd: 0, mgRange: 0, mgRicochet: 0, mgPierce: 0, mgExtra: 0,
      mgExpEvery: 0, mgHoming: 0, mgRear: 0, mgSplit: 0,
      meleeReach: 0, meleeDmg: 0, meleeAspd: 0, meleeDouble: 0, meleeReflect: 0,
      meleeLifesteal: 0, meleeWave: 0, meleeExecute: 0, meleeSpin: 0, meleeExplode: 0,
      dashCd: 0, ramDmg: 0, dashDur: 0, trailFire: 0, trailMine: 0, dashShock: 0,
      dashHeal: 0, extraDash: 0, dashSlash: 0, dashVolley: 0,
      extraDrones: 0, droneDmg: 0, droneAspd: 0, droneOrbit: 0, droneHeal: 0,
      droneBlast: 0, droneRicochet: 0, droneSupCd: 0, kamikazeDmg: 0, droneDouble: 0,
      supDmg: 0, supCd: 0, supRad: 0, supScrap: 0, supMark: 0, supHeal: 0, supStrikes: 0, supStun: 0,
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
