(() => {
  // ===========================================================================
  // Steel Gear Rogue v3.0 — High-Detail Cel-Shaded Armory, Trait Dioramas & Concept Art
  // ===========================================================================

  const EQ_GRADES = [
    { id: 'c',   idx: 0,  label: 'C 일반',  short: 'C',   sPlusShort: 'C',    color: '#cbd5e1', bg: 'linear-gradient(180deg,#334155,#1e293b)', border: '#64748b', mult: 1.00 },
    { id: 'b',   idx: 1,  label: 'B 고급',  short: 'B',   sPlusShort: 'B',    color: '#86efac', bg: 'linear-gradient(180deg,#166534,#052e16)', border: '#22c55e', mult: 1.32 },
    { id: 'a',   idx: 2,  label: 'A 희귀',  short: 'A',   sPlusShort: 'A',    color: '#7dd3fc', bg: 'linear-gradient(180deg,#0369a1,#082f49)', border: '#38bdf8', mult: 1.72 },
    { id: 's',   idx: 3,  label: 'S 에픽',  short: 'S',   sPlusShort: 'S+',   color: '#e9d5ff', bg: 'linear-gradient(180deg,#7e22ce,#3b0764)', border: '#c084fc', mult: 2.25 },
    { id: 's1',  idx: 4,  label: 'S1',      short: 'S1',  sPlusShort: 'S1+',  color: '#f0abfc', bg: 'linear-gradient(180deg,#9333ea,#4a044e)', border: '#d946ef', mult: 2.68 },
    { id: 's2',  idx: 5,  label: 'S2',      short: 'S2',  sPlusShort: 'S2+',  color: '#f5d0fe', bg: 'linear-gradient(180deg,#a21caf,#4a044e)', border: '#e879f9', mult: 3.18 },
    { id: 'ss',  idx: 6,  label: 'SS 전설', short: 'SS',  sPlusShort: 'SS+',  color: '#fef08a', bg: 'linear-gradient(180deg,#d97706,#78350f)', border: '#fbbf24', mult: 3.82 },
    { id: 'ss1', idx: 7,  label: 'SS1',     short: 'SS1', sPlusShort: 'SS1+', color: '#fef08a', bg: 'linear-gradient(180deg,#ea580c,#7c2d12)', border: '#f59e0b', mult: 4.35 },
    { id: 'ss2', idx: 8,  label: 'SS2',     short: 'SS2', sPlusShort: 'SS2+', color: '#fef9c3', bg: 'linear-gradient(180deg,#eab308,#713f12)', border: '#facc15', mult: 4.92 },
    { id: 'ss3', idx: 9,  label: 'SS3',     short: 'SS3', sPlusShort: 'SS3+', color: '#ffffff', bg: 'linear-gradient(180deg,#f59e0b,#78350f)', border: '#fde047', mult: 5.55 },
    { id: 'ur',  idx: 10, label: 'UR 신화', short: 'UR',  sPlusShort: 'UR+',  color: '#ffe4e6', bg: 'linear-gradient(180deg,#e11d48,#4c0519)', border: '#fb7185', mult: 6.45 }
  ];

  const ATTR_THEME = {
    melee:    { bg1: '#2a0f18', bg2: '#dc2626', pri: '#f87171', sec: '#991b1b', glow: '#fef08a', metal: '#cbd5e1', dark: '#1e1b24', mark: 'M9 52l7-7M55 12l-6 6' },
    aoe:      { bg1: '#2b1408', bg2: '#ea580c', pri: '#fb923c', sec: '#9a3412', glow: '#fde047', metal: '#94a3b8', dark: '#1c1917', mark: 'M10 14l4 4M50 50l4 4' },
    debuff:   { bg1: '#0f2412', bg2: '#65a30d', pri: '#a3e635', sec: '#3f6212', glow: '#67e8f9', metal: '#64748b', dark: '#0f172a', mark: 'M12 50c4-3 8 3 12 0' },
    sub:      { bg1: '#0b1e33', bg2: '#0284c7', pri: '#38bdf8', sec: '#075985', glow: '#bae6fd', metal: '#cbd5e1', dark: '#0f172a', mark: 'M8 32h6M50 32h6' },
    mobility: { bg1: '#271e07', bg2: '#ca8a04', pri: '#facc15', sec: '#854d0e', glow: '#fef9c3', metal: '#e2e8f0', dark: '#18181b', mark: 'M10 46l10-4M44 20l10-4' },
    summon:   { bg1: '#1e1035', bg2: '#7e22ce', pri: '#c084fc', sec: '#581c87', glow: '#67e8f9', metal: '#94a3b8', dark: '#130d24', mark: 'M12 14h5v5M47 45h5v5' },
    support:  { bg1: '#07261c', bg2: '#059669', pri: '#34d399', sec: '#065f46', glow: '#fef08a', metal: '#d1fae5', dark: '#061a14', mark: 'M32 7v4M32 53v4' }
  };

  // Rich In-Game Tactical Diorama Frame (Armored Corner Rivets + HUD Reticle Grid + Rim Lighting)
  function frame(bg1, bg2, rim, inner, isTranscend = false) {
    const outerStroke = isTranscend ? '#fde047' : rim;
    return `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1.5" y="1.5" width="61" height="61" rx="12" fill="#070b13" stroke="${outerStroke}" stroke-width="2.8"/>
      <rect x="4.5" y="4.5" width="55" height="55" rx="9.5" fill="${bg1}"/>
      <path d="M5 14C5 8.8 8.8 5 14 5h36c5.2 0 9 3.8 9 9v14c-16 7-38 7-54 0V14z" fill="${bg2}" opacity="0.34"/>
      <circle cx="32" cy="33" r="21" stroke="${bg2}" stroke-opacity="0.22" stroke-width="1" stroke-dasharray="3 3"/>
      <line x1="8" y1="32" x2="56" y2="32" stroke="rgba(255,255,255,0.08)" stroke-width="0.9"/>
      <line x1="32" y1="8" x2="32" y2="56" stroke="rgba(255,255,255,0.08)" stroke-width="0.9"/>
      <path d="M8 13V8h5M51 8h5v5M8 51v5h5M51 56h5v-5" stroke="${outerStroke}" stroke-opacity="0.55" stroke-width="1.4" stroke-linecap="round"/>
      <ellipse cx="32" cy="52" rx="18" ry="4" fill="rgba(0,0,0,0.42)"/>
      ${inner}
      <circle cx="9.5" cy="9.5" r="1.2" fill="rgba(255,255,255,0.42)"/>
      <circle cx="54.5" cy="9.5" r="1.2" fill="rgba(255,255,255,0.42)"/>
      <rect x="5" y="5" width="54" height="54" rx="9" stroke="rgba(255,255,255,0.20)" stroke-width="1.1"/>
    </svg>`;
  }

  // ===========================================================================
  // 42 Distinct Equipment Illustrations (6 Slots × 7 Attributes + Grade & S+ Trim!)
  // ===========================================================================
  function buildEquipArt(slot, attr, gradeIdx = 0, isSPlus = false) {
    const T = ATTR_THEME[attr] || ATTR_THEME.aoe;
    const G = EQ_GRADES[Math.max(0, Math.min(EQ_GRADES.length - 1, gradeIdx || 0))];
    const rim = isSPlus ? '#fde047' : G.border;
    let art = '';

    if (slot === 'weapon') {
      if (attr === 'melee') {
        art = `
          <path d="M12 45l11-11 10 8-11 11-10-8z" fill="#334155" stroke="#090d16" stroke-width="2.2"/>
          <rect x="21" y="26" width="16" height="14" rx="3" transform="rotate(-32 29 33)" fill="${T.sec}" stroke="#090d16" stroke-width="2.2"/>
          <polygon points="27,26 55,9 51,21 33,33" fill="${T.pri}" stroke="#090d16" stroke-width="2"/>
          <polygon points="31,34 57,17 48,31 35,39" fill="${T.glow}" stroke="#090d16" stroke-width="1.7"/>
          <line x1="29" y1="27" x2="52" y2="12" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>
          <circle cx="26" cy="34" r="3.6" fill="${T.glow}" stroke="#090d16" stroke-width="1.5"/>`;
      } else if (attr === 'aoe') {
        art = `
          <path d="M11 47l7-14h19l5 14H11z" fill="#3f3f46" stroke="#090d16" stroke-width="2.2"/>
          <rect x="16" y="25" width="22" height="13" rx="3" fill="${T.sec}" stroke="#090d16" stroke-width="2.2"/>
          <path d="M32 20l22-7 3 9-22 8-3-10z" fill="#64748b" stroke="#090d16" stroke-width="2.2"/>
          <rect x="49" y="11" width="8" height="13" rx="2" transform="rotate(-18 53 17)" fill="${T.pri}" stroke="#090d16" stroke-width="2"/>
          <circle cx="55" cy="15" r="4.5" fill="${T.glow}" opacity="0.88"/>
          <circle cx="24" cy="31" r="3.5" fill="${T.pri}"/>`;
      } else if (attr === 'debuff') {
        art = `
          <rect x="12" y="33" width="22" height="14" rx="4" fill="#1e293b" stroke="#090d16" stroke-width="2.2"/>
          <circle cx="19" cy="27" r="6.5" fill="${T.pri}" stroke="#090d16" stroke-width="2"/>
          <path d="M27 28l24-10 3 7-24 10z" fill="#334155" stroke="#090d16" stroke-width="2"/>
          <path d="M33 23l3 8M39 20l3 8M45 18l3 8" stroke="${T.glow}" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="53" cy="17" r="4" fill="${T.pri}" stroke="#ffffff" stroke-width="1.3"/>`;
      } else if (attr === 'sub') {
        art = `
          <rect x="11" y="29" width="18" height="16" rx="3" fill="${T.sec}" stroke="#090d16" stroke-width="2.2"/>
          <circle cx="20" cy="46" r="6.5" fill="#ca8a04" stroke="#090d16" stroke-width="2"/>
          <line x1="27" y1="28" x2="55" y2="18" stroke="#cbd5e1" stroke-width="3.6" stroke-linecap="round"/>
          <line x1="28" y1="33" x2="56" y2="23" stroke="#94a3b8" stroke-width="3.6" stroke-linecap="round"/>
          <line x1="29" y1="38" x2="57" y2="28" stroke="#cbd5e1" stroke-width="3.6" stroke-linecap="round"/>
          <rect x="44" y="18" width="5" height="15" rx="1.5" transform="rotate(-19 46 25)" fill="${T.pri}" stroke="#090d16" stroke-width="1.6"/>`;
      } else if (attr === 'mobility') {
        art = `
          <polygon points="10,43 26,26 42,29 22,48" fill="${T.sec}" stroke="#090d16" stroke-width="2.2"/>
          <polygon points="22,28 56,14 52,24 27,35" fill="#e2e8f0" stroke="#090d16" stroke-width="2"/>
          <polygon points="16,24 38,21 27,30" fill="${T.pri}" stroke="#090d16" stroke-width="1.8"/>
          <path d="M9 49l9-4-4 7z" fill="${T.glow}"/>`;
      } else if (attr === 'summon') {
        art = `
          <rect x="13" y="30" width="24" height="15" rx="3" fill="${T.sec}" stroke="#090d16" stroke-width="2.2"/>
          <rect x="33" y="25" width="21" height="9" rx="2" fill="#475569" stroke="#090d16" stroke-width="2"/>
          <polygon points="25,13 38,21 25,24 14,21" fill="${T.pri}" stroke="#090d16" stroke-width="1.9"/>
          <circle cx="25" cy="19" r="3" fill="${T.glow}"/>
          <circle cx="49" cy="29.5" r="2.6" fill="${T.glow}"/>`;
      } else {
        art = `
          <rect x="13" y="29" width="21" height="16" rx="4" fill="${T.sec}" stroke="#090d16" stroke-width="2.2"/>
          <rect x="31" y="25" width="21" height="8" rx="3" fill="#cbd5e1" stroke="#090d16" stroke-width="2"/>
          <ellipse cx="42" cy="29" rx="4" ry="9" fill="none" stroke="${T.pri}" stroke-width="2.4"/>
          <ellipse cx="50" cy="29" rx="3" ry="7" fill="none" stroke="${T.glow}" stroke-width="2.2"/>
          <path d="M20 33h6M23 30v6" stroke="${T.glow}" stroke-width="2.4" stroke-linecap="round"/>`;
      }
    } else if (slot === 'optics') {
      art = `
        <rect x="12" y="18" width="40" height="28" rx="8" fill="#1e293b" stroke="#090d16" stroke-width="2.4"/>
        <rect x="16" y="13" width="14" height="6" rx="2" fill="${T.sec}" stroke="#090d16" stroke-width="1.8"/>
        <circle cx="34" cy="32" r="11.5" fill="#090d16" stroke="${T.metal}" stroke-width="2.4"/>
        <circle cx="34" cy="32" r="8" fill="${T.sec}"/>
        <circle cx="34" cy="32" r="4.5" fill="${T.pri}"/>
        <path d="M34 22v4M34 38v4M24 32h4M40 32h4" stroke="${T.glow}" stroke-width="1.6" stroke-linecap="round"/>
        <circle cx="31" cy="29" r="2.2" fill="#ffffff"/>
        <circle cx="19" cy="27" r="2.8" fill="${T.pri}"/>`;
    } else if (slot === 'servo') {
      art = `
        <circle cx="32" cy="32" r="18" fill="#334155" stroke="#090d16" stroke-width="2.4"/>
        <circle cx="32" cy="32" r="12.5" fill="${T.sec}" stroke="${T.pri}" stroke-width="2"/>
        <path d="M32 11v6M32 47v6M11 32h6M47 32h6M18 18l4 4M42 42l4 4M46 18l-4 4M22 42l-4 4" stroke="${T.metal}" stroke-width="3.2" stroke-linecap="round"/>
        <rect x="12" y="42" width="14" height="8" rx="2.5" transform="rotate(-25 19 46)" fill="${T.pri}" stroke="#090d16" stroke-width="1.8"/>
        <circle cx="32" cy="32" r="5.5" fill="${T.glow}" stroke="#090d16" stroke-width="1.8"/>`;
    } else if (slot === 'armor') {
      art = `
        <path d="M32 10l19 7v14c0 12.5-8.2 20.5-19 24-10.8-3.5-19-11.5-19-24V17l19-7z" fill="${T.sec}" stroke="#090d16" stroke-width="2.5"/>
        <path d="M32 15l14 5.2v10.5c0 9.4-5.8 15.6-14 18.5-8.2-2.9-14-9.1-14-18.5V20.2L32 15z" fill="#334155" stroke="${T.pri}" stroke-width="1.8"/>
        <polygon points="32,20 40,28 32,42 24,28" fill="${T.pri}" stroke="#090d16" stroke-width="1.6"/>
        <circle cx="32" cy="29" r="3.4" fill="${T.glow}"/>`;
    } else if (slot === 'reactor') {
      art = `
        <polygon points="32,10 50,20 50,44 32,54 14,44 14,20" fill="#1e293b" stroke="#090d16" stroke-width="2.5"/>
        <circle cx="32" cy="32" r="13" fill="${T.sec}" stroke="${T.pri}" stroke-width="2.2"/>
        <ellipse cx="32" cy="32" rx="15" ry="6" transform="rotate(32 32 32)" fill="none" stroke="${T.glow}" stroke-width="1.8"/>
        <ellipse cx="32" cy="32" rx="15" ry="6" transform="rotate(-32 32 32)" fill="none" stroke="${T.pri}" stroke-width="1.8"/>
        <circle cx="32" cy="32" r="5.5" fill="${T.glow}"/>
        <circle cx="32" cy="32" r="2.6" fill="#ffffff"/>`;
    } else {
      // treads (강화 궤도)
      art = `
        <rect x="9" y="21" width="46" height="23" rx="11.5" fill="#1e293b" stroke="#090d16" stroke-width="2.6"/>
        <rect x="13" y="25" width="38" height="15" rx="7.5" fill="${T.sec}" stroke="${T.pri}" stroke-width="1.6"/>
        <circle cx="20" cy="32.5" r="6" fill="#cbd5e1" stroke="#090d16" stroke-width="2"/>
        <circle cx="32" cy="32.5" r="5.2" fill="${T.pri}" stroke="#090d16" stroke-width="2"/>
        <circle cx="44" cy="32.5" r="6" fill="#cbd5e1" stroke="#090d16" stroke-width="2"/>
        <path d="M16 19h5M26 19h5M36 19h5M44 19h4M16 46h5M26 46h5M36 46h5" stroke="${T.glow}" stroke-width="2.4" stroke-linecap="round"/>`;
    }

    const sPlusCrest = isSPlus
      ? `<polygon points="52,6 54,11 59,12 55,15 56,20 52,17 48,20 49,15 45,12 50,11" fill="#fde047" stroke="#090d16" stroke-width="1.1"/>`
      : '';
    const gradePip = `<rect x="7" y="49" width="16" height="8" rx="3" fill="#090d16" stroke="${rim}" stroke-width="1.2"/>
      <text x="15" y="55.3" text-anchor="middle" fill="${G.color}" font-size="6.8" font-weight="900" font-family="sans-serif">${isSPlus && gradeIdx >= 3 ? G.sPlusShort : G.short}</text>`;

    return `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1.5" y="1.5" width="61" height="61" rx="12" fill="#080c14" stroke="${rim}" stroke-width="${isSPlus ? '3.2' : '2.6'}"/>
      <rect x="4.5" y="4.5" width="55" height="55" rx="9.5" fill="${T.bg1}"/>
      <path d="M5 14C5 9 9 5 14 5h36c5 0 9 4 9 9v14c-18 7-36 7-54 0V14z" fill="${T.bg2}" opacity="0.38"/>
      <path d="${T.mark}" stroke="${T.pri}" stroke-opacity="0.45" stroke-width="1.8" stroke-linecap="round"/>
      <ellipse cx="32" cy="51" rx="18" ry="3.8" fill="rgba(0,0,0,0.45)"/>
      ${art}
      ${sPlusCrest}
      ${gradePip}
    </svg>`;
  }

  function equipIconHtml(slot, attr = 'aoe', gradeIdx = 0, isSPlus = false, size = 36) {
    const svg = buildEquipArt(slot, attr || 'aoe', gradeIdx, isSPlus);
    return `<span class="sgr-ico" style="width:${size}px;height:${size}px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;filter:drop-shadow(0 2px 5px rgba(0,0,0,0.55))">${svg}</span>`;
  }

  // ===========================================================================
  // 63 High-Detail In-Game Cel-Shaded Trait Dioramas + Chassis & UI Icons
  // ===========================================================================
  const SVGS = {
    weapon:  buildEquipArt('weapon', 'aoe', 3, false),
    optics:  buildEquipArt('optics', 'sub', 3, false),
    servo:   buildEquipArt('servo', 'summon', 3, false),
    armor:   buildEquipArt('armor', 'support', 3, false),
    reactor: buildEquipArt('reactor', 'debuff', 3, false),
    treads:  buildEquipArt('treads', 'mobility', 3, false),

    // Chassis Square Avatars (13 Models across Normal / Rare / Epic / Legend)
    cannon: frame('#1a2e1a', '#4ade80', '#65a30d', `<rect x="13" y="31" width="38" height="16" rx="5" fill="#3f6212" stroke="#090d16" stroke-width="2.4"/><rect x="20" y="21" width="20" height="12" rx="3" fill="#4d7c0f" stroke="#090d16" stroke-width="2.2"/><rect x="37" y="24" width="18" height="5" rx="2" fill="#94a3b8" stroke="#090d16" stroke-width="2"/><circle cx="26" cy="27" r="2.5" fill="#4ade80"/>`),
    rhino_bastion: frame('#1e293b', '#f59e0b', '#38bdf8', `<path d="M10 47l5-15h34l4 15H10z" fill="#475569" stroke="#090d16" stroke-width="2.4"/><path d="M48 28l8 20-8 2z" fill="#f59e0b" stroke="#090d16" stroke-width="2"/><rect x="18" y="19" width="23" height="12" rx="3" fill="#64748b" stroke="#090d16" stroke-width="2.2"/><rect x="38" y="22" width="17" height="6" rx="2" fill="#cbd5e1" stroke="#090d16" stroke-width="2"/>`),
    shark: frame('#091326', '#1e40af', '#38bdf8', `<path d="M10 38c6-12 28-14 43-5-4 11-18 15-43 12z" fill="#172554" stroke="#090d16" stroke-width="2.4"/><polygon points="25,14 35,25 22,25" fill="#1e3a8a" stroke="#090d16" stroke-width="2"/><path d="M35 37l4 4 4-4 4 4 3-3" stroke="#ffffff" stroke-width="2.2" fill="#dc2626"/><circle cx="43" cy="30" r="2.6" fill="#ef4444"/>`),
    wolfhound: frame('#0f172a', '#38bdf8', '#93c5fd', `<polygon points="11,43 22,26 48,28 55,39 14,46" fill="#cbd5e1" stroke="#090d16" stroke-width="2.3"/><polygon points="24,15 32,26 20,26" fill="#0284c7" stroke="#090d16" stroke-width="2"/><rect x="34" y="21" width="21" height="5" rx="2" fill="#38bdf8" stroke="#090d16" stroke-width="1.8"/><circle cx="44" cy="33" r="2.5" fill="#38bdf8"/>`),
    scorpion_king: frame('#271a09', '#f59e0b', '#fbbf24', `<rect x="15" y="33" width="32" height="13" rx="4" fill="#b45309" stroke="#090d16" stroke-width="2.3"/><path d="M18 33C10 22 18 11 33 13l4 4" stroke="#f59e0b" stroke-width="4.5" stroke-linecap="round"/><circle cx="38" cy="17" r="4" fill="#a3e635"/><path d="M47 36l9-5-3 9z" fill="#fde047"/>`),
    goliath_carrier: frame('#0c1e35', '#0284c7', '#38bdf8', `<rect x="9" y="31" width="46" height="15" rx="3" fill="#1e3a5f" stroke="#090d16" stroke-width="2.4"/><line x1="13" y1="35" x2="51" y2="35" stroke="#38bdf8" stroke-width="2" stroke-dasharray="4 3"/><rect x="20" y="19" width="16" height="12" rx="2" fill="#334155" stroke="#090d16" stroke-width="2"/><polygon points="44,16 54,22 44,24" fill="#fde047"/>`),
    salamander: frame('#2c0b0e', '#ea580c', '#fb923c', `<rect x="12" y="31" width="38" height="16" rx="5" fill="#991b1b" stroke="#090d16" stroke-width="2.4"/><circle cx="20" cy="24" r="5" fill="#fb923c" stroke="#090d16" stroke-width="1.8"/><circle cx="31" cy="24" r="5" fill="#fb923c" stroke="#090d16" stroke-width="1.8"/><path d="M40 27h14l3 7H40z" fill="#fde047" stroke="#090d16" stroke-width="1.8"/>`),
    stealth_phantom: frame('#09090b', '#7e22ce', '#c084fc', `<polygon points="8,41 26,21 56,35 28,48" fill="#18181b" stroke="#c084fc" stroke-width="2.2"/><polygon points="26,26 49,35 28,41" fill="#581c87"/><line x1="32" y1="31" x2="56" y2="27" stroke="#e879f9" stroke-width="3"/>`),
    aegis_paladin: frame('#1e2433', '#fbbf24', '#fef08a', `<rect x="13" y="31" width="38" height="15" rx="4" fill="#f8fafc" stroke="#090d16" stroke-width="2.3"/><path d="M32 13l12 6v10c0 7-5 12-12 14-7-2-12-7-12-14V19z" fill="#fbbf24" stroke="#090d16" stroke-width="2"/><path d="M32 18v16M25 25h14" stroke="#ffffff" stroke-width="2.6"/>`),
    nemesis_prime: frame('#1c0824', '#e11d48', '#fde047', `<polygon points="10,42 22,25 44,25 54,42 32,49" fill="#18181b" stroke="#f43f5e" stroke-width="2.2"/><polygon points="14,14 22,24 12,24" fill="#e11d48"/><polygon points="50,14 52,24 42,24" fill="#e11d48"/><circle cx="32" cy="34" r="5.5" fill="#fde047"/>`),
    astral_dragon: frame('#06283d', '#06b6d4', '#fde047', `<path d="M11 43c8-16 26-22 42-14-6 14-20 20-42 18z" fill="#0e7490" stroke="#fde047" stroke-width="2.2"/><polygon points="14,15 32,25 18,31" fill="#22d3ee"/><polygon points="36,15 53,18 44,29" fill="#fde047"/><circle cx="45" cy="28" r="3.5" fill="#fef08a"/>`),
    chronos_titan: frame('#0f172a', '#38bdf8', '#fde047', `<rect x="12" y="33" width="40" height="14" rx="4" fill="#e2e8f0" stroke="#090d16" stroke-width="2.2"/><circle cx="32" cy="24" r="12" fill="none" stroke="#fde047" stroke-width="2.6"/><circle cx="32" cy="24" r="7" fill="#0284c7"/><path d="M32 18v6l4 3" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>`),
    omega_seraphim: frame('#230712', '#f43f5e', '#fde047', `<polygon points="7,18 27,29 13,37" fill="#fde047"/><polygon points="57,18 37,29 51,37" fill="#fde047"/><polygon points="10,32 28,34 16,47" fill="#fb7185"/><polygon points="54,32 36,34 48,47" fill="#fb7185"/><circle cx="32" cy="31" r="8.5" fill="#ffffff" stroke="#f43f5e" stroke-width="2.4"/>`),

    // General UI Icons
    dna_key:  frame('#2e1065', '#f59e0b', '#fde047', `<path d="M22 12c0 10 20 10 20 20s-20 10-20 20M42 12c0 10-20 10-20 20s20 10 20 20" stroke="#fde047" stroke-width="3.2" stroke-linecap="round"/><line x1="23" y1="20" x2="41" y2="20" stroke="#38bdf8" stroke-width="2.4"/><line x1="23" y1="44" x2="41" y2="44" stroke="#f43f5e" stroke-width="2.4"/>`),
    dna_stat: frame('#0f172a', '#38bdf8', '#0284c7', `<path d="M22 13c0 9 20 9 20 19s-20 10-20 19M42 13c0 9-20 9-20 19s20 10 20 19" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="32" r="5" fill="#4ade80"/>`),
    heal:     frame('#064e3b', '#34d399', '#10b981', `<rect x="14" y="14" width="36" height="36" rx="8" fill="#059669" stroke="#090d16" stroke-width="2.4"/><path d="M28 20h8v8h8v8h-8v8h-8v-8h-8v-8h8z" fill="#ffffff"/>`),
    crate:    frame('#451a03', '#f59e0b', '#fbbf24', `<rect x="13" y="17" width="38" height="31" rx="5" fill="#b45309" stroke="#090d16" stroke-width="2.5"/><path d="M13 28h38M32 17v31" stroke="#fde047" stroke-width="3.2"/><rect x="27" y="24" width="10" height="8" rx="2" fill="#fef08a" stroke="#090d16" stroke-width="1.8"/>`),
    relic:    frame('#1e1b4b', '#a855f7', '#c084fc', `<polygon points="32,10 48,26 32,54 16,26" fill="#c084fc" stroke="#090d16" stroke-width="2.4"/><polygon points="32,14 42,26 32,47" fill="#f3e8ff" opacity="0.55"/>`),

    // ================= 28 High-Detail Attack Weapon Diorama Artworks =================
    blade: frame('#172554', '#38bdf8', '#0284c7', `
      <path d="M14 47c8-18 20-29 38-35-4 17-15 30-31 38z" fill="rgba(56,189,248,0.32)"/>
      <rect x="11" y="42" width="15" height="9" rx="2" transform="rotate(-38 18 46)" fill="#334155" stroke="#090d16" stroke-width="2.2"/>
      <polygon points="21,37 53,10 48,23 27,43" fill="#38bdf8" stroke="#090d16" stroke-width="2.2"/>
      <line x1="23" y1="37" x2="50" y2="13" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="22" cy="40" r="3.5" fill="#fde047" stroke="#090d16" stroke-width="1.5"/>`),
    orbital_saw: frame('#1e293b', '#f43f5e', '#94a3b8', `
      <circle cx="32" cy="32" r="20" stroke="#38bdf8" stroke-width="1.8" stroke-dasharray="5 3"/>
      <polygon points="32,10 37,18 46,15 44,24 53,29 45,35 49,44 40,44 36,53 30,46 21,51 21,42 12,39 18,31 13,22 22,21" fill="#e2e8f0" stroke="#090d16" stroke-width="2"/>
      <circle cx="32" cy="32" r="9" fill="#be123c" stroke="#090d16" stroke-width="2.2"/>
      <circle cx="32" cy="32" r="4" fill="#fde047"/>`),
    chain_flail: frame('#2a1215', '#fb923c', '#f87171', `
      <path d="M13 48c6-8 12-12 19-14" stroke="#94a3b8" stroke-width="3.6" stroke-dasharray="3 3" stroke-linecap="round"/>
      <circle cx="38" cy="27" r="13" fill="#334155" stroke="#090d16" stroke-width="2.4"/>
      <polygon points="38,9 41,16 35,16" fill="#fde047"/><polygon points="56,27 49,30 49,24" fill="#fde047"/>
      <polygon points="38,45 41,38 35,38" fill="#fde047"/><polygon points="20,27 27,30 27,24" fill="#fde047"/>
      <circle cx="35" cy="24" r="4.5" fill="#fb923c"/>`),
    seismic_hammer: frame('#291809', '#f59e0b', '#ef4444', `
      <ellipse cx="32" cy="48" rx="19" ry="5" stroke="#fb923c" stroke-width="2.2" fill="rgba(251,146,60,0.22)"/>
      <rect x="29" y="13" width="6" height="28" rx="2" fill="#94a3b8" stroke="#090d16" stroke-width="2"/>
      <rect x="15" y="18" width="34" height="15" rx="3" fill="#475569" stroke="#090d16" stroke-width="2.4"/>
      <rect x="15" y="23" width="34" height="5" fill="#f59e0b"/>
      <path d="M14 48l6-5M50 48l-6-5" stroke="#fde047" stroke-width="2.4" stroke-linecap="round"/>`),
    he_cannon: frame('#2b1409', '#fb923c', '#ea580c', `
      <rect x="11" y="34" width="21" height="14" rx="3" fill="#475569" stroke="#090d16" stroke-width="2.4"/>
      <path d="M27 29l22-11 4 9-22 11z" fill="#94a3b8" stroke="#090d16" stroke-width="2.4"/>
      <circle cx="51" cy="19" r="7.5" fill="#f97316"/>
      <polygon points="51,9 54,16 61,19 54,22 51,29 48,22 41,19 48,16" fill="#fef08a"/>`),
    missile: frame('#2a1019', '#f43f5e', '#fb923c', `
      <path d="M12 49c7-9 15-15 23-19" stroke="#fb923c" stroke-width="3.5" stroke-linecap="round"/>
      <g transform="rotate(-38 35 28)">
        <rect x="28" y="18" width="14" height="24" rx="5" fill="#f8fafc" stroke="#090d16" stroke-width="2.3"/>
        <path d="M28 23h14" stroke="#ef4444" stroke-width="4"/>
        <polygon points="28,36 21,44 28,42" fill="#ef4444" stroke="#090d16" stroke-width="1.6"/>
        <polygon points="42,36 49,44 42,42" fill="#ef4444" stroke="#090d16" stroke-width="1.6"/>
      </g>`),
    cluster_mortar: frame('#291509', '#fb923c', '#f59e0b', `
      <rect x="12" y="43" width="22" height="8" rx="2" fill="#334155" stroke="#090d16" stroke-width="2.2"/>
      <path d="M17 43l11-22 9 4-11 22z" fill="#64748b" stroke="#090d16" stroke-width="2.4"/>
      <circle cx="43" cy="17" r="4.2" fill="#fb923c" stroke="#090d16" stroke-width="1.5"/>
      <circle cx="51" cy="25" r="3.6" fill="#fde047" stroke="#090d16" stroke-width="1.5"/>
      <circle cx="48" cy="36" r="3.6" fill="#f97316" stroke="#090d16" stroke-width="1.5"/>`),
    flak_burst: frame('#27170a', '#facc15', '#fb923c', `
      <rect x="10" y="30" width="18" height="14" rx="3" fill="#475569" stroke="#090d16" stroke-width="2.3"/>
      <line x1="27" y1="33" x2="48" y2="17" stroke="#fde047" stroke-width="3" stroke-linecap="round"/>
      <line x1="28" y1="37" x2="53" y2="32" stroke="#fb923c" stroke-width="3" stroke-linecap="round"/>
      <line x1="27" y1="41" x2="49" y2="48" stroke="#fde047" stroke-width="3" stroke-linecap="round"/>
      <circle cx="50" cy="17" r="3.5" fill="#ffffff"/><circle cx="54" cy="32" r="3.5" fill="#fef08a"/><circle cx="50" cy="48" r="3.5" fill="#ffffff"/>`),
    lightning: frame('#0c1e3a', '#38bdf8', '#a855f7', `
      <circle cx="32" cy="32" r="18" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="2"/>
      <polygon points="36,8 19,33 31,33 26,56 47,28 34,28" fill="#7dd3fc" stroke="#090d16" stroke-width="2.2"/>
      <polygon points="35,13 23,31 32,31 29,49 43,30 33,30" fill="#fef08a"/>`),
    molotov: frame('#2a1208', '#f97316', '#ef4444', `
      <ellipse cx="32" cy="48" rx="19" ry="5.5" fill="#ea580c" opacity="0.55"/>
      <path d="M32 11c8 10 15 17 13 28-2 8-10 12-16 11-8-1-12-8-10-16 2-8 9-12 13-23z" fill="#f97316" stroke="#090d16" stroke-width="2.2"/>
      <path d="M33 23c5 6 7 11 6 17-1 5-5 7-9 6-4-1-6-5-5-9 1-5 5-8 8-14z" fill="#fef08a"/>`),
    cryo_thrower: frame('#082338', '#38bdf8', '#67e8f9', `
      <rect x="10" y="30" width="18" height="13" rx="3" fill="#0284c7" stroke="#090d16" stroke-width="2.2"/>
      <polygon points="28,33 54,18 54,48 28,39" fill="rgba(103,232,249,0.45)"/>
      <polygon points="43,18 47,28 56,32 47,36 43,46 39,36 30,32 39,28" fill="#e0f2fe" stroke="#0284c7" stroke-width="1.6"/>`),
    acid_sprayer: frame('#0d2612', '#84cc16', '#4ade80', `
      <circle cx="22" cy="36" r="11" fill="#4d7c0f" stroke="#090d16" stroke-width="2.3"/>
      <circle cx="22" cy="36" r="6" fill="#bef264"/>
      <rect x="31" y="28" width="15" height="7" rx="2" fill="#334155" stroke="#090d16" stroke-width="2"/>
      <circle cx="51" cy="24" r="4" fill="#a3e635"/><circle cx="54" cy="35" r="5" fill="#84cc16"/><circle cx="48" cy="45" r="3.5" fill="#bef264"/>`),
    gatling: frame('#0c1e33', '#38bdf8', '#0284c7', `
      <rect x="10" y="25" width="16" height="18" rx="3" fill="#334155" stroke="#090d16" stroke-width="2.3"/>
      <line x1="26" y1="27" x2="53" y2="27" stroke="#cbd5e1" stroke-width="3.2"/>
      <line x1="26" y1="33" x2="55" y2="33" stroke="#94a3b8" stroke-width="3.2"/>
      <line x1="26" y1="39" x2="53" y2="39" stroke="#cbd5e1" stroke-width="3.2"/>
      <rect x="42" y="24" width="5" height="18" rx="1.5" fill="#38bdf8" stroke="#090d16" stroke-width="1.6"/>
      <polygon points="55,30 61,33 55,36" fill="#fde047"/>`),
    drill: frame('#0f172a', '#22d3ee', '#38bdf8', `
      <g transform="rotate(-32 32 32)">
        <polygon points="32,8 44,38 20,38" fill="#38bdf8" stroke="#090d16" stroke-width="2.3"/>
        <path d="M24 30l16-4M22 36l20-5M27 22l10-3" stroke="#fef08a" stroke-width="2.4"/>
        <rect x="25" y="38" width="14" height="12" rx="2" fill="#334155" stroke="#090d16" stroke-width="2"/>
      </g>`),
    twin_autocannon: frame('#0c1b2e', '#60a5fa', '#38bdf8', `
      <rect x="11" y="26" width="17" height="18" rx="3" fill="#1e3a8a" stroke="#090d16" stroke-width="2.3"/>
      <rect x="27" y="25" width="27" height="6" rx="2" fill="#cbd5e1" stroke="#090d16" stroke-width="2"/>
      <rect x="27" y="36" width="27" height="6" rx="2" fill="#cbd5e1" stroke="#090d16" stroke-width="2"/>
      <circle cx="56" cy="28" r="3" fill="#fde047"/><circle cx="56" cy="39" r="3" fill="#fde047"/>`),
    ricochet_disc: frame('#0b2239', '#22d3ee', '#06b6d4', `
      <polyline points="12,48 28,20 52,34 34,52" fill="none" stroke="#fde047" stroke-width="2.2" stroke-dasharray="3 3"/>
      <circle cx="32" cy="28" r="13" fill="#0284c7" stroke="#090d16" stroke-width="2.3"/>
      <circle cx="32" cy="28" r="7" fill="#bae6fd"/>
      <circle cx="32" cy="28" r="2.8" fill="#ffffff"/>`),
    boomerang: frame('#261d07', '#facc15', '#eab308', `
      <path d="M15 44C17 20 27 14 50 17c-4 9-12 11-23 12-4 5-5 11-4 19z" fill="#facc15" stroke="#090d16" stroke-width="2.4"/>
      <circle cx="36" cy="34" r="10" stroke="#38bdf8" stroke-width="2" stroke-dasharray="4 3"/>`),
    shock_dash: frame('#271c06', '#fde047', '#f59e0b', `
      <path d="M14 20c12 4 20 12 20 12s-8 8-20 12" fill="none" stroke="#fb923c" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M26 14c15 6 24 18 24 18s-9 12-24 18" fill="none" stroke="#fef08a" stroke-width="4" stroke-linecap="round"/>`),
    afterburner_trail: frame('#2a1306', '#fb923c', '#facc15', `
      <rect x="32" y="18" width="20" height="16" rx="4" fill="#334155" stroke="#090d16" stroke-width="2.3"/>
      <path d="M33 24L10 36l16 11 10-13z" fill="#f97316"/>
      <path d="M33 26L17 36l10 6 7-10z" fill="#fef08a"/>`),
    arc_whip: frame('#211036', '#e879f9', '#facc15', `
      <path d="M13 49C16 27 32 39 49 14" fill="none" stroke="#e879f9" stroke-width="5" stroke-linecap="round"/>
      <path d="M13 49C16 27 32 39 49 14" fill="none" stroke="#fef08a" stroke-width="2" stroke-linecap="round"/>
      <circle cx="49" cy="14" r="4.5" fill="#ffffff"/>`),
    drone: frame('#1d1033', '#c084fc', '#a855f7', `
      <polygon points="32,14 52,32 38,35 32,48 26,35 12,32" fill="#e2e8f0" stroke="#090d16" stroke-width="2.3"/>
      <circle cx="32" cy="29" r="5.5" fill="#a855f7" stroke="#090d16" stroke-width="1.8"/>
      <circle cx="32" cy="29" r="2.3" fill="#67e8f9"/>`),
    turret_pod: frame('#1b1130', '#a855f7', '#c084fc', `
      <path d="M15 49l6-14h22l6 14H15z" fill="#334155" stroke="#090d16" stroke-width="2.4"/>
      <rect x="20" y="21" width="22" height="14" rx="4" fill="#7e22ce" stroke="#090d16" stroke-width="2.3"/>
      <rect x="40" y="25" width="15" height="5.5" rx="2" fill="#cbd5e1" stroke="#090d16" stroke-width="1.8"/>
      <circle cx="29" cy="28" r="3.2" fill="#fde047"/>`),
    mine_layer: frame('#23112b', '#fb7185', '#c084fc', `
      <ellipse cx="32" cy="36" rx="18" ry="11" fill="#334155" stroke="#090d16" stroke-width="2.5"/>
      <circle cx="32" cy="33" r="6.5" fill="#ef4444" stroke="#090d16" stroke-width="1.8"/>
      <circle cx="32" cy="33" r="2.6" fill="#fef08a"/>
      <path d="M16 28l-5-5M48 28l5-5M32 21v-6" stroke="#fde047" stroke-width="2.4" stroke-linecap="round"/>`),
    hover_sentinel: frame('#161336', '#818cf8', '#38bdf8', `
      <polygon points="32,10 47,26 32,42 17,26" fill="#6366f1" stroke="#090d16" stroke-width="2.3"/>
      <circle cx="32" cy="26" r="5.5" fill="#67e8f9"/>
      <line x1="32" y1="42" x2="53" y2="52" stroke="#38bdf8" stroke-width="3.2" stroke-linecap="round"/>`),
    forcefield: frame('#06291e', '#34d399', '#10b981', `
      <circle cx="32" cy="32" r="19" fill="rgba(16,185,129,0.22)" stroke="#34d399" stroke-width="2.8"/>
      <polygon points="32,17 45,24 45,40 32,47 19,40 19,24" fill="none" stroke="#a7f3d0" stroke-width="2"/>
      <circle cx="32" cy="32" r="5.5" fill="#fef08a"/>`),
    laser: frame('#08261f', '#fde047', '#34d399', `
      <rect x="27" y="7" width="10" height="39" fill="#fde047"/>
      <rect x="30" y="7" width="4" height="39" fill="#ffffff"/>
      <ellipse cx="32" cy="48" rx="18" ry="6" fill="#f59e0b" stroke="#fef08a" stroke-width="2"/>`),
    emp_nova: frame('#082330', '#38bdf8', '#2dd4bf', `
      <circle cx="32" cy="32" r="19" fill="none" stroke="#38bdf8" stroke-width="3" stroke-dasharray="6 3"/>
      <circle cx="32" cy="32" r="10" fill="#0284c7" stroke="#bae6fd" stroke-width="2"/>
      <path d="M32 10v8M32 46v8M10 32h8M46 32h8" stroke="#fde047" stroke-width="2.6" stroke-linecap="round"/>`),
    nano_swarm: frame('#06291c', '#4ade80', '#10b981', `
      <circle cx="32" cy="32" r="9" fill="#10b981" stroke="#090d16" stroke-width="2"/>
      <path d="M29 32h6M32 29v6" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="16" cy="20" r="4" fill="#4ade80"/><circle cx="48" cy="19" r="4" fill="#a7f3d0"/>
      <circle cx="17" cy="45" r="4" fill="#a7f3d0"/><circle cx="47" cy="45" r="4" fill="#4ade80"/>`),

    // ================= 28 High-Detail Support Module Diorama Artworks =================
    sup_maxhp:        frame('#261018', '#f87171', '#16a34a', `<rect x="13" y="15" width="38" height="34" rx="7" fill="#334155" stroke="#090d16" stroke-width="2.4"/><path d="M27 22h10v6h6v10h-6v6H27v-6h-6V28h6z" fill="#4ade80" stroke="#090d16" stroke-width="1.6"/>`),
    sup_melee:        frame('#291218', '#fb7185', '#ef4444', `<polygon points="15,47 34,14 49,23 28,51" fill="#f43f5e" stroke="#090d16" stroke-width="2.3"/><path d="M22 20l22 14" stroke="#fde047" stroke-width="3" stroke-linecap="round"/>`),
    sup_knock:        frame('#281414', '#fb923c', '#f87171', `<rect x="11" y="24" width="21" height="16" rx="3" fill="#64748b" stroke="#090d16" stroke-width="2.3"/><path d="M32 32h18M43 23l10 9-10 9" stroke="#fde047" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`),
    sup_berserk:      frame('#300c12', '#ef4444', '#fb923c', `<path d="M32 10c9 9 16 17 14 28-2 8-8 13-14 13s-12-5-14-13c-2-11 5-19 14-28z" fill="#dc2626" stroke="#090d16" stroke-width="2.3"/><circle cx="32" cy="36" r="6.5" fill="#fde047"/>`),
    sup_aoe:          frame('#2b1508', '#fb923c', '#f97316', `<circle cx="32" cy="32" r="17" fill="rgba(249,115,22,0.28)" stroke="#fb923c" stroke-width="2.6"/><path d="M32 11v8M32 45v8M11 32h8M45 32h8" stroke="#fde047" stroke-width="2.8" stroke-linecap="round"/><circle cx="32" cy="32" r="6" fill="#fde047"/>`),
    sup_blast:        frame('#2c1308', '#f97316', '#fbbf24', `<polygon points="32,9 38,23 53,21 43,32 52,45 37,42 32,55 27,42 12,45 21,32 11,21 26,23" fill="#fb923c" stroke="#090d16" stroke-width="2"/><circle cx="32" cy="32" r="7" fill="#fef08a"/>`),
    sup_shrapnel:     frame('#281608', '#fbbf24', '#f97316', `<polygon points="20,16 33,23 23,33" fill="#fde047" stroke="#090d16" stroke-width="1.8"/><polygon points="46,18 49,33 36,27" fill="#fb923c" stroke="#090d16" stroke-width="1.8"/><polygon points="24,48 39,38 38,52" fill="#fde047" stroke="#090d16" stroke-width="1.8"/>`),
    sup_overpressure: frame('#2a120a', '#ef4444', '#fde047', `<circle cx="32" cy="34" r="16" fill="#1e293b" stroke="#fb923c" stroke-width="2.6"/><path d="M32 34L43 22" stroke="#ef4444" stroke-width="3.4" stroke-linecap="round"/><circle cx="32" cy="34" r="4" fill="#fde047"/>`),
    sup_vuln:         frame('#11240e', '#a3e635', '#84cc16', `<path d="M32 11l16 7v13c0 10-7 17-16 21-9-4-16-11-16-21V18z" fill="#3f6212" stroke="#090d16" stroke-width="2.3"/><path d="M36 16L25 33h9l-5 15" stroke="#fde047" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`),
    sup_scrap:        frame('#0f2414', '#4ade80', '#eab308', `<circle cx="32" cy="32" r="17" fill="#14532d" stroke="#4ade80" stroke-width="2.4"/><line x1="32" y1="32" x2="46" y2="21" stroke="#fde047" stroke-width="2.6"/><circle cx="41" cy="25" r="3" fill="#fde047"/><circle cx="24" cy="39" r="2.5" fill="#86efac"/>`),
    sup_frostbite:    frame('#082336', '#67e8f9', '#38bdf8', `<path d="M32 10v44M13 21l38 22M51 21L13 43" stroke="#bae6fd" stroke-width="3" stroke-linecap="round"/><polygon points="32,22 41,32 32,42 23,32" fill="#38bdf8" stroke="#ffffff" stroke-width="1.5"/>`),
    sup_corrode:      frame('#12260e', '#a3e635', '#4ade80', `<path d="M25 12h14v10l10 21a5 5 0 0 1-4.5 7h-25A5 5 0 0 1 15 43l10-21V12z" fill="#365314" stroke="#090d16" stroke-width="2.3"/><path d="M18 39h28l3 7H15z" fill="#a3e635"/>`),
    sup_pierce:       frame('#0a1f35', '#38bdf8', '#0284c7', `<rect x="29" y="12" width="6" height="40" rx="2" fill="#94a3b8"/><line x1="10" y1="32" x2="54" y2="32" stroke="#fde047" stroke-width="4" stroke-linecap="round"/><polygon points="55,32 45,25 45,39" fill="#38bdf8"/>`),
    sup_projspd:      frame('#0b1e36', '#67e8f9', '#38bdf8', `<polygon points="14,20 34,32 14,44" fill="#0284c7"/><polygon points="28,20 48,32 28,44" fill="#38bdf8"/><polygon points="40,22 56,32 40,42" fill="#fef08a"/>`),
    sup_caliber:      frame('#0e1e33', '#fbbf24', '#38bdf8', `<rect x="23" y="25" width="18" height="25" rx="3" fill="#d97706" stroke="#090d16" stroke-width="2.3"/><path d="M23 25l9-14 9 14z" fill="#cbd5e1" stroke="#090d16" stroke-width="2.3"/>`),
    sup_bounce:       frame('#0b2136', '#22d3ee', '#38bdf8', `<polyline points="11,45 27,19 43,43 55,22" fill="none" stroke="#67e8f9" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="27" cy="19" r="4" fill="#fde047"/><circle cx="43" cy="43" r="4" fill="#fde047"/>`),
    sup_spd:          frame('#261d07', '#facc15', '#eab308', `<polygon points="15,43 32,13 49,43 32,36" fill="#facc15" stroke="#090d16" stroke-width="2.3"/><path d="M25 46l7 8 7-8" fill="#fb923c"/>`),
    sup_crit:         frame('#261a08', '#fde047', '#ef4444', `<circle cx="32" cy="32" r="16" stroke="#ef4444" stroke-width="2.8"/><line x1="32" y1="10" x2="32" y2="54" stroke="#fde047" stroke-width="2"/><line x1="10" y1="32" x2="54" y2="32" stroke="#fde047" stroke-width="2"/><circle cx="32" cy="32" r="4.5" fill="#ef4444"/>`),
    sup_turbo:        frame('#281906', '#fb923c', '#facc15', `<circle cx="32" cy="32" r="16" fill="#334155" stroke="#090d16" stroke-width="2.4"/><circle cx="32" cy="32" r="8" fill="#fb923c"/><path d="M32 16v8M48 32h-8M32 48v-8M16 32h8" stroke="#fef08a" stroke-width="2.6"/>`),
    sup_evasion:      frame('#1f1a08', '#67e8f9', '#facc15', `<polygon points="18,44 30,17 42,44" fill="rgba(103,232,249,0.35)" stroke="#67e8f9" stroke-width="1.8" stroke-dasharray="3 2"/><polygon points="26,44 38,17 50,44" fill="#facc15" stroke="#090d16" stroke-width="2.2"/>`),
    sup_cd:           frame('#1d1033', '#c084fc', '#38bdf8', `<rect x="16" y="16" width="32" height="32" rx="6" fill="#312e81" stroke="#c084fc" stroke-width="2.3"/><rect x="24" y="24" width="16" height="16" rx="3" fill="#38bdf8"/><path d="M22 10v6M32 10v6M42 10v6M22 48v6M32 48v6M42 48v6" stroke="#fde047" stroke-width="2.2"/>`),
    sup_dur:          frame('#1b1130', '#a855f7', '#eab308', `<polygon points="20,13 44,13 35,31 44,51 20,51 29,31" fill="#7e22ce" stroke="#fde047" stroke-width="2.2"/><circle cx="32" cy="43" r="5" fill="#fde047"/>`),
    sup_payload:      frame('#211132', '#e879f9', '#fb923c', `<rect x="13" y="22" width="38" height="24" rx="4" fill="#4c1d95" stroke="#090d16" stroke-width="2.4"/><rect x="20" y="27" width="6" height="14" rx="2" fill="#fde047"/><rect x="29" y="27" width="6" height="14" rx="2" fill="#fde047"/><rect x="38" y="27" width="6" height="14" rx="2" fill="#fde047"/>`),
    sup_uplink:       frame('#171233', '#38bdf8', '#c084fc', `<path d="M16 47l10-16h12l10 16H16z" fill="#334155" stroke="#090d16" stroke-width="2.2"/><path d="M20 23a17 17 0 0 1 24 0M25 28a10 10 0 0 1 14 0" stroke="#67e8f9" stroke-width="2.6" stroke-linecap="round"/><circle cx="32" cy="33" r="3.5" fill="#fde047"/>`),
    sup_armor:        frame('#07261c', '#34d399', '#10b981', `<path d="M32 11l18 7v13c0 11-7.5 18.5-18 22-10.5-3.5-18-11-18-22V18z" fill="#065f46" stroke="#34d399" stroke-width="2.4"/><path d="M22 30l7 7 13-13" stroke="#fef08a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`),
    sup_regen:        frame('#06291e', '#4ade80', '#22c55e', `<circle cx="32" cy="32" r="17" fill="#064e3b" stroke="#4ade80" stroke-width="2.4"/><path d="M28 20h8v8h8v8h-8v8h-8v-8h-8v-8h8z" fill="#86efac"/>`),
    sup_shieldgen:    frame('#06252a', '#38bdf8', '#34d399', `<polygon points="32,10 50,20 50,44 32,54 14,44 14,20" fill="rgba(56,189,248,0.28)" stroke="#38bdf8" stroke-width="2.6"/><circle cx="32" cy="32" r="8" fill="#fef08a"/>`),
    sup_medkit:       frame('#07281c', '#34d399', '#fde047', `<rect x="13" y="18" width="38" height="29" rx="6" fill="#f8fafc" stroke="#090d16" stroke-width="2.4"/><path d="M28 24h8v5h5v8h-5v5h-8v-5h-5v-8h5z" fill="#10b981"/>`),

    // ================= 7 Dual-EVO Transcendent 2-Slot Weapon Dioramas =================
    astral_bladestorm: frame('#2c0f42', '#fde047', '#38bdf8', `
      <circle cx="32" cy="32" r="20" stroke="#38bdf8" stroke-width="2.6" stroke-dasharray="5 3"/>
      <circle cx="32" cy="32" r="14" stroke="#f43f5e" stroke-width="2"/>
      <polygon points="32,6 38,28 32,58 26,28" fill="#fde047" stroke="#090d16" stroke-width="2"/>
      <polygon points="9,26 55,38 32,34" fill="#67e8f9"/>
      <circle cx="32" cy="32" r="5" fill="#ffffff"/>`, true),
    armageddon_siege: frame('#3b0a0c', '#fde047', '#f97316', `
      <circle cx="32" cy="32" r="18" fill="#dc2626" stroke="#38bdf8" stroke-width="2.6"/>
      <polygon points="32,8 39,24 56,32 39,40 32,56 25,40 8,32 25,24" fill="#fb923c" stroke="#090d16" stroke-width="1.6"/>
      <circle cx="32" cy="32" r="7.5" fill="#fef08a"/>`, true),
    zeus_judgement: frame('#1a1446', '#fde047', '#c084fc', `
      <rect x="27" y="7" width="10" height="50" fill="rgba(232,121,249,0.45)"/>
      <polygon points="36,7 18,33 31,33 26,57 47,28 34,28" fill="#fde047" stroke="#090d16" stroke-width="2.2"/>
      <circle cx="32" cy="32" r="19" stroke="#67e8f9" stroke-width="2.2"/>`, true),
    valkyrie_armada: frame('#112046', '#38bdf8', '#fde047', `
      <polygon points="32,9 54,38 32,30 10,38" fill="#38bdf8" stroke="#090d16" stroke-width="2.3"/>
      <polygon points="18,41 25,53 11,53" fill="#fde047"/><polygon points="46,41 53,53 39,53" fill="#fde047"/>
      <circle cx="32" cy="24" r="4.5" fill="#ffffff"/>`, true),
    hyper_railstorm: frame('#0c1730', '#67e8f9', '#e879f9', `
      <polygon points="10,22 54,12 43,32 54,52 10,42" fill="#0284c7" stroke="#090d16" stroke-width="2.2"/>
      <line x1="8" y1="32" x2="57" y2="32" stroke="#fde047" stroke-width="5" stroke-linecap="round"/>
      <line x1="10" y1="25" x2="52" y2="25" stroke="#ffffff" stroke-width="2"/>
      <line x1="10" y1="39" x2="52" y2="39" stroke="#ffffff" stroke-width="2"/>`, true),
    tempest_chakram: frame('#162033', '#fde047', '#22d3ee', `
      <circle cx="32" cy="32" r="18" stroke="#fde047" stroke-width="3.6"/>
      <polygon points="32,8 38,25 56,32 38,39 32,56 26,39 8,32 26,25" fill="#22d3ee" stroke="#090d16" stroke-width="1.8"/>
      <circle cx="32" cy="32" r="5.5" fill="#ffffff"/>`, true),
    aegis_sanctuary: frame('#063327', '#fde047', '#4ade80', `
      <path d="M32 9l20 8v15c0 12.5-8.5 20.5-20 24-11.5-3.5-20-11.5-20-24V17z" fill="#059669" stroke="#fde047" stroke-width="2.8"/>
      <circle cx="32" cy="31" r="10" fill="none" stroke="#ffffff" stroke-width="2"/>
      <circle cx="32" cy="31" r="5" fill="#fef08a"/>`, true)
  };

  // ===========================================================================
  // 13 Chassis Concept Art Blueprint Posters (320×118 Wide Illustrated Cards!)
  // ===========================================================================
  const CHASSIS_CONCEPT_THEMES = {
    vanguard:        { bg: '#0c1912', grid: '#22c55e', pri: '#4d7c0f', sec: '#1e293b', acc: '#4ade80', tag: 'SGR-01 // STANDARD MBT', sil: 'tank' },
    rhino_bastion:   { bg: '#111a28', grid: '#38bdf8', pri: '#64748b', sec: '#334155', acc: '#f59e0b', tag: 'SGR-04 // SIEGE DOZER [RARE]', sil: 'dozer' },
    shark:           { bg: '#071124', grid: '#38bdf8', pri: '#172554', sec: '#0f172a', acc: '#ef4444', tag: 'SGR-X2 // HYDRO PREDATOR [EPIC]', sil: 'shark' },
    wolfhound:       { bg: '#0b172a', grid: '#60a5fa', pri: '#cbd5e1', sec: '#1e3a8a', acc: '#38bdf8', tag: 'SGR-W7 // ARCTIC PURSUIT [EPIC]', sil: 'wolf' },
    scorpion_king:   { bg: '#1f1306', grid: '#f59e0b', pri: '#b45309', sec: '#27272a', acc: '#a3e635', tag: 'SGR-S9 // VENOM STINGER [EPIC]', sil: 'scorpion' },
    goliath_carrier: { bg: '#08182b', grid: '#38bdf8', pri: '#1e3a5f', sec: '#0f172a', acc: '#fde047', tag: 'SGR-C8 // DRONE CARRIER [EPIC]', sil: 'carrier' },
    salamander:      { bg: '#22090b', grid: '#fb923c', pri: '#991b1b', sec: '#1c1917', acc: '#fde047', tag: 'SGR-F5 // THERMO INFERNO [EPIC]', sil: 'pyro' },
    stealth_phantom: { bg: '#0d091a', grid: '#c084fc', pri: '#18181b', sec: '#3b0764', acc: '#e879f9', tag: 'SGR-P6 // PHASE STEALTH [EPIC]', sil: 'stealth' },
    aegis_paladin:   { bg: '#171c2b', grid: '#fde047', pri: '#f8fafc', sec: '#1e3a8a', acc: '#fbbf24', tag: 'SGR-A3 // SANCTUARY AEGIS [EPIC]', sil: 'paladin' },
    nemesis_prime:   { bg: '#1b071e', grid: '#f43f5e', pri: '#18181b', sec: '#881337', acc: '#fde047', tag: 'XENO-00 // HARD CLEAR OVERLORD [EPIC+]', sil: 'nemesis' },
    astral_dragon:   { bg: '#051e2e', grid: '#22d3ee', pri: '#0e7490', sec: '#164e63', acc: '#fde047', tag: 'MYTH-01 // AZURE DRAGON [LEGEND]', sil: 'dragon' },
    chronos_titan:   { bg: '#0d1528', grid: '#67e8f9', pri: '#e2e8f0', sec: '#0284c7', acc: '#fde047', tag: 'MYTH-02 // CHRONOS ASTROLABE [LEGEND]', sil: 'chronos' },
    omega_seraphim:  { bg: '#220612', grid: '#fde047', pri: '#fff1f2', sec: '#be123c', acc: '#fde047', tag: 'MYTH-03 // SIX-WING SERAPH [LEGEND]', sil: 'seraph' }
  };

  function chassisConceptHtml(chassisId) {
    const C = CHASSIS_CONCEPT_THEMES[chassisId] || CHASSIS_CONCEPT_THEMES.vanguard;
    let body = '';
    if (C.sil === 'shark') {
      body = `<path d="M52 84c18-26 92-32 154-12-12 22-48 30-154 24z" fill="${C.pri}" stroke="#38bdf8" stroke-width="2.2"/>
        <polygon points="115,30 142,58 102,58" fill="#1e3a8a" stroke="#38bdf8" stroke-width="1.8"/>
        <path d="M152 76l9 9 9-9 9 9 9-9" stroke="#ffffff" stroke-width="3" fill="#dc2626"/>
        <rect x="148" y="48" width="84" height="8" rx="3" fill="#94a3b8" stroke="#090d16" stroke-width="1.8"/>
        <circle cx="174" cy="64" r="5" fill="#ef4444"/>`;
    } else if (C.sil === 'scorpion') {
      body = `<rect x="74" y="68" width="118" height="26" rx="8" fill="${C.pri}" stroke="#090d16" stroke-width="2.2"/>
        <path d="M88 68C58 40 76 16 132 20l18 8" fill="none" stroke="#f59e0b" stroke-width="9" stroke-linecap="round"/>
        <polygon points="148,22 172,28 152,36" fill="${C.acc}"/>
        <polygon points="190,74 232,62 216,82 232,92 190,86" fill="#fde047" stroke="#090d16" stroke-width="1.8"/>`;
    } else if (C.sil === 'carrier') {
      body = `<polygon points="48,66 226,60 242,88 58,92" fill="${C.pri}" stroke="#38bdf8" stroke-width="2"/>
        <line x1="66" y1="73" x2="224" y2="69" stroke="#fde047" stroke-width="2.4" stroke-dasharray="8 5"/>
        <rect x="96" y="36" width="46" height="26" rx="4" fill="#334155" stroke="#38bdf8" stroke-width="1.8"/>
        <polygon points="182,34 214,44 186,49" fill="#38bdf8"/><polygon points="150,42 176,50 153,54" fill="#fde047"/>`;
    } else if (C.sil === 'dragon') {
      body = `<polygon points="62,24 134,54 88,66" fill="#22d3ee" opacity="0.85"/>
        <polygon points="132,20 202,42 156,58" fill="#fde047" opacity="0.85"/>
        <path d="M62 84c28-24 98-28 156-10-18 20-72 24-156 18z" fill="${C.pri}" stroke="#fde047" stroke-width="2.4"/>
        <rect x="156" y="48" width="88" height="10" rx="4" fill="#fde047" stroke="#090d16" stroke-width="1.8"/>
        <circle cx="136" cy="34" r="9" fill="#fef08a" stroke="#22d3ee" stroke-width="2.5"/>`;
    } else if (C.sil === 'chronos') {
      body = `<circle cx="146" cy="44" r="28" fill="none" stroke="#fde047" stroke-width="3" stroke-dasharray="9 4"/>
        <circle cx="146" cy="44" r="18" fill="none" stroke="#67e8f9" stroke-width="2"/>
        <rect x="64" y="66" width="146" height="26" rx="9" fill="${C.pri}" stroke="#0284c7" stroke-width="2.2"/>
        <rect x="158" y="48" width="84" height="9" rx="3" fill="#67e8f9" stroke="#090d16" stroke-width="1.8"/>`;
    } else if (C.sil === 'seraph') {
      body = `<polygon points="44,24 128,56 72,66" fill="#fde047"/><polygon points="246,22 164,56 218,66" fill="#fde047"/>
        <polygon points="56,48 128,66 78,84" fill="#fb7185"/><polygon points="236,48 164,66 212,84" fill="#fb7185"/>
        <circle cx="146" cy="36" r="16" fill="none" stroke="#fde047" stroke-width="3"/>
        <rect x="84" y="64" width="124" height="26" rx="8" fill="${C.pri}" stroke="#be123c" stroke-width="2.2"/>
        <rect x="156" y="50" width="86" height="9" rx="4" fill="#fde047"/>`;
    } else if (C.sil === 'stealth') {
      body = `<polygon points="48,82 126,42 238,72 138,94" fill="#18181b" stroke="#c084fc" stroke-width="2.4"/>
        <polygon points="116,52 204,70 134,82" fill="#4c1d95"/>
        <line x1="148" y1="56" x2="244" y2="48" stroke="#e879f9" stroke-width="5"/>`;
    } else if (C.sil === 'dozer') {
      body = `<rect x="62" y="66" width="132" height="26" rx="8" fill="${C.pri}" stroke="#090d16" stroke-width="2.2"/>
        <rect x="96" y="44" width="66" height="24" rx="5" fill="${C.sec}" stroke="#38bdf8" stroke-width="1.8"/>
        <rect x="160" y="50" width="68" height="9" rx="3" fill="#cbd5e1" stroke="#090d16" stroke-width="1.8"/>
        <polygon points="196,58 236,92 194,92" fill="#f59e0b" stroke="#090d16" stroke-width="2"/>`;
    } else {
      body = `<rect x="64" y="66" width="138" height="26" rx="9" fill="${C.sec}" stroke="${C.acc}" stroke-width="2"/>
        <rect x="96" y="42" width="74" height="25" rx="6" fill="${C.pri}" stroke="#090d16" stroke-width="2"/>
        <rect x="164" y="49" width="76" height="9" rx="3" fill="${C.acc}" stroke="#090d16" stroke-width="1.8"/>
        <circle cx="94" cy="80" r="8" fill="#cbd5e1"/><circle cx="132" cy="80" r="8" fill="#cbd5e1"/><circle cx="170" cy="80" r="8" fill="#cbd5e1"/>`;
    }
    return `<svg viewBox="0 0 280 108" style="width:100%;height:auto;border-radius:8px;display:block" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="1" width="278" height="106" rx="8" fill="${C.bg}" stroke="${C.grid}" stroke-opacity="0.55" stroke-width="1.6"/>
      <path d="M0 27h280M0 54h280M0 81h280M56 0v108M112 0v108M168 0v108M224 0v108" stroke="${C.grid}" stroke-opacity="0.12" stroke-width="1"/>
      <text x="10" y="16" fill="${C.acc}" font-size="9.2" font-weight="800" font-family="monospace">${C.tag}</text>
      <ellipse cx="145" cy="93" rx="92" ry="7" fill="rgba(0,0,0,0.5)"/>
      ${body}
    </svg>`;
  }

  function chassisTierBadgeHtml(tier) {
    if (tier === '레전드') return `<span class="rbadge" style="color:#fef08a;background:linear-gradient(90deg,#b45309,#be123c);border:1px solid #fde047">👑 레전드</span>`;
    if (tier === '에픽') return `<span class="rbadge" style="color:#f3e8ff;background:linear-gradient(90deg,#6b21a8,#1d4ed8);border:1px solid #c084fc">✦ 에픽</span>`;
    if (tier === '레어') return `<span class="rbadge" style="color:#bae6fd;background:rgba(2,132,199,0.32);border:1px solid #38bdf8">◆ 레어</span>`;
    return `<span class="rbadge" style="color:#cbd5e1;background:rgba(51,65,85,0.5);border:1px solid #94a3b8">● 일반</span>`;
  }

  function iconHtml(key, size = 34) {
    const svg = SVGS[key] || SVGS.relic;
    return `<span class="sgr-ico" style="width:${size}px;height:${size}px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.48))">${svg}</span>`;
  }

  function starsHtml(lv, isEvo = false, isTranscend = false) {
    if (isTranscend) return `<span style="color:#fde047;font-weight:900;letter-spacing:0.5px">🌌 듀얼 EVO 초월 (2칸 차지)</span>`;
    if (isEvo) return `<span style="color:#fb7185;font-weight:800;letter-spacing:0.5px">🔴 EVO 각성</span>`;
    let out = '';
    for (let i = 1; i <= 5; i++) {
      out += `<span style="color:${i <= lv ? '#fbbf24' : '#475569'}">★</span>`;
    }
    return `<span style="letter-spacing:1px;font-size:12px">${out}</span>`;
  }

  function traitBadgeHtml(kind, extra = '') {
    if (kind === 'transcend') {
      return `<span class="rbadge" style="color:#fef08a;background:linear-gradient(90deg,rgba(168,85,247,0.45),rgba(245,158,11,0.45));border:1px solid #fde047">🌟 초월 융합 · 2칸 차지${extra ? ' · ' + extra : ''}</span>`;
    }
    if (kind === 'evo') {
      return `<span class="rbadge" style="color:#fecdd3;background:rgba(244,63,94,0.28);border:1px solid #f43f5e">🔥 1:1 융합 각성 EVO${extra ? ' · ' + extra : ''}</span>`;
    }
    if (kind === 'atk') {
      return `<span class="rbadge" style="color:#bae6fd;background:rgba(14,165,233,0.20);border:1px solid #0284c7">⚔ 공격 무기${extra ? ' · ' + extra : ''}</span>`;
    }
    return `<span class="rbadge" style="color:#bbf7d0;background:rgba(34,197,94,0.20);border:1px solid #16a34a">🛡 지원 특성${extra ? ' · ' + extra : ''}</span>`;
  }

  function gradeLabel(gradeIdx, isSPlus = false) {
    const g = EQ_GRADES[Math.max(0, Math.min(EQ_GRADES.length - 1, gradeIdx || 0))];
    return (isSPlus && g.idx >= 3) ? g.sPlusShort : g.short;
  }

  function gradeBadgeHtml(gradeIdx, extra = '', isSPlus = false) {
    const g = EQ_GRADES[Math.max(0, Math.min(EQ_GRADES.length - 1, gradeIdx || 0))];
    const lbl = (isSPlus && g.idx >= 3) ? `✦ ${g.sPlusShort}` : g.label;
    return `<span class="rbadge" style="color:${g.color};background:${g.bg};border:1px solid ${g.border}">${lbl}${extra ? ' · ' + extra : ''}</span>`;
  }

  window.SGR_UI = {
    EQ_GRADES,
    iconHtml,
    equipIconHtml,
    chassisConceptHtml,
    chassisTierBadgeHtml,
    starsHtml,
    traitBadgeHtml,
    gradeBadgeHtml,
    gradeLabel
  };
})();
