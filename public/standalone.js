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
  // 2. Game Data: 12 Attack ↔ 12 Support 1:1 Exclusive EVO Pairs
  // ===========================================================================
  const ATTACK_TRAITS = [
    { id: 'he_cannon',   name: '고폭 주포',       partner: 'sup_aoe',     evoName: '시즈 저거너트포',   evoDesc: '초대형 집속 고폭탄을 발사해 광역 연쇄 폭발을 일으킵니다.', desc: '전방 적에게 폭발성 고폭 포탄을 발사합니다.' },
    { id: 'gatling',     name: '동축 개틀링',     partner: 'sup_cd',      evoName: '쿼드 벌컨 폭풍',    evoDesc: '재장전 없는 4연장 고속 벌컨 탄막을 쏟아붓습니다.', desc: '가까운 적을 향해 고속 관통탄을 연사합니다.' },
    { id: 'blade',       name: '포신 플라즈마검', partner: 'sup_regen',   evoName: '엑스칼리버 검기',   evoDesc: '포신 대검을 크게 휘둘러 광역 검기를 날리고 체력을 흡수합니다.', desc: '포신에 장착된 플라즈마 검을 물리적으로 휘둘러 근접 적을 베어냅니다.' },
    { id: 'drone',       name: '자율 타격 드론',  partner: 'sup_magnet',  evoName: '디스트로이어 편대', evoDesc: '중무장 드론 편대가 유도 미사일과 수리 빔을 동시에 지원합니다.', desc: '전차 주위를 선회하며 적을 자동 요격하는 드론을 전개합니다.' },
    { id: 'orbital_saw', name: '회전 톱날 위성',  partner: 'sup_dur',     evoName: '무한 수호자 톱날',  evoDesc: '꺼지지 않는 초고속 톱날 방어막이 접근하는 적을 갈아버립니다.', desc: '전차 주위를 공전하며 적을 밀쳐내는 회전 톱날을 전개합니다.' },
    { id: 'lightning',   name: '테슬라 낙뢰 코일',partner: 'sup_xp',      evoName: '슈퍼셀 썬더스톰',   evoDesc: '무작위 적들에게 연속 연쇄 번개 폭풍을 내리꽂습니다.', desc: '주변 적의 머리 위로 고압 낙뢰를 내리칩니다.' },
    { id: 'drill',       name: '관통 레일 드릴',  partner: 'sup_projspd', evoName: '휘파람 화살',       evoDesc: '초고속 유도 레일 화살이 전장을 종횡무진 관통합니다.', desc: '적 대열을 뚫고 반사되는 초고속 관통 드릴을 발사합니다.' },
    { id: 'molotov',     name: '네이팜 소이탄',   partner: 'sup_scrap',   evoName: '연료통 지옥불',     evoDesc: '전차 주변을 푸른 화염 지옥불 고리로 불태웁니다.', desc: '적 밀집 지역에 화염 지대를 생성하는 소이탄을 투척합니다.' },
    { id: 'boomerang',   name: '자이로 부메랑',   partner: 'sup_spd',     evoName: '자기장 다트 폭풍',  evoDesc: '거대한 쌍발 자기장 다트가 회전하며 적을 갈아낸 뒤 복귀합니다.', desc: '적을 관통한 뒤 전차로 돌아오는 회전 부메랑을 투척합니다.' },
    { id: 'forcefield',  name: '역장 펄스 생성기',partner: 'sup_armor',   evoName: '압력 중력 역장',    evoDesc: '넓은 중력 역장이 적의 이동을 크게 둔화시키고 지속 피해를 줍니다.', desc: '전차 주변에 지속 피해와 둔화를 주는 방어 역장을 펼칩니다.' },
    { id: 'missile',     name: '유도 로켓 포드',  partner: 'sup_maxhp',   evoName: '샤크마우스 포격',   evoDesc: '초대형 유도 집속 로켓 일제 사격으로 전장을 초토화합니다.', desc: '적을 추적해 폭발하는 유도 로켓을 발사합니다.' },
    { id: 'laser',       name: '궤도 위성 레이저',partner: 'sup_pierce',  evoName: '아르콘 소멸 광선',  evoDesc: '고출력 위성 광선이 전장을 휩쓸며 모든 표적을 소멸시킵니다.', desc: '하늘에서 고출력 궤도 레이저를 내려꽂아 광역 피해를 입힙니다.' }
  ];

  const SUPPORT_TRAITS = [
    { id: 'sup_aoe',     name: '고폭 장약',       partner: 'he_cannon',   stat: '범위 +14% / Lv',        desc: '폭발·역장·검기·화염의 공격 범위를 넓힙니다.' },
    { id: 'sup_cd',      name: '오버클럭 칩',     partner: 'gatling',     stat: '쿨다운 -8% / Lv',       desc: '모든 무기의 발사 및 재사용 대기시간을 단축합니다.' },
    { id: 'sup_regen',   name: '나노 수리 코어',  partner: 'blade',       stat: '초당 회복 +1.4% / Lv',  desc: '전투 중 장갑 내구도를 지속적으로 자동 수리합니다.' },
    { id: 'sup_magnet',  name: '자력 회수 코일',  partner: 'drone',       stat: '수집 범위 +30% / Lv',   desc: '경험치 코어와 보급품의 자력 회수 반경을 넓힙니다.' },
    { id: 'sup_dur',     name: '외골격 축전기',   partner: 'orbital_saw', stat: '지속시간 +16% / Lv',    desc: '톱날·화염·투사체의 유지 시간을 늘립니다.' },
    { id: 'sup_xp',      name: '전술 데이터 링크',partner: 'lightning',   stat: '경험치 +12% / Lv',      desc: '획득 경험치를 증가시켜 더 빠르게 레벨업합니다.' },
    { id: 'sup_projspd', name: '전자기 가속 레일',partner: 'drill',       stat: '탄속 +16% / Lv',        desc: '모든 투사체와 톱날의 속도를 가속합니다.' },
    { id: 'sup_scrap',   name: '고철 회수 레이더',partner: 'molotov',     stat: '고철·샘플 +14% / Lv',   desc: '전리품 고철과 연구 샘플 획득량을 늘립니다.' },
    { id: 'sup_spd',     name: '고출력 추진기',   partner: 'boomerang',   stat: '이동속도 +10% / Lv',    desc: '전차 주행 속도와 회피 기동력을 높입니다.' },
    { id: 'sup_armor',   name: '반응 장갑판',     partner: 'forcefield',  stat: '피해 경감 +7% / Lv',    desc: '적의 모든 공격으로 받는 피해를 줄여줍니다.' },
    { id: 'sup_maxhp',   name: '비상 장갑 격벽',  partner: 'missile',     stat: '최대 체력 +16% / Lv',   desc: '최대 내구도를 늘리고 즉시 일부 체력을 회복합니다.' },
    { id: 'sup_pierce',  name: '위상 관통 렌즈',  partner: 'laser',       stat: '관통·연쇄 +1 / Lv',     desc: '투사체 관통 횟수와 연쇄 타격 수를 늘립니다.' }
  ];

  const ATK_BY_ID = Object.fromEntries(ATTACK_TRAITS.map(t => [t.id, t]));
  const SUP_BY_ID = Object.fromEntries(SUPPORT_TRAITS.map(t => [t.id, t]));

  // ===========================================================================
  // 3. Chassis, Stages & Survivor.io-Style Equipment System
  // ===========================================================================
  const CHASSIS = [
    { id: 'vanguard', name: 'SGR-01 뱅가드',   mode: 'cannon',  icon: 'cannon',     startAtk: 'he_cannon', hp: 165, atk: 24, spd: 182, desc: '고폭 주포 특화 균형형 주력 전차' },
    { id: 'siege',    name: 'SGR-02 시즈브레이커', mode: 'siege', icon: 'siege',      startAtk: 'missile',   hp: 205, atk: 27, spd: 162, desc: '유도 로켓과 중장갑을 갖춘 화력 요새' },
    { id: 'vulcan',   name: 'SGR-03 벌컨 러너', mode: 'gatling', icon: 'gatling_ch', startAtk: 'gatling',   hp: 148, atk: 22, spd: 204, desc: '동축 개틀링과 고속 기동에 특화된 돌격형' },
    { id: 'valkyrie', name: 'SGR-04 블레이드',  mode: 'blade',   icon: 'blade_ch',   startAtk: 'blade',     hp: 182, atk: 26, spd: 194, desc: '포신 플라즈마 대검으로 적진을 가르는 근접형' },
    { id: 'overlord', name: 'SGR-05 커맨더',   mode: 'command', icon: 'command',    startAtk: 'drone',     hp: 160, atk: 23, spd: 186, desc: '자율 타격 드론 편대를 지휘하는 전술형' }
  ];

  const STAGES = [
    { id: 0, name: 'S1 전초 고원',     alien: false, hpM: 1.00, dmgM: 1.00, seed: 1337, env: ['rock', 'crate', 'czech'] },
    { id: 1, name: 'S2 붉은 협곡',     alien: false, hpM: 1.24, dmgM: 1.12, seed: 2411, env: ['rock', 'bunker', 'silo'] },
    { id: 2, name: 'S3 폐허 시가지',   alien: false, hpM: 1.52, dmgM: 1.24, seed: 3571, env: ['ruin', 'bunker', 'czech'] },
    { id: 3, name: 'S4 제국 강철공창', alien: false, hpM: 1.85, dmgM: 1.38, seed: 4729, env: ['foundry', 'silo', 'crate'] },
    { id: 4, name: 'S5 아이젠하르트',  alien: false, hpM: 2.25, dmgM: 1.52, seed: 5843, env: ['bunker', 'foundry', 'ruin'] },
    { id: 5, name: 'S6 성간 균열지대', alien: true,  hpM: 2.75, dmgM: 1.68, seed: 6917, env: ['monolith', 'spire', 'rock'] },
    { id: 6, name: 'S7 프리즘 고원',   alien: true,  hpM: 3.30, dmgM: 1.86, seed: 7993, env: ['spire', 'conduit', 'monolith'] },
    { id: 7, name: 'S8 중력 협곡',     alien: true,  hpM: 3.95, dmgM: 2.05, seed: 8831, env: ['conduit', 'monolith', 'spire'] },
    { id: 8, name: 'S9 아르콘 성채',   alien: true,  hpM: 4.70, dmgM: 2.28, seed: 9437, env: ['monolith', 'conduit', 'spire'] },
    { id: 9, name: 'S10 종말의 왕좌',  alien: true,  hpM: 5.60, dmgM: 2.55, seed: 10331, env: ['spire', 'conduit', 'monolith'] }
  ];

  const DIFFS = [
    { id: 0, label: '쉬움', hpM: 0.90, dmgM: 0.88, rewM: 1.0 },
    { id: 1, label: '보통', hpM: 1.28, dmgM: 1.15, rewM: 1.45 },
    { id: 2, label: '어려움', hpM: 1.75, dmgM: 1.45, rewM: 2.10 }
  ];

  // 6 Survivor.io-style Equipment Slots
  const EQ_SLOTS = [
    { id: 'weapon',  name: '주무장 포신', statType: 'atk', base: 14, perLv: 3.2, bonusDesc: '공격력 증가' },
    { id: 'optics',  name: '조준 광학',   statType: 'atk', base: 10, perLv: 2.4, bonusDesc: '공격력 + 치명타' },
    { id: 'servo',   name: '포탑 서보',   statType: 'atk', base: 8,  perLv: 2.0, bonusDesc: '공격력 + 쿨다운 단축' },
    { id: 'armor',   name: '복합 장갑',   statType: 'hp',  base: 48, perLv: 11,  bonusDesc: '최대 체력 + 피해 경감' },
    { id: 'reactor', name: '동력 원자로', statType: 'hp',  base: 38, perLv: 9,   bonusDesc: '최대 체력 + 재생' },
    { id: 'treads',  name: '강화 궤도',   statType: 'hp',  base: 32, perLv: 8,   bonusDesc: '최대 체력 + 이동속도' }
  ];
  const EQ_SLOT_BY_ID = Object.fromEntries(EQ_SLOTS.map(s => [s.id, s]));

  // Lowered high-grade odds per user request:
  // Common 72.0%, Good 20.0%, Rare 6.2%, Epic 1.5%, Legendary 0.3%
  const EQ_ODDS = [0.720, 0.200, 0.062, 0.015, 0.003];

  const HANGAR_UPGRADES = [
    { id: 'atk',   name: '화력 코어 강화', icon: 'dmg',       maxLv: 15, baseCost: 45, stepCost: 35, desc: '기본 공격력 +8% / Lv' },
    { id: 'hp',    name: '장갑 격벽 강화', icon: 'fortress',  maxLv: 15, baseCost: 40, stepCost: 30, desc: '기본 최대 체력 +18 / Lv' },
    { id: 'cd',    name: '전술 냉각 회로', icon: 'overclock', maxLv: 10, baseCost: 55, stepCost: 45, desc: '기본 쿨다운 -3% / Lv' },
    { id: 'scrap', name: '전리품 회수망',  icon: 'scavenger', maxLv: 10, baseCost: 50, stepCost: 40, desc: '샘플·설계도 획득 +12% / Lv' }
  ];

  // ===========================================================================
  // 4. Persistent Save Data (Hangar + Equipment Inventory)
  // ===========================================================================
  const SAVE_KEY = 'sgr_v20_save';
  function makeItem(slot, grade = 0, lv = 1) {
    const names = {
      weapon: ['표준 강선포', '고압 레일포', '중장갑 공성포', '아르콘 플라즈마포'],
      optics: ['광학 조준경', '열화상 FCS', '양자 락온 모듈', '초시공 조준 코어'],
      servo: ['유압 서보', '고속 자이로', '전자기 터릿 모터', '제로딜레이 드라이브'],
      armor: ['강철 장갑판', '복합 세라믹 장갑', '반응형 나노 장갑', '이지스 역장 격벽'],
      reactor: ['디젤 터빈', '핵융합 셀', '아크 플라즈마 로', '제로포인트 원자로'],
      treads: ['강화 철궤도', '충격 흡수 서스펜션', '자기부상 추진 궤도', '오버드라이브 궤도']
    };
    const arr = names[slot] || ['표준 장비'];
    const name = arr[Math.min(arr.length - 1, Math.floor(grade * 0.85))];
    return {
      uid: `eq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      slot,
      grade,
      lv,
      name
    };
  }

  function defaultSave() {
    const equipped = {};
    EQ_SLOTS.forEach(s => { equipped[s.id] = makeItem(s.id, 0, 1); });
    return {
      samples: 180,
      blueprints: 12,
      selChassis: 'vanguard',
      selStage: 0,
      selDiff: 0,
      cleared: {},
      hangar: { atk: 0, hp: 0, cd: 0, scrap: 0 },
      equipped,
      inventory: [makeItem('weapon', 0, 1), makeItem('armor', 0, 1)]
    };
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      const def = defaultSave();
      const merged = Object.assign(def, parsed);
      merged.hangar = Object.assign(def.hangar, parsed.hangar || {});
      merged.equipped = Object.assign(def.equipped, parsed.equipped || {});
      merged.inventory = Array.isArray(parsed.inventory) ? parsed.inventory : def.inventory;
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
    return Math.round((slot.base + (item.lv - 1) * slot.perLv) * g.mult);
  }

  function computeMetaBonuses() {
    let eqAtk = 0, eqHp = 0, eqCd = 0, eqCrit = 0, eqDr = 0, eqRegen = 0, eqSpd = 0;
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
    }
    return {
      eqAtk,
      eqHp,
      eqCd,
      eqCrit,
      eqDr,
      eqRegen,
      eqSpd,
      hangarAtkMult: 1 + (SAVE.hangar.atk || 0) * 0.08,
      hangarHpFlat: (SAVE.hangar.hp || 0) * 18,
      hangarCd: (SAVE.hangar.cd || 0) * 0.03,
      hangarScrapMult: 1 + (SAVE.hangar.scrap || 0) * 0.12
    };
  }

  function rollEquipmentGrade() {
    const r = Math.random();
    let acc = 0;
    for (let i = 0; i < EQ_ODDS.length; i++) {
      acc += EQ_ODDS[i];
      if (r <= acc) return i;
    }
    return 0;
  }

  // ===========================================================================
  // 5. Runtime Game State
  // ===========================================================================
  const TOTAL_RUN_SEC = 1200; // 20:00
  const WAVE_DUR = 120;       // 10 seamless waves (no mid-run workshop!)
  const MAX_ATK_SLOTS = 6;
  const MAX_SUP_SLOTS = 6;
  const TEST_MODE = location.search.includes('test=1');

  let G = null;
  let paused = true;
  let gameSpeed = 1.0;
  let activeTab = 'deploy';
  let selectedEqSlot = 'weapon';

  const keys = {};
  let mouseX = W / 2, mouseY = H / 2;

  function makeBuildDerived(g) {
    const sup = g.supTraits;
    const meta = g.meta;
    const lvAtkMult = 1 + (g.level - 1) * 0.06; // Level-up base growth: +6% ATK per level
    const cdRed = Math.min(0.58, (sup.sup_cd || 0) * 0.08 + meta.eqCd + meta.hangarCd);
    const dr = Math.min(0.55, (sup.sup_armor || 0) * 0.07 + meta.eqDr);
    return {
      atk: Math.round((g.ch.atk + meta.eqAtk) * meta.hangarAtkMult * lvAtkMult),
      aoeMult: 1 + (sup.sup_aoe || 0) * 0.14,
      cdMult: 1 - cdRed,
      regenPct: (sup.sup_regen || 0) * 0.014,
      regenFlat: meta.eqRegen,
      magnetR: 118 * (1 + (sup.sup_magnet || 0) * 0.30),
      durMult: 1 + (sup.sup_dur || 0) * 0.16,
      xpMult: 1 + (sup.sup_xp || 0) * 0.12,
      projSpdMult: 1 + (sup.sup_projspd || 0) * 0.16,
      scrapMult: (1 + (sup.sup_scrap || 0) * 0.14) * meta.hangarScrapMult,
      spdMult: 1 + (sup.sup_spd || 0) * 0.10 + meta.eqSpd,
      dr,
      maxHpMult: 1 + (sup.sup_maxhp || 0) * 0.16,
      pierceBonus: (sup.sup_pierce || 0),
      critChance: Math.min(0.45, 0.08 + meta.eqCrit),
      meleeReach: Math.min(1.5, ((g.atkTraits.blade || 0) - 1) * 0.18 + (g.evos.blade ? 0.55 : 0) + (sup.sup_aoe || 0) * 0.12)
    };
  }

  function recalcStats(g, healRatio = false) {
    const oldMax = g.maxHp || 1;
    g.build = makeBuildDerived(g);
    const baseHp = g.ch.hp + g.meta.eqHp + g.meta.hangarHpFlat + (g.level - 1) * 10; // +10 Max HP per level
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

  function startRun() {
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
      scrap: 0,
      kills: 0,
      elapsed: 0,
      wave: 1,
      dashCharges: 2,
      maxDash: 2,
      dashCd: 0,
      dashActive: 0,
      invuln: 0.4,
      hitFlash: 0,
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
    const jb = $('jumpBtn');
    if (jb) jb.style.display = TEST_MODE ? 'inline-block' : 'none';
    showToast(`출격! ${st.name} [${diff.label}] · 무한 3D 오픈필드`, 2600);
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

  function dealDamage(g, e, rawDmg, color = '#fde047', knock = 0, srcX = g.x, srcY = g.y) {
    if (!e || e.hp <= 0) return;
    const tInfo = TERRAIN.getTerrainInfo(g.x, g.y, g.terrain.seed);
    const crit = Math.random() < g.build.critChance;
    const dmg = Math.max(1, Math.round(rawDmg * tInfo.dmgMult * (crit ? 1.65 : 1)));
    e.hp -= dmg;
    e.flash = 0.11;
    if (knock > 0 && !e.boss) {
      const a = Math.atan2(e.y - srcY, e.x - srcX);
      e.x += Math.cos(a) * knock;
      e.y += Math.sin(a) * knock;
    }
    if (g.fx.length < 180) {
      g.fx.push({ t: 'txt', x: e.x + (Math.random() - 0.5) * 18, y: e.y - 12, txt: crit ? `${dmg}!` : `${dmg}`, col: crit ? '#fb923c' : color, life: 0.42, max: 0.42 });
    }
    if (e.hp <= 0) onEnemyKilled(g, e);
  }

  function explodeAoe(g, x, y, r, dmg, col = '#fb923c') {
    const rad = r * g.build.aoeMult;
    g.fx.push({ t: 'ring', x, y, r: rad, col, life: 0.30, max: 0.30 });
    playSfx('boom');
    for (let i = g.enemies.length - 1; i >= 0; i--) {
      const e = g.enemies[i];
      if (Math.hypot(e.x - x, e.y - y) <= rad + e.r) {
        dealDamage(g, e, dmg, col, 10, x, y);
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
              dealDamage(g, e, atk * (evo ? 2.65 : 1.45 + lv * 0.28), '#38bdf8', 22);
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
              aoe: evo ? 52 : 0, pierce: pierceB, life: 1.35, boosted: evo, homing: evo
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
              dealDamage(g, e, atk * (evo ? 1.45 : 0.72 + lv * 0.16), '#94a3b8', evo ? 20 : 12);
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
            e.slowT = evo ? 1.2 : 0.65;
            dealDamage(g, e, atk * (evo ? 0.92 : 0.34 + lv * 0.11), '#4ade80');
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
  }

  // ===========================================================================
  // 7. Enemy Spawning & Continuous Time-Based Difficulty Scaling
  // ===========================================================================
  function spawnEnemy(g, kind = 'normal') {
    const mins = g.elapsed / 60;
    // Continuous time-based scaling (approaches smoothly at 0m, gets intense by 10-20m!)
    const timeHpM = 1 + mins * 0.34 + Math.pow(mins, 1.55) * 0.085;
    const timeDmgM = 1 + mins * 0.14;
    const timeSpdM = 1 + Math.min(0.65, mins * 0.032);
    const baseMultHp = g.st.hpM * g.diff.hpM * timeHpM;
    const baseMultDmg = g.st.dmgM * g.diff.dmgM * timeDmgM;

    const ang = Math.random() * Math.PI * 2;
    const dist = 540 + Math.random() * 140;
    const ex = g.x + Math.cos(ang) * dist;
    const ey = g.y + Math.sin(ang) * dist;
    const isAlien = g.st.alien || mins >= 12;

    if (kind === 'boss_mid' || kind === 'boss_elite' || kind === 'boss_final') {
      const isFinal = kind === 'boss_final';
      const isElite = kind === 'boss_elite';
      const hp = Math.round((isFinal ? 5200 : isElite ? 2800 : 1450) * baseMultHp);
      const model = isFinal ? 'archon' : (isAlien ? 'sentinel' : 'nemesis');
      const name = isFinal ? '★ 최종보스: 아르콘 프라임' : (isElite ? '★ 10분 엘리트 보스: 아이젠하르트' : '⚠ 중간 보스: 강습 사령관');
      g.enemies.push({
        x: ex, y: ey, r: isFinal ? 40 : 32, scale: isFinal ? 13 : 11,
        hp, maxHp: hp,
        spd: (isFinal ? 92 : 84) * timeSpdM,
        dmg: Math.round((isFinal ? 36 : 24) * baseMultDmg),
        xp: isFinal ? 250 : 120,
        boss: true, bossTier: isFinal ? 'final' : isElite ? 'elite' : 'mid',
        bossName: name, model,
        fireCd: 1.6, ang: 0, turAng: 0, flash: 0
      });
      showToast(`${name} 출현!`, 3200);
      return;
    }

    const elite = kind === 'elite';
    const ranged = !elite && Math.random() < (0.18 + Math.min(0.22, mins * 0.015));
    const baseHp = elite ? 185 : (ranged ? 34 : 46);
    const hp = Math.round(baseHp * baseMultHp);
    g.enemies.push({
      x: ex, y: ey, r: elite ? 21 : 14, scale: elite ? 9.5 : 6.8,
      hp, maxHp: hp,
      spd: (elite ? 88 : (ranged ? 74 : 96)) * timeSpdM,
      dmg: Math.round((elite ? 18 : 10) * baseMultDmg),
      xp: elite ? 32 : 11,
      elite, ranged, boss: false,
      model: (isAlien && (ranged || Math.random() < 0.55)) ? 'prism' : 'empire',
      fireCd: ranged ? 1.8 + Math.random() : 999,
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

  function buildLevelUpChoices(g) {
    const choices = [];
    // 1. Prioritize any ready 1:1 EVO fusion!
    const readyEvos = getReadyEvos(g);
    for (const at of readyEvos) {
      choices.push({ kind: 'evo', id: at.id, trait: at });
    }

    // 2. Gather eligible Attack & Support traits (ALL equal tier!)
    const pool = [];
    const atkCount = Object.keys(g.atkTraits).length;
    const supCount = Object.keys(g.supTraits).length;

    for (const at of ATTACK_TRAITS) {
      const lv = g.atkTraits[at.id] || 0;
      if (lv >= 5 || g.evos[at.id]) continue;
      if (lv === 0 && atkCount >= MAX_ATK_SLOTS) continue;
      pool.push({ kind: 'atk', id: at.id, lv, trait: at });
    }
    for (const st of SUPPORT_TRAITS) {
      const lv = g.supTraits[st.id] || 0;
      if (lv >= 5) continue;
      if (lv === 0 && supCount >= MAX_SUP_SLOTS) continue;
      pool.push({ kind: 'sup', id: st.id, lv, trait: st });
    }

    // Shuffle pool uniformly (equal tier — no rarity bias!)
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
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

  function openLevelUpModal(g) {
    paused = true;
    playSfx('level');
    const choices = buildLevelUpChoices(g);
    const cardsHtml = choices.map((c, idx) => {
      if (c.kind === 'evo') {
        const sup = SUP_BY_ID[c.trait.partner];
        return `<div class="card t-evo" data-pick="${idx}">
          <div class="card-head">
            ${UI.iconHtml(c.id, 40)}
            <div class="card-head-text">
              ${UI.traitBadgeHtml('evo')}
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
              ${UI.traitBadgeHtml('atk', c.lv === 0 ? '신규' : `Lv.${c.lv} → ${nextLv}`)}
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
              ${UI.traitBadgeHtml('sup', c.lv === 0 ? '신규' : `Lv.${c.lv} → ${nextLv}`)}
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

    panel.innerHTML = `
      <h1>⬆ LEVEL UP! (LV.${g.level})</h1>
      <p class="sub">레벨업 기본 성장 적용: <strong>공격력 +6% · 최대 체력 +10</strong> | 모든 특성은 동일 등급이며 <strong>1:1 전용 파트너</strong>로만 EVO 융합됩니다.</p>
      <div class="grid">${cardsHtml}</div>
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
      <div class="row"><button id="closeChestBtn" class="gold">전투 재개</button></div>
    `;
    overlay.classList.remove('hidden');
    $('closeChestBtn').addEventListener('click', () => {
      overlay.classList.add('hidden');
      paused = false;
      updateHud();
    });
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
    SAVE.samples += earnedSamples;
    SAVE.blueprints += earnedBp;

    let droppedItem = null;
    if (victory || G.elapsed >= 180) {
      const slot = EQ_SLOTS[Math.floor(Math.random() * EQ_SLOTS.length)].id;
      const grade = rollEquipmentGrade();
      droppedItem = makeItem(slot, grade, 1);
      SAVE.inventory.push(droppedItem);
    }
    if (victory) {
      SAVE.cleared[`${G.stageIdx}_${G.diff.id}`] = true;
    }
    persistSave();

    const dropHtml = droppedItem
      ? `<div class="stat-banner">🎁 전리품 장비 획득: ${UI.iconHtml(droppedItem.slot, 24)} ${UI.gradeBadgeHtml(droppedItem.grade)} <strong>${droppedItem.name}</strong></div>`
      : '';

    panel.innerHTML = `
      <h1>${victory ? '🏆 작전 승리!' : (retreated ? '↩ 작전 철수' : '💥 기체 대파')}</h1>
      <p class="sub">${G.st.name} [${G.diff.label}] · 생존 시간 <strong>${fmtTime(G.elapsed)}</strong> · 처치 <strong>${G.kills}</strong> · 달성 레벨 <strong>LV.${G.level}</strong> · EVO <strong>${Object.keys(G.evos).length}개</strong></p>
      <div class="stat-banner">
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
    $('retryBtn').addEventListener('click', startRun);
    $('goHangarBtn').addEventListener('click', () => { G = null; if (glRenderer) glRenderer.clear(); renderHangar(); });
  }

  // ===========================================================================
  // 9. Hangar UI (Deploy / Equipment & Supply Crate / Upgrades & 1:1 EVO Guide)
  // ===========================================================================
  function renderHangar() {
    paused = true;
    const meta = computeMetaBonuses();
    const selCh = CHASSIS.find(c => c.id === SAVE.selChassis) || CHASSIS[0];
    const totalAtk = Math.round((selCh.atk + meta.eqAtk) * meta.hangarAtkMult);
    const totalHp = Math.round(selCh.hp + meta.eqHp + meta.hangarHpFlat);

    let bodyHtml = '';
    if (activeTab === 'deploy') {
      const chHtml = CHASSIS.map(c => {
        const atk = ATK_BY_ID[c.startAtk];
        const sel = c.id === SAVE.selChassis;
        return `<div class="card ${sel ? 't-atk' : ''}" data-ch="${c.id}">
          <div class="card-head">${UI.iconHtml(c.icon, 36)}<div class="card-head-text"><span class="badge">시작 무기: ${atk.name}</span><h3>${c.name}</h3></div></div>
          <p>${c.desc}<br>HP ${c.hp} · ATK ${c.atk} · SPD ${c.spd}</p>
        </div>`;
      }).join('');

      const stHtml = STAGES.map(s => {
        const btns = DIFFS.map(d => {
          const isSel = SAVE.selStage === s.id && SAVE.selDiff === d.id;
          const isClr = !!SAVE.cleared[`${s.id}_${d.id}`];
          return `<button class="dbtn ${isSel ? 'sel' : ''} ${isClr ? 'cleared' : ''}" data-st="${s.id}" data-df="${d.id}">${d.label}${isClr ? '✓' : ''}</button>`;
        }).join('');
        return `<div class="scard"><h4>${s.name} ${s.alien ? '🟣' : ''}</h4><div class="dbtns">${btns}</div></div>`;
      }).join('');

      bodyHtml = `
        <h2>1. 기체 선택</h2>
        <div class="grid">${chHtml}</div>
        <h2>2. 무한 오픈필드 작전 구역 & 난이도</h2>
        <div class="sgrid">${stHtml}</div>
        <div class="row">
          <button id="startRunBtn" class="gold" style="font-size:14px;padding:10px 22px">🚀 작전 출격</button>
        </div>
      `;
    } else if (activeTab === 'equip') {
      const slotsHtml = EQ_SLOTS.map(s => {
        const it = SAVE.equipped[s.id];
        const g = it ? it.grade : 0;
        const val = itemStatValue(it);
        return `<div class="eq-slot eq-g${g} ${selectedEqSlot === s.id ? 'sel' : ''}" data-eqslot="${s.id}">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
            ${UI.iconHtml(s.id, 30)}
            <div>${UI.gradeBadgeHtml(g, `Lv.${it.lv}`)}<div style="font-size:12.5px;font-weight:700;color:#f8fafc">${it.name}</div></div>
          </div>
          <div style="font-size:11px;color:#cbd5e1">${s.name} · ${s.statType === 'atk' ? 'ATK' : 'HP'} +${val}</div>
        </div>`;
      }).join('');

      const curItem = SAVE.equipped[selectedEqSlot];
      const curSlot = EQ_SLOT_BY_ID[selectedEqSlot];
      const upCostSamples = 30 + curItem.lv * 20;
      const upCostBp = 1 + Math.floor(curItem.lv / 3);
      const canUp = SAVE.samples >= upCostSamples && SAVE.blueprints >= upCostBp;

      // Count mergeable identical (slot + grade) items including equipped + inventory
      const sameInv = SAVE.inventory.filter(x => x.slot === curItem.slot && x.grade === curItem.grade);
      const canMerge = curItem.grade < 4 && sameInv.length >= 2;

      const invHtml = SAVE.inventory.map((it, idx) => {
        const s = EQ_SLOT_BY_ID[it.slot];
        return `<div class="eq-slot eq-g${it.grade}" data-inv="${idx}">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:3px">
            ${UI.iconHtml(it.slot, 24)}
            <div>${UI.gradeBadgeHtml(it.grade, `Lv.${it.lv}`)}</div>
          </div>
          <div style="font-size:11.5px;font-weight:700;color:#f8fafc">${it.name}</div>
          <div style="font-size:10.5px;color:#94a3b8">${s.name} · +${itemStatValue(it)} (클릭 장착)</div>
        </div>`;
      }).join('') || '<p class="sub">보유 중인 예비 장비가 없습니다. 보급 상자를 열어 획득하세요.</p>';

      bodyHtml = `
        <h2>장착 중인 6부위 장비</h2>
        <div class="eq-grid">${slotsHtml}</div>
        <div class="eq-detail">
          <div>
            <div style="display:flex;align-items:center;gap:8px">${UI.iconHtml(curItem.slot, 34)} <strong>${curItem.name}</strong> ${UI.gradeBadgeHtml(curItem.grade, `Lv.${curItem.lv}`)}</div>
            <p class="sub" style="margin:4px 0 0">${curSlot.name} (${curSlot.bonusDesc}) · 현재 보너스: <strong>${curSlot.statType === 'atk' ? 'ATK' : 'HP'} +${itemStatValue(curItem)}</strong></p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button id="eqUpBtn" ${canUp ? '' : 'disabled'}>강화 (🧪${upCostSamples} · 📘${upCostBp})</button>
            <button id="eqMergeBtn" class="gold" ${canMerge ? '' : 'disabled'}>3개 합성 승급 (${sameInv.length + 1}/3)</button>
          </div>
        </div>
        <h2>보급 상자 (고등급 확률 하향: 일반 72% · 고급 20% · 희귀 6.2% · 에픽 1.5% · 전설 0.3%)</h2>
        <div class="row" style="margin-top:4px;margin-bottom:10px">
          <button id="draw1Btn" ${SAVE.samples >= 60 ? '' : 'disabled'}>📦 1회 보급 (🧪 60)</button>
          <button id="draw5Btn" class="gold" ${SAVE.samples >= 270 ? '' : 'disabled'}>📦 5회 연속 보급 (🧪 270)</button>
        </div>
        <h2>예비 장비 인벤토리 (${SAVE.inventory.length}개)</h2>
        <div class="inv-grid">${invHtml}</div>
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
          <td>${at.name}</td>
          <td>${sup.name} (${sup.stat})</td>
          <td style="color:#fda4af;font-weight:700">${at.evoName}</td>
        </tr>`;
      }).join('');

      bodyHtml = `
        <h2>영구 격납고 강화</h2>
        <div class="grid">${upHtml}</div>
        <h2>🔥 12 × 12 전용 1:1 특성 융합 도감 (동일 등급)</h2>
        <table class="evo-table">
          <thead><tr><th>공격 무기 (★5)</th><th>전용 1:1 지원 파트너</th><th>EVO 각성 무기</th></tr></thead>
          <tbody>${evoRows}</tbody>
        </table>
      `;
    }

    panel.innerHTML = `
      <h1>STEEL GEAR ROGUE v2.0 — 격납고</h1>
      <div class="stat-banner">
        <span class="stat-chip">🧪 샘플 ${SAVE.samples}</span>
        <span class="stat-chip">📘 설계도 ${SAVE.blueprints}</span>
        <span class="stat-chip">⚔ 총 공격력 ${totalAtk}</span>
        <span class="stat-chip">❤ 총 체력 ${totalHp}</span>
        <span class="stat-chip">⚡ 기본 쿨감 ${Math.round((meta.eqCd + meta.hangarCd) * 100)}%</span>
      </div>
      <div class="tabs">
        <button class="tab-btn ${activeTab === 'deploy' ? 'active' : ''}" data-tab="deploy">🚀 출격 · 기체/스테이지</button>
        <button class="tab-btn ${activeTab === 'equip' ? 'active' : ''}" data-tab="equip">🛡 장비 · 보급 상자</button>
        <button class="tab-btn ${activeTab === 'hangar' ? 'active' : ''}" data-tab="hangar">⚙ 격납고 강화 · 1:1 융합 도감</button>
      </div>
      ${bodyHtml}
    `;
    overlay.classList.remove('hidden');

    panel.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { activeTab = b.dataset.tab; renderHangar(); }));
    panel.querySelectorAll('[data-ch]').forEach(el => el.addEventListener('click', () => { SAVE.selChassis = el.dataset.ch; persistSave(); renderHangar(); }));
    panel.querySelectorAll('[data-st]').forEach(el => el.addEventListener('click', () => { SAVE.selStage = Number(el.dataset.st); SAVE.selDiff = Number(el.dataset.df); persistSave(); renderHangar(); }));
    if ($('startRunBtn')) $('startRunBtn').addEventListener('click', startRun);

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
      if (it.grade >= 4) return;
      let removed = 0;
      SAVE.inventory = SAVE.inventory.filter(x => {
        if (removed < 2 && x.slot === it.slot && x.grade === it.grade) { removed++; return false; }
        return true;
      });
      if (removed === 2) {
        it.grade++;
        const upgraded = makeItem(it.slot, it.grade, it.lv);
        it.name = upgraded.name;
        persistSave(); playSfx('evo'); showToast(`장비 합성 성공! [${UI.EQ_GRADES[it.grade].label}] ${it.name}`, 2500);
        renderHangar();
      }
    });
    const doDraw = (count, cost) => {
      if (SAVE.samples < cost) return;
      SAVE.samples -= cost;
      const got = [];
      for (let i = 0; i < count; i++) {
        const slot = EQ_SLOTS[Math.floor(Math.random() * EQ_SLOTS.length)].id;
        const grade = rollEquipmentGrade();
        const item = makeItem(slot, grade, 1);
        SAVE.inventory.push(item);
        got.push(`[${UI.EQ_GRADES[grade].label}] ${item.name}`);
      }
      persistSave(); playSfx('chest');
      showToast(`보급 획득: ${got.join(', ')}`, 3200);
      renderHangar();
    };
    if ($('draw1Btn')) $('draw1Btn').addEventListener('click', () => doDraw(1, 60));
    if ($('draw5Btn')) $('draw5Btn').addEventListener('click', () => doDraw(5, 270));
    panel.querySelectorAll('[data-inv]').forEach(el => el.addEventListener('click', () => {
      const idx = Number(el.dataset.inv);
      const picked = SAVE.inventory[idx];
      if (!picked) return;
      const prev = SAVE.equipped[picked.slot];
      // Transfer level smoothly like Survivor.io when swapping slot gear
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
    const boostMult = (G.dashActive > 0 ? 2.45 : 1.0) * (G.radarBoostT > 0 ? 1.18 : 1.0);
    const spd = G.ch.spd * G.build.spdMult * tInfo.spdMult * boostMult;
    G.vx = mx * spd;
    G.vy = my * spd;
    G.x += G.vx * dt;
    G.y += G.vy * dt;

    // Camera smoothly follows player across infinite world
    G.camX = G.x - W / 2;
    G.camY = G.y - H / 2;
    streamEnvChunks(G);
    streamOpenWorldPois(G);

    // Capture infinite open-world Supply Outposts & Radar Relays
    if (G.pois && G.pois.length) {
      for (let i = 0; i < G.pois.length; i++) {
        const p = G.pois[i];
        if (p.type !== 'supply' && p.type !== 'radar') continue;
        if (G.visitedPois.has(p.id)) continue;
        if (Math.hypot(p.x - G.x, p.y - G.y) <= 48) {
          G.visitedPois.add(p.id);
          if (p.type === 'supply') {
            const heal = Math.round(G.maxHp * 0.35);
            G.hp = Math.min(G.maxHp, G.hp + heal);
            G.scrap += Math.round(65 * G.build.scrapMult);
            G.xp += Math.round(45 * G.build.xpMult);
            G.fx.push({ t: 'ring', x: p.x, y: p.y, r: 85, col: '#4ade80', life: 0.45, max: 0.45 });
            showToast(`📦 야전 보급 기지 확보! 체력 +${heal} · 고철 +65 · XP +45`, 2800);
            playSfx('chest');
          } else {
            G.radarBoostT = 12.0;
            G.xp += Math.round(55 * G.build.xpMult);
            G.fx.push({ t: 'ring', x: p.x, y: p.y, r: 95, col: '#38bdf8', life: 0.45, max: 0.45 });
            showToast('📡 전술 레이더 기지 점령! 12초간 기동력 +18% · 자력 회수 +45%', 2800);
            playSfx('level');
          }
        }
      }
    }

    // Track treads & timers
    if (G.dashActive > 0) G.dashActive -= dt;
    if (G.dashCharges < G.maxDash) {
      G.dashCd += dt;
      if (G.dashCd >= 4.2) { G.dashCd = 0; G.dashCharges++; }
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
      G.treads.push({ x: G.x, y: G.y, ang: G.ang, life: 1.4 });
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
    const maxEnemies = Math.min(130, Math.round(28 + mins * 5.8));
    const spawnInterval = Math.max(0.24, 1.15 - mins * 0.052);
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
            dealDamage(G, e, z.dmg, z.evo ? '#38bdf8' : '#fb923c');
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
            dealDamage(G, e, b.dmg, b.boosted ? '#c084fc' : '#fde047', 6, b.x, b.y);
          }
          if (b.pierce > 0) { b.pierce--; }
          else { G.bullets.splice(i, 1); removed = true; break; }
        }
      }
      if (!removed && b.life <= 0) G.bullets.splice(i, 1);
    }

    // 6. Update Enemies
    for (let i = G.enemies.length - 1; i >= 0; i--) {
      const e = G.enemies[i];
      if (e.hp <= 0) { G.enemies.splice(i, 1); continue; }
      if (e.flash > 0) e.flash -= dt;
      if (e._sawCd > 0) e._sawCd -= dt;
      if (e.slowT > 0) e.slowT -= dt;

      const dx = G.x - e.x, dy = G.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      // Despawn very far non-boss enemies so infinite open field stays dense around player
      if (!e.boss && d > 1300) { G.enemies.splice(i, 1); continue; }

      const a = Math.atan2(dy, dx);
      e.ang = a;
      e.turAng = a;
      const slowM = e.slowT > 0 ? 0.55 : 1.0;
      const moveD = (e.ranged && d < 250) ? 0.15 : 1.0;
      e.x += Math.cos(a) * e.spd * slowM * moveD * dt;
      e.y += Math.sin(a) * e.spd * slowM * moveD * dt;

      // Ranged & Boss attacks
      if (e.ranged || e.boss) {
        e.fireCd -= dt;
        if (e.fireCd <= 0 && d < 560) {
          e.fireCd = e.boss ? (e.bossTier === 'final' ? 1.25 : 1.7) : 2.6;
          const shots = e.boss ? (e.bossTier === 'final' ? 7 : 5) : 1;
          for (let s = 0; s < shots; s++) {
            const sa = a + (s - (shots - 1) / 2) * 0.24;
            const bSpd = e.boss ? 280 : 235;
            G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * bSpd, vy: Math.sin(sa) * bSpd, r: 7, dmg: e.dmg, life: 3.4 });
          }
        }
      }

      // Contact damage to player
      if (d < e.r + 18 && G.invuln <= 0) {
        damagePlayer(G, e.dmg);
      }
    }

    // 7. Update Enemy Bullets
    for (let i = G.eBullets.length - 1; i >= 0; i--) {
      const eb = G.eBullets[i];
      eb.life -= dt;
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      if (Math.hypot(eb.x - G.x, eb.y - G.y) <= eb.r + 16 && G.invuln <= 0) {
        damagePlayer(G, eb.dmg);
        G.eBullets.splice(i, 1);
        continue;
      }
      if (eb.life <= 0) G.eBullets.splice(i, 1);
    }

    // 8. Collect XP Orbs
    const magR = G.build.magnetR * (G.radarBoostT > 0 ? 1.45 : 1.0);
    let gainedXp = false;
    for (let i = G.orbs.length - 1; i >= 0; i--) {
      const o = G.orbs[i];
      const dx = G.x - o.x, dy = G.y - o.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > 1500) { G.orbs.splice(i, 1); continue; }
      if (d < magR) {
        const pull = 460 * dt;
        o.x += (dx / d) * pull;
        o.y += (dy / d) * pull;
      }
      if (d < 24) {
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
    const taken = Math.max(1, Math.round(rawDmg * (1 - g.build.dr)));
    g.hp -= taken;
    g.invuln = 0.42;
    g.hitFlash = 0.22;
    g.shakeT = 0.22;
    triggerHitFeedback(taken);
    g.fx.push({ t: 'txt', x: g.x, y: g.y - 26, txt: `-${taken}`, col: '#f43f5e', life: 0.55, max: 0.55 });
    if (g.hp <= 0) {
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
      // 2.5D enemy plasma orbs
      for (const eb of G.eBullets) {
        ctx.fillStyle = 'rgba(2,6,23,0.36)';
        ctx.beginPath(); ctx.ellipse(eb.x, eb.y + 8, 6, 2.8, 0, 0, Math.PI * 2); ctx.fill();
        const eg = ctx.createRadialGradient(eb.x - 2, eb.y - 2, 1, eb.x, eb.y, 6.5);
        eg.addColorStop(0, '#fff1f2');
        eg.addColorStop(0.45, '#f43f5e');
        eg.addColorStop(1, '#881337');
        ctx.fillStyle = eg;
        ctx.beginPath(); ctx.arc(eb.x, eb.y, 6.2, 0, Math.PI * 2); ctx.fill();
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

    // Track treads
    ctx.fillStyle = 'rgba(15,23,42,0.28)';
    for (const tr of G.treads) {
      ctx.save();
      ctx.translate(tr.x, tr.y);
      ctx.rotate(tr.ang);
      ctx.fillRect(-10, -13, 6, 4);
      ctx.fillRect(-10, 9, 6, 4);
      ctx.restore();
    }

    // 2D fallback VFX (rendered in full 3D PBR by models3d_hq.js when WebGL is active)
    if (!glRenderer) {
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
    }

    // Blade plasma swing arcs (2-layer glowing crescent slash)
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

    // Open-world POI rings & labels (Supply Outposts & Radar Relays)
    if (G.pois && G.pois.length) {
      for (const p of G.pois) {
        if (p.type !== 'supply' && p.type !== 'radar') continue;
        if (Math.abs(p.x - G.x) > W * 0.65 || Math.abs(p.y - G.y) > H * 0.65) continue;
        const visited = G.visitedPois && G.visitedPois.has(p.id);
        const isSupply = p.type === 'supply';
        const pulse = visited ? 0 : Math.sin(G.elapsed * 4.2) * 3;
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, 26 + pulse, 0, Math.PI * 2);
        ctx.fillStyle = visited ? 'rgba(100,116,139,0.12)' : (isSupply ? 'rgba(34,197,94,0.16)' : 'rgba(56,189,248,0.16)');
        ctx.fill();
        ctx.lineWidth = visited ? 1.2 : 2.2;
        ctx.strokeStyle = visited ? 'rgba(148,163,184,0.4)' : (isSupply ? '#4ade80' : '#38bdf8');
        ctx.stroke();
        ctx.fillStyle = visited ? '#94a3b8' : (isSupply ? '#86efac' : '#7dd3fc');
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(visited ? (isSupply ? '보급 완료' : '레이더 점령') : (isSupply ? '+ 야전 보급 기지' : '◎ 전술 레이더 기지'), p.x, p.y - 32);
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
    ctx.fillText('●적 ◆정예 ★보스 ▬강 ▲산 +보급 ◎레이더', mx + mw / 2, my + mapH + 13);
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
        if ($('bossGimmick')) $('bossGimmick').textContent = boss.bossTier === 'elite' ? '격파 시 5회 잭팟 강화·융합 상자 드랍!' : '격파 시 3회 다중 강화·융합 상자 드랍!';
      } else {
        bb.style.display = 'none';
      }
    }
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
  window.__SGR_BRIDGE = { triggerDash, toggleSpeed, openBuildBag };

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
