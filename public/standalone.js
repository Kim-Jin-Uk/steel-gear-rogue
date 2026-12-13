(() => {
  if (window.__SGR_V17__) return;
  window.__SGR_V17__ = true;

  const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  const glCanvas = document.getElementById('gl3d');
  const overlay = document.getElementById('overlay'), panel = document.getElementById('panel');
  const toastEl = document.getElementById('toast'), xpFill = document.getElementById('xpfill');
  const tlFill = document.getElementById('tlfill'), spdBtn = document.getElementById('spdBtn'), jumpBtn = document.getElementById('jumpBtn');
  const bossBar = document.getElementById('bossBar'), bossNameEl = document.getElementById('bossName');
  const bossStatusEl = document.getElementById('bossStatus'), bossHpFill = document.getElementById('bossHpFill'), bossGimmickEl = document.getElementById('bossGimmick');

  const W = canvas.width, H = canvas.height;
  const WORLD_W = 3200, WORLD_H = 2400; // Open-Field Battlefield

  // UI Helper fallback in case icons.js isn't loaded
  const UI = window.SGR_UI || {
    RARITIES: {
      common: { id: 'common', label: '일반', color: '#94a3b8', bg: 'rgba(148,163,184,.16)', border: '#475569', mult: 1.0, stars: '★' },
      rare: { id: 'rare', label: '희귀', color: '#38bdf8', bg: 'rgba(56,189,248,.18)', border: '#0284c7', mult: 1.35, stars: '★★' },
      epic: { id: 'epic', label: '영웅', color: '#c084fc', bg: 'rgba(192,132,252,.18)', border: '#9333ea', mult: 1.75, stars: '★★★' },
      legendary: { id: 'legendary', label: '전설', color: '#fbbf24', bg: 'rgba(251,191,36,.20)', border: '#d97706', mult: 2.25, stars: '★★★★' },
      mythic: { id: 'mythic', label: '외계 신화', color: '#f472b6', bg: 'rgba(244,114,182,.22)', border: '#db2777', mult: 2.6, stars: '✦✦✦✦✦' }
    },
    rollRarity: () => ({ id: 'common', label: '일반', color: '#94a3b8', bg: 'rgba(148,163,184,.16)', border: '#475569', mult: 1.0, stars: '★' }),
    iconHtml: () => '',
    rarityBadgeHtml: (r, ex) => `<span class="badge">${r.label || r}${ex ? ' · ' + ex : ''}</span>`
  };

  let glRenderer = null;
  try { if (window.SGR3D_HQ && glCanvas) glRenderer = new window.SGR3D_HQ.GameRenderer(glCanvas, W, H); } catch (e) { console.warn('WebGL fallback:', e); }

  const defaultSave = { samples: 35, hp: 0, aspd: 0, scrap: 0, repair: 0, trait: 'vanguard', unlocked: ['S1_easy'], cleared: [], selStage: 0, selDiff: 'easy', speed: 1, devAll: false };
  const saved = Object.assign({}, defaultSave, JSON.parse(localStorage.getItem('sgr_meta_v14') || '{}'));
  function saveMeta() { localStorage.setItem('sgr_meta_v14', JSON.stringify(saved)); }

  const DIFFS = {
    easy: { id: 'easy', name: '쉬움', hpM: 1.0, dmgM: 1.0, spM: 1.0, rwM: 1.0 },
    normal: { id: 'normal', name: '보통', hpM: 1.45, dmgM: 1.35, spM: 1.2, rwM: 1.6 },
    hard: { id: 'hard', name: '어려움', hpM: 2.1, dmgM: 1.75, spM: 1.4, rwM: 2.5 }
  };

  const META_DEFS = [
    { k: 'hp', icon: 'fortress', rarity: 'common', name: '보강 장갑 용접', max: 5, cost: 10, unit: '+4% HP (최대 +20%)' },
    { k: 'aspd', icon: 'overclock', rarity: 'rare', name: 'T.A.C.-0 연산 오버클럭', max: 5, cost: 10, unit: '+3% 공속 (최대 +15%)' },
    { k: 'scrap', icon: 'scavenger', rarity: 'rare', name: '자력 고철 회수기', max: 4, cost: 12, unit: '초기고철 +5·자석 (최대 +20)' },
    { k: 'repair', icon: 'heal', rarity: 'epic', name: '야전 용접 효율화', max: 3, cost: 12, unit: '수리량 +10% (최대 +30%)' }
  ];

  // Graded Traits with SVG Icons
  const TRAITS = [
    { id: 'fortress', rarity: 'common', icon: 'fortress', name: '방벽 장갑 코어', desc: '최대 HP +24 · 피격 피해 8% 경감' },
    { id: 'vanguard', rarity: 'rare', icon: 'vanguard', name: '선제 화력 코어', desc: '모든 무장 공격력 +14%' },
    { id: 'overboost', rarity: 'rare', icon: 'overboost', name: '과충전 부스터 코어', desc: '부스터 쿨타임 -20% · 이동속도 +10' },
    { id: 'scavenger', rarity: 'rare', icon: 'scavenger', name: '스캐빈저 회수 코어', desc: '시작 고철 +18 · 자석 반경 +50' },
    { id: 'overclock', rarity: 'epic', icon: 'overclock', name: 'T.A.C.-0 오버클럭', desc: '연사속도 +12% · 이동속도 +14' },
    { id: 'singularity', rarity: 'legendary', icon: 'singularity', name: '특이점 동력 코어', desc: '공격력 +12% · 최대 HP +20 · 치명타 15%' }
  ];

  const CHASSIS = [
    { id: 'mk1', name: 'MK-I 스탠다드', mode: 'cannon', livery: '올리브 드랩 군용 도색', hp: 145, spd: 196, dashCd: 3.0, aoe: 1.0, reroll: 1, startR: 'BLAST', desc: '360° 자동 주포 · 무료 리롤 +1' },
    { id: 'titan', name: '타이탄 시즈', mode: 'siege', livery: '포레스트 위장 · 경계줄', hp: 205, spd: 162, dashCd: 3.5, aoe: 1.35, reroll: 0, startR: 'BLAST', desc: '2연장 광역 고폭 시즈포 · 폭발 1.35배' },
    { id: 'vulcan', name: '벌컨 랩터', mode: 'gatling', livery: '사막 탄 위장 도색', hp: 118, spd: 244, dashCd: 2.1, aoe: 1.0, reroll: 0, startR: 'MG', desc: '쿼드 개틀링 고속 연사 · BLAST 시 5타 폭발탄' },
    { id: 'durandal', name: '듀란달 블레이드', mode: 'blade', livery: '전술 네이비 · 올리브', hp: 168, spd: 216, dashCd: 2.4, aoe: 1.15, reroll: 0, startR: 'MELEE', desc: '360° 플라즈마 포신대검 · 탄환 패링' },
    { id: 'aegis', name: '이지스 커맨더', mode: 'command', livery: '지휘 올리브 · 골드', hp: 138, spd: 190, dashCd: 2.9, aoe: 1.1, reroll: 0, startR: 'SUMMON', desc: '시작 드론 2기 + 전술 폭격 기본 보유' }
  ];

  const ROUTE_META = {
    BLAST: { name: '범위형 (고폭)', unlock: '대구경 고폭 모듈 용접 (Lv.1)', master: '시즈 저거너트 포탑', mDesc: '4타마다 전역 지진 충격파' },
    DEBUFF: { name: '디버프형 (소이·부식)', unlock: '화학 소이 분사기 용접 (Lv.1)', master: '연금술 반응로 배기관', mDesc: '다중 디버프 원소 붕괴 폭발' },
    MG: { name: '보조무기형 (개틀링)', unlock: '동축 개틀링 포드 용접 (Lv.1)', master: '쿼드 벌컨 오버드라이브', mDesc: '100% 관통 풀연사' },
    MELEE: { name: '근접전형 (포신검)', unlock: '초경합금 포신 블레이드 용접 (Lv.1)', master: '엑스칼리버 고주파 대검', mDesc: '관통 검기 발사 & 탄환 반사' },
    MOBILITY: { name: '기동형 (충각·궤도)', unlock: '스파이크 충각 도저 용접 (Lv.1)', master: '트윈 제트 애프터버너', mDesc: '부스터 2스택 & 화염 궤적' },
    SUMMON: { name: '소환계열 (강습 분대)', unlock: '강습 보병 해치 용접 (Lv.1)', master: '이동식 기갑 사령부', mDesc: '정예 분대 가속 & 피해 흡수' },
    SUPPORT: { name: '지원형 (폭격·레이저)', unlock: '전술 폭격 레이더 용접 (Lv.1)', master: '전술 위성 업링크 안테나', mDesc: '폭격 2연속 투하 & 보스 마킹' }
  };

  const ALIEN_MODS = [
    { r: 'BLAST', name: '중력자 붕괴 탄두', desc: '[외계 초기술] 범위 루트 +1 Lv & 폭발력 증폭' },
    { r: 'DEBUFF', name: '나노 분자 침식장', desc: '[외계 초기술] 디버프 루트 +1 Lv & 침식 증폭' },
    { r: 'MG', name: '위상 플라즈마 발칸', desc: '[외계 초기술] 보조무기 루트 +1 Lv & 탄속 가속' },
    { r: 'MELEE', name: '차원 절단 플라즈마 대검', desc: '[외계 초기술] 근접 루트 +1 Lv & 참격 확장' },
    { r: 'MOBILITY', name: '반중력 워프 스러스터', desc: '[외계 초기술] 기동 루트 +1 Lv & 속도 +20' },
    { r: 'SUMMON', name: '제노 스웜 자율 드론', desc: '[외계 초기술] 소환 루트 +1 Lv & 드론 화력 강화' },
    { r: 'SUPPORT', name: '모선 해킹 수직 레이저', desc: '[외계 초기술] 지원 루트 +1 Lv & 궤도 레이저' }
  ];

  const RELICS = [
    { id: 'rel_armor', rarity: 'epic', icon: 'fortress', name: '반응 장갑 블록 (유물)', desc: '최대 HP +40 및 즉시 회복' },
    { id: 'rel_over', rarity: 'legendary', icon: 'crit', name: '고출력 급탄기 (유물)', desc: '모든 무장 피해량 +20% · 치명타 +6%' },
    { id: 'rel_mag', rarity: 'epic', icon: 'scavenger', name: '초전도 회수 코일 (유물)', desc: '코어·고철 자석 반경 +65%' }
  ];

  const SYNERGIES = [
    { id: 'F1', icon: '💥', name: '폭쇄 해머', a: 'BLAST', b: 'MELEE', desc: '참격 적중 시 영거리 폭발 동시 격발' },
    { id: 'F2', icon: '🔥', name: '소이 탄막', a: 'MG', b: 'DEBUFF', desc: '기관총 화상·부식 탄두 적용' },
    { id: 'F3', icon: '☢', name: '열압력 재앙', a: 'BLAST', b: 'DEBUFF', desc: '폭발 지점에 화염·산성 장판 생성' },
    { id: 'F4', icon: '⚡', name: '기병 돌격', a: 'MOBILITY', b: 'MELEE', desc: '부스터 돌진 시 360° 회전 참격 발동' },
    { id: 'F5', icon: '🛡', name: '기계화 강습', a: 'MOBILITY', b: 'SUMMON', desc: '소환 분대 기동·연사 가속 공유' },
    { id: 'F6', icon: '🛰', name: '합동 화력 유도', a: 'SUMMON', b: 'SUPPORT', desc: '소환 사격마다 지원 폭격 쿨 가속' }
  ];

  // Biome visual palettes for Open-Field Terrain
  const STAGES = [
    { s: 1, alien: false, gim: 'wreck', gName: '전차 잔해 엄폐물', title: '잿더미의 기동', elite: '강철 지휘전차 볼트', boss: '스캐빈저 렉스', bg: '#21251f', patch: '#2c3128', road: '#3a3e34', grid: 'rgba(180,190,150,0.07)' },
    { s: 2, alien: false, gim: 'drum', gName: '연쇄 유폭 드럼통', title: '약탈자의 보급창', elite: '화염 중장갑 가드', boss: '인페르노 볼크', bg: '#27231c', patch: '#342e24', road: '#443c2f', grid: 'rgba(210,185,130,0.07)' },
    { s: 3, alien: false, gim: 'train', gName: '고속 군수열차 선로', title: '강철 궤도 차단작전', elite: '장갑 선로 파수꾼', boss: '열차포 베히모스', bg: '#1e2422', patch: '#29322f', road: '#394240', grid: 'rgba(155,180,170,0.07)' },
    { s: 4, alien: false, gim: 'mine', gName: '매설 대전차 지뢰밭', title: '지그프리트 철벽', elite: '요새화 포격 지휘기', boss: '다포탑 카이저 벨트', bg: '#222320', patch: '#2d2f2a', road: '#3f4039', grid: 'rgba(170,175,160,0.07)' },
    { s: 5, alien: false, gim: 'lava', gName: '고열 쇳물 배수로', title: '검은 용광로 수도', elite: '용광로 수호 기병', boss: '발키리 오토마타', bg: '#211818', patch: '#2f1f1d', road: '#422c29', grid: 'rgba(240,120,80,0.08)' },
    { s: 6, alien: true, gim: 'emp', gName: '시드 코어 전자기 기둥', title: '심연의 태엽', elite: '그래비톤 선봉 센티넬', boss: '아이젠하르트 네메시스', bg: '#141526', patch: '#1e1f38', road: '#2a2c4f', grid: 'rgba(120,160,255,0.08)' },
    { s: 7, alien: true, gim: 'crystal', gName: '외계 프리즘 수정', title: '결정화된 대지', elite: '프리즘 중력 센티넬', boss: '테라-리퍼 Mk.I', bg: '#181128', patch: '#24183b', road: '#332252', grid: 'rgba(192,132,252,0.09)' },
    { s: 8, alien: true, gim: 'grav', gName: '성층권 반중력 벨트', title: '성층권 수확탑', elite: '그래비톤 센티넬 프라임', boss: '그래비톤 오버로드', bg: '#101b2a', patch: '#17273c', road: '#223a54', grid: 'rgba(56,189,248,0.09)' },
    { s: 9, alien: true, gim: 'vent', gName: '진공 방열 해치', title: '강철 성운의 갑판', elite: '성운 궤도 센티넬', boss: '이지스 프리즘', bg: '#141224', patch: '#1f1b36', road: '#2d274d', grid: 'rgba(168,85,247,0.09)' },
    { s: 10, alien: true, gim: 'lens', gName: '특이점 중력 렌즈', title: '특이점 분쇄', elite: '차원 관문 센티넬', boss: '아르콘 프라임', bg: '#120d22', patch: '#1e1538', road: '#301d54', grid: 'rgba(232,121,249,0.10)' }
  ];

  // 20-Minute (1200s) Run Structure & Boss Schedule
  const SUBWAVES = 10, WAVE_DUR = 120, TOTAL_RUN_SEC = SUBWAVES * WAVE_DUR;
  const BOSS_TIMES = { mid1: 300, elite: 600, mid2: 900, final: 1200 };

  function syncSpeedBtn() {
    spdBtn.textContent = saved.speed === 2 ? '⏩ 2.0x (10분)' : '⏩ 1.0x (20분)';
    spdBtn.classList.toggle('fast', saved.speed === 2);
  }
  function toggleSpeed() {
    saved.speed = saved.speed === 1 ? 2 : 1;
    saveMeta(); syncSpeedBtn();
    showToast(saved.speed === 2 ? '⏩ 2.0x 고속 전투 활성화 (물리 판정 동일 · 약 10분 완주)' : '▶ 1.0x 표준 전투 속도 (약 20분 완주)', 2.0);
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
    G.wave = next.wave;
    G.elapsed = next.t;
    G.timeLeft = Math.max(2, next.wave * WAVE_DUR - next.t);
    showToast(`⏭ [테스트 점프] ${next.label} 직전으로 이동!`, 2.2);
  };

  const keys = {};
  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'Tab' || e.code === 'KeyF') { e.preventDefault(); toggleSpeed(); }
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

  // Deterministic PRNG for Open-Field Terrain
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function generateTerrain(stageIdx) {
    const rng = mulberry32(1337 + stageIdx * 97);
    const patches = [], craters = [], rocks = [];
    for (let i = 0; i < 42; i++) {
      patches.push({
        x: 120 + rng() * (WORLD_W - 240),
        y: 120 + rng() * (WORLD_H - 240),
        rx: 70 + rng() * 140,
        ry: 48 + rng() * 110,
        rot: rng() * Math.PI
      });
    }
    for (let i = 0; i < 36; i++) {
      craters.push({
        x: 100 + rng() * (WORLD_W - 200),
        y: 100 + rng() * (WORLD_H - 200),
        r: 16 + rng() * 34
      });
    }
    for (let i = 0; i < 54; i++) {
      rocks.push({
        x: 80 + rng() * (WORLD_W - 160),
        y: 80 + rng() * (WORLD_H - 160),
        w: 14 + rng() * 26,
        h: 10 + rng() * 20,
        rot: rng() * Math.PI
      });
    }
    return { patches, craters, rocks };
  }

  function showMenu() {
    state = 'menu'; overlay.classList.remove('hidden'); bossBar.style.display = 'none';
    if (glRenderer) glRenderer.clear();
    jumpBtn.style.display = saved.devAll ? 'inline-block' : 'none';
    if (!isUnlocked(saved.selStage + 1, saved.selDiff)) { saved.selStage = 0; saved.selDiff = 'easy'; }
    if (!TRAITS.some(t => t.id === saved.trait)) saved.trait = 'vanguard';
    const curSt = STAGES[saved.selStage];

    panel.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
        <h1>STEEL GEAR ROGUE v1.7 — 군용 위장 3D · 오픈필드 · 등급 특성</h1>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <a class="btnlink sec" href="./3d_viewer/viewer_3d_sgr00.html" target="_blank">🧊 아군 3D 뷰어</a>
          <a class="btnlink sec" href="./3d_viewer/viewer_3d_enemies_and_bosses.html" target="_blank">👾 보스 3D 뷰어</a>
          <button class="sec" id="devBtn">${saved.devAll ? '🔓 테스트 전체해금 ON' : '🔒 정규 해금 모드'}</button>
        </div>
      </div>
      <p class="sub">광활한 <b>3200×2400 오픈필드</b> + 전술 미니맵 · 군용 위장 도색 PBR 3D · 5단계 특성 등급 · <b>05/10/15/20분 보스 기믹</b></p>
      <h2>🗺 1. 작전 스테이지 &amp; 난이도 선택 (현재 선택: <span style="color:#7dd3fc">Stage ${curSt.s} ${curSt.title} [${DIFFS[saved.selDiff].name}]</span>)</h2>
      <div class="sgrid">${STAGES.map((st, idx) => `<div class="scard"><h4>S${st.s}. ${st.title}</h4><div class="dbtns">${['easy', 'normal', 'hard'].map(d => {
        const unl = isUnlocked(st.s, d), clr = isCleared(st.s, d), sel = saved.selStage === idx && saved.selDiff === d;
        return `<button class="dbtn ${sel ? 'sel' : ''} ${clr ? 'cleared' : ''} ${!unl ? 'locked' : ''}" data-s="${idx}" data-d="${d}">${DIFFS[d].name}${clr ? '✓' : ''}</button>`;
      }).join('')}</div></div>`).join('')}</div>

      <h2>🔧 2. 지하 격납고 영구 보강 (보유 샘플: <span style="color:#38bdf8">${saved.samples}</span>)</h2>
      <div class="grid">${META_DEFS.map(m => `<div class="card r-${m.rarity}" data-meta="${m.k}">
        <div class="card-head">${UI.iconHtml(m.icon, 34)}<div class="card-head-text">${UI.rarityBadgeHtml(m.rarity, `Rank ${saved[m.k]}/${m.max}`)}<h3>${m.name}</h3></div></div>
        <p>${m.unit} · ${saved[m.k] >= m.max ? 'CAP 도달' : '샘플 ' + m.cost}</p>
      </div>`).join('')}</div>

      <h2>⭐ 3. 초기 전술 특성 코어 (등급별 보너스)</h2>
      <div class="trait-grid">${TRAITS.map(t => `<button class="trait-card r-${t.rarity} ${saved.trait === t.id ? 'active' : ''}" data-tr="${t.id}">
        ${UI.iconHtml(t.icon, 36)}
        <div class="t-info">${UI.rarityBadgeHtml(t.rarity)}<div class="t-title">${t.name}</div><div class="t-desc">${t.desc}</div></div>
      </button>`).join('')}</div>

      <h2>🛡 4. 군용 도색 3D 출격 차체 선택 (클릭 시 Stage ${curSt.s} [${DIFFS[saved.selDiff].name}] 즉시 출격!)</h2>
      <div class="grid">${CHASSIS.map((c, i) => `<div class="card r-rare" data-ch="${i}">
        <div class="card-head">${UI.iconHtml(c.mode, 38)}<div class="card-head-text"><span class="badge">${c.livery}</span><h3>${c.name}</h3></div></div>
        <p>${c.desc}</p>
      </div>`).join('')}</div>`;

    document.getElementById('devBtn').onclick = () => { saved.devAll = !saved.devAll; saveMeta(); showMenu(); };
    panel.querySelectorAll('.dbtn').forEach(b => b.onclick = () => {
      const sIdx = +b.dataset.s, d = b.dataset.d;
      if (!isUnlocked(sIdx + 1, d)) return;
      saved.selStage = sIdx; saved.selDiff = d; saveMeta(); showMenu();
    });
    panel.querySelectorAll('[data-meta]').forEach(el => el.onclick = () => {
      const def = META_DEFS.find(d => d.k === el.dataset.meta);
      if (saved[def.k] < def.max && saved.samples >= def.cost) { saved.samples -= def.cost; saved[def.k]++; saveMeta(); showMenu(); }
    });
    panel.querySelectorAll('[data-tr]').forEach(el => el.onclick = () => { saved.trait = el.dataset.tr; saveMeta(); showMenu(); });
    panel.querySelectorAll('[data-ch]').forEach(el => el.onclick = () => startRun(CHASSIS[+el.dataset.ch], saved.selStage, DIFFS[saved.selDiff]));
  }

  function startRun(ch, stageIdx, diff) {
    const tr = saved.trait;
    const bonusHp = (tr === 'fortress' ? 24 : 0) + (tr === 'singularity' ? 20 : 0);
    const initHp = Math.round(ch.hp * (1 + saved.hp * 0.04)) + bonusHp;
    const lv = { BLAST: 0, DEBUFF: 0, MG: 0, MELEE: 0, MOBILITY: 0, SUMMON: 0, SUPPORT: 0 };
    lv[ch.startR] = 1; if (ch.mode === 'command') lv.SUPPORT = 1;
    const startX = WORLD_W / 2, startY = WORLD_H / 2;
    G = {
      ch, stageIdx, diff, wave: 1, elapsed: 0, hp: initHp, maxHp: initHp,
      spd: ch.spd + (tr === 'overboost' ? 10 : 0) + (tr === 'overclock' ? 14 : 0),
      x: startX, y: startY, camX: startX - W / 2, camY: startY - H / 2,
      ang: 0, turAng: 0,
      dmgMult: 1 + (tr === 'vanguard' ? 0.14 : 0) + (tr === 'singularity' ? 0.12 : 0),
      dmgReduce: tr === 'fortress' ? 0.92 : 1.0,
      critChance: tr === 'singularity' ? 0.15 : 0.05,
      aspdMult: 1 + saved.aspd * 0.03 + (tr === 'overclock' ? 0.12 : 0),
      magRad: 96 + saved.scrap * 16 + (tr === 'scavenger' ? 50 : 0),
      dashCharges: 1, maxDash: 1, dashTimer: 0, dashActive: 0,
      scrap: 20 + saved.scrap * 5 + (tr === 'scavenger' ? 18 : 0), rerolls: ch.reroll,
      playerLv: 1, xp: 0, xpNeed: 24, lv, masters: new Set(), synergies: new Set(),
      bullets: [], eBullets: [], enemies: [], orbs: [], fx: [], sparks: [], treads: [], mines: [], allies: [], props: [],
      telegraphs: [], beams: [], terrain: generateTerrain(stageIdx),
      tCannon: 0, tMg: 0, tMelee: 0, tSupport: 0, tMine: 0, tHeal: 0, tTread: 0,
      haste: 0, blastShots: 0, mgCount: 0, bladeAng: 0, radarAng: 0,
      trainTimer: 14, trainWarn: 0, trainX: -260, ventOpen: 0, lensAng: 0,
      bossFlags: { mid1: false, elite: false, mid2: false, final: false },
      finalBossDead: false, timeLeft: WAVE_DUR, spawnAcc: 0
    };
    jumpBtn.style.display = saved.devAll ? 'inline-block' : 'none';
    startWave(1);
  }

  function checkMilestones() {
    Object.keys(G.lv).forEach(r => {
      if (G.lv[r] >= 5) {
        G.lv[r] = 5;
        if (!G.masters.has(r)) {
          G.masters.add(r);
          if (r === 'MOBILITY') { G.maxDash = 2; G.dashCharges = 2; }
          showToast(`★ [Lv.5 마스터 개방!] ${ROUTE_META[r].master} — ${ROUTE_META[r].mDesc}`, 4.2);
        }
      }
    });
    SYNERGIES.forEach(s => {
      if (!G.synergies.has(s.id) && G.lv[s.a] >= 2 && G.lv[s.b] >= 2) {
        G.synergies.add(s.id);
        showToast(`⚡ [T.A.C.-0 회로 공명 자동 각성!] ${s.icon} ${s.name}: ${s.desc}`, 4.0);
      }
    });
    const targetAllies = (G.ch.mode === 'command' ? 2 : 0) + G.lv.SUMMON * 2 + (G.masters.has('SUMMON') ? 2 : 0);
    while (G.allies.length < targetAllies) G.allies.push({ a: Math.random() * 6.28, cd: Math.random() * 0.5, x: G.x, y: G.y });
  }

  function setupGimmicks(st) {
    G.props = []; G.trainTimer = 14; G.trainWarn = 0; G.trainX = -320; G.ventOpen = 0;
    const g = st.gim;
    if (['wreck', 'drum', 'emp', 'crystal'].includes(g)) {
      // Cluster near start + scattered across open field
      for (let i = 0; i < 24; i++) {
        const near = i < 6;
        const px = near ? (G.x + (Math.random() - 0.5) * 840) : (180 + Math.random() * (WORLD_W - 360));
        const py = near ? (G.y + (Math.random() - 0.5) * 600) : (180 + Math.random() * (WORLD_H - 360));
        if (Math.hypot(px - G.x, py - G.y) < 110) continue;
        G.props.push({ t: g, x: Math.max(120, Math.min(WORLD_W - 120, px)), y: Math.max(120, Math.min(WORLD_H - 120, py)), r: g === 'drum' ? 17 : 24, hp: g === 'drum' ? 18 : 55, rot: Math.random() * Math.PI });
      }
    } else if (g === 'mine') {
      for (let i = 0; i < 32; i++) {
        const px = 160 + Math.random() * (WORLD_W - 320);
        const py = 160 + Math.random() * (WORLD_H - 320);
        if (Math.hypot(px - G.x, py - G.y) < 120) continue;
        G.props.push({ t: 'mine', x: px, y: py, r: 14, arm: 0 });
      }
    } else if (['lava', 'grav', 'vent'].includes(g)) {
      const spots = [
        [WORLD_W * 0.5 - 320, WORLD_H * 0.5], [WORLD_W * 0.5 + 320, WORLD_H * 0.5],
        [WORLD_W * 0.25, WORLD_H * 0.28], [WORLD_W * 0.75, WORLD_H * 0.28],
        [WORLD_W * 0.25, WORLD_H * 0.72], [WORLD_W * 0.75, WORLD_H * 0.72]
      ];
      spots.forEach(([px, py]) => G.props.push({ t: g, x: px, y: py, r: 84 }));
    }
  }

  function startWave(wNum) {
    G.wave = wNum; G.timeLeft = WAVE_DUR;
    G.bullets = []; G.eBullets = []; G.enemies = []; G.orbs = []; G.fx = []; G.sparks = []; G.mines = []; G.telegraphs = []; G.beams = [];
    const st = STAGES[G.stageIdx];
    setupGimmicks(st); checkMilestones();
    overlay.classList.add('hidden'); state = 'play';
    showToast(`STAGE ${st.s} [${G.diff.name}] — Wave ${wNum}/${SUBWAVES} (오픈필드 · 기믹: ${st.gName})`, 3.4);
  }

  function spawnSparks(x, y, col, count = 8, speed = 150) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.85);
      G.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.22 + Math.random() * 0.22, max: 0.44, col, sz: 1.8 + Math.random() * 2.2 });
    }
  }

  // Spawn Mid-Boss (5m / 15m), Elite Boss (10m + Special Gimmicks), or Final Boss (20m + Special Gimmicks)
  function spawnBoss(tier) {
    const st = STAGES[G.stageIdx];
    const alien = st.alien;
    let name = '', model = 'nemesis', r = 24, scale = 9.5, baseHp = 450, spd = 56;
    if (tier === 'mid1') {
      name = alien ? '외계 정찰 지휘체 (5분 중간보스)' : '제국 중기갑 선봉대장 (5분 중간보스)';
      model = alien ? 'sentinel' : 'nemesis';
      r = 24; scale = alien ? 9.5 : 8.5;
      baseHp = 460 + G.stageIdx * 120; spd = 58 + G.stageIdx * 1.5;
    } else if (tier === 'mid2') {
      name = alien ? '외계 제노 선봉함 (15분 중간보스)' : '제국 친위 중전차 (15분 중간보스)';
      model = alien ? 'sentinel' : 'nemesis';
      r = 26; scale = alien ? 10.5 : 9.2;
      baseHp = 780 + G.stageIdx * 180; spd = 62 + G.stageIdx * 1.8;
    } else if (tier === 'elite') {
      name = `[10분 엘리트] ${st.elite}`;
      model = alien ? 'sentinel' : 'nemesis';
      r = 30; scale = alien ? 12.2 : 10.6;
      baseHp = 980 + G.stageIdx * 240; spd = 52 + G.stageIdx * 1.5;
    } else if (tier === 'final') {
      name = `[20분 최종보스] ${st.boss}`;
      model = alien ? 'archon' : 'nemesis';
      r = 36; scale = alien ? 13.5 : 12.2;
      baseHp = 1650 + G.stageIdx * 420; spd = 48 + G.stageIdx * 1.4;
    }

    const bx = Math.max(180, Math.min(WORLD_W - 180, G.x + (Math.random() - 0.5) * 160));
    const by = Math.max(180, Math.min(WORLD_H - 180, G.y - 260));
    const hp = Math.round(baseHp * G.diff.hpM);
    const bossId = `boss_${tier}_${Date.now()}`;
    const boss = {
      id: bossId, x: bx, y: by, r, hp, maxHp: hp, spd, ang: Math.PI / 2, turAng: Math.PI / 2,
      boss: true, bossTier: tier, bossName: name, model, scale,
      shootCd: 1.3, gimmickCd: 4.5, gimmickState: '', gimmickTimer: 0,
      phase: 1, breakTimer: 0, shieldPct: 0,
      burn: 0, acid: 0, slow: 0, stun: 0
    };
    G.enemies.push(boss);

    if (tier === 'elite' || tier === 'final') {
      const count = tier === 'final' ? 4 : 2;
      const orbitR = tier === 'final' ? 92 : 76;
      const pHp = Math.round((tier === 'final' ? 210 : 140) * (1 + G.stageIdx * 0.22) * G.diff.hpM);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        G.enemies.push({
          x: boss.x + Math.cos(a) * orbitR, y: boss.y + Math.sin(a) * orbitR,
          r: 15, hp: pHp, maxHp: pHp, spd: 0, ang: 0, turAng: 0,
          boss: false, isPylon: true, ownerId: bossId, orbitAng: a, orbitR,
          model: 'pylon', scale: 8.8, shootCd: 2.2 + i * 0.4,
          burn: 0, acid: 0, slow: 0, stun: 0
        });
      }
      boss.shieldPct = tier === 'final' ? 0.55 : 0.35;
      boss.gimmickState = tier === 'final'
        ? '🛡 궤도 프리즘 파일런 4기 가동 중 (피해 -55% · 파일런 파괴 시 코어 브레이크!)'
        : '🛡 궤도 방어 파일런 2기 가동 중 (피해 -35% · 파일런 파괴 시 실드 브레이크!)';
    }

    if (tier === 'mid1') showToast(`⚠ [05:00] 1차 중간 보스 출현: ${name}`, 3.8);
    else if (tier === 'elite') showToast(`🟣 [10:00] 엘리트 보스 강림! ${st.elite} — 특수 기믹 활성화!`, 4.4);
    else if (tier === 'mid2') showToast(`⚠ [15:00] 2차 중간 보스 출현: ${name}`, 3.8);
    else if (tier === 'final') showToast(`🚨 [20:00] 최종 보스 [${st.boss}] 강림!! 파일런을 파괴하고 기믹을 파훼하라!`, 5.0);
  }

  function finishStageVictory() {
    const st = STAGES[G.stageIdx];
    const newly = unlockOnClear(st.s, G.diff.id);
    const reward = Math.round((25 + G.stageIdx * 6) * G.diff.rwM);
    saved.samples += reward; saveMeta();
    bossBar.style.display = 'none';
    state = 'win'; overlay.classList.remove('hidden');
    panel.innerHTML = `<h1>🎉 STAGE ${st.s} [${G.diff.name}] 20분 작전 완수!</h1>
      <p class="sub">최종 보스 <b>${st.boss}</b> 격파 완료! 지하 격납고 보강 샘플 <b>+${reward}</b>개를 획득했습니다.<br>${newly.length ? `<b style="color:#34d399">🔓 신규 해금: ${newly.join(' , ')}</b>` : '이미 해금된 작전 구역입니다.'}</p>
      <div class="row"><button id="backBtn">지하 격납고(스테이지 선택)로 귀환</button></div>`;
    document.getElementById('backBtn').onclick = showMenu;
  }

  // Level-Up with Rarity Grades & Custom SVG Icons
  function openCombatLevelUp() {
    state = 'levelup'; overlay.classList.remove('hidden');
    const owned = Object.keys(G.lv).filter(r => G.lv[r] >= 1 && G.lv[r] < 5);
    const options = owned.map(r => {
      const isMasterNext = G.lv[r] === 4;
      const rar = isMasterNext ? UI.RARITIES.legendary : UI.rollRarity(G.wave, G.stageIdx);
      const bonusPct = Math.round(4 * rar.mult);
      return {
        kind: 'route', r, icon: r, rarity: rar, isMasterNext, bonusPct,
        title: `${ROUTE_META[r].name} (Lv.${G.lv[r]} → Lv.${G.lv[r] + 1})`,
        desc: isMasterNext
          ? `★ 마스터 개방: ${ROUTE_META[r].master} (${ROUTE_META[r].mDesc}) + 화력 +${bonusPct}%`
          : `보유 무장 숙련 상승 + 등급 보너스 화력 +${bonusPct}%`
      };
    });

    const rDmg = UI.rollRarity(G.wave, G.stageIdx);
    const rSpd = UI.rollRarity(G.wave, G.stageIdx);
    const rHeal = UI.rollRarity(G.wave, G.stageIdx);
    const rCrit = UI.rollRarity(G.wave, G.stageIdx);
    const dmgPct = Math.round(10 * rDmg.mult);
    const spdAdd = Math.round(12 * rSpd.mult);
    const hpAdd = Math.round(12 * rHeal.mult), healNow = Math.round(28 * rHeal.mult);
    const critPct = Math.round(5 * rCrit.mult);

    options.push(
      { kind: 'stat', id: 'dmg', icon: 'dmg', rarity: rDmg, val: dmgPct, title: '강화 철갑 약실', desc: `전체 공격 화력 +${dmgPct}%` },
      { kind: 'stat', id: 'spd', icon: 'spd', rarity: rSpd, val: spdAdd, title: '궤도 유압 튜닝', desc: `이동속도 +${spdAdd} 상승` },
      { kind: 'stat', id: 'heal', icon: 'heal', rarity: rHeal, val: hpAdd, healNow, title: '긴급 나노 용접', desc: `최대 HP +${hpAdd} 및 즉시 HP +${healNow} 회복` },
      { kind: 'stat', id: 'crit', icon: 'crit', rarity: rCrit, val: critPct, title: '전술 사격 통제기', desc: `치명타 확률 +${critPct}% · 연사속도 +${Math.round(3 * rCrit.mult)}%` }
    );

    const picks = options.sort(() => Math.random() - 0.5).slice(0, 3);
    panel.innerHTML = `<h1>⚡ T.A.C.-0 현장 레벨업 특성 선택 (LV.${G.playerLv})</h1>
      <p class="sub">등급(일반·희귀·영웅·전설)에 따라 보너스 수치가 증폭됩니다. (단축키 1 · 2 · 3)</p>
      <div class="grid">${picks.map((p, i) => `<div class="card r-${p.rarity.id} ${p.isMasterNext ? 'master' : ''}" data-i="${i}">
        <div class="card-head">
          ${UI.iconHtml(p.icon, 40)}
          <div class="card-head-text">
            ${UI.rarityBadgeHtml(p.rarity, p.isMasterNext ? `[${i + 1}] Lv.5 MASTER` : `[${i + 1}]`)}
            <h3>${p.title}</h3>
          </div>
        </div>
        <p>${p.desc}</p>
      </div>`).join('')}</div>`;

    panel.querySelectorAll('.card').forEach(el => el.onclick = () => {
      const p = picks[+el.dataset.i];
      if (p.kind === 'route') { G.lv[p.r]++; G.dmgMult += p.bonusPct / 100; }
      else if (p.id === 'dmg') G.dmgMult += p.val / 100;
      else if (p.id === 'spd') G.spd += p.val;
      else if (p.id === 'heal') { G.maxHp += p.val; G.hp = Math.min(G.maxHp, G.hp + p.healNow); }
      else if (p.id === 'crit') { G.critChance = Math.min(0.75, G.critChance + p.val / 100); G.aspdMult += (p.val * 0.6) / 100; }
      checkMilestones(); overlay.classList.add('hidden'); state = 'play';
    });
  }

  function openWorkshop() {
    if (G.wave >= SUBWAVES) { finishStageVictory(); return; }
    state = 'shop'; overlay.classList.remove('hidden'); bossBar.style.display = 'none';
    const st = STAGES[G.stageIdx];
    const alienOn = st.alien && G.wave >= 3;
    const unowned = Object.keys(G.lv).filter(r => G.lv[r] === 0).map(r => ({
      kind: 'unlock', r, icon: r, rarity: UI.RARITIES.rare, cost: 14, alien: false,
      name: ROUTE_META[r].unlock, desc: `신규 무장 용접 개방: ${ROUTE_META[r].name}`
    }));
    const alienCards = alienOn ? ALIEN_MODS.filter(a => G.lv[a.r] < 5).map(a => ({
      kind: 'alien', r: a.r, icon: 'alien', rarity: UI.RARITIES.mythic, cost: 22, alien: true,
      name: a.name, desc: a.desc
    })) : [];
    const relicCards = RELICS.map(rl => ({
      kind: 'relic', id: rl.id, icon: rl.icon, rarity: UI.RARITIES[rl.rarity] || UI.RARITIES.epic, cost: rl.rarity === 'legendary' ? 20 : 16, alien: false,
      name: rl.name, desc: rl.desc
    }));
    const picks = [...unowned, ...alienCards, ...relicCards].sort(() => Math.random() - 0.5).slice(0, 3);
    const healAmt = Math.round(45 * (1 + saved.repair * 0.1));

    panel.innerHTML = `<h1>🛠 야전 정비소 — Stage ${st.s} [${G.diff.name}] Wave ${G.wave}/${SUBWAVES} 완료 (고철: ${G.scrap})</h1>
      <p class="sub">신규 루트 부품 용접(Lv.0→1) · 등급 유물 · 외계 초기술 모듈을 장착한 뒤 출격합니다.</p>
      <div class="grid">${picks.map((p, i) => `<div class="card r-${p.rarity.id} ${p.alien ? 'alien' : ''}" data-i="${i}">
        <div class="card-head">
          ${UI.iconHtml(p.icon, 40)}
          <div class="card-head-text">
            ${UI.rarityBadgeHtml(p.rarity, p.alien ? 'ALIEN OVER-TECH' : p.kind === 'unlock' ? '신규 루트' : '전술 유물')}
            <h3>${p.name}</h3>
          </div>
        </div>
        <p>${p.desc}</p>
        <p style="margin-top:7px;color:#fbbf24;font-weight:600">비용: ⚙ 고철 ${p.cost}</p>
      </div>`).join('')}</div>
      <div class="row">
        <button class="sec" id="healBtn">장갑 수리 (+${healAmt} HP / 고철 10)</button>
        <button class="sec" id="rerollBtn">리롤 (${G.rerolls > 0 ? '무료 ' + G.rerolls + '회' : '고철 8'})</button>
        <button id="nextBtn">Wave ${G.wave + 1}/${SUBWAVES} 출격 ▶</button>
      </div>`;

    panel.querySelectorAll('.card').forEach(el => el.onclick = () => {
      const p = picks[+el.dataset.i]; if (G.scrap < p.cost) return; G.scrap -= p.cost;
      if (p.kind === 'unlock') G.lv[p.r] = 1;
      else if (p.kind === 'alien') { G.lv[p.r] = Math.min(5, G.lv[p.r] + 1); G.dmgMult += 0.12; }
      else if (p.id === 'rel_armor') { G.maxHp += 40; G.hp = Math.min(G.maxHp, G.hp + 40); }
      else if (p.id === 'rel_over') { G.dmgMult += 0.20; G.critChance = Math.min(0.75, G.critChance + 0.06); }
      else if (p.id === 'rel_mag') G.magRad += 62;
      checkMilestones(); openWorkshop();
    });
    document.getElementById('healBtn').onclick = () => { if (G.scrap >= 10 && G.hp < G.maxHp) { G.scrap -= 10; G.hp = Math.min(G.maxHp, G.hp + healAmt); openWorkshop(); } };
    document.getElementById('rerollBtn').onclick = () => { if (G.rerolls > 0) { G.rerolls--; openWorkshop(); } else if (G.scrap >= 8) { G.scrap -= 8; openWorkshop(); } };
    document.getElementById('nextBtn').onclick = () => startWave(G.wave + 1);
  }

  function triggerExplosion(x, y, rad, dmg, isFire) {
    const col = isFire || G.synergies.has('F3') ? '#fb923c' : '#38bdf8';
    G.fx.push({ t: 'ring', x, y, r: rad, life: 0.32, max: 0.32, col });
    G.fx.push({ t: 'ring', x, y, r: rad * 0.55, life: 0.2, max: 0.2, col: '#fef08a' });
    spawnSparks(x, y, col, 12, 180);
    if (G.synergies.has('F3') || isFire) G.mines.push({ x, y, r: rad * 0.72, dmg: dmg * 0.35, life: 2.3, zone: true });
    G.enemies.forEach(e => { if (Math.hypot(e.x - x, e.y - y) <= rad + e.r) hitEnemy(e, dmg); });
    damageProps(x, y, rad, dmg);
    if (G.masters.has('BLAST')) {
      G.blastShots++;
      if (G.blastShots % 4 === 0) {
        G.fx.push({ t: 'ring', x: G.x, y: G.y, r: 380, life: 0.38, max: 0.38, col: '#fde047' });
        G.enemies.forEach(e => { if (Math.hypot(e.x - G.x, e.y - G.y) <= 420) hitEnemy(e, dmg * 0.55); });
      }
    }
  }

  function damageProps(x, y, rad, dmg) {
    for (let i = G.props.length - 1; i >= 0; i--) {
      const p = G.props[i]; if (!p.hp) continue;
      if (Math.hypot(p.x - x, p.y - y) <= rad + p.r) {
        p.hp -= dmg;
        if (p.hp <= 0) {
          if (p.t === 'drum') triggerExplosion(p.x, p.y, 105, 95, true);
          else if (p.t === 'wreck') { G.scrap += 6; spawnSparks(p.x, p.y, '#94a3b8', 10, 120); }
          else if (p.t === 'emp') { G.haste = 5.0; spawnSparks(p.x, p.y, '#22d3ee', 14, 170); G.enemies.forEach(e => { if (Math.hypot(e.x - p.x, e.y - p.y) < 180) e.stun = 2.0; }); }
          else if (p.t === 'crystal') { spawnSparks(p.x, p.y, '#c084fc', 12, 140); for (let k = 0; k < 4; k++) G.orbs.push({ x: p.x + (Math.random() - 0.5) * 32, y: p.y + (Math.random() - 0.5) * 32, xp: 9, sc: 2 }); }
          G.props.splice(i, 1);
        }
      }
    }
  }

  function hitEnemy(e, rawDmg) {
    const isCrit = Math.random() < G.critChance;
    const critMult = isCrit ? 1.55 : 1.0;
    const markBonus = (e.boss && G.masters.has('SUPPORT')) ? 0.25 : 0;
    const shieldMult = (e.boss && e.shieldPct > 0) ? (1 - e.shieldPct) : 1;
    const breakBonus = (e.boss && e.breakTimer > 0) ? (e.bossTier === 'final' ? 0.35 : 0.30) : 0;
    e.hp -= rawDmg * G.dmgMult * critMult * shieldMult * (1 + (e.acid > 0 ? 0.28 : 0) + markBonus + breakBonus);
    if (isCrit) spawnSparks(e.x, e.y, '#fde047', 4, 110);
    if (G.lv.DEBUFF > 0) {
      const hadBoth = e.burn > 0 && e.acid > 0;
      e.burn = Math.max(e.burn, 2.6); e.acid = Math.max(e.acid, 3.0);
      if (G.lv.DEBUFF >= 2) e.slow = 2.0;
      if (G.masters.has('DEBUFF') && hadBoth && !e.collapsed) {
        e.collapsed = true;
        G.fx.push({ t: 'ring', x: e.x, y: e.y, r: 68, life: 0.25, max: 0.25, col: '#4ade80' });
        G.enemies.forEach(o => { if (Math.hypot(o.x - e.x, o.y - e.y) < 72) o.hp -= 55 * G.dmgMult; });
      }
    }
  }

  function doMeleeSwing() {
    const aoeScale = G.ch.aoe * (1 + G.lv.BLAST * 0.2 + G.lv.MELEE * 0.16);
    const reach = (G.masters.has('MELEE') ? 98 : 76) * aoeScale;
    const dmg = 34 + G.lv.MELEE * 18;
    G.bladeAng += 2.0;
    G.fx.push({ t: 'slash', x: G.x, y: G.y, r: reach, ang: G.turAng, life: 0.22, max: 0.22, col: G.masters.has('MELEE') ? '#fde047' : '#38bdf8' });
    for (let i = G.eBullets.length - 1; i >= 0; i--) {
      const b = G.eBullets[i];
      if (Math.hypot(b.x - G.x, b.y - G.y) <= reach) {
        if (G.masters.has('MELEE')) G.bullets.push({ x: b.x, y: b.y, vx: -b.vx * 1.6, vy: -b.vy * 1.6, r: 5, dmg: 42, aoe: 0, pierce: 1, ric: 0, kind: 'mg' });
        G.eBullets.splice(i, 1);
      }
    }
    if (G.masters.has('MELEE')) G.bullets.push({ x: G.x, y: G.y, vx: Math.cos(G.turAng) * 520, vy: Math.sin(G.turAng) * 520, r: 15, dmg: dmg * 0.85, aoe: 0, pierce: 4, ric: 0, wave: true, kind: 'wave' });
    damageProps(G.x, G.y, reach, dmg);
    G.enemies.forEach(e => {
      if (Math.hypot(e.x - G.x, e.y - G.y) <= reach + e.r) {
        hitEnemy(e, dmg);
        if (G.synergies.has('F1')) triggerExplosion(e.x, e.y, 45 * aoeScale, dmg * 0.6, false);
        if (e.hp <= 0 && (G.ch.mode === 'blade' || G.lv.MELEE >= 2)) G.hp = Math.min(G.maxHp, G.hp + 3);
      }
    });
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
    G.hp -= amount * G.dmgReduce;
  }

  function updateBossGimmicks(e, dt) {
    if (e.bossTier === 'elite' || e.bossTier === 'final') {
      const pylons = G.enemies.filter(p => p.isPylon && p.ownerId === e.id);
      if (pylons.length > 0) {
        e.shieldPct = e.bossTier === 'final' ? 0.55 : 0.35;
      } else if (e.shieldPct > 0) {
        e.shieldPct = 0;
        e.breakTimer = e.bossTier === 'final' ? 5.0 : 4.0;
        e.stun = 1.4;
        e.gimmickState = `💥 실드 브레이크!! (${e.breakTimer.toFixed(0)}초간 받는 피해 +${e.bossTier === 'final' ? 35 : 30}%)`;
        showToast(`💥 ${e.bossName} 궤도 파일런 전멸 — 코어 브레이크 발동!`, 3.2);
      }
    }
    if (e.breakTimer > 0) {
      e.breakTimer -= dt;
      if (e.breakTimer <= 0) e.gimmickState = '';
    }

    if (e.bossTier === 'final' && e.phase === 1 && e.hp <= e.maxHp * 0.5) {
      e.phase = 2;
      e.spd *= 1.18;
      e.gimmickState = '🔥 PHASE 2: 특이점 폭주 — 중력장 + 회전 레이저 + 궤도 폭격 가속!';
      showToast(`🚨 ${e.bossName} PHASE 2 돌입! 특이점 폭주 패턴 시작!`, 4.0);
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210 });
      }
      for (let k = 0; k < 4; k++) {
        G.telegraphs.push({
          t: 'strike',
          x: Math.max(80, Math.min(WORLD_W - 80, G.x + (Math.random() - 0.5) * 340)),
          y: Math.max(80, Math.min(WORLD_H - 80, G.y + (Math.random() - 0.5) * 280)),
          r: 56, timer: 1.45, max: 1.45, dmg: 24 * G.diff.dmgM
        });
      }
    }

    e.gimmickCd -= dt;
    if (e.gimmickCd <= 0) {
      if (e.bossTier === 'elite') {
        e.gimmickCd = 6.2;
        if (Math.random() < 0.5) {
          e.gimmickState = '🌀 [특수 기믹] 중력장 펄스 — 견인 후 충격파! (Space 부스터로 이탈)';
          G.telegraphs.push({ t: 'vortex', ownerId: e.id, x: e.x, y: e.y, r: 215, timer: 1.6, max: 1.6, dmg: 20 * G.diff.dmgM });
        } else {
          e.gimmickState = '🎯 [특수 기믹] 표적 조준 폭격 — 붉은 경고 구역 회피!';
          for (let k = 0; k < 3; k++) {
            const tx = k === 0 ? G.x : Math.max(80, Math.min(WORLD_W - 80, G.x + (Math.random() - 0.5) * 280));
            const ty = k === 0 ? G.y : Math.max(80, Math.min(WORLD_H - 80, G.y + (Math.random() - 0.5) * 240));
            G.telegraphs.push({ t: 'strike', x: tx, y: ty, r: 52, timer: 1.35, max: 1.35, dmg: 22 * G.diff.dmgM });
          }
        }
      } else if (e.bossTier === 'final') {
        e.gimmickCd = e.phase === 2 ? 4.8 : 6.0;
        if (Math.random() < 0.5) {
          e.gimmickState = '⚡ [특수 기믹] 자이로 4방향 회전 레이저 스위프 — 빔 회전 경로 회피!';
          G.beams.push({
            ownerId: e.id, x: e.x, y: e.y, baseAng: Math.atan2(G.y - e.y, G.x - e.x) + 0.35,
            warn: 1.5, active: 2.3, rotSpd: e.phase === 2 ? 0.68 : 0.48, len: 560, dmg: 28 * G.diff.dmgM
          });
        } else {
          e.gimmickState = '🌀 [특수 기믹] 특이점 중력 붕괴 + 궤도 폭격 — 부스터로 이탈!';
          G.telegraphs.push({ t: 'vortex', ownerId: e.id, x: e.x, y: e.y, r: 245, timer: 1.6, max: 1.6, dmg: 24 * G.diff.dmgM });
          const nStrikes = e.phase === 2 ? 4 : 3;
          for (let k = 0; k < nStrikes; k++) {
            const tx = k === 0 ? G.x : Math.max(80, Math.min(WORLD_W - 80, G.x + (Math.random() - 0.5) * 320));
            const ty = k === 0 ? G.y : Math.max(80, Math.min(WORLD_H - 80, G.y + (Math.random() - 0.5) * 260));
            G.telegraphs.push({ t: 'strike', x: tx, y: ty, r: 58, timer: 1.4, max: 1.4, dmg: 24 * G.diff.dmgM });
          }
        }
      }
    }
  }

  function stepSim(dt) {
    if (state !== 'play') return;
    const st = STAGES[G.stageIdx];
    animTime += dt;
    G.elapsed = Math.min(TOTAL_RUN_SEC, G.elapsed + dt);
    G.timeLeft = Math.max(0, G.timeLeft - dt);
    if (G.haste > 0) G.haste -= dt;
    const rateMult = G.aspdMult * (G.haste > 0 ? 1.45 : 1);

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

    // Open-Field Ring Spawning around Player (540~690px)
    const scaleFactor = (1 + G.stageIdx * 0.22) * (0.85 + G.wave * 0.14);
    const bossCrowdDamp = (activeFinal || activeElite) ? 0.55 : 1.0;
    G.spawnAcc += dt * 1.25 * G.diff.spM * (0.9 + G.wave * 0.08) * bossCrowdDamp;
    while (G.spawnAcc >= 1) {
      G.spawnAcc -= 1;
      const sa = Math.random() * Math.PI * 2;
      const sr = 540 + Math.random() * 150;
      const ex = Math.max(40, Math.min(WORLD_W - 40, G.x + Math.cos(sa) * sr));
      const ey = Math.max(40, Math.min(WORLD_H - 40, G.y + Math.sin(sa) * sr));
      const hp = Math.round(24 * scaleFactor * G.diff.hpM);
      G.enemies.push({
        x: ex, y: ey, r: 14, hp, maxHp: hp, spd: 70 + Math.random() * 32 + G.wave * 2.2,
        ang: 0, turAng: 0, boss: false, model: st.alien ? 'prism' : 'empire', scale: st.alien ? 7.2 : 6.6,
        shootCd: 2.4 + Math.random() * 2, burn: 0, acid: 0, slow: 0, stun: 0
      });
    }

    if (st.gim === 'train') {
      const railY = WORLD_H / 2;
      G.trainTimer -= dt;
      if (G.trainTimer <= 2.2 && G.trainTimer > 0) G.trainWarn = G.trainTimer;
      if (G.trainTimer <= 0) {
        G.trainWarn = 0; G.trainX += 1350 * dt;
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
      const cd = Math.max(0.75, G.ch.dashCd * (saved.trait === 'overboost' ? 0.80 : 1) * Math.pow(0.88, G.lv.MOBILITY));
      if (G.dashTimer >= cd) { G.dashTimer = 0; G.dashCharges++; }
    }
    if (G.dashActive > 0) G.dashActive -= dt;
    if (keys.Space && G.dashCharges > 0 && G.dashActive <= 0) {
      G.dashCharges--; G.dashActive = 0.28; keys.Space = false;
      spawnSparks(G.x, G.y, '#38bdf8', 10, 140);
      if (G.synergies.has('F4')) doMeleeSwing();
    }

    let envVx = 0, envVy = 0;
    G.props.forEach((p, idx) => {
      const d = Math.hypot(G.x - p.x, G.y - p.y);
      if (p.t === 'mine') {
        if (d < 48 && p.arm === 0) p.arm = 0.85;
        if (p.arm > 0) { p.arm -= dt; if (p.arm <= 0) { triggerExplosion(p.x, p.y, 78, 85, true); p.dead = true; } }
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
      if (tg.ownerId) {
        const own = G.enemies.find(e => e.id === tg.ownerId);
        if (own) { tg.x = own.x; tg.y = own.y; }
      }
      tg.timer -= dt;
      if (tg.t === 'vortex') {
        const d = Math.hypot(tg.x - G.x, tg.y - G.y);
        if (d < tg.r && d > 18 && G.dashActive <= 0) {
          envVx += ((tg.x - G.x) / d) * 145;
          envVy += ((tg.y - G.y) / d) * 145;
        }
        if (tg.timer <= 0) {
          G.fx.push({ t: 'ring', x: tg.x, y: tg.y, r: tg.r * 0.72, life: 0.32, max: 0.32, col: '#22d3ee' });
          if (Math.hypot(tg.x - G.x, tg.y - G.y) < tg.r * 0.72) damagePlayer(tg.dmg);
          G.telegraphs.splice(i, 1);
        }
      } else if (tg.t === 'strike') {
        if (tg.timer <= 0) {
          G.fx.push({ t: 'ring', x: tg.x, y: tg.y, r: tg.r, life: 0.3, max: 0.3, col: '#f43f5e' });
          spawnSparks(tg.x, tg.y, '#f43f5e', 10, 150);
          if (Math.hypot(tg.x - G.x, tg.y - G.y) <= tg.r) damagePlayer(tg.dmg);
          G.telegraphs.splice(i, 1);
        }
      }
    }

    // Boss 4-Way Rotating Laser Beams
    for (let i = G.beams.length - 1; i >= 0; i--) {
      const bm = G.beams[i];
      const own = G.enemies.find(e => e.id === bm.ownerId);
      if (!own) { G.beams.splice(i, 1); continue; }
      bm.x = own.x; bm.y = own.y;
      if (bm.warn > 0) {
        bm.warn -= dt;
      } else {
        bm.active -= dt;
        bm.baseAng += bm.rotSpd * dt;
        for (let k = 0; k < 4; k++) {
          const a = bm.baseAng + k * (Math.PI / 2);
          const d = distToSegment(G.x, G.y, bm.x, bm.y, bm.x + Math.cos(a) * bm.len, bm.y + Math.sin(a) * bm.len);
          if (d < 16) { damagePlayer(bm.dmg * dt); break; }
        }
        if (bm.active <= 0) G.beams.splice(i, 1);
      }
    }

    const curSpd = G.spd * (G.dashActive > 0 ? 2.35 : 1);
    G.x = Math.max(36, Math.min(WORLD_W - 36, G.x + (dx * curSpd + envVx) * dt));
    G.y = Math.max(36, Math.min(WORLD_H - 36, G.y + (dy * curSpd + envVy) * dt));

    // Smooth Open-Field Camera Follow
    const targetCamX = Math.max(0, Math.min(WORLD_W - W, G.x - W / 2));
    const targetCamY = Math.max(0, Math.min(WORLD_H - H, G.y - H / 2));
    const camLerp = Math.min(1, dt * 8.5);
    G.camX += (targetCamX - G.camX) * camLerp;
    G.camY += (targetCamY - G.camY) * camLerp;

    // Persistent Tank Tread Marks
    if (dx || dy || G.dashActive > 0) {
      G.tTread -= dt;
      if (G.tTread <= 0) {
        G.tTread = 0.055;
        G.treads.push({ x: G.x, y: G.y, ang: G.ang, life: 4.5, max: 4.5 });
        if (G.treads.length > 140) G.treads.shift();
      }
    }
    for (let i = G.treads.length - 1; i >= 0; i--) {
      G.treads[i].life -= dt;
      if (G.treads[i].life <= 0) G.treads.splice(i, 1);
    }

    if ((G.lv.MOBILITY >= 2 || G.masters.has('MOBILITY')) && (dx || dy || G.dashActive > 0)) {
      G.tMine -= dt;
      if (G.tMine <= 0) { G.tMine = G.masters.has('MOBILITY') ? 0.22 : 0.62; G.mines.push({ x: G.x, y: G.y, r: 30, dmg: 34 + G.lv.MOBILITY * 14, life: 3.2, zone: G.masters.has('MOBILITY') }); }
    }

    const aoeScale = G.ch.aoe * (1 + G.lv.BLAST * 0.22);
    const target = nearestEnemy(G.x, G.y);
    if (target) G.turAng = Math.atan2(target.y - G.y, target.x - G.x);
    G.radarAng += dt * 2.6;

    if (G.ch.mode === 'cannon' || G.ch.mode === 'siege' || G.lv.BLAST >= 2) {
      G.tCannon -= dt * rateMult;
      if (G.tCannon <= 0 && target && Math.hypot(target.x - G.x, target.y - G.y) < 760) {
        G.tCannon = G.ch.mode === 'siege' ? 1.1 : 0.78;
        G.bullets.push({ x: G.x, y: G.y, vx: Math.cos(G.turAng) * 460, vy: Math.sin(G.turAng) * 460, r: 7, dmg: (G.ch.mode === 'siege' ? 54 : 36) * (1 + G.lv.BLAST * 0.22), aoe: (G.ch.mode === 'siege' ? 62 : 38) * aoeScale, pierce: 0, ric: 0, kind: 'shell' });
      }
    }
    if (G.ch.mode === 'gatling' || G.lv.MG > 0) {
      G.tMg -= dt * rateMult;
      const rate = G.masters.has('MG') ? 0.055 : Math.max(0.08, 0.2 - G.lv.MG * 0.025);
      if (G.tMg <= 0 && target && Math.hypot(target.x - G.x, target.y - G.y) < 720) {
        G.tMg = rate; G.mgCount++;
        const expRound = G.ch.mode === 'gatling' && G.lv.BLAST > 0 && (G.mgCount % 5 === 0);
        const sp = (Math.random() - 0.5) * 0.14;
        G.bullets.push({ x: G.x, y: G.y, vx: Math.cos(G.turAng + sp) * 600, vy: Math.sin(G.turAng + sp) * 600, r: 4, dmg: 14 + G.lv.MG * 6, aoe: expRound ? 38 * aoeScale : 0, pierce: G.masters.has('MG') ? 3 : 0, ric: G.lv.MG >= 2 ? 1 : 0, kind: expRound ? 'shell' : 'mg' });
      }
    }
    if (G.ch.mode === 'blade' || G.lv.MELEE > 0) {
      G.tMelee -= dt * rateMult;
      if (G.tMelee <= 0) { G.tMelee = Math.max(0.3, 0.84 - G.lv.MELEE * 0.1); doMeleeSwing(); }
    }
    if (G.ch.mode === 'command' || G.lv.SUPPORT > 0) {
      G.tSupport -= dt * rateMult;
      if (G.tSupport <= 0 && G.enemies.length > 0) {
        G.tSupport = Math.max(1.5, 4.0 - G.lv.SUPPORT * 0.45);
        const nearby = G.enemies.filter(e => Math.hypot(e.x - G.x, e.y - G.y) < 620);
        const pool = nearby.length ? nearby : G.enemies;
        const strikes = G.masters.has('SUPPORT') ? 2 : 1;
        for (let k = 0; k < strikes; k++) {
          const pick = pool[Math.floor(Math.random() * pool.length)];
          triggerExplosion(pick.x, pick.y, 74 * aoeScale, 60 + G.lv.SUPPORT * 25, true);
          G.fx.push({ t: 'beam', x: pick.x, y: pick.y, life: 0.35, max: 0.35, col: st.alien ? '#e879f9' : '#facc15' });
        }
      }
    }

    G.tHeal += dt;
    if (G.lv.SUMMON >= 2 && G.tHeal >= 3.0) { G.tHeal = 0; G.hp = Math.min(G.maxHp, G.hp + 6); }
    G.allies.forEach((al, idx) => {
      al.a += dt * (1.5 + (G.synergies.has('F5') ? 0.9 : 0));
      al.x = G.x + Math.cos(al.a + idx) * 48; al.y = G.y + Math.sin(al.a + idx) * 48;
      al.cd -= dt * rateMult;
      if (al.cd <= 0 && target && Math.hypot(target.x - G.x, target.y - G.y) < 680) {
        al.cd = G.masters.has('SUMMON') ? 0.34 : (G.synergies.has('F5') ? 0.44 : 0.65);
        const a = Math.atan2(target.y - al.y, target.x - al.x);
        G.bullets.push({ x: al.x, y: al.y, vx: Math.cos(a) * 510, vy: Math.sin(a) * 510, r: 3.5, dmg: 13 + G.lv.SUMMON * 5, aoe: G.ch.mode === 'command' && G.lv.BLAST > 0 ? 26 * aoeScale : 0, pierce: 0, ric: 0, kind: 'ally' });
        if (G.synergies.has('F6')) G.tSupport -= 0.12;
      }
    });

    const lenses = st.gim === 'lens' ? [0, Math.PI].map(o => ({ x: G.x + Math.cos(G.lensAng + o) * 185, y: G.y + Math.sin(G.lensAng + o) * 140, r: 36 })) : [];
    for (let i = G.bullets.length - 1; i >= 0; i--) {
      const b = G.bullets[i]; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < 0 || b.x > WORLD_W || b.y < 0 || b.y > WORLD_H || Math.hypot(b.x - G.x, b.y - G.y) > 950) { G.bullets.splice(i, 1); continue; }
      lenses.forEach(ln => { if (!b.boosted && Math.hypot(b.x - ln.x, b.y - ln.y) < ln.r) { b.boosted = true; b.dmg *= 1.8; b.vx *= 1.35; b.vy *= 1.35; b.r += 2; } });
      damageProps(b.x, b.y, b.r + 4, b.dmg);
      for (const e of G.enemies) {
        if (Math.hypot(e.x - b.x, e.y - b.y) <= e.r + b.r) {
          if (b.aoe > 0) triggerExplosion(b.x, b.y, b.aoe, b.dmg, false);
          else { hitEnemy(e, b.dmg); spawnSparks(b.x, b.y, b.boosted ? '#e879f9' : '#fde047', 4, 100); }
          if (b.pierce > 0) b.pierce--;
          else if (b.ric > 0) { b.ric--; b.vx = -b.vx + (Math.random() - 0.5) * 220; b.vy = -b.vy + (Math.random() - 0.5) * 220; }
          else { G.bullets.splice(i, 1); break; }
        }
      }
    }

    for (let i = G.mines.length - 1; i >= 0; i--) {
      const m = G.mines[i]; m.life -= dt;
      if (m.life <= 0) { G.mines.splice(i, 1); continue; }
      for (const e of G.enemies) {
        if (Math.hypot(e.x - m.x, e.y - m.y) <= e.r + m.r) {
          if (m.zone) hitEnemy(e, m.dmg * dt);
          else { triggerExplosion(m.x, m.y, m.r * 1.5, m.dmg, true); G.mines.splice(i, 1); break; }
        }
      }
    }

    for (let i = G.eBullets.length - 1; i >= 0; i--) {
      const b = G.eBullets[i]; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < 0 || b.x > WORLD_W || b.y < 0 || b.y > WORLD_H || Math.hypot(b.x - G.x, b.y - G.y) > 950) { G.eBullets.splice(i, 1); continue; }
      if (G.props.some(p => p.t === 'wreck' && Math.hypot(p.x - b.x, p.y - b.y) < p.r)) { G.eBullets.splice(i, 1); continue; }
      if (Math.hypot(b.x - G.x, b.y - G.y) <= 18) {
        damagePlayer((G.masters.has('SUMMON') ? 5.5 : 9) * G.diff.dmgM);
        G.eBullets.splice(i, 1);
      }
    }

    for (let i = G.enemies.length - 1; i >= 0; i--) {
      const e = G.enemies[i];
      if (e.burn > 0) { e.burn -= dt; e.hp -= (11 + G.lv.DEBUFF * 7) * dt; }
      if (e.acid > 0) e.acid -= dt;
      if (e.slow > 0) e.slow -= dt;
      G.props.forEach(p => { if (p.t === 'lava' && Math.hypot(e.x - p.x, e.y - p.y) < p.r) { e.burn = 1.5; e.acid = 1.5; } });

      if (e.isPylon) {
        const own = G.enemies.find(o => o.id === e.ownerId);
        if (!own) { G.enemies.splice(i, 1); continue; }
        e.orbitAng += dt * 1.15;
        e.x = own.x + Math.cos(e.orbitAng) * e.orbitR;
        e.y = own.y + Math.sin(e.orbitAng) * e.orbitR;
        e.shootCd -= dt;
        if (e.shootCd <= 0) {
          e.shootCd = 2.6;
          const a = Math.atan2(G.y - e.y, G.x - e.x);
          G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 215, vy: Math.sin(a) * 215 });
        }
      } else if (e.stun > 0) {
        e.stun -= dt;
      } else {
        const a = Math.atan2(G.y - e.y, G.x - e.x), sp = e.spd * (e.slow > 0 ? 0.6 : 1);
        e.ang = a; e.turAng = a;
        e.x = Math.max(24, Math.min(WORLD_W - 24, e.x + Math.cos(a) * sp * dt));
        e.y = Math.max(24, Math.min(WORLD_H - 24, e.y + Math.sin(a) * sp * dt));
        if (e.boss) updateBossGimmicks(e, dt);

        e.shootCd -= dt;
        const distToPlayer = Math.hypot(G.x - e.x, G.y - e.y);
        if (e.shootCd <= 0 && distToPlayer < 640 && (e.boss || G.wave >= 3 || G.stageIdx >= 1)) {
          if (e.boss) {
            e.shootCd = e.bossTier === 'final' ? (e.phase === 2 ? 0.95 : 1.25) : 1.35;
            const spread = (e.bossTier === 'mid1' || e.bossTier === 'mid2') ? [-0.22, 0, 0.22] : [-0.32, -0.16, 0, 0.16, 0.32];
            spread.forEach(off => G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(a + off) * 240, vy: Math.sin(a + off) * 240 }));
          } else {
            e.shootCd = 3.1;
            G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 225, vy: Math.sin(a) * 225 });
          }
        }
        if (distToPlayer <= e.r + 18) {
          if (G.dashActive > 0 || G.lv.MOBILITY > 0) { hitEnemy(e, (48 + G.lv.MOBILITY * 26) * dt * 4); e.x -= Math.cos(a) * 16; e.y -= Math.sin(a) * 16; }
          damagePlayer((e.boss ? 24 : 14) * G.diff.dmgM * dt);
        }
      }

      if (e.hp <= 0) {
        spawnSparks(e.x, e.y, e.boss ? '#fbbf24' : (st.alien ? '#c084fc' : '#fb923c'), e.boss ? 26 : 10, e.boss ? 220 : 130);
        if (e.boss && e.bossTier === 'final') G.finalBossDead = true;
        if (e.boss && e.bossTier === 'elite') showToast(`🏆 10분 엘리트 보스 격파! 대량 고철 & 경험치 코어 획득!`, 3.5);
        if (e.boss && (e.bossTier === 'mid1' || e.bossTier === 'mid2')) showToast(`✅ 중간 보스 격파! 전술 보급 획득!`, 3.0);
        const xpDrop = e.boss ? (e.bossTier === 'final' ? 120 : e.bossTier === 'elite' ? 80 : 48) : (e.isPylon ? 18 : 7);
        const scDrop = e.boss ? (e.bossTier === 'final' ? 60 : e.bossTier === 'elite' ? 40 : 26) : (e.isPylon ? 10 : 3);
        G.orbs.push({ x: e.x, y: e.y, xp: xpDrop, sc: scDrop, big: !!e.boss });
        G.enemies.splice(i, 1);
      }
    }

    for (let i = G.orbs.length - 1; i >= 0; i--) {
      const o = G.orbs[i], d = Math.hypot(G.x - o.x, G.y - o.y);
      if (d < G.magRad) { o.x += (G.x - o.x) * 7.5 * dt; o.y += (G.y - o.y) * 7.5 * dt; }
      if (d < 22) {
        G.xp += o.xp; G.scrap += o.sc; G.orbs.splice(i, 1);
        if (G.xp >= G.xpNeed) { G.xp -= G.xpNeed; G.playerLv++; G.xpNeed = Math.round(G.xpNeed * 1.26); openCombatLevelUp(); return; }
      }
    }

    for (let i = G.sparks.length - 1; i >= 0; i--) {
      const sp = G.sparks[i];
      sp.x += sp.vx * dt; sp.y += sp.vy * dt;
      sp.vx *= 0.94; sp.vy *= 0.94;
      sp.life -= dt;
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
        const earned = Math.round((6 + G.wave * 2) * G.diff.rwM);
        saved.samples += earned; saveMeta();
        state = 'over'; overlay.classList.remove('hidden');
        panel.innerHTML = `<h1>🚀 T.A.C.-0 블랙박스 비상 사출 완료</h1><p class="sub">Stage ${G.stageIdx + 1} [${G.diff.name}] Wave ${G.wave}/${SUBWAVES}에서 사출 탈출했습니다. (회수 샘플 +${earned})</p><div class="row"><button id="retryBtn">지하 격납고 귀환</button></div>`;
        document.getElementById('retryBtn').onclick = showMenu;
      }
      return;
    }
    if (state !== 'play') return;
    const steps = saved.speed === 2 ? 2 : 1;
    for (let s = 0; s < steps; s++) {
      if (state !== 'play') break;
      stepSim(rawDt);
    }
    if (!G) return;
    const st = STAGES[G.stageIdx];
    const em = String(Math.floor(G.elapsed / 60)).padStart(2, '0'), es = String(Math.floor(G.elapsed % 60)).padStart(2, '0');
    xpFill.style.width = `${Math.min(100, (G.xp / G.xpNeed) * 100)}%`;
    tlFill.style.width = `${Math.min(100, (G.elapsed / TOTAL_RUN_SEC) * 100)}%`;
    document.getElementById('hStage').textContent = `S${st.s} [${G.diff.name}] W${G.wave}/${SUBWAVES}`;
    document.getElementById('hChassis').textContent = G.ch.name;
    document.getElementById('hHp').textContent = `HP ${Math.ceil(G.hp)}/${G.maxHp}`;
    document.getElementById('hLv').textContent = `LV.${G.playerLv} (★${G.masters.size})`;
    document.getElementById('hElapsed').textContent = `${em}:${es}`;
    document.getElementById('hTime').textContent = G.bossFlags.final ? 'FINAL' : `${Math.max(0, G.timeLeft).toFixed(0)}s`;
    document.getElementById('hDash').textContent = `${G.dashCharges}/${G.maxDash}`;
    document.getElementById('hScrap').textContent = G.scrap;
    document.getElementById('hSyn').textContent = G.synergies.size ? [...G.synergies].map(id => SYNERGIES.find(s => s.id === id).icon).join(' ') : '시너지: 대기';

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
    let f = 0;
    if (G.masters.has('MOBILITY')) f |= 1;
    if (G.masters.has('BLAST')) f |= 2;
    if (G.masters.has('MG')) f |= 4;
    if (G.masters.has('MELEE')) f |= 8;
    if (G.masters.has('SUPPORT')) f |= 16;
    if (G.masters.has('SUMMON')) f |= 32;
    if (G.masters.has('DEBUFF')) f |= 64;
    return f;
  }

  // ---- Custom Detailed Visual Draw Helpers ----
  function drawOpenFieldTerrain(st) {
    ctx.fillStyle = st.bg;
    ctx.fillRect(0, 0, W, H);
    if (!G) return;

    ctx.save();
    ctx.translate(-G.camX, -G.camY);

    // Biome terrain patches
    ctx.fillStyle = st.patch;
    for (const p of G.terrain.patches) {
      if (p.x + p.rx < G.camX || p.x - p.rx > G.camX + W || p.y + p.ry < G.camY || p.y - p.ry > G.camY + H) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Tactical crossroads / supply roads across the open field
    ctx.fillStyle = st.road;
    ctx.fillRect(0, WORLD_H / 2 - 42, WORLD_W, 84);
    ctx.fillRect(WORLD_W / 2 - 42, 0, 84, WORLD_H);
    ctx.strokeStyle = 'rgba(251,191,36,0.16)';
    ctx.setLineDash([22, 18]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, WORLD_H / 2); ctx.lineTo(WORLD_W, WORLD_H / 2);
    ctx.moveTo(WORLD_W / 2, 0); ctx.lineTo(WORLD_W / 2, WORLD_H);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 1;

    // Tactical map grid
    ctx.strokeStyle = st.grid;
    const startGx = Math.floor(G.camX / 64) * 64;
    const startGy = Math.floor(G.camY / 64) * 64;
    ctx.beginPath();
    for (let x = startGx; x <= G.camX + W + 64; x += 64) { ctx.moveTo(x, G.camY); ctx.lineTo(x, G.camY + H); }
    for (let y = startGy; y <= G.camY + H + 64; y += 64) { ctx.moveTo(G.camX, y); ctx.lineTo(G.camX + W, y); }
    ctx.stroke();

    // Shell craters
    for (const c of G.terrain.craters) {
      if (c.x + c.r < G.camX || c.x - c.r > G.camX + W || c.y + c.r < G.camY || c.y - c.r > G.camY + H) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r * 0.72, 0, Math.PI * 2); ctx.stroke();
    }

    // Scattered rocks / armor debris
    ctx.fillStyle = st.alien ? 'rgba(90,70,130,0.35)' : 'rgba(82,88,76,0.45)';
    for (const rk of G.terrain.rocks) {
      if (rk.x + 30 < G.camX || rk.x - 30 > G.camX + W || rk.y + 30 < G.camY || rk.y - 30 > G.camY + H) continue;
      ctx.save();
      ctx.translate(rk.x, rk.y); ctx.rotate(rk.rot);
      ctx.fillRect(-rk.w / 2, -rk.h / 2, rk.w, rk.h);
      ctx.restore();
    }

    // Persistent Tank Tread Marks
    for (const tr of G.treads) {
      const a = (tr.life / tr.max) * 0.34;
      ctx.save();
      ctx.translate(tr.x, tr.y); ctx.rotate(tr.ang);
      ctx.fillStyle = `rgba(10,12,10,${a.toFixed(3)})`;
      ctx.fillRect(-5, -13, 10, 4);
      ctx.fillRect(-5, 9, 10, 4);
      ctx.restore();
    }

    // Open-Field Perimeter Hazard Border
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 12]);
    ctx.strokeRect(18, 18, WORLD_W - 36, WORLD_H - 36);
    ctx.setLineDash([]);
    ctx.lineWidth = 1;

    ctx.restore();
  }

  function drawProp(p) {
    if (p.x + p.r + 24 < G.camX || p.x - p.r - 24 > G.camX + W || p.y + p.r + 24 < G.camY || p.y - p.r - 24 > G.camY + H) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.t === 'lava') {
      const grad = ctx.createRadialGradient(0, 0, p.r * 0.15, 0, 0, p.r);
      grad.addColorStop(0, 'rgba(254,215,102,0.55)');
      grad.addColorStop(0.55, 'rgba(234,88,12,0.38)');
      grad.addColorStop(1, 'rgba(67,20,7,0.08)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(251,146,60,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, p.r * 0.92, 0, Math.PI * 2); ctx.stroke();
    } else if (p.t === 'grav') {
      ctx.strokeStyle = 'rgba(56,189,248,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(56,189,248,0.10)'; ctx.fill();
      ctx.strokeStyle = 'rgba(125,211,252,0.7)';
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath(); ctx.moveTo(-18 + k * 20, -14); ctx.lineTo(-6 + k * 20, 0); ctx.lineTo(-18 + k * 20, 14); ctx.stroke();
      }
    } else if (p.t === 'vent') {
      const open = G.ventOpen > 3.5;
      ctx.fillStyle = open ? 'rgba(217,70,239,0.34)' : 'rgba(51,65,85,0.45)';
      ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = open ? '#e879f9' : '#64748b'; ctx.lineWidth = 2.5;
      ctx.stroke();
      for (let k = -24; k <= 24; k += 12) {
        ctx.beginPath(); ctx.moveTo(-26, k); ctx.lineTo(26, k); ctx.stroke();
      }
    } else if (p.t === 'drum') {
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, p.r - 4, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-5, -2.5, 10, 5);
    } else if (p.t === 'wreck') {
      ctx.rotate(p.rot || 0.3);
      ctx.fillStyle = '#334155'; ctx.fillRect(-22, -15, 44, 30);
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.5; ctx.strokeRect(-22, -15, 44, 30);
      ctx.fillStyle = '#475569'; ctx.fillRect(-10, -9, 18, 18);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(6, -3, 18, 6);
    } else if (p.t === 'mine') {
      ctx.fillStyle = '#451a03';
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2; ctx.stroke();
      const blink = p.arm > 0 ? (Math.floor(animTime * 16) % 2 === 0) : (Math.floor(animTime * 3) % 2 === 0);
      ctx.fillStyle = p.arm > 0 ? (blink ? '#fef08a' : '#ef4444') : (blink ? '#ef4444' : '#7f1d1d');
      ctx.beginPath(); ctx.arc(0, 0, 4.2, 0, Math.PI * 2); ctx.fill();
    } else if (p.t === 'emp') {
      ctx.fillStyle = '#0e7490';
      ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, p.r + Math.sin(animTime * 9) * 3, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#cffafe';
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    } else if (p.t === 'crystal') {
      ctx.fillStyle = '#7e22ce';
      ctx.beginPath();
      ctx.moveTo(0, -p.r); ctx.lineTo(p.r * 0.78, -p.r * 0.2); ctx.lineTo(p.r * 0.55, p.r * 0.85);
      ctx.lineTo(-p.r * 0.65, p.r * 0.75); ctx.lineTo(-p.r * 0.8, -p.r * 0.25);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e9d5ff'; ctx.lineWidth = 1.6; ctx.stroke();
    }
    ctx.restore();
  }

  function drawBullet(b) {
    if (b.x < G.camX - 30 || b.x > G.camX + W + 30 || b.y < G.camY - 30 || b.y > G.camY + H + 30) return;
    const a = Math.atan2(b.vy, b.vx);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(a);
    if (b.wave) {
      // Glowing plasma blade crescent
      ctx.strokeStyle = b.boosted ? '#e879f9' : '#38bdf8';
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.arc(-4, 0, b.r, -0.95, 0.95); ctx.stroke();
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(-2, 0, b.r * 0.86, -0.75, 0.75); ctx.stroke();
    } else if (b.kind === 'shell' || b.aoe > 0) {
      // Artillery shell with tracer tail
      const grad = ctx.createLinearGradient(-20, 0, 8, 0);
      grad.addColorStop(0, 'rgba(251,146,60,0)');
      grad.addColorStop(1, b.boosted ? '#e879f9' : '#fb923c');
      ctx.fillStyle = grad;
      ctx.fillRect(-20, -3.5, 22, 7);
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.moveTo(10, 0); ctx.lineTo(2, -4.5); ctx.lineTo(-6, -4.5); ctx.lineTo(-6, 4.5); ctx.lineTo(2, 4.5);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath(); ctx.arc(6, 0, 2.5, 0, Math.PI * 2); ctx.fill();
    } else {
      // High-velocity tracer streak
      ctx.strokeStyle = b.boosted ? '#e879f9' : (b.kind === 'ally' ? '#34d399' : '#fde047');
      ctx.lineWidth = b.boosted ? 3.5 : 2.6;
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(5, 0); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(4, 0, 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawEnemyBullet(b) {
    if (b.x < G.camX - 20 || b.x > G.camX + W + 20 || b.y < G.camY - 20 || b.y > G.camY + H + 20) return;
    const a = Math.atan2(b.vy, b.vx);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(244,63,94,0.35)';
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath(); ctx.ellipse(0, 0, 6.2, 3.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe4e6';
    ctx.beginPath(); ctx.arc(1.5, 0, 2.0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawMinimap() {
    if (!G) return;
    const mw = 160, mh = 120;
    const mx = W - mw - 14, my = H - mh - 14;
    const sx = mw / WORLD_W, sy = mh / WORLD_H;

    ctx.save();
    // Radar container
    ctx.fillStyle = 'rgba(10, 16, 24, 0.84)';
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mx, my, mw, mh);

    // Subtle radar grid
    ctx.strokeStyle = 'rgba(56,189,248,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mx + mw / 2, my); ctx.lineTo(mx + mw / 2, my + mh);
    ctx.moveTo(mx, my + mh / 2); ctx.lineTo(mx + mw, my + mh / 2);
    ctx.stroke();

    // Props
    ctx.fillStyle = 'rgba(148,163,184,0.55)';
    for (const p of G.props) {
      ctx.fillRect(mx + p.x * sx - 1, my + p.y * sy - 1, 2.2, 2.2);
    }

    // Camera viewport box
    ctx.strokeStyle = 'rgba(226,232,240,0.45)';
    ctx.strokeRect(mx + G.camX * sx, my + G.camY * sy, W * sx, H * sy);

    // Enemies & Bosses
    for (const e of G.enemies) {
      const ex = mx + e.x * sx, ey = my + e.y * sy;
      if (e.boss) {
        const pulse = 3.8 + Math.sin(animTime * 8) * 1.4;
        ctx.fillStyle = e.bossTier === 'final' ? '#f43f5e' : '#c084fc';
        ctx.beginPath(); ctx.arc(ex, ey, pulse, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1; ctx.stroke();
      } else if (!e.isPylon) {
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(ex - 1.2, ey - 1.2, 2.4, 2.4);
      }
    }

    // Allies
    ctx.fillStyle = '#34d399';
    for (const al of G.allies) {
      ctx.fillRect(mx + al.x * sx - 1, my + al.y * sy - 1, 2, 2);
    }

    // Player chevron
    const px = mx + G.x * sx, py = my + G.y * sy;
    ctx.save();
    ctx.translate(px, py); ctx.rotate(G.ang);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-3.5, -3.2); ctx.lineTo(-2, 0); ctx.lineTo(-3.5, 3.2); ctx.closePath(); ctx.fill();
    ctx.restore();

    // Label & Coordinates
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 9.5px -apple-system, sans-serif';
    ctx.fillText(`RADAR  ${Math.round(G.x)},${Math.round(G.y)}`, mx + 6, my + 12);
    ctx.restore();
  }

  function draw(dt) {
    const st = G ? STAGES[G.stageIdx] : STAGES[0], alien = st?.alien;
    drawOpenFieldTerrain(st);
    if (!G) { if (glRenderer) glRenderer.clear(); return; }

    ctx.save();
    ctx.translate(-G.camX, -G.camY);

    // Railway Train Gimmick (full open-field width)
    if (st.gim === 'train') {
      const railY = WORLD_H / 2;
      ctx.fillStyle = '#272c33';
      ctx.fillRect(0, railY - 26, WORLD_W, 52);
      ctx.fillStyle = '#4b3f35';
      for (let tx = Math.floor(G.camX / 24) * 24; tx < G.camX + W + 24; tx += 24) {
        ctx.fillRect(tx, railY - 22, 6, 44);
      }
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(0, railY - 16); ctx.lineTo(WORLD_W, railY - 16); ctx.moveTo(0, railY + 16); ctx.lineTo(WORLD_W, railY + 16); ctx.stroke(); ctx.lineWidth = 1;
      if (G.trainWarn > 0) { ctx.fillStyle = 'rgba(239,68,68,0.28)'; ctx.fillRect(G.camX, railY - 30, W, 60); }
      if (G.trainTimer <= 0) {
        // Armored Locomotive + Headlight cone
        ctx.fillStyle = 'rgba(254,240,138,0.22)';
        ctx.beginPath(); ctx.moveTo(G.trainX + 110, railY - 12); ctx.lineTo(G.trainX + 260, railY - 46); ctx.lineTo(G.trainX + 260, railY + 46); ctx.lineTo(G.trainX + 110, railY + 12); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#475569'; ctx.fillRect(G.trainX - 110, railY - 24, 220, 48);
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2; ctx.strokeRect(G.trainX - 110, railY - 24, 220, 48);
        ctx.fillStyle = '#f59e0b'; ctx.fillRect(G.trainX + 94, railY - 20, 14, 40);
      }
    }

    if (st.gim === 'lens') {
      [0, Math.PI].forEach(o => {
        const lx = G.x + Math.cos(G.lensAng + o) * 185, ly = G.y + Math.sin(G.lensAng + o) * 140;
        ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(lx, ly, 36, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(lx, ly, 24, animTime * 3, animTime * 3 + Math.PI * 1.4); ctx.stroke();
        ctx.lineWidth = 1;
      });
    }

    G.props.forEach(drawProp);

    // Boss Telegraphs
    G.telegraphs.forEach(tg => {
      const prog = 1 - Math.max(0, tg.timer / tg.max);
      if (tg.t === 'vortex') {
        ctx.strokeStyle = 'rgba(34,211,238,0.7)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r * (1 - prog * 0.35), 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(168,85,247,0.16)';
        ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r * 0.72, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 1;
      } else if (tg.t === 'strike') {
        ctx.fillStyle = `rgba(244,63,94,${0.15 + prog * 0.3})`;
        ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r * prog, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 1;
      }
    });

    // Boss 4-Way Rotating Laser Beams
    G.beams.forEach(bm => {
      for (let k = 0; k < 4; k++) {
        const a = bm.baseAng + k * (Math.PI / 2);
        const ex = bm.x + Math.cos(a) * bm.len, ey = bm.y + Math.sin(a) * bm.len;
        ctx.save();
        if (bm.warn > 0) {
          ctx.setLineDash([8, 6]);
          ctx.strokeStyle = 'rgba(251,191,36,0.78)'; ctx.lineWidth = 2.5;
        } else {
          ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 11;
          ctx.beginPath(); ctx.moveTo(bm.x, bm.y); ctx.lineTo(ex, ey); ctx.stroke();
          ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 4;
        }
        ctx.beginPath(); ctx.moveTo(bm.x, bm.y); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.restore();
      }
    });

    // Fire Zones & Mines
    G.mines.forEach(m => {
      ctx.fillStyle = m.zone ? 'rgba(251,146,60,0.24)' : 'rgba(239,68,68,0.45)';
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
      if (m.zone) { ctx.strokeStyle = 'rgba(251,146,60,0.5)'; ctx.stroke(); }
    });

    // Faceted XP Crystals & Gear Scrap Pickups
    G.orbs.forEach(o => {
      if (o.x < G.camX - 20 || o.x > G.camX + W + 20 || o.y < G.camY - 20 || o.y > G.camY + H + 20) return;
      const sz = o.big ? 8 : 5;
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(animTime * 2.2);
      ctx.fillStyle = o.big ? '#fbbf24' : '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(0, -sz); ctx.lineTo(sz * 0.75, 0); ctx.lineTo(0, sz); ctx.lineTo(-sz * 0.75, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath(); ctx.arc(0, 0, sz * 0.32, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    // Designed Tactical Hover-Drone Allies
    G.allies.forEach(al => {
      ctx.save();
      ctx.translate(al.x, al.y);
      ctx.rotate(G.turAng);
      ctx.fillStyle = G.masters.has('SUMMON') ? '#fbbf24' : '#10b981';
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ecfdf5'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.arc(2, 0, 2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    // Pylon Energy Tethers, Boss Shield Rings & Debuff Auras
    G.enemies.forEach(e => {
      if (e.isPylon) {
        const own = G.enemies.find(o => o.id === e.ownerId);
        if (own) {
          ctx.strokeStyle = 'rgba(34,211,238,0.58)'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(own.x, own.y); ctx.lineTo(e.x, e.y); ctx.stroke();
          ctx.lineWidth = 1;
        }
      }
      if (e.boss && e.shieldPct > 0) {
        ctx.strokeStyle = 'rgba(56,189,248,0.78)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 14, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 1;
      }
      if (e.burn > 0 || e.acid > 0) {
        ctx.strokeStyle = 'rgba(251,146,60,0.78)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 5, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 1;
      }
    });

    // High-Quality WebGL PBR 3D Rendering synced 1:1 with Open-Field Camera
    if (glRenderer) {
      glRenderer.syncAndRender(G, dt * (saved.speed === 2 ? 2 : 1), animTime, getMasterFlags(), !!alien, G.camX, G.camY);
    } else if (window.SGR3D) {
      const renderList = [{ kind: 'player', y: G.y }];
      G.enemies.forEach(e => renderList.push({ kind: 'enemy', y: e.y, e }));
      renderList.sort((a, b) => a.y - b.y);
      renderList.forEach(item => {
        if (item.kind === 'player') {
          const tur = G.ch.mode === 'blade' ? G.bladeAng : (G.ch.mode === 'command' ? G.radarAng : G.turAng);
          window.SGR3D.drawPlayer(ctx, G.x, G.y, G.ch.mode, G.ang, tur, getMasterFlags(), G.dashActive > 0, animTime);
        } else {
          const e = item.e;
          window.SGR3D.drawEnemy(ctx, e.x, e.y, e.model || 'empire', e.ang || 0, e.turAng || 0, e.scale || 7, animTime, e.burn > 0 || e.acid > 0, e.boss && e.phase === 2);
        }
      });
    }

    // Designed Projectiles, Sparks & FX
    G.bullets.forEach(drawBullet);
    G.eBullets.forEach(drawEnemyBullet);

    G.sparks.forEach(sp => {
      ctx.globalAlpha = Math.max(0, sp.life / sp.max);
      ctx.fillStyle = sp.col;
      ctx.fillRect(sp.x - sp.sz / 2, sp.y - sp.sz / 2, sp.sz, sp.sz);
    });
    ctx.globalAlpha = 1;

    G.fx.forEach(f => {
      ctx.globalAlpha = Math.max(0, f.life / f.max);
      ctx.strokeStyle = f.col; ctx.lineWidth = f.t === 'slash' ? 6 : 3;
      if (f.t === 'beam') { ctx.beginPath(); ctx.moveTo(f.x, G.camY); ctx.lineTo(f.x, f.y); ctx.stroke(); }
      else {
        const r = f.t === 'ring' ? f.r * (0.45 + 0.55 * (1 - f.life / f.max)) : f.r;
        ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.lineWidth = 1; ctx.globalAlpha = 1;
    });

    ctx.restore();

    // Screen-Space HUD Elements: Tactical Minimap & Escape Pod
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
