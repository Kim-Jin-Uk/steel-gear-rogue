(() => {
  if (window.__SGR_V14__) return;
  window.__SGR_V14__ = true;
  const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  const overlay = document.getElementById('overlay'), panel = document.getElementById('panel');
  const toastEl = document.getElementById('toast'), xpFill = document.getElementById('xpfill'), spdBtn = document.getElementById('spdBtn');
  const W = canvas.width, H = canvas.height;

  const defaultSave = { samples: 35, hp: 0, aspd: 0, scrap: 0, repair: 0, trait: 'vanguard', unlocked: ['S1_easy'], cleared: [], selStage: 0, selDiff: 'easy', speed: 1, devAll: false };
  const saved = Object.assign({}, defaultSave, JSON.parse(localStorage.getItem('sgr_meta_v14') || '{}'));
  function saveMeta() { localStorage.setItem('sgr_meta_v14', JSON.stringify(saved)); }

  const DIFFS = {
    easy: { id:'easy', name:'쉬움', hpM:1.0, dmgM:1.0, spM:1.0, rwM:1.0 },
    normal: { id:'normal', name:'보통', hpM:1.45, dmgM:1.35, spM:1.2, rwM:1.6 },
    hard: { id:'hard', name:'어려움', hpM:2.1, dmgM:1.75, spM:1.4, rwM:2.5 }
  };

  const META_DEFS = [
    { k:'hp', name:'보강 장갑 용접', max:5, cost:10, unit:'+4% HP (최대 +20%)' },
    { k:'aspd', name:'T.A.C.-0 연산 오버클럭', max:5, cost:10, unit:'+3% 공속 (최대 +15%)' },
    { k:'scrap', name:'자력 고철 회수기', max:4, cost:12, unit:'초기고철 +5·자석 (최대 +20)' },
    { k:'repair', name:'야전 용접 효율화', max:3, cost:12, unit:'수리량 +10% (최대 +30%)' }
  ];

  const TRAITS = [
    { id:'vanguard', name:'선제 화력 코어 (+12% 공격력)' },
    { id:'overboost', name:'과충전 부스터 코어 (-18% 부스터 쿨)' },
    { id:'scavenger', name:'스캐빈저 코어 (시작 고철 +15)' }
  ];

  const CHASSIS = [
    { id:'mk1', name:'MK-I 스탠다드', mode:'cannon', hp:145, spd:196, dashCd:3.0, aoe:1.0, reroll:1, startR:'BLAST', tag:'표준 주포 탑재', desc:'360° 자동 주포 · 무료 리롤 +1' },
    { id:'titan', name:'타이탄 시즈', mode:'siege', hp:205, spd:160, dashCd:3.5, aoe:1.35, reroll:0, startR:'BLAST', tag:'대구경 고폭 주포', desc:'광역 고폭 주포 · 폭발 1.35배' },
    { id:'vulcan', name:'벌컨 랩터', mode:'gatling', hp:115, spd:242, dashCd:2.1, aoe:1.0, reroll:0, startR:'MG', tag:'주포 없음 · 개틀링', desc:'고속 연사 + BLAST 획득 시 5타 폭발탄' },
    { id:'durandal', name:'듀란달 블레이드', mode:'blade', hp:168, spd:214, dashCd:2.4, aoe:1.15, reroll:0, startR:'MELEE', tag:'사격 없음 · 포신 대검', desc:'360° 포신 참격 + 탄환 패링' },
    { id:'aegis', name:'이지스 커맨더', mode:'command', hp:135, spd:188, dashCd:2.9, aoe:1.1, reroll:0, startR:'SUMMON', tag:'주포 없음 · 지휘·폭격', desc:'시작 보병 2기 + 지원 포격 기본 보유' }
  ];

  const ROUTE_META = {
    BLAST: { name:'범위형 (고폭)', unlock:'대구경 고폭 모듈 용접 (Lv.1)', master:'시즈 저거너트 포탑', mDesc:'4타마다 전역 지진 충격파' },
    DEBUFF: { name:'디버프형 (소이·부식)', unlock:'화학 소이 분사기 용접 (Lv.1)', master:'연금술 반응로 배기관', mDesc:'다중 디버프 원소 붕괴 폭발' },
    MG: { name:'보조무기형 (개틀링)', unlock:'동축 개틀링 포드 용접 (Lv.1)', master:'쿼드 벌컨 오버드라이브', mDesc:'100% 관통 풀연사' },
    MELEE: { name:'근접전형 (포신검)', unlock:'초경합금 포신 블레이드 용접 (Lv.1)', master:'엑스칼리버 고주파 대검', mDesc:'관통 검기 발사 & 탄환 반사' },
    MOBILITY: { name:'기동형 (충각·궤도)', unlock:'스파이크 충각 도저 용접 (Lv.1)', master:'트윈 제트 애프터버너', mDesc:'부스터 2스택 & 화염 궤적' },
    SUMMON: { name:'소환계열 (강습 분대)', unlock:'강습 보병 해치 용접 (Lv.1)', master:'이동식 기갑 사령부', mDesc:'정예 분대 가속 & 피해 흡수' },
    SUPPORT: { name:'지원형 (폭격·레이저)', unlock:'전술 폭격 레이더 용접 (Lv.1)', master:'전술 위성 업링크 안테나', mDesc:'폭격 2연속 투하 & 보스 마킹' }
  };

  const ALIEN_MODS = [
    { r:'BLAST', name:'중력자 붕괴 탄두', desc:'[외계 초기술] 범위 루트 +1 Lv & 폭발력 증폭' },
    { r:'DEBUFF', name:'나노 분자 침식장', desc:'[외계 초기술] 디버프 루트 +1 Lv & 침식 증폭' },
    { r:'MG', name:'위상 플라즈마 발칸', desc:'[외계 초기술] 보조무기 루트 +1 Lv & 탄속 가속' },
    { r:'MELEE', name:'차원 절단 플라즈마 대검', desc:'[외계 초기술] 근접 루트 +1 Lv & 참격 확장' },
    { r:'MOBILITY', name:'반중력 워프 스러스터', desc:'[외계 초기술] 기동 루트 +1 Lv & 속도 +20' },
    { r:'SUMMON', name:'제노 스웜 자율 드론', desc:'[외계 초기술] 소환 루트 +1 Lv & 드론 화력 강화' },
    { r:'SUPPORT', name:'모선 해킹 수직 레이저', desc:'[외계 초기술] 지원 루트 +1 Lv & 궤도 레이저' }
  ];

  const RELICS = [
    { id:'rel_armor', name:'반응 장갑 블록 (유물)', desc:'최대 HP +35 및 즉시 회복' },
    { id:'rel_over', name:'고출력 급탄기 (유물)', desc:'모든 무장 피해량 +18%' },
    { id:'rel_mag', name:'초전도 회수 코일 (유물)', desc:'코어·고철 자석 반경 +60%' }
  ];

  const SYNERGIES = [
    { id:'F1', icon:'💥', name:'폭쇄 해머', a:'BLAST', b:'MELEE', desc:'참격 적중 시 영거리 폭발 동시 격발' },
    { id:'F2', icon:'🔥', name:'소이 탄막', a:'MG', b:'DEBUFF', desc:'기관총 화상·부식 탄두 적용' },
    { id:'F3', icon:'☢', name:'열압력 재앙', a:'BLAST', b:'DEBUFF', desc:'폭발 지점에 화염·산성 장판 생성' },
    { id:'F4', icon:'⚡', name:'기병 돌격', a:'MOBILITY', b:'MELEE', desc:'부스터 돌진 시 360° 회전 참격 발동' },
    { id:'F5', icon:'🛡', name:'기계화 강습', a:'MOBILITY', b:'SUMMON', desc:'소환 분대 기동·연사 가속 공유' },
    { id:'F6', icon:'🛰', name:'합동 화력 유도', a:'SUMMON', b:'SUPPORT', desc:'소환 사격마다 지원 폭격 쿨 가속' }
  ];

  const STAGES = [
    { s:1, alien:false, gim:'wreck', gName:'전차 잔해 엄폐물', title:'잿더미의 기동', boss:'스캐빈저 렉스' },
    { s:2, alien:false, gim:'drum', gName:'연쇄 유폭 드럼통', title:'약탈자의 보급창', boss:'인페르노 볼크' },
    { s:3, alien:false, gim:'train', gName:'고속 군수열차 선로', title:'강철 궤도 차단작전', boss:'열차포 베히모스' },
    { s:4, alien:false, gim:'mine', gName:'매설 대전차 지뢰밭', title:'지그프리트 철벽', boss:'다포탑 카이저 벨트' },
    { s:5, alien:false, gim:'lava', gName:'고열 쇳물 배수로', title:'검은 용광로 수도', boss:'발키리 오토마타' },
    { s:6, alien:true, gim:'emp', gName:'시드 코어 전자기 기둥', title:'심연의 태엽', boss:'아이젠하르트 네메시스' },
    { s:7, alien:true, gim:'crystal', gName:'외계 프리즘 수정', title:'결정화된 대지', boss:'테라-리퍼 Mk.I' },
    { s:8, alien:true, gim:'grav', gName:'성층권 반중력 벨트', title:'성층권 수확탑', boss:'그래비톤 센티넬' },
    { s:9, alien:true, gim:'vent', gName:'진공 방열 해치', title:'강철 성운의 갑판', boss:'이지스 프리즘' },
    { s:10, alien:true, gim:'lens', gName:'특이점 중력 렌즈', title:'특이점 분쇄', boss:'아르콘 프라임' }
  ];

  const SUBWAVES = 10, WAVE_DUR = 120; // 10 waves x 120s = 1200s (20 minutes per single-stage game)

  function syncSpeedBtn() {
    spdBtn.textContent = saved.speed === 2 ? '⏩ 2.0x 배속 (10분 호흡)' : '⏩ 1.0x 배속 (20분 표준)';
    spdBtn.classList.toggle('fast', saved.speed === 2);
  }
  function toggleSpeed() {
    saved.speed = saved.speed === 1 ? 2 : 1;
    saveMeta(); syncSpeedBtn();
    showToast(saved.speed === 2 ? '⏩ 2.0x 고속 전투 활성화 (물리 판정 동일 · 약 10분 완주)' : '▶ 1.0x 표준 전투 속도 (약 20분 완주)', 2.0);
  }
  spdBtn.onclick = toggleSpeed;
  syncSpeedBtn();

  const keys = {};
  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'Tab' || e.code === 'KeyF') { e.preventDefault(); toggleSpeed(); }
    if (state === 'levelup' && ['Digit1','Digit2','Digit3'].includes(e.code)) {
      const c = panel.querySelectorAll('.card')[+e.code.replace('Digit','')-1];
      if (c) c.click();
    }
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });

  let state = 'menu', toastTimer = 0, podY = 0, G = null;
  function showToast(msg, dur=3.2) { toastEl.textContent = msg; toastEl.style.display = 'block'; toastTimer = dur; }
  function isUnlocked(sNum, diff) { return saved.devAll || saved.unlocked.includes(`S${sNum}_${diff}`); }
  function isCleared(sNum, diff) { return saved.cleared.includes(`S${sNum}_${diff}`); }

  function unlockOnClear(sNum, diff) {
    const key = `S${sNum}_${diff}`;
    if (!saved.cleared.includes(key)) saved.cleared.push(key);
    const newly = [];
    const addU = (k, label) => { if (!saved.unlocked.includes(k)) { saved.unlocked.push(k); newly.push(label); } };
    if (diff === 'easy') {
      addU(`S${sNum}_normal`, `Stage ${sNum} [보통]`);
      if (sNum < 10) addU(`S${sNum+1}_easy`, `Stage ${sNum+1} [쉬움]`);
    } else if (diff === 'normal') {
      addU(`S${sNum}_hard`, `Stage ${sNum} [어려움]`);
    }
    saveMeta();
    return newly;
  }

  function showMenu() {
    state = 'menu'; overlay.classList.remove('hidden');
    if (!isUnlocked(saved.selStage+1, saved.selDiff)) { saved.selStage = 0; saved.selDiff = 'easy'; }
    const curSt = STAGES[saved.selStage];
    panel.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
        <h1>STEEL GEAR ROGUE v1.4 — 지하 격납고 출격 통제실</h1>
        <button class="sec" id="devBtn">${saved.devAll?'🔓 테스트 전체해금 ON':'🔒 정규 해금 모드'}</button>
      </div>
      <p class="sub">1스테이지 = 독립된 1게임(기본 20분 / <b>Tab·상단 버튼 2배속 시 10분</b>) · <b>[쉬움] 클리어 → 해당 스테이지 [보통] + 다음 스테이지 [쉬움] 동시 해금!</b></p>
      <h2>🗺 1. 작전 스테이지 &amp; 난이도 선택 (현재 선택: <span style="color:#7dd3fc">Stage ${curSt.s} ${curSt.title} [${DIFFS[saved.selDiff].name}]</span>)</h2>
      <div class="sgrid">${STAGES.map((st, idx) => `<div class="scard"><h4>S${st.s}. ${st.title}</h4><div class="dbtns">${['easy','normal','hard'].map(d => {
        const unl = isUnlocked(st.s, d), clr = isCleared(st.s, d), sel = saved.selStage===idx && saved.selDiff===d;
        return `<button class="dbtn ${sel?'sel':''} ${clr?'cleared':''} ${!unl?'locked':''}" data-s="${idx}" data-d="${d}">${DIFFS[d].name}${clr?'✓':''}</button>`;
      }).join('')}</div></div>`).join('')}</div>
      <h2>🔧 2. 지하 격납고 영구 보강 (보유 샘플: <span style="color:#38bdf8">${saved.samples}</span>) &amp; 초기 코어</h2>
      <div class="grid">${META_DEFS.map(m => `<div class="card" data-meta="${m.k}"><span class="badge">Rank ${saved[m.k]}/${m.max}</span><h3>${m.name}</h3><p>${m.unit} · ${saved[m.k]>=m.max?'CAP 도달':'샘플 '+m.cost}</p></div>`).join('')}</div>
      <div class="row">${TRAITS.map(t => `<button class="trait ${saved.trait===t.id?'active':''}" data-tr="${t.id}">${t.name}</button>`).join('')}</div>
      <h2>🛡 3. 출격 차체 선택 (클릭 시 Stage ${curSt.s} [${DIFFS[saved.selDiff].name}] 즉시 출격!)</h2>
      <div class="grid">${CHASSIS.map((c,i)=>`<div class="card" data-ch="${i}"><span class="badge">${c.tag}</span><h3>${c.name}</h3><p>${c.desc}</p></div>`).join('')}</div>`;

    document.getElementById('devBtn').onclick = () => { saved.devAll = !saved.devAll; saveMeta(); showMenu(); };
    panel.querySelectorAll('.dbtn').forEach(b => b.onclick = () => {
      const sIdx = +b.dataset.s, d = b.dataset.d;
      if (!isUnlocked(sIdx+1, d)) return;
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
    const initHp = Math.round(ch.hp * (1 + saved.hp * 0.04));
    const lv = { BLAST:0, DEBUFF:0, MG:0, MELEE:0, MOBILITY:0, SUMMON:0, SUPPORT:0 };
    lv[ch.startR] = 1; if (ch.mode === 'command') lv.SUPPORT = 1;
    G = {
      ch, stageIdx, diff, wave:1, hp:initHp, maxHp:initHp, spd:ch.spd, x:W/2, y:H/2, ang:0, turAng:0,
      dmgMult: saved.trait==='vanguard'?1.12:1, aspdMult: 1 + saved.aspd*0.03,
      magRad: 88 + saved.scrap*15 + (saved.trait==='scavenger'?45:0),
      dashCharges:1, maxDash:1, dashTimer:0, dashActive:0,
      scrap: 20 + saved.scrap*5 + (saved.trait==='scavenger'?15:0), rerolls:ch.reroll,
      playerLv:1, xp:0, xpNeed:24, lv, masters:new Set(), synergies:new Set(),
      bullets:[], eBullets:[], enemies:[], orbs:[], fx:[], mines:[], allies:[], props:[],
      tCannon:0, tMg:0, tMelee:0, tSupport:0, tMine:0, tHeal:0, haste:0, blastShots:0, mgCount:0, bladeAng:0, radarAng:0,
      trainTimer:14, trainWarn:0, trainX:-200, ventOpen:0, lensAng:0, bossSpawned:false, bossDead:false, timeLeft:WAVE_DUR, spawnAcc:0
    };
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
    const targetAllies = (G.ch.mode==='command'?2:0) + G.lv.SUMMON * 2 + (G.masters.has('SUMMON')?2:0);
    while (G.allies.length < targetAllies) G.allies.push({ a:Math.random()*6.28, cd:Math.random()*0.5 });
  }

  function setupGimmicks(st) {
    G.props = []; G.trainTimer = 14; G.trainWarn = 0; G.trainX = -300; G.ventOpen = 0;
    const g = st.gim;
    if (['wreck','drum','emp','crystal'].includes(g)) {
      for (let i=0;i<5;i++) G.props.push({ t:g, x:130+Math.random()*(W-260), y:100+Math.random()*(H-200), r:g==='drum'?16:22, hp:g==='drum'?18:55 });
    } else if (g === 'mine') {
      for (let i=0;i<7;i++) G.props.push({ t:'mine', x:120+Math.random()*(W-240), y:100+Math.random()*(H-200), r:14, arm:0 });
    } else if (['lava','grav','vent'].includes(g)) {
      G.props.push({ t:g, x:W*0.28, y:H*0.5, r:72 }, { t:g, x:W*0.72, y:H*0.5, r:72 });
    }
  }

  function startWave(wNum) {
    G.wave = wNum; G.timeLeft = WAVE_DUR; G.x = W/2; G.y = H/2;
    G.bullets = []; G.eBullets = []; G.enemies = []; G.orbs = []; G.fx = []; G.mines = []; G.bossSpawned = false; G.bossDead = false;
    const st = STAGES[G.stageIdx];
    setupGimmicks(st); checkMilestones();
    overlay.classList.add('hidden'); state = 'play';
    showToast(`STAGE ${st.s} [${G.diff.name}] — Wave ${wNum}/${SUBWAVES} (기믹: ${st.gName} · Tab키 2배속 전환)`, 3.6);
  }

  function finishStageVictory() {
    const st = STAGES[G.stageIdx];
    const newly = unlockOnClear(st.s, G.diff.id);
    const reward = Math.round((25 + G.stageIdx * 6) * G.diff.rwM);
    saved.samples += reward; saveMeta();
    state = 'win'; overlay.classList.remove('hidden');
    panel.innerHTML = `<h1>🎉 STAGE ${st.s} [${G.diff.name}] 작전 완수!</h1>
      <p class="sub">보스 <b>${st.boss}</b> 격파 완료! 지하 격납고 보강 샘플 <b>+${reward}</b>개를 획득했습니다.<br>${newly.length ? `<b style="color:#34d399">🔓 신규 해금: ${newly.join(' , ')}</b>` : '이미 해금된 작전 구역입니다.'}</p>
      <div class="row"><button id="backBtn">지하 격납고(스테이지 선택)로 귀환</button></div>`;
    document.getElementById('backBtn').onclick = showMenu;
  }

  function openCombatLevelUp() {
    state = 'levelup'; overlay.classList.remove('hidden');
    const owned = Object.keys(G.lv).filter(r => G.lv[r] >= 1 && G.lv[r] < 5);
    const options = owned.map(r => ({
      kind:'route', r, isMasterNext: G.lv[r] === 4,
      title: `${ROUTE_META[r].name} 숙련 (Lv.${G.lv[r]} → Lv.${G.lv[r]+1})`,
      desc: G.lv[r] === 4 ? `★ 마스터 개방: ${ROUTE_META[r].master} (${ROUTE_META[r].mDesc})` : '보유 무장 화력·효율 상승'
    }));
    options.push(
      { kind:'stat', id:'dmg', title:'강화 철갑 약실 (기초 숙련)', desc:'전체 공격 화력 +12%' },
      { kind:'stat', id:'spd', title:'궤도 유압 튜닝 (기초 숙련)', desc:'이동속도 +15 상승' },
      { kind:'stat', id:'heal', title:'긴급 나노 용접 (기초 숙련)', desc:'최대 HP +12 및 즉시 HP +30 회복' }
    );
    const picks = options.sort(() => Math.random()-0.5).slice(0,3);
    panel.innerHTML = `<h1>⚡ T.A.C.-0 현장 레벨업 숙련 (LV.${G.playerLv})</h1>
      <p class="sub">보유 중인 루트(Lv.1→5) 숙련도 및 기초 스탯을 즉시 강화합니다. (숫자키 1·2·3)</p>
      <div class="grid">${picks.map((p,i)=>`<div class="card ${p.isMasterNext?'master':''}" data-i="${i}"><span class="badge">[${i+1}] ${p.isMasterNext?'★ Lv.5 MASTER':'현장 숙련'}</span><h3>${p.title}</h3><p>${p.desc}</p></div>`).join('')}</div>`;
    panel.querySelectorAll('.card').forEach(el => el.onclick = () => {
      const p = picks[+el.dataset.i];
      if (p.kind === 'route') G.lv[p.r]++;
      else if (p.id === 'dmg') G.dmgMult += 0.12;
      else if (p.id === 'spd') G.spd += 15;
      else if (p.id === 'heal') { G.maxHp += 12; G.hp = Math.min(G.maxHp, G.hp + 30); }
      checkMilestones(); overlay.classList.add('hidden'); state = 'play';
    });
  }

  function openWorkshop() {
    if (G.wave >= SUBWAVES) { finishStageVictory(); return; }
    state = 'shop'; overlay.classList.remove('hidden');
    const st = STAGES[G.stageIdx];
    const alienOn = st.alien && G.wave >= 3;
    const unowned = Object.keys(G.lv).filter(r => G.lv[r] === 0).map(r => ({ kind:'unlock', r, cost:14, alien:false, name:ROUTE_META[r].unlock, desc:`신규 무장 용접 개방: ${ROUTE_META[r].name}` }));
    const alienCards = alienOn ? ALIEN_MODS.filter(a => G.lv[a.r] < 5).map(a => ({ kind:'alien', r:a.r, cost:22, alien:true, name:a.name, desc:a.desc })) : [];
    const relicCards = RELICS.map(rl => ({ kind:'relic', id:rl.id, cost:16, alien:false, name:rl.name, desc:rl.desc }));
    const picks = [...unowned, ...alienCards, ...relicCards].sort(() => Math.random()-0.5).slice(0,3);
    const healAmt = Math.round(45 * (1 + saved.repair * 0.1));
    panel.innerHTML = `<h1>🛠 야전 정비소 — Stage ${st.s} [${G.diff.name}] Wave ${G.wave}/${SUBWAVES} 완료 (고철: ${G.scrap})</h1>
      <p class="sub">신규 루트 부품 용접(Lv.0→1) · 유물 구매 · 장갑 수리를 진행한 뒤 다음 웨이브로 출격합니다.</p>
      <div class="grid">${picks.map((p,i)=>`<div class="card ${p.alien?'alien':''}" data-i="${i}"><span class="badge">${p.alien?'✦ ALIEN OVER-TECH':p.kind==='unlock'?'신규 루트 용접':'전술 유물'}</span><h3>${p.name}</h3><p>${p.desc}</p><p style="margin-top:7px;color:#fbbf24">비용: 고철 ${p.cost}</p></div>`).join('')}</div>
      <div class="row">
        <button class="sec" id="healBtn">장갑 수리 (+${healAmt} HP / 고철 10)</button>
        <button class="sec" id="rerollBtn">리롤 (${G.rerolls>0?'무료 '+G.rerolls+'회':'고철 8'})</button>
        <button id="nextBtn">Wave ${G.wave+1}/${SUBWAVES} 출격 ▶</button>
      </div>`;
    panel.querySelectorAll('.card').forEach(el => el.onclick = () => {
      const p = picks[+el.dataset.i]; if (G.scrap < p.cost) return; G.scrap -= p.cost;
      if (p.kind === 'unlock') G.lv[p.r] = 1;
      else if (p.kind === 'alien') { G.lv[p.r] = Math.min(5, G.lv[p.r]+1); G.dmgMult += 0.1; }
      else if (p.id === 'rel_armor') { G.maxHp += 35; G.hp = Math.min(G.maxHp, G.hp + 35); }
      else if (p.id === 'rel_over') G.dmgMult += 0.18;
      else if (p.id === 'rel_mag') G.magRad += 55;
      checkMilestones(); openWorkshop();
    });
    document.getElementById('healBtn').onclick = () => { if (G.scrap>=10 && G.hp<G.maxHp) { G.scrap-=10; G.hp=Math.min(G.maxHp,G.hp+healAmt); openWorkshop(); } };
    document.getElementById('rerollBtn').onclick = () => { if (G.rerolls>0) { G.rerolls--; openWorkshop(); } else if (G.scrap>=8) { G.scrap-=8; openWorkshop(); } };
    document.getElementById('nextBtn').onclick = () => startWave(G.wave + 1);
  }

  function triggerExplosion(x, y, rad, dmg, isFire) {
    G.fx.push({ t:'ring', x, y, r:rad, life:0.28, max:0.28, col: isFire||G.synergies.has('F3') ? '#fb923c' : '#38bdf8' });
    if (G.synergies.has('F3') || isFire) G.mines.push({ x, y, r:rad*0.72, dmg:dmg*0.35, life:2.3, zone:true });
    G.enemies.forEach(e => { if (Math.hypot(e.x-x, e.y-y) <= rad+e.r) hitEnemy(e, dmg); });
    damageProps(x, y, rad, dmg);
    if (G.masters.has('BLAST')) {
      G.blastShots++;
      if (G.blastShots % 4 === 0) {
        G.fx.push({ t:'ring', x:G.x, y:G.y, r:360, life:0.35, max:0.35, col:'#fde047' });
        G.enemies.forEach(e => hitEnemy(e, dmg * 0.55));
      }
    }
  }

  function damageProps(x, y, rad, dmg) {
    for (let i=G.props.length-1; i>=0; i--) {
      const p = G.props[i]; if (!p.hp) continue;
      if (Math.hypot(p.x-x, p.y-y) <= rad + p.r) {
        p.hp -= dmg;
        if (p.hp <= 0) {
          if (p.t === 'drum') triggerExplosion(p.x, p.y, 95, 95, true);
          else if (p.t === 'wreck') G.scrap += 6;
          else if (p.t === 'emp') { G.haste = 5.0; G.enemies.forEach(e => { if (Math.hypot(e.x-p.x,e.y-p.y)<160) e.stun = 2.0; }); }
          else if (p.t === 'crystal') { for(let k=0;k<4;k++) G.orbs.push({ x:p.x+(Math.random()-0.5)*30, y:p.y+(Math.random()-0.5)*30, xp:9, sc:2 }); }
          G.props.splice(i, 1);
        }
      }
    }
  }

  function hitEnemy(e, rawDmg) {
    const markBonus = (e.boss && G.masters.has('SUPPORT')) ? 0.25 : 0;
    e.hp -= rawDmg * G.dmgMult * (1 + (e.acid > 0 ? 0.28 : 0) + markBonus);
    if (G.lv.DEBUFF > 0) {
      const hadBoth = e.burn > 0 && e.acid > 0;
      e.burn = Math.max(e.burn, 2.6); e.acid = Math.max(e.acid, 3.0);
      if (G.lv.DEBUFF >= 2) e.slow = 2.0;
      if (G.masters.has('DEBUFF') && hadBoth && !e.collapsed) {
        e.collapsed = true;
        G.fx.push({ t:'ring', x:e.x, y:e.y, r:68, life:0.25, max:0.25, col:'#4ade80' });
        G.enemies.forEach(o => { if (Math.hypot(o.x-e.x, o.y-e.y) < 72) o.hp -= 55 * G.dmgMult; });
      }
    }
  }

  function doMeleeSwing() {
    const aoeScale = G.ch.aoe * (1 + G.lv.BLAST * 0.2 + G.lv.MELEE * 0.16);
    const reach = (G.masters.has('MELEE') ? 96 : 74) * aoeScale;
    const dmg = 34 + G.lv.MELEE * 18;
    G.bladeAng += 2.0;
    G.fx.push({ t:'slash', x:G.x, y:G.y, r:reach, life:0.22, max:0.22, col: G.masters.has('MELEE') ? '#fde047' : '#f8fafc' });
    for (let i=G.eBullets.length-1; i>=0; i--) {
      const b = G.eBullets[i];
      if (Math.hypot(b.x-G.x, b.y-G.y) <= reach) {
        if (G.masters.has('MELEE')) G.bullets.push({ x:b.x, y:b.y, vx:-b.vx*1.6, vy:-b.vy*1.6, r:5, dmg:42, aoe:0, pierce:1, ric:0 });
        G.eBullets.splice(i, 1);
      }
    }
    if (G.masters.has('MELEE')) G.bullets.push({ x:G.x, y:G.y, vx:Math.cos(G.turAng)*520, vy:Math.sin(G.turAng)*520, r:14, dmg:dmg*0.85, aoe:0, pierce:4, ric:0, wave:true });
    damageProps(G.x, G.y, reach, dmg);
    G.enemies.forEach(e => {
      if (Math.hypot(e.x-G.x, e.y-G.y) <= reach + e.r) {
        hitEnemy(e, dmg);
        if (G.synergies.has('F1')) triggerExplosion(e.x, e.y, 45*aoeScale, dmg*0.6, false);
        if (e.hp <= 0 && (G.ch.mode==='blade' || G.lv.MELEE>=2)) G.hp = Math.min(G.maxHp, G.hp + 3);
      }
    });
  }

  function nearestEnemy(x, y) {
    let best = null, bd = 1e9;
    for (const e of G.enemies) { const d = Math.hypot(e.x-x, e.y-y); if (d < bd) { bd = d; best = e; } }
    return best;
  }

  function stepSim(dt) {
    if (state !== 'play') return;
    const st = STAGES[G.stageIdx];
    G.timeLeft -= dt;
    if (G.haste > 0) G.haste -= dt;
    const rateMult = G.aspdMult * (G.haste > 0 ? 1.45 : 1);

    const isFinalWave = G.wave === SUBWAVES;
    if ((isFinalWave && G.timeLeft <= 85 || !isFinalWave && G.wave % 3 === 0 && G.timeLeft <= 45) && !G.bossSpawned) {
      G.bossSpawned = true;
      const baseHp = isFinalWave ? (750 + G.stageIdx * 320) : (320 + G.wave * 55 + G.stageIdx * 90);
      const hp = Math.round(baseHp * G.diff.hpM);
      G.enemies.push({ x:W/2, y:46, r:isFinalWave?30:22, hp, maxHp:hp, spd:58+G.stageIdx*2+G.wave*1.5, boss:true, finalBoss:isFinalWave, shootCd:1.2, burn:0, acid:0, slow:0, stun:0 });
      showToast(isFinalWave ? `🚨 스테이지 최종 보스 [${st.boss}] 강림!!` : `⚠ 중간 정예 지휘기 난입!`, 3.2);
    }
    if (isFinalWave && G.bossDead) { finishStageVictory(); return; }
    if (G.timeLeft <= 0) { G.scrap += 14 + G.wave * 3; openWorkshop(); return; }

    const scaleFactor = (1 + G.stageIdx * 0.22) * (0.85 + G.wave * 0.14);
    G.spawnAcc += dt * 1.25 * G.diff.spM * (0.9 + G.wave * 0.08);
    while (G.spawnAcc >= 1) {
      G.spawnAcc -= 1;
      const s = Math.floor(Math.random()*4);
      const ex = s===0?12:s===1?W-12:Math.random()*W, ey = s===2?12:s===3?H-12:Math.random()*H;
      const hp = Math.round(24 * scaleFactor * G.diff.hpM);
      G.enemies.push({ x:ex, y:ey, r:13, hp, maxHp:hp, spd:70+Math.random()*32+G.wave*2.5, boss:false, shootCd:2.4+Math.random()*2, burn:0, acid:0, slow:0, stun:0 });
    }

    if (st.gim === 'train') {
      G.trainTimer -= dt;
      if (G.trainTimer <= 2.2 && G.trainTimer > 0) G.trainWarn = G.trainTimer;
      if (G.trainTimer <= 0) {
        G.trainWarn = 0; G.trainX += 1150 * dt;
        G.enemies.forEach(e => { if (Math.abs(e.y-H/2)<38 && Math.abs(e.x-G.trainX)<110) e.hp -= 950*dt; });
        if (Math.abs(G.y-H/2)<34 && Math.abs(G.x-G.trainX)<100 && G.dashActive<=0) G.hp -= 45*dt;
        if (G.trainX > W+220) { G.trainX = -260; G.trainTimer = 16; }
      }
    }
    if (st.gim === 'lens') G.lensAng += dt * 1.1;
    if (st.gim === 'vent') G.ventOpen = (G.ventOpen + dt) % 6;

    let dx = (keys.KeyD||keys.ArrowRight?1:0) - (keys.KeyA||keys.ArrowLeft?1:0);
    let dy = (keys.KeyS||keys.ArrowDown?1:0) - (keys.KeyW||keys.ArrowUp?1:0);
    if (dx || dy) { const l = Math.hypot(dx,dy); dx/=l; dy/=l; G.ang = Math.atan2(dy,dx); }

    if (G.dashCharges < G.maxDash) {
      G.dashTimer += dt;
      const cd = Math.max(0.75, G.ch.dashCd * (saved.trait==='overboost'?0.82:1) * Math.pow(0.88, G.lv.MOBILITY));
      if (G.dashTimer >= cd) { G.dashTimer = 0; G.dashCharges++; }
    }
    if (G.dashActive > 0) G.dashActive -= dt;
    if (keys.Space && G.dashCharges > 0 && G.dashActive <= 0) {
      G.dashCharges--; G.dashActive = 0.28; keys.Space = false;
      if (G.synergies.has('F4')) doMeleeSwing();
    }

    let envVx = 0, envVy = 0;
    G.props.forEach((p, idx) => {
      const d = Math.hypot(G.x-p.x, G.y-p.y);
      if (p.t === 'mine') {
        if (d < 46 && p.arm === 0) p.arm = 0.85;
        if (p.arm > 0) { p.arm -= dt; if (p.arm <= 0) { triggerExplosion(p.x, p.y, 75, 85, true); p.dead = true; } }
      } else if (p.t === 'lava' && d < p.r && G.dashActive <= 0) G.hp -= 10 * dt;
      else if (p.t === 'grav' && d < p.r) envVx += idx===0 ? 110 : -110;
      else if (p.t === 'vent' && G.ventOpen > 3.5 && d < p.r*1.4) {
        envVx += (p.x-G.x)*1.2; envVy += (p.y-G.y)*1.2;
        if (d < 36 && G.dashActive <= 0) G.hp -= 18 * dt;
      }
    });
    G.props = G.props.filter(p => !p.dead);

    const curSpd = G.spd * (G.dashActive > 0 ? 2.35 : 1);
    G.x = Math.max(24, Math.min(W-24, G.x + (dx*curSpd + envVx)*dt));
    G.y = Math.max(24, Math.min(H-24, G.y + (dy*curSpd + envVy)*dt));

    if ((G.lv.MOBILITY >= 2 || G.masters.has('MOBILITY')) && (dx || dy || G.dashActive > 0)) {
      G.tMine -= dt;
      if (G.tMine <= 0) { G.tMine = G.masters.has('MOBILITY')?0.22:0.62; G.mines.push({ x:G.x, y:G.y, r:30, dmg:34+G.lv.MOBILITY*14, life:3.2, zone:G.masters.has('MOBILITY') }); }
    }

    const aoeScale = G.ch.aoe * (1 + G.lv.BLAST * 0.22);
    const target = nearestEnemy(G.x, G.y);
    if (target) G.turAng = Math.atan2(target.y-G.y, target.x-G.x);
    G.radarAng += dt * 2.6;

    if (G.ch.mode === 'cannon' || G.ch.mode === 'siege' || G.lv.BLAST >= 2) {
      G.tCannon -= dt * rateMult;
      if (G.tCannon <= 0 && target) {
        G.tCannon = G.ch.mode === 'siege' ? 1.1 : 0.78;
        G.bullets.push({ x:G.x, y:G.y, vx:Math.cos(G.turAng)*440, vy:Math.sin(G.turAng)*440, r:7, dmg:(G.ch.mode==='siege'?54:36)*(1+G.lv.BLAST*0.22), aoe:(G.ch.mode==='siege'?62:38)*aoeScale, pierce:0, ric:0 });
      }
    }
    if (G.ch.mode === 'gatling' || G.lv.MG > 0) {
      G.tMg -= dt * rateMult;
      const rate = G.masters.has('MG') ? 0.055 : Math.max(0.08, 0.2 - G.lv.MG*0.025);
      if (G.tMg <= 0 && target) {
        G.tMg = rate; G.mgCount++;
        const expRound = G.ch.mode==='gatling' && G.lv.BLAST>0 && (G.mgCount%5===0);
        const sp = (Math.random()-0.5)*0.14;
        G.bullets.push({ x:G.x, y:G.y, vx:Math.cos(G.turAng+sp)*580, vy:Math.sin(G.turAng+sp)*580, r:4, dmg:14+G.lv.MG*6, aoe:expRound?38*aoeScale:0, pierce:G.masters.has('MG')?3:0, ric:G.lv.MG>=2?1:0 });
      }
    }
    if (G.ch.mode === 'blade' || G.lv.MELEE > 0) {
      G.tMelee -= dt * rateMult;
      if (G.tMelee <= 0) { G.tMelee = Math.max(0.3, 0.84 - G.lv.MELEE*0.1); doMeleeSwing(); }
    }
    if (G.ch.mode === 'command' || G.lv.SUPPORT > 0) {
      G.tSupport -= dt * rateMult;
      if (G.tSupport <= 0 && G.enemies.length > 0) {
        G.tSupport = Math.max(1.5, 4.0 - G.lv.SUPPORT*0.45);
        const strikes = G.masters.has('SUPPORT') ? 2 : 1;
        for (let k=0; k<strikes; k++) {
          const pick = G.enemies[Math.floor(Math.random()*G.enemies.length)];
          triggerExplosion(pick.x, pick.y, 74*aoeScale, 60+G.lv.SUPPORT*25, true);
          G.fx.push({ t:'beam', x:pick.x, y:pick.y, life:0.35, max:0.35, col:st.alien?'#e879f9':'#facc15' });
        }
      }
    }

    G.tHeal += dt;
    if (G.lv.SUMMON >= 2 && G.tHeal >= 3.0) { G.tHeal = 0; G.hp = Math.min(G.maxHp, G.hp + 6); }
    G.allies.forEach((al, idx) => {
      al.a += dt * (1.5 + (G.synergies.has('F5')?0.9:0));
      al.x = G.x + Math.cos(al.a+idx)*44; al.y = G.y + Math.sin(al.a+idx)*44;
      al.cd -= dt * rateMult;
      if (al.cd <= 0 && target) {
        al.cd = G.masters.has('SUMMON') ? 0.34 : (G.synergies.has('F5')?0.44:0.65);
        const a = Math.atan2(target.y-al.y, target.x-al.x);
        G.bullets.push({ x:al.x, y:al.y, vx:Math.cos(a)*490, vy:Math.sin(a)*490, r:3.5, dmg:13+G.lv.SUMMON*5, aoe:G.ch.mode==='command'&&G.lv.BLAST>0?26*aoeScale:0, pierce:0, ric:0 });
        if (G.synergies.has('F6')) G.tSupport -= 0.12;
      }
    });

    const lenses = st.gim==='lens' ? [0,3.14].map(o => ({ x:W/2+Math.cos(G.lensAng+o)*170, y:H/2+Math.sin(G.lensAng+o)*120, r:34 })) : [];
    for (let i=G.bullets.length-1; i>=0; i--) {
      const b = G.bullets[i]; b.x += b.vx*dt; b.y += b.vy*dt;
      if (b.x<0||b.x>W||b.y<0||b.y>H) { G.bullets.splice(i,1); continue; }
      lenses.forEach(ln => { if (!b.boosted && Math.hypot(b.x-ln.x,b.y-ln.y)<ln.r) { b.boosted=true; b.dmg*=1.8; b.vx*=1.35; b.vy*=1.35; b.r+=2; } });
      damageProps(b.x, b.y, b.r+4, b.dmg);
      for (const e of G.enemies) {
        if (Math.hypot(e.x-b.x, e.y-b.y) <= e.r + b.r) {
          if (b.aoe > 0) triggerExplosion(b.x, b.y, b.aoe, b.dmg, false);
          else hitEnemy(e, b.dmg);
          if (b.pierce > 0) b.pierce--;
          else if (b.ric > 0) { b.ric--; b.vx=-b.vx+(Math.random()-0.5)*220; b.vy=-b.vy+(Math.random()-0.5)*220; }
          else { G.bullets.splice(i,1); break; }
        }
      }
    }

    for (let i=G.mines.length-1; i>=0; i--) {
      const m = G.mines[i]; m.life -= dt;
      if (m.life <= 0) { G.mines.splice(i,1); continue; }
      for (const e of G.enemies) {
        if (Math.hypot(e.x-m.x, e.y-m.y) <= e.r + m.r) {
          if (m.zone) hitEnemy(e, m.dmg*dt);
          else { triggerExplosion(m.x, m.y, m.r*1.5, m.dmg, true); G.mines.splice(i,1); break; }
        }
      }
    }

    for (let i=G.eBullets.length-1; i>=0; i--) {
      const b = G.eBullets[i]; b.x += b.vx*dt; b.y += b.vy*dt;
      if (b.x<0||b.x>W||b.y<0||b.y>H) { G.eBullets.splice(i,1); continue; }
      if (G.props.some(p => p.t==='wreck' && Math.hypot(p.x-b.x,p.y-b.y)<p.r)) { G.eBullets.splice(i,1); continue; }
      if (Math.hypot(b.x-G.x, b.y-G.y) <= 18) {
        if (G.dashActive <= 0) G.hp -= (G.masters.has('SUMMON') ? 5.5 : 9) * G.diff.dmgM;
        G.eBullets.splice(i,1);
      }
    }

    for (let i=G.enemies.length-1; i>=0; i--) {
      const e = G.enemies[i];
      if (e.burn > 0) { e.burn -= dt; e.hp -= (11+G.lv.DEBUFF*7)*dt; }
      if (e.acid > 0) e.acid -= dt;
      if (e.slow > 0) e.slow -= dt;
      G.props.forEach(p => { if (p.t==='lava' && Math.hypot(e.x-p.x,e.y-p.y)<p.r) { e.burn=1.5; e.acid=1.5; } });
      if (e.stun > 0) e.stun -= dt;
      else {
        const a = Math.atan2(G.y-e.y, G.x-e.x), sp = e.spd * (e.slow>0?0.6:1);
        e.x += Math.cos(a)*sp*dt; e.y += Math.sin(a)*sp*dt;
        e.shootCd -= dt;
        if (e.shootCd <= 0 && (e.boss || G.wave >= 3 || G.stageIdx >= 1)) {
          e.shootCd = e.boss ? 1.1 : 3.1;
          G.eBullets.push({ x:e.x, y:e.y, vx:Math.cos(a)*235, vy:Math.sin(a)*235 });
        }
        if (Math.hypot(e.x-G.x, e.y-G.y) <= e.r + 18) {
          if (G.dashActive > 0 || G.lv.MOBILITY > 0) { hitEnemy(e, (48+G.lv.MOBILITY*26)*dt*4); e.x -= Math.cos(a)*16; e.y -= Math.sin(a)*16; }
          if (G.dashActive <= 0) G.hp -= (e.boss ? 24 : 14) * G.diff.dmgM * dt;
        }
      }
      if (e.hp <= 0) {
        if (e.finalBoss) G.bossDead = true;
        G.orbs.push({ x:e.x, y:e.y, xp: e.boss ? 42 : 7, sc: e.boss ? 24 : 3 });
        G.enemies.splice(i, 1);
      }
    }

    for (let i=G.orbs.length-1; i>=0; i--) {
      const o = G.orbs[i], d = Math.hypot(G.x-o.x, G.y-o.y);
      if (d < G.magRad) { o.x += (G.x-o.x)*7*dt; o.y += (G.y-o.y)*7*dt; }
      if (d < 22) {
        G.xp += o.xp; G.scrap += o.sc; G.orbs.splice(i,1);
        if (G.xp >= G.xpNeed) { G.xp -= G.xpNeed; G.playerLv++; G.xpNeed = Math.round(G.xpNeed*1.26); openCombatLevelUp(); return; }
      }
    }

    for (let i=G.fx.length-1; i>=0; i--) { G.fx[i].life -= dt; if (G.fx[i].life <= 0) G.fx.splice(i,1); }
    if (G.hp <= 0) { G.hp = 0; state = 'gameover_anim'; podY = G.y; showToast('🚨 차체 대파! T.A.C.-0 비상 사출 포드 발사!', 3.0); }
  }

  function update(rawDt) {
    if (toastTimer > 0) { toastTimer -= rawDt; if (toastTimer <= 0) toastEl.style.display = 'none'; }
    if (state === 'gameover_anim') {
      podY -= 260 * rawDt;
      if (podY < -40) {
        const earned = Math.round((6 + G.wave * 2) * G.diff.rwM);
        saved.samples += earned; saveMeta();
        state = 'over'; overlay.classList.remove('hidden');
        panel.innerHTML = `<h1>🚀 T.A.C.-0 블랙박스 비상 사출 완료</h1><p class="sub">Stage ${G.stageIdx+1} [${G.diff.name}] Wave ${G.wave}/${SUBWAVES}에서 사출 탈출했습니다. (회수 샘플 +${earned})</p><div class="row"><button id="retryBtn">지하 격납고 귀환</button></div>`;
        document.getElementById('retryBtn').onclick = showMenu;
      }
      return;
    }
    if (state !== 'play') return;
    // Fixed sub-stepping for 2.0x speed so collision & DPS remain 100% deterministic!
    const steps = saved.speed === 2 ? 2 : 1;
    for (let s = 0; s < steps; s++) {
      if (state !== 'play') break;
      stepSim(rawDt);
    }
    if (!G) return;
    const st = STAGES[G.stageIdx];
    const remTotal = Math.max(0, (SUBWAVES - G.wave) * WAVE_DUR + G.timeLeft);
    const mm = String(Math.floor(remTotal / 60)).padStart(2,'0'), ss = String(Math.floor(remTotal % 60)).padStart(2,'0');
    xpFill.style.width = `${Math.min(100, (G.xp / G.xpNeed) * 100)}%`;
    document.getElementById('hStage').textContent = `S${st.s} [${G.diff.name}] W${G.wave}/${SUBWAVES}`;
    document.getElementById('hChassis').textContent = G.ch.name;
    document.getElementById('hHp').textContent = `HP ${Math.ceil(G.hp)}/${G.maxHp}`;
    document.getElementById('hLv').textContent = `LV.${G.playerLv} (★${G.masters.size})`;
    document.getElementById('hTotal').textContent = `${mm}:${ss}`;
    document.getElementById('hTime').textContent = `${Math.max(0,G.timeLeft).toFixed(0)}s`;
    document.getElementById('hDash').textContent = `${G.dashCharges}/${G.maxDash}`;
    document.getElementById('hScrap').textContent = G.scrap;
    document.getElementById('hSyn').textContent = G.synergies.size ? [...G.synergies].map(id=>SYNERGIES.find(s=>s.id===id).icon).join(' ') : '시너지: 대기';
  }

  function draw() {
    const st = G ? STAGES[G.stageIdx] : STAGES[0], alien = st?.alien;
    ctx.fillStyle = alien ? '#100e1e' : '#141922'; ctx.fillRect(0,0,W,H);
    ctx.strokeStyle = alien ? 'rgba(168,85,247,0.12)' : 'rgba(148,163,184,0.08)';
    for (let x=0;x<W;x+=48){ ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke(); }
    for (let y=0;y<H;y+=48){ ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke(); }
    if (!G) return;
    if (st.gim === 'train') {
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0,H/2-18); ctx.lineTo(W,H/2-18); ctx.moveTo(0,H/2+18); ctx.lineTo(W,H/2+18); ctx.stroke(); ctx.lineWidth = 1;
      if (G.trainWarn > 0) { ctx.fillStyle = 'rgba(239,68,68,0.25)'; ctx.fillRect(0,H/2-28,W,56); }
      if (G.trainTimer <= 0) { ctx.fillStyle = '#cbd5e1'; ctx.fillRect(G.trainX-100,H/2-24,200,48); }
    }
    if (st.gim === 'lens') {
      [0,3.14].forEach(o => { ctx.strokeStyle='#e879f9'; ctx.lineWidth=2.5; ctx.beginPath(); ctx.arc(W/2+Math.cos(G.lensAng+o)*170,H/2+Math.sin(G.lensAng+o)*120,34,0,6.28); ctx.stroke(); ctx.lineWidth=1; });
    }
    G.props.forEach(p => {
      if (p.t==='lava') { ctx.fillStyle='rgba(249,115,22,0.22)'; ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,6.28); ctx.fill(); }
      else if (p.t==='grav') { ctx.strokeStyle='rgba(56,189,248,0.45)'; ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,6.28); ctx.stroke(); }
      else if (p.t==='vent') { ctx.fillStyle=G.ventOpen>3.5?'rgba(217,70,239,0.3)':'rgba(71,85,105,0.25)'; ctx.beginPath(); ctx.arc(p.x,p.y,38,0,6.28); ctx.fill(); }
      else if (p.t==='drum') { ctx.fillStyle='#dc2626'; ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,6.28); ctx.fill(); }
      else if (p.t==='wreck') { ctx.fillStyle='#475569'; ctx.fillRect(p.x-18,p.y-14,36,28); }
      else if (p.t==='mine') { ctx.fillStyle=p.arm>0?'#facc15':'#991b1b'; ctx.beginPath(); ctx.arc(p.x,p.y,9,0,6.28); ctx.fill(); }
      else if (p.t==='emp'||p.t==='crystal') { ctx.fillStyle=p.t==='emp'?'#22d3ee':'#c084fc'; ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,6.28); ctx.fill(); }
    });
    G.mines.forEach(m => { ctx.fillStyle=m.zone?'rgba(251,146,60,0.24)':'rgba(239,68,68,0.45)'; ctx.beginPath(); ctx.arc(m.x,m.y,m.r,0,6.28); ctx.fill(); });
    G.orbs.forEach(o => { ctx.fillStyle='#38bdf8'; ctx.beginPath(); ctx.arc(o.x,o.y,4.5,0,6.28); ctx.fill(); });
    G.allies.forEach(al => { ctx.fillStyle=G.masters.has('SUMMON')?'#fde047':'#34d399'; ctx.beginPath(); ctx.arc(al.x,al.y,6,0,6.28); ctx.fill(); });

    ctx.save(); ctx.translate(G.x, G.y);
    ctx.save(); ctx.rotate(G.ang);
    if (G.masters.has('MOBILITY')) { ctx.fillStyle='#f97316'; ctx.fillRect(-24,-10,8,6); ctx.fillRect(-24,4,8,6); }
    if (G.masters.has('DEBUFF')) { ctx.strokeStyle='#4ade80'; ctx.lineWidth=2; ctx.strokeRect(-20,-17,40,34); ctx.lineWidth=1; }
    ctx.fillStyle = G.dashActive>0 ? '#38bdf8' : '#475569'; ctx.fillRect(-18,-14,36,28);
    ctx.strokeStyle = '#94a3b8'; ctx.strokeRect(-18,-14,36,28);
    ctx.restore();
    ctx.rotate(G.ch.mode==='blade' ? G.bladeAng : G.turAng);
    ctx.fillStyle = G.masters.has('SUMMON') ? '#eab308' : '#0ea5e9'; ctx.beginPath(); ctx.arc(0,0,11,0,6.28); ctx.fill();
    if (G.masters.has('MG')) { ctx.fillStyle='#e2e8f0'; ctx.fillRect(4,-13,18,3); ctx.fillRect(4,10,18,3); }
    if (G.ch.mode==='blade' || G.masters.has('MELEE')) { ctx.fillStyle=G.masters.has('MELEE')?'#fde047':'#e2e8f0'; ctx.fillRect(6,-3.5,G.masters.has('MELEE')?58:44,7); }
    else if (G.ch.mode==='gatling') { ctx.fillStyle='#cbd5e1'; ctx.fillRect(8,-5,18,3); ctx.fillRect(8,2,18,3); }
    else if (G.ch.mode!=='command') { ctx.fillStyle='#cbd5e1'; if(G.masters.has('BLAST')){ctx.fillRect(8,-7,26,5);ctx.fillRect(8,2,26,5);} else ctx.fillRect(8,-4,G.ch.mode==='siege'?25:20,8); }
    if (G.masters.has('SUPPORT')) { ctx.save(); ctx.rotate(G.radarAng); ctx.strokeStyle='#7dd3fc'; ctx.beginPath(); ctx.arc(0,0,16,-0.8,0.8); ctx.stroke(); ctx.restore(); }
    ctx.restore();

    G.enemies.forEach(e => {
      ctx.fillStyle = e.boss ? (alien?'#e879f9':'#f43f5e') : (alien?'#8b5cf6':'#ef4444');
      ctx.beginPath(); ctx.arc(e.x,e.y,e.r,0,6.28); ctx.fill();
      if (e.burn>0||e.acid>0) { ctx.strokeStyle='#fb923c'; ctx.lineWidth=2; ctx.stroke(); ctx.lineWidth=1; }
    });
    G.bullets.forEach(b => { ctx.fillStyle=b.boosted?'#e879f9':'#fde047'; ctx.beginPath(); ctx.arc(b.x,b.y,b.r,0,6.28); ctx.fill(); });
    ctx.fillStyle = '#fb7185'; G.eBullets.forEach(b => { ctx.beginPath(); ctx.arc(b.x,b.y,4,0,6.28); ctx.fill(); });
    G.fx.forEach(f => {
      ctx.globalAlpha = Math.max(0, f.life/f.max); ctx.strokeStyle = f.col; ctx.lineWidth = f.t==='slash'?5:3;
      if (f.t==='beam') { ctx.beginPath(); ctx.moveTo(f.x,0); ctx.lineTo(f.x,f.y); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(f.x,f.y,f.r,0,6.28); ctx.stroke(); }
      ctx.lineWidth=1; ctx.globalAlpha=1;
    });
    if (state==='gameover_anim') { ctx.fillStyle='#38bdf8'; ctx.beginPath(); ctx.arc(G.x,podY,10,0,6.28); ctx.fill(); ctx.fillStyle='#f97316'; ctx.fillRect(G.x-4,podY+10,8,16); }
  }

  let last = performance.now();
  function loop(now) { const dt = Math.min(0.05, (now-last)/1000); last = now; update(dt); draw(); requestAnimationFrame(loop); }
  showMenu(); requestAnimationFrame(loop);
})();
