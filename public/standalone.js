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
  const IS_MOBILE_ENV = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
    (('ontouchstart' in window || navigator.maxTouchPoints > 0) && Math.min(window.innerWidth, window.innerHeight) < 1024) ||
    /[?&]mobile=1/.test(location.search || '');
  if (IS_MOBILE_ENV) document.body.classList.add('is-mobile-ui');

  let W = canvas.width || 1120;
  let H = canvas.height || 560;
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
      { id: 'epic', idx: 3, label: '에픽', color: '#38bdf8', bg: 'rgba(56,189,248,0.22)', border: '#0284c7', mult: 2.3 },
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
    getTerrainInfo: () => ({ h: 0, slope: 0, zone: 'plain', label: '평원', onBridge: false, inRiver: false, spdMult: 1, dmgMult: 1 }),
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
  function ensureGlRendererReady() {
    if (glRenderer && typeof glRenderer.isContextLost === 'function' && glRenderer.isContextLost()) {
      glRenderer = null;
    }
    if (!glRenderer && glCanvas && window.SGR3D_HQ && window.SGR3D_HQ.GameRenderer) {
      try {
        glRenderer = new window.SGR3D_HQ.GameRenderer(glCanvas, Math.max(320, W || 1120), Math.max(240, H || 560));
      } catch (e) {
        console.warn('3D WebGL re-init skipped, using 2.5D fallback:', e);
        glRenderer = null;
      }
    }
    return glRenderer;
  }
  if (glCanvas) {
    glCanvas.addEventListener('webglcontextlost', (ev) => {
      try { ev.preventDefault(); } catch (_) {}
      glRenderer = null;
    }, false);
    glCanvas.addEventListener('webglcontextrestored', () => {
      ensureGlRendererReady();
    }, false);
  }

  function applyDynamicWidescreen(vw, vh) {
    const effW = Math.max(vw || window.innerWidth, vh || window.innerHeight);
    const effH = Math.min(vw || window.innerWidth, vh || window.innerHeight);
    const aspect = Math.max(1.32, Math.min(2.42, effW / Math.max(1, effH)));
    const nextH = IS_MOBILE_ENV ? 520 : 620;
    const nextW = Math.round(nextH * aspect);
    if (nextW === W && nextH === H && canvas.width === nextW) {
      if (glRenderer && (glRenderer.W !== W || glRenderer.H !== H) && typeof glRenderer.resize === 'function') {
        glRenderer.resize(W, H);
      }
      return;
    }
    W = nextW;
    H = nextH;
    canvas.width = W;
    canvas.height = H;
    if (glRenderer && typeof glRenderer.resize === 'function') {
      glRenderer.resize(W, H);
    } else if (glCanvas) {
      glCanvas.width = W;
      glCanvas.height = H;
    }
    if (typeof RADAR_RECT !== 'undefined' && RADAR_RECT) RADAR_RECT.x = W - RADAR_RECT.w - 12;
  }
  window.__SGR_ON_VIEWPORT_RESIZE = applyDynamicWidescreen;
  window.addEventListener('resize', () => {
    const vp = window.__SGR_VIEWPORT;
    applyDynamicWidescreen(vp ? vp.w : window.innerWidth, vp ? vp.h : window.innerHeight);
  }, { passive: true });

  // ===========================================================================
  // 1. Audio & Haptic Feedback Engine (Volume Sliders + Native/Web Haptics)
  // ===========================================================================
  let sfxEnabled = true;
  let sfxVolume = 0.85;
  let hapticsEnabled = true;
  let audioCtx = null;

  function triggerHaptic(kind = 'light') {
    if (!hapticsEnabled) return;
    try {
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.haptics) {
        window.webkit.messageHandlers.haptics.postMessage(kind);
        return;
      }
    } catch (_) {}
    if (navigator.vibrate) {
      try {
        const pat = kind === 'heavy' ? [38, 22, 48] : (kind === 'medium' ? 24 : 11);
        navigator.vibrate(pat);
      } catch (_) {}
    }
  }

  function ensureAudio() {
    if (!sfxEnabled || sfxVolume <= 0.005) return null;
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
    if (type === 'evo' || type === 'glass_smash') triggerHaptic('heavy');
    else if (type === 'level' || type === 'chest' || type === 'eject_launch') triggerHaptic('medium');
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const v = Math.max(0.01, Math.min(1.2, sfxVolume));
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.connect(gain);
      gain.connect(ac.destination);
      if (type === 'hit') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(135, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
        gain.gain.setValueAtTime(0.18 * v, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now); osc.stop(now + 0.16);
      } else if (type === 'evo') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(360, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.28);
        gain.gain.setValueAtTime(0.16 * v, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.start(now); osc.stop(now + 0.34);
      } else if (type === 'chest') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.setValueAtTime(660, now + 0.08);
        osc.frequency.setValueAtTime(880, now + 0.16);
        gain.gain.setValueAtTime(0.14 * v, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
        osc.start(now); osc.stop(now + 0.30);
      } else if (type === 'level') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(720, now + 0.18);
        gain.gain.setValueAtTime(0.12 * v, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now); osc.stop(now + 0.22);
      } else if (type === 'boom') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(95, now);
        osc.frequency.exponentialRampToValueAtTime(28, now + 0.11);
        gain.gain.setValueAtTime(0.08 * v, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now); osc.stop(now + 0.12);
      } else if (type === 'napalm_lob') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(210, now);
        osc.frequency.exponentialRampToValueAtTime(92, now + 0.19);
        gain.gain.setValueAtTime(0.11 * v, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
        osc.start(now); osc.stop(now + 0.21);
      } else if (type === 'eject_launch') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.48);
        gain.gain.setValueAtTime(0.18 * v, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
        osc.start(now); osc.stop(now + 0.52);
      } else if (type === 'glass_smash') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(78, now);
        osc.frequency.exponentialRampToValueAtTime(24, now + 0.34);
        gain.gain.setValueAtTime(0.32 * v, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.start(now); osc.stop(now + 0.36);
        const crackOsc = ac.createOscillator();
        const crackGain = ac.createGain();
        crackOsc.type = 'square';
        crackOsc.frequency.setValueAtTime(1480, now);
        crackOsc.frequency.exponentialRampToValueAtTime(290, now + 0.18);
        crackGain.gain.setValueAtTime(0.20 * v, now);
        crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
        crackOsc.connect(crackGain);
        crackGain.connect(ac.destination);
        crackOsc.start(now); crackOsc.stop(now + 0.20);
      }
    } catch (_) {}
  }

  function triggerHitFeedback(dmg) {
    playSfx('hit');
    triggerHaptic(dmg >= 25 ? 'heavy' : 'medium');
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
  // 2. Game Data: 7 Attributes × 8 Traits (28 Attack ↔ 28 Support 1:1 EVO Pairs) + 7 Dual-EVO Transcendent Fusions (2-Slot)
  // ===========================================================================
  const ATTACK_TRAITS = [
    // 근접 (melee) 4종
    { id: 'blade',          attr: 'melee',    name: '포신 플라즈마검',   partner: 'sup_maxhp',        evoName: '엑스칼리버 검기',     evoDesc: '포신 대검을 크게 휘둘러 광역 검기를 날리고 체력을 흡수합니다.', desc: '포신에 장착된 플라즈마 검을 물리적으로 휘둘러 근접 적을 베어냅니다.' },
    { id: 'orbital_saw',    attr: 'melee',    name: '회전 톱날 위성',    partner: 'sup_melee',        evoName: '무한 수호자 톱날',    evoDesc: '꺼지지 않는 초고속 톱날 방어막이 접근하는 적을 갈아버립니다.', desc: '전차 주위를 공전하며 적을 밀쳐내는 회전 톱날을 전개합니다.' },
    { id: 'chain_flail',    attr: 'melee',    name: '강철 철퇴 사슬',    partner: 'sup_knock',        evoName: '지옥불 유성추',       evoDesc: '초대형 가시 유성추가 고속 공전하며 충돌 시 화염 충격파를 터뜨립니다.', desc: '묵직한 가시 철퇴를 전차 외곽에 휘둘러 적을 강하게 날려버립니다.' },
    { id: 'seismic_hammer', attr: 'melee',    name: '진동 파쇄 해머',    partner: 'sup_berserk',      evoName: '대지분쇄 타이탄 해머', evoDesc: '전차 전후방에 거대 지진 균열을 연속 폭발시켜 적 대열을 붕괴시킵니다.', desc: '유압 해머로 지면을 강타해 근중거리 지진 충격파를 일으킵니다.' },
    // 범위 (aoe) 4종
    { id: 'he_cannon',      attr: 'aoe',      name: '고폭 주포',         partner: 'sup_aoe',          evoName: '시즈 저거너트포',     evoDesc: '초대형 집속 고폭탄을 발사해 광역 연쇄 폭발을 일으킵니다.', desc: '전방 적에게 폭발성 고폭 포탄을 발사합니다.' },
    { id: 'missile',        attr: 'aoe',      name: '유도 로켓 포드',    partner: 'sup_blast',        evoName: '샤크마우스 포격',     evoDesc: '초대형 유도 집속 로켓 일제 사격으로 전장을 초토화합니다.', desc: '적을 추적해 폭발하는 유도 로켓을 발사합니다.' },
    { id: 'cluster_mortar', attr: 'aoe',      name: '다연장 박격포',     partner: 'sup_shrapnel',     evoName: '카펫 밤버 포격망',    evoDesc: '적 밀집 구역에 다연장 자탄 박격포를 연속 투하해 융단 폭격합니다.', desc: '곡사 포탄을 발사해 착탄 지점과 주변에 분열 파편 폭발을 일으킵니다.' },
    { id: 'flak_burst',     attr: 'aoe',      name: '대공 확산 산탄포',  partner: 'sup_overpressure', evoName: '스카이 브레이커 탄막', evoDesc: '부채꼴 고압 파열 산탄을 2연속 난사해 접근하는 군집을 즉시 증발시킵니다.', desc: '전방 부채꼴 범위에 폭발성 확산 파열탄을 일제 발사합니다.' },
    // 디버프 (debuff) 4종
    { id: 'lightning',      attr: 'debuff',   name: '테슬라 낙뢰 코일',  partner: 'sup_vuln',         evoName: '슈퍼셀 썬더스톰',     evoDesc: '무작위 적들에게 연속 연쇄 번개 폭풍을 내리꽂습니다.', desc: '주변 적의 머리 위로 고압 낙뢰를 내리칩니다.' },
    { id: 'molotov',        attr: 'debuff',   name: '네이팜 소이탄',     partner: 'sup_scrap',        evoName: '연료통 지옥불',       evoDesc: '전차 주변을 푸른 화염 지옥불 고리로 불태웁니다.', desc: '적 밀집 지역에 화염 지대를 생성하는 소이탄을 투척합니다.' },
    { id: 'cryo_thrower',   attr: 'debuff',   name: '극저온 냉각 방사기',partner: 'sup_frostbite',    evoName: '절대영도 블리자드',   evoDesc: '전방위 극저온 냉기 폭풍을 분사해 적을 동결·둔화시키고 파쇄합니다.', desc: '전방 적에게 극저온 냉기탄을 분사해 이동속도를 크게 늦춥니다.' },
    { id: 'acid_sprayer',   attr: 'debuff',   name: '강산 부식 분사기',  partner: 'sup_corrode',      evoName: '맹독 멜트다운 지대',  evoDesc: '강산성 부식 탄환이 적의 장갑을 녹이고 연쇄 부식 폭발을 일으킵니다.', desc: '적의 방어력을 약화시키는 부식성 산성 용액을 분사합니다.' },
    // 보조무기 (sub) 4종
    { id: 'gatling',        attr: 'sub',      name: '동축 개틀링',       partner: 'sup_pierce',       evoName: '쿼드 벌컨 폭풍',      evoDesc: '재장전 없는 4연장 고속 벌컨 탄막을 쏟아붓습니다.', desc: '가까운 적을 향해 고속 관통탄을 연사합니다.' },
    { id: 'drill',          attr: 'sub',      name: '관통 레일 드릴',    partner: 'sup_projspd',      evoName: '휘파람 화살',         evoDesc: '초고속 유도 레일 화살이 전장을 종횡무진 관통합니다.', desc: '적 대열을 뚫고 반사되는 초고속 관통 드릴을 발사합니다.' },
    { id: 'twin_autocannon',attr: 'sub',      name: '쌍열 기관포',       partner: 'sup_caliber',      evoName: '헤비 레일 오토캐논',  evoDesc: '대구경 철갑 쌍열 기관포가 보스와 중장갑 적을 집중 분쇄합니다.', desc: '높은 단발 화력과 저지력을 지닌 대구경 쌍열 철갑탄을 사격합니다.' },
    { id: 'ricochet_disc',  attr: 'sub',      name: '도탄 회전 원반',    partner: 'sup_bounce',       evoName: '무한 바운스 소우디스크',evoDesc: '초고속 플라즈마 원반이 적들 사이를 연속 도탄하며 난도질합니다.', desc: '적에게 명중할 때마다 다음 표적으로 튕기는 회전 원반을 발사합니다.' },
    // 기동 (mobility) 4종
    { id: 'boomerang',      attr: 'mobility', name: '자이로 부메랑',     partner: 'sup_spd',          evoName: '자기장 다트 폭풍',    evoDesc: '거대한 쌍발 자기장 다트가 회전하며 적을 갈아낸 뒤 복귀합니다.', desc: '적을 관통한 뒤 전차로 돌아오는 회전 부메랑을 투척합니다.' },
    { id: 'shock_dash',     attr: 'mobility', name: '음속 충격파 포드',  partner: 'sup_crit',         evoName: '하이퍼 소닉 버스트',  evoDesc: '초음속 충격파 파동을 전방위로 연쇄 발사해 적진을 찢어발깁니다.', desc: '기동 방향을 따라 적을 관통하는 고속 음속 충격파를 방출합니다.' },
    { id: 'afterburner_trail',attr:'mobility',name: '플라즈마 화염 궤적',partner: 'sup_turbo',        evoName: '혜성 니트로 트레일',  evoDesc: '주행 경로마다 고열 플라즈마 폭염 궤적과 후방 분사 화염파를 남깁니다.', desc: '전차가 이동하는 궤적을 따라 추격하는 적을 태우는 화염 트레일을 남깁니다.' },
    { id: 'arc_whip',       attr: 'mobility', name: '전격 플라즈마 채찍',partner: 'sup_evasion',      evoName: '썬더 래쉬 템페스트',  evoDesc: '양측 전격 채찍이 초광역 호를 그리며 주변 적을 감전·타격합니다.', desc: '기동 중 측면과 전방의 적을 빠르게 후려치는 전격 채찍을 휘두릅니다.' },
    // 소환 (summon) 4종
    { id: 'drone',          attr: 'summon',   name: '자율 타격 드론',    partner: 'sup_cd',           evoName: '디스트로이어 편대',   evoDesc: '중무장 드론 편대가 유도 미사일과 수리 빔을 동시에 지원합니다.', desc: '전차 주위를 선회하며 적을 자동 요격하는 드론을 전개합니다.' },
    { id: 'turret_pod',     attr: 'summon',   name: '자동 포탑 비콘',    partner: 'sup_dur',          evoName: '이지스 화력 거점',    evoDesc: '중화기 포탑 비콘이 전방위 집중 사격과 지뢰망을 동시에 전개합니다.', desc: '주변 적을 자동 요격하는 전술 포탑 일제 사격과 지뢰를 투하합니다.' },
    { id: 'mine_layer',     attr: 'summon',   name: '자율 지뢰 투사기',  partner: 'sup_payload',      evoName: '스파이더 추적 지뢰망',evoDesc: '적에게 스스로 접근해 대폭발을 일으키는 자율 스파이더 지뢰를 대량 살포합니다.', desc: '전차 주변에 적이 접근하면 폭발하는 고폭 근접 지뢰를 매설합니다.' },
    { id: 'hover_sentinel', attr: 'summon',   name: '호버 센티넬 포드',  partner: 'sup_uplink',       evoName: '오르빗 가디언 위성',  evoDesc: '고출력 호버 가디언이 장거리 관통 레이저 빔으로 정예 표적을 저격합니다.', desc: '상공에 부유하며 장거리 정밀 에너지탄을 사격하는 센티넬을 호출합니다.' },
    // 지원 (support) 4종
    { id: 'forcefield',     attr: 'support',  name: '역장 펄스 생성기',  partner: 'sup_armor',        evoName: '압력 중력 역장',      evoDesc: '넓은 중력 역장이 적의 이동을 크게 둔화시키고 지속 피해를 줍니다.', desc: '전차 주변에 지속 피해와 둔화를 주는 방어 역장을 펼칩니다.' },
    { id: 'laser',          attr: 'support',  name: '궤도 위성 레이저',  partner: 'sup_regen',        evoName: '아르콘 소멸 광선',    evoDesc: '고출력 위성 광선이 전장을 휩쓸며 모든 표적을 소멸시킵니다.', desc: '하늘에서 고출력 궤도 레이저를 내려꽂아 광역 피해를 입힙니다.' },
    { id: 'emp_nova',       attr: 'support',  name: 'EMP 충격 노바',     partner: 'sup_shieldgen',    evoName: '슈퍼노바 블랙아웃',   evoDesc: '주기적으로 초광역 EMP 노바를 방출해 적 탄환을 소거하고 마비시킵니다.', desc: '전차 중심으로 전자기 펄스를 방출해 주변 적을 둔화·타격하고 적 탄환을 지웁니다.' },
    { id: 'nano_swarm',     attr: 'support',  name: '나노 리페어 스웜',  partner: 'sup_medkit',       evoName: '불멸의 이지스 스웜',  evoDesc: '나노 드론 군집이 적의 생체·동력을 흡수해 전차 내구도를 지속 회복합니다.', desc: '주변 적을 침식해 피해를 주고 전차 체력을 회복하는 나노 군집을 방출합니다.' }
  ];

  const SUPPORT_TRAITS = [
    // 근접 (melee) 4종
    { id: 'sup_maxhp',        attr: 'melee',    name: '비상 장갑 격벽',   partner: 'blade',           stat: '최대 체력 +16% / Lv',               desc: '최대 내구도를 늘리고 즉시 일부 체력을 회복합니다.' },
    { id: 'sup_melee',        attr: 'melee',    name: '충격파 증폭기',    partner: 'orbital_saw',     stat: '근접 화력 +15% / Lv',               desc: '플라즈마검·회전 톱날·철퇴 등 근접 공격 피해와 사거리를 강화합니다.' },
    { id: 'sup_knock',        attr: 'melee',    name: '유압 반동 피스톤', partner: 'chain_flail',     stat: '넉백 +24% · 근접화력 +8% / Lv',     desc: '근접 및 충격 무기의 적 밀쳐내기 거리와 파괴력을 높입니다.' },
    { id: 'sup_berserk',      attr: 'melee',    name: '광전사 과부하 코어',partner: 'seismic_hammer', stat: '체력 손실 비례 화력 최대 +22% / Lv', desc: '전차 체력이 낮아질수록 모든 공격 화력이 폭발적으로 증가합니다.' },
    // 범위 (aoe) 4종
    { id: 'sup_aoe',          attr: 'aoe',      name: '고폭 장약',        partner: 'he_cannon',       stat: '공격 범위 +14% / Lv',               desc: '폭발·역장·검기·화염의 공격 범위를 넓힙니다.' },
    { id: 'sup_blast',        attr: 'aoe',      name: '집속 탄두 모듈',   partner: 'missile',         stat: '폭발·광역 피해 +12% / Lv',          desc: '고폭탄·미사일·박격포·레이저 등 광역 폭발 위력을 증폭합니다.' },
    { id: 'sup_shrapnel',     attr: 'aoe',      name: '파편 분열 탄체',   partner: 'cluster_mortar',  stat: '광역 피해 +9% · 범위 +7% / Lv',     desc: '폭발 탄두에 분열 파편을 추가해 폭발 반경과 화력을 동시에 늘립니다.' },
    { id: 'sup_overpressure', attr: 'aoe',      name: '고압 폭풍 노즐',   partner: 'flak_burst',      stat: '치명타 피해 +16% / Lv',             desc: '고압 작약으로 치명타 적중 시 폭발 피해 배율을 크게 높입니다.' },
    // 디버프 (debuff) 4종
    { id: 'sup_vuln',         attr: 'debuff',   name: '부식성 탄약 코팅', partner: 'lightning',       stat: '취약 피해 +10% · 지속 +15% / Lv',   desc: '적에게 입히는 취약 피해와 디버프 지속시간을 늘립니다.' },
    { id: 'sup_scrap',        attr: 'debuff',   name: '고철 회수 레이더', partner: 'molotov',         stat: '고철·샘플 +14% / Lv',               desc: '전리품 고철과 연구 샘플 획득량을 늘립니다.' },
    { id: 'sup_frostbite',    attr: 'debuff',   name: '극저온 냉매 캡슐', partner: 'cryo_thrower',    stat: '둔화·디버프 적 피해 +12% / Lv',     desc: '이동이 둔화되거나 약화된 적에게 입히는 피해를 증폭합니다.' },
    { id: 'sup_corrode',      attr: 'debuff',   name: '장갑 용해 촉매',   partner: 'acid_sprayer',    stat: '적 방패·장갑 관통 +12% · 보스 +8% / Lv', desc: '방패병·중장갑 적의 피해 경감을 무력화하고 보스 피해를 높입니다.' },
    // 보조무기 (sub) 4종
    { id: 'sup_pierce',       attr: 'sub',      name: '위상 관통 렌즈',   partner: 'gatling',         stat: '관통·연쇄 +1 / Lv',                 desc: '투사체 관통 횟수와 연쇄 타격 수를 늘립니다.' },
    { id: 'sup_projspd',      attr: 'sub',      name: '전자기 가속 레일', partner: 'drill',           stat: '탄속 +16% / Lv',                    desc: '모든 투사체와 톱날의 속도를 가속합니다.' },
    { id: 'sup_caliber',      attr: 'sub',      name: '대구경 철갑 약실', partner: 'twin_autocannon', stat: '기본 공격력 +10% / Lv',             desc: '주포 및 보조 기관포의 기본 탄두 화력을 직접 강화합니다.' },
    { id: 'sup_bounce',       attr: 'sub',      name: '자기 반발 코어',   partner: 'ricochet_disc',   stat: '도탄 +1 · 탄속 +8% / Lv',           desc: '원반·드릴의 도탄 횟수와 비행 탄속을 높입니다.' },
    // 기동 (mobility) 4종
    { id: 'sup_spd',          attr: 'mobility', name: '고출력 추진기',    partner: 'boomerang',       stat: '이동속도 +10% / Lv',                desc: '전차 주행 속도와 회피 기동력을 높입니다.' },
    { id: 'sup_crit',         attr: 'mobility', name: '전술 기동 사격칩', partner: 'shock_dash',      stat: '치명타 +8% · 기동 사격 보정 / Lv',  desc: '기동 중 치명타 확률과 주행 선회 반응성을 높입니다.' },
    { id: 'sup_turbo',        attr: 'mobility', name: '애프터버너 터보',  partner: 'afterburner_trail',stat:'이동속도 +7% · 험지저항 +10% / Lv', desc: '강물·산악·모래지옥의 이동속도 감소를 상쇄하고 기동력을 높입니다.' },
    { id: 'sup_evasion',      attr: 'mobility', name: '위상 회피 자이로', partner: 'arc_whip',        stat: '피격 회피율 +6% / Lv (최대 35%)',   desc: '적의 공격을 위상 기동으로 완전 회피할 확률을 부여합니다.' },
    // 소환 (summon) 4종
    { id: 'sup_cd',           attr: 'summon',   name: '오버클럭 칩',      partner: 'drone',           stat: '쿨다운 -8% / Lv',                   desc: '모든 무기와 소환수의 발사 및 재사용 대기시간을 단축합니다.' },
    { id: 'sup_dur',          attr: 'summon',   name: '외골격 축전기',    partner: 'turret_pod',      stat: '지속시간 +16% / Lv',                desc: '드론·포탑·톱날·화염의 유지 시간을 늘립니다.' },
    { id: 'sup_payload',      attr: 'summon',   name: '고밀도 탄약고',    partner: 'mine_layer',      stat: '소환·지뢰 화력 +15% / Lv',          desc: '드론·포탑·지뢰·센티넬의 공격력을 크게 높입니다.' },
    { id: 'sup_uplink',       attr: 'summon',   name: '위성 전술 업링크', partner: 'hover_sentinel',  stat: '소환 화력 +10% · 쿨다운 -4% / Lv',  desc: '전술 위성 링크로 소환 무기의 반응 속도와 화력을 높입니다.' },
    // 지원 (support) 4종
    { id: 'sup_armor',        attr: 'support',  name: '반응 장갑판',      partner: 'forcefield',      stat: '피해 경감 +7% / Lv',                desc: '적의 모든 공격으로 받는 피해를 줄여줍니다.' },
    { id: 'sup_regen',        attr: 'support',  name: '나노 수리 코어',   partner: 'laser',           stat: '초당 회복 +1.4% / Lv',              desc: '전투 중 장갑 내구도를 지속적으로 자동 수리합니다.' },
    { id: 'sup_shieldgen',    attr: 'support',  name: '에너지 배리어 셀', partner: 'emp_nova',        stat: '7초마다 최대체력 8% 보호막 / Lv',   desc: '피격을 우선 흡수하는 재생성 에너지 배리어를 생성합니다.' },
    { id: 'sup_medkit',       attr: 'support',  name: '야전 응급 수리킷', partner: 'nano_swarm',      stat: '수집범위 +18% · 경험치 +10% / Lv',  desc: '에너지 코어 수집 반경과 경험치 획득 효율을 높입니다.' }
  ];

  // ★ Dual-EVO Transcendent Weapon Fusions (Consumes 2 awakened EVOs -> Occupies 2 Attack Trait Slots!)
  const TRANSCEND_FUSIONS = [
    {
      id: 'astral_bladestorm', attr: 'melee', slots: 2,
      reqs: ['blade', 'orbital_saw'],
      name: '아스트랄 성검 폭풍',
      recipeLabel: '엑스칼리버 검기 EVO + 무한 수호자 톱날 EVO',
      desc: '초대형 아스트랄 성검 포신 참격으로 5연발 황금 검기를 날리고, 이중 궤도 성검 톱날 10기가 적진을 분쇄하며 체력을 흡수합니다.'
    },
    {
      id: 'armageddon_siege', attr: 'aoe', slots: 2,
      reqs: ['he_cannon', 'molotov'],
      name: '아마겟돈 열핵 공성포',
      recipeLabel: '시즈 저거너트포 EVO + 연료통 지옥불 EVO',
      desc: '열핵 공성 포탄을 일제 사격해 착탄 지점마다 연쇄 대폭발과 청염 플라즈마 크레이터를 동시에 생성합니다.'
    },
    {
      id: 'zeus_judgement', attr: 'debuff', slots: 2,
      reqs: ['lightning', 'laser'],
      name: '천벌의 제우스 궤도포',
      recipeLabel: '슈퍼셀 썬더스톰 EVO + 아르콘 소멸 광선 EVO',
      desc: '하늘에서 심판의 궤도 소멸 광선과 8연쇄 뇌전 폭풍을 동시 낙하시켜 적의 방어를 붕괴시킵니다.'
    },
    {
      id: 'valkyrie_armada', attr: 'summon', slots: 2,
      reqs: ['drone', 'missile'],
      name: '발키리 강습 모함단',
      recipeLabel: '디스트로이어 편대 EVO + 샤크마우스 포격 EVO',
      desc: '6기의 발키리 강습 드론 편대와 전방위 유도 집속 미사일 폭격이 전장을 초토화하고 장갑을 수리합니다.'
    },
    {
      id: 'hyper_railstorm', attr: 'sub', slots: 2,
      reqs: ['gatling', 'drill'],
      name: '하이퍼 레일 벌컨',
      recipeLabel: '쿼드 벌컨 폭풍 EVO + 휘파람 화살 EVO',
      desc: '6연장 초고속 전자기 탄막과 자동 유도 관통 레일 화살이 모든 적 대열을 끝없이 꿰뚫습니다.'
    },
    {
      id: 'tempest_chakram', attr: 'mobility', slots: 2,
      reqs: ['boomerang', 'shock_dash'],
      name: '시공 폭풍 차크람',
      recipeLabel: '자기장 다트 폭풍 EVO + 하이퍼 소닉 버스트 EVO',
      desc: '전방위 초음속 충격파와 6개의 거대 시공 차크람이 전장을 왕복하며 적을 갈아냅니다.'
    },
    {
      id: 'aegis_sanctuary', attr: 'support', slots: 2,
      reqs: ['forcefield', 'turret_pod'],
      name: '이지스 절대 성역',
      recipeLabel: '압력 중력 역장 EVO + 이지스 화력 거점 EVO',
      desc: '초대형 절대 성역 역장이 적을 결박·분쇄하고 성역 포탑 탄막과 보호막 회복을 동시에 제공합니다.'
    }
  ];

  const ATK_BY_ID = Object.fromEntries(ATTACK_TRAITS.map(t => [t.id, t]));
  const SUP_BY_ID = Object.fromEntries(SUPPORT_TRAITS.map(t => [t.id, t]));
  const TRANSCEND_BY_ID = Object.fromEntries(TRANSCEND_FUSIONS.map(t => [t.id, t]));

  // ===========================================================================
  // 3. Chassis, Stages & Survivor.io-Style Equipment System
  // ===========================================================================
  // ===========================================================================
  // 13 Chassis Roster: 일반(1) < 레어(1: 쉬움 올클리어) < 에픽(8: 상점 7 + 어려움 올클리어 1) < 레전드(3)
  // ===========================================================================
  const CHASSIS = [
    // [일반] 기본 지급 (1.0x)
    {
      id: 'vanguard', name: 'SGR-01 뱅가드', grade: '일반', tierRank: 0, mode: 'cannon', icon: 'cannon',
      startAtk: 'he_cannon', hp: 165, atk: 24, spd: 182, specMult: 1.0, priceCrystals: 0, codexGems: 300,
      desc: '균형 잡힌 기동성과 화력을 갖춘 표준 주력 기갑전차.',
      perks: ['표준 주력 기갑 설계', '제식 올리브 그린 & 커스텀 그래피티 도색']
    },
    // [레어] 스테이지 1~20 쉬움 난이도 전체 클리어 보상 (1.5x)
    {
      id: 'rhino_bastion', name: '라이노 바스티온', grade: '레어', tierRank: 1, mode: 'siege', icon: 'rhino_bastion',
      startAtk: 'seismic_hammer', hp: 248, atk: 36, spd: 192, specMult: 1.5, priceCrystals: 0, unlockRule: 'easy_all', codexGems: 800,
      drBonus: 0.15, terrainResBonus: 0.60,
      desc: '전면 V-유압 공성 도저 블레이드와 중앙 돌파 뿔, 이중 ERA 반응장갑을 장착한 중장갑 돌파 전차.',
      perks: ['기본 피해 경감 +15% · 산악/험지 감속 상쇄 +60%', '획득 조건: 전체 스테이지 [쉬움] 이상 클리어']
    },
    // [에픽 1/8] 샤크탱크 (2.0x, +20% 가격 = 54,000)
    {
      id: 'shark', name: '샤크탱크', grade: '에픽', tierRank: 2, mode: 'cannon', icon: 'shark',
      startAtk: 'he_cannon', hp: 330, atk: 48, spd: 218, specMult: 2.0, priceCrystals: 54000, codexGems: 1800,
      riverSpdBonus: 0.50, aoeBonus: 0.30, magnetBonus: 0.30,
      desc: '미드나잇 네이비·매트 블랙 스텔스 장갑과 전면 상어 이빨 헤드, 수륙양용 V-클로우 궤도를 탑재한 에픽 강습 전차.',
      perks: ['강물 도하 감속 상쇄 +50%', '모든 폭발 범위 +30% · 수집 범위 +30%']
    },
    // [에픽 2/8] 펜리르 울프하운드 (2.0x, +20% 가격 = 66,000)
    {
      id: 'wolfhound', name: '펜리르 울프하운드', grade: '에픽', tierRank: 2, mode: 'cannon', icon: 'wolfhound',
      startAtk: 'shock_dash', hp: 320, atk: 49, spd: 238, specMult: 2.0, priceCrystals: 66000, codexGems: 1800,
      spdBonus: 0.26, evasionBonus: 0.10, critBonus: 0.12,
      desc: '사이버 울프 하악·6연장 티타늄 송곳니 스나우트, 포탑 센서 이어, 4기의 측면 슈라우드 VTOL 터보팬을 갖춘 고속 추격 전차.',
      perks: ['이동속도 +26% · 피격 회피율 +10%', '치명타 확률 +12%']
    },
    // [에픽 3/8] 데저트 스콜피온 (2.0x, +20% 가격 = 69,600)
    {
      id: 'scorpion_king', name: '데저트 스콜피온', grade: '에픽', tierRank: 2, mode: 'cannon', icon: 'scorpion_king',
      startAtk: 'acid_sprayer', hp: 336, atk: 48, spd: 206, specMult: 2.0, priceCrystals: 69600, codexGems: 1800,
      vulnBonus: 0.32, corrodeBonus: 0.25, quicksandImmune: true,
      desc: '전면 다관절 유압 집게 클로 암과 후방 7절 아치형 플라즈마 스팅어 테일을 탑재한 사막 화학전 중전차.',
      perks: ['디버프·취약 피해 +32% · 적 방패 관통 +25%', '모래지옥 감속 및 견인 완전 면역']
    },
    // [에픽 4/8] 골리앗 드론모함 (2.0x, +20% 가격 = 76,800)
    {
      id: 'goliath_carrier', name: '골리앗 드론모함', grade: '에픽', tierRank: 2, mode: 'cannon', icon: 'goliath_carrier',
      startAtk: 'drone', hp: 348, atk: 47, spd: 198, specMult: 2.0, priceCrystals: 76800, codexGems: 1800,
      summonBonus: 0.35, extraDrone: 1, cdBonus: 0.10,
      desc: '좌우 전자기 캐터펄트 비행갑판과 대기 쿼드드론 4기, 우현 다층 함교 아일랜드 및 회전 위상배열 레이더를 갖춘 육상 강습모함.',
      perks: ['소환·드론·포탑 화력 +35% · 기본 드론 +1기 추가 출격', '전체 무기 쿨다운 -10%']
    },
    // [에픽 5/8] 이그니스 살라만더 (2.0x, +20% 가격 = 69,600)
    {
      id: 'salamander', name: '이그니스 살라만더', grade: '에픽', tierRank: 2, mode: 'siege', icon: 'salamander',
      startAtk: 'molotov', hp: 342, atk: 49, spd: 204, specMult: 2.0, priceCrystals: 69600, codexGems: 1800,
      aoeDmgBonus: 0.30, durBonus: 0.25, lavaImmune: true,
      desc: '전면 용광로 슬릿 램과 배면 4연장 가압 네이팜 실린더, 수직 화염 배기 연통을 탑재한 열핵 공성 전차.',
      perks: ['광역·폭발·화염 피해 +30% · 장판 지속시간 +25%', '용암 하천·용암 지대 화상 완전 면역']
    },
    // [에픽 6/8] 레이스 팬텀 (2.0x, +20% 가격 = 81,600)
    {
      id: 'stealth_phantom', name: '레이스 팬텀', grade: '에픽', tierRank: 2, mode: 'cannon', icon: 'stealth_phantom',
      startAtk: 'ricochet_disc', hp: 315, atk: 51, spd: 228, specMult: 2.0, priceCrystals: 81600, codexGems: 1800,
      evasionBonus: 0.18, critDmgBonus: 0.45, pierceBonus: 1,
      desc: '다각면 매트 옵시디언 스텔스 델타 윙과 포탑 상부 부유 위상 프리즘 코어를 결합한 스텔스 호버 전차.',
      perks: ['기본 피격 회피율 +18% · 투사체 관통 +1', '치명타 피해 +45%']
    },
    // [에픽 7/8] 이지스 팔라딘 (2.0x, +20% 가격 = 81,600)
    {
      id: 'aegis_paladin', name: '이지스 팔라딘', grade: '에픽', tierRank: 2, mode: 'cannon', icon: 'aegis_paladin',
      startAtk: 'forcefield', hp: 360, atk: 46, spd: 200, specMult: 2.0, priceCrystals: 81600, codexGems: 1800,
      regenBonus: 0.015, shieldBonus: 0.15, aoeBonus: 0.22,
      desc: '아이보리·로열 네이비·골드 3톤 성역 장갑과 좌우 대형 십자 이지스 윙 실드, 회전 워드 헤일로를 갖춘 수호 전차.',
      perks: ['주기적 최대체력 15% 성역 보호막 + 초당 체력 1.5% 수리', '역장 및 모든 범위 +22%']
    },
    // [에픽 8/8 — 난이도 해금] 스테이지 1~20 어려움 전체 클리어 보상 (2.0x)
    {
      id: 'nemesis_prime', name: '네메시스 오버로드', grade: '에픽', tierRank: 2, mode: 'cannon', icon: 'nemesis_prime',
      startAtk: 'laser', hp: 350, atk: 52, spd: 224, specMult: 2.0, priceCrystals: 0, unlockRule: 'hard_all', codexGems: 1800,
      bossDmgBonus: 0.35, skillPowBonus: 0.20, voidChainKill: true,
      desc: '전면 트윈 리퍼 사이드 블레이드 카타마란 차체와 후퇴익 걸윙 에어로 카울, 틸트 이클립스 헤일로 및 REAPER X 커스텀 그래피티 리버리를 적용한 에픽 결전 기체.',
      perks: ['보스 피해 +35% · 모든 무기 화력 +20% · 처치 시 연쇄 유폭', 'REAPER X 커스텀 그래피티 도색 · [어려움] 전체 클리어 해금']
    },
    // [전설 1/3] 청룡 아스트랄 드래곤 (3.0x, +20% 가격 = 288,000)
    {
      id: 'astral_dragon', name: '청룡 아스트랄 드래곤', grade: '전설', tierRank: 3, mode: 'cannon', icon: 'astral_dragon',
      startAtk: 'lightning', hp: 495, atk: 72, spd: 238, specMult: 3.0, priceCrystals: 288000, codexGems: 3000,
      critBonus: 0.20, allTerrainImmune: true, dragonBreath: true,
      desc: '비취 청옥·심해 남색·황실 금장·백옥 용각 4톤 도색, 전면 포효 용두와 여의주, 6연장 등지느러미 용린과 3기 뇌전 보주 위성을 거느린 전설 기체.',
      perks: ['4초마다 전방 나선 승천 청룡 숨결 & 천뢰 폭격 · 치명타 확률 +20%', '강물·용암·모래지옥·산악 모든 지형 페널티 완전 면역']
    },
    // [전설 2/3] 크로노스 아크 타이탄 (3.0x, +20% 가격 = 324,000)
    {
      id: 'chronos_titan', name: '크로노스 아크 타이탄', grade: '전설', tierRank: 3, mode: 'cannon', icon: 'chronos_titan',
      startAtk: 'twin_autocannon', hp: 515, atk: 70, spd: 230, specMult: 3.0, priceCrystals: 324000, codexGems: 3000,
      cdBonus: 0.22, chronoAura: true, extraRevive: 1,
      desc: '플래티넘 마블·아스트랄 네이비·앤티크 골드 4톤 도색, 측면 맞물림 태엽 코그, 12시각 대형 아스트롤라베 시계반과 4기 모래시계 위성을 탑재한 전설 기체.',
      perks: ['전체 무기 쿨다운 -22% · 반경 240 내 모든 적 시공 둔화', '사망 시 시공 역행 부활 +1회 기본 내장 (체력 60% 복원)']
    },
    // [전설 3/3] 오메가 세라핌 (3.0x, +20% 가격 = 360,000)
    {
      id: 'omega_seraphim', name: '오메가 세라핌', grade: '전설', tierRank: 3, mode: 'cannon', icon: 'omega_seraphim',
      startAtk: 'blade', hp: 505, atk: 75, spd: 240, specMult: 3.0, priceCrystals: 360000, codexGems: 3000,
      bonusAtkSlot: 1, evoDmgBonus: 0.30, omniVamp: 2,
      desc: '알라바스터 펄·로열 크림슨·소버린 골드 4톤 도색, 6익 다중 깃털 세라핌 에너지 윙과 이중 태양 헤일로, 4기 세라프 랜스 위성을 갖춘 전설 결전 기체.',
      perks: ['최대 공격 특성 슬롯 +1칸 확장', '모든 무기 타격 시 체력 흡혈 +2 · EVO/초월 무기 화력 +30%']
    }
  ];

  const MYTHIC_TEASER_CHASSIS = {
    id: 'mythic_unknown',
    name: 'PROJECT: APOCALYPSE [미공개]',
    grade: '신화',
    tierRank: 4,
    unreleased: true,
    desc: '최고사령부 극비 개발 중인 차세대 신화(MYTHIC) 등급 결전 기체입니다. 현재 외곽 장갑 컨셉아트 실루엣만 기밀 해제되었습니다.',
    perks: ['신화(MYTHIC) 등급 · 전투 스펙 추후 공개', '컨셉아트 암전 실루엣 선행 공개 · 정식 업데이트 예정']
  };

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
    omega_praetor:      { id: 'omega_praetor',      name: '오메가 집행관',   model: 'omega_praetor',      hpM: 1.65, spdM: 1.16, dmgM: 1.42, r: 16, scale: 7.6, gimmick: 'omega_lance',  desc: '차원 도약 + 5방향 창격 + 궤도 폭격', flying: true },
    // --- 8 Additional Biome & Era Specialist Enemy Archetypes (32 Total) ---
    treant_mech:        { id: 'treant_mech',        name: '고목 수호기병',   model: 'treant_mech',        hpM: 1.45, spdM: 0.78, dmgM: 1.08, r: 16, scale: 7.4, gimmick: 'spore_shot',   desc: '삼림 위장 중장갑 + 3방향 수액 포자탄' },
    sand_worm:          { id: 'sand_worm',          name: '사막 모래지렁이', model: 'sand_worm',          hpM: 1.32, spdM: 1.15, dmgM: 1.18, r: 15, scale: 7.3, gimmick: 'burrow_ambush',desc: '모래지옥 솟구침 + 방사형 암석 파편탄' },
    magma_golem:        { id: 'magma_golem',        name: '용암 거신병',     model: 'magma_golem',        hpM: 1.75, spdM: 0.74, dmgM: 1.28, r: 17, scale: 7.8, gimmick: 'lava_slam',    desc: '화염 방사 브레스 + 용암 폭발 분화' },
    stealth_drone:      { id: 'stealth_drone',      name: '네온 스텔스기',   model: 'stealth_drone',      hpM: 0.88, spdM: 1.44, dmgM: 1.26, r: 13, scale: 6.7, gimmick: 'stealth_rail', desc: '초음속 회피 기동 + 쌍발 고속 레일건', flying: true },
    raptor_oid:         { id: 'raptor_oid',         name: '원시 사이버랩터', model: 'raptor_oid',         hpM: 1.02, spdM: 1.48, dmgM: 1.18, r: 13, scale: 6.6, gimmick: 'raptor_pounce',desc: '맹수 초고속 연속 도약 덮치기' },
    frost_mammoth:      { id: 'frost_mammoth',      name: '빙하 맘모스전차', model: 'frost_mammoth',      hpM: 1.82, spdM: 0.72, dmgM: 1.24, r: 18, scale: 7.9, gimmick: 'blizzard_mortar',desc: '혹한 빙결 박격포 + 냉기 파동' },
    rail_spider:        { id: 'rail_spider',        name: '소행성 레일거미', model: 'rail_spider',        hpM: 1.28, spdM: 1.05, dmgM: 1.34, r: 15, scale: 7.2, gimmick: 'tri_rail',     desc: '4족 게걸음 사격 + 3점사 전자기 저격' },
    xeno_behemoth:      { id: 'xeno_behemoth',      name: '제노 공성거수',   model: 'xeno_behemoth',      hpM: 1.95, spdM: 0.76, dmgM: 1.38, r: 18, scale: 8.1, gimmick: 'behemoth_siege',desc: '초중장갑 돌격 + 산성·화염 복합 포격' }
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
      id: 0, act: 'act1', actName: '제1장 · 강철 반란 전쟁', planet: '지구 · 동부 침엽수 대삼림',
      name: 'S1 신록 삼림 고원', biomeName: '🌲 침엽수 대삼림', weather: 'pollen', weatherLabel: '🍃 숲바람·낙엽', hazard: null, hazardLabel: '울창한 삼림 엄폐물',
      alien: false, hpM: 1.00, dmgM: 1.00, seed: 1337, env: ['pine_tree', 'pine_tree', 'rock', 'crate'],
      newEnemy: 'treant_mech', roster: ['scout_buggy', 'empire', 'shield_walker', 'treant_mech'],
      story: '대륙 통합 방위 AI [아이젠하르트]가 폭주하며 자동화 기갑군단을 인류에게 돌렸습니다. 울창한 동부 침엽수 대삼림을 뚫고 위장 매복한 고목 수호기병들을 격파하십시오.'
    },
    {
      id: 1, act: 'act1', actName: '제1장 · 강철 반란 전쟁', planet: '지구 · 사막화 적철 협곡',
      name: 'S2 모래폭풍 사막', biomeName: '🏜 사막화 대협곡', weather: 'sandstorm', weatherLabel: '🌪 대형 모래폭풍', hazard: 'quicksand', hazardLabel: '⚠ 모래지옥 소용돌이 (흡인·감속)',
      alien: false, hpM: 1.24, dmgM: 1.12, seed: 2411, env: ['cactus', 'dead_tree', 'rock', 'silo'],
      newEnemy: 'sand_worm', roster: ['scout_buggy', 'mortar_crawler', 'bomber_drone', 'sand_worm'],
      story: '급격한 사막화와 맹렬한 모래폭풍이 몰아치는 황무지 협곡입니다. 전차를 빨아들이는 모래지옥을 피해 지중에서 솟구치는 사막 모래지렁이와 자폭 드론을 돌파하십시오.'
    },
    {
      id: 2, act: 'act1', actName: '제1장 · 강철 반란 전쟁', planet: '지구 · 산성비 구 수도 폐허',
      name: 'S3 산성비 폐허도시', biomeName: '🌧 산성비 메트로 폐허', weather: 'acid_rain', weatherLabel: '☣ 부식성 산성비', hazard: null, hazardLabel: '도심 빌딩 잔해·대전차 방벽',
      alien: false, hpM: 1.52, dmgM: 1.24, seed: 3571, env: ['ruin', 'dead_tree', 'bunker', 'czech'],
      newEnemy: 'sniper_turret', roster: ['empire', 'shield_walker', 'bomber_drone', 'sniper_turret'],
      story: '잿빛 산성비가 쏟아지는 함락된 구 수도 시가지에서 생존자 구조 신호가 포착되었습니다. 무너진 콘크리트 잔해 너머로 조준하는 저격 레일전차를 격파하십시오.'
    },
    {
      id: 3, act: 'act1', actName: '제1장 · 강철 반란 전쟁', planet: '지구 · 활화산 칼데라 제철지대',
      name: 'S4 용암 화산 공창', biomeName: '🌋 활화산 용암지대', weather: 'ember_ash', weatherLabel: '🔥 화산재·불티 폭풍', hazard: 'lava_pool', hazardLabel: '🌋 분출 용암지대 & 용암 하천 (화상 주의)',
      alien: false, hpM: 1.85, dmgM: 1.38, seed: 4729, env: ['lava_vent', 'foundry', 'rock', 'silo'],
      newEnemy: 'magma_golem', roster: ['mortar_crawler', 'foundry_juggernaut', 'sniper_turret', 'magma_golem'],
      story: '마그마가 강물처럼 흐르는 활화산 칼데라 제철 심장부입니다. 입체 화염 브레스를 뿜어내는 강철 화염차와 용암 거신병을 분쇄하고 생산 라인을 정지시키십시오.'
    },
    {
      id: 4, act: 'act1', actName: '제1장 · 강철 반란 전쟁', planet: '지구 · 미래형 네온 메가시티 코어',
      name: 'S5 미래 사이버 요새', biomeName: '🌃 미래 사이버 네온시티', weather: 'cyber_rain', weatherLabel: '⚡ 홀로그램 전자기우', hazard: null, hazardLabel: '네온 송신탑·EMP 방어망',
      alien: false, hpM: 2.25, dmgM: 1.52, seed: 5843, env: ['cyber_tower', 'cyber_tower', 'bunker', 'foundry'],
      newEnemy: 'stealth_drone', roster: ['bomber_drone', 'foundry_juggernaut', 'emp_disruptor', 'stealth_drone'],
      story: '초미래 네온 그리드로 건설된 아이젠하르트 중추 요새입니다. 스텔스 델타익 요격기를 격추한 순간 충격적인 진실이 밝혀집니다—AI의 무장화는 외계 함대 침공에 맞선 방어 프로토콜이었습니다!'
    },
    // 제2장: 차원 균열 방어전 (The Rift Vanguard — S6~S10)
    {
      id: 5, act: 'act2', actName: '제2장 · 차원 균열 방어전', planet: '지구 · 시공간 역행 원시 분지',
      name: 'S6 원시 쥐라기 밀림', biomeName: '🦕 원시시대 거대밀림', weather: 'jungle_mist', weatherLabel: '🌿 원시 포자·반딧불 안개', hazard: null, hazardLabel: '거대 고사리림·공룡 화석 지형',
      alien: false, hpM: 2.75, dmgM: 1.68, seed: 6917, env: ['jungle_tree', 'jungle_tree', 'dino_fossil', 'monolith'],
      newEnemy: 'raptor_oid', roster: ['treant_mech', 'prism', 'emp_disruptor', 'raptor_oid'],
      story: '외계 모놀리스의 시공 왜곡파가 분지 생태계를 백악기 원시 거대밀림으로 되돌렸습니다! 거대 공룡 화석 사이로 도약하는 원시 사이버랩터와 프리즘 분열체를 저지하십시오.'
    },
    {
      id: 6, act: 'act2', actName: '제2장 · 차원 균열 방어전', planet: '지구 · 극지 만년설 대빙하',
      name: 'S7 극지 빙하 설원', biomeName: '🧊 극지 만년설 빙하지대', weather: 'blizzard', weatherLabel: '❄ 맹렬한 극지 눈보라', hazard: 'ice_patch', hazardLabel: '🧊 미끄러운 빙판 지대 & 빙하 급류',
      alien: false, hpM: 3.30, dmgM: 1.86, seed: 7993, env: ['ice_crystal', 'pine_tree', 'spire', 'rock'],
      newEnemy: 'frost_mammoth', roster: ['cryo_weaver', 'prism', 'shield_walker', 'frost_mammoth'],
      story: '외계 냉각 첨탑이 대기의 열을 빼앗아 대륙을 영하 90도의 빙하기 설원으로 얼려버렸습니다. 맹렬한 눈보라와 빙판을 돌파해 빙하 맘모스전차를 파괴하십시오.'
    },
    {
      id: 7, act: 'act2', actName: '제2장 · 차원 균열 방어전', planet: '지구 · 적식 중력 붕괴 단층대',
      name: 'S8 적식 중력 단층대', biomeName: '🌑 붉은 일식 중력단층', weather: 'gravity_ash', weatherLabel: '🟣 역중력 부유 암석진', hazard: null, hazardLabel: '역류하는 핏빛 균열천',
      alien: true, hpM: 3.95, dmgM: 2.05, seed: 8831, env: ['conduit', 'monolith', 'dead_tree', 'spire'],
      newEnemy: 'gravity_orb', roster: ['stealth_drone', 'prism', 'cryo_weaver', 'gravity_orb'],
      story: '검붉은 일식 아래 외계 중력 앵커가 대지를 산산이 찢어 대지 파편이 하늘로 역류합니다. 전차를 끌어당기는 중력 특이점을 돌파해 지각 붕괴를 막아내십시오.'
    },
    {
      id: 8, act: 'act2', actName: '제2장 · 차원 균열 방어전', planet: '지구 · 고대 황금 사막 성역',
      name: 'S9 황금 모래 성채', biomeName: '🏛 고대 황금 유적사막', weather: 'gold_dust', weatherLabel: '✨ 황금 모래 먼지바람', hazard: 'quicksand', hazardLabel: '⚠ 고대 유적 모래지옥 함정',
      alien: false, hpM: 4.70, dmgM: 2.28, seed: 9437, env: ['monolith', 'dino_fossil', 'cactus', 'spire'],
      newEnemy: 'archon_healer', roster: ['sand_worm', 'sniper_turret', 'gravity_orb', 'archon_healer'],
      story: '고대 황금 사막 유적 위에 내려앉은 아르콘 전초 성채입니다. 유적 곳곳의 모래지옥 함정을 우회하며 적을 치유하는 아르콘 수리위성을 최우선으로 격추하십시오.'
    },
    {
      id: 9, act: 'act2', actName: '제2장 · 차원 균열 방어전', planet: '지구 · 심연 흑요석 차원왕좌',
      name: 'S10 심연 흑요석 왕좌', biomeName: '⚡ 흑요석 차원 균열코어', weather: 'void_sparks', weatherLabel: '⚡ 보랏빛 차원 번개폭풍', hazard: null, hazardLabel: '차원 에너지 아치·흑요석 기둥',
      alien: true, hpM: 5.60, dmgM: 2.55, seed: 10331, env: ['warp_gate', 'conduit', 'monolith', 'spire'],
      newEnemy: 'void_reaper', roster: ['prism', 'gravity_orb', 'archon_healer', 'void_reaper'],
      story: '공간을 베고 순간이동하는 공허 리퍼 친위대를 넘어 지구 침공 사령관 [아르콘 프라임]과 결전을 벌입니다. 차원 앵커를 탈취해 우주로 역진격할 워프 항로를 여십시오!'
    },
    // 제3장: 태양계 외계 반격전 (Solar System Counter-Offensive — S11~S15)
    {
      id: 10, act: 'act3', actName: '제3장 · 태양계 외계 반격전', planet: '달 궤도 · 고요의 바다 크레이터',
      name: 'S11 달 크레이터 평원', biomeName: '🌕 저중력 월면 회색평원', weather: 'meteor_dust', weatherLabel: '☄ 미세 운석진 낙하', hazard: null, hazardLabel: '월면 운석구·워프 게이트',
      alien: true, hpM: 6.65, dmgM: 2.82, seed: 11471, env: ['warp_gate', 'rock', 'cyber_tower', 'monolith'],
      newEnemy: 'xeno_stalker', roster: ['stealth_drone', 'void_reaper', 'archon_healer', 'xeno_stalker'],
      story: '탈취한 차원 코어를 탑재한 스틸 기어가 마침내 달 궤도로 반격에 나섭니다! 은빛 월면 크레이터에 매복한 외계 페이즈 추적자 무리와 궤도 봉쇄 모함을 격파하십시오.'
    },
    {
      id: 11, act: 'act3', actName: '제3장 · 태양계 외계 반격전', planet: '화성 · 올림푸스 적색 사막군락',
      name: 'S12 화성 포자 사막', biomeName: '🔴 화성 적색 포자폭풍', weather: 'spore_storm', weatherLabel: '🌪 붉은 화성 포자 모래폭풍', hazard: 'quicksand', hazardLabel: '⚠ 화성 적색 유사(모래지옥)',
      alien: true, hpM: 7.85, dmgM: 3.12, seed: 12619, env: ['hive_pod', 'cactus', 'rock', 'spire'],
      newEnemy: 'brood_spitter', roster: ['sand_worm', 'xeno_stalker', 'gravity_orb', 'brood_spitter'],
      story: '붉은 포자 모래폭풍이 휘몰아치는 화성의 올림푸스 사막 군락입니다. 화성 유사(모래지옥)와 맹독 산성 포자충의 장판을 뚫고 크림슨 하이브 퀸을 소각하십시오.'
    },
    {
      id: 12, act: 'act3', actName: '제3장 · 태양계 외계 반격전', planet: '소행성대 · 세레스 금속 파편함대',
      name: 'S13 소행성 금속 요새', biomeName: '🛰 소행성 강철 파편갑판', weather: 'meteor_dust', weatherLabel: '☄ 고속 소행성 파편류', hazard: null, hazardLabel: '자기장 연결 금속 소행성',
      alien: true, hpM: 9.25, dmgM: 3.45, seed: 13789, env: ['cyber_tower', 'warp_gate', 'monolith', 'conduit'],
      newEnemy: 'rail_spider', roster: ['xeno_stalker', 'aegis_weaver', 'void_reaper', 'rail_spider'],
      story: '외계 함대가 자기장으로 엮어 만든 거대 금속 소행성 요새입니다. 3연발 전자기 저격을 퍼붓는 [소행성 레일거미]와 보호막을 씌우는 이지스 공명체를 분쇄하십시오.'
    },
    {
      id: 13, act: 'act3', actName: '제3장 · 태양계 외계 반격전', planet: '목성 위성 · 유로파 심해 청빙원',
      name: 'S14 유로파 심해 청빙원', biomeName: '❄ 유로파 발광 청빙하', weather: 'blizzard', weatherLabel: '🌨 극저온 질소 눈보라', hazard: 'ice_patch', hazardLabel: '🧊 초저온 거울 빙판 & 청빙 해류',
      alien: true, hpM: 10.85, dmgM: 3.80, seed: 14923, env: ['ice_crystal', 'ice_crystal', 'spire', 'warp_gate'],
      newEnemy: 'abyss_serpent', roster: ['frost_mammoth', 'aegis_weaver', 'brood_spitter', 'abyss_serpent'],
      story: '푸른 생체발광 바다가 얼어붙은 유로파의 청빙원입니다. 미끄러운 거울 빙판 위에서 사행 기동하는 [심연 해룡체]와 빙하 맘모스 군단을 제압하십시오.'
    },
    {
      id: 14, act: 'act3', actName: '제3장 · 태양계 외계 반격전', planet: '토성 위성 · 타이탄 황산·용암 제련소',
      name: 'S15 타이탄 황금 용암로', biomeName: '🔥 타이탄 황산·용암 지각', weather: 'ember_ash', weatherLabel: '🌋 황금 유황 화산재', hazard: 'lava_pool', hazardLabel: '🌋 비등하는 황산 용암지대',
      alien: true, hpM: 12.70, dmgM: 4.18, seed: 16067, env: ['lava_vent', 'dyson_node', 'hive_pod', 'foundry'],
      newEnemy: 'bio_harvester', roster: ['magma_golem', 'aegis_weaver', 'abyss_serpent', 'bio_harvester'],
      story: '유황 용암이 들끓는 타이탄의 외계 병기 주조 행성입니다. 용암 분화구 사이로 돌격하는 [생체 제련수]와 용암 거신병을 격파하고 다이슨 동력로를 파괴하십시오.'
    },
    // 제4장: 외계 모성 성전 (The Xenoverse Crusade — S16~S20)
    {
      id: 15, act: 'act4', actName: '제4장 · 외계 모성 성전', planet: '명왕성 외곽 · 암흑빙하 웜홀 관문',
      name: 'S16 명왕성 암흑빙하', biomeName: '🌌 명왕성 암흑 질소빙원', weather: 'blizzard', weatherLabel: '❄ 성간 암흑 성운설', hazard: 'ice_patch', hazardLabel: '🧊 절대영도 질소 빙판',
      alien: true, hpM: 14.85, dmgM: 4.60, seed: 17203, env: ['warp_gate', 'ice_crystal', 'dyson_node', 'cyber_tower'],
      newEnemy: 'chrono_warden', roster: ['rail_spider', 'abyss_serpent', 'bio_harvester', 'chrono_warden'],
      story: '태양계의 끝 명왕성 암흑 질소빙원에 세워진 초공간 웜홀 관문입니다. 시간 왜곡장을 설치하는 [크로노 왜곡체]를 격파하고 외계 성계로 워프하십시오!'
    },
    {
      id: 16, act: 'act4', actName: '제4장 · 외계 모성 성전', planet: '제노 성계 · 제1 생체 혈육모성',
      name: 'S17 제노 생체 혈육모성', biomeName: '🩸 살아있는 외계 생체밀림', weather: 'spore_storm', weatherLabel: '☣ 진홍색 생체 포자우', hazard: null, hazardLabel: '생체 부화 포드·촉수 숲',
      alien: true, hpM: 17.30, dmgM: 5.05, seed: 18341, env: ['hive_pod', 'jungle_tree', 'dino_fossil', 'dyson_node'],
      newEnemy: 'xeno_behemoth', roster: ['brood_spitter', 'hive_carrier', 'raptor_oid', 'xeno_behemoth'],
      story: '웜홀 너머 모습을 드러낸 살아 숨 쉬는 외계 생체 모성입니다. 유충을 사출하는 하이브 모체충과 초중장갑 [제노 공성거수] 군단을 불태우십시오!'
    },
    {
      id: 17, act: 'act4', actName: '제4장 · 외계 모성 성전', planet: '제노 성계 · 자수정 성운 결정원',
      name: 'S18 자수정 성운 성역', biomeName: '💎 자수정 프리즘 결정고원', weather: 'void_sparks', weatherLabel: '✨ 성운 프리즘 광자류', hazard: null, hazardLabel: '공명 자수정 첨탑림',
      alien: true, hpM: 20.10, dmgM: 5.55, seed: 19477, env: ['spire', 'spire', 'dyson_node', 'warp_gate'],
      newEnemy: 'mirror_prism', roster: ['aegis_weaver', 'chrono_warden', 'hive_carrier', 'mirror_prism'],
      story: '외계 사제단이 항성 에너지를 집속하는 거대한 자수정 결정 성역입니다. 화력을 반사하며 십자 레이저를 긋는 [미러 리플렉터]와 6익 세라핌을 산산조각 내십시오.'
    },
    {
      id: 18, act: 'act4', actName: '제4장 · 외계 모성 성전', planet: '제노 성계 · 암흑성운 공허 성채',
      name: 'S19 암흑성운 공허 성채', biomeName: '🕳 암흑물질 초미래 성채', weather: 'cyber_rain', weatherLabel: '⚡ 암흑물질 플라즈마 폭풍', hazard: null, hazardLabel: '차원 관문·다이슨 중계기',
      alien: true, hpM: 23.40, dmgM: 6.10, seed: 20611, env: ['warp_gate', 'cyber_tower', 'dyson_node', 'monolith'],
      newEnemy: 'void_siphon', roster: ['rail_spider', 'chrono_warden', 'mirror_prism', 'void_siphon'],
      story: '외계 황실 함대가 집결한 암흑성운의 칠흑 요새입니다. 중력 흡인장과 추적탄으로 숨통을 죄는 [공허 흡수체]와 총기함 소버린 공허모함을 격침하십시오.'
    },
    {
      id: 19, act: 'act4', actName: '제4장 · 외계 모성 성전', planet: '외계 제국 수도 · 초신성 오메가 코어',
      name: 'S20 초신성 오메가 코어', biomeName: '☀ 항성 초신성 용암코어', weather: 'solar_flare', weatherLabel: '☀ 초신성 코로나 열풍', hazard: 'lava_pool', hazardLabel: '🌋 항성 플라즈마 용암지대',
      alien: true, hpM: 27.20, dmgM: 6.75, seed: 21799, env: ['dyson_node', 'lava_vent', 'warp_gate', 'spire'],
      newEnemy: 'omega_praetor', roster: ['xeno_behemoth', 'mirror_prism', 'void_siphon', 'omega_praetor'],
      story: '인류와 외계의 운명을 건 최후의 결전! 초신성 플라즈마가 흐르는 왕좌에서 [오메가 집행관]과 외계 지배자 [코즈믹 오버로드]를 소멸시켜 성간 전쟁에 종지부를 찍으십시오!'
    }
  ];

  // Difficulty jumps by MORE than 2x at every step! (1.0x -> 2.3x -> 5.2x)
  const DIFFS = [
    { id: 0, label: '쉬움',   hpM: 1.00, dmgM: 1.00, rewM: 1.00 },
    { id: 1, label: '보통',   hpM: 2.30, dmgM: 2.15, rewM: 1.85 },
    { id: 2, label: '어려움', hpM: 5.20, dmgM: 4.60, rewM: 3.80 }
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
        { minG: 5,  tier: 'S2',  label: '스킬 쿨타임 -8%',                 stat: { cdRed: 0.08 } },
        { minG: 6,  tier: 'SS',  label: '기동 화력 +15%',                  stat: { mobDmg: 0.15 } },
        { minG: 10, tier: 'UR',  label: '치명타 피해 +30%',                stat: { critDmg: 0.30 } }
      ],
      splus: [
        { minG: 3,  tier: 'S+',  label: '✦ 이동속도 +22%',                 stat: { spd: 0.22 } },
        { minG: 5,  tier: 'S2+', label: '✦ 스킬 쿨타임 -14%',              stat: { cdRed: 0.14 } },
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

  // 6 Survivor.io-style Equipment Slots — Each Slot Has Distinct Main Stat, Sub-Stats & Slot×Attr Option Tree!
  const EQ_SLOTS = [
    { id: 'weapon',  col: 'left',  name: '주무장 포신', statType: 'atk', base: 15, perLv: 3.4, bonusDesc: '공격력 + 무기 증폭 · S+ 속성 특성 보장' },
    { id: 'optics',  col: 'left',  name: '조준 광학',   statType: 'atk', base: 11, perLv: 2.5, bonusDesc: '공격력 + 치명타 확률 & 약점 조준' },
    { id: 'servo',   col: 'left',  name: '포탑 서보',   statType: 'atk', base: 9,  perLv: 2.1, bonusDesc: '공격력 + 스킬 쿨다운 & 탄속 제어' },
    { id: 'armor',   col: 'right', name: '복합 장갑',   statType: 'hp',  base: 52, perLv: 12,  bonusDesc: '최대 체력 + 피해 경감 (지원 S: 1회 부활)' },
    { id: 'reactor', col: 'right', name: '동력 원자로', statType: 'hp',  base: 40, perLv: 9.5, bonusDesc: '최대 체력 + 초당 수리 & 에너지 획득' },
    { id: 'treads',  col: 'right', name: '강화 궤도',   statType: 'hp',  base: 34, perLv: 8.2, bonusDesc: '최대 체력 + 이동속도 & 산악·험지 돌파' }
  ];
  const EQ_SLOT_BY_ID = Object.fromEntries(EQ_SLOTS.map(s => [s.id, s]));

  const GRADE_SUB_CURVE = [1.0, 1.35, 1.75, 2.35, 2.75, 3.20, 3.85, 4.30, 4.80, 5.35, 6.10, 7.65];
  function getSlotSubStatSummary(slotId, grade = 0) {
    const maxIdx = slotId === 'weapon' ? 11 : 10;
    const m = GRADE_SUB_CURVE[Math.max(0, Math.min(maxIdx, grade || 0))];
    if (slotId === 'weapon')  return `무기 화력 +${(3.2 * m).toFixed(1)}%`;
    if (slotId === 'optics')  return `치명타 확률 +${(2.8 * m).toFixed(1)}%`;
    if (slotId === 'servo')   return `쿨다운 감소 +${(2.4 * m).toFixed(1)}%`;
    if (slotId === 'armor')   return `피해 경감 +${(2.5 * m).toFixed(1)}%`;
    if (slotId === 'reactor') return `초당 재생 +${(1.1 * m).toFixed(1)} · XP +${(2.6 * m).toFixed(1)}%`;
    if (slotId === 'treads')  return `이속 +${(2.8 * m).toFixed(1)}% · 험지저항 +${Math.min(80, Math.round(10 + m * 9.5))}%`;
    return '';
  }

  // Slot × Attribute Dedicated Tier-2 (S2/S2+) & Tier-4 (UR/UR+) Differentiation Table (6 Slots × 7 Attrs = 42 Distinct Profiles!)
  const SLOT_ATTR_SPEC = {
    weapon: {
      s2: {
        melee:    ['포신 참격·근접 2연타 확률 +14%', { meleeDouble: 0.14 }, '✦ 포신 참격·근접 2연타 확률 +20%', { meleeDouble: 0.20 }],
        aoe:      ['주포 폭발 연쇄 폭파 +1회', { aoeExtra: 1 }, '✦ 주포 연쇄 폭파 +1회 · 광역화력 +18%', { aoeExtra: 1, aoeDmg: 0.18 }],
        debuff:   ['적 장갑 파쇄(취약 피해 +22%)', { vulnPct: 0.22 }, '✦ 적 장갑 파쇄(취약 피해 +34%)', { vulnPct: 0.34 }],
        sub:      ['주포·보조탄 관통 +1 · 탄속 +18%', { pierce: 1, projSpd: 0.18 }, '✦ 관통 +2 · 탄속 +24%', { pierce: 2, projSpd: 0.24 }],
        mobility: ['기동 사격 화력 +18%', { mobDmg: 0.18 }, '✦ 기동 사격 화력 +28%', { mobDmg: 0.28 }],
        summon:   ['드론·포탑 연동 사격 화력 +28%', { summonDmg: 0.28 }, '✦ 드론·포탑 연동 사격 화력 +44%', { summonDmg: 0.44 }],
        support:  ['무기 화력 증폭 +14% · XP +12%', { skillPow: 0.14, xp: 0.12 }, '✦ 무기 화력 증폭 +24% · XP +20%', { skillPow: 0.24, xp: 0.20 }]
      },
      ur: {
        melee:    ['신화 포신검기: 근접 화력 +32% · 흡혈 +3', { meleeDmg: 0.32, meleeLifesteal: 3 }, '✦ 신화 엑스칼리버: 근접 화력 +45% · 2연타 +15%', { meleeDmg: 0.45, meleeDouble: 0.15 }],
        aoe:      ['신화 공성포: 폭발 범위 +28% · 광역 화력 +25%', { aoeMult: 0.28, aoeDmg: 0.25 }, '✦ 신화 초토화포: 폭발 범위 +36% · 연쇄 폭파 +1', { aoeMult: 0.36, aoeExtra: 1 }],
        debuff:   ['신화 부식포: 취약 피해 +32% · 지속 +40%', { vulnPct: 0.32, debuffDur: 0.40 }, '✦ 신화 파멸포: 취약 피해 +48% · 지속 +55%', { vulnPct: 0.48, debuffDur: 0.55 }],
        sub:      ['신화 다연장포: 보스 피해 +30% · 관통 +2', { bossDmg: 0.30, pierce: 2 }, '✦ 신화 탄막주포: 보스 피해 +45% · 치명피해 +55%', { bossDmg: 0.45, critDmg: 0.55 }],
        mobility: ['신화 강습포: 기동 화력 +28% · 치명피해 +35%', { mobDmg: 0.28, critDmg: 0.35 }, '✦ 신화 섬광포: 기동 화력 +42% · 치명피해 +55%', { mobDmg: 0.42, critDmg: 0.55 }],
        summon:   ['신화 지휘포: 소환수 화력 +48%', { summonDmg: 0.48 }, '✦ 신화 모함주포: 소환수 화력 +68% · 쿨감 -10%', { summonDmg: 0.68, cdRed: 0.10 }],
        support:  ['신화 전술주포: 전체 무기 증폭 +24% · 쿨감 -10%', { skillPow: 0.24, cdRed: 0.10 }, '✦ 신화 성전주포: 전체 무기 증폭 +36% · 쿨감 -15%', { skillPow: 0.36, cdRed: 0.15 }]
      }
    },
    optics: {
      s2: {
        melee:    ['근접 약점 포착: 치명타 피해 +32%', { critDmg: 0.32 }, '✦ 근접 약점 포착: 치명확률 +8% · 치명피해 +45%', { critChance: 0.08, critDmg: 0.45 }],
        aoe:      ['탄착 관측 레이더: 폭발 범위 +18% · 치명확률 +5%', { aoeMult: 0.18, critChance: 0.05 }, '✦ 탄착 관측: 폭발 범위 +26% · 치명확률 +9%', { aoeMult: 0.26, critChance: 0.09 }],
        debuff:   ['열화상 약점 추적: 디버프 적 치명피해 +36%', { critDmg: 0.36, vulnPct: 0.12 }, '✦ 열화상 추적: 취약 +22% · 치명피해 +50%', { vulnPct: 0.22, critDmg: 0.50 }],
        sub:      ['정밀 조준 FCS: 보스 피해 +24% · 탄속 +20%', { bossDmg: 0.24, projSpd: 0.20 }, '✦ 정밀 FCS: 보스 피해 +36% · 치명확률 +8%', { bossDmg: 0.36, critChance: 0.08 }],
        mobility: ['고속 기동 락온: 치명타 확률 +7% · 이속 +8%', { critChance: 0.07, spd: 0.08 }, '✦ 고속 락온: 치명타 확률 +12% · 치명피해 +35%', { critChance: 0.12, critDmg: 0.35 }],
        summon:   ['드론 표적 지시기: 소환 화력 +24% · 치명확률 +5%', { summonDmg: 0.24, critChance: 0.05 }, '✦ 드론 표적 지시: 소환 화력 +38% · 치명확률 +9%', { summonDmg: 0.38, critChance: 0.09 }],
        support:  ['전장 정밀 스캔: 수집 범위 +30% · 치명확률 +5%', { magnet: 0.30, critChance: 0.05 }, '✦ 전장 정밀 스캔: 수집 범위 +45% · 치명확률 +9%', { magnet: 0.45, critChance: 0.09 }]
      },
      ur: {
        melee:    ['신화 조준경: 근접 화력 +24% · 치명피해 +45%', { meleeDmg: 0.24, critDmg: 0.45 }, '✦ 신화 심안: 치명확률 +12% · 치명피해 +65%', { critChance: 0.12, critDmg: 0.65 }],
        aoe:      ['신화 위성관측: 광역 화력 +25% · 치명피해 +40%', { aoeDmg: 0.25, critDmg: 0.40 }, '✦ 신화 궤도조준: 폭발 범위 +28% · 치명피해 +60%', { aoeMult: 0.28, critDmg: 0.60 }],
        debuff:   ['신화 약점스캐너: 취약 피해 +30% · 치명확률 +8%', { vulnPct: 0.30, critChance: 0.08 }, '✦ 신화 파멸조준: 취약 피해 +42% · 치명확률 +12%', { vulnPct: 0.42, critChance: 0.12 }],
        sub:      ['신화 호크아이: 보스 피해 +35% · 치명피해 +45%', { bossDmg: 0.35, critDmg: 0.45 }, '✦ 신화 전지조준: 보스 피해 +50% · 치명피해 +70%', { bossDmg: 0.50, critDmg: 0.70 }],
        mobility: ['신화 벡터조준: 치명확률 +10% · 기동 화력 +22%', { critChance: 0.10, mobDmg: 0.22 }, '✦ 신화 광속락온: 치명확률 +15% · 치명피해 +60%', { critChance: 0.15, critDmg: 0.60 }],
        summon:   ['신화 편대링크: 소환 화력 +36% · 치명피해 +40%', { summonDmg: 0.36, critDmg: 0.40 }, '✦ 신화 군단관제: 소환 화력 +52% · 치명피해 +60%', { summonDmg: 0.52, critDmg: 0.60 }],
        support:  ['신화 전술관측: XP +25% · 치명확률 +9%', { xp: 0.25, critChance: 0.09 }, '✦ 신화 아스트랄관측: XP +38% · 치명확률 +14%', { xp: 0.38, critChance: 0.14 }]
      }
    },
    servo: {
      s2: {
        melee:    ['고속 포신 스윙 모터: 전체 쿨다운 -9% · 근접 +14%', { cdRed: 0.09, meleeDmg: 0.14 }, '✦ 초고속 스윙 모터: 쿨다운 -14% · 근접 2연타 +12%', { cdRed: 0.14, meleeDouble: 0.12 }],
        aoe:      ['자동 장전 서보: 전체 쿨다운 -9% · 폭발범위 +14%', { cdRed: 0.09, aoeMult: 0.14 }, '✦ 고속 자동장전: 쿨다운 -15% · 광역화력 +22%', { cdRed: 0.15, aoeDmg: 0.22 }],
        debuff:   ['연속 살포 노즐: 디버프 지속 +40% · 쿨다운 -8%', { debuffDur: 0.40, cdRed: 0.08 }, '✦ 과충전 살포기: 디버프 지속 +55% · 쿨다운 -13%', { debuffDur: 0.55, cdRed: 0.13 }],
        sub:      ['고속 급탄 벨트: 탄속 +24% · 쿨다운 -8%', { projSpd: 0.24, cdRed: 0.08 }, '✦ 초전도 급탄: 탄속 +32% · 쿨다운 -14%', { projSpd: 0.32, cdRed: 0.14 }],
        mobility: ['벡터 반응 서보: 이동속도 +10% · 스킬 쿨감 -9%', { spd: 0.10, cdRed: 0.09 }, '✦ 제로딜레이 서보: 이동속도 +15% · 스킬 쿨감 -14%', { spd: 0.15, cdRed: 0.14 }],
        summon:   ['자율 사출 서보: 소환 지속시간 +28% · 쿨감 -8%', { dur: 0.28, cdRed: 0.08 }, '✦ 하이퍼 사출기: 소환 지속 +45% · 쿨감 -14%', { dur: 0.45, cdRed: 0.14 }],
        support:  ['전술 연산 코프로세서: 전체 쿨다운 -11%', { cdRed: 0.11 }, '✦ 양자 연산 서보: 전체 쿨다운 -17%', { cdRed: 0.17 }]
      },
      ur: {
        melee:    ['신화 검격서보: 쿨다운 -12% · 근접 화력 +28%', { cdRed: 0.12, meleeDmg: 0.28 }, '✦ 신화 무한검무: 쿨다운 -18% · 근접 2연타 +16%', { cdRed: 0.18, meleeDouble: 0.16 }],
        aoe:      ['신화 급속포격: 쿨다운 -12% · 광역 화력 +26%', { cdRed: 0.12, aoeDmg: 0.26 }, '✦ 신화 융단폭격: 쿨다운 -18% · 폭발범위 +30%', { cdRed: 0.18, aoeMult: 0.30 }],
        debuff:   ['신화 교란모터: 쿨다운 -12% · 취약 피해 +28%', { cdRed: 0.12, vulnPct: 0.28 }, '✦ 신화 영구침식: 쿨다운 -18% · 디버프 지속 +60%', { cdRed: 0.18, debuffDur: 0.60 }],
        sub:      ['신화 개틀링드라이브: 쿨다운 -12% · 관통 +2', { cdRed: 0.12, pierce: 2 }, '✦ 신화 무한탄막: 쿨다운 -18% · 탄속 +30% · 관통 +2', { cdRed: 0.18, projSpd: 0.30, pierce: 2 }],
        mobility: ['신화 가속기어: 스킬 쿨감 -12% · 이속 +18%', { cdRed: 0.12, spd: 0.18 }, '✦ 신화 시간가속: 스킬 쿨감 -18% · 이속 +25%', { cdRed: 0.18, spd: 0.25 }],
        summon:   ['신화 드론베이: 소환 지속 +38% · 소환화력 +35%', { dur: 0.38, summonDmg: 0.35 }, '✦ 신화 무한출격: 쿨감 -16% · 소환화력 +55%', { cdRed: 0.16, summonDmg: 0.55 }],
        support:  ['신화 오버클럭: 전체 쿨다운 -15% · 무기증폭 +15%', { cdRed: 0.15, skillPow: 0.15 }, '✦ 신화 크로노코어: 전체 쿨다운 -22% · 무기증폭 +25%', { cdRed: 0.22, skillPow: 0.25 }]
      }
    },
    armor: {
      s2: {
        melee:    ['가시 반응장갑: 근접 흡혈 +3 · 피해 경감 +6%', { meleeLifesteal: 3, dr: 0.06 }, '✦ 초합금 가시장갑: 근접 흡혈 +5 · 피해 경감 +10%', { meleeLifesteal: 5, dr: 0.10 }],
        aoe:      ['폭압 완충 장갑: 최대 체력 +18% · 폭발범위 +12%', { maxHpPct: 0.18, aoeMult: 0.12 }, '✦ 폭압 반사 장갑: 최대 체력 +28% · 광역화력 +20%', { maxHpPct: 0.28, aoeDmg: 0.20 }],
        debuff:   ['방호 코팅 격벽: 피해 경감 +8% · 취약 피해 +15%', { dr: 0.08, vulnPct: 0.15 }, '✦ 생화학 격벽: 피해 경감 +12% · 취약 피해 +25%', { dr: 0.12, vulnPct: 0.25 }],
        sub:      ['전면 경사 장갑: 보스전 피해경감·최대체력 +20%', { maxHpPct: 0.20, bossDmg: 0.15 }, '✦ 중장갑 방순: 최대 체력 +30% · 보스 피해 +25%', { maxHpPct: 0.30, bossDmg: 0.25 }],
        mobility: ['경량 티타늄 장갑: 이속 +10% · 피해 경감 +6%', { spd: 0.10, dr: 0.06 }, '✦ 스텔스 복합장갑: 이속 +16% · 피해 경감 +10%', { spd: 0.16, dr: 0.10 }],
        summon:   ['호위 역장 장갑: 최대 체력 +18% · 소환 지속 +20%', { maxHpPct: 0.18, dur: 0.20 }, '✦ 이지스 모함장갑: 최대 체력 +28% · 소환화력 +30%', { maxHpPct: 0.28, summonDmg: 0.30 }],
        support:  ['나노 자가수복 장갑: 최대 체력 +22% · 피해 경감 +7%', { maxHpPct: 0.22, dr: 0.07 }, '✦ 불멸의 수호장갑: 최대 체력 +34% · 피해 경감 +11%', { maxHpPct: 0.34, dr: 0.11 }]
      },
      ur: {
        melee:    ['신화 광전사장갑: 최대 체력 +26% · 근접 흡혈 +4', { maxHpPct: 0.26, meleeLifesteal: 4 }, '✦ 신화 혈투장갑: 최대 체력 +38% · 근접 화력 +35%', { maxHpPct: 0.38, meleeDmg: 0.35 }],
        aoe:      ['신화 요새격벽: 최대 체력 +30% · 피해 경감 +10%', { maxHpPct: 0.30, dr: 0.10 }, '✦ 신화 반응폭발장갑: 최대 체력 +42% · 폭발범위 +28%', { maxHpPct: 0.42, aoeMult: 0.28 }],
        debuff:   ['신화 역병장갑: 피해 경감 +12% · 취약 피해 +28%', { dr: 0.12, vulnPct: 0.28 }, '✦ 신화 심연격벽: 최대 체력 +36% · 취약 피해 +40%', { maxHpPct: 0.36, vulnPct: 0.40 }],
        sub:      ['신화 대보스격벽: 최대 체력 +28% · 보스 피해 +28%', { maxHpPct: 0.28, bossDmg: 0.28 }, '✦ 신화 제왕장갑: 최대 체력 +40% · 보스 피해 +42%', { maxHpPct: 0.40, bossDmg: 0.42 }],
        mobility: ['신화 유령장갑: 피해 경감 +12% · 이속 +16%', { dr: 0.12, spd: 0.16 }, '✦ 신화 페이즈장갑: 피해 경감 +16% · 이속 +24%', { dr: 0.16, spd: 0.24 }],
        summon:   ['신화 기함장갑: 최대 체력 +30% · 소환 화력 +35%', { maxHpPct: 0.30, summonDmg: 0.35 }, '✦ 신화 아크장갑: 최대 체력 +42% · 소환 화력 +52%', { maxHpPct: 0.42, summonDmg: 0.52 }],
        support:  ['신화 성역방벽: 최대 체력 +35% · 피해 경감 +12%', { maxHpPct: 0.35, dr: 0.12 }, '✦ 신화 차원방벽: 최대 체력 +50% · 피해 경감 +16%', { maxHpPct: 0.50, dr: 0.16 }]
      }
    },
    reactor: {
      s2: {
        melee:    ['플라즈마 과열로: 근접 화력 +18% · 초당 회복 +3.5', { meleeDmg: 0.18, regenFlat: 3.5 }, '✦ 초고온 플라즈마로: 근접 화력 +28% · 초당 회복 +6', { meleeDmg: 0.28, regenFlat: 6 }],
        aoe:      ['열핵 융합 코어: 광역 화력 +22% · 지속시간 +18%', { aoeDmg: 0.22, dur: 0.18 }, '✦ 초신성 융합로: 광역 화력 +34% · 지속시간 +28%', { aoeDmg: 0.34, dur: 0.28 }],
        debuff:   ['방사성 동력로: 디버프 지속 +38% · XP +14%', { debuffDur: 0.38, xp: 0.14 }, '✦ 암흑물질 동력로: 취약 피해 +28% · 디버프 지속 +50%', { vulnPct: 0.28, debuffDur: 0.50 }],
        sub:      ['고전압 축전기: 무기 증폭 +14% · 탄속 +18%', { skillPow: 0.14, projSpd: 0.18 }, '✦ 영구기관 축전기: 무기 증폭 +24% · 치명피해 +40%', { skillPow: 0.24, critDmg: 0.40 }],
        mobility: ['고속 터빈 코어: 이속 +12% · 초당 회복 +4', { spd: 0.12, regenFlat: 4 }, '✦ 하이퍼 터빈로: 이속 +18% · 스킬 쿨감 -10%', { spd: 0.18, cdRed: 0.10 }],
        summon:   ['무선 전력 송신로: 소환 지속 +30% · 소환화력 +22%', { dur: 0.30, summonDmg: 0.22 }, '✦ 아크 송신 코어: 소환 지속 +46% · 소환화력 +36%', { dur: 0.46, summonDmg: 0.36 }],
        support:  ['에너지 회수 노심: XP +22% · 수집 범위 +28%', { xp: 0.22, magnet: 0.28 }, '✦ 제로포인트 노심: XP +35% · 초당 회복 +8', { xp: 0.35, regenFlat: 8 }]
      },
      ur: {
        melee:    ['신화 과충전로: 근접 화력 +28% · 초당 회복 +7', { meleeDmg: 0.28, regenFlat: 7 }, '✦ 신화 태양심장: 근접 화력 +42% · 최대체력 +30%', { meleeDmg: 0.42, maxHpPct: 0.30 }],
        aoe:      ['신화 멜트다운코어: 광역 화력 +32% · 폭발범위 +24%', { aoeDmg: 0.32, aoeMult: 0.24 }, '✦ 신화 빅뱅원자로: 광역 화력 +46% · 연쇄폭파 +1', { aoeDmg: 0.46, aoeExtra: 1 }],
        debuff:   ['신화 침식노심: 취약 피해 +30% · 쿨감 -10%', { vulnPct: 0.30, cdRed: 0.10 }, '✦ 신화 공허노심: 취약 피해 +45% · 쿨감 -15%', { vulnPct: 0.45, cdRed: 0.15 }],
        sub:      ['신화 레일발전기: 무기 증폭 +22% · 보스 피해 +28%', { skillPow: 0.22, bossDmg: 0.28 }, '✦ 신화 특이점코어: 무기 증폭 +35% · 보스 피해 +42%', { skillPow: 0.35, bossDmg: 0.42 }],
        mobility: ['신화 플라즈마엔진: 이속 +18% · 스킬 쿨감 -10%', { spd: 0.18, cdRed: 0.10 }, '✦ 신화 초광속노심: 이속 +26% · 스킬 쿨감 -16%', { spd: 0.26, cdRed: 0.16 }],
        summon:   ['신화 군단동력로: 소환 화력 +45% · 지속 +32%', { summonDmg: 0.45, dur: 0.32 }, '✦ 신화 다이슨원자로: 소환 화력 +65% · 쿨감 -14%', { summonDmg: 0.65, cdRed: 0.14 }],
        support:  ['신화 재생코어: 초당 회복 +10 · 최대체력 +26%', { regenFlat: 10, maxHpPct: 0.26 }, '✦ 신화 무한원자로: 초당 회복 +16 · XP +40% · 쿨감 -12%', { regenFlat: 16, xp: 0.40, cdRed: 0.12 }]
      }
    },
    treads: {
      s2: {
        melee:    ['쇄빙 돌격 궤도: 이속 +14% · 험지감속 저항 +25%', { spd: 0.14, terrainRes: 0.25 }, '✦ 분쇄 돌격 궤도: 이속 +22% · 근접 화력 +22%', { spd: 0.22, meleeDmg: 0.22 }],
        aoe:      ['중장갑 공성 궤도: 험지감속 저항 +30% · 폭발범위 +16%', { terrainRes: 0.30, aoeMult: 0.16 }, '✦ 지진파 공성 궤도: 험지저항 +45% · 폭발범위 +25%', { terrainRes: 0.45, aoeMult: 0.25 }],
        debuff:   ['전천후 방호 궤도: 산악·모래지옥 저항 +35% · 이속 +12%', { terrainRes: 0.35, spd: 0.12 }, '✦ 전천후 초합금궤도: 험지저항 +55% · 취약피해 +22%', { terrainRes: 0.55, vulnPct: 0.22 }],
        sub:      ['자이로 안정 궤도: 이속 +14% · 탄속 +18%', { spd: 0.14, projSpd: 0.18 }, '✦ 자기부상 안정궤도: 이속 +22% · 보스 피해 +28%', { spd: 0.22, bossDmg: 0.28 }],
        mobility: ['고출력 구동 궤도: 이속 +18% · 기동 화력 +14%', { spd: 0.18, mobDmg: 0.14 }, '✦ 초음속 기동 궤도: 이속 +28% · 기동 화력 +24%', { spd: 0.28, mobDmg: 0.24 }],
        summon:   ['기동 지휘 궤도: 이속 +14% · 소환수 화력 +24%', { spd: 0.14, summonDmg: 0.24 }, '✦ 강습 모함 궤도: 이속 +22% · 소환수 화력 +38%', { spd: 0.22, summonDmg: 0.38 }],
        support:  ['자력 수거 궤도: 수집 범위 +35% · 험지저항 +25%', { magnet: 0.35, terrainRes: 0.25 }, '✦ 광역 자력 궤도: 수집 범위 +55% · 이속 +20%', { magnet: 0.55, spd: 0.20 }]
      },
      ur: {
        melee:    ['신화 맹습궤도: 이속 +22% · 근접 화력 +26% · 험지저항 +35%', { spd: 0.22, meleeDmg: 0.26, terrainRes: 0.35 }, '✦ 신화 파쇄궤도: 이속 +32% · 근접 2연타 +15% · 험지무시 +55%', { spd: 0.32, meleeDouble: 0.15, terrainRes: 0.55 }],
        aoe:      ['신화 화산궤도: 험지저항 +45% · 광역 화력 +28%', { terrainRes: 0.45, aoeDmg: 0.28 }, '✦ 신화 대지분쇄궤도: 험지저항 +65% · 폭발범위 +32%', { terrainRes: 0.65, aoeMult: 0.32 }],
        debuff:   ['신화 침식궤도: 이속 +20% · 취약 피해 +28%', { spd: 0.20, vulnPct: 0.28 }, '✦ 신화 사막지배궤도: 험지저항 +70% · 취약 피해 +42%', { terrainRes: 0.70, vulnPct: 0.42 }],
        sub:      ['신화 호버궤도: 이속 +22% · 치명피해 +38%', { spd: 0.22, critDmg: 0.38 }, '✦ 신화 반중력궤도: 이속 +32% · 치명피해 +58% · 관통 +1', { spd: 0.32, critDmg: 0.58, pierce: 1 }],
        mobility: ['신화 광속궤도: 이속 +26% · 기동 화력 +28%', { spd: 0.26, mobDmg: 0.28 }, '✦ 신화 공간도약궤도: 이속 +38% · 기동 화력 +42% · 험지저항 +50%', { spd: 0.38, mobDmg: 0.42, terrainRes: 0.50 }],
        summon:   ['신화 선봉모함궤도: 이속 +20% · 소환 화력 +42%', { spd: 0.20, summonDmg: 0.42 }, '✦ 신화 성간강습궤도: 이속 +30% · 소환 화력 +60%', { spd: 0.30, summonDmg: 0.60 }],
        support:  ['신화 개척자궤도: 수집 범위 +45% · 최대체력 +24%', { magnet: 0.45, maxHpPct: 0.24 }, '✦ 신화 만능돌파궤도: 험지저항 +75% · 수집 +65% · 체력 +35%', { terrainRes: 0.75, magnet: 0.65, maxHpPct: 0.35 }]
      }
    }
  };

  // Normal Supply Odds (Samples only — NEVER drops S+): C 66%, B 23%, A 8.5%, S 2.5%
  const NORMAL_EQ_ODDS = [0.660, 0.230, 0.085, 0.025];
  // Premium Supply Odds (Paid Crystals only — exclusive source of S+): B 45%, A 36%, S 14%, S+ 5%
  const PREMIUM_EQ_TABLE = [
    { grade: 1, isSPlus: false, prob: 0.45 },
    { grade: 2, isSPlus: false, prob: 0.36 },
    { grade: 3, isSPlus: false, prob: 0.14 },
    { grade: 3, isSPlus: true,  prob: 0.05 }
  ];

  // Legacy Hangar Upgrade costs retained ONLY for 100% automatic sample refund migration into Account Level
  const LEGACY_HANGAR_COSTS = {
    atk:   { baseCost: 45, stepCost: 35 },
    hp:    { baseCost: 40, stepCost: 30 },
    cd:    { baseCost: 55, stepCost: 45 },
    scrap: { baseCost: 50, stepCost: 40 }
  };

  // ===========================================================================
  // 4. Persistent Save Data (Unified Account Level + Caps->Crit + Survivor.io Evolution Card Draw)
  // ===========================================================================
  const SAVE_KEY = 'sgr_v20_save';

  // Commander Level 50 Milestone Stat Caps — Level 1~50 builds base specs, and from Lv.50+ converts to Crit Rate & Crit Damage!
  const ACCOUNT_CRIT_UNLOCK_LV = 50;
  const ACCOUNT_CAPS = {
    rerolls: 5,       // Lv.50 달성 시 리롤 5회 한도 도달!
    atkFlat: 196,     // Lv.50 달성 시 기본 공격력 +196 한도 도달 (+4/Lv)
    hpFlat: 980,      // Lv.50 달성 시 기본 체력 +980 한도 도달 (+20/Lv)
    spdPct: 0.147,    // Lv.50 달성 시 이동속도 +14.7%(~15%) 한도 도달 (+0.3%/Lv)
    cdPct: 0.1225,    // Lv.50 달성 시 쿨다운 -12.25%(~12%) 한도 도달 (-0.25%/Lv)
    scrapPct: 0.343,  // Lv.50 달성 시 전리품·고철 +34.3%(~35%) 한도 도달 (+0.7%/Lv)
    startScrap: 98,   // Lv.50 달성 시 시작 고철 +98 한도 도달 (+2/Lv)
    critChance: 0.45  // 계정 치명타 확률 보너스 상한 +45% (이후 치명타 피해 무한 성장!)
  };

  // 24 Commander Evolution Cards (Inspired by Survivor.io / Archero / Vampire Survivors Talent Trees)
  const EVO_CARDS = [
    { id: 'tutorial_pick', kind: 'key',  maxLv: 1, icon: 'tc_tutorial_pick',  name: '전술 선봉 보급 (튜토리얼 특전)', desc: '전투 출격 즉시 초기 공격 무기 특성을 1종 선택하여 시작합니다.' },
    { id: 'supply_drop',   kind: 'key',  maxLv: 3, icon: 'tc_supply_drop',    name: '긴급 공수 투하',                 desc: '보스 격파 시 즉시 체력 15%/Lv 수리 및 고철 +45 추가 보급' },
    { id: 'overdrive_dash',kind: 'key',  maxLv: 3, icon: 'tc_overdrive_dash', name: '기동 구동계 과충전',             desc: '전차 기본 주행 속도 +5%/Lv 및 피격 후 무적 시간 +0.08초/Lv' },
    { id: 'executioner',   kind: 'key',  maxLv: 3, icon: 'tc_executioner',    name: '약점 정밀 타격',                 desc: '엘리트 및 보스 대상 최종 피해량 +10% / Lv' },
    { id: 'iron_bastion',  kind: 'key',  maxLv: 3, icon: 'tc_iron_bastion',   name: '반응 장갑 코팅',                 desc: '기본 피해 경감 +3%/Lv 및 피격 무적 시간 증가' },
    { id: 'lucky_synth',   kind: 'key',  maxLv: 3, icon: 'tc_lucky_synth',    name: '전술 데이터 분석',               desc: '전투 중 경험치 획득 +8%/Lv 및 시작 고철 +15/Lv' },
    { id: 'kill_blast',    kind: 'key',  maxLv: 3, icon: 'tc_kill_blast',     name: '연쇄 유폭 프로토콜',             desc: '적 처치 시 14%/Lv 확률로 탄약고가 유폭하여 주변 광역 폭발 피해' },
    { id: 'boss_rage',     kind: 'key',  maxLv: 3, icon: 'tc_boss_rage',      name: '사령관 결전 각성',               desc: '보스 교전 중 모든 공격 화력 +12%/Lv 및 이동속도 +8% 가속' },
    { id: 'crisis_shield', kind: 'key',  maxLv: 3, icon: 'tc_crisis_shield',  name: '위기 대응 긴급 배리어',          desc: '체력 35% 이하 피격 시 최대체력 20%/Lv 보호막 즉시 전개 (쿨 25초)' },
    { id: 'periodic_drop', kind: 'key',  maxLv: 3, icon: 'tc_periodic_drop',  name: '정기 궤도 보급함',               desc: '45초마다 전차 근처에 체력 12%/Lv 회복 + 자력 펄스 보급 발동' },
    { id: 'dash_crush',    kind: 'key',  maxLv: 3, icon: 'tc_dash_crush',     name: '강철 궤도 충격파',               desc: '주행 기동 중 근접 적 접촉 시 공격력 180%/Lv 충격파 및 강제 넉백' },
    { id: 'reaper_exec',   kind: 'key',  maxLv: 2, icon: 'tc_reaper_exec',    name: '사신의 처형 탄두',               desc: '체력이 10%/Lv 이하로 남은 일반·정예 적 타격 시 즉시 처형' },
    { id: 'evo_resonance', kind: 'key',  maxLv: 3, icon: 'tc_evo_resonance',  name: '초월 공명 코어',                 desc: 'EVO 각성 및 초월 무기의 최종 피해량 +11% / Lv' },
    { id: 'elite_bounty',  kind: 'key',  maxLv: 3, icon: 'tc_elite_bounty',   name: '현상금 사냥꾼',                  desc: '정예·보스 처치 시 획득 고철 및 경험치 +25% / Lv' },
    { id: 'start_barrier', kind: 'key',  maxLv: 3, icon: 'tc_start_barrier',  name: '출격 방호 코팅',                 desc: '출격 즉시 최대체력 18%/Lv 에너지 보호막을 두르고 전투 시작' },
    { id: 'magnet_field',  kind: 'key',  maxLv: 3, icon: 'tc_magnet_field',   name: '광역 자력 안테나',               desc: '에너지 코어 기본 수집 반경 +22% / Lv 영구 확장' },
    { id: 'card_atk',      kind: 'stat', maxLv: 8, icon: 'tc_stat_atk',       name: '화력 유전자 증폭',               desc: '계정 공격력 +10 / Lv (Lv.50 이후 치명타 확률·피해 전환 가속)' },
    { id: 'card_hp',       kind: 'stat', maxLv: 8, icon: 'tc_stat_hp',        name: '중장갑 유전자 증폭',             desc: '계정 최대 체력 +48 / Lv (Lv.50 이후 치명타 전환 가속)' },
    { id: 'card_spd',      kind: 'stat', maxLv: 5, icon: 'tc_stat_spd',       name: '기동 유전자 증폭',               desc: '계정 이동속도 +1.8% / Lv' },
    { id: 'card_cd',       kind: 'stat', maxLv: 5, icon: 'tc_stat_cd',        name: '냉각 유전자 증폭',               desc: '계정 쿨다운 -1.5% / Lv' },
    { id: 'card_aoe',      kind: 'stat', maxLv: 5, icon: 'tc_stat_aoe',       name: '폭발 반경 유전자',               desc: '모든 무기 공격·폭발 범위 +4% / Lv' },
    { id: 'card_regen',    kind: 'stat', maxLv: 5, icon: 'tc_stat_regen',     name: '자가 수복 유전자',               desc: '전투 중 초당 체력 회복 +0.35% / Lv' },
    { id: 'card_reroll',   kind: 'stat', maxLv: 3, icon: 'tc_stat_reroll',    name: '전술 재보급 유전자',             desc: '전투 리롤 +1회 / Lv (5회 한도 초과분은 Lv.50부터 치명타 전환)' },
    { id: 'card_crit',     kind: 'stat', maxLv: 999, icon: 'tc_stat_crit',   name: '초정밀 치명타 각성',             desc: '치명타 확률 +1.0% · 치명타 피해 +5% / Lv (Lv.50 이후 무한 중첩!)' }
  ];
  const EVO_CARD_BY_ID = Object.fromEntries(EVO_CARDS.map(c => [c.id, c]));

  // Steeper Commander XP requirement per level!
  function accountXpNeed(lv) {
    const n = Math.max(1, lv || 1);
    return Math.round(260 + (n - 1) * 165 + Math.pow(n - 1, 1.58) * 58);
  }

  function getEvoTicketState(saveObj) {
    const s = saveObj || SAVE;
    const cards = (s && s.evoCards) ? s.evoCards : { tutorial_pick: 1 };
    let used = 0;
    for (const k of Object.keys(cards)) used += Math.max(0, Number(cards[k]) || 0);
    const total = Math.max(1, Number(s && s.accountLv) || 1);
    return { total, used, avail: Math.max(0, total - used) };
  }

  function getAccountBonuses(lv, evoCardsArg = null) {
    const n = Math.max(1, lv || 1);
    const cards = evoCardsArg || ((typeof SAVE !== 'undefined' && SAVE && SAVE.evoCards) ? SAVE.evoCards : { tutorial_pick: 1 });

    // Base level curve hits ACCOUNT_CAPS cleanly right at Commander Level 50!
    const lvSteps = Math.min(49, n - 1);
    const atkFlat = Math.min(ACCOUNT_CAPS.atkFlat + 80, lvSteps * 4 + (cards.card_atk || 0) * 10);
    const hpFlat = Math.min(ACCOUNT_CAPS.hpFlat + 384, lvSteps * 20 + (cards.card_hp || 0) * 48);
    const spdPct = Math.min(0.24, lvSteps * 0.003 + (cards.card_spd || 0) * 0.018);
    const cdPct = Math.min(0.20, lvSteps * 0.0025 + (cards.card_cd || 0) * 0.015);
    const scrapPct = Math.min(ACCOUNT_CAPS.scrapPct, lvSteps * 0.007);
    const startScrap = Math.min(145, lvSteps * 2 + (cards.lucky_synth || 0) * 15);
    const rawRerolls = Math.floor(n / 10) + (cards.card_reroll || 0);
    const rerolls = Math.min(ACCOUNT_CAPS.rerolls, rawRerolls);

    // ★ Crit Conversion activates ONLY from Commander Level 50 onwards (n >= 50)!
    let critChance = (cards.card_crit || 0) * 0.010;
    let critDmg = (cards.card_crit || 0) * 0.05;
    let overRerolls = 0;
    let overflowPts = 0;
    if (n >= ACCOUNT_CRIT_UNLOCK_LV) {
      const critLvs = (n - ACCOUNT_CRIT_UNLOCK_LV) + 1; // Lv.50 = step 1, Lv.51 = step 2...
      overRerolls = Math.max(0, rawRerolls - ACCOUNT_CAPS.rerolls);
      overflowPts = critLvs;
      const rawCrit = critChance + critLvs * 0.010 + overRerolls * 0.018;
      critChance = Math.min(ACCOUNT_CAPS.critChance, rawCrit);
      const critExtra = Math.max(0, rawCrit - ACCOUNT_CAPS.critChance) * 3.8;
      critDmg += critLvs * 0.045 + overRerolls * 0.08 + critExtra;
    }

    // Special Key Evolution Card Perks (24-card tree!)
    const startWeaponPick = (cards.tutorial_pick || 0) > 0;
    const bossKillHeal = (cards.supply_drop || 0) * 0.15;
    const bonusDash = (cards.overdrive_dash || 0) > 0 ? 1 : 0;
    const dashInvulnAdd = (cards.overdrive_dash || 0) * 0.08;
    const bossBonusDmg = (cards.executioner || 0) * 0.10;
    const drBonus = (cards.iron_bastion || 0) * 0.03;
    const xpBonus = (cards.lucky_synth || 0) * 0.08;
    const killBlastChance = (cards.kill_blast || 0) * 0.14;
    const bossRageDmg = (cards.boss_rage || 0) * 0.12;
    const crisisShieldPct = (cards.crisis_shield || 0) * 0.20;
    const periodicDropPct = (cards.periodic_drop || 0) * 0.12;
    const dashCrushMult = (cards.dash_crush || 0) * 1.8;
    const reaperExecPct = (cards.reaper_exec || 0) * 0.10;
    const evoResonancePct = (cards.evo_resonance || 0) * 0.11;
    const eliteBountyPct = (cards.elite_bounty || 0) * 0.25;
    const startBarrierPct = (cards.start_barrier || 0) * 0.18;
    const magnetCardPct = (cards.magnet_field || 0) * 0.22;
    const aoeCardPct = (cards.card_aoe || 0) * 0.04;
    const regenCardPct = (cards.card_regen || 0) * 0.0035;

    const parts = [];
    if (startWeaponPick) parts.push('초기 무기 선택');
    parts.push(`공격력 +${atkFlat}`);
    parts.push(`체력 +${hpFlat}`);
    if (rerolls) parts.push(`리롤 +${rerolls}`);
    if (n >= ACCOUNT_CRIT_UNLOCK_LV) {
      parts.push(`치명타 +${(critChance * 100).toFixed(1)}%`);
    }

    return {
      lv: n,
      critUnlocked: n >= ACCOUNT_CRIT_UNLOCK_LV,
      startWeaponPick,
      atkFlat, hpFlat, spdPct, cdPct, scrapPct, startScrap, rerolls,
      critChance, critDmg,
      overRerolls, overflowPts,
      bossKillHeal, bonusDash, dashInvulnAdd, bossBonusDmg, drBonus, xpBonus,
      killBlastChance, bossRageDmg, crisisShieldPct, periodicDropPct, dashCrushMult,
      reaperExecPct, evoResonancePct, eliteBountyPct, startBarrierPct, magnetCardPct,
      aoeCardPct, regenCardPct,
      summary: parts.join(' · ')
    };
  }

  function itemTierName(slot, grade, isSPlus) {
    if (slot === 'weapon' && grade >= 11) return 'UR++ 아포칼립스 결전 주포';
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
    return (isSPlus && grade >= 3 && grade < 11 ? 'S+ ' : '') + arr[tierIdx];
  }

  // Equipment Codex Tier Key Helper (C, B, A, S, S+, SS, UR, UR++[weapon only])
  function getGearCodexTierKey(slot, grade, isSPlus) {
    if (slot === 'weapon' && grade >= 11) return `${slot}__urpp`;
    if (grade >= 10) return `${slot}__ur`;
    if (grade >= 6) return `${slot}__ss`;
    if (grade >= 3 && isSPlus) return `${slot}__splus`;
    if (grade >= 3) return `${slot}__s`;
    if (grade === 2) return `${slot}__a`;
    if (grade === 1) return `${slot}__b`;
    return `${slot}__c`;
  }

  function makeItem(slot, grade = 0, lv = 1, attr = null, isSPlus = false) {
    const maxG = slot === 'weapon' ? 11 : 10;
    const g = Math.max(0, Math.min(maxG, grade || 0));
    const chosenAttr = (attr && EQ_ATTR_BY_ID[attr]) ? attr : EQ_ATTRS[Math.floor(Math.random() * EQ_ATTRS.length)].id;
    const sPlusFlag = g >= 11 ? true : (g >= 3 && !!isSPlus);
    const attrMeta = EQ_ATTR_BY_ID[chosenAttr];
    const name = `${attrMeta.label} ${itemTierName(slot, g, sPlusFlag)}`;
    const created = {
      uid: `eq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      slot,
      grade: g,
      lv,
      attr: chosenAttr,
      isSPlus: sPlusFlag,
      name
    };
    try {
      if (typeof SAVE !== 'undefined' && SAVE && SAVE.codexSeen && SAVE.codexSeen.gear) {
        SAVE.codexSeen.gear[getGearCodexTierKey(slot, g, sPlusFlag)] = true;
      }
    } catch (_) {}
    return created;
  }

  // ★ Raid Top-Tier Exclusive UR++ Random Weapon Generator (Weapon slot ONLY, random among 7 attributes)
  function rollRandomUrPlusPlusWeapon() {
    const randAttr = EQ_ATTRS[Math.floor(Math.random() * EQ_ATTRS.length)].id;
    return makeItem('weapon', 11, 1, randAttr, true);
  }

  function getSlotAttrOptionList(slotId, attrId, useSPlus = false) {
    const aId = EQ_ATTR_BY_ID[attrId] ? attrId : 'aoe';
    const sId = EQ_SLOT_BY_ID[slotId] ? slotId : 'weapon';
    const baseTree = (EQ_ATTR_OPTIONS[aId] || EQ_ATTR_OPTIONS.aoe)[useSPlus ? 'splus' : 'normal'];
    const slotTree = SLOT_ATTR_SPEC[sId] || SLOT_ATTR_SPEC.weapon;
    const s2Row = (slotTree.s2 && slotTree.s2[aId]) ? slotTree.s2[aId] : null;
    const urRow = (slotTree.ur && slotTree.ur[aId]) ? slotTree.ur[aId] : null;
    return [
      baseTree[0],
      s2Row ? { minG: 5, tier: useSPlus ? 'S2+' : 'S2', label: useSPlus ? s2Row[2] : s2Row[0], stat: useSPlus ? s2Row[3] : s2Row[1] } : baseTree[1],
      baseTree[2],
      urRow ? { minG: 10, tier: useSPlus ? 'UR+' : 'UR', label: useSPlus ? urRow[2] : urRow[0], stat: useSPlus ? urRow[3] : urRow[1] } : baseTree[3]
    ];
  }

  function getItemOptions(item) {
    if (!item) return [];
    const attrId = item.attr || 'aoe';
    const slotId = item.slot || 'weapon';
    const useSPlus = !!(item.isSPlus && (item.grade || 0) >= 3);
    const rawList = getSlotAttrOptionList(slotId, attrId, useSPlus);
    const list = rawList.map(o => ({
      ...o,
      unlocked: (item.grade || 0) >= o.minG,
      isSPlus: useSPlus
    }));
    if (slotId === 'weapon' && useSPlus) {
      list.unshift({
        minG: 3, tier: 'S+ 고유',
        label: `✦ 주포 속성 공명: 출격·레벨업마다 [${EQ_ATTR_BY_ID[attrId].label}] 속성 특성 1종 확정 등장`,
        stat: {}, unlocked: true, isSPlus: true
      });
    }
    if (slotId === 'weapon' && (item.grade || 0) >= 11) {
      list.unshift({
        minG: 11, tier: 'UR++ 결전',
        label: '★ UR++ 레이드 초월 주포: 최종 무기 화력 +65% · 치명타 피해 +80% · 모든 공격 관통 +2',
        stat: { skillPow: 0.65, critDmg: 0.80, pierce: 2 },
        unlocked: true,
        isSPlus: true
      });
    }
    if (slotId === 'armor' && attrId === 'support') {
      list.push({
        minG: 3, tier: 'S 고유',
        label: '지원 복합 장갑 고유: 1회 긴급 부활 (HP 50% + 2.2초 무적 + 충격파)',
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
    const maxG = slot === 'weapon' ? 11 : 10;
    grade = Math.max(0, Math.min(maxG, grade));
    if (grade >= 11) isSPlus = true;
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

  function makeDefaultSave() { return defaultSave(); }
  function defaultSave() {
    const equipped = {};
    const initAttrs = ['aoe', 'sub', 'summon', 'support', 'debuff', 'mobility'];
    EQ_SLOTS.forEach((s, i) => { equipped[s.id] = makeItem(s.id, 0, 1, initAttrs[i % initAttrs.length], false); });
    return {
      mergeVer: 3,
      _updatedAt: 0,
      introCartoonSeen: false,
      accountLv: 1,
      accountXp: 0,
      tutorialDone: true,
      evoCards: { tutorial_pick: 1 },
      lastDrawnCard: null,
      samples: 180,
      blueprints: 12,
      crystals: 0,
      pityS: 0,
      pitySPlus: 0,
      claimedEvents: {},
      firstBuys: {},
      sPlusTickets: 0,
      battlePassPaid: false,
      speedBoostOwned: false,
      battlePassFreeClaimed: {},
      battlePassPaidClaimed: {},
      legalConsent: null,
      codexSeen: { enemy: {}, trait: {}, transcend: {}, gear: {}, chassis: { vanguard: true } },
      codexClaimed: {},
      raidBestDamage: 0,
      raidCores: 0,
      raidRuns: 0,
      raidPreset: null,
      mailbox: [],
      lastWeeklyCycleKey: '',
      testWeekdayOffset: 0,
      commanderName: '지휘관-' + Math.floor(1000 + Math.random() * 9000),
      endlessBestSec: 0,
      endlessBestScore: 0,
      weeklyRewardClaimed: false,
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
      merged._updatedAt = Math.max(0, Number(parsed._updatedAt) || 0);
      merged.introCartoonSeen = !!parsed.introCartoonSeen;
      merged.accountLv = Math.max(1, Number(parsed.accountLv) || 1);
      merged.accountXp = Math.max(0, Number(parsed.accountXp) || 0);
      merged.crystals = Math.max(0, Number(parsed.crystals) || 0);
      merged.pityS = Math.max(0, Number(parsed.pityS) || 0);
      merged.pitySPlus = Math.max(0, Number(parsed.pitySPlus) || 0);
      merged.claimedEvents = Object.assign({}, parsed.claimedEvents || {});
      merged.firstBuys = Object.assign({}, parsed.firstBuys || {});
      merged.sPlusTickets = Math.max(0, Number(parsed.sPlusTickets) || 0);
      merged.battlePassPaid = !!parsed.battlePassPaid;
      merged.speedBoostOwned = !!(parsed.speedBoostOwned || (parsed.firstBuys && parsed.firstBuys.perm_speed_boost));
      merged.battlePassFreeClaimed = Object.assign({}, parsed.battlePassFreeClaimed || {});
      merged.battlePassPaidClaimed = Object.assign({}, parsed.battlePassPaidClaimed || {});
      merged.legalConsent = (parsed.legalConsent && typeof parsed.legalConsent === 'object') ? parsed.legalConsent : null;
      const cs = parsed.codexSeen || {};
      merged.codexSeen = {
        enemy: Object.assign({}, cs.enemy || {}),
        trait: Object.assign({}, cs.trait || {}),
        transcend: Object.assign({}, cs.transcend || {}),
        gear: Object.assign({}, cs.gear || {}),
        chassis: Object.assign({ vanguard: true }, cs.chassis || {})
      };
      merged.codexClaimed = Object.assign({}, parsed.codexClaimed || {});
      merged.raidBestDamage = Math.max(0, Number(parsed.raidBestDamage) || 0);
      merged.raidCores = Math.max(0, Number(parsed.raidCores) || 0);
      merged.raidRuns = Math.max(0, Number(parsed.raidRuns) || 0);
      merged.raidPreset = parsed.raidPreset || null;
      merged.mailbox = Array.isArray(parsed.mailbox) ? parsed.mailbox : [];
      merged.lastWeeklyCycleKey = parsed.lastWeeklyCycleKey || '';
      merged.testWeekdayOffset = Number(parsed.testWeekdayOffset) || 0;
      merged.commanderName = parsed.commanderName || ('지휘관-' + Math.floor(1000 + Math.random() * 9000));
      merged.endlessBestSec = Math.max(0, Number(parsed.endlessBestSec) || 0);
      merged.endlessBestScore = Math.max(0, Number(parsed.endlessBestScore) || 0);
      merged.evoCards = Object.assign({ tutorial_pick: 1 }, parsed.evoCards || {});
      if (!merged.evoCards.tutorial_pick) merged.evoCards.tutorial_pick = 1;

      if (parsed.hangar && (!parsed.mergeVer || parsed.mergeVer < 3)) {
        let refundedSamples = 0;
        let totalHangarLvs = 0;
        for (const [hid, metaC] of Object.entries(LEGACY_HANGAR_COSTS)) {
          const hlv = Math.max(0, Number(parsed.hangar[hid]) || 0);
          for (let i = 0; i < hlv; i++) {
            refundedSamples += metaC.baseCost + i * metaC.stepCost;
            totalHangarLvs++;
          }
        }
        if (totalHangarLvs > 0) {
          merged.samples = (Number(merged.samples) || 0) + refundedSamples;
          merged.accountLv += Math.floor(totalHangarLvs / 2);
        }
        merged.hangar = { atk: 0, hp: 0, cd: 0, scrap: 0 };
      }
      merged.mergeVer = 3;

      const rawUnl = Array.isArray(parsed.unlockedChassis) ? parsed.unlockedChassis : ['vanguard'];
      if (!rawUnl.includes('vanguard')) rawUnl.unshift('vanguard');
      merged.unlockedChassis = rawUnl;
      merged.selChassis = (rawUnl.includes(parsed.selChassis) && CHASSIS.some(c => c.id === parsed.selChassis)) ? parsed.selChassis : CHASSIS[0].id;
      merged.equipped = Object.assign(def.equipped, parsed.equipped || {});
      EQ_SLOTS.forEach(s => { merged.equipped[s.id] = migrateItem(merged.equipped[s.id], s.id, isLegacyVer); });
      merged.inventory = Array.isArray(parsed.inventory) ? parsed.inventory.map(it => migrateItem(it, null, isLegacyVer)) : def.inventory;
      return merged;
    } catch (_) {
      return defaultSave();
    }
  }

  let SAVE = loadSave();
  function buildMyCloudRankingPayload() {
    const myCh = CHASSIS.find(c => c.id === SAVE.selChassis) || CHASSIS[0];
    const prog = typeof computeProgressStars === 'function' ? computeProgressStars() : { stars: 0 };
    const pwr = typeof computeCombatPower === 'function' ? computeCombatPower() : 10000;
    return {
      name: SAVE.commanderName || '지휘관',
      ch: myCh.name,
      power: pwr,
      stars: prog.stars,
      endlessSec: SAVE.endlessBestSec || 0,
      endlessScore: SAVE.endlessBestScore || 0,
      raidDamage: SAVE.raidBestDamage || 0
    };
  }
  function persistSave(skipCloud = false) {
    SAVE._updatedAt = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (_) {}
    if (!skipCloud && window.SGR_CLOUD && typeof window.SGR_CLOUD.schedulePushSave === 'function') {
      window.SGR_CLOUD.schedulePushSave(SAVE, buildMyCloudRankingPayload);
    }
  }

  function syncCodexFromOwned() {
    if (!SAVE.codexSeen) SAVE.codexSeen = { enemy: {}, trait: {}, transcend: {}, gear: {}, chassis: { vanguard: true } };
    (SAVE.unlockedChassis || ['vanguard']).forEach(cid => { SAVE.codexSeen.chassis[cid] = true; });
    Object.values(SAVE.equipped || {}).forEach(it => {
      if (it) SAVE.codexSeen.gear[getGearCodexTierKey(it.slot, it.grade || 0, !!it.isSPlus)] = true;
    });
    (SAVE.inventory || []).forEach(it => {
      if (it) SAVE.codexSeen.gear[getGearCodexTierKey(it.slot, it.grade || 0, !!it.isSPlus)] = true;
    });
  }
  syncCodexFromOwned();

  function recordCodexDiscovery(cat, id) {
    if (!id || !SAVE || !SAVE.codexSeen || !SAVE.codexSeen[cat]) return;
    if (!SAVE.codexSeen[cat][id]) {
      SAVE.codexSeen[cat][id] = true;
      persistSave();
    }
  }

  function itemStatValue(item) {
    if (!item) return 0;
    const slot = EQ_SLOT_BY_ID[item.slot];
    const g = UI.EQ_GRADES[item.grade || 0] || UI.EQ_GRADES[0];
    const sPlusMult = ((item.grade || 0) >= 11) ? 1.28 : ((item.isSPlus && (item.grade || 0) >= 3) ? ((item.grade || 0) >= 10 ? 1.20 : 1.18) : 1.0);
    return Math.round((slot.base + (item.lv - 1) * slot.perLv) * g.mult * sPlusMult);
  }

  // Survivor.io-based Equipment Merge Formula (C->B->A->S/S+->S1->S2->SS->SS1->SS2->SS3->UR; UR++ is Raid Exclusive)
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

  function drawOneEvolutionCard() {
    if (!SAVE.evoCards) SAVE.evoCards = { tutorial_pick: 1 };
    const tState = getEvoTicketState(SAVE);
    if (tState.avail <= 0) return null;
    if (!SAVE.evoCards.tutorial_pick) {
      SAVE.evoCards.tutorial_pick = 1;
      SAVE.lastDrawnCard = 'tutorial_pick';
      return EVO_CARD_BY_ID.tutorial_pick;
    }
    const pool = [];
    for (const c of EVO_CARDS) {
      if (c.id === 'tutorial_pick') continue;
      const curLv = SAVE.evoCards[c.id] || 0;
      if (curLv >= c.maxLv) continue;
      const weight = c.id === 'card_crit' ? 2 : (c.kind === 'key' ? 3 : 4);
      for (let w = 0; w < weight; w++) pool.push(c);
    }
    const picked = pool.length ? pool[Math.floor(Math.random() * pool.length)] : EVO_CARD_BY_ID.card_crit;
    SAVE.evoCards[picked.id] = (SAVE.evoCards[picked.id] || 0) + 1;
    SAVE.lastDrawnCard = picked.id;
    return picked;
  }

  function computeMetaBonuses() {
    const acc = getAccountBonuses(SAVE.accountLv || 1, SAVE.evoCards);
    let eqAtk = 0, eqHp = 0, eqCd = 0, eqCrit = 0, eqDr = 0, eqRegen = 0, eqSpd = 0;
    let eqSkillPow = 0, eqTerrainRes = 0;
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
      // Rebalanced per-slot grade secondary stats
      const gm = GRADE_SUB_CURVE[Math.max(0, Math.min(10, g))];
      if (s.id === 'weapon')  eqSkillPow += 0.032 * gm;
      if (s.id === 'optics')  eqCrit += 0.028 * gm;
      if (s.id === 'servo')   eqCd += 0.024 * gm;
      if (s.id === 'armor')   eqDr += 0.025 * gm;
      if (s.id === 'reactor') { eqRegen += 1.1 * gm; eqXp += 0.026 * gm; }
      if (s.id === 'treads')  { eqSpd += 0.028 * gm; eqTerrainRes += Math.min(0.80, 0.10 + gm * 0.095); }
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
        if (st.critChance) eqCrit += st.critChance;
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
        if (st.dr) eqDr += st.dr;
        if (st.regenFlat) eqRegen += st.regenFlat;
        if (st.skillPow) eqSkillPow += st.skillPow;
        if (st.terrainRes) eqTerrainRes += st.terrainRes;
        if (st.revive) eqRevive = 1;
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
      eqSkillPow,
      eqTerrainRes: Math.min(0.80, eqTerrainRes),
      eqMeleeDmg,
      eqMeleeDouble: Math.min(0.50, eqMeleeDouble),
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
      eqDashCdRed: Math.min(0.55, eqDashCdRed),
      eqMobDmg,
      eqSummonDmg,
      eqDur,
      eqXp,
      eqMagnet,
      eqMaxHpPct,
      eqRevive,
      sPlusWeaponAttr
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

  // ★ Weekday Attribute-Specific Premium Pickup Schedule (Mon=범위, Tue=지속, Wed=근접, Thu=보조무기, Fri=기동, Sat=소환, Sun=지원)
  const WEEKDAY_PICKUP_SCHEDULE = [
    { dayIdx: 0, dayShort: '일', dayLabel: '일요일', attrId: 'support' },
    { dayIdx: 1, dayShort: '월', dayLabel: '월요일', attrId: 'aoe' },
    { dayIdx: 2, dayShort: '화', dayLabel: '화요일', attrId: 'debuff' },
    { dayIdx: 3, dayShort: '수', dayLabel: '수요일', attrId: 'melee' },
    { dayIdx: 4, dayShort: '목', dayLabel: '목요일', attrId: 'sub' },
    { dayIdx: 5, dayShort: '금', dayLabel: '금요일', attrId: 'mobility' },
    { dayIdx: 6, dayShort: '토', dayLabel: '토요일', attrId: 'summon' }
  ];
  function getTodayPickupInfo() {
    const rawDay = new Date().getDay();
    const effDay = ((rawDay + (Number(SAVE.testWeekdayOffset) || 0)) % 7 + 7) % 7;
    const row = WEEKDAY_PICKUP_SCHEDULE[effDay] || WEEKDAY_PICKUP_SCHEDULE[1];
    const attrMeta = EQ_ATTR_BY_ID[row.attrId] || EQ_ATTRS[0];
    return { ...row, attrMeta };
  }

  // ★ Calibrated Premium Gacha: S+ Selector Ticket 0.5% (NO PITY!), S+ Gear 2.0% (50-pull pity), S Gear 7.5% (10-pull pity), A Gear 90.0%
  function rollPremiumItem(forcedAttr = null) {
    const r = Math.random();
    // 1. S+ Selector Ticket: exact 0.5% independent roll, ZERO pity counter interaction!
    if (r < 0.005) {
      SAVE.sPlusTickets = (SAVE.sPlusTickets || 0) + 1;
      return { isTicket: true, name: '✦ S+ 장비 선택권' };
    }
    // 2. Equipment rolls advance S (10) & S+ (50) equipment pity
    SAVE.pityS = (SAVE.pityS || 0) + 1;
    SAVE.pitySPlus = (SAVE.pitySPlus || 0) + 1;
    let grade = 2, isSPlus = false;
    if (SAVE.pitySPlus >= 50) {
      grade = 3; isSPlus = true;
      SAVE.pitySPlus = 0; SAVE.pityS = 0;
    } else if (SAVE.pityS >= 10) {
      grade = 3;
      isSPlus = Math.random() < (2.0 / 9.5);
      SAVE.pityS = 0;
      if (isSPlus) SAVE.pitySPlus = 0;
    } else {
      // r is in [0.005, 1.0): [0.005, 0.025) = 2.0% S+, [0.025, 0.100) = 7.5% S, [0.100, 1.000) = 90.0% A
      if (r < 0.025) {
        grade = 3; isSPlus = true;
      } else if (r < 0.100) {
        grade = 3; isSPlus = false;
      } else {
        grade = 2; isSPlus = false;
      }
      if (grade >= 3) SAVE.pityS = 0;
      if (isSPlus) SAVE.pitySPlus = 0;
    }
    const slot = EQ_SLOTS[Math.floor(Math.random() * EQ_SLOTS.length)].id;
    return makeItem(slot, grade, 1, forcedAttr, isSPlus);
  }

  // ===========================================================================
  // 5. Runtime Game State
  // ===========================================================================
  const TOTAL_RUN_SEC = 1200; // 20:00
  const WAVE_DUR = 120;       // 10 seamless waves
  let MAX_INGAME_LEVEL = 30;  // ★ 인게임 최대 레벨 30 상한 (경험치 요구량 상향으로 성장 속도 완화)
  let XP_CURVE_CFG = { base: 68, linear: 38, powExp: 1.62, powMult: 14.5 };
  function calcIngameXpNeed(lv) {
    const n = Math.max(1, lv || 1);
    return Math.round(XP_CURVE_CFG.base + (n - 1) * XP_CURVE_CFG.linear + Math.pow(n - 1, XP_CURVE_CFG.powExp) * XP_CURVE_CFG.powMult);
  }
  const MAX_ATK_SLOTS = 6;
  const MAX_SUP_SLOTS = 6;
  function getMaxAtkSlots(g) {
    return MAX_ATK_SLOTS + ((g && g.ch && g.ch.bonusAtkSlot) || 0);
  }
  const TEST_MODE = location.search.includes('test=1');
  const INFINITE_TEST_CRYSTALS = 999999999;

  let G = null;
  let paused = true;
  let gameSpeed = 1.0;
  let activeTab = 'deploy';
  let stageChapterFilter = 'all';
  let selectedEqSlot = 'weapon';
  let invSlotFilter = 'all';
  let invSortMode = 'grade_desc';
  let codexTypeFilter = 'all';
  let codexAttrFilter = 'all';
  let eqCodexAttr = 'melee';
  let eqCodexSlot = 'weapon';
  let showEqCodex = false;
  let hangarEvoPreview = false;
  let hangarPreviewChassisId = null;
  let showChassisGallery = false;
  let rankSubTab = 'power';

  // ★ 7-Day New Commander Initial Attendance Supply (Replaces 1-shot Welcome Event: splits 30,000💎 + bonus gear across 7 days!)
  const WELCOME_ATTENDANCE_DAYS = [
    { day: 1, crystals: 2500, samples: 1500, blueprints: 0,  bonusKind: null,    title: '1일차 출석', badge: '💎2,500 + 🧪1,500' },
    { day: 2, crystals: 3000, samples: 0,    blueprints: 15, bonusKind: null,    title: '2일차 출석', badge: '💎3,000 + 📘15' },
    { day: 3, crystals: 3500, samples: 0,    blueprints: 0,  bonusKind: 'gearA', title: '3일차 출석', badge: '💎3,500 + A장비' },
    { day: 4, crystals: 4000, samples: 3000, blueprints: 0,  bonusKind: null,    title: '4일차 출석', badge: '💎4,000 + 🧪3,000' },
    { day: 5, crystals: 4500, samples: 0,    blueprints: 0,  bonusKind: 'gearS', title: '5일차 출석', badge: '💎4,500 + S장비' },
    { day: 6, crystals: 5000, samples: 0,    blueprints: 35, bonusKind: null,    title: '6일차 출석', badge: '💎5,000 + 📘35' },
    { day: 7, crystals: 7500, samples: 0,    blueprints: 0,  bonusKind: 'sPlus', title: '7일차 완주!', badge: '💎7,500 + ✦S+선택권' }
  ];

  function getTodayDateKey() {
    const d = new Date();
    const offset = (SAVE.attendance && SAVE.attendance.testDayOffset) || 0;
    if (offset > 0) d.setDate(d.getDate() + offset);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getAttendanceState() {
    if (!SAVE.attendance || typeof SAVE.attendance !== 'object') {
      const legacyDone = !!(SAVE.claimedEvents && SAVE.claimedEvents.welcome);
      SAVE.attendance = { claimedDays: legacyDone ? 7 : 0, lastClaimDate: legacyDone ? 'legacy' : '', testDayOffset: 0 };
    }
    const claimed = Math.max(0, Math.min(7, SAVE.attendance.claimedDays || 0));
    const today = getTodayDateKey();
    const allDone = claimed >= 7;
    const claimedToday = !allDone && SAVE.attendance.lastClaimDate === today;
    const canClaim = !allDone && !claimedToday;
    return { claimed, today, allDone, claimedToday, canClaim, nextDayIdx: Math.min(6, claimed) };
  }

  function claimWelcomeAttendanceDay() {
    const st = getAttendanceState();
    if (!st.canClaim) return false;
    const rw = WELCOME_ATTENDANCE_DAYS[st.claimed];
    if (!rw) return false;
    SAVE.crystals = (SAVE.crystals || 0) + rw.crystals;
    if (testModeActive) SAVE.normalCrystals = (SAVE.normalCrystals || 0) + rw.crystals;
    if (rw.samples > 0) SAVE.samples = (SAVE.samples || 0) + rw.samples;
    if (rw.blueprints > 0) SAVE.blueprints = (SAVE.blueprints || 0) + rw.blueprints;
    let extraMsg = '';
    if (rw.bonusKind === 'gearA') {
      const sl = EQ_SLOTS[Math.floor(Math.random() * EQ_SLOTS.length)].id;
      const it = makeItem(sl, 2, 1, null, false);
      SAVE.inventory.push(it);
      extraMsg = ` · 🎖 ${it.name}`;
    } else if (rw.bonusKind === 'gearS') {
      const sl = EQ_SLOTS[Math.floor(Math.random() * EQ_SLOTS.length)].id;
      const it = makeItem(sl, 3, 1, null, false);
      SAVE.inventory.push(it);
      extraMsg = ` · 👑 ${it.name}`;
    } else if (rw.bonusKind === 'sPlus') {
      SAVE.sPlusTickets = (SAVE.sPlusTickets || 0) + 1;
      extraMsg = ' · ✦ S+ 장비 선택권 +1매';
    }
    SAVE.attendance.claimedDays = st.claimed + 1;
    SAVE.attendance.lastClaimDate = st.today;
    enforceTestInfiniteGems();
    persistSave();
    playSfx(rw.day === 7 ? 'evo' : 'chest');
    showToast(`📅 [초기 출석 ${rw.day}/7일차] 💎+${rw.crystals.toLocaleString()}${rw.samples ? ` · 🧪+${rw.samples.toLocaleString()}` : ''}${rw.blueprints ? ` · 📘+${rw.blueprints}` : ''}${extraMsg} 수령 완료!`, 3600);
    return true;
  }
  let testModeActive = IS_MOBILE_ENV ? false : (TEST_MODE || !!SAVE.testMode);
  if (IS_MOBILE_ENV && SAVE.testMode) {
    SAVE.testMode = false;
    if (typeof SAVE.normalCrystals === 'number' && SAVE.crystals >= INFINITE_TEST_CRYSTALS) {
      SAVE.crystals = SAVE.normalCrystals;
    }
  }
  // Hydrate saved audio & haptic settings
  if (!SAVE.settings || typeof SAVE.settings !== 'object') {
    SAVE.settings = { bgmVol: 0.85, sfxVol: 0.85, bgmOn: true, sfxOn: true, haptics: true };
  }
  sfxEnabled = SAVE.settings.sfxOn !== false;
  sfxVolume = typeof SAVE.settings.sfxVol === 'number' ? SAVE.settings.sfxVol : 0.85;
  hapticsEnabled = SAVE.settings.haptics !== false;
  if (window.SGR_BGM) {
    if (typeof window.SGR_BGM.setVolume === 'function') window.SGR_BGM.setVolume(typeof SAVE.settings.bgmVol === 'number' ? SAVE.settings.bgmVol : 0.85);
    if (SAVE.settings.bgmOn === false) window.SGR_BGM.toggleBgm(false);
  }

  function enforceTestInfiniteGems() {
    if (IS_MOBILE_ENV || !testModeActive) return;
    if ((SAVE.crystals || 0) < INFINITE_TEST_CRYSTALS) {
      if (typeof SAVE.normalCrystals !== 'number') SAVE.normalCrystals = SAVE.crystals || 0;
      SAVE.crystals = INFINITE_TEST_CRYSTALS;
    }
  }
  function setTestModeActive(on, silent = false) {
    if (IS_MOBILE_ENV) on = false;
    testModeActive = !!on;
    SAVE.testMode = testModeActive;
    if (testModeActive) {
      if ((SAVE.crystals || 0) < INFINITE_TEST_CRYSTALS) {
        SAVE.normalCrystals = SAVE.crystals || 0;
      }
      SAVE.crystals = INFINITE_TEST_CRYSTALS;
      if (!silent) showToast('테스트 모드 ON', 2000);
    } else {
      if (typeof SAVE.normalCrystals === 'number' && SAVE.crystals >= INFINITE_TEST_CRYSTALS * 0.5) {
        SAVE.crystals = SAVE.normalCrystals;
      }
      if (!silent && !IS_MOBILE_ENV) showToast('테스트 모드 OFF', 1800);
    }
    persistSave();
  }
  enforceTestInfiniteGems();

  const keys = {};
  const keySeq = {};
  let keyTick = 1;
  function clearInputKeys() {
    for (const k of Object.keys(keys)) keys[k] = false;
  }
  window.addEventListener('blur', clearInputKeys);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearInputKeys(); });
  let mouseX = W / 2, mouseY = H / 2;

  function makeBuildDerived(g) {
    const sup = g.supTraits;
    const meta = g.meta;
    const acc = meta.acc || getAccountBonuses(1);
    const ch = g.ch || CHASSIS[0];
    const specM = ch.specMult || 1.0;
    const baseVanguardAtk = 24;
    // Calibrated for Lv.30 cap: each level grants stronger per-level power (+8.5% ATK / +16 HP)
    const lvAtkMult = 1 + (g.level - 1) * 0.085;
    const caliberMult = 1 + (sup.sup_caliber || 0) * 0.10;
    const bossAlive = g.enemies && g.enemies.some(e => e.boss && e.hp > 0);
    const rageMult = bossAlive ? (1 + (acc.bossRageDmg || 0)) : 1.0;
    const skillPowMult = (1 + (meta.eqSkillPow || 0) + (ch.skillPowBonus || 0) + (meta.eqMobDmg || 0) * 0.35) * caliberMult * rageMult;
    const cdRed = Math.min(0.72, (sup.sup_cd || 0) * 0.08 + (sup.sup_uplink || 0) * 0.04 + meta.eqCd + (acc.cdPct || 0) + (ch.cdBonus || 0));
    const dr = Math.min(0.72, (sup.sup_armor || 0) * 0.07 + meta.eqDr + (acc.drBonus || 0) + (ch.drBonus || 0));
    const hasAstral = !!(g.transcends && g.transcends.astral_bladestorm);
    // Former dash-cooldown stats convert seamlessly into permanent mobility speed & evasion!
    const convertedMobSpd = ((meta.eqDashCdRed || 0) * 0.35) + ((acc.bonusDash || 0) * 0.08);
    const convertedEvasion = ((acc.dashInvulnAdd || 0) * 0.35);
    return {
      atk: Math.round((baseVanguardAtk + meta.eqAtk + acc.atkFlat) * specM * skillPowMult * lvAtkMult),
      aoeMult: 1 + (sup.sup_aoe || 0) * 0.14 + (sup.sup_shrapnel || 0) * 0.07 + (meta.eqAoeMult || 0) + (ch.aoeBonus || 0) + (acc.aoeCardPct || 0),
      aoeDmgMult: 1 + (sup.sup_blast || 0) * 0.12 + (sup.sup_shrapnel || 0) * 0.09 + (meta.eqAoeDmg || 0) + (ch.aoeDmgBonus || 0),
      aoeExtra: meta.eqAoeExtra || 0,
      cdMult: 1 - cdRed,
      dashCdSec: 999,
      regenPct: (sup.sup_regen || 0) * 0.014 + (ch.regenBonus || 0) + (acc.regenCardPct || 0),
      regenFlat: meta.eqRegen,
      magnetR: 118 * (1 + (sup.sup_magnet || 0) * 0.30 + (sup.sup_medkit || 0) * 0.18 + (meta.eqMagnet || 0) + (ch.magnetBonus || 0) + (acc.magnetCardPct || 0)),
      durMult: 1 + (sup.sup_dur || 0) * 0.16 + (meta.eqDur || 0) + (ch.durBonus || 0),
      debuffDurMult: 1 + (sup.sup_vuln || 0) * 0.15 + (meta.eqDebuffDur || 0),
      vulnMult: 1 + (sup.sup_vuln || 0) * 0.10 + (sup.sup_frostbite || 0) * 0.12 + (meta.eqVulnPct || 0) + (ch.vulnBonus || 0),
      corrodePen: Math.min(0.90, (sup.sup_corrode || 0) * 0.12 + (ch.corrodeBonus || 0)),
      xpMult: 1 + (sup.sup_xp || 0) * 0.12 + (sup.sup_medkit || 0) * 0.10 + (meta.eqXp || 0) + (acc.xpBonus || 0),
      projSpdMult: 1 + (sup.sup_projspd || 0) * 0.16 + (sup.sup_bounce || 0) * 0.08 + (meta.eqProjSpd || 0),
      bounceBonus: (sup.sup_bounce || 0),
      scrapMult: (1 + (sup.sup_scrap || 0) * 0.14) * (1 + (acc.scrapPct || 0)),
      spdMult: (1 + (sup.sup_spd || 0) * 0.10 + (sup.sup_turbo || 0) * 0.07 + meta.eqSpd + acc.spdPct + (ch.spdBonus || 0) + convertedMobSpd) * (bossAlive && acc.bossRageDmg ? 1.08 : 1.0),
      terrainRes: ch.allTerrainImmune ? 1.0 : Math.min(0.95, (meta.eqTerrainRes || 0) + (sup.sup_turbo || 0) * 0.10 + (ch.terrainResBonus || 0)),
      evasion: Math.min(0.45, (sup.sup_evasion || 0) * 0.06 + (ch.evasionBonus || 0) + convertedEvasion),
      shieldPct: (sup.sup_shieldgen || 0) * 0.08 + (ch.shieldBonus || 0),
      berserkMax: (sup.sup_berserk || 0) * 0.22,
      knockMult: 1 + (sup.sup_knock || 0) * 0.24,
      dr,
      maxHpMult: 1 + (sup.sup_maxhp || 0) * 0.16 + (meta.eqMaxHpPct || 0),
      pierceBonus: (sup.sup_pierce || 0) + (meta.eqPierce || 0) + (ch.pierceBonus || 0),
      critChance: Math.min(0.90, 0.08 + (sup.sup_crit || 0) * 0.08 + meta.eqCrit + (acc.critChance || 0) + (ch.critBonus || 0)),
      critMult: 1.65 + (sup.sup_overpressure || 0) * 0.16 + (meta.eqCritDmg || 0) + (acc.critDmg || 0) + (ch.critDmgBonus || 0),
      bossDmgMult: 1 + (sup.sup_corrode || 0) * 0.08 + (meta.eqBossDmg || 0) + (acc.bossBonusDmg || 0) + (ch.bossDmgBonus || 0),
      meleeDmgMult: 1 + (sup.sup_melee || 0) * 0.15 + (sup.sup_knock || 0) * 0.08 + (meta.eqMeleeDmg || 0),
      meleeDoubleChance: meta.eqMeleeDouble || 0,
      meleeLifesteal: (meta.eqMeleeLifesteal || 0) + (ch.omniVamp || 0),
      omniVamp: ch.omniVamp || 0,
      evoDmgMult: 1 + (acc.evoResonancePct || 0) + (ch.evoDmgBonus || 0),
      summonDmgMult: 1 + (sup.sup_payload || 0) * 0.15 + (sup.sup_uplink || 0) * 0.10 + (meta.eqSummonDmg || 0) + (ch.summonBonus || 0),
      meleeReach: Math.min(1.85, hasAstral ? 1.55 : (((g.atkTraits.blade || 0) - 1) * 0.18 + (g.evos.blade ? 0.55 : 0) + (sup.sup_aoe || 0) * 0.12 + (sup.sup_melee || 0) * 0.08))
    };
  }

  function recalcStats(g, healRatio = false) {
    const oldMax = g.maxHp || 1;
    g.build = makeBuildDerived(g);
    const acc = g.meta.acc || getAccountBonuses(1);
    const specM = g.ch.specMult || 1.0;
    const baseVanguardHp = 165;
    const baseHp = (baseVanguardHp + g.meta.eqHp + acc.hpFlat + (g.level - 1) * 16) * specM;
    g.maxHp = Math.round(baseHp * g.build.maxHpMult);
    g.maxDash = 0;
    if (healRatio) {
      g.hp = Math.min(g.maxHp, g.hp + Math.max(0, g.maxHp - oldMax));
    } else {
      g.hp = Math.min(g.maxHp, g.hp);
    }
    syncAllies(g);
  }

  function syncAllies(g) {
    const hasValkyrie = !!(g.transcends && g.transcends.valkyrie_armada);
    const lv = g.atkTraits.drone || 0;
    const sentLv = g.atkTraits.hover_sentinel || 0;
    const extraD = (g.ch && g.ch.extraDrone) ? g.ch.extraDrone : 0;
    const droneWant = hasValkyrie ? (6 + extraD) : ((lv <= 0 ? 0 : (g.evos.drone ? 4 : Math.min(3, 1 + Math.floor(lv / 2)))) + extraD);
    const sentWant = sentLv <= 0 ? 0 : (g.evos.hover_sentinel ? 2 : 1);
    const want = droneWant + sentWant;
    while (g.allies.length < want) {
      const idx = g.allies.length;
      const a = (idx / Math.max(1, want)) * Math.PI * 2;
      g.allies.push({ x: g.x + Math.cos(a) * 65, y: g.y + Math.sin(a) * 65, ang: a, fireCd: 0.25, role: idx >= droneWant ? 'sentinel' : 'drone' });
    }
    if (g.allies.length > want) g.allies.length = want;
    for (let i = 0; i < g.allies.length; i++) {
      g.allies[i].role = i >= droneWant ? 'sentinel' : 'drone';
    }
  }

  // Procedural Stitched Multi-Case Open-World Set-Piece & Chunk Streamer (8 Distinct Region Cases!)
  const ENV_CHUNK_SIZE = 540;
  function _pickStageThemedProp(st, role) {
    const alien = !!st.alien;
    if (role === 'fort') return alien ? (st.env.includes('dyson_node') ? 'dyson_node' : 'cyber_tower') : 'bunker';
    if (role === 'industry') return alien ? (st.env.includes('hive_pod') ? 'hive_pod' : 'dyson_node') : (st.env.includes('foundry') ? 'foundry' : 'silo');
    if (role === 'urban') return alien ? 'cyber_tower' : (st.env.includes('ruin') ? 'ruin' : 'bunker');
    if (role === 'sacred') return st.env.includes('warp_gate') ? 'warp_gate' : (alien ? 'conduit' : 'monolith');
    if (role === 'crater') return st.env.includes('lava_vent') ? 'lava_vent' : (alien ? 'spire' : 'rock');
    if (role === 'ridge') return st.env.includes('dino_fossil') ? 'dino_fossil' : (st.env.includes('ice_crystal') ? 'ice_crystal' : 'spire');
    if (role === 'flora') {
      for (const f of ['jungle_tree', 'pine_tree', 'cactus', 'ice_crystal', 'hive_pod', 'dead_tree']) {
        if (st.env.includes(f)) return f;
      }
      return alien ? 'spire' : 'pine_tree';
    }
    return st.env[0] || 'rock';
  }

  function streamEnvChunks(g) {
    const cx = Math.floor(g.x / ENV_CHUNK_SIZE);
    const cy = Math.floor(g.y / ENV_CHUNK_SIZE);
    if (cx === g.lastChunkX && cy === g.lastChunkY) return;
    g.lastChunkX = cx;
    g.lastChunkY = cy;
    const st = STAGES[g.stageIdx] || STAGES[0];
    const seed = g.terrain.seed;
    const objs = [];
    const hazards = [];

    const tryPushProp = (id, wx, wy, type, scale, rot = 0) => {
      if (Math.hypot(wx, wy) < 175) return;
      const rv = TERRAIN.getNearestRiverInfo(wx, wy, seed);
      if (rv.dist < 132) return;
      objs.push({ id, x: wx, y: wy, type, scale, rot, r: scale * 2.05 });
    };

    // 1. Bespoke Architectural Set-Pieces Anchored to Each Nearby Stitched Open-World Region Case!
    const sites = TERRAIN.getRegionSitesNear ? TERRAIN.getRegionSitesNear(g.x, g.y, 2400, seed) : [];
    for (let si = 0; si < sites.length; si++) {
      const reg = sites[si];
      const rcx = reg.cx, rcy = reg.cy;
      const cid = reg.caseIdx;
      if (cid === 0) {
        // Case 0: Tactical Highway Crossroads — 4 Corner Checkpoint Bunkers (leaving + Highway wide open)
        const fortT = _pickStageThemedProp(st, 'fort');
        let idx = 0;
        for (const sx of [-210, 210]) {
          for (const sy of [-210, 210]) {
            tryPushProp(`reg_${reg.key}_cp_${idx++}`, rcx + sx, rcy + sy, fortT, 13.5, Math.atan2(-sy, -sx));
          }
        }
      } else if (cid === 1) {
        // Case 1: Fortified Trench & Artillery Ramparts — Twin Chevron Bunker & Silo Pillbox Lines
        const fortT = _pickStageThemedProp(st, 'fort');
        const indT = _pickStageThemedProp(st, 'industry');
        for (let k = -2; k <= 2; k++) {
          if (k === 0) continue; // Keep breach & central Armory clear
          tryPushProp(`reg_${reg.key}_trN_${k}`, rcx + k * 145, rcy - 210 + Math.abs(k) * 28, k % 2 === 0 ? indT : fortT, 13.2, 0.2);
          tryPushProp(`reg_${reg.key}_trS_${k}`, rcx + k * 145, rcy + 210 - Math.abs(k) * 28, k % 2 === 0 ? fortT : indT, 13.2, -2.9);
        }
      } else if (cid === 2) {
        // Case 2: Impact Caldera Crater — 9 Jagged Spire/Vent Shards Crowning the Crater Rim
        const crT = _pickStageThemedProp(st, 'crater');
        for (let k = 0; k < 9; k++) {
          if (k % 3 === 0) continue; // Leave the 3 wide caldera breach gates open!
          const a = (k / 9) * Math.PI * 2 + 0.35;
          tryPushProp(`reg_${reg.key}_rim_${k}`, rcx + Math.cos(a) * 415, rcy + Math.sin(a) * 415, crT, 14.2, a);
        }
        if (st.hazard || st.alien) {
          hazards.push({ id: `reg_hz_${reg.key}`, x: rcx + 165, y: rcy - 120, r: 74, kind: st.hazard || 'lava_pool' });
        }
      } else if (cid === 3) {
        // Case 3: Terraced Mesa & Canyon Gateway — Twin Monumental Canyon Gate Pillars + Terrace Ruins
        const gateT = _pickStageThemedProp(st, 'sacred');
        const ruinT = _pickStageThemedProp(st, 'urban');
        for (const gyOff of [-340, 340]) {
          const passX = Math.sin(gyOff * 0.0044 + (rcx * 0.001)) * 145;
          tryPushProp(`reg_${reg.key}_gateL_${gyOff}`, rcx + passX - 135, rcy + gyOff, gateT, 15.0, 0);
          tryPushProp(`reg_${reg.key}_gateR_${gyOff}`, rcx + passX + 135, rcy + gyOff, gateT, 15.0, Math.PI);
        }
        tryPushProp(`reg_${reg.key}_mesaL`, rcx - 310, rcy, ruinT, 13.6, 0.5);
        tryPushProp(`reg_${reg.key}_mesaR`, rcx + 310, rcy, ruinT, 13.6, -0.5);
      } else if (cid === 4) {
        // Case 4: Industrial Foundry & Urban 3x3 Street Grid — Structured City Blocks (Streets 100% Open!)
        const indT = _pickStageThemedProp(st, 'industry');
        const urbT = _pickStageThemedProp(st, 'urban');
        let bIdx = 0;
        for (let by = -1; by <= 1; by++) {
          for (let bx = -1; bx <= 1; bx++) {
            if (bx === 0 && by === 0) continue; // Central plaza reserved for Armory POI
            const px = rcx + bx * 310;
            const py = rcy + by * 310;
            tryPushProp(`reg_${reg.key}_blk_${bIdx++}`, px, py, ((bx + by) & 1) === 0 ? indT : urbT, 14.4, (bIdx % 4) * (Math.PI * 0.5));
          }
        }
      } else if (cid === 5) {
        // Case 5: Ancient Monolith Sanctuary — 8-Pillar Stonehenge Circle Around Central Shrine
        const sacT = _pickStageThemedProp(st, 'sacred');
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + Math.PI / 8; // Offset from 4 cardinal ramp causeways!
          tryPushProp(`reg_${reg.key}_ring_${k}`, rcx + Math.cos(a) * 238, rcy + Math.sin(a) * 238, sacT, 14.0, a + Math.PI * 0.5);
        }
      } else if (cid === 6) {
        // Case 6: Crescent Oasis Lagoon — Shoreline Flora/Crystal Arc (Leaving Stone Causeway Clear)
        const flT = _pickStageThemedProp(st, 'flora');
        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * Math.PI * 2;
          const ox = Math.cos(a) * 410 - 25;
          const oy = Math.sin(a) * 410 + 15;
          if (Math.abs(oy * 0.94 - ox * 0.34) < 115) continue; // Keep causeway approach clear
          tryPushProp(`reg_${reg.key}_oas_${k}`, rcx + ox, rcy + oy, flT, 13.0 + (k % 3), a);
        }
      } else {
        // Case 7: Dragon-Spine Mountain Ridge — Spine Ribs & Saddle-Pass Ambush Bunkers
        const rdgT = _pickStageThemedProp(st, 'ridge');
        const fortT = _pickStageThemedProp(st, 'fort');
        for (const sOff of [-390, -110, 110, 390]) {
          const wx = rcx - sOff * 0.69;
          const wy = rcy + sOff * 0.72;
          tryPushProp(`reg_${reg.key}_sp_${sOff}`, wx, wy, Math.abs(sOff) < 150 ? fortT : rdgT, 14.6, 0.78);
        }
      }
    }

    // 2. Sparse Border/Wilderness Props Between Region Plazas (Strictly Avoiding Roads, Plazas & Rivers)
    for (let dy = -3; dy <= 2; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const gx = cx + dx;
        const gy = cy + dy;
        const hBase = Math.imul(gx, 73856093) ^ Math.imul(gy, 19349663) ^ Math.imul(seed, 83492791);
        const h1 = Math.imul(hBase + 97, 2654435761) >>> 0;
        const h2 = Math.imul(h1 ^ 0x5bd1e995, 1597334677) >>> 0;
        const wx = gx * ENV_CHUNK_SIZE + ((h1 % 1000) / 1000) * (ENV_CHUNK_SIZE - 90) + 45;
        const wy = gy * ENV_CHUNK_SIZE + ((h2 % 1000) / 1000) * (ENV_CHUNK_SIZE - 90) + 45;
        const reg = TERRAIN.getRegionAt ? TERRAIN.getRegionAt(wx, wy, seed) : null;
        if (reg && Math.hypot(wx - reg.cx, wy - reg.cy) < 480) continue; // Keep bespoke set-piece interior clean
        const tInfo = TERRAIN.getTerrainInfo(wx, wy, seed, g.stageIdx);
        if (tInfo.onRoad || tInfo.inRiver || tInfo.onBridge) continue;
        const type = st.env[(h1 >>> 8) % st.env.length];
        const scale = 10 + ((h2 >>> 12) % 5);
        const rot = ((h1 >>> 16) % 628) / 100;
        tryPushProp(`wild_${gx}_${gy}`, wx, wy, type, scale, rot);

        if (st.hazard && ((Math.abs(hBase >>> 5) % 3) === 0)) {
          const hh1 = Math.imul(hBase ^ 0x27d4eb2d, 2246822519) >>> 0;
          const hx = gx * ENV_CHUNK_SIZE + ((hh1 % 1000) / 1000) * (ENV_CHUNK_SIZE - 140) + 70;
          const hy = gy * ENV_CHUNK_SIZE + (((hh1 >>> 10) % 1000) / 1000) * (ENV_CHUNK_SIZE - 140) + 70;
          const hzInfo = TERRAIN.getTerrainInfo(hx, hy, seed, g.stageIdx);
          if (Math.hypot(hx, hy) > 220 && !hzInfo.onRoad && TERRAIN.getNearestRiverInfo(hx, hy, seed).dist > 120) {
            const hr = 64 + ((hh1 >>> 20) % 28);
            hazards.push({ id: `hz_${gx}_${gy}`, x: hx, y: hy, r: hr, kind: st.hazard });
          }
        }
      }
    }
    g.envObjs = objs;
    g.fieldHazards = hazards;
  }

  // Infinite open-world landmarks / POIs (Supply, Magnet Relay, Armory, Dimensional Shrine, Bridges)
  function streamOpenWorldPois(g) {
    if (!TERRAIN.getOpenWorldPoisInRange) return;
    const dx = g.x - g.lastPoiX;
    const dy = g.y - g.lastPoiY;
    if (dx * dx + dy * dy < 360 * 360 && g.pois.length > 0) return;
    g.lastPoiX = g.x;
    g.lastPoiY = g.y;
    g.pois = TERRAIN.getOpenWorldPoisInRange(g.x, g.y, 2600, g.terrain.seed);
  }

  function spawnRaidBoss(g, phase = 1) {
    const hp = Math.round(150000 * Math.pow(1.72, phase - 1));
    const dmg = Math.round(66 * Math.pow(1.25, phase - 1));
    const bossModels = ['boss_overlord', 'boss_monolith', 'boss_colossus', 'boss_leviathan'];
    const raidPatterns = ['cosmic_apocalypse', 'singularity_storm', 'laser_cross_nova', 'chrono_prison'];
    g.enemies.push({
      x: g.x, y: g.y - 380, r: 74, scale: 26.5 + Math.min(4.5, (phase - 1) * 1.1),
      hp, maxHp: hp,
      spd: 98 + phase * 4.5,
      dmg,
      xp: 0,
      boss: true, isRaidBoss: true, raidPhase: phase, bossTier: 'final',
      bossName: `레이드 결전 보스 [PHASE ${phase}]: 아콘 아포칼립스 타이탄`,
      bossGimmickText: `페이즈 ${phase} · 체력 50% 이하 폭주 · 누적 피해량 레이드 랭킹 집계`,
      bossPattern: raidPatterns[(phase - 1) % raidPatterns.length],
      typeId: 'void_reaper',
      model: bossModels[(phase - 1) % bossModels.length],
      gimmick: 'boss',
      ang: Math.PI / 2, turAng: Math.PI / 2,
      fireCd: 1.05, gimmickCd: 2.3, spiralPhase: 0,
      shootCd: 1.2,
      phaseCd: 3.6,
      flash: 0
    });
    if (window.SGR_BGM && window.SGR_BGM.playBossStinger) window.SGR_BGM.playBossStinger('final');
  }

  function startRun(openTest = false, endlessMode = false, raidPreset = null) {
    try { if (typeof window.__SGR_FORCE_LAYOUT_SYNC === 'function') window.__SGR_FORCE_LAYOUT_SYNC(); } catch (_) {}
    try { const cm = document.getElementById('sgrComicModal'); if (cm) cm.remove(); } catch (_) {}
    try { if (typeof window.__SGR_DISPOSE_HANGAR_PREVIEWS === 'function') window.__SGR_DISPOSE_HANGAR_PREVIEWS(); } catch (_) {}
    try { if (window.SGR3D_HQ && typeof window.SGR3D_HQ.disposeHangarPreviews === 'function') window.SGR3D_HQ.disposeHangarPreviews(); } catch (_) {}
    try { if (typeof ensureGlRendererReady === 'function') ensureGlRendererReady(); } catch (_) {}
    overlay.classList.remove('crash-result-mode');
    panel.classList.remove('crash-result-panel', 'victory');
    const isRaid = !!raidPreset;
    if (!isRaid && !endlessMode && !openTest && typeof isStageUnlocked === 'function' && !isStageUnlocked(SAVE.selStage)) {
      const maxUnlocked = getMaxUnlockedStageIdx();
      const blockedSt = (SAVE.selStage || 0) + 1;
      SAVE.selStage = maxUnlocked;
      persistSave();
      showToast(`STAGE ${maxUnlocked + 1} 클리어 후 STAGE ${blockedSt} 출격이 가능합니다.`, 2400);
      renderHangar();
      return;
    }
    if (!SAVE.speedBoostOwned && !(!IS_MOBILE_ENV && testModeActive)) {
      gameSpeed = 1.0;
    }
    window.__SGR_SPEED_STATE = { owned: !!(SAVE.speedBoostOwned || (!IS_MOBILE_ENV && testModeActive)), speed: gameSpeed };
    if (typeof window.__SGR_SYNC_SPEED_BTN === 'function') {
      window.__SGR_SYNC_SPEED_BTN(window.__SGR_SPEED_STATE.owned, gameSpeed);
    }
    const ch = CHASSIS.find(c => c.id === SAVE.selChassis) || CHASSIS[0];
    const st = (endlessMode || isRaid) ? STAGES[19] : (STAGES[SAVE.selStage] || STAGES[0]);
    const diff = isRaid ? DIFFS[1] : (endlessMode ? DIFFS[2] : (DIFFS[SAVE.selDiff] || DIFFS[0]));
    const meta = computeMetaBonuses();
    const eqW = SAVE.equipped && SAVE.equipped.weapon;

    const initAtk = isRaid ? Object.assign({}, raidPreset.atkTraits || { [ch.startAtk]: 1 }) : { [ch.startAtk]: 1 };
    const initSup = isRaid ? Object.assign({}, raidPreset.supTraits || {}) : {};
    const initEvos = isRaid ? Object.assign({}, raidPreset.evos || {}) : {};
    const initTrans = isRaid ? Object.assign({}, raidPreset.transcends || {}) : {};
    Object.keys(initAtk).forEach(k => recordCodexDiscovery('trait', k));
    Object.keys(initSup).forEach(k => recordCodexDiscovery('trait', k));
    Object.keys(initTrans).forEach(k => { if (initTrans[k]) recordCodexDiscovery('transcend', k); });

    G = {
      ch,
      endless: !!endlessMode,
      raidMode: isRaid,
      raidTimeLimit: 180,
      raidTotalDamage: 0,
      raidPhase: 1,
      nextEndlessBossAt: 300,
      equippedWeaponVisual: eqW ? { attr: eqW.attr, grade: eqW.grade || 0, isSPlus: !!eqW.isSPlus } : null,
      bossIntro: null,
      crisisCd: 0,
      tDrop: 45,
      tDragonBreath: 2.2,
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
      level: isRaid ? MAX_INGAME_LEVEL : 1,
      xp: 0,
      xpNeed: isRaid ? calcIngameXpNeed(MAX_INGAME_LEVEL) : calcIngameXpNeed(1),
      scrap: meta.acc ? meta.acc.startScrap : 0,
      rerollsLeft: meta.acc ? meta.acc.rerolls : 0,
      revivesLeft: (meta.eqRevive || 0) + (ch.extraRevive || 0),
      sPlusWeaponAttr: meta.sPlusWeaponAttr || null,
      kills: 0,
      elapsed: 0,
      wave: 1,
      dashCharges: 0,
      maxDash: 0,
      dashCd: 0,
      dashActive: 0,
      invuln: 0.6,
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
      atkTraits: initAtk,
      supTraits: initSup,
      evos: initEvos,
      transcends: initTrans,
      promptedTranscends: {},
      shieldHp: 0,
      tShield: 0,
      dashDirX: 1,
      dashDirY: 0,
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
      lobProjectiles: [],
      fieldHazards: [],
      weatherParts: [],
      ejectAnim: null,
      lavaBurnCd: 0,
      lightningBolts: [],
      bladeArcs: [],
      dragonBreaths: [],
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
    if (meta.acc && meta.acc.startBarrierPct > 0) {
      G.shieldHp = Math.round(G.maxHp * meta.acc.startBarrierPct);
    }
    streamEnvChunks(G);
    streamOpenWorldPois(G);
    if (isRaid) spawnRaidBoss(G, 1);
    radarCacheState.valid = false;

    if (window.SGR_BGM) window.SGR_BGM.startStageBgm(st.id, isRaid);
    const bw = $('bossWarningBanner');
    if (bw) bw.style.display = 'none';
    if (glRenderer) { try { glRenderer.clear(); } catch (_) { glRenderer = null; } }
    overlay.classList.add('hidden');
    paused = false;
    if (openTest && !testModeActive) setTestModeActive(true, true);
    const jb = $('jumpBtn');
    if (jb) jb.style.display = (TEST_MODE || testModeActive) ? 'inline-block' : 'none';
    if (openTest) {
      toggleTestDrawer(true);
      showToast(`테스트장 출격: ${st.name} · 보석 무한 · 무적 활성화`, 3200);
    } else if (isRaid) {
      toggleTestDrawer(false);
      G.dashCharges = G.maxDash;
      showToast(`강습 레이드 개시 — LV.30 자율 편성 완료 · 180초간 최대 피해를 기록하세요`, 3400);
    } else {
      toggleTestDrawer(false);
      G.dashCharges = G.maxDash;
      showToast(`작전 개시: ${st.name} · ${st.biomeName || ''} [${diff.label}]`, 2800);
      if (meta.acc && meta.acc.startWeaponPick) {
        openLevelUpModal(G, true);
      }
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
    const tInfo = g._cachedPlayerTerrain || TERRAIN.getTerrainInfo(g.x, g.y, g.terrain.seed, g.stageIdx);
    const crit = Math.random() < g.build.critChance;
    const baseArmorM = e.gimmick === 'shield' ? 0.55 : (e.gimmick === 'laser_cross' ? 0.70 : 1.0);
    const aegisM = (e.shieldT && e.shieldT > 0) ? 0.60 : 1.0;
    const rawShieldM = baseArmorM * aegisM;
    const shieldMult = rawShieldM < 1.0 ? (rawShieldM + (1.0 - rawShieldM) * (g.build.corrodePen || 0)) : 1.0;
    const bossMult = e.boss ? (g.build.bossDmgMult || 1) : 1.0;
    const vulnMult = (e.slowT > 0 || e.vulnT > 0) ? (g.build.vulnMult || 1) : 1.0;
    if (opts && opts.isDebuff) {
      e.vulnT = Math.max(e.vulnT || 0, 3.0 * (g.build.debuffDurMult || 1));
    }
    const missingHpRatio = Math.max(0, Math.min(1, 1 - (g.hp / Math.max(1, g.maxHp))));
    const berserkMult = 1 + missingHpRatio * (g.build.berserkMax || 0);
    const isMelee = !!(opts && opts.isMelee);
    const isSummon = !!(opts && opts.isSummon);
    const meleeMult = isMelee ? (g.build.meleeDmgMult || 1) : 1.0;
    const summonMult = isSummon ? (g.build.summonDmgMult || 1) : 1.0;
    const evoMult = (opts && opts.isEvo) ? (g.build.evoDmgMult || 1) : 1.0;
    const armoryMult = (g.armoryBuffT && g.armoryBuffT > 0) ? 1.35 : 1.0;
    const critMult = crit ? (g.build.critMult || 1.65) : 1;
    const dmg = Math.max(1, Math.round(rawDmg * tInfo.dmgMult * armoryMult * shieldMult * bossMult * vulnMult * berserkMult * meleeMult * summonMult * evoMult * critMult));
    e.hp -= dmg;
    if (g.raidMode) g.raidTotalDamage = (g.raidTotalDamage || 0) + dmg;
    const execRatio = (g.meta && g.meta.acc && g.meta.acc.reaperExecPct) || 0;
    if (!e.boss && execRatio > 0 && e.hp > 0 && (e.hp / Math.max(1, e.maxHp)) <= execRatio) {
      e.hp = 0;
      g.fx.push({ t: 'txt', x: e.x, y: e.y - 20, txt: '처형!', col: '#f43f5e', life: 0.45, max: 0.45 });
    }
    e.flash = 0.11;
    if (g.build.omniVamp > 0 && g.hp < g.maxHp) {
      g.hp = Math.min(g.maxHp, g.hp + g.build.omniVamp);
    } else if (isMelee && g.build.meleeLifesteal > 0 && g.hp < g.maxHp) {
      g.hp = Math.min(g.maxHp, g.hp + g.build.meleeLifesteal);
    }
    if (knock > 0 && !e.boss) {
      const a = Math.atan2(e.y - srcY, e.x - srcX);
      const km = (e.gimmick === 'shield' ? 0.35 : 1.0) * (g.build.knockMult || 1);
      e.x += Math.cos(a) * knock * km;
      e.y += Math.sin(a) * knock * km;
    }
    const fxCap = IS_MOBILE_ENV ? 20 : 90;
    if (g.fx.length < fxCap && (crit || e.boss || !IS_MOBILE_ENV || ((g.elapsed - (e._lastTxtAt || 0)) >= 0.18))) {
      e._lastTxtAt = g.elapsed;
      g.fx.push({ t: 'txt', x: e.x + (Math.random() - 0.5) * 16, y: e.y - 12, txt: crit ? `${dmg}!` : `${dmg}`, col: crit ? '#fb923c' : color, life: 0.36, max: 0.36 });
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

  function explodeAoe(g, x, y, r, dmg, col = '#fb923c', isChain = false, isEvo = false) {
    const rad = r * g.build.aoeMult;
    const finalDmg = dmg * (g.build.aoeDmgMult || 1);
    g.fx.push({ t: 'ring', x, y, r: rad, col, life: 0.30, max: 0.30 });
    playSfx('boom');
    for (let i = g.enemies.length - 1; i >= 0; i--) {
      const e = g.enemies[i];
      if (Math.hypot(e.x - x, e.y - y) <= rad + e.r) {
        dealDamage(g, e, finalDmg, col, 10, x, y, isEvo ? { isEvo: true } : null);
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
    if (e && e.typeId) recordCodexDiscovery('enemy', e.typeId);
    if (e && e.isRaidBoss && g.raidMode && !g.over) {
      g.raidPhase = (g.raidPhase || 1) + 1;
      g.raidTotalDamage = (g.raidTotalDamage || 0) + Math.round(e.maxHp * 0.20);
      showToast(`레이드 페이즈 ${g.raidPhase - 1} 격파 보너스! PHASE ${g.raidPhase} 강림`, 2600);
      setTimeout(() => { if (G === g && !g.over) spawnRaidBoss(g, g.raidPhase); }, 450);
    }
    const bountyM = (e.boss || e.elite) ? (1 + ((g.meta && g.meta.acc && g.meta.acc.eliteBountyPct) || 0)) : 1.0;
    const scrapGain = Math.round((e.boss ? 45 : (e.elite ? 10 : 2)) * g.build.scrapMult * bountyM);
    g.scrap += scrapGain;
    // Void Chain / Kill Blast card explosion
    const blastP = ((g.meta && g.meta.acc && g.meta.acc.killBlastChance) || 0) + ((g.ch && g.ch.voidChainKill) ? 0.22 : 0);
    if (blastP > 0 && !e._noChain && Math.random() < blastP) {
      g.fx.push({ t: 'ring', x: e.x, y: e.y, r: 64, col: '#c084fc', life: 0.25, max: 0.25 });
      for (let ki = g.enemies.length - 1; ki >= 0; ki--) {
        const ke = g.enemies[ki];
        if (ke !== e && ke.hp > 0 && Math.hypot(ke.x - e.x, ke.y - e.y) <= 64 + ke.r) {
          ke._noChain = true;
          dealDamage(g, ke, g.build.atk * 0.95, '#c084fc', 8, e.x, e.y);
        }
      }
    }
    // Drop XP orbs (Coalesce excess orbs so 0 XP is lost with zero mobile mesh bloat!)
    const orbCap = IS_MOBILE_ENV ? 44 : 110;
    const orbCount = e.boss ? (IS_MOBILE_ENV ? 4 : 8) : (e.elite ? 2 : 1);
    const perXp = Math.max(1, Math.round((e.xp || 10) / orbCount));
    for (let i = 0; i < orbCount; i++) {
      if (g.orbs.length >= orbCap) {
        const mergeTarget = g.orbs[g.orbs.length - 1 - (i % Math.min(6, g.orbs.length))];
        if (mergeTarget) {
          mergeTarget.xp += perXp;
          if (mergeTarget.xp >= 20) mergeTarget.big = true;
          continue;
        }
      }
      g.orbs.push({
        x: e.x + (Math.random() - 0.5) * 32,
        y: e.y + (Math.random() - 0.5) * 32,
        xp: perXp,
        big: e.boss || e.elite
      });
    }
    if (e.boss || e.elite || g.fx.length < (IS_MOBILE_ENV ? 24 : 90)) {
      g.fx.push({ t: 'ring', x: e.x, y: e.y, r: e.boss ? 115 : 42, col: e.boss ? '#f43f5e' : '#fb923c', life: 0.32, max: 0.32 });
    }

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
      if (window.SGR_BGM) {
        const otherBoss = g.enemies.some(o => o !== e && o.boss && o.hp > 0);
        window.SGR_BGM.setBossActive(otherBoss);
      }
      if (e.bossTier === 'final' && !g.endless) {
        finishRun(true);
        return;
      }
      if (g.meta && g.meta.acc && g.meta.acc.bossKillHeal > 0) {
        const bHeal = Math.round(g.maxHp * g.meta.acc.bossKillHeal);
        g.hp = Math.min(g.maxHp, g.hp + bHeal);
        g.scrap += 35;
        g.fx.push({ t: 'txt', x: g.x, y: g.y - 34, txt: `🃏공수수리 +${bHeal}`, col: '#4ade80', life: 0.9, max: 0.9 });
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
    const rawAimAng = target ? Math.atan2(target.y - g.y, target.x - g.x) : g.ang;
    // Barrel Plasma Sword ('blade') has TOP PRIORITY over turret rotation while swinging!
    if (g.bladeSwingT > 0) {
      g.turAng = g.bladeAng;
    } else if (target) {
      g.turAng = rawAimAng;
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

    // 3. blade (포신 플라즈마검 / EVO: 엑스칼리버 검기) — Top-Priority Physical Cannon Barrel Cleave!
    if (g.atkTraits.blade) {
      const lv = g.atkTraits.blade;
      const evo = !!g.evos.blade;
      if (tick('blade', evo ? 0.64 : Math.max(0.70, 1.15 - lv * 0.08))) {
        const cleaveCenter = rawAimAng;
        g.bladeSwingMax = 0.34;
        g.bladeSwingT = 0.34;
        g.bladeSwingDir *= -1;
        g.bladeSwingBase = cleaveCenter;
        g.bladeAng = cleaveCenter - g.bladeSwingDir * 1.45;
        g.turAng = g.bladeAng;
        const reach = (evo ? 182 : 118 + lv * 15) * aoeM;
        const arcHalf = evo ? 1.58 : 1.15;
        g.bladeArcs.push({ x: g.x, y: g.y, ang: cleaveCenter, r: reach, arc: arcHalf, evo, life: 0.30, max: 0.30 });
        let hits = 0;
        for (let i = g.enemies.length - 1; i >= 0; i--) {
          const e = g.enemies[i];
          const d = Math.hypot(e.x - g.x, e.y - g.y);
          if (d <= reach + e.r) {
            let da = Math.atan2(e.y - g.y, e.x - g.x) - g.bladeSwingBase;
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
            const wa = g.bladeSwingBase + (w - (waves - 1) / 2) * 0.26;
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

    // 4. drone / valkyrie_armada / hover_sentinel (자율 드론 & 발키리 모함단 & 호버 센티넬)
    if (g.allies.length && (g.atkTraits.drone || g.atkTraits.hover_sentinel || (g.transcends && g.transcends.valkyrie_armada))) {
      const hasValk = !!(g.transcends && g.transcends.valkyrie_armada);
      const lv = hasValk ? 5 : (g.atkTraits.drone || 1);
      const evo = hasValk || !!g.evos.drone;
      const sentLv = g.atkTraits.hover_sentinel || 1;
      const sentEvo = !!g.evos.hover_sentinel;
      for (let i = 0; i < g.allies.length; i++) {
        const al = g.allies[i];
        const isSent = al.role === 'sentinel';
        al.ang += dt * (isSent ? 1.25 : (hasValk ? 2.85 : (evo ? 2.4 : 1.7)));
        const orbitR = isSent ? 108 : (hasValk ? 98 : (evo ? 86 : 68));
        al.x = g.x + Math.cos(al.ang + (i * Math.PI * 2) / g.allies.length) * orbitR;
        al.y = g.y + Math.sin(al.ang + (i * Math.PI * 2) / g.allies.length) * orbitR;
        al.fireCd -= dt;
        if (al.fireCd <= 0) {
          if (isSent) {
            al.fireCd = Math.max(0.22, (sentEvo ? 0.36 : 0.72 - sentLv * 0.06) * cdM);
            const t = findNearestEnemy(g, al.x, al.y, 680);
            if (t) {
              const a = Math.atan2(t.y - al.y, t.x - al.x);
              const spd = 760 * spdM;
              g.bullets.push({
                kind: 'drill', x: al.x, y: al.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
                r: sentEvo ? 8 : 6, dmg: atk * (sentEvo ? 1.95 : 0.92 + sentLv * 0.18),
                aoe: sentEvo ? 36 : 0, pierce: (sentEvo ? 4 : 2) + pierceB, life: 1.2, boosted: sentEvo, isSummon: true
              });
            }
          } else {
            al.fireCd = Math.max(0.14, (hasValk ? 0.19 : (evo ? 0.24 : 0.56 - lv * 0.05)) * cdM);
            const t = findNearestEnemy(g, al.x, al.y, 580);
            if (t) {
              const a = Math.atan2(t.y - al.y, t.x - al.x);
              const spd = (hasValk ? 620 : 560) * spdM;
              g.bullets.push({
                kind: evo ? 'missile' : 'ally', x: al.x, y: al.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
                r: hasValk ? 11 : (evo ? 9 : 5), dmg: atk * (hasValk ? 2.15 : (evo ? 1.45 : 0.65 + lv * 0.14)),
                aoe: hasValk ? 68 : (evo ? 52 : 0), pierce: pierceB, life: 1.45, boosted: evo, homing: evo, isSummon: true
              });
            }
            if (evo && g.hp < g.maxHp) g.hp = Math.min(g.maxHp, g.hp + (hasValk ? 1.1 : 0.6));
          }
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
        playSfx('napalm_lob');
        // Muzzle launch flash burst at turret launcher
        g.fx.push({ t: 'ring', x: g.x + Math.cos(g.turAng) * 18, y: g.y + Math.sin(g.turAng) * 18, r: evo ? 42 : 30, col: evo ? '#38bdf8' : '#fb923c', life: 0.24, max: 0.24 });
        for (let i = 0; i < cnt; i++) {
          const a = (i / cnt) * Math.PI * 2 + g.elapsed * 0.85;
          const dist = evo ? (130 + (i % 2) * 42) : (105 + Math.random() * 95);
          const sx = g.x + Math.cos(a) * 16;
          const sy = g.y + Math.sin(a) * 16;
          const tx = g.x + Math.cos(a) * dist;
          const ty = g.y + Math.sin(a) * dist;
          g.lobProjectiles.push({
            sx, sy, tx, ty, x: sx, y: sy, arcZ: 0, ang: a,
            t: 0, dur: 0.44 + (i % 3) * 0.05, arcH: 88 + (dist * 0.18),
            r: (evo ? 86 : 54 + lv * 6) * aoeM,
            dmg: atk * (evo ? 1.18 : 0.48 + lv * 0.12),
            zoneLife: (evo ? 4.5 : 3.3) * durM,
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
            aoe: evo ? 42 : 0, pierce: (evo ? 2 : 1) + pierceB, life: 1.5 * durM, boosted: evo, isSummon: true
          });
        }
      }
    }

    // 15. chain_flail (강철 철퇴 사슬 / EVO: 지옥불 유성추)
    if (g.atkTraits.chain_flail) {
      const lv = g.atkTraits.chain_flail;
      const evo = !!g.evos.chain_flail;
      const cnt = evo ? 3 : (lv >= 4 ? 2 : 1);
      const flailR = (evo ? 156 : 114 + lv * 8) * aoeM;
      const ang = -g.elapsed * (evo ? 3.8 : 2.7 * spdM);
      g._flailState = { active: true, count: cnt, r: flailR, evo, ang };
      for (let k = 0; k < cnt; k++) {
        const fa = ang + (k * Math.PI * 2) / cnt;
        const fx = g.x + Math.cos(fa) * flailR;
        const fy = g.y + Math.sin(fa) * flailR;
        for (let i = g.enemies.length - 1; i >= 0; i--) {
          const e = g.enemies[i];
          if ((e._flailCd || 0) <= 0 && Math.hypot(e.x - fx, e.y - fy) <= (evo ? 30 : 23) + e.r) {
            e._flailCd = evo ? 0.22 : 0.36;
            dealDamage(g, e, atk * (evo ? 2.25 : 1.15 + lv * 0.24), '#fb923c', evo ? 34 : 24, g.x, g.y, { isMelee: true });
            if (evo) explodeAoe(g, fx, fy, 46, atk * 0.75, '#f97316', true);
          }
        }
      }
    } else {
      g._flailState = null;
    }

    // 16. seismic_hammer (진동 파쇄 해머 / EVO: 대지분쇄 타이탄 해머)
    if (g.atkTraits.seismic_hammer) {
      const lv = g.atkTraits.seismic_hammer;
      const evo = !!g.evos.seismic_hammer;
      if (tick('seismic_hammer', evo ? 1.05 : Math.max(1.15, 2.05 - lv * 0.15))) {
        const dirs = evo ? [g.ang, g.ang + Math.PI] : [g.ang];
        for (const da of dirs) {
          const sx = g.x + Math.cos(da) * 62;
          const sy = g.y + Math.sin(da) * 62;
          const rad = (evo ? 128 : 84 + lv * 9) * aoeM;
          g.fx.push({ t: 'ring', x: sx, y: sy, r: rad, col: evo ? '#f43f5e' : '#f59e0b', life: 0.32, max: 0.32 });
          playSfx('boom');
          for (let i = g.enemies.length - 1; i >= 0; i--) {
            const e = g.enemies[i];
            if (Math.hypot(e.x - sx, e.y - sy) <= rad + e.r) {
              e.slowT = Math.max(e.slowT || 0, 1.1);
              dealDamage(g, e, atk * (evo ? 2.95 : 1.55 + lv * 0.30), '#fbbf24', 28, sx, sy, { isMelee: true });
            }
          }
        }
      }
    }

    // 17. cluster_mortar (다연장 박격포 / EVO: 카펫 밤버 포격망)
    if (g.atkTraits.cluster_mortar) {
      const lv = g.atkTraits.cluster_mortar;
      const evo = !!g.evos.cluster_mortar;
      if (tick('cluster_mortar', evo ? 1.15 : Math.max(1.3, 2.4 - lv * 0.18))) {
        const shells = evo ? 5 : Math.min(4, 1 + Math.floor((lv + 1) / 2));
        for (let s = 0; s < shells; s++) {
          const e = g.enemies.length ? g.enemies[Math.floor(Math.random() * g.enemies.length)] : null;
          const tx = e ? e.x + (Math.random() - 0.5) * 45 : g.x + Math.cos(g.turAng + s) * 180;
          const ty = e ? e.y + (Math.random() - 0.5) * 45 : g.y + Math.sin(g.turAng + s) * 180;
          explodeAoe(g, tx, ty, evo ? 86 : 62 + lv * 5, atk * (evo ? 2.10 : 1.18 + lv * 0.22), evo ? '#f43f5e' : '#fb923c');
          if (evo || lv >= 3) {
            for (let k = 0; k < (evo ? 3 : 2); k++) {
              const ka = (k / 3) * Math.PI * 2 + s;
              explodeAoe(g, tx + Math.cos(ka) * 44, ty + Math.sin(ka) * 44, 38, atk * 0.62, '#fbbf24', true);
            }
          }
        }
      }
    }

    // 18. flak_burst (대공 확산 산탄포 / EVO: 스카이 브레이커 탄막)
    if (g.atkTraits.flak_burst) {
      const lv = g.atkTraits.flak_burst;
      const evo = !!g.evos.flak_burst;
      if (tick('flak_burst', evo ? 0.68 : Math.max(0.82, 1.55 - lv * 0.12))) {
        const pellets = (evo ? 9 : 4 + lv);
        const spd = (evo ? 610 : 520) * spdM;
        for (let i = 0; i < pellets; i++) {
          const a = g.turAng + (i - (pellets - 1) / 2) * (evo ? 0.11 : 0.13);
          g.bullets.push({
            kind: 'shell', x: g.x, y: g.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            r: evo ? 8 : 6, dmg: atk * (evo ? 1.25 : 0.68 + lv * 0.14),
            aoe: evo ? 46 : 28, pierce: pierceB, life: 0.72, boosted: evo
          });
        }
      }
    }

    // 19. cryo_thrower (극저온 냉각 방사기 / EVO: 절대영도 블리자드)
    if (g.atkTraits.cryo_thrower) {
      const lv = g.atkTraits.cryo_thrower;
      const evo = !!g.evos.cryo_thrower;
      if (tick('cryo_thrower', evo ? 0.22 : Math.max(0.28, 0.52 - lv * 0.04))) {
        const jets = evo ? 6 : Math.min(4, 1 + Math.floor((lv + 1) / 2));
        for (let i = 0; i < jets; i++) {
          const a = evo ? (g.elapsed * 2.6 + (i * Math.PI * 2) / jets) : (g.turAng + (i - (jets - 1) / 2) * 0.18);
          const spd = 390 * spdM;
          g.bullets.push({
            kind: 'wave', x: g.x, y: g.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            r: evo ? 15 : 11, dmg: atk * (evo ? 0.96 : 0.48 + lv * 0.11),
            aoe: 0, pierce: (evo ? 4 : 2) + pierceB, life: 0.78 * durM, boosted: evo, chill: evo ? 2.2 : 1.4
          });
        }
      }
    }

    // 20. acid_sprayer (강산 부식 분사기 / EVO: 맹독 멜트다운 지대)
    if (g.atkTraits.acid_sprayer) {
      const lv = g.atkTraits.acid_sprayer;
      const evo = !!g.evos.acid_sprayer;
      if (tick('acid_sprayer', evo ? 0.52 : Math.max(0.66, 1.25 - lv * 0.10))) {
        const globs = evo ? 4 : Math.min(3, 1 + Math.floor(lv / 2));
        for (let i = 0; i < globs; i++) {
          const a = g.turAng + (i - (globs - 1) / 2) * 0.22;
          const spd = 460 * spdM;
          g.bullets.push({
            kind: 'shell', x: g.x, y: g.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            r: evo ? 10 : 7, dmg: atk * (evo ? 1.55 : 0.82 + lv * 0.16),
            aoe: evo ? 66 : 40, pierce: pierceB, life: 1.2, boosted: evo, corrode: true
          });
        }
      }
    }

    // 21. twin_autocannon (쌍열 기관포 / EVO: 헤비 레일 오토캐논)
    if (g.atkTraits.twin_autocannon) {
      const lv = g.atkTraits.twin_autocannon;
      const evo = !!g.evos.twin_autocannon;
      if (tick('twin_autocannon', evo ? 0.24 : Math.max(0.32, 0.62 - lv * 0.05))) {
        const perp = g.turAng + Math.PI / 2;
        const spd = (evo ? 820 : 680) * spdM;
        for (const off of [-10, 10]) {
          g.bullets.push({
            kind: 'drill', x: g.x + Math.cos(perp) * off, y: g.y + Math.sin(perp) * off,
            vx: Math.cos(g.turAng) * spd, vy: Math.sin(g.turAng) * spd,
            r: evo ? 7 : 5, dmg: atk * (evo ? 1.68 : 0.86 + lv * 0.18),
            aoe: 0, pierce: (evo ? 3 : 1) + pierceB, life: 1.35, boosted: evo
          });
        }
      }
    }

    // 22. ricochet_disc (도탄 회전 원반 / EVO: 무한 바운스 소우디스크)
    if (g.atkTraits.ricochet_disc) {
      const lv = g.atkTraits.ricochet_disc;
      const evo = !!g.evos.ricochet_disc;
      if (tick('ricochet_disc', evo ? 0.72 : Math.max(0.88, 1.65 - lv * 0.13))) {
        const cnt = evo ? 3 : (lv >= 4 ? 2 : 1);
        const spd = (evo ? 580 : 490) * spdM;
        for (let i = 0; i < cnt; i++) {
          const a = g.turAng + (i - (cnt - 1) / 2) * 0.28;
          g.bullets.push({
            kind: 'boomerang', x: g.x, y: g.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            r: evo ? 14 : 11, dmg: atk * (evo ? 1.75 : 0.95 + lv * 0.20),
            aoe: 0, pierce: 0, bounceLeft: (evo ? 7 : 2 + lv) + (g.build.bounceBonus || 0) + pierceB,
            life: 2.6 * durM, boosted: evo
          });
        }
      }
    }

    // 23. afterburner_trail (플라즈마 화염 궤적 / EVO: 혜성 니트로 트레일)
    if (g.atkTraits.afterburner_trail) {
      const lv = g.atkTraits.afterburner_trail;
      const evo = !!g.evos.afterburner_trail;
      const moving = Math.hypot(g.vx || 0, g.vy || 0) > 18;
      if (tick('afterburner_trail', evo ? 0.28 : Math.max(0.36, 0.68 - lv * 0.05))) {
        if (moving || evo) {
          const bx = g.x - Math.cos(g.ang) * 24;
          const by = g.y - Math.sin(g.ang) * 24;
          g.molotovZones.push({
            x: bx, y: by, r: (evo ? 58 : 38 + lv * 4) * aoeM,
            dmg: atk * (evo ? 0.95 : 0.44 + lv * 0.10),
            life: (evo ? 2.3 : 1.6) * durM, maxLife: 2.3 * durM, tickCd: 0.08, evo
          });
        }
      }
    }

    // 24. arc_whip (전격 플라즈마 채찍 / EVO: 썬더 래쉬 템페스트)
    if (g.atkTraits.arc_whip) {
      const lv = g.atkTraits.arc_whip;
      const evo = !!g.evos.arc_whip;
      if (tick('arc_whip', evo ? 0.66 : Math.max(0.78, 1.45 - lv * 0.11))) {
        const reach = (evo ? 196 : 134 + lv * 12) * aoeM;
        const sides = evo ? [g.ang + 1.2, g.ang - 1.2] : [rawAimAng];
        for (const sa of sides) {
          g.bladeArcs.push({ x: g.x, y: g.y, ang: sa, r: reach, arc: evo ? 1.35 : 0.95, evo, life: 0.24, max: 0.24 });
          for (let i = g.enemies.length - 1; i >= 0; i--) {
            const e = g.enemies[i];
            if (Math.hypot(e.x - g.x, e.y - g.y) <= reach + e.r) {
              let da = Math.atan2(e.y - g.y, e.x - g.x) - sa;
              while (da > Math.PI) da -= Math.PI * 2;
              while (da < -Math.PI) da += Math.PI * 2;
              if (Math.abs(da) <= (evo ? 1.35 : 0.95)) {
                e.slowT = Math.max(e.slowT || 0, 0.9);
                dealDamage(g, e, atk * (evo ? 2.05 : 1.08 + lv * 0.22), '#c084fc', 16, g.x, g.y, { isMelee: true, isDebuff: true });
              }
            }
          }
        }
      }
    }

    // 25. mine_layer (자율 지뢰 투사기 / EVO: 스파이더 추적 지뢰망)
    if (g.atkTraits.mine_layer) {
      const lv = g.atkTraits.mine_layer;
      const evo = !!g.evos.mine_layer;
      if (tick('mine_layer', evo ? 0.95 : Math.max(1.15, 2.2 - lv * 0.18))) {
        const cnt = evo ? 3 : (lv >= 3 ? 2 : 1);
        const sm = g.build.summonDmgMult || 1;
        for (let k = 0; k < cnt; k++) {
          const ma = Math.random() * Math.PI * 2;
          const dist = 42 + Math.random() * 68;
          if (g.mines.length < 32) {
            g.mines.push({
              x: g.x + Math.cos(ma) * dist, y: g.y + Math.sin(ma) * dist,
              r: (evo ? 86 : 58 + lv * 5), dmg: atk * (evo ? 2.55 : 1.35 + lv * 0.25) * sm,
              life: 9.0 * durM, spider: evo
            });
          }
        }
      }
    }

    // 26. emp_nova (EMP 충격 노바 / EVO: 슈퍼노바 블랙아웃)
    if (g.atkTraits.emp_nova) {
      const lv = g.atkTraits.emp_nova;
      const evo = !!g.evos.emp_nova;
      if (tick('emp_nova', evo ? 1.75 : Math.max(2.1, 3.6 - lv * 0.26))) {
        const rad = (evo ? 235 : 148 + lv * 14) * aoeM;
        g.fx.push({ t: 'ring', x: g.x, y: g.y, r: rad, col: '#38bdf8', life: 0.36, max: 0.36 });
        for (let bi = g.eBullets.length - 1; bi >= 0; bi--) {
          if (Math.hypot(g.eBullets[bi].x - g.x, g.eBullets[bi].y - g.y) <= rad) g.eBullets.splice(bi, 1);
        }
        for (let i = g.enemies.length - 1; i >= 0; i--) {
          const e = g.enemies[i];
          if (Math.hypot(e.x - g.x, e.y - g.y) <= rad + e.r) {
            e.slowT = Math.max(e.slowT || 0, evo ? 2.4 : 1.4);
            dealDamage(g, e, atk * (evo ? 2.15 : 1.02 + lv * 0.22), '#38bdf8', 18, g.x, g.y, { isDebuff: true });
          }
        }
      }
    }

    // 27. nano_swarm (나노 리페어 스웜 / EVO: 불멸의 이지스 스웜)
    if (g.atkTraits.nano_swarm) {
      const lv = g.atkTraits.nano_swarm;
      const evo = !!g.evos.nano_swarm;
      if (tick('nano_swarm', evo ? 0.55 : Math.max(0.70, 1.35 - lv * 0.10))) {
        const rad = (evo ? 195 : 135 + lv * 10) * aoeM;
        let drained = 0;
        for (let i = g.enemies.length - 1; i >= 0; i--) {
          const e = g.enemies[i];
          if (Math.hypot(e.x - g.x, e.y - g.y) <= rad + e.r) {
            dealDamage(g, e, atk * (evo ? 0.98 : 0.45 + lv * 0.11), '#34d399', 0, g.x, g.y, { isDebuff: true });
            drained++;
            if (drained >= (evo ? 8 : 4 + lv)) break;
          }
        }
        if (drained > 0 && g.hp < g.maxHp) {
          g.hp = Math.min(g.maxHp, g.hp + Math.min(evo ? 14 : 6, drained * (evo ? 2.0 : 1.0)));
        }
      }
    }

    // =========================================================================
    // ★ DUAL-EVO TRANSCENDENT WEAPONS (Each occupies 2 Attack Trait Slots!)
    // =========================================================================
    if (g.transcends) {
      // T1. astral_bladestorm (엑스칼리버 검기 EVO + 무한 수호자 톱날 EVO -> 아스트랄 성검 폭풍 [2칸])
      if (g.transcends.astral_bladestorm) {
        const sawCount = 6;
        const sawR = 148 * aoeM;
        g._sawState = { active: true, count: sawCount, r: sawR, evo: true, astral: true, ang: g.elapsed * 5.6 };
        for (let s = 0; s < sawCount; s++) {
          const sa = g._sawState.ang + (s * Math.PI * 2) / sawCount;
          const sx = g.x + Math.cos(sa) * sawR;
          const sy = g.y + Math.sin(sa) * sawR;
          const innerA = -g._sawState.ang * 1.35 + (s * Math.PI * 2) / sawCount;
          const ix = g.x + Math.cos(innerA) * (sawR * 0.62);
          const iy = g.y + Math.sin(innerA) * (sawR * 0.62);
          for (let i = g.enemies.length - 1; i >= 0; i--) {
            const e = g.enemies[i];
            if ((e._sawCd || 0) <= 0 && (Math.hypot(e.x - sx, e.y - sy) <= 26 + e.r || Math.hypot(e.x - ix, e.y - iy) <= 22 + e.r)) {
              e._sawCd = 0.14;
              dealDamage(g, e, atk * 2.15, '#fde047', 24, sx, sy, { isMelee: true, isEvo: true });
            }
          }
        }
        if (tick('astral_bladestorm', 0.52)) {
          const cleaveCenter = rawAimAng;
          g.bladeSwingMax = 0.30;
          g.bladeSwingT = 0.30;
          g.bladeSwingDir *= -1;
          g.bladeSwingBase = cleaveCenter;
          g.bladeAng = cleaveCenter - g.bladeSwingDir * 1.55;
          g.turAng = g.bladeAng;
          const reach = 216 * aoeM;
          g.bladeArcs.push({ x: g.x, y: g.y, ang: cleaveCenter, r: reach, arc: 1.75, evo: true, life: 0.28, max: 0.28 });
          let hits = 0;
          for (let i = g.enemies.length - 1; i >= 0; i--) {
            const e = g.enemies[i];
            if (Math.hypot(e.x - g.x, e.y - g.y) <= reach + e.r) {
              dealDamage(g, e, atk * 3.85, '#fde047', 28, g.x, g.y, { isMelee: true, isEvo: true });
              hits++;
            }
          }
          if (hits > 0) g.hp = Math.min(g.maxHp, g.hp + Math.min(26, hits * 4));
          const spd = 620 * spdM;
          for (let w = 0; w < 5; w++) {
            const wa = cleaveCenter + (w - 2) * 0.22;
            g.bullets.push({
              kind: 'wave', x: g.x, y: g.y, vx: Math.cos(wa) * spd, vy: Math.sin(wa) * spd,
              r: 24, dmg: atk * 2.75, aoe: 54, pierce: 8 + pierceB, life: 1.15 * durM, boosted: true
            });
          }
        }
      }

      // T2. armageddon_siege (시즈 저거너트포 EVO + 연료통 지옥불 EVO -> 아마겟돈 열핵 공성포 [2칸])
      if (g.transcends.armageddon_siege) {
        if (tick('armageddon_siege', 0.86)) {
          const spd = 560 * spdM;
          for (let i = 0; i < 4; i++) {
            const a = g.turAng + (i - 1.5) * 0.16;
            g.bullets.push({
              kind: 'shell', x: g.x, y: g.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
              r: 14, dmg: atk * 3.65, aoe: 132, pierce: 1 + pierceB, life: 1.7, boosted: true, cluster: true, spawnNapalm: true
            });
          }
        }
      }

      // T3. zeus_judgement (슈퍼셀 썬더스톰 EVO + 아르콘 소멸 광선 EVO -> 천벌의 제우스 궤도포 [2칸])
      if (g.transcends.zeus_judgement) {
        if (tick('zeus_judgement', 0.72)) {
          const pool = g.enemies.slice(0, 12);
          for (let k = 0; k < Math.min(6, Math.max(2, pool.length)); k++) {
            const e = pool.length ? pool[(k * 2) % pool.length] : null;
            const lx = e ? e.x : g.x + (Math.random() - 0.5) * 320;
            const ly = e ? e.y : g.y + (Math.random() - 0.5) * 320;
            g.lightningBolts.push({ x: lx, y: ly, evo: true, life: 0.24, max: 0.24 });
            g.fx.push({ t: 'beam', x: lx, y: ly, r: 72 * aoeM, col: '#e879f9', life: 0.30, max: 0.30 });
            explodeAoe(g, lx, ly, 78, atk * 2.95, '#e879f9');
          }
        }
      }

      // T4. valkyrie_armada missile barrage (drones handled in syncAllies/allies loop)
      if (g.transcends.valkyrie_armada) {
        if (tick('valkyrie_armada', 0.78)) {
          const spd = 540 * spdM;
          for (let i = 0; i < 8; i++) {
            const a = g.turAng + (i * Math.PI * 2) / 8;
            g.bullets.push({
              kind: 'missile', x: g.x, y: g.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
              r: 11, dmg: atk * 2.55, aoe: 78, pierce: pierceB, life: 2.0, boosted: true, homing: true, isSummon: true
            });
          }
        }
      }

      // T5. hyper_railstorm (쿼드 벌컨 폭풍 EVO + 휘파람 화살 EVO -> 하이퍼 레일 벌컨 [2칸])
      if (g.transcends.hyper_railstorm) {
        if (tick('hyper_railstorm', 0.085)) {
          const spd = 820 * spdM;
          for (let i = 0; i < 5; i++) {
            const a = g.turAng + (i - 2) * 0.07;
            g.bullets.push({
              kind: i === 2 ? 'drill' : 'mg', x: g.x, y: g.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
              r: i === 2 ? 8 : 5, dmg: atk * (i === 2 ? 1.95 : 1.15),
              aoe: 0, pierce: (i === 2 ? 6 : 3) + pierceB, life: 1.35, boosted: true, homing: i === 2
            });
          }
        }
      }

      // T6. tempest_chakram (자기장 다트 폭풍 EVO + 하이퍼 소닉 버스트 EVO -> 시공 폭풍 차크람 [2칸])
      if (g.transcends.tempest_chakram) {
        if (tick('tempest_chakram', 0.68)) {
          const spd = 560 * spdM;
          for (let i = 0; i < 6; i++) {
            const a = g.turAng + (i * Math.PI * 2) / 6;
            g.bullets.push({
              kind: i % 2 === 0 ? 'boomerang' : 'wave', x: g.x, y: g.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
              r: 20, dmg: atk * 2.65, aoe: i % 2 === 1 ? 56 : 0, pierce: 99,
              life: 2.1 * durM, boosted: true, ret: i % 2 === 0, age: 0
            });
          }
        }
      }

      // T7. aegis_sanctuary (압력 중력 역장 EVO + 이지스 화력 거점 EVO -> 이지스 절대 성역 [2칸])
      if (g.transcends.aegis_sanctuary) {
        const ffR = 225 * aoeM;
        g._ffRadius = Math.max(g._ffRadius || 0, ffR);
        if (tick('aegis_sanctuary', 0.28)) {
          for (let i = g.enemies.length - 1; i >= 0; i--) {
            const e = g.enemies[i];
            if (Math.hypot(e.x - g.x, e.y - g.y) <= ffR + e.r) {
              e.slowT = 1.6;
              dealDamage(g, e, atk * 1.48, '#c084fc', 10, g.x, g.y, { isDebuff: true, isEvo: true });
            }
          }
          const sm = g.build.summonDmgMult || 1;
          const spd = 600 * spdM;
          for (let k = 0; k < 4; k++) {
            const a = g.elapsed * 2.4 + (k * Math.PI) / 2;
            g.bullets.push({
              kind: 'ally', x: g.x + Math.cos(a) * 20, y: g.y + Math.sin(a) * 20,
              vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
              r: 8, dmg: atk * 1.85 * sm, aoe: 48, pierce: 3 + pierceB, life: 1.4 * durM, boosted: true, isSummon: true
            });
          }
        }
      }
    }
  }

  // ===========================================================================
  // 7. Enemy Spawning & Continuous Time-Based Difficulty Scaling
  // ===========================================================================
  function getTimeDifficulty(elapsed) {
    const mins = Math.max(0, (elapsed || 0) / 60);
    const waveIdx = Math.floor((elapsed || 0) / WAVE_DUR);
    const hpM = (1 + mins * 0.54 + Math.pow(mins, 1.78) * 0.145) * (1 + waveIdx * 0.085);
    const dmgM = 1 + mins * 0.24 + Math.pow(mins, 1.36) * 0.055;
    const spdM = 1 + Math.min(0.88, mins * 0.046);
    const cdScale = Math.max(0.50, 1 - mins * 0.025);
    const enemyCap = IS_MOBILE_ENV ? 84 : 230;
    const maxEnemies = Math.min(enemyCap, Math.round((IS_MOBILE_ENV ? 44 : 64) + mins * (IS_MOBILE_ENV ? 7.5 : 14.0)));
    const spawnInterval = Math.max(IS_MOBILE_ENV ? 0.14 : 0.09, (1.02 - mins * 0.052) * (IS_MOBILE_ENV ? 0.54 : 0.45));
    const pack = mins >= 14 ? (IS_MOBILE_ENV ? 3 : 5) : (mins >= 9 ? (IS_MOBILE_ENV ? 3 : 4) : (mins >= 5 ? (IS_MOBILE_ENV ? 2 : 3) : (mins >= 2 ? 2 : 1)));
    const eliteChance = mins < 1.2 ? 0 : Math.min(0.38, 0.05 + mins * 0.017);
    return { mins, waveIdx, hpM, dmgM, spdM, cdScale, maxEnemies, spawnInterval, pack, eliteChance };
  }

  function spawnEnemy(g, kind = 'normal', overrideType = null, overrideX = null, overrideY = null) {
    const td = getTimeDifficulty(g.elapsed);
    const timeHpM = td.hpM;
    const timeDmgM = td.dmgM;
    const timeSpdM = td.spdM;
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
      const hp = Math.round((isFinal ? 13500 : isElite ? 6800 : 3400) * baseMultHp);
      const bScale = isFinal ? 24.5 : (isElite ? 20.4 : 17.2);
      const bRad = isFinal ? 68 : (isElite ? 56 : 48);
      g.enemies.push({
        x: ex, y: ey, r: bRad, scale: bScale,
        hp, maxHp: hp,
        spd: (isFinal ? 98 : (isElite ? 92 : 88)) * timeSpdM,
        dmg: Math.round((isFinal ? 65 : (isElite ? 48 : 38)) * baseMultDmg),
        xp: isFinal ? 480 : (isElite ? 260 : 180),
        boss: true, bossTier: tierKey,
        bossName: bDef.name,
        bossGimmickText: bDef.gimmick,
        bossPattern: bDef.pattern,
        model: bDef.model,
        tint: bDef.tint,
        fireCd: 1.15, gimmickCd: 2.3, spiralPhase: 0,
        ang: 0, turAng: 0, flash: 0
      });
      // ★ Colossal Boss Appearance Dramatic FX + Short Boss Warning BGM Stinger!
      if (window.SGR_BGM) {
        window.SGR_BGM.playBossStinger(tierKey);
        window.SGR_BGM.setBossActive(true);
      }
      g.shakeT = Math.max(g.shakeT || 0, 0.72);
      g.fx.push({ t: 'beam', x: ex, y: ey, r: isFinal ? 185 : 140, col: '#f43f5e', life: 0.85, max: 0.85 });
      g.fx.push({ t: 'ring', x: ex, y: ey, r: isFinal ? 290 : 220, col: '#fde047', life: 0.75, max: 0.75 });
      g.bossIntro = { name: bDef.name, sub: bDef.gimmick, tier: tierKey, x: ex, y: ey, t: 0, dur: 2.8 };
      const bw = $('bossWarningBanner');
      if (bw) {
        if ($('bossWarnTitle')) $('bossWarnTitle').textContent = bDef.name;
        if ($('bossWarnSub')) $('bossWarnSub').textContent = bDef.gimmick;
        bw.style.display = 'block';
      }
      return;
    }

    const elite = kind === 'elite';
    const roster = (g.st && g.st.roster && g.st.roster.length) ? g.st.roster : ['scout_buggy', 'empire', 'mortar_crawler', 'shield_walker'];
    const typeId = (overrideType && ENEMY_TYPES[overrideType]) ? overrideType : roster[Math.floor(Math.random() * roster.length)];
    const def = ENEMY_TYPES[typeId] || ENEMY_TYPES.empire;
    recordCodexDiscovery('enemy', def.id);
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
      xp: elite ? 24 : (def.id === 'xeno_larva' ? 3 : 8),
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
    if (g.raidMode) {
      if (g.elapsed >= (g.raidTimeLimit || 180)) {
        finishRun(true, false);
      }
      return;
    }
    if (g.endless) {
      if (g.elapsed >= (g.nextEndlessBossAt || 180)) {
        const cycle = Math.floor(g.elapsed / 180);
        g.nextEndlessBossAt = (cycle + 1) * 180;
        const kind = cycle % 3 === 0 ? 'boss_final' : (cycle % 2 === 0 ? 'boss_elite' : 'boss_mid');
        spawnEnemy(g, kind);
      }
      return;
    }
    if (!g.bossFlags.m5 && g.elapsed >= 300) { g.bossFlags.m5 = true; spawnEnemy(g, 'boss_mid'); }
    if (!g.bossFlags.m10 && g.elapsed >= 600) { g.bossFlags.m10 = true; spawnEnemy(g, 'boss_elite'); }
    if (!g.bossFlags.m15 && g.elapsed >= 900) { g.bossFlags.m15 = true; spawnEnemy(g, 'boss_mid'); }
    if (!g.bossFlags.m20 && g.elapsed >= TOTAL_RUN_SEC) { g.bossFlags.m20 = true; spawnEnemy(g, 'boss_final'); }
  }

  // ===========================================================================
  // 8. Level-Up (12x12 Equal-Tier + 1:1 EVO) & Boss Multi-Roll Lucky Chest
  // ===========================================================================
  function getUsedAtkSlots(g) {
    const transCount = g.transcends ? Object.keys(g.transcends).filter(k => g.transcends[k]).length : 0;
    return Object.keys(g.atkTraits).length + transCount * 2;
  }

  function isWeaponConsumedByTranscend(g, atkId) {
    if (!g.transcends) return false;
    for (const tf of TRANSCEND_FUSIONS) {
      if (g.transcends[tf.id] && tf.reqs.includes(atkId)) return true;
    }
    return false;
  }

  // Strict EVO invariant guard: a weapon can NEVER stay awakened if its level < 5 or its 1:1 partner < 1
  function enforceValidEvos(g) {
    if (!g || !g.evos) return;
    for (const id of Object.keys(g.evos)) {
      const at = ATK_BY_ID[id];
      if (!at || (g.atkTraits[id] || 0) < 5 || (g.supTraits[at.partner] || 0) < 1) {
        delete g.evos[id];
      }
    }
  }

  // Scoped Lv.4 -> Lv.5 EVO Awakening: awakens ONLY the selected weapon when reaching Lv.5 with partner already owned
  function tryAwakenWeaponOnHitLv5(g, atkId, prevLv, newLv, silent = false) {
    const at = ATK_BY_ID[atkId];
    if (!at || g.evos[atkId]) return [];
    if (prevLv === 4 && newLv === 5 && (g.supTraits[at.partner] || 0) >= 1) {
      g.evos[atkId] = true;
      if (!silent) {
        showToast(`🔥 Lv.5 달성 + 파트너 공명 각성! [${at.evoName}]`, 3000);
        playSfx('evo');
      }
      return [at];
    }
    return [];
  }

  function getReadyEvos(g) {
    enforceValidEvos(g);
    const ready = [];
    for (const at of ATTACK_TRAITS) {
      if ((g.atkTraits[at.id] || 0) >= 5 && !g.evos[at.id] && (g.supTraits[at.partner] || 0) >= 1) {
        ready.push(at);
      }
    }
    return ready;
  }

  function getReadyTranscends(g) {
    if (!g.transcends) g.transcends = {};
    return TRANSCEND_FUSIONS.filter(tf => !g.transcends[tf.id] && g.evos[tf.reqs[0]] && g.evos[tf.reqs[1]]);
  }

  function applyTranscendFusion(g, tf) {
    if (!g.transcends) g.transcends = {};
    for (const reqId of tf.reqs) {
      delete g.atkTraits[reqId];
      delete g.evos[reqId];
    }
    g.transcends[tf.id] = true;
    recordCodexDiscovery('transcend', tf.id);
    playSfx('evo');
    recalcStats(g, true);
    showToast(`초월 융합 완성: [${tf.name}]`, 3200);
  }

  function openTranscendPromptModal(g, tf) {
    clearInputKeys();
    paused = true;
    if (!g.promptedTranscends) g.promptedTranscends = {};
    g.promptedTranscends[tf.id] = true;
    const req0 = ATK_BY_ID[tf.reqs[0]];
    const req1 = ATK_BY_ID[tf.reqs[1]];
    panel.innerHTML = `
      <h1>🌟 초월 융합 개방</h1>
      <p class="sub">두 각성 무기가 공명하여 <strong>초월 무기</strong>로 즉시 융합할 수 있습니다.</p>
      <div class="grid" style="grid-template-columns:1fr">
        <div class="card t-transcend" id="confirmTranscendCard">
          <div class="card-head">
            ${UI.iconHtml(tf.id, 48)}
            <div class="card-head-text">
              <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center">${UI.traitBadgeHtml('transcend')}${attrPillHtml(tf.attr)}</div>
              <h3 style="font-size:17px;color:#fde047">${tf.name}</h3>
              <div>${UI.starsHtml(5, true, true)}</div>
            </div>
          </div>
          <p style="margin-top:6px">${tf.desc}</p>
          <div class="partner-pill ready"><span>융합 조합</span><strong>🔥 ${req0.evoName} + 🔥 ${req1.evoName}</strong></div>
        </div>
      </div>
      <div class="row">
        <button id="doTranscendBtn" class="gold">🌟 즉시 초월 융합</button>
        <button id="deferTranscendBtn" class="sec">나중에 융합 (⚙ 설정에서 가능)</button>
      </div>
    `;
    overlay.classList.remove('hidden');
    const finishFuse = () => {
      applyTranscendFusion(g, tf);
      overlay.classList.add('hidden');
      paused = false;
      updateHud();
    };
    $('confirmTranscendCard').addEventListener('click', finishFuse);
    $('doTranscendBtn').addEventListener('click', finishFuse);
    $('deferTranscendBtn').addEventListener('click', () => {
      overlay.classList.add('hidden');
      paused = false;
      updateHud();
    });
  }

  function buildLevelUpChoices(g, initialWeaponOnly = false) {
    enforceValidEvos(g);
    const choices = [];
    // 1. Prioritize any ready Dual-EVO Transcendent Fusion (2-Slot) or remaining 1:1 EVO
    if (!initialWeaponOnly) {
      for (const tf of getReadyTranscends(g)) {
        choices.push({ kind: 'transcend', id: tf.id, trait: tf });
      }
      for (const at of getReadyEvos(g)) {
        choices.push({ kind: 'evo', id: at.id, trait: at });
      }
    }

    // 2. Gather eligible Attack (& Support if not initialWeaponOnly) traits
    const pool = [];
    const usedAtkSlots = getUsedAtkSlots(g);
    const supCount = Object.keys(g.supTraits).length;

    for (const at of ATTACK_TRAITS) {
      if (isWeaponConsumedByTranscend(g, at.id)) continue;
      const lv = g.atkTraits[at.id] || 0;
      if (lv >= 5 || g.evos[at.id]) continue;
      if (lv === 0 && usedAtkSlots >= getMaxAtkSlots(g)) continue;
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
    let awakened = [];
    if (!c) return { awakened };
    if (c.kind === 'transcend') {
      applyTranscendFusion(g, c.trait);
      return { awakened };
    } else if (c.kind === 'evo') {
      const at = ATK_BY_ID[c.id];
      if (at && (g.atkTraits[c.id] || 0) >= 5 && (g.supTraits[at.partner] || 0) >= 1) {
        g.evos[c.id] = true;
        awakened = [at];
        showToast(`🔥 1:1 융합 각성! [${at.evoName}]`, 3000);
        playSfx('evo');
      }
    } else if (c.kind === 'atk') {
      const prevLv = g.atkTraits[c.id] || 0;
      const newLv = Math.min(5, prevLv + 1);
      g.atkTraits[c.id] = newLv;
      recordCodexDiscovery('trait', c.id);
      awakened = tryAwakenWeaponOnHitLv5(g, c.id, prevLv, newLv, false);
    } else if (c.kind === 'sup') {
      const prevSupLv = g.supTraits[c.id] || 0;
      const newSupLv = Math.min(5, prevSupLv + 1);
      g.supTraits[c.id] = newSupLv;
      recordCodexDiscovery('trait', c.id);
      const st = SUP_BY_ID[c.id];
      const atk = st ? ATK_BY_ID[st.partner] : null;
      if (prevSupLv === 0 && atk && (g.atkTraits[atk.id] || 0) >= 5 && !g.evos[atk.id]) {
        showToast(`[${atk.name}] 1:1 융합 조건 달성 — 다음 레벨업·보스 상자에서 EVO 각성 가능`, 2800);
      }
    } else if (c.kind === 'heal') {
      g.hp = Math.min(g.maxHp, g.hp + Math.round(g.maxHp * 0.35));
      g.scrap += 60;
    }
    enforceValidEvos(g);
    recalcStats(g, true);
    return { awakened };
  }

  function openLevelUpModal(g, initialWeaponOnly = false) {
    clearInputKeys();
    paused = true;
    playSfx('level');
    const choices = buildLevelUpChoices(g, initialWeaponOnly);
    const cardsHtml = choices.map((c, idx) => {
      const attrBadge = c.trait && c.trait.attr ? attrPillHtml(c.trait.attr) : '';
      const sPlusBadge = c.guaranteedSPlus ? '<span class="splus-pill">✦ S+ 공유 보장</span>' : '';
      if (c.kind === 'transcend') {
        return `<div class="card t-transcend" data-pick="${idx}">
          <div class="card-head">
            ${UI.iconHtml(c.id, 42)}
            <div class="card-head-text">
              <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center">${UI.traitBadgeHtml('transcend')}${attrBadge}</div>
              <h3 style="color:#fde047">${c.trait.name}</h3>
              <div>${UI.starsHtml(5, true, true)}</div>
            </div>
          </div>
          <p>${c.trait.desc}</p>
          <div class="partner-pill ready"><span>초월 융합</span><strong>${c.trait.recipeLabel}</strong></div>
        </div>`;
      }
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
          ${typeof weaponQuickStatChipsHtml === "function" ? weaponQuickStatChipsHtml(g, c.id, 5, true) : ""}<p>${c.trait.evoDesc}</p>
          <div class="partner-pill ready"><span>융합 조합</span><strong>${c.trait.name} ★5 + ${sup.name}</strong></div>
        </div>`;
      }
      if (c.kind === 'atk') {
        const curLv = g.atkTraits[c.id] || 0;
        const nextLv = Math.min(5, curLv + 1);
        const sup = SUP_BY_ID[c.trait.partner];
        const hasPartner = (g.supTraits[sup.id] || 0) >= 1;
        const instantEvo = curLv === 4 && nextLv === 5 && hasPartner && !g.evos[c.id];
        return `<div class="card ${instantEvo ? 't-evo' : 't-atk'}" data-pick="${idx}">
          <div class="card-head">
            ${UI.iconHtml(c.id, 40)}
            <div class="card-head-text">
              <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center">${UI.traitBadgeHtml(instantEvo ? 'evo' : 'atk', instantEvo ? `Lv.4 → 5 · 파트너 공명 각성!` : (curLv === 0 ? '신규' : `Lv.${curLv} → ${nextLv}`))}${attrBadge}${sPlusBadge}</div>
              <h3>${instantEvo ? `${c.trait.name} → 🔥 ${c.trait.evoName}` : c.trait.name}</h3>
              <div>${UI.starsHtml(nextLv, false)}${instantEvo ? ' <span style="color:#fb7185;font-weight:800;font-size:11px">→ 🔴 EVO</span>' : ''}</div>
            </div>
          </div>
          ${typeof weaponQuickStatChipsHtml === "function" ? weaponQuickStatChipsHtml(g, c.id, nextLv, instantEvo) : ""}<p>${instantEvo ? c.trait.evoDesc : c.trait.desc}</p>
          <div class="partner-pill ${hasPartner ? 'ready' : ''}"><span>1:1 융합 파트너</span><strong>${sup.name} ${instantEvo ? '⚡ ★5 달성 즉시 각성!' : (hasPartner ? '✓ 보유중' : '미보유')}</strong></div>
        </div>`;
      }
      if (c.kind === 'sup') {
        const curLv = g.supTraits[c.id] || 0;
        const nextLv = Math.min(5, curLv + 1);
        const atk = ATK_BY_ID[c.trait.partner];
        const atkLv = g.atkTraits[atk.id] || 0;
        const hasPartner = atkLv > 0 || isWeaponConsumedByTranscend(g, atk.id);
        const unlocksEvoNext = curLv === 0 && atkLv >= 5 && !g.evos[atk.id];
        return `<div class="card t-sup" data-pick="${idx}">
          <div class="card-head">
            ${UI.iconHtml(c.id, 40)}
            <div class="card-head-text">
              <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center">${UI.traitBadgeHtml('sup', curLv === 0 ? '신규' : `Lv.${curLv} → ${nextLv}`)}${attrBadge}${sPlusBadge}</div>
              <h3>${c.trait.name}</h3>
              <div>${UI.starsHtml(nextLv, false)}</div>
            </div>
          </div>
          <p><strong>${c.trait.stat}</strong> — ${c.trait.desc}</p>
          <div class="partner-pill ${hasPartner ? 'ready' : ''}"><span>1:1 융합 무기</span><strong>${atk.name} ${unlocksEvoNext ? `(Lv.5 보유 · 획득 시 다음 레벨업 EVO 해금)` : (hasPartner ? `✓ Lv.${atkLv} 보유중` : '미보유')}</strong></div>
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
      ? `<h1>🃏 진화 카드 발동: [전술 선봉 보급] 초기 무기 선택</h1>
         <p class="sub">튜토리얼 완료 보상 진화 카드 효과로 출격 즉시 추가 공격 무기를 1종 장착합니다. (남은 리롤 ${g.rerollsLeft}/${ACCOUNT_CAPS.rerolls}회)${sPlusInfo}</p>`
      : `<h1>⬆ LEVEL UP! (LV.${g.level})</h1>
         <p class="sub">레벨업 기본 성장: <strong>공격력 +6% · 최대 체력 +10</strong> | 파트너 보유 상태에서 <strong>Lv.5 달성 시 추가 레벨업 없이 즉시 EVO 각성</strong>됩니다!${sPlusInfo}</p>`;
    const rerollHtml = (g.rerollsLeft > 0)
      ? `<div class="row"><button id="rerollChoicesBtn" class="gold">🎲 선택지 리롤 (남은 ${g.rerollsLeft}회)</button></div>`
      : '';

    panel.innerHTML = `
      ${headerHtml}
      <div class="grid">${cardsHtml}</div>
      ${rerollHtml}
    `;
    overlay.classList.remove('hidden');
    let picked = false;
    panel.querySelectorAll('[data-pick]').forEach(el => {
      el.addEventListener('click', () => {
        if (picked) return;
        picked = true;
        const idx = Number(el.getAttribute('data-pick'));
        applyTraitChoice(g, choices[idx]);
        const unprompted = getReadyTranscends(g).find(tf => !(g.promptedTranscends && g.promptedTranscends[tf.id]));
        if (unprompted) {
          openTranscendPromptModal(g, unprompted);
          return;
        }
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
    clearInputKeys();
    paused = true;
    playSfx('chest');
    const results = [];
    for (let r = 0; r < rolls; r++) {
      // 0) Ready Dual-EVO Transcendent Fusion!
      const readyTrans = getReadyTranscends(g);
      if (readyTrans.length > 0) {
        const tf = readyTrans[0];
        applyTranscendFusion(g, tf);
        results.push({ kind: 'transcend', icon: tf.id, title: tf.name, sub: `🌟 초월 융합 완성 (${tf.recipeLabel})` });
        continue;
      }
      // 1) Ready 1:1 EVO fusion
      const ready = getReadyEvos(g);
      if (ready.length > 0) {
        const at = ready[0];
        applyTraitChoice(g, { kind: 'evo', id: at.id, trait: at });
        results.push({ kind: 'evo', icon: at.id, title: at.evoName, sub: `🔥 1:1 융합 각성 완료! (${at.name} + ${SUP_BY_ID[at.partner].name})` });
        continue;
      }
      // 2) Upgrade an owned Attack or Support trait under Lv.5 (auto-awakens immediately if hitting Lv.5 with partner!)
      const ownedUp = [];
      for (const id of Object.keys(g.atkTraits)) {
        if (g.atkTraits[id] < 5 && !g.evos[id]) ownedUp.push({ kind: 'atk', id, trait: ATK_BY_ID[id] });
      }
      for (const id of Object.keys(g.supTraits)) {
        if (g.supTraits[id] < 5) ownedUp.push({ kind: 'sup', id, trait: SUP_BY_ID[id] });
      }
      if (ownedUp.length > 0) {
        const pick = ownedUp[Math.floor(Math.random() * ownedUp.length)];
        const out = applyTraitChoice(g, pick);
        const lv = pick.kind === 'atk' ? g.atkTraits[pick.id] : g.supTraits[pick.id];
        if (out && out.awakened && out.awakened.length > 0) {
          const aw = out.awakened[0];
          results.push({ kind: 'evo', icon: aw.id, title: `${pick.trait.name} Lv.${lv} → 🔥 ${aw.evoName}`, sub: `Lv.5 조건 달성으로 즉시 EVO 각성 발동!` });
        } else {
          results.push({ kind: pick.kind, icon: pick.id, title: pick.trait.name, sub: `레벨 상승 → Lv.${lv}` });
        }
        continue;
      }
      // 3) Fallback: Heal + Scrap bonus
      g.hp = Math.min(g.maxHp, g.hp + Math.round(g.maxHp * 0.25));
      g.scrap += 120;
      results.push({ kind: 'heal', icon: 'crate', title: '전술 보급품', sub: '체력 +25% 회복 · 고철 +120' });
    }

    const listHtml = results.map((res, idx) => `
      <div class="card ${res.kind === 'transcend' ? 't-transcend' : res.kind === 'evo' ? 't-evo' : res.kind === 'atk' ? 't-atk' : 't-sup'}" style="cursor:default">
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
      <p class="sub">보스 처치 보상으로 <strong>${rolls}회 연속 특성 강화 / 즉시 EVO·초월 융합</strong>이 발동되었습니다.</p>
      <div class="grid">${listHtml}</div>
      <div class="row"><button id="closeChestBtn" class="gold">전투 재개</button><span class="sub" style="margin:0">(바깥 영역을 터치해도 바로 전투가 재개됩니다)</span></div>
    `;
    overlay.classList.remove('hidden');
    const closeChest = () => {
      overlay.removeEventListener('click', onBackdropClick);
      const unprompted = getReadyTranscends(g).find(tf => !(g.promptedTranscends && g.promptedTranscends[tf.id]));
      if (unprompted) {
        openTranscendPromptModal(g, unprompted);
        return;
      }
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
    clearInputKeys();
    paused = true;
    triggerHaptic('light');

    const bgmOn = window.SGR_BGM ? window.SGR_BGM.isEnabled() : true;
    const bgmVolPct = Math.round(((window.SGR_BGM && window.SGR_BGM.getVolume ? window.SGR_BGM.getVolume() : (SAVE.settings?.bgmVol ?? 0.85))) * 100);
    const sfxVolPct = Math.round((sfxEnabled ? sfxVolume : 0) * 100);

    const readyTrans = getReadyTranscends(G);
    const readyTransHtml = readyTrans.length ? `
      <div class="stat-banner" style="border-color:#8a6120;background:#1b1710;justify-content:space-between">
        <strong style="color:#fde047">초월 융합 가능</strong>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${readyTrans.map(tf => `<button class="gold" data-fuse-now="${tf.id}">${tf.name} 융합</button>`).join('')}
        </div>
      </div>
    ` : '';

    const transCards = Object.keys(G.transcends || {}).filter(id => G.transcends[id]).map(id => {
      const tf = TRANSCEND_BY_ID[id];
      return `<div class="card t-transcend" style="cursor:default;padding:8px 10px">
        <div style="display:flex;align-items:center;gap:8px">${UI.iconHtml(id, 30)}<div style="min-width:0;flex:1"><div style="font-size:12px;font-weight:800;color:#fde047;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${tf.name}</div><div style="font-size:10px;color:#f3c669">초월 · ${tf.recipeLabel}</div></div></div>
      </div>`;
    }).join('');

    const atkCards = transCards + Object.entries(G.atkTraits).map(([id, lv]) => {
      const t = ATK_BY_ID[id];
      const evo = !!G.evos[id];
      const sup = SUP_BY_ID[t.partner];
      const hasSup = (G.supTraits[sup.id] || 0) > 0;
      return `<div class="card ${evo ? 't-evo' : 't-atk'}" style="cursor:default;padding:8px 10px">
        <div style="display:flex;align-items:center;gap:8px">${UI.iconHtml(id, 30)}<div style="min-width:0;flex:1"><div style="font-size:12px;font-weight:800;color:#eef2f7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${evo ? t.evoName : t.name}</div><div style="font-size:10.5px;color:${evo ? '#fda4af' : '#7dd3fc'}">${evo ? 'EVO 각성' : `Lv.${lv}/5`} · 파트너 ${sup.name}${hasSup ? ' ✓' : ''}</div>${typeof weaponQuickStatChipsHtml === "function" ? weaponQuickStatChipsHtml(G, id, lv, evo) : ""}</div></div>
      </div>`;
    }).join('') || '<div class="scard" style="color:#8fa0b5;font-size:11.5px">보유 공격 무기 없음</div>';

    const supCards = Object.entries(G.supTraits).map(([id, lv]) => {
      const t = SUP_BY_ID[id];
      return `<div class="card t-sup" style="cursor:default;padding:8px 10px">
        <div style="display:flex;align-items:center;gap:8px">${UI.iconHtml(id, 28)}<div style="min-width:0;flex:1"><div style="font-size:12px;font-weight:800;color:#eef2f7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${t.name} <span style="color:#86efac">Lv.${lv}</span></div><div style="font-size:10.5px;color:#9fb0c4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${t.stat}</div></div></div>
      </div>`;
    }).join('') || '<div class="scard" style="color:#8fa0b5;font-size:11.5px">보유 지원 특성 없음</div>';

    const transCount = Object.keys(G.transcends || {}).filter(k => G.transcends[k]).length;
    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px;flex-wrap:wrap">
        <h1 style="margin:0;font-size:17px">⚙ 전투 설정 · 빌드 확인 (LV.${G.level}/${MAX_INGAME_LEVEL})</h1>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button id="bagOpenInquiryBtn" class="sec">문의하기</button>
          <button id="bagOpenAccountBtn" class="sec">계정 연동</button>
          <button id="surrenderEjectBtn" class="danger">항복 (긴급 사출)</button>
          <button id="resumeBagBtn" class="gold" style="padding:7px 16px">전투 계속하기 ▶</button>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;background:var(--bg-surface);border:1px solid var(--line-subtle);border-radius:var(--r-lg);padding:9px 12px;margin-bottom:8px;align-items:center">
        <div>
          <div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:700;margin-bottom:4px">
            <span>배경음 (BGM)</span><strong id="setBgmVal" style="color:#f3c669">${bgmOn ? `${bgmVolPct}%` : 'OFF'}</strong>
          </div>
          <input id="setBgmSlider" type="range" min="0" max="100" value="${bgmOn ? bgmVolPct : 0}" class="sgr-slider" />
        </div>
        <div>
          <div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:700;margin-bottom:4px">
            <span>효과음 (SFX)</span><strong id="setSfxVal" style="color:#7dd3fc">${sfxEnabled ? `${sfxVolPct}%` : 'OFF'}</strong>
          </div>
          <input id="setSfxSlider" type="range" min="0" max="100" value="${sfxEnabled ? sfxVolPct : 0}" class="sgr-slider" />
        </div>
        <div style="display:flex;flex-direction:column;gap:4px;min-width:110px">
          <span style="font-size:11px;color:var(--ink-secondary);font-weight:700">햅틱 진동</span>
          <button id="setHapticBtn" class="${hapticsEnabled ? 'tab-btn active' : 'sec'}" style="width:100%">${hapticsEnabled ? '진동 ON' : '진동 OFF'}</button>
        </div>
      </div>

      <div class="stat-banner" style="margin-bottom:8px">
        <span class="stat-chip">공격력 ${G.build.atk.toLocaleString()}</span>
        <span class="stat-chip">체력 ${Math.ceil(G.hp)}/${G.maxHp}${G.shieldHp > 0 ? ` (+${Math.ceil(G.shieldHp)})` : ''}</span>
        <span class="stat-chip">쿨감 ${Math.round((1 - G.build.cdMult) * 100)}%</span>
        <span class="stat-chip">피해경감 ${Math.round(G.build.dr * 100)}%</span>
        <span class="stat-chip">EVO ${Object.keys(G.evos).length} · 초월 ${transCount}</span>
      </div>
      ${readyTransHtml}

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;flex:1;min-height:0">
        <div>
          <h2 style="margin:0 0 6px">공격 무기 (${getUsedAtkSlots(G)}/${getMaxAtkSlots(G)})</h2>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:6px">${atkCards}</div>
        </div>
        <div>
          <h2 style="margin:0 0 6px">지원 특성 (${Object.keys(G.supTraits).length}/${MAX_SUP_SLOTS})</h2>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:6px">${supCards}</div>
        </div>
      </div>
    `;
    overlay.classList.remove('hidden');

    const saveAudioPrefs = () => {
      SAVE.settings = {
        bgmVol: window.SGR_BGM && window.SGR_BGM.getVolume ? window.SGR_BGM.getVolume() : 0.85,
        bgmOn: window.SGR_BGM ? window.SGR_BGM.isEnabled() : true,
        sfxVol: sfxVolume,
        sfxOn: sfxEnabled,
        haptics: hapticsEnabled
      };
      persistSave();
    };

    $('setBgmSlider').addEventListener('input', (ev) => {
      const pct = Number(ev.target.value);
      if (window.SGR_BGM && window.SGR_BGM.setVolume) window.SGR_BGM.setVolume(pct / 100);
      $('setBgmVal').textContent = pct <= 0 ? 'OFF' : `${pct}%`;
    });
    $('setBgmSlider').addEventListener('change', saveAudioPrefs);

    $('setSfxSlider').addEventListener('input', (ev) => {
      const pct = Number(ev.target.value);
      sfxVolume = pct / 100;
      sfxEnabled = pct > 0;
      $('setSfxVal').textContent = pct <= 0 ? 'OFF' : `${pct}%`;
    });
    $('setSfxSlider').addEventListener('change', () => { playSfx('level'); saveAudioPrefs(); });

    $('setHapticBtn').addEventListener('click', () => {
      hapticsEnabled = !hapticsEnabled;
      if (hapticsEnabled) triggerHaptic('medium');
      saveAudioPrefs();
      openBuildBag();
    });

    panel.querySelectorAll('[data-fuse-now]').forEach(btn => btn.addEventListener('click', () => {
      const tf = TRANSCEND_BY_ID[btn.dataset.fuseNow];
      if (tf) { applyTranscendFusion(G, tf); openBuildBag(); updateHud(); }
    }));
    if ($('bagOpenInquiryBtn')) $('bagOpenInquiryBtn').addEventListener('click', () => openInquiryModal('write', true));
    if ($('bagOpenAccountBtn')) $('bagOpenAccountBtn').addEventListener('click', () => openAccountAuthModal(true));
    $('resumeBagBtn').addEventListener('click', () => { overlay.classList.add('hidden'); paused = false; });
    $('surrenderEjectBtn').addEventListener('click', () => {
      overlay.classList.add('hidden');
      paused = false;
      G.hp = 0;
      startEjectionSequence(G, false);
    });
  }

  // Helper: Check Easy All-Clear -> Rare Chassis ('rhino_bastion') & Hard All-Clear -> Epic Chassis ('nemesis_prime')!
  function isAllStagesClearedAtDiff(minDiffId = 0) {
    for (let s = 0; s < STAGES.length; s++) {
      let ok = false;
      for (let d = minDiffId; d < DIFFS.length; d++) {
        if (SAVE.cleared && SAVE.cleared[`${s}_${d}`]) { ok = true; break; }
      }
      if (!ok) return false;
    }
    return true;
  }

  function checkAndGrantDifficultyChassis() {
    if (!Array.isArray(SAVE.unlockedChassis)) SAVE.unlockedChassis = ['vanguard'];
    const newlyUnlocked = [];
    if (isAllStagesClearedAtDiff(0) && !SAVE.unlockedChassis.includes('rhino_bastion')) {
      SAVE.unlockedChassis.push('rhino_bastion');
      newlyUnlocked.push(CHASSIS.find(c => c.id === 'rhino_bastion'));
    }
    if (isAllStagesClearedAtDiff(2) && !SAVE.unlockedChassis.includes('nemesis_prime')) {
      SAVE.unlockedChassis.push('nemesis_prime');
      newlyUnlocked.push(CHASSIS.find(c => c.id === 'nemesis_prime'));
    }
    return newlyUnlocked.filter(Boolean);
  }

  function computeCombatPower() {
    const meta = computeMetaBonuses();
    const acc = meta.acc;
    const ch = CHASSIS.find(c => c.id === SAVE.selChassis) || CHASSIS[0];
    const specM = ch.specMult || 1.0;
    const atk = (24 + meta.eqAtk + acc.atkFlat) * specM * (1 + (meta.eqSkillPow || 0));
    const hp = (165 + meta.eqHp + acc.hpFlat) * specM * (1 + (meta.eqMaxHpPct || 0));
    const critFactor = 1 + Math.min(0.9, 0.08 + meta.eqCrit + acc.critChance) * (0.65 + meta.eqCritDmg + acc.critDmg);
    const defFactor = 1 / Math.max(0.28, 1 - Math.min(0.70, meta.eqDr + acc.drBonus + (ch.drBonus || 0)));
    return Math.round((atk * 26 + hp * 4.2) * critFactor * (1 + meta.eqCd + acc.cdPct) * Math.sqrt(defFactor));
  }

  function computeProgressStars() {
    let stars = 0;
    let highestStage = 0;
    for (let s = 0; s < STAGES.length; s++) {
      for (let d = 0; d < DIFFS.length; d++) {
        if (SAVE.cleared && SAVE.cleared[`${s}_${d}`]) {
          stars++;
          if (s + 1 > highestStage) highestStage = s + 1;
        }
      }
    }
    return { stars, maxStars: STAGES.length * DIFFS.length, highestStage };
  }

  const SERVER_RIVALS = [
    { name: '아스트랄황제', ch: '오메가 세라핌',       power: 685000, stars: 60, endlessSec: 2540, endlessScore: 964000, raidDamage: 9850000 },
    { name: '크로노스사령관', ch: '크로노스 아크 타이탄', power: 590000, stars: 60, endlessSec: 2290, endlessScore: 842000, raidDamage: 8120000 },
    { name: '청룡기갑사단', ch: '청룡 아스트랄 드래곤', power: 512000, stars: 60, endlessSec: 2050, endlessScore: 731000, raidDamage: 6940000 },
    { name: '발키리선봉장', ch: '네메시스 오버로드',   power: 394000, stars: 60, endlessSec: 1810, endlessScore: 615000, raidDamage: 5420000 },
    { name: '강철의샤크',   ch: '샤크탱크',           power: 312000, stars: 58, endlessSec: 1640, endlessScore: 528000, raidDamage: 4380000 },
    { name: '레이스암살단', ch: '레이스 팬텀',        power: 258000, stars: 55, endlessSec: 1490, endlessScore: 451000, raidDamage: 3560000 },
    { name: '사막의독침',   ch: '데저트 스콜피온',    power: 214000, stars: 51, endlessSec: 1320, endlessScore: 389000, raidDamage: 2890000 },
    { name: '성역의팔라딘', ch: '이지스 팔라딘',      power: 175000, stars: 47, endlessSec: 1180, endlessScore: 324000, raidDamage: 2340000 },
    { name: '설원울프팩',   ch: '펜리르 울프하운드',   power: 138000, stars: 43, endlessSec: 1020, endlessScore: 268000, raidDamage: 1820000 },
    { name: '골리앗함대장', ch: '골리앗 드론모함',    power: 106000, stars: 38, endlessSec: 910,  endlessScore: 215000, raidDamage: 1390000 },
    { name: '용광로돌격병', ch: '이그니스 살라만더',   power: 78000,  stars: 32, endlessSec: 780,  endlessScore: 162000, raidDamage: 960000 },
    { name: '라이노공성대', ch: '라이노 바스티온',    power: 52000,  stars: 24, endlessSec: 640,  endlessScore: 118000, raidDamage: 640000 },
    { name: '전선지휘관K',  ch: '샤크탱크',           power: 35000,  stars: 17, endlessSec: 510,  endlessScore: 84000,  raidDamage: 410000 },
    { name: '스틸뱅가드',   ch: 'SGR-01 뱅가드',      power: 21500,  stars: 10, endlessSec: 380,  endlessScore: 49000,  raidDamage: 240000 },
    { name: '신임기갑병77', ch: 'SGR-01 뱅가드',      power: 9800,   stars: 4,  endlessSec: 210,  endlessScore: 18000,  raidDamage: 110000 }
  ];

  function getServerRankingSnapshot(mode = 'power') {
    const myCh = CHASSIS.find(c => c.id === SAVE.selChassis) || CHASSIS[0];
    const myPower = computeCombatPower();
    const prog = computeProgressStars();
    const myUid = (window.SGR_CLOUD && window.SGR_CLOUD.getOrCreateUid) ? window.SGR_CLOUD.getOrCreateUid() : 'local_me';
    const me = {
      uid: myUid,
      isMe: true,
      name: SAVE.commanderName || '나의 지휘관',
      ch: myCh.name,
      power: myPower,
      stars: prog.stars,
      endlessSec: SAVE.endlessBestSec || 0,
      endlessScore: SAVE.endlessBestScore || 0,
      raidDamage: SAVE.raidBestDamage || 0
    };
    const liveList = (window.SGR_CLOUD && Array.isArray(window.SGR_CLOUD.state.serverRankings) && window.SGR_CLOUD.state.serverRankings.length > 0)
      ? window.SGR_CLOUD.state.serverRankings
      : SERVER_RIVALS;
    const others = liveList
      .filter(r => r && r.uid !== myUid && r.name !== me.name)
      .map(r => ({
        uid: r.uid || r.name,
        isMe: false,
        name: r.name || '지휘관',
        ch: r.ch || 'SGR-01 뱅가드',
        power: Number(r.power) || 10000,
        stars: Number(r.stars) || 0,
        endlessSec: Number(r.endlessSec) || 0,
        endlessScore: Number(r.endlessScore) || 0,
        raidDamage: Number(r.raidDamage) || 0
      }));
    const rows = [...others, me];
    if (mode === 'progress') {
      rows.sort((a, b) => (b.stars - a.stars) || (b.power - a.power));
    } else if (mode === 'endless') {
      rows.sort((a, b) => (b.endlessScore - a.endlessScore) || (b.endlessSec - a.endlessSec));
    } else if (mode === 'raid') {
      rows.sort((a, b) => (b.raidDamage - a.raidDamage) || (b.power - a.power));
    } else {
      rows.sort((a, b) => b.power - a.power);
    }
    rows.forEach((r, idx) => { r.rank = idx + 1; });
    const myRow = rows.find(r => r.isMe) || me;
    return { rows, myRow };
  }

  // ★ Weekly Settlement Rewards by Mode (Progress ranking gives NO reward by design!)
  function getWeeklyRankRewardByModeAndRank(mode, rank) {
    if (mode === 'progress') {
      return { noReward: true, tickets: 0, crystals: 0, raidCores: 0, urppWeapon: 0, shortLabel: '보상 없음 (명예 순위)', label: '스테이지 진행도 랭킹은 주간 보상이 지급되지 않습니다.' };
    }
    if (mode === 'raid') {
      if (rank === 1) return { tickets: 0, crystals: 25000, raidCores: 60, urppWeapon: 1, shortLabel: 'UR++ 랜덤 무기 ×1 · 코어 60 · 25,000 크리스탈', label: '강습 레이드 1위 정산 (UR++ 랜덤 무기 ×1 · 레이드 코어 60 · 25,000 크리스탈)' };
      if (rank <= 3)  return { tickets: 0, crystals: 16000, raidCores: 70, urppWeapon: 0, shortLabel: '레이드 코어 70 · 16,000 크리스탈', label: '강습 레이드 2~3위 정산 (레이드 코어 70 · 16,000 크리스탈 — 2주 유지 시 UR++ 무기 확정)' };
      if (rank <= 10) return { tickets: 0, crystals: 10000, raidCores: 45, urppWeapon: 0, shortLabel: '레이드 코어 45 · 10,000 크리스탈', label: '강습 레이드 4~10위 정산 (레이드 코어 45 · 10,000 크리스탈 — 상위권 누적 시 UR++ 무기 교환)' };
      return { tickets: 0, crystals: 5000, raidCores: 25, urppWeapon: 0, shortLabel: '레이드 코어 25 · 5,000 크리스탈', label: '강습 레이드 주간 참가 정산 (레이드 코어 25 · 5,000 크리스탈)' };
    }
    if (mode === 'endless') {
      if (rank === 1) return { tickets: 3, crystals: 25000, raidCores: 0, urppWeapon: 0, shortLabel: 'S+ 선택권 ×3 · 25,000 크리스탈', label: '무한모드 1위 정산 (S+ 장비 선택권 ×3 · 25,000 크리스탈)' };
      if (rank <= 3)  return { tickets: 2, crystals: 15000, raidCores: 0, urppWeapon: 0, shortLabel: 'S+ 선택권 ×2 · 15,000 크리스탈', label: '무한모드 2~3위 정산 (S+ 장비 선택권 ×2 · 15,000 크리스탈)' };
      if (rank <= 10) return { tickets: 1, crystals: 8000,  raidCores: 0, urppWeapon: 0, shortLabel: 'S+ 선택권 ×1 · 8,000 크리스탈', label: '무한모드 4~10위 정산 (S+ 장비 선택권 ×1 · 8,000 크리스탈)' };
      return { tickets: 1, crystals: 4000, raidCores: 0, urppWeapon: 0, shortLabel: 'S+ 선택권 ×1 · 4,000 크리스탈', label: '무한모드 주간 정산 (S+ 장비 선택권 ×1 · 4,000 크리스탈)' };
    }
    // Default: Combat Power Ranking
    if (rank === 1) return { tickets: 3, crystals: 30000, raidCores: 0, urppWeapon: 0, shortLabel: 'S+ 선택권 ×3 · 30,000 크리스탈', label: '전투력 1위 정산 (S+ 장비 선택권 ×3 · 30,000 크리스탈)' };
    if (rank <= 3)  return { tickets: 2, crystals: 18000, raidCores: 0, urppWeapon: 0, shortLabel: 'S+ 선택권 ×2 · 18,000 크리스탈', label: '전투력 2~3위 정산 (S+ 장비 선택권 ×2 · 18,000 크리스탈)' };
    if (rank <= 10) return { tickets: 1, crystals: 10000, raidCores: 0, urppWeapon: 0, shortLabel: 'S+ 선택권 ×1 · 10,000 크리스탈', label: '전투력 4~10위 정산 (S+ 장비 선택권 ×1 · 10,000 크리스탈)' };
    return { tickets: 1, crystals: 5000, raidCores: 0, urppWeapon: 0, shortLabel: 'S+ 선택권 ×1 · 5,000 크리스탈', label: '전투력 주간 정산 (S+ 장비 선택권 ×1 · 5,000 크리스탈)' };
  }
  function getWeeklyRankRewardByRank(rank) {
    return getWeeklyRankRewardByModeAndRank('power', rank);
  }

  // ★ Monday 09:00 KST/Local Weekly Epoch Calculation & Automatic Mailbox Settlement
  function getMonday09CycleInfo(now = new Date()) {
    const d = new Date(now.getTime());
    const day = d.getDay(); // 0=Sun, 1=Mon..6=Sat
    const diffToMon = day === 0 ? -6 : (1 - day);
    const mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diffToMon, 9, 0, 0, 0);
    if (d.getTime() < mon.getTime()) mon.setDate(mon.getDate() - 7);
    const nextMon = new Date(mon.getTime());
    nextMon.setDate(nextMon.getDate() + 7);
    const pad = (n) => String(n).padStart(2, '0');
    const cycleKey = `${mon.getFullYear()}-${pad(mon.getMonth() + 1)}-${pad(mon.getDate())}_09`;
    const nextLabel = `${pad(nextMon.getMonth() + 1)}/${pad(nextMon.getDate())}(월) 09:00`;
    return { cycleKey, nextLabel };
  }

  function pushMailItem(mail) {
    if (!Array.isArray(SAVE.mailbox)) SAVE.mailbox = [];
    SAVE.mailbox.unshift({
      id: `mail_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      title: mail.title,
      body: mail.body,
      sentAt: mail.sentAt || new Date().toLocaleString('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
      rewards: Object.assign({ crystals: 0, samples: 0, blueprints: 0, tickets: 0, raidCores: 0, urppWeapon: 0 }, mail.rewards || {}),
      claimed: false
    });
    if (SAVE.mailbox.length > 40) SAVE.mailbox.length = 40;
  }

  function checkMonday09WeeklySettlement(forceSimulate = false) {
    const info = getMonday09CycleInfo();
    if (!SAVE.lastWeeklyCycleKey && !forceSimulate) {
      SAVE.lastWeeklyCycleKey = info.cycleKey;
      persistSave();
      return 0;
    }
    if (!forceSimulate && SAVE.lastWeeklyCycleKey === info.cycleKey) return 0;
    SAVE.lastWeeklyCycleKey = info.cycleKey;

    let sentCount = 0;
    // 1. Combat Power Ranking Settlement (Always active)
    const pSnap = getServerRankingSnapshot('power');
    const pRew = getWeeklyRankRewardByModeAndRank('power', pSnap.myRow.rank);
    pushMailItem({
      title: `[주간 정산] 전투력 랭킹 #${pSnap.myRow.rank}위 보상`,
      body: `월요일 09:00 주간 전투력 랭킹 정산 보상입니다. (${pRew.shortLabel})`,
      rewards: { crystals: pRew.crystals, tickets: pRew.tickets }
    });
    sentCount++;

    // 2. Endless Survival Ranking Settlement (Paid when commander has an Endless record or forceSimulate)
    if ((SAVE.endlessBestScore || 0) > 0 || forceSimulate) {
      const eSnap = getServerRankingSnapshot('endless');
      const eRew = getWeeklyRankRewardByModeAndRank('endless', eSnap.myRow.rank);
      pushMailItem({
        title: `[주간 정산] 무한모드 랭킹 #${eSnap.myRow.rank}위 보상`,
        body: `월요일 09:00 주간 무한모드 랭킹 정산 보상입니다. (${eRew.shortLabel})`,
        rewards: { crystals: eRew.crystals, tickets: eRew.tickets }
      });
      sentCount++;
    }

    // 3. Assault Raid Ranking Settlement — Hold off while Raid is in Unreleased Silhouette Teaser mode
    const RAID_COMING_SOON = true;
    if (!RAID_COMING_SOON && ((SAVE.raidBestDamage || 0) > 0 || forceSimulate)) {
      const rSnap = getServerRankingSnapshot('raid');
      const rRew = getWeeklyRankRewardByModeAndRank('raid', rSnap.myRow.rank);
      pushMailItem({
        title: `[주간 정산] 강습 레이드 #${rSnap.myRow.rank}위 보상`,
        body: `월요일 09:00 주간 레이드 랭킹 정산 보상입니다. (${rRew.shortLabel})`,
        rewards: { crystals: rRew.crystals, raidCores: rRew.raidCores, urppWeapon: rRew.urppWeapon }
      });
      sentCount++;
    }
    // Note: Stage Progress Ranking intentionally sends ZERO reward mail.
    persistSave();
    return sentCount;
  }

  function openSPlusSelectorModal() {
    if ((SAVE.sPlusTickets || 0) <= 0) {
      showToast('보유 중인 [✦ S+ 장비 선택권]이 없습니다.', 2200);
      return;
    }
    let pickSlot = 'weapon';
    let pickAttr = 'aoe';
    const renderModal = () => {
      const slotBtns = EQ_SLOTS.map(s =>
        `<button class="tab-btn ${pickSlot === s.id ? 'active' : ''}" data-spslot="${s.id}" style="padding:6px 10px;font-size:11.5px">${s.name}</button>`
      ).join('');
      const attrBtns = EQ_ATTRS.map(a =>
        `<button class="tab-btn ${pickAttr === a.id ? 'active' : ''}" data-spattr="${a.id}" style="padding:6px 10px;font-size:11.5px">${a.icon} ${a.label}</button>`
      ).join('');
      const preview = makeItem(pickSlot, 3, 1, pickAttr, true);
      const optsHtml = getItemOptions(preview).map(o =>
        `<div class="opt-row unlocked splus"><strong>[${o.tier}]</strong> ${o.label}</div>`
      ).join('');
      panel.innerHTML = `
        <h1>✦ S+ 에픽 장비 선택권 사용 (보유: ${SAVE.sPlusTickets}매)</h1>
        <p class="sub">원하는 <strong>장비 부위(6종)</strong>와 <strong>전용 속성(7종)</strong>을 직접 지정해 즉시 ✦ S+ 장비를 획득합니다.</p>
        <h2>1. 부위 선택</h2>
        <div style="display:flex;gap:6px;flex-wrap:wrap">${slotBtns}</div>
        <h2>2. 속성 선택</h2>
        <div style="display:flex;gap:6px;flex-wrap:wrap">${attrBtns}</div>
        <div class="card t-transcend" style="cursor:default;margin-top:12px">
          <div class="card-head">
            ${UI.equipIconHtml(preview.slot, preview.attr, 3, true, 54)}
            <div class="card-head-text">
              <div>${UI.gradeBadgeHtml(3, 'Lv.1', true)} ${attrPillHtml(preview.attr)}</div>
              <h3 style="font-size:16px;color:#fde047">${preview.name}</h3>
              <p>${EQ_SLOT_BY_ID[preview.slot].name} · ${getSlotSubStatSummary(preview.slot, 3)}</p>
            </div>
          </div>
          <div class="opt-list">${optsHtml}</div>
        </div>
        <div class="row">
          <button id="confirmSPlusTicketBtn" class="gold">✦ 이 S+ 장비로 확정 수령 (선택권 1매 사용)</button>
          <button id="cancelSPlusTicketBtn" class="sec">돌아가기</button>
        </div>
      `;
      panel.querySelectorAll('[data-spslot]').forEach(b => b.addEventListener('click', () => { pickSlot = b.dataset.spslot; renderModal(); }));
      panel.querySelectorAll('[data-spattr]').forEach(b => b.addEventListener('click', () => { pickAttr = b.dataset.spattr; renderModal(); }));
      $('confirmSPlusTicketBtn').addEventListener('click', () => {
        if ((SAVE.sPlusTickets || 0) <= 0) return;
        SAVE.sPlusTickets--;
        const created = makeItem(pickSlot, 3, 1, pickAttr, true);
        SAVE.inventory.push(created);
        persistSave(); playSfx('evo');
        showToast(`✦ S+ 장비 선택 수령 완료! [${created.name}] 인벤토리 지급!`, 3200);
        renderHangar();
      });
      $('cancelSPlusTicketBtn').addEventListener('click', () => renderHangar());
    };
    renderModal();
  }

  function finishRun(victory, retreated = false) {
    if (!G || G.over) return;
    G.over = true;
    paused = true;
    const bw = $('bossWarningBanner');
    if (bw) bw.style.display = 'none';
    const hasBooster = !!(SAVE.firstBuys && (SAVE.firstBuys.boosterPass || SAVE.firstBuys.fb39000 || SAVE.firstBuys.fb99000));
    const boosterM = hasBooster ? 1.30 : 1.0;

    const cIc = (k, sz = 22) => (UI.currencyIconHtml ? UI.currencyIconHtml(k, sz) : '');
    overlay.classList.add('crash-result-mode');
    panel.classList.add('crash-result-panel');
    panel.classList.toggle('victory', !!victory);

    if (G.raidMode) {
      const dmgTotal = Math.max(0, Math.round(G.raidTotalDamage || 0));
      if (dmgTotal > (SAVE.raidBestDamage || 0)) SAVE.raidBestDamage = dmgTotal;
      SAVE.raidRuns = (SAVE.raidRuns || 0) + 1;
      const earnedCores = Math.max(12, Math.min(95, Math.round(12 + Math.pow(dmgTotal / 25000, 0.58) * 6)));
      const earnedSamples = Math.round((420 + dmgTotal * 0.0012) * boosterM);
      const earnedBp = Math.max(4, Math.round(4 + (G.raidPhase || 1) * 3));
      const earnedAccXp = Math.round((320 + (G.raidPhase || 1) * 95) * boosterM);
      SAVE.raidCores = (SAVE.raidCores || 0) + earnedCores;
      SAVE.samples += earnedSamples;
      SAVE.blueprints += earnedBp;
      SAVE.accountXp = (SAVE.accountXp || 0) + earnedAccXp;
      while (SAVE.accountXp >= accountXpNeed(SAVE.accountLv)) {
        SAVE.accountXp -= accountXpNeed(SAVE.accountLv);
        SAVE.accountLv++;
      }
      syncCodexFromOwned();
      persistSave();
      panel.innerHTML = `
        <div style="text-align:center">
          <div class="eyebrow" style="color:#fda4af;letter-spacing:.14em;margin-bottom:4px">PILOT LINK TERMINATED</div>
          <h1 style="font-size:21px;margin:0;color:#f8fafc">레이드 작전 종료</h1>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
          <div style="background:rgba(15,23,42,.88);border:1px solid #334155;border-radius:8px;padding:11px 8px;text-align:center">
            <div>${cIc('raid_core', 24)}</div>
            <div style="font-size:10.5px;color:#94a3b8;margin-top:4px">레이드 코어</div>
            <strong style="font-size:15px;color:#fda4af">+${earnedCores.toLocaleString()}</strong>
          </div>
          <div style="background:rgba(15,23,42,.88);border:1px solid #334155;border-radius:8px;padding:11px 8px;text-align:center">
            <div>${cIc('sample', 24)}</div>
            <div style="font-size:10.5px;color:#94a3b8;margin-top:4px">연구 샘플</div>
            <strong style="font-size:15px;color:#6ee7b7">+${earnedSamples.toLocaleString()}</strong>
          </div>
          <div style="background:rgba(15,23,42,.88);border:1px solid #334155;border-radius:8px;padding:11px 8px;text-align:center">
            <div>${cIc('blueprint', 24)}</div>
            <div style="font-size:10.5px;color:#94a3b8;margin-top:4px">장비 설계도</div>
            <strong style="font-size:15px;color:#93c5fd">+${earnedBp.toLocaleString()}</strong>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:2px">
          <button id="retryRaidBtn" class="gold" style="padding:12px 14px;font-size:14px">재출격</button>
          <button id="goRaidHangarBtn" class="sec" style="padding:12px 14px;font-size:14px">복귀</button>
        </div>
      `;
      overlay.classList.remove('hidden');
      $('retryRaidBtn').addEventListener('click', () => { overlay.classList.remove('crash-result-mode'); panel.classList.remove('crash-result-panel', 'victory'); G = null; if (glRenderer) { try { glRenderer.clear(); } catch (_) { glRenderer = null; } } activeTab = 'raid'; openRaidLoadoutModal(); });
      $('goRaidHangarBtn').addEventListener('click', () => { overlay.classList.remove('crash-result-mode'); panel.classList.remove('crash-result-panel', 'victory'); G = null; toggleTestDrawer(false); if (glRenderer) { try { glRenderer.clear(); } catch (_) { glRenderer = null; } } activeTab = 'raid'; renderHangar(); });
      return;
    }

    const rewM = G.diff.rewM * (victory ? 1.5 : 1.0) * boosterM;
    const earnedSamples = Math.max(15, Math.round((G.scrap * 0.65 + G.elapsed * 0.24 + G.kills * 0.55) * rewM));
    const earnedBp = Math.max(1, Math.round((G.elapsed / 115 + (victory ? 6 : 0)) * G.diff.rewM));
    const earnedAccXp = Math.max(30, Math.round((G.elapsed * 0.42 + G.kills * 0.85 + (victory ? 220 : 0)) * rewM));
    SAVE.samples += earnedSamples;
    SAVE.blueprints += earnedBp;
    SAVE.accountXp = (SAVE.accountXp || 0) + earnedAccXp;
    while (SAVE.accountXp >= accountXpNeed(SAVE.accountLv)) {
      SAVE.accountXp -= accountXpNeed(SAVE.accountLv);
      SAVE.accountLv++;
    }

    if (G.endless) {
      const score = Math.round(G.elapsed * 240 + G.kills * 95 + G.level * 500);
      if (score > (SAVE.endlessBestScore || 0)) {
        SAVE.endlessBestScore = score;
        SAVE.endlessBestSec = Math.max(SAVE.endlessBestSec || 0, Math.floor(G.elapsed));
      }
    }

    let droppedItem = null;
    if (victory || G.elapsed >= 180) {
      const slot = EQ_SLOTS[Math.floor(Math.random() * EQ_SLOTS.length)].id;
      const grade = rollNormalGrade();
      droppedItem = makeItem(slot, grade, 1);
      SAVE.inventory.push(droppedItem);
    }
    if (victory && !G.endless) {
      for (let d = 0; d <= G.diff.id; d++) {
        SAVE.cleared[`${G.stageIdx}_${d}`] = true;
      }
    }
    checkAndGrantDifficultyChassis();
    syncCodexFromOwned();
    persistSave();

    const rewardCards = [
      `<div style="background:rgba(15,23,42,.88);border:1px solid #334155;border-radius:8px;padding:11px 8px;text-align:center">
        <div>${cIc('sample', 24)}</div>
        <div style="font-size:10.5px;color:#94a3b8;margin-top:4px">연구 샘플</div>
        <strong style="font-size:15px;color:#6ee7b7">+${earnedSamples.toLocaleString()}</strong>
      </div>`,
      `<div style="background:rgba(15,23,42,.88);border:1px solid #334155;border-radius:8px;padding:11px 8px;text-align:center">
        <div>${cIc('blueprint', 24)}</div>
        <div style="font-size:10.5px;color:#94a3b8;margin-top:4px">장비 설계도</div>
        <strong style="font-size:15px;color:#93c5fd">+${earnedBp.toLocaleString()}</strong>
      </div>`,
      `<div style="background:rgba(15,23,42,.88);border:1px solid #334155;border-radius:8px;padding:11px 8px;text-align:center">
        <div>${cIc('scrap', 24)}</div>
        <div style="font-size:10.5px;color:#94a3b8;margin-top:4px">회수 고철</div>
        <strong style="font-size:15px;color:#fde68a">+${(G.scrap || 0).toLocaleString()}</strong>
      </div>`
    ];

    panel.innerHTML = `
      <div style="text-align:center">
        <div class="eyebrow" style="color:${victory ? '#7dd3fc' : '#fda4af'};letter-spacing:.14em;margin-bottom:4px">${victory ? 'MISSION ACCOMPLISHED' : 'COCKPIT IMPACT · SIGNAL LOST'}</div>
        <h1 style="font-size:22px;margin:0;color:${victory ? '#f8fafc' : '#fecdd3'}">${victory ? '작전 목표 달성' : (retreated ? '작전 철수' : '작전 종료')}</h1>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
        ${rewardCards.join('')}
      </div>
      ${droppedItem ? `<div style="display:flex;align-items:center;justify-content:center;gap:7px;background:rgba(15,23,42,.88);border:1px solid #334155;border-radius:8px;padding:8px 10px">
        ${UI.equipIconHtml(droppedItem.slot, droppedItem.attr, droppedItem.grade, droppedItem.isSPlus, 24)}
        <strong style="font-size:12px;color:#f8fafc">${droppedItem.name}</strong>
      </div>` : ''}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:2px">
        <button id="retryBtn" class="gold" style="padding:12px 14px;font-size:14.5px">재출격</button>
        <button id="goHangarBtn" class="sec" style="padding:12px 14px;font-size:14.5px">복귀</button>
      </div>
    `;
    overlay.classList.remove('hidden');
    $('retryBtn').addEventListener('click', () => startRun(false, !!G.endless));
    $('goHangarBtn').addEventListener('click', () => { overlay.classList.remove('crash-result-mode'); panel.classList.remove('crash-result-panel', 'victory'); G = null; toggleTestDrawer(false); if (glRenderer) { try { glRenderer.clear(); } catch (_) { glRenderer = null; } } renderHangar(); });
  }

  // ===========================================================================
  // 9. Tactical Armory Hangar UI (design-taste-frontend Anti-Slop System)
  // ===========================================================================
  const FIRST_BUY_PACKS = [
    { id: 'fb3900',  priceWon: 3900,  title: '초회 선봉 보급 패키지',       tag: '1회 한정 · 초회 입문', crystals: 12000,  samples: 10000,  blueprints: 0,    tickets: 0, bonusSPlusWeapon: true,  booster: false, desc: '12,000 크리스탈 + S+ 주무기(랜덤 속성) 1정 + 연구 샘플 10,000' },
    { id: 'fb9900',  priceWon: 9900,  title: '초회 전술 기동 패키지',       tag: '1회 한정 · S+ 선택권', crystals: 35000,  samples: 0,      blueprints: 150,  tickets: 1, bonusSPlusWeapon: false, booster: false, desc: '35,000 크리스탈 + S+ 장비 선택권 1매 + 장비 설계도 150' },
    { id: 'fb39000', priceWon: 39000, title: '초회 기갑 사단장 패키지',     tag: '1회 한정 · 영구 보상 +30%', crystals: 145000, samples: 50000,  blueprints: 350,  tickets: 2, bonusSPlusWeapon: false, booster: true,  desc: '145,000 크리스탈 + S+ 장비 선택권 2매 + 샘플 50,000 · 설계도 350 + 영구 전투보상 +30%' },
    { id: 'fb99000', priceWon: 99000, title: '초회 최고사령부 결전 패키지', tag: '1회 한정 · 최고 효율', crystals: 380000, samples: 150000, blueprints: 1000, tickets: 5, bonusSPlusWeapon: false, booster: true,  desc: '380,000 크리스탈 + S+ 장비 선택권 5매 + 샘플 150,000 · 설계도 1,000 + 영구 전투보상 +30%' }
  ];

  const REGULAR_CRYSTAL_PACKS = [
    { id: 'reg5k',   crystals: 5000,   priceWon: 5500,   title: '5,000 크리스탈 보급' },
    { id: 'reg25k',  crystals: 25000,  priceWon: 27500,  title: '25,000 크리스탈 보급' },
    { id: 'reg50k',  crystals: 50000,  priceWon: 55000,  title: '50,000 크리스탈 보급' },
    { id: 'reg100k', crystals: 100000, priceWon: 109000, title: '100,000 크리스탈 보급' }
  ];

  const FREE_CURRENCY_EXCHANGES = [
    { id: 'ex_smp_s', costCrystals: 500,  samples: 5000,  blueprints: 0,   title: '연구 샘플 5,000 교환',    sub: '단품 물자 보급' },
    { id: 'ex_smp_l', costCrystals: 2000, samples: 22000, blueprints: 0,   title: '연구 샘플 22,000 교환',   sub: '대량 교환 +10%' },
    { id: 'ex_bp_s',  costCrystals: 500,  samples: 0,     blueprints: 35,  title: '장비 설계도 35장 교환',    sub: '단품 도면 보급' },
    { id: 'ex_bp_l',  costCrystals: 2000, samples: 0,     blueprints: 155, title: '장비 설계도 155장 교환',   sub: '대량 교환 +10%' }
  ];

  const FREE_RESOURCE_BUNDLES = [
    { id: 'fr_pkg_1', costCrystals: 1500,  samples: 16000,  blueprints: 85,  title: '현장 정비 물자 소형 패키지', desc: '연구 샘플 16,000 + 장비 설계도 85장 합본' },
    { id: 'fr_pkg_2', costCrystals: 4500,  samples: 54000,  blueprints: 290, title: '군수 정비 물자 중형 패키지', desc: '연구 샘플 54,000 + 장비 설계도 290장 합본' },
    { id: 'fr_pkg_3', costCrystals: 12000, samples: 165000, blueprints: 920, title: '기갑창 종합 물자 대형 패키지', desc: '연구 샘플 165,000 + 장비 설계도 920장 합본' }
  ];

  // Stage 1 ~ Stage 10 Battle Pass: Free = 3,000💎 × 10 (30,000💎); Paid (₩19,000) = 300,000💎 equivalent total value
  // (180,000💎 direct crystals + 2× S+ Selector Tickets [60,000💎 value] + 300,000 Samples & 2,100 Blueprints [60,000💎 value] = 300,000💎!)
  const BATTLE_PASS_TIERS = [
    { stageIdx: 0, step: 1,  freeGems: 3000, paidGems: 15000, paidSamples: 25000, paidBp: 180, paidTickets: 0 },
    { stageIdx: 1, step: 2,  freeGems: 3000, paidGems: 15000, paidSamples: 25000, paidBp: 180, paidTickets: 0 },
    { stageIdx: 2, step: 3,  freeGems: 3000, paidGems: 15000, paidSamples: 30000, paidBp: 200, paidTickets: 0 },
    { stageIdx: 3, step: 4,  freeGems: 3000, paidGems: 15000, paidSamples: 30000, paidBp: 200, paidTickets: 0 },
    { stageIdx: 4, step: 5,  freeGems: 3000, paidGems: 20000, paidSamples: 35000, paidBp: 240, paidTickets: 1 },
    { stageIdx: 5, step: 6,  freeGems: 3000, paidGems: 17500, paidSamples: 30000, paidBp: 200, paidTickets: 0 },
    { stageIdx: 6, step: 7,  freeGems: 3000, paidGems: 17500, paidSamples: 30000, paidBp: 200, paidTickets: 0 },
    { stageIdx: 7, step: 8,  freeGems: 3000, paidGems: 17500, paidSamples: 30000, paidBp: 220, paidTickets: 0 },
    { stageIdx: 8, step: 9,  freeGems: 3000, paidGems: 17500, paidSamples: 30000, paidBp: 220, paidTickets: 0 },
    { stageIdx: 9, step: 10, freeGems: 3000, paidGems: 30000, paidSamples: 35000, paidBp: 260, paidTickets: 1 }
  ];

  const GEAR_CODEX_TIERS = [
    { key: 'c',     label: 'C 등급',    grade: 0,  isSPlus: false, gems: 100,  weaponOnly: false },
    { key: 'b',     label: 'B 등급',    grade: 1,  isSPlus: false, gems: 200,  weaponOnly: false },
    { key: 'a',     label: 'A 등급',    grade: 2,  isSPlus: false, gems: 400,  weaponOnly: false },
    { key: 's',     label: 'S 등급',    grade: 3,  isSPlus: false, gems: 800,  weaponOnly: false },
    { key: 'splus', label: 'S+ 등급',   grade: 3,  isSPlus: true,  gems: 1400, weaponOnly: false },
    { key: 'ss',    label: 'SS 등급',   grade: 6,  isSPlus: false, gems: 1900, weaponOnly: false },
    { key: 'ur',    label: 'UR 등급',   grade: 10, isSPlus: false, gems: 2500, weaponOnly: false },
    { key: 'urpp',  label: 'UR++ 등급', grade: 11, isSPlus: true,  gems: 3000, weaponOnly: true  }
  ];

  let codexSectionTab = 'gear';

  function isStageClearedAnyDiff(stageIdx) {
    return DIFFS.some(d => !!(SAVE.cleared && SAVE.cleared[`${stageIdx}_${d.id}`]));
  }

  function isStageUnlocked(stageIdx) {
    const idx = Number(stageIdx) || 0;
    if (idx <= 0) return true;
    if (!IS_MOBILE_ENV && testModeActive) return true;
    return isStageClearedAnyDiff(idx - 1);
  }

  function getMaxUnlockedStageIdx() {
    let maxIdx = 0;
    for (let i = 1; i < STAGES.length; i++) {
      if (isStageUnlocked(i)) maxIdx = i;
      else break;
    }
    return maxIdx;
  }

  function buildCodexEntries() {
    syncCodexFromOwned();
    const entries = [];
    // 1. Gear Codex (6 slots × 7 grades + weapon UR++ = 43 entries, 100 ~ 3,000💎)
    for (const sl of EQ_SLOTS) {
      for (const gt of GEAR_CODEX_TIERS) {
        if (gt.weaponOnly && sl.id !== 'weapon') continue;
        const k = `${sl.id}__${gt.key}`;
        const claimKey = `gear:${k}`;
        entries.push({
          section: 'gear', claimKey, id: k,
          title: `${sl.name} [${gt.label}]`,
          sub: gt.weaponOnly ? '강습 레이드 상위권·코어 전용 무기 (7속성 랜덤)' : `${sl.bonusDesc}`,
          gems: gt.gems,
          seen: !!(SAVE.codexSeen.gear && SAVE.codexSeen.gear[k]),
          claimed: !!SAVE.codexClaimed[claimKey],
          slot: sl.id, grade: gt.grade, isSPlus: gt.isSPlus
        });
      }
    }
    // 2. Enemy Codex (24 archetypes, 100💎 each)
    for (const et of Object.values(ENEMY_TYPES)) {
      const claimKey = `enemy:${et.id}`;
      entries.push({
        section: 'enemy', claimKey, id: et.id,
        title: et.name,
        sub: et.desc,
        gems: 100,
        seen: !!(SAVE.codexSeen.enemy && SAVE.codexSeen.enemy[et.id]),
        claimed: !!SAVE.codexClaimed[claimKey]
      });
    }
    // 3. Normal Traits (Attack 28 + Support 28 = 56, 100💎 each)
    for (const t of ATTACK_TRAITS) {
      const claimKey = `trait:${t.id}`;
      entries.push({
        section: 'trait', kind: 'atk', attr: t.attr, claimKey, id: t.id,
        title: t.name, sub: t.desc, partnerText: `${SUP_BY_ID[t.partner].name} → ${t.evoName}`,
        gems: 100,
        seen: !!(SAVE.codexSeen.trait && SAVE.codexSeen.trait[t.id]),
        claimed: !!SAVE.codexClaimed[claimKey]
      });
    }
    for (const t of SUPPORT_TRAITS) {
      const claimKey = `trait:${t.id}`;
      entries.push({
        section: 'trait', kind: 'sup', attr: t.attr, claimKey, id: t.id,
        title: t.name, sub: `${t.stat} — ${t.desc}`, partnerText: `${ATK_BY_ID[t.partner].name} → ${ATK_BY_ID[t.partner].evoName}`,
        gems: 100,
        seen: !!(SAVE.codexSeen.trait && SAVE.codexSeen.trait[t.id]),
        claimed: !!SAVE.codexClaimed[claimKey]
      });
    }
    // 4. Transcend Fusions (7 fusions, 1,000💎 each)
    for (const tf of TRANSCEND_FUSIONS) {
      const claimKey = `transcend:${tf.id}`;
      entries.push({
        section: 'transcend', attr: tf.attr, claimKey, id: tf.id,
        title: tf.name, sub: tf.desc, recipeLabel: tf.recipeLabel,
        gems: 1000,
        seen: !!(SAVE.codexSeen.transcend && SAVE.codexSeen.transcend[tf.id]),
        claimed: !!SAVE.codexClaimed[claimKey]
      });
    }
    // 5. Chassis Codex (13 chassis, 300 ~ 3,000💎)
    for (const ch of CHASSIS) {
      const claimKey = `chassis:${ch.id}`;
      entries.push({
        section: 'chassis', claimKey, id: ch.id, ch,
        title: ch.name, sub: ch.desc,
        gems: ch.codexGems || 1000,
        seen: !!(SAVE.codexSeen.chassis && SAVE.codexSeen.chassis[ch.id]),
        claimed: !!SAVE.codexClaimed[claimKey]
      });
    }
    return entries;
  }

  function getUnclaimedCounts() {
    const codexAll = buildCodexEntries();
    const codexReady = codexAll.filter(e => e.seen && !e.claimed);
    let passReady = 0;
    for (const tier of BATTLE_PASS_TIERS) {
      if (isStageClearedAnyDiff(tier.stageIdx)) {
        if (!SAVE.battlePassFreeClaimed[tier.step]) passReady++;
        if (SAVE.battlePassPaid && !SAVE.battlePassPaidClaimed[tier.step]) passReady++;
      }
    }
    const unreadMail = (SAVE.mailbox || []).filter(m => !m.claimed).length;
    return { codexReadyCount: codexReady.length, codexReadyGems: codexReady.reduce((s, e) => s + e.gems, 0), passReady, unreadMail };
  }

  // ★ Interactive Large 3D Chassis Studio Preview Modal
  function openChassis3DPreviewModal(initialId) {
    let curId = CHASSIS.some(c => c.id === initialId) ? initialId : (SAVE.selChassis || 'vanguard');
    let modalEvo = hangarEvoPreview;
    let modalAutoRot = true;
    let modalWepMode = 'equipped'; // 'equipped' | 'urpp_aoe' | attrId

    const drawModal = (resetCam = false) => {
      const idx = Math.max(0, CHASSIS.findIndex(c => c.id === curId));
      const ch = CHASSIS[idx] || CHASSIS[0];
      const owned = (SAVE.unlockedChassis || ['vanguard']).includes(ch.id);
      let previewWep = SAVE.equipped && SAVE.equipped.weapon;
      if (modalWepMode !== 'equipped') {
        const isUrpp = modalWepMode.startsWith('urpp_');
        const attr = isUrpp ? modalWepMode.slice(5) : modalWepMode;
        previewWep = { slot: 'weapon', attr, grade: isUrpp ? 11 : 6, isSPlus: true };
      }
      const wepBtns = [
        `<button class="tab-btn ${modalWepMode === 'equipped' ? 'active' : ''}" data-mwep="equipped" style="padding:4px 8px;font-size:11px">현재 장착 주포</button>`,
        ...EQ_ATTRS.map(a => `<button class="tab-btn ${modalWepMode === 'urpp_' + a.id ? 'active' : ''}" data-mwep="urpp_${a.id}" style="padding:4px 8px;font-size:11px">UR++ ${a.label}</button>`)
      ].join('');

      panel.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
          <div style="display:flex;align-items:center;gap:8px">
            ${UI.chassisTierBadgeHtml(ch.grade)}
            <h2 style="margin:0;font-size:18px">${ch.name} — 3D 뷰어</h2>
          </div>
          <div style="display:flex;gap:6px">
            <button id="m3dPrevCh" class="sec" style="padding:5px 10px;font-size:11.5px">◀ 이전 기체</button>
            <button id="m3dNextCh" class="sec" style="padding:5px 10px;font-size:11.5px">다음 기체 ▶</button>
            <button id="m3dCloseBtn" class="gold" style="padding:5px 12px;font-size:11.5px">닫기</button>
          </div>
        </div>
        <div id="modalTankPreviewWrap">
          <div style="position:absolute;top:10px;left:12px;display:flex;gap:6px;z-index:2">
            <button id="m3dToggleRot" class="tab-btn ${modalAutoRot ? 'active' : ''}" style="padding:4px 10px;font-size:11px">자동 회전 ${modalAutoRot ? 'ON' : 'OFF'}</button>
            <button id="m3dResetCam" class="sec" style="padding:4px 10px;font-size:11px">시점 초기화</button>
          </div>
          <span style="position:absolute;bottom:8px;right:12px;font-size:11px;color:#8fa0b5;background:rgba(9,12,16,0.82);padding:3px 9px;border-radius:4px;border:1px solid #263345;pointer-events:none">드래그: 상하좌우 회전 · 휠: 확대/축소 (${idx + 1}/${CHASSIS.length})</span>
        </div>
        <div style="margin-bottom:8px">
          <div style="font-size:11px;color:#8fa0b5;margin-bottom:4px">주포 외형 시착 (기체별 맞춤 도색 & UR++ 크라운 실시간 반영)</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap">${wepBtns}</div>
        </div>
        <div class="card" style="cursor:default">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <div>
              <div style="font-size:12.5px;color:#eef2f7;margin-bottom:4px">${ch.desc}</div>
              <div style="font-size:11.5px;color:#8fa0b5">${(ch.perks || []).join(' · ')}</div>
            </div>
            <div>
              ${owned
                ? `<button id="m3dEquipChBtn" class="gold" ${SAVE.selChassis === ch.id ? 'disabled' : ''}>${SAVE.selChassis === ch.id ? '현재 탑승 중' : '이 기체 탑승하기'}</button>`
                : (ch.priceCrystals > 0
                  ? `<button id="m3dBuyChBtn" class="gold" ${(SAVE.crystals || 0) >= ch.priceCrystals ? '' : 'disabled'}>${ch.priceCrystals.toLocaleString()} 크리스탈로 해금</button>`
                  : `<span class="badge">${ch.unlockRule === 'easy_all' ? '쉬움 올클리어 해금' : '어려움 올클리어 해금'}</span>`)}
            </div>
          </div>
        </div>
      `;

      const M3D = window.SGR3D_HQ || window.MODELS3D;
      if ($('modalTankPreviewWrap') && M3D && typeof M3D.mountHangarTankPreview === 'function') {
        try {
          M3D.mountHangarTankPreview($('modalTankPreviewWrap'), {
            studioModal: true,
            heightPx: 300,
            chassisId: ch.id,
            evoPreview: false,
            autoRotate: modalAutoRot,
            resetView: resetCam,
            weaponItem: previewWep
          });
        } catch (modalPrevErr) {
          console.warn('[SGR Modal Preview Error]', modalPrevErr);
        }
      }

      $('m3dCloseBtn').addEventListener('click', () => renderHangar());
      $('m3dPrevCh').addEventListener('click', () => { curId = CHASSIS[(idx - 1 + CHASSIS.length) % CHASSIS.length].id; drawModal(true); });
      $('m3dNextCh').addEventListener('click', () => { curId = CHASSIS[(idx + 1) % CHASSIS.length].id; drawModal(true); });
      $('m3dToggleRot').addEventListener('click', () => { modalAutoRot = !modalAutoRot; drawModal(false); });
      $('m3dResetCam').addEventListener('click', () => drawModal(true));
      panel.querySelectorAll('[data-mwep]').forEach(b => b.addEventListener('click', () => { modalWepMode = b.dataset.mwep; drawModal(false); }));
      if ($('m3dEquipChBtn')) $('m3dEquipChBtn').addEventListener('click', () => {
        SAVE.selChassis = ch.id; hangarPreviewChassisId = null; persistSave(); renderHangar();
      });
      if ($('m3dBuyChBtn')) $('m3dBuyChBtn').addEventListener('click', () => {
        enforceTestInfiniteGems();
        if ((SAVE.crystals || 0) < ch.priceCrystals) return;
        if (!testModeActive) SAVE.crystals -= ch.priceCrystals;
        if (!SAVE.unlockedChassis.includes(ch.id)) SAVE.unlockedChassis.push(ch.id);
        recordCodexDiscovery('chassis', ch.id);
        SAVE.selChassis = ch.id;
        persistSave(); playSfx('evo');
        showToast(`[${ch.grade}] ${ch.name} 해금 및 탑승 완료`, 2800);
        drawModal(false);
      });
    };
    drawModal(true);
  }

  // ★ Firebase / Cloud Server Settings & Sync Diagnostic Modal
  function openCloudServerModal() {
    const cloud = window.SGR_CLOUD;
    const fb = (cloud && cloud.state && cloud.state.firebaseCfg) || { databaseURL: '', apiKey: '', projectId: '' };
    const statusLbl = cloud ? cloud.statusBadgeText() : 'OFFLINE';
    const uid = (cloud && cloud.getOrCreateUid) ? cloud.getOrCreateUid() : '-';
    const syncTime = (cloud && cloud.state.lastSyncAt) ? new Date(cloud.state.lastSyncAt).toLocaleTimeString('ko-KR') : '동기화 대기';
    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px">
        <div>
          <div class="eyebrow">CLOUD & FIREBASE DATA SYNC</div>
          <h1 style="margin:2px 0 0">실시간 서버 연동 설정 (${statusLbl})</h1>
        </div>
        <button id="closeCloudCfgBtn" class="sec">닫기</button>
      </div>
      <div class="stat-banner">
        <span class="stat-chip">연동 모드: <strong style="color:#4ade80">${statusLbl}</strong></span>
        <span class="stat-chip">지휘관 UID: <code>${uid}</code></span>
        <span class="stat-chip">최근 동기화: <strong>${syncTime}</strong></span>
      </div>
      <div class="card" style="cursor:default;margin-bottom:10px">
        <h3 style="margin-bottom:4px">1. 내장 실시간 SQLite 클라우드 서버 (/api/*)</h3>
        <p><code>install_on_phone_now.sh</code> 또는 <code>python3 server/sgr_backend_server.py</code>로 실행 시 별도 설정 없이 세이브·상점 밸런스·실시간 서버 랭킹·우편함 데이터가 SQLite DB 서버에서 실시간으로 수신 및 저장됩니다.</p>
      </div>
      <div class="card" style="cursor:default">
        <h3 style="margin-bottom:6px">2. Google Firebase Realtime Database 직접 연동 (선택)</h3>
        <p style="margin-bottom:8px">Firebase 콘솔의 Realtime Database URL과 Web API Key를 입력하면 내장 서버 대신 Google Firebase 클라우드로 즉시 전환됩니다.</p>
        <div style="display:flex;flex-direction:column;gap:8px">
          <input id="fbDbUrlInput" type="text" placeholder="Firebase Database URL (예: https://your-project-default-rtdb.firebaseio.com)" value="${fb.databaseURL || ''}" style="background:#090c10;border:1px solid #36465e;color:#f0f4f8;padding:8px 10px;border-radius:6px;font-size:12px" />
          <input id="fbApiKeyInput" type="text" placeholder="Firebase Web API Key (익명 인증 사용 시 입력, 선택 사항)" value="${fb.apiKey || ''}" style="background:#090c10;border:1px solid #36465e;color:#f0f4f8;padding:8px 10px;border-radius:6px;font-size:12px" />
          <div class="row" style="margin-top:4px">
            <button id="saveFbCfgBtn" class="gold">Firebase 연동 저장 및 즉시 서버 동기화</button>
            <button id="forceCloudPullBtn" class="sec">지금 서버 데이터 강제 새로고침</button>
            <button id="clearFbCfgBtn" class="sec">기본 서버(/api)로 복원</button>
          </div>
        </div>
      </div>
    `;
    $('closeCloudCfgBtn').addEventListener('click', () => renderHangar());
    $('saveFbCfgBtn').addEventListener('click', async () => {
      if (!cloud) return;
      const dbUrl = ($('fbDbUrlInput').value || '').trim();
      const apiKey = ($('fbApiKeyInput').value || '').trim();
      cloud.saveFirebaseOverride({ databaseURL: dbUrl, apiKey, projectId: '' });
      await hydrateFromCloudServer(true);
      showToast(`클라우드 서버 재연결 완료: ${cloud.statusBadgeText()}`, 2600);
      openCloudServerModal();
    });
    $('forceCloudPullBtn').addEventListener('click', async () => {
      if (!cloud) return;
      await cloud.pushSaveNow(SAVE, buildMyCloudRankingPayload());
      await hydrateFromCloudServer(false);
      showToast('서버 실시간 데이터 동기화 완료', 2200);
      openCloudServerModal();
    });
    $('clearFbCfgBtn').addEventListener('click', async () => {
      if (!cloud) return;
      cloud.saveFirebaseOverride(null);
      cloud.state.firebaseCfg = { apiKey: '', databaseURL: '', projectId: '' };
      await hydrateFromCloudServer(true);
      openCloudServerModal();
    });
  }

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function isCurrentAccountBanned() {
    const ban = window.SGR_CLOUD && window.SGR_CLOUD.state && window.SGR_CLOUD.state.banInfo;
    if (!ban || !ban.banned) return false;
    if (ban.banUntil > 0 && Date.now() >= ban.banUntil) {
      ban.banned = false;
      return false;
    }
    return true;
  }

  function renderBannedAccountScreen() {
    const cloud = window.SGR_CLOUD;
    const ban = (cloud && cloud.state && cloud.state.banInfo) || { reason: '운영 정책 위반', banUntil: 0, permanent: true };
    const uid = (cloud && cloud.state && cloud.state.uid) || '';
    const auth = (cloud && cloud.state && cloud.state.auth) || { provider: 'guest', email: '' };
    if (G) { G = null; }
    paused = true;
    const untilLabel = (ban.banUntil && ban.banUntil > 0)
      ? `${new Date(ban.banUntil).toLocaleString()} 까지`
      : '영구 이용 제한';

    panel.innerHTML = `
      <div style="max-width:620px;margin:auto;width:100%;background:var(--bg-surface);border:1px solid #991b1b;border-top:3px solid #e5484d;border-radius:var(--r-lg);padding:22px 24px">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
          <span class="rbadge" style="background:#2c1215;border-color:#e5484d;color:#fca5a5">이용 제한 계정</span>
          <strong style="font-size:18px;color:#f8fafc">계정 이용이 제한되었습니다</strong>
        </div>
        <p class="sub" style="margin-bottom:14px">운영 정책에 따라 현재 계정의 게임 접속이 제한된 상태입니다. 이의 신청이 필요한 경우 아래 문의하기를 이용해 주세요.</p>
        <div style="background:var(--bg-canvas);border:1px solid var(--line-subtle);border-radius:var(--r-md);padding:12px 14px;font-size:12.5px;display:flex;flex-direction:column;gap:6px;margin-bottom:16px">
          <div><span style="color:#8fa0b5">제한 사유:</span> <strong style="color:#fca5a5">${escHtml(ban.reason || '운영 정책 위반')}</strong></div>
          <div><span style="color:#8fa0b5">제한 기간:</span> <strong style="color:#f3c669">${escHtml(untilLabel)}</strong></div>
          <div><span style="color:#8fa0b5">계정 정보:</span> <strong>${escHtml(SAVE.commanderName || '지휘관')}</strong> (${auth.provider === 'guest' ? '게스트' : escHtml(auth.provider.toUpperCase() + ' · ' + auth.email)})</div>
          <div><span style="color:#8fa0b5">계정 식별자:</span> <code style="color:#9fb0c4">${escHtml(uid)}</code></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button id="banAppealInqBtn" class="gold" style="flex:1">이의 신청 · 문의하기</button>
          <button id="banRecheckBtn" class="sec">상태 다시 확인</button>
          <button id="banSwitchAccBtn" class="sec">다른 계정 로그인</button>
        </div>
      </div>
    `;
    overlay.classList.remove('hidden');
    $('banAppealInqBtn').addEventListener('click', () => openInquiryModal('write', false, 'ban_appeal'));
    $('banRecheckBtn').addEventListener('click', async () => {
      await hydrateFromCloudServer(true);
      if (!isCurrentAccountBanned()) {
        showToast('계정 이용 제한이 해제되었습니다.', 2400);
        renderHangar();
      } else {
        showToast('현재 계정 이용 제한이 유지 중입니다.', 2200);
        renderBannedAccountScreen();
      }
    });
    $('banSwitchAccBtn').addEventListener('click', () => openAccountAuthModal(false));
  }

  window.__SGR_ON_BAN_DETECTED = function () {
    renderBannedAccountScreen();
  };

  window.__SGR_ON_SERVER_MAIL = function (newMailList) {
    if (!Array.isArray(newMailList) || !newMailList.length) return;
    if (!Array.isArray(SAVE.mailbox)) SAVE.mailbox = [];
    const existing = new Set(SAVE.mailbox.map(m => m.id));
    let added = 0;
    for (const sm of newMailList) {
      if (sm && sm.id && !existing.has(sm.id)) {
        SAVE.mailbox.unshift(sm);
        existing.add(sm.id);
        added++;
      }
    }
    if (added > 0) {
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (_) {}
    }
  };

  // ★ Google Email & Apple Account Login / Guest Linking Modal
  function openAccountAuthModal(returnToInGameSettings = false) {
    const cloud = window.SGR_CLOUD;
    const st = cloud ? cloud.state : { uid: 'local', auth: { provider: 'guest', email: '' } };
    let selectedProvider = (st.auth && (st.auth.provider === 'google' || st.auth.provider === 'apple')) ? st.auth.provider : 'google';

    const googleSvg = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M21.8 12.23c0-.72-.06-1.4-.19-2.05H12v3.88h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.47Z" fill="#4285F4"/><path d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.98-3.46.98-2.66 0-4.92-1.8-5.73-4.22H2.86v2.64A10 10 0 0 0 12 22Z" fill="#34A853"/><path d="M6.27 13.73A6.02 6.02 0 0 1 5.95 12c0-.6.11-1.18.32-1.73V7.63H2.86A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.37l3.2-2.64Z" fill="#FBBC05"/><path d="M12 5.98c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.06 2.93 14.75 2 12 2A10 10 0 0 0 2.86 7.63l3.41 2.64C7.08 7.78 9.34 5.98 12 5.98Z" fill="#EA4335"/></svg>`;
    const appleSvg = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M16.37 12.66c.02 2.22 1.95 2.96 1.97 2.97-.02.05-.31 1.06-1.02 2.1-.61.9-1.25 1.8-2.25 1.82-.98.02-1.3-.58-2.43-.58-1.12 0-1.48.56-2.41.6-.96.04-1.7-.97-2.32-1.86-1.26-1.83-2.23-5.16-.93-7.41.64-1.12 1.79-1.83 3.04-1.85.95-.02 1.85.64 2.43.64.58 0 1.67-.79 2.81-.67.48.02 1.82.19 2.68 1.45-.07.04-1.6.93-1.57 2.79ZM14.52 7.2c.52-.63.87-1.5.77-2.37-.75.03-1.66.5-2.2 1.13-.48.55-.9 1.44-.79 2.29.84.06 1.7-.42 2.22-1.05Z"/></svg>`;

    const drawAuth = () => {
      const curAuth = (cloud && cloud.state && cloud.state.auth) || { provider: 'guest', email: '' };
      const isLinked = curAuth.provider === 'google' || curAuth.provider === 'apple';
      const providerLabel = curAuth.provider === 'google' ? 'Google 이메일 연동됨' : (curAuth.provider === 'apple' ? 'Apple 계정 연동됨' : '게스트 계정 (미연동)');

      panel.innerHTML = `
        <div style="max-width:640px;margin:auto;width:100%">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px">
            <div>
              <h1 style="margin:0;font-size:18px">계정 로그인 · 데이터 연동</h1>
              <p class="sub" style="margin:2px 0 0">Google 이메일 또는 Apple 로그인으로 기기 변경 시에도 데이터를 안전하게 보호하세요.</p>
            </div>
            <button id="closeAuthModalBtn" class="sec">닫기</button>
          </div>

          <div class="card" style="cursor:default;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;border-color:${isLinked ? '#2ea043' : 'var(--line-strong)'}">
            <div>
              <div style="display:flex;align-items:center;gap:6px;margin-bottom:3px">
                <span class="badge" style="color:${isLinked ? '#86efac' : '#f3c669'};border-color:${isLinked ? '#2ea043' : '#8a6220'}">${providerLabel}</span>
                <strong style="font-size:13.5px;color:#f8fafc">${escHtml(SAVE.commanderName || '지휘관')} (Lv.${SAVE.accountLv || 1})</strong>
              </div>
              <div style="font-size:11.5px;color:#9fb0c4">${isLinked ? `연동 계정: <strong style="color:#eef2f7">${escHtml(curAuth.email)}</strong>` : '현재 기기에만 저장된 게스트 상태입니다. 아래에서 계정을 연동하세요.'}</div>
            </div>
            ${isLinked ? `<button id="logoutGuestBtn" class="danger" style="padding:6px 11px;font-size:11.5px">로그아웃</button>` : ''}
          </div>

          <div class="card" style="cursor:default;padding:14px">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px">
              <button type="button" id="pickGoogleBtn" class="${selectedProvider === 'google' ? 'tab-btn active' : 'sec'}" style="padding:10px 12px;font-size:13px;background:${selectedProvider === 'google' ? '#162336' : '#fff'};color:${selectedProvider === 'google' ? '#f8fafc' : '#111827'};border-color:${selectedProvider === 'google' ? '#3898ec' : '#cbd5e1'}">
                ${googleSvg} <span>Google 이메일 로그인</span>
              </button>
              <button type="button" id="pickAppleBtn" class="${selectedProvider === 'apple' ? 'tab-btn active' : 'sec'}" style="padding:10px 12px;font-size:13px;background:${selectedProvider === 'apple' ? '#1c2430' : '#0b0d12'};color:#f8fafc;border-color:${selectedProvider === 'apple' ? '#f3c669' : '#36465e'}">
                ${appleSvg} <span>Apple로 로그인</span>
              </button>
            </div>

            <div style="display:flex;flex-direction:column;gap:9px">
              <div>
                <div style="font-size:11.5px;font-weight:700;color:#9fb0c4;margin-bottom:4px">${selectedProvider === 'google' ? 'Google 이메일 주소' : 'Apple ID 이메일 주소'}</div>
                <input id="oauthEmailInput" type="email" autocomplete="email" placeholder="${selectedProvider === 'google' ? 'example@gmail.com' : 'example@icloud.com'}" value="${escHtml(curAuth.provider === selectedProvider ? curAuth.email : '')}" style="width:100%;background:#090c10;border:1px solid #36465e;color:#f0f4f8;padding:9px 11px;border-radius:6px;font-size:13px" />
              </div>
              <div>
                <div style="font-size:11.5px;font-weight:700;color:#9fb0c4;margin-bottom:4px">지휘관 닉네임 (선택)</div>
                <input id="oauthNameInput" type="text" maxlength="12" placeholder="닉네임 (2~12자)" value="${escHtml(SAVE.commanderName || '')}" style="width:100%;background:#090c10;border:1px solid #36465e;color:#f0f4f8;padding:9px 11px;border-radius:6px;font-size:13px" />
              </div>
              ${!isLinked ? `<label style="display:flex;align-items:center;gap:7px;font-size:12px;color:#cbd5e1;cursor:pointer;margin-top:2px">
                <input id="oauthLinkGuestChk" type="checkbox" checked style="width:15px;height:15px;accent-color:#e09f3e" />
                <span>현재 게스트 플레이 데이터를 이 ${selectedProvider === 'google' ? 'Google' : 'Apple'} 계정에 그대로 연동하기</span>
              </label>` : ''}
              <button type="button" id="submitOAuthLoginBtn" class="gold" style="width:100%;padding:10px 14px;font-size:13.5px;margin-top:4px">
                ${selectedProvider === 'google' ? 'Google 계정으로 계속하기' : 'Apple 계정으로 계속하기'}
              </button>
            </div>
          </div>

          <div class="card" style="cursor:default;margin-top:10px;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <div>
              <strong style="font-size:12.8px;color:#f8fafc">약관 · 결제 복원 · 계정 탈퇴 관리</strong>
              <div style="font-size:11px;color:#94a3b8;margin-top:2px">개인정보 동의 내역 확인, 유료 구매 복원 및 계정 영구 삭제</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" id="authOpenLegalBtn" class="sec" style="padding:6px 10px;font-size:11.5px">약관 · 개인정보</button>
              <button type="button" id="authRestoreIapBtn" class="sec" style="padding:6px 10px;font-size:11.5px">구매 복원</button>
              <button type="button" id="authDeleteAccountBtn" class="danger" style="padding:6px 10px;font-size:11.5px">회원 탈퇴</button>
            </div>
          </div>
        </div>
      `;
      overlay.classList.remove('hidden');

      $('closeAuthModalBtn').addEventListener('click', () => {
        if (isCurrentAccountBanned()) { renderBannedAccountScreen(); return; }
        if (returnToInGameSettings && G && !G.over) openBuildBag();
        else renderHangar();
      });
      $('pickGoogleBtn').addEventListener('click', () => { selectedProvider = 'google'; drawAuth(); });
      $('pickAppleBtn').addEventListener('click', () => { selectedProvider = 'apple'; drawAuth(); });

      if ($('authOpenLegalBtn')) {
        $('authOpenLegalBtn').addEventListener('click', () => {
          if (window.SGR_COMPLIANCE_IAP) {
            window.SGR_COMPLIANCE_IAP.openLegalPolicyViewer(SAVE, 'privacy', () => persistSave());
          }
        });
      }
      if ($('authRestoreIapBtn')) {
        $('authRestoreIapBtn').addEventListener('click', () => runRestorePurchases());
      }
      if ($('authDeleteAccountBtn')) {
        $('authDeleteAccountBtn').addEventListener('click', () => {
          if (!window.SGR_COMPLIANCE_IAP) return;
          window.SGR_COMPLIANCE_IAP.openAccountDeletionModal(SAVE, {
            onDeleted: () => {
              G = null;
              paused = false;
              const fresh = defaultSave();
              Object.keys(SAVE).forEach(k => delete SAVE[k]);
              Object.assign(SAVE, fresh);
              window.__SGR_PROLOGUE_OPENED = false;
              try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
              renderHangar();
              showToast('회원 탈퇴 및 모든 계정 데이터 영구 삭제가 완료되었습니다.', 3200);
              maybeLaunchFirstPlayPrologueCartoon();
            }
          });
        });
      }

      if ($('logoutGuestBtn')) {
        $('logoutGuestBtn').addEventListener('click', async () => {
          if (!cloud || !cloud.logoutToNewGuest) return;
          await cloud.logoutToNewGuest();
          const fresh = makeDefaultSave();
          fresh.introCartoonSeen = true;
          Object.keys(SAVE).forEach(k => delete SAVE[k]);
          Object.assign(SAVE, fresh);
          try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (_) {}
          await hydrateFromCloudServer(true);
          showToast('로그아웃되어 새 게스트 계정으로 전환되었습니다.', 2600);
          renderHangar();
        });
      }

      $('submitOAuthLoginBtn').addEventListener('click', async () => {
        if (!cloud || !cloud.loginWithOAuth) return;
        const email = ($('oauthEmailInput').value || '').trim();
        const dispName = ($('oauthNameInput').value || '').trim();
        const linkGuest = $('oauthLinkGuestChk') ? !!$('oauthLinkGuestChk').checked : false;
        if (!email || email.indexOf('@') < 1 || email.lastIndexOf('.') < email.indexOf('@') + 2) {
          showToast('올바른 이메일 주소를 입력해 주세요.', 2400);
          return;
        }
        try {
          if (dispName.length >= 2) SAVE.commanderName = dispName.slice(0, 12);
          const res = await cloud.loginWithOAuth({
            provider: selectedProvider,
            email,
            displayName: SAVE.commanderName,
            linkGuest,
            saveData: SAVE,
            rankingSnapshot: typeof buildMyCloudRankingPayload === 'function' ? buildMyCloudRankingPayload() : null
          });
          if (res && res.banInfo && res.banInfo.banned) {
            renderBannedAccountScreen();
            return;
          }
          if (res && res.switchedAccount && res.save && typeof res.save === 'object') {
            const fresh = Object.assign(makeDefaultSave(), res.save);
            Object.keys(SAVE).forEach(k => delete SAVE[k]);
            Object.assign(SAVE, fresh);
            try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (_) {}
          }
          if (res && Array.isArray(res.serverMail)) {
            window.__SGR_ON_SERVER_MAIL(res.serverMail);
          }
          persistSave();
          playSfx('evo');
          const pTitle = selectedProvider === 'google' ? 'Google' : 'Apple';
          showToast(res.switchedAccount ? `${pTitle} 계정(${email}) 데이터를 불러왔습니다.` : `${pTitle} 계정(${email}) 연동이 완료되었습니다.`, 3000);
          if (returnToInGameSettings && G && !G.over) openBuildBag();
          else renderHangar();
        } catch (err) {
          showToast(err.message || '로그인 처리 중 오류가 발생했습니다.', 2800);
        }
      });
    };
    drawAuth();
  }

  // ★ Customer Inquiry Modal (버그 제보 / 건의·개선 / 계정·결제 / 내 문의 및 운영팀 답변 확인)
  function openInquiryModal(initialTab = 'write', returnToInGameSettings = false, presetCategory = 'bug') {
    const cloud = window.SGR_CLOUD;
    let curTab = initialTab;
    let selCat = presetCategory || 'bug';
    const CATS = [
      { id: 'bug', label: '버그 제보' },
      { id: 'suggest', label: '건의 · 개선' },
      { id: 'account', label: '계정 · 로그인' },
      { id: 'payment', label: '결제 · 보상' },
      { id: 'ban_appeal', label: '제재 이의신청' },
      { id: 'other', label: '기타' }
    ];
    const catLabelMap = Object.fromEntries(CATS.map(c => [c.id, c.label]));

    const drawInquiry = async () => {
      let list = (cloud && cloud.state && Array.isArray(cloud.state.inquiries)) ? cloud.state.inquiries : [];
      if (curTab === 'history' && cloud && cloud.fetchMyInquiries) {
        list = await cloud.fetchMyInquiries();
      }
      const answeredCnt = list.filter(i => i.status === 'answered').length;

      let contentHtml = '';
      if (curTab === 'write') {
        const catBtns = CATS.map(c =>
          `<button type="button" class="tab-btn ${selCat === c.id ? 'active' : ''}" data-iqcat="${c.id}">${c.label}</button>`
        ).join('');
        contentHtml = `
          <div class="card" style="cursor:default;padding:14px">
            <div style="font-size:11.5px;font-weight:700;color:#9fb0c4;margin-bottom:6px">문의 유형 선택</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">${catBtns}</div>
            <div style="margin-bottom:10px">
              <div style="font-size:11.5px;font-weight:700;color:#9fb0c4;margin-bottom:4px">제목</div>
              <input id="inqTitleInput" type="text" maxlength="80" placeholder="발생한 버그 현상이나 건의 제목을 입력해 주세요" style="width:100%;background:#090c10;border:1px solid #36465e;color:#f0f4f8;padding:9px 11px;border-radius:6px;font-size:12.8px" />
            </div>
            <div style="margin-bottom:12px">
              <div style="font-size:11.5px;font-weight:700;color:#9fb0c4;margin-bottom:4px">상세 내용</div>
              <textarea id="inqBodyInput" rows="5" maxlength="2000" placeholder="발생 상황, 스테이지/기체 정보 또는 건의하실 내용을 자세히 적어 주시면 확인 후 답변드리겠습니다." style="width:100%;background:#090c10;border:1px solid #36465e;color:#f0f4f8;padding:10px 11px;border-radius:6px;font-size:12.8px;resize:vertical;line-height:1.45"></textarea>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <span style="font-size:11px;color:#6e8096">지휘관: ${escHtml(SAVE.commanderName)} · Lv.${SAVE.accountLv} · 답변은 [내 문의 내역]에서 확인 가능</span>
              <button type="button" id="submitInquiryNowBtn" class="gold" style="padding:9px 18px;font-size:13px">문의 접수하기</button>
            </div>
          </div>
        `;
      } else {
        contentHtml = list.length ? `<div style="display:flex;flex-direction:column;gap:8px">` + list.map(item => {
          const isAns = item.status === 'answered';
          return `<div class="card" style="cursor:default;border-color:${isAns ? '#2ea043' : 'var(--line-subtle)'}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:5px">
              <div style="display:flex;gap:6px;align-items:center">
                <span class="badge" style="background:${isAns ? '#0f2618' : '#291d0e'};border-color:${isAns ? '#2ea043' : '#8a6220'};color:${isAns ? '#86efac' : '#f3c669'}">${isAns ? '답변 완료' : '답변 대기'}</span>
                <span class="badge">${escHtml(catLabelMap[item.category] || item.category)}</span>
                <strong style="font-size:13.2px;color:#f8fafc">${escHtml(item.title)}</strong>
              </div>
              <span style="font-size:11px;color:#6e8096">${escHtml(item.createdAt || '')}</span>
            </div>
            <div style="font-size:12px;color:#cbd5e1;white-space:pre-wrap;line-height:1.45;padding:6px 0">${escHtml(item.content)}</div>
            ${isAns ? `<div style="margin-top:6px;padding:9px 11px;background:#0c1713;border:1px solid #1f5133;border-left:3px solid #2ea043;border-radius:5px">
              <div style="display:flex;justify-content:space-between;font-size:11px;color:#86efac;font-weight:800;margin-bottom:3px"><span>사령부 운영팀 답변</span><span>${escHtml(item.repliedAt || '')}</span></div>
              <div style="font-size:12px;color:#eef2f7;white-space:pre-wrap;line-height:1.45">${escHtml(item.adminReply)}</div>
            </div>` : ''}
          </div>`;
        }).join('') + `</div>` : `<div class="card" style="cursor:default;text-align:center;padding:28px;color:#8fa0b5">접수된 문의 내역이 없습니다. 버그 제보나 건의 사항을 남겨 주세요.</div>`;
      }

      panel.innerHTML = `
        <div style="max-width:760px;margin:0 auto;width:100%">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">
            <div>
              <h1 style="margin:0;font-size:18px">고객센터 · 문의하기</h1>
              <p class="sub" style="margin:2px 0 0">버그 제보, 건의 사항, 계정 및 결제 관련 문의를 접수하고 운영팀 답변을 확인합니다.</p>
            </div>
            <div style="display:flex;gap:6px">
              <button type="button" class="tab-btn ${curTab === 'write' ? 'active' : ''}" id="inqTabWriteBtn">문의 작성</button>
              <button type="button" class="tab-btn ${curTab === 'history' ? 'active' : ''}" id="inqTabHistBtn">내 문의 내역${answeredCnt > 0 ? ` (${answeredCnt})` : ''}</button>
              <button type="button" id="closeInqModalBtn" class="sec">닫기</button>
            </div>
          </div>
          ${contentHtml}
        </div>
      `;
      overlay.classList.remove('hidden');

      $('inqTabWriteBtn').addEventListener('click', () => { curTab = 'write'; drawInquiry(); });
      $('inqTabHistBtn').addEventListener('click', () => { curTab = 'history'; drawInquiry(); });
      $('closeInqModalBtn').addEventListener('click', () => {
        if (isCurrentAccountBanned()) { renderBannedAccountScreen(); return; }
        if (returnToInGameSettings && G && !G.over) openBuildBag();
        else renderHangar();
      });

      panel.querySelectorAll('[data-iqcat]').forEach(b => {
        b.addEventListener('click', () => { selCat = b.dataset.iqcat; drawInquiry(); });
      });

      if ($('submitInquiryNowBtn')) {
        $('submitInquiryNowBtn').addEventListener('click', async () => {
          const title = ($('inqTitleInput').value || '').trim();
          const content = ($('inqBodyInput').value || '').trim();
          if (!title || !content) {
            showToast('문의 제목과 상세 내용을 모두 입력해 주세요.', 2400);
            return;
          }
          try {
            const metaStr = `Lv.${SAVE.accountLv} | Ch:${SAVE.selChassis} | Stage:${(SAVE.selStage || 0) + 1} | ${IS_MOBILE_ENV ? 'Mobile' : 'Desktop'}`;
            if (cloud && cloud.submitInquiry) {
              await cloud.submitInquiry({
                category: selCat,
                title,
                content,
                commanderName: SAVE.commanderName || '지휘관',
                clientMeta: metaStr
              });
            }
            playSfx('level');
            showToast('문의가 접수되었습니다. 운영팀 확인 후 답변드리겠습니다.', 2800);
            curTab = 'history';
            drawInquiry();
          } catch (err) {
            showToast(err.message || '문의 접수에 실패했습니다.', 2600);
          }
        });
      }
    };
    drawInquiry();
  }

  // ★ Mailbox Modal (Monday 09:00 Weekly Ranking & Server Push Rewards Delivery)
  function openMailboxModal() {
    const claimOneMail = (m) => {
      if (!m || m.claimed) return [];
      m.claimed = true;
      if (m.fromServer && window.SGR_CLOUD && window.SGR_CLOUD.markServerMailClaimed) {
        window.SGR_CLOUD.markServerMailClaimed([m.id]);
      }
      const rw = m.rewards || {};
      const logs = [];
      if (rw.crystals > 0) { SAVE.crystals = (SAVE.crystals || 0) + rw.crystals; logs.push(`크리스탈 +${rw.crystals.toLocaleString()}`); }
      if (rw.samples > 0) { SAVE.samples = (SAVE.samples || 0) + rw.samples; logs.push(`샘플 +${rw.samples.toLocaleString()}`); }
      if (rw.blueprints > 0) { SAVE.blueprints = (SAVE.blueprints || 0) + rw.blueprints; logs.push(`설계도 +${rw.blueprints}`); }
      if (rw.tickets > 0) { SAVE.sPlusTickets = (SAVE.sPlusTickets || 0) + rw.tickets; logs.push(`S+ 선택권 +${rw.tickets}매`); }
      if (rw.raidCores > 0) { SAVE.raidCores = (SAVE.raidCores || 0) + rw.raidCores; logs.push(`레이드 코어 +${rw.raidCores}`); }
      if (rw.speedBoost) { SAVE.speedBoostOwned = true; logs.push('영구 배속권 해금'); }
      if (rw.battlePass) { SAVE.battlePassPaid = true; logs.push('프리미엄 작전 패스 해금'); }
      if (rw.urppWeapon > 0) {
        for (let k = 0; k < rw.urppWeapon; k++) {
          const w = rollRandomUrPlusPlusWeapon();
          SAVE.inventory.push(w);
          logs.push(`[UR++] ${w.name}`);
        }
      }
      return logs;
    };

    const drawMail = () => {
      const list = SAVE.mailbox || [];
      const unread = list.filter(m => !m.claimed).length;
      const info = getMonday09CycleInfo();
      const rowsHtml = list.length ? list.map((m, idx) => {
        const rw = m.rewards || {};
        const chips = [];
        if (rw.speedBoost) chips.push(`<span class="rw-tag-passive">⚡ 영구 배속권</span>`);
        if (rw.battlePass) chips.push(`<span class="rw-tag-major">🎖 프리미엄 작전 패스</span>`);
        if (rw.urppWeapon > 0) chips.push(`<span class="splus-pill">UR++ 랜덤 무기 ×${rw.urppWeapon}</span>`);
        if (rw.tickets > 0) chips.push(`<span class="splus-pill">S+ 선택권 ×${rw.tickets}</span>`);
        if (rw.raidCores > 0) chips.push(`<span class="badge">레이드 코어 +${rw.raidCores}</span>`);
        if (rw.crystals > 0) chips.push(`<span class="badge">크리스탈 +${rw.crystals.toLocaleString()}</span>`);
        if (rw.samples > 0) chips.push(`<span class="badge">샘플 +${rw.samples.toLocaleString()}</span>`);
        return `<div class="mail-row ${m.claimed ? '' : 'unread'}">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <strong style="font-size:13px;color:${m.claimed ? '#8fa0b5' : '#eef2f7'}">${m.title}</strong>
              <span style="font-size:10.5px;color:#5c6d82">${m.sentAt || ''}</span>
            </div>
            <div style="font-size:11.5px;color:#8fa0b5;margin:3px 0 5px">${m.body}</div>
            <div style="display:flex;gap:5px;flex-wrap:wrap">${chips.join('')}</div>
          </div>
          <div>
            <button class="${m.claimed ? 'sec' : 'gold'}" data-claim-mail="${idx}" ${m.claimed ? 'disabled' : ''}>${m.claimed ? '수령 완료' : '보상 수령'}</button>
          </div>
        </div>`;
      }).join('') : `<div class="card" style="cursor:default;text-align:center;padding:26px"><p style="color:#8fa0b5">도착한 우편이 없습니다. 주간 랭킹(전투력·무한모드·레이드) 정산 보상은 매주 월요일 09:00에 우편함으로 지급됩니다.</p></div>`;

      panel.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">
          <div>
            <h2 style="margin:0;font-size:17px;color:#eef2f7">우편함 (미수령 ${unread})</h2>
            <p class="sub" style="margin:2px 0 0">주간 랭킹 정산: 매주 월요일 09:00 (${info.nextLabel})</p>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${(!IS_MOBILE_ENV && testModeActive) ? `<button id="simMon09Btn" class="sec dev-test-only" style="font-size:11px">정산 발송 테스트</button>` : ''}
            <button id="claimAllMailBtn" class="gold" ${unread > 0 ? '' : 'disabled'}>일괄 수령 (${unread})</button>
            <button id="cleanReadMailBtn" class="sec" ${list.some(m => m.claimed) ? '' : 'disabled'}>읽은 우편 삭제</button>
            <button id="closeMailBtn" class="sec">닫기</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:6px">${rowsHtml}</div>
      `;

      $('closeMailBtn').addEventListener('click', () => renderHangar());
      if ($('simMon09Btn')) $('simMon09Btn').addEventListener('click', () => {
        const cnt = checkMonday09WeeklySettlement(true);
        playSfx('chest');
        showToast(`월요일 09:00 주간 정산 우편 ${cnt}건 발송 완료 (전투력·무한·레이드)`, 3000);
        drawMail();
      });
      panel.querySelectorAll('[data-claim-mail]').forEach(b => b.addEventListener('click', () => {
        const m = SAVE.mailbox[Number(b.dataset.claimMail)];
        const logs = claimOneMail(m);
        if (logs.length) {
          syncCodexFromOwned(); persistSave(); playSfx('evo');
          showToast(`우편 수령 완료: ${logs.join(', ')}`, 3200);
        }
        drawMail();
      }));
      $('claimAllMailBtn').addEventListener('click', () => {
        const allLogs = [];
        (SAVE.mailbox || []).forEach(m => { if (!m.claimed) allLogs.push(...claimOneMail(m)); });
        if (allLogs.length) {
          syncCodexFromOwned(); persistSave(); playSfx('evo');
          showToast(`우편 일괄 수령 완료 (${allLogs.slice(0, 4).join(', ')}${allLogs.length > 4 ? ' 외' : ''})`, 3400);
        }
        drawMail();
      });
      $('cleanReadMailBtn').addEventListener('click', () => {
        SAVE.mailbox = (SAVE.mailbox || []).filter(m => !m.claimed);
        persistSave(); drawMail();
      });
    };
    drawMail();
  }

  // ★ Raid Lv.30 Autonomous Trait Loadout Builder Modal (29 Free Skill Points + Free EVO & 2-Slot Transcend Toggles)
  function openRaidLoadoutModal() {
    const ch = CHASSIS.find(c => c.id === SAVE.selChassis) || CHASSIS[0];
    const maxAtkSlots = MAX_ATK_SLOTS + (ch.bonusAtkSlot || 0);
    const TOTAL_PTS = 29; // Lv.1 base weapon + 29 level-ups = Lv.30!
    let preset = SAVE.raidPreset ? JSON.parse(JSON.stringify(SAVE.raidPreset)) : {
      atkTraits: { [ch.startAtk]: 5 },
      supTraits: { [ATK_BY_ID[ch.startAtk]?.partner || 'high_explosive']: 1 },
      evos: { [ch.startAtk]: true },
      transcends: {}
    };
    if (!preset.atkTraits || !Object.keys(preset.atkTraits).length) preset.atkTraits = { [ch.startAtk]: 1 };
    let filterAttr = 'all';

    const sanitizePreset = () => {
      // Validate transcends & evos
      for (const tf of TRANSCEND_FUSIONS) {
        if (preset.transcends[tf.id]) {
          const ok = tf.reqs.every(rid => (preset.atkTraits[rid] || 0) >= 5 && (preset.supTraits[ATK_BY_ID[rid].partner] || 0) >= 1);
          if (!ok) delete preset.transcends[tf.id];
        }
      }
      for (const k of Object.keys(preset.evos)) {
        const at = ATK_BY_ID[k];
        if (!at || (preset.atkTraits[k] || 0) < 5 || (preset.supTraits[at.partner] || 0) < 1) delete preset.evos[k];
      }
    };

    const calcPointsAndSlots = () => {
      sanitizePreset();
      let totalLv = 0;
      Object.values(preset.atkTraits).forEach(v => { totalLv += v; });
      Object.values(preset.supTraits).forEach(v => { totalLv += v; });
      const usedPts = Math.max(0, totalLv - 1); // 1 base point from starting weapon
      // Each active transcend consumes its 2 constituent Lv.5 weapons into 1 transcend (occupies 2 atk slots total, same as the 2 weapons)
      const atkSlotsUsed = Object.keys(preset.atkTraits).filter(k => preset.atkTraits[k] > 0).length;
      const supSlotsUsed = Object.keys(preset.supTraits).filter(k => preset.supTraits[k] > 0).length;
      return { usedPts, remPts: TOTAL_PTS - usedPts, atkSlotsUsed, supSlotsUsed };
    };

    const drawBuilder = () => {
      const st = calcPointsAndSlots();
      const attrFilterBtns = [
        `<button class="tab-btn ${filterAttr === 'all' ? 'active' : ''}" data-rfattr="all" style="padding:4px 9px;font-size:11px">전체 속성</button>`,
        ...EQ_ATTRS.map(a => `<button class="tab-btn ${filterAttr === a.id ? 'active' : ''}" data-rfattr="${a.id}" style="padding:4px 9px;font-size:11px">${a.label}</button>`)
      ].join('');

      const atkRows = ATTACK_TRAITS.filter(t => filterAttr === 'all' || t.attr === filterAttr).map(t => {
        const lv = preset.atkTraits[t.id] || 0;
        const supLv = preset.supTraits[t.partner] || 0;
        const canEvo = lv >= 5 && supLv >= 1;
        const isEvo = !!preset.evos[t.id];
        const canAdd = lv < 5 && st.remPts > 0 && (lv > 0 || st.atkSlotsUsed < maxAtkSlots);
        const minLv = t.id === ch.startAtk && Object.keys(preset.atkTraits).length === 1 ? 1 : 0;
        return `<div class="card" style="cursor:default;padding:8px 10px;border-color:${isEvo ? '#e09f3e' : (lv > 0 ? '#3898ec' : '#1f2a38')}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
            <div style="display:flex;align-items:center;gap:7px;min-width:0">
              ${UI.iconHtml(t.id, 30)}
              <div style="min-width:0">
                <div style="font-size:12px;font-weight:700;color:#eef2f7">${t.name} <span style="color:#fbbf24">Lv.${lv}/5</span></div>
                <div style="font-size:10px;color:#8fa0b5">파트너: ${SUP_BY_ID[t.partner].name} (Lv.${supLv})</div>
              </div>
            </div>
            <div style="display:flex;gap:4px;align-items:center">
              <button class="sec" data-ratk-dec="${t.id}" style="padding:3px 8px;font-size:12px" ${lv > minLv ? '' : 'disabled'}>-</button>
              <button class="tab-btn" data-ratk-inc="${t.id}" style="padding:3px 8px;font-size:12px" ${canAdd ? '' : 'disabled'}>+</button>
              <button class="${isEvo ? 'gold' : 'sec'}" data-ratk-evo="${t.id}" style="padding:3px 7px;font-size:10.5px" ${canEvo ? '' : 'disabled'}>${isEvo ? 'EVO 활성' : 'EVO'}</button>
            </div>
          </div>
        </div>`;
      }).join('');

      const supRows = SUPPORT_TRAITS.filter(t => filterAttr === 'all' || t.attr === filterAttr).map(t => {
        const lv = preset.supTraits[t.id] || 0;
        const canAdd = lv < 5 && st.remPts > 0 && (lv > 0 || st.supSlotsUsed < MAX_SUP_SLOTS);
        return `<div class="card" style="cursor:default;padding:8px 10px;border-color:${lv > 0 ? '#2ea043' : '#1f2a38'}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
            <div style="display:flex;align-items:center;gap:7px;min-width:0">
              ${UI.iconHtml(t.id, 30)}
              <div style="min-width:0">
                <div style="font-size:12px;font-weight:700;color:#eef2f7">${t.name} <span style="color:#4ade80">Lv.${lv}/5</span></div>
                <div style="font-size:10px;color:#8fa0b5">${t.stat} (EVO: ${ATK_BY_ID[t.partner].name})</div>
              </div>
            </div>
            <div style="display:flex;gap:4px">
              <button class="sec" data-rsup-dec="${t.id}" style="padding:3px 8px;font-size:12px" ${lv > 0 ? '' : 'disabled'}>-</button>
              <button class="tab-btn" data-rsup-inc="${t.id}" style="padding:3px 8px;font-size:12px" ${canAdd ? '' : 'disabled'}>+</button>
            </div>
          </div>
        </div>`;
      }).join('');

      const transRows = TRANSCEND_FUSIONS.map(tf => {
        const ready = tf.reqs.every(rid => !!preset.evos[rid]);
        const active = !!preset.transcends[tf.id];
        return `<button class="tab-btn ${active ? 'active' : ''}" data-rtrans="${tf.id}" style="padding:5px 9px;font-size:11px" ${ready ? '' : 'disabled'}>${active ? '★ 초월 활성: ' : '초월 융합: '}${tf.name} (${tf.recipeLabel})</button>`;
      }).join('');

      panel.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
          <div>
            <h2 style="margin:0;font-size:18px">강습 레이드 — LV.30 자율 특성 편성 보드</h2>
            <p class="sub" style="margin:2px 0 0">전차 레벨 30 상태로 즉시 투입됩니다. 남은 특성 포인트: <strong style="color:#fbbf24">${st.remPts} / ${TOTAL_PTS} PT</strong> · 공격 슬롯 <strong>${st.atkSlotsUsed}/${maxAtkSlots}</strong> · 지원 슬롯 <strong>${st.supSlotsUsed}/${MAX_SUP_SLOTS}</strong></p>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button id="raidPresetAutoBtn" class="sec" style="font-size:11px">추천 결전 프리셋</button>
            <button id="raidPresetResetBtn" class="sec" style="font-size:11px">편성 초기화</button>
            <button id="raidCancelBtn" class="sec" style="font-size:11px">취소</button>
            <button id="raidLaunchNowBtn" class="gold">LV.30 레이드 전투 개시</button>
          </div>
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px">${attrFilterBtns}</div>
        <div style="margin-bottom:8px;padding:7px 9px;background:#101620;border:1px solid #1f2a38;border-radius:6px">
          <div style="font-size:11px;color:#8fa0b5;margin-bottom:4px">초월 융합 (두 파트너 무기가 모두 EVO 활성 상태일 때 전환 가능)</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap">${transRows}</div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;max-height:360px;overflow-y:auto;padding-right:4px">
          <div>
            <div style="font-size:12px;font-weight:700;color:#eef2f7;margin-bottom:6px">공격 무기 특성 (${st.atkSlotsUsed}/${maxAtkSlots}칸)</div>
            <div style="display:flex;flex-direction:column;gap:5px">${atkRows}</div>
          </div>
          <div>
            <div style="font-size:12px;font-weight:700;color:#eef2f7;margin-bottom:6px">지원 패시브 특성 (${st.supSlotsUsed}/${MAX_SUP_SLOTS}칸)</div>
            <div style="display:flex;flex-direction:column;gap:5px">${supRows}</div>
          </div>
        </div>
      `;

      panel.querySelectorAll('[data-rfattr]').forEach(b => b.addEventListener('click', () => { filterAttr = b.dataset.rfattr; drawBuilder(); }));
      panel.querySelectorAll('[data-ratk-inc]').forEach(b => b.addEventListener('click', () => {
        const id = b.dataset.ratkInc;
        preset.atkTraits[id] = Math.min(5, (preset.atkTraits[id] || 0) + 1);
        if (preset.atkTraits[id] >= 5 && (preset.supTraits[ATK_BY_ID[id].partner] || 0) >= 1) preset.evos[id] = true;
        drawBuilder();
      }));
      panel.querySelectorAll('[data-ratk-dec]').forEach(b => b.addEventListener('click', () => {
        const id = b.dataset.ratkDec;
        const next = Math.max(0, (preset.atkTraits[id] || 0) - 1);
        if (next <= 0) delete preset.atkTraits[id]; else preset.atkTraits[id] = next;
        if (!Object.keys(preset.atkTraits).length) preset.atkTraits[ch.startAtk] = 1;
        drawBuilder();
      }));
      panel.querySelectorAll('[data-ratk-evo]').forEach(b => b.addEventListener('click', () => {
        const id = b.dataset.ratkEvo;
        if (preset.evos[id]) delete preset.evos[id]; else preset.evos[id] = true;
        drawBuilder();
      }));
      panel.querySelectorAll('[data-rsup-inc]').forEach(b => b.addEventListener('click', () => {
        const id = b.dataset.rsupInc;
        preset.supTraits[id] = Math.min(5, (preset.supTraits[id] || 0) + 1);
        const partnerAtk = SUP_BY_ID[id]?.partner;
        if (partnerAtk && (preset.atkTraits[partnerAtk] || 0) >= 5) preset.evos[partnerAtk] = true;
        drawBuilder();
      }));
      panel.querySelectorAll('[data-rsup-dec]').forEach(b => b.addEventListener('click', () => {
        const id = b.dataset.rsupDec;
        const next = Math.max(0, (preset.supTraits[id] || 0) - 1);
        if (next <= 0) delete preset.supTraits[id]; else preset.supTraits[id] = next;
        drawBuilder();
      }));
      panel.querySelectorAll('[data-rtrans]').forEach(b => b.addEventListener('click', () => {
        const id = b.dataset.rtrans;
        if (preset.transcends[id]) delete preset.transcends[id]; else preset.transcends[id] = true;
        drawBuilder();
      }));
      $('raidPresetResetBtn').addEventListener('click', () => {
        preset = { atkTraits: { [ch.startAtk]: 1 }, supTraits: {}, evos: {}, transcends: {} };
        drawBuilder();
      });
      $('raidPresetAutoBtn').addEventListener('click', () => {
        // Allocate 30 total levels (29 pts): 4 Lv.5 weapons (20) + 4 partner supports Lv.2~3 (10) = 30 total levels, 4 EVOs + 1 Transcend!
        const tf = TRANSCEND_FUSIONS[0];
        const [a1, a2] = tf.reqs;
        const a3 = ch.startAtk !== a1 && ch.startAtk !== a2 ? ch.startAtk : 'he_cannon';
        const a4 = a3 !== 'laser' ? 'laser' : 'missile';
        preset = {
          atkTraits: { [a1]: 5, [a2]: 5, [a3]: 5, [a4]: 5 },
          supTraits: {
            [ATK_BY_ID[a1].partner]: 3,
            [ATK_BY_ID[a2].partner]: 3,
            [ATK_BY_ID[a3].partner]: 2,
            [ATK_BY_ID[a4].partner]: 2
          },
          evos: { [a1]: true, [a2]: true, [a3]: true, [a4]: true },
          transcends: { [tf.id]: true }
        };
        drawBuilder();
      });
      $('raidCancelBtn').addEventListener('click', () => renderHangar());
      $('raidLaunchNowBtn').addEventListener('click', () => {
        sanitizePreset();
        SAVE.raidPreset = JSON.parse(JSON.stringify(preset));
        persistSave();
        // Convert active transcends into actual runtime state (consume the 2 constituent weapons into G.transcends)
        const runPreset = JSON.parse(JSON.stringify(preset));
        for (const tf of TRANSCEND_FUSIONS) {
          if (runPreset.transcends[tf.id]) {
            for (const rid of tf.reqs) {
              delete runPreset.atkTraits[rid];
              delete runPreset.evos[rid];
            }
          }
        }
        startRun(false, false, runPreset);
      });
    };
    drawBuilder();
  }

  const WEAPON_BASE_PROFILE = {
    blade:             { dmgM: 1.55, cd: 1.05, tag: '근접 참격' },
    orbital_saw:       { dmgM: 0.72, cd: 0,    tag: '상시 공전' },
    chain_flail:       { dmgM: 1.48, cd: 0,    tag: '외곽 타격' },
    seismic_hammer:    { dmgM: 1.85, cd: 1.45, tag: '지진 충격' },
    he_cannon:         { dmgM: 1.60, cd: 1.15, tag: '광역 폭발' },
    missile:           { dmgM: 1.42, cd: 1.35, tag: '유도 폭격' },
    cluster_mortar:    { dmgM: 1.68, cd: 1.65, tag: '곡사 자탄' },
    flak_burst:        { dmgM: 1.28, cd: 1.00, tag: '확산 산탄' },
    lightning:         { dmgM: 1.50, cd: 1.30, tag: '연쇄 낙뢰' },
    molotov:           { dmgM: 0.92, cd: 1.80, tag: '화염 지대' },
    cryo_thrower:      { dmgM: 0.88, cd: 0.85, tag: '빙결 둔화' },
    acid_sprayer:      { dmgM: 0.95, cd: 0.95, tag: '방어 약화' },
    gatling:           { dmgM: 0.58, cd: 0.24, tag: '고속 연사' },
    drill:             { dmgM: 1.32, cd: 1.25, tag: '관통 도탄' },
    twin_autocannon:   { dmgM: 1.46, cd: 0.78, tag: '중장갑 포격' },
    ricochet_disc:     { dmgM: 1.18, cd: 1.10, tag: '연속 도탄' },
    boomerang:         { dmgM: 1.25, cd: 1.15, tag: '왕복 관통' },
    shock_dash:        { dmgM: 1.36, cd: 1.05, tag: '충격 파동' },
    afterburner_trail: { dmgM: 0.86, cd: 0.40, tag: '화염 궤적' },
    arc_whip:          { dmgM: 1.34, cd: 0.92, tag: '광역 전격' },
    drone:             { dmgM: 0.76, cd: 0.52, tag: '드론 요격' },
    turret_pod:        { dmgM: 1.10, cd: 2.40, tag: '포탑 배치' },
    mine_layer:        { dmgM: 1.95, cd: 1.75, tag: '추적 지뢰' },
    hover_sentinel:    { dmgM: 1.52, cd: 1.20, tag: '원거리 저격' },
    forcefield:        { dmgM: 0.68, cd: 0.50, tag: '둔화 역장' },
    laser:             { dmgM: 2.15, cd: 1.90, tag: '궤도 광선' },
    emp_nova:          { dmgM: 1.40, cd: 2.10, tag: '탄환 소거' },
    nano_swarm:        { dmgM: 0.84, cd: 0.75, tag: '흡혈 회복' }
  };

  function weaponQuickStatChipsHtml(g, traitId, lv = 1, isEvo = false) {
    const prof = WEAPON_BASE_PROFILE[traitId] || { dmgM: 1.2, cd: 1.1, tag: '전술 타격' };
    const baseAtk = (g && g.build && g.build.atk) ? g.build.atk : 40;
    const lvScale = 1 + Math.max(0, lv - 1) * 0.24;
    const evoScale = isEvo ? 1.55 : 1.0;
    const estDmg = Math.max(8, Math.round(baseAtk * prof.dmgM * lvScale * evoScale));
    const cdMult = (g && g.build && g.build.cdMult) ? g.build.cdMult : 1.0;
    const estCd = prof.cd > 0 ? `${Math.max(0.12, prof.cd * cdMult * (isEvo ? 0.82 : 1)).toFixed(2)}s` : '상시';
    return `<div style="display:flex;gap:5px;flex-wrap:wrap;margin:5px 0 3px">
      <span class="badge" style="color:#f3c669;border-color:#8a6220;background:#19150d">위력 ${estDmg.toLocaleString()}</span>
      <span class="badge" style="color:#7dd3fc;border-color:#1e4e79;background:#0e1926">주기 ${estCd}</span>
      <span class="badge">${prof.tag}</span>
    </div>`;
  }

  let shopSubTab = 'gacha'; // 'gacha' | 'packs' | 'exchange'
  let equipSubView = 'loadout'; // 'loadout' | 'inventory' | 'chassis'

  function crownIconSvg(fillCol, strokeCol, titleText, sz = 18) {
    return `<span class="ui-ico" title="${titleText}" style="width:${sz}px;height:${sz}px;filter:drop-shadow(0 1px 4px rgba(0,0,0,0.75))"><svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M2.5 18.5L4.2 7.2L9.2 12L12 5.2L14.8 12L19.8 7.2L21.5 18.5H2.5Z" fill="${fillCol}" stroke="${strokeCol}" stroke-width="1.8" stroke-linejoin="round"/><rect x="3.2" y="19.2" width="17.6" height="2.3" rx="1" fill="${fillCol}"/></svg></span>`;
  }

  function stageClearCrownsHtml(stageId, sz = 19) {
    const c0 = !!(SAVE.cleared && SAVE.cleared[`${stageId}_0`]);
    const c1 = !!(SAVE.cleared && SAVE.cleared[`${stageId}_1`]);
    const c2 = !!(SAVE.cleared && SAVE.cleared[`${stageId}_2`]);
    if (!c0 && !c1 && !c2) return '';
    return `<span style="display:inline-flex;align-items:center;gap:4px;margin-left:6px;vertical-align:middle">` +
      (c0 ? crownIconSvg('#22c55e', '#dcfce7', '쉬움 클리어', sz) : '') +
      (c1 ? crownIconSvg('#38bdf8', '#e0f2fe', '보통 클리어', sz) : '') +
      (c2 ? crownIconSvg('#ef4444', '#fee2e2', '어려움 클리어', sz) : '') +
      `</span>`;
  }

  function renderStageLandscapeBackdropSvg(st) {
    const id = st.id;
    const palettes = [
      { sky1: '#0c241c', sky2: '#1d4d38', sun: '#a7f3d0', m1: '#143829', m2: '#0a1f16', ground: '#0f291e', accent: '#38bdf8', kind: 'forest' },
      { sky1: '#3b1b0e', sky2: '#9a4419', sun: '#fde047', m1: '#6b2c12', m2: '#421a0a', ground: '#2c1208', accent: '#f59e0b', kind: 'desert' },
      { sky1: '#141e24', sky2: '#2d3f46', sun: '#a3e635', m1: '#1d2830', m2: '#10171d', ground: '#0b1015', accent: '#84cc16', kind: 'city' },
      { sky1: '#2b0907', sky2: '#7c1d10', sun: '#fb923c', m1: '#3b110c', m2: '#1c0806', ground: '#140605', accent: '#ff4d1c', kind: 'lava' },
      { sky1: '#081326', sky2: '#132e54', sun: '#38bdf8', m1: '#0f223d', m2: '#091526', ground: '#060d18', accent: '#22d3ee', kind: 'cyber' },
      { sky1: '#0d261d', sky2: '#255c42', sun: '#bef264', m1: '#163d2c', m2: '#0b2218', ground: '#081911', accent: '#4ade80', kind: 'forest' },
      { sky1: '#0c2238', sky2: '#2a628f', sun: '#e0f2fe', m1: '#1c4466', m2: '#102a42', ground: '#0b1d2e', accent: '#7dd3fc', kind: 'ice' },
      { sky1: '#240711', sky2: '#5e1227', sun: '#fb7185', m1: '#330c18', m2: '#1a060d', ground: '#110409', accent: '#f43f5e', kind: 'rift' },
      { sky1: '#33220a', sky2: '#855a1a', sun: '#fef08a', m1: '#593b10', m2: '#362309', ground: '#211505', accent: '#facc15', kind: 'desert' },
      { sky1: '#120c1c', sky2: '#2b1c3d', sun: '#f43f5e', m1: '#1c1229', m2: '#0f0a17', ground: '#09060e', accent: '#fb7185', kind: 'rift' }
    ];
    const p = palettes[id % palettes.length];
    let midArt = '';
    if (p.kind === 'city' || p.kind === 'cyber') {
      midArt = `<polygon points="0,260 0,148 58,148 58,96 112,96 112,174 168,174 168,78 232,78 232,168 310,168 310,112 374,112 374,182 540,182 540,92 612,92 612,162 690,162 690,72 758,72 758,158 836,158 836,108 900,108 900,260" fill="${p.m2}"/>
        <line x1="0" y1="196" x2="900" y2="196" stroke="${p.accent}" stroke-opacity="0.45" stroke-width="3"/>`;
    } else if (p.kind === 'lava') {
      midArt = `<polygon points="0,260 110,124 235,188 390,64 535,176 700,88 830,168 900,132 900,260" fill="${p.m1}"/>
        <path d="M390,68 C410,130 355,185 450,260 L515,260 C430,185 445,130 398,68 Z" fill="${p.accent}" opacity="0.75"/>`;
    } else if (p.kind === 'ice') {
      midArt = `<polygon points="0,260 85,112 175,182 290,54 410,174 545,68 670,178 795,84 900,172 900,260" fill="${p.m1}"/>
        <polygon points="290,54 335,174 265,174" fill="#e0f2fe" opacity="0.38"/>
        <polygon points="545,68 595,178 518,178" fill="#e0f2fe" opacity="0.35"/>`;
    } else if (p.kind === 'desert') {
      midArt = `<path d="M0,188 Q180,122 380,174 T760,152 L900,170 L900,260 L0,260 Z" fill="${p.m1}"/>
        <polygon points="140,176 175,108 255,108 290,176" fill="${p.m2}"/>
        <polygon points="610,168 648,94 736,94 776,168" fill="${p.m2}"/>`;
    } else if (p.kind === 'rift') {
      midArt = `<polygon points="0,260 130,138 260,192 450,74 620,188 770,118 900,184 900,260" fill="${p.m2}"/>
        <polygon points="450,26 484,96 450,166 416,96" fill="${p.accent}" opacity="0.65"/>`;
    } else {
      midArt = `<polygon points="0,260 120,118 265,178 425,86 590,176 745,98 900,168 900,260" fill="${p.m1}"/>
        <path d="M0,214 Q240,182 480,212 T900,198 L900,260 L0,260 Z" fill="${p.m2}"/>
        <path d="M330,260 Q415,208 525,192 L570,196 Q475,216 405,260 Z" fill="${p.accent}" opacity="0.46"/>`;
    }
    return `<svg viewBox="0 0 900 260" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="stBgG_${id}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${p.sky1}"/>
          <stop offset="65%" stop-color="${p.sky2}"/>
          <stop offset="100%" stop-color="${p.ground}"/>
        </linearGradient>
      </defs>
      <rect width="900" height="260" fill="url(#stBgG_${id})"/>
      <circle cx="690" cy="74" r="46" fill="${p.sun}" opacity="0.48"/>
      ${midArt}
    </svg>`;
  }

  function getConciseStageSummary(st) {
    const firstSentence = String(st.story || '').split(/[.!]/)[0].trim();
    return firstSentence ? `${firstSentence}.` : st.planet;
  }

  function renderHangar() {
    paused = true;
    overlay.classList.remove('crash-result-mode');
    panel.classList.remove('crash-result-panel', 'victory');
    if (!isStageUnlocked(SAVE.selStage)) {
      SAVE.selStage = getMaxUnlockedStageIdx();
    }
    window.__SGR_SPEED_STATE = { owned: !!(SAVE.speedBoostOwned || (!IS_MOBILE_ENV && testModeActive)), speed: gameSpeed };
    if (typeof window.__SGR_SYNC_SPEED_BTN === 'function') {
      window.__SGR_SYNC_SPEED_BTN(window.__SGR_SPEED_STATE.owned, gameSpeed);
    }
    if (isCurrentAccountBanned()) {
      renderBannedAccountScreen();
      return;
    }
    toggleTestDrawer(false);
    enforceTestInfiniteGems();
    checkAndGrantDifficultyChassis();
    syncCodexFromOwned();
    checkMonday09WeeklySettlement(false);
    if (window.SGR_BGM) window.SGR_BGM.startStageBgm(-1, false);
    const bw = $('bossWarningBanner');
    if (bw) bw.style.display = 'none';
    if (!['deploy', 'equip', 'shop', 'pass', 'raid', 'evo', 'rank'].includes(activeTab)) activeTab = 'deploy';

    const meta = computeMetaBonuses();
    const acc = meta.acc;
    const selCh = CHASSIS.find(c => c.id === SAVE.selChassis) || CHASSIS[0];
    const specM = selCh.specMult || 1.0;
    const totalAtk = Math.round((24 + meta.eqAtk + acc.atkFlat) * specM * (1 + (meta.eqSkillPow || 0)));
    const totalHp = Math.round((165 + meta.eqHp + acc.hpFlat) * specM * (1 + (meta.eqMaxHpPct || 0)));
    const totalCritRate = Math.min(85, Math.round((0.08 + meta.eqCrit + acc.critChance) * 1000) / 10);
    const totalCritDmg = Math.round((1.65 + meta.eqCritDmg + acc.critDmg) * 100);
    const accNeed = accountXpNeed(SAVE.accountLv);
    const accPct = Math.min(100, Math.round(((SAVE.accountXp || 0) / Math.max(1, accNeed)) * 100));
    const ticketState = getEvoTicketState(SAVE);
    const pitySLeft = Math.max(1, 10 - (SAVE.pityS || 0));
    const pitySPLeft = Math.max(1, 50 - (SAVE.pitySPlus || 0));
    const attState = getAttendanceState();
    const alerts = getUnclaimedCounts();
    const ic = (name, sz = 14) => (UI.uiIcon ? UI.uiIcon(name, sz) : '');
    const showDevTest = !IS_MOBILE_ENV && testModeActive;

    let bodyHtml = '';

    // =========================================================================
    // TAB 1: 출격 (Swipe Stage Switcher + Blurred Concept-Art Landscape + Clear Crowns)
    // =========================================================================
    if (activeTab === 'deploy') {
      const curSt = STAGES[SAVE.selStage] || STAGES[0];
      const curDiff = DIFFS[SAVE.selDiff] || DIFFS[0];
      const curSb = STAGE_BOSSES[curSt.id] || STAGE_BOSSES[0];
      const sigEnemy = ENEMY_TYPES[curSt.newEnemy];

      const diffCrownColors = ['#22c55e', '#38bdf8', '#ef4444'];
      const diffCrownStrokes = ['#dcfce7', '#e0f2fe', '#fee2e2'];
      const diffCardsHtml = DIFFS.map(d => {
        const isSel = SAVE.selDiff === d.id;
        const isClr = !!(SAVE.cleared && SAVE.cleared[`${curSt.id}_${d.id}`]);
        const col = d.id === 0 ? '#4ade80' : (d.id === 1 ? '#6cb6ff' : '#f87171');
        return `<div class="sio-diff-card ${isSel ? 'sel' : ''}" data-st="${curSt.id}" data-df="${d.id}">
          <div>
            <div style="display:flex;align-items:center;gap:6px;font-size:13.5px;font-weight:800;color:${col}">
              <span>${d.label}</span>
              ${isClr ? crownIconSvg(diffCrownColors[d.id], diffCrownStrokes[d.id], `${d.label} 클리어`, 16) : ''}
            </div>
          </div>
          <span style="font-size:11px;font-weight:800;color:${isClr ? col : '#6e8096'}">${isClr ? '클리어' : '도전'}</span>
        </div>`;
      }).join('');

      bodyHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px">
          <div style="display:flex;gap:10px;align-items:center;font-size:12px">
            <span class="badge" style="color:#f3c669;border-color:#8a6220">${selCh.name}</span>
            <span>공격력 <strong>${totalAtk.toLocaleString()}</strong></span>
            <span>내구도 <strong>${totalHp.toLocaleString()}</strong></span>
            <span>치명타 <strong style="color:#fbbf24">${totalCritRate}%</strong></span>
          </div>
          <span style="font-size:11px;color:#8fa0b5">${(curSt.id < STAGES.length - 1 && !isStageUnlocked(curSt.id + 1)) ? `🔒 STAGE ${curSt.id + 1} 클리어 시 STAGE ${curSt.id + 2} 해금` : '좌우 스와이프로 해금된 스테이지 전환'}</span>
        </div>

        <div class="sio-stage-hero" id="stageSwipeCard">
          <div class="stage-bg-art">${renderStageLandscapeBackdropSvg(curSt)}</div>
          <div class="stage-bg-vignette"></div>
          <div class="sio-carousel">
            <button class="sio-arrow" id="prevStageBtn" ${curSt.id <= 0 ? 'disabled' : ''} title="이전 스테이지">◀</button>
            <div style="flex:1;min-width:0">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px">
                <span class="badge" style="color:#fbbf24;border-color:#8a6220;background:rgba(20,16,8,.78)">STAGE ${curSt.id + 1} / ${STAGES.length}</span>
                <span class="badge" style="background:rgba(15,22,32,.78)">${curSt.planet}</span>
                ${curSt.hazard ? `<span class="badge" style="color:#fca5a5;border-color:#7f1d1d;background:rgba(32,12,16,.78)">${curSt.hazardLabel.replace(/^⚠\s*/, '')}</span>` : ''}
              </div>
              <h2 style="font-size:21px;color:#f8fafc;margin:2px 0 6px;text-transform:none;display:flex;align-items:center;flex-wrap:wrap">
                <span>${curSt.name}</span>
                ${stageClearCrownsHtml(curSt.id, 20)}
              </h2>
              <p style="font-size:12.5px;color:#dbe4ef;line-height:1.45;margin-bottom:10px;max-width:780px">${getConciseStageSummary(curSt)}</p>
              <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:11.5px">
                ${sigEnemy ? `<span class="attr-pill" style="background:rgba(12,17,25,.82);color:#fda4af;border-color:#7f1d1d">주력 적: ${sigEnemy.name}</span>` : ''}
                <span class="attr-pill" style="background:rgba(12,17,25,.82)">5·15m <strong style="color:#eef2f7">${curSb.mid.name.split(': ')[1]}</strong></span>
                <span class="attr-pill" style="background:rgba(12,17,25,.82)">10m <strong style="color:#f3c669">${curSb.elite.name.split(': ')[1]}</strong></span>
                <span class="attr-pill" style="background:rgba(12,17,25,.82)">20m <strong style="color:#fda4af">${curSb.final.name.split(': ')[1]}</strong></span>
              </div>
            </div>
            <button class="sio-arrow" id="nextStageBtn" ${(curSt.id >= STAGES.length - 1 || !isStageUnlocked(curSt.id + 1)) ? 'disabled' : ''} title="${!isStageUnlocked(curSt.id + 1) && curSt.id < STAGES.length - 1 ? `STAGE ${curSt.id + 1} 클리어 시 해금` : '다음 스테이지'}">${(!isStageUnlocked(curSt.id + 1) && curSt.id < STAGES.length - 1) ? '🔒' : '▶'}</button>
          </div>
        </div>

        <div class="sio-diff-row">${diffCardsHtml}</div>

        ${attState.canClaim ? `<div class="stat-banner" style="border-color:#8a6220;justify-content:space-between;margin-bottom:6px">
          <span>출석 보급 (${attState.claimed + 1}/7일차) — <strong>${WELCOME_ATTENDANCE_DAYS[attState.nextDayIdx].badge}</strong></span>
          <button class="gold" data-claim-att="1" style="padding:5px 12px">보상 수령</button>
        </div>` : ''}

        <div style="display:flex;gap:8px;margin-top:4px">
          <button id="startRunBtn" class="sio-start-btn" style="flex:1">${ic('deploy', 17)} ${curSt.name} [${curDiff.label}] 출격</button>
          ${!IS_MOBILE_ENV ? `<button id="startTestBtn" class="sec dev-test-only" style="padding:0 16px;font-weight:700">테스트 출격</button>` : ''}
        </div>
      `;
    }

    // =========================================================================
    // TAB 2: 정비·기체 (Intuitive Weapon & Gear Stats + Sub-View Switcher)
    // =========================================================================
    else if (activeTab === 'equip') {
      const unlockedList = Array.isArray(SAVE.unlockedChassis) ? SAVE.unlockedChassis : ['vanguard'];
      const dispCh = (hangarPreviewChassisId && CHASSIS.find(c => c.id === hangarPreviewChassisId)) || selCh;
      const curItem = SAVE.equipped[selectedEqSlot];
      const curSlot = EQ_SLOT_BY_ID[selectedEqSlot];
      const curMainVal = itemStatValue(curItem);
      const nextLvItem = Object.assign({}, curItem, { lv: curItem.lv + 1 });
      const nextLvGain = Math.max(1, itemStatValue(nextLvItem) - curMainVal);
      const attrMeta = EQ_ATTR_BY_ID[curItem.attr] || EQ_ATTRS[0];
      const upCostSamples = 30 + curItem.lv * 20;
      const upCostBp = 1 + Math.floor(curItem.lv / 3);
      const canUp = SAVE.samples >= upCostSamples && SAVE.blueprints >= upCostBp;
      const { recipe: mergeRecipe, matches: mergeMatches } = findMergeCandidates(curItem, SAVE.inventory);
      const canMerge = !!(mergeRecipe && mergeMatches.length >= mergeRecipe.needCount);
      const mergeBtnText = mergeRecipe
        ? `승급 → ${mergeRecipe.nextLabel} (${mergeMatches.length}/${mergeRecipe.needCount})`
        : (curItem.grade >= 11 ? 'UR++ 최대 등급' : 'UR 최대 등급');
      const batchPreview = simulateBatchMerge(SAVE.inventory);

      const subNavHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap">
          <div style="display:flex;gap:5px">
            <button class="tab-btn ${equipSubView === 'loadout' ? 'active' : ''}" data-eqview="loadout">장착 · 능력치</button>
            <button class="tab-btn ${equipSubView === 'inventory' ? 'active' : ''}" data-eqview="inventory">보유 장비 (${SAVE.inventory.length})</button>
            <button class="tab-btn ${equipSubView === 'chassis' ? 'active' : ''}" data-eqview="chassis">전차 격납고 (${unlockedList.length}/${CHASSIS.length})</button>
          </div>
          <div style="display:flex;gap:10px;align-items:center;font-size:11.8px">
            <span>전투력 <strong style="color:#f3c669">${computeCombatPower().toLocaleString()}</strong></span>
            <span>공격력 <strong>${totalAtk.toLocaleString()}</strong></span>
            <span>내구도 <strong>${totalHp.toLocaleString()}</strong></span>
          </div>
        </div>
      `;

      if (equipSubView === 'chassis') {
        const mythicCardHtml = `<div class="card" style="cursor:default;border-color:#7f1d1d;background:#0b0e13;display:flex;flex-direction:column;justify-content:space-between">
          <div>
            ${UI.chassisConceptHtml ? UI.chassisConceptHtml('mythic_unknown') : ''}
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px">
              ${UI.chassisTierBadgeHtml('신화')}
              <strong style="font-size:11px;color:#fca5a5">추후 공개</strong>
            </div>
            <h3 style="margin-top:4px;font-size:14px;color:#fca5a5">${MYTHIC_TEASER_CHASSIS.name}</h3>
          </div>
          <button class="sec" disabled style="width:100%;margin-top:8px">미공개 실루엣</button>
        </div>`;

        bodyHtml = `
          ${subNavHtml}
          ${showDevTest ? `<div style="display:flex;justify-content:flex-end;align-items:center;margin-bottom:6px"><button id="simAllClearBtn" class="sec dev-test-only" style="font-size:11px">올클리어 해금 테스트</button></div>` : ''}
          <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(235px,1fr))">
            ${CHASSIS.map(c => {
              const owned = unlockedList.includes(c.id);
              const isSel = SAVE.selChassis === c.id;
              let actionBtn = '';
              if (owned) {
                actionBtn = `<button class="tab-btn ${isSel ? 'active' : ''}" data-ch="${c.id}" style="flex:1">${isSel ? '탑승 중' : '탑승'}</button>`;
              } else if (c.unlockRule === 'easy_all') {
                actionBtn = `<button class="sec" disabled style="flex:1">쉬움 올클리어</button>`;
              } else if (c.unlockRule === 'hard_all') {
                actionBtn = `<button class="sec" disabled style="flex:1">어려움 올클리어</button>`;
              } else {
                actionBtn = `<button class="gold" data-buy-ch="${c.id}" style="flex:1" ${(SAVE.crystals || 0) >= c.priceCrystals ? '' : 'disabled'}>💎 ${c.priceCrystals.toLocaleString()}</button>`;
              }
              return `<div class="card ${c.grade === '전설' ? 't-transcend' : (c.grade === '에픽' ? 't-evo' : '')}" style="cursor:default;display:flex;flex-direction:column;justify-content:space-between">
                <div>
                  ${UI.chassisConceptHtml ? UI.chassisConceptHtml(c.id) : ''}
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px">
                    ${UI.chassisTierBadgeHtml(c.grade)}
                  </div>
                  <h3 style="margin:4px 0 3px;font-size:14px">${c.name}</h3>
                  <div style="font-size:10.8px;color:#9fb0c4;margin-bottom:8px;line-height:1.4">${(c.perks || []).slice(0, 2).join(' · ')}</div>
                </div>
                <div style="display:flex;gap:5px">${actionBtn}<button class="sec" data-modal3d-ch="${c.id}" style="padding:6px 9px">3D</button></div>
              </div>`;
            }).join('')}
            ${mythicCardHtml}
          </div>
        `;
      } else if (equipSubView === 'inventory') {
        const slotCounts = { all: SAVE.inventory.length };
        for (const s of EQ_SLOTS) slotCounts[s.id] = 0;
        SAVE.inventory.forEach(it => { slotCounts[it.slot] = (slotCounts[it.slot] || 0) + 1; });
        const invFilterBarHtml = [
          `<button class="tab-btn ${invSlotFilter === 'all' ? 'active' : ''}" data-invfilter="all" style="padding:4px 8px;font-size:11px">전체 (${slotCounts.all})</button>`,
          ...EQ_SLOTS.map(s => `<button class="tab-btn ${invSlotFilter === s.id ? 'active' : ''}" data-invfilter="${s.id}" style="padding:4px 8px;font-size:11px">${s.name} (${slotCounts[s.id] || 0})</button>`)
        ].join('');

        const filteredInv = SAVE.inventory
          .map((it, realIdx) => ({ it, realIdx }))
          .filter(entry => invSlotFilter === 'all' || entry.it.slot === invSlotFilter)
          .sort((a, b) => {
            const rankA = a.it.grade * 10 + (a.it.isSPlus ? 5 : 0);
            const rankB = b.it.grade * 10 + (b.it.isSPlus ? 5 : 0);
            return (rankB - rankA) || (b.it.lv - a.it.lv);
          });

        const invHtml = filteredInv.map(({ it, realIdx }) => {
          const s = EQ_SLOT_BY_ID[it.slot];
          const equippedIt = SAVE.equipped[it.slot];
          const diffVal = itemStatValue(it) - itemStatValue(equippedIt);
          const diffTag = diffVal > 0
            ? `<span style="color:#4ade80;font-weight:800">▲+${diffVal}</span>`
            : (diffVal < 0 ? `<span style="color:#f87171">▼${diffVal}</span>` : `<span style="color:#8fa0b5">동일</span>`);
          return `<div class="eq-slot eq-g${it.grade} ${it.isSPlus ? 'eq-splus' : ''}" data-inv="${realIdx}">
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:3px">
              ${UI.equipIconHtml(it.slot, it.attr, it.grade, it.isSPlus, 28)}
              <div style="min-width:0;flex:1">
                <div class="eq-badge-row">${UI.gradeBadgeHtml(it.grade, `Lv.${it.lv}`, it.isSPlus)}${attrPillHtml(it.attr)}</div>
              </div>
            </div>
            <div class="shop-nowrap" style="font-size:11.5px;font-weight:800;color:#eef2f7">${it.name}</div>
            <div style="display:flex;justify-content:space-between;font-size:10.8px;margin-top:2px">
              <span style="color:#cbd5e1;font-weight:700">${s.statType === 'atk' ? '공격력' : '내구도'} +${itemStatValue(it).toLocaleString()}</span>
              ${diffTag}
            </div>
          </div>`;
        }).join('') || `<div class="scard" style="color:#8fa0b5">보유 중인 예비 장비가 없습니다.</div>`;

        bodyHtml = `
          ${subNavHtml}
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px">
            <div style="display:flex;gap:4px;flex-wrap:wrap">${invFilterBarHtml}</div>
            <div style="display:flex;gap:6px">
              <button id="eqBatchMergeBtn" class="gold" ${batchPreview.totalMerges > 0 ? '' : 'disabled'}>일괄 합성 (${batchPreview.totalMerges})</button>
              <button id="eqClearInvBtn" class="sec" ${SAVE.inventory.length ? '' : 'disabled'}>일반 분해</button>
            </div>
          </div>
          <div class="inv-grid">${invHtml}</div>
        `;
      } else {
        const renderSlotCard = (s) => {
          const it = SAVE.equipped[s.id];
          const g = it ? it.grade : 0;
          const val = itemStatValue(it);
          return `<div class="eq-slot eq-g${g} ${it.isSPlus ? 'eq-splus' : ''} ${selectedEqSlot === s.id ? 'sel' : ''}" data-eqslot="${s.id}">
            <div style="display:flex;align-items:center;gap:7px">
              ${UI.equipIconHtml(s.id, it.attr, g, it.isSPlus, 34)}
              <div style="min-width:0;flex:1">
                <div class="eq-badge-row">${UI.gradeBadgeHtml(g, `Lv.${it.lv}`, it.isSPlus)}${attrPillHtml(it.attr)}</div>
                <div class="shop-nowrap" style="font-size:12px;font-weight:800;color:#eef2f7;margin-top:2px">${it.name}</div>
              </div>
              <div style="text-align:right;flex-shrink:0">
                <div style="font-size:10px;color:#8fa0b5">${s.statType === 'atk' ? '공격력' : '내구도'}</div>
                <strong style="font-size:13px;color:#f3c669">+${val.toLocaleString()}</strong>
              </div>
            </div>
          </div>`;
        };

        const leftSlotsHtml = EQ_SLOTS.filter(s => s.col === 'left').map(renderSlotCard).join('');
        const rightSlotsHtml = EQ_SLOTS.filter(s => s.col === 'right').map(renderSlotCard).join('');
        const optListHtml = getItemOptions(curItem).map(o => `
          <div class="opt-row ${o.unlocked ? 'unlocked' : ''} ${o.isSPlus ? 'splus' : ''}">
            <span class="shop-nowrap"><strong>[${o.tier}]</strong> ${o.label.replace(/^✦\s*/, '')}</span>
            <strong style="font-size:10px;color:${o.unlocked ? '#4ade80' : '#6e8096'};flex-shrink:0">${o.unlocked ? 'ON' : o.tier}</strong>
          </div>
        `).join('');

        const powerRatio = Math.min(100, Math.round((curItem.grade + 1) / 12 * 100));
        const mainStatLabel = curSlot.statType === 'atk' ? '무기 공격력' : '장갑 내구도';

        bodyHtml = `
          ${subNavHtml}
          <div class="sio-equip-layout">
            <div style="display:flex;flex-direction:column;gap:6px">${leftSlotsHtml}</div>
            <div class="sio-hero-box">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
                ${UI.chassisTierBadgeHtml(dispCh.grade)}
                <strong style="font-size:12.5px;color:#eef2f7">${dispCh.name}</strong>
              </div>
              <div id="hangarTankWrap" title="드래그하여 3D 회전">
                <canvas id="hangarTankCanvas" width="280" height="154"></canvas>
                <button id="openStudio3DBtn" class="sec" style="position:absolute;bottom:6px;right:6px;padding:3px 8px;font-size:10.5px">${ic('cube3d', 12)} 확대</button>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;font-size:11px;background:#0c1118;border:1px solid #1f2a38;border-radius:6px;padding:6px 8px">
                <div>치명타 <strong style="color:#fbbf24">${totalCritRate}%</strong></div>
                <div>치명피해 <strong style="color:#fbbf24">${totalCritDmg}%</strong></div>
                <div>쿨감 <strong style="color:#7dd3fc">${Math.round(Math.min(0.72, meta.eqCd + acc.cdPct + (selCh.cdBonus || 0)) * 100)}%</strong></div>
                <div>험지저항 <strong style="color:#86efac">${selCh.allTerrainImmune ? '면역' : `${Math.round(Math.min(0.95, (meta.eqTerrainRes || 0) + (selCh.terrainResBonus || 0)) * 100)}%`}</strong></div>
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px">${rightSlotsHtml}</div>
          </div>

          <div class="eq-detail">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
              <div style="display:flex;align-items:center;gap:8px">
                ${UI.equipIconHtml(curItem.slot, curItem.attr, curItem.grade, curItem.isSPlus, 36)}
                <div style="display:flex;align-items:center;gap:5px">
                  <strong style="font-size:14px;color:#f8fafc">${curItem.name}</strong>
                  ${UI.gradeBadgeHtml(curItem.grade, `Lv.${curItem.lv}`, curItem.isSPlus)}
                </div>
              </div>
              <div style="display:flex;gap:6px">
                <button id="eqUpBtn" ${canUp ? '' : 'disabled'}>강화 (샘플 ${upCostSamples} · 설계도 ${upCostBp})</button>
                <button id="eqMergeBtn" class="gold" ${canMerge ? '' : 'disabled'}>${mergeBtnText}</button>
              </div>
            </div>

            <div class="wstat-grid">
              <div class="wstat-box">
                <div class="wstat-lbl">${curSlot.id === 'weapon' ? '주무기 공격력' : mainStatLabel}</div>
                <div class="wstat-val" style="color:#f3c669">+${curMainVal.toLocaleString()}</div>
                <div class="wstat-bar"><div class="wstat-fill" style="width:${powerRatio}%"></div></div>
              </div>
              <div class="wstat-box">
                <div class="wstat-lbl">다음 강화 (Lv.${curItem.lv + 1})</div>
                <div class="wstat-val" style="color:#4ade80">+${nextLvGain.toLocaleString()}</div>
                <div class="wstat-bar"><div class="wstat-fill" style="width:${Math.min(100, curItem.lv * 5)}%;background:#2ea043"></div></div>
              </div>
              <div class="wstat-box">
                <div class="wstat-lbl">속성 · 보조 효과</div>
                <div class="wstat-val shop-nowrap" style="font-size:12px;color:${attrMeta.color}">${attrMeta.label} · ${getSlotSubStatSummary(curSlot.id, curItem.grade)}</div>
              </div>
              <div class="wstat-box">
                <div class="wstat-lbl">특수 옵션 개방</div>
                <div class="wstat-val" style="color:#7dd3fc">${getItemOptions(curItem).filter(o => o.unlocked).length} / 4 개방</div>
              </div>
            </div>
            <div class="opt-list">${optListHtml}</div>
          </div>
        `;
      }
    }

    // =========================================================================
    // TAB 3: 보급소 (Clean Single-Line Cards, Zero 2-Line Wrapping, Sub-Tabbed)
    // =========================================================================
    else if (activeTab === 'shop') {
      const bulkCnt = Math.min(200, Math.floor((SAVE.samples || 0) / 54));
      const fb = SAVE.firstBuys || {};
      const todayPick = getTodayPickupInfo();

      const shopTabsHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
          <div style="display:flex;gap:5px">
            <button class="tab-btn ${shopSubTab === 'gacha' ? 'active' : ''}" data-shopsub="gacha">장비 보급</button>
            <button class="tab-btn ${shopSubTab === 'packs' ? 'active' : ''}" data-shopsub="packs">초회 · 크리스탈</button>
            <button class="tab-btn ${shopSubTab === 'exchange' ? 'active' : ''}" data-shopsub="exchange">물자 교환 · 출석${attState.canClaim ? ' ●' : ''}</button>
          </div>
          ${(SAVE.sPlusTickets || 0) > 0
            ? `<button id="openSPlusTicketShopBtn" class="gold">S+ 선택권 사용 (${SAVE.sPlusTickets}매)</button>`
            : `<span style="font-size:11.5px;color:#9fb0c4">확정 보장: S <strong style="color:#eef2f7">${pitySLeft}회</strong> · S+ <strong style="color:#f3c669">${pitySPLeft}회</strong></span>`}
        </div>
      `;

      const cIc = (k, sz = 14) => (UI.currencyIconHtml ? UI.currencyIconHtml(k, sz) : '');
      if (shopSubTab === 'packs') {
        const spdOwned = !!SAVE.speedBoostOwned;
        const speedBoostCardHtml = `
          <div class="stat-banner" style="justify-content:space-between;border-color:#0284c7;background:linear-gradient(90deg,rgba(12,26,44,.95),rgba(16,38,52,.92));margin-bottom:8px;padding:9px 12px">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              ${cIc('speed_boost', 24)}
              <div>
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                  <strong style="font-size:13.5px;color:#f8fafc">전술 가속 모듈 (영구 배속권)</strong>
                  <span class="rw-tag-passive">${cIc('speed_boost', 13)} 전투 1.5x · 2.0x 배속 영구 해금</span>
                  <span class="rw-tag-gem">${cIc('crystal', 13)} +3,000 크리스탈</span>
                </div>
                <div style="font-size:11px;color:#94a3b8;margin-top:2px">인게임 시점 전환 버튼 옆 [배속 조정] 버튼을 즉시 활성화합니다.</div>
              </div>
            </div>
            <button id="shopBuySpeedBoostBtn" class="${spdOwned ? 'sec' : 'gold'}" ${spdOwned ? 'disabled' : ''} style="padding:7px 14px">${spdOwned ? '영구 해금 완료' : '₩3,300'}</button>
          </div>
        `;

        const firstBuyCardsHtml = FIRST_BUY_PACKS.map(pk => {
          const bought = !!fb[pk.id];
          const tags = [];
          tags.push(`<span class="rw-tag-gem">${cIc('crystal', 13)} ${(pk.crystals || 0).toLocaleString()}</span>`);
          if (pk.tickets) {
            tags.push(`<span class="rw-tag-major">${cIc('ticket_splus', 13)} S+ 선택권 ×${pk.tickets}</span>`);
          } else if (pk.bonusSPlusWeapon) {
            tags.push(`<span class="rw-tag-major">${cIc('splus_weapon', 13)} S+ 주무기 ×1</span>`);
          }
          if (pk.samples > 0) {
            tags.push(`<span class="rw-tag-mat">${cIc('sample', 13)} 샘플 ${(pk.samples || 0).toLocaleString()}</span>`);
          }
          if (pk.blueprints > 0) {
            tags.push(`<span class="rw-tag-mat">${cIc('blueprint', 13)} 설계도 ${(pk.blueprints || 0).toLocaleString()}</span>`);
          }
          if (pk.booster) {
            tags.push(`<span class="rw-tag-passive">${cIc('passive_boost', 13)} 영구 보상 +30%</span>`);
          }
          return `<div class="shop-card featured" style="display:flex;flex-direction:column;justify-content:space-between;gap:8px">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
                <span class="splus-pill">1회 한정</span>
                <strong style="font-size:13px;color:#f3c669">₩${pk.priceWon.toLocaleString()}</strong>
              </div>
              <h3 class="shop-nowrap" style="margin:6px 0 6px;font-size:13.5px">${pk.title.replace(' 패키지', '')}</h3>
              <div style="display:flex;flex-wrap:wrap;gap:4px">${tags.join('')}</div>
            </div>
            <button class="${bought ? 'sec' : 'gold'}" data-buy-fb="${pk.id}" style="width:100%" ${bought ? 'disabled' : ''}>${bought ? '구매 완료' : `₩${pk.priceWon.toLocaleString()}`}</button>
          </div>`;
        }).join('');

        const regularCrystalHtml = REGULAR_CRYSTAL_PACKS.map(rc => `
          <div class="shop-card" style="display:flex;flex-direction:column;justify-content:space-between;gap:8px">
            <div>
              <span class="badge">유료 재화 상시 보급</span>
              <h3 class="shop-nowrap" style="margin:7px 0 4px;font-size:15px;color:#bae6fd;display:flex;align-items:center;gap:5px">${cIc('crystal', 18)} ${rc.crystals.toLocaleString()}</h3>
              ${rc.bonusText ? `<span class="rw-tag-passive">${cIc('passive_boost', 12)} ${rc.bonusText}</span>` : ''}
            </div>
            <button class="tab-btn active" data-buy-reg="${rc.id}" style="width:100%">₩${rc.priceWon.toLocaleString()}</button>
          </div>
        `).join('');

        bodyHtml = `
          ${shopTabsHtml}
          ${speedBoostCardHtml}
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin:2px 0 6px;flex-wrap:wrap">
            <h2 style="margin:0">초회 한정 패키지 <span style="font-size:10.5px;color:#94a3b8;font-weight:600">(VAT 포함)</span></h2>
            <div style="display:flex;gap:6px">
              <button type="button" id="shopRestoreIapBtn" class="sec" style="padding:4px 9px;font-size:11px">구매 내역 복원</button>
              <button type="button" id="shopBillingPolicyBtn" class="sec" style="padding:4px 9px;font-size:11px">청약철회·약관</button>
            </div>
          </div>
          <div class="shop-4grid" style="margin-bottom:10px">${firstBuyCardsHtml}</div>
          <h2 style="margin:2px 0 6px">상시 크리스탈 <span style="font-size:10.5px;color:#94a3b8;font-weight:600">(VAT 포함)</span></h2>
          <div class="shop-4grid">${regularCrystalHtml}</div>
        `;
      } else if (shopSubTab === 'exchange') {
        const freePkgHtml = FREE_RESOURCE_BUNDLES.map(pkg => `
          <div class="shop-card featured" style="display:flex;flex-direction:column;justify-content:space-between;gap:8px">
            <div>
              <span class="splus-pill">합본 물자 보급</span>
              <h3 class="shop-nowrap" style="margin:5px 0 6px;font-size:13.5px">${pkg.title}</h3>
              <div style="display:flex;flex-wrap:wrap;gap:4px">
                <span class="rw-tag-mat">${cIc('sample', 13)} 연구 샘플 ${(pkg.samples || 0).toLocaleString()}</span>
                <span class="rw-tag-mat">${cIc('blueprint', 13)} 설계도 ${(pkg.blueprints || 0).toLocaleString()}장</span>
              </div>
            </div>
            <button class="gold" data-buy-frpkg="${pkg.id}" style="width:100%" ${(SAVE.crystals || 0) >= pkg.costCrystals ? '' : 'disabled'}>${cIc('crystal', 14)} ${pkg.costCrystals.toLocaleString()}</button>
          </div>
        `).join('');

        const freeExHtml = FREE_CURRENCY_EXCHANGES.map(ex => {
          const isSample = (ex.samples || 0) > 0;
          return `
          <div class="shop-card" style="display:flex;flex-direction:column;justify-content:space-between;gap:8px">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
                <span class="badge">물자 교환</span>
                ${ex.sub && ex.sub.includes('+') ? `<span class="rw-tag-passive" style="font-size:9.8px;padding:1px 5px">${ex.sub}</span>` : ''}
              </div>
              <div style="margin:7px 0 2px;display:flex;align-items:center;gap:6px">
                ${cIc(isSample ? 'sample' : 'blueprint', 20)}
                <strong style="font-size:13px;color:#f8fafc">${isSample ? `연구 샘플 ${ex.samples.toLocaleString()}` : `장비 설계도 ${ex.blueprints.toLocaleString()}장`}</strong>
              </div>
            </div>
            <button class="sec" data-buy-ex="${ex.id}" style="width:100%" ${(SAVE.crystals || 0) >= ex.costCrystals ? '' : 'disabled'}>${cIc('crystal', 14)} ${ex.costCrystals.toLocaleString()}</button>
          </div>`;
        }).join('');

        const renderAttCell = (d, idx) => {
          const done = idx < attState.claimed;
          const isToday = idx === attState.claimed && attState.canClaim;
          const borderCol = done ? '#2ea043' : (isToday ? '#e09f3e' : '#243244');
          const bgCol = isToday ? 'rgba(224,159,62,0.12)' : '#0e141d';
          const items = [`<span class="rw-tag-gem">${cIc('crystal', 13)} ${d.crystals.toLocaleString()}</span>`];
          if (d.samples > 0) items.push(`<span class="rw-tag-mat">${cIc('sample', 13)} 샘플 ${d.samples.toLocaleString()}</span>`);
          if (d.blueprints > 0) items.push(`<span class="rw-tag-mat">${cIc('blueprint', 13)} 설계도 ${d.blueprints}</span>`);
          if (d.bonusKind === 'gearA') items.push(`<span class="rw-tag-mat">${cIc('gear_a', 13)} A등급 장비</span>`);
          if (d.bonusKind === 'gearS') items.push(`<span class="rw-tag-major">${cIc('gear_s', 13)} S등급 장비</span>`);
          if (d.bonusKind === 'sPlus') items.push(`<span class="rw-tag-major">${cIc('ticket_splus', 13)} S+ 장비 선택권</span>`);
          return `<div style="padding:8px 8px;border-radius:6px;border:1px solid ${borderCol};background:${bgCol};display:flex;flex-direction:column;justify-content:space-between;gap:5px">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="font-size:11px;color:${isToday ? '#fde68a' : '#9fb0c4'}">${idx + 1}일차</strong>
              <span style="font-size:10px;font-weight:800;color:${done ? '#4ade80' : (isToday ? '#fbbf24' : '#64748b')}">${done ? '수령 완료' : (isToday ? '오늘 수령' : '대기')}</span>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:4px">${items.join('')}</div>
          </div>`;
        };

        const attRowTop = WELCOME_ATTENDANCE_DAYS.slice(0, 4).map((d, i) => renderAttCell(d, i)).join('');
        const attRowBottom = WELCOME_ATTENDANCE_DAYS.slice(4, 7).map((d, i) => renderAttCell(d, i + 4)).join('');

        bodyHtml = `
          ${shopTabsHtml}
          <div class="shop-3grid" style="margin-bottom:8px">${freePkgHtml}</div>
          <div class="shop-4grid" style="margin-bottom:10px">${freeExHtml}</div>
          <div class="card" style="cursor:default">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
              <strong style="font-size:13.5px">7일 출석 보급 (${attState.claimed}/7)</strong>
              <div style="display:flex;gap:6px">
                <button class="gold" data-claim-att="1" ${attState.canClaim ? '' : 'disabled'}>${attState.allDone ? '완료' : (attState.canClaim ? `${attState.claimed + 1}일차 수령` : '수령 완료')}</button>
                ${showDevTest && !attState.allDone && !attState.canClaim ? `<button id="testNextAttDayBtn" class="sec dev-test-only" style="font-size:11px">다음 날</button>` : ''}
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:6px">${attRowTop}</div>
            <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px">${attRowBottom}</div>
          </div>
        `;
      } else {
        const weekdayBarHtml = WEEKDAY_PICKUP_SCHEDULE.map(w => {
          const isToday = w.dayIdx === todayPick.dayIdx;
          const am = EQ_ATTR_BY_ID[w.attrId];
          return `<span class="badge" style="padding:2px 5px;${isToday ? 'border-color:#e09f3e;color:#fbbf24;background:rgba(224,159,62,0.18)' : ''}">${w.dayShort}·${am.label}</span>`;
        }).join('');

        bodyHtml = `
          ${shopTabsHtml}
          <div class="stat-banner" style="justify-content:space-between;margin-bottom:8px;padding:6px 12px">
            <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;font-size:11.8px">
              <span style="display:inline-flex;align-items:center;gap:5px"><span class="rw-tag-gem">유료 재화</span> ${cIc('crystal', 15)} <strong>크리스탈 ${(SAVE.crystals || 0).toLocaleString()}</strong></span>
              <span style="display:inline-flex;align-items:center;gap:5px"><span class="rw-tag-mat" style="border-color:#10b981;color:#6ee7b7">무료 재화</span> ${cIc('sample', 15)} <strong>연구 샘플 ${(SAVE.samples || 0).toLocaleString()}</strong></span>
            </div>
            <span style="font-size:11px;color:#94a3b8">각 보급 상자 버튼의 아이콘으로 소모 재화를 확인하세요</span>
          </div>
          <div class="shop-3grid" style="flex:1;align-items:stretch">
            <div class="shop-card featured">
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
                  <span class="splus-pill">전 속성 통합</span>
                  <span class="rw-tag-gem" style="font-size:10px">${cIc('crystal', 12)} 유료 재화(크리스탈)</span>
                </div>
                <div class="card-head">${UI.equipIconHtml('weapon', 'melee', 6, true, 40)}<div class="card-head-text"><h3 class="shop-nowrap" style="font-size:15px;margin-top:2px">고급 군수 보급</h3></div></div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:8px 0;font-size:11px;background:#0d131c;padding:7px 8px;border-radius:5px;border:1px solid #1f2a38">
                  <div class="shop-nowrap">S+ 선택권 <strong style="color:#fbbf24">0.5%</strong></div>
                  <div class="shop-nowrap">S+ 장비 <strong style="color:#fbbf24">2.0%</strong></div>
                  <div class="shop-nowrap">S 장비 <strong>7.5%</strong></div>
                  <div class="shop-nowrap">A 장비 <span style="color:#8fa0b5">90.0%</span></div>
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
                <button id="premDraw1Btn" class="sec" ${SAVE.crystals >= 300 ? '' : 'disabled'}>1회 · ${cIc('crystal', 14)} 300</button>
                <button id="premDraw10Btn" class="gold" ${SAVE.crystals >= 2680 ? '' : 'disabled'}>10회 · ${cIc('crystal', 14)} 2,680</button>
              </div>
            </div>

            <div class="shop-card" style="border-color:#2a5a8c;border-top:2px solid #3898ec">
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
                  <span class="badge" style="color:#7dd3fc;border-color:#2a5a8c">${todayPick.dayLabel} 픽업</span>
                  <span class="rw-tag-gem" style="font-size:10px">${cIc('crystal', 12)} 유료 재화(크리스탈)</span>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:4px">
                  <div class="card-head">${UI.equipIconHtml('weapon', todayPick.attrId, 6, true, 40)}<div class="card-head-text"><h3 class="shop-nowrap" style="font-size:15px;margin-top:2px">[${todayPick.attrMeta.label}] 전용 보급</h3></div></div>
                  ${showDevTest ? `<button id="cycleWeekdayBtn" class="sec dev-test-only" style="padding:3px 6px;font-size:10px">요일</button>` : ''}
                </div>
                <div class="shop-nowrap" style="font-size:11px;color:#93c5fd;margin:4px 0 6px;font-weight:700">[${todayPick.attrMeta.label}] 속성 100% 출현</div>
                <div style="display:flex;gap:3px;flex-wrap:wrap;margin-bottom:6px">${weekdayBarHtml}</div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
                <button id="attrDraw1Btn" class="sec" ${SAVE.crystals >= 300 ? '' : 'disabled'}>1회 · ${cIc('crystal', 14)} 300</button>
                <button id="attrDraw10Btn" class="gold" ${SAVE.crystals >= 2680 ? '' : 'disabled'}>10회 · ${cIc('crystal', 14)} 2,680</button>
              </div>
            </div>

            <div class="shop-card" style="border-top:2px solid #10b981">
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
                  <span class="badge" style="color:#6ee7b7;border-color:#065f46">일반 물자</span>
                  <span class="rw-tag-mat" style="font-size:10px;border-color:#10b981;color:#6ee7b7">${cIc('sample', 12)} 무료 재화(연구 샘플)</span>
                </div>
                <div class="card-head">${UI.equipIconHtml('armor', 'support', 2, false, 40)}<div class="card-head-text"><h3 class="shop-nowrap" style="font-size:15px;margin-top:2px">일반 전술 보급</h3></div></div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:8px 0;font-size:11px;background:#0d131c;padding:7px 8px;border-radius:5px;border:1px solid #1f2a38">
                  <div class="shop-nowrap">S 장비 <strong style="color:#7dd3fc">2.5%</strong></div>
                  <div class="shop-nowrap">A 장비 <strong>8.5%</strong></div>
                  <div class="shop-nowrap">B 장비 <span style="color:#8fa0b5">23.0%</span></div>
                  <div class="shop-nowrap">C 장비 <span style="color:#8fa0b5">66.0%</span></div>
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr 1.25fr;gap:5px">
                <button id="draw1Btn" class="sec" ${SAVE.samples >= 60 ? '' : 'disabled'}>1회 · ${cIc('sample', 13)} 60</button>
                <button id="draw5Btn" class="sec" ${SAVE.samples >= 270 ? '' : 'disabled'}>5회 · ${cIc('sample', 13)} 270</button>
                <button id="drawBulkFreeBtn" class="tab-btn active" ${bulkCnt >= 1 ? '' : 'disabled'}>${cIc('sample', 13)} 일괄(${bulkCnt})</button>
              </div>
            </div>
          </div>
        `;
      }
    }

    // =========================================================================
    // TAB 4: 작전 패스 (Zero-Scroll 5x2 All-10-Stages Bento Grid)
    // =========================================================================
    else if (activeTab === 'pass') {
      const clearedCount = BATTLE_PASS_TIERS.filter(t => isStageClearedAnyDiff(t.stageIdx)).length;
      const tilesHtml = BATTLE_PASS_TIERS.map(tier => {
        const unlocked = isStageClearedAnyDiff(tier.stageIdx);
        const fDone = !!SAVE.battlePassFreeClaimed[tier.step];
        const pDone = !!SAVE.battlePassPaidClaimed[tier.step];
        const paidMain = tier.paidTickets
          ? `💎${(tier.paidGems / 1000).toFixed(0)}K+선택권×${tier.paidTickets}`
          : `💎${(tier.paidGems / 1000).toFixed(0)}K+샘플${(tier.paidSamples / 1000).toFixed(0)}K`;
        return `<div class="pass-tile ${unlocked ? 'unlocked' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <strong style="font-size:12.5px;color:${unlocked ? '#f3c669' : '#8fa0b5'}">STAGE ${tier.step}</strong>
            <span style="font-size:10px;font-weight:800;color:${unlocked ? '#4ade80' : '#5c6d82'}">${unlocked ? '달성' : '잠금'}</span>
          </div>
          <button class="${fDone ? 'sec' : 'tab-btn active'}" data-bp-free="${tier.step}" style="width:100%;padding:5px 6px;font-size:11px;justify-content:space-between" ${unlocked && !fDone ? '' : 'disabled'}>
            <span>무료</span><strong>${fDone ? '완료' : `💎${tier.freeGems.toLocaleString()}`}</strong>
          </button>
          <button class="${pDone ? 'sec' : 'gold'}" data-bp-paid="${tier.step}" style="width:100%;padding:5px 6px;font-size:10.5px;justify-content:space-between" ${SAVE.battlePassPaid && unlocked && !pDone ? '' : 'disabled'}>
            <span>패스</span><strong class="shop-nowrap">${pDone ? '완료' : paidMain}</strong>
          </button>
        </div>`;
      }).join('');

      bodyHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;background:var(--bg-surface);border:1px solid #8a6220;border-radius:var(--r-lg);padding:8px 12px;margin-bottom:8px">
          <div>
            <strong style="font-size:14px;color:#f8fafc">STAGE 1~10 작전 패스 (${clearedCount}/10)</strong>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button id="buyBattlePassBtn" class="${SAVE.battlePassPaid ? 'sec' : 'gold'}" ${SAVE.battlePassPaid ? 'disabled' : ''}>${SAVE.battlePassPaid ? '패스 활성됨' : '프리미엄 개방 (₩19,000)'}</button>
            ${!SAVE.battlePassPaid ? `<button id="passRestoreIapBtn" class="sec">구매 복원</button>` : ''}
            <button id="claimAllPassBtn" class="tab-btn active" ${alerts.passReady > 0 ? '' : 'disabled'}>일괄 수령 (${alerts.passReady})</button>
          </div>
        </div>
        <div class="pass-bento-grid">${tilesHtml}</div>
      `;
    }

    // =========================================================================
    // TAB 5: 강습 레이드 (Concise Silhouette Teaser)
    // =========================================================================
    else if (activeTab === 'raid') {
      bodyHtml = `
        <div class="card" style="cursor:default;border-color:#4c1d26;background:#0a0d12;padding:14px;flex:1;display:flex;flex-direction:column;justify-content:space-between">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px">
            <div style="display:flex;align-items:center;gap:8px">
              <span class="rbadge" style="color:#fca5a5;background:#240d11;border-color:#e5484d">출시 예정</span>
              <strong style="font-size:16px;color:#f8fafc">PROJECT: ARCHON COLOSSUS</strong>
            </div>
            <div style="display:flex;gap:6px;font-size:11px">
              <span class="badge">LV.30 자율 특성 결전</span>
              <span class="badge" style="color:#f3c669;border-color:#8a6220">상위권 UR++ 주무기 보상</span>
            </div>
          </div>
          <div style="flex:1;min-height:0;display:flex;align-items:center;justify-content:center">${UI.raidSilhouetteHtml ? UI.raidSilhouetteHtml() : ''}</div>
        </div>
      `;
    }

    // =========================================================================
    // TAB 6: 전술 도감 (Zero Internal Scroll Box, Clean Category Tabs + Cards Tab)
    // =========================================================================
    else if (activeTab === 'evo') {
      const allCodex = buildCodexEntries();
      const secCounts = { gear: [0, 0], enemy: [0, 0], trait: [0, 0], transcend: [0, 0], chassis: [0, 0] };
      allCodex.forEach(e => {
        secCounts[e.section][1]++;
        if (e.seen) secCounts[e.section][0]++;
      });

      const secTabsHtml = [
        { id: 'gear',      label: `장비 (${secCounts.gear[0]}/${secCounts.gear[1]})` },
        { id: 'chassis',   label: `기체 (${secCounts.chassis[0]}/${secCounts.chassis[1]})` },
        { id: 'trait',     label: `특성 (${secCounts.trait[0]}/${secCounts.trait[1]})` },
        { id: 'transcend', label: `초월 (${secCounts.transcend[0]}/${secCounts.transcend[1]})` },
        { id: 'enemy',     label: `적 (${secCounts.enemy[0]}/${secCounts.enemy[1]})` },
        { id: 'cards',     label: `전술 카드 (${ticketState.avail})` }
      ].map(s => `<button class="tab-btn ${codexSectionTab === s.id ? 'active' : ''}" data-csec="${s.id}" style="padding:5px 10px;font-size:11.5px">${s.label}</button>`).join('');

      if (codexSectionTab === 'cards') {
        const evoCardsHtml = EVO_CARDS.map(c => {
          const lv = (SAVE.evoCards && SAVE.evoCards[c.id]) || 0;
          const isMax = lv >= c.maxLv && c.maxLv < 900;
          return `<div class="evo-perk ${c.kind === 'key' ? 'key' : ''} ${lv > 0 ? 'unlocked' : ''}" style="display:flex;gap:9px;align-items:flex-start">
            ${UI.iconHtml(c.icon, 36)}
            <div style="min-width:0;flex:1">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;margin-bottom:3px">
                <strong style="font-size:12px;color:#eef2f7;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${c.name}</strong>
                <strong style="font-size:11px;color:${isMax ? '#4ade80' : '#fbbf24'};flex-shrink:0">${c.maxLv >= 900 ? `Lv.${lv}` : `Lv.${lv}/${c.maxLv}`}</strong>
              </div>
              <p style="font-size:10.8px;color:#9fb0c4;line-height:1.35;margin:0">${c.desc}</p>
            </div>
          </div>`;
        }).join('');

        bodyHtml = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
            <div style="display:flex;gap:5px;flex-wrap:wrap">${secTabsHtml}</div>
            <div style="display:flex;gap:6px">
              <button id="evoDraw1Btn" class="gold" ${ticketState.avail > 0 ? '' : 'disabled'}>1장 뽑기 (${ticketState.avail})</button>
              <button id="evoDrawAllBtn" class="sec" ${ticketState.avail > 1 ? '' : 'disabled'}>전량 뽑기</button>
            </div>
          </div>
          <div class="evo-card-grid">${evoCardsHtml}</div>
        `;
      } else {
        const secEntries = allCodex.filter(e => e.section === codexSectionTab);
        const codexGridHtml = secEntries.map(e => {
          const btnHtml = e.claimed
            ? `<span style="font-size:10.5px;color:#4ade80;font-weight:800">완료</span>`
            : (e.seen
              ? `<button class="gold" data-claim-codex="${e.claimKey}" style="padding:3px 8px;font-size:10.8px">+${e.gems.toLocaleString()}</button>`
              : `<span style="font-size:10.5px;color:#6e8096">💎${e.gems.toLocaleString()}</span>`);
          const visualHtml = e.section === 'gear'
            ? UI.equipIconHtml(e.slot, 'aoe', e.grade, e.isSPlus, 28)
            : (e.section === 'trait' || e.section === 'transcend' ? UI.iconHtml(e.id, 28) : '');
          return `<div class="card" style="cursor:default;padding:8px 10px;opacity:${e.seen ? '1' : '0.62'};border-color:${e.seen && !e.claimed ? '#e09f3e' : '#1f2a38'};display:flex;justify-content:space-between;align-items:center;gap:8px">
            <div style="display:flex;align-items:center;gap:7px;min-width:0">
              ${visualHtml}
              <strong class="shop-nowrap" style="font-size:12px;color:#eef2f7">${e.title}</strong>
            </div>
            <div style="flex-shrink:0">${btnHtml}</div>
          </div>`;
        }).join('');

        bodyHtml = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
            <div style="display:flex;gap:5px;flex-wrap:wrap">${secTabsHtml}</div>
            <button id="claimAllCodexBtn" class="gold" ${alerts.codexReadyCount > 0 ? '' : 'disabled'}>일괄 수령 (+${alerts.codexReadyGems.toLocaleString()})</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:6px">${codexGridHtml}</div>
        `;
      }
    }

    // =========================================================================
    // TAB 7: 서버 랭킹 (Zero-Scroll 2-Column Top-10 Bento Grid + Pinned My Rank)
    // =========================================================================
    else if (activeTab === 'rank') {
      const snap = getServerRankingSnapshot(rankSubTab);
      const allCleared = isAllStagesClearedAtDiff(0);
      const endlessUnlocked = allCleared || showDevTest;
      const myExpected = getWeeklyRankRewardByModeAndRank(rankSubTab, snap.myRow.rank);

      const topRows = snap.rows.slice(0, 10);
      const rankListHtml = topRows.map(r => {
        const cls = r.isMe ? 'me' : (r.rank === 1 ? 'top1' : (r.rank <= 3 ? 'top3' : ''));
        const valText = rankSubTab === 'progress'
          ? `${r.stars}/60`
          : (rankSubTab === 'endless'
            ? `${r.endlessScore.toLocaleString()}점`
            : `전투력 ${r.power.toLocaleString()}`);
        const rowRew = getWeeklyRankRewardByModeAndRank(rankSubTab, r.rank);
        return `<div class="rank-row ${cls}">
          <strong style="color:${r.rank <= 3 ? '#fbbf24' : '#8fa0b5'}">#${r.rank}</strong>
          <div style="min-width:0"><strong class="shop-nowrap" style="display:block;color:${r.isMe ? '#fbbf24' : '#eef2f7'}">${r.name}${r.isMe ? ' (나)' : ''}</strong><div class="shop-nowrap" style="font-size:10px;color:#8fa0b5">${r.ch}</div></div>
          <strong class="shop-nowrap" style="color:#eef2f7">${valText}</strong>
          <span class="shop-nowrap" style="font-size:10.5px;color:${rowRew.noReward ? '#5c6d82' : '#f3c669'};text-align:right">${rowRew.shortLabel}</span>
        </div>`;
      }).join('');

      bodyHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;background:var(--bg-surface);border:1px solid #8a6220;border-radius:var(--r-lg);padding:8px 12px;margin-bottom:7px">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:12px">
            <strong style="font-size:14px;color:#f8fafc">내 순위 #${snap.myRow.rank} · ${SAVE.commanderName}</strong>
            <span style="color:#9fb0c4">월요일 09:00 우편 정산</span>
            <span style="color:#f3c669;font-weight:700">${rankSubTab === 'raid' ? '추후 오픈' : myExpected.shortLabel}</span>
          </div>
          <div style="display:flex;gap:6px">
            <button id="editCmdNameBtn" class="sec" style="padding:5px 10px;font-size:11px">닉네임</button>
            <button id="openRankMailBtn" class="gold" style="padding:5px 10px;font-size:11px">우편함 (${alerts.unreadMail})</button>
            ${showDevTest ? `<button id="simRankSettleBtn" class="sec dev-test-only" style="padding:5px 9px;font-size:11px">정산 테스트</button>` : ''}
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:7px">
          <div style="display:flex;gap:5px">
            <button class="tab-btn ${rankSubTab === 'power' ? 'active' : ''}" data-rksub="power">전투력</button>
            <button class="tab-btn ${rankSubTab === 'endless' ? 'active' : ''}" data-rksub="endless">무한모드</button>
            <button class="tab-btn ${rankSubTab === 'progress' ? 'active' : ''}" data-rksub="progress">스테이지</button>
            <button class="tab-btn ${rankSubTab === 'raid' ? 'active' : ''}" data-rksub="raid">레이드 (예정)</button>
          </div>
          <div>
            ${rankSubTab !== 'raid' && endlessUnlocked
              ? `<button id="startEndlessBtn" class="gold" style="padding:5px 12px">무한모드 출격 (최고 ${fmtTime(SAVE.endlessBestSec || 0)})</button>`
              : ''}
          </div>
        </div>

        ${rankSubTab === 'raid'
          ? `<div class="card" style="cursor:default;border-color:#4c1d26;background:#0a0d12">${UI.raidSilhouetteHtml ? UI.raidSilhouetteHtml() : ''}</div>`
          : `<div class="rank-bento-grid">${rankListHtml}</div>`}
      `;
    }

    const crystalReadout = showDevTest ? '무한' : SAVE.crystals.toLocaleString();
    panel.innerHTML = `
      <div class="sio-topbar">
        <div class="sio-lvbox">
          <div class="sio-lvbadge"><span style="font-size:8.5px">LV</span><span style="font-size:13.5px">${SAVE.accountLv}</span></div>
          <div style="flex:1;min-width:110px">
            <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800;margin-bottom:3px">
              <span style="color:#eef2f7">${SAVE.commanderName}</span>
              <span style="color:#8fa0b5">${SAVE.accountXp || 0}/${accNeed}</span>
            </div>
            <div class="acc-track"><div class="acc-fill" style="width:${accPct}%"></div></div>
          </div>
          ${!IS_MOBILE_ENV ? `<button id="accLvUpBtn" class="sec dev-test-only" style="padding:3px 7px;font-size:10.5px">Lv+1</button>` : ''}
        </div>
        <div class="sio-curbar">
          <span class="sio-pill">${ic('sample', 12)} ${SAVE.samples.toLocaleString()}</span>
          <span class="sio-pill">${ic('blueprint', 12)} ${SAVE.blueprints.toLocaleString()}</span>
          <span class="sio-pill" style="border-color:#8a6220;color:#fbbf24">${ic('crystal', 12)} ${crystalReadout}</span>
          <button id="openTopAccountBtn" class="sec" style="padding:5px 9px;font-size:10.8px;border-color:${window.SGR_CLOUD && window.SGR_CLOUD.state.auth && window.SGR_CLOUD.state.auth.provider !== 'guest' ? '#2ea043' : '#36465e'};color:${window.SGR_CLOUD && window.SGR_CLOUD.state.auth && window.SGR_CLOUD.state.auth.provider !== 'guest' ? '#86efac' : '#f0f4f8'}">${window.SGR_CLOUD && window.SGR_CLOUD.state.auth && window.SGR_CLOUD.state.auth.provider === 'google' ? 'G 계정' : (window.SGR_CLOUD && window.SGR_CLOUD.state.auth && window.SGR_CLOUD.state.auth.provider === 'apple' ? 'Apple 계정' : '로그인')}</button>
          <button id="openTopInquiryBtn" class="sec" style="padding:5px 9px;font-size:10.8px">문의${window.SGR_CLOUD && window.SGR_CLOUD.state.answeredInquiries > 0 ? ` (${window.SGR_CLOUD.state.answeredInquiries})` : ''}</button>
          <button id="openTopMailBtn" class="sec" style="padding:5px 9px;font-size:11px">${ic('mail', 12)} 우편${alerts.unreadMail > 0 ? ` (${alerts.unreadMail})` : ''}</button>
          ${!IS_MOBILE_ENV ? `<button id="openCloudCfgBtn" class="sec dev-test-only" style="padding:5px 8px;font-size:10.8px">${window.SGR_CLOUD && window.SGR_CLOUD.state.connected ? 'ONLINE' : 'SERVER'}</button>` : ''}
          ${showDevTest ? `<button id="openPrologueCartoonBtn" class="sec dev-test-only" style="padding:5px 8px;font-size:10.8px">카툰</button>` : ''}
          ${!IS_MOBILE_ENV ? `<button id="hangarTestModeBtn" class="${testModeActive ? 'gold' : 'sec'} dev-test-only" style="padding:5px 9px;font-size:10.8px">테스트 ${testModeActive ? 'ON' : 'OFF'}</button>` : ''}
        </div>
      </div>

      <div class="sio-nav">
        <button class="sio-navbtn ${activeTab === 'deploy' ? 'active' : ''}" data-tab="deploy">${ic('deploy', 13)} 출격</button>
        <button class="sio-navbtn ${activeTab === 'equip' ? 'active' : ''}" data-tab="equip">${ic('equip', 13)} 정비·기체</button>
        <button class="sio-navbtn ${activeTab === 'shop' ? 'active' : ''}" data-tab="shop">${ic('shop', 13)} 보급소${((SAVE.sPlusTickets || 0) > 0 || attState.canClaim) ? '<span class="nav-dot">!</span>' : ''}</button>
        <button class="sio-navbtn ${activeTab === 'pass' ? 'active' : ''}" data-tab="pass">${ic('pass', 13)} 작전 패스${alerts.passReady > 0 ? `<span class="nav-dot">${alerts.passReady}</span>` : ''}</button>
        <button class="sio-navbtn ${activeTab === 'raid' ? 'active' : ''}" data-tab="raid">${ic('raid', 13)} 레이드</button>
        <button class="sio-navbtn ${activeTab === 'evo' ? 'active' : ''}" data-tab="evo">${ic('codex', 13)} 도감${(alerts.codexReadyCount > 0 || ticketState.avail > 0) ? '<span class="nav-dot">!</span>' : ''}</button>
        <button class="sio-navbtn ${activeTab === 'rank' ? 'active' : ''}" data-tab="rank">${ic('rank', 13)} 랭킹${alerts.unreadMail > 0 ? '<span class="nav-dot">!</span>' : ''}</button>
      </div>

      ${bodyHtml}
    `;
    overlay.classList.remove('hidden');

    // Topbar & Navigation Events
    if ($('openTopAccountBtn')) $('openTopAccountBtn').addEventListener('click', () => openAccountAuthModal(false));
    if ($('openTopInquiryBtn')) $('openTopInquiryBtn').addEventListener('click', () => openInquiryModal('write', false));
    if ($('openCloudCfgBtn')) $('openCloudCfgBtn').addEventListener('click', openCloudServerModal);
    if ($('openPrologueCartoonBtn')) $('openPrologueCartoonBtn').addEventListener('click', () => {
      if (window.SGR_STORY_CARTOON && window.SGR_STORY_CARTOON.showPrologueCartoon) {
        window.SGR_STORY_CARTOON.showPrologueCartoon(() => { SAVE.introCartoonSeen = true; persistSave(); });
      }
    });
    if ($('openTopMailBtn')) $('openTopMailBtn').addEventListener('click', openMailboxModal);
    if ($('openRankMailBtn')) $('openRankMailBtn').addEventListener('click', openMailboxModal);
    if ($('accLvUpBtn')) $('accLvUpBtn').addEventListener('click', () => {
      SAVE.accountLv = (SAVE.accountLv || 1) + 1;
      SAVE.accountXp = 0;
      persistSave(); playSfx('level');
      renderHangar();
    });
    if ($('hangarTestModeBtn')) $('hangarTestModeBtn').addEventListener('click', () => {
      setTestModeActive(!testModeActive); renderHangar();
    });
    panel.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { triggerHaptic('light'); activeTab = b.dataset.tab; renderHangar(); }));
    panel.querySelectorAll('[data-shopsub]').forEach(b => b.addEventListener('click', () => { triggerHaptic('light'); shopSubTab = b.dataset.shopsub; renderHangar(); }));
    panel.querySelectorAll('[data-eqview]').forEach(b => b.addEventListener('click', () => { triggerHaptic('light'); equipSubView = b.dataset.eqview; renderHangar(); }));

    // Deploy Tab Events & Horizontal Swipe Stage Switcher
    const goStageDelta = (delta) => {
      const cur = SAVE.selStage || 0;
      const next = Math.max(0, Math.min(STAGES.length - 1, cur + delta));
      if (next === cur) return;
      if (delta > 0 && !isStageUnlocked(next)) {
        showToast(`STAGE ${cur + 1} 클리어 후 STAGE ${next + 1} 전선이 해금됩니다.`, 2200);
        return;
      }
      SAVE.selStage = next;
      triggerHaptic('light');
      persistSave();
      renderHangar();
    };
    if ($('prevStageBtn')) $('prevStageBtn').addEventListener('click', () => goStageDelta(-1));
    if ($('nextStageBtn')) $('nextStageBtn').addEventListener('click', () => goStageDelta(1));

    const swipeCard = $('stageSwipeCard');
    if (swipeCard) {
      let swStartX = null;
      let swStartY = null;
      swipeCard.addEventListener('pointerdown', (ev) => {
        if (ev.target && ev.target.closest && ev.target.closest('button')) return;
        const pt = window.__SGR_TO_LANDSCAPE_XY ? window.__SGR_TO_LANDSCAPE_XY(ev.clientX, ev.clientY) : { x: ev.clientX, y: ev.clientY };
        swStartX = pt.x;
        swStartY = pt.y;
      });
      swipeCard.addEventListener('pointerup', (ev) => {
        if (swStartX === null) return;
        const pt = window.__SGR_TO_LANDSCAPE_XY ? window.__SGR_TO_LANDSCAPE_XY(ev.clientX, ev.clientY) : { x: ev.clientX, y: ev.clientY };
        const dx = pt.x - swStartX;
        const dy = pt.y - swStartY;
        swStartX = null;
        if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.15) {
          goStageDelta(dx < 0 ? 1 : -1);
        }
      });
      swipeCard.addEventListener('pointercancel', () => { swStartX = null; });
    }

    panel.querySelectorAll('[data-st]').forEach(el => el.addEventListener('click', () => {
      const targetSt = Number(el.dataset.st);
      if (!isStageUnlocked(targetSt)) {
        showToast(`STAGE ${targetSt} 클리어 후 해금됩니다.`, 2200);
        return;
      }
      triggerHaptic('light');
      SAVE.selStage = targetSt; SAVE.selDiff = Number(el.dataset.df); persistSave(); renderHangar();
    }));
    if ($('startRunBtn')) $('startRunBtn').addEventListener('click', () => startRun(false));
    if ($('startTestBtn')) $('startTestBtn').addEventListener('click', () => startRun(true));

    // Equip & Chassis Events
    const M3D = window.SGR3D_HQ || window.MODELS3D;
    if ($('hangarTankWrap') && M3D && typeof M3D.mountHangarTankPreview === 'function') {
      try {
        const previewId = (hangarPreviewChassisId && CHASSIS.some(c => c.id === hangarPreviewChassisId)) ? hangarPreviewChassisId : selCh.id;
        M3D.mountHangarTankPreview($('hangarTankWrap'), {
          chassisId: previewId,
          evoPreview: false,
          weaponItem: SAVE.equipped && SAVE.equipped.weapon
        });
      } catch (previewErr) {
        console.warn('[SGR Hangar Preview Error]', previewErr);
      }
    }
    if ($('openStudio3DBtn')) $('openStudio3DBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      openChassis3DPreviewModal(hangarPreviewChassisId || selCh.id);
    });
    panel.querySelectorAll('[data-modal3d-ch]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      openChassis3DPreviewModal(b.dataset.modal3dCh);
    }));
    if ($('simAllClearBtn')) $('simAllClearBtn').addEventListener('click', () => {
      for (let s = 0; s < STAGES.length; s++) for (let d = 0; d < DIFFS.length; d++) SAVE.cleared[`${s}_${d}`] = true;
      checkAndGrantDifficultyChassis(); syncCodexFromOwned(); persistSave(); playSfx('evo');
      showToast('전 스테이지 올클리어 해금 완료', 2400);
      renderHangar();
    });
    panel.querySelectorAll('[data-ch]').forEach(el => el.addEventListener('click', () => {
      const cid = el.dataset.ch;
      if ((SAVE.unlockedChassis || ['vanguard']).includes(cid)) {
        SAVE.selChassis = cid; hangarPreviewChassisId = null; persistSave(); playSfx('level'); renderHangar();
      }
    }));
    panel.querySelectorAll('[data-buy-ch]').forEach(btn => btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const ch = CHASSIS.find(c => c.id === btn.dataset.buyCh);
      enforceTestInfiniteGems();
      if (!ch || (SAVE.crystals || 0) < ch.priceCrystals) return;
      if (!testModeActive) SAVE.crystals -= ch.priceCrystals;
      if (!SAVE.unlockedChassis.includes(ch.id)) SAVE.unlockedChassis.push(ch.id);
      recordCodexDiscovery('chassis', ch.id);
      SAVE.selChassis = ch.id;
      persistSave(); playSfx('evo');
      showToast(`${ch.name} 해금 완료`, 2200);
      renderHangar();
    }));
    panel.querySelectorAll('[data-eqslot]').forEach(el => el.addEventListener('click', () => {
      triggerHaptic('light');
      selectedEqSlot = el.dataset.eqslot;
      invSlotFilter = selectedEqSlot;
      renderHangar();
    }));
    panel.querySelectorAll('[data-invfilter]').forEach(b => b.addEventListener('click', () => {
      invSlotFilter = b.dataset.invfilter;
      if (invSlotFilter !== 'all') selectedEqSlot = invSlotFilter;
      renderHangar();
    }));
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
      const toConsume = matches.slice(0, recipe.needCount).map(m => m.idx).sort((a, b) => b - a);
      for (const idx of toConsume) SAVE.inventory.splice(idx, 1);
      it.grade = recipe.nextGrade;
      it.name = makeItem(it.slot, it.grade, it.lv, it.attr, it.isSPlus).name;
      recordCodexDiscovery('gear', null, it);
      syncCodexFromOwned(); persistSave(); playSfx('evo');
      showToast(`[${recipe.nextLabel}] 승급 완료`, 2000);
      renderHangar();
    });
    if ($('eqBatchMergeBtn')) $('eqBatchMergeBtn').addEventListener('click', () => {
      const res = executeBatchMergeInventory(SAVE.inventory);
      if (res.totalMerges > 0) {
        syncCodexFromOwned(); persistSave(); playSfx('evo');
        showToast(`일괄 합성 ${res.totalMerges}회 완료`, 2400);
        renderHangar();
      }
    });
    if ($('eqClearInvBtn')) $('eqClearInvBtn').addEventListener('click', () => {
      if (!SAVE.inventory.length) return;
      let gainS = 0, gainB = 0, kept = [];
      for (const it of SAVE.inventory) {
        if (it.isSPlus || it.grade >= 3) { kept.push(it); continue; }
        gainS += 15 * (it.grade + 1); gainB += 1 + it.grade;
      }
      const dismantled = SAVE.inventory.length - kept.length;
      if (dismantled <= 0) { showToast('분해할 일반 장비가 없습니다 (S 이상 보호)', 2000); return; }
      SAVE.inventory = kept; SAVE.samples += gainS; SAVE.blueprints += gainB;
      persistSave(); renderHangar();
      showToast(`${dismantled}개 분해 → 샘플 +${gainS}, 설계도 +${gainB}`, 2400);
    });
    panel.querySelectorAll('[data-inv]').forEach(el => el.addEventListener('click', () => {
      const idx = Number(el.dataset.inv);
      const pick = SAVE.inventory[idx];
      if (!pick) return;
      const prev = SAVE.equipped[pick.slot];
      SAVE.equipped[pick.slot] = pick;
      SAVE.inventory[idx] = prev;
      selectedEqSlot = pick.slot;
      triggerHaptic('medium');
      persistSave(); renderHangar();
    }));

    // Shop & Gacha Events
    if ($('openSPlusTicketShopBtn')) $('openSPlusTicketShopBtn').addEventListener('click', openSPlusTicketModal);
    if ($('cycleWeekdayBtn')) $('cycleWeekdayBtn').addEventListener('click', () => {
      const cur = getTodayPickupInfo().dayIdx;
      testWeekdayOverride = (cur + 1) % 7;
      renderHangar();
    });
    if ($('draw1Btn')) $('draw1Btn').addEventListener('click', () => {
      if (SAVE.samples < 60) return;
      SAVE.samples -= 60;
      const it = rollNormalSupplyItem();
      SAVE.inventory.push(it);
      syncCodexFromOwned(); persistSave(); playSfx('chest');
      openSupplyResultsModal('일반 전술 보급 (1회)', [it]);
    });
    if ($('draw5Btn')) $('draw5Btn').addEventListener('click', () => {
      if (SAVE.samples < 270) return;
      SAVE.samples -= 270;
      const items = [];
      for (let k = 0; k < 5; k++) {
        const it = rollNormalSupplyItem();
        SAVE.inventory.push(it); items.push(it);
      }
      syncCodexFromOwned(); persistSave(); playSfx('chest');
      openSupplyResultsModal('일반 전술 보급 (5회)', items);
    });
    if ($('drawBulkFreeBtn')) $('drawBulkFreeBtn').addEventListener('click', () => {
      const cnt = Math.min(200, Math.floor((SAVE.samples || 0) / 54));
      if (cnt < 1) return;
      SAVE.samples -= cnt * 54;
      const items = [];
      for (let k = 0; k < cnt; k++) {
        const it = rollNormalSupplyItem();
        SAVE.inventory.push(it); items.push(it);
      }
      syncCodexFromOwned(); persistSave(); playSfx('chest');
      openSupplyResultsModal(`일반 보급 (${cnt}회)`, items);
    });

    const runPremiumDraw = (count, cost, fixedAttr = null, titlePrefix = '고급 군수 보급') => {
      enforceTestInfiniteGems();
      if (SAVE.crystals < cost) return;
      if (!testModeActive) SAVE.crystals -= cost;
      const items = [];
      let gotSPlus = false;
      let gotTickets = 0;
      for (let k = 0; k < count; k++) {
        const r = rollPremiumSupplyOutcome(fixedAttr);
        if (r.kind === 'ticket') {
          SAVE.sPlusTickets = (SAVE.sPlusTickets || 0) + 1;
          gotTickets++;
          items.push({ isTicketReward: true, name: 'S+ 장비 선택권 ×1' });
        } else {
          SAVE.inventory.push(r.item);
          items.push(r.item);
          if (r.item.isSPlus) gotSPlus = true;
        }
      }
      syncCodexFromOwned(); persistSave(); playSfx((gotSPlus || gotTickets) ? 'evo' : 'chest');
      openSupplyResultsModal(`${titlePrefix} (${count}회)`, items, gotTickets);
    };
    if ($('premDraw1Btn')) $('premDraw1Btn').addEventListener('click', () => runPremiumDraw(1, 300, null, '고급 군수 보급'));
    if ($('premDraw10Btn')) $('premDraw10Btn').addEventListener('click', () => runPremiumDraw(10, 2680, null, '고급 군수 보급'));
    if ($('attrDraw1Btn')) $('attrDraw1Btn').addEventListener('click', () => {
      const tp = getTodayPickupInfo();
      runPremiumDraw(1, 300, tp.attrId, `[${tp.attrMeta.label}] 픽업 보급`);
    });
    if ($('attrDraw10Btn')) $('attrDraw10Btn').addEventListener('click', () => {
      const tp = getTodayPickupInfo();
      runPremiumDraw(10, 2680, tp.attrId, `[${tp.attrMeta.label}] 픽업 보급`);
    });

    if ($('shopRestoreIapBtn')) $('shopRestoreIapBtn').addEventListener('click', () => runRestorePurchases());
    if ($('shopBillingPolicyBtn')) $('shopBillingPolicyBtn').addEventListener('click', () => {
      if (window.SGR_COMPLIANCE_IAP) window.SGR_COMPLIANCE_IAP.openLegalPolicyViewer(SAVE, 'billing', () => persistSave());
    });
    if ($('shopBuySpeedBoostBtn')) $('shopBuySpeedBoostBtn').addEventListener('click', () => {
      purchaseSpeedBoostFlow(() => renderHangar());
    });
    panel.querySelectorAll('[data-buy-fb]').forEach(btn => btn.addEventListener('click', () => {
      const pk = FIRST_BUY_PACKS.find(p => p.id === btn.dataset.buyFb);
      if (!pk) return;
      if (!SAVE.firstBuys || typeof SAVE.firstBuys !== 'object') SAVE.firstBuys = {};
      if (SAVE.firstBuys[pk.id]) return;
      const grantFirstBuyPack = (rec) => {
        if (SAVE.firstBuys[pk.id]) return;
        SAVE.firstBuys[pk.id] = true;
        if (pk.booster) SAVE.firstBuys.boosterPass = true;
        SAVE.crystals = (SAVE.crystals || 0) + pk.crystals;
        if (testModeActive) SAVE.normalCrystals = (SAVE.normalCrystals || 0) + pk.crystals;
        SAVE.samples = (SAVE.samples || 0) + (pk.samples || 0);
        SAVE.blueprints = (SAVE.blueprints || 0) + (pk.blueprints || 0);
        SAVE.sPlusTickets = (SAVE.sPlusTickets || 0) + (pk.tickets || 0);
        if (pk.bonusSPlusWeapon) {
          const attr = EQ_ATTRS[Math.floor(Math.random() * EQ_ATTRS.length)].id;
          SAVE.inventory.push(makeItem('weapon', 3, 1, attr, true));
        }
        syncCodexFromOwned(); persistSave(); playSfx('evo');
        showToast(`${pk.title} 결제 승인 및 지급 완료 (${rec && rec.txId ? rec.txId : '검증됨'})`, 2800);
        renderHangar();
      };
      if (window.SGR_COMPLIANCE_IAP && typeof window.SGR_COMPLIANCE_IAP.openPurchaseSheet === 'function') {
        window.SGR_COMPLIANCE_IAP.openPurchaseSheet({
          productId: pk.id,
          badge: '1회 한정 초회 패키지',
          title: pk.title,
          priceWon: pk.priceWon,
          rewardSummary: pk.desc,
          nonConsumable: true
        }, { onVerified: grantFirstBuyPack });
      } else {
        grantFirstBuyPack(null);
      }
    }));
    panel.querySelectorAll('[data-buy-reg]').forEach(btn => btn.addEventListener('click', () => {
      const rc = REGULAR_CRYSTAL_PACKS.find(r => r.id === btn.dataset.buyReg);
      if (!rc) return;
      const grantCrystalPack = (rec) => {
        SAVE.crystals = (SAVE.crystals || 0) + rc.crystals;
        if (testModeActive) SAVE.normalCrystals = (SAVE.normalCrystals || 0) + rc.crystals;
        persistSave(); playSfx('chest');
        showToast(`+${rc.crystals.toLocaleString()} 크리스탈 결제 및 지급 완료 (${rec && rec.txId ? rec.txId : '검증됨'})`, 2600);
        renderHangar();
      };
      if (window.SGR_COMPLIANCE_IAP && typeof window.SGR_COMPLIANCE_IAP.openPurchaseSheet === 'function') {
        window.SGR_COMPLIANCE_IAP.openPurchaseSheet({
          productId: rc.id,
          badge: '상시 크리스탈 보급',
          title: rc.title,
          priceWon: rc.priceWon,
          rewardSummary: `즉시 지급: 크리스탈 ${rc.crystals.toLocaleString()}개`,
          nonConsumable: false
        }, { onVerified: grantCrystalPack });
      } else {
        grantCrystalPack(null);
      }
    }));
    panel.querySelectorAll('[data-buy-ex]').forEach(btn => btn.addEventListener('click', () => {
      const ex = FREE_CURRENCY_EXCHANGES.find(x => x.id === btn.dataset.buyEx);
      enforceTestInfiniteGems();
      if (!ex || (SAVE.crystals || 0) < ex.costCrystals) return;
      if (!testModeActive) SAVE.crystals -= ex.costCrystals;
      SAVE.samples += ex.samples || 0;
      SAVE.blueprints += ex.blueprints || 0;
      persistSave(); playSfx('chest');
      showToast(`${ex.title} 교환 완료`, 2000);
      renderHangar();
    }));
    panel.querySelectorAll('[data-buy-frpkg]').forEach(btn => btn.addEventListener('click', () => {
      const pkg = FREE_RESOURCE_BUNDLES.find(x => x.id === btn.dataset.buyFrpkg);
      enforceTestInfiniteGems();
      if (!pkg || (SAVE.crystals || 0) < pkg.costCrystals) return;
      if (!testModeActive) SAVE.crystals -= pkg.costCrystals;
      SAVE.samples += pkg.samples || 0;
      SAVE.blueprints += pkg.blueprints || 0;
      persistSave(); playSfx('evo');
      showToast(`${pkg.title} 구매 완료`, 2200);
      renderHangar();
    }));
    panel.querySelectorAll('[data-claim-att]').forEach(b => b.addEventListener('click', () => { if (claimWelcomeAttendanceDay()) renderHangar(); }));
    if ($('testNextAttDayBtn')) $('testNextAttDayBtn').addEventListener('click', () => {
      SAVE.welcomeAttLastDay = (SAVE.welcomeAttLastDay || 0) - 1;
      persistSave(); renderHangar();
    });

    // Battle Pass Events
    if ($('passRestoreIapBtn')) $('passRestoreIapBtn').addEventListener('click', () => runRestorePurchases());
    if ($('buyBattlePassBtn')) $('buyBattlePassBtn').addEventListener('click', () => {
      if (SAVE.battlePassPaid) return;
      const grantBattlePass = (rec) => {
        if (SAVE.battlePassPaid) return;
        SAVE.battlePassPaid = true;
        persistSave(); playSfx('evo');
        showToast(`프리미엄 작전 패스 결제 및 개방 완료 (${rec && rec.txId ? rec.txId : '검증됨'})`, 2800);
        renderHangar();
      };
      if (window.SGR_COMPLIANCE_IAP && typeof window.SGR_COMPLIANCE_IAP.openPurchaseSheet === 'function') {
        window.SGR_COMPLIANCE_IAP.openPurchaseSheet({
          productId: 'battlepass_s1',
          badge: '시즌 프리미엄 패스',
          title: 'STAGE 1~10 프리미엄 작전 패스',
          priceWon: 19000,
          rewardSummary: '스테이지 1~10 클리어 단계별 프리미엄 크리스탈 · S+ 장비 선택권 · 대량 연구 샘플 즉시 해금',
          nonConsumable: true
        }, { onVerified: grantBattlePass });
      } else {
        grantBattlePass(null);
      }
    });
    const claimPassTier = (step, track) => {
      const tier = BATTLE_PASS_TIERS.find(t => t.step === step);
      if (!tier || !isStageClearedAnyDiff(tier.stageIdx)) return false;
      if (track === 'free') {
        if (SAVE.battlePassFreeClaimed[step]) return false;
        SAVE.battlePassFreeClaimed[step] = true;
        SAVE.crystals = (SAVE.crystals || 0) + tier.freeGems;
        return true;
      }
      if (track === 'paid') {
        if (!SAVE.battlePassPaid || SAVE.battlePassPaidClaimed[step]) return false;
        SAVE.battlePassPaidClaimed[step] = true;
        SAVE.crystals = (SAVE.crystals || 0) + tier.paidGems;
        SAVE.samples = (SAVE.samples || 0) + tier.paidSamples;
        SAVE.blueprints = (SAVE.blueprints || 0) + tier.paidBp;
        SAVE.sPlusTickets = (SAVE.sPlusTickets || 0) + (tier.paidTickets || 0);
        return true;
      }
      return false;
    };
    panel.querySelectorAll('[data-bp-free]').forEach(b => b.addEventListener('click', () => {
      const step = Number(b.dataset.bpFree);
      if (claimPassTier(step, 'free')) { persistSave(); playSfx('chest'); showToast(`Stage ${step} 무료 보상 수령`, 1800); renderHangar(); }
    }));
    panel.querySelectorAll('[data-bp-paid]').forEach(b => b.addEventListener('click', () => {
      const step = Number(b.dataset.bpPaid);
      if (claimPassTier(step, 'paid')) { persistSave(); playSfx('evo'); showToast(`Stage ${step} 패스 보상 수령`, 2000); renderHangar(); }
    }));
    if ($('claimAllPassBtn')) $('claimAllPassBtn').addEventListener('click', () => {
      let cnt = 0;
      for (const tier of BATTLE_PASS_TIERS) {
        if (claimPassTier(tier.step, 'free')) cnt++;
        if (claimPassTier(tier.step, 'paid')) cnt++;
      }
      if (cnt > 0) { persistSave(); playSfx('evo'); showToast(`패스 보상 ${cnt}건 수령 완료`, 2400); renderHangar(); }
    });

    // Codex & Commander Evolution Card Events
    panel.querySelectorAll('[data-csec]').forEach(b => b.addEventListener('click', () => { triggerHaptic('light'); codexSectionTab = b.dataset.csec; renderHangar(); }));
    panel.querySelectorAll('[data-claim-codex]').forEach(b => b.addEventListener('click', () => {
      const ck = b.dataset.claimCodex;
      const entry = buildCodexEntries().find(e => e.claimKey === ck);
      if (!entry || !entry.seen || SAVE.codexClaimed[ck]) return;
      SAVE.codexClaimed[ck] = true;
      SAVE.crystals = (SAVE.crystals || 0) + entry.gems;
      persistSave(); playSfx('chest');
      showToast(`+${entry.gems.toLocaleString()} 크리스탈`, 1800);
      renderHangar();
    }));
    if ($('claimAllCodexBtn')) $('claimAllCodexBtn').addEventListener('click', () => {
      const ready = buildCodexEntries().filter(e => e.seen && !e.claimed);
      if (!ready.length) return;
      let sum = 0;
      ready.forEach(e => { SAVE.codexClaimed[e.claimKey] = true; sum += e.gems; });
      SAVE.crystals = (SAVE.crystals || 0) + sum;
      persistSave(); playSfx('evo');
      showToast(`도감 보상 +${sum.toLocaleString()} 크리스탈 수령`, 2400);
      renderHangar();
    });
    if ($('evoDraw1Btn')) $('evoDraw1Btn').addEventListener('click', () => {
      const card = drawOneEvolutionCard();
      if (!card) return;
      persistSave(); playSfx('evo'); showToast(`${card.name} Lv.${SAVE.evoCards[card.id]}`, 2200); renderHangar();
    });
    if ($('evoDrawAllBtn')) $('evoDrawAllBtn').addEventListener('click', () => {
      let cnt = 0, last = null;
      while (getEvoTicketState(SAVE).avail > 0 && cnt < 200) { last = drawOneEvolutionCard(); if (!last) break; cnt++; }
      if (cnt > 0) { persistSave(); playSfx('evo'); showToast(`전술 카드 ${cnt}장 획득`, 2200); renderHangar(); }
    });

    // Ranking Events
    panel.querySelectorAll('[data-rksub]').forEach(b => b.addEventListener('click', () => { triggerHaptic('light'); rankSubTab = b.dataset.rksub; renderHangar(); }));
    if ($('editCmdNameBtn')) $('editCmdNameBtn').addEventListener('click', () => {
      const next = prompt('지휘관 닉네임을 입력하세요 (2~12자):', SAVE.commanderName || '');
      if (next && next.trim().length >= 2) { SAVE.commanderName = next.trim().slice(0, 12); persistSave(); renderHangar(); }
    });
    if ($('simRankSettleBtn')) $('simRankSettleBtn').addEventListener('click', () => {
      const cnt = checkMonday09WeeklySettlement(true);
      playSfx('evo');
      showToast(`정산 우편 ${cnt}건 발송 완료`, 2400);
      renderHangar();
    });
    if ($('startEndlessBtn')) $('startEndlessBtn').addEventListener('click', () => startRun(false, true));
  }

  // ===========================================================================
  // 10. Core Simulation Update (Infinite Open Field + Physics + Collision)
  // ===========================================================================
  // Booster feature removed per user specification (replaced by right-hand 3D Camera Viewpoint Touchpad)
  function triggerDash() {}

  function resolveObstacleCollision(ent, entR, envObjs) {
    if (!envObjs || !envObjs.length) return;
    for (let i = 0; i < envObjs.length; i++) {
      const eo = envObjs[i];
      const minD = entR + (eo.r || 24) * 0.80;
      const dx = ent.x - eo.x;
      if (dx > minD || dx < -minD) continue;
      const dy = ent.y - eo.y;
      if (dy > minD || dy < -minD) continue;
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

    // 1. Camera-Relative Movement (Left Movement Pad / WASD auto-aligned with Right Camera Touchpad Yaw!)
    let mx = 0, my = 0;
    const upT = Math.max(keys['KeyW'] ? (keySeq['KeyW'] || 1) : 0, keys['ArrowUp'] ? (keySeq['ArrowUp'] || 1) : 0);
    const dnT = Math.max(keys['KeyS'] ? (keySeq['KeyS'] || 1) : 0, keys['ArrowDown'] ? (keySeq['ArrowDown'] || 1) : 0);
    const ltT = Math.max(keys['KeyA'] ? (keySeq['KeyA'] || 1) : 0, keys['ArrowLeft'] ? (keySeq['ArrowLeft'] || 1) : 0);
    const rtT = Math.max(keys['KeyD'] ? (keySeq['KeyD'] || 1) : 0, keys['ArrowRight'] ? (keySeq['ArrowRight'] || 1) : 0);
    if (upT > 0 || dnT > 0) my = upT >= dnT ? -1 : 1;
    if (ltT > 0 || rtT > 0) mx = ltT >= rtT ? -1 : 1;
    const joy = window.__SGR_JOYSTICK;
    if (joy && joy.active && (Math.abs(joy.dx) > 0.03 || Math.abs(joy.dy) > 0.03)) {
      mx = joy.dx; my = joy.dy;
    }
    const mLen = Math.hypot(mx, my);
    if (mLen > 0.01) {
      const inX = mx / mLen;
      const inY = my / mLen;
      const camYaw = (glRenderer && window.__SGR_CAMERA_CTRL) ? (window.__SGR_CAMERA_CTRL.yaw || 0) : 0;
      const cosY = Math.cos(camYaw), sinY = Math.sin(camYaw);
      mx = inX * cosY + inY * sinY;
      my = -inX * sinY + inY * cosY;
      G.ang = Math.atan2(my, mx);
    }

    if (G.radarBoostT > 0) G.radarBoostT = Math.max(0, G.radarBoostT - dt);
    const tInfo = TERRAIN.getTerrainInfo(G.x, G.y, G.terrain.seed, G.stageIdx);
    G._cachedPlayerTerrain = tInfo;
    const tRes = G.build.terrainRes || 0;
    // Smooth, consistent water/puddle/riverbank slowdown & mitigation (no boundary cliff when stopping & turning!)
    let effectiveTerrainSpd = tInfo.spdMult;
    if (effectiveTerrainSpd < 1.0) {
      const riverCancel = (tInfo.inRiver && !tInfo.onBridge && G.ch.riverSpdBonus) ? G.ch.riverSpdBonus : 0;
      const totalCancel = Math.min(1.0, riverCancel + tRes);
      effectiveTerrainSpd = Math.min(1.0, effectiveTerrainSpd + (1.0 - effectiveTerrainSpd) * totalCancel);
    }
    // Interactive Biome Field Hazards (Quicksand sinkhole pull/slow, Lava burn, Glacial ice slide)
    let hazardSpdM = 1.0;
    let pullX = 0, pullY = 0;
    let inLavaHazard = !!tInfo.isLavaRiver && !tInfo.onBridge;
    if (G.fieldHazards && G.fieldHazards.length) {
      for (let hi = 0; hi < G.fieldHazards.length; hi++) {
        const hz = G.fieldHazards[hi];
        const hd = Math.hypot(hz.x - G.x, hz.y - G.y);
        if (hd < hz.r) {
          if (hz.kind === 'quicksand' && !(G.ch && (G.ch.quicksandImmune || G.ch.allTerrainImmune))) {
            const qSlow = 0.48 + 0.40 * tRes;
            hazardSpdM = Math.min(hazardSpdM, qSlow);
            if (hd > 6) {
              const pullF = (1 - tRes * 0.65) * (mLen > 0.01 ? 26 : 38);
              pullX += ((hz.x - G.x) / hd) * pullF;
              pullY += ((hz.y - G.y) / hd) * pullF;
            }
          } else if (hz.kind === 'lava_pool') {
            hazardSpdM = Math.min(hazardSpdM, 0.72 + 0.20 * tRes);
            inLavaHazard = true;
          } else if (hz.kind === 'ice_patch') {
            hazardSpdM = Math.max(hazardSpdM, 1.32);
          }
        }
      }
    }
    if (inLavaHazard && !G.godMode && !(G.ch && (G.ch.lavaImmune || G.ch.allTerrainImmune))) {
      G.lavaBurnCd = (G.lavaBurnCd || 0) - dt;
      if (G.lavaBurnCd <= 0) {
        G.lavaBurnCd = 0.75;
        const burn = Math.max(2, Math.round(G.maxHp * 0.025));
        G.hp = Math.max(1, G.hp - burn);
        G.fx.push({ t: 'txt', x: G.x, y: G.y - 24, txt: `🔥-${burn}`, col: '#fb923c', life: 0.45, max: 0.45 });
      }
    }
    if (G.armoryBuffT > 0) G.armoryBuffT = Math.max(0, G.armoryBuffT - dt);
    if (G.shrineBuffT > 0) G.shrineBuffT = Math.max(0, G.shrineBuffT - dt);
    const shrineSpdM = (G.shrineBuffT && G.shrineBuffT > 0) ? 1.20 : 1.0;
    const boostMult = (G.dashActive > 0 ? 2.45 : 1.0) * (G.radarBoostT > 0 ? 1.18 : 1.0) * shrineSpdM * (G.playerSlowT > 0 ? 0.62 : 1.0) * hazardSpdM;
    const spd = G.ch.spd * G.build.spdMult * effectiveTerrainSpd * boostMult;
    G.vx = mx * spd + pullX;
    G.vy = my * spd + pullY;
    G.x += G.vx * dt;
    G.y += G.vy * dt;
    resolveObstacleCollision(G, 19, G.envObjs);

    // Camera smoothly follows player across stitched multi-case open world
    G.camX = G.x - W / 2;
    G.camY = G.y - H / 2;
    streamEnvChunks(G);
    streamOpenWorldPois(G);

    // Announce newly discovered Open-World Region Cases!
    if (TERRAIN.getRegionAt) {
      const curReg = TERRAIN.getRegionAt(G.x, G.y, G.terrain.seed);
      const regKey = `${curReg.gx}_${curReg.gy}`;
      if (!G._seenRegions) G._seenRegions = new Set(['0_0']);
      if (G._curRegKey !== regKey) {
        G._curRegKey = regKey;
        if (!G._seenRegions.has(regKey) && curReg.blendWeight > 0.62) {
          G._seenRegions.add(regKey);
          showToast(`🗺 오픈월드 신규 구역: [${curReg.name}] — ${curReg.desc}`, 2700);
        }
      }
    }

    // Capture Open-World Tactical Landmarks (Supply, Magnet Relay, Overdrive Armory, Dimensional Shrine)
    if (G.pois && G.pois.length) {
      for (let i = 0; i < G.pois.length; i++) {
        const p = G.pois[i];
        if (p.type !== 'supply' && p.type !== 'radar' && p.type !== 'armory' && p.type !== 'shrine') continue;
        if (G.visitedPois.has(p.id)) continue;
        if (Math.hypot(p.x - G.x, p.y - G.y) <= 54) {
          G.visitedPois.add(p.id);
          if (p.type === 'supply') {
            const heal = Math.round(G.maxHp * 0.30);
            G.hp = Math.min(G.maxHp, G.hp + heal);
            G.scrap += Math.round(75 * G.build.scrapMult);
            G.xp += Math.round(50 * G.build.xpMult);
            G.fx.push({ t: 'ring', x: p.x, y: p.y, r: 95, col: '#4ade80', life: 0.45, max: 0.45 });
            showToast(`📦 야전 보급 기지 확보! 체력 +${heal} · 고철 +75 · XP +50`, 2800);
            playSfx('chest');
          } else if (p.type === 'armory') {
            G.armoryBuffT = 18.0;
            G.scrap += Math.round(90 * G.build.scrapMult);
            G.fx.push({ t: 'ring', x: p.x, y: p.y, r: 135, col: '#f59e0b', life: 0.55, max: 0.55 });
            showToast('⚔ 전술 화력 무기고 가동! 18초간 모든 화력 +35% · 고철 +90 보급!', 3000);
            playSfx('evo');
          } else if (p.type === 'shrine') {
            const addShield = Math.round(G.maxHp * 0.35);
            G.shieldHp = Math.min(G.maxHp, (G.shieldHp || 0) + addShield);
            G.shrineBuffT = 15.0;
            G.xp += Math.round(85 * G.build.xpMult);
            G.fx.push({ t: 'ring', x: p.x, y: p.y, r: 155, col: '#c084fc', life: 0.60, max: 0.60 });
            showToast(`⛩ 차원 수호 성역 공명! 보호막 +${addShield} · 15초간 기동력 +20% · XP +85!`, 3000);
            playSfx('level');
          } else {
            G.globalMagnetT = 3.0;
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
      G.tTread = 0.085;
      G.treads.push({ x: G.x, y: G.y, ang: G.ang, skin: G.ch ? G.ch.id : 'vanguard', life: 2.8, maxLife: 2.8 });
      if (G.treads.length > 92) G.treads.shift();
    }
    for (let i = G.treads.length - 1; i >= 0; i--) {
      G.treads[i].life -= dt;
      if (G.treads[i].life <= 0) G.treads.splice(i, 1);
    }

    // Blade swing & radar animations
    G.radarAng += dt * 2.2;
    if (G.bladeSwingT > 0) {
      G.bladeSwingT -= dt;
      const swingDur = G.bladeSwingMax || 0.34;
      const p = 1 - Math.max(0, G.bladeSwingT / swingDur);
      const eased = 1 - Math.pow(1 - p, 2.1);
      G.bladeAng = G.bladeSwingBase + G.bladeSwingDir * (-1.45 + eased * 2.90);
      G.turAng = G.bladeAng;
    } else {
      G.bladeAng = G.turAng;
    }

    // HP Regeneration & Periodic Energy Barrier (sup_shieldgen / aegis_sanctuary)
    G.tRegen += dt;
    if (G.tRegen >= 1.0) {
      G.tRegen -= 1.0;
      const heal = G.maxHp * G.build.regenPct + G.build.regenFlat;
      if (heal > 0 && G.hp < G.maxHp) G.hp = Math.min(gMaxHpSafe(G), G.hp + heal);
    }
    const maxShieldPct = (G.build.shieldPct || 0) + ((G.transcends && G.transcends.aegis_sanctuary) ? 0.18 : 0);
    if (maxShieldPct > 0) {
      G.tShield = (G.tShield || 0) + dt;
      const shieldCap = Math.round(G.maxHp * Math.min(0.60, maxShieldPct));
      if (G.tShield >= 7.0) {
        G.tShield = 0;
        G.shieldHp = shieldCap;
      } else if ((G.shieldHp || 0) > shieldCap) {
        G.shieldHp = shieldCap;
      }
    }

    // 2. Continuous Time-Scaled Spawning & Boss Milestones
    checkBossMilestones(G);
    const td = getTimeDifficulty(G.elapsed);
    G.tSpawn -= dt;
    if (G.tSpawn <= 0 && G.enemies.length < td.maxEnemies) {
      G.tSpawn = td.spawnInterval;
      for (let p = 0; p < td.pack; p++) {
        if (G.enemies.length >= td.maxEnemies) break;
        const elite = Math.random() < td.eliteChance;
        spawnEnemy(G, elite ? 'elite' : 'normal');
      }
    }

    // 2.8 Boss Intro Warning Timer + Periodic Supply Drop Card + Legend Chassis Passives!
    if (G.bossIntro) {
      G.bossIntro.t += dt;
      if (G.bossIntro.t >= G.bossIntro.dur) {
        G.bossIntro = null;
        const bw = $('bossWarningBanner');
        if (bw) bw.style.display = 'none';
      }
    }
    if (G.crisisCd > 0) G.crisisCd = Math.max(0, G.crisisCd - dt);
    const dropPct = (G.meta && G.meta.acc && G.meta.acc.periodicDropPct) || 0;
    if (dropPct > 0) {
      G.tDrop = (G.tDrop || 45) - dt;
      if (G.tDrop <= 0) {
        G.tDrop = 45;
        const heal = Math.round(G.maxHp * dropPct);
        G.hp = Math.min(G.maxHp, G.hp + heal);
        G.globalMagnetT = Math.max(G.globalMagnetT || 0, 1.8);
        G.fx.push({ t: 'ring', x: G.x, y: G.y, r: 165, col: '#4ade80', life: 0.5, max: 0.5 });
        showToast(`📦 정기 궤도 보급 도착! 체력 +${heal} 수리 & 자력 회수 가동!`, 2400);
      }
    }
    // ★ Legend Azure Astral Dragon: Coiling 3D Azure Dragon Breath Torrent & Golden Thunder Arcs!
    if (G.ch && G.ch.dragonBreath) {
      if (!G.dragonBreaths) G.dragonBreaths = [];
      G.tDragonBreath = (G.tDragonBreath || 3.8) - dt;
      if (G.tDragonBreath <= 0) {
        G.tDragonBreath = 3.8;
        const target = G.enemies.find(e => e.boss && e.hp > 0) || findNearestEnemy(G, G.x, G.y, 520);
        const aimA = target ? Math.atan2(target.y - G.y, target.x - G.x) : G.turAng;
        G.dragonBreaths.push({
          x: G.x, y: G.y, a: aimA,
          len: 390, halfArc: 0.44,
          t: 0.96, maxT: 0.96, tickCd: 0
        });
        G.fx.push({ t: 'ring', x: G.x, y: G.y, r: 145, col: '#22d3ee', life: 0.38, max: 0.38 });
        playSfx('evo');
      }
      for (let bi = G.dragonBreaths.length - 1; bi >= 0; bi--) {
        const db = G.dragonBreaths[bi];
        db.t -= dt;
        db.x = G.x;
        db.y = G.y;
        const liveTarget = G.enemies.find(e => e.boss && e.hp > 0) || findNearestEnemy(G, G.x, G.y, 520);
        if (liveTarget) {
          const desired = Math.atan2(liveTarget.y - G.y, liveTarget.x - G.x);
          let diffA = desired - db.a;
          while (diffA > Math.PI) diffA -= Math.PI * 2;
          while (diffA < -Math.PI) diffA += Math.PI * 2;
          db.a += Math.max(-1.8 * dt, Math.min(1.8 * dt, diffA));
        }
        db.tickCd -= dt;
        if (db.tickCd <= 0) {
          db.tickCd = 0.16;
          const cosA = Math.cos(db.a), sinA = Math.sin(db.a);
          let chained = 0;
          for (let ei = G.enemies.length - 1; ei >= 0; ei--) {
            const e = G.enemies[ei];
            if (!e || e.hp <= 0) continue;
            const dx = e.x - db.x, dy = e.y - db.y;
            const dist = Math.hypot(dx, dy);
            if (dist > db.len + e.r) continue;
            const angDiff = Math.abs(Math.atan2(dx * sinA - dy * cosA, dx * cosA + dy * sinA));
            if (dist < 48 + e.r || angDiff <= db.halfArc) {
              e.slowT = Math.max(e.slowT || 0, 1.2);
              dealDamage(G, e, G.build.atk * 1.55, '#67e8f9', 6, db.x, db.y, { isDebuff: true, isEvo: true });
              if (chained < 3 && G.lightningBolts.length < 40) {
                chained++;
                G.lightningBolts.push({
                  x1: db.x + cosA * Math.min(db.len, dist * 0.55),
                  y1: db.y + sinA * Math.min(db.len, dist * 0.55),
                  x2: e.x, y2: e.y,
                  col: '#fde047', life: 0.16, max: 0.16
                });
              }
            }
          }
        }
        if (db.t <= 0) G.dragonBreaths.splice(bi, 1);
      }
    }
    if (G.ch && G.ch.chronoAura) {
      for (let ci = 0; ci < G.enemies.length; ci++) {
        const ce = G.enemies[ci];
        if (Math.hypot(ce.x - G.x, ce.y - G.y) <= 240) ce.slowT = Math.max(ce.slowT || 0, 0.35);
      }
    }

    // 3. Fire Weapons
    fireWeapons(G, dt);

    // 3.8 Update Parabolic Lobbed Napalm Canisters -> Shatter into Multi-Layered Fire Crater!
    if (G.lobProjectiles && G.lobProjectiles.length) {
      for (let i = G.lobProjectiles.length - 1; i >= 0; i--) {
        const lp = G.lobProjectiles[i];
        lp.t += dt;
        const p = Math.min(1, lp.t / Math.max(0.1, lp.dur));
        lp.x = lp.sx + (lp.tx - lp.sx) * p;
        lp.y = lp.sy + (lp.ty - lp.sy) * p;
        lp.arcZ = Math.sin(p * Math.PI) * lp.arcH;
        if (p >= 1) {
          playSfx('boom');
          G.fx.push({ t: 'ring', x: lp.tx, y: lp.ty, r: lp.r * 1.05, col: lp.evo ? '#38bdf8' : '#fb923c', life: 0.34, max: 0.34 });
          explodeAoe(G, lp.tx, lp.ty, lp.r * 0.78, lp.dmg * 0.85, lp.evo ? '#38bdf8' : '#f97316');
          G.molotovZones.push({
            x: lp.tx, y: lp.ty, r: lp.r, dmg: lp.dmg,
            life: lp.zoneLife, maxLife: lp.zoneLife, tickCd: 0.12, evo: lp.evo
          });
          G.lobProjectiles.splice(i, 1);
        }
      }
    }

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
            dealDamage(G, e, z.dmg, z.evo ? '#38bdf8' : '#fb923c', 0, z.x, z.y, { isDebuff: true, isEvo: !!z.evo });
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
        const hitR = b.r + e.r;
        const bdx = e.x - b.x;
        if (bdx > hitR || bdx < -hitR) continue;
        const bdy = e.y - b.y;
        if (bdy > hitR || bdy < -hitR) continue;
        if (b._hitSet && b._hitSet.has(e)) continue;
        if (bdx * bdx + bdy * bdy <= hitR * hitR) {
          if (!b._hitSet) b._hitSet = new Set();
          b._hitSet.add(e);
          if (b.chill) e.slowT = Math.max(e.slowT || 0, b.chill);
          if (b.corrode) e.vulnT = Math.max(e.vulnT || 0, 3.5);
          if (b.aoe > 0) {
            explodeAoe(G, b.x, b.y, b.aoe, b.dmg, b.boosted ? '#c084fc' : '#fb923c', false, !!b.boosted);
            if (b.cluster) {
              for (let k = 0; k < 3; k++) {
                const ca = (k / 3) * Math.PI * 2 + Math.random();
                explodeAoe(G, b.x + Math.cos(ca) * 52, b.y + Math.sin(ca) * 52, 54, b.dmg * 0.45, '#f97316');
              }
            }
            if (b.spawnNapalm && G.molotovZones.length < 18) {
              G.molotovZones.push({
                x: b.x, y: b.y, r: 78 * (G.build.aoeMult || 1), dmg: b.dmg * 0.34,
                life: 3.0 * (G.build.durMult || 1), maxLife: 3.0, tickCd: 0.12, evo: true
              });
            }
          } else {
            dealDamage(G, e, b.dmg, b.boosted ? '#c084fc' : '#fde047', 6, b.x, b.y, {
              isSummon: !!b.isSummon,
              isDebuff: !!(b.chill || b.corrode),
              isEvo: !!b.boosted
            });
          }
          if (b.bounceLeft && b.bounceLeft > 0) {
            b.bounceLeft--;
            let nextT = null, bestD = 380;
            for (let k = 0; k < G.enemies.length; k++) {
              const cand = G.enemies[k];
              if (cand.hp <= 0 || (b._hitSet && b._hitSet.has(cand))) continue;
              const cd = Math.hypot(cand.x - b.x, cand.y - b.y);
              if (cd < bestD) { bestD = cd; nextT = cand; }
            }
            const curSpd = Math.hypot(b.vx, b.vy) || 500;
            if (nextT) {
              const na = Math.atan2(nextT.y - b.y, nextT.x - b.x);
              b.vx = Math.cos(na) * curSpd;
              b.vy = Math.sin(na) * curSpd;
              b._hitSet.clear();
              b._hitSet.add(e);
            } else {
              const ra = Math.atan2(b.vy, b.vx) + (Math.random() < 0.5 ? 2.1 : -2.1);
              b.vx = Math.cos(ra) * curSpd;
              b.vy = Math.sin(ra) * curSpd;
            }
          } else if (b.pierce > 0) {
            b.pierce--;
          } else {
            G.bullets.splice(i, 1); removed = true; break;
          }
        }
      }
      if (!removed && b.life <= 0) G.bullets.splice(i, 1);
    }

    // 5.5 Update Proximity & Spider Mines (rendered in 3D via G.mines)
    if (G.mines && G.mines.length) {
      for (let mi = G.mines.length - 1; mi >= 0; mi--) {
        const m = G.mines[mi];
        m.life -= dt;
        const near = findNearestEnemy(G, m.x, m.y, m.spider ? 240 : 54);
        if (m.spider && near) {
          const ma = Math.atan2(near.y - m.y, near.x - m.x);
          m.x += Math.cos(ma) * 195 * dt;
          m.y += Math.sin(ma) * 195 * dt;
        }
        if ((near && Math.hypot(near.x - m.x, near.y - m.y) <= 34 + (near.r || 14)) || m.life <= 0) {
          if (near) explodeAoe(G, m.x, m.y, m.r, m.dmg, m.spider ? '#f43f5e' : '#fb923c');
          G.mines.splice(mi, 1);
        }
      }
    }

    // 6. Update Enemies (24 Archetype Gimmicks + 16 Stage/Alien Boss Patterns + Time Cadence Acceleration)
    if (G.playerSlowT > 0) G.playerSlowT = Math.max(0, G.playerSlowT - dt);
    const enemyCadenceMult = 1 / td.cdScale;
    for (let i = G.enemies.length - 1; i >= 0; i--) {
      const e = G.enemies[i];
      if (e.hp <= 0) { G.enemies.splice(i, 1); continue; }
      if (e.flash > 0) e.flash -= dt;
      if (e._sawCd > 0) e._sawCd -= dt;
      if (e._flailCd > 0) e._flailCd -= dt;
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
      if (!e.boss && (!IS_MOBILE_ENV || d < 580) && !e.flying && e.model !== 'bomber_drone' && e.model !== 'prism' && e.model !== 'cryo_weaver' && e.model !== 'gravity_orb' && e.model !== 'archon_healer' && e.model !== 'void_reaper') {
        resolveObstacleCollision(e, e.r || 14, G.envObjs);
      }

      // Enemy-specific Gimmicks (Earth/Rift + Alien War S11~S20)
      if (!e.boss) {
        e.gimmickCd = (e.gimmickCd || 2.0) - dt * enemyCadenceMult;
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
        } else if (e.gimmick === 'flame' && e.gimmickCd <= 0 && d < 330) {
          e.gimmickCd = 2.0;
          G.fx.push({ t: 'ring', x: e.x + Math.cos(a) * 18, y: e.y + Math.sin(a) * 18, r: 28, col: '#fb923c', life: 0.20, max: 0.20 });
          for (let s = -2; s <= 2; s++) {
            const sa = a + s * 0.13 + (Math.random() - 0.5) * 0.05;
            const fSpd = 245 + (2 - Math.abs(s)) * 22;
            G.eBullets.push({ kind: 'flame', x: e.x + Math.cos(a) * 16, y: e.y + Math.sin(a) * 16, vx: Math.cos(sa) * fSpd, vy: Math.sin(sa) * fSpd, r: 9, dmg: e.dmg * 0.78, life: 1.15 });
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
            G.eBullets.push({ kind: 'flame', x: e.x, y: e.y, vx: Math.cos(sa) * 245, vy: Math.sin(sa) * 245, r: 9, dmg: e.dmg * 0.85, life: 1.35 });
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
        } else if (e.gimmick === 'spore_shot' && e.gimmickCd <= 0 && d < 460) {
          e.gimmickCd = 2.9;
          for (let s = -1; s <= 1; s++) {
            const sa = a + s * 0.24;
            G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 265, vy: Math.sin(sa) * 265, r: 7, dmg: e.dmg * 0.92, slow: true, life: 2.2 });
          }
        } else if (e.gimmick === 'burrow_ambush' && e.gimmickCd <= 0 && d < 440) {
          e.gimmickCd = 3.5;
          G.enemyZones.push({ x: e.x, y: e.y, r: 64, dmg: e.dmg * 0.9, kind: 'gravity', col: 0xf59e0b, life: 1.1, max: 1.1 });
          for (let s = 0; s < 5; s++) {
            const sa = a + (s - 2) * 0.26;
            G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 290, vy: Math.sin(sa) * 290, r: 7, dmg: e.dmg * 0.88, life: 1.9 });
          }
        } else if (e.gimmick === 'lava_slam' && e.gimmickCd <= 0 && d < 360) {
          e.gimmickCd = 2.8;
          G.enemyZones.push({ x: G.x, y: G.y, r: 58, dmg: e.dmg * 1.15, kind: 'mortar', col: 0xff4500, life: 1.0, max: 1.0 });
          for (let s = -1; s <= 1; s++) {
            const sa = a + s * 0.20;
            G.eBullets.push({ kind: 'flame', x: e.x, y: e.y, vx: Math.cos(sa) * 260, vy: Math.sin(sa) * 260, r: 9, dmg: e.dmg * 0.92, life: 1.25 });
          }
        } else if (e.gimmick === 'stealth_rail' && e.gimmickCd <= 0 && d < 580) {
          e.gimmickCd = 2.5;
          e.chargeT = 0.38;
          for (const off of [-0.06, 0.06]) {
            const sa = a + off;
            G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 455, vy: Math.sin(sa) * 455, r: 6, dmg: e.dmg * 1.08, life: 2.3 });
          }
        } else if (e.gimmick === 'raptor_pounce' && e.gimmickCd <= 0 && d < 380) {
          e.gimmickCd = 2.3;
          e.chargeT = 0.72;
        } else if (e.gimmick === 'blizzard_mortar' && e.gimmickCd <= 0 && d < 520) {
          e.gimmickCd = 3.3;
          G.enemyZones.push({ x: G.x, y: G.y, r: 64, dmg: e.dmg * 1.1, kind: 'emp', col: 0x38bdf8, life: 1.1, max: 1.1 });
          for (let s = -1; s <= 1; s++) {
            const sa = a + s * 0.25;
            G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 270, vy: Math.sin(sa) * 270, r: 8, dmg: e.dmg * 0.95, slow: true, life: 2.3 });
          }
        } else if (e.gimmick === 'tri_rail' && e.gimmickCd <= 0 && d < 620) {
          e.gimmickCd = 2.8;
          for (let s = -1; s <= 1; s++) {
            const sa = a + s * 0.11;
            G.eBullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 435, vy: Math.sin(sa) * 435, r: 6, dmg: e.dmg * 1.12, life: 2.4 });
          }
        } else if (e.gimmick === 'behemoth_siege' && e.gimmickCd <= 0 && d < 500) {
          e.gimmickCd = 3.2;
          G.enemyZones.push({ x: G.x, y: G.y, r: 66, dmg: e.dmg * 0.65, kind: 'acid', col: 0xff1e42, life: 2.4, max: 2.4, tickCd: 0.28 });
          for (let s = -2; s <= 2; s++) {
            const sa = a + s * 0.18;
            G.eBullets.push({ kind: 'flame', x: e.x, y: e.y, vx: Math.cos(sa) * 275, vy: Math.sin(sa) * 275, r: 9, dmg: e.dmg * 0.95, life: 1.25 });
          }
        }
      } else {
        // Empowered Colossal Boss Pattern Engine + <50% HP Overdrive Enrage!
        const enraged = e.hp <= e.maxHp * 0.5;
        const cdScale = enraged ? 0.75 : 1.0;
        const bSpdM = enraged ? 1.15 : 1.0;
        e.fireCd = (e.fireCd || 1.2) - dt;
        e.gimmickCd = (e.gimmickCd || 2.4) - dt;
        const pat = e.bossPattern || 'barrage';
        if (e.fireCd <= 0 && d < 880) {
          e.fireCd = (e.bossTier === 'final' ? 1.08 : (e.bossTier === 'elite' ? 1.28 : 1.45)) * cdScale;
          if (pat === 'spiral_bullet' || pat === 'singularity_storm') {
            e.spiralPhase = (e.spiralPhase || 0) + 0.45;
            const cnt = (e.bossTier === 'final' ? 12 : 9) + (enraged ? 2 : 0);
            for (let s = 0; s < cnt; s++) {
              const sa = e.spiralPhase + (s / cnt) * Math.PI * 2;
              G.eBullets.push({ fromBoss: true, x: e.x, y: e.y, vx: Math.cos(sa) * 285 * bSpdM, vy: Math.sin(sa) * 285 * bSpdM, r: 11, dmg: e.dmg, life: 3.8 });
              if (pat === 'singularity_storm' && s % 2 === 0) {
                const rsa = -e.spiralPhase + (s / cnt) * Math.PI * 2;
                G.eBullets.push({ fromBoss: true, x: e.x, y: e.y, vx: Math.cos(rsa) * 235 * bSpdM, vy: Math.sin(rsa) * 235 * bSpdM, r: 10, dmg: e.dmg * 0.95, slow: true, life: 3.8 });
              }
            }
          } else if (pat === 'sniper_volley' || pat === 'chrono_prison') {
            const halfS = enraged ? 2 : 1;
            for (let s = -halfS; s <= halfS; s++) {
              const sa = a + s * 0.11;
              G.eBullets.push({ fromBoss: true, x: e.x, y: e.y, vx: Math.cos(sa) * 465 * bSpdM, vy: Math.sin(sa) * 465 * bSpdM, r: 10, dmg: e.dmg * 1.2, life: 3.2 });
            }
          } else if (pat === 'laser_cross_nova') {
            e.spiralPhase = ((e.spiralPhase || 0) + Math.PI / 8) % (Math.PI / 4);
            const spokes = enraged ? 10 : 8;
            for (let s = 0; s < spokes; s++) {
              const sa = e.spiralPhase + (s / spokes) * Math.PI * 2;
              G.eBullets.push({ fromBoss: true, x: e.x, y: e.y, vx: Math.cos(sa) * 385 * bSpdM, vy: Math.sin(sa) * 385 * bSpdM, r: 11, dmg: e.dmg * 1.1, life: 3.4 });
            }
          } else {
            const shots = (e.bossTier === 'final' ? 9 : (e.bossTier === 'elite' ? 7 : 5)) + (enraged ? 2 : 0);
            for (let s = 0; s < shots; s++) {
              const sa = a + (s - (shots - 1) / 2) * 0.21;
              G.eBullets.push({ fromBoss: true, x: e.x, y: e.y, vx: Math.cos(sa) * 310 * bSpdM, vy: Math.sin(sa) * 310 * bSpdM, r: 11, dmg: e.dmg, life: 3.6 });
            }
          }
        }
        if (e.gimmickCd <= 0 && d < 880) {
          e.gimmickCd = (e.bossTier === 'final' ? 2.85 : 3.55) * cdScale;
          if (pat === 'mortar_rain') {
            const mCnt = enraged ? 6 : 5;
            for (let m = 0; m < mCnt; m++) {
              G.enemyZones.push({ x: G.x + (Math.random() - 0.5) * 230, y: G.y + (Math.random() - 0.5) * 230, r: 78, dmg: e.dmg * 1.22, kind: 'mortar', col: 0xf43f5e, life: 1.1, max: 1.1 });
            }
          } else if (pat === 'charge_nova' || pat === 'blade_whirl') {
            e.chargeT = 0.95;
            const ringCnt = enraged ? 16 : 14;
            for (let s = 0; s < ringCnt; s++) {
              const sa = (s / ringCnt) * Math.PI * 2;
              G.eBullets.push({ fromBoss: true, x: e.x, y: e.y, vx: Math.cos(sa) * 285 * bSpdM, vy: Math.sin(sa) * 285 * bSpdM, r: 10, dmg: e.dmg * 0.92, life: 3.2 });
            }
          } else if (pat === 'summon_escort' && G.enemies.length < 240) {
            for (let k = 0; k < 3; k++) spawnEnemy(G, k === 0 ? 'elite' : 'normal');
          } else if (pat === 'emp_slam') {
            G.enemyZones.push({ x: e.x, y: e.y, r: 205, dmg: e.dmg * 0.45, kind: 'emp', col: 0x38bdf8, life: 1.2, max: 1.2 });
          } else if (pat === 'gravity_pull' || pat === 'singularity_storm') {
            G.enemyZones.push({ x: e.x, y: e.y, r: 260, dmg: 0, kind: 'gravity', col: 0xa855f7, life: 2.0, max: 2.0 });
          } else if (pat === 'void_blink') {
            const ba = a + (Math.random() < 0.5 ? 1.4 : -1.4);
            e.x = G.x + Math.cos(ba) * 225;
            e.y = G.y + Math.sin(ba) * 225;
            G.fx.push({ t: 'ring', x: e.x, y: e.y, r: 120, col: '#e879f9', life: 0.38, max: 0.38 });
            const bCnt = enraged ? 14 : 12;
            for (let s = 0; s < bCnt; s++) {
              const sa = (s / bCnt) * Math.PI * 2;
              G.eBullets.push({ fromBoss: true, x: e.x, y: e.y, vx: Math.cos(sa) * 310 * bSpdM, vy: Math.sin(sa) * 310 * bSpdM, r: 10, dmg: e.dmg * 0.96, life: 3.2 });
            }
          } else if (pat === 'acid_tempest') {
            for (let m = 0; m < 5; m++) {
              const ma = (m / 5) * Math.PI * 2 + G.elapsed;
              G.enemyZones.push({ x: G.x + Math.cos(ma) * 110, y: G.y + Math.sin(ma) * 110, r: 76, dmg: e.dmg * 0.72, kind: 'acid', col: 0xff1e42, life: 3.0, max: 3.0, tickCd: 0.28 });
            }
          } else if (pat === 'brood_armada') {
            if (G.enemies.length < 245) {
              for (let k = 0; k < 4; k++) {
                const ba = a + (k - 1.5) * 0.75;
                spawnEnemy(G, k === 0 ? 'elite' : 'normal', G.stageIdx >= 10 ? 'xeno_stalker' : null, e.x + Math.cos(ba) * 72, e.y + Math.sin(ba) * 72);
              }
            }
          } else if (pat === 'laser_cross_nova') {
            for (let m = 0; m < 4; m++) {
              G.enemyZones.push({ x: G.x + (Math.random() - 0.5) * 200, y: G.y + (Math.random() - 0.5) * 200, r: 76, dmg: e.dmg * 1.22, kind: 'mortar', col: 0xff1e42, life: 1.05, max: 1.05 });
            }
          } else if (pat === 'chrono_prison') {
            for (let m = 0; m < 4; m++) {
              const ma = (m / 4) * Math.PI * 2;
              G.enemyZones.push({ x: G.x + Math.cos(ma) * 135, y: G.y + Math.sin(ma) * 135, r: 80, dmg: e.dmg * 0.4, kind: 'emp', col: 0xff1e42, life: 1.7, max: 1.7 });
            }
          } else if (pat === 'cosmic_apocalypse') {
            const ba = a + (Math.random() < 0.5 ? 1.35 : -1.35);
            e.x = G.x + Math.cos(ba) * 240;
            e.y = G.y + Math.sin(ba) * 240;
            G.fx.push({ t: 'ring', x: e.x, y: e.y, r: 145, col: '#f43f5e', life: 0.42, max: 0.42 });
            for (let s = 0; s < 16; s++) {
              const sa = (s / 16) * Math.PI * 2;
              const spd = ((s % 2 === 0) ? 345 : 245) * bSpdM;
              G.eBullets.push({ fromBoss: true, x: e.x, y: e.y, vx: Math.cos(sa) * spd, vy: Math.sin(sa) * spd, r: 11, dmg: e.dmg * 1.05, life: 3.6 });
            }
            for (let m = 0; m < 4; m++) {
              G.enemyZones.push({ x: G.x + (Math.random() - 0.5) * 195, y: G.y + (Math.random() - 0.5) * 195, r: 82, dmg: e.dmg * 1.3, kind: 'mortar', col: 0xff1e42, life: 1.1, max: 1.1 });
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
        if (G.level >= MAX_INGAME_LEVEL) {
          G.xp = G.xpNeed;
          G.scrap += 1;
          if (G.hp < G.maxHp) G.hp = Math.min(G.maxHp, G.hp + 1.5);
        } else {
          G.xp += Math.round(o.xp * G.build.xpMult);
        }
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
    if (G.level < MAX_INGAME_LEVEL && G.xp >= G.xpNeed) {
      G.xp -= G.xpNeed;
      G.level = Math.min(MAX_INGAME_LEVEL, G.level + 1);
      G.xpNeed = calcIngameXpNeed(G.level);
      if (G.level >= MAX_INGAME_LEVEL) G.xp = G.xpNeed;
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
    if ((g.build.evasion || 0) > 0 && Math.random() < g.build.evasion) {
      g.invuln = 0.30;
      g.fx.push({ t: 'txt', x: g.x, y: g.y - 26, txt: '회피!', col: '#fde047', life: 0.42, max: 0.42 });
      return;
    }
    let taken = Math.max(1, Math.round(rawDmg * (1 - g.build.dr)));
    if ((g.shieldHp || 0) > 0) {
      const absorbed = Math.min(g.shieldHp, taken);
      g.shieldHp -= absorbed;
      taken -= absorbed;
      if (taken <= 0) {
        g.invuln = 0.32;
        g.fx.push({ t: 'txt', x: g.x, y: g.y - 26, txt: `🛡-${absorbed}`, col: '#38bdf8', life: 0.45, max: 0.45 });
        return;
      }
    }
    g.hp -= taken;
    const crisisPct = (g.meta && g.meta.acc && g.meta.acc.crisisShieldPct) || 0;
    if (crisisPct > 0 && g.hp > 0 && (g.hp / Math.max(1, g.maxHp)) <= 0.35 && (g.crisisCd || 0) <= 0) {
      g.crisisCd = 25;
      g.shieldHp = (g.shieldHp || 0) + Math.round(g.maxHp * crisisPct);
      g.fx.push({ t: 'ring', x: g.x, y: g.y, r: 140, col: '#38bdf8', life: 0.4, max: 0.4 });
      showToast('🛡 위기 대응 긴급 배리어 발동!', 2000);
    }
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
      startEjectionSequence(g, false);
    }
  }

  function startEjectionSequence(g, isPreview = false) {
    if (!g || (g.ejectAnim && g.ejectAnim.active)) return;
    playSfx('boom');
    playSfx('eject_launch');
    g.shakeT = 0.35;
    // Generate 16 radial spiderweb cracked-glass fracture polylines centered near screen impact point
    const impX = W * 0.50;
    const impY = H * 0.45;
    const cracks = [];
    for (let i = 0; i < 16; i++) {
      const baseA = (i / 16) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
      const pts = [{ x: impX, y: impY }];
      let curR = 0;
      const maxR = 240 + Math.random() * 340;
      let curA = baseA;
      while (curR < maxR) {
        curR += 36 + Math.random() * 48;
        curA += (Math.random() - 0.5) * 0.26;
        pts.push({ x: impX + Math.cos(curA) * curR, y: impY + Math.sin(curA) * curR });
      }
      cracks.push(pts);
    }
    const debris = [];
    for (let d = 0; d < 18; d++) {
      const da = Math.random() * Math.PI * 2;
      const sp = 140 + Math.random() * 280;
      debris.push({ x: W / 2, y: H / 2, vx: Math.cos(da) * sp, vy: Math.sin(da) * sp - 80, r: 4 + Math.random() * 7, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14 });
    }
    g.ejectAnim = {
      active: true,
      isPreview: !!isPreview,
      t: 0,
      hitT: 0.64,
      dur: 1.88,
      hitGlass: false,
      impX,
      impY,
      cracks,
      debris
    };
  }

  function updateEjectionSequence(g, rawDt) {
    const ej = g && g.ejectAnim;
    if (!ej || !ej.active) return;
    ej.t += rawDt;
    if (g.shakeT > 0) {
      g.shakeT -= rawDt;
      g.shakeX = (Math.random() - 0.5) * 26 * Math.max(0, g.shakeT / 0.45);
      g.shakeY = (Math.random() - 0.5) * 26 * Math.max(0, g.shakeT / 0.45);
    } else {
      g.shakeX = 0; g.shakeY = 0;
    }
    for (const db of ej.debris) {
      db.x += db.vx * rawDt;
      db.y += db.vy * rawDt;
      db.vy += 360 * rawDt;
      db.rot += db.vr * rawDt;
    }
    if (!ej.hitGlass && ej.t >= ej.hitT) {
      ej.hitGlass = true;
      g.shakeT = 0.48;
      playSfx('glass_smash');
      if (navigator.vibrate) { try { navigator.vibrate([90, 30, 140]); } catch (_) {} }
    }
    if (ej.t >= ej.dur) {
      const wasPreview = ej.isPreview;
      g.ejectAnim = null;
      g.shakeX = 0; g.shakeY = 0;
      if (wasPreview) {
        showToast('💥 긴급 탈출 연출 프리뷰 완료!', 1600);
      } else {
        finishRun(false);
      }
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
    let _sgrGlOk = false;
    if (glRenderer && (typeof glRenderer.isContextLost !== 'function' || !glRenderer.isContextLost())) {
      try {
        const evoCount = Object.keys(G.evos).length;
      glRenderer.syncAndRender(G, dt, G.elapsed, evoCount > 0 ? 1 : 0, G.st.alien, camX, camY);
      ctx.clearRect(0, 0, W, H);
        _sgrGlOk = true;
      } catch (_glErr) {
        console.warn('WebGL syncAndRender failed, switching to 2.5D fallback:', _glErr);
        glRenderer = null;
      }
    } else if (glRenderer) {
      glRenderer = null;
    }
    if (!_sgrGlOk) {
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
        if (eb.kind === 'flame') {
          const fa = Math.atan2(eb.vy, eb.vx);
          ctx.save();
          ctx.translate(eb.x, eb.y);
          ctx.rotate(fa);
          const fg = ctx.createLinearGradient(-18, 0, 10, 0);
          fg.addColorStop(0, 'rgba(220,38,38,0)');
          fg.addColorStop(0.45, 'rgba(249,115,22,0.88)');
          fg.addColorStop(1, '#fef08a');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.moveTo(11, 0); ctx.lineTo(-16, -9); ctx.lineTo(-11, 0); ctx.lineTo(-16, 9);
          ctx.closePath(); ctx.fill();
          ctx.restore();
          continue;
        }
        const rad = eb.r >= 8 ? 8.8 : 7.5;
        ctx.fillStyle = 'rgba(2,6,23,0.38)';
        ctx.beginPath(); ctx.ellipse(eb.x, eb.y + 9, rad * 0.85, 3.4, 0, 0, Math.PI * 2); ctx.fill();
        const eg = ctx.createRadialGradient(eb.x, eb.y, 1.5, eb.x, eb.y, rad + 1);
        eg.addColorStop(0, '#ffffff');
        eg.addColorStop(0.45, eb.slow ? '#fb7185' : '#ff4d6d');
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
        const tur = (G.bladeSwingT > 0 || mode === 'blade') ? (G.bladeAng || 0) : (mode === 'command' ? (G.radarAng || 0) : (G.turAng || 0));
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
      // Track treads & hover wakes (13 Giant Skin-specific styles)
      const TREAD_2D_COLS = {
        vanguard: 'rgba(132,204,22,0.55)', rhino_bastion: 'rgba(245,158,11,0.65)', shark: 'rgba(34,211,238,0.68)',
        wolfhound: 'rgba(56,189,248,0.72)', scorpion_king: 'rgba(163,230,53,0.68)', goliath_carrier: 'rgba(250,204,21,0.66)',
        salamander: 'rgba(249,115,22,0.72)', stealth_phantom: 'rgba(192,132,252,0.68)', aegis_paladin: 'rgba(251,191,36,0.70)',
        nemesis_prime: 'rgba(244,63,94,0.74)', astral_dragon: 'rgba(45,212,191,0.74)', chronos_titan: 'rgba(103,232,249,0.72)',
        omega_seraphim: 'rgba(254,240,138,0.76)'
      };
      for (const tr of G.treads) {
        ctx.save();
        ctx.translate(tr.x, tr.y);
        ctx.rotate(tr.ang);
        const sk = tr.skin || 'vanguard';
        const col = TREAD_2D_COLS[sk] || TREAD_2D_COLS.vanguard;
        ctx.globalAlpha = Math.max(0, Math.min(1, tr.life / (tr.maxLife || 2.8)));
        ctx.strokeStyle = col;
        ctx.fillStyle = col;
        if (sk === 'shark' || sk === 'wolfhound' || sk === 'nemesis_prime') {
          ctx.lineWidth = 4.2;
          ctx.beginPath();
          ctx.moveTo(-20, -24); ctx.lineTo(-7, -18); ctx.lineTo(-20, -12);
          ctx.moveTo(-20, 12); ctx.lineTo(-7, 18); ctx.lineTo(-20, 24);
          ctx.stroke();
        } else if (sk === 'stealth_phantom' || sk === 'astral_dragon' || sk === 'chronos_titan' || sk === 'omega_seraphim') {
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(-14, -19, 7.2, 0, Math.PI * 2);
          ctx.arc(-14, 19, 7.2, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const w = sk === 'rhino_bastion' || sk === 'goliath_carrier' ? 16 : 13;
          ctx.fillRect(-16, -24, w, 10);
          ctx.fillRect(-16, 14, w, 10);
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

      // Molotov fire zones (with dynamic overlap crowd-translucency)
      for (let zi = 0; zi < G.molotovZones.length; zi++) {
        const z = G.molotovZones[zi];
        let ov = 0;
        for (let zj = 0; zj < G.molotovZones.length; zj++) {
          if (zi !== zj && Math.hypot(G.molotovZones[zj].x - z.x, G.molotovZones[zj].y - z.y) < (z.r + G.molotovZones[zj].r) * 0.85) ov++;
        }
        const cAlpha = Math.max(0.06, 0.22 / (1 + ov * 0.7));
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
        ctx.fillStyle = z.evo ? `rgba(56,189,248,${cAlpha})` : `rgba(249,115,22,${cAlpha})`;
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

    // 2D Fallback Rendering for Coiling Azure Dragon Breath Torrent (3D mesh rendered by GameRenderer when WebGL active)
    if (!glRenderer && G.dragonBreaths && G.dragonBreaths.length) {
      for (const db of G.dragonBreaths) {
        const prog = 1 - Math.max(0, db.t) / Math.max(0.05, db.maxT || 0.96);
        const alpha = prog < 0.15 ? (prog / 0.15) : (prog > 0.72 ? (1 - prog) / 0.28 : 1);
        ctx.save();
        ctx.translate(db.x, db.y);
        ctx.rotate(db.a);
        const grad = ctx.createLinearGradient(0, 0, db.len, 0);
        grad.addColorStop(0, `rgba(224,242,254,${0.85 * alpha})`);
        grad.addColorStop(0.55, `rgba(6,182,212,${0.62 * alpha})`);
        grad.addColorStop(1, 'rgba(250,204,21,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(db.len, -Math.tan(db.halfArc) * db.len * 0.55);
        ctx.lineTo(db.len, Math.tan(db.halfArc) * db.len * 0.55);
        ctx.lineTo(0, 14);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = `rgba(250,204,21,${0.85 * alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let s = 0; s <= 18; s++) {
          const u = s / 18;
          const xx = u * db.len;
          const yy = Math.sin(u * 14 - G.elapsed * 18) * (10 + u * 26);
          if (s === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // Exit 2D camera-offset space so 3D Perspective Projection maps directly to screen pixels!
    ctx.restore();
    const tSeed = (G.terrain && G.terrain.seed) ? G.terrain.seed : 1337;
    const hasProj = !!(glRenderer && glRenderer.projectWorld);
    const projPt = (wx, wy, yLift = 0) => hasProj ? glRenderer.projectWorld(wx, wy, yLift, tSeed) : { x: wx - camX, y: wy - camY - yLift * 0.6, visible: true };
    const projX = (wx, wy, yLift = 0) => projPt(wx, wy, yLift).x;
    const projY = (wx, wy, yLift = 0) => projPt(wx, wy, yLift).y;
    const maxCullR2 = 1340 * 1340;

    // Open-world POI floating labels (360-degree camera orbit safe)
    if (G.pois && G.pois.length) {
      for (const p of G.pois) {
        if (p.type !== 'supply' && p.type !== 'radar' && p.type !== 'armory' && p.type !== 'shrine') continue;
        const pdx = p.x - G.x, pdy = p.y - G.y;
        if (pdx * pdx + pdy * pdy > maxCullR2) continue;
        const pr = projPt(p.x, p.y, 48);
        if (!pr.visible || pr.x < -90 || pr.x > W + 90 || pr.y < -60 || pr.y > H + 60) continue;
        const visited = G.visitedPois && G.visitedPois.has(p.id);
        const colActive = p.type === 'supply' ? '#86efac' : (p.type === 'armory' ? '#fcd34d' : (p.type === 'shrine' ? '#e9d5ff' : '#7dd3fc'));
        const labelDone = p.type === 'supply' ? '보급 완료' : (p.type === 'armory' ? '무기고 가동됨' : (p.type === 'shrine' ? '성역 공명됨' : '회수 완료'));
        const labelReady = p.type === 'supply' ? '+ 야전 보급 기지' : (p.type === 'armory' ? '⚔ 화력 증폭 무기고' : (p.type === 'shrine' ? '⛩ 차원 수호 성역' : '◎ 자력 회수 기지'));
        ctx.save();
        if (!glRenderer) {
          const pulse = visited ? 0 : Math.sin(G.elapsed * 4.2) * 3;
          ctx.beginPath();
          ctx.arc(p.x - camX, p.y - camY, 28 + pulse, 0, Math.PI * 2);
          ctx.strokeStyle = visited ? 'rgba(148,163,184,0.4)' : colActive;
          ctx.lineWidth = visited ? 1.2 : 2.2;
          ctx.stroke();
        }
        ctx.fillStyle = visited ? '#94a3b8' : colActive;
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(visited ? labelDone : labelReady, pr.x, pr.y);
        ctx.restore();
      }
    }

    // Boss chest labels
    for (const ch of G.chests) {
      const pr = projPt(ch.x, ch.y, 38);
      if (!pr.visible) continue;
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ch.label, pr.x, pr.y);
    }

    // Enemy & Colossal Boss HP bars (3D perspective-locked & 360-degree camera orbit safe)
    for (const e of G.enemies) {
      const edx = e.x - G.x, edy = e.y - G.y;
      if (edx * edx + edy * edy > maxCullR2) continue;
      if (e.hp < e.maxHp || e.boss || e.elite) {
        const bw = e.boss ? (e.isRaidBoss ? 118 : (e.bossTier === 'final' ? 104 : 88)) : (e.elite ? 38 : 26);
        const bh = e.boss ? 7 : 5;
        const lift = e.boss ? ((e.r || 54) * 1.48 + 26) : ((e.r || 16) * 1.35 + 16);
        const pr = projPt(e.x, e.y, lift);
        if (!pr.visible || pr.x < -80 || pr.x > W + 80 || pr.y < -50 || pr.y > H + 50) continue;
        const bx = pr.x - bw / 2, by = pr.y;
        ctx.fillStyle = 'rgba(15,23,42,0.85)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        const enraged = e.boss && e.hp <= e.maxHp * 0.5;
        ctx.fillStyle = e.boss ? (enraged ? '#fbbf24' : '#f43f5e') : (e.elite ? '#fb923c' : '#ef4444');
        ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
      }
    }

    // Player HP bar + On-tank mini XP gauge (single 3D projection call!)
    const pProj = projPt(G.x, G.y, 0);
    const pScreenX = pProj.x;
    const pScreenY = pProj.y;
    const xpRatio = Math.max(0, Math.min(1, G.xp / Math.max(1, G.xpNeed)));
    if (xpRatio >= 0.82) {
      const pulse = 0.55 + Math.sin(G.elapsed * 9) * 0.35;
      ctx.save();
      ctx.strokeStyle = `rgba(250,204,21,${pulse})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(pScreenX, pScreenY, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * xpRatio);
      ctx.stroke();
      ctx.restore();
    }
    const barW = 56;
    const barX = pScreenX - barW / 2;
    ctx.fillStyle = 'rgba(8,13,22,0.92)';
    ctx.fillRect(barX - 1, pScreenY + 26, barW + 2, 14);
    ctx.fillStyle = 'rgba(30,41,59,0.95)';
    ctx.fillRect(barX, pScreenY + 27, barW, 6);
    const hpRatio = Math.max(0, Math.min(1, G.hp / Math.max(1, G.maxHp)));
    ctx.fillStyle = hpRatio > 0.35 ? '#22c55e' : '#ef4444';
    ctx.fillRect(barX, pScreenY + 27, barW * hpRatio, 6);
    if (G.shieldHp > 0) {
      const shRatio = Math.max(0, Math.min(1, G.shieldHp / Math.max(1, G.maxHp)));
      ctx.fillStyle = 'rgba(56,189,248,0.85)';
      ctx.fillRect(barX, pScreenY + 27, barW * shRatio, 2.5);
    }
    ctx.fillStyle = 'rgba(15,23,42,0.96)';
    ctx.fillRect(barX, pScreenY + 34, barW, 5);
    ctx.fillStyle = (G.level >= MAX_INGAME_LEVEL) ? '#a78bfa' : (xpRatio >= 0.8 ? '#facc15' : '#38bdf8');
    ctx.fillRect(barX, pScreenY + 34, barW * ((G.level >= MAX_INGAME_LEVEL) ? 1 : xpRatio), 5);

    // Floating damage text (single 3D projection per label!)
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    for (const f of G.fx) {
      if (f.t !== 'txt') continue;
      const rise = (1 - Math.max(0, f.life / (f.max || 0.5))) * 18;
      const pr = projPt(f.x, f.y, 26 + rise);
      if (!pr.visible) continue;
      ctx.globalAlpha = Math.max(0, f.life / f.max);
      ctx.fillStyle = f.col;
      ctx.fillText(f.txt, pr.x, pr.y);
    }
    ctx.globalAlpha = 1;

    // Parabolic Napalm Landing Reticles (Foreshortened 3D ground ellipses in perspective!)
    if (G.lobProjectiles && G.lobProjectiles.length) {
      ctx.save();
      const lobAlpha = Math.max(0.20, 0.62 / (1 + Math.max(0, G.lobProjectiles.length - 1) * 0.25));
      for (const lp of G.lobProjectiles) {
        const p = Math.min(1, lp.t / Math.max(0.1, lp.dur));
        const sx = projX(lp.tx, lp.ty, 2), sy = projY(lp.tx, lp.ty, 2);
        const rx = lp.r * (0.35 + p * 0.65);
        const ry = hasProj ? rx * 0.68 : rx;
        ctx.strokeStyle = lp.evo ? `rgba(56,189,248,${lobAlpha})` : `rgba(251,146,60,${lobAlpha})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        if (!glRenderer) {
          ctx.fillStyle = lp.evo ? '#38bdf8' : '#f97316';
          ctx.beginPath();
          ctx.arc(lp.x - camX, lp.y - camY - (lp.arcZ || 0) * 0.55, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Live Stage Weather Atmospheric Overlay
    drawWeatherOverlay(G, dt);

    // Player-Centered Infinite Tactical Radar Minimap (Top-Right)
    drawRadarMinimap(G);

    // Boss Appearance Screen-Edge Tactical Red Strobe Warning FX!
    if (G.bossIntro && G.bossIntro.t < G.bossIntro.dur) {
      const pulse = 0.22 + Math.abs(Math.sin(G.bossIntro.t * 14)) * 0.28;
      ctx.save();
      ctx.strokeStyle = `rgba(244,63,94,${pulse})`;
      ctx.lineWidth = 18;
      ctx.strokeRect(0, 0, W, H);
      ctx.restore();
    }

    // Dynamic Emergency Ejection & Camera-Glass Smash Overlay!
    if (G.ejectAnim && G.ejectAnim.active) {
      drawEjectionOverlay(G);
    }
  }

  function drawWeatherOverlay(g, dt) {
    const wType = g && g.st && g.st.weather;
    if (!wType) return;
    if (!g.weatherParts) g.weatherParts = [];
    const want = IS_MOBILE_ENV ? 14 : ((wType === 'sandstorm' || wType === 'blizzard' || wType === 'spore_storm') ? 54 : 34);
    while (g.weatherParts.length < want) {
      g.weatherParts.push({
        x: Math.random() * W,
        y: Math.random() * H,
        s: 0.6 + Math.random() * 1.4,
        ph: Math.random() * Math.PI * 2
      });
    }
    ctx.save();
    if (wType === 'sandstorm' || wType === 'spore_storm') {
      const isSpore = wType === 'spore_storm';
      if (!IS_MOBILE_ENV) {
        ctx.fillStyle = isSpore ? 'rgba(120,24,38,0.14)' : 'rgba(194,142,70,0.15)';
        ctx.fillRect(0, 0, W, H);
      }
      ctx.strokeStyle = isSpore ? 'rgba(251,113,133,0.42)' : 'rgba(253,224,138,0.42)';
      ctx.lineWidth = 1.6;
      for (const p of g.weatherParts) {
        p.x = (p.x + (390 * p.s) * dt) % W;
        p.y = (p.y + (65 * p.s + Math.sin(g.elapsed * 4 + p.ph) * 24) * dt + H) % H;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 22 * p.s, p.y - 4 * p.s);
        ctx.stroke();
      }
    } else if (wType === 'blizzard') {
      if (!IS_MOBILE_ENV) {
        ctx.fillStyle = 'rgba(186,230,253,0.08)';
        ctx.fillRect(0, 0, W, H);
      }
      ctx.fillStyle = 'rgba(240,249,255,0.72)';
      for (const p of g.weatherParts) {
        p.x = (p.x - 260 * p.s * dt + W) % W;
        p.y = (p.y + 185 * p.s * dt) % H;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.5 + p.s * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (wType === 'acid_rain' || wType === 'cyber_rain') {
      ctx.strokeStyle = wType === 'cyber_rain' ? 'rgba(34,211,238,0.36)' : 'rgba(163,230,53,0.38)';
      ctx.lineWidth = 1.3;
      for (const p of g.weatherParts) {
        p.x = (p.x - 75 * dt + W) % W;
        p.y = (p.y + 460 * p.s * dt) % H;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + 4, p.y - 16 * p.s);
        ctx.stroke();
      }
    } else if (wType === 'ember_ash' || wType === 'solar_flare') {
      if (wType === 'solar_flare') {
        ctx.fillStyle = 'rgba(251,146,60,0.09)';
        ctx.fillRect(0, 0, W, H);
      }
      for (const p of g.weatherParts) {
        p.x = (p.x + Math.sin(g.elapsed * 2.5 + p.ph) * 45 * dt + 55 * dt) % W;
        p.y = (p.y - 95 * p.s * dt + H) % H;
        ctx.fillStyle = p.s > 1.3 ? 'rgba(254,240,138,0.82)' : 'rgba(249,115,22,0.68)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.3 + p.s * 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // pollen, jungle_mist, gravity_ash, gold_dust, void_sparks, meteor_dust
      const col = wType === 'pollen' ? 'rgba(187,247,208,0.55)'
        : wType === 'jungle_mist' ? 'rgba(110,231,183,0.62)'
        : wType === 'gold_dust' ? 'rgba(253,224,71,0.58)'
        : wType === 'meteor_dust' ? 'rgba(226,232,240,0.55)'
        : 'rgba(192,132,252,0.62)';
      ctx.fillStyle = col;
      for (const p of g.weatherParts) {
        p.x = (p.x + Math.cos(g.elapsed * 1.6 + p.ph) * 32 * dt + 28 * dt + W) % W;
        p.y = (p.y + (wType === 'gravity_ash' ? -68 : 24) * p.s * dt + H) % H;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.4 + p.s * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawEjectionOverlay(g) {
    const ej = g.ejectAnim;
    if (!ej) return;
    ctx.save();

    // Hull explosion fireball & flying armored shrapnel in background
    const expP = Math.min(1, ej.t / 0.55);
    if (expP < 1) {
      const rg = ctx.createRadialGradient(W / 2, H / 2, 8, W / 2, H / 2, 190 * expP);
      rg.addColorStop(0, 'rgba(255,255,255,0.95)');
      rg.addColorStop(0.35, 'rgba(251,146,60,0.82)');
      rg.addColorStop(1, 'rgba(220,38,38,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 190 * expP, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const db of ej.debris) {
      ctx.save();
      ctx.translate(db.x, db.y);
      ctx.rotate(db.rot);
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.4;
      ctx.fillRect(-db.r, -db.r * 0.6, db.r * 2, db.r * 1.2);
      ctx.strokeRect(-db.r, -db.r * 0.6, db.r * 2, db.r * 1.2);
      ctx.restore();
    }

    // Compute Pilot Escape Pod trajectory: launches straight at camera -> SMASHES screen -> slides down glass!
    let podX = ej.impX, podY = ej.impY, podScale = 1.0, podRot = 0, squashed = false;
    if (!ej.hitGlass) {
      const p = Math.min(1, ej.t / ej.hitT);
      const easeIn = p * p * p;
      podX = W / 2 + (ej.impX - W / 2) * p;
      podY = (H * 0.56) + (ej.impY - H * 0.56) * p - Math.sin(p * Math.PI) * 55;
      podScale = 0.42 + easeIn * 6.8;
      podRot = (1 - p) * 0.42 * Math.sin(ej.t * 20);
    } else {
      squashed = true;
      const postT = ej.t - ej.hitT;
      const slideP = Math.max(0, postT - 0.14) / Math.max(0.1, ej.dur - ej.hitT - 0.14);
      podX = ej.impX;
      podY = ej.impY + Math.pow(Math.min(1, slideP), 1.55) * 145;
      podScale = 7.25;
      podRot = -0.09;
    }

    // Draw Pilot / Commander in Rocket Ejection Seat flying into & pressed against screen!
    ctx.save();
    ctx.translate(podX, podY);
    ctx.rotate(podRot);
    ctx.scale(podScale * (squashed ? 1.16 : 1.0), podScale * (squashed ? 0.90 : 1.0));

    if (!squashed) {
      // Twin rocket booster flames roaring behind seat
      for (const sx of [-11, 11]) {
        const fl = 18 + Math.sin(ej.t * 60) * 6;
        const fg = ctx.createLinearGradient(sx, 14, sx, 14 + fl);
        fg.addColorStop(0, '#fef08a');
        fg.addColorStop(0.5, '#f97316');
        fg.addColorStop(1, 'rgba(239,68,68,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(sx - 5, 13); ctx.lineTo(sx, 15 + fl); ctx.lineTo(sx + 5, 13);
        ctx.closePath(); ctx.fill();
      }
    }

    // Armored Ejection Seat Frame + Yellow Hazard Eject Handles
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.rect(-16, -18, 32, 34);
    ctx.fill();
    ctx.stroke();

    // Upgraded High-Detail Mech-Commander Exo-Suit Pilot (Pauldrons + Chest Arc Reactor + Angular HUD Visor Helmet!)
    const isLegend = g.ch && g.ch.grade === '레전드';
    const suitPri = isLegend ? '#0e7490' : (g.ch && g.ch.id === 'shark' ? '#1e3a8a' : '#3f6212');
    const suitTrim = isLegend ? '#fde047' : '#38bdf8';

    // Sculpted Shoulder Pauldrons
    for (const sx of [-1, 1]) {
      ctx.fillStyle = suitPri;
      ctx.strokeStyle = suitTrim;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(sx * 10, 1); ctx.lineTo(sx * 19, 3); ctx.lineTo(sx * 17, 12); ctx.lineTo(sx * 9, 10);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    // Armored Exo-Chest Plate + Glowing Arc Reactor Core + Tactical Harness
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-12, 2); ctx.lineTo(12, 2); ctx.lineTo(10, 18); ctx.lineTo(-10, 18);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-9, 2); ctx.lineTo(-4, 17);
    ctx.moveTo(9, 2); ctx.lineTo(4, 17);
    ctx.stroke();

    ctx.fillStyle = squashed ? '#fb7185' : '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(0, 6); ctx.lineTo(4, 10); ctx.lineTo(0, 14); ctx.lineTo(-4, 10);
    ctx.closePath(); ctx.fill();

    // Articulated Armored Gauntlets & Fingers splayed against camera glass!
    for (const sx of [-1, 1]) {
      const gx = sx * 21, gy = squashed ? -3 : 4;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = suitTrim;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(gx - 5, gy - 4.5, 10, 9, 3) : ctx.rect(gx - 5, gy - 4.5, 10, 9);
      ctx.fill(); ctx.stroke();
      for (let f = -1.5; f <= 1.5; f += 1) {
        ctx.beginPath();
        ctx.moveTo(gx + f * 2.2, gy - 4.5);
        ctx.lineTo(gx + f * 2.7, gy - 8.2);
        ctx.stroke();
      }
    }

    // Angular Faceted Aero-Mech Helmet + Comms Antenna + Panoramic HUD Reticle Visor
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-11, -13); ctx.lineTo(-14, -23);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(-14, -23, 1.8, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = isLegend ? '#f8fafc' : (g.ch && g.ch.id === 'shark' ? '#0f172a' : '#e2e8f0');
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -20); ctx.lineTo(13, -15); ctx.lineTo(14, -3); ctx.lineTo(8, 3);
    ctx.lineTo(-8, 3); ctx.lineTo(-14, -3); ctx.lineTo(-13, -15);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Helmet Top Crest
    ctx.fillStyle = suitTrim;
    ctx.fillRect(-2.5, -20, 5, 6);

    // Panoramic Glowing HUD Visor
    const vg = ctx.createLinearGradient(-11, -12, 11, -2);
    vg.addColorStop(0, squashed ? '#fb7185' : '#38bdf8');
    vg.addColorStop(1, squashed ? '#be123c' : '#0369a1');
    ctx.fillStyle = vg;
    ctx.beginPath();
    ctx.moveTo(-11, -11); ctx.lineTo(11, -11); ctx.lineTo(9, -3); ctx.lineTo(0, -1); ctx.lineTo(-9, -3);
    ctx.closePath(); ctx.fill();

    // HUD crosshair & glare inside visor
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(3.5, -6.5, 2.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.beginPath();
    ctx.ellipse(-4.5, -8.5, 4.2, 1.5, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Spiderweb Cracked Camera Glass + Impact Flash ON TOP of the squashed pilot!
    if (ej.hitGlass) {
      const postT = ej.t - ej.hitT;
      if (postT < 0.14) {
        ctx.fillStyle = `rgba(255,245,245,${(1 - postT / 0.14) * 0.68})`;
        ctx.fillRect(0, 0, W, H);
      }
      // Jagged radial glass fracture lines
      ctx.strokeStyle = 'rgba(241,245,249,0.88)';
      ctx.lineWidth = 2.2;
      for (const pts of ej.cracks) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
      // Concentric spiderweb fracture rings around impact center
      ctx.strokeStyle = 'rgba(186,230,253,0.62)';
      ctx.lineWidth = 1.4;
      for (const rad of [38, 82, 145, 225]) {
        ctx.beginPath();
        for (let i = 0; i <= ej.cracks.length; i++) {
          const pts = ej.cracks[i % ej.cracks.length];
          const idx = Math.min(pts.length - 1, Math.max(1, Math.round(rad / 55)));
          const px = ej.impX + (pts[idx].x - ej.impX) * (rad / Math.max(1, Math.hypot(pts[idx].x - ej.impX, pts[idx].y - ej.impY)));
          const py = ej.impY + (pts[idx].y - ej.impY) * (rad / Math.max(1, Math.hypot(pts[idx].x - ej.impX, pts[idx].y - ej.impY)));
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      // Emergency Eject HUD Warning Banner
      ctx.fillStyle = 'rgba(220,38,38,0.86)';
      ctx.fillRect(W / 2 - 155, 48, 310, 32);
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(W / 2 - 155, 48, 310, 32);
      ctx.fillStyle = '#fef9c3';
      ctx.font = '900 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ 기체 대파 — 파일럿 긴급 사출! ⚠', W / 2, 69);
    }
    ctx.restore();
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
      Math.hypot(g.x - radarCacheState.x, g.y - radarCacheState.y) >= 240;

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

      // Mobile Zero-Jank Fast Minimap Sampling: uses O(1) quantized height cache instead of 5-sample normal getTerrainInfo
      const step = 8;
      const fastH = TERRAIN.getTerrainHeight;
      for (let py = 0; py < mapH; py += step) {
        for (let px = 0; px < mw; px += step) {
          const wx = g.x + (px + step * 0.5 - mw / 2) / sx;
          const wy = g.y + (py + step * 0.5 - mapH / 2) / sy;
          const rv = TERRAIN.getNearestRiverInfo(wx, wy, seed);
          if (rv.onBridge) radarCacheCtx.fillStyle = 'rgba(245,158,11,0.82)';
          else if (rv.inRiver) radarCacheCtx.fillStyle = 'rgba(14,165,233,0.72)';
          else {
            const h = fastH ? fastH(wx, wy, seed) : 0;
            if (h <= -4.6) radarCacheCtx.fillStyle = 'rgba(14,165,233,0.62)';
            else if (h >= 62) radarCacheCtx.fillStyle = 'rgba(226,232,240,0.52)';
            else if (h >= 28) radarCacheCtx.fillStyle = 'rgba(163,230,53,0.30)';
            else if (h <= -1.2) radarCacheCtx.fillStyle = 'rgba(249,115,22,0.20)';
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
        } else if (p.type === 'armory') {
          ctx.fillStyle = visited ? '#64748b' : '#f59e0b';
          ctx.beginPath();
          ctx.moveTo(rx, ry - 4.2); ctx.lineTo(rx + 4.2, ry); ctx.lineTo(rx, ry + 4.2); ctx.lineTo(rx - 4.2, ry);
          ctx.closePath(); ctx.fill();
        } else if (p.type === 'shrine') {
          ctx.strokeStyle = visited ? '#64748b' : '#c084fc';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(rx, ry, 4.0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = visited ? '#64748b' : '#fde047';
          ctx.fillRect(rx - 1.5, ry - 1.5, 3, 3);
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
    const tInfo = TERRAIN.getTerrainInfo(G.x, G.y, G.terrain.seed, G.stageIdx);
    const td = getTimeDifficulty(G.elapsed);
    if ($('hStage')) $('hStage').textContent = G.raidMode
      ? '강습 레이드'
      : `STAGE ${G.stageIdx + 1} · ${G.diff.label}`;
    if ($('hWave')) $('hWave').textContent = G.raidMode
      ? `PHASE ${G.raidPhase || 1}`
      : (G.endless ? `WAVE ${G.wave} · 무한` : `WAVE ${G.wave}/10`);
    if ($('hHp')) $('hHp').textContent = `체력 ${Math.max(0, Math.ceil(G.hp))}/${G.maxHp}${G.shieldHp > 0 ? `+${Math.ceil(G.shieldHp)}` : ''}`;
    if ($('hAtk')) $('hAtk').textContent = `공격력 ${(G.build ? G.build.atk : 0).toLocaleString()}`;
    const liveCp = Math.round((G.maxHp || 100) * 0.45 + ((G.build && G.build.atk) || 25) * 9.5 + (G.level || 1) * 45 + Object.keys(G.evos || {}).length * 320);
    if ($('hCp')) $('hCp').textContent = `전투력 ${liveCp.toLocaleString()}`;
    const isMaxLv = G.level >= MAX_INGAME_LEVEL;
    if ($('hLv')) $('hLv').textContent = isMaxLv ? `LV.${G.level} MAX` : `LV.${G.level}`;
    if ($('hSlots')) $('hSlots').textContent = `공격 ${getUsedAtkSlots(G)}/${getMaxAtkSlots(G)} · 지원 ${Object.keys(G.supTraits).length}/${MAX_SUP_SLOTS}`;
    if ($('hTerrain')) $('hTerrain').textContent = `[${TERRAIN.getSectorLabel ? TERRAIN.getSectorLabel(G.x, G.y, G.terrain.seed) : '중앙 기점'}] ${tInfo.label}`;
    const raidRem = Math.max(0, Math.ceil((G.raidTimeLimit || 180) - G.elapsed));
    if ($('hElapsed')) $('hElapsed').textContent = G.raidMode ? `남은 ${fmtTime(raidRem)}` : (G.endless ? `♾${fmtTime(G.elapsed)}` : fmtTime(G.elapsed));
    const waveLeft = G.raidMode ? raidRem : Math.max(0, WAVE_DUR - Math.floor(G.elapsed % WAVE_DUR));
    if ($('hTime')) $('hTime').textContent = `${waveLeft}s`;
    if ($('hCamView')) {
      const cCtrl = window.__SGR_CAMERA_CTRL;
      const yawDeg = cCtrl ? Math.round((((cCtrl.yaw || 0) * 180 / Math.PI) % 360 + 360) % 360) : 0;
      const pitchDeg = cCtrl ? Math.round((cCtrl.pitch || 0.73) * 180 / Math.PI) : 42;
      $('hCamView').textContent = `${yawDeg}°/${pitchDeg}°`;
    }
    if ($('hScrap')) $('hScrap').textContent = `${G.scrap}`;
    const trCnt = Object.keys(G.transcends || {}).filter(k => G.transcends[k]).length;
    if ($('hSyn')) $('hSyn').textContent = trCnt > 0 ? `EVO ${Object.keys(G.evos).length} · 초월 ${trCnt}` : `EVO ${Object.keys(G.evos).length}`;
    const xpPct = isMaxLv ? 100 : Math.min(100, (G.xp / Math.max(1, G.xpNeed)) * 100);
    const xpRem = Math.max(0, G.xpNeed - G.xp);
    if ($('xpfill')) $('xpfill').style.width = `${xpPct}%`;
    if ($('xpLvBadge')) $('xpLvBadge').textContent = isMaxLv ? `LV.${MAX_INGAME_LEVEL} MAX` : `LV.${G.level}`;
    if ($('xpReadout')) $('xpReadout').textContent = G.raidMode
      ? `강습 레이드 자율 편성 전투 중 · 누적 피해 ${(G.raidTotalDamage || 0).toLocaleString()} (남은 시간 ${raidRem}초)`
      : (isMaxLv
        ? `최대 전투 레벨 달성 (LV.${MAX_INGAME_LEVEL}) — 코어 수집 시 체력 수리 & 고철 획득`
        : `다음 특성 선택까지 XP ${G.xp} / ${G.xpNeed} (${Math.floor(xpPct)}%) · 남은 ${xpRem}`);
    if ($('xpNextBadge')) $('xpNextBadge').textContent = isMaxLv ? 'MAX LEVEL' : (xpPct >= 80 ? `곧 LV.${G.level + 1} 특성 선택` : `LV.${G.level + 1} 특성 +1`);
    if ($('xpbar')) $('xpbar').classList.toggle('near-lv', !isMaxLv && xpPct >= 80);
    if ($('tlfill')) $('tlfill').style.width = `${Math.min(100, (G.elapsed / (G.raidMode ? (G.raidTimeLimit || 180) : TOTAL_RUN_SEC)) * 100)}%`;

    const boss = G.enemies.find(e => e.boss);
    const bb = $('bossBar');
    if (bb) {
      if (boss) {
        bb.style.display = 'block';
        const bossCp = Math.round(boss.maxHp * 0.42 + (boss.dmg || 40) * 85);
        const enragedTag = boss.hp <= boss.maxHp * 0.5 ? ' [🔥폭주]' : '';
        if ($('bossName')) $('bossName').textContent = `${boss.bossName || 'BOSS'}${enragedTag}`;
        if ($('bossStatus')) $('bossStatus').textContent = `전투력 ${bossCp.toLocaleString()} · HP ${Math.max(0, Math.ceil(boss.hp)).toLocaleString()} / ${boss.maxHp.toLocaleString()}`;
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
        <button class="td-btn on" id="tdAllAtk">⚔ 공격 Lv.5</button>
        <button class="td-btn" id="tdReset">♻ 빌드 초기화</button>
        <button class="td-btn ${G.godMode ? 'gold' : ''}" id="tdGod">🛡 무적 ${G.godMode ? 'ON' : 'OFF'}</button>
        <button class="td-btn ${G.ch.id !== 'vanguard' ? 'on' : ''}" id="tdSwitchSkin">🔄 기체(${CHASSIS.findIndex(c => c.id === G.ch.id) + 1}/${CHASSIS.length}): ${G.ch.name}</button>
        <button class="td-btn" id="tdLvUp">⬆ 레벨업</button>
        <button class="td-btn" id="tdClearEnemies">🧹 적 제거</button>
        <button class="td-btn evo" id="tdEjectTest">💥 긴급탈출 연출</button>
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
      <h4>🌟 초월 이중 EVO 융합 무기 7종</h4>
      ${TRANSCEND_FUSIONS.map(tf => {
        const on = !!(G.transcends && G.transcends[tf.id]);
        return `<div class="td-trait">
          <span class="td-trait-name" style="color:${on ? '#fde047' : '#cbd5e1'}">${on ? '🌟 ' : ''}${tf.name}</span>
          <div class="td-ctrl">
            <button class="td-btn ${on ? 'gold' : ''}" data-td-trans="${tf.id}">${on ? '활성 (해제)' : '초월 융합'}</button>
          </div>
        </div>`;
      }).join('')}
      <h4>⚔ 공격 무기 ${ATTACK_TRAITS.length}종 & 각성(EVO) 외형 전환</h4>
      ${atkRows}
      <h4>🛡 지원 특성 ${SUPPORT_TRAITS.length}종 실시간 전환</h4>
      ${supRows}
    `;

    const refresh = () => { recalcStats(G, true); updateHud(); renderTestDrawer(); };
    if ($('tdCloseBtn')) $('tdCloseBtn').addEventListener('click', () => toggleTestDrawer(false));
    if ($('tdSwitchSkin')) $('tdSwitchSkin').addEventListener('click', () => {
      const curIdx = CHASSIS.findIndex(c => c.id === G.ch.id);
      G.ch = CHASSIS[(curIdx + 1) % CHASSIS.length] || CHASSIS[0];
      showToast(`🔄 기체 전환 → [${(G.ch.tierName || '일반')}] ${G.ch.name}`, 2000);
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
      showToast('⚔ 공격 무기 전체 Lv.5 (미각성) 외형 활성화!', 1800);
      refresh();
    });
    if ($('tdReset')) $('tdReset').addEventListener('click', () => {
      G.atkTraits = { [G.ch.startAtk]: 1 };
      G.supTraits = {};
      G.evos = {};
      G.transcends = {};
      G.promptedTranscends = {};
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
      if (G.level >= MAX_INGAME_LEVEL) {
        showToast(`👑 인게임 최대 레벨(LV.${MAX_INGAME_LEVEL})에 도달했습니다!`, 1600);
        return;
      }
      G.xp = G.xpNeed;
      showToast('⬆ 레벨업 선택창 호출!', 1200);
    });
    if ($('tdClearEnemies')) $('tdClearEnemies').addEventListener('click', () => {
      G.enemies = []; G.eBullets = []; G.enemyZones = [];
      showToast('🧹 필드의 적·탄막·장판 전체 제거', 1500);
      updateHud();
    });
    if ($('tdEjectTest')) $('tdEjectTest').addEventListener('click', () => {
      startEjectionSequence(G, true);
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
      enforceValidEvos(G);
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
      enforceValidEvos(G);
      refresh();
    }));
    drawer.querySelectorAll('[data-td-trans]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.tdTrans;
      const tf = TRANSCEND_BY_ID[id];
      if (!tf) return;
      if (!G.transcends) G.transcends = {};
      if (G.transcends[id]) {
        delete G.transcends[id];
      } else {
        applyTranscendFusion(G, tf);
      }
      refresh();
    }));
    drawer.querySelectorAll('[data-td-sup-inc]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.tdSupInc;
      G.supTraits[id] = Math.min(5, (G.supTraits[id] || 0) + 1);
      enforceValidEvos(G);
      refresh();
    }));
  }

  const SPEED_STEPS = [1.0, 1.5, 2.0];
  function purchaseSpeedBoostFlow(onAfterGrant) {
    if (SAVE.speedBoostOwned) {
      if (typeof onAfterGrant === 'function') onAfterGrant();
      return;
    }
    const wasInBattle = !!(G && !G.over && !paused);
    if (wasInBattle) paused = true;
    const resumeIfNeeded = () => {
      if (wasInBattle && G && !G.over && overlay.classList.contains('hidden')) {
        paused = false;
      }
    };
    const grantSpeedBoost = (rec) => {
      if (!SAVE.speedBoostOwned) {
        SAVE.speedBoostOwned = true;
        if (!SAVE.firstBuys || typeof SAVE.firstBuys !== 'object') SAVE.firstBuys = {};
        SAVE.firstBuys.perm_speed_boost = true;
        SAVE.crystals = (SAVE.crystals || 0) + 3000;
        if (testModeActive) SAVE.normalCrystals = (SAVE.normalCrystals || 0) + 3000;
      }
      gameSpeed = 1.5;
      if (typeof window.__SGR_SYNC_SPEED_BTN === 'function') {
        window.__SGR_SYNC_SPEED_BTN(true, gameSpeed);
      }
      persistSave();
      playSfx('evo');
      showToast(`전술 가속 모듈 영구 해금 완료! (1.5x 배속 적용 + 3,000 크리스탈 · ${rec && rec.txId ? rec.txId : '검증됨'})`, 3000);
      resumeIfNeeded();
      if (typeof onAfterGrant === 'function') onAfterGrant();
    };
    if (window.SGR_COMPLIANCE_IAP && typeof window.SGR_COMPLIANCE_IAP.openPurchaseSheet === 'function') {
      window.SGR_COMPLIANCE_IAP.openPurchaseSheet({
        productId: 'perm_speed_boost',
        badge: '영구 전술 특전',
        title: '전술 가속 모듈 (영구 배속권)',
        priceWon: 3300,
        rewardSummary: '인게임 전투 1.5x · 2.0x 배속 조정 기능 영구 해금 + 보너스 3,000 크리스탈 즉시 지급',
        nonConsumable: true
      }, {
        onVerified: grantSpeedBoost,
        onCancel: resumeIfNeeded
      });
    } else {
      grantSpeedBoost(null);
    }
  }

  function toggleSpeed() {
    const canUseSpeed = !!(SAVE.speedBoostOwned || (!IS_MOBILE_ENV && testModeActive));
    if (!canUseSpeed) {
      gameSpeed = 1.0;
      if (typeof window.__SGR_SYNC_SPEED_BTN === 'function') window.__SGR_SYNC_SPEED_BTN(false, 1.0);
      purchaseSpeedBoostFlow();
      return;
    }
    const idx = SPEED_STEPS.findIndex(v => Math.abs(v - gameSpeed) < 0.05);
    gameSpeed = SPEED_STEPS[(idx + 1) % SPEED_STEPS.length];
    if (typeof window.__SGR_SYNC_SPEED_BTN === 'function') {
      window.__SGR_SYNC_SPEED_BTN(true, gameSpeed);
    }
    showToast(`전투 배속 ${gameSpeed.toFixed(1)}x`, 1100);
  }
  window.__SGR_ON_SPEED_BTN = toggleSpeed;

  function toggleRadarZoom() {
    if (!G || G.over) return;
    G.radarWide = !G.radarWide;
    radarCacheState.valid = false;
    showToast(G.radarWide ? '🗺 미니맵 2x 광역 레이더 전환' : '🗺 미니맵 1x 근접 레이더 전환', 1400);
  }

  window.addEventListener('keydown', e => {
    if (!keys[e.code]) keySeq[e.code] = ++keyTick;
    keys[e.code] = true;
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
  const toCanvasLogicalXY = (clientX, clientY) => {
    const vp = window.__SGR_VIEWPORT;
    if (vp && vp.rotated && window.__SGR_TO_LANDSCAPE_XY) {
      const pt = window.__SGR_TO_LANDSCAPE_XY(clientX, clientY);
      return { x: pt.x * (W / Math.max(1, vp.w)), y: pt.y * (H / Math.max(1, vp.h)) };
    }
    const r = canvas.getBoundingClientRect();
    return { x: (clientX - r.left) * (W / Math.max(1, r.width)), y: (clientY - r.top) * (H / Math.max(1, r.height)) };
  };
  canvas.addEventListener('mousemove', e => {
    const pt = toCanvasLogicalXY(e.clientX, e.clientY);
    mouseX = pt.x;
    mouseY = pt.y;
  });
  canvas.addEventListener('click', e => {
    if (!G || paused || G.over) return;
    const pt = toCanvasLogicalXY(e.clientX, e.clientY);
    if (pt.x >= RADAR_RECT.x && pt.x <= RADAR_RECT.x + RADAR_RECT.w && pt.y >= RADAR_RECT.y && pt.y <= RADAR_RECT.y + RADAR_RECT.h) {
      toggleRadarZoom();
    }
  });
  applyDynamicWidescreen(window.innerWidth, window.innerHeight);

  if ($('testBtn')) $('testBtn').addEventListener('click', () => toggleTestDrawer());
  if ($('spdBtn')) $('spdBtn').addEventListener('click', toggleSpeed);
  if ($('bagHudBtn')) $('bagHudBtn').addEventListener('click', openBuildBag);
  if ($('bgmBtn')) $('bgmBtn').addEventListener('click', () => {
    if (!window.SGR_BGM) return;
    const on = window.SGR_BGM.toggleBgm();
    $('bgmBtn').textContent = on ? '🎵' : '🔕';
    showToast(on ? '🎵 스테이지 BGM 켜짐' : '🔕 스테이지 BGM 음소거', 1500);
  });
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
  // 13. Live Cloud Server Bootstrap (Firebase RTDB / Live SQLite API) & First-Play Cartoon
  // ===========================================================================
  function applyServerConfig(cfg) {
    if (!cfg || typeof cfg !== 'object') return;
    if (typeof cfg.maxIngameLevel === 'number' && cfg.maxIngameLevel >= 10 && cfg.maxIngameLevel <= 99) {
      MAX_INGAME_LEVEL = cfg.maxIngameLevel;
    }
    if (cfg.xpCurve && typeof cfg.xpCurve === 'object') {
      if (typeof cfg.xpCurve.base === 'number') XP_CURVE_CFG.base = cfg.xpCurve.base;
      if (typeof cfg.xpCurve.linear === 'number') XP_CURVE_CFG.linear = cfg.xpCurve.linear;
      if (typeof cfg.xpCurve.powExp === 'number') XP_CURVE_CFG.powExp = cfg.xpCurve.powExp;
      if (typeof cfg.xpCurve.powMult === 'number') XP_CURVE_CFG.powMult = cfg.xpCurve.powMult;
    }
    if (Array.isArray(cfg.firstBuyPacks) && cfg.firstBuyPacks.length > 0) {
      FIRST_BUY_PACKS.splice(0, FIRST_BUY_PACKS.length, ...cfg.firstBuyPacks);
    }
    if (Array.isArray(cfg.regularCrystalPacks) && cfg.regularCrystalPacks.length > 0) {
      REGULAR_CRYSTAL_PACKS.splice(0, REGULAR_CRYSTAL_PACKS.length, ...cfg.regularCrystalPacks);
    }
  }

  async function runRestorePurchases() {
    if (!window.SGR_COMPLIANCE_IAP || typeof window.SGR_COMPLIANCE_IAP.restorePurchasesFlow !== 'function') {
      showToast('결제 복원 모듈을 불러올 수 없습니다.', 2200);
      return;
    }
    showToast('스토어 및 서버 구매 내역을 조회하고 있습니다...', 1800);
    try {
      const ids = await window.SGR_COMPLIANCE_IAP.restorePurchasesFlow();
      let restoredCount = 0;
      if (!SAVE.firstBuys || typeof SAVE.firstBuys !== 'object') SAVE.firstBuys = {};
      for (const pid of ids) {
        if (pid === 'battlepass_s1' && !SAVE.battlePassPaid) {
          SAVE.battlePassPaid = true;
          restoredCount++;
        }
        if ((pid === 'perm_speed_boost' || pid === 'com.steelgear.rogue.perm_speed_boost') && !SAVE.speedBoostOwned) {
          SAVE.speedBoostOwned = true;
          if ( typeof window.__SGR_SYNC_SPEED_BTN === 'function') window.__SGR_SYNC_SPEED_BTN(true, gameSpeed);
          restoredCount++;
        }
        const fbPack = FIRST_BUY_PACKS.find(p => p.id === pid);
        if (fbPack && !SAVE.firstBuys[fbPack.id]) {
          SAVE.firstBuys[fbPack.id] = true;
          if (fbPack.booster) SAVE.firstBuys.boosterPass = true;
          restoredCount++;
        }
      }
      if (restoredCount > 0) {
        persistSave();
        playSfx('evo');
        renderHangar();
        showToast(`구매 내역 ${restoredCount}건이 성공적으로 복원되었습니다.`, 2800);
      } else {
        showToast(ids.length > 0 ? '이미 모든 비소모성 구매 내역이 적용되어 있습니다.' : '복원할 이전 구매 내역이 없습니다.', 2500);
      }
    } catch (err) {
      showToast((err && err.message) || '구매 복원 중 오류가 발생했습니다.', 2600);
    }
  }

  function launchPrologueAfterConsent() {
    if (G) return;
    if (isCurrentAccountBanned()) return;
    if (SAVE.introCartoonSeen) return;
    if (!window.SGR_STORY_CARTOON || typeof window.SGR_STORY_CARTOON.showPrologueCartoon !== 'function') return;
    if (window.__SGR_PROLOGUE_OPENED) return;
    window.__SGR_PROLOGUE_OPENED = true;
    window.SGR_STORY_CARTOON.showPrologueCartoon(() => {
      SAVE.introCartoonSeen = true;
      persistSave();
    });
  }

  function maybeLaunchFirstPlayPrologueCartoon() {
    if (G) return;
    if (isCurrentAccountBanned()) return;
    if (window.SGR_COMPLIANCE_IAP && typeof window.SGR_COMPLIANCE_IAP.ensureConsentGate === 'function') {
      window.SGR_COMPLIANCE_IAP.ensureConsentGate(SAVE, () => {
        persistSave();
        launchPrologueAfterConsent();
      });
      return;
    }
    launchPrologueAfterConsent();
  }

  async function hydrateFromCloudServer(forcePull = false) {
    if (!window.SGR_CLOUD || typeof window.SGR_CLOUD.bootstrap !== 'function') {
      maybeLaunchFirstPlayPrologueCartoon();
      return;
    }
    try {
      const boot = await window.SGR_CLOUD.bootstrap();
      if (boot && boot.config) {
        applyServerConfig(boot.config);
      }
      if (boot && boot.save && typeof boot.save === 'object') {
        const remoteTs = Number(boot.saveUpdatedAt || boot.save._updatedAt || 0);
        const localTs = Number(SAVE._updatedAt || 0);
        if (forcePull || remoteTs > localTs) {
          Object.assign(SAVE, boot.save);
          try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (_) {}
        }
      } else if (boot && window.SGR_CLOUD.state && window.SGR_CLOUD.state.online) {
        // First connection for this account: register initial save & ranking snapshot on the server
        window.SGR_CLOUD.pushSaveNow(SAVE, buildCloudRankingMeta()).catch(() => {});
      }
      if (boot && Array.isArray(boot.serverMail) && boot.serverMail.length > 0) {
        if (!Array.isArray(SAVE.mailbox)) SAVE.mailbox = [];
        const existingIds = new Set(SAVE.mailbox.map(m => m.id));
        let added = 0;
        for (const sm of boot.serverMail) {
          if (sm && sm.id && !existingIds.has(sm.id)) {
            SAVE.mailbox.unshift(sm);
            existingIds.add(sm.id);
            added++;
          }
        }
        if (added > 0) {
          try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (_) {}
        }
      }
      if (isCurrentAccountBanned()) {
        renderBannedAccountScreen();
        return;
      }
      if (!G) renderHangar();
    } catch (err) {
      console.warn('[SGR Cloud Hydrate]', err);
    } finally {
      maybeLaunchFirstPlayPrologueCartoon();
    }
  }

  // ===========================================================================
  // 14. Crash-Proof Main Animation Loop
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
      if (G && G.ejectAnim && G.ejectAnim.active) {
        updateEjectionSequence(G, rawDt);
      } else {
        const maxSub = IS_MOBILE_ENV ? (gameSpeed > 1.2 ? 2 : 1) : 4;
        const subSteps = Math.min(maxSub, Math.max(1, Math.ceil(dt / 0.036)));
        const stepDt = dt / subSteps;
        for (let si = 0; si < subSteps; si++) update(stepDt);
      }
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
  hydrateFromCloudServer(false);
  requestAnimationFrame(loop);
})();
