(() => {
  'use strict';
  if (window.__SGR_STANDALONE_LOADED__) return;
  window.__SGR_STANDALONE_LOADED__ = true;

  // ===========================================================================
  // Steel Gear Rogue v2.0
  // - Truly Infinite 3D Open Field (-∞..+∞) with Broad Mountain Ranges, Mesas,
  //   Canyons, Flowing Rivers & Infinite Bridges
  // - Equal-Tier 12 Attack ↔ 12 Support 1:1 Exclusive EVO Fusion System
  // - Survivor.io-Style 6-Slot Equipment System (Lowered High-Grade Odds)
  // - Continuous Time-Based Difficulty Scaling (No Mid-Run Workshop)
  // - Mid-Boss 3-Roll / Elite-Boss 5-Roll Multi-Upgrade & EVO Lucky Chest
  // ===========================================================================

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const glCanvas = document.getElementById('gl3d');
  const W = canvas.width;
  const H = canvas.height;
  const overlay = document.getElementById('overlay');
  const panel = document.getElementById('panel');
  const toastEl = document.getElementById('toast');
  const hitVignetteEl = document.getElementById('sgrHitVignette');

  const $ = id => document.getElementById(id);
  const UI = window.SGR_UI || {
    EQ_GRADES: [
      { id: 'common', idx: 0, label: '일반', color: '#94a3b8', bg: 'rgba(148,163,184,0.16)', border: '#64748b', mult: 1.0 },
      { id: 'good', idx: 1, label: '고급', color: '#4ade80', bg: 'rgba(74,222,128,0.16)', border: '#16a34a', mult: 1.35 },
      { id: 'rare', idx: 2, label: '희귀', color: '#38bdf8', bg: 'rgba(56,189,248,0.18)', border: '#0284c7', mult: 1.75 },
      { id: 'epic', idx: 3, label: '에픽', color: '#c084fc', bg: 'rgba(192,132,252,0.18)', border: '#9333ea', mult: 2.3 },
      { id: 'legendary', idx: 4, label: '전설', color: '#fbbf24', bg: 'rgba(251,191,36,0.22)', border: '#d97706', mult: 3.0 }
    ],
    iconHtml: () => '',
    starsHtml: lv => `Lv.${lv}`,
    traitBadgeHtml: k => k,
    gradeBadgeHtml: g => `G${g}`
  };

  const TERRAIN = window.SGR_TERRAIN || {
    getTerrainHeight: () => 0,
    getEntityHeight: () => 0,
    getTerrainInfo: () => ({ h: 0, slope: 0, zone: 'plain', label: '🌿 평원', onBridge: false, inRiver: false, spdMult: 1, dmgMult: 1 }),
    getNearestRiverInfo: () => ({ dist: 9999, inRiver: false, onBridge: false, riverY: 0 }),
    getSectorLabel: () => '중앙 기점',
    getOpenWorldPoisInRange: () => []
  };

  let glRenderer = null;
  try {
    if (window.SGR3D_HQ && window.SGR3D_HQ.GameRenderer && glCanvas) {
      glRenderer = new window.SGR3D_HQ.GameRenderer(glCanvas, W, H);
    }
  } catch (err) {
    console.warn('3D WebGL init failed, using 2D fallback:', err);
    glRenderer = null;
  }

  // ===========================================================================
  // 1. Audio & Haptic Feedback Engine
  // ===========================================================================
  let sfxEnabled = true;
  let audioCtx = null;
  function ensureAudio() {
    if (!sfxEnabled) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playSfx(type = 'hit') {
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.connect(gain);
      gain.connect(ac.destination);
      if (type === 'hit') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(135, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now); osc.stop(now + 0.16);
      } else if (type === 'evo') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(360, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.28);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.start(now); osc.stop(now + 0.34);
      } else if (type === 'chest') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.setValueAtTime(660, now + 0.08);
        osc.frequency.setValueAtTime(880, now + 0.16);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
        osc.start(now); osc.stop(now + 0.30);
      } else if (type === 'level') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(720, now + 0.18);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now); osc.stop(now + 0.22);
      } else if (type === 'boom') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(95, now);
        osc.frequency.exponentialRampToValueAtTime(28, now + 0.11);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now); osc.stop(now + 0.12);
      }
    } catch (_) {}
  }

  function triggerHitFeedback(dmg) {
    playSfx('hit');
    if (navigator.vibrate) {
      try { navigator.vibrate(dmg >= 25 ? [45, 25, 55] : 32); } catch (_) {}
    }
    if (hitVignetteEl) {
      hitVignetteEl.style.opacity = '1';
      clearTimeout(triggerHitFeedback._t);
      triggerHitFeedback._t = setTimeout(() => { hitVignetteEl.style.opacity = '0'; }, 130);
    }
  }

  let toastTimer = null;
  function showToast(msg, ms = 2400) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.display = 'none'; }, ms);
  }

  // ===========================================================================
  // 2. Game Data: 7 Attributes × 4 Traits (14 Attack ↔ 14 Support 1:1 EVO Pairs)
  // ===========================================================================
  const ATTACK_TRAITS = [
    // 근접 (melee) 2종
    { id: 'blade',       attr: 'melee',    name: '포신 플라즈마검', partner: 'sup_maxhp',   evoName: '엑스칼리버 검기',   evoDesc: '포신 대검을 크게 휘둘러 광역 검기를 날리고 체력을 흡수합니다.', desc: '포신에 장착된 플라즈마 검을 물리적으로 휘둘러 근접 적을 베어냅니다.' },
    { id: 'orbital_saw', attr: 'melee',    name: '회전 톱날 위성',  partner: 'sup_melee',   evoName: '무한 수호자 톱날',  evoDesc: '꺼지지 않는 초고속 톱날 방어막이 접근하는 적을 갈아버립니다.', desc: '전차 주위를 공전하며 적을 밀쳐내는 회전 톱날을 전개합니다.' },
    // 범위 (aoe) 2종
    { id: 'he_cannon',   attr: 'aoe',      name: '고폭 주포',       partner: 'sup_aoe',     evoName: '시즈 저거너트포',   evoDesc: '초대형 집속 고폭탄을 발사해 광역 연쇄 폭발을 일으킵니다.', desc: '전방 적에게 폭발성 고폭 포탄을 발사합니다.' },
    { id: 'missile',     attr: 'aoe',      name: '유도 로켓 포드',  partner: 'sup_blast',   evoName: '샤크마우스 포격',   evoDesc: '초대형 유도 집속 로켓 일제 사격으로 전장을 초토화합니다.', desc: '적을 추적해 폭발하는 유도 로켓을 발사합니다.' },
    // 디버프 (debuff) 2종
    { id: 'lightning',   attr: 'debuff',   name: '테슬라 낙뢰 코일',partner: 'sup_vuln',    evoName: '슈퍼셀 썬더스톰',   evoDesc: '무작위 적들에게 연속 연쇄 번개 폭풍을 내리꽂습니다.', desc: '주변 적의 머리 위로 고압 낙뢰를 내리칩니다.' },
    { id: 'molotov',     attr: 'debuff',   name: '네이팜 소이탄',   partner: 'sup_scrap',   evoName: '연료통 지옥불',     evoDesc: '전차 주변을 푸른 화염 지옥불 고리로 불태웁니다.', desc: '적 밀집 지역에 화염 지대를 생성하는 소이탄을 투척합니다.' },
    // 보조무기 (sub) 2종
    { id: 'gatling',     attr: 'sub',      name: '동축 개틀링',     partner: 'sup_pierce',  evoName: '쿼드 벌컨 폭풍',    evoDesc: '재장전 없는 4연장 고속 벌컨 탄막을 쏟아붓습니다.', desc: '가까운 적을 향해 고속 관통탄을 연사합니다.' },
    { id: 'drill',       attr: 'sub',      name: '관통 레일 드릴',  partner: 'sup_projspd', evoName: '휘파람 화살',       evoDesc: '초고속 유도 레일 화살이 전장을 종횡무진 관통합니다.', desc: '적 대열을 뚫고 반사되는 초고속 관통 드릴을 발사합니다.' },
    // 기동 (mobility) 2종
    { id: 'boomerang',   attr: 'mobility', name: '자이로 부메랑',   partner: 'sup_spd',     evoName: '자기장 다트 폭풍',  evoDesc: '거대한 쌍발 자기장 다트가 회전하며 적을 갈아낸 뒤 복귀합니다.', desc: '적을 관통한 뒤 전차로 돌아오는 회전 부메랑을 투척합니다.' },
    { id: 'shock_dash',  attr: 'mobility', name: '음속 충격파 포드',partner: 'sup_crit',    evoName: '하이퍼 소닉 버스트',evoDesc: '초음속 충격파 파동을 전방위로 연쇄 발사해 적진을 찢어발깁니다.', desc: '기동 방향을 따라 적을 관통하는 고속 음속 충격파를 방출합니다.' },
    // 소환 (summon) 2종
    { id: 'drone',       attr: 'summon',   name: '자율 타격 드론',  partner: 'sup_cd',      evoName: '디스트로이어 편대', evoDesc: '중무장 드론 편대가 유도 미사일과 수리 빔을 동시에 지원합니다.', desc: '전차 주위를 선회하며 적을 자동 요격하는 드론을 전개합니다.' },
    { id: 'turret_pod',  attr: 'summon',   name: '자동 포탑 비콘',  partner: 'sup_dur',     evoName: '이지스 화력 거점',  evoDesc: '중화기 포탑 비콘이 전방위 집중 사격과 지뢰망을 동시에 전개합니다.', desc: '주변 적을 자동 요격하는 전술 포탑 일제 사격과 지뢰를 투하합니다.' },
    // 지원 (support) 2종
    { id: 'forcefield',  attr: 'support',  name: '역장 펄스 생성기',partner: 'sup_armor',   evoName: '압력 중력 역장',    evoDesc: '넓은 중력 역장이 적의 이동을 크게 둔화시키고 지속 피해를 줍니다.', desc: '전차 주변에 지속 피해와 둔화를 주는 방어 역장을 펼칩니다.' },
    { id: 'laser',       attr: 'support',  name: '궤도 위성 레이저',partner: 'sup_regen',   evoName: '아르콘 소멸 광선',  evoDesc: '고출력 위성 광선이 전장을 휩쓸며 모든 표적을 소멸시킵니다.', desc: '하늘에서 고출력 궤도 레이저를 내려꽂아 광역 피해를 입힙니다.' }
  ];

  const SUPPORT_TRAITS = [
    // 근접 (melee) 2종
    { id: 'sup_maxhp',   attr: 'melee',    name: '비상 장갑 격벽',  partner: 'blade',       stat: '최대 체력 +16% / Lv',             desc: '최대 내구도를 늘리고 즉시 일부 체력을 회복합니다.' },
    { id: 'sup_melee',   attr: 'melee',    name: '충격파 증폭기',   partner: 'orbital_saw', stat: '근접 화력 +15% / Lv',             desc: '플라즈마검·회전 톱날 등 근접 공격 피해와 사거리를 강화합니다.' },
    // 범위 (aoe) 2종
    { id: 'sup_aoe',     attr: 'aoe',      name: '고폭 장약',       partner: 'he_cannon',   stat: '공격 범위 +14% / Lv',             desc: '폭발·역장·검기·화염의 공격 범위를 넓힙니다.' },
    { id: 'sup_blast',   attr: 'aoe',      name: '집속 탄두 모듈',  partner: 'missile',     stat: '폭발·광역 피해 +12% / Lv',        desc: '고폭탄·미사일·레이저 등 광역 폭발 위력을 증폭합니다.' },
    // 디버프 (debuff) 2종
    { id: 'sup_vuln',    attr: 'debuff',   name: '부식성 탄약 코팅',partner: 'lightning',   stat: '취약 피해 +10% · 지속 +15% / Lv', desc: '적에게 입히는 취약 피해와 디버프 지속시간을 늘립니다.' },
    { id: 'sup_scrap',   attr: 'debuff',   name: '고철 회수 레이더',partner: 'molotov',     stat: '고철·샘플 +14% / Lv',             desc: '전리품 고철과 연구 샘플 획득량을 늘립니다.' },
    // 보조무기 (sub) 2종
    { id: 'sup_pierce',  attr: 'sub',      name: '위상 관통 렌즈',  partner: 'gatling',     stat: '관통·연쇄 +1 / Lv',               desc: '투사체 관통 횟수와 연쇄 타격 수를 늘립니다.' },
    { id: 'sup_projspd', attr: 'sub',      name: '전자기 가속 레일',partner: 'drill',       stat: '탄속 +16% / Lv',                  desc: '모든 투사체와 톱날의 속도를 가속합니다.' },
    // 기동 (mobility) 2종
    { id: 'sup_spd',     attr: 'mobility', name: '고출력 추진기',   partner: 'boomerang',   stat: '이동속도 +10% / Lv',              desc: '전차 주행 속도와 회피 기동력을 높입니다.' },
    { id: 'sup_crit',    attr: 'mobility', name: '전술 기동 사격칩',partner: 'shock_dash',  stat: '치명타 +7% · 대시쿨 -10% / Lv',   desc: '기동 중 치명타 확률을 높이고 대시 재사용 대기시간을 단축합니다.' },
    // 소환 (summon) 2종
    { id: 'sup_cd',      attr: 'summon',   name: '오버클럭 칩',     partner: 'drone',       stat: '쿨다운 -8% / Lv',                 desc: '모든 무기와 소환수의 발사 및 재사용 대기시간을 단축합니다.' },
    { id: 'sup_dur',     attr: 'summon',   name: '외골격 축전기',   partner: 'turret_pod',  stat: '지속시간 +16% / Lv',              desc: '드론·포탑·톱날·화염의 유지 시간을 늘립니다.' },
    // 지원 (support) 2종
    { id: 'sup_armor',   attr: 'support',  name: '반응 장갑판',     partner: 'forcefield',  stat: '피해 경감 +7% / Lv',              desc: '적의 모든 공격으로 받는 피해를 줄여줍니다.' },
    { id: 'sup_regen',   attr: 'support',  name: '나노 수리 코어',  partner: 'laser',       stat: '초당 회복 +1.4% / Lv',            desc: '전투 중 장갑 내구도를 지속적으로 자동 수리합니다.' }
  ];

  const ATK_BY_ID = Object.fromEntries(ATTACK_TRAITS.map(t => [t.id, t]));
  const SUP_BY_ID = Object.fromEntries(SUPPORT_TRAITS.map(t => [t.id, t]));

  // ===========================================================================
  // 3. Chassis, Stages & Survivor.io-Style Equipment System
  // ===========================================================================
  // 캐릭터 로스터 (기본 초록/검정 + 에픽 샤크탱크 흑색/남색 스킨 · 파츠 및 각성 외형 연동)
  const CHASSIS = [
    {
      id: 'vanguard', name: 'SGR-01 뱅가드', grade: '기본', mode: 'cannon', icon: 'cannon',
      startAtk: 'he_cannon', hp: 165, atk: 24, spd: 182, priceCrystals: 0,
      desc: '밀리터리 초록·검정 정식 도색이 적용된 균형형 주력 전차 (각성 시 복합 반응장갑·오버드라이브 외형 변형)',
      perks: ['🎨 메인 컬러: 밀리터리 그린 & 매트 블랙 · 각성 시 에메랄드/골드 외형 개조']
    },
    {
      id: 'shark', name: '🦈 샤크탱크', grade: '에픽', mode: 'cannon', icon: 'shark',
      startAtk: 'he_cannon', hp: 185, atk: 26, spd: 190, priceCrystals: 1800,
      riverSpdBonus: 0.50, aoeBonus: 0.30, magnetBonus: 0.30,
      desc: '밀리터리 흑색·남색 스텔스 장갑과 전면 상어 이빨 헤드, 전용 V-클로우 궤도를 갖춘 에픽 수륙양용 돌격 전차',
      perks: [
        '🌊 강물 도하시 이동속도 감소율 상쇄 + 50%',
        '💥 모든 폭발 범위 + 30% · 🧲 수집 범위 + 30%',
        '🎨 전용 흑색·남색 스킨 연동 (일반/각성 무기 파츠 외형 & V-클로우 궤도 자국)'
      ]
    }
  ];

  // 24 Stage-Progressive Enemy Archetypes (S1~S10 Earth/Rift + S11~S20 Alien War)
  const ENEMY_TYPES = {
    scout_buggy:        { id: 'scout_buggy',        name: '정찰 버기',       model: 'scout_buggy',        hpM: 0.72, spdM: 1.38, dmgM: 0.85, r: 12, scale: 6.2, gimmick: 'charge',       desc: '고속 돌진 기습' },
    empire:             { id: 'empire',             name: '제국 돌격전차',   model: 'empire',             hpM: 1.00, spdM: 1.00, dmgM: 1.00, r: 14, scale: 6.8, gimmick: 'standard',     desc: '균형형 화력 돌격' },
    mortar_crawler:     { id: 'mortar_crawler',     name: '박격포 크롤러',   model: 'mortar_crawler',     hpM: 0.92, spdM: 0.74, dmgM: 1.15, r: 15, scale: 7.2, gimmick: 'mortar',       desc: '원거리 곡사포 장판' },
    shield_walker:      { id: 'shield_walker',      name: '방패 중보병',     model: 'shield_walker',      hpM: 1.55, spdM: 0.72, dmgM: 1.05, r: 16, scale: 7.5, gimmick: 'shield',       desc: '전면 방패 피해경감 45%' },
    bomber_drone:       { id: 'bomber_drone',       name: '자폭 드론',       model: 'bomber_drone',       hpM: 0.65, spdM: 1.34, dmgM: 1.45, r: 13, scale: 6.4, gimmick: 'kamikaze',     desc: '근접 시 자폭 폭발', flying: true },
    sniper_turret:      { id: 'sniper_turret',      name: '저격 레일전차',   model: 'sniper_turret',      hpM: 0.86, spdM: 0.80, dmgM: 1.35, r: 14, scale: 6.9, gimmick: 'sniper',       desc: '장거리 고속 저격' },
    foundry_juggernaut: { id: 'foundry_juggernaut', name: '강철 화염차',     model: 'foundry_juggernaut', hpM: 1.48, spdM: 0.84, dmgM: 1.15, r: 16, scale: 7.6, gimmick: 'flame',        desc: '근중거리 3발 화염 방사' },
    emp_disruptor:      { id: 'emp_disruptor',      name: 'EMP 교란차',      model: 'emp_disruptor',      hpM: 1.12, spdM: 0.88, dmgM: 0.95, r: 15, scale: 7.1, gimmick: 'emp',          desc: 'EMP 펄스 이동속도 둔화' },
    prism:              { id: 'prism',              name: '프리즘 분열체',   model: 'prism',              hpM: 0.96, spdM: 1.06, dmgM: 1.05, r: 14, scale: 6.8, gimmick: 'split',        desc: '처치 시 소형 2기 분열', flying: true },
    cryo_weaver:        { id: 'cryo_weaver',        name: '크라이오 위버',   model: 'cryo_weaver',        hpM: 1.05, spdM: 0.96, dmgM: 1.05, r: 14, scale: 6.9, gimmick: 'cryo',         desc: '3방향 빙결 둔화 탄막', flying: true },
    gravity_orb:        { id: 'gravity_orb',        name: '중력 특이점',     model: 'gravity_orb',        hpM: 1.24, spdM: 0.90, dmgM: 1.10, r: 15, scale: 7.2, gimmick: 'gravity',      desc: '주변 중력장 끌어당김', flying: true },
    archon_healer:      { id: 'archon_healer',      name: '아르콘 수리위성', model: 'archon_healer',      hpM: 1.15, spdM: 0.92, dmgM: 0.85, r: 14, scale: 7.0, gimmick: 'healer',       desc: '주변 아군 체력 회복', flying: true },
    void_reaper:        { id: 'void_reaper',        name: '공허 리퍼',       model: 'void_reaper',        hpM: 1.18, spdM: 1.25, dmgM: 1.32, r: 14, scale: 7.1, gimmick: 'blink',        desc: '측후방 순간이동 기습', flying: true },
    // --- Stages 11~20 Alien War Archetypes ---
    xeno_larva:         { id: 'xeno_larva',         name: '제노 유충',       model: 'xeno_larva',         hpM: 0.42, spdM: 1.48, dmgM: 0.72, r: 10, scale: 5.2, gimmick: 'standard',     desc: '군락에서 쏟아지는 고속 유충' },
    xeno_stalker:       { id: 'xeno_stalker',       name: '페이즈 추적자',   model: 'xeno_stalker',       hpM: 1.08, spdM: 1.32, dmgM: 1.22, r: 14, scale: 7.0, gimmick: 'phase_leap',   desc: '위상 가속 도약 + 쌍발 칼날탄' },
    brood_spitter:      { id: 'brood_spitter',      name: '산성 포자충',     model: 'brood_spitter',      hpM: 1.26, spdM: 0.82, dmgM: 1.24, r: 15, scale: 7.3, gimmick: 'acid_pool',    desc: '부식성 산성 장판 투척 + 사망 폭발' },
    aegis_weaver:       { id: 'aegis_weaver',       name: '이지스 공명체',   model: 'aegis_weaver',       hpM: 1.28, spdM: 0.92, dmgM: 1.05, r: 15, scale: 7.1, gimmick: 'ally_shield',  desc: '주변 외계군 보호막 부여 + 유도탄', flying: true },
    abyss_serpent:      { id: 'abyss_serpent',      name: '심연 해룡체',     model: 'abyss_serpent',      hpM: 1.22, spdM: 1.18, dmgM: 1.18, r: 15, scale: 7.3, gimmick: 'slither_burst',desc: '사행 회피 기동 + 4연발 냉기탄', flying: true },
    bio_harvester:      { id: 'bio_harvester',      name: '생체 제련수',     model: 'bio_harvester',      hpM: 1.72, spdM: 0.78, dmgM: 1.30, r: 17, scale: 7.8, gimmick: 'slag_ring',    desc: '용암 지면 강타 + 6방향 화염탄' },
    chrono_warden:      { id: 'chrono_warden',      name: '크로노 왜곡체',   model: 'chrono_warden',      hpM: 1.25, spdM: 0.94, dmgM: 1.22, r: 15, scale: 7.2, gimmick: 'chrono_field', desc: '예측 경로 시간감속장 + 이중 광선', flying: true },
    hive_carrier:       { id: 'hive_carrier',       name: '하이브 모체충',   model: 'hive_carrier',       hpM: 1.62, spdM: 0.82, dmgM: 1.12, r: 17, scale: 7.7, gimmick: 'brood_spawn',  desc: '제노 유충 지속 사출 + 격파 시 분출', flying: true },
    mirror_prism:       { id: 'mirror_prism',       name: '미러 리플렉터',   model: 'mirror_prism',       hpM: 1.38, spdM: 0.90, dmgM: 1.28, r: 15, scale: 7.2, gimmick: 'laser_cross',  desc: '반사 장갑(피해 -30%) + 십자 레이저', flying: true },
    void_siphon:        { id: 'void_siphon',        name: '공허 흡수체',     model: 'void_siphon',        hpM: 1.44, spdM: 0.98, dmgM: 1.32, r: 15, scale: 7.3, gimmick: 'siphon_beam',  desc: '암흑 중력 흡인장 + 3연발 추적탄', flying: true },
    omega_praetor:      { id: 'omega_praetor',      name: '오메가 집행관',   model: 'omega_praetor',      hpM: 1.65, spdM: 1.16, dmgM: 1.42, r: 16, scale: 7.6, gimmick: 'omega_lance',  desc: '차원 도약 + 5방향 창격 + 궤도 폭격', flying: true }
  };

  // 60 Stage-Specific Bosses (3 per Stage across Stages 1~20)
  const STAGE_BOSSES = [
    { // S1 전초 고원
      mid:   { name: '⚠ S1 중간보스: 철갑 돌격대장',    model: 'boss_dreadnought',     tint: 0x38bdf8, pattern: 'barrage',            gimmick: '부채꼴 집중 포격 · 격파 시 3회 강화 상자!' },
      elite: { name: '★ S1 엘리트: 고원 포격요새',      model: 'boss_artillery',       tint: 0xf59e0b, pattern: 'mortar_rain',        gimmick: '다연장 박격포 폭격 · 격파 시 5회 잭팟 상자!' },
      final: { name: '👑 S1 최종보스: 뱅가드 네메시스', model: 'nemesis',              tint: 0xef4444, pattern: 'charge_nova',        gimmick: '고속 돌진 + 360도 탄막 노바!' }
    },
    { // S2 붉은 협곡
      mid:   { name: '⚠ S2 중간보스: 협곡 폭격모함',    model: 'boss_carrier',         tint: 0xf97316, pattern: 'summon_escort',      gimmick: '자폭 드론 편대 소환 · 격파 시 3회 강화 상자!' },
      elite: { name: '★ S2 엘리트: 크림슨 블레이드',    model: 'boss_blade_titan',     tint: 0xf43f5e, pattern: 'blade_whirl',        gimmick: '고속 회전톱 돌격 + 방사 탄막 · 5회 잭팟 상자!' },
      final: { name: '👑 S2 최종보스: 스칼렛 저거너트', model: 'boss_dreadnought',     tint: 0xdc2626, pattern: 'mortar_rain',        gimmick: '협곡 연쇄 포격 + 중장갑 일제사격!' }
    },
    { // S3 폐허 시가지
      mid:   { name: '⚠ S3 중간보스: 시가지 레일포대',  model: 'boss_artillery',       tint: 0x94a3b8, pattern: 'sniper_volley',      gimmick: '고속 관통 저격 3연사 · 격파 시 3회 강화 상자!' },
      elite: { name: '★ S3 엘리트: 루인 커맨더',        model: 'nemesis',              tint: 0x38bdf8, pattern: 'spiral_bullet',      gimmick: '나선 탄막 폭풍 + 호위대 · 5회 잭팟 상자!' },
      final: { name: '👑 S3 최종보스: 아이언 리퍼',      model: 'boss_blade_titan',     tint: 0xfbbf24, pattern: 'charge_nova',        gimmick: '폐허 고속 강습 + 원형 충격파!' }
    },
    { // S4 제국 강철공창
      mid:   { name: '⚠ S4 중간보스: 용광로 드레드노트',model: 'boss_dreadnought',     tint: 0xfb923c, pattern: 'barrage',            gimmick: '화염 집속 포격 · 격파 시 3회 강화 상자!' },
      elite: { name: '★ S4 엘리트: 강철 공성전차',      model: 'boss_artillery',       tint: 0xef4444, pattern: 'mortar_rain',        gimmick: '소이 박격포 융단 폭격 · 5회 잭팟 상자!' },
      final: { name: '👑 S4 최종보스: 벌컨 타이탄',      model: 'boss_blade_titan',     tint: 0xf97316, pattern: 'blade_whirl',        gimmick: '화염 회전톱 폭주 + 화염탄 노바!' }
    },
    { // S5 아이젠하르트
      mid:   { name: '⚠ S5 중간보스: EMP 기함 캐리어',  model: 'boss_carrier',         tint: 0x22d3ee, pattern: 'emp_slam',           gimmick: '광역 EMP 감속 펄스 + 드론 소환 · 3회 상자!' },
      elite: { name: '★ S5 엘리트: 아이젠하르트 Mk.II', model: 'nemesis',              tint: 0xfacc15, pattern: 'spiral_bullet',      gimmick: '쌍포 나선 탄막 + 충격파 · 5회 잭팟 상자!' },
      final: { name: '👑 S5 최종보스: 총사령관 아이젠', model: 'boss_dreadnought',     tint: 0xf43f5e, pattern: 'charge_nova',        gimmick: 'EMP 강습 + 전방위 탄막 일제사격!' }
    },
    { // S6 성간 균열지대
      mid:   { name: '⚠ S6 중간보스: 리프트 오벨리스크',model: 'boss_obelisk',         tint: 0xc084fc, pattern: 'summon_escort',      gimmick: '프리즘 분열체 소환 + 탄막 · 3회 상자!' },
      elite: { name: '★ S6 엘리트: 제노 센티넬',        model: 'sentinel',             tint: 0x38bdf8, pattern: 'spiral_bullet',      gimmick: '플라즈마 나선 파동 · 5회 잭팟 상자!' },
      final: { name: '👑 S6 최종보스: 균열 리바이어던', model: 'boss_leviathan',       tint: 0xa855f7, pattern: 'gravity_pull',       gimmick: '중력장 흡인 + 성간 탄막 노바!' }
    },
    { // S7 프리즘 고원
      mid:   { name: '⚠ S7 중간보스: 프로스트 센티넬',  model: 'sentinel',             tint: 0x7dd3fc, pattern: 'emp_slam',           gimmick: '빙결 감속 파동 + 산탄 · 3회 상자!' },
      elite: { name: '★ S7 엘리트: 프리즘 오벨리스크',  model: 'boss_obelisk',         tint: 0x22d3ee, pattern: 'sniper_volley',      gimmick: '고속 프리즘 광선 연사 · 5회 잭팟 상자!' },
      final: { name: '👑 S7 최종보스: 크라이오 아콘',   model: 'archon',               tint: 0x38bdf8, pattern: 'spiral_bullet',      gimmick: '빙결 나선 폭풍 + 박격포 강타!' }
    },
    { // S8 중력 협곡
      mid:   { name: '⚠ S8 중간보스: 싱귤래리티 코어',  model: 'boss_obelisk',         tint: 0x818cf8, pattern: 'gravity_pull',       gimmick: '중력 특이점 흡인 · 3회 상자!' },
      elite: { name: '★ S8 엘리트: 그래비톤 캐리어',    model: 'boss_carrier',         tint: 0xc084fc, pattern: 'summon_escort',      gimmick: '중력 드론 소환 + 펄스 · 5회 잭팟 상자!' },
      final: { name: '👑 S8 최종보스: 어비스 리바이어던',model: 'boss_leviathan',      tint: 0x6366f1, pattern: 'gravity_pull',       gimmick: '초중력 붕괴장 + 전방위 플라즈마!' }
    },
    { // S9 아르콘 성채
      mid:   { name: '⚠ S9 중간보스: 성채 수호 센티넬', model: 'sentinel',             tint: 0x4ade80, pattern: 'emp_slam',           gimmick: '아군 회복 오라 + 탄막 · 3회 상자!' },
      elite: { name: '★ S9 엘리트: 하이 아르콘',        model: 'archon',               tint: 0xfbbf24, pattern: 'mortar_rain',        gimmick: '궤도 에너지 폭격 + 나선탄 · 5회 잭팟 상자!' },
      final: { name: '👑 S9 최종보스: 오메가 오벨리스크',model: 'boss_obelisk',        tint: 0xf43f5e, pattern: 'void_blink',         gimmick: '차원 도약 기습 + 12방향 노바!' }
    },
    { // S10 종말의 왕좌
      mid:   { name: '⚠ S10 중간보스: 공허의 사신',     model: 'boss_blade_titan',     tint: 0xe879f9, pattern: 'void_blink',         gimmick: '순간이동 참격 기습 · 3회 상자!' },
      elite: { name: '★ S10 엘리트: 종말 리바이어던',   model: 'boss_leviathan',       tint: 0xf43f5e, pattern: 'gravity_pull',       gimmick: '중력 붕괴 + 나선 탄막 · 5회 잭팟 상자!' },
      final: { name: '👑 S10 최종보스: 아르콘 프라임',  model: 'archon',               tint: 0xfde047, pattern: 'void_blink',         gimmick: '차원 도약 + 궤도 폭격 + 전방위 소멸탄!' }
    },
    // --- Stages 11~20: War Against the Aliens (태양계 반격전 & 외계 모성 성전) ---
    { // S11 달 궤도 방어선
      mid:   { name: '⚠ S11 중간보스: 월면 추적 군주',  model: 'boss_obelisk',         tint: 0x93c5fd, pattern: 'void_blink',         gimmick: '위상 도약 기습 + 원형 칼날탄 · 3회 상자!' },
      elite: { name: '★ S11 엘리트: 크레이터 선봉모함', model: 'boss_void_mothership', tint: 0x38bdf8, pattern: 'brood_armada',       gimmick: '페이즈 추적자 강습 사출 + 주포 사격 · 5회 상자!' },
      final: { name: '👑 S11 최종보스: 루나 이클립스',  model: 'boss_void_mothership', tint: 0xf43f5e, pattern: 'laser_cross_nova',   gimmick: '8방향 교차 궤도포 + 봉쇄 탄막 폭격!' }
    },
    { // S12 화성 붉은 군락지
      mid:   { name: '⚠ S12 중간보스: 스칼렛 스포어',   model: 'boss_leviathan',       tint: 0xfb7185, pattern: 'acid_tempest',       gimmick: '산성 포자 지대 살포 · 3회 강화 상자!' },
      elite: { name: '★ S12 엘리트: 올림푸스 모체',     model: 'boss_hive_queen',      tint: 0xf97316, pattern: 'brood_armada',       gimmick: '외계 군락 증원 + 산성 확산탄 · 5회 상자!' },
      final: { name: '👑 S12 최종보스: 크림슨 하이브 퀸',model: 'boss_hive_queen',     tint: 0xe11d48, pattern: 'acid_tempest',       gimmick: '맹독 산성 폭풍 + 대군단 부화 소환!' }
    },
    { // S13 소행성대 파편 함대
      mid:   { name: '⚠ S13 중간보스: 이지스 방벽핵',   model: 'sentinel',             tint: 0x38bdf8, pattern: 'laser_cross_nova',   gimmick: '십자 공명 레이저 + 호위 실드 · 3회 상자!' },
      elite: { name: '★ S13 엘리트: 벨트 인터셉터',     model: 'boss_void_mothership', tint: 0xa855f7, pattern: 'spiral_bullet',      gimmick: '소행성 탄막 선회포 · 5회 잭팟 상자!' },
      final: { name: '👑 S13 최종보스: 아스트랄 세라핌',model: 'boss_crystal_seraph',  tint: 0x22d3ee, pattern: 'laser_cross_nova',   gimmick: '6익 프리즘 교차 광선 + 궤도 파편 폭격!' }
    },
    { // S14 유로파 심해 빙하
      mid:   { name: '⚠ S14 중간보스: 프로즌 서펜트',   model: 'boss_leviathan',       tint: 0x67e8f9, pattern: 'emp_slam',           gimmick: '극저온 해류 펄스 + 냉기 산탄 · 3회 상자!' },
      elite: { name: '★ S14 엘리트: 빙하 세라핌',       model: 'boss_crystal_seraph',  tint: 0x38bdf8, pattern: 'chrono_prison',      gimmick: '빙결 포위진 생성 + 고속 창격 · 5회 상자!' },
      final: { name: '👑 S14 최종보스: 심해황제 크라켄',model: 'boss_leviathan',       tint: 0x0284c7, pattern: 'singularity_storm',  gimmick: '심해 소용돌이 흡인 + 이중 나선 냉기탄!' }
    },
    { // S15 타이탄 생체 제련소
      mid:   { name: '⚠ S15 중간보스: 용암 하베스터',   model: 'boss_hive_queen',      tint: 0xf59e0b, pattern: 'acid_tempest',       gimmick: '고열 슬래그 장판 분출 · 3회 강화 상자!' },
      elite: { name: '★ S15 엘리트: 다이슨 감독관',     model: 'boss_chrono_titan',    tint: 0xfbbf24, pattern: 'mortar_rain',        gimmick: '제련소 융단 포격 + 파동탄 · 5회 상자!' },
      final: { name: '👑 S15 최종보스: 포지 크로노타이탄',model: 'boss_chrono_titan',  tint: 0xef4444, pattern: 'chrono_prison',      gimmick: '시간 감옥 포위장 + 초고열 랜스 연사!' }
    },
    { // S16 명왕성 웜홀 관문
      mid:   { name: '⚠ S16 중간보스: 차원 문지기',     model: 'boss_obelisk',         tint: 0x818cf8, pattern: 'chrono_prison',      gimmick: '시공 왜곡 감속 링 전개 · 3회 상자!' },
      elite: { name: '★ S16 엘리트: 워프 아스트랄',     model: 'boss_chrono_titan',    tint: 0x38bdf8, pattern: 'void_blink',         gimmick: '웜홀 도약 기습 + 시간탄막 · 5회 상자!' },
      final: { name: '👑 S16 최종보스: 크로노 아스트랄',model: 'boss_chrono_titan',    tint: 0xfde047, pattern: 'singularity_storm',  gimmick: '웜홀 특이점 개방 + 역회전 이중 나선탄!' }
    },
    { // S17 제노 하이브 모성
      mid:   { name: '⚠ S17 중간보스: 군락 대모체',     model: 'boss_hive_queen',      tint: 0xf43f5e, pattern: 'brood_armada',       gimmick: '정예 외계 무리 연속 사출 · 3회 상자!' },
      elite: { name: '★ S17 엘리트: 스웜 드레드노트',   model: 'boss_void_mothership', tint: 0xe11d48, pattern: 'acid_tempest',       gimmick: '생체 부식 폭격 + 유충 강하 · 5회 상자!' },
      final: { name: '👑 S17 최종보스: 엠프레스 하이브퀸',model: 'boss_hive_queen',    tint: 0xfbbf24, pattern: 'brood_armada',       gimmick: '모성 친위대 총출동 + 산성 초신성!' }
    },
    { // S18 네뷸라 수정 성역
      mid:   { name: '⚠ S18 중간보스: 미러 아콘',       model: 'archon',               tint: 0xe0f2fe, pattern: 'laser_cross_nova',   gimmick: '굴절 십자 레이저 연사 · 3회 강화 상자!' },
      elite: { name: '★ S18 엘리트: 성역 수호 세라핌',  model: 'boss_crystal_seraph',  tint: 0xc084fc, pattern: 'chrono_prison',      gimmick: '수정 결계 감옥 + 프리즘 창 · 5회 상자!' },
      final: { name: '👑 S18 최종보스: 프리즘 세라핌',  model: 'boss_crystal_seraph',  tint: 0xf472b6, pattern: 'laser_cross_nova',   gimmick: '전방위 굴절 광선망 + 수정 낙하 폭격!' }
    },
    { // S19 암흑성운 공허 성채
      mid:   { name: '⚠ S19 중간보스: 다크 싱귤래리티', model: 'boss_leviathan',       tint: 0x9333ea, pattern: 'singularity_storm',  gimmick: '암흑 물질 중력 폭풍 · 3회 강화 상자!' },
      elite: { name: '★ S19 엘리트: 성채 총기함',       model: 'boss_void_mothership', tint: 0xf43f5e, pattern: 'cosmic_apocalypse',  gimmick: '차원 도약 + 궤도 말소포 · 5회 잭팟 상자!' },
      final: { name: '👑 S19 최종보스: 소버린 공허모함',model: 'boss_void_mothership', tint: 0xfde047, pattern: 'singularity_storm',  gimmick: '초중력 블랙홀 + 함대 전탄 발사!' }
    },
    { // S20 외계 모성 코어
      mid:   { name: '⚠ S20 중간보스: 황실 프레토르',   model: 'boss_crystal_seraph',  tint: 0xfbbf24, pattern: 'chrono_prison',      gimmick: '차원 봉쇄 결계 + 심판의 창 · 3회 상자!' },
      elite: { name: '★ S20 엘리트: 다이슨 아바타',     model: 'boss_chrono_titan',    tint: 0xf43f5e, pattern: 'singularity_storm',  gimmick: '항성 코어 중력 붕괴 · 5회 잭팟 상자!' },
      final: { name: '👑 S20 최종보스: 코즈믹 오버로드',model: 'boss_cosmic_overlord', tint: 0xfde047, pattern: 'cosmic_apocalypse',  gimmick: '차원 도약 + 항성 붕괴장 + 14방향 이중 초신성!' }
    }
  ];

  // 20-Stage Narrative Campaign (4 Acts, Progressive 4-Enemy Rosters & Planetary Environments)
  const STAGE_CHAPTERS = [
    { id: 'all',  label: '전체 작전 (S1~S20)' },
    { id: 'act1', label: '1장: 강철 반란 (S1~S5)' },
    { id: 'act2', label: '2장: 균열 방어 (S6~S10)' },
    { id: 'act3', label: '3장: 태양계 반격 (S11~S15)' },
    { id: 'act4', label: '4장: 외계 모성 성전 (S16~S20)' }
  ];

  const STAGES = [
    // 제1장: 강철 반란 전쟁 (The Iron Insurgency — S1~S5)
    {
      id: 0, act: 'act1', actName: '제1장 · 강철 반란 전쟁', planet: '지구 · 동부 방어 고원',
      name: 'S1 전초 고원', alien: false, hpM: 1.00, dmgM: 1.00, seed: 1337, env: ['rock', 'crate', 'czech'],
      newEnemy: 'shield_walker', roster: ['scout_buggy', 'empire', 'mortar_crawler', 'shield_walker'],
      story: '대륙 통합 방위 AI [아이젠하르트]가 폭주하며 자동화 기갑군단을 인류에게 돌렸습니다. 최후의 독립 기갑부대 스틸 기어가 동부 전초 고원에서 반격의 교두보를 엽니다.'
    },
    {
      id: 1, act: 'act1', actName: '제1장 · 강철 반란 전쟁', planet: '지구 · 적철 협곡 보급선',
      name: 'S2 붉은 협곡', alien: false, hpM: 1.24, dmgM: 1.12, seed: 2411, env: ['rock', 'bunker', 'silo'],
      newEnemy: 'bomber_drone', roster: ['scout_buggy', 'empire', 'mortar_crawler', 'bomber_drone'],
      story: '기계 군단의 자원 수송열이 지나는 붉은 협곡을 급습합니다. 협곡 상공을 뒤덮은 자율 자폭 드론 편대를 뚫고 적의 연료 사일로를 무력화하십시오.'
    },
    {
      id: 2, act: 'act1', actName: '제1장 · 강철 반란 전쟁', planet: '지구 · 구 수도 폐허',
      name: 'S3 폐허 시가지', alien: false, hpM: 1.52, dmgM: 1.24, seed: 3571, env: ['ruin', 'bunker', 'czech'],
      newEnemy: 'sniper_turret', roster: ['empire', 'shield_walker', 'bomber_drone', 'sniper_turret'],
      story: '함락된 수도 시가지 잔해 속에서 생존 시민들의 구조 신호가 포착되었습니다. 빌딩 잔해 너머로 조준하는 장거리 저격 레일전차를 격파하고 방어선을 탈환하십시오.'
    },
    {
      id: 3, act: 'act1', actName: '제1장 · 강철 반란 전쟁', planet: '지구 · 북부 자동화 제철소',
      name: 'S4 제국 강철공창', alien: false, hpM: 1.85, dmgM: 1.38, seed: 4729, env: ['foundry', 'silo', 'crate'],
      newEnemy: 'foundry_juggernaut', roster: ['mortar_crawler', 'shield_walker', 'sniper_turret', 'foundry_juggernaut'],
      story: '끝없이 무인 전차를 찍어내는 거대 용광로 심장부로 진격합니다. 섭씨 천 도의 열기를 내뿜는 강철 화염차들을 분쇄하고 생산 라인을 영구 정지시키십시오.'
    },
    {
      id: 4, act: 'act1', actName: '제1장 · 강철 반란 전쟁', planet: '지구 · 중앙 통제 요새',
      name: 'S5 아이젠하르트', alien: false, hpM: 2.25, dmgM: 1.52, seed: 5843, env: ['bunker', 'foundry', 'ruin'],
      newEnemy: 'emp_disruptor', roster: ['scout_buggy', 'bomber_drone', 'foundry_juggernaut', 'emp_disruptor'],
      story: '아이젠하르트 중추 코어 코앞까지 도달했으나 충격적인 암호 통신이 해독됩니다. AI의 반란은 고장이 아니라, 태양계 외곽에서 접근 중인 외계 침공 함대에 맞서기 위한 강제 무장화였습니다.'
    },
    // 제2장: 차원 균열 방어전 (The Rift Vanguard — S6~S10)
    {
      id: 5, act: 'act2', actName: '제2장 · 차원 균열 방어전', planet: '지구 · 성층권 낙하 균열지',
      name: 'S6 성간 균열지대', alien: true, hpM: 2.75, dmgM: 1.68, seed: 6917, env: ['monolith', 'spire', 'rock'],
      newEnemy: 'prism', roster: ['sniper_turret', 'foundry_juggernaut', 'emp_disruptor', 'prism'],
      story: '아이젠하르트가 쓰러진 직후 하늘이 찢어지며 외계 선봉대 [아르콘 군단]의 모놀리스가 지상에 박힙니다. 격파 시 둘로 분열하는 프리즘 드론들을 저지하십시오.'
    },
    {
      id: 6, act: 'act2', actName: '제2장 · 차원 균열 방어전', planet: '지구 · 결정화 동토 고원',
      name: 'S7 프리즘 고원', alien: true, hpM: 3.30, dmgM: 1.86, seed: 7993, env: ['spire', 'conduit', 'monolith'],
      newEnemy: 'cryo_weaver', roster: ['bomber_drone', 'emp_disruptor', 'prism', 'cryo_weaver'],
      story: '외계 테라포밍 첨탑이 대기의 열을 흡수해 고원 전체를 보랏빛 얼음 결정으로 뒤덮었습니다. 냉기 탄막을 흩뿌리는 크라이오 위버를 뚫고 냉각 도관을 파괴하십시오.'
    },
    {
      id: 7, act: 'act2', actName: '제2장 · 차원 균열 방어전', planet: '지구 · 지각 붕괴 단층대',
      name: 'S8 중력 협곡', alien: true, hpM: 3.95, dmgM: 2.05, seed: 8831, env: ['conduit', 'monolith', 'spire'],
      newEnemy: 'gravity_orb', roster: ['shield_walker', 'prism', 'cryo_weaver', 'gravity_orb'],
      story: '외계 중력 앵커가 지각을 뒤틀어 바위와 강물이 역류하는 기이한 협곡이 형성되었습니다. 전차를 끌어당기는 중력 특이점을 돌파해 지각 붕괴를 막아내십시오.'
    },
    {
      id: 8, act: 'act2', actName: '제2장 · 차원 균열 방어전', planet: '지구 · 외계 강하 성채',
      name: 'S9 아르콘 성채', alien: true, hpM: 4.70, dmgM: 2.28, seed: 9437, env: ['monolith', 'conduit', 'spire'],
      newEnemy: 'archon_healer', roster: ['sniper_turret', 'cryo_weaver', 'gravity_orb', 'archon_healer'],
      story: '지구 침공군의 총지휘 성채 외곽에 돌입했습니다. 적 전열을 끊임없이 수복시키는 아르콘 수리위성을 최우선으로 격추하고 성채 내부로 진격하십시오.'
    },
    {
      id: 9, act: 'act2', actName: '제2장 · 차원 균열 방어전', planet: '지구 · 차원 앵커 중심부',
      name: 'S10 종말의 왕좌', alien: true, hpM: 5.60, dmgM: 2.55, seed: 10331, env: ['spire', 'conduit', 'monolith'],
      newEnemy: 'void_reaper', roster: ['prism', 'gravity_orb', 'archon_healer', 'void_reaper'],
      story: '공간을 베고 순간이동하는 공허 리퍼 친위대를 넘어 지구 침공 사령관 [아르콘 프라임]과 결전을 벌입니다. 차원 앵커를 탈취해 외계 본성으로 역진격할 워프 항로를 확보하십시오!'
    },
    // 제3장: 태양계 외계 반격전 (Solar System Counter-Offensive — S11~S15)
    {
      id: 10, act: 'act3', actName: '제3장 · 태양계 외계 반격전', planet: '달 궤도 · 고요의 바다 기지',
      name: 'S11 달 궤도 방어선', alien: true, hpM: 6.65, dmgM: 2.82, seed: 11471, env: ['ice_crystal', 'warp_gate', 'rock'],
      newEnemy: 'xeno_stalker', roster: ['prism', 'void_reaper', 'archon_healer', 'xeno_stalker'],
      story: '탈취한 차원 코어를 스틸 기어에 탑재한 인류 연합군이 마침내 우주로 반격에 나섭니다! 달 크레이터에 매복한 외계 [페이즈 추적자] 무리와 궤도 봉쇄 모함을 격파하십시오.'
    },
    {
      id: 11, act: 'act3', actName: '제3장 · 태양계 외계 반격전', planet: '화성 · 올림푸스 붉은 군락',
      name: 'S12 화성 붉은 군락지', alien: true, hpM: 7.85, dmgM: 3.12, seed: 12619, env: ['hive_pod', 'rock', 'spire'],
      newEnemy: 'brood_spitter', roster: ['xeno_stalker', 'cryo_weaver', 'gravity_orb', 'brood_spitter'],
      story: '화성의 협곡 전체가 거대한 외계 생체 부화장으로 변모했습니다. 맹독 산성 포자 장판을 뿌리는 [산성 포자충]과 군락 깊은 곳의 크림슨 하이브 퀸을 소각하십시오.'
    },
    {
      id: 12, act: 'act3', actName: '제3장 · 태양계 외계 반격전', planet: '소행성대 · 세레스 파편 요새',
      name: 'S13 소행성대 파편 함대', alien: true, hpM: 9.25, dmgM: 3.45, seed: 13789, env: ['warp_gate', 'monolith', 'conduit'],
      newEnemy: 'aegis_weaver', roster: ['xeno_stalker', 'brood_spitter', 'void_reaper', 'aegis_weaver'],
      story: '외계 함대가 자기장으로 묶어 놓은 거대 소행성 요새 지대입니다. 주변 외계 병력에 공명 보호막을 씌우는 [이지스 공명체]를 먼저 분쇄해야 전선을 돌파할 수 있습니다.'
    },
    {
      id: 13, act: 'act3', actName: '제3장 · 태양계 외계 반격전', planet: '목성 위성 · 유로파 심해 빙하',
      name: 'S14 유로파 심해 빙하', alien: true, hpM: 10.85, dmgM: 3.80, seed: 14923, env: ['ice_crystal', 'spire', 'warp_gate'],
      newEnemy: 'abyss_serpent', roster: ['cryo_weaver', 'aegis_weaver', 'brood_spitter', 'abyss_serpent'],
      story: '얼어붙은 유로파의 빙하 해류 아래에서 외계 수중 거수들이 깨어납니다. 유려하게 사행 기동하며 냉기 탄막을 뿜는 [심연 해룡체]와 심해황제 크라켄을 제압하십시오.'
    },
    {
      id: 14, act: 'act3', actName: '제3장 · 태양계 외계 반격전', planet: '토성 위성 · 타이탄 생체 제련소',
      name: 'S15 타이탄 생체 제련소', alien: true, hpM: 12.70, dmgM: 4.18, seed: 16067, env: ['dyson_node', 'hive_pod', 'conduit'],
      newEnemy: 'bio_harvester', roster: ['brood_spitter', 'aegis_weaver', 'abyss_serpent', 'bio_harvester'],
      story: '행성 물질을 빨아들여 외계 전쟁 병기를 주조하는 타이탄의 다이슨 제련소입니다. 대지를 강타해 용암 탄막을 터뜨리는 중장갑 [생체 제련수]를 뚫고 동력로를 파괴하십시오.'
    },
    // 제4장: 외계 모성 성전 (The Xenoverse Crusade — S16~S20)
    {
      id: 15, act: 'act4', actName: '제4장 · 외계 모성 성전', planet: '명왕성 외곽 · 초공간 웜홀 게이트',
      name: 'S16 명왕성 웜홀 관문', alien: true, hpM: 14.85, dmgM: 4.60, seed: 17203, env: ['warp_gate', 'ice_crystal', 'dyson_node'],
      newEnemy: 'chrono_warden', roster: ['xeno_stalker', 'abyss_serpent', 'bio_harvester', 'chrono_warden'],
      story: '태양계의 끝 명왕성 궤도에 건설된 외계 성간 웜홀 관문입니다. 전차의 이동 경로를 예측해 시간 왜곡장을 설치하는 [크로노 왜곡체]를 격파하고 외계 성계로 도약하십시오!'
    },
    {
      id: 16, act: 'act4', actName: '제4장 · 외계 모성 성전', planet: '제노 성계 · 제1 생체 모성',
      name: 'S17 제노 하이브 모성', alien: true, hpM: 17.30, dmgM: 5.05, seed: 18341, env: ['hive_pod', 'spire', 'dyson_node'],
      newEnemy: 'hive_carrier', roster: ['brood_spitter', 'bio_harvester', 'chrono_warden', 'hive_carrier'],
      story: '웜홀 너머 모습을 드러낸 외계 군락의 살아있는 생체 행성입니다. 끊임없이 제노 유충 무리를 사출하는 [하이브 모체충]과 모성 여제 엠프레스 하이브퀸의 본진을 불태우십시오.'
    },
    {
      id: 17, act: 'act4', actName: '제4장 · 외계 모성 성전', planet: '제노 성계 · 성운 수정 성역',
      name: 'S18 네뷸라 수정 성역', alien: true, hpM: 20.10, dmgM: 5.55, seed: 19477, env: ['spire', 'dyson_node', 'warp_gate'],
      newEnemy: 'mirror_prism', roster: ['aegis_weaver', 'chrono_warden', 'hive_carrier', 'mirror_prism'],
      story: '외계 고등 사제단이 우주 에너지를 집속하는 거울 수정 성역입니다. 화력을 반사하며 십자 레이저를 긋는 [미러 리플렉터]와 6익의 프리즘 세라핌을 산산조각 내십시오.'
    },
    {
      id: 18, act: 'act4', actName: '제4장 · 외계 모성 성전', planet: '제노 성계 · 암흑성운 공허 성채',
      name: 'S19 암흑성운 공허 성채', alien: true, hpM: 23.40, dmgM: 6.10, seed: 20611, env: ['warp_gate', 'dyson_node', 'monolith'],
      newEnemy: 'void_siphon', roster: ['hive_carrier', 'chrono_warden', 'mirror_prism', 'void_siphon'],
      story: '외계 황실 함대가 집결한 암흑성운의 부유 요새입니다. 중력 흡인장과 추적탄으로 숨통을 죄는 [공허 흡수체]와 총기함 소버린 공허모함을 격침하고 모성 코어로 진격하십시오.'
    },
    {
      id: 19, act: 'act4', actName: '제4장 · 외계 모성 성전', planet: '외계 제국 수도 · 다이슨 특이점 코어',
      name: 'S20 외계 모성 코어', alien: true, hpM: 27.20, dmgM: 6.75, seed: 21799, env: ['dyson_node', 'warp_gate', 'spire'],
      newEnemy: 'omega_praetor', roster: ['bio_harvester', 'mirror_prism', 'void_siphon', 'omega_praetor'],
      story: '인류와 외계의 운명을 건 최후의 결전! 황실 친위대 [오메가 집행관]의 차원 창격을 뚫고, 항성을 삼킨 외계 지배자 [코즈믹 오버로드]를 소멸시켜 기나긴 성간 전쟁에 종지부를 찍으십시오!'
    }
  ];

  const DIFFS = [
    { id: 0, label: '쉬움', hpM: 0.90, dmgM: 0.88, rewM: 1.0 },
    { id: 1, label: '보통', hpM: 1.28, dmgM: 1.15, rewM: 1.45 },
    { id: 2, label: '어려움', hpM: 1.75, dmgM: 1.45, rewM: 2.10 }
  ];

  // 7 Equipment & Trait Attributes
  const EQ_ATTRS = [
    { id: 'melee',    label: '근접',     icon: '⚔', color: '#f87171', bg: 'rgba(248,113,113,0.16)', border: '#ef4444' },
    { id: 'aoe',      label: '범위',     icon: '💥', color: '#fb923c', bg: 'rgba(251,146,60,0.16)',  border: '#f97316' },
    { id: 'debuff',   label: '디버프',   icon: '☣', color: '#a3e635', bg: 'rgba(163,230,53,0.16)',  border: '#84cc16' },
    { id: 'sub',      label: '보조무기', icon: '🔫', color: '#38bdf8', bg: 'rgba(56,189,248,0.16)',  border: '#0284c7' },
    { id: 'mobility', label: '기동',     icon: '⚡', color: '#facc15', bg: 'rgba(250,204,21,0.16)',  border: '#eab308' },
    { id: 'summon',   label: '소환',     icon: '🤖', color: '#c084fc', bg: 'rgba(192,132,252,0.16)', border: '#a855f7' },
    { id: 'support',  label: '지원',     icon: '🛡', color: '#4ade80', bg: 'rgba(74,222,128,0.16)',  border: '#22c55e' }
  ];
  const EQ_ATTR_BY_ID = Object.fromEntries(EQ_ATTRS.map(a => [a.id, a]));

  function attrPillHtml(attrId) {
    const a = EQ_ATTR_BY_ID[attrId] || EQ_ATTRS[0];
    return `<span class="attr-pill" style="color:${a.color};background:${a.bg};border-color:${a.border}">${a.icon} ${a.label}</span>`;
  }

  // Option Unlocks (S / S2 / SS / UR for normal, S+ / S2+ / SS+ / UR+ for S+ exclusive)
  const EQ_ATTR_OPTIONS = {
    melee: {
      normal: [
        { minG: 3,  tier: 'S',   label: '전방 충격파·참격 화력 +15%',      stat: { meleeDmg: 0.15 } },
        { minG: 5,  tier: 'S2',  label: '근접 2회 공격 확률 +10%',         stat: { meleeDouble: 0.10 } },
        { minG: 6,  tier: 'SS',  label: '근접 적중 시 체력 흡혈 +2',       stat: { meleeLifesteal: 2 } },
        { minG: 10, tier: 'UR',  label: '전방 충격파·참격 화력 +25%',      stat: { meleeDmg: 0.25 } }
      ],
      splus: [
        { minG: 3,  tier: 'S+',  label: '✦ 근접 2회 공격 확률 +12%',       stat: { meleeDouble: 0.12 } },
        { minG: 5,  tier: 'S2+', label: '✦ 전방 충격파·참격 화력 +25%',    stat: { meleeDmg: 0.25 } },
        { minG: 6,  tier: 'SS+', label: '✦ 근접 적중 시 체력 흡혈 +4',     stat: { meleeLifesteal: 4 } },
        { minG: 10, tier: 'UR+', label: '✦ 근접 2회 공격 확률 +15%',       stat: { meleeDouble: 0.15 } }
      ]
    },
    aoe: {
      normal: [
        { minG: 3,  tier: 'S',   label: '폭발 범위 +15%',                  stat: { aoeMult: 0.15 } },
        { minG: 5,  tier: 'S2',  label: '광역 화력 +20%',                  stat: { aoeDmg: 0.20 } },
        { minG: 6,  tier: 'SS',  label: '폭발 횟수 +1 추가 (연쇄 폭파)',   stat: { aoeExtra: 1 } },
        { minG: 10, tier: 'UR',  label: '폭발 범위 +25%',                  stat: { aoeMult: 0.25 } }
      ],
      splus: [
        { minG: 3,  tier: 'S+',  label: '✦ 폭발 범위 +22%',                stat: { aoeMult: 0.22 } },
        { minG: 5,  tier: 'S2+', label: '✦ 폭발 횟수 +1 추가 (연쇄 폭파)', stat: { aoeExtra: 1 } },
        { minG: 6,  tier: 'SS+', label: '✦ 광역 화력 +25%',                stat: { aoeDmg: 0.25 } },
        { minG: 10, tier: 'UR+', label: '✦ 폭발 범위 +30% · 연쇄 폭파 +1', stat: { aoeMult: 0.30, aoeExtra: 1 } }
      ]
    },
    debuff: {
      normal: [
        { minG: 3,  tier: 'S',   label: '방어력 약화(취약 피해 +18%)',     stat: { vulnPct: 0.18 } },
        { minG: 5,  tier: 'S2',  label: '디버프 지속시간 +35%',            stat: { debuffDur: 0.35 } },
        { minG: 6,  tier: 'SS',  label: '방어력 약화(취약 피해 +28%)',     stat: { vulnPct: 0.28 } },
        { minG: 10, tier: 'UR',  label: '디버프 지속시간 +50%',            stat: { debuffDur: 0.50 } }
      ],
      splus: [
        { minG: 3,  tier: 'S+',  label: '✦ 방어력 약화(취약 피해 +25%)',   stat: { vulnPct: 0.25 } },
        { minG: 5,  tier: 'S2+', label: '✦ 디버프 지속시간 +45%',          stat: { debuffDur: 0.45 } },
        { minG: 6,  tier: 'SS+', label: '✦ 방어력 약화(취약 피해 +40%)',   stat: { vulnPct: 0.40 } },
        { minG: 10, tier: 'UR+', label: '✦ 디버프 지속시간 +60%',          stat: { debuffDur: 0.60 } }
      ]
    },
    sub: {
      normal: [
        { minG: 3,  tier: 'S',   label: '보스 대상 피해 +20%',             stat: { bossDmg: 0.20 } },
        { minG: 5,  tier: 'S2',  label: '투사체 탄속 +16%',                stat: { projSpd: 0.16 } },
        { minG: 6,  tier: 'SS',  label: '치명타 피해 +35%',                stat: { critDmg: 0.35 } },
        { minG: 10, tier: 'UR',  label: '투사체 관통 +1',                  stat: { pierce: 1 } }
      ],
      splus: [
        { minG: 3,  tier: 'S+',  label: '✦ 보스 대상 피해 +30%',           stat: { bossDmg: 0.30 } },
        { minG: 5,  tier: 'S2+', label: '✦ 치명타 피해 +45%',              stat: { critDmg: 0.45 } },
        { minG: 6,  tier: 'SS+', label: '✦ 탄속 +16% · 관통 +2',           stat: { projSpd: 0.16, pierce: 2 } },
        { minG: 10, tier: 'UR+', label: '✦ 보스 피해 +40% · 치명피해 +55% · 관통 +1', stat: { bossDmg: 0.40, critDmg: 0.55, pierce: 1 } }
      ]
    },
    mobility: {
      normal: [
        { minG: 3,  tier: 'S',   label: '이동속도 +12%',                   stat: { spd: 0.12 } },
        { minG: 5,  tier: 'S2',  label: '대시 쿨다운 -15%',                stat: { dashCdRed: 0.15 } },
        { minG: 6,  tier: 'SS',  label: '기동 화력 +15%',                  stat: { mobDmg: 0.15 } },
        { minG: 10, tier: 'UR',  label: '치명타 피해 +30%',                stat: { critDmg: 0.30 } }
      ],
      splus: [
        { minG: 3,  tier: 'S+',  label: '✦ 이동속도 +22%',                 stat: { spd: 0.22 } },
        { minG: 5,  tier: 'S2+', label: '✦ 대시 쿨다운 -24%',              stat: { dashCdRed: 0.24 } },
        { minG: 6,  tier: 'SS+', label: '✦ 기동 화력 +25%',                stat: { mobDmg: 0.25 } },
        { minG: 10, tier: 'UR+', label: '✦ 치명타 피해 +48%',              stat: { critDmg: 0.48 } }
      ]
    },
    summon: {
      normal: [
        { minG: 3,  tier: 'S',   label: '드론·소환수 화력 +25%',           stat: { summonDmg: 0.25 } },
        { minG: 5,  tier: 'S2',  label: '소환·지속시간 +22%',              stat: { dur: 0.22 } },
        { minG: 6,  tier: 'SS',  label: '전체 쿨다운 -8%',                 stat: { cdRed: 0.08 } },
        { minG: 10, tier: 'UR',  label: '드론·소환수 화력 +45%',           stat: { summonDmg: 0.45 } }
      ],
      splus: [
        { minG: 3,  tier: 'S+',  label: '✦ 드론·소환수 화력 +40%',         stat: { summonDmg: 0.40 } },
        { minG: 5,  tier: 'S2+', label: '✦ 소환·지속시간 +40%',            stat: { dur: 0.40 } },
        { minG: 6,  tier: 'SS+', label: '✦ 전체 쿨다운 -15%',              stat: { cdRed: 0.15 } },
        { minG: 10, tier: 'UR+', label: '✦ 드론·소환수 화력 +65%',         stat: { summonDmg: 0.65 } }
      ]
    },
    support: {
      normal: [
        { minG: 3,  tier: 'S',   label: '경험치 획득 +15%',                stat: { xp: 0.15 } },
        { minG: 5,  tier: 'S2',  label: '자석 수집 범위 +25%',             stat: { magnet: 0.25 } },
        { minG: 6,  tier: 'SS',  label: '전체 쿨다운 -10%',                stat: { cdRed: 0.10 } },
        { minG: 10, tier: 'UR',  label: '최대 체력 +20%',                  stat: { maxHpPct: 0.20 } }
      ],
      splus: [
        { minG: 3,  tier: 'S+',  label: '✦ 경험치 획득 +25%',              stat: { xp: 0.25 } },
        { minG: 5,  tier: 'S2+', label: '✦ 자석 수집 범위 +35%',           stat: { magnet: 0.35 } },
        { minG: 6,  tier: 'SS+', label: '✦ 전체 쿨다운 -18%',              stat: { cdRed: 0.18 } },
        { minG: 10, tier: 'UR+', label: '✦ 최대 체력 +32%',                stat: { maxHpPct: 0.32 } }
      ]
    }
  };

  // 6 Survivor.io-style Equipment Slots
  const EQ_SLOTS = [
    { id: 'weapon',  name: '주무장 포신', statType: 'atk', base: 14, perLv: 3.2, bonusDesc: '공격력 증가 · S+ 속성 공유 보장' },
    { id: 'optics',  name: '조준 광학',   statType: 'atk', base: 10, perLv: 2.4, bonusDesc: '공격력 + 치명타' },
    { id: 'servo',   name: '포탑 서보',   statType: 'atk', base: 8,  perLv: 2.0, bonusDesc: '공격력 + 쿨다운 단축' },
    { id: 'armor',   name: '복합 장갑',   statType: 'hp',  base: 48, perLv: 11,  bonusDesc: '최대 체력 + 피해 경감 (지원 S+: 1회 부활)' },
    { id: 'reactor', name: '동력 원자로', statType: 'hp',  base: 38, perLv: 9,   bonusDesc: '최대 체력 + 재생' },
    { id: 'treads',  name: '강화 궤도',   statType: 'hp',  base: 32, perLv: 8,   bonusDesc: '최대 체력 + 이동속도' }
  ];
  const EQ_SLOT_BY_ID = Object.fromEntries(EQ_SLOTS.map(s => [s.id, s]));

  // Normal Supply Odds (Samples only — NEVER drops S+): C 66%, B 23%, A 8.5%, S 2.5%
  const NORMAL_EQ_ODDS = [0.660, 0.230, 0.085, 0.025];
  // Premium Supply Odds (Paid Crystals only — exclusive source of S+): B 45%, A 36%, S 14%, S+ 5%
  const PREMIUM_EQ_TABLE = [
    { grade: 1, isSPlus: false, prob: 0.45 },
    { grade: 2, isSPlus: false, prob: 0.36 },
    { grade: 3, isSPlus: false, prob: 0.14 },
    { grade: 3, isSPlus: true,  prob: 0.05 }
  ];

  const HANGAR_UPGRADES = [
    { id: 'atk',   name: '화력 코어 강화', icon: 'dmg',       maxLv: 15, baseCost: 45, stepCost: 35, desc: '기본 공격력 +8% / Lv' },
    { id: 'hp',    name: '장갑 격벽 강화', icon: 'fortress',  maxLv: 15, baseCost: 40, stepCost: 30, desc: '기본 최대 체력 +18 / Lv' },
    { id: 'cd',    name: '전술 냉각 회로', icon: 'overclock', maxLv: 10, baseCost: 55, stepCost: 45, desc: '기본 쿨다운 -3% / Lv' },
    { id: 'scrap', name: '전리품 회수망',  icon: 'scavenger', maxLv: 10, baseCost: 50, stepCost: 40, desc: '샘플·설계도 획득 +12% / Lv' }
  ];

  // ===========================================================================
  // 4. Persistent Save Data (Commander Account Lv + Hangar + 7-Attr Equipment)
  // ===========================================================================
  const SAVE_KEY = 'sgr_v20_save';

  function accountXpNeed(lv) {
    const n = Math.max(1, lv || 1);
    return Math.round(120 + (n - 1) * 90 + Math.pow(n - 1, 1.35) * 35);
  }

  function getAccountBonuses(lv) {
    const n = Math.max(1, lv || 1);
    let atkFlat = 0, hpFlat = 0, spdPct = 0, startScrap = 0, rerolls = 0;
    if (n === 2) { atkFlat = 6; hpFlat = 25; }
    else if (n === 3) { atkFlat = 12; hpFlat = 55; spdPct = 0.04; }
    else if (n === 4) { atkFlat = 20; hpFlat = 90; spdPct = 0.06; startScrap = 10; }
    else if (n >= 5) {
      atkFlat = 20 + (n - 4) * 8;
      hpFlat = 90 + (n - 4) * 35;
      spdPct = Math.min(0.16, 0.06 + (n - 4) * 0.015);
      startScrap = 10 + (n - 4) * 5;
      rerolls = 1 + Math.floor((n - 5) / 5);
    }
    const parts = ['출격 시 초기 무기 특성 선택'];
    if (atkFlat) parts.push(`ATK +${atkFlat}`);
    if (hpFlat) parts.push(`HP +${hpFlat}`);
    if (spdPct) parts.push(`이속 +${Math.round(spdPct * 100)}%`);
    if (startScrap) parts.push(`시작 고철 +${startScrap}`);
    if (rerolls) parts.push(`전투 리롤 +${rerolls}회`);
    return { lv: n, startWeaponPick: true, atkFlat, hpFlat, spdPct, startScrap, rerolls, summary: parts.join(' · ') };
  }

  function itemTierName(slot, grade, isSPlus) {
    const names = {
      weapon:  ['표준 강선포', '고압 레일포', '중장갑 공성포', '아르콘 플라즈마포', '타이탄 공성포', '신화 오메가 주포'],
      optics:  ['광학 조준경', '열화상 FCS', '양자 락온 모듈', '초시공 조준 코어', '아스트랄 FCS', '신화 전지 조준기'],
      servo:   ['유압 서보', '고속 자이로', '전자기 터릿 모터', '제로딜레이 드라이브', '하이퍼 드라이브', '신화 시간가속 서보'],
      armor:   ['강철 장갑판', '복합 세라믹 장갑', '반응형 나노 장갑', '이지스 역장 격벽', '아다만티움 격벽', '신화 차원 방벽'],
      reactor: ['디젤 터빈', '핵융합 셀', '아크 플라즈마 로', '제로포인트 원자로', '특이점 동력로', '신화 무한 원자로'],
      treads:  ['강화 철궤도', '충격 흡수 서스펜션', '자기부상 추진 궤도', '오버드라이브 궤도', '광속 추진궤도', '신화 공간도약 궤도']
    };
    const arr = names[slot] || ['표준 장비'];
    const tierIdx = grade <= 2 ? grade : (grade <= 5 ? 3 : (grade <= 9 ? 4 : 5));
    return (isSPlus && grade >= 3 ? 'S+ ' : '') + arr[tierIdx];
  }

  function makeItem(slot, grade = 0, lv = 1, attr = null, isSPlus = false) {
    const g = Math.max(0, Math.min(10, grade || 0));
    const chosenAttr = (attr && EQ_ATTR_BY_ID[attr]) ? attr : EQ_ATTRS[Math.floor(Math.random() * EQ_ATTRS.length)].id;
    const sPlusFlag = g >= 3 && !!isSPlus;
    const attrMeta = EQ_ATTR_BY_ID[chosenAttr];
    const name = `${attrMeta.label} ${itemTierName(slot, g, sPlusFlag)}`;
    return {
      uid: `eq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      slot,
      grade: g,
      lv,
      attr: chosenAttr,
      isSPlus: sPlusFlag,
      name
    };
  }

  function getItemOptions(item) {
    if (!item) return [];
    const attrId = item.attr || 'aoe';
    const tree = EQ_ATTR_OPTIONS[attrId] || EQ_ATTR_OPTIONS.aoe;
    const useSPlus = !!(item.isSPlus && (item.grade || 0) >= 3);
    const list = (useSPlus ? tree.splus : tree.normal).map(o => ({
      ...o,
      unlocked: (item.grade || 0) >= o.minG,
      isSPlus: useSPlus
    }));
    if (item.slot === 'armor' && attrId === 'support') {
      list.push({
        minG: 3,
        tier: 'S',
        label: '🛡 지원 반응 장갑 고유: 1회 긴급 부활 (HP 50% + 2.2초 무적 + 충격파)',
        stat: { revive: 1 },
        unlocked: (item.grade || 0) >= 3,
        isSPlus: true
      });
    }
    return list;
  }

  function migrateItem(it, fallbackSlot, isLegacyVer = false) {
    if (!it) return makeItem(fallbackSlot || 'weapon', 0, 1);
    const slot = it.slot || fallbackSlot || 'weapon';
    let grade = Math.max(0, Number(it.grade) || 0);
    let isSPlus = !!it.isSPlus;
    if (isLegacyVer) {
      if (grade === 4) { grade = 3; isSPlus = true; }
      else if (grade === 5) { grade = 6; isSPlus = false; }
      else if (grade >= 6) { grade = 10; isSPlus = true; }
    }
    grade = Math.max(0, Math.min(10, grade));
    if (grade < 3) isSPlus = false;
    const lv = Math.max(1, Number(it.lv) || 1);
    const attr = (it.attr && EQ_ATTR_BY_ID[it.attr]) ? it.attr : EQ_ATTRS[Math.floor(Math.random() * EQ_ATTRS.length)].id;
    const attrMeta = EQ_ATTR_BY_ID[attr];
    return {
      uid: it.uid || `eq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      slot,
      grade,
      lv,
      attr,
      isSPlus,
      name: `${attrMeta.label} ${itemTierName(slot, grade, isSPlus)}`
    };
  }

  function defaultSave() {
    const equipped = {};
    const initAttrs = ['aoe', 'sub', 'summon', 'support', 'debuff', 'mobility'];
    EQ_SLOTS.forEach((s, i) => { equipped[s.id] = makeItem(s.id, 0, 1, initAttrs[i % initAttrs.length], false); });
    return {
      mergeVer: 2,
      accountLv: 1,
      accountXp: 0,
      samples: 180,
      blueprints: 12,
      crystals: 0,
      pityS: 0,
      pitySPlus: 0,
      claimedEvents: {},
      unlockedChassis: ['vanguard'],
      selChassis: 'vanguard',
      selStage: 0,
      selDiff: 0,
      cleared: {},
      hangar: { atk: 0, hp: 0, cd: 0, scrap: 0 },
      equipped,
      inventory: [makeItem('weapon', 0, 1, 'aoe', false), makeItem('armor', 0, 1, 'support', false)]
    };
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      const def = defaultSave();
      const isLegacyVer = !parsed.mergeVer || parsed.mergeVer < 2;
      const merged = Object.assign(def, parsed);
      merged.mergeVer = 2;
      merged.accountLv = Math.max(1, Number(parsed.accountLv) || 1);
      merged.accountXp = Math.max(0, Number(parsed.accountXp) || 0);
      merged.crystals = Math.max(0, Number(parsed.crystals) || 0);
      merged.pityS = Math.max(0, Number(parsed.pityS) || 0);
      merged.pitySPlus = Math.max(0, Number(parsed.pitySPlus) || 0);
      merged.claimedEvents = Object.assign({}, parsed.claimedEvents || {});
      const rawUnl = Array.isArray(parsed.unlockedChassis) ? parsed.unlockedChassis : ['vanguard'];
      if (!rawUnl.includes('vanguard')) rawUnl.unshift('vanguard');
      merged.unlockedChassis = rawUnl;
      merged.selChassis = (rawUnl.includes(parsed.selChassis) && CHASSIS.some(c => c.id === parsed.selChassis)) ? parsed.selChassis : CHASSIS[0].id;
      merged.hangar = Object.assign(def.hangar, parsed.hangar || {});
      merged.equipped = Object.assign(def.equipped, parsed.equipped || {});
      EQ_SLOTS.forEach(s => { merged.equipped[s.id] = migrateItem(merged.equipped[s.id], s.id, isLegacyVer); });
      merged.inventory = Array.isArray(parsed.inventory) ? parsed.inventory.map(it => migrateItem(it, null, isLegacyVer)) : def.inventory;
      return merged;
    } catch (_) {
      return defaultSave();
    }
  }

  let SAVE = loadSave();
  function persistSave() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (_) {}
  }

  function itemStatValue(item) {
    if (!item) return 0;
    const slot = EQ_SLOT_BY_ID[item.slot];
    const g = UI.EQ_GRADES[item.grade || 0] || UI.EQ_GRADES[0];
    const sPlusMult = (item.isSPlus && (item.grade || 0) >= 3) ? ((item.grade || 0) >= 10 ? 1.20 : 1.18) : 1.0;
    return Math.round((slot.base + (item.lv - 1) * slot.perLv) * g.mult * sPlusMult);
  }

  // Survivor.io-based Equipment Merge Formula (C->B->A->S/S+->S1->S2->SS->SS1->SS2->SS3->UR)
  function getMergeRecipe(item) {
    if (!item || item.grade >= 10) return null;
    const g = item.grade || 0;
    const sp = !!item.isSPlus;
    const nextG = g + 1;
    const nextLbl = UI.gradeLabel ? UI.gradeLabel(nextG, sp) : `G${nextG}`;
    if (g < 3) {
      const gLbl = UI.gradeLabel ? UI.gradeLabel(g, false) : `G${g}`;
      return {
        nextGrade: nextG, nextIsSPlus: false, needCount: 2, nextLabel: nextLbl,
        ruleDesc: `동일 ${gLbl} 장비 2개 (총 3개)`,
        match: (c) => c.slot === item.slot && c.attr === item.attr && c.grade === g && !c.isSPlus
      };
    }
    if (g === 3) {
      return {
        nextGrade: 4, nextIsSPlus: sp, needCount: 1, nextLabel: nextLbl,
        ruleDesc: '같은 부위 기본 S 1개 (총 2개)',
        match: (c) => c.slot === item.slot && c.grade === 3 && !c.isSPlus
      };
    }
    if (g === 4) {
      return {
        nextGrade: 5, nextIsSPlus: sp, needCount: 2, nextLabel: nextLbl,
        ruleDesc: '같은 부위 기본 S 2개',
        match: (c) => c.slot === item.slot && c.grade === 3 && !c.isSPlus
      };
    }
    if (g === 5) {
      const reqLbl = sp ? 'S2+' : 'S2';
      return {
        nextGrade: 6, nextIsSPlus: sp, needCount: 1, nextLabel: nextLbl,
        ruleDesc: `동일 ${reqLbl} 장비 1개`,
        match: (c) => c.slot === item.slot && c.attr === item.attr && c.grade === 5 && !!c.isSPlus === sp
      };
    }
    if (g >= 6 && g <= 8) {
      return {
        nextGrade: nextG, nextIsSPlus: sp, needCount: 1, nextLabel: nextLbl,
        ruleDesc: '같은 부위 기본 SS 1개',
        match: (c) => c.slot === item.slot && c.grade === 6 && !c.isSPlus
      };
    }
    const reqLbl = sp ? 'SS+' : 'SS';
    return {
      nextGrade: 10, nextIsSPlus: sp, needCount: 2, nextLabel: nextLbl,
      ruleDesc: `동일 ${reqLbl} 장비 2개`,
      match: (c) => c.slot === item.slot && c.attr === item.attr && c.grade === 6 && !!c.isSPlus === sp
    };
  }

  function findMergeCandidates(item, inv) {
    const recipe = getMergeRecipe(item);
    if (!recipe) return { recipe: null, matches: [] };
    const matches = [];
    for (let i = 0; i < inv.length; i++) {
      if (recipe.match(inv[i])) matches.push(i);
    }
    return { recipe, matches };
  }

  // Deterministic Batch Merge (C×3->B, B×3->A, A×3->S only; preserves S/S+ choices)
  function simulateBatchMerge(inv) {
    const pool = inv.map(it => ({ ...it }));
    const created = { 1: 0, 2: 0, 3: 0 };
    let totalMerges = 0;
    let changed = true;
    while (changed) {
      changed = false;
      for (let g = 0; g <= 2; g++) {
        const groups = {};
        for (let i = 0; i < pool.length; i++) {
          const it = pool[i];
          if (it.grade === g && !it.isSPlus) {
            const k = `${it.slot}|${it.attr}`;
            if (!groups[k]) groups[k] = [];
            groups[k].push(i);
          }
        }
        const removeSet = new Set();
        const additions = [];
        for (const k of Object.keys(groups)) {
          const idxs = groups[k];
          const cnt = Math.floor(idxs.length / 3);
          if (cnt > 0) {
            const sample = pool[idxs[0]];
            for (let m = 0; m < cnt * 3; m++) removeSet.add(idxs[m]);
            for (let m = 0; m < cnt; m++) {
              additions.push(makeItem(sample.slot, g + 1, 1, sample.attr, false));
              created[g + 1] = (created[g + 1] || 0) + 1;
              totalMerges++;
            }
            changed = true;
          }
        }
        if (removeSet.size > 0) {
          const nextPool = pool.filter((_, idx) => !removeSet.has(idx));
          pool.length = 0;
          pool.push(...nextPool, ...additions);
        }
      }
    }
    return { pool, created, totalMerges };
  }

  function computeMetaBonuses() {
    const acc = getAccountBonuses(SAVE.accountLv || 1);
    let eqAtk = 0, eqHp = 0, eqCd = 0, eqCrit = 0, eqDr = 0, eqRegen = 0, eqSpd = 0;
    let eqMeleeDmg = 0, eqMeleeDouble = 0, eqMeleeLifesteal = 0;
    let eqAoeMult = 0, eqAoeDmg = 0, eqAoeExtra = 0;
    let eqVulnPct = 0, eqDebuffDur = 0;
    let eqBossDmg = 0, eqCritDmg = 0, eqProjSpd = 0, eqPierce = 0;
    let eqDashCdRed = 0, eqMobDmg = 0;
    let eqSummonDmg = 0, eqDur = 0;
    let eqXp = 0, eqMagnet = 0, eqMaxHpPct = 0, eqRevive = 0;
    let sPlusWeaponAttr = null;

    for (const s of EQ_SLOTS) {
      const it = SAVE.equipped[s.id];
      if (!it) continue;
      const val = itemStatValue(it);
      const g = it.grade || 0;
      if (s.statType === 'atk') eqAtk += val;
      else eqHp += val;
      if (s.id === 'optics') eqCrit += 0.04 + g * 0.025;
      if (s.id === 'servo') eqCd += 0.03 + g * 0.022;
      if (s.id === 'armor') eqDr += 0.03 + g * 0.02;
      if (s.id === 'reactor') eqRegen += 0.6 + g * 0.45;
      if (s.id === 'treads') eqSpd += 0.04 + g * 0.025;
      if (s.id === 'weapon' && it.isSPlus && g >= 3) sPlusWeaponAttr = it.attr;

      const opts = getItemOptions(it);
      for (const o of opts) {
        if (!o.unlocked || !o.stat) continue;
        const st = o.stat;
        if (st.meleeDmg) eqMeleeDmg += st.meleeDmg;
        if (st.meleeDouble) eqMeleeDouble += st.meleeDouble;
        if (st.meleeLifesteal) eqMeleeLifesteal += st.meleeLifesteal;
        if (st.aoeMult) eqAoeMult += st.aoeMult;
        if (st.aoeDmg) eqAoeDmg += st.aoeDmg;
        if (st.aoeExtra) eqAoeExtra += st.aoeExtra;
        if (st.vulnPct) eqVulnPct += st.vulnPct;
        if (st.debuffDur) eqDebuffDur += st.debuffDur;
        if (st.bossDmg) eqBossDmg += st.bossDmg;
        if (st.critDmg) eqCritDmg += st.critDmg;
        if (st.projSpd) eqProjSpd += st.projSpd;
        if (st.pierce) eqPierce += st.pierce;
        if (st.spd) eqSpd += st.spd;
        if (st.dashCdRed) eqDashCdRed += st.dashCdRed;
        if (st.mobDmg) eqMobDmg += st.mobDmg;
        if (st.summonDmg) eqSummonDmg += st.summonDmg;
        if (st.dur) eqDur += st.dur;
        if (st.cdRed) eqCd += st.cdRed;
        if (st.xp) eqXp += st.xp;
        if (st.magnet) eqMagnet += st.magnet;
        if (st.maxHpPct) eqMaxHpPct += st.maxHpPct;
        if (st.revive) eqRevive = 1; // 1부위 한정 1회 긴급 부활
      }
    }
    return {
      acc,
      eqAtk,
      eqHp,
      eqCd,
      eqCrit,
      eqDr,
      eqRegen,
      eqSpd,
      eqMeleeDmg,
      eqMeleeDouble: Math.min(0.45, eqMeleeDouble),
      eqMeleeLifesteal,
      eqAoeMult,
      eqAoeDmg,
      eqAoeExtra: Math.min(3, eqAoeExtra),
      eqVulnPct,
      eqDebuffDur,
      eqBossDmg,
      eqCritDmg,
      eqProjSpd,
      eqPierce,
      eqDashCdRed: Math.min(0.50, eqDashCdRed),
      eqMobDmg,
      eqSummonDmg,
      eqDur,
      eqXp,
      eqMagnet,
      eqMaxHpPct,
      eqRevive,
      sPlusWeaponAttr,
      hangarAtkMult: 1 + (SAVE.hangar.atk || 0) * 0.08,
      hangarHpFlat: (SAVE.hangar.hp || 0) * 18,
      hangarCd: (SAVE.hangar.cd || 0) * 0.03,
      hangarScrapMult: 1 + (SAVE.hangar.scrap || 0) * 0.12
    };
  }

  function rollNormalGrade() {
    const r = Math.random();
    let acc = 0;
    for (let i = 0; i < NORMAL_EQ_ODDS.length; i++) {
      acc += NORMAL_EQ_ODDS[i];
      if (r <= acc) return i;
    }
    return 0;
  }

  function rollPremiumItem() {
    SAVE.pityS = (SAVE.pityS || 0) + 1;
    SAVE.pitySPlus = (SAVE.pitySPlus || 0) + 1;
    let grade = 1, isSPlus = false;
    if (SAVE.pitySPlus >= 50) {
      grade = 3; isSPlus = true;
      SAVE.pitySPlus = 0; SAVE.pityS = 0;
    } else if (SAVE.pityS >= 10) {
      grade = 3; isSPlus = Math.random() < 0.25;
      SAVE.pityS = 0;
      if (isSPlus) SAVE.pitySPlus = 0;
    } else {
      const r = Math.random();
      let acc = 0;
      for (const row of PREMIUM_EQ_TABLE) {
        acc += row.prob;
        if (r <= acc) { grade = row.grade; isSPlus = row.isSPlus; break; }
      }
      if (grade >= 3) SAVE.pityS = 0;
      if (isSPlus) SAVE.pitySPlus = 0;
    }
    const slot = EQ_SLOTS[Math.floor(Math.random() * EQ_SLOTS.length)].id;
    return makeItem(slot, grade, 1, null, isSPlus);
  }

  // ===========================================================================
  // 5. Runtime Game State
  // ===========================================================================
  const TOTAL_RUN_SEC = 1200; // 20:00
  const WAVE_DUR = 120;       // 10 seamless waves (no mid-run workshop!)
  const MAX_ATK_SLOTS = 6;
  const MAX_SUP_SLOTS = 6;
  const TEST_MODE = location.search.includes('test=1');
  const INFINITE_TEST_CRYSTALS = 999999999;

  let G = null;
  let paused = true;
  let gameSpeed = 1.0;
  let activeTab = 'deploy';
  let stageChapterFilter = 'all';
  let selectedEqSlot = 'weapon';
  let codexTypeFilter = 'all';
  let codexAttrFilter = 'all';
  let eqCodexAttr = 'melee';
  let showEqCodex = false;
  let testModeActive = TEST_MODE || !!SAVE.testMode;

  function enforceTestInfiniteGems() {
    if (!testModeActive) return;
    if ((SAVE.crystals || 0) < INFINITE_TEST_CRYSTALS) {
      if (typeof SAVE.normalCrystals !== 'number') SAVE.normalCrystals = SAVE.crystals || 0;
      SAVE.crystals = INFINITE_TEST_CRYSTALS;
    }
  }
  function setTestModeActive(on, silent = false) {
    testModeActive = !!on;
    SAVE.testMode = testModeActive;
    if (testModeActive) {
      if ((SAVE.crystals || 0) < INFINITE_TEST_CRYSTALS) {
        SAVE.normalCrystals = SAVE.crystals || 0;
      }
      SAVE.crystals = INFINITE_TEST_CRYSTALS;
      if (!silent) showToast('🧪 테스트 모드 ON — 💎 보석(크리스탈) 무한 활성화!', 2400);
    } else {
      SAVE.crystals = typeof SAVE.normalCrystals === 'number' ? SAVE.normalCrystals : 0;
      if (!silent) showToast('🧪 테스트 모드 OFF — 일반 보석 보유량으로 복원되었습니다.', 2200);
    }
    persistSave();
  }
  enforceTestInfiniteGems();

  const keys = {};
  let mouseX = W / 2, mouseY = H / 2;

  function makeBuildDerived(g) {
    const sup = g.supTraits;
    const meta = g.meta;
    const acc = meta.acc || getAccountBonuses(1);
    const lvAtkMult = 1 + (g.level - 1) * 0.06; // Level-up base growth: +6% ATK per level
    const cdRed = Math.min(0.65, (sup.sup_cd || 0) * 0.08 + meta.eqCd + meta.hangarCd);
    const dr = Math.min(0.60, (sup.sup_armor || 0) * 0.07 + meta.eqDr);
    return {
      atk: Math.round((g.ch.atk + meta.eqAtk + acc.atkFlat) * meta.hangarAtkMult * (1 + (meta.eqMobDmg || 0) * 0.35) * lvAtkMult),
      aoeMult: 1 + (sup.sup_aoe || 0) * 0.14 + (meta.eqAoeMult || 0) + (g.ch.aoeBonus || 0),
      aoeDmgMult: 1 + (sup.sup_blast || 0) * 0.12 + (meta.eqAoeDmg || 0),
      aoeExtra: meta.eqAoeExtra || 0,
      cdMult: 1 - cdRed,
      dashCdSec: Math.max(1.6, 4.2 * (1 - Math.min(0.65, (sup.sup_crit || 0) * 0.10 + (meta.eqDashCdRed || 0)))),
      regenPct: (sup.sup_regen || 0) * 0.014,
      regenFlat: meta.eqRegen,
      magnetR: 118 * (1 + (sup.sup_magnet || 0) * 0.30 + (meta.eqMagnet || 0) + (g.ch.magnetBonus || 0)),
      durMult: 1 + (sup.sup_dur || 0) * 0.16 + (meta.eqDur || 0),
      debuffDurMult: 1 + (sup.sup_vuln || 0) * 0.15 + (meta.eqDebuffDur || 0),
      vulnMult: 1 + (sup.sup_vuln || 0) * 0.10 + (meta.eqVulnPct || 0),
      xpMult: 1 + (sup.sup_xp || 0) * 0.12 + (meta.eqXp || 0),
      projSpdMult: 1 + (sup.sup_projspd || 0) * 0.16 + (meta.eqProjSpd || 0),
      scrapMult: (1 + (sup.sup_scrap || 0) * 0.14) * meta.hangarScrapMult,
      spdMult: 1 + (sup.sup_spd || 0) * 0.10 + meta.eqSpd + acc.spdPct,
      dr,
      maxHpMult: 1 + (sup.sup_maxhp || 0) * 0.16 + (meta.eqMaxHpPct || 0),
      pierceBonus: (sup.sup_pierce || 0) + (meta.eqPierce || 0),
      critChance: Math.min(0.65, 0.08 + (sup.sup_crit || 0) * 0.07 + meta.eqCrit),
      critMult: 1.65 + (meta.eqCritDmg || 0),
      bossDmgMult: 1 + (meta.eqBossDmg || 0),
      meleeDmgMult: 1 + (sup.sup_melee || 0) * 0.15 + (meta.eqMeleeDmg || 0),
      meleeDoubleChance: meta.eqMeleeDouble || 0,
      meleeLifesteal: meta.eqMeleeLifesteal || 0,
      summonDmgMult: 1 + (meta.eqSummonDmg || 0),
      meleeReach: Math.min(1.6, ((g.atkTraits.blade || 0) - 1) * 0.18 + (g.evos.blade ? 0.55 : 0) + (sup.sup_aoe || 0) * 0.12 + (sup.sup_melee || 0) * 0.08)
    };
  }

  function recalcStats(g, healRatio = false) {
    const oldMax = g.maxHp || 1;
    g.build = makeBuildDerived(g);
    const acc = g.meta.acc || getAccountBonuses(1);
    const baseHp = g.ch.hp + g.meta.eqHp + g.meta.hangarHpFlat + acc.hpFlat + (g.level - 1) * 10; // +10 Max HP per level
    g.maxHp = Math.round(baseHp * g.build.maxHpMult);
    if (healRatio) {
      g.hp = Math.min(g.maxHp, g.hp + Math.max(0, g.maxHp - oldMax));
    } else {
      g.hp = Math.min(g.maxHp, g.hp);
    }
    syncAllies(g);
  }

  function syncAllies(g) {
    const lv = g.atkTraits.drone || 0;
    const want = lv <= 0 ? 0 : (g.evos.drone ? 4 : Math.min(3, 1 + Math.floor(lv / 2)));
    while (g.allies.length < want) {
      const a = (g.allies.length / Math.max(1, want)) * Math.PI * 2;
      g.allies.push({ x: g.x + Math.cos(a) * 65, y: g.y + Math.sin(a) * 65, ang: a, fireCd: 0.25 });
    }
    if (g.allies.length > want) g.allies.length = want;
  }

  // Procedural infinite environment chunk streaming (zero world boundaries!)
  const ENV_CHUNK_SIZE = 540;
  function streamEnvChunks(g) {
    const cx = Math.floor(g.x / ENV_CHUNK_SIZE);
    const cy = Math.floor(g.y / ENV_CHUNK_SIZE);
    if (cx === g.lastChunkX && cy === g.lastChunkY) return;
    g.lastChunkX = cx;
    g.lastChunkY = cy;
    const st = STAGES[g.stageIdx] || STAGES[0];
    const seed = g.terrain.seed;
    const objs = [];
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const gx = cx + dx;
        const gy = cy + dy;
        const hBase = Math.imul(gx, 73856093) ^ Math.imul(gy, 19349663) ^ Math.imul(seed, 83492791);
        const count = 2 + (Math.abs(hBase) % 2);
        for (let i = 0; i < count; i++) {
          const h1 = Math.imul(hBase + i * 97, 2654435761) >>> 0;
          const h2 = Math.imul(h1 ^ 0x5bd1e995, 1597334677) >>> 0;
          const wx = gx * ENV_CHUNK_SIZE + ((h1 % 1000) / 1000) * (ENV_CHUNK_SIZE - 80) + 40;
          const wy = gy * ENV_CHUNK_SIZE + ((h2 % 1000) / 1000) * (ENV_CHUNK_SIZE - 80) + 40;
          // Keep spawn origin & rivers clear
          if (Math.hypot(wx, wy) < 160) continue;
          const rv = TERRAIN.getNearestRiverInfo(wx, wy, seed);
          if (rv.dist < 135) continue;
          const type = st.env[(h1 >>> 8) % st.env.length];
          const scale = 10 + ((h2 >>> 12) % 6);
          const rot = ((h1 >>> 16) % 628) / 100;
          objs.push({ id: `${gx}_${gy}_${i}`, x: wx, y: wy, type, scale, rot, r: scale * 2.1 });
        }
      }
    }
    g.envObjs = objs;
  }

  // Infinite open-world landmarks / POIs (Supply Outposts, Radar Relays, Mountain Peaks, Bridges)
  function streamOpenWorldPois(g) {
    if (!TERRAIN.getOpenWorldPoisInRange) return;
    const dx = g.x - g.lastPoiX;
    const dy = g.y - g.lastPoiY;
    if (dx * dx + dy * dy < 360 * 360 && g.pois.length > 0) return;
    g.lastPoiX = g.x;
    g.lastPoiY = g.y;
    g.pois = TERRAIN.getOpenWorldPoisInRange(g.x, g.y, 2600, g.terrain.seed);
  }

  function startRun(openTest = false) {
    const ch = CHASSIS.find(c => c.id === SAVE.selChassis) || CHASSIS[0];
    const st = STAGES[SAVE.selStage] || STAGES[0];
    const diff = DIFFS[SAVE.selDiff] || DIFFS[0];
    const meta = computeMetaBonuses();

    G = {
      ch,
      stageIdx: st.id,
      st,
      diff,
      meta,
      terrain: { seed: st.seed },
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      ang: 0,
      turAng: 0,
      bladeAng: 0,
      radarAng: 0,
      camX: -W / 2,
      camY: -H / 2,
      hp: 100,
      maxHp: 100,
      level: 1,
      xp: 0,
      xpNeed: 36,
      scrap: meta.acc ? meta.acc.startScrap : 0,
      rerollsLeft: meta.acc ? meta.acc.rerolls : 0,
      revivesLeft: meta.eqRevive || 0,
      sPlusWeaponAttr: meta.sPlusWeaponAttr || null,
      kills: 0,
      elapsed: 0,
      wave: 1,
      dashCharges: 2,
      maxDash: 2,
      dashCd: 0,
      dashActive: 0,
      invuln: 0.4,
      hitFlash: 0,
      playerSlowT: 0,
      godMode: !!openTest,
      shakeT: 0,
      shakeX: 0,
      shakeY: 0,
      tTread: 0,
      tSpawn: 0.4,
      tRegen: 0,
      tForcefield: 0,
      weaponTimers: {},
      bladeSwingT: 0,
      bladeSwingDir: 1,
      bladeSwingBase: 0,
      atkTraits: { [ch.startAtk]: 1 },
      supTraits: {},
      evos: {},
      bossFlags: { m5: false, m10: false, m15: false, m20: false },
      enemies: [],
      allies: [],
      bullets: [],
      eBullets: [],
      enemyZones: [],
      mines: [],
      props: [],
      orbs: [],
      chests: [],
      molotovZones: [],
      lightningBolts: [],
      bladeArcs: [],
      treads: [],
      fx: [],
      envObjs: [],
      pois: [],
      visitedPois: new Set(),
      lastChunkX: 999999,
      lastChunkY: 999999,
      lastPoiX: 1e9,
      lastPoiY: 1e9,
      radarBoostT: 0,
      globalMagnetT: 0,
      radarWide: false,
      build: null,
      over: false
    };

    recalcStats(G, false);
    G.hp = G.maxHp;
    streamEnvChunks(G);
    streamOpenWorldPois(G);
    radarCacheState.valid = false;

    if (glRenderer) glRenderer.clear();
    overlay.classList.add('hidden');
    paused = false;
    if (openTest && !testModeActive) setTestModeActive(true, true);
    const jb = $('jumpBtn');
    if (jb) jb.style.display = (TEST_MODE || testModeActive) ? 'inline-block' : 'none';
    if (openTest) {
      toggleTestDrawer(true);
      showToast(`🧪 테스트장 출격! ${st.name} · 💎 보석 무한 · 무적 ON`, 3200);
    } else {
      toggleTestDrawer(false);
      showToast(`출격! ${st.name} (${st.planet || ''}) [${diff.label}]`, 2800);
      openLevelUpModal(G, true);
    }
    updateHud();
  }

  // ===========================================================================
  // 6. Combat & 12 Attack Weapons + 12 EVO Ultimates
  // ===========================================================================
  function findNearestEnemy(g, x, y, maxDist = 900) {
    let best = null, bestD = maxDist * maxDist;
    for (let i = 0; i < g.enemies.length; i++) {
      const e = g.enemies[i];
      const d2 = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d2 < bestD) { bestD = d2; best = e; }
    }
    return best;
  }

  function dealDamage(g, e, rawDmg, color = '#fde047', knock = 0, srcX = g.x, srcY = g.y, opts = null) {
    if (!e || e.hp <= 0) return;
    const tInfo = TERRAIN.getTerrainInfo(g.x, g.y, g.terrain.seed);
    const crit = Math.random() < g.build.critChance;
    const baseArmorM = e.gimmick === 'shield' ? 0.55 : (e.gimmick === 'laser_cross' ? 0.70 : 1.0);
    const aegisM = (e.shieldT && e.shieldT > 0) ? 0.60 : 1.0;
    const shieldMult = baseArmorM * aegisM;
    const bossMult = e.boss ? (g.build.bossDmgMult || 1) : 1.0;
    const vulnMult = (e.slowT > 0 || e.vulnT > 0) ? (g.build.vulnMult || 1) : 1.0;
    if (g.build.vulnMult > 1 && opts && opts.isDebuff) {
      e.vulnT = Math.max(e.vulnT || 0, 3.0 * (g.build.debuffDurMult || 1));
    }
    const isMelee = !!(opts && opts.isMelee);
    const isSummon = !!(opts && opts.isSummon);
    const meleeMult = isMelee ? (g.build.meleeDmgMult || 1) : 1.0;
    const summonMult = isSummon ? (g.build.summonDmgMult || 1) : 1.0;
    const critMult = crit ? (g.build.critMult || 1.65) : 1;
    const dmg = Math.max(1, Math.round(rawDmg * tInfo.dmgMult * shieldMult * bossMult * vulnMult * meleeMult * summonMult * critMult));
    e.hp -= dmg;
    e.flash = 0.11;
    if (isMelee && g.build.meleeLifesteal > 0 && g.hp < g.maxHp) {
      g.hp = Math.min(g.maxHp, g.hp + g.build.meleeLifesteal);
    }
    if (knock > 0 && !e.boss) {
      const a = Math.atan2(e.y - srcY, e.x - srcX);
      const km = e.gimmick === 'shield' ? 0.35 : 1.0;
      e.x += Math.cos(a) * knock * km;
      e.y += Math.sin(a) * knock * km;
    }
    if (g.fx.length < 180) {
      g.fx.push({ t: 'txt', x: e.x + (Math.random() - 0.5) * 18, y: e.y - 12, txt: crit ? `${dmg}!` : `${dmg}`, col: crit ? '#fb923c' : color, life: 0.42, max: 0.42 });
    }
    if (e.hp <= 0) {
      onEnemyKilled(g, e);
      return;
    }
    // Melee S+ Option: Double-hit proc with recursion guard
    if (isMelee && !(opts && opts.isDouble) && g.build.meleeDoubleChance > 0 && Math.random() < g.build.meleeDoubleChance) {
      dealDamage(g, e, rawDmg * 0.85, '#f87171', 4, srcX, srcY, { ...opts, isDouble: true });
    }
  }

  function explodeAoe(g, x, y, r, dmg, col = '#fb923c', isChain = false) {
    const rad = r * g.build.aoeMult;
    const finalDmg = dmg * (g.build.aoeDmgMult || 1);
    g.fx.push({ t: 'ring', x, y, r: rad, col, life: 0.30, max: 0.30 });
    playSfx('boom');
    for (let i = g.enemies.length - 1; i >= 0; i--) {
      const e = g.enemies[i];
      if (Math.hypot(e.x - x, e.y - y) <= rad + e.r) {
        dealDamage(g, e, finalDmg, col, 10, x, y);
      }
    }
    // AOE S+/UR Option: Extra chain explosions with recursion guard
    if (!isChain && g.build.aoeExtra > 0) {
      for (let c = 0; c < g.build.aoeExtra; c++) {
        const ca = (c / g.build.aoeExtra) * Math.PI * 2 + Math.random() * 0.8;
        const dist = Math.min(48, rad * 0.45);
        explodeAoe(g, x + Math.cos(ca) * dist, y + Math.sin(ca) * dist, r * 0.72, dmg * 0.55, '#fb923c', true);
      }
    }
  }

  function onEnemyKilled(g, e) {
    g.kills++;
    const scrapGain = Math.round((e.boss ? 45 : (e.elite ? 10 : 2)) * g.build.scrapMult);
    g.scrap += scrapGain;
    // Drop XP orbs
    const orbCount = e.boss ? 8 : (e.elite ? 3 : 1);
    for (let i = 0; i < orbCount; i++) {
      g.orbs.push({
        x: e.x + (Math.random() - 0.5) * 32,
        y: e.y + (Math.random() - 0.5) * 32,
        xp: Math.round((e.xp || 10) / orbCount),
        big: e.boss || e.elite
      });
    }
    g.fx.push({ t: 'ring', x: e.x, y: e.y, r: e.boss ? 115 : 42, col: e.boss ? '#f43f5e' : '#fb923c', life: 0.36, max: 0.36 });

    // Prism Splitter / Brood Spitter / Hive Carrier death gimmicks
    if (e.gimmick === 'split' && !e.isSplitChild && g.enemies.length < 260) {
      for (let k = 0; k < 2; k++) {
        const ang = Math.random() * Math.PI * 2;
        const chHp = Math.max(12, Math.round(e.maxHp * 0.34));
        g.enemies.push({
          x: e.x + Math.cos(ang) * 20, y: e.y + Math.sin(ang) * 20,
          r: 10, scale: 4.8, hp: chHp, maxHp: chHp,
          spd: e.spd * 1.25, dmg: Math.max(4, Math.round(e.dmg * 0.65)), xp: 4,
          elite: false, ranged: false, boss: false, isSplitChild: true, flying: true,
          model: 'prism', gimmick: 'standard', tint: 0xc084fc,
          fireCd: 999, gimmickCd: 999, ang: 0, turAng: 0, flash: 0
        });
      }
    } else if (e.gimmick === 'acid_pool') {
      g.enemyZones.push({ x: e.x, y: e.y, r: 58, dmg: e.dmg * 0.55, kind: 'acid', col: 0xff1e42, life: 2.6, max: 2.6, tickCd: 0.25 });
    } else if (e.gimmick === 'brood_spawn' && !e.isSplitChild && g.enemies.length < 260) {
      for (let k = 0; k < 2; k++) {
        spawnEnemy(g, 'normal', 'xeno_larva', e.x + (k ? 22 : -22), e.y + (k ? -18 : 18));
      }
    }

    if (e.boss) {
      if (e.bossTier === 'final') {
        finishRun(true);
        return;
      }
      // Mid-Boss (5m / 15m) => 3-Roll Lucky Chest; Elite Boss (10m) => 5-Roll Jackpot Chest
      const rolls = e.bossTier === 'elite' ? 5 : 3;
      g.chests.push({ x: e.x, y: e.y, rolls, label: rolls >= 5 ? '★ 5회 잭팟 상자' : '★ 3회 보스 상자' });
      showToast(`보스 격파! ${rolls}회 다중 강화·융합 보물상자 드랍!`, 3200);
      playSfx('chest');
    }
  }

  function fireWeapons(g, dt) {
    const atk = g.build.atk;
    const cdM = g.build.cdMult;
    const spdM = g.build.projSpdMult;
    const aoeM = g.build.aoeMult;
    const durM = g.build.durMult;
    const pierceB = g.build.pierceBonus;
    const target = findNearestEnemy(g, g.x, g.y, 760);
    if (target) {
      g.turAng = Math.atan2(target.y - g.y, target.x - g.x);
    }

    const tick = (id, baseCd) => {
      g.weaponTimers[id] = (g.weaponTimers[id] || 0) - dt;
      if (g.weaponTimers[id] <= 0) {
        g.weaponTimers[id] = Math.max(0.08, baseCd * cdM);
        return true;
      }
      return false;
    };

    // 1. he_cannon (고폭 주포 / EVO: 시즈 저거너트포)
    if (g.atkTraits.he_cannon) {
      const lv = g.atkTraits.he_cannon;
      const evo = !!g.evos.he_cannon;
      if (tick('he_cannon', evo ? 0.92 : Math.max(0.75, 1.38 - lv * 0.09))) {
        const cnt = evo ? 3 : (lv >= 4 ? 2 : 1);
        for (let i = 0; i < cnt; i++) {
          const sp = (i - (cnt - 1) / 2) * 0.18;
          const a = g.turAng + sp;
          const spd = (evo ? 520 : 440) * spdM;
          g.bullets.push({
            kind: 'shell', x: g.x, y: g.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            r: evo ? 12 : 8, dmg: atk * (evo ? 2.85 : 1.35 + lv * 0.28),
            aoe: evo ? 115 : 58 + lv * 8, pierce: pierceB, life: 1.8, boosted: evo, cluster: evo
          });
        }
      }
    }

    // 2. gatling (동축 개틀링 / EVO: 쿼드 벌컨 폭풍)
    if (g.atkTraits.gatling) {
      const lv = g.atkTraits.gatling;
      const evo = !!g.evos.gatling;
      if (tick('gatling', evo ? 0.095 : Math.max(0.14, 0.28 - lv * 0.028))) {
        const cnt = evo ? 4 : (1 + Math.floor(lv / 2));
        for (let i = 0; i < cnt; i++) {
          const sp = (i - (cnt - 1) / 2) * 0.09 + (Math.random() - 0.5) * 0.05;
          const a = g.turAng + sp;
          const spd = 680 * spdM;
          g.bullets.push({
            kind: 'mg', x: g.x, y: g.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            r: 5, dmg: atk * (evo ? 0.92 : 0.48 + lv * 0.10),
            aoe: 0, pierce: (evo ? 2 : 0) + pierceB, life: 1.25, boosted: evo
          });
        }
      }
    }

    // 3. blade (포신 플라즈마검 / EVO: 엑스칼리버 검기) — Physical barrel swing!
    if (g.atkTraits.blade) {
      const lv = g.atkTraits.blade;
      const evo = !!g.evos.blade;
      if (tick('blade', evo ? 0.62 : Math.max(0.68, 1.15 - lv * 0.08))) {
        g.bladeSwingT = 0.24;
        g.bladeSwingDir *= -1;
        g.bladeSwingBase = g.turAng;
        const reach = (evo ? 175 : 112 + lv * 14) * aoeM;
        const arcHalf = evo ? 1.55 : 1.05;
        g.bladeArcs.push({ x: g.x, y: g.y, ang: g.turAng, r: reach, arc: arcHalf, evo, life: 0.22, max: 0.22 });
        let hits = 0;
        for (let i = g.enemies.length - 1; i >= 0; i--) {
          const e = g.enemies[i];
          const d = Math.hypot(e.x - g.x, e.y - g.y);
          if (d <= reach + e.r) {
            let da = Math.atan2(e.y - g.y, e.x - g.x) - g.turAng;
            while (da > Math.PI) da -= Math.PI * 2;
            while (da < -Math.PI) da += Math.PI * 2;
            if (Math.abs(da) <= arcHalf) {
              dealDamage(g, e, atk * (evo ? 2.65 : 1.45 + lv * 0.28), '#38bdf8', 22, g.x, g.y, { isMelee: true });
              hits++;
            }
          }
        }
        if (evo && hits > 0) g.hp = Math.min(g.maxHp, g.hp + Math.min(18, hits * 3));
        // Launch crescent sword wave at Lv.3+ or EVO
        if (lv >= 3 || evo) {
          const waves = evo ? 3 : 1;
          for (let w = 0; w < waves; w++) {
            const wa = g.turAng + (w - (waves - 1) / 2) * 0.26;
            const spd = 540 * spdM;
            g.bullets.push({
              kind: 'wave', wave: true, x: g.x, y: g.y, vx: Math.cos(wa) * spd, vy: Math.sin(wa) * spd,
              r: evo ? 22 : 15, dmg: atk * (evo ? 1.95 : 0.95 + lv * 0.16),
              aoe: 0, pierce: (evo ? 9 : 3) + pierceB, life: 1.1 * durM, boosted: evo
            });
          }
        }
      }
    }

    // 4. drone (자율 타격 드론 / EVO: 디스트로이어 편대)
    if (g.atkTraits.drone && g.allies.length) {
      const lv = g.atkTraits.drone;
      const evo = !!g.evos.drone;
      for (let i = 0; i < g.allies.length; i++) {
        const al = g.allies[i];
        al.ang += dt * (evo ? 2.4 : 1.7);
        const orbitR = evo ? 86 : 68;
        al.x = g.x + Math.cos(al.ang + (i * Math.PI * 2) / g.allies.length) * orbitR;
        al.y = g.y + Math.sin(al.ang + (i * Math.PI * 2) / g.allies.length) * orbitR;
        al.fireCd -= dt;
        if (al.fireCd <= 0) {
          al.fireCd = Math.max(0.18, (evo ? 0.24 : 0.56 - lv * 0.05) * cdM);
          const t = findNearestEnemy(g, al.x, al.y, 520);
          if (t) {
            const a = Math.atan2(t.y - al.y, t.x - al.x);
            const spd = 560 * spdM;
            g.bullets.push({
              kind: evo ? 'missile' : 'ally', x: al.x, y: al.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
              r: evo ? 9 : 5, dmg: atk * (evo ? 1.45 : 0.65 + lv * 0.14),
              aoe: evo ? 52 : 0, pierce: pierceB, life: 1.35, boosted: evo, homing: evo, isSummon: true
            });
          }
          if (evo && g.hp < g.maxHp) g.hp = Math.min(g.maxHp, g.hp + 0.6);
        }
      }
    }

    // 5. orbital_saw (회전 톱날 위성 / EVO: 무한 수호자 톱날)
    if (g.atkTraits.orbital_saw) {
      const lv = g.atkTraits.orbital_saw;
      const evo = !!g.evos.orbital_saw;
      const sawCount = evo ? 6 : 1 + lv;
      const sawR = (evo ? 128 : 96 + lv * 6) * aoeM;
      const active = evo || ((g.elapsed % (5.2 * cdM)) < (3.0 * durM));
      g._sawState = { active, count: sawCount, r: sawR, evo, ang: g.elapsed * (evo ? 4.8 : 3.2 * spdM) };
      if (active) {
        for (let s = 0; s < sawCount; s++) {
          const sa = g._sawState.ang + (s * Math.PI * 2) / sawCount;
          const sx = g.x + Math.cos(sa) * sawR;
          const sy = g.y + Math.sin(sa) * sawR;
          for (let i = g.enemies.length - 1; i >= 0; i--) {
            const e = g.enemies[i];
            if ((e._sawCd || 0) <= 0 && Math.hypot(e.x - sx, e.y - sy) <= 22 + e.r) {
              e._sawCd = evo ? 0.18 : 0.30;
              dealDamage(g, e, atk * (evo ? 1.45 : 0.72 + lv * 0.16), '#94a3b8', evo ? 20 : 12, sx, sy, { isMelee: true });
            }
          }
        }
      }
    } else {
      g._sawState = null;
    }

    // 6. lightning (테슬라 낙뢰 코일 / EVO: 슈퍼셀 썬더스톰)
    if (g.atkTraits.lightning) {
      const lv = g.atkTraits.lightning;
      const evo = !!g.evos.lightning;
      if (tick('lightning', evo ? 0.65 : Math.max(0.85, 1.85 - lv * 0.16))) {
        const strikes = (evo ? 6 : 1 + lv) + pierceB;
        const pool = g.enemies.filter(e => Math.hypot(e.x - g.x, e.y - g.y) < 560);
        for (let k = 0; k < strikes && pool.length > 0; k++) {
          const e = pool[Math.floor(Math.random() * pool.length)];
          g.lightningBolts.push({ x: e.x, y: e.y, evo, life: 0.24, max: 0.24 });
          explodeAoe(g, e.x, e.y, evo ? 68 : 44, atk * (evo ? 2.25 : 1.2 + lv * 0.24), evo ? '#c084fc' : '#38bdf8');
        }
      }
    }

    // 7. drill (관통 레일 드릴 / EVO: 휘파람 화살)
    if (g.atkTraits.drill) {
      const lv = g.atkTraits.drill;
      const evo = !!g.evos.drill;
      if (tick('drill', evo ? 0.78 : Math.max(0.95, 1.95 - lv * 0.16))) {
        const cnt = evo ? 4 : Math.min(3, 1 + Math.floor(lv / 2));
        for (let i = 0; i < cnt; i++) {
          const a = g.turAng + (i - (cnt - 1) / 2) * 0.38;
          const spd = (evo ? 760 : 580) * spdM;
          g.bullets.push({
            kind: 'drill', x: g.x, y: g.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            r: evo ? 10 : 7, dmg: atk * (evo ? 2.1 : 1.05 + lv * 0.22),
            aoe: 0, pierce: 99, life: (evo ? 3.2 : 2.1) * durM, boosted: evo, homing: evo
          });
        }
      }
    }

    // 8. molotov (네이팜 소이탄 / EVO: 연료통 지옥불)
    if (g.atkTraits.molotov) {
      const lv = g.atkTraits.molotov;
      const evo = !!g.evos.molotov;
      if (tick('molotov', evo ? 1.55 : Math.max(1.4, 2.7 - lv * 0.22))) {
        const cnt = evo ? 6 : Math.min(5, 1 + lv);
        for (let i = 0; i < cnt; i++) {
          const a = (i / cnt) * Math.PI * 2 + g.elapsed;
          const dist = evo ? 135 : 110 + Math.random() * 90;
          g.molotovZones.push({
            x: g.x + Math.cos(a) * dist,
            y: g.y + Math.sin(a) * dist,
            r: (evo ? 84 : 52 + lv * 6) * aoeM,
            dmg: atk * (evo ? 1.15 : 0.45 + lv * 0.12),
            life: (evo ? 4.4 : 3.2) * durM,
            tickCd: 0,
            evo
          });
        }
      }
    }

    // 9. boomerang (자이로 부메랑 / EVO: 자기장 다트 폭풍)
    if (g.atkTraits.boomerang) {
      const lv = g.atkTraits.boomerang;
      const evo = !!g.evos.boomerang;
      if (tick('boomerang', evo ? 0.85 : Math.max(1.0, 1.9 - lv * 0.15))) {
        const cnt = evo ? 4 : Math.min(3, 1 + Math.floor(lv / 2));
        for (let i = 0; i < cnt; i++) {
          const a = g.turAng + (i * Math.PI * 2) / cnt;
          const spd = 480 * spdM;
          g.bullets.push({
            kind: 'boomerang', x: g.x, y: g.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            r: evo ? 18 : 13, dmg: atk * (evo ? 1.95 : 1.0 + lv * 0.22),
            aoe: 0, pierce: 99, life: 2.2 * durM, boosted: evo, ret: true, age: 0
          });
        }
      }
    }

    // 10. forcefield (역장 펄스 생성기 / EVO: 압력 중력 역장)
    if (g.atkTraits.forcefield) {
      const lv = g.atkTraits.forcefield;
      const evo = !!g.evos.forcefield;
      const ffR = (evo ? 182 : 108 + lv * 14) * aoeM;
      g._ffRadius = ffR;
      g.tForcefield -= dt;
      if (g.tForcefield <= 0) {
        g.tForcefield = (evo ? 0.24 : 0.42) * cdM;
        for (let i = g.enemies.length - 1; i >= 0; i--) {
          const e = g.enemies[i];
          if (Math.hypot(e.x - g.x, e.y - g.y) <= ffR + e.r) {
            e.slowT = (evo ? 1.2 : 0.65) * (g.build.debuffDurMult || 1);
            dealDamage(g, e, atk * (evo ? 0.92 : 0.34 + lv * 0.11), '#4ade80', 0, g.x, g.y, { isDebuff: true });
          }
        }
      }
    } else {
      g._ffRadius = 0;
    }

    // 11. missile (유도 로켓 포드 / EVO: 샤크마우스 포격)
    if (g.atkTraits.missile) {
      const lv = g.atkTraits.missile;
      const evo = !!g.evos.missile;
      if (tick('missile', evo ? 1.05 : Math.max(1.1, 2.2 - lv * 0.18))) {
        const cnt = evo ? 6 : 1 + lv;
        for (let i = 0; i < cnt; i++) {
          const a = g.turAng + (i - (cnt - 1) / 2) * 0.28;
          const spd = (evo ? 500 : 410) * spdM;
          g.bullets.push({
            kind: 'missile', x: g.x, y: g.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            r: evo ? 11 : 8, dmg: atk * (evo ? 2.4 : 1.15 + lv * 0.25),
            aoe: evo ? 92 : 56 + lv * 6, pierce: pierceB, life: 2.3, boosted: evo, homing: true
          });
        }
      }
    }

    // 12. laser (궤도 위성 레이저 / EVO: 아르콘 소멸 광선)
    if (g.atkTraits.laser) {
      const lv = g.atkTraits.laser;
      const evo = !!g.evos.laser;
      if (tick('laser', evo ? 1.45 : Math.max(1.6, 3.0 - lv * 0.24))) {
        const beams = (evo ? 5 : 1 + Math.floor(lv / 2)) + Math.min(2, pierceB);
        for (let b = 0; b < beams; b++) {
          const pick = g.enemies.length ? g.enemies[Math.floor(Math.random() * g.enemies.length)] : null;
          const bx = pick ? pick.x : g.x + (Math.random() - 0.5) * 320;
          const by = pick ? pick.y : g.y + (Math.random() - 0.5) * 260;
          g.fx.push({ t: 'beam', x: bx, y: by, col: evo ? '#e879f9' : '#facc15', life: 0.42, max: 0.42 });
          explodeAoe(g, bx, by, evo ? 105 : 64 + lv * 8, atk * (evo ? 3.2 : 1.6 + lv * 0.34), evo ? '#e879f9' : '#facc15');
        }
      }
    }

    // 13. shock_dash (음속 충격파 포드 / EVO: 하이퍼 소닉 버스트)
    if (g.atkTraits.shock_dash) {
      const lv = g.atkTraits.shock_dash;
      const evo = !!g.evos.shock_dash;
      if (tick('shock_dash', evo ? 0.95 : Math.max(1.15, 2.2 - lv * 0.18))) {
        const cnt = evo ? 6 : Math.min(4, 1 + Math.floor((lv + 1) / 2));
        const baseAng = (Math.hypot(g.vx || 0, g.vy || 0) > 10) ? Math.atan2(g.vy, g.vx) : g.turAng;
        const spd = (evo ? 580 : 470) * spdM;
        for (let i = 0; i < cnt; i++) {
          const a = evo ? (baseAng + (i * Math.PI * 2) / cnt) : (baseAng + (i - (cnt - 1) / 2) * 0.36);
          g.bullets.push({
            kind: 'wave', x: g.x, y: g.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            r: evo ? 20 : 14 + lv, dmg: atk * (evo ? 2.15 : 1.05 + lv * 0.24),
            aoe: evo ? 56 : 36, pierce: (evo ? 6 : 2 + lv) + pierceB, life: 1.15 * durM, boosted: evo
          });
        }
      }
    }

    // 14. turret_pod (자동 포탑 비콘 / EVO: 이지스 화력 거점)
    if (g.atkTraits.turret_pod) {
      const lv = g.atkTraits.turret_pod;
      const evo = !!g.evos.turret_pod;
      if (tick('turret_pod', evo ? 0.85 : Math.max(1.05, 2.1 - lv * 0.18))) {
        const shots = (evo ? 8 : 3 + lv) + Math.min(2, pierceB);
        const sm = g.build.summonDmgMult || 1;
        const tgt = findNearestEnemy(g, g.x, g.y, 440);
        const aimA = tgt ? Math.atan2(tgt.y - g.y, tgt.x - g.x) : g.turAng;
        for (let i = 0; i < shots; i++) {
          const a = evo ? (aimA + (i * Math.PI * 2) / shots) : (aimA + (i - (shots - 1) / 2) * 0.22);
          const spd = (evo ? 560 : 460) * spdM;
          g.bullets.push({
            kind: 'ally', x: g.x + Math.cos(a) * 18, y: g.y + Math.sin(a) * 18,
            vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            r: evo ? 7 : 5, dmg: atk * (evo ? 1.55 : 0.78 + lv * 0.18) * sm,
            aoe: evo ? 42 : 0, pierce: (evo ? 2 : 1) + pierceB, life: 1.5 * durM, boosted: evo
          });
        }
      }
    }
  }

  // ===========================================================================
  // 7. Enemy Spawning & Continuous Time-Based Difficulty Scaling
  // ===========================================================================
  function spawnEnemy(g, kind = 'normal', overrideType = null, overrideX = null, overrideY = null) {
    const mins = g.elapsed / 60;
    const timeHpM = 1 + mins * 0.34 + Math.pow(mins, 1.55) * 0.085;
    const timeDmgM = 1 + mins * 0.14;
    const timeSpdM = 1 + Math.min(0.65, mins * 0.032);
    const baseMultHp = g.st.hpM * g.diff.hpM * timeHpM;
    const baseMultDmg = g.st.dmgM * g.diff.dmgM * timeDmgM;

    const ang = Math.random() * Math.PI * 2;
    const dist = overrideType ? (240 + Math.random() * 90) : (540 + Math.random() * 140);
    const ex = (typeof overrideX === 'number') ? overrideX : (g.x + Math.cos(ang) * dist);
    const ey = (typeof overrideY === 'number') ? overrideY : (g.y + Math.sin(ang) * dist);

    if (kind === 'boss_mid' || kind === 'boss_elite' || kind === 'boss_final') {
      const isFinal = kind === 'boss_final';
      const isElite = kind === 'boss_elite';
      const tierKey = isFinal ? 'final' : (isElite ? 'elite' : 'mid');
      const stBosses = STAGE_BOSSES[g.stageIdx] || STAGE_BOSSES[0];
      const bDef = stBosses[tierKey] || stBosses.mid;
      const hp = Math.round((isFinal ? 5200 : isElite ? 2800 : 1450) * baseMultHp);
      g.enemies.push({
        x: ex, y: ey, r: isFinal ? 40 : 32, scale: isFinal ? 13 : 11,
        hp, maxHp: hp,
        spd: (isFinal ? 92 : 84) * timeSpdM,
        dmg: Math.round((isFinal ? 36 : 24) * baseMultDmg),
        xp: isFinal ? 250 : 120,
        boss: true, bossTier: tierKey,
        bossName: bDef.name,
        bossGimmickText: bDef.gimmick,
        bossPattern: bDef.pattern,
        model: bDef.model,
        tint: bDef.tint,
        fireCd: 1.5, gimmickCd: 2.8, spiralPhase: 0,
        ang: 0, turAng: 0, flash: 0
      });
      showToast(`${bDef.name} 출현!`, 3200);
      return;
    }

    const elite = kind === 'elite';
    const roster = (g.st && g.st.roster && g.st.roster.length) ? g.st.roster : ['scout_buggy', 'empire', 'mortar_crawler', 'shield_walker'];
    const typeId = (overrideType && ENEMY_TYPES[overrideType]) ? overrideType : roster[Math.floor(Math.random() * roster.length)];
    const def = ENEMY_TYPES[typeId] || ENEMY_TYPES.empire;
    const isRanged = def.gimmick === 'sniper' || def.gimmick === 'flame' || def.gimmick === 'cryo' || def.gimmick === 'mortar'
      || def.gimmick === 'acid_pool' || def.gimmick === 'ally_shield' || def.gimmick === 'chrono_field'
      || def.gimmick === 'laser_cross' || def.gimmick === 'siphon_beam';
    const baseHp = (elite ? 185 : 46) * def.hpM;
    const hp = Math.round(baseHp * baseMultHp);
    g.enemies.push({
      x: ex, y: ey,
      r: elite ? Math.round(def.r * 1.38) : def.r,
      scale: elite ? def.scale * 1.32 : def.scale,
      hp, maxHp: hp,
      spd: 94 * def.spdM * timeSpdM * (elite ? 0.94 : 1.0),
      dmg: Math.round((elite ? 18 : 10) * def.dmgM * baseMultDmg),
      xp: elite ? 32 : (def.id === 'xeno_larva' ? 4 : 11),
      elite, ranged: isRanged, boss: false, flying: !!def.flying,
      isSplitChild: def.id === 'xeno_larva',
      enemyType: def.id,
      model: def.model,
      gimmick: def.gimmick,
      tint: elite ? 0xfb923c : (def.id === g.st.newEnemy ? 0x38bdf8 : 0),
      fireCd: isRanged ? (1.4 + Math.random() * 0.9) : 999,
      gimmickCd: 1.6 + Math.random() * 1.6,
      chargeT: 0, shieldT: 0, slitherPhase: Math.random() * Math.PI * 2,
      ang: 0, turAng: 0, flash: 0
    });
  }

  function checkBossMilestones(g) {
    if (!g.bossFlags.m5 && g.elapsed >= 300) { g.bossFlags.m5 = true; spawnEnemy(g, 'boss_mid'); }
    if (!g.bossFlags.m10 && g.elapsed >= 600) { g.bossFlags.m10 = true; spawnEnemy(g, 'boss_elite'); }
    if (!g.bossFlags.m15 && g.elapsed >= 900) { g.bossFlags.m15 = true; spawnEnemy(g, 'boss_mid'); }
    if (!g.bossFlags.m20 && g.elapsed >= TOTAL_RUN_SEC) { g.bossFlags.m20 = true; spawnEnemy(g, 'boss_final'); }
  }

  // ===========================================================================
  // 8. Level-Up (12x12 Equal-Tier + 1:1 EVO) & Boss Multi-Roll Lucky Chest
  // ===========================================================================
  function getReadyEvos(g) {
    const ready = [];
    for (const at of ATTACK_TRAITS) {
      if ((g.atkTraits[at.id] || 0) >= 5 && !g.evos[at.id] && (g.supTraits[at.partner] || 0) >= 1) {
        ready.push(at);
      }
    }
    return ready;
  }

  function buildLevelUpChoices(g, initialWeaponOnly = false) {
    const choices = [];
    // 1. Prioritize any ready 1:1 EVO fusion (not during initial weapon pick)
    if (!initialWeaponOnly) {
      const readyEvos = getReadyEvos(g);
      for (const at of readyEvos) {
        choices.push({ kind: 'evo', id: at.id, trait: at });
      }
    }

    // 2. Gather eligible Attack (& Support if not initialWeaponOnly) traits
    const pool = [];
    const atkCount = Object.keys(g.atkTraits).length;
    const supCount = Object.keys(g.supTraits).length;

    for (const at of ATTACK_TRAITS) {
      const lv = g.atkTraits[at.id] || 0;
      if (lv >= 5 || g.evos[at.id]) continue;
      if (lv === 0 && atkCount >= MAX_ATK_SLOTS) continue;
      pool.push({ kind: 'atk', id: at.id, lv, trait: at });
    }
    if (!initialWeaponOnly) {
      for (const st of SUPPORT_TRAITS) {
        const lv = g.supTraits[st.id] || 0;
        if (lv >= 5) continue;
        if (lv === 0 && supCount >= MAX_SUP_SLOTS) continue;
        pool.push({ kind: 'sup', id: st.id, lv, trait: st });
      }
    }

    // Shuffle pool uniformly (equal tier — no rarity bias!)
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    // S+ Weapon Shared Attribute Guarantee: ensure at least 1 trait matches S+ weapon attr
    if (g.sPlusWeaponAttr && choices.length < 3) {
      const hasAttr = choices.some(c => c.trait && c.trait.attr === g.sPlusWeaponAttr);
      if (!hasAttr) {
        const mIdx = pool.findIndex(c => c.trait && c.trait.attr === g.sPlusWeaponAttr);
        if (mIdx >= 0) {
          const guaranteed = pool.splice(mIdx, 1)[0];
          guaranteed.guaranteedSPlus = true;
          choices.push(guaranteed);
        }
      }
    }

    while (choices.length < 3 && pool.length > 0) {
      choices.push(pool.shift());
    }
    if (choices.length === 0) {
      choices.push({ kind: 'heal', id: 'heal', name: '긴급 야전 수리', desc: '체력 35% 회복 + 고철 +60' });
    }
    return choices.slice(0, 3);
  }

  function applyTraitChoice(g, c) {
    if (c.kind === 'evo') {
      g.evos[c.id] = true;
      showToast(`🔥 1:1 융합 각성! [${c.trait.evoName}]`, 3000);
      playSfx('evo');
    } else if (c.kind === 'atk') {
      g.atkTraits[c.id] = (g.atkTraits[c.id] || 0) + 1;
    } else if (c.kind === 'sup') {
      g.supTraits[c.id] = (g.supTraits[c.id] || 0) + 1;
    } else if (c.kind === 'heal') {
      g.hp = Math.min(g.maxHp, g.hp + Math.round(g.maxHp * 0.35));
      g.scrap += 60;
    }
    recalcStats(g, true);
  }

  function openLevelUpModal(g, initialWeaponOnly = false) {
    paused = true;
    playSfx('level');
    const choices = buildLevelUpChoices(g, initialWeaponOnly);
    const cardsHtml = choices.map((c, idx) => {
      const attrBadge = c.trait && c.trait.attr ? attrPillHtml(c.trait.attr) : '';
      const sPlusBadge = c.guaranteedSPlus ? '<span class="splus-pill">✦ S+ 공유 보장</span>' : '';
      if (c.kind === 'evo') {
        const sup = SUP_BY_ID[c.trait.partner];
        return `<div class="card t-evo" data-pick="${idx}">
          <div class="card-head">
            ${UI.iconHtml(c.id, 40)}
            <div class="card-head-text">
              <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center">${UI.traitBadgeHtml('evo')}${attrBadge}${sPlusBadge}</div>
              <h3>${c.trait.evoName}</h3>
              <div>${UI.starsHtml(5, true)}</div>
            </div>
          </div>
          <p>${c.trait.evoDesc}</p>
          <div class="partner-pill ready"><span>융합 조합</span><strong>${c.trait.name} ★5 + ${sup.name}</strong></div>
        </div>`;
      }
      if (c.kind === 'atk') {
        const nextLv = c.lv + 1;
        const sup = SUP_BY_ID[c.trait.partner];
        const hasPartner = (g.supTraits[sup.id] || 0) > 0;
        return `<div class="card t-atk" data-pick="${idx}">
          <div class="card-head">
            ${UI.iconHtml(c.id, 40)}
            <div class="card-head-text">
              <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center">${UI.traitBadgeHtml('atk', c.lv === 0 ? '신규' : `Lv.${c.lv} → ${nextLv}`)}${attrBadge}${sPlusBadge}</div>
              <h3>${c.trait.name}</h3>
              <div>${UI.starsHtml(nextLv, false)}</div>
            </div>
          </div>
          <p>${c.trait.desc}</p>
          <div class="partner-pill ${hasPartner ? 'ready' : ''}"><span>1:1 융합 파트너</span><strong>${sup.name} ${hasPartner ? '✓ 보유중' : ''}</strong></div>
        </div>`;
      }
      if (c.kind === 'sup') {
        const nextLv = c.lv + 1;
        const atk = ATK_BY_ID[c.trait.partner];
        const hasPartner = (g.atkTraits[atk.id] || 0) > 0;
        return `<div class="card t-sup" data-pick="${idx}">
          <div class="card-head">
            ${UI.iconHtml(c.id, 40)}
            <div class="card-head-text">
              <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center">${UI.traitBadgeHtml('sup', c.lv === 0 ? '신규' : `Lv.${c.lv} → ${nextLv}`)}${attrBadge}${sPlusBadge}</div>
              <h3>${c.trait.name}</h3>
              <div>${UI.starsHtml(nextLv, false)}</div>
            </div>
          </div>
          <p><strong>${c.trait.stat}</strong> — ${c.trait.desc}</p>
          <div class="partner-pill ${hasPartner ? 'ready' : ''}"><span>1:1 융합 무기</span><strong>${atk.name} ${hasPartner ? '✓ 보유중' : ''}</strong></div>
        </div>`;
      }
      return `<div class="card" data-pick="${idx}">
        <div class="card-head">${UI.iconHtml('heal', 40)}<div class="card-head-text"><h3>${c.name}</h3></div></div>
        <p>${c.desc}</p>
      </div>`;
    }).join('');

    const sPlusInfo = g.sPlusWeaponAttr
      ? ` · <span class="splus-pill">✦ S+ 주포 공유 (${EQ_ATTR_BY_ID[g.sPlusWeaponAttr].label} 속성 1종 보장)</span>`
      : '';
    const headerHtml = initialWeaponOnly
      ? `<h1>🎖 출격 초기 무기 특성 선택 (지휘관 Lv.${SAVE.accountLv})</h1>
         <p class="sub">튜토리얼 완료 특전으로 전투 시작 시 추가 공격 무기를 1종 선택할 수 있습니다.${sPlusInfo}</p>`
      : `<h1>⬆ LEVEL UP! (LV.${g.level})</h1>
         <p class="sub">레벨업 기본 성장 적용: <strong>공격력 +6% · 최대 체력 +10</strong> | 모든 특성은 동일 등급이며 <strong>1:1 전용 파트너</strong>로만 EVO 융합됩니다.${sPlusInfo}</p>`;
    const rerollHtml = (g.rerollsLeft > 0)
      ? `<div class="row"><button id="rerollChoicesBtn" class="gold">🎲 선택지 리롤 (남은 ${g.rerollsLeft}회)</button></div>`
      : '';

    panel.innerHTML = `
      ${headerHtml}
      <div class="grid">${cardsHtml}</div>
      ${rerollHtml}
    `;
    overlay.classList.remove('hidden');
    panel.querySelectorAll('[data-pick]').forEach(el => {
      el.addEventListener('click', () => {
        const idx = Number(el.getAttribute('data-pick'));
        applyTraitChoice(g, choices[idx]);
        overlay.classList.add('hidden');
        paused = false;
        updateHud();
      });
    });
    if ($('rerollChoicesBtn')) {
      $('rerollChoicesBtn').addEventListener('click', () => {
        if (g.rerollsLeft <= 0) return;
        g.rerollsLeft--;
        openLevelUpModal(g, initialWeaponOnly);
      });
    }
  }

  function openBossChestModal(g, rolls) {
    paused = true;
    playSfx('chest');
    const results = [];
    for (let r = 0; r < rolls; r++) {
      // 1) Ready 1:1 EVO fusion first!
      const ready = getReadyEvos(g);
      if (ready.length > 0) {
        const at = ready[0];
        applyTraitChoice(g, { kind: 'evo', id: at.id, trait: at });
        results.push({ kind: 'evo', icon: at.id, title: at.evoName, sub: `🔥 1:1 융합 각성 완료! (${at.name} + ${SUP_BY_ID[at.partner].name})` });
        continue;
      }
      // 2) Upgrade an owned Attack or Support trait under Lv.5
      const ownedUp = [];
      for (const id of Object.keys(g.atkTraits)) {
        if (g.atkTraits[id] < 5 && !g.evos[id]) ownedUp.push({ kind: 'atk', id, trait: ATK_BY_ID[id] });
      }
      for (const id of Object.keys(g.supTraits)) {
        if (g.supTraits[id] < 5) ownedUp.push({ kind: 'sup', id, trait: SUP_BY_ID[id] });
      }
      if (ownedUp.length > 0) {
        const pick = ownedUp[Math.floor(Math.random() * ownedUp.length)];
        applyTraitChoice(g, pick);
        const lv = pick.kind === 'atk' ? g.atkTraits[pick.id] : g.supTraits[pick.id];
        results.push({ kind: pick.kind, icon: pick.id, title: pick.trait.name, sub: `레벨 상승 → Lv.${lv}` });
        continue;
      }
      // 3) Fallback: Heal + Scrap bonus
      g.hp = Math.min(g.maxHp, g.hp + Math.round(g.maxHp * 0.25));
      g.scrap += 120;
      results.push({ kind: 'heal', icon: 'crate', title: '전술 보급품', sub: '체력 +25% 회복 · 고철 +120' });
    }

    const listHtml = results.map((res, idx) => `
      <div class="card ${res.kind === 'evo' ? 't-evo' : res.kind === 'atk' ? 't-atk' : 't-sup'}" style="cursor:default">
        <div class="card-head">
          ${UI.iconHtml(res.icon, 36)}
          <div class="card-head-text">
            <span class="badge">보상 #${idx + 1}</span>
            <h3>${res.title}</h3>
          </div>
        </div>
        <p>${res.sub}</p>
      </div>
    `).join('');

    panel.innerHTML = `
      <h1>🎁 ${rolls >= 5 ? '엘리트 보스 5회 잭팟 보물상자!' : '중간 보스 3회 다중 강화 상자!'}</h1>
      <p class="sub">보스 처치 보상으로 <strong>${rolls}회 연속 특성 강화 / 1:1 EVO 융합</strong>이 즉시 발동되었습니다.</p>
      <div class="grid">${listHtml}</div>
      <div class="row"><button id="closeChestBtn" class="gold">전투 재개</button><span class="sub" style="margin:0">(바깥 영역을 터치해도 바로 전투가 재개됩니다)</span></div>
    `;
    overlay.classList.remove('hidden');
    const closeChest = () => {
      overlay.removeEventListener('click', onBackdropClick);
      overlay.classList.add('hidden');
      paused = false;
      updateHud();
    };
    const onBackdropClick = (ev) => {
      if (ev.target === overlay) closeChest();
    };
    $('closeChestBtn').addEventListener('click', closeChest);
    overlay.addEventListener('click', onBackdropClick);
  }

  function openBuildBag() {
    if (!G || G.over) return;
    paused = true;
    const atkCards = Object.entries(G.atkTraits).map(([id, lv]) => {
      const t = ATK_BY_ID[id];
      const evo = !!G.evos[id];
      const sup = SUP_BY_ID[t.partner];
      const hasSup = (G.supTraits[sup.id] || 0) > 0;
      return `<div class="card ${evo ? 't-evo' : 't-atk'}" style="cursor:default">
        <div class="card-head">${UI.iconHtml(id, 34)}<div class="card-head-text"><h3>${evo ? t.evoName : t.name}</h3><div>${UI.starsHtml(lv, evo)}</div></div></div>
        <div class="partner-pill ${hasSup ? 'ready' : ''}"><span>파트너</span><strong>${sup.name} ${hasSup ? '✓' : ''}</strong></div>
      </div>`;
    }).join('') || '<p class="sub">보유 중인 공격 무기가 없습니다.</p>';

    const supCards = Object.entries(G.supTraits).map(([id, lv]) => {
      const t = SUP_BY_ID[id];
      const atk = ATK_BY_ID[t.partner];
      const hasAtk = (G.atkTraits[atk.id] || 0) > 0;
      return `<div class="card t-sup" style="cursor:default">
        <div class="card-head">${UI.iconHtml(id, 34)}<div class="card-head-text"><h3>${t.name}</h3><div>${UI.starsHtml(lv, false)}</div></div></div>
        <p>${t.stat}</p>
        <div class="partner-pill ${hasAtk ? 'ready' : ''}"><span>파트너</span><strong>${atk.name} ${hasAtk ? '✓' : ''}</strong></div>
      </div>`;
    }).join('') || '<p class="sub">보유 중인 지원 특성이 없습니다.</p>';

    panel.innerHTML = `
      <h1>🎒 현재 전투 빌드 현황 (LV.${G.level})</h1>
      <div class="stat-banner">
        <span class="stat-chip">⚔ 공격력 ${G.build.atk}</span>
        <span class="stat-chip">❤ 체력 ${Math.ceil(G.hp)}/${G.maxHp}</span>
        <span class="stat-chip">⚡ 쿨감 ${Math.round((1 - G.build.cdMult) * 100)}%</span>
        <span class="stat-chip">🛡 피해경감 ${Math.round(G.build.dr * 100)}%</span>
        <span class="stat-chip">🔥 EVO ${Object.keys(G.evos).length}개</span>
      </div>
      <h2>⚔ 공격 무기 (${Object.keys(G.atkTraits).length}/${MAX_ATK_SLOTS})</h2>
      <div class="sgrid">${atkCards}</div>
      <h2>🛡 지원 특성 (${Object.keys(G.supTraits).length}/${MAX_SUP_SLOTS})</h2>
      <div class="sgrid">${supCards}</div>
      <div class="row">
        <button id="resumeBagBtn">전투 재개 (I / ESC)</button>
        <button id="retreatBtn" class="sec">격납고로 복귀</button>
      </div>
    `;
    overlay.classList.remove('hidden');
    $('resumeBagBtn').addEventListener('click', () => { overlay.classList.add('hidden'); paused = false; });
    $('retreatBtn').addEventListener('click', () => { finishRun(false, true); });
  }

  function finishRun(victory, retreated = false) {
    if (!G || G.over) return;
    G.over = true;
    paused = true;
    const rewM = G.diff.rewM * (victory ? 1.5 : 1.0);
    const earnedSamples = Math.max(15, Math.round((G.scrap * 0.65 + G.elapsed * 0.22 + G.kills * 0.5) * rewM));
    const earnedBp = Math.max(1, Math.round((G.elapsed / 120 + (victory ? 6 : 0)) * G.diff.rewM));
    const earnedAccXp = Math.max(25, Math.round((G.elapsed * 0.35 + G.kills * 0.7 + (victory ? 160 : 0)) * G.diff.rewM));
    SAVE.samples += earnedSamples;
    SAVE.blueprints += earnedBp;
    SAVE.accountXp = (SAVE.accountXp || 0) + earnedAccXp;
    let lvUps = 0;
    while (SAVE.accountXp >= accountXpNeed(SAVE.accountLv)) {
      SAVE.accountXp -= accountXpNeed(SAVE.accountLv);
      SAVE.accountLv++;
      lvUps++;
    }

    let droppedItem = null;
    if (victory || G.elapsed >= 180) {
      const slot = EQ_SLOTS[Math.floor(Math.random() * EQ_SLOTS.length)].id;
      const grade = rollNormalGrade();
      droppedItem = makeItem(slot, grade, 1);
      SAVE.inventory.push(droppedItem);
    }
    if (victory) {
      SAVE.cleared[`${G.stageIdx}_${G.diff.id}`] = true;
    }
    persistSave();

    const dropHtml = droppedItem
      ? `<div class="stat-banner">🎁 전리품 장비 획득: ${UI.iconHtml(droppedItem.slot, 24)} ${UI.gradeBadgeHtml(droppedItem.grade)} ${attrPillHtml(droppedItem.attr)} ${droppedItem.isSPlus ? '<span class="splus-pill">✦ S+</span>' : ''} <strong>${droppedItem.name}</strong></div>`
      : '';

    panel.innerHTML = `
      <h1>${victory ? '🏆 작전 승리!' : (retreated ? '↩ 작전 철수' : '💥 기체 대파')}</h1>
      <p class="sub">${G.st.name} [${G.diff.label}] · 생존 시간 <strong>${fmtTime(G.elapsed)}</strong> · 처치 <strong>${G.kills}</strong> · 달성 레벨 <strong>LV.${G.level}</strong> · EVO <strong>${Object.keys(G.evos).length}개</strong></p>
      <div class="stat-banner">
        <span class="stat-chip">🎖 지휘관 XP +${earnedAccXp} (Lv.${SAVE.accountLv}${lvUps > 0 ? ` ⬆+${lvUps} UP!` : ''})</span>
        <span class="stat-chip">🧪 연구 샘플 +${earnedSamples} (보유 ${SAVE.samples})</span>
        <span class="stat-chip">📘 장비 설계도 +${earnedBp} (보유 ${SAVE.blueprints})</span>
      </div>
      ${dropHtml}
      <div class="row">
        <button id="retryBtn">다시 출격</button>
        <button id="goHangarBtn" class="sec">격납고 · 장비 정비</button>
      </div>
    `;
    overlay.classList.remove('hidden');
    $('retryBtn').addEventListener('click', () => startRun(false));
    $('goHangarBtn').addEventListener('click', () => { G = null; toggleTestDrawer(false); if (glRenderer) glRenderer.clear(); renderHangar(); });
  }

  // ===========================================================================
  // 9. Hangar UI (Deploy / 7-Attr Equipment / Upgrades / Trait Codex)
  // ===========================================================================
  function renderHangar() {
    paused = true;
    toggleTestDrawer(false);
    enforceTestInfiniteGems();
    const meta = computeMetaBonuses();
    const selCh = CHASSIS.find(c => c.id === SAVE.selChassis) || CHASSIS[0];
    const totalAtk = Math.round((selCh.atk + meta.eqAtk + meta.acc.atkFlat) * meta.hangarAtkMult);
    const totalHp = Math.round((selCh.hp + meta.eqHp + meta.hangarHpFlat + meta.acc.hpFlat) * (1 + (meta.eqMaxHpPct || 0)));
    const accNeed = accountXpNeed(SAVE.accountLv);
    const accPct = Math.min(100, Math.round(((SAVE.accountXp || 0) / Math.max(1, accNeed)) * 100));

    let bodyHtml = '';
    if (activeTab === 'deploy') {
      const unlockedList = Array.isArray(SAVE.unlockedChassis) ? SAVE.unlockedChassis : ['vanguard'];
      const chCardsHtml = CHASSIS.map(c => {
        const owned = unlockedList.includes(c.id);
        const sel = owned && SAVE.selChassis === c.id;
        const isEpic = c.grade === '에픽';
        const perksHtml = (c.perks || []).map(p => `<div style="font-size:11px;color:${isEpic ? '#7dd3fc' : '#94a3b8'};margin-top:2px">${p}</div>`).join('');
        const actionHtml = owned
          ? (sel ? '<span class="badge" style="background:rgba(56,189,248,0.25);color:#7dd3fc">✓ 출격 선택됨</span>' : '<span class="badge">클릭하여 선택</span>')
          : `<button class="gold" data-buy-ch="${c.id}" style="padding:5px 11px;font-size:11.5px" ${(SAVE.crystals || 0) >= c.priceCrystals ? '' : 'disabled'}>💎 ${c.priceCrystals.toLocaleString()} 크리스탈로 해금</button>`;
        return `<div class="card ${sel ? 't-atk' : ''}" ${owned ? `data-ch="${c.id}"` : ''} style="${isEpic ? 'border-color:#1e3a8a;background:linear-gradient(145deg,#0c1220,#162544);' : ''}${owned ? '' : 'cursor:default;opacity:0.95;'}">
          <div class="card-head" style="justify-content:space-between;align-items:flex-start">
            <div style="display:flex;gap:8px;align-items:center">
              ${UI.iconHtml(c.icon, 38)}
              <div class="card-head-text">
                <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center">
                  <span class="badge" style="${isEpic ? 'background:rgba(30,58,138,0.55);color:#93c5fd;border:1px solid #38bdf8' : ''}">${c.grade} 캐릭터</span>
                  <span class="badge">HP ${c.hp} · ATK ${c.atk} · SPD ${c.spd}</span>
                </div>
                <h3 style="margin:2px 0 0">${c.name}</h3>
              </div>
            </div>
            <div>${actionHtml}</div>
          </div>
          <p style="margin:4px 0 2px">${c.desc}</p>
          ${perksHtml}
        </div>`;
      }).join('');

      const chapterBtns = STAGE_CHAPTERS.map(chp =>
        `<button class="tab-btn ${stageChapterFilter === chp.id ? 'active' : ''}" data-stchap="${chp.id}" style="padding:5px 11px;font-size:11.5px">${chp.label}</button>`
      ).join('');

      const visibleStages = STAGES.filter(s => stageChapterFilter === 'all' || s.act === stageChapterFilter);
      const stHtml = visibleStages.map(s => {
        const isCurStage = SAVE.selStage === s.id;
        const btns = DIFFS.map(d => {
          const isSel = isCurStage && SAVE.selDiff === d.id;
          const isClr = !!SAVE.cleared[`${s.id}_${d.id}`];
          return `<button class="dbtn ${isSel ? 'sel' : ''} ${isClr ? 'cleared' : ''}" data-st="${s.id}" data-df="${d.id}">${d.label}${isClr ? '✓' : ''}</button>`;
        }).join('');
        const rosterNames = (s.roster || []).map(id => {
          const et = ENEMY_TYPES[id];
          if (!et) return id;
          return id === s.newEnemy ? `<span style="color:#38bdf8;font-weight:700">★${et.name}</span>` : et.name;
        }).join(' · ');
        const sb = STAGE_BOSSES[s.id];
        const isAlienWar = s.id >= 10;
        return `<div class="scard" style="${isCurStage ? 'border-color:#38bdf8;box-shadow:0 0 14px rgba(56,189,248,0.22);' : (isAlienWar ? 'border-color:#4c1d95;background:linear-gradient(145deg,#17132b,#141a28);' : '')}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;margin-bottom:3px">
            <h4 style="margin:0">${s.name} ${isAlienWar ? '🛸' : (s.alien ? '🟣' : '')}</h4>
            <span style="font-size:9.5px;color:${isAlienWar ? '#f0abfc' : '#94a3b8'}">${s.planet || ''}</span>
          </div>
          <div style="font-size:10px;color:#94a3b8;margin-bottom:5px;line-height:1.35">적 4종: ${rosterNames}${sb ? `<br><span style="color:#fda4af">보스: ${sb.mid.name.split(': ')[1]} / ${sb.elite.name.split(': ')[1]} / ${sb.final.name.split(': ')[1]}</span>` : ''}</div>
          <div class="dbtns">${btns}</div>
        </div>`;
      }).join('');

      const curSt = STAGES[SAVE.selStage] || STAGES[0];
      const curDiff = DIFFS[SAVE.selDiff] || DIFFS[0];
      const curSb = STAGE_BOSSES[curSt.id] || STAGE_BOSSES[0];
      const sigEnemy = ENEMY_TYPES[curSt.newEnemy];
      const briefingHtml = `
        <div class="card" style="cursor:default;margin:10px 0 6px;border-color:${curSt.id >= 10 ? '#a855f7' : '#38bdf8'};background:linear-gradient(145deg,rgba(15,23,42,0.95),rgba(30,27,75,0.38))">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:5px">
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
              <span class="badge" style="background:rgba(56,189,248,0.22);color:#7dd3fc">${curSt.actName || '작전 브리핑'}</span>
              <span class="badge" style="background:rgba(168,85,247,0.22);color:#e9d5ff">📍 ${curSt.planet || curSt.name}</span>
              <strong style="font-size:13.5px;color:#f8fafc">${curSt.name} [${curDiff.label}]</strong>
            </div>
            ${sigEnemy ? `<span class="badge" style="background:rgba(244,63,94,0.22);color:#fda4af">★ 신규 주력 적: ${sigEnemy.name} (${sigEnemy.desc})</span>` : ''}
          </div>
          <p style="font-size:12px;color:#e2e8f0;line-height:1.5;margin-bottom:6px">📜 ${curSt.story || ''}</p>
          <div style="font-size:11px;color:#94a3b8;display:flex;gap:12px;flex-wrap:wrap">
            <span>⚠ 5/15분: <strong style="color:#cbd5e1">${curSb.mid.name.split(': ')[1]}</strong></span>
            <span>★ 10분 엘리트: <strong style="color:#fde047">${curSb.elite.name.split(': ')[1]}</strong></span>
            <span>👑 20분 최종: <strong style="color:#fda4af">${curSb.final.name.split(': ')[1]}</strong> (${curSb.final.gimmick})</span>
          </div>
        </div>
      `;

      bodyHtml = `
        <h2>1. 캐릭터 스킨 선택 (스킨별 메인 색상 · 일반/각성 무기 파츠 외형 & 궤도 자국 연동)</h2>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(310px,1fr));margin-bottom:10px">${chCardsHtml}</div>
        <h2>2. 캠페인 작전 구역 (S1~S20 · S11부터 외계와의 전면전)</h2>
        <div class="tabs" style="margin-bottom:8px">${chapterBtns}</div>
        ${briefingHtml}
        <div class="sgrid">${stHtml}</div>
        <div class="row">
          <button id="startRunBtn" class="gold" style="font-size:14px;padding:10px 22px">🚀 ${curSt.name} 작전 출격</button>
          <button id="startTestBtn" style="font-size:13.5px;padding:10px 18px;background:#6b21a8;border:1px solid #c084fc">🧪 특성·보스 테스트장 출격 (보석 무한)</button>
        </div>
      `;
    } else if (activeTab === 'equip') {
      const slotsHtml = EQ_SLOTS.map(s => {
        const it = SAVE.equipped[s.id];
        const g = it ? it.grade : 0;
        const val = itemStatValue(it);
        return `<div class="eq-slot eq-g${g} ${it.isSPlus ? 'eq-splus' : ''} ${selectedEqSlot === s.id ? 'sel' : ''}" data-eqslot="${s.id}">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
            ${UI.iconHtml(s.id, 30)}
            <div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center">${UI.gradeBadgeHtml(g, `Lv.${it.lv}`, it.isSPlus)}${attrPillHtml(it.attr)}</div>
              <div style="font-size:12px;font-weight:700;color:#f8fafc;margin-top:2px">${it.name}</div>
            </div>
          </div>
          <div style="font-size:11px;color:#cbd5e1">${s.name} · ${s.statType === 'atk' ? 'ATK' : 'HP'} +${val}</div>
        </div>`;
      }).join('');

      const curItem = SAVE.equipped[selectedEqSlot];
      const curSlot = EQ_SLOT_BY_ID[selectedEqSlot];
      const upCostSamples = 30 + curItem.lv * 20;
      const upCostBp = 1 + Math.floor(curItem.lv / 3);
      const canUp = SAVE.samples >= upCostSamples && SAVE.blueprints >= upCostBp;

      const { recipe: mergeRecipe, matches: mergeMatches } = findMergeCandidates(curItem, SAVE.inventory);
      const canMerge = !!(mergeRecipe && mergeMatches.length >= mergeRecipe.needCount);
      const mergeBtnText = mergeRecipe
        ? `합성 → ${mergeRecipe.nextLabel} (${mergeMatches.length}/${mergeRecipe.needCount})`
        : '최고 등급 달성 (MAX)';
      const batchPreview = simulateBatchMerge(SAVE.inventory);

      const curOpts = getItemOptions(curItem);
      const optListHtml = curOpts.map(o => `
        <div class="opt-row ${o.unlocked ? 'unlocked' : ''} ${o.isSPlus ? 'splus' : ''}">
          <span><strong>[${o.tier}]</strong> ${o.label}</span>
          <span>${o.unlocked ? '✓ 활성' : `🔒 ${o.tier} 등급 해금`}</span>
        </div>
      `).join('');

      const sPlusBanner = meta.sPlusWeaponAttr
        ? `<div class="stat-banner" style="border-color:#fbbf24;background:rgba(251,191,36,0.12);margin-top:6px">✦ <strong>S+ 주포 공유 효과 활성</strong> — 출격 초기 무기 및 매 레벨업 시 ${attrPillHtml(meta.sPlusWeaponAttr)} 속성 특성 1종 확정 등장${meta.eqRevive ? ' · 🛡 <strong>지원 장갑 1회 긴급 부활 활성</strong>' : ''}</div>`
        : (meta.eqRevive ? `<div class="stat-banner" style="border-color:#4ade80;background:rgba(74,222,128,0.12);margin-top:6px">🛡 <strong>지원 복합 장갑 고유 효과 활성</strong> — 전투 중 치명상 시 1회 긴급 부활 (HP 50% + 2.2초 무적)</div>` : '');

      let eqCodexHtml = '';
      if (showEqCodex) {
        const attrTabs = EQ_ATTRS.map(a => `<button class="tab-btn ${eqCodexAttr === a.id ? 'active' : ''}" data-eqcodex="${a.id}" style="padding:4px 9px;font-size:11px">${a.icon} ${a.label}</button>`).join('');
        const tree = EQ_ATTR_OPTIONS[eqCodexAttr] || EQ_ATTR_OPTIONS.melee;
        const normRows = tree.normal.map(o => `<div class="opt-row unlocked"><span><strong>[${o.tier}]</strong> ${o.label}</span></div>`).join('');
        const spRows = tree.splus.map(o => `<div class="opt-row unlocked splus"><span><strong>[${o.tier}]</strong> ${o.label}</span></div>`).join('');
        eqCodexHtml = `
          <div class="card" style="cursor:default;margin-top:8px;border-color:#38bdf8">
            <h2 style="margin-top:0">📖 7속성 장비 옵션 도감 & 합성 공식 (C → UR+)</h2>
            <div class="tabs" style="margin-bottom:8px">${attrTabs}</div>
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">
              <div>
                <div style="font-size:12px;font-weight:700;color:#cbd5e1;margin-bottom:4px">일반 장비 옵션 트리 (S / S2 / SS / UR)</div>
                <div class="opt-list">${normRows}</div>
              </div>
              <div>
                <div style="font-size:12px;font-weight:700;color:#fde047;margin-bottom:4px">✦ S+ 전용 장비 옵션 트리 (고급 뽑기 전용)</div>
                <div class="opt-list">${spRows}</div>
              </div>
            </div>
            <p class="sub" style="margin:8px 0 0;line-height:1.5">
              • <strong>기본 합성</strong>: C×3 → B · B×3 → A · A×3 → S (동일 부위+속성, <em>S+는 고급 뽑기 전용</em>)<br>
              • <strong>에픽/전설/신화 승급 (탕탕특공대 공식)</strong>: S/S+ + 같은부위 S 1 → S1/S1+ → (+S 2) → S2/S2+ → (+동일 S2/S2+ 1) → SS/SS+ → (+같은부위 SS 1씩) → SS1→SS2→SS3 → (+동일 SS/SS+ 2) → UR/UR+<br>
              • <strong>주무장 포신(S+ 이상)</strong>: 동일 속성 특성 매 선택지 1종 확정 · <strong>지원 복합 장갑(S 이상)</strong>: 1회 긴급 부활
            </p>
          </div>
        `;
      }

      const invHtml = SAVE.inventory.map((it, idx) => {
        const s = EQ_SLOT_BY_ID[it.slot];
        return `<div class="eq-slot eq-g${it.grade} ${it.isSPlus ? 'eq-splus' : ''}" data-inv="${idx}">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:3px;flex-wrap:wrap">
            ${UI.iconHtml(it.slot, 24)}
            ${UI.gradeBadgeHtml(it.grade, `Lv.${it.lv}`, it.isSPlus)}
            ${attrPillHtml(it.attr)}
          </div>
          <div style="font-size:11.5px;font-weight:700;color:#f8fafc">${it.name}</div>
          <div style="font-size:10.5px;color:#94a3b8">${s.name} · +${itemStatValue(it)} (클릭 장착)</div>
        </div>`;
      }).join('') || '<p class="sub">보유 중인 예비 장비가 없습니다. 보급 상자를 열어 획득하세요.</p>';

      const pitySLeft = Math.max(1, 10 - (SAVE.pityS || 0));
      const pitySPLeft = Math.max(1, 50 - (SAVE.pitySPlus || 0));
      const welcomeClaimed = !!(SAVE.claimedEvents && SAVE.claimedEvents.welcome);

      bodyHtml = `
        <h2>장착 중인 6부위 장비 (C~UR+ 11단계 · 7속성)</h2>
        ${sPlusBanner}
        <div class="eq-grid">${slotsHtml}</div>
        <div class="eq-detail" style="flex-direction:column;align-items:stretch">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">${UI.iconHtml(curItem.slot, 34)} <strong>${curItem.name}</strong> ${UI.gradeBadgeHtml(curItem.grade, `Lv.${curItem.lv}`, curItem.isSPlus)} ${attrPillHtml(curItem.attr)}</div>
              <p class="sub" style="margin:4px 0 0">${curSlot.name} (${curSlot.bonusDesc}) · 현재 보너스: <strong>${curSlot.statType === 'atk' ? 'ATK' : 'HP'} +${itemStatValue(curItem)}</strong>${mergeRecipe ? ` · 승급 조건: <span style="color:#fde047">${mergeRecipe.ruleDesc}</span>` : ''}</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button id="eqUpBtn" ${canUp ? '' : 'disabled'}>강화 (🧪${upCostSamples} · 📘${upCostBp})</button>
              <button id="eqMergeBtn" class="gold" ${canMerge ? '' : 'disabled'}>${mergeBtnText}</button>
            </div>
          </div>
          <div class="opt-list">${optListHtml}</div>
        </div>

        <div class="card" style="cursor:default;margin-top:10px;border-color:#a855f7;background:linear-gradient(145deg,rgba(88,28,135,0.24),rgba(15,23,42,0.88))">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <div>
              <h2 style="margin:0;color:#f0abfc">💎 고급 뽑기 — S+ 군수 보급 (S+ 유일 획득처)</h2>
              <p class="sub" style="margin:3px 0 0">확률: B 45% · A 36% · S 14% · <strong style="color:#fde047">✦ S+ 5%</strong> · 천장: S 이상 <strong>${pitySLeft}회</strong> / ✦ S+ 확정 <strong>${pitySPLeft}회</strong> 남음</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button id="premDraw1Btn" style="background:#7e22ce;border:1px solid #d8b4fe" ${SAVE.crystals >= 300 ? '' : 'disabled'}>💎 1회 고급 뽑기 (300)</button>
              <button id="premDraw10Btn" class="gold" ${SAVE.crystals >= 2680 ? '' : 'disabled'}>💎 10회 고급 뽑기 (2,680)</button>
            </div>
          </div>
          <div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(148,163,184,0.2);display:flex;gap:6px;flex-wrap:wrap;align-items:center">
            <span style="font-size:11px;color:#cbd5e1;font-weight:700">유료 재화(💎 크리스탈 — 이벤트·과금 전용):</span>
            <button id="evWelcomeBtn" class="sec" style="padding:4px 9px;font-size:11px" ${welcomeClaimed ? 'disabled' : ''}>${welcomeClaimed ? '✓ 웰컴 이벤트 수령 완료' : '🎉 웰컴 이벤트 (+3,000💎)'}</button>
            <button id="shopPack1Btn" class="sec" style="padding:4px 9px;font-size:11px">💳 스타터 팩 +600💎 (₩5,500)</button>
            <button id="shopPack2Btn" class="sec" style="padding:4px 9px;font-size:11px">💳 보급 팩 +3,000💎 (₩29,000)</button>
            <button id="shopPack3Btn" class="sec" style="padding:4px 9px;font-size:11px">💳 마스터 팩 +6,500💎 (₩59,000)</button>
          </div>
        </div>

        <h2>📦 일반 보급 상자 (🧪 샘플 · C 66% · B 23% · A 8.5% · S 2.5% · S+ 미출현)</h2>
        <div class="row" style="margin-top:4px;margin-bottom:8px;flex-wrap:wrap">
          <button id="draw1Btn" ${SAVE.samples >= 60 ? '' : 'disabled'}>📦 1회 보급 (🧪 60)</button>
          <button id="draw5Btn" class="gold" ${SAVE.samples >= 270 ? '' : 'disabled'}>📦 5회 연속 보급 (🧪 270)</button>
          <button id="eqBatchMergeBtn" style="background:#0284c7;border:1px solid #38bdf8" ${batchPreview.totalMerges > 0 ? '' : 'disabled'}>⚡ 일괄 합성 C→S (${batchPreview.totalMerges}건 가능)</button>
          <button id="eqCodexToggleBtn" class="sec">${showEqCodex ? '📖 장비 도감·합성표 닫기' : '📖 장비 도감·합성표'}</button>
          <button id="eqClearInvBtn" class="sec" ${SAVE.inventory.length ? '' : 'disabled'}>🗑 전체 비우기</button>
        </div>
        ${eqCodexHtml}
        <h2>예비 장비 인벤토리 (${SAVE.inventory.length}개)</h2>
        <div class="inv-grid">${invHtml}</div>
      `;
    } else if (activeTab === 'codex') {
      const typeBtns = [
        { id: 'all', label: `전체 (${ATTACK_TRAITS.length + SUPPORT_TRAITS.length})` },
        { id: 'atk', label: `⚔ 공격 무기 (${ATTACK_TRAITS.length})` },
        { id: 'sup', label: `🛡 지원 특성 (${SUPPORT_TRAITS.length})` }
      ].map(t => `<button class="tab-btn ${codexTypeFilter === t.id ? 'active' : ''}" data-ctype="${t.id}" style="padding:4px 10px;font-size:11.5px">${t.label}</button>`).join('');

      const attrBtns = `<button class="tab-btn ${codexAttrFilter === 'all' ? 'active' : ''}" data-cattr="all" style="padding:4px 9px;font-size:11px">전체 속성</button>` +
        EQ_ATTRS.map(a => `<button class="tab-btn ${codexAttrFilter === a.id ? 'active' : ''}" data-cattr="${a.id}" style="padding:4px 9px;font-size:11px">${a.icon} ${a.label}</button>`).join('');

      const list = [];
      if (codexTypeFilter === 'all' || codexTypeFilter === 'atk') {
        ATTACK_TRAITS.forEach(t => {
          if (codexAttrFilter === 'all' || t.attr === codexAttrFilter) list.push({ kind: 'atk', t });
        });
      }
      if (codexTypeFilter === 'all' || codexTypeFilter === 'sup') {
        SUPPORT_TRAITS.forEach(t => {
          if (codexAttrFilter === 'all' || t.attr === codexAttrFilter) list.push({ kind: 'sup', t });
        });
      }

      const codexCards = list.map(({ kind, t }) => {
        if (kind === 'atk') {
          const sup = SUP_BY_ID[t.partner];
          return `<div class="card t-atk" style="cursor:default">
            <div class="card-head">${UI.iconHtml(t.id, 36)}<div class="card-head-text"><div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center">${UI.traitBadgeHtml('atk')}${attrPillHtml(t.attr)}</div><h3>${t.name}</h3></div></div>
            <p>${t.desc}</p>
            <div class="partner-pill ready"><span>1:1 EVO 파트너</span><strong>${sup.name} → 🔥 ${t.evoName}</strong></div>
            <p style="margin-top:4px;color:#fda4af;font-size:11px">EVO: ${t.evoDesc}</p>
          </div>`;
        }
        const atk = ATK_BY_ID[t.partner];
        return `<div class="card t-sup" style="cursor:default">
          <div class="card-head">${UI.iconHtml(t.id, 36)}<div class="card-head-text"><div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center">${UI.traitBadgeHtml('sup')}${attrPillHtml(t.attr)}</div><h3>${t.name}</h3></div></div>
          <p><strong>${t.stat}</strong> — ${t.desc}</p>
          <div class="partner-pill"><span>1:1 EVO 무기</span><strong>${atk.name} → 🔥 ${atk.evoName}</strong></div>
        </div>`;
      }).join('') || '<p class="sub">해당 조건의 특성이 없습니다.</p>';

      bodyHtml = `
        <h2>📚 특성 · 1:1 EVO 융합 도감 (${list.length}종)</h2>
        <div class="tabs" style="margin-bottom:6px">${typeBtns}</div>
        <div class="tabs" style="margin-bottom:10px">${attrBtns}</div>
        <div class="grid">${codexCards}</div>
      `;
    } else {
      const upHtml = HANGAR_UPGRADES.map(u => {
        const lv = SAVE.hangar[u.id] || 0;
        const cost = u.baseCost + lv * u.stepCost;
        const max = lv >= u.maxLv;
        return `<div class="card" style="cursor:default">
          <div class="card-head">${UI.iconHtml(u.icon, 34)}<div class="card-head-text"><span class="badge">Lv.${lv}/${u.maxLv}</span><h3>${u.name}</h3></div></div>
          <p>${u.desc}</p>
          <div class="row" style="margin-top:8px"><button data-hup="${u.id}" ${(max || SAVE.samples < cost) ? 'disabled' : ''}>${max ? 'MAX' : `강화 (🧪 ${cost})`}</button></div>
        </div>`;
      }).join('');

      const evoRows = ATTACK_TRAITS.map(at => {
        const sup = SUP_BY_ID[at.partner];
        return `<tr>
          <td>${attrPillHtml(at.attr)} ${at.name}</td>
          <td>${attrPillHtml(sup.attr)} ${sup.name} (${sup.stat})</td>
          <td style="color:#fda4af;font-weight:700">${at.evoName}</td>
        </tr>`;
      }).join('');

      bodyHtml = `
        <h2>영구 격납고 강화</h2>
        <div class="grid">${upHtml}</div>
        <h2>🔥 14 × 14 (7속성 × 4종) 전용 1:1 특성 융합 도감</h2>
        <table class="evo-table">
          <thead><tr><th>공격 무기 (★5)</th><th>전용 1:1 지원 파트너</th><th>EVO 각성 무기</th></tr></thead>
          <tbody>${evoRows}</tbody>
        </table>
      `;
    }

    const crystalReadout = testModeActive ? '∞ (테스트 무한)' : SAVE.crystals.toLocaleString();
    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">
        <h1 style="margin:0">STEEL GEAR ROGUE v2.0 — 격납고</h1>
        <button id="hangarTestModeBtn" style="padding:5px 11px;font-size:11.5px;background:${testModeActive ? '#7e22ce' : '#1e293b'};border:1px solid ${testModeActive ? '#fde047' : '#64748b'}">🧪 테스트 모드 ${testModeActive ? 'ON (💎보석 무한)' : 'OFF'}</button>
      </div>
      <div class="stat-banner">
        <span class="stat-chip" style="border-color:#c084fc;color:#f0abfc">💎 크리스탈 ${crystalReadout}</span>
        <span class="stat-chip">🧪 샘플 ${SAVE.samples}</span>
        <span class="stat-chip">📘 설계도 ${SAVE.blueprints}</span>
        <span class="stat-chip">⚔ 총 공격력 ${totalAtk}</span>
        <span class="stat-chip">❤ 총 체력 ${totalHp}</span>
        <span class="stat-chip">⚡ 기본 쿨감 ${Math.round((meta.eqCd + meta.hangarCd) * 100)}%</span>
      </div>
      <div class="acc-bar">
        <div style="flex:1;min-width:220px">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;margin-bottom:4px">
            <strong style="color:#fde047">🎖 지휘관 Lv.${SAVE.accountLv}</strong>
            <span style="color:#cbd5e1">XP ${SAVE.accountXp || 0} / ${accNeed} (${accPct}%)</span>
          </div>
          <div class="acc-track"><div class="acc-fill" style="width:${accPct}%"></div></div>
          <div style="font-size:11px;color:#94a3b8;margin-top:4px">활성 특전: <span style="color:#e2e8f0">${meta.acc.summary}</span></div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button id="accLvUpBtn" class="gold" style="padding:5px 10px;font-size:11.5px">⬆ Lv+1</button>
          <button id="accResetBtn" class="sec" style="padding:5px 10px;font-size:11.5px">↺ Lv.1</button>
        </div>
      </div>
      <div class="tabs">
        <button class="tab-btn ${activeTab === 'deploy' ? 'active' : ''}" data-tab="deploy">🚀 출격 · 스테이지</button>
        <button class="tab-btn ${activeTab === 'equip' ? 'active' : ''}" data-tab="equip">🛡 장비 · 보급 상자</button>
        <button class="tab-btn ${activeTab === 'hangar' ? 'active' : ''}" data-tab="hangar">⚙ 격납고 강화</button>
        <button class="tab-btn ${activeTab === 'codex' ? 'active' : ''}" data-tab="codex">📚 특성 도감</button>
      </div>
      ${bodyHtml}
    `;
    overlay.classList.remove('hidden');

    if ($('accLvUpBtn')) $('accLvUpBtn').addEventListener('click', () => {
      SAVE.accountLv = (SAVE.accountLv || 1) + 1;
      SAVE.accountXp = 0;
      persistSave(); playSfx('level');
      showToast(`🎖 지휘관 Lv.${SAVE.accountLv} 달성! (${getAccountBonuses(SAVE.accountLv).summary})`, 2600);
      renderHangar();
    });
    if ($('accResetBtn')) $('accResetBtn').addEventListener('click', () => {
      SAVE.accountLv = 1;
      SAVE.accountXp = 0;
      persistSave();
      showToast('↺ 지휘관 레벨을 Lv.1로 초기화했습니다.', 1800);
      renderHangar();
    });

    if ($('hangarTestModeBtn')) $('hangarTestModeBtn').addEventListener('click', () => {
      setTestModeActive(!testModeActive);
      renderHangar();
    });
    panel.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { activeTab = b.dataset.tab; renderHangar(); }));
    panel.querySelectorAll('[data-stchap]').forEach(b => b.addEventListener('click', () => { stageChapterFilter = b.dataset.stchap; renderHangar(); }));
    panel.querySelectorAll('[data-ctype]').forEach(b => b.addEventListener('click', () => { codexTypeFilter = b.dataset.ctype; renderHangar(); }));
    panel.querySelectorAll('[data-cattr]').forEach(b => b.addEventListener('click', () => { codexAttrFilter = b.dataset.cattr; renderHangar(); }));
    panel.querySelectorAll('[data-eqcodex]').forEach(b => b.addEventListener('click', () => { eqCodexAttr = b.dataset.eqcodex; renderHangar(); }));
    panel.querySelectorAll('[data-ch]').forEach(el => el.addEventListener('click', () => {
      const cid = el.dataset.ch;
      if ((SAVE.unlockedChassis || ['vanguard']).includes(cid)) {
        SAVE.selChassis = cid;
        persistSave(); playSfx('level'); renderHangar();
      }
    }));
    panel.querySelectorAll('[data-buy-ch]').forEach(btn => btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const cid = btn.dataset.buyCh;
      const ch = CHASSIS.find(c => c.id === cid);
      enforceTestInfiniteGems();
      if (!ch || (SAVE.crystals || 0) < ch.priceCrystals) return;
      if (!testModeActive) SAVE.crystals -= ch.priceCrystals;
      enforceTestInfiniteGems();
      if (!Array.isArray(SAVE.unlockedChassis)) SAVE.unlockedChassis = ['vanguard'];
      if (!SAVE.unlockedChassis.includes(cid)) SAVE.unlockedChassis.push(cid);
      SAVE.selChassis = cid;
      persistSave(); playSfx('evo');
      showToast(`🎉 에픽 캐릭터 [${ch.name}] 해금 및 장착 완료!`, 3000);
      renderHangar();
    }));
    panel.querySelectorAll('[data-st]').forEach(el => el.addEventListener('click', () => { SAVE.selStage = Number(el.dataset.st); SAVE.selDiff = Number(el.dataset.df); persistSave(); renderHangar(); }));
    if ($('startRunBtn')) $('startRunBtn').addEventListener('click', () => startRun(false));
    if ($('startTestBtn')) $('startTestBtn').addEventListener('click', () => startRun(true));

    panel.querySelectorAll('[data-eqslot]').forEach(el => el.addEventListener('click', () => { selectedEqSlot = el.dataset.eqslot; renderHangar(); }));
    if ($('eqUpBtn')) $('eqUpBtn').addEventListener('click', () => {
      const it = SAVE.equipped[selectedEqSlot];
      const cs = 30 + it.lv * 20, cb = 1 + Math.floor(it.lv / 3);
      if (SAVE.samples >= cs && SAVE.blueprints >= cb) {
        SAVE.samples -= cs; SAVE.blueprints -= cb; it.lv++;
        persistSave(); playSfx('level'); renderHangar();
      }
    });
    if ($('eqMergeBtn')) $('eqMergeBtn').addEventListener('click', () => {
      const it = SAVE.equipped[selectedEqSlot];
      const { recipe, matches } = findMergeCandidates(it, SAVE.inventory);
      if (!recipe || matches.length < recipe.needCount) return;
      const toRemove = new Set(matches.slice(0, recipe.needCount));
      SAVE.inventory = SAVE.inventory.filter((_, idx) => !toRemove.has(idx));
      it.grade = recipe.nextGrade;
      it.isSPlus = recipe.nextIsSPlus;
      it.name = makeItem(it.slot, it.grade, it.lv, it.attr, it.isSPlus).name;
      persistSave(); playSfx('evo');
      showToast(`장비 합성 승급! [${recipe.nextLabel}] ${it.name}`, 2800);
      renderHangar();
    });
    if ($('eqBatchMergeBtn')) $('eqBatchMergeBtn').addEventListener('click', () => {
      const res = simulateBatchMerge(SAVE.inventory);
      if (res.totalMerges <= 0) return;
      SAVE.inventory = res.pool;
      persistSave(); playSfx('evo');
      const parts = [];
      if (res.created[1]) parts.push(`B +${res.created[1]}`);
      if (res.created[2]) parts.push(`A +${res.created[2]}`);
      if (res.created[3]) parts.push(`S +${res.created[3]}`);
      showToast(`⚡ 일괄 합성 완료 (${res.totalMerges}건): ${parts.join(', ')}`, 3200);
      renderHangar();
    });
    if ($('eqCodexToggleBtn')) $('eqCodexToggleBtn').addEventListener('click', () => {
      showEqCodex = !showEqCodex;
      renderHangar();
    });
    if ($('eqClearInvBtn')) $('eqClearInvBtn').addEventListener('click', () => {
      if (!SAVE.inventory.length) return;
      SAVE.inventory = [];
      persistSave();
      showToast('🗑 예비 장비 인벤토리를 모두 비웠습니다.', 2000);
      renderHangar();
    });
    const doNormalDraw = (count, cost) => {
      if (SAVE.samples < cost) return;
      SAVE.samples -= cost;
      const got = [];
      for (let i = 0; i < count; i++) {
        const slot = EQ_SLOTS[Math.floor(Math.random() * EQ_SLOTS.length)].id;
        const grade = rollNormalGrade();
        const item = makeItem(slot, grade, 1, null, false);
        SAVE.inventory.push(item);
        got.push(`[${UI.gradeLabel(grade, false)}] ${item.name}`);
      }
      persistSave(); playSfx('chest');
      showToast(`일반 보급 획득: ${got.join(', ')}`, 3200);
      renderHangar();
    };
    if ($('draw1Btn')) $('draw1Btn').addEventListener('click', () => doNormalDraw(1, 60));
    if ($('draw5Btn')) $('draw5Btn').addEventListener('click', () => doNormalDraw(5, 270));

    const doPremiumDraw = (count, cost) => {
      enforceTestInfiniteGems();
      if ((SAVE.crystals || 0) < cost) return;
      if (!testModeActive) SAVE.crystals -= cost;
      enforceTestInfiniteGems();
      const got = [];
      let gotSPlus = 0;
      for (let i = 0; i < count; i++) {
        const item = rollPremiumItem();
        SAVE.inventory.push(item);
        if (item.isSPlus) gotSPlus++;
        got.push(`[${UI.gradeLabel(item.grade, item.isSPlus)}] ${item.name}`);
      }
      persistSave(); playSfx(gotSPlus ? 'evo' : 'chest');
      const summary = count > 3 ? `총 ${count}개 (✦ S+ ${gotSPlus}개 포함) — ${got.slice(0, 4).join(', ')} ...` : got.join(', ');
      showToast(`💎 고급 뽑기 결과: ${summary}`, 3600);
      renderHangar();
    };
    if ($('premDraw1Btn')) $('premDraw1Btn').addEventListener('click', () => doPremiumDraw(1, 300));
    if ($('premDraw10Btn')) $('premDraw10Btn').addEventListener('click', () => doPremiumDraw(10, 2680));

    if ($('evWelcomeBtn')) $('evWelcomeBtn').addEventListener('click', () => {
      if (SAVE.claimedEvents && SAVE.claimedEvents.welcome) return;
      SAVE.claimedEvents = Object.assign({}, SAVE.claimedEvents, { welcome: true });
      SAVE.crystals = (SAVE.crystals || 0) + 3000;
      persistSave(); playSfx('chest');
      showToast('🎉 오픈 웰컴 이벤트 보상: 💎 퀀텀 크리스탈 +3,000 수령!', 2800);
      renderHangar();
    });
    const buyCrystalPack = (amount, label) => {
      SAVE.crystals = (SAVE.crystals || 0) + amount;
      persistSave(); playSfx('chest');
      showToast(`💳 [${label}] 모의 결제 완료! 💎 +${amount.toLocaleString()} 크리스탈 지급`, 2800);
      renderHangar();
    };
    if ($('shopPack1Btn')) $('shopPack1Btn').addEventListener('click', () => buyCrystalPack(600, '스타터 팩'));
    if ($('shopPack2Btn')) $('shopPack2Btn').addEventListener('click', () => buyCrystalPack(3000, '전술 보급 팩'));
    if ($('shopPack3Btn')) $('shopPack3Btn').addEventListener('click', () => buyCrystalPack(6500, '지휘관 마스터 팩'));
    panel.querySelectorAll('[data-inv]').forEach(el => el.addEventListener('click', () => {
      const idx = Number(el.dataset.inv);
      const picked = SAVE.inventory[idx];
      if (!picked) return;
      const prev = SAVE.equipped[picked.slot];
      const keepLv = Math.max(prev.lv, picked.lv);
      picked.lv = keepLv;
      prev.lv = 1;
      SAVE.equipped[picked.slot] = picked;
      SAVE.inventory.splice(idx, 1, prev);
      selectedEqSlot = picked.slot;
      persistSave(); renderHangar();
    }));

    panel.querySelectorAll('[data-hup]').forEach(b => b.addEventListener('click', () => {
      const u = HANGAR_UPGRADES.find(x => x.id === b.dataset.hup);
      if (!u) return;
      const lv = SAVE.hangar[u.id] || 0;
      const cost = u.baseCost + lv * u.stepCost;
      if (lv < u.maxLv && SAVE.samples >= cost) {
        SAVE.samples -= cost; SAVE.hangar[u.id] = lv + 1;
        persistSave(); playSfx('level'); renderHangar();
      }
    }));
  }

  // ===========================================================================
  // 10. Core Simulation Update (Infinite Open Field + Physics + Collision)
  // ===========================================================================
  function triggerDash() {
    if (!G || paused || G.over) return;
    if (G.dashCharges > 0 && G.dashActive <= 0) {
      G.dashCharges--;
      G.dashActive = 0.24;
      G.invuln = Math.max(G.invuln, 0.30);
      playSfx('boom');
    }
  }

  function resolveObstacleCollision(ent, entR, envObjs) {
    if (!envObjs || !envObjs.length) return;
    for (let i = 0; i < envObjs.length; i++) {
      const eo = envObjs[i];
      const obsR = (eo.r || 24) * 0.80;
      const minD = entR + obsR;
      const dx = ent.x - eo.x;
      const dy = ent.y - eo.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < minD * minD) {
        const d = Math.sqrt(d2) || 0.001;
        const push = minD - d;
        ent.x += (dx / d) * push;
        ent.y += (dy / d) * push;
      }
    }
  }

  function update(dt) {
    if (!G || paused || G.over) return;
    G.elapsed += dt;
    const newWave = Math.min(10, 1 + Math.floor(G.elapsed / WAVE_DUR));
    if (newWave !== G.wave) {
      G.wave = newWave;
      showToast(`WAVE ${G.wave}/10 돌입 — 적 공세가 더욱 거세집니다!`, 2400);
    }

    // 1. Movement (Keyboard + Mobile Virtual Joystick) — Zero world boundary clamps!
    let mx = 0, my = 0;
    if (keys['KeyW'] || keys['ArrowUp']) my -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) my += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
    const joy = window.__SGR_JOYSTICK;
    if (joy && joy.active && (Math.abs(joy.dx) > 0.05 || Math.abs(joy.dy) > 0.05)) {
      mx = joy.dx; my = joy.dy;
    }
    const mLen = Math.hypot(mx, my);
    if (mLen > 0.01) {
      mx /= mLen; my /= mLen;
      G.ang = Math.atan2(my, mx);
    }

    if (G.radarBoostT > 0) G.radarBoostT = Math.max(0, G.radarBoostT - dt);
    const tInfo = TERRAIN.getTerrainInfo(G.x, G.y, G.terrain.seed);
    // Shark Tank Special: Cancel river slowdown penalty AND add +50% speed while crossing rivers
    const effectiveTerrainSpd = (tInfo.inRiver && !tInfo.onBridge && G.ch.riverSpdBonus)
      ? (1 + G.ch.riverSpdBonus)
      : tInfo.spdMult;
    const boostMult = (G.dashActive > 0 ? 2.45 : 1.0) * (G.radarBoostT > 0 ? 1.18 : 1.0) * (G.playerSlowT > 0 ? 0.62 : 1.0);
    const spd = G.ch.spd * G.build.spdMult * effectiveTerrainSpd * boostMult;
    G.vx = mx * spd;
    G.vy = my * spd;
    G.x += G.vx * dt;
    G.y += G.vy * dt;
    resolveObstacleCollision(G, 19, G.envObjs);

    // Camera smoothly follows player across infinite world
    G.camX = G.x - W / 2;
    G.camY = G.y - H / 2;
    streamEnvChunks(G);
    streamOpenWorldPois(G);

    // Capture infinite open-world Supply Outposts & Global Magnet Relays
    if (G.pois && G.pois.length) {
      for (let i = 0; i < G.pois.length; i++) {
        const p = G.pois[i];
        if (p.type !== 'supply' && p.type !== 'radar') continue;
        if (G.visitedPois.has(p.id)) continue;
        if (Math.hypot(p.x - G.x, p.y - G.y) <= 48) {
          G.visitedPois.add(p.id);
          if (p.type === 'supply') {
            const heal = Math.round(G.maxHp * 0.28);
            G.hp = Math.min(G.maxHp, G.hp + heal);
            G.scrap += Math.round(65 * G.build.scrapMult);
            G.xp += Math.round(45 * G.build.xpMult);
            G.fx.push({ t: 'ring', x: p.x, y: p.y, r: 85, col: '#4ade80', life: 0.45, max: 0.45 });
            showToast(`📦 야전 보급 기지 확보! 체력 +${heal} · 고철 +65 · XP +45`, 2800);
            playSfx('chest');
          } else {
            G.globalMagnetT = 2.8;
            const totalOrbs = G.orbs.length;
            for (let oi = 0; oi < G.orbs.length; oi++) G.orbs[oi].magnetAll = true;
            G.fx.push({ t: 'ring', x: p.x, y: p.y, r: 220, col: '#38bdf8', life: 0.65, max: 0.65 });
            showToast(`🧲 자력 회수 기지 점령! 필드 전체 에너지 코어 ${totalOrbs}개 일괄 수집!`, 3000);
            playSfx('level');
          }
        }
      }
    }

    // Track treads & timers
    if (G.dashActive > 0) G.dashActive -= dt;
    if (G.dashCharges < G.maxDash) {
      G.dashCd += dt;
      if (G.dashCd >= (G.build.dashCdSec || 4.2)) { G.dashCd = 0; G.dashCharges++; }
    }
    if (G.invuln > 0) G.invuln -= dt;
    if (G.hitFlash > 0) G.hitFlash -= dt;
    if (G.shakeT > 0) {
      G.shakeT -= dt;
      G.shakeX = (Math.random() - 0.5) * 14 * (G.shakeT / 0.22);
      G.shakeY = (Math.random() - 0.5) * 14 * (G.shakeT / 0.22);
    } else { G.shakeX = 0; G.shakeY = 0; }

    G.tTread -= dt;
    if (G.tTread <= 0 && mLen > 0.1) {
      G.tTread = 0.09;
      G.treads.push({ x: G.x, y: G.y, ang: G.ang, skin: G.ch ? G.ch.id : 'vanguard', life: 1.4 });
      if (G.treads.length > 60) G.treads.shift();
    }
    for (let i = G.treads.length - 1; i >= 0; i--) {
      G.treads[i].life -= dt;
      if (G.treads[i].life <= 0) G.treads.splice(i, 1);
    }

    // Blade swing & radar animations
    G.radarAng += dt * 2.2;
    if (G.bladeSwingT > 0) {
      G.bladeSwingT -= dt;
      const p = 1 - Math.max(0, G.bladeSwingT / 0.24);
      G.bladeAng = G.bladeSwingBase + G.bladeSwingDir * (-1.3 + p * 2.6);
    } else {
      G.bladeAng = G.turAng;
    }

    // HP Regeneration
    G.tRegen += dt;
    if (G.tRegen >= 1.0) {
      G.tRegen -= 1.0;
      const heal = G.maxHp * G.build.regenPct + G.build.regenFlat;
      if (heal > 0 && G.hp < G.maxHp) G.hp = Math.min(gMaxHpSafe(G), G.hp + heal);
    }

    // 2. Continuous Spawning & Boss Milestones
    checkBossMilestones(G);
    const mins = G.elapsed / 60;
    const maxEnemies = Math.min(260, Math.round(56 + mins * 11.6));
    const spawnInterval = Math.max(0.12, (1.15 - mins * 0.052) * 0.5);
    G.tSpawn -= dt;
    if (G.tSpawn <= 0 && G.enemies.length < maxEnemies) {
      G.tSpawn = spawnInterval;
      const pack = mins >= 8 ? 3 : (mins >= 3 ? 2 : 1);
      for (let p = 0; p < pack; p++) {
        const elite = mins >= 2 && Math.random() < (0.06 + mins * 0.008);
        spawnEnemy(G, elite ? 'elite' : 'normal');
      }
    }

    // 3. Fire Weapons
    fireWeapons(G, dt);

    // 4. Update Molotov Fire Zones
    for (let i = G.molotovZones.length - 1; i >= 0; i--) {
      const z = G.molotovZones[i];
      z.life -= dt;
      z.tickCd -= dt;
      if (z.tickCd <= 0) {
        z.tickCd = 0.34;
        for (let j = G.enemies.length - 1; j >= 0; j--) {
          const e = G.enemies[j];
          if (Math.hypot(e.x - z.x, e.y - z.y) <= z.r + e.r) {
            dealDamage(G, e, z.dmg, z.evo ? '#38bdf8' : '#fb923c', 0, z.x, z.y, { isDebuff: true });
          }
        }
      }
      if (z.life <= 0) G.molotovZones.splice(i, 1);
    }

    // 5. Update Player Bullets
    for (let i = G.bullets.length - 1; i >= 0; i--) {
      const b = G.bullets[i];
      b.life -= dt;
      b.age = (b.age || 0) + dt;
      if (b.homing) {
        const t = findNearestEnemy(G, b.x, b.y, 520);
        if (t) {
          const spd = Math.hypot(b.vx, b.vy) || 420;
          const desired = Math.atan2(t.y - b.y, t.x - b.x);
          const cur = Math.atan2(b.vy, b.vx);
          let da = desired - cur;
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          const na = cur + Math.max(-dt * 5.2, Math.min(dt * 5.2, da));
          b.vx = Math.cos(na) * spd;
          b.vy = Math.sin(na) * spd;
        }
      }
      if (b.ret && b.age > 0.52) {
        const dx = G.x - b.x, dy = G.y - b.y;
        const d = Math.hypot(dx, dy) || 1;
        b.vx += (dx / d) * 1450 * dt;
        b.vy += (dy / d) * 1450 * dt;
        if (d < 24 && b.age > 0.75) { G.bullets.splice(i, 1); continue; }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      let removed = false;
      for (let j = G.enemies.length - 1; j >= 0; j--) {
        const e = G.enemies[j];
        if (b._hitSet && b._hitSet.has(e)) continue;
        if (Math.hypot(e.x - b.x, e.y - b.y) <= b.r + e.r) {
          if (!b._hitSet) b._hitSet = new Set();
          b._hitSet.add(e);
          if (b.aoe > 0) {
            explodeAoe(G, b.x, b.y, b.aoe, b.dmg, b.boosted ? '#c084fc' : '#fb923c');
            if (b.cluster) {
              for (let k = 0; k < 3; k++) {
                const ca = (k / 3) * Math.PI * 2 + Math.random();
                explodeAoe(G, b.x + Math.cos(ca) * 52, b.y + Math.sin(ca) * 52, 54, b.dmg * 0.45, '#f97316');
              }
            }
          } else {
            dealDamage(G, e, b.dmg, b.boosted ? '#c084fc' : '#fde047', 6, b.x, b.y, b.isSummon ? { isSummon: true } : null);
          }
          if (b.pierce > 0) { b.pierce--; }
          else { G.bullets.splice(i, 1); removed = true; break; }
        }
      }
      if (!removed && b.life <= 0) G.bullets.splice(i, 1);
    }

    // 6. Update Enemies (24 Archetype Gimmicks + 16 Stage/Alien Boss Patterns)
    if (G.playerSlowT > 0) G.playerSlowT = Math.max(0, G.playerSlowT - dt);
    for (let i = G.enemies.length - 1; i >= 0; i--) {
      const e = G.enemies[i];
      if (e.hp <= 0) { G.enemies.splice(i, 1); continue; }
      if (e.flash > 0) e.flash -= dt;
      if (e._sawCd > 0) e._sawCd -= dt;
      if (e.slowT > 0) e.slowT -= dt;
      if (e.vulnT > 0) e.vulnT -= dt;
      if (e.chargeT > 0) e.chargeT -= dt;
      if (e.shieldT > 0) e.shieldT -= dt;

      const dx = G.x - e.x, dy = G.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      if (!e.boss && d > 1300) { G.enemies.splice(i, 1); continue; }

      const a = Math.atan2(dy, dx);
      let moveAng = a;
      if (e.gimmick === 'slither_burst') {
        e.slitherPhase = (e.slitherPhase || 0) + dt * 4.2;
        moveAng = a + Math.sin(e.slitherPhase) * 0.62;
      }
      e.ang = moveAng;
      e.turAng = a;
      const slowM = e.slowT > 0 ? 0.55 : 1.0;
      const chargeM = e.chargeT > 0 ? 2.15 : 1.0;
      const moveD = (e.ranged && d < 260) ? 0.14 : (e.gimmick === 'healer' && d < 220 ? 0.25 : 1.0);
      e.x += Math.cos(moveAng) * e.spd * slowM * chargeM * moveD * dt;
      e.y += Math.sin(moveAng) * e.spd * slowM * chargeM * moveD * dt;
      if (!e.boss && !e.flying && e.model !== 'bomber_drone' && e.model !== 'prism' && e.model !== 'cryo_weaver' && e.model !== 'gravity_orb' && e.model !== 'archon_healer' && e.model !== 'void_reaper') {
        resolveObstacleCollision(e, e.r || 14, G.envObjs);
      }

      // Enemy-specific Gimmicks (Earth/Rift + Alien War S11~S20)
      if (!e.boss) {
        e.gimmickCd = (e.gimmickCd || 2.0) - dt;
        if (e.gimmick === 'charge' && e.gimmickCd <= 0 && d < 360) {
          e.gimmickCd = 3.2;
          e.chargeT = 0.55;
        } else if (e.gimmick === 'mortar' && e.gimmickCd <= 0 && d < 540) {
          e.gimmickCd = 3.6;
          G.enemyZones.push({ x: G.x + (Math.random() - 0.5) * 40, y: G.y + (Math.random() - 0.5) * 40, r: 52, dmg: e.dmg * 1.3, kind: 'mortar', col: 0xf43f5e, life: 1.05, max: 1.05 });
        } else if (e.gimmick === 'kamikaze' && d < 62) {
          G.enemyZones.push({ x: e.x, y: e.y, r: 66, dmg: e.dmg * 1.4, kind: 'mortar', col: 0xf97316, life: 0.42, max: 0.42 });
          e.hp = 0;
          G.fx.push({ t: 'ring', x: e.x, y: e.y, r: 66, col: '#f97316', life: 0.3, max: 0.3 });
          continue;
        } else if (e.gimmick === 'sniper' && e.gimmickCd <= 0 && d < 640) {
          e.gimmickCd = 2.9;
          G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 440, vy: Math.sin(a) * 440, r: 6, dmg: e.dmg * 1.25, life: 2.6 });
        } else if (e.gimmick === 'flame' && e.gimmickCd <= 0 && d < 320) {
          e.gimmickCd = 2.1;
          for (let s = -1; s <= 1; s++) {
            const sa = a + s * 0.22;
            G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 265, vy: Math.sin(sa) * 265, r: 7, dmg: e.dmg * 0.85, life: 1.6 });
          }
        } else if (e.gimmick === 'emp' && e.gimmickCd <= 0 && d < 320) {
          e.gimmickCd = 4.2;
          G.enemyZones.push({ x: e.x, y: e.y, r: 105, dmg: 0, kind: 'emp', col: 0x38bdf8, life: 0.9, max: 0.9 });
        } else if (e.gimmick === 'cryo' && e.gimmickCd <= 0 && d < 480) {
          e.gimmickCd = 2.6;
          for (let s = -1; s <= 1; s++) {
            const sa = a + s * 0.26;
            G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 255, vy: Math.sin(sa) * 255, r: 7, dmg: e.dmg * 0.9, slow: true, life: 2.5 });
          }
        } else if (e.gimmick === 'gravity' && e.gimmickCd <= 0 && d < 340) {
          e.gimmickCd = 4.4;
          G.enemyZones.push({ x: e.x, y: e.y, r: 135, dmg: 0, kind: 'gravity', col: 0xa855f7, life: 1.4, max: 1.4 });
        } else if (e.gimmick === 'healer' && e.gimmickCd <= 0) {
          e.gimmickCd = 3.8;
          G.enemyZones.push({ x: e.x, y: e.y, r: 115, dmg: 0, kind: 'heal', col: 0x4ade80, life: 0.75, max: 0.75 });
          for (let j = 0; j < G.enemies.length; j++) {
            const ally = G.enemies[j];
            if (ally.hp > 0 && Math.hypot(ally.x - e.x, ally.y - e.y) <= 120) {
              ally.hp = Math.min(ally.maxHp, ally.hp + Math.round(ally.maxHp * 0.14));
            }
          }
        } else if (e.gimmick === 'blink' && e.gimmickCd <= 0 && d < 420 && d > 95) {
          e.gimmickCd = 3.9;
          const ba = a + (Math.random() < 0.5 ? 1.25 : -1.25);
          e.x = G.x + Math.cos(ba) * 120;
          e.y = G.y + Math.sin(ba) * 120;
          G.fx.push({ t: 'ring', x: e.x, y: e.y, r: 42, col: '#c084fc', life: 0.28, max: 0.28 });
        } else if (e.gimmick === 'phase_leap' && e.gimmickCd <= 0 && d < 440) {
          e.gimmickCd = 3.1;
          e.chargeT = 0.65;
          for (const off of [-0.14, 0.14]) {
            const sa = a + off;
            G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 355, vy: Math.sin(sa) * 355, r: 6, dmg: e.dmg * 0.95, life: 2.0 });
          }
        } else if (e.gimmick === 'acid_pool' && e.gimmickCd <= 0 && d < 520) {
          e.gimmickCd = 3.5;
          const tx = G.x + (Math.random() - 0.5) * 65;
          const ty = G.y + (Math.random() - 0.5) * 65;
          G.enemyZones.push({ x: tx, y: ty, r: 60, dmg: e.dmg * 0.52, kind: 'acid', col: 0xff1e42, life: 2.8, max: 2.8, tickCd: 0.30 });
        } else if (e.gimmick === 'ally_shield' && e.gimmickCd <= 0 && d < 540) {
          e.gimmickCd = 3.6;
          for (let j = 0; j < G.enemies.length; j++) {
            const ally = G.enemies[j];
            if (ally.hp > 0 && Math.hypot(ally.x - e.x, ally.y - e.y) <= 165) {
              ally.shieldT = Math.max(ally.shieldT || 0, 2.5);
            }
          }
          G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 290, vy: Math.sin(a) * 290, r: 7, dmg: e.dmg, life: 2.6 });
        } else if (e.gimmick === 'slither_burst' && e.gimmickCd <= 0 && d < 480) {
          e.gimmickCd = 2.8;
          for (let s = 0; s < 4; s++) {
            const sa = a + (s - 1.5) * 0.20;
            G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 280, vy: Math.sin(sa) * 280, r: 7, dmg: e.dmg * 0.88, slow: true, life: 2.3 });
          }
        } else if (e.gimmick === 'slag_ring' && e.gimmickCd <= 0 && d < 320) {
          e.gimmickCd = 3.7;
          G.enemyZones.push({ x: e.x, y: e.y, r: 78, dmg: e.dmg * 1.15, kind: 'mortar', col: 0xf43f5e, life: 0.9, max: 0.9 });
          for (let s = 0; s < 6; s++) {
            const sa = a + (s / 6) * Math.PI * 2;
            G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 245, vy: Math.sin(sa) * 245, r: 7, dmg: e.dmg * 0.85, life: 2.0 });
          }
        } else if (e.gimmick === 'chrono_field' && e.gimmickCd <= 0 && d < 540) {
          e.gimmickCd = 3.9;
          const px = G.x + (G.vx || 0) * 0.48;
          const py = G.y + (G.vy || 0) * 0.48;
          G.enemyZones.push({ x: px, y: py, r: 92, dmg: 0, kind: 'emp', col: 0xff1e42, life: 1.35, max: 1.35 });
          for (const off of [-0.08, 0.08]) {
            const sa = a + off;
            G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 395, vy: Math.sin(sa) * 395, r: 6, dmg: e.dmg * 1.05, life: 2.5 });
          }
        } else if (e.gimmick === 'brood_spawn' && e.gimmickCd <= 0 && d < 620) {
          e.gimmickCd = 4.6;
          if (G.enemies.length < 250) {
            for (let k = 0; k < 2; k++) {
              const ba = a + (k === 0 ? -0.6 : 0.6);
              spawnEnemy(G, 'normal', 'xeno_larva', e.x + Math.cos(ba) * 28, e.y + Math.sin(ba) * 28);
            }
          }
        } else if (e.gimmick === 'laser_cross' && e.gimmickCd <= 0 && d < 540) {
          e.gimmickCd = 2.9;
          e._crossRot = ((e._crossRot || 0) + Math.PI / 4) % (Math.PI / 2);
          for (let s = 0; s < 4; s++) {
            const sa = a + e._crossRot + (s / 4) * Math.PI * 2;
            G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 370, vy: Math.sin(sa) * 370, r: 6, dmg: e.dmg * 1.05, life: 2.5 });
          }
        } else if (e.gimmick === 'siphon_beam' && e.gimmickCd <= 0 && d < 460) {
          e.gimmickCd = 3.8;
          G.enemyZones.push({ x: (e.x + G.x) * 0.5, y: (e.y + G.y) * 0.5, r: 120, dmg: 0, kind: 'gravity', col: 0xff1e42, life: 1.35, max: 1.35 });
          for (let s = -1; s <= 1; s++) {
            const sa = a + s * 0.16;
            G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 320, vy: Math.sin(sa) * 320, r: 7, dmg: e.dmg, life: 2.4 });
          }
        } else if (e.gimmick === 'omega_lance' && e.gimmickCd <= 0 && d < 540) {
          e.gimmickCd = 3.4;
          if (d > 145) {
            const ba = a + (Math.random() < 0.5 ? 1.15 : -1.15);
            e.x = G.x + Math.cos(ba) * 165;
            e.y = G.y + Math.sin(ba) * 165;
          }
          const na = Math.atan2(G.y - e.y, G.x - e.x);
          for (let s = -2; s <= 2; s++) {
            const sa = na + s * 0.18;
            G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 365, vy: Math.sin(sa) * 365, r: 7, dmg: e.dmg * 1.05, life: 2.5 });
          }
          G.enemyZones.push({ x: G.x, y: G.y, r: 56, dmg: e.dmg * 1.2, kind: 'mortar', col: 0xff1e42, life: 1.0, max: 1.0 });
        }
      } else {
        // Stage & Alien War Boss Pattern Engine (16 distinct boss patterns)
        e.fireCd -= dt;
        e.gimmickCd = (e.gimmickCd || 2.8) - dt;
        const pat = e.bossPattern || 'barrage';
        if (e.fireCd <= 0 && d < 680) {
          e.fireCd = e.bossTier === 'final' ? 1.25 : 1.65;
          if (pat === 'spiral_bullet' || pat === 'singularity_storm') {
            e.spiralPhase = (e.spiralPhase || 0) + 0.45;
            const cnt = e.bossTier === 'final' ? 10 : 8;
            for (let s = 0; s < cnt; s++) {
              const sa = e.spiralPhase + (s / cnt) * Math.PI * 2;
              G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 260, vy: Math.sin(sa) * 260, r: 8, dmg: e.dmg, life: 3.6 });
              if (pat === 'singularity_storm' && s % 2 === 0) {
                const rsa = -e.spiralPhase + (s / cnt) * Math.PI * 2;
                G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(rsa) * 215, vy: Math.sin(rsa) * 215, r: 7, dmg: e.dmg * 0.9, slow: true, life: 3.6 });
              }
            }
          } else if (pat === 'sniper_volley' || pat === 'chrono_prison') {
            for (let s = -1; s <= 1; s++) {
              const sa = a + s * 0.12;
              G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 435, vy: Math.sin(sa) * 435, r: 7, dmg: e.dmg * 1.15, life: 3.0 });
            }
          } else if (pat === 'laser_cross_nova') {
            e.spiralPhase = ((e.spiralPhase || 0) + Math.PI / 8) % (Math.PI / 4);
            for (let s = 0; s < 8; s++) {
              const sa = e.spiralPhase + (s / 8) * Math.PI * 2;
              G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 365, vy: Math.sin(sa) * 365, r: 8, dmg: e.dmg * 1.05, life: 3.2 });
            }
          } else {
            const shots = e.bossTier === 'final' ? 7 : 5;
            for (let s = 0; s < shots; s++) {
              const sa = a + (s - (shots - 1) / 2) * 0.24;
              G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 285, vy: Math.sin(sa) * 285, r: 8, dmg: e.dmg, life: 3.4 });
            }
          }
        }
        if (e.gimmickCd <= 0 && d < 680) {
          e.gimmickCd = e.bossTier === 'final' ? 3.2 : 4.0;
          if (pat === 'mortar_rain') {
            for (let m = 0; m < 4; m++) {
              G.enemyZones.push({ x: G.x + (Math.random() - 0.5) * 190, y: G.y + (Math.random() - 0.5) * 190, r: 64, dmg: e.dmg * 1.15, kind: 'mortar', col: 0xf43f5e, life: 1.15, max: 1.15 });
            }
          } else if (pat === 'charge_nova' || pat === 'blade_whirl') {
            e.chargeT = 0.85;
            const ringCnt = 12;
            for (let s = 0; s < ringCnt; s++) {
              const sa = (s / ringCnt) * Math.PI * 2;
              G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 260, vy: Math.sin(sa) * 260, r: 7, dmg: e.dmg * 0.85, life: 3.0 });
            }
          } else if (pat === 'summon_escort' && G.enemies.length < 240) {
            for (let k = 0; k < 2; k++) spawnEnemy(G, 'normal');
          } else if (pat === 'emp_slam') {
            G.enemyZones.push({ x: e.x, y: e.y, r: 165, dmg: 0, kind: 'emp', col: 0x38bdf8, life: 1.1, max: 1.1 });
          } else if (pat === 'gravity_pull' || pat === 'singularity_storm') {
            G.enemyZones.push({ x: e.x, y: e.y, r: 225, dmg: 0, kind: 'gravity', col: 0xa855f7, life: 1.85, max: 1.85 });
          } else if (pat === 'void_blink') {
            const ba = a + (Math.random() < 0.5 ? 1.4 : -1.4);
            e.x = G.x + Math.cos(ba) * 195;
            e.y = G.y + Math.sin(ba) * 195;
            G.fx.push({ t: 'ring', x: e.x, y: e.y, r: 88, col: '#e879f9', life: 0.35, max: 0.35 });
            for (let s = 0; s < 10; s++) {
              const sa = (s / 10) * Math.PI * 2;
              G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 290, vy: Math.sin(sa) * 290, r: 7, dmg: e.dmg * 0.9, life: 3.0 });
            }
          } else if (pat === 'acid_tempest') {
            for (let m = 0; m < 4; m++) {
              const ma = (m / 4) * Math.PI * 2 + G.elapsed;
              G.enemyZones.push({ x: G.x + Math.cos(ma) * 95, y: G.y + Math.sin(ma) * 95, r: 62, dmg: e.dmg * 0.65, kind: 'acid', col: 0xff1e42, life: 2.8, max: 2.8, tickCd: 0.3 });
            }
          } else if (pat === 'brood_armada') {
            if (G.enemies.length < 245) {
              for (let k = 0; k < 3; k++) {
                const ba = a + (k - 1) * 0.85;
                spawnEnemy(G, 'normal', G.stageIdx >= 10 ? 'xeno_stalker' : null, e.x + Math.cos(ba) * 52, e.y + Math.sin(ba) * 52);
              }
            }
          } else if (pat === 'laser_cross_nova') {
            for (let m = 0; m < 3; m++) {
              G.enemyZones.push({ x: G.x + (Math.random() - 0.5) * 170, y: G.y + (Math.random() - 0.5) * 170, r: 62, dmg: e.dmg * 1.15, kind: 'mortar', col: 0xff1e42, life: 1.05, max: 1.05 });
            }
          } else if (pat === 'chrono_prison') {
            for (let m = 0; m < 4; m++) {
              const ma = (m / 4) * Math.PI * 2;
              G.enemyZones.push({ x: G.x + Math.cos(ma) * 125, y: G.y + Math.sin(ma) * 125, r: 68, dmg: 0, kind: 'emp', col: 0xff1e42, life: 1.6, max: 1.6 });
            }
          } else if (pat === 'cosmic_apocalypse') {
            const ba = a + (Math.random() < 0.5 ? 1.35 : -1.35);
            e.x = G.x + Math.cos(ba) * 215;
            e.y = G.y + Math.sin(ba) * 215;
            G.fx.push({ t: 'ring', x: e.x, y: e.y, r: 105, col: '#f43f5e', life: 0.38, max: 0.38 });
            for (let s = 0; s < 14; s++) {
              const sa = (s / 14) * Math.PI * 2;
              const spd = (s % 2 === 0) ? 320 : 225;
              G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * spd, vy: Math.sin(sa) * spd, r: 8, dmg: e.dmg, life: 3.4 });
            }
            for (let m = 0; m < 3; m++) {
              G.enemyZones.push({ x: G.x + (Math.random() - 0.5) * 160, y: G.y + (Math.random() - 0.5) * 160, r: 68, dmg: e.dmg * 1.25, kind: 'mortar', col: 0xff1e42, life: 1.1, max: 1.1 });
            }
          }
        }
      }

      // Contact damage to player
      if (d < e.r + 18 && G.invuln <= 0) {
        damagePlayer(G, e.dmg);
      }
    }

    // 7. Update Enemy Bullets & Enemy Hazard Zones
    for (let i = G.eBullets.length - 1; i >= 0; i--) {
      const eb = G.eBullets[i];
      eb.life -= dt;
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      if (Math.hypot(eb.x - G.x, eb.y - G.y) <= eb.r + 16 && G.invuln <= 0) {
        if (eb.slow) G.playerSlowT = Math.max(G.playerSlowT, 1.5);
        damagePlayer(G, eb.dmg);
        G.eBullets.splice(i, 1);
        continue;
      }
      if (eb.life <= 0) G.eBullets.splice(i, 1);
    }

    for (let i = G.enemyZones.length - 1; i >= 0; i--) {
      const ez = G.enemyZones[i];
      ez.life -= dt;
      const dist = Math.hypot(G.x - ez.x, G.y - ez.y);
      if (ez.kind === 'emp' && dist <= ez.r) {
        G.playerSlowT = Math.max(G.playerSlowT, 1.1);
      } else if (ez.kind === 'gravity' && dist <= ez.r && dist > 26) {
        G.x += ((ez.x - G.x) / dist) * 95 * dt;
        G.y += ((ez.y - G.y) / dist) * 95 * dt;
      } else if (ez.kind === 'acid') {
        ez.tickCd = (ez.tickCd || 0) - dt;
        if (dist <= ez.r + 12) {
          G.playerSlowT = Math.max(G.playerSlowT, 0.75);
          if (ez.tickCd <= 0 && G.invuln <= 0) {
            ez.tickCd = 0.45;
            damagePlayer(G, Math.max(3, Math.round(ez.dmg || 8)));
          }
        }
      }
      if (ez.life <= 0) {
        if (ez.kind === 'mortar') {
          G.fx.push({ t: 'ring', x: ez.x, y: ez.y, r: ez.r, col: '#f43f5e', life: 0.32, max: 0.32 });
          playSfx('boom');
          if (dist <= ez.r + 16 && G.invuln <= 0) damagePlayer(G, ez.dmg || 15);
        }
        G.enemyZones.splice(i, 1);
      }
    }

    // 8. Collect XP Orbs
    if (G.globalMagnetT > 0) G.globalMagnetT = Math.max(0, G.globalMagnetT - dt);
    const magR = G.build.magnetR * (G.radarBoostT > 0 ? 1.45 : 1.0);
    let gainedXp = false;
    for (let i = G.orbs.length - 1; i >= 0; i--) {
      const o = G.orbs[i];
      const dx = G.x - o.x, dy = G.y - o.y;
      const d = Math.hypot(dx, dy) || 1;
      const vacuum = !!(o.magnetAll || G.globalMagnetT > 0);
      if (!vacuum && d > 1500) { G.orbs.splice(i, 1); continue; }
      if (vacuum) {
        const pull = Math.max(920, d * 3.8) * dt;
        o.x += (dx / d) * pull;
        o.y += (dy / d) * pull;
      } else if (d < magR) {
        const pull = 460 * dt;
        o.x += (dx / d) * pull;
        o.y += (dy / d) * pull;
      }
      if (d < (vacuum ? 34 : 24)) {
        G.xp += Math.round(o.xp * G.build.xpMult);
        G.orbs.splice(i, 1);
        gainedXp = true;
      }
    }
    if (gainedXp) {
      const xb = $('xpbar');
      if (xb) {
        xb.classList.add('xp-pulse');
        clearTimeout(update._xpPulseT);
        update._xpPulseT = setTimeout(() => xb.classList.remove('xp-pulse'), 180);
      }
    }
    if (G.xp >= G.xpNeed) {
      G.xp -= G.xpNeed;
      G.level++;
      G.xpNeed = Math.round(36 + G.level * 18 + Math.pow(G.level, 1.38) * 5.2);
      recalcStats(G, true);
      openLevelUpModal(G);
      return;
    }

    // 9. Collect Boss Lucky Chests
    for (let i = G.chests.length - 1; i >= 0; i--) {
      const ch = G.chests[i];
      if (Math.hypot(ch.x - G.x, ch.y - G.y) <= 38) {
        G.chests.splice(i, 1);
        openBossChestModal(G, ch.rolls);
        return;
      }
    }

    // 10. Decay VFX
    for (let i = G.fx.length - 1; i >= 0; i--) {
      G.fx[i].life -= dt;
      if (G.fx[i].t === 'txt') G.fx[i].y -= 28 * dt;
      if (G.fx[i].life <= 0) G.fx.splice(i, 1);
    }
    for (let i = G.lightningBolts.length - 1; i >= 0; i--) {
      G.lightningBolts[i].life -= dt;
      if (G.lightningBolts[i].life <= 0) G.lightningBolts.splice(i, 1);
    }
    for (let i = G.bladeArcs.length - 1; i >= 0; i--) {
      G.bladeArcs[i].life -= dt;
      if (G.bladeArcs[i].life <= 0) G.bladeArcs.splice(i, 1);
    }
  }

  function gMaxHpSafe(g) { return Math.max(1, g.maxHp || 100); }

  function damagePlayer(g, rawDmg) {
    if (g.godMode) {
      g.invuln = 0.25;
      g.fx.push({ t: 'txt', x: g.x, y: g.y - 26, txt: '무적', col: '#38bdf8', life: 0.35, max: 0.35 });
      return;
    }
    const taken = Math.max(1, Math.round(rawDmg * (1 - g.build.dr)));
    g.hp -= taken;
    g.invuln = 0.42;
    g.hitFlash = 0.22;
    g.shakeT = 0.22;
    triggerHitFeedback(taken);
    g.fx.push({ t: 'txt', x: g.x, y: g.y - 26, txt: `-${taken}`, col: '#f43f5e', life: 0.55, max: 0.55 });
    if (g.hp <= 0) {
      if (g.revivesLeft > 0) {
        g.revivesLeft--;
        g.hp = Math.round(g.maxHp * 0.5);
        g.invuln = 2.2;
        g.fx.push({ t: 'ring', x: g.x, y: g.y, r: 190, col: '#4ade80', life: 0.55, max: 0.55 });
        for (let i = 0; i < g.enemies.length; i++) {
          const e = g.enemies[i];
          const d = Math.hypot(e.x - g.x, e.y - g.y);
          if (d < 210 && !e.boss) {
            const a = Math.atan2(e.y - g.y, e.x - g.x);
            e.x += Math.cos(a) * 95;
            e.y += Math.sin(a) * 95;
          }
        }
        playSfx('evo');
        showToast('🛡 지원 장갑 긴급 부활 발동! (HP 50% · 2.2초 무적)', 3000);
        return;
      }
      g.hp = 0;
      finishRun(false);
    }
  }

  // ===========================================================================
  // 11. 2D Tactical Overlay + Player-Centered Infinite Radar Minimap
  // ===========================================================================
  function drawProjectile25D(b, time) {
    const ang = Math.atan2(b.vy || 0, b.vx || 1);
    const kind = b.wave ? 'wave' : (b.kind || 'mg');
    const boosted = !!b.boosted;
    const shadowOffY = kind === 'wave' ? 6 : 9;

    // Ground drop shadow for 2.5D elevation depth
    ctx.save();
    ctx.translate(b.x, b.y + shadowOffY);
    ctx.rotate(kind === 'boomerang' ? time * 14 : ang);
    ctx.fillStyle = 'rgba(2,6,23,0.38)';
    ctx.beginPath();
    if (kind === 'missile') ctx.ellipse(0, 0, 12, 3.6, 0, 0, Math.PI * 2);
    else if (kind === 'shell') ctx.ellipse(0, 0, 9.5, 3.8, 0, 0, Math.PI * 2);
    else if (kind === 'drill') ctx.ellipse(0, 0, 11, 3.2, 0, 0, Math.PI * 2);
    else if (kind === 'boomerang') ctx.ellipse(0, 0, 13, 6, 0, 0, Math.PI * 2);
    else ctx.ellipse(0, 0, 7.5, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(b.x, b.y);
    if (kind === 'missile') {
      ctx.rotate(ang);
      // Thruster flame + smoke puff
      const fl = 9 + Math.sin(time * 48 + b.x) * 3.5;
      const fGrad = ctx.createLinearGradient(-11 - fl, 0, -9, 0);
      fGrad.addColorStop(0, 'rgba(251,146,60,0)');
      fGrad.addColorStop(0.5, boosted ? 'rgba(216,180,254,0.85)' : 'rgba(251,146,60,0.9)');
      fGrad.addColorStop(1, '#fffbeb');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.moveTo(-9, -3.2); ctx.lineTo(-11 - fl, 0); ctx.lineTo(-9, 3.2);
      ctx.closePath(); ctx.fill();
      // Tail fins
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(-9, -3); ctx.lineTo(-12, -7.5); ctx.lineTo(-4, -3);
      ctx.moveTo(-9, 3); ctx.lineTo(-12, 7.5); ctx.lineTo(-4, 3);
      ctx.closePath(); ctx.fill();
      // Shaded 2.5D cylindrical fuselage
      const bodyG = ctx.createLinearGradient(0, -4, 0, 4);
      bodyG.addColorStop(0, '#f8fafc');
      bodyG.addColorStop(0.45, '#cbd5e1');
      bodyG.addColorStop(1, '#475569');
      ctx.fillStyle = bodyG;
      ctx.fillRect(-9, -3.4, 15, 6.8);
      // Hazard stripe
      ctx.fillStyle = boosted ? '#a855f7' : '#f59e0b';
      ctx.fillRect(0.5, -3.4, 2.8, 6.8);
      // Nosecone
      ctx.fillStyle = boosted ? '#c084fc' : '#ef4444';
      ctx.beginPath();
      ctx.moveTo(6, -3.4); ctx.lineTo(13.5, 0); ctx.lineTo(6, 3.4);
      ctx.closePath(); ctx.fill();
    } else if (kind === 'shell') {
      ctx.rotate(ang);
      const sGrad = ctx.createLinearGradient(0, -4.5, 0, 4.5);
      sGrad.addColorStop(0, boosted ? '#f5d0fe' : '#fef08a');
      sGrad.addColorStop(0.5, boosted ? '#a855f7' : '#f97316');
      sGrad.addColorStop(1, '#7c2d12');
      ctx.fillStyle = sGrad;
      ctx.beginPath();
      ctx.moveTo(-8, -3.8); ctx.lineTo(5, -3.8); ctx.quadraticCurveTo(12, 0, 5, 3.8); ctx.lineTo(-8, 3.8);
      ctx.closePath(); ctx.fill();
      // Copper driving band
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-5, -3.8, 2.4, 7.6);
    } else if (kind === 'drill') {
      ctx.rotate(ang);
      // Fluted tungsten drill cone
      const dGrad = ctx.createLinearGradient(0, -4, 0, 4);
      dGrad.addColorStop(0, '#e0f2fe');
      dGrad.addColorStop(0.5, boosted ? '#c084fc' : '#38bdf8');
      dGrad.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = dGrad;
      ctx.beginPath();
      ctx.moveTo(-9, -4.2); ctx.lineTo(13, 0); ctx.lineTo(-9, 4.2);
      ctx.closePath(); ctx.fill();
      // Helical energy ribs
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      for (let x = -5; x <= 6; x += 4.5) {
        ctx.beginPath(); ctx.moveTo(x - 1, -3); ctx.lineTo(x + 1.5, 3); ctx.stroke();
      }
    } else if (kind === 'boomerang') {
      ctx.rotate(time * 15);
      ctx.strokeStyle = boosted ? '#e879f9' : '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, boosted ? 12 : 9, 0, Math.PI * 2); ctx.stroke();
      for (let k = 0; k < 4; k++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = boosted ? '#f0abfc' : '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(2, -2); ctx.lineTo(boosted ? 16 : 12, -3.5); ctx.lineTo(boosted ? 13 : 10, 2); ctx.lineTo(2, 2);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'wave') {
      ctx.rotate(ang);
      const r = boosted ? 18 : 13;
      ctx.strokeStyle = boosted ? 'rgba(244,63,94,0.88)' : 'rgba(56,189,248,0.88)';
      ctx.lineWidth = boosted ? 7 : 5;
      ctx.beginPath(); ctx.arc(-4, 0, r, -1.05, 1.05); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(-4, 0, r, -0.85, 0.85); ctx.stroke();
    } else {
      // High-velocity tracer bullet (mg / ally)
      ctx.rotate(ang);
      const tGrad = ctx.createLinearGradient(-10, 0, 8, 0);
      tGrad.addColorStop(0, 'rgba(253,224,71,0)');
      tGrad.addColorStop(0.55, boosted ? '#c084fc' : (kind === 'ally' ? '#38bdf8' : '#facc15'));
      tGrad.addColorStop(1, '#ffffff');
      ctx.fillStyle = tGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, boosted ? 10 : 8, boosted ? 3 : 2.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function draw(dt) {
    if (!G) {
      ctx.clearRect(0, 0, W, H);
      return;
    }
    const camX = G.camX + G.shakeX;
    const camY = G.camY + G.shakeY;

    // 3D WebGL Background & Entities
    if (glRenderer) {
      const evoCount = Object.keys(G.evos).length;
      glRenderer.syncAndRender(G, dt, G.elapsed, evoCount > 0 ? 1 : 0, G.st.alien, camX, camY);
      ctx.clearRect(0, 0, W, H);
    } else {
      // Full 2.5D shaded fallback when WebGL is unavailable
      ctx.fillStyle = G.st.alien ? '#19142b' : '#213022';
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.translate(-camX, -camY);
      const gx0 = Math.floor(camX / 80) * 80, gy0 = Math.floor(camY / 80) * 80;
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      for (let gx = gx0; gx < camX + W + 80; gx += 80) { ctx.beginPath(); ctx.moveTo(gx, camY); ctx.lineTo(gx, camY + H); ctx.stroke(); }
      for (let gy = gy0; gy < camY + H + 80; gy += 80) { ctx.beginPath(); ctx.moveTo(camX, gy); ctx.lineTo(camX + W, gy); ctx.stroke(); }
      // 2.5D faceted XP crystals with drop shadow
      for (const o of G.orbs) {
        const s = o.big ? 6.5 : 4.5;
        ctx.fillStyle = 'rgba(2,6,23,0.38)';
        ctx.beginPath(); ctx.ellipse(o.x, o.y + s + 2, s * 0.9, s * 0.4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = o.big ? '#f59e0b' : '#0284c7';
        ctx.beginPath();
        ctx.moveTo(o.x, o.y - s); ctx.lineTo(o.x + s * 0.85, o.y); ctx.lineTo(o.x, o.y + s); ctx.lineTo(o.x - s * 0.85, o.y);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = o.big ? '#fef08a' : '#bae6fd';
        ctx.beginPath();
        ctx.moveTo(o.x, o.y - s); ctx.lineTo(o.x + s * 0.45, o.y - s * 0.15); ctx.lineTo(o.x, o.y + s * 0.2); ctx.lineTo(o.x - s * 0.45, o.y - s * 0.15);
        ctx.closePath(); ctx.fill();
      }
      // 2.5D beveled boss chests
      for (const ch of G.chests) {
        ctx.fillStyle = 'rgba(2,6,23,0.42)';
        ctx.beginPath(); ctx.ellipse(ch.x, ch.y + 13, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#b45309'; ctx.fillRect(ch.x - 14, ch.y - 6, 28, 17);
        ctx.fillStyle = '#f59e0b'; ctx.fillRect(ch.x - 15, ch.y - 12, 30, 8);
        ctx.fillStyle = '#fef08a'; ctx.fillRect(ch.x - 3, ch.y - 7, 6, 6);
      }
      // 2.5D shaded projectiles (missiles, shells, drills, boomerangs, waves, tracers)
      for (const b of G.bullets) drawProjectile25D(b, G.elapsed);
      // High-visibility 2.5D enemy plasma orbs
      for (const eb of G.eBullets) {
        const rad = eb.r >= 8 ? 9.5 : 8.2;
        ctx.fillStyle = 'rgba(2,6,23,0.42)';
        ctx.beginPath(); ctx.ellipse(eb.x, eb.y + 9, rad, 3.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(eb.x, eb.y, rad + 2.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(9,13,22,0.85)'; ctx.fill();
        const eg = ctx.createRadialGradient(eb.x, eb.y, 1.5, eb.x, eb.y, rad + 1);
        eg.addColorStop(0, '#ffffff');
        eg.addColorStop(0.42, eb.slow ? '#7dd3fc' : '#ff5c8a');
        eg.addColorStop(0.82, eb.slow ? '#0284c7' : '#ff1e56');
        eg.addColorStop(1, 'rgba(255,30,86,0)');
        ctx.fillStyle = eg;
        ctx.beginPath(); ctx.arc(eb.x, eb.y, rad + 1, 0, Math.PI * 2); ctx.fill();
      }
      for (const e of G.enemies) {
        if (window.SGR3D && window.SGR3D.drawEnemy) {
          window.SGR3D.drawEnemy(ctx, e.x, e.y, e.model || 'empire', e.ang || 0, e.turAng || 0, e.scale || 7, G.elapsed, false, false);
        } else {
          ctx.fillStyle = e.boss ? '#f43f5e' : '#ef4444'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (window.SGR3D && window.SGR3D.drawPlayer) {
        const mode = (G.ch && G.ch.mode) ? G.ch.mode : 'cannon';
        const tur = mode === 'blade' ? (G.bladeAng || 0) : (mode === 'command' ? (G.radarAng || 0) : (G.turAng || 0));
        window.SGR3D.drawPlayer(ctx, G.x, G.y, mode, G.ang || 0, tur, Object.keys(G.evos).length > 0 ? 1 : 0, G.dashActive > 0, G.elapsed);
      } else {
        ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(G.x, G.y, 18, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(-camX, -camY);

    // 2D fallback world VFX (rendered 100% in 3D PBR by models3d_hq.js when WebGL is active)
    if (!glRenderer) {
      // Track treads (Skin-specific: Shark Tank leaves V-chevron hydro-claw marks)
      for (const tr of G.treads) {
        ctx.save();
        ctx.translate(tr.x, tr.y);
        ctx.rotate(tr.ang);
        if (tr.skin === 'shark') {
          ctx.strokeStyle = 'rgba(30,64,175,0.45)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-12, -14); ctx.lineTo(-7, -11); ctx.lineTo(-12, -8);
          ctx.moveTo(-12, 8); ctx.lineTo(-7, 11); ctx.lineTo(-12, 14);
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(15,23,42,0.28)';
          ctx.fillRect(-10, -13, 6, 4);
          ctx.fillRect(-10, 9, 6, 4);
        }
        ctx.restore();
      }

      // Forcefield aura
      if (G._ffRadius > 0) {
        const evo = !!G.evos.forcefield;
        ctx.beginPath();
        ctx.arc(G.x, G.y, G._ffRadius, 0, Math.PI * 2);
        ctx.fillStyle = evo ? 'rgba(168,85,247,0.14)' : 'rgba(34,197,94,0.12)';
        ctx.fill();
        ctx.lineWidth = evo ? 2.5 : 1.6;
        ctx.strokeStyle = evo ? 'rgba(216,180,254,0.65)' : 'rgba(74,222,128,0.55)';
        ctx.stroke();
      }

      // Molotov fire zones
      for (const z of G.molotovZones) {
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
        ctx.fillStyle = z.evo ? 'rgba(56,189,248,0.26)' : 'rgba(249,115,22,0.28)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = z.evo ? '#7dd3fc' : '#fde047';
        ctx.stroke();
      }

      // Enemy hazard / telegraph zones (mortar, EMP, gravity, heal)
      for (const ez of G.enemyZones) {
        const p = 1 - Math.max(0, ez.life / Math.max(0.01, ez.max || 1));
        const colHex = ez.kind === 'emp' ? '56,189,248' : (ez.kind === 'gravity' ? '168,85,247' : (ez.kind === 'heal' ? '74,222,128' : '244,63,94'));
        ctx.save();
        ctx.beginPath();
        ctx.arc(ez.x, ez.y, ez.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${colHex},${0.12 + p * 0.16})`;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = `rgba(${colHex},0.78)`;
        ctx.stroke();
        ctx.restore();
      }

      // Orbital Saws
      if (G._sawState && G._sawState.active) {
        const st = G._sawState;
        for (let s = 0; s < st.count; s++) {
          const sa = st.ang + (s * Math.PI * 2) / st.count;
          const sx = G.x + Math.cos(sa) * st.r;
          const sy = G.y + Math.sin(sa) * st.r;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(G.elapsed * 14);
          ctx.beginPath();
          ctx.arc(0, 0, st.evo ? 18 : 14, 0, Math.PI * 2);
          ctx.fillStyle = st.evo ? 'rgba(244,63,94,0.85)' : 'rgba(203,213,225,0.88)';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = st.evo ? '#fde047' : '#38bdf8';
          ctx.stroke();
          ctx.restore();
        }
      }

      // Lightning bolts
      for (const lb of G.lightningBolts) {
        const alpha = Math.max(0, lb.life / lb.max);
        ctx.save();
        ctx.strokeStyle = lb.evo ? `rgba(216,180,254,${alpha})` : `rgba(125,211,252,${alpha})`;
        ctx.lineWidth = lb.evo ? 4 : 3;
        ctx.beginPath();
        ctx.moveTo(lb.x + (Math.random() - 0.5) * 28, lb.y - 260);
        ctx.lineTo(lb.x + (Math.random() - 0.5) * 34, lb.y - 130);
        ctx.lineTo(lb.x, lb.y);
        ctx.stroke();
        ctx.restore();
      }

      // Blade plasma swing arcs (rendered as 3D crescent ribbon in WebGL mode)
      for (const ba of G.bladeArcs) {
        const alpha = Math.max(0, ba.life / ba.max);
        ctx.save();
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ba.x, ba.y, ba.r, ba.ang - ba.arc, ba.ang + ba.arc);
        ctx.lineWidth = ba.evo ? 20 : 13;
        ctx.strokeStyle = ba.evo ? `rgba(244,63,94,${alpha * 0.72})` : `rgba(56,189,248,${alpha * 0.72})`;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ba.x, ba.y, ba.r, ba.ang - ba.arc * 0.88, ba.ang + ba.arc * 0.88);
        ctx.lineWidth = ba.evo ? 6 : 4;
        ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.92})`;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Open-world POI floating labels (3D beacon structure rendered by WebGL; 2D ring only on fallback)
    if (G.pois && G.pois.length) {
      for (const p of G.pois) {
        if (p.type !== 'supply' && p.type !== 'radar') continue;
        if (Math.abs(p.x - G.x) > W * 0.65 || Math.abs(p.y - G.y) > H * 0.65) continue;
        const visited = G.visitedPois && G.visitedPois.has(p.id);
        const isSupply = p.type === 'supply';
        ctx.save();
        if (!glRenderer) {
          const pulse = visited ? 0 : Math.sin(G.elapsed * 4.2) * 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 26 + pulse, 0, Math.PI * 2);
          ctx.fillStyle = visited ? 'rgba(100,116,139,0.12)' : (isSupply ? 'rgba(34,197,94,0.16)' : 'rgba(56,189,248,0.16)');
          ctx.fill();
          ctx.lineWidth = visited ? 1.2 : 2.2;
          ctx.strokeStyle = visited ? 'rgba(148,163,184,0.4)' : (isSupply ? '#4ade80' : '#38bdf8');
          ctx.stroke();
        }
        ctx.fillStyle = visited ? '#94a3b8' : (isSupply ? '#86efac' : '#7dd3fc');
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(visited ? (isSupply ? '보급 완료' : '회수 완료') : (isSupply ? '+ 야전 보급 기지' : '◎ 자력 회수 기지'), p.x, p.y - 32);
        ctx.restore();
      }
    }

    // Boss chest labels
    for (const ch of G.chests) {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ch.label, ch.x, ch.y - 28);
    }

    // Enemy HP bars (compact & crisp)
    for (const e of G.enemies) {
      if (Math.abs(e.x - G.x) > W * 0.6 || Math.abs(e.y - G.y) > H * 0.6) continue;
      if (e.hp < e.maxHp || e.boss || e.elite) {
        const bw = e.boss ? 68 : (e.elite ? 38 : 26);
        const bx = e.x - bw / 2, by = e.y - e.r - 16;
        ctx.fillStyle = 'rgba(15,23,42,0.78)';
        ctx.fillRect(bx, by, bw, 5);
        ctx.fillStyle = e.boss ? '#f43f5e' : (e.elite ? '#fb923c' : '#ef4444');
        ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 5);
      }
    }

    // Player HP bar + On-tank mini XP gauge (and near-level-up readiness arc)
    const xpRatio = Math.max(0, Math.min(1, G.xp / Math.max(1, G.xpNeed)));
    if (xpRatio >= 0.82) {
      const pulse = 0.55 + Math.sin(G.elapsed * 9) * 0.35;
      ctx.save();
      ctx.strokeStyle = `rgba(250,204,21,${pulse})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(G.x, G.y, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * xpRatio);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(15,23,42,0.84)';
    ctx.fillRect(G.x - 24, G.y + 26, 48, 6);
    ctx.fillStyle = G.hp / G.maxHp > 0.35 ? '#22c55e' : '#ef4444';
    ctx.fillRect(G.x - 24, G.y + 26, 48 * Math.max(0, G.hp / G.maxHp), 6);
    // Mini XP gauge right under HP bar
    ctx.fillStyle = 'rgba(15,23,42,0.84)';
    ctx.fillRect(G.x - 24, G.y + 33, 48, 4);
    ctx.fillStyle = xpRatio >= 0.8 ? '#facc15' : '#38bdf8';
    ctx.fillRect(G.x - 24, G.y + 33, 48 * xpRatio, 4);

    // Floating damage text
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    for (const f of G.fx) {
      if (f.t !== 'txt') continue;
      ctx.globalAlpha = Math.max(0, f.life / f.max);
      ctx.fillStyle = f.col;
      ctx.fillText(f.txt, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Player-Centered Infinite Tactical Radar Minimap (Top-Right)
    drawRadarMinimap(G);
  }

  const RADAR_RECT = { w: 184, h: 152, mapH: 132, legendH: 20, x: W - 184 - 14, y: 94 };
  let radarCacheCanvas = null;
  let radarCacheCtx = null;
  const radarCacheState = { x: 1e9, y: 1e9, wide: false, seed: -1, valid: false };

  function ensureRadarTerrainCache(g, range) {
    const mw = RADAR_RECT.w, mapH = RADAR_RECT.mapH;
    const sx = mw / (range * 2), sy = mapH / (range * 2);
    const seed = g.terrain.seed;
    const needRedraw = !radarCacheState.valid ||
      radarCacheState.wide !== !!g.radarWide ||
      radarCacheState.seed !== seed ||
      Math.hypot(g.x - radarCacheState.x, g.y - radarCacheState.y) >= 36;

    if (!radarCacheCanvas && typeof document !== 'undefined' && document.createElement) {
      radarCacheCanvas = document.createElement('canvas');
      radarCacheCanvas.width = mw;
      radarCacheCanvas.height = mapH;
      radarCacheCtx = radarCacheCanvas.getContext ? radarCacheCanvas.getContext('2d') : null;
    }

    if (radarCacheCtx && needRedraw) {
      radarCacheState.x = g.x;
      radarCacheState.y = g.y;
      radarCacheState.wide = !!g.radarWide;
      radarCacheState.seed = seed;
      radarCacheState.valid = true;

      radarCacheCtx.fillStyle = '#0a111e';
      radarCacheCtx.fillRect(0, 0, mw, mapH);

      const step = 6;
      for (let py = 0; py < mapH; py += step) {
        for (let px = 0; px < mw; px += step) {
          const wx = g.x + (px + step * 0.5 - mw / 2) / sx;
          const wy = g.y + (py + step * 0.5 - mapH / 2) / sy;
          const rv = TERRAIN.getNearestRiverInfo(wx, wy, seed);
          if (rv.onBridge) radarCacheCtx.fillStyle = 'rgba(245,158,11,0.82)';
          else if (rv.inRiver) radarCacheCtx.fillStyle = 'rgba(14,165,233,0.72)';
          else {
            const h = TERRAIN.getTerrainHeight(wx, wy, seed);
            if (h >= 62) radarCacheCtx.fillStyle = 'rgba(226,232,240,0.52)';
            else if (h >= 28) radarCacheCtx.fillStyle = 'rgba(163,230,53,0.28)';
            else if (h <= -14) radarCacheCtx.fillStyle = 'rgba(15,23,42,0.72)';
            else radarCacheCtx.fillStyle = 'rgba(34,197,94,0.14)';
          }
          radarCacheCtx.fillRect(px, py, step, step);
        }
      }
    }
    return radarCacheCanvas;
  }

  function drawRadarMinimap(g) {
    const mw = RADAR_RECT.w, mh = RADAR_RECT.h, mapH = RADAR_RECT.mapH;
    const mx = RADAR_RECT.x, my = RADAR_RECT.y;
    const range = g.radarWide ? 2400 : 1250;
    const sx = mw / (range * 2), sy = mapH / (range * 2);

    ctx.save();
    ctx.fillStyle = 'rgba(9,14,26,0.88)';
    ctx.strokeStyle = g.radarWide ? 'rgba(250,204,21,0.65)' : 'rgba(56,189,248,0.62)';
    ctx.lineWidth = 1.6;
    const rr = (x, y, w, h, r) => {
      if (typeof ctx.roundRect === 'function') { ctx.roundRect(x, y, w, h, r); return; }
      ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    };
    ctx.beginPath();
    rr(mx, my, mw, mh, 9);
    ctx.fill();
    ctx.stroke();

    // Map viewport clip (top 132px)
    ctx.save();
    ctx.beginPath();
    rr(mx + 1, my + 1, mw - 2, mapH - 1, 8);
    ctx.clip();

    const cx = mx + mw / 2, cy = my + mapH / 2;
    const cache = ensureRadarTerrainCache(g, range);
    if (cache && radarCacheCtx) {
      const shiftX = (radarCacheState.x - g.x) * sx;
      const shiftY = (radarCacheState.y - g.y) * sy;
      ctx.drawImage(cache, mx + shiftX, my + shiftY);
    } else {
      const step = 12;
      for (let py = 0; py < mapH; py += step) {
        for (let px = 0; px < mw; px += step) {
          const wx = g.x + (px - mw / 2) / sx;
          const wy = g.y + (py - mapH / 2) / sy;
          const rv = TERRAIN.getNearestRiverInfo(wx, wy, g.terrain.seed);
          if (rv.onBridge) ctx.fillStyle = 'rgba(245,158,11,0.75)';
          else if (rv.inRiver) ctx.fillStyle = 'rgba(14,165,233,0.65)';
          else {
            const h = TERRAIN.getTerrainHeight(wx, wy, g.terrain.seed);
            ctx.fillStyle = h >= 62 ? 'rgba(226,232,240,0.45)' : h >= 28 ? 'rgba(163,230,53,0.24)' : 'rgba(34,197,94,0.12)';
          }
          ctx.fillRect(mx + px, my + py, step, step);
        }
      }
    }

    // Subtle tactical range rings & crosshair
    ctx.strokeStyle = 'rgba(148,163,184,0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.moveTo(mx, cy); ctx.lineTo(mx + mw, cy);
    ctx.moveTo(cx, my); ctx.lineTo(cx, my + mapH);
    ctx.stroke();

    // Major open-world terrain landmarks & POIs (bridges, mountain peaks, supply outposts, radar relays)
    if (g.pois && g.pois.length) {
      for (const p of g.pois) {
        const rx = cx + (p.x - g.x) * sx;
        const ry = cy + (p.y - g.y) * sy;
        if (rx < mx - 6 || rx > mx + mw + 6 || ry < my - 6 || ry > my + mapH + 6) continue;
        const visited = g.visitedPois && g.visitedPois.has(p.id);
        if (p.type === 'bridge') {
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(rx - 3.5, ry - 1.5, 7, 3);
        } else if (p.type === 'peak') {
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.moveTo(rx, ry - 3.8);
          ctx.lineTo(rx - 3.4, ry + 2.8);
          ctx.lineTo(rx + 3.4, ry + 2.8);
          ctx.closePath();
          ctx.fill();
        } else if (p.type === 'supply') {
          ctx.fillStyle = visited ? '#64748b' : '#4ade80';
          ctx.fillRect(rx - 3.5, ry - 1.2, 7, 2.4);
          ctx.fillRect(rx - 1.2, ry - 3.5, 2.4, 7);
        } else if (p.type === 'radar') {
          ctx.strokeStyle = visited ? '#64748b' : '#38bdf8';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(rx, ry, 3.6, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = visited ? '#64748b' : '#7dd3fc';
          ctx.beginPath();
          ctx.arc(rx, ry, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Nearby enemies, elites, bosses (+ off-radar directional boss arrow) & chests
    for (const e of g.enemies) {
      const rx = cx + (e.x - g.x) * sx;
      const ry = cy + (e.y - g.y) * sy;
      const inside = rx >= mx + 3 && rx <= mx + mw - 3 && ry >= my + 16 && ry <= my + mapH - 3;
      if (!inside) {
        if (e.boss) {
          const ang = Math.atan2(e.y - g.y, e.x - g.x);
          const ex = Math.max(mx + 8, Math.min(mx + mw - 8, cx + Math.cos(ang) * (mw * 0.46)));
          const ey = Math.max(my + 20, Math.min(my + mapH - 8, cy + Math.sin(ang) * (mapH * 0.44)));
          ctx.save();
          ctx.translate(ex, ey);
          ctx.rotate(ang);
          ctx.fillStyle = '#f43f5e';
          ctx.beginPath();
          ctx.moveTo(6, 0); ctx.lineTo(-4, -4); ctx.lineTo(-4, 4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        continue;
      }
      if (e.boss) {
        const pulse = 5 + Math.sin(g.elapsed * 8) * 1.8;
        ctx.strokeStyle = 'rgba(244,63,94,0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(rx, ry, pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(rx, ry, 3.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.elite) {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(rx, ry - 3.3);
        ctx.lineTo(rx + 3.3, ry);
        ctx.lineTo(rx, ry + 3.3);
        ctx.lineTo(rx - 3.3, ry);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = e.ranged ? '#f472b6' : '#fca5a5';
        ctx.beginPath();
        ctx.arc(rx, ry, e.ranged ? 2.1 : 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const ch of g.chests) {
      const rx = cx + (ch.x - g.x) * sx;
      const ry = cy + (ch.y - g.y) * sy;
      if (rx < mx || rx > mx + mw || ry < my || ry > my + mapH) continue;
      ctx.fillStyle = '#fde047';
      ctx.fillRect(rx - 3, ry - 3, 6, 6);
    }

    // Player center heading triangle
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(g.ang);
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(6.5, 0); ctx.lineTo(-4.5, -4.2); ctx.lineTo(-4.5, 4.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Top sector & zoom header bar
    ctx.fillStyle = 'rgba(9,14,26,0.72)';
    ctx.fillRect(mx, my, mw, 16);
    const secLabel = TERRAIN.getSectorLabel ? TERRAIN.getSectorLabel(g.x, g.y) : '중앙 기점';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 9.5px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${secLabel} · ${g.radarWide ? '2x' : '1x'} [M]`, mx + 6, my + 11.5);
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(g.x / 10)},${Math.round(g.y / 10)}`, mx + mw - 5, my + 11.5);
    ctx.restore();

    // Bottom compact legend bar
    ctx.fillStyle = 'rgba(15,23,42,0.92)';
    ctx.fillRect(mx + 1, my + mapH, mw - 2, RADAR_RECT.legendH - 1);
    ctx.strokeStyle = 'rgba(56,189,248,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mx + 1, my + mapH);
    ctx.lineTo(mx + mw - 1, my + mapH);
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 8.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('●적 ◆정예 ★보스 ▬강 ▲산 +보급 ◎자력', mx + mw / 2, my + mapH + 13);
    ctx.restore();
  }

  // ===========================================================================
  // 12. HUD Updates & Controls
  // ===========================================================================
  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function updateHud() {
    if (!G) return;
    const tInfo = TERRAIN.getTerrainInfo(G.x, G.y, G.terrain.seed);
    if ($('hStage')) $('hStage').textContent = `${G.st.name.split(' ')[0]} [${G.diff.label}] W${G.wave}/10`;
    if ($('hChassis')) $('hChassis').textContent = G.ch.name;
    if ($('hHp')) $('hHp').textContent = `HP ${Math.ceil(G.hp)}/${G.maxHp}`;
    if ($('hAtk')) $('hAtk').textContent = `ATK ${G.build.atk}`;
    if ($('hLv')) $('hLv').textContent = `LV.${G.level}`;
    if ($('hSlots')) $('hSlots').textContent = `⚔${Object.keys(G.atkTraits).length}/${MAX_ATK_SLOTS} · 🛡${Object.keys(G.supTraits).length}/${MAX_SUP_SLOTS}`;
    if ($('hTerrain')) $('hTerrain').textContent = `[${TERRAIN.getSectorLabel ? TERRAIN.getSectorLabel(G.x, G.y) : '중앙 기점'}] ${tInfo.label}`;
    if ($('hElapsed')) $('hElapsed').textContent = fmtTime(G.elapsed);
    const waveLeft = Math.max(0, WAVE_DUR - Math.floor(G.elapsed % WAVE_DUR));
    if ($('hTime')) $('hTime').textContent = `${waveLeft}s`;
    if ($('hDash')) $('hDash').textContent = `${G.dashCharges}/${G.maxDash}`;
    if ($('hScrap')) $('hScrap').textContent = `${G.scrap}`;
    if ($('hSyn')) $('hSyn').textContent = `EVO ${Object.keys(G.evos).length}`;
    const xpPct = Math.min(100, (G.xp / Math.max(1, G.xpNeed)) * 100);
    const xpRem = Math.max(0, G.xpNeed - G.xp);
    if ($('xpfill')) $('xpfill').style.width = `${xpPct}%`;
    if ($('xpLvBadge')) $('xpLvBadge').textContent = `LV.${G.level}`;
    if ($('xpReadout')) $('xpReadout').textContent = `다음 특성 선택까지 XP ${G.xp} / ${G.xpNeed} (${Math.floor(xpPct)}%) · 남은 ${xpRem}`;
    if ($('xpNextBadge')) $('xpNextBadge').textContent = xpPct >= 80 ? `⚡ 곧 LV.${G.level + 1} 특성 선택!` : `⬆ LV.${G.level + 1} 특성 +1`;
    if ($('xpbar')) $('xpbar').classList.toggle('near-lv', xpPct >= 80);
    if ($('tlfill')) $('tlfill').style.width = `${Math.min(100, (G.elapsed / TOTAL_RUN_SEC) * 100)}%`;

    const boss = G.enemies.find(e => e.boss);
    const bb = $('bossBar');
    if (bb) {
      if (boss) {
        bb.style.display = 'block';
        if ($('bossName')) $('bossName').textContent = boss.bossName || 'BOSS';
        if ($('bossStatus')) $('bossStatus').textContent = `HP ${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`;
        if ($('bossHpFill')) $('bossHpFill').style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
        if ($('bossGimmick')) $('bossGimmick').textContent = boss.bossGimmickText || (boss.bossTier === 'elite' ? '격파 시 5회 잭팟 강화·융합 상자 드랍!' : '격파 시 3회 다중 강화·융합 상자 드랍!');
      } else {
        bb.style.display = 'none';
      }
    }
  }

  // Live Trait / EVO / Enemy / Boss Test Sandbox Drawer
  let testDrawerOpen = false;
  let testSelectedEnemy = 'scout_buggy';

  function toggleTestDrawer(forceState) {
    const drawer = $('testDrawer');
    const btn = $('testBtn');
    if (!drawer) return;
    if (typeof forceState === 'boolean') testDrawerOpen = forceState;
    else testDrawerOpen = !testDrawerOpen;
    if (!G || G.over) testDrawerOpen = false;
    if (testDrawerOpen && !testModeActive) setTestModeActive(true, false);
    drawer.classList.toggle('open', testDrawerOpen);
    if (btn) btn.classList.toggle('active', testDrawerOpen);
    if (testDrawerOpen) renderTestDrawer();
  }

  function renderTestDrawer() {
    const drawer = $('testDrawer');
    if (!drawer || !testDrawerOpen || !G) return;
    const stBosses = STAGE_BOSSES[G.stageIdx] || STAGE_BOSSES[0];
    const rosterBtns = (G.st.roster || []).map(id => {
      const et = ENEMY_TYPES[id];
      if (!et) return '';
      const isNew = id === G.st.newEnemy;
      return `<button class="td-btn ${isNew ? 'on' : ''}" data-td-spawn="${id}">${isNew ? '★' : ''}${et.name}</button>`;
    }).join('');
    const allEnemyOpts = Object.values(ENEMY_TYPES).map(et =>
      `<option value="${et.id}" ${et.id === testSelectedEnemy ? 'selected' : ''}>${et.name} (${et.desc})</option>`
    ).join('');
    const stageOpts = STAGES.map(s =>
      `<option value="${s.id}" ${s.id === G.stageIdx ? 'selected' : ''}>${s.name} (${s.planet || ''})</option>`
    ).join('');

    const atkRows = ATTACK_TRAITS.map(t => {
      const lv = G.atkTraits[t.id] || 0;
      const evo = !!G.evos[t.id];
      return `<div class="td-trait">
        <span class="td-trait-name" style="color:${evo ? '#fda4af' : (lv > 0 ? '#7dd3fc' : '#94a3b8')}">${evo ? `🔥 ${t.evoName}` : t.name}</span>
        <div class="td-ctrl">
          <button class="td-btn" data-td-atk-dec="${t.id}">-</button>
          <span style="min-width:28px;text-align:center;font-weight:700;color:${evo ? '#fde047' : '#e2e8f0'}">${evo ? 'EVO' : `Lv.${lv}`}</span>
          <button class="td-btn" data-td-atk-inc="${t.id}">+</button>
          <button class="td-btn ${evo ? 'evo' : ''}" data-td-evo="${t.id}">EVO</button>
        </div>
      </div>`;
    }).join('');

    const supRows = SUPPORT_TRAITS.map(t => {
      const lv = G.supTraits[t.id] || 0;
      return `<div class="td-trait">
        <span class="td-trait-name" style="color:${lv > 0 ? '#86efac' : '#94a3b8'}">${t.name}</span>
        <div class="td-ctrl">
          <button class="td-btn" data-td-sup-dec="${t.id}">-</button>
          <span style="min-width:28px;text-align:center;font-weight:700;color:#e2e8f0">Lv.${lv}</span>
          <button class="td-btn" data-td-sup-inc="${t.id}">+</button>
        </div>
      </div>`;
    }).join('');

    drawer.innerHTML = `
      <h3><span>🧪 실시간 테스트장 (💎 보석 무한)</span><button class="td-btn" id="tdCloseBtn">✕</button></h3>
      <div class="td-row">
        <button class="td-btn evo" id="tdAllEvo">🔥 전체 EVO 외형</button>
        <button class="td-btn on" id="tdAllAtk">⚔ 공격 14종 Lv.5</button>
        <button class="td-btn" id="tdReset">♻ 빌드 초기화</button>
        <button class="td-btn ${G.godMode ? 'gold' : ''}" id="tdGod">🛡 무적 ${G.godMode ? 'ON' : 'OFF'}</button>
        <button class="td-btn ${G.ch.id === 'shark' ? 'on' : ''}" id="tdSwitchSkin">🔄 스킨: ${G.ch.id === 'shark' ? '🦈샤크' : '뱅가드'}</button>
        <button class="td-btn" id="tdLvUp">⬆ 레벨업</button>
        <button class="td-btn" id="tdClearEnemies">🧹 적 제거</button>
      </div>
      <div class="td-row" style="align-items:center">
        <select id="tdStageSel" style="flex:1;background:#0f172a;color:#e2e8f0;border:1px solid #475569;border-radius:6px;padding:4px 6px;font-size:10.5px">${stageOpts}</select>
      </div>
      <h4>👑 ${G.st.name} 보스 3종 & 적 소환</h4>
      <div class="td-row">
        <button class="td-btn gold" data-td-boss="boss_mid" title="${stBosses.mid.name}">⚠ 중간보스</button>
        <button class="td-btn gold" data-td-boss="boss_elite" title="${stBosses.elite.name}">★ 엘리트보스</button>
        <button class="td-btn evo" data-td-boss="boss_final" title="${stBosses.final.name}">👑 최종보스</button>
      </div>
      <div class="td-row">${rosterBtns}</div>
      <div class="td-row" style="align-items:center">
        <select id="tdEnemySel" style="flex:1;background:#0f172a;color:#e2e8f0;border:1px solid #475569;border-radius:6px;padding:4px 6px;font-size:10.5px">${allEnemyOpts}</select>
        <button class="td-btn on" id="tdSpawnAny">×3 소환</button>
      </div>
      <h4>⚔ 공격 무기 14종 & 각성(EVO) 외형 전환</h4>
      ${atkRows}
      <h4>🛡 지원 특성 14종 실시간 전환</h4>
      ${supRows}
    `;

    const refresh = () => { recalcStats(G, true); updateHud(); renderTestDrawer(); };
    if ($('tdCloseBtn')) $('tdCloseBtn').addEventListener('click', () => toggleTestDrawer(false));
    if ($('tdSwitchSkin')) $('tdSwitchSkin').addEventListener('click', () => {
      const nextId = G.ch.id === 'shark' ? 'vanguard' : 'shark';
      G.ch = CHASSIS.find(c => c.id === nextId) || CHASSIS[0];
      showToast(`🔄 스킨 전환 → ${G.ch.name} (파츠·각성 색상 및 궤도 자국 즉시 변경!)`, 2000);
      refresh();
    });
    if ($('tdStageSel')) $('tdStageSel').addEventListener('change', e => {
      const sIdx = Number(e.target.value);
      const st = STAGES[sIdx] || STAGES[0];
      G.stageIdx = st.id;
      G.st = st;
      G.terrain.seed = st.seed;
      G.lastChunkX = 999999;
      G.lastPoiX = 1e9;
      G.enemies = []; G.eBullets = []; G.enemyZones = [];
      streamEnvChunks(G);
      streamOpenWorldPois(G);
      radarCacheState.valid = false;
      showToast(`🗺 ${st.name} (${st.planet || ''}) 지형·적·보스 전환 완료!`, 2200);
      refresh();
    });
    if ($('tdAllEvo')) $('tdAllEvo').addEventListener('click', () => {
      ATTACK_TRAITS.forEach(t => { G.atkTraits[t.id] = 5; G.evos[t.id] = true; });
      SUPPORT_TRAITS.forEach(t => { G.supTraits[t.id] = 5; });
      showToast('🔥 공격 14종 + 전체 EVO 각성 외형 활성화!', 2000);
      refresh();
    });
    if ($('tdAllAtk')) $('tdAllAtk').addEventListener('click', () => {
      ATTACK_TRAITS.forEach(t => { G.atkTraits[t.id] = 5; delete G.evos[t.id]; });
      showToast('⚔ 공격 무기 14종 Lv.5 외형 활성화!', 1800);
      refresh();
    });
    if ($('tdReset')) $('tdReset').addEventListener('click', () => {
      G.atkTraits = { [G.ch.startAtk]: 1 };
      G.supTraits = {};
      G.evos = {};
      showToast('♻ 시작 무기 Lv.1로 빌드 초기화', 1600);
      refresh();
    });
    if ($('tdGod')) $('tdGod').addEventListener('click', () => {
      G.godMode = !G.godMode;
      if (G.godMode) G.hp = G.maxHp;
      showToast(G.godMode ? '🛡 테스트 무적 모드 ON' : '🛡 테스트 무적 모드 OFF', 1500);
      refresh();
    });
    if ($('tdLvUp')) $('tdLvUp').addEventListener('click', () => {
      G.xp = G.xpNeed;
      showToast('⬆ 레벨업 선택창 호출!', 1200);
    });
    if ($('tdClearEnemies')) $('tdClearEnemies').addEventListener('click', () => {
      G.enemies = []; G.eBullets = []; G.enemyZones = [];
      showToast('🧹 필드의 적·탄막·장판 전체 제거', 1500);
      updateHud();
    });
    drawer.querySelectorAll('[data-td-boss]').forEach(b => b.addEventListener('click', () => {
      spawnEnemy(G, b.dataset.tdBoss);
      updateHud();
    }));
    drawer.querySelectorAll('[data-td-spawn]').forEach(b => b.addEventListener('click', () => {
      for (let k = 0; k < 3; k++) spawnEnemy(G, 'normal', b.dataset.tdSpawn);
      const et = ENEMY_TYPES[b.dataset.tdSpawn];
      showToast(`👾 ${et ? et.name : b.dataset.tdSpawn} ×3 소환`, 1400);
    }));
    if ($('tdEnemySel')) $('tdEnemySel').addEventListener('change', e => { testSelectedEnemy = e.target.value; });
    if ($('tdSpawnAny')) $('tdSpawnAny').addEventListener('click', () => {
      for (let k = 0; k < 3; k++) spawnEnemy(G, 'normal', testSelectedEnemy);
      const et = ENEMY_TYPES[testSelectedEnemy];
      showToast(`👾 ${et ? et.name : testSelectedEnemy} ×3 소환`, 1400);
    });
    drawer.querySelectorAll('[data-td-atk-dec]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.tdAtkDec;
      const cur = G.atkTraits[id] || 0;
      delete G.evos[id];
      if (cur <= 1) delete G.atkTraits[id];
      else G.atkTraits[id] = cur - 1;
      refresh();
    }));
    drawer.querySelectorAll('[data-td-atk-inc]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.tdAtkInc;
      G.atkTraits[id] = Math.min(5, (G.atkTraits[id] || 0) + 1);
      refresh();
    }));
    drawer.querySelectorAll('[data-td-evo]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.tdEvo;
      const at = ATK_BY_ID[id];
      if (G.evos[id]) {
        delete G.evos[id];
      } else {
        G.atkTraits[id] = 5;
        if (at && at.partner && !(G.supTraits[at.partner] > 0)) G.supTraits[at.partner] = 1;
        G.evos[id] = true;
        playSfx('evo');
      }
      refresh();
    }));
    drawer.querySelectorAll('[data-td-sup-dec]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.tdSupDec;
      const cur = G.supTraits[id] || 0;
      if (cur <= 1) delete G.supTraits[id];
      else G.supTraits[id] = cur - 1;
      refresh();
    }));
    drawer.querySelectorAll('[data-td-sup-inc]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.tdSupInc;
      G.supTraits[id] = Math.min(5, (G.supTraits[id] || 0) + 1);
      refresh();
    }));
  }

  function toggleSpeed() {
    gameSpeed = gameSpeed === 1.0 ? 1.5 : (gameSpeed === 1.5 ? 2.0 : 1.0);
    const btn = $('spdBtn');
    if (btn) {
      btn.textContent = `⏩ ${gameSpeed.toFixed(1)}x`;
      btn.classList.toggle('fast', gameSpeed > 1.0);
    }
  }

  function toggleRadarZoom() {
    if (!G || G.over) return;
    G.radarWide = !G.radarWide;
    radarCacheState.valid = false;
    showToast(G.radarWide ? '🗺 미니맵 2x 광역 레이더 전환' : '🗺 미니맵 1x 근접 레이더 전환', 1400);
  }

  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'Space' || e.code === 'ShiftLeft') { e.preventDefault(); triggerDash(); }
    if (e.code === 'Tab' || e.code === 'KeyF') { e.preventDefault(); toggleSpeed(); }
    if (e.code === 'KeyM') { toggleRadarZoom(); }
    if (e.code === 'KeyT') {
      if (G && !G.over) toggleTestDrawer();
    }
    if (e.code === 'KeyI') {
      if (G && !G.over) {
        if (paused && !overlay.classList.contains('hidden')) { overlay.classList.add('hidden'); paused = false; }
        else if (!paused) openBuildBag();
      }
    }
    if (e.code === 'Escape' && G && !G.over && paused && !overlay.classList.contains('hidden')) {
      overlay.classList.add('hidden');
      paused = false;
    }
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });
  canvas.addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect();
    mouseX = (e.clientX - r.left) * (W / r.width);
    mouseY = (e.clientY - r.top) * (H / r.height);
  });
  canvas.addEventListener('click', e => {
    if (!G || paused || G.over) return;
    const r = canvas.getBoundingClientRect();
    const cx = (e.clientX - r.left) * (W / r.width);
    const cy = (e.clientY - r.top) * (H / r.height);
    if (cx >= RADAR_RECT.x && cx <= RADAR_RECT.x + RADAR_RECT.w && cy >= RADAR_RECT.y && cy <= RADAR_RECT.y + RADAR_RECT.h) {
      toggleRadarZoom();
    }
  });

  if ($('testBtn')) $('testBtn').addEventListener('click', () => toggleTestDrawer());
  if ($('spdBtn')) $('spdBtn').addEventListener('click', toggleSpeed);
  if ($('bagHudBtn')) $('bagHudBtn').addEventListener('click', openBuildBag);
  if ($('sfxBtn')) $('sfxBtn').addEventListener('click', () => {
    sfxEnabled = !sfxEnabled;
    $('sfxBtn').textContent = sfxEnabled ? '🔊' : '🔇';
  });
  if ($('jumpBtn')) $('jumpBtn').addEventListener('click', () => {
    if (!G || paused) return;
    const next = [300, 600, 900, 1200].find(t => t > G.elapsed + 1);
    if (next) { G.elapsed = next - 0.5; showToast(`테스트 점프 → ${fmtTime(next)}`, 1500); }
  });

  // Expose hooks for mobile_controls.js
  window.__SGR_BRIDGE = { triggerDash, toggleSpeed, openBuildBag, toggleTestDrawer };

  // ===========================================================================
  // 13. Crash-Proof Main Animation Loop
  // ===========================================================================
  let lastNow = performance.now();
  let hudAccum = 0;

  function loop(now) {
    // Always schedule next frame FIRST so an unexpected error can never freeze the loop
    requestAnimationFrame(loop);
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    const dt = rawDt * gameSpeed;
    try {
      update(dt);
      draw(dt);
      hudAccum += rawDt;
      if (hudAccum >= 0.12) {
        hudAccum = 0;
        updateHud();
      }
    } catch (err) {
      console.error('[SGR Loop Error]', err);
    }
  }

  renderHangar();
  requestAnimationFrame(loop);
})();
