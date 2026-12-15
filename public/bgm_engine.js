(() => {
  // ===========================================================================
  // Steel Gear Rogue v3.2 — 20-Stage Procedural WebAudio BGM & Boss Stinger Engine
  // (Boosted Loudness + Soft Dynamics Compressor so BGM cuts cleanly through SFX)
  // ===========================================================================
  let ctx = null;
  let masterGain = null;
  let masterComp = null;
  const BGM_MASTER_VOL = 0.56; // Boosted from 0.22 -> 0.56 (+8.1 dB) with compressor protection
  let bgmEnabled = true;
  let currentStageIdx = -1; // -1 = hangar, 0..19 = Stage 1..20
  let isPlaying = false;
  let bossIntensify = false;
  let stepIdx = 0;
  let timerId = null;
  let duckUntil = 0;

  const SCALES = {
    minor:     [0, 2, 3, 5, 7, 8, 10, 12],
    phrygian:  [0, 1, 4, 5, 7, 8, 10, 12],
    dorian:    [0, 2, 3, 5, 7, 9, 10, 12],
    harmonic:  [0, 2, 3, 5, 7, 8, 11, 12],
    locrian:   [0, 1, 3, 5, 6, 8, 10, 12],
    lydian:    [0, 2, 4, 6, 7, 9, 11, 12]
  };

  const STAGE_THEMES = [
    { name: 'S1 전술 평원 행진곡',     bpm: 120, root: 50, scale: 'minor',    lead: 'sawtooth', bass: 'triangle', drum: 'march',  mel: [0,2,4,2, 5,4,2,0, 4,5,7,5, 4,2,1,2] },
    { name: 'S2 사막 열풍 추격전',     bpm: 126, root: 52, scale: 'phrygian', lead: 'sawtooth', bass: 'sawtooth', drum: 'drive',  mel: [0,1,2,4, 2,1,0,-1, 0,2,5,4, 2,1,2,0] },
    { name: 'S3 고대 밀림 매복선',     bpm: 116, root: 48, scale: 'dorian',   lead: 'triangle', bass: 'triangle', drum: 'tribal', mel: [0,4,3,0, 2,5,4,2, 7,5,4,2, 3,2,0,-1] },
    { name: 'S4 용암 제련소 중장갑',   bpm: 132, root: 45, scale: 'phrygian', lead: 'sawtooth', bass: 'sawtooth', drum: 'heavy',  mel: [0,0,1,0, 4,3,1,0, 5,4,1,0, 3,1,0,-1] },
    { name: 'S5 협곡 요새 돌파',       bpm: 128, root: 53, scale: 'minor',    lead: 'square',   bass: 'sawtooth', drum: 'march',  mel: [0,4,7,4, 5,3,2,0, 2,5,6,4, 3,2,1,0] },
    { name: 'S6 황폐화 사막 폭풍',     bpm: 134, root: 47, scale: 'harmonic', lead: 'sawtooth', bass: 'sawtooth', drum: 'drive',  mel: [0,2,3,6, 5,3,2,0, 7,6,5,3, 4,2,1,0] },
    { name: 'S7 극지 빙하 동토',       bpm: 112, root: 55, scale: 'dorian',   lead: 'sine',     bass: 'triangle', drum: 'pulse',  mel: [7,4,2,0, 5,3,2,-1, 7,6,4,2, 3,4,2,0] },
    { name: 'S8 네온 메트로폴리스',    bpm: 136, root: 49, scale: 'minor',    lead: 'square',   bass: 'sawtooth', drum: 'cyber',  mel: [0,3,4,7, 4,3,0,2, 5,4,3,7, 6,4,3,2] },
    { name: 'S9 궤도 엘리베이터',      bpm: 140, root: 52, scale: 'dorian',   lead: 'sawtooth', bass: 'square',   drum: 'cyber',  mel: [0,2,4,7, 6,4,2,4, 7,5,4,2, 4,5,7,4] },
    { name: 'S10 차원 균열 방어선',    bpm: 144, root: 46, scale: 'harmonic', lead: 'sawtooth', bass: 'sawtooth', drum: 'heavy',  mel: [0,6,5,4, 3,2,1,0, 7,6,4,3, 6,5,4,0] },
    { name: 'S11 달 크레이터 교두보',  bpm: 122, root: 54, scale: 'lydian',   lead: 'triangle', bass: 'sawtooth', drum: 'pulse',  mel: [0,3,4,6, 4,2,0,-1, 4,6,7,4, 3,2,1,0] },
    { name: 'S12 화성 생체 군락지',    bpm: 135, root: 48, scale: 'phrygian', lead: 'sawtooth', bass: 'sawtooth', drum: 'tribal', mel: [0,1,4,1, 5,4,1,0, 6,5,4,1, 2,1,0,-1] },
    { name: 'S13 유로파 심해 빙각',    bpm: 118, root: 51, scale: 'dorian',   lead: 'triangle', bass: 'triangle', drum: 'pulse',  mel: [4,7,5,4, 2,0,2,4, 6,5,3,2, 4,2,0,-1] },
    { name: 'S14 타이탄 메탄 늪지',    bpm: 128, root: 45, scale: 'locrian',  lead: 'square',   bass: 'sawtooth', drum: 'heavy',  mel: [0,1,3,4, 3,1,0,-1, 5,4,3,1, 3,1,0,-1] },
    { name: 'S15 이오 초화산 지옥',    bpm: 146, root: 47, scale: 'phrygian', lead: 'sawtooth', bass: 'sawtooth', drum: 'drive',  mel: [0,4,1,5, 4,1,2,0, 7,5,4,1, 4,2,1,0] },
    { name: 'S16 명왕성 절대영도',     bpm: 124, root: 53, scale: 'harmonic', lead: 'triangle', bass: 'square',   drum: 'cyber',  mel: [7,6,4,2, 3,2,0,-1, 6,4,3,0, 2,3,4,6] },
    { name: 'S17 제노 하이브 중추',    bpm: 148, root: 46, scale: 'locrian',  lead: 'sawtooth', bass: 'sawtooth', drum: 'tribal', mel: [0,3,4,0, 1,4,5,1, 6,4,3,1, 4,3,1,0] },
    { name: 'S18 아콘 성운 부유성',    bpm: 138, root: 52, scale: 'lydian',   lead: 'square',   bass: 'sawtooth', drum: 'cyber',  mel: [0,2,3,4, 7,6,4,3, 5,4,2,3, 4,6,7,4] },
    { name: 'S19 사건의 지평선',       bpm: 152, root: 44, scale: 'harmonic', lead: 'sawtooth', bass: 'sawtooth', drum: 'heavy',  mel: [0,2,3,6, 7,6,3,2, 5,6,7,4, 6,5,3,0] },
    { name: 'S20 외계 모성 최후결전',  bpm: 158, root: 50, scale: 'harmonic', lead: 'sawtooth', bass: 'sawtooth', drum: 'apex',   mel: [0,4,7,6, 7,5,4,2, 3,6,7,5, 6,7,4,0] }
  ];

  const HANGAR_THEME = {
    name: '지휘 사령부 격납고', bpm: 96, root: 48, scale: 'dorian', lead: 'triangle', bass: 'sine', drum: 'pulse',
    mel: [0,-1,2,-1, 4,-1,2,-1, 5,-1,4,-1, 2,-1,0,-1]
  };

  function midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = bgmEnabled ? BGM_MASTER_VOL : 0.0;
      if (ctx.createDynamicsCompressor) {
        masterComp = ctx.createDynamicsCompressor();
        masterComp.threshold.value = -13;
        masterComp.knee.value = 16;
        masterComp.ratio.value = 4;
        masterComp.attack.value = 0.004;
        masterComp.release.value = 0.18;
        masterGain.connect(masterComp);
        masterComp.connect(ctx.destination);
      } else {
        masterGain.connect(ctx.destination);
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return true;
  }

  function playSynthNote(freq, dur, wave, vol, cutoff = 1800, detune = 0) {
    if (!ctx || !bgmEnabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    if (detune) osc.detune.setValueAtTime(detune, now);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(cutoff, now);
    flt.frequency.exponentialRampToValueAtTime(Math.max(200, cutoff * 0.45), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(flt);
    flt.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  let _snareBuf = null;
  let _hatBuf = null;
  function getDrumBuffer(kind) {
    if (kind === 'snare' && _snareBuf) return _snareBuf;
    if (kind === 'hat' && _hatBuf) return _hatBuf;
    const dur = kind === 'snare' ? 0.11 : 0.04;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 1.8);
    if (kind === 'snare') _snareBuf = buf; else _hatBuf = buf;
    return buf;
  }

  function playDrumHit(kind, vol = 0.25) {
    if (!ctx || !bgmEnabled) return;
    const now = ctx.currentTime;
    if (kind === 'kick') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(138, now);
      osc.frequency.exponentialRampToValueAtTime(35, now + 0.14);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (kind === 'snare' || kind === 'hat') {
      const dur = kind === 'snare' ? 0.11 : 0.04;
      const src = ctx.createBufferSource();
      src.buffer = getDrumBuffer(kind);
      const flt = ctx.createBiquadFilter();
      flt.type = kind === 'snare' ? 'bandpass' : 'highpass';
      flt.frequency.value = kind === 'snare' ? 1400 : 5200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol * (kind === 'snare' ? 0.75 : 0.38), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(masterGain);
      src.start(now);
    }
  }

  function stepSequencer() {
    if (!isPlaying) return;
    const theme = (currentStageIdx >= 0 && STAGE_THEMES[currentStageIdx]) ? STAGE_THEMES[currentStageIdx] : HANGAR_THEME;
    const effBpm = bossIntensify && currentStageIdx >= 0 ? Math.min(172, Math.round(theme.bpm * 1.10)) : theme.bpm;
    const stepSec = (60 / effBpm) / 4; // 16th note

    if (ctx && bgmEnabled && ctx.currentTime >= duckUntil) {
      const sc = SCALES[theme.scale] || SCALES.minor;
      const s = stepIdx % 16;
      const bar = Math.floor(stepIdx / 16) % 4;
      const chordShift = bar === 2 ? sc[5] : (bar === 3 ? sc[4] : 0);

      // Bassline
      if (s % 2 === 0 || (theme.drum === 'drive' || theme.drum === 'apex')) {
        const bNote = theme.root - 12 + chordShift + ((s === 6 || s === 14) ? sc[4] : 0);
        playSynthNote(midiToFreq(bNote), stepSec * 1.65, theme.bass, currentStageIdx < 0 ? 0.25 : 0.34, 780);
      }

      // Lead Motif & Arpeggio
      const deg = theme.mel[s];
      if (deg >= 0 && (s % 2 === 0 || currentStageIdx >= 0)) {
        const lNote = theme.root + 12 + sc[deg % sc.length] + (deg >= sc.length ? 12 : 0);
        playSynthNote(midiToFreq(lNote), stepSec * 1.85, theme.lead, currentStageIdx < 0 ? 0.18 : (bossIntensify ? 0.29 : 0.23), bossIntensify ? 2900 : 2250, 4);
      }
      // Harmonic Arp accent on off-beats
      if (currentStageIdx >= 0 && s % 4 === 2) {
        const arpNote = theme.root + 12 + sc[(bar + s) % 5];
        playSynthNote(midiToFreq(arpNote), stepSec * 0.95, 'triangle', 0.15, 2500);
      }

      // Drums
      if (theme.drum === 'pulse') {
        if (s === 0 || s === 8) playDrumHit('kick', 0.32);
        if (s % 4 === 2) playDrumHit('hat', 0.20);
      } else {
        if (s === 0 || s === 8 || (bossIntensify && (s === 6 || s === 14))) playDrumHit('kick', 0.44);
        if (s === 4 || s === 12) playDrumHit('snare', 0.34);
        if (s % 2 === 1) playDrumHit('hat', 0.22);
      }
    }

    stepIdx++;
    timerId = setTimeout(stepSequencer, stepSec * 1000);
  }

  function startStageBgm(stageIdx = -1, hasBoss = false) {
    ensureCtx();
    currentStageIdx = stageIdx;
    bossIntensify = !!hasBoss;
    stepIdx = 0;
    if (!isPlaying) {
      isPlaying = true;
      if (timerId) clearTimeout(timerId);
      stepSequencer();
    }
  }

  function setBossActive(active) {
    bossIntensify = !!active;
  }

  function playBossStinger(tier = 'mid') {
    if (!ensureCtx() || !bgmEnabled) return;
    const now = ctx.currentTime;
    duckUntil = now + 2.15;
    const isFinal = tier === 'final';
    const isElite = tier === 'elite';

    for (let k = 0; k < (isFinal ? 3 : 2); k++) {
      const t0 = now + k * 0.42;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(isFinal ? 390 : 440, t0);
      osc.frequency.exponentialRampToValueAtTime(isFinal ? 880 : 780, t0 + 0.32);
      osc.frequency.exponentialRampToValueAtTime(340, t0 + 0.40);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.32, t0 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.40);
      osc.connect(g);
      g.connect(masterComp || ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.42);
    }

    const hitT = now + 0.86;
    const chord = isFinal ? [36, 43, 48, 51, 54] : (isElite ? [38, 45, 50, 53] : [38, 45, 49]);
    for (const m of chord) {
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToFreq(m), hitT);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(2200, hitT);
      flt.frequency.exponentialRampToValueAtTime(380, hitT + 1.25);
      g.gain.setValueAtTime(0.001, hitT);
      g.gain.linearRampToValueAtTime(0.22, hitT + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0008, hitT + 1.28);
      osc.connect(flt);
      flt.connect(g);
      g.connect(masterComp || ctx.destination);
      osc.start(hitT);
      osc.stop(hitT + 1.32);
    }

    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, hitT);
    sub.frequency.exponentialRampToValueAtTime(28, hitT + 0.55);
    sg.gain.setValueAtTime(0.55, hitT);
    sg.gain.exponentialRampToValueAtTime(0.001, hitT + 0.58);
    sub.connect(sg);
    sg.connect(masterComp || ctx.destination);
    sub.start(hitT);
    sub.stop(hitT + 0.6);
  }

  let bgmVolumeRatio = 0.85;

  function syncMasterGain() {
    if (masterGain && ctx) {
      const target = bgmEnabled ? (BGM_MASTER_VOL * Math.max(0, Math.min(1.25, bgmVolumeRatio))) : 0.0;
      masterGain.gain.setValueAtTime(target, ctx.currentTime);
    }
  }

  function setVolume(vol01) {
    bgmVolumeRatio = Math.max(0, Math.min(1, Number(vol01)));
    bgmEnabled = bgmVolumeRatio > 0.005;
    ensureCtx();
    syncMasterGain();
    return bgmVolumeRatio;
  }

  function toggleBgm(force) {
    bgmEnabled = typeof force === 'boolean' ? force : !bgmEnabled;
    if (bgmEnabled && bgmVolumeRatio <= 0.01) bgmVolumeRatio = 0.85;
    ensureCtx();
    syncMasterGain();
    return bgmEnabled;
  }

  function getTrackName(stageIdx) {
    if (stageIdx >= 0 && STAGE_THEMES[stageIdx]) return STAGE_THEMES[stageIdx].name;
    return HANGAR_THEME.name;
  }

  const unlockOnce = () => {
    ensureCtx();
    syncMasterGain();
    if (!isPlaying) startStageBgm(currentStageIdx, bossIntensify);
  };
  window.addEventListener('pointerdown', unlockOnce, { once: false, passive: true });
  window.addEventListener('keydown', unlockOnce, { once: false, passive: true });

  window.SGR_BGM = {
    startStageBgm,
    setBossActive,
    playBossStinger,
    toggleBgm,
    setVolume,
    getVolume: () => bgmVolumeRatio,
    isEnabled: () => bgmEnabled,
    getTrackName,
    STAGE_THEMES
  };
})();

;(function wrapSgrBgmSafely() {
  if (!window.SGR_BGM || window.SGR_BGM.__SGR_BGM_SAFE_WRAPPED__) return;
  const api = window.SGR_BGM;
  Object.keys(api).forEach((k) => {
    if (typeof api[k] === 'function') {
      const orig = api[k];
      api[k] = function () {
        try { return orig.apply(api, arguments); } catch (_) { return null; }
      };
    }
  });
  api.__SGR_BGM_SAFE_WRAPPED__ = true;
})();
