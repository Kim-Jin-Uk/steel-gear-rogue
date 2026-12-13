(() => {
  if (window.__SGR_V18__) return;
  window.__SGR_V18__ = true;

  const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  const glCanvas = document.getElementById('gl3d');
  const overlay = document.getElementById('overlay'), panel = document.getElementById('panel');
  const toastEl = document.getElementById('toast'), xpFill = document.getElementById('xpfill');
  const tlFill = document.getElementById('tlfill'), spdBtn = document.getElementById('spdBtn');
  const jumpBtn = document.getElementById('jumpBtn'), bagBtn = document.getElementById('bagBtn');
  const bossBar = document.getElementById('bossBar'), bossNameEl = document.getElementById('bossName');
  const bossStatusEl = document.getElementById('bossStatus'), bossHpFill = document.getElementById('bossHpFill'), bossGimmickEl = document.getElementById('bossGimmick');

  const W = canvas.width, H = canvas.height;
  const WORLD_W = 7200, WORLD_H = 5400; // >2.25x Expanded Open-Field Battlefield (5x Area)

  const UI = window.SGR_UI || {
    RARITIES: {
      common: { id: 'common', label: '일반', color: '#94a3b8', bg: 'rgba(148,163,184,.16)', border: '#475569', mult: 1.0, stars: '★' },
      rare: { id: 'rare', label: '희귀', color: '#38bdf8', bg: 'rgba(56,189,248,.18)', border: '#0284c7', mult: 1.35, stars: '★★' },
      epic: { id: 'epic', label: '영웅', color: '#c084fc', bg: 'rgba(192,132,252,.18)', border: '#9333ea', mult: 1.75, stars: '★★★' },
      legendary: { id: 'legendary', label: '전설', color: '#fbbf24', bg: 'rgba(251,191,36,.20)', border: '#d97706', mult: 2.25, stars: '★★★★' },
      mythic: { id: 'mythic', label: '융합 신화', color: '#f472b6', bg: 'rgba(244,114,182,.22)', border: '#db2777', mult: 2.6, stars: '✦✦✦✦✦' }
    },
    rollRarity: () => ({ id: 'common', label: '일반', color: '#94a3b8', bg: 'rgba(148,163,184,.16)', border: '#475569', mult: 1.0, stars: '★' }),
    iconHtml: () => '',
    rarityBadgeHtml: (r, ex) => `<span class="badge">${r.label || r}${ex ? ' · ' + ex : ''}</span>`
  };
  const TDB = window.SGR_TRAITS;

  let glRenderer = null;
  try { if (window.SGR3D_HQ && glCanvas) glRenderer = new window.SGR3D_HQ.GameRenderer(glCanvas, W, H); } catch (e) { console.warn('WebGL fallback:', e); }

  const defaultPenalties = { swarm: 0, hp: 0, dmg: 0, spd: 0, boss: 0, noheal: 0, scarce: 0, dash: 0 };
  const defaultSave = {
    samples: 0, hp: 0, dmg: 0, aspd: 0, scrap: 0, repair: 0,
    trait: 'vanguard', unlocked: ['S1_easy'], cleared: [],
    selStage: 0, selDiff: 'easy', speed: 1, devAll: false,
    dailyLast: '', dailyStreak: 0, callsign: 'COMMANDER-01',
    penalties: Object.assign({}, defaultPenalties), rankings: []
  };
  const saved = Object.assign({}, defaultSave, JSON.parse(localStorage.getItem('sgr_meta_v14') || '{}'));
  saved.penalties = Object.assign({}, defaultPenalties, saved.penalties || {});
  if (!Array.isArray(saved.rankings)) saved.rankings = [];
  function saveMeta() { localStorage.setItem('sgr_meta_v14', JSON.stringify(saved)); }

  // 1-Hour Stage 1 Easy -> 7+ Days Stage 10 Hard Exponential Progression Curve
  const STAGE_POWER = [1.0, 1.45, 2.10, 3.05, 4.40, 6.40, 9.20, 13.2, 18.8, 26.5];
  const DIFFS = {
    easy:   { id: 'easy',   name: '쉬움',   hpM: 1.00, dmgM: 1.00, spM: 1.00, rwM: 1.00, rankAdd: 0 },
    normal: { id: 'normal', name: '보통',   hpM: 1.85, dmgM: 1.55, spM: 1.25, rwM: 1.85, rankAdd: 10 },
    hard:   { id: 'hard',   name: '어려움', hpM: 3.60, dmgM: 2.45, spM: 1.55, rwM: 3.40, rankAdd: 24 }
  };

  const META_DEFS = [
    { k: 'hp',     icon: 'fortress',  rarity: 'common',    name: '보강 장갑 용접',    max: 30, base: 12, step: 8,  unit: 'Rank당 +8% HP (최대 +240%)' },
    { k: 'dmg',    icon: 'vanguard',  rarity: 'legendary', name: '화력 증폭 코어',    max: 30, base: 14, step: 9,  unit: 'Rank당 모든 화력 +9% (최대 +270%)' },
    { k: 'aspd',   icon: 'overclock', rarity: 'rare',      name: '연산 오버클럭',     max: 30, base: 12, step: 8,  unit: 'Rank당 공속 +5% (최대 +150%)' },
    { k: 'scrap',  icon: 'scavenger', rarity: 'rare',      name: '자력 고철 회수기',  max: 20, base: 12, step: 7,  unit: 'Rank당 초기고철 +8 · 자석 +14px' },
    { k: 'repair', icon: 'heal',      rarity: 'epic',      name: '야전 수리·장갑막',  max: 20, base: 14, step: 8,  unit: 'Rank당 수리 +12% · 피해 경감 +1%' }
  ];

  const PENALTIES = [
    { k: 'swarm',  name: '적 개체수 폭증',     max: 5, heat: 1, unit: '단계당 스폰 +25%' },
    { k: 'hp',     name: '적 장갑 초강화',     max: 5, heat: 1, unit: '단계당 적·보스 HP +35%' },
    { k: 'dmg',    name: '적 화력 과부하',     max: 5, heat: 1, unit: '단계당 적 공격력 +25%' },
    { k: 'spd',    name: '적 기동·탄속 가속',  max: 5, heat: 1, unit: '단계당 적 이속·탄속 +15%' },
    { k: 'boss',   name: '보스 기믹·실드 폭주', max: 5, heat: 2, unit: '단계당 기믹 가속 +20% · 실드 강화' },
    { k: 'noheal', name: '수리 효율 저하',     max: 5, heat: 1, unit: '단계당 모든 회복량 -16%' },
    { k: 'scarce', name: '보급 차단',          max: 5, heat: 1, unit: '단계당 고철·경험치 -12%' },
    { k: 'dash',   name: '추진기 과열',        max: 5, heat: 1, unit: '단계당 부스터 쿨타임 +20%' }
  ];

  const SEED_RANKINGS = [
    { callsign: 'IRON-VALKYRIE', chassis: '듀란달 블레이드', heat: 32, score: 86400, tier: 'SSS', cleared: true, date: '2026-12-10', penSummary: '개체수5·HP5·화력4·보스4' },
    { callsign: 'AEGIS-ZERO',    chassis: '이지스 커맨더',   heat: 24, score: 56200, tier: 'SS',  cleared: true, date: '2026-12-11', penSummary: '개체수4·HP4·보스3·수리3' },
    { callsign: 'SIEGE-REX',     chassis: '타이탄 시즈',     heat: 18, score: 36800, tier: 'S',   cleared: true, date: '2026-12-12', penSummary: '개체수3·HP3·화력3·보스2' },
    { callsign: 'RAPTOR-99',     chassis: '벌컨 랩터',       heat: 12, score: 21500, tier: 'A',   cleared: true, date: '2026-12-12', penSummary: '개체수3·HP2·기동2' },
    { callsign: 'ROOKIE-MK1',    chassis: 'MK-I 스탠다드',   heat: 6,  score: 12400, tier: 'B',   cleared: true, date: '2026-12-13', penSummary: '개체수2·HP2·화력2' }
  ];

  function metaCost(m, rank) { return Math.round(m.base + rank * m.step + rank * rank * 1.15); }
  function totalMetaRank() { return META_DEFS.reduce((acc, m) => acc + (saved[m.k] || 0), 0); }
  function recommendedRank(sIdx, diffId) { return Math.round(4 + sIdx * 7.2 + (DIFFS[diffId]?.rankAdd || 0)); }
  function isEndgameUnlocked() { return saved.devAll || saved.cleared.includes('S10_hard'); }
  function todayKey() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  function dailyRewardAmount() { return Math.min(180, 30 + (saved.dailyStreak || 0) * 25); }
  function getPenaltyStats(penObj = {}) {
    const p = Object.assign({}, defaultPenalties, penObj);
    const heat = PENALTIES.reduce((s, d) => s + (p[d.k] || 0) * d.heat, 0);
    const summary = PENALTIES.filter(d => (p[d.k] || 0) > 0).map(d => `${d.name.split(' ')[0]}${p[d.k]}`).join('·') || '기본';
    return {
      raw: p, heat, summary,
      spawnMult: 1 + p.swarm * 0.25,
      hpMult: 1 + p.hp * 0.35,
      dmgMult: 1 + p.dmg * 0.25,
      spdMult: 1 + p.spd * 0.15,
      bossCdMult: 1 / (1 + p.boss * 0.20),
      bossShieldAdd: p.boss * 0.05,
      healMult: Math.max(0.20, 1 - p.noheal * 0.16),
      resMult: Math.max(0.40, 1 - p.scarce * 0.12),
      dashCdMult: 1 + p.dash * 0.20
    };
  }
  function calcScoreAndTier(runG, cleared) {
    const heat = runG.pen ? runG.pen.heat : 0;
    const heatMult = 1 + heat * 0.18 + heat * heat * 0.012;
    const survBase = cleared ? 10000 : Math.round((runG.elapsed / TOTAL_RUN_SEC) * 6000);
    const hpPct = Math.round((runG.hp / Math.max(1, runG.maxHp)) * 100);
    const raw = survBase + (runG.kills || 0) * 12 + hpPct * 25 + (runG.fusions ? runG.fusions.size : 0) * 1500;
    const score = Math.round(raw * heatMult * (cleared ? 1.5 : 0.75));
    const tier = score >= 80000 ? 'SSS' : score >= 50000 ? 'SS' : score >= 30000 ? 'S' : score >= 18000 ? 'A' : score >= 10000 ? 'B' : 'C';
    return { score, tier, heat };
  }
  function recordRanking(runG, cleared) {
    const { score, tier, heat } = calcScoreAndTier(runG, cleared);
    const entry = {
      callsign: (saved.callsign || 'COMMANDER-01').slice(0, 16),
      chassis: runG.ch.name, heat, score, tier, cleared,
      date: todayKey(), penSummary: runG.pen ? runG.pen.summary : '기본', isMe: true
    };
    saved.rankings.push(entry);
    saved.rankings.sort((a, b) => b.score - a.score);
    saved.rankings = saved.rankings.slice(0, 20);
    saveMeta();
    return entry;
  }

  const HANGAR_CORES = [
    { id: 'fortress', rarity: 'common', icon: 'fortress', name: '방벽 장갑 코어', desc: '최대 HP +24 · 피격 피해 8% 경감' },
    { id: 'vanguard', rarity: 'rare', icon: 'vanguard', name: '선제 화력 코어', desc: '모든 무장 공격력 +14%' },
    { id: 'overboost', rarity: 'rare', icon: 'overboost', name: '과충전 부스터 코어', desc: '부스터 쿨타임 -20% · 이동속도 +10' },
    { id: 'scavenger', rarity: 'rare', icon: 'scavenger', name: '스캐빈저 회수 코어', desc: '시작 고철 +18 · 자석 반경 +50' },
    { id: 'overclock', rarity: 'epic', icon: 'overclock', name: 'T.A.C.-0 오버클럭', desc: '연사속도 +12% · 이동속도 +14' },
    { id: 'singularity', rarity: 'legendary', icon: 'singularity', name: '특이점 동력 코어', desc: '공격력 +12% · 최대 HP +20 · 치명타 15%' }
  ];

  const CHASSIS = [
    { id: 'mk1', name: 'MK-I 스탠다드', mode: 'cannon', livery: '올리브 드랩 군용 도색', hp: 145, spd: 205, dashCd: 3.0, aoe: 1.0, reroll: 1, startR: 'BLAST', startTrait: 'BL_01', desc: '360° 자동 주포 · 무료 리롤 +1 · 시작 특성: 폭발 범위' },
    { id: 'titan', name: '타이탄 시즈', mode: 'siege', livery: '포레스트 위장 · 경계줄', hp: 205, spd: 170, dashCd: 3.5, aoe: 1.35, reroll: 0, startR: 'BLAST', startTrait: 'BL_07', desc: '2연장 광역 시즈포 · 폭발 1.35배 · 시작 특성: 분열 자탄' },
    { id: 'vulcan', name: '벌컨 랩터', mode: 'gatling', livery: '사막 탄 위장 도색', hp: 118, spd: 250, dashCd: 2.1, aoe: 1.0, reroll: 0, startR: 'MG', startTrait: 'MG_09', desc: '쿼드 개틀링 고속 연사 · 시작 특성: 멀티 배럴' },
    { id: 'durandal', name: '듀란달 블레이드', mode: 'blade', livery: '전술 네이비 · 올리브', hp: 168, spd: 222, dashCd: 2.4, aoe: 1.15, reroll: 0, startR: 'MELEE', startTrait: 'ML_01', desc: '360° 플라즈마 포신대검 · 시작 특성: 긴 칼날' },
    { id: 'aegis', name: '이지스 커맨더', mode: 'command', livery: '지휘 올리브 · 카키', hp: 138, spd: 196, dashCd: 2.9, aoe: 1.1, reroll: 0, startR: 'SUMMON', startTrait: 'SM_01', desc: '시작 드론 2기 + 전술 폭격 · 시작 특성: 드론 추가' }
  ];

  const RELICS = [
    { id: 'rel_armor', rarity: 'epic', icon: 'fortress', name: '반응 장갑 블록 (유물)', desc: '최대 HP +45 및 즉시 회복' },
    { id: 'rel_over', rarity: 'legendary', icon: 'crit', name: '고출력 급탄기 (유물)', desc: '모든 무장 피해량 +20% · 치명타 +6%' },
    { id: 'rel_mag', rarity: 'epic', icon: 'scavenger', name: '초전도 회수 코일 (유물)', desc: '코어·고철 자석 반경 +75px' }
  ];

  // 10 Stages with Biome Palettes & Stage-Themed 3D Environment Objects!
  const STAGES = [
    { s: 1, alien: false, gim: 'wreck', gName: '전차 잔해 엄폐물', title: '잿더미의 기동', elite: '강철 지휘전차 볼트', boss: '스캐빈저 렉스', bg: '#21251f', patch: '#2c3128', road: '#3a3e34', grid: 'rgba(180,190,150,0.06)', env: ['ruin', 'rock', 'bunker', 'czech'] },
    { s: 2, alien: false, gim: 'drum', gName: '연쇄 유폭 드럼통', title: '약탈자의 보급창', elite: '화염 중장갑 가드', boss: '인페르노 볼크', bg: '#27231c', patch: '#342e24', road: '#443c2f', grid: 'rgba(210,185,130,0.06)', env: ['silo', 'crate', 'ruin', 'rock'] },
    { s: 3, alien: false, gim: 'train', gName: '고속 군수열차 선로', title: '강철 궤도 차단작전', elite: '장갑 선로 파수꾼', boss: '열차포 베히모스', bg: '#1e2422', patch: '#29322f', road: '#394240', grid: 'rgba(155,180,170,0.06)', env: ['bunker', 'czech', 'crate', 'ruin'] },
    { s: 4, alien: false, gim: 'mine', gName: '매설 대전차 지뢰밭', title: '지그프리트 철벽', elite: '요새화 포격 지휘기', boss: '다포탑 카이저 벨트', bg: '#222320', patch: '#2d2f2a', road: '#3f4039', grid: 'rgba(170,175,160,0.06)', env: ['bunker', 'czech', 'ruin', 'rock'] },
    { s: 5, alien: false, gim: 'lava', gName: '고열 쇳물 배수로', title: '검은 용광로 수도', elite: '용광로 수호 기병', boss: '발키리 오토마타', bg: '#211818', patch: '#2f1f1d', road: '#422c29', grid: 'rgba(240,120,80,0.07)', env: ['foundry', 'silo', 'ruin', 'rock'] },
    { s: 6, alien: true, gim: 'emp', gName: '시드 코어 전자기 기둥', title: '심연의 태엽', elite: '그래비톤 선봉 센티넬', boss: '아이젠하르트 네메시스', bg: '#141526', patch: '#1e1f38', road: '#2a2c4f', grid: 'rgba(120,160,255,0.07)', env: ['monolith', 'conduit', 'ruin', 'rock'] },
    { s: 7, alien: true, gim: 'crystal', gName: '외계 프리즘 수정', title: '결정화된 대지', elite: '프리즘 중력 센티넬', boss: '테라-리퍼 Mk.I', bg: '#181128', patch: '#24183b', road: '#332252', grid: 'rgba(192,132,252,0.08)', env: ['spire', 'monolith', 'rock', 'conduit'] },
    { s: 8, alien: true, gim: 'grav', gName: '성층권 반중력 벨트', title: '성층권 수확탑', elite: '그래비톤 센티넬 프라임', boss: '그래비톤 오버로드', bg: '#101b2a', patch: '#17273c', road: '#223a54', grid: 'rgba(56,189,248,0.08)', env: ['conduit', 'monolith', 'spire', 'silo'] },
    { s: 9, alien: true, gim: 'vent', gName: '진공 방열 해치', title: '강철 성운의 갑판', elite: '성운 궤도 센티넬', boss: '이지스 프리즘', bg: '#141224', patch: '#1f1b36', road: '#2d274d', grid: 'rgba(168,85,247,0.08)', env: ['conduit', 'monolith', 'spire', 'bunker'] },
    { s: 10, alien: true, gim: 'lens', gName: '특이점 중력 렌즈', title: '특이점 분쇄', elite: '차원 관문 센티넬', boss: '아르콘 프라임', bg: '#120d22', patch: '#1e1538', road: '#301d54', grid: 'rgba(232,121,249,0.09)', env: ['monolith', 'spire', 'conduit'] }
  ];

  const SUBWAVES = 10, WAVE_DUR = 120, TOTAL_RUN_SEC = SUBWAVES * WAVE_DUR;
  const BOSS_TIMES = { mid1: 300, elite: 600, mid2: 900, final: 1200 };

  function syncSpeedBtn() {
    spdBtn.textContent = saved.speed === 2 ? '⏩ 2.0x (10분)' : '⏩ 1.0x (20분)';
    spdBtn.classList.toggle('fast', saved.speed === 2);
  }
  function toggleSpeed() {
    saved.speed = saved.speed === 1 ? 2 : 1;
    saveMeta(); syncSpeedBtn();
    showToast(saved.speed === 2 ? '⏩ 2.0x 고속 전투 활성화 (약 10분 완주)' : '▶ 1.0x 표준 전투 속도 (약 20분 완주)', 2.0);
  }
  spdBtn.onclick = toggleSpeed;
  syncSpeedBtn();

  jumpBtn.onclick = () => {
    if (!G || state !== 'play') return;
    const targets = [
      { t: 298, wave: 3, key: 'mid1', label: '05:00 중간 보스 I' },
      { t: 598, wave: 5, key: 'elite', label: '10:00 엘리트 보스 (특수 기믹)' },
      { t: 898, wave: 8, key: 'mid2', label: '15:00 중간 보스 II' },
      { t: 1198, wave: 10, key: 'final', label: '20:00 최종 보스 (특수 기믹)' }
    ];
    const next = targets.find(x => !G.bossFlags[x.key]);
    if (!next) { showToast('모든 보스 타임라인을 이미 소환했습니다!', 2.0); return; }
    G.wave = next.wave; G.elapsed = next.t; G.timeLeft = Math.max(2, next.wave * WAVE_DUR - next.t);
    showToast(`⏭ [테스트 점프] ${next.label} 직전으로 이동!`, 2.2);
  };

  bagBtn.onclick = () => {
    if (!G) return;
    if (state === 'play') openTraitBag();
    else if (state === 'bag') { overlay.classList.add('hidden'); state = 'play'; }
  };

  const keys = {};
  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'Tab' || e.code === 'KeyF') { e.preventDefault(); toggleSpeed(); }
    if (e.code === 'KeyI' && G) {
      if (state === 'play') openTraitBag();
      else if (state === 'bag') { overlay.classList.add('hidden'); state = 'play'; }
    }
    if (state === 'levelup' && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
      const c = panel.querySelectorAll('.card')[+e.code.replace('Digit', '') - 1];
      if (c) c.click();
    }
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });

  let state = 'menu', toastTimer = 0, podY = 0, G = null, animTime = 0;
  function showToast(msg, dur = 3.2) { toastEl.textContent = msg; toastEl.style.display = 'block'; toastTimer = dur; }
  function isUnlocked(sNum, diff) { return saved.devAll || saved.unlocked.includes(`S${sNum}_${diff}`); }
  function isCleared(sNum, diff) { return saved.cleared.includes(`S${sNum}_${diff}`); }

  function unlockOnClear(sNum, diff) {
    const key = `S${sNum}_${diff}`;
    if (!saved.cleared.includes(key)) saved.cleared.push(key);
    const newly = [];
    const addU = (k, label) => { if (!saved.unlocked.includes(k)) { saved.unlocked.push(k); newly.push(label); } };
    if (diff === 'easy') {
      addU(`S${sNum}_normal`, `Stage ${sNum} [보통]`);
      if (sNum < 10) addU(`S${sNum + 1}_easy`, `Stage ${sNum + 1} [쉬움]`);
    } else if (diff === 'normal') {
      addU(`S${sNum}_hard`, `Stage ${sNum} [어려움]`);
    }
    saveMeta();
    return newly;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function generateTerrainAndEnv(stageIdx) {
    const st = STAGES[stageIdx];
    const rng = mulberry32(2026 + stageIdx * 131);
    const patches = [], craters = [], envObjs = [];

    for (let i = 0; i < 120; i++) {
      patches.push({
        x: 160 + rng() * (WORLD_W - 320),
        y: 160 + rng() * (WORLD_H - 320),
        rx: 90 + rng() * 190,
        ry: 65 + rng() * 150,
        rot: rng() * Math.PI
      });
    }
    for (let i = 0; i < 110; i++) {
      craters.push({
        x: 140 + rng() * (WORLD_W - 280),
        y: 140 + rng() * (WORLD_H - 280),
        r: 18 + rng() * 44
      });
    }

    // 115 Modeled 3D Stage-Themed Environment Landmarks across 7200×5400!
    const envTypes = st.env || ['rock', 'ruin', 'bunker'];
    const cx = WORLD_W / 2, cy = WORLD_H / 2;
    let idSeq = 1;
    for (let i = 0; i < 115; i++) {
      const ex = 220 + rng() * (WORLD_W - 440);
      const ey = 220 + rng() * (WORLD_H - 440);
      // Keep spawn center and central railway/roadway clear
      if (Math.hypot(ex - cx, ey - cy) < 230) continue;
      if (Math.abs(ey - cy) < 115 || Math.abs(ex - cx) < 95) continue;
      if (envObjs.some(o => Math.hypot(o.x - ex, o.y - ey) < 165)) continue;
      const type = envTypes[Math.floor(rng() * envTypes.length)];
      const scale = type === 'ruin' || type === 'bunker' ? (13 + rng() * 4) : (11 + rng() * 5);
      const colR = type === 'ruin' || type === 'bunker' ? scale * 2.5 : (type === 'silo' || type === 'foundry' ? scale * 2.1 : scale * 1.85);
      envObjs.push({ id: `env_${stageIdx}_${idSeq++}`, type, x: ex, y: ey, r: colR, scale, rot: rng() * Math.PI * 2 });
    }
    return { patches, craters, envObjs };
  }

  function lvPipsHtml(curLv, showNext = false) {
    let html = '<div class="lvpips">';
    for (let i = 1; i <= 5; i++) {
      const cls = i <= curLv ? (curLv >= 5 ? 'max' : 'on') : (showNext && i === curLv + 1 ? 'next' : '');
      html += `<span class="lvpip ${cls}"></span>`;
    }
    return html + '</div>';
  }

  function showMenu() {
    state = 'menu'; overlay.classList.remove('hidden'); bossBar.style.display = 'none';
    if (glRenderer) glRenderer.clear();
    jumpBtn.style.display = saved.devAll ? 'inline-block' : 'none';
    if (!isUnlocked(saved.selStage + 1, saved.selDiff)) { saved.selStage = 0; saved.selDiff = 'easy'; }
    if (!HANGAR_CORES.some(t => t.id === saved.trait)) saved.trait = 'vanguard';
    const curSt = STAGES[saved.selStage];

    const myRank = totalMetaRank(), recR = recommendedRank(saved.selStage, saved.selDiff);
    const canDaily = saved.dailyLast !== todayKey();
    const endgameReady = isEndgameUnlocked();

    panel.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
        <h1>STEEL GEAR ROGUE v1.9 — 장기 성장 밸런스 · 엔드게임 패널티 랭킹전</h1>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="daily" id="dailyBtn" ${canDaily ? '' : 'style="opacity:.55"'}>🎁 일일 보급 ${canDaily ? '(+' + dailyRewardAmount() + ' 샘플)' : '(수령완료 · ' + saved.dailyStreak + '일차)'}</button>
          <button class="challenge" id="chalBtn">${endgameReady ? '🔥 극한 패널티 챌린지' : '🔒 패널티 챌린지 (S10 어려움 클리어)'}</button>
          <button class="sec" id="rankBtn">🏆 랭킹보드</button>
          <a class="btnlink" href="./codex.html" target="_blank">📖 특성 도감</a>
          <a class="btnlink sec" href="./3d_viewer/viewer_3d_sgr00.html" target="_blank">🧊 아군 3D</a>
          <a class="btnlink sec" href="./3d_viewer/viewer_3d_enemies_and_bosses.html" target="_blank">👾 보스 3D</a>
          <a class="btnlink sec" href="./3d_viewer/viewer_3d_munitions_and_drones.html" target="_blank">🚀 탄약·드론 3D</a>
          <button class="sec" id="devBtn">${saved.devAll ? '🔓 테스트 전체해금 ON' : '🔒 정규 해금 모드'}</button>
        </div>
      </div>
      <p class="sub"><b>성장 밸런스</b>: Stage 1 쉬움(약 1시간·권장 Rank 4+) → Stage 10 어려움(7일+ 장기 육성·권장 Rank 90+) · 모든 난이도 정복 시 <b>패널티 조합 랭킹전</b> 해금</p>
      <h2>🗺 1. 작전 스테이지 &amp; 난이도 선택 (선택: <span style="color:#7dd3fc">Stage ${curSt.s} ${curSt.title} [${DIFFS[saved.selDiff].name}]</span> · <span style="color:${myRank >= recR ? '#34d399' : '#fbbf24'}">내 보강 Rank ${myRank} / 권장 Rank ${recR}+</span>)</h2>
      <div class="sgrid">${STAGES.map((st, idx) => `<div class="scard"><h4>S${st.s}. ${st.title} <span style="font-size:10.5px;color:#94a3b8">(×${STAGE_POWER[idx]})</span></h4><div class="dbtns">${['easy', 'normal', 'hard'].map(d => {
        const unl = isUnlocked(st.s, d), clr = isCleared(st.s, d), sel = saved.selStage === idx && saved.selDiff === d;
        return `<button class="dbtn ${sel ? 'sel' : ''} ${clr ? 'cleared' : ''} ${!unl ? 'locked' : ''}" data-s="${idx}" data-d="${d}">${DIFFS[d].name}${clr ? '✓' : ''}</button>`;
      }).join('')}</div></div>`).join('')}</div>

      <h2>🔧 2. 지하 격납고 영구 보강 (보유 샘플: <span style="color:#38bdf8">${saved.samples}</span> · 누적 보강 Rank: <span style="color:#fde047">${myRank}/130</span>)</h2>
      <div class="grid">${META_DEFS.map(m => {
        const lv = saved[m.k] || 0, cost = metaCost(m, lv);
        return `<div class="card r-${m.rarity}" data-meta="${m.k}">
          <div class="card-head">${UI.iconHtml(m.icon, 34)}<div class="card-head-text">${UI.rarityBadgeHtml(m.rarity, `Rank ${lv}/${m.max}`)}<h3>${m.name}</h3></div></div>
          <p>${m.unit} · <b style="color:${saved.samples >= cost ? '#34d399' : '#fbbf24'}">${lv >= m.max ? 'MAX 도달' : '샘플 ' + cost}</b></p>
        </div>`;
      }).join('')}</div>

      <h2>⭐ 3. 출격 초기 동력 코어</h2>
      <div class="trait-grid">${HANGAR_CORES.map(t => `<button class="trait-card r-${t.rarity} ${saved.trait === t.id ? 'active' : ''}" data-tr="${t.id}">
        ${UI.iconHtml(t.icon, 36)}
        <div class="t-info">${UI.rarityBadgeHtml(t.rarity)}<div class="t-title">${t.name}</div><div class="t-desc">${t.desc}</div></div>
      </button>`).join('')}</div>

      <h2>🛡 4. 군용 도색 3D 출격 차체 선택 (클릭 시 Stage ${curSt.s} [${DIFFS[saved.selDiff].name}] 즉시 출격!)</h2>
      <div class="grid">${CHASSIS.map((c, i) => `<div class="card r-rare" data-ch="${i}">
        <div class="card-head">${UI.iconHtml(c.mode, 38)}<div class="card-head-text"><span class="badge">${c.livery}</span><h3>${c.name}</h3></div></div>
        <p>${c.desc}</p>
      </div>`).join('')}</div>`;

    document.getElementById('dailyBtn').onclick = () => {
      if (!canDaily) { showToast('오늘 일일 작전 보급을 이미 수령했습니다. 내일 다시 수령하세요!', 2.5); return; }
      const rw = dailyRewardAmount();
      saved.samples += rw; saved.dailyLast = todayKey(); saved.dailyStreak = (saved.dailyStreak || 0) + 1;
      saveMeta(); showToast(`🎁 ${saved.dailyStreak}일차 일일 작전 보급 수령! 샘플 +${rw}`, 3.2); showMenu();
    };
    document.getElementById('chalBtn').onclick = () => {
      if (!endgameReady) { showToast('🔒 Stage 10 [어려움] 클리어 후 엔드게임 패널티 챌린지가 해금됩니다! (테스트 전체해금 ON 시 미리 체험 가능)', 3.8); return; }
      openPenaltyChallenge();
    };
    document.getElementById('rankBtn').onclick = openRankingBoard;
    document.getElementById('devBtn').onclick = () => { saved.devAll = !saved.devAll; saveMeta(); showMenu(); };
    panel.querySelectorAll('.dbtn').forEach(b => b.onclick = () => {
      const sIdx = +b.dataset.s, d = b.dataset.d;
      if (!isUnlocked(sIdx + 1, d)) return;
      saved.selStage = sIdx; saved.selDiff = d; saveMeta(); showMenu();
    });
    panel.querySelectorAll('[data-meta]').forEach(el => el.onclick = () => {
      const def = META_DEFS.find(d => d.k === el.dataset.meta);
      const lv = saved[def.k] || 0, cost = metaCost(def, lv);
      if (lv < def.max && saved.samples >= cost) { saved.samples -= cost; saved[def.k] = lv + 1; saveMeta(); showMenu(); }
    });
    panel.querySelectorAll('[data-tr]').forEach(el => el.onclick = () => { saved.trait = el.dataset.tr; saveMeta(); showMenu(); });
    panel.querySelectorAll('[data-ch]').forEach(el => el.onclick = () => startRun(CHASSIS[+el.dataset.ch], saved.selStage, DIFFS[saved.selDiff]));
  }

  function openPenaltyChallenge() {
    state = 'challenge'; overlay.classList.remove('hidden'); bossBar.style.display = 'none';
    const ps = getPenaltyStats(saved.penalties);
    const heatMult = 1 + ps.heat * 0.18 + ps.heat * ps.heat * 0.012;
    panel.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
        <h1>🔥 엔드게임 극한 패널티 챌린지 (Stage 10 [어려움] · 랭킹전)</h1>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="sec" id="penRankBtn">🏆 랭킹보드</button>
          <button class="sec" id="penResetBtn">↺ 패널티 초기화</button>
          <button id="penBackBtn">← 지하 격납고</button>
        </div>
      </div>
      <p class="sub">원하는 패널티를 중첩해 Stage 10 [어려움]에 도전하세요. 패널티 열기(Heat)가 높을수록 최종 랭킹 점수 배율이 기하급수적으로 상승합니다!</p>
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;background:#0f172a;border:1px solid #4c1d95;border-radius:10px;padding:10px 12px;margin-bottom:10px">
        <span style="font-size:13px;font-weight:700;color:#f472b6">🔥 총 패널티 열기: ${ps.heat} / 45</span>
        <span style="font-size:13px;font-weight:700;color:#fde047">⭐ 점수 배율: ×${heatMult.toFixed(2)}</span>
        <span style="font-size:11.5px;color:#cbd5e1">스폰 ×${ps.spawnMult.toFixed(2)} · 적 HP ×${ps.hpMult.toFixed(2)} · 적 화력 ×${ps.dmgMult.toFixed(2)} · 이속 ×${ps.spdMult.toFixed(2)} · 회복 ${Math.round(ps.healMult * 100)}% · 보급 ${Math.round(ps.resMult * 100)}%</span>
        <div style="margin-left:auto;display:flex;gap:6px;align-items:center">
          <span style="font-size:11.5px;color:#94a3b8">지휘관명:</span>
          <input id="csInput" value="${saved.callsign}" maxlength="16" style="background:#020617;color:#e2e8f0;border:1px solid #334155;border-radius:6px;padding:4px 8px;font-size:12px;width:130px">
        </div>
      </div>
      <h2>⚠ 1. 전투 패널티 조합 (각 최대 5단계)</h2>
      <div class="pen-grid">${PENALTIES.map(p => {
        const lv = saved.penalties[p.k] || 0;
        return `<div class="pen-card ${lv > 0 ? 'on' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h4>${p.name}</h4>
            <span class="badge" style="background:#3b0764;color:#f472b6">열기 +${lv * p.heat}</span>
          </div>
          <p>${p.unit}</p>
          <div class="pen-ctrl">
            <button class="sec" data-pdec="${p.k}">−</button>
            <span style="font-size:12.5px;font-weight:800;color:${lv > 0 ? '#fde047' : '#64748b'}">Lv.${lv} / ${p.max}</span>
            <button class="sec" data-pinc="${p.k}">+</button>
          </div>
        </div>`;
      }).join('')}</div>
      <h2>🛡 2. 챌린지 출격 차체 선택 (클릭 시 Stage 10 [어려움] + 열기 ${ps.heat} 즉시 출격!)</h2>
      <div class="grid">${CHASSIS.map((c, i) => `<div class="card r-legendary" data-cch="${i}">
        <div class="card-head">${UI.iconHtml(c.mode, 36)}<div class="card-head-text"><span class="badge">열기 ${ps.heat} · ×${heatMult.toFixed(2)}</span><h3>${c.name}</h3></div></div>
        <p>${c.desc}</p>
      </div>`).join('')}</div>`;

    const csEl = document.getElementById('csInput');
    csEl.onchange = () => { saved.callsign = (csEl.value.trim() || 'COMMANDER-01').slice(0, 16); saveMeta(); };
    document.getElementById('penBackBtn').onclick = showMenu;
    document.getElementById('penRankBtn').onclick = openRankingBoard;
    document.getElementById('penResetBtn').onclick = () => { saved.penalties = Object.assign({}, defaultPenalties); saveMeta(); openPenaltyChallenge(); };
    panel.querySelectorAll('[data-pdec]').forEach(b => b.onclick = () => {
      const k = b.dataset.pdec; saved.penalties[k] = Math.max(0, (saved.penalties[k] || 0) - 1); saveMeta(); openPenaltyChallenge();
    });
    panel.querySelectorAll('[data-pinc]').forEach(b => b.onclick = () => {
      const k = b.dataset.pinc, def = PENALTIES.find(x => x.k === k);
      saved.penalties[k] = Math.min(def.max, (saved.penalties[k] || 0) + 1); saveMeta(); openPenaltyChallenge();
    });
    panel.querySelectorAll('[data-cch]').forEach(el => el.onclick = () => {
      saved.callsign = (csEl.value.trim() || 'COMMANDER-01').slice(0, 16); saveMeta();
      startRun(CHASSIS[+el.dataset.cch], 9, DIFFS.hard, true);
    });
  }

  function openRankingBoard() {
    state = 'ranking'; overlay.classList.remove('hidden'); bossBar.style.display = 'none';
    const allRows = [...SEED_RANKINGS, ...(saved.rankings || [])].sort((a, b) => b.score - a.score).slice(0, 25);
    const endgameReady = isEndgameUnlocked();
    panel.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
        <h1>🏆 엔드게임 패널티 챌린지 랭킹보드 (명예의 전당)</h1>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${endgameReady ? '<button class="challenge" id="rkChalBtn">🔥 패널티 챌린지 출격</button>' : ''}
          <button id="rkBackBtn">← 지하 격납고</button>
        </div>
      </div>
      <p class="sub">Stage 10 [어려움] 클리어 후 해금되는 극한 패널티 챌린지 점수 기록입니다. 패널티 열기·처치 수·잔여 HP·신화 융합 각성 수로 티어(SSS~C)가 결정됩니다.</p>
      <table class="rank-table">
        <thead><tr><th>순위</th><th>티어</th><th>지휘관</th><th>차체</th><th>열기</th><th>적용 패널티</th><th>결과</th><th>점수</th><th>날짜</th></tr></thead>
        <tbody>${allRows.map((r, idx) => `<tr class="${r.isMe ? 'me' : ''}">
          <td><b>#${idx + 1}</b></td>
          <td><span class="tier-pill t-${r.tier}">${r.tier}</span></td>
          <td>${r.callsign}${r.isMe ? ' <span style="color:#38bdf8;font-size:10px">(ME)</span>' : ''}</td>
          <td>${r.chassis}</td>
          <td style="color:#f472b6;font-weight:700">🔥 ${r.heat}</td>
          <td style="font-size:11px;color:#cbd5e1">${r.penSummary}</td>
          <td style="color:${r.cleared ? '#34d399' : '#fbbf24'}">${r.cleared ? '완주' : '생존기록'}</td>
          <td style="color:#fde047;font-weight:800">${r.score.toLocaleString()}</td>
          <td style="font-size:11px;color:#94a3b8">${r.date}</td>
        </tr>`).join('')}</tbody>
      </table>`;
    document.getElementById('rkBackBtn').onclick = showMenu;
    const cb = document.getElementById('rkChalBtn'); if (cb) cb.onclick = openPenaltyChallenge;
  }

  function recomputeBuild() {
    const prevMaxHp = G.maxHp;
    G.build = TDB.computeBuildStats(G.traitLvs, G.fusions);
    const newlyFused = TDB.checkFusionUnlocks(G.traitLvs, G.fusions);
    if (newlyFused.length) {
      G.build = TDB.computeBuildStats(G.traitLvs, G.fusions);
      newlyFused.forEach(f => {
        G.fx.push({ t: 'ring', x: G.x, y: G.y, r: 280, life: 0.65, max: 0.65, col: '#f472b6' });
        G.fx.push({ t: 'ring', x: G.x, y: G.y, r: 200, life: 0.55, max: 0.55, col: '#fbbf24' });
        showToast(`✦ [신화 융합 특성 각성!!] ${f.name} — ${f.desc}`, 5.2);
      });
    }
    const baseHp = G.baseMaxHp + Math.round(G.build.maxHp);
    G.maxHp = baseHp;
    if (G.maxHp > prevMaxHp) G.hp = Math.min(G.maxHp, G.hp + (G.maxHp - prevMaxHp));
    G.maxDash = 1 + Math.floor(G.build.extraDash);
    if (G.dashCharges > G.maxDash) G.dashCharges = G.maxDash;
    const targetAllies = (G.ch.mode === 'command' ? 2 : 0) + Math.floor(G.build.extraDrones);
    while (G.allies.length < targetAllies) G.allies.push({ a: Math.random() * 6.28, cd: Math.random() * 0.5, x: G.x, y: G.y });
  }

  function startRun(ch, stageIdx, diff, isChallenge = false) {
    const tr = saved.trait;
    const bonusHp = (tr === 'fortress' ? 24 : 0) + (tr === 'singularity' ? 20 : 0);
    const initHp = Math.round(ch.hp * (1 + (saved.hp || 0) * 0.08)) + bonusHp;
    const startX = WORLD_W / 2, startY = WORLD_H / 2;
    const worldData = generateTerrainAndEnv(stageIdx);
    const traitLvs = {};
    if (ch.startTrait) traitLvs[ch.startTrait] = 1;
    const pen = isChallenge ? getPenaltyStats(saved.penalties) : getPenaltyStats({});

    G = {
      ch, stageIdx, diff, wave: 1, elapsed: 0, kills: 0,
      challenge: !!isChallenge, pen,
      baseMaxHp: initHp, hp: initHp, maxHp: initHp,
      baseSpd: ch.spd + (tr === 'overboost' ? 10 : 0) + (tr === 'overclock' ? 14 : 0),
      x: startX, y: startY, camX: startX - W / 2, camY: startY - H / 2,
      ang: 0, turAng: 0,
      baseDmgMult: 1 + (saved.dmg || 0) * 0.09 + (tr === 'vanguard' ? 0.14 : 0) + (tr === 'singularity' ? 0.12 : 0),
      baseDmgReduce: Math.min(0.45, (saved.repair || 0) * 0.01 + (tr === 'fortress' ? 0.08 : 0)),
      baseCrit: tr === 'singularity' ? 0.15 : 0.05,
      baseAspd: 1 + (saved.aspd || 0) * 0.05 + (tr === 'overclock' ? 0.12 : 0),
      baseMagRad: 100 + (saved.scrap || 0) * 14 + (tr === 'scavenger' ? 50 : 0),
      dashCharges: 1, maxDash: 1, dashTimer: 0, dashActive: 0,
      scrap: 20 + (saved.scrap || 0) * 8 + (tr === 'scavenger' ? 18 : 0), rerolls: ch.reroll,
      playerLv: 1, xp: 0, xpNeed: 22,
      traitLvs, fusions: new Set(), build: null,
      bullets: [], eBullets: [], enemies: [], orbs: [], fx: [], sparks: [], treads: [], mines: [], allies: [], props: [],
      telegraphs: [], beams: [], terrain: { patches: worldData.patches, craters: worldData.craters }, envObjs: worldData.envObjs,
      tCannon: 0, tMg: 0, tMelee: 0, tSupport: 0, tMine: 0, tHeal: 0, tTread: 0, tAura: 0, tKami: 0,
      haste: 0, blastShots: 0, mgCount: 0, bladeAng: 0, radarAng: 0,
      trainTimer: 14, trainWarn: 0, trainX: -280, ventOpen: 0, lensAng: 0,
      bossFlags: { mid1: false, elite: false, mid2: false, final: false },
      finalBossDead: false, timeLeft: WAVE_DUR, spawnAcc: 0
    };
    recomputeBuild();
    jumpBtn.style.display = saved.devAll ? 'inline-block' : 'none';
    startWave(1);
  }

  function setupGimmicks(st) {
    G.props = []; G.trainTimer = 14; G.trainWarn = 0; G.trainX = -320; G.ventOpen = 0;
    const g = st.gim;
    if (['wreck', 'drum', 'emp', 'crystal'].includes(g)) {
      for (let i = 0; i < 48; i++) {
        const near = i < 8;
        const px = near ? (G.x + (Math.random() - 0.5) * 900) : (200 + Math.random() * (WORLD_W - 400));
        const py = near ? (G.y + (Math.random() - 0.5) * 650) : (200 + Math.random() * (WORLD_H - 400));
        if (Math.hypot(px - G.x, py - G.y) < 120) continue;
        G.props.push({ t: g, x: Math.max(140, Math.min(WORLD_W - 140, px)), y: Math.max(140, Math.min(WORLD_H - 140, py)), r: g === 'drum' ? 17 : 24, hp: g === 'drum' ? 18 : 55, rot: Math.random() * Math.PI });
      }
    } else if (g === 'mine') {
      for (let i = 0; i < 64; i++) {
        const px = 180 + Math.random() * (WORLD_W - 360);
        const py = 180 + Math.random() * (WORLD_H - 360);
        if (Math.hypot(px - G.x, py - G.y) < 130) continue;
        G.props.push({ t: 'mine', x: px, y: py, r: 14, arm: 0 });
      }
    } else if (['lava', 'grav', 'vent'].includes(g)) {
      for (let gx = 0.2; gx <= 0.81; gx += 0.3) {
        for (let gy = 0.22; gy <= 0.8; gy += 0.28) {
          const px = WORLD_W * gx, py = WORLD_H * gy;
          if (Math.hypot(px - G.x, py - G.y) < 220) continue;
          G.props.push({ t: g, x: px, y: py, r: 92 });
        }
      }
    }
  }

  function startWave(wNum) {
    G.wave = wNum; G.timeLeft = WAVE_DUR;
    G.bullets = []; G.eBullets = []; G.enemies = []; G.orbs = []; G.fx = []; G.sparks = []; G.mines = []; G.telegraphs = []; G.beams = [];
    const st = STAGES[G.stageIdx];
    setupGimmicks(st); recomputeBuild();
    overlay.classList.add('hidden'); state = 'play';
    showToast(`STAGE ${st.s} [${G.diff.name}] — Wave ${wNum}/${SUBWAVES} (7200×5400 오픈필드 · 기믹: ${st.gName})`, 3.4);
  }

  function spawnSparks(x, y, col, count = 8, speed = 150) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.85);
      G.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.22 + Math.random() * 0.22, max: 0.44, col, sz: 1.8 + Math.random() * 2.2 });
    }
  }

  function spawnBoss(tier) {
    const st = STAGES[G.stageIdx], alien = st.alien;
    const stPow = STAGE_POWER[G.stageIdx] || 1;
    let name = '', model = 'nemesis', r = 24, scale = 9.5, baseHp = 680, spd = 58;
    if (tier === 'mid1') { name = alien ? '외계 정찰 지휘체 (5분 중간보스)' : '제국 중기갑 선봉대장 (5분 중간보스)'; model = alien ? 'sentinel' : 'nemesis'; r = 24; scale = alien ? 9.5 : 8.5; baseHp = 680; spd = 60 + G.stageIdx * 1.6; }
    else if (tier === 'mid2') { name = alien ? '외계 제노 선봉함 (15분 중간보스)' : '제국 친위 중전차 (15분 중간보스)'; model = alien ? 'sentinel' : 'nemesis'; r = 26; scale = alien ? 10.5 : 9.2; baseHp = 1250; spd = 64 + G.stageIdx * 1.9; }
    else if (tier === 'elite') { name = `[10분 엘리트] ${st.elite}`; model = alien ? 'sentinel' : 'nemesis'; r = 30; scale = alien ? 12.2 : 10.6; baseHp = 1480; spd = 54 + G.stageIdx * 1.6; }
    else if (tier === 'final') { name = `[20분 최종보스] ${st.boss}`; model = alien ? 'archon' : 'nemesis'; r = 36; scale = alien ? 13.5 : 12.2; baseHp = 2650; spd = 50 + G.stageIdx * 1.5; }

    const bx = Math.max(220, Math.min(WORLD_W - 220, G.x + (Math.random() - 0.5) * 160));
    const by = Math.max(220, Math.min(WORLD_H - 220, G.y - 260));
    const hp = Math.round(baseHp * stPow * G.diff.hpM * G.pen.hpMult);
    const bossId = `boss_${tier}_${Date.now()}`;
    const boss = {
      id: bossId, x: bx, y: by, r, hp, maxHp: hp, spd: spd * G.pen.spdMult, ang: Math.PI / 2, turAng: Math.PI / 2,
      boss: true, bossTier: tier, bossName: name, model, scale,
      shootCd: 1.3 * G.pen.bossCdMult, gimmickCd: 4.5 * G.pen.bossCdMult, gimmickState: '', phase: 1, breakTimer: 0, shieldPct: 0,
      burn: 0, acid: 0, slow: 0, stun: 0, mark: 0
    };
    G.enemies.push(boss);

    if (tier === 'elite' || tier === 'final') {
      const count = tier === 'final' ? 4 : 2;
      const orbitR = tier === 'final' ? 92 : 76;
      const pHp = Math.round((tier === 'final' ? 280 : 185) * stPow * G.diff.hpM * G.pen.hpMult);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        G.enemies.push({
          x: boss.x + Math.cos(a) * orbitR, y: boss.y + Math.sin(a) * orbitR,
          r: 15, hp: pHp, maxHp: pHp, spd: 0, ang: 0, turAng: 0,
          boss: false, isPylon: true, ownerId: bossId, orbitAng: a, orbitR,
          model: 'pylon', scale: 8.8, shootCd: (2.2 + i * 0.4) * G.pen.bossCdMult,
          burn: 0, acid: 0, slow: 0, stun: 0, mark: 0
        });
      }
      boss.shieldPct = Math.min(0.80, (tier === 'final' ? 0.55 : 0.35) + G.pen.bossShieldAdd);
      const shPct = Math.round(boss.shieldPct * 100);
      boss.gimmickState = tier === 'final'
        ? `🛡 궤도 프리즘 파일런 4기 가동 중 (피해 -${shPct}% · 파일런 파괴 시 코어 브레이크!)`
        : `🛡 궤도 방어 파일런 2기 가동 중 (피해 -${shPct}% · 파일런 파괴 시 실드 브레이크!)`;
    }
    if (tier === 'mid1') showToast(`⚠ [05:00] 1차 중간 보스 출현: ${name}`, 3.8);
    else if (tier === 'elite') showToast(`🟣 [10:00] 엘리트 보스 강림! ${st.elite} — 특수 기믹 활성화!`, 4.4);
    else if (tier === 'mid2') showToast(`⚠ [15:00] 2차 중간 보스 출현: ${name}`, 3.8);
    else if (tier === 'final') showToast(`🚨 [20:00] 최종 보스 [${st.boss}] 강림!! 파일런을 파괴하고 기믹을 파훼하라!`, 5.0);
  }

  function finishStageVictory() {
    const st = STAGES[G.stageIdx];
    const newly = unlockOnClear(st.s, G.diff.id);
    const reward = Math.round((20 + G.stageIdx * 10 + Math.pow(G.stageIdx, 1.45) * 4) * G.diff.rwM * (G.challenge ? (1 + G.pen.heat * 0.05) : 1));
    saved.samples += reward; saveMeta();
    const rec = G.challenge ? recordRanking(G, true) : null;
    const unlockedEndgame = st.s === 10 && G.diff.id === 'hard' && !G.challenge;
    bossBar.style.display = 'none';
    state = 'win'; overlay.classList.remove('hidden');
    panel.innerHTML = `<h1>${G.challenge ? '🔥 극한 패널티 챌린지 완주!!' : `🎉 STAGE ${st.s} [${G.diff.name}] 20분 작전 완수!`}</h1>
      <p class="sub">최종 보스 <b>${st.boss}</b> 격파 완료! 지하 격납고 보강 샘플 <b>+${reward}</b>개를 획득했습니다. (총 처치: <b>${G.kills}</b>기)<br>
      ${rec ? `<span class="tier-pill t-${rec.tier}">${rec.tier} 티어</span> · 최종 점수 <b style="color:#fde047">${rec.score.toLocaleString()}점</b> · 패널티 열기 <b style="color:#f472b6">🔥 ${rec.heat}</b> (${rec.penSummary}) — 랭킹보드에 자동 등록되었습니다!` : (unlockedEndgame ? '<b style="color:#f472b6">🔥 모든 난이도 정복 완료! [극한 패널티 챌린지 &amp; 랭킹전]이 해금되었습니다!</b>' : (newly.length ? `<b style="color:#34d399">🔓 신규 해금: ${newly.join(' , ')}</b>` : '이미 해금된 작전 구역입니다.'))}</p>
      <div class="row">
        ${G.challenge ? '<button class="challenge" id="winRankBtn">🏆 랭킹보드 확인</button>' : ''}
        <button id="backBtn">지하 격납고(스테이지 선택)로 귀환</button>
      </div>`;
    const wr = document.getElementById('winRankBtn'); if (wr) wr.onclick = openRankingBoard;
    document.getElementById('backBtn').onclick = showMenu;
  }

  // Helper: Pick 3 smart trait options from the 140-trait pool (Lv.1~5 + Fusion awareness)
  function rollTraitChoices(count = 3, minRarity = null) {
    const ownedIds = Object.keys(G.traitLvs).filter(id => G.traitLvs[id] > 0 && G.traitLvs[id] < 5);
    const activeRoutes = new Set([G.ch.startR]);
    Object.keys(G.traitLvs).forEach(id => { if (G.traitLvs[id] > 0) activeRoutes.add(TDB.TRAIT_MAP[id].route); });

    const rarityOrder = ['common', 'rare', 'epic', 'legendary'];
    const minIdx = minRarity ? rarityOrder.indexOf(minRarity) : 0;

    const pool = TDB.TRAITS.filter(tr => {
      const lv = G.traitLvs[tr.id] || 0;
      if (lv >= 5) return false;
      return rarityOrder.indexOf(tr.rarity) >= minIdx;
    });

    const picked = [];
    const usedIds = new Set();
    for (let slot = 0; slot < count; slot++) {
      // Slot 0 prioritizes upgrading an owned trait (< Lv.5) 55% of the time for satisfying Lv.5 progression
      let candidates = [];
      if (slot === 0 && ownedIds.length > 0 && Math.random() < 0.58) {
        candidates = ownedIds.map(id => TDB.TRAIT_MAP[id]).filter(tr => tr && !usedIds.has(tr.id));
      }
      if (!candidates.length) {
        const targetRar = minRarity ? (Math.random() < 0.35 ? 'legendary' : (Math.random() < 0.7 ? 'epic' : 'rare')) : UI.rollRarity(G.wave, G.stageIdx).id;
        candidates = pool.filter(tr => !usedIds.has(tr.id) && tr.rarity === targetRar);
        if (!candidates.length) candidates = pool.filter(tr => !usedIds.has(tr.id));
        // Bias 65% toward active routes so builds feel cohesive
        const routeMatch = candidates.filter(tr => activeRoutes.has(tr.route));
        if (routeMatch.length && Math.random() < 0.65) candidates = routeMatch;
      }
      if (!candidates.length) break;
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      usedIds.add(pick.id);
      picked.push(pick);
    }
    return picked;
  }

  function fusionHintHtml(tr) {
    if (tr.rarity !== 'legendary') return '';
    const f = TDB.FUSIONS.find(x => x.req.includes(tr.id));
    if (!f) return '';
    const otherId = f.req[0] === tr.id ? f.req[1] : f.req[0];
    const other = TDB.TRAIT_MAP[otherId];
    const otherLv = G.traitLvs[otherId] || 0;
    return `<div style="margin-top:6px;padding:4px 7px;border-radius:6px;background:rgba(219,39,119,0.16);border:1px solid rgba(244,114,182,0.45);font-size:10.5px;color:#fbcfe8">✦ 융합 재료: <b>${other ? other.name : otherId}</b>(Lv.${otherLv}/5)와 Lv.5 달성 시 <b>[${f.name}]</b> 각성!</div>`;
  }

  function openCombatLevelUp() {
    state = 'levelup'; overlay.classList.remove('hidden');
    const picks = rollTraitChoices(3);
    panel.innerHTML = `<h1>⚡ T.A.C.-0 특성 각성 &amp; 강화 (LV.${G.playerLv})</h1>
      <p class="sub">7속성 140종 특성 중 1종을 선택해 획득하거나 강화(최대 Lv.5)합니다. 전설 조합 2종 만렙 시 <b>신화 융합</b>! (단축키 1·2·3)</p>
      <div class="grid">${picks.map((tr, i) => {
        const curLv = G.traitLvs[tr.id] || 0;
        const routeInfo = TDB.ROUTES[tr.route];
        const nextLv = curLv + 1;
        return `<div class="card r-${tr.rarity} ${nextLv === 5 ? 'master' : ''}" data-i="${i}">
          <div class="card-head">
            ${UI.iconHtml(tr.route, 40)}
            <div class="card-head-text">
              ${UI.rarityBadgeHtml(tr.rarity, `[${i + 1}] ${routeInfo.name}`)}
              <span class="tagpill">${tr.tag}</span>
              <h3>${tr.name} <span style="font-size:12px;color:#7dd3fc">Lv.${curLv}→${nextLv}</span></h3>
            </div>
          </div>
          <p>${tr.desc}</p>
          <p style="margin-top:4px;color:#fde047;font-weight:600">▲ ${tr.perLvText}</p>
          ${lvPipsHtml(curLv, true)}
          ${fusionHintHtml(tr)}
        </div>`;
      }).join('')}</div>`;

    panel.querySelectorAll('.card').forEach(el => el.onclick = () => {
      const tr = picks[+el.dataset.i];
      G.traitLvs[tr.id] = Math.min(5, (G.traitLvs[tr.id] || 0) + 1);
      if (G.traitLvs[tr.id] === 5) showToast(`★ [Lv.5 마스터 달성!] ${tr.name} — 황금 아우라 활성화!`, 3.5);
      recomputeBuild();
      overlay.classList.add('hidden'); state = 'play';
    });
  }

  function openTraitBag() {
    state = 'bag'; overlay.classList.remove('hidden');
    const owned = Object.keys(G.traitLvs).filter(id => G.traitLvs[id] > 0).map(id => ({ tr: TDB.TRAIT_MAP[id], lv: G.traitLvs[id] }));
    const activeFusions = TDB.FUSIONS.filter(f => G.fusions.has(f.id));
    panel.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
        <h1>📊 보유 특성 현황 (${owned.length}종 · 융합 ${activeFusions.length}종)</h1>
        <div style="display:flex;gap:6px">
          <a class="btnlink sec" href="./codex.html" target="_blank">📖 전체 140종 도감</a>
          <button id="closeBagBtn">전투 복귀 (I)</button>
        </div>
      </div>
      ${activeFusions.length ? `<h2>✦ 각성된 신화 융합 특성</h2><div class="grid">${activeFusions.map(f => `<div class="card r-mythic">
        <div class="card-head">${UI.iconHtml(f.icon, 36)}<div class="card-head-text">${UI.rarityBadgeHtml('mythic', 'FUSION')}<h3>${f.name}</h3></div></div>
        <p>${f.desc}</p>
      </div>`).join('')}</div>` : ''}
      <h2>⚡ 장착 중인 특성 (최대 Lv.5)</h2>
      <div class="grid">${owned.map(({ tr, lv }) => `<div class="card r-${tr.rarity}">
        <div class="card-head">${UI.iconHtml(tr.route, 34)}<div class="card-head-text">${UI.rarityBadgeHtml(tr.rarity, `${TDB.ROUTES[tr.route].name} Lv.${lv}/5`)}<h3>${tr.name}</h3></div></div>
        <p>${tr.desc}</p>
        <p style="margin-top:3px;color:#fde047">${tr.perLvText}</p>
        ${lvPipsHtml(lv, false)}
      </div>`).join('')}</div>`;
    document.getElementById('closeBagBtn').onclick = () => { overlay.classList.add('hidden'); state = 'play'; };
  }

  function openWorkshop() {
    if (G.wave >= SUBWAVES) { finishStageVictory(); return; }
    state = 'shop'; overlay.classList.remove('hidden'); bossBar.style.display = 'none';
    const st = STAGES[G.stageIdx];
    const shopTraits = rollTraitChoices(2, 'rare').map(tr => ({
      kind: 'trait', tr, cost: tr.rarity === 'legendary' ? 24 : (tr.rarity === 'epic' ? 18 : 14)
    }));
    const rl = RELICS[Math.floor(Math.random() * RELICS.length)];
    const picks = [...shopTraits, { kind: 'relic', rl, cost: rl.rarity === 'legendary' ? 22 : 16 }];
    const healAmt = Math.round(50 * (1 + (saved.repair || 0) * 0.12) * (G.pen ? G.pen.healMult : 1));

    panel.innerHTML = `<h1>🛠 야전 정비소 — Stage ${st.s} [${G.diff.name}] Wave ${G.wave}/${SUBWAVES} 완료 (고철: ${G.scrap})</h1>
      <p class="sub">희귀~전설 등급 특성 모듈을 구매해 Lv.5 및 전설 융합을 노리거나 장갑을 수리하세요.</p>
      <div class="grid">${picks.map((p, i) => {
        if (p.kind === 'trait') {
          const tr = p.tr, curLv = G.traitLvs[tr.id] || 0;
          return `<div class="card r-${tr.rarity}" data-i="${i}">
            <div class="card-head">${UI.iconHtml(tr.route, 40)}<div class="card-head-text">${UI.rarityBadgeHtml(tr.rarity, `${TDB.ROUTES[tr.route].name} Lv.${curLv}→${curLv + 1}`)}<span class="tagpill">${tr.tag}</span><h3>${tr.name}</h3></div></div>
            <p>${tr.desc}</p>
            <p style="margin-top:4px;color:#fde047">${tr.perLvText}</p>
            ${lvPipsHtml(curLv, true)}
            ${fusionHintHtml(tr)}
            <p style="margin-top:7px;color:#fbbf24;font-weight:700">비용: ⚙ 고철 ${p.cost}</p>
          </div>`;
        }
        return `<div class="card r-${p.rl.rarity}" data-i="${i}">
          <div class="card-head">${UI.iconHtml(p.rl.icon, 40)}<div class="card-head-text">${UI.rarityBadgeHtml(p.rl.rarity, '전술 유물')}<h3>${p.rl.name}</h3></div></div>
          <p>${p.rl.desc}</p>
          <p style="margin-top:7px;color:#fbbf24;font-weight:700">비용: ⚙ 고철 ${p.cost}</p>
        </div>`;
      }).join('')}</div>
      <div class="row">
        <button class="sec" id="healBtn">장갑 수리 (+${healAmt} HP / 고철 10)</button>
        <button class="sec" id="rerollBtn">리롤 (${G.rerolls > 0 ? '무료 ' + G.rerolls + '회' : '고철 8'})</button>
        <button class="sec" id="bagShopBtn">📊 보유 특성 확인</button>
        <button id="nextBtn">Wave ${G.wave + 1}/${SUBWAVES} 출격 ▶</button>
      </div>`;

    panel.querySelectorAll('.card').forEach(el => el.onclick = () => {
      const p = picks[+el.dataset.i]; if (G.scrap < p.cost) return; G.scrap -= p.cost;
      if (p.kind === 'trait') {
        G.traitLvs[p.tr.id] = Math.min(5, (G.traitLvs[p.tr.id] || 0) + 1);
      } else if (p.rl.id === 'rel_armor') { G.baseMaxHp += 45; G.hp += 45; }
      else if (p.rl.id === 'rel_over') { G.baseDmgMult += 0.20; G.baseCrit += 0.06; }
      else if (p.rl.id === 'rel_mag') { G.baseMagRad += 75; }
      recomputeBuild(); openWorkshop();
    });
    document.getElementById('healBtn').onclick = () => { if (G.scrap >= 10 && G.hp < G.maxHp) { G.scrap -= 10; G.hp = Math.min(G.maxHp, G.hp + healAmt); openWorkshop(); } };
    document.getElementById('rerollBtn').onclick = () => { if (G.rerolls > 0) { G.rerolls--; openWorkshop(); } else if (G.scrap >= 8) { G.scrap -= 8; openWorkshop(); } };
    document.getElementById('bagShopBtn').onclick = () => { openTraitBag(); document.getElementById('closeBagBtn').onclick = openWorkshop; };
    document.getElementById('nextBtn').onclick = () => startWave(G.wave + 1);
  }

  // ---- Combat Mechanics Driven by 140 Traits + 12 Fusions ----
  function triggerChainLightning(originX, originY, dmg) {
    if (dmg <= 0) return;
    const near = G.enemies.filter(e => Math.hypot(e.x - originX, e.y - originY) < 220).slice(0, 3);
    near.forEach(e => {
      G.fx.push({ t: 'arc', x1: originX, y1: originY, x2: e.x, y2: e.y, life: 0.16, max: 0.16, col: '#67e8f9' });
      e.hp -= dmg * (G.baseDmgMult + G.build.allDmg);
    });
  }

  function triggerExplosion(x, y, rad, dmg, isFire, isSecondary = false) {
    const b = G.build;
    const finalRad = rad * (1 + b.blastRad);
    const col = isFire || b.blastCrater > 0 ? '#fb923c' : '#38bdf8';
    G.fx.push({ t: 'ring', x, y, r: finalRad, life: 0.32, max: 0.32, col });
    G.fx.push({ t: 'ring', x, y, r: finalRad * 0.52, life: 0.2, max: 0.2, col: '#fef08a' });
    spawnSparks(x, y, col, 11, 175);

    // Gravity pull before impact
    if (b.blastPull > 0 && !isSecondary) {
      const pullR = finalRad + b.blastPull;
      G.enemies.forEach(e => {
        if (e.isPylon) return;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < pullR && d > 12) {
          e.x += ((x - e.x) / d) * Math.min(d * 0.45, 55);
          e.y += ((y - e.y) / d) * Math.min(d * 0.45, 55);
        }
      });
    }

    if (isFire || b.blastCrater > 0) {
      G.mines.push({ x, y, r: finalRad * 0.72, dmg: dmg * (0.30 + b.blastCrater * 0.4), life: 2.5, zone: true });
    }

    G.enemies.forEach(e => {
      if (Math.hypot(e.x - x, e.y - y) <= finalRad + e.r) {
        hitEnemy(e, dmg * (1 + b.blastDmg), 'BLAST');
        if (b.blastStun > 0 && !e.boss) e.stun = Math.max(e.stun, Math.min(1.5, b.blastStun));
      }
    });
    damageProps(x, y, finalRad, dmg);

    if (!isSecondary) {
      // Cluster bomblets
      const clCount = Math.floor(b.blastCluster);
      if (clCount > 0) {
        for (let k = 0; k < Math.min(5, clCount); k++) {
          const a = (k / Math.min(5, clCount)) * Math.PI * 2 + Math.random() * 0.4;
          const dist = finalRad * 0.75;
          triggerExplosion(x + Math.cos(a) * dist, y + Math.sin(a) * dist, 34, dmg * 0.45, false, true);
        }
      }
      // Shrapnel fragments
      const shCount = Math.floor(b.blastShrapnel);
      if (shCount > 0) {
        for (let k = 0; k < Math.min(6, 2 + shCount); k++) {
          const a = Math.random() * Math.PI * 2;
          G.bullets.push({ x, y, vx: Math.cos(a) * 440, vy: Math.sin(a) * 440, r: 3.5, dmg: dmg * 0.35, aoe: 0, pierce: 0, ric: 0, kind: 'mg' });
        }
      }
      // Aftershock
      if (b.blastAftershock > 0) {
        G.fx.push({ t: 'ring', x, y, r: finalRad * 1.25, life: 0.44, max: 0.44, col: '#fde047' });
        G.enemies.forEach(e => { if (Math.hypot(e.x - x, e.y - y) <= finalRad * 1.2 + e.r) hitEnemy(e, dmg * b.blastAftershock, 'BLAST'); });
      }
      // Quake every 4th blast
      if (b.blastQuake > 0) {
        G.blastShots++;
        if (G.blastShots % 4 === 0) {
          G.fx.push({ t: 'ring', x: G.x, y: G.y, r: 360, life: 0.38, max: 0.38, col: '#fbbf24' });
          G.enemies.forEach(e => { if (Math.hypot(e.x - G.x, e.y - G.y) <= 380) hitEnemy(e, dmg * (0.45 + b.blastQuake), 'BLAST'); });
        }
      }
    }
  }

  function damageProps(x, y, rad, dmg) {
    for (let i = G.props.length - 1; i >= 0; i--) {
      const p = G.props[i]; if (!p.hp) continue;
      if (Math.hypot(p.x - x, p.y - y) <= rad + p.r) {
        p.hp -= dmg;
        if (p.hp <= 0) {
          if (p.t === 'drum') triggerExplosion(p.x, p.y, 105, 95, true, true);
          else if (p.t === 'wreck') { G.scrap += 6; spawnSparks(p.x, p.y, '#94a3b8', 10, 120); }
          else if (p.t === 'emp') { G.haste = 5.0; spawnSparks(p.x, p.y, '#22d3ee', 14, 170); G.enemies.forEach(e => { if (Math.hypot(e.x - p.x, e.y - p.y) < 180) e.stun = 2.0; }); }
          else if (p.t === 'crystal') { spawnSparks(p.x, p.y, '#c084fc', 12, 140); for (let k = 0; k < 4; k++) G.orbs.push({ x: p.x + (Math.random() - 0.5) * 32, y: p.y + (Math.random() - 0.5) * 32, xp: 9, sc: 2 }); }
          G.props.splice(i, 1);
        }
      }
    }
  }

  function hitEnemy(e, rawDmg, src = 'GEN') {
    const b = G.build;
    const debuffCount = (e.burn > 0 ? 1 : 0) + (e.acid > 0 ? 1 : 0) + (e.slow > 0 ? 1 : 0);
    const critChance = Math.min(0.85, G.baseCrit + b.crit + (debuffCount > 0 ? b.debuffCrit : 0));
    const isCrit = Math.random() < critChance;
    const critMult = isCrit ? 1.55 : 1.0;

    let mult = (G.baseDmgMult + b.allDmg) * critMult;
    if (e.boss) mult *= (1 + b.bossDmg + (e.mark > 0 ? (0.20 + b.supMark) : 0) + debuffCount * b.bossDebuffAmp);
    if (e.isPylon || (e.boss && e.shieldPct > 0)) mult *= (1 + b.shieldDmg);
    if (e.acid > 0) mult *= (1 + 0.22 + b.acidAmp);
    if (src === 'MELEE' && b.meleeExecute > 0 && e.hp <= e.maxHp * 0.4) mult *= (1 + b.meleeExecute);

    const shieldMult = (e.boss && e.shieldPct > 0) ? (1 - e.shieldPct) : 1;
    const breakBonus = (e.boss && e.breakTimer > 0) ? (e.bossTier === 'final' ? 0.35 : 0.30) : 0;
    e.hp -= rawDmg * mult * shieldMult * (1 + breakBonus);
    e.lastHitSrc = src;

    if (isCrit) {
      spawnSparks(e.x, e.y, '#fde047', 4, 110);
      if (b.shatterDmg > 0 && e.slow > 0) {
        G.fx.push({ t: 'ring', x: e.x, y: e.y, r: 58, life: 0.22, max: 0.22, col: '#67e8f9' });
        G.enemies.forEach(o => { if (Math.hypot(o.x - e.x, o.y - e.y) < 64) o.hp -= b.shatterDmg; });
      }
      if (src === 'MELEE' && b.meleeLifesteal > 0) healPlayer(b.meleeLifesteal * 0.5);
    }

    const dur = 2.6 + b.debuffDur;
    if (b.burnDps > 0) e.burn = Math.max(e.burn, dur);
    if (b.acidAmp > 0) e.acid = Math.max(e.acid, dur);
    if (b.slowPct > 0) {
      e.slow = Math.max(e.slow, dur);
      if (b.freezeDur > 0 && !e.boss && Math.random() < 0.22) e.stun = Math.max(e.stun, b.freezeDur);
    }
    if (b.elemCollapse > 0 && e.burn > 0 && e.acid > 0 && !e.collapsed) {
      e.collapsed = true;
      G.fx.push({ t: 'ring', x: e.x, y: e.y, r: 78, life: 0.28, max: 0.28, col: '#4ade80' });
      G.enemies.forEach(o => { if (Math.hypot(o.x - e.x, o.y - e.y) < 82) o.hp -= b.elemCollapse * (G.baseDmgMult + b.allDmg); });
    }
    if (b.chainLightning > 0 && Math.random() < 0.16) triggerChainLightning(e.x, e.y, b.chainLightning);
  }

  function doMeleeSwing(isSecond = false) {
    const b = G.build;
    const reach = 78 * G.ch.aoe * (1 + b.meleeReach); // Visually & physically scales up to 2.4x!
    const dmg = (36 + (b.routePoints.MELEE || 0) * 6) * (1 + b.meleeDmg) * (isSecond ? (0.65 + b.meleeDouble * 0.3) : 1);
    G.bladeAng += isSecond ? -2.2 : 2.2;
    G.fx.push({ t: 'slash', x: G.x, y: G.y, r: reach, ang: G.turAng, life: 0.24, max: 0.24, col: b.meleeSpin > 0 ? '#67e8f9' : '#38bdf8' });

    // Bullet parry & reflect
    for (let i = G.eBullets.length - 1; i >= 0; i--) {
      const eb = G.eBullets[i];
      if (Math.hypot(eb.x - G.x, eb.y - G.y) <= reach) {
        if (b.meleeReflect > 0) {
          G.bullets.push({ x: eb.x, y: eb.y, vx: -eb.vx * 1.8, vy: -eb.vy * 1.8, r: 5.5, dmg: 44 * (1 + b.meleeReflect), aoe: 0, pierce: 1, ric: 0, kind: 'mg' });
        }
        G.eBullets.splice(i, 1);
      }
    }

    // Crescent plasma wave
    if (b.meleeWave > 0 && !isSecond) {
      const waveCount = b.meleeWave >= 0.8 ? 3 : (b.meleeWave >= 0.45 ? 2 : 1);
      for (let w = 0; w < waveCount; w++) {
        const off = (w - (waveCount - 1) / 2) * 0.22;
        G.bullets.push({
          x: G.x, y: G.y, vx: Math.cos(G.turAng + off) * 540, vy: Math.sin(G.turAng + off) * 540,
          r: 14 + Math.min(18, b.meleeReach * 12), dmg: dmg * (0.75 + b.meleeWave * 0.4), aoe: 0, pierce: 4, ric: 0, wave: true, kind: 'wave'
        });
      }
    }

    damageProps(G.x, G.y, reach, dmg);
    G.enemies.forEach(e => {
      if (Math.hypot(e.x - G.x, e.y - G.y) <= reach + e.r) {
        hitEnemy(e, dmg, 'MELEE');
        if (b.meleeExplode > 0) triggerExplosion(e.x, e.y, 48, dmg * (0.45 + b.meleeExplode * 0.4), false, true);
        if (e.hp <= 0 && b.meleeLifesteal > 0) healPlayer(b.meleeLifesteal);
      }
    });

    if (!isSecond && b.meleeDouble > 0) doMeleeSwing(true);
  }

  function nearestEnemy(x, y) {
    let best = null, bd = 1e9;
    for (const e of G.enemies) { const d = Math.hypot(e.x - x, e.y - y); if (d < bd) { bd = d; best = e; } }
    return best;
  }

  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function damagePlayer(amount) {
    if (G.dashActive > 0) return;
    const red = Math.min(0.65, G.baseDmgReduce + G.build.dmgReduce);
    G.hp -= amount * (1 - red);
  }

  function healPlayer(amount) {
    if (!G || amount <= 0) return;
    const mult = (1 + (saved.repair || 0) * 0.12) * (G.pen ? G.pen.healMult : 1);
    G.hp = Math.min(G.maxHp, G.hp + amount * mult);
  }

  function resolveEnvCollision(ent, entR) {
    for (let i = 0; i < G.envObjs.length; i++) {
      const eo = G.envObjs[i];
      const dx = ent.x - eo.x, dy = ent.y - eo.y;
      const minD = entR + eo.r * 0.72;
      if (Math.abs(dx) > minD || Math.abs(dy) > minD) continue;
      const d = Math.hypot(dx, dy) || 0.01;
      if (d < minD) {
        const push = minD - d;
        ent.x += (dx / d) * push;
        ent.y += (dy / d) * push;
      }
    }
  }

  function updateBossGimmicks(e, dt) {
    const dmgPow = Math.pow(STAGE_POWER[G.stageIdx] || 1, 0.42);
    const gDmgM = dmgPow * G.diff.dmgM * G.pen.dmgMult;
    const bSpdM = G.pen.spdMult;
    if (e.bossTier === 'elite' || e.bossTier === 'final') {
      const pylons = G.enemies.filter(p => p.isPylon && p.ownerId === e.id);
      if (pylons.length > 0) {
        e.shieldPct = Math.min(0.80, (e.bossTier === 'final' ? 0.55 : 0.35) + G.pen.bossShieldAdd);
      } else if (e.shieldPct > 0) {
        e.shieldPct = 0; e.breakTimer = e.bossTier === 'final' ? 5.0 : 4.0; e.stun = 1.4;
        e.gimmickState = `💥 실드 브레이크!! (${e.breakTimer.toFixed(0)}초간 받는 피해 +${e.bossTier === 'final' ? 35 : 30}%)`;
        showToast(`💥 ${e.bossName} 궤도 파일런 전멸 — 코어 브레이크 발동!`, 3.2);
      }
    }
    if (e.breakTimer > 0) { e.breakTimer -= dt; if (e.breakTimer <= 0) e.gimmickState = ''; }

    if (e.bossTier === 'final' && e.phase === 1 && e.hp <= e.maxHp * 0.5) {
      e.phase = 2; e.spd *= 1.18;
      e.gimmickState = '🔥 PHASE 2: 특이점 폭주 — 중력장 + 회전 레이저 + 궤도 폭격 가속!';
      showToast(`🚨 ${e.bossName} PHASE 2 돌입! 특이점 폭주 패턴 시작!`, 4.0);
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 210 * bSpdM, vy: Math.sin(a) * 210 * bSpdM });
      }
      for (let k = 0; k < 4; k++) {
        G.telegraphs.push({
          t: 'strike',
          x: Math.max(80, Math.min(WORLD_W - 80, G.x + (Math.random() - 0.5) * 340)),
          y: Math.max(80, Math.min(WORLD_H - 80, G.y + (Math.random() - 0.5) * 280)),
          r: 56, timer: 1.45 * G.pen.bossCdMult, max: 1.45 * G.pen.bossCdMult, dmg: 24 * gDmgM
        });
      }
    }

    e.gimmickCd -= dt;
    if (e.gimmickCd <= 0) {
      if (e.bossTier === 'elite') {
        e.gimmickCd = 6.2 * G.pen.bossCdMult;
        if (Math.random() < 0.5) {
          e.gimmickState = '🌀 [특수 기믹] 중력장 펄스 — 견인 후 충격파! (Space 부스터로 이탈)';
          G.telegraphs.push({ t: 'vortex', ownerId: e.id, x: e.x, y: e.y, r: 215, timer: 1.6 * G.pen.bossCdMult, max: 1.6 * G.pen.bossCdMult, dmg: 20 * gDmgM });
        } else {
          e.gimmickState = '🎯 [특수 기믹] 표적 조준 폭격 — 붉은 경고 구역 회피!';
          for (let k = 0; k < 3; k++) {
            const tx = k === 0 ? G.x : Math.max(80, Math.min(WORLD_W - 80, G.x + (Math.random() - 0.5) * 280));
            const ty = k === 0 ? G.y : Math.max(80, Math.min(WORLD_H - 80, G.y + (Math.random() - 0.5) * 240));
            G.telegraphs.push({ t: 'strike', x: tx, y: ty, r: 52, timer: 1.35 * G.pen.bossCdMult, max: 1.35 * G.pen.bossCdMult, dmg: 22 * gDmgM });
          }
        }
      } else if (e.bossTier === 'final') {
        e.gimmickCd = (e.phase === 2 ? 4.8 : 6.0) * G.pen.bossCdMult;
        if (Math.random() < 0.5) {
          e.gimmickState = '⚡ [특수 기믹] 자이로 4방향 회전 레이저 스위프 — 빔 회전 경로 회피!';
          G.beams.push({
            ownerId: e.id, x: e.x, y: e.y, baseAng: Math.atan2(G.y - e.y, G.x - e.x) + 0.35,
            warn: 1.5 * G.pen.bossCdMult, active: 2.3, rotSpd: (e.phase === 2 ? 0.68 : 0.48) * bSpdM, len: 560, dmg: 28 * gDmgM
          });
        } else {
          e.gimmickState = '🌀 [특수 기믹] 특이점 중력 붕괴 + 궤도 폭격 — 부스터로 이탈!';
          G.telegraphs.push({ t: 'vortex', ownerId: e.id, x: e.x, y: e.y, r: 245, timer: 1.6 * G.pen.bossCdMult, max: 1.6 * G.pen.bossCdMult, dmg: 24 * gDmgM });
          const nStrikes = e.phase === 2 ? 4 : 3;
          for (let k = 0; k < nStrikes; k++) {
            const tx = k === 0 ? G.x : Math.max(80, Math.min(WORLD_W - 80, G.x + (Math.random() - 0.5) * 320));
            const ty = k === 0 ? G.y : Math.max(80, Math.min(WORLD_H - 80, G.y + (Math.random() - 0.5) * 260));
            G.telegraphs.push({ t: 'strike', x: tx, y: ty, r: 58, timer: 1.4 * G.pen.bossCdMult, max: 1.4 * G.pen.bossCdMult, dmg: 24 * gDmgM });
          }
        }
      }
    }
  }

  function stepSim(dt) {
    if (state !== 'play') return;
    const st = STAGES[G.stageIdx], b = G.build;
    animTime += dt;
    G.elapsed = Math.min(TOTAL_RUN_SEC, G.elapsed + dt);
    G.timeLeft = Math.max(0, G.timeLeft - dt);
    if (G.haste > 0) G.haste -= dt;
    const rateMult = (G.baseAspd + b.allAspd) * (G.haste > 0 ? 1.45 : 1);

    if (!G.bossFlags.mid1 && G.elapsed >= BOSS_TIMES.mid1) { G.bossFlags.mid1 = true; spawnBoss('mid1'); }
    if (!G.bossFlags.elite && G.elapsed >= BOSS_TIMES.elite) { G.bossFlags.elite = true; spawnBoss('elite'); }
    if (!G.bossFlags.mid2 && G.elapsed >= BOSS_TIMES.mid2) { G.bossFlags.mid2 = true; spawnBoss('mid2'); }
    if (!G.bossFlags.final && G.elapsed >= BOSS_TIMES.final) { G.bossFlags.final = true; spawnBoss('final'); }

    const activeElite = G.enemies.some(e => e.boss && e.bossTier === 'elite');
    const activeFinal = G.enemies.some(e => e.boss && e.bossTier === 'final');

    if (G.bossFlags.final && G.finalBossDead) { finishStageVictory(); return; }
    if (G.timeLeft <= 0 && !activeElite && !activeFinal && !G.bossFlags.final) {
      G.scrap += 14 + G.wave * 3;
      openWorkshop();
      return;
    }

    const stPow = STAGE_POWER[G.stageIdx] || 1;
    const dmgPow = Math.pow(stPow, 0.42);
    const wavePow = 0.88 + G.wave * 0.16;
    const bossCrowdDamp = (activeFinal || activeElite) ? 0.55 : 1.0;
    G.spawnAcc += dt * 1.38 * G.diff.spM * G.pen.spawnMult * (0.92 + G.wave * 0.09) * bossCrowdDamp;
    while (G.spawnAcc >= 1) {
      G.spawnAcc -= 1;
      const sa = Math.random() * Math.PI * 2;
      const sr = 540 + Math.random() * 160;
      const ex = Math.max(60, Math.min(WORLD_W - 60, G.x + Math.cos(sa) * sr));
      const ey = Math.max(60, Math.min(WORLD_H - 60, G.y + Math.sin(sa) * sr));
      const hp = Math.round(34 * stPow * wavePow * G.diff.hpM * G.pen.hpMult);
      G.enemies.push({
        x: ex, y: ey, r: 14, hp, maxHp: hp, spd: (72 + Math.random() * 34 + G.wave * 2.4) * G.pen.spdMult,
        ang: 0, turAng: 0, boss: false, model: st.alien ? 'prism' : 'empire', scale: st.alien ? 7.2 : 6.6,
        shootCd: 2.4 + Math.random() * 2, burn: 0, acid: 0, slow: 0, stun: 0, mark: 0
      });
    }

    if (st.gim === 'train') {
      const railY = WORLD_H / 2;
      G.trainTimer -= dt;
      if (G.trainTimer <= 2.2 && G.trainTimer > 0) G.trainWarn = G.trainTimer;
      if (G.trainTimer <= 0) {
        G.trainWarn = 0; G.trainX += 1550 * dt;
        G.enemies.forEach(e => { if (Math.abs(e.y - railY) < 40 && Math.abs(e.x - G.trainX) < 130) e.hp -= 950 * dt; });
        if (Math.abs(G.y - railY) < 36 && Math.abs(G.x - G.trainX) < 120) damagePlayer(45 * dt);
        if (G.trainX > WORLD_W + 260) { G.trainX = -280; G.trainTimer = 15; }
      }
    }
    if (st.gim === 'lens') G.lensAng += dt * 1.1;
    if (st.gim === 'vent') G.ventOpen = (G.ventOpen + dt) % 6;

    let dx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    let dy = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    if (dx || dy) { const l = Math.hypot(dx, dy); dx /= l; dy /= l; G.ang = Math.atan2(dy, dx); }

    if (G.dashCharges < G.maxDash) {
      G.dashTimer += dt;
      const cd = Math.max(0.65, G.ch.dashCd * (saved.trait === 'overboost' ? 0.80 : 1) * (1 - b.dashCd) * G.pen.dashCdMult);
      if (G.dashTimer >= cd) { G.dashTimer = 0; G.dashCharges++; }
    }
    if (G.dashActive > 0) G.dashActive -= dt;
    if (keys.Space && G.dashCharges > 0 && G.dashActive <= 0) {
      G.dashCharges--; G.dashActive = 0.28 + b.dashDur; keys.Space = false;
      spawnSparks(G.x, G.y, '#38bdf8', 10, 140);
      if (b.dashHeal > 0) healPlayer(b.dashHeal);
      if (b.dashShock > 0) triggerExplosion(G.x, G.y, 115, b.dashShock, true, true);
      if (b.dashSlash > 0) doMeleeSwing();
      if (b.dashVolley > 0) {
        const cnt = Math.min(12, 4 + Math.floor(b.dashVolley));
        for (let k = 0; k < cnt; k++) {
          const a = (k / cnt) * Math.PI * 2;
          G.bullets.push({ x: G.x, y: G.y, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, r: 4, dmg: 26, aoe: 0, pierce: 0, ric: 0, homing: 2.5, kind: 'mg' });
        }
      }
    }

    let envVx = 0, envVy = 0;
    G.props.forEach((p, idx) => {
      const d = Math.hypot(G.x - p.x, G.y - p.y);
      if (p.t === 'mine') {
        if (d < 48 && p.arm === 0) p.arm = 0.85;
        if (p.arm > 0) { p.arm -= dt; if (p.arm <= 0) { triggerExplosion(p.x, p.y, 82, 85, true, true); p.dead = true; } }
      } else if (p.t === 'lava' && d < p.r) damagePlayer(10 * dt);
      else if (p.t === 'grav' && d < p.r) envVx += (idx % 2 === 0) ? 115 : -115;
      else if (p.t === 'vent' && G.ventOpen > 3.5 && d < p.r * 1.4) {
        envVx += (p.x - G.x) * 1.2; envVy += (p.y - G.y) * 1.2;
        if (d < 36) damagePlayer(18 * dt);
      }
    });
    G.props = G.props.filter(p => !p.dead);

    // Boss Telegraphs
    for (let i = G.telegraphs.length - 1; i >= 0; i--) {
      const tg = G.telegraphs[i];
      if (tg.ownerId) { const own = G.enemies.find(e => e.id === tg.ownerId); if (own) { tg.x = own.x; tg.y = own.y; } }
      tg.timer -= dt;
      if (tg.t === 'vortex') {
        const d = Math.hypot(tg.x - G.x, tg.y - G.y);
        if (d < tg.r && d > 18 && G.dashActive <= 0) { envVx += ((tg.x - G.x) / d) * 145; envVy += ((tg.y - G.y) / d) * 145; }
        if (tg.timer <= 0) {
          G.fx.push({ t: 'ring', x: tg.x, y: tg.y, r: tg.r * 0.72, life: 0.32, max: 0.32, col: '#22d3ee' });
          if (Math.hypot(tg.x - G.x, tg.y - G.y) < tg.r * 0.72) damagePlayer(tg.dmg);
          G.telegraphs.splice(i, 1);
        }
      } else if (tg.t === 'strike' && tg.timer <= 0) {
        G.fx.push({ t: 'ring', x: tg.x, y: tg.y, r: tg.r, life: 0.3, max: 0.3, col: '#f43f5e' });
        spawnSparks(tg.x, tg.y, '#f43f5e', 10, 150);
        if (Math.hypot(tg.x - G.x, tg.y - G.y) <= tg.r) damagePlayer(tg.dmg);
        G.telegraphs.splice(i, 1);
      }
    }

    for (let i = G.beams.length - 1; i >= 0; i--) {
      const bm = G.beams[i];
      const own = G.enemies.find(e => e.id === bm.ownerId);
      if (!own) { G.beams.splice(i, 1); continue; }
      bm.x = own.x; bm.y = own.y;
      if (bm.warn > 0) bm.warn -= dt;
      else {
        bm.active -= dt; bm.baseAng += bm.rotSpd * dt;
        for (let k = 0; k < 4; k++) {
          const a = bm.baseAng + k * (Math.PI / 2);
          if (distToSegment(G.x, G.y, bm.x, bm.y, bm.x + Math.cos(a) * bm.len, bm.y + Math.sin(a) * bm.len) < 16) { damagePlayer(bm.dmg * dt); break; }
        }
        if (bm.active <= 0) G.beams.splice(i, 1);
      }
    }

    const curSpd = (G.baseSpd + b.spd) * (G.dashActive > 0 ? 2.35 : 1);
    G.x = Math.max(40, Math.min(WORLD_W - 40, G.x + (dx * curSpd + envVx) * dt));
    G.y = Math.max(40, Math.min(WORLD_H - 40, G.y + (dy * curSpd + envVy) * dt));
    resolveEnvCollision(G, 20);

    // Smooth Open-Field Camera Follow
    const targetCamX = Math.max(0, Math.min(WORLD_W - W, G.x - W / 2));
    const targetCamY = Math.max(0, Math.min(WORLD_H - H, G.y - H / 2));
    const camLerp = Math.min(1, dt * 8.5);
    G.camX += (targetCamX - G.camX) * camLerp;
    G.camY += (targetCamY - G.camY) * camLerp;

    if (dx || dy || G.dashActive > 0) {
      G.tTread -= dt;
      if (G.tTread <= 0) {
        G.tTread = 0.055;
        G.treads.push({ x: G.x, y: G.y, ang: G.ang, life: 4.5, max: 4.5 });
        if (G.treads.length > 150) G.treads.shift();
      }
      if (b.trailFire > 0 || b.trailMine > 0) {
        G.tMine -= dt;
        if (G.tMine <= 0) {
          G.tMine = b.trailFire > 0 ? 0.24 : 0.55;
          G.mines.push({ x: G.x, y: G.y, r: 32, dmg: Math.max(b.trailFire, b.trailMine), life: 3.2, zone: b.trailFire > 0 });
        }
      }
    }
    for (let i = G.treads.length - 1; i >= 0; i--) { G.treads[i].life -= dt; if (G.treads[i].life <= 0) G.treads.splice(i, 1); }

    // Toxic / Nano Erosion Aura
    if (b.toxicAura > 0) {
      G.tAura -= dt;
      if (G.tAura <= 0) {
        G.tAura = 0.35;
        const rad = 85 + b.toxicAura;
        G.enemies.forEach(e => {
          if (Math.hypot(e.x - G.x, e.y - G.y) <= rad) hitEnemy(e, 14 + b.burnDps * 0.4, 'DEBUFF');
        });
      }
    }

    const target = nearestEnemy(G.x, G.y);
    if (target) G.turAng = Math.atan2(target.y - G.y, target.x - G.x);
    G.radarAng += dt * 2.6;

    // 1. BLAST / Main Cannon
    if (G.ch.mode === 'cannon' || G.ch.mode === 'siege' || b.routePoints.BLAST > 0) {
      G.tCannon -= dt * rateMult * (1 + b.blastAspd);
      if (G.tCannon <= 0 && target && Math.hypot(target.x - G.x, target.y - G.y) < 780) {
        G.tCannon = G.ch.mode === 'siege' ? 1.08 : 0.78;
        const shots = 1 + (Math.random() < b.blastMultiChance ? 1 : 0) + (b.blastMultiChance >= 1 ? 1 : 0);
        const bSpd = 460 * (1 + b.blastSpd);
        for (let s = 0; s < shots; s++) {
          const off = (s - (shots - 1) / 2) * 0.14;
          G.bullets.push({
            x: G.x, y: G.y, vx: Math.cos(G.turAng + off) * bSpd, vy: Math.sin(G.turAng + off) * bSpd,
            r: 7 + Math.min(5, b.blastRad * 4), dmg: (G.ch.mode === 'siege' ? 54 : 38),
            aoe: (G.ch.mode === 'siege' ? 62 : 42) * G.ch.aoe, pierce: Math.floor(b.blastPierce), ric: 0, kind: 'shell'
          });
        }
      }
    }

    // 2. MG / Gatling
    if (G.ch.mode === 'gatling' || b.routePoints.MG > 0) {
      G.tMg -= dt * rateMult * (1 + b.mgAspd);
      const rate = Math.max(0.055, 0.21 - (b.routePoints.MG || 0) * 0.01);
      if (G.tMg <= 0 && target && Math.hypot(target.x - G.x, target.y - G.y) < 720 + b.mgRange) {
        G.tMg = rate; G.mgCount++;
        const extra = Math.floor(b.mgExtra);
        const total = 1 + extra;
        const expEvery = b.mgExpEvery > 0 ? b.mgExpEvery : 0;
        const expRound = expEvery > 0 && (G.mgCount % expEvery === 0);
        const bSpd = 600 * (1 + b.mgSpd);
        for (let k = 0; k < total; k++) {
          const spread = (k - (total - 1) / 2) * 0.11 + (Math.random() - 0.5) * 0.06;
          G.bullets.push({
            x: G.x, y: G.y, vx: Math.cos(G.turAng + spread) * bSpd, vy: Math.sin(G.turAng + spread) * bSpd,
            r: expRound ? 6 : 4, dmg: (16 + (b.routePoints.MG || 0) * 2) * (1 + b.mgDmg),
            aoe: expRound ? 42 * G.ch.aoe : 0, pierce: Math.floor(b.mgPierce), ric: Math.floor(b.mgRicochet),
            homing: b.mgHoming, kind: expRound ? 'shell' : 'mg'
          });
        }
        if (b.mgRear > 0) {
          G.bullets.push({
            x: G.x, y: G.y, vx: Math.cos(G.turAng + Math.PI) * bSpd, vy: Math.sin(G.turAng + Math.PI) * bSpd,
            r: 4, dmg: 16 * (1 + b.mgDmg), aoe: 0, pierce: Math.floor(b.mgPierce), ric: 0, homing: b.mgHoming, kind: 'mg'
          });
        }
      }
    }

    // 3. MELEE / Plasma Blade
    if (G.ch.mode === 'blade' || b.routePoints.MELEE > 0) {
      G.tMelee -= dt * rateMult * (1 + b.meleeAspd);
      if (G.tMelee <= 0) { G.tMelee = 0.80; doMeleeSwing(false); }
    }

    // 4. SUPPORT / Orbital Strikes
    if (G.ch.mode === 'command' || b.routePoints.SUPPORT > 0) {
      G.tSupport -= dt * rateMult;
      if (G.tSupport <= 0 && G.enemies.length > 0) {
        G.tSupport = Math.max(1.2, 3.8 * (1 - b.supCd));
        const nearby = G.enemies.filter(e => Math.hypot(e.x - G.x, e.y - G.y) < 680);
        const pool = nearby.length ? nearby : G.enemies;
        const strikes = 1 + Math.floor(b.supStrikes);
        for (let k = 0; k < strikes; k++) {
          const bossPick = pool.find(e => e.boss);
          const pick = (k === 0 && bossPick) ? bossPick : pool[Math.floor(Math.random() * pool.length)];
          if (pick.boss && b.supMark > 0) pick.mark = 4.5;
          triggerExplosion(pick.x, pick.y, 76 * (1 + b.supRad), (64 + (b.routePoints.SUPPORT || 0) * 10) * (1 + b.supDmg), true, true);
          if (b.supStun > 0) {
            G.enemies.forEach(e => { if (!e.boss && Math.hypot(e.x - pick.x, e.y - pick.y) < 95) e.stun = Math.max(e.stun, b.supStun); });
          }
          G.fx.push({ t: 'beam', x: pick.x, y: pick.y, life: 0.38, max: 0.38, col: st.alien ? '#e879f9' : '#facc15' });
        }
        if (b.supHeal > 0) healPlayer(b.supHeal);
        if (b.supScrap > 0) G.scrap += Math.round(b.supScrap);
      }
    }

    // 5. SUMMON / Drones & Kamikaze Interceptors
    G.tHeal += dt;
    if (b.droneHeal > 0 && G.tHeal >= 3.0) { G.tHeal = 0; healPlayer(b.droneHeal); }
    if (b.kamikazeDmg > 0 && target) {
      G.tKami -= dt;
      if (G.tKami <= 0) {
        G.tKami = 2.4;
        const a = Math.atan2(target.y - G.y, target.x - G.x);
        G.bullets.push({ x: G.x, y: G.y, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, r: 7, dmg: b.kamikazeDmg, aoe: 62, pierce: 0, ric: 0, homing: 4.5, kind: 'kamikaze' });
      }
    }
    G.allies.forEach((al, idx) => {
      al.a += dt * (1.5 + b.droneOrbit);
      const orbitR = 50 + Math.min(24, b.droneOrbit * 18);
      al.x = G.x + Math.cos(al.a + idx * 1.1) * orbitR; al.y = G.y + Math.sin(al.a + idx * 1.1) * orbitR;
      al.cd -= dt * rateMult * (1 + b.droneAspd);
      if (al.cd <= 0 && target && Math.hypot(target.x - G.x, target.y - G.y) < 700) {
        al.cd = 0.62;
        const a = Math.atan2(target.y - al.y, target.x - al.x);
        const shots = b.droneDouble > 0 ? 2 : 1;
        for (let s = 0; s < shots; s++) {
          const off = (s - (shots - 1) / 2) * 0.14;
          G.bullets.push({
            x: al.x, y: al.y, vx: Math.cos(a + off) * 520, vy: Math.sin(a + off) * 520,
            r: b.droneBlast > 0 ? 5 : 3.5, dmg: 15 * (1 + b.droneDmg),
            aoe: b.droneBlast > 0 ? (24 + b.droneBlast) : 0, pierce: 0, ric: Math.floor(b.droneRicochet), kind: 'ally'
          });
        }
        if (b.droneSupCd > 0) G.tSupport -= b.droneSupCd;
      }
    });

    const lenses = st.gim === 'lens' ? [0, Math.PI].map(o => ({ x: G.x + Math.cos(G.lensAng + o) * 185, y: G.y + Math.sin(G.lensAng + o) * 140, r: 36 })) : [];
    for (let i = G.bullets.length - 1; i >= 0; i--) {
      const bl = G.bullets[i];
      if (bl.homing > 0 && G.enemies.length > 0) {
        const tgt = nearestEnemy(bl.x, bl.y);
        if (tgt && Math.hypot(tgt.x - bl.x, tgt.y - bl.y) < 380) {
          const curA = Math.atan2(bl.vy, bl.vx), wantA = Math.atan2(tgt.y - bl.y, tgt.x - bl.x);
          let diffA = wantA - curA;
          while (diffA > Math.PI) diffA -= Math.PI * 2;
          while (diffA < -Math.PI) diffA += Math.PI * 2;
          const sp = Math.hypot(bl.vx, bl.vy);
          const nextA = curA + Math.max(-bl.homing * dt * 2.5, Math.min(bl.homing * dt * 2.5, diffA));
          bl.vx = Math.cos(nextA) * sp; bl.vy = Math.sin(nextA) * sp;
        }
      }
      bl.x += bl.vx * dt; bl.y += bl.vy * dt;
      if (bl.x < 0 || bl.x > WORLD_W || bl.y < 0 || bl.y > WORLD_H || Math.hypot(bl.x - G.x, bl.y - G.y) > 960) { G.bullets.splice(i, 1); continue; }
      lenses.forEach(ln => { if (!bl.boosted && Math.hypot(bl.x - ln.x, bl.y - ln.y) < ln.r) { bl.boosted = true; bl.dmg *= 1.8; bl.vx *= 1.35; bl.vy *= 1.35; bl.r += 2; } });
      damageProps(bl.x, bl.y, bl.r + 4, bl.dmg);
      for (const e of G.enemies) {
        if (Math.hypot(e.x - bl.x, e.y - bl.y) <= e.r + bl.r) {
          if (bl.aoe > 0) triggerExplosion(bl.x, bl.y, bl.aoe, bl.dmg, false);
          else { hitEnemy(e, bl.dmg, bl.kind === 'mg' ? 'MG' : 'GEN'); spawnSparks(bl.x, bl.y, bl.boosted ? '#e879f9' : '#fde047', 4, 100); }
          if (bl.pierce > 0) bl.pierce--;
          else if (bl.ric > 0) { bl.ric--; bl.dmg *= 1.15; bl.vx = -bl.vx + (Math.random() - 0.5) * 240; bl.vy = -bl.vy + (Math.random() - 0.5) * 240; }
          else { G.bullets.splice(i, 1); break; }
        }
      }
    }

    for (let i = G.mines.length - 1; i >= 0; i--) {
      const m = G.mines[i]; m.life -= dt;
      if (m.life <= 0) { G.mines.splice(i, 1); continue; }
      for (const e of G.enemies) {
        if (Math.hypot(e.x - m.x, e.y - m.y) <= e.r + m.r) {
          if (m.zone) hitEnemy(e, m.dmg * dt, 'DEBUFF');
          else { triggerExplosion(m.x, m.y, m.r * 1.5, m.dmg, true, true); G.mines.splice(i, 1); break; }
        }
      }
    }

    for (let i = G.eBullets.length - 1; i >= 0; i--) {
      const eb = G.eBullets[i]; eb.x += eb.vx * dt; eb.y += eb.vy * dt;
      if (eb.x < 0 || eb.x > WORLD_W || eb.y < 0 || eb.y > WORLD_H || Math.hypot(eb.x - G.x, eb.y - G.y) > 960) { G.eBullets.splice(i, 1); continue; }
      if (G.props.some(p => p.t === 'wreck' && Math.hypot(p.x - eb.x, p.y - eb.y) < p.r)) { G.eBullets.splice(i, 1); continue; }
      if (G.envObjs.some(eo => Math.hypot(eo.x - eb.x, eo.y - eb.y) < eo.r * 0.65)) { G.eBullets.splice(i, 1); continue; }
      if (Math.hypot(eb.x - G.x, eb.y - G.y) <= 18) {
        damagePlayer(11 * dmgPow * G.diff.dmgM * G.pen.dmgMult * (1 - Math.min(0.4, b.enemyWeaken)));
        G.eBullets.splice(i, 1);
      }
    }

    for (let i = G.enemies.length - 1; i >= 0; i--) {
      const e = G.enemies[i];
      if (e.mark > 0) e.mark -= dt;
      if (e.burn > 0) {
        e.burn -= dt;
        const execMult = (b.dotExecute > 0 && e.hp <= e.maxHp * 0.35) ? (1 + b.dotExecute) : 1;
        e.hp -= (10 + b.burnDps) * execMult * dt;
        if (b.debuffSpread > 0 && Math.random() < dt * 1.2) {
          G.enemies.forEach(o => { if (o !== e && Math.hypot(o.x - e.x, o.y - e.y) < 90 + b.debuffSpread) o.burn = Math.max(o.burn, 2.2); });
        }
      }
      if (e.acid > 0) e.acid -= dt;
      if (e.slow > 0) e.slow -= dt;
      G.props.forEach(p => { if (p.t === 'lava' && Math.hypot(e.x - p.x, e.y - p.y) < p.r) { e.burn = 1.5; e.acid = 1.5; } });

      if (e.isPylon) {
        const own = G.enemies.find(o => o.id === e.ownerId);
        if (!own) { G.enemies.splice(i, 1); continue; }
        e.orbitAng += dt * 1.15;
        e.x = own.x + Math.cos(e.orbitAng) * e.orbitR; e.y = own.y + Math.sin(e.orbitAng) * e.orbitR;
        e.shootCd -= dt;
        if (e.shootCd <= 0) {
          e.shootCd = 2.6 * G.pen.bossCdMult;
          const a = Math.atan2(G.y - e.y, G.x - e.x);
          G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 215 * G.pen.spdMult, vy: Math.sin(a) * 215 * G.pen.spdMult });
        }
      } else if (e.stun > 0) {
        e.stun -= dt;
      } else {
        const a = Math.atan2(G.y - e.y, G.x - e.x), sp = e.spd * (e.slow > 0 ? (1 - Math.max(0.25, b.slowPct)) : 1);
        e.ang = a; e.turAng = a;
        e.x = Math.max(30, Math.min(WORLD_W - 30, e.x + Math.cos(a) * sp * dt));
        e.y = Math.max(30, Math.min(WORLD_H - 30, e.y + Math.sin(a) * sp * dt));
        if (!e.boss) resolveEnvCollision(e, e.r);
        if (e.boss) updateBossGimmicks(e, dt);

        e.shootCd -= dt;
        const distToPlayer = Math.hypot(G.x - e.x, G.y - e.y);
        if (e.shootCd <= 0 && distToPlayer < 650 && (e.boss || G.wave >= 3 || G.stageIdx >= 1)) {
          if (e.boss) {
            e.shootCd = (e.bossTier === 'final' ? (e.phase === 2 ? 0.95 : 1.25) : 1.35) * G.pen.bossCdMult;
            const spread = (e.bossTier === 'mid1' || e.bossTier === 'mid2') ? [-0.22, 0, 0.22] : [-0.32, -0.16, 0, 0.16, 0.32];
            spread.forEach(off => G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(a + off) * 240 * G.pen.spdMult, vy: Math.sin(a + off) * 240 * G.pen.spdMult }));
          } else {
            e.shootCd = 3.1;
            G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 225 * G.pen.spdMult, vy: Math.sin(a) * 225 * G.pen.spdMult });
          }
        }
        if (distToPlayer <= e.r + 18) {
          if (G.dashActive > 0 || b.ramDmg > 0) {
            hitEnemy(e, (52 * (1 + b.ramDmg)) * dt * 4, 'MOBILITY');
            e.x -= Math.cos(a) * 18; e.y -= Math.sin(a) * 18;
          }
          damagePlayer((e.boss ? 28 : 16) * dmgPow * G.diff.dmgM * G.pen.dmgMult * dt * (1 - Math.min(0.4, b.enemyWeaken)));
        }
      }

      if (e.hp <= 0) {
        G.kills++;
        spawnSparks(e.x, e.y, e.boss ? '#fbbf24' : (st.alien ? '#c084fc' : '#fb923c'), e.boss ? 26 : 10, e.boss ? 220 : 130);
        if (e.lastHitSrc === 'BLAST' && b.blastChain > 0) triggerExplosion(e.x, e.y, 58, 45 * (1 + b.blastChain), true, true);
        if ((e.burn > 0 || e.acid > 0) && b.corpseBlast > 0) triggerExplosion(e.x, e.y, 66, b.corpseBlast, true, true);
        if ((e.burn > 0 || e.acid > 0) && b.debuffHeal > 0) healPlayer(b.debuffHeal);
        if (b.acidPool > 0) G.mines.push({ x: e.x, y: e.y, r: 34 + b.acidPool, dmg: 18 + b.burnDps * 0.5, life: 3.0, zone: true });

        if (e.boss && e.bossTier === 'final') G.finalBossDead = true;
        if (e.boss && e.bossTier === 'elite') showToast(`🏆 10분 엘리트 보스 격파! 대량 고철 & 경험치 코어 획득!`, 3.5);
        if (e.boss && (e.bossTier === 'mid1' || e.bossTier === 'mid2')) showToast(`✅ 중간 보스 격파! 전술 보급 획득!`, 3.0);
        const xpDrop = e.boss ? (e.bossTier === 'final' ? 120 : e.bossTier === 'elite' ? 80 : 48) : (e.isPylon ? 18 : 8);
        const scDrop = e.boss ? (e.bossTier === 'final' ? 60 : e.bossTier === 'elite' ? 40 : 26) : (e.isPylon ? 10 : 3);
        G.orbs.push({ x: e.x, y: e.y, xp: xpDrop, sc: scDrop, big: !!e.boss });
        G.enemies.splice(i, 1);
      }
    }

    const magRad = G.baseMagRad + b.magRad;
    for (let i = G.orbs.length - 1; i >= 0; i--) {
      const o = G.orbs[i], d = Math.hypot(G.x - o.x, G.y - o.y);
      if (d < magRad) { o.x += (G.x - o.x) * 7.8 * dt; o.y += (G.y - o.y) * 7.8 * dt; }
      if (d < 22) {
        G.xp += o.xp * G.pen.resMult; G.scrap += Math.max(1, Math.round(o.sc * G.pen.resMult)); G.orbs.splice(i, 1);
        if (G.xp >= G.xpNeed) { G.xp -= G.xpNeed; G.playerLv++; G.xpNeed = Math.round(G.xpNeed * 1.24); openCombatLevelUp(); return; }
      }
    }

    for (let i = G.sparks.length - 1; i >= 0; i--) {
      const sp = G.sparks[i]; sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vx *= 0.94; sp.vy *= 0.94; sp.life -= dt;
      if (sp.life <= 0) G.sparks.splice(i, 1);
    }
    for (let i = G.fx.length - 1; i >= 0; i--) { G.fx[i].life -= dt; if (G.fx[i].life <= 0) G.fx.splice(i, 1); }
    if (G.hp <= 0) { G.hp = 0; state = 'gameover_anim'; podY = G.y - G.camY; bossBar.style.display = 'none'; showToast('🚨 차체 대파! T.A.C.-0 비상 사출 포드 발사!', 3.0); }
  }

  function update(rawDt) {
    if (toastTimer > 0) { toastTimer -= rawDt; if (toastTimer <= 0) toastEl.style.display = 'none'; }
    if (state === 'gameover_anim') {
      podY -= 260 * rawDt;
      if (podY < -40) {
        const earned = Math.round((5 + G.wave * 2.2 + G.stageIdx * 2.5) * G.diff.rwM);
        saved.samples += earned; saveMeta();
        const rec = G.challenge ? recordRanking(G, false) : null;
        state = 'over'; overlay.classList.remove('hidden');
        panel.innerHTML = `<h1>🚀 T.A.C.-0 블랙박스 비상 사출 완료</h1>
          <p class="sub">${G.challenge ? `🔥 극한 패널티 챌린지 (열기 ${G.pen.heat})` : `Stage ${G.stageIdx + 1} [${G.diff.name}]`} Wave ${G.wave}/${SUBWAVES}에서 사출 탈출했습니다. (총 처치 ${G.kills}기 · 회수 샘플 <b>+${earned}</b>)<br>
          ${rec ? `<span class="tier-pill t-${rec.tier}">${rec.tier} 티어</span> · 생존 기록 점수 <b style="color:#fde047">${rec.score.toLocaleString()}점</b> (${rec.penSummary}) — 랭킹보드에 자동 등록되었습니다!` : '지하 격납고 영구 보강으로 차체를 강화한 뒤 재도전하세요!'}</p>
          <div class="row">
            ${G.challenge ? '<button class="challenge" id="overRankBtn">🏆 랭킹보드 확인</button>' : ''}
            <button id="retryBtn">지하 격납고 귀환</button>
          </div>`;
        const or = document.getElementById('overRankBtn'); if (or) or.onclick = openRankingBoard;
        document.getElementById('retryBtn').onclick = showMenu;
      }
      return;
    }
    if (state !== 'play') return;
    const steps = saved.speed === 2 ? 2 : 1;
    for (let s = 0; s < steps; s++) { if (state !== 'play') break; stepSim(rawDt); }
    if (!G) return;
    const st = STAGES[G.stageIdx];
    const em = String(Math.floor(G.elapsed / 60)).padStart(2, '0'), es = String(Math.floor(G.elapsed % 60)).padStart(2, '0');
    xpFill.style.width = `${Math.min(100, (G.xp / G.xpNeed) * 100)}%`;
    tlFill.style.width = `${Math.min(100, (G.elapsed / TOTAL_RUN_SEC) * 100)}%`;
    document.getElementById('hStage').textContent = G.challenge ? `🔥 챌린지(열기${G.pen.heat}) W${G.wave}/${SUBWAVES}` : `S${st.s} [${G.diff.name}] W${G.wave}/${SUBWAVES}`;
    document.getElementById('hChassis').textContent = G.ch.name;
    document.getElementById('hHp').textContent = `HP ${Math.ceil(G.hp)}/${G.maxHp}`;
    document.getElementById('hLv').textContent = `LV.${G.playerLv}`;
    document.getElementById('hElapsed').textContent = `${em}:${es}`;
    document.getElementById('hTime').textContent = G.bossFlags.final ? 'FINAL' : `${Math.max(0, G.timeLeft).toFixed(0)}s`;
    document.getElementById('hDash').textContent = `${G.dashCharges}/${G.maxDash}`;
    document.getElementById('hScrap').textContent = G.scrap;
    document.getElementById('hSyn').textContent = G.fusions.size ? `✦융합 ${G.fusions.size}` : `특성 ${Object.keys(G.traitLvs).length}`;

    const activeBoss = G.enemies.find(e => e.boss && e.bossTier === 'final')
      || G.enemies.find(e => e.boss && e.bossTier === 'elite')
      || G.enemies.find(e => e.boss);
    if (activeBoss) {
      bossBar.style.display = 'block';
      const pct = Math.max(0, Math.min(100, (activeBoss.hp / activeBoss.maxHp) * 100));
      bossNameEl.textContent = activeBoss.bossName;
      const shTxt = activeBoss.shieldPct > 0 ? ` · 🛡 실드 -${Math.round(activeBoss.shieldPct * 100)}%` : (activeBoss.breakTimer > 0 ? ' · 💥 BREAK!' : '');
      bossStatusEl.textContent = `HP ${Math.ceil(activeBoss.hp)} / ${activeBoss.maxHp}${shTxt}`;
      bossHpFill.style.width = `${pct}%`;
      bossHpFill.style.background = activeBoss.shieldPct > 0
        ? 'linear-gradient(90deg,#38bdf8,#c084fc)'
        : (activeBoss.bossTier === 'final' ? 'linear-gradient(90deg,#f43f5e,#fbbf24)' : 'linear-gradient(90deg,#a855f7,#ec4899)');
      bossGimmickEl.textContent = activeBoss.gimmickState || (activeBoss.bossTier === 'mid1' || activeBoss.bossTier === 'mid2' ? '⚡ 중장갑 3연발 포격 패턴' : '');
    } else {
      bossBar.style.display = 'none';
    }
  }

  function getMasterFlags() {
    const b = G.build;
    if (!b) return 0;
    let f = b.hasLv5 ? 128 : 0;
    if (b.routePoints.MOBILITY >= 5) f |= 1;
    if (b.routePoints.BLAST >= 5) f |= 2;
    if (b.routePoints.MG >= 5) f |= 4;
    if (b.routePoints.MELEE >= 5) f |= 8;
    if (b.routePoints.SUPPORT >= 5) f |= 16;
    if (b.routePoints.SUMMON >= 5) f |= 32;
    if (b.routePoints.DEBUFF >= 5) f |= 64;
    return f;
  }

  function drawOpenFieldTerrain(st) {
    ctx.fillStyle = st.bg;
    ctx.fillRect(0, 0, W, H);
    if (!G) return;

    ctx.save();
    ctx.translate(-G.camX, -G.camY);

    ctx.fillStyle = st.patch;
    for (const p of G.terrain.patches) {
      if (p.x + p.rx < G.camX || p.x - p.rx > G.camX + W || p.y + p.ry < G.camY || p.y - p.ry > G.camY + H) continue;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.beginPath(); ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Broad Crossroad Network across 7200×5400
    ctx.fillStyle = st.road;
    ctx.fillRect(0, WORLD_H / 2 - 48, WORLD_W, 96);
    ctx.fillRect(WORLD_W / 2 - 48, 0, 96, WORLD_H);
    ctx.strokeStyle = 'rgba(251,191,36,0.16)';
    ctx.setLineDash([24, 18]); ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, WORLD_H / 2); ctx.lineTo(WORLD_W, WORLD_H / 2);
    ctx.moveTo(WORLD_W / 2, 0); ctx.lineTo(WORLD_W / 2, WORLD_H);
    ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;

    ctx.strokeStyle = st.grid;
    const startGx = Math.floor(G.camX / 80) * 80, startGy = Math.floor(G.camY / 80) * 80;
    ctx.beginPath();
    for (let x = startGx; x <= G.camX + W + 80; x += 80) { ctx.moveTo(x, G.camY); ctx.lineTo(x, G.camY + H); }
    for (let y = startGy; y <= G.camY + H + 80; y += 80) { ctx.moveTo(G.camX, y); ctx.lineTo(G.camX + W, y); }
    ctx.stroke();

    for (const c of G.terrain.craters) {
      if (c.x + c.r < G.camX || c.x - c.r > G.camX + W || c.y + c.r < G.camY || c.y - c.r > G.camY + H) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r * 0.72, 0, Math.PI * 2); ctx.stroke();
    }

    // Subtle ground footprint rings under 3D environment landmarks
    for (const eo of G.envObjs) {
      if (eo.x + eo.r < G.camX || eo.x - eo.r > G.camX + W || eo.y + eo.r < G.camY || eo.y - eo.r > G.camY + H) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      ctx.beginPath(); ctx.ellipse(eo.x, eo.y + 4, eo.r * 0.9, eo.r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
    }

    for (const tr of G.treads) {
      const a = (tr.life / tr.max) * 0.34;
      ctx.save(); ctx.translate(tr.x, tr.y); ctx.rotate(tr.ang);
      ctx.fillStyle = `rgba(10,12,10,${a.toFixed(3)})`;
      ctx.fillRect(-5, -13, 10, 4); ctx.fillRect(-5, 9, 10, 4);
      ctx.restore();
    }

    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 4; ctx.setLineDash([20, 14]);
    ctx.strokeRect(20, 20, WORLD_W - 40, WORLD_H - 40);
    ctx.setLineDash([]); ctx.lineWidth = 1;
    ctx.restore();
  }

  function drawProp(p) {
    if (p.x + p.r + 24 < G.camX || p.x - p.r - 24 > G.camX + W || p.y + p.r + 24 < G.camY || p.y - p.r - 24 > G.camY + H) return;
    ctx.save(); ctx.translate(p.x, p.y);
    if (p.t === 'lava') {
      const grad = ctx.createRadialGradient(0, 0, p.r * 0.15, 0, 0, p.r);
      grad.addColorStop(0, 'rgba(254,215,102,0.55)'); grad.addColorStop(0.55, 'rgba(234,88,12,0.38)'); grad.addColorStop(1, 'rgba(67,20,7,0.08)');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
    } else if (p.t === 'grav') {
      ctx.strokeStyle = 'rgba(56,189,248,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(56,189,248,0.10)'; ctx.fill();
    } else if (p.t === 'vent') {
      const open = G.ventOpen > 3.5;
      ctx.fillStyle = open ? 'rgba(217,70,239,0.34)' : 'rgba(51,65,85,0.45)';
      ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = open ? '#e879f9' : '#64748b'; ctx.lineWidth = 2.5; ctx.stroke();
    } else if (p.t === 'drum') {
      ctx.fillStyle = '#b91c1c'; ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, p.r - 4, 0, Math.PI * 2); ctx.stroke();
    } else if (p.t === 'wreck') {
      ctx.rotate(p.rot || 0.3);
      ctx.fillStyle = '#334155'; ctx.fillRect(-22, -15, 44, 30);
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.5; ctx.strokeRect(-22, -15, 44, 30);
      ctx.fillStyle = '#475569'; ctx.fillRect(-10, -9, 18, 18);
    } else if (p.t === 'mine') {
      ctx.fillStyle = '#451a03'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
      const blink = p.arm > 0 ? (Math.floor(animTime * 16) % 2 === 0) : (Math.floor(animTime * 3) % 2 === 0);
      ctx.fillStyle = p.arm > 0 ? (blink ? '#fef08a' : '#ef4444') : (blink ? '#ef4444' : '#7f1d1d');
      ctx.beginPath(); ctx.arc(0, 0, 4.2, 0, Math.PI * 2); ctx.fill();
    } else if (p.t === 'emp') {
      ctx.fillStyle = '#0e7490'; ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, p.r + Math.sin(animTime * 9) * 3, 0, Math.PI * 2); ctx.stroke();
    } else if (p.t === 'crystal') {
      ctx.fillStyle = '#7e22ce'; ctx.beginPath();
      ctx.moveTo(0, -p.r); ctx.lineTo(p.r * 0.78, -p.r * 0.2); ctx.lineTo(p.r * 0.55, p.r * 0.85); ctx.lineTo(-p.r * 0.65, p.r * 0.75); ctx.lineTo(-p.r * 0.8, -p.r * 0.25);
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#e9d5ff'; ctx.lineWidth = 1.6; ctx.stroke();
    }
    ctx.restore();
  }

  function drawBullet(bl) {
    if (bl.x < G.camX - 40 || bl.x > G.camX + W + 40 || bl.y < G.camY - 40 || bl.y > G.camY + H + 40) return;
    const a = Math.atan2(bl.vy, bl.vx);
    ctx.save(); ctx.translate(bl.x, bl.y); ctx.rotate(a);
    if (bl.wave) {
      ctx.strokeStyle = bl.boosted ? '#e879f9' : '#38bdf8'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.arc(-4, 0, bl.r, -0.95, 0.95); ctx.stroke();
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(-2, 0, bl.r * 0.86, -0.75, 0.75); ctx.stroke();
    } else if (bl.kind === 'shell' || bl.aoe > 0) {
      const grad = ctx.createLinearGradient(-20, 0, 8, 0);
      grad.addColorStop(0, 'rgba(251,146,60,0)'); grad.addColorStop(1, bl.boosted ? '#e879f9' : '#fb923c');
      ctx.fillStyle = grad; ctx.fillRect(-20, -3.5, 22, 7);
      ctx.fillStyle = '#eab308';
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(2, -4.5); ctx.lineTo(-6, -4.5); ctx.lineTo(-6, 4.5); ctx.lineTo(2, 4.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(6, 0, 2.5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = bl.boosted ? '#e879f9' : (bl.kind === 'ally' ? '#34d399' : '#fde047');
      ctx.lineWidth = bl.boosted ? 3.5 : 2.6;
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(5, 0); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(4, 0, 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawEnemyBullet(eb) {
    if (eb.x < G.camX - 20 || eb.x > G.camX + W + 20 || eb.y < G.camY - 20 || eb.y > G.camY + H + 20) return;
    const a = Math.atan2(eb.vy, eb.vx);
    ctx.save(); ctx.translate(eb.x, eb.y); ctx.rotate(a);
    ctx.fillStyle = 'rgba(244,63,94,0.35)'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.ellipse(0, 0, 6.2, 3.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe4e6'; ctx.beginPath(); ctx.arc(1.5, 0, 2.0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawMinimap() {
    if (!G) return;
    const mw = 168, mh = 126, mx = W - mw - 14, my = H - mh - 14;
    const sx = mw / WORLD_W, sy = mh / WORLD_H;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 16, 24, 0.86)'; ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5; ctx.strokeRect(mx, my, mw, mh);
    ctx.strokeStyle = 'rgba(56,189,248,0.14)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(mx + mw / 2, my); ctx.lineTo(mx + mw / 2, my + mh); ctx.moveTo(mx, my + mh / 2); ctx.lineTo(mx + mw, my + mh / 2); ctx.stroke();

    // 3D Environment landmarks
    ctx.fillStyle = 'rgba(148,163,184,0.42)';
    for (const eo of G.envObjs) ctx.fillRect(mx + eo.x * sx - 1, my + eo.y * sy - 1, 2, 2);

    // Viewport box
    ctx.strokeStyle = 'rgba(226,232,240,0.5)';
    ctx.strokeRect(mx + G.camX * sx, my + G.camY * sy, W * sx, H * sy);

    for (const e of G.enemies) {
      const ex = mx + e.x * sx, ey = my + e.y * sy;
      if (e.boss) {
        const pulse = 3.8 + Math.sin(animTime * 8) * 1.4;
        ctx.fillStyle = e.bossTier === 'final' ? '#f43f5e' : '#c084fc';
        ctx.beginPath(); ctx.arc(ex, ey, pulse, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1; ctx.stroke();
      } else if (!e.isPylon) {
        ctx.fillStyle = '#fb7185'; ctx.fillRect(ex - 1, ey - 1, 2, 2);
      }
    }

    const px = mx + G.x * sx, py = my + G.y * sy;
    ctx.save(); ctx.translate(px, py); ctx.rotate(G.ang);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-3.5, -3.2); ctx.lineTo(-2, 0); ctx.lineTo(-3.5, 3.2); ctx.closePath(); ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#94a3b8'; ctx.font = '600 9.5px -apple-system, sans-serif';
    ctx.fillText(`7200×5400  ${Math.round(G.x)},${Math.round(G.y)}`, mx + 6, my + 12);
    ctx.restore();
  }

  function draw(dt) {
    const st = G ? STAGES[G.stageIdx] : STAGES[0], alien = st?.alien;
    drawOpenFieldTerrain(st);
    if (!G) { if (glRenderer) glRenderer.clear(); return; }

    ctx.save();
    ctx.translate(-G.camX, -G.camY);

    if (st.gim === 'train') {
      const railY = WORLD_H / 2;
      ctx.fillStyle = '#272c33'; ctx.fillRect(G.camX, railY - 26, W, 52);
      ctx.fillStyle = '#4b3f35';
      for (let tx = Math.floor(G.camX / 24) * 24; tx < G.camX + W + 24; tx += 24) ctx.fillRect(tx, railY - 22, 6, 44);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(G.camX, railY - 16); ctx.lineTo(G.camX + W, railY - 16); ctx.moveTo(G.camX, railY + 16); ctx.lineTo(G.camX + W, railY + 16); ctx.stroke(); ctx.lineWidth = 1;
      if (G.trainWarn > 0) { ctx.fillStyle = 'rgba(239,68,68,0.28)'; ctx.fillRect(G.camX, railY - 30, W, 60); }
      if (G.trainTimer <= 0) {
        ctx.fillStyle = 'rgba(254,240,138,0.22)';
        ctx.beginPath(); ctx.moveTo(G.trainX + 110, railY - 12); ctx.lineTo(G.trainX + 260, railY - 46); ctx.lineTo(G.trainX + 260, railY + 46); ctx.lineTo(G.trainX + 110, railY + 12); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#475569'; ctx.fillRect(G.trainX - 110, railY - 24, 220, 48);
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2; ctx.strokeRect(G.trainX - 110, railY - 24, 220, 48);
      }
    }

    if (st.gim === 'lens') {
      [0, Math.PI].forEach(o => {
        const lx = G.x + Math.cos(G.lensAng + o) * 185, ly = G.y + Math.sin(G.lensAng + o) * 140;
        ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(lx, ly, 36, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(lx, ly, 24, animTime * 3, animTime * 3 + Math.PI * 1.4); ctx.stroke();
        ctx.lineWidth = 1;
      });
    }

    // Toxic / Nano Aura visual ring
    if (G.build && G.build.toxicAura > 0) {
      ctx.strokeStyle = 'rgba(74,222,128,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(G.x, G.y, 85 + G.build.toxicAura, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(74,222,128,0.06)'; ctx.fill(); ctx.lineWidth = 1;
    }

    G.props.forEach(drawProp);

    G.telegraphs.forEach(tg => {
      const prog = 1 - Math.max(0, tg.timer / tg.max);
      if (tg.t === 'vortex') {
        ctx.strokeStyle = 'rgba(34,211,238,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r * (1 - prog * 0.35), 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(168,85,247,0.16)'; ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r * 0.72, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 1;
      } else if (tg.t === 'strike') {
        ctx.fillStyle = `rgba(244,63,94,${0.15 + prog * 0.3})`; ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r * prog, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1;
      }
    });

    G.beams.forEach(bm => {
      for (let k = 0; k < 4; k++) {
        const a = bm.baseAng + k * (Math.PI / 2), ex = bm.x + Math.cos(a) * bm.len, ey = bm.y + Math.sin(a) * bm.len;
        ctx.save();
        if (bm.warn > 0) { ctx.setLineDash([8, 6]); ctx.strokeStyle = 'rgba(251,191,36,0.78)'; ctx.lineWidth = 2.5; }
        else { ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(bm.x, bm.y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 4; }
        ctx.beginPath(); ctx.moveTo(bm.x, bm.y); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.restore();
      }
    });

    G.mines.forEach(m => {
      if (!m.zone && glRenderer) return;
      ctx.fillStyle = m.zone ? 'rgba(251,146,60,0.24)' : 'rgba(239,68,68,0.45)';
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
    });

    if (!glRenderer) {
      G.orbs.forEach(o => {
        if (o.x < G.camX - 20 || o.x > G.camX + W + 20 || o.y < G.camY - 20 || o.y > G.camY + H + 20) return;
        const sz = o.big ? 8 : 5;
        ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(animTime * 2.2);
        ctx.fillStyle = o.big ? '#fbbf24' : '#38bdf8';
        ctx.beginPath(); ctx.moveTo(0, -sz); ctx.lineTo(sz * 0.75, 0); ctx.lineTo(0, sz); ctx.lineTo(-sz * 0.75, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.arc(0, 0, sz * 0.32, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });

      G.allies.forEach(al => {
        ctx.save(); ctx.translate(al.x, al.y); ctx.rotate(G.turAng);
        ctx.fillStyle = G.build.droneDouble > 0 ? '#38bdf8' : '#10b981';
        ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#ecfdf5'; ctx.lineWidth = 1; ctx.stroke();
        ctx.restore();
      });
    }

    G.enemies.forEach(e => {
      if (e.isPylon) {
        const own = G.enemies.find(o => o.id === e.ownerId);
        if (own) { ctx.strokeStyle = 'rgba(34,211,238,0.58)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(own.x, own.y); ctx.lineTo(e.x, e.y); ctx.stroke(); ctx.lineWidth = 1; }
      }
      if (e.boss && e.shieldPct > 0) { ctx.strokeStyle = 'rgba(56,189,248,0.78)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 14, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1; }
      if (e.burn > 0 || e.acid > 0) { ctx.strokeStyle = 'rgba(251,146,60,0.78)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 5, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1; }
    });

    if (glRenderer) {
      glRenderer.syncAndRender(G, dt * (saved.speed === 2 ? 2 : 1), animTime, getMasterFlags(), !!alien, G.camX, G.camY);
    } else {
      G.bullets.forEach(drawBullet);
      G.eBullets.forEach(drawEnemyBullet);
    }

    G.sparks.forEach(sp => {
      ctx.globalAlpha = Math.max(0, sp.life / sp.max); ctx.fillStyle = sp.col;
      ctx.fillRect(sp.x - sp.sz / 2, sp.y - sp.sz / 2, sp.sz, sp.sz);
    });
    ctx.globalAlpha = 1;

    G.fx.forEach(f => {
      const alpha = Math.max(0, f.life / f.max);
      if (glRenderer && f.t === 'beam') return;
      ctx.globalAlpha = (glRenderer && f.t === 'ring') ? alpha * 0.24 : alpha;
      ctx.strokeStyle = f.col; ctx.lineWidth = f.t === 'slash' ? 6 : 3;
      if (f.t === 'beam') { ctx.beginPath(); ctx.moveTo(f.x, G.camY); ctx.lineTo(f.x, f.y); ctx.stroke(); }
      else if (f.t === 'arc') { ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(f.x1, f.y1); ctx.lineTo((f.x1 + f.x2) / 2 + (Math.random() - 0.5) * 18, (f.y1 + f.y2) / 2 + (Math.random() - 0.5) * 18); ctx.lineTo(f.x2, f.y2); ctx.stroke(); }
      else {
        const r = f.t === 'ring' ? f.r * (0.45 + 0.55 * (1 - f.life / f.max)) : f.r;
        ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.lineWidth = 1; ctx.globalAlpha = 1;
    });

    ctx.restore();
    drawMinimap();
    if (state === 'gameover_anim') {
      const sx = G.x - G.camX;
      ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(sx, podY, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f97316'; ctx.fillRect(sx - 4, podY + 10, 8, 16);
    }
  }

  let last = performance.now();
  function loop(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; update(dt); draw(dt); requestAnimationFrame(loop); }
  showMenu(); requestAnimationFrame(loop);
})();
