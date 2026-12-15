(() => {
  // ===========================================================================
  // Steel Gear Rogue v3.0 — High-Detail Cel-Shaded Armory, Trait Dioramas & Concept Art
  // ===========================================================================

  const EQ_GRADES = [
    { id: 'c',     idx: 0,  label: 'C 일반',     short: 'C',    sPlusShort: 'C',    color: '#cbd5e1', bg: '#1e2734', border: '#526071', mult: 1.00 },
    { id: 'b',     idx: 1,  label: 'B 고급',     short: 'B',    sPlusShort: 'B',    color: '#86efac', bg: '#12291c', border: '#2ea043', mult: 1.32 },
    { id: 'a',     idx: 2,  label: 'A 희귀',     short: 'A',    sPlusShort: 'A',    color: '#93c5fd', bg: '#13253a', border: '#3898ec', mult: 1.72 },
    { id: 's',     idx: 3,  label: 'S 에픽',     short: 'S',    sPlusShort: 'S+',   color: '#67e8f9', bg: '#0f2937', border: '#06b6d4', mult: 2.25 },
    { id: 's1',    idx: 4,  label: 'S1',         short: 'S1',   sPlusShort: 'S1+',  color: '#5eead4', bg: '#0f2c2e', border: '#14b8a6', mult: 2.68 },
    { id: 's2',    idx: 5,  label: 'S2',         short: 'S2',   sPlusShort: 'S2+',  color: '#99f6e4', bg: '#113231', border: '#2dd4bf', mult: 3.18 },
    { id: 'ss',    idx: 6,  label: 'SS 전설',    short: 'SS',   sPlusShort: 'SS+',  color: '#fde68a', bg: '#2b1e0d', border: '#d97706', mult: 3.82 },
    { id: 'ss1',   idx: 7,  label: 'SS1',        short: 'SS1',  sPlusShort: 'SS1+', color: '#fde68a', bg: '#30200c', border: '#e09f3e', mult: 4.35 },
    { id: 'ss2',   idx: 8,  label: 'SS2',        short: 'SS2',  sPlusShort: 'SS2+', color: '#fef08a', bg: '#36230b', border: '#eab308', mult: 4.92 },
    { id: 'ss3',   idx: 9,  label: 'SS3',        short: 'SS3',  sPlusShort: 'SS3+', color: '#fef9c3', bg: '#3d270a', border: '#facc15', mult: 5.55 },
    { id: 'ur',    idx: 10, label: 'UR 신화',    short: 'UR',   sPlusShort: 'UR+',  color: '#fecdd3', bg: '#311118', border: '#e5484d', mult: 6.45 },
    { id: 'ur_pp', idx: 11, label: 'UR++ 레이드', short: 'UR++', sPlusShort: 'UR++', color: '#fef08a', bg: 'linear-gradient(135deg,#3b1016,#2c1e0c)', border: '#f3c669', mult: 8.40 }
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
    nemesis_prime: frame('#140610', '#e11d48', '#fde047', `<ellipse cx="30" cy="18" rx="16" ry="4.5" transform="rotate(-10 30 18)" fill="none" stroke="#f43f5e" stroke-width="2.2"/><polygon points="7,42 19,25 43,24 57,33 43,40 55,46 35,48 16,47" fill="#0f1219" stroke="#f43f5e" stroke-width="2"/><polygon points="40,22 59,15 51,27" fill="#e2e8f0" stroke="#e11d48" stroke-width="1.5"/><polygon points="40,44 59,49 49,39" fill="#e2e8f0" stroke="#e11d48" stroke-width="1.5"/><polygon points="14,26 4,17 25,22" fill="#9f1239" stroke="#fb7185" stroke-width="1.4"/><line x1="35" y1="29" x2="58" y2="25" stroke="#fde047" stroke-width="2.4" stroke-linecap="round"/><circle cx="37" cy="34" r="4.2" fill="#f43f5e" stroke="#fef08a" stroke-width="1.4"/>`),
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
  // 13 Bespoke High-Detail Chassis Concept Art Sheets (360×156 Multi-Layer Blueprints!)
  // ===========================================================================
  const CHASSIS_CONCEPT_THEMES = {
    vanguard:        { bg1: '#071510', bg2: '#132a1e', grid: '#22c55e', pri: '#4d7c0f', mid: '#365314', sec: '#1e293b', acc: '#4ade80', code: 'SGR-01', title: 'VANGUARD MBT', cls: 'NORMAL // SPEC 1.0x', spec: '120MM SMOOTHBORE · COMPOSITE ERA' },
    rhino_bastion:   { bg1: '#1c1309', bg2: '#362413', grid: '#f59e0b', pri: '#a16207', mid: '#713f12', sec: '#334155', acc: '#fbbf24', code: 'SGR-04R', title: 'RHINO BASTION', cls: 'RARE // SPEC 1.5x', spec: 'V-DOZER SIEGE RAM · HEAVY ERA' },
    shark:           { bg1: '#040b1a', bg2: '#0c2348', grid: '#38bdf8', pri: '#172554', mid: '#0f172a', sec: '#1e3a8a', acc: '#38bdf8', code: 'SGR-X2', title: 'SHARK PREDATOR', cls: 'EPIC // SPEC 2.0x', spec: 'HYDRO-JAW BOW · DORSAL SONAR FIN' },
    wolfhound:       { bg1: '#071122', bg2: '#132c4e', grid: '#22d3ee', pri: '#94a3b8', mid: '#475569', sec: '#0f172a', acc: '#38bdf8', code: 'SGR-W7', title: 'WOLFHOUND NITRO', cls: 'EPIC // SPEC 2.0x', spec: 'QUAD NITRO TURBO · TWIN AUTOCANNON' },
    scorpion_king:   { bg1: '#141107', bg2: '#29220b', grid: '#84cc16', pri: '#854d0e', mid: '#422006', sec: '#18181b', acc: '#a3e635', code: 'SGR-S9', title: 'SCORPION KING', cls: 'EPIC // SPEC 2.0x', spec: 'PLASMA STINGER TAIL · CRUSHER CLAWS' },
    goliath_carrier: { bg1: '#061325', bg2: '#102a49', grid: '#38bdf8', pri: '#1e3a5f', mid: '#0f2540', sec: '#1e293b', acc: '#facc15', code: 'SGR-C8', title: 'GOLIATH CARRIER', cls: 'EPIC // SPEC 2.0x', spec: 'TWIN CATAPULT DECK · UAV SQUADRON' },
    salamander:      { bg1: '#1a0605', bg2: '#3f110a', grid: '#fb923c', pri: '#991b1b', mid: '#7f1d1d', sec: '#1c1917', acc: '#fb923c', code: 'SGR-F5', title: 'INFERNO SALAMANDER', cls: 'EPIC // SPEC 2.0x', spec: 'NAPALM FUEL TANKS · TWIN TORCH' },
    stealth_phantom: { bg1: '#090d14', bg2: '#162130', grid: '#38bdf8', pri: '#18181b', mid: '#27272a', sec: '#0f172a', acc: '#38bdf8', code: 'SGR-P6', title: 'STEALTH PHANTOM', cls: 'EPIC // SPEC 2.0x', spec: 'FACETED RAM HULL · TWIN RAILGUN' },
    aegis_paladin:   { bg1: '#101626', bg2: '#233152', grid: '#fde047', pri: '#f1f5f9', mid: '#cbd5e1', sec: '#1e3a8a', acc: '#fbbf24', code: 'SGR-A3', title: 'AEGIS PALADIN', cls: 'EPIC // SPEC 2.0x', spec: 'BULWARK SHIELDS · HALO EMITTER' },
    nemesis_prime:   { bg1: '#14040a', bg2: '#330817', grid: '#f43f5e', pri: '#11141c', mid: '#4c0519', sec: '#9f1239', acc: '#fb7185', code: 'XENO-00', title: 'NEMESIS OVERLORD', cls: 'EPIC (HARD CLEAR) // SPEC 2.0x', spec: 'SPLIT-SCYTHE CATAMARAN · ECLIPSE HALO · TWIN REAPER RAILS' },
    astral_dragon:   { bg1: '#041428', bg2: '#0b365c', grid: '#22d3ee', pri: '#0369a1', mid: '#0c4a6e', sec: '#1e1b4b', acc: '#fde047', code: 'LGND-01', title: 'ASTRAL DRAGON', cls: 'LEGEND // SPEC 3.0x', spec: 'DRAGON BREATH MAW · ASTRAL WINGS' },
    chronos_titan:   { bg1: '#0c1222', bg2: '#1e2c4a', grid: '#67e8f9', pri: '#d6d3d1', mid: '#78716c', sec: '#0c4a6e', acc: '#67e8f9', code: 'LGND-02', title: 'CHRONOS TITAN', cls: 'LEGEND // SPEC 3.0x', spec: '3-AXIS ASTROLABE · TIME FIELD' },
    omega_seraphim:  { bg1: '#1d0714', bg2: '#3f1029', grid: '#fde047', pri: '#fff1f2', mid: '#fecdd3', sec: '#9f1239', acc: '#fde047', code: 'LGND-03', title: 'OMEGA SERAPHIM', cls: 'LEGEND // SPEC 3.0x', spec: '6 SERAPH LIGHT-WINGS · HOLY LANCE' },
    mythic_unknown:  { bg1: '#050608', bg2: '#12090c', grid: '#e5484d', pri: '#090b0f', mid: '#11151d', sec: '#000000', acc: '#e5484d', code: 'MYTH-??', title: 'PROJECT: [REDACTED]', cls: 'MYTHIC // UNRELEASED', spec: '[CLASSIFIED — UNDER BLACK-OPS DEVELOPMENT]' }
  };

  function chassisConceptHtml(chassisId) {
    const C = CHASSIS_CONCEPT_THEMES[chassisId] || CHASSIS_CONCEPT_THEMES.vanguard;
    const gid = `cg_${chassisId}`;
    const callout = (x1, y1, x2, y2, txt, align = 'start') => {
      const tx = align === 'end' ? x2 - 3 : x2 + 3;
      return `<circle cx="${x1}" cy="${y1}" r="2.3" fill="${C.acc}"/><polyline points="${x1},${y1} ${x2},${y2} ${align === 'end' ? x2 - 26 : x2 + 26},${y2}" fill="none" stroke="${C.acc}" stroke-width="1" stroke-opacity="0.85"/><text x="${tx}" y="${y2 - 3}" fill="#f8fafc" font-size="7.3" font-weight="700" font-family="monospace" text-anchor="${align}">${txt}</text>`;
    };
    const trackBase = (col1, col2, rimCol, wheels = 5) => {
      let ws = '';
      for (let i = 0; i < wheels; i++) {
        const cx = 88 + i * (134 / Math.max(1, wheels - 1));
        ws += `<circle cx="${cx}" cy="121" r="10.5" fill="#0f172a" stroke="${rimCol}" stroke-width="2"/><circle cx="${cx}" cy="121" r="4" fill="${rimCol}"/>`;
      }
      return `<rect x="68" y="106" width="174" height="29" rx="14" fill="#090d16" stroke="${col2}" stroke-width="2.2"/>
        <rect x="73" y="103" width="164" height="10" rx="3" fill="${col1}" stroke="#090d16" stroke-width="1.5"/>${ws}`;
    };
    const hoverBase = (podCol, glowCol) => `
      <ellipse cx="156" cy="131" rx="96" ry="9" fill="${glowCol}" opacity="0.22"/>
      <polygon points="68,112 132,106 124,124 58,123" fill="${podCol}" stroke="${glowCol}" stroke-width="1.8"/>
      <polygon points="148,108 242,110 232,125 140,124" fill="${podCol}" stroke="${glowCol}" stroke-width="1.8"/>
      <rect x="68" y="121" width="52" height="4" rx="2" fill="${glowCol}"/><rect x="150" y="122" width="76" height="4" rx="2" fill="${glowCol}"/>`;

    let sceneBg = '';
    let art = '';

    if (chassisId === 'vanguard') {
      sceneBg = `<polygon points="0,128 58,92 118,114 195,82 268,108 360,86 360,156 0,156" fill="#0d2016" opacity="0.55"/>`;
      art = `${trackBase('#365314', '#4d7c0f', '#94a3b8', 5)}
        <polygon points="64,104 88,82 224,82 248,104" fill="${C.pri}" stroke="#090d16" stroke-width="2.2"/>
        <rect x="82" y="88" width="26" height="12" rx="2" fill="${C.mid}" stroke="#84cc16" stroke-width="1"/>
        <rect x="112" y="88" width="26" height="12" rx="2" fill="${C.mid}" stroke="#84cc16" stroke-width="1"/>
        <rect x="142" y="88" width="26" height="12" rx="2" fill="${C.mid}" stroke="#84cc16" stroke-width="1"/>
        <polygon points="104,82 120,56 188,56 202,82" fill="${C.pri}" stroke="#090d16" stroke-width="2.2"/>
        <rect x="196" y="63" width="106" height="9" rx="3" fill="#64748b" stroke="#090d16" stroke-width="1.8"/>
        <rect x="234" y="61" width="24" height="13" rx="2" fill="${C.mid}" stroke="#4ade80" stroke-width="1.2"/>
        <rect x="294" y="60" width="14" height="15" rx="2" fill="#334155" stroke="#090d16" stroke-width="1.6"/>
        <rect x="126" y="46" width="22" height="10" rx="2" fill="#1e293b" stroke="#4ade80" stroke-width="1.3"/>
        <line x1="114" y1="56" x2="108" y2="30" stroke="#94a3b8" stroke-width="1.6"/>
        <circle cx="236" cy="93" r="4.5" fill="#fef08a"/>
        ${callout(246, 63, 266, 38, '120MM SMOOTHBORE')}
        ${callout(126, 92, 62, 62, 'ERA ARMOR', 'end')}`;
    } else if (chassisId === 'rhino_bastion') {
      sceneBg = `<polygon points="0,132 76,96 156,118 245,88 360,115 360,156 0,156" fill="#2b1b0c" opacity="0.6"/>`;
      art = `${trackBase('#713f12', '#f59e0b', '#fbbf24', 6)}
        <polygon points="58,104 82,76 218,76 236,104" fill="${C.pri}" stroke="#090d16" stroke-width="2.2"/>
        <rect x="74" y="82" width="128" height="16" rx="3" fill="${C.mid}" stroke="#fbbf24" stroke-width="1.2"/>
        <polygon points="98,76 114,48 192,48 206,76" fill="#475569" stroke="#fbbf24" stroke-width="2"/>
        <rect x="198" y="55" width="92" height="13" rx="3" fill="#94a3b8" stroke="#090d16" stroke-width="2"/>
        <rect x="278" y="52" width="18" height="19" rx="3" fill="#f59e0b" stroke="#090d16" stroke-width="1.8"/>
        <polygon points="228,74 274,98 286,132 224,128" fill="#f59e0b" stroke="#090d16" stroke-width="2.4"/>
        <line x1="236" y1="90" x2="268" y2="106" stroke="#78350f" stroke-width="3"/>
        <line x1="234" y1="106" x2="274" y2="122" stroke="#78350f" stroke-width="3"/>
        ${callout(262, 108, 286, 82, 'V-SIEGE DOZER RAM')}
        ${callout(152, 54, 88, 36, 'BASTION TURRET', 'end')}`;
    } else if (chassisId === 'shark') {
      sceneBg = `<path d="M0 124 Q 90 112 180 124 T 360 124 L360 156 L0 156 Z" fill="#07264a" opacity="0.65"/>
        <circle cx="296" cy="52" r="24" fill="none" stroke="#38bdf8" stroke-opacity="0.2" stroke-width="1.2"/><circle cx="296" cy="52" r="13" fill="none" stroke="#38bdf8" stroke-opacity="0.3" stroke-width="1"/>`;
      art = `${trackBase('#0f172a', '#38bdf8', '#38bdf8', 5)}
        <path d="M52,104 C68,72 152,66 254,84 C244,104 212,112 52,106 Z" fill="${C.pri}" stroke="#38bdf8" stroke-width="2.2"/>
        <polygon points="122,34 156,70 108,72" fill="#1e3a8a" stroke="#38bdf8" stroke-width="2"/>
        <polygon points="54,96 32,74 44,106" fill="#1e3a8a" stroke="#38bdf8" stroke-width="1.6"/>
        <path d="M188,88 L244,86 L236,104 L188,102 Z" fill="#991b1b" stroke="#090d16" stroke-width="1.5"/>
        <polyline points="190,89 197,98 204,89 211,98 218,89 225,98 232,89 239,98" fill="#ffffff" stroke="#090d16" stroke-width="1"/>
        <polyline points="193,102 200,95 207,102 214,95 221,102 228,95 235,102" fill="#ffffff" stroke="#090d16" stroke-width="1"/>
        <circle cx="212" cy="79" r="5" fill="#ef4444" stroke="#fecaca" stroke-width="1.4"/>
        <line x1="142" y1="84" x2="136" y2="98" stroke="#38bdf8" stroke-width="2.2"/><line x1="152" y1="84" x2="146" y2="98" stroke="#38bdf8" stroke-width="2.2"/><line x1="162" y1="84" x2="156" y2="98" stroke="#38bdf8" stroke-width="2.2"/>
        <rect x="174" y="56" width="112" height="10" rx="3" fill="#1e293b" stroke="#38bdf8" stroke-width="1.8"/>
        ${callout(224, 95, 266, 118, 'SHARK-MAW BOW')}
        ${callout(134, 46, 78, 36, 'SONAR DORSAL FIN', 'end')}`;
    } else if (chassisId === 'wolfhound') {
      sceneBg = `<line x1="10" y1="92" x2="96" y2="92" stroke="#22d3ee" stroke-width="2.5" stroke-opacity="0.55"/><line x1="22" y1="104" x2="84" y2="104" stroke="#38bdf8" stroke-width="1.8" stroke-opacity="0.45"/>`;
      art = `${trackBase('#1e3a8a', '#38bdf8', '#22d3ee', 5)}
        <polygon points="44,90 68,84 68,104 38,100" fill="#22d3ee" opacity="0.85"/>
        <polygon points="62,102 96,76 232,78 262,98 228,106 66,106" fill="${C.pri}" stroke="#090d16" stroke-width="2.2"/>
        <polygon points="94,88 188,84 242,96 94,98" fill="#1e3a8a"/>
        <polygon points="116,76 134,50 194,52 214,78" fill="#cbd5e1" stroke="#090d16" stroke-width="2"/>
        <polygon points="124,52 114,30 138,48" fill="#1e3a8a" stroke="#38bdf8" stroke-width="1.6"/>
        <polygon points="142,50 136,28 156,48" fill="#1e3a8a" stroke="#38bdf8" stroke-width="1.6"/>
        <rect x="206" y="57" width="96" height="6" rx="2" fill="#e2e8f0" stroke="#090d16" stroke-width="1.5"/>
        <rect x="206" y="66" width="96" height="6" rx="2" fill="#38bdf8" stroke="#090d16" stroke-width="1.5"/>
        <rect x="54" y="80" width="18" height="18" rx="3" fill="#0f172a" stroke="#38bdf8" stroke-width="1.5"/>
        ${callout(128, 34, 76, 34, 'WOLF-EAR SENSORS', 'end')}
        ${callout(52, 92, 52, 62, 'QUAD NITRO JET')}`;
    } else if (chassisId === 'scorpion_king') {
      sceneBg = `<circle cx="94" cy="48" r="34" fill="#84cc16" opacity="0.08"/><circle cx="242" cy="96" r="44" fill="#a3e635" opacity="0.07"/>`;
      art = `${trackBase('#422006', '#a3e635', '#f59e0b', 5)}
        <path d="M90,82 C52,62 46,24 98,20 C134,18 158,24 176,32" fill="none" stroke="#b45309" stroke-width="13" stroke-linecap="round"/>
        <path d="M90,82 C52,62 46,24 98,20 C134,18 158,24 176,32" fill="none" stroke="#f59e0b" stroke-width="7" stroke-dasharray="10 6" stroke-linecap="round"/>
        <polygon points="172,22 208,30 180,44 184,32" fill="#a3e635" stroke="#090d16" stroke-width="1.8"/>
        <circle cx="176" cy="32" r="5.5" fill="#ecfccb"/>
        <polygon points="74,104 94,76 218,76 234,104" fill="${C.pri}" stroke="#090d16" stroke-width="2.2"/>
        <polygon points="116,76 130,54 188,54 202,76" fill="${C.mid}" stroke="#a3e635" stroke-width="1.8"/>
        <rect x="196" y="60" width="76" height="8" rx="3" fill="#84cc16" stroke="#090d16" stroke-width="1.6"/>
        <polygon points="224,90 278,74 298,86 266,94 296,104 274,114 224,102" fill="#d97706" stroke="#090d16" stroke-width="2"/>
        ${callout(196, 30, 248, 28, 'VENOM PLASMA STINGER')}
        ${callout(282, 96, 292, 128, 'HYDRAULIC PINCERS')}`;
    } else if (chassisId === 'goliath_carrier') {
      sceneBg = `<polygon points="236,30 258,36 240,42" fill="#38bdf8"/><polygon points="274,40 296,46 278,52" fill="#facc15"/><polygon points="198,24 216,29 201,34" fill="#38bdf8"/>`;
      art = `${trackBase('#0f2540', '#38bdf8', '#facc15', 6)}
        <polygon points="46,84 268,76 286,98 58,104" fill="${C.pri}" stroke="#38bdf8" stroke-width="2.2"/>
        <polygon points="56,78 264,70 276,84 64,90" fill="#1e293b" stroke="#94a3b8" stroke-width="1.4"/>
        <line x1="72" y1="80" x2="262" y2="74" stroke="#facc15" stroke-width="2.6" stroke-dasharray="10 6"/>
        <line x1="76" y1="85" x2="256" y2="79" stroke="#38bdf8" stroke-width="1.6"/>
        <rect x="96" y="42" width="46" height="32" rx="3" fill="#1e3a5f" stroke="#38bdf8" stroke-width="1.8"/>
        <rect x="102" y="48" width="34" height="8" rx="2" fill="#7dd3fc"/>
        <line x1="118" y1="42" x2="118" y2="24" stroke="#facc15" stroke-width="2"/><rect x="108" y="24" width="20" height="5" fill="#38bdf8"/>
        <rect x="164" y="56" width="84" height="9" rx="3" fill="#64748b" stroke="#090d16" stroke-width="1.6"/>
        ${callout(118, 44, 66, 36, 'ISLAND COMMAND', 'end')}
        ${callout(248, 36, 280, 26, 'STRIKE UAV SQUAD')}`;
    } else if (chassisId === 'salamander') {
      sceneBg = `<circle cx="294" cy="64" r="34" fill="#ea580c" opacity="0.22"/><circle cx="316" cy="62" r="22" fill="#fde047" opacity="0.20"/>`;
      art = `${trackBase('#450a0a', '#fb923c', '#f97316', 5)}
        <polygon points="62,104 84,78 222,78 242,104" fill="${C.pri}" stroke="#090d16" stroke-width="2.2"/>
        <rect x="68" y="64" width="56" height="22" rx="10" fill="#ea580c" stroke="#fde047" stroke-width="1.8"/>
        <rect x="76" y="60" width="40" height="8" rx="4" fill="#fef08a"/>
        <polygon points="126,78 140,52 198,52 212,78" fill="${C.mid}" stroke="#fb923c" stroke-width="2"/>
        <rect x="204" y="57" width="68" height="12" rx="4" fill="#44403c" stroke="#fb923c" stroke-width="1.8"/>
        <path d="M274,63 C296,46 334,48 350,63 C334,78 296,80 274,63 Z" fill="#f97316" opacity="0.9"/>
        <path d="M274,63 C292,54 316,55 330,63 C316,71 292,72 274,63 Z" fill="#fef08a"/>
        ${callout(94, 64, 68, 38, 'NAPALM CYLINDER', 'end')}
        ${callout(298, 58, 286, 34, 'THERMO TORCH JET')}`;
    } else if (chassisId === 'stealth_phantom') {
      sceneBg = `<polygon points="44,108 156,34 294,104" fill="#7e22ce" opacity="0.12"/>`;
      art = `${hoverBase('#18181b', '#c084fc')}
        <polygon points="48,104 118,68 264,92 184,112" fill="#09090b" stroke="#c084fc" stroke-width="2.2"/>
        <polygon points="118,68 176,84 106,102" fill="#27272a" stroke="#a855f7" stroke-width="1.2"/>
        <polygon points="116,68 154,46 216,66 178,84" fill="#18181b" stroke="#e879f9" stroke-width="2"/>
        <line x1="196" y1="58" x2="308" y2="52" stroke="#e879f9" stroke-width="5" stroke-linecap="round"/>
        <line x1="196" y1="67" x2="302" y2="61" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>
        <polygon points="146,56 174,56 182,64 140,64" fill="#e879f9"/>
        ${callout(156, 50, 96, 32, 'FACETED RAM STEALTH', 'end')}
        ${callout(274, 54, 278, 32, 'PHASE RAIL LANCE')}`;
    } else if (chassisId === 'aegis_paladin') {
      sceneBg = `<circle cx="156" cy="64" r="52" fill="#fde047" opacity="0.09"/><circle cx="156" cy="64" r="46" fill="none" stroke="#fde047" stroke-opacity="0.3" stroke-dasharray="6 4"/>`;
      art = `${trackBase('#1e3a8a', '#fbbf24', '#fde047', 5)}
        <ellipse cx="156" cy="36" rx="46" ry="10" fill="none" stroke="#fde047" stroke-width="3.2"/>
        <polygon points="66,104 86,76 226,76 244,104" fill="${C.pri}" stroke="#fbbf24" stroke-width="2.2"/>
        <path d="M108,74 L136,74 L136,98 L122,108 L108,98 Z" fill="#1e3a8a" stroke="#fde047" stroke-width="2"/>
        <line x1="122" y1="78" x2="122" y2="102" stroke="#fde047" stroke-width="2.4"/><line x1="113" y1="88" x2="131" y2="88" stroke="#fde047" stroke-width="2.4"/>
        <polygon points="112,76 126,50 188,50 202,76" fill="#f8fafc" stroke="#fbbf24" stroke-width="2.2"/>
        <rect x="198" y="57" width="96" height="10" rx="4" fill="#fde047" stroke="#1e3a8a" stroke-width="1.8"/>
        <circle cx="294" cy="62" r="6" fill="#38bdf8" stroke="#fde047" stroke-width="2"/>
        ${callout(156, 26, 92, 26, 'SANCTUARY HALO', 'end')}
        ${callout(122, 96, 66, 72, 'CRUSADER BULWARK', 'end')}`;
    } else if (chassisId === 'nemesis_prime') {
      sceneBg = `<circle cx="164" cy="58" r="48" fill="#e11d48" opacity="0.10"/>
        <polyline points="44,26 62,52 52,58 72,88" fill="none" stroke="#f43f5e" stroke-width="1.8" opacity="0.5"/>`;
      art = `${hoverBase('#0f1219', '#f43f5e')}
        <ellipse cx="150" cy="40" rx="46" ry="11" transform="rotate(-9 150 40)" fill="none" stroke="#f43f5e" stroke-width="2.8" stroke-dasharray="14 5"/>
        <polygon points="42,100 92,74 236,72 284,86 242,96 278,108 220,112 64,110" fill="#0b0e14" stroke="#f43f5e" stroke-width="2.3"/>
        <polygon points="228,74 304,64 274,84 236,84" fill="#e2e8f0" stroke="#e11d48" stroke-width="1.7"/>
        <polygon points="226,102 300,112 268,96 232,96" fill="#cbd5e1" stroke="#e11d48" stroke-width="1.6"/>
        <polygon points="106,74 44,44 128,58 148,72" fill="#881337" stroke="#fb7185" stroke-width="1.8"/>
        <polygon points="122,74 146,46 212,48 228,72" fill="#141822" stroke="#f43f5e" stroke-width="2.2"/>
        <polygon points="168,55 218,52 210,61 172,62" fill="#fef08a"/>
        <circle cx="232" cy="89" r="7.5" fill="#f43f5e" stroke="#fde047" stroke-width="1.8"/><circle cx="232" cy="89" r="3.2" fill="#ffffff"/>
        <polygon points="216,52 326,48 316,55 216,57" fill="#1e2430" stroke="#f43f5e" stroke-width="1.5"/>
        <polygon points="216,61 326,64 316,58 216,58" fill="#1e2430" stroke="#fda4af" stroke-width="1.5"/>
        <line x1="220" y1="57.5" x2="332" y2="56" stroke="#fde047" stroke-width="2.4" stroke-linecap="round"/>
        ${callout(72, 50, 62, 28, 'GULLWING AERO + HALO', 'end')}
        ${callout(288, 68, 286, 32, 'SCYTHE CATAMARAN + RAILS')}`;
    } else if (chassisId === 'astral_dragon') {
      sceneBg = `<circle cx="72" cy="36" r="2" fill="#fde047"/><circle cx="114" cy="24" r="1.8" fill="#67e8f9"/><circle cx="262" cy="28" r="2.2" fill="#fde047"/><circle cx="312" cy="44" r="1.6" fill="#67e8f9"/>`;
      art = `${hoverBase('#0c4a6e', '#22d3ee')}
        <polygon points="44,28 134,64 98,84 34,56" fill="#22d3ee" opacity="0.82" stroke="#fde047" stroke-width="1.6"/>
        <polygon points="64,18 146,56 118,72" fill="#38bdf8" opacity="0.7" stroke="#fde047" stroke-width="1.4"/>
        <path d="M66,104 C96,76 184,72 254,90 C234,110 166,114 66,106 Z" fill="${C.pri}" stroke="#fde047" stroke-width="2.4"/>
        <polygon points="154,54 126,24 168,46" fill="#fde047" stroke="#090d16" stroke-width="1.5"/>
        <polygon points="170,52 150,22 184,46" fill="#fde047" stroke="#090d16" stroke-width="1.5"/>
        <polygon points="148,76 166,44 232,48 248,68 214,78" fill="#0284c7" stroke="#fde047" stroke-width="2.2"/>
        <circle cx="214" cy="56" r="4.5" fill="#fef08a"/>
        <path d="M248,58 L334,48 L318,62 L338,72 L246,66 Z" fill="#22d3ee" opacity="0.9"/>
        <path d="M248,60 L312,56 L308,64 L248,64 Z" fill="#fef08a"/>
        ${callout(76, 36, 86, 22, 'ASTRAL WYRM WINGS')}
        ${callout(296, 56, 286, 30, 'DRAGON PLASMA BREATH')}`;
    } else if (chassisId === 'chronos_titan') {
      sceneBg = `<circle cx="158" cy="56" r="46" fill="none" stroke="#fde047" stroke-opacity="0.22" stroke-width="1.4"/><circle cx="158" cy="56" r="36" fill="none" stroke="#67e8f9" stroke-opacity="0.25" stroke-dasharray="4 4"/>`;
      art = `${hoverBase('#1e293b', '#67e8f9')}
        <ellipse cx="158" cy="48" rx="52" ry="18" fill="none" stroke="#fde047" stroke-width="3" stroke-dasharray="12 5" transform="rotate(-14 158 48)"/>
        <ellipse cx="158" cy="48" rx="44" ry="15" fill="none" stroke="#67e8f9" stroke-width="2.2" transform="rotate(16 158 48)"/>
        <polygon points="158,22 165,34 158,46 151,34" fill="#fef08a" stroke="#0284c7" stroke-width="1.5"/>
        <polygon points="84,48 90,58 84,68 78,58" fill="#67e8f9"/><polygon points="232,46 238,56 232,66 226,56" fill="#67e8f9"/>
        <rect x="70" y="80" width="176" height="28" rx="10" fill="${C.pri}" stroke="#0284c7" stroke-width="2.4"/>
        <rect x="114" y="58" width="88" height="24" rx="6" fill="#334155" stroke="#fde047" stroke-width="2"/>
        <rect x="202" y="64" width="104" height="10" rx="3" fill="#67e8f9" stroke="#090d16" stroke-width="1.8"/>
        <ellipse cx="268" cy="69" rx="6" ry="14" fill="none" stroke="#fde047" stroke-width="2.2"/>
        ${callout(158, 26, 90, 24, 'DUAL CHRONO GYRO', 'end')}
        ${callout(268, 64, 282, 34, 'TIME-RIFT CANNON')}`;
    } else if (chassisId === 'mythic_unknown') {
      // Classified Unreleased Mythic Tier Chassis — Black-Ops Silhouette & Rim-Light Only!
      sceneBg = `<polygon points="90,0 146,0 208,136 48,136" fill="#e5484d" opacity="0.07"/>
        <polygon points="224,0 272,0 326,136 168,136" fill="#f3c669" opacity="0.05"/>`;
      art = `<polygon points="22,42 118,68 78,86 16,66" fill="#07090d" stroke="#2c3646" stroke-width="1.4"/>
        <polygon points="36,22 132,56 96,72" fill="#06080c" stroke="#3b181e" stroke-width="1.4"/>
        <polygon points="298,20 202,56 238,72" fill="#06080c" stroke="#3b181e" stroke-width="1.4"/>
        <polygon points="314,42 216,68 256,86 318,66" fill="#07090d" stroke="#2c3646" stroke-width="1.4"/>
        <polygon points="46,116 84,82 132,68 168,36 204,68 258,82 296,116 244,128 88,128" fill="#05070a" stroke="#334155" stroke-width="1.8"/>
        <polygon points="168,26 338,54 322,64 188,68" fill="#05070a" stroke="#3f1d24" stroke-width="1.6"/>
        <polygon points="152,58 164,61 154,64" fill="#e5484d"/>
        <polygon points="184,58 172,61 182,64" fill="#e5484d"/>
        <circle cx="168" cy="88" r="9" fill="none" stroke="#e5484d" stroke-width="1.5" stroke-dasharray="3 3" opacity="0.75"/>
        <circle cx="168" cy="88" r="3" fill="#f3c669" opacity="0.85"/>
        <g transform="rotate(-11 180 84)">
          <rect x="84" y="68" width="192" height="28" rx="3" fill="rgba(9,12,16,0.88)" stroke="#e5484d" stroke-width="1.6"/>
          <text x="180" y="86" fill="#f8fafc" font-size="11" font-weight="900" font-family="monospace" letter-spacing="2" text-anchor="middle">CLASSIFIED // MYTHIC</text>
        </g>`;
    } else {
      // omega_seraphim
      sceneBg = `<circle cx="156" cy="58" r="56" fill="#fde047" opacity="0.12"/>`;
      art = `${hoverBase('#fff1f2', '#fde047')}
        <polygon points="28,22 126,62 84,74" fill="#fde047" stroke="#be123c" stroke-width="1.4"/>
        <polygon points="22,52 124,74 78,92" fill="#fb7185" stroke="#fde047" stroke-width="1.4"/>
        <polygon points="40,82 124,86 84,106" fill="#67e8f9" stroke="#fde047" stroke-width="1.2"/>
        <polygon points="284,20 188,62 230,74" fill="#fde047" stroke="#be123c" stroke-width="1.4"/>
        <polygon points="292,50 190,74 236,92" fill="#fb7185" stroke="#fde047" stroke-width="1.4"/>
        <polygon points="274,80 190,86 230,106" fill="#67e8f9" stroke="#fde047" stroke-width="1.2"/>
        <circle cx="156" cy="32" r="15" fill="none" stroke="#fde047" stroke-width="3.4"/>
        <polygon points="156,12 161,24 156,30 151,24" fill="#ffffff"/>
        <polygon points="88,104 108,76 206,76 226,104" fill="#fff1f2" stroke="#be123c" stroke-width="2.2"/>
        <polygon points="120,76 134,52 180,52 194,76" fill="#ffe4e6" stroke="#fde047" stroke-width="2.2"/>
        <polygon points="190,58 326,55 344,62 326,69 190,66" fill="#fde047" stroke="#be123c" stroke-width="1.6"/>
        <line x1="198" y1="62" x2="334" y2="62" stroke="#ffffff" stroke-width="2.6"/>
        ${callout(52, 34, 62, 22, '6-WING SERAPH BLADES')}
        ${callout(304, 58, 286, 32, 'HOLY JUDGMENT LANCE')}`;
    }

    const GRAFFITI_CONCEPT_TAGS = {
      vanguard:        { tag: 'REBEL 01', col: '#a3e635', sub: '#facc15' },
      rhino_bastion:   { tag: 'CRUSH!',   col: '#fbbf24', sub: '#38bdf8' },
      shark:           { tag: 'JAWS//07', col: '#f43f5e', sub: '#22d3ee' },
      wolfhound:       { tag: 'FENRIR',   col: '#22d3ee', sub: '#f43f5e' },
      scorpion_king:   { tag: 'VENOM!',   col: '#a3e635', sub: '#f97316' },
      goliath_carrier: { tag: 'SKY-09',   col: '#facc15', sub: '#38bdf8' },
      salamander:      { tag: 'INFERNO',  col: '#fde047', sub: '#fb923c' },
      stealth_phantom: { tag: 'GHOST404', col: '#22d3ee', sub: '#f43f5e' },
      aegis_paladin:   { tag: 'SANCTUS',  col: '#fbbf24', sub: '#38bdf8' },
      nemesis_prime:   { tag: 'REAPER X', col: '#fb7185', sub: '#fde047' },
      astral_dragon:   { tag: 'DRAGON 龍', col: '#fde047', sub: '#2dd4bf' },
      chronos_titan:   { tag: 'XII//ARC', col: '#38bdf8', sub: '#fbbf24' },
      omega_seraphim:  { tag: 'OMEGA Ω',  col: '#fb7185', sub: '#fde047' }
    };
    const gt = GRAFFITI_CONCEPT_TAGS[chassisId];
    const graffitiOverlay = gt ? `
      <g transform="translate(148,92) rotate(-7)">
        <polygon points="-34,-9 28,-11 36,6 -28,9" fill="${gt.sub}" fill-opacity="0.24"/>
        <circle cx="-31" cy="-5" r="2.4" fill="${gt.col}"/><circle cx="33" cy="4" r="1.9" fill="${gt.sub}"/>
        <line x1="-18" y1="6" x2="-18" y2="14" stroke="${gt.col}" stroke-width="1.7" stroke-linecap="round"/>
        <line x1="9" y1="5" x2="9" y2="12" stroke="${gt.sub}" stroke-width="1.4" stroke-linecap="round"/>
        <text x="0" y="3" fill="${gt.col}" stroke="#05070c" stroke-width="2.4" paint-order="stroke" font-size="11" font-weight="900" font-style="italic" font-family="Impact,'Arial Black',sans-serif" text-anchor="middle" letter-spacing="0.8">${gt.tag}</text>
      </g>` : '';

    return `<svg viewBox="0 0 360 156" style="width:100%;height:auto;border-radius:6px;display:block;box-shadow:inset 0 0 18px rgba(0,0,0,0.65)" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${C.bg1}"/>
          <stop offset="100%" stop-color="${C.bg2}"/>
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="358" height="154" rx="6" fill="url(#${gid})" stroke="${C.grid}" stroke-opacity="0.55" stroke-width="1.4"/>
      <path d="M0 32h360M0 64h360M0 96h360M0 128h360M60 0v156M120 0v156M180 0v156M240 0v156M300 0v156" stroke="${C.grid}" stroke-opacity="0.10" stroke-width="1"/>
      ${sceneBg}
      <rect x="8" y="7" width="56" height="14" rx="2" fill="${C.acc}" fill-opacity="0.16" stroke="${C.acc}" stroke-width="1"/>
      <text x="36" y="17" fill="${C.acc}" font-size="8.5" font-weight="800" font-family="monospace" text-anchor="middle">${C.code}</text>
      <text x="70" y="17" fill="#f8fafc" font-size="9.5" font-weight="800" font-family="monospace">${C.title}</text>
      <text x="350" y="16" fill="${C.acc}" font-size="7.8" font-weight="800" font-family="monospace" text-anchor="end">${C.cls}</text>
      <ellipse cx="158" cy="133" rx="104" ry="8" fill="rgba(0,0,0,0.55)"/>
      ${art}
      ${graffitiOverlay}
      <rect x="8" y="139" width="344" height="12" rx="2" fill="rgba(2,6,23,0.72)"/>
      <text x="14" y="148" fill="#cbd5e1" font-size="7.5" font-weight="700" font-family="monospace">SPEC // ${C.spec}</text>
      <text x="346" y="148" fill="${C.acc}" font-size="7.5" font-weight="800" font-family="monospace" text-anchor="end">CUSTOM LIVERY REV.6</text>
    </svg>`;
  }

  function raidSilhouetteHtml() {
    return `<svg viewBox="0 0 680 236" style="width:100%;height:auto;border-radius:8px;display:block;box-shadow:inset 0 0 32px rgba(0,0,0,0.85)" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="raidSilBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#05070b"/>
          <stop offset="55%" stop-color="#11080d"/>
          <stop offset="100%" stop-color="#070a10"/>
        </linearGradient>
        <radialGradient id="raidSilBacklight" cx="50%" cy="54%" r="46%">
          <stop offset="0%" stop-color="#e5484d" stop-opacity="0.24"/>
          <stop offset="58%" stop-color="#e09f3e" stop-opacity="0.07"/>
          <stop offset="100%" stop-color="#05070b" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect x="1" y="1" width="678" height="234" rx="8" fill="url(#raidSilBg)" stroke="#3b1c22" stroke-width="1.5"/>
      <path d="M0 44h680M0 88h680M0 132h680M0 176h680M85 0v236M170 0v236M255 0v236M340 0v236M425 0v236M510 0v236M595 0v236" stroke="#e5484d" stroke-opacity="0.07" stroke-width="1"/>
      <ellipse cx="340" cy="126" rx="260" ry="96" fill="url(#raidSilBacklight)"/>
      <polygon points="145,0 210,0 295,214 95,214" fill="#e5484d" opacity="0.05"/>
      <polygon points="535,0 470,0 385,214 585,214" fill="#f3c669" opacity="0.04"/>
      <ellipse cx="340" cy="204" rx="215" ry="13" fill="rgba(0,0,0,0.75)"/>
      <!-- Colossal Unreleased Raid Boss Black-Ops Silhouette -->
      <ellipse cx="340" cy="78" rx="118" ry="24" transform="rotate(-6 340 78)" fill="none" stroke="#3f1920" stroke-width="3" stroke-dasharray="16 7"/>
      <polygon points="58,64 232,110 178,136 42,96" fill="#06080c" stroke="#2b3545" stroke-width="1.6"/>
      <polygon points="86,32 252,92 204,114" fill="#05070a" stroke="#451a23" stroke-width="1.6"/>
      <polygon points="622,64 448,110 502,136 638,96" fill="#06080c" stroke="#2b3545" stroke-width="1.6"/>
      <polygon points="594,32 428,92 476,114" fill="#05070a" stroke="#451a23" stroke-width="1.6"/>
      <polygon points="118,194 166,132 246,104 304,52 340,30 376,52 434,104 514,132 562,194 476,206 204,206" fill="#040609" stroke="#36465e" stroke-width="2"/>
      <polygon points="220,104 186,44 258,86" fill="#05070a" stroke="#4c1d26" stroke-width="1.5"/>
      <polygon points="460,104 494,44 422,86" fill="#05070a" stroke="#4c1d26" stroke-width="1.5"/>
      <polygon points="144,148 74,174 152,186" fill="#05070a" stroke="#2b3545" stroke-width="1.5"/>
      <polygon points="536,148 606,174 528,186" fill="#05070a" stroke="#2b3545" stroke-width="1.5"/>
      <!-- Only Faint Glowing Eyes & Classified Core Visible -->
      <polygon points="306,86 330,92 312,97" fill="#e5484d"/>
      <polygon points="374,86 350,92 368,97" fill="#e5484d"/>
      <circle cx="340" cy="132" r="16" fill="none" stroke="#e5484d" stroke-width="1.6" stroke-dasharray="4 4" opacity="0.8"/>
      <circle cx="340" cy="132" r="5" fill="#f3c669" opacity="0.85"/>
      <rect x="14" y="12" width="118" height="18" rx="3" fill="rgba(229,72,77,0.14)" stroke="#e5484d" stroke-width="1"/>
      <text x="73" y="24" fill="#fca5a5" font-size="9.5" font-weight="800" font-family="monospace" text-anchor="middle">RAID // CLASSIFIED</text>
      <text x="664" y="24" fill="#8fa0b5" font-size="9.5" font-weight="700" font-family="monospace" text-anchor="end">BOSS SILHOUETTE TEASER</text>
      <g transform="rotate(-6 340 136)">
        <rect x="196" y="118" width="288" height="34" rx="4" fill="rgba(8,11,16,0.92)" stroke="#e5484d" stroke-width="1.6"/>
        <text x="340" y="139" fill="#f8fafc" font-size="13" font-weight="900" font-family="monospace" letter-spacing="2.2" text-anchor="middle">COMING SOON // 추후 출시</text>
      </g>
      <rect x="12" y="214" width="656" height="15" rx="3" fill="rgba(5,8,13,0.82)"/>
      <text x="20" y="224.5" fill="#9fb0c4" font-size="8.5" font-weight="700" font-family="monospace">CODE: ARCHON-COLOSSUS // SIGNAL ENCRYPTED — RAID MODE UNDER FINAL BALANCING</text>
      <text x="660" y="224.5" fill="#f3c669" font-size="8.5" font-weight="800" font-family="monospace" text-anchor="end">UNRELEASED</text>
    </svg>`;
  }

  function chassisTierBadgeHtml(tier) {
    if (tier === '신화') return `<span class="rbadge" style="color:#fca5a5;background:#240d11;border:1px solid #e5484d">신화 · 미공개</span>`;
    if (tier === '레전드' || tier === '전설') return `<span class="rbadge" style="color:#fef08a;background:#2b1e0d;border:1px solid #e09f3e">전설 · 3.0x</span>`;
    if (tier === '에픽') return `<span class="rbadge" style="color:#7dd3fc;background:#102538;border:1px solid #3898ec">에픽 · 2.0x</span>`;
    if (tier === '레어') return `<span class="rbadge" style="color:#86efac;background:#11261b;border:1px solid #2ea043">레어 · 1.5x</span>`;
    return `<span class="rbadge" style="color:#cbd5e1;background:#1b2330;border:1px solid #475569">일반 · 1.0x</span>`;
  }

  // Clean Vector Command Icons (Replaces AI emoji clutter in non-ingame UI)

  // === 24 Dedicated Tactical Card Icons (Unique Vector Emblem per Card) ===
  Object.assign(SVGS, {
    tc_tutorial_pick: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#1b1608" stroke="#f59e0b" stroke-width="2"/><path d="M20 9l3.2 6.6 7.3 1-5.3 5.1 1.3 7.3L20 25.5 13.5 29l1.3-7.3-5.3-5.1 7.3-1z" fill="#fbbf24" stroke="#fef3c7" stroke-width="1.2"/></svg>`,
    tc_supply_drop: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#0d1f2d" stroke="#38bdf8" stroke-width="2"/><path d="M11 16c0-5 4-8 9-8s9 3 9 8H11z" fill="#38bdf8"/><path d="M12 16l5 6m11-6l-5 6m-3-6v6" stroke="#bae6fd" stroke-width="1.4"/><rect x="14" y="22" width="12" height="10" rx="2" fill="#f59e0b" stroke="#fef3c7" stroke-width="1.2"/><path d="M20 24.5v5M17.5 27h5" stroke="#111827" stroke-width="1.8"/></svg>`,
    tc_overdrive_dash: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#0f1d2e" stroke="#22d3ee" stroke-width="2"/><path d="M9 24h10l-3 6 15-12h-9l3-7-16 13z" fill="#22d3ee" stroke="#cffafe" stroke-width="1.1"/><path d="M6 15h6M5 20h5M7 29h6" stroke="#67e8f9" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    tc_executioner: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#240b12" stroke="#f43f5e" stroke-width="2"/><circle cx="20" cy="20" r="9" fill="none" stroke="#fb7185" stroke-width="2"/><circle cx="20" cy="20" r="3" fill="#f43f5e"/><path d="M20 7v5m0 16v5M7 20h5m16 0h5" stroke="#fda4af" stroke-width="2" stroke-linecap="round"/></svg>`,
    tc_iron_bastion: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#111827" stroke="#60a5fa" stroke-width="2"/><path d="M20 8l11 4.5v8.5c0 6.2-4.6 10.6-11 12.5C13.6 31.6 9 27.2 9 21v-8.5L20 8z" fill="#1e3a5f" stroke="#93c5fd" stroke-width="1.8"/><path d="M15 19l3.5 3.5L25.5 15" fill="none" stroke="#e0f2fe" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    tc_lucky_synth: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#0d201c" stroke="#34d399" stroke-width="2"/><rect x="11" y="11" width="18" height="18" rx="3" fill="#064e3b" stroke="#6ee7b7" stroke-width="1.6"/><path d="M15 23l3-4 3 2.5 4-5.5" fill="none" stroke="#a7f3d0" stroke-width="2" stroke-linecap="round"/><circle cx="25" cy="16" r="1.8" fill="#fde047"/></svg>`,
    tc_kill_blast: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#261209" stroke="#fb923c" stroke-width="2"/><path d="M20 8l3.5 6.8 7.5-2.3-4.2 6.5 5.7 5.2-7.6 1.1-1.4 7.7-4.5-6.1-6.5 4.1 1.6-7.5-7.1-3 6.7-3.8-1.2-7.5 6 4.7z" fill="#f97316" stroke="#fed7aa" stroke-width="1"/></svg>`,
    tc_boss_rage: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#280a0e" stroke="#ef4444" stroke-width="2"/><path d="M10 27l3-13 7 5 7-5 3 13H10z" fill="#dc2626" stroke="#fca5a5" stroke-width="1.6"/><circle cx="16.5" cy="22" r="1.7" fill="#fef08a"/><circle cx="23.5" cy="22" r="1.7" fill="#fef08a"/></svg>`,
    tc_crisis_shield: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#0b1f2e" stroke="#38bdf8" stroke-width="2"/><path d="M20 8l10 4v8c0 6-4.2 10.2-10 12-5.8-1.8-10-6-10-12v-8l10-4z" fill="#0284c7" fill-opacity="0.35" stroke="#7dd3fc" stroke-width="1.8"/><path d="M13 20h4l2-4 3 8 2-4h3" fill="none" stroke="#fde047" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    tc_periodic_drop: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#101829" stroke="#818cf8" stroke-width="2"/><ellipse cx="20" cy="20" rx="12" ry="5.5" transform="rotate(-24 20 20)" fill="none" stroke="#a5b4fc" stroke-width="1.6"/><circle cx="20" cy="20" r="5.5" fill="#6366f1" stroke="#e0e7ff" stroke-width="1.4"/><circle cx="29" cy="15" r="2.2" fill="#fbbf24"/></svg>`,
    tc_dash_crush: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#211509" stroke="#f59e0b" stroke-width="2"/><rect x="9" y="15" width="14" height="10" rx="3" fill="#d97706" stroke="#fde68a" stroke-width="1.5"/><path d="M24 12l7 8-7 8m4-13l5 5-5 5" fill="none" stroke="#fbbf24" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    tc_reaper_exec: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#1f0b24" stroke="#e879f9" stroke-width="2"/><path d="M13 29L26 11c3 2 5 6 4 10-2.5-2.2-5.5-3-8.5-2.2L15 29z" fill="#c026d3" stroke="#f5d0fe" stroke-width="1.4"/><path d="M11 26l18-8" stroke="#fde047" stroke-width="1.6" stroke-linecap="round"/></svg>`,
    tc_evo_resonance: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#1c102b" stroke="#c084fc" stroke-width="2"/><polygon points="20,8 30,20 20,32 10,20" fill="#7e22ce" stroke="#e9d5ff" stroke-width="1.6"/><circle cx="20" cy="20" r="4" fill="#fde047"/></svg>`,
    tc_elite_bounty: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#231a08" stroke="#facc15" stroke-width="2"/><circle cx="20" cy="19" r="9" fill="#ca8a04" stroke="#fef08a" stroke-width="1.8"/><path d="M20 14v10m-3-7.5h4.5a2 2 0 0 1 0 4h-3a2 2 0 0 0 0 4H23" fill="none" stroke="#fffbeb" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    tc_start_barrier: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#092228" stroke="#2dd4bf" stroke-width="2"/><polygon points="20,8 30,14 30,26 20,32 10,26 10,14" fill="#0f766e" fill-opacity="0.55" stroke="#5eead4" stroke-width="1.8"/><circle cx="20" cy="20" r="4.2" fill="#99f6e4"/></svg>`,
    tc_magnet_field: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#16142b" stroke="#60a5fa" stroke-width="2"/><path d="M13 13v8a7 7 0 0 0 14 0v-8" fill="none" stroke="#f87171" stroke-width="4" stroke-linecap="round"/><path d="M13 13v3m14-3v3" stroke="#e2e8f0" stroke-width="4" stroke-linecap="round"/><path d="M16 9l-2 3h4l-2 3" fill="none" stroke="#fde047" stroke-width="1.5"/></svg>`,
    tc_stat_atk: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#260e12" stroke="#fb7185" stroke-width="2"/><path d="M12 28L27 13m0 0h-6m6 0v6" fill="none" stroke="#fda4af" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14" cy="26" r="3" fill="#f43f5e"/></svg>`,
    tc_stat_hp: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#0b2416" stroke="#4ade80" stroke-width="2"/><rect x="17" y="10" width="6" height="20" rx="1.5" fill="#22c55e"/><rect x="10" y="17" width="20" height="6" rx="1.5" fill="#22c55e"/><rect x="17" y="10" width="6" height="20" rx="1.5" fill="none" stroke="#bbf7d0" stroke-width="1"/></svg>`,
    tc_stat_spd: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#0b1f2a" stroke="#38bdf8" stroke-width="2"/><path d="M11 26l7-6-7-6m9 12l7-6-7-6" fill="none" stroke="#7dd3fc" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    tc_stat_cd: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#0f172a" stroke="#60a5fa" stroke-width="2"/><circle cx="20" cy="20" r="9.5" fill="none" stroke="#93c5fd" stroke-width="2"/><path d="M20 14.5V20l4 2.5" fill="none" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    tc_stat_aoe: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#241509" stroke="#fb923c" stroke-width="2"/><circle cx="20" cy="20" r="10" fill="none" stroke="#fdba74" stroke-width="1.5" stroke-dasharray="3 2"/><circle cx="20" cy="20" r="5.5" fill="#f97316" fill-opacity="0.45" stroke="#fed7aa" stroke-width="1.6"/><circle cx="20" cy="20" r="2.2" fill="#fde047"/></svg>`,
    tc_stat_regen: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#0a241c" stroke="#34d399" stroke-width="2"/><path d="M20 10c4.5 5.2 7 8.8 7 12.2a7 7 0 0 1-14 0C13 18.8 15.5 15.2 20 10z" fill="#10b981" stroke="#a7f3d0" stroke-width="1.5"/><path d="M20 18.5v6m-3-3h6" stroke="#ecfdf5" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    tc_stat_reroll: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#1b1629" stroke="#a78bfa" stroke-width="2"/><path d="M13 17a8 8 0 0 1 13-3l2 2m-1 7a8 8 0 0 1-13 3l-2-2" fill="none" stroke="#c4b5fd" stroke-width="2.2" stroke-linecap="round"/><path d="M28 12v5h-5M12 28v-5h5" fill="none" stroke="#ddd6fe" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    tc_stat_crit: `<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="7" fill="#271207" stroke="#facc15" stroke-width="2"/><path d="M20 7l3.2 9.2L32 19.5l-8.8 3.3L20 32l-3.2-9.2L8 19.5l8.8-3.3z" fill="#eab308" stroke="#fef9c3" stroke-width="1.4"/><circle cx="20" cy="19.5" r="2.5" fill="#fff"/></svg>`
  });

  // === Currency, Material & Passive Perk SVG Icons for Supply Depot & Result Modal ===
  const CURRENCY_SVGS = {
    crystal: `<svg viewBox="0 0 24 24"><polygon points="12,2 20,8.5 16.8,21 7.2,21 4,8.5" fill="#0284c7" stroke="#bae6fd" stroke-width="1.5"/><polygon points="12,2 16.5,8.5 12,21 7.5,8.5" fill="#38bdf8" fill-opacity="0.78"/><polyline points="4,8.5 12,10.5 20,8.5" fill="none" stroke="#e0f2fe" stroke-width="1.1"/></svg>`,
    sample: `<svg viewBox="0 0 24 24"><path d="M9 3h6M10 3v5.2l-4.8 8.3A2.8 2.8 0 0 0 7.6 21h8.8a2.8 2.8 0 0 0 2.4-4.5L14 8.2V3" fill="#064e3b" stroke="#6ee7b7" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.2 15.5h9.6l1.4 2.4a1.2 1.2 0 0 1-1 1.8H6.8a1.2 1.2 0 0 1-1-1.8z" fill="#34d399"/><circle cx="11" cy="13" r="1.1" fill="#a7f3d0"/><circle cx="13.8" cy="11" r="0.9" fill="#a7f3d0"/></svg>`,
    blueprint: `<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2.5" fill="#1e3a8a" stroke="#93c5fd" stroke-width="1.6"/><path d="M7 8h10M7 12h6M7 16h10M15 11v6" stroke="#bfdbfe" stroke-width="1.3" stroke-linecap="round"/><circle cx="15" cy="12" r="1.8" fill="#60a5fa" stroke="#eff6ff" stroke-width="1"/></svg>`,
    scrap: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5.8" fill="#475569" stroke="#cbd5e1" stroke-width="1.8"/><circle cx="12" cy="12" r="2.2" fill="#0f172a"/><path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6l2.1 2.1m0-12.8l-2.1 2.1M7.7 16.3l-2.1 2.1" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/></svg>`,
    ticket_splus: `<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.5a2 2 0 0 0 0 5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.5a2 2 0 0 0 0-5V7z" fill="#92400e" stroke="#fde047" stroke-width="1.6"/><path d="M12 8.2l1.4 2.8 3.1.4-2.2 2.2.5 3.1-2.8-1.5-2.8 1.5.5-3.1-2.2-2.2 3.1-.4z" fill="#fde047"/></svg>`,
    splus_weapon: `<svg viewBox="0 0 24 24"><rect x="2.5" y="2.5" width="19" height="19" rx="4" fill="#7c2d12" stroke="#fbbf24" stroke-width="1.6"/><path d="M6 16.5L15.5 7l2 2L8 18.5H6v-2z" fill="#fde047"/><path d="M14 6l4 4" stroke="#fef3c7" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    passive_boost: `<svg viewBox="0 0 24 24"><polygon points="12,2.5 20,7 20,17 12,21.5 4,17 4,7" fill="#065f46" stroke="#6ee7b7" stroke-width="1.6"/><path d="M12 7v10m-4-6l4-4 4 4" fill="none" stroke="#a7f3d0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    speed_boost: `<svg viewBox="0 0 24 24"><rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="#1e1b4b" stroke="#38bdf8" stroke-width="1.6"/><path d="M7 17l5-5-5-5m6 10l5-5-5-5" fill="none" stroke="#fde047" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    raid_core: `<svg viewBox="0 0 24 24"><polygon points="12,2 21,12 12,22 3,12" fill="#881337" stroke="#fda4af" stroke-width="1.6"/><circle cx="12" cy="12" r="3.4" fill="#fde047"/></svg>`,
    gear_a: `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4" fill="#1e293b" stroke="#a78bfa" stroke-width="1.6"/><text x="12" y="16" text-anchor="middle" fill="#ddd6fe" font-size="11" font-weight="900" font-family="sans-serif">A</text></svg>`,
    gear_s: `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4" fill="#1e3a5f" stroke="#38bdf8" stroke-width="1.6"/><text x="12" y="16" text-anchor="middle" fill="#bae6fd" font-size="11" font-weight="900" font-family="sans-serif">S</text></svg>`
  };

  function currencyIconHtml(kind, size = 15) {
    const svg = CURRENCY_SVGS[kind] || CURRENCY_SVGS.crystal;
    return `<span class="sgr-cur-ico" style="width:${size}px;height:${size}px;display:inline-flex;align-items:center;justify-content:center;vertical-align:-2.5px;flex-shrink:0">${svg}</span>`;
  }

  const UI_GLYPHS = {
    deploy: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="5.5"/><path d="M8 1v3M8 12v3M1 8h3M12 8h3"/><circle cx="8" cy="8" r="1.5" fill="currentColor"/></svg>`,
    equip: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 1.5l5.5 2.2v4.1c0 3.5-2.3 5.7-5.5 6.8-3.2-1.1-5.5-3.3-5.5-6.8V3.7L8 1.5z"/></svg>`,
    shop: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="4.5" width="12" height="9.5" rx="1.5"/><path d="M5.5 4.5V3.2a2.5 2.5 0 015 0v1.3M2 8.5h12"/></svg>`,
    codex: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 2.5h7.5L13 5v8.5H3V2.5z"/><path d="M5.5 7h5M5.5 10h5"/></svg>`,
    raid: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="8,1.5 14,5 14,11 8,14.5 2,11 2,5"/><circle cx="8" cy="8" r="2.2"/></svg>`,
    pass: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1.5" y="4" width="13" height="8" rx="1.5"/><path d="M5.5 4v8M8.5 6.5h3.5M8.5 9.5h2.5"/></svg>`,
    rank: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 13.5h12M3.5 13.5V8h2.5v5.5M6.8 13.5V3.5h2.5v10M10.2 13.5V6h2.5v7.5"/></svg>`,
    mail: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1.5" y="3.5" width="13" height="9" rx="1.5"/><path d="M2 4.2L8 8.8l6-4.6"/></svg>`,
    cube3d: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="8,1.5 14,4.8 14,11.2 8,14.5 2,11.2 2,4.8"/><path d="M2 4.8L8 8l6-3.2M8 8v6.5"/></svg>`,
    crystal: `<svg viewBox="0 0 16 16" fill="none"><polygon points="8,1.2 13.5,6 8,14.8 2.5,6" fill="#e09f3e" stroke="#fef08a" stroke-width="1.1"/><polygon points="8,1.2 10.5,6 8,14.8" fill="#f3c669" opacity="0.6"/></svg>`,
    sample: `<svg viewBox="0 0 16 16" fill="none" stroke="#3898ec" stroke-width="1.4"><path d="M6 2h4M7 2v3.5L3.5 12a1.5 1.5 0 001.3 2.2h6.4a1.5 1.5 0 001.3-2.2L9 5.5V2"/><path d="M4.8 10.5h6.4" stroke="#7dd3fc"/></svg>`,
    blueprint: `<svg viewBox="0 0 16 16" fill="none" stroke="#60a5fa" stroke-width="1.4"><rect x="2.5" y="2" width="11" height="12" rx="1.2" fill="rgba(56,152,236,0.16)"/><path d="M5 5.5h6M5 8.2h6M5 10.8h4"/></svg>`,
    ticket: `<svg viewBox="0 0 16 16" fill="none" stroke="#f3c669" stroke-width="1.4"><path d="M1.5 4.5h13v2.3a1.4 1.4 0 000 2.4v2.3h-13V9.2a1.4 1.4 0 000-2.4V4.5z" fill="rgba(224,159,62,0.18)"/><path d="M6 4.5v7"/></svg>`,
    lock: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="3.5" y="7" width="9" height="6.5" rx="1.2"/><path d="M5.5 7V5a2.5 2.5 0 015 0v2"/></svg>`,
    check: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 8.3l3.2 3.2L13 4.8"/></svg>`
  };

  function uiIcon(name, size = 14) {
    const svg = UI_GLYPHS[name] || UI_GLYPHS.deploy;
    return `<span class="ui-ico" style="width:${size}px;height:${size}px">${svg}</span>`;
  }

  function iconHtml(key, size = 34) {
    const svg = SVGS[key] || SVGS.relic;
    return `<span class="sgr-ico" style="width:${size}px;height:${size}px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.48))">${svg}</span>`;
  }

  function starsHtml(lv, isEvo = false, isTranscend = false) {
    if (isTranscend) return `<span style="color:#f3c669;font-weight:800;letter-spacing:0.3px">초월 융합 (2칸)</span>`;
    if (isEvo) return `<span style="color:#f87171;font-weight:800;letter-spacing:0.3px">EVO 각성</span>`;
    let out = '';
    for (let i = 1; i <= 5; i++) {
      out += `<span style="color:${i <= lv ? '#e09f3e' : '#334155'}">★</span>`;
    }
    return `<span style="letter-spacing:1px;font-size:12px">${out}</span>`;
  }

  function traitBadgeHtml(kind, extra = '') {
    if (kind === 'transcend') {
      return `<span class="rbadge" style="color:#fef08a;background:#291f0e;border:1px solid #e09f3e">초월 융합 · 2칸${extra ? ' · ' + extra : ''}</span>`;
    }
    if (kind === 'evo') {
      return `<span class="rbadge" style="color:#fecdd3;background:#2c1218;border:1px solid #e5484d">1:1 융합 각성${extra ? ' · ' + extra : ''}</span>`;
    }
    if (kind === 'atk') {
      return `<span class="rbadge" style="color:#bae6fd;background:#112436;border:1px solid #3898ec">공격 무기${extra ? ' · ' + extra : ''}</span>`;
    }
    return `<span class="rbadge" style="color:#bbf7d0;background:#11261b;border:1px solid #2ea043">지원 특성${extra ? ' · ' + extra : ''}</span>`;
  }

  function gradeLabel(gradeIdx, isSPlus = false) {
    const g = EQ_GRADES[Math.max(0, Math.min(EQ_GRADES.length - 1, gradeIdx || 0))];
    return (isSPlus && g.idx >= 3) ? g.sPlusShort : g.short;
  }

  function gradeBadgeHtml(gradeIdx, extra = '', isSPlus = false) {
    const g = EQ_GRADES[Math.max(0, Math.min(EQ_GRADES.length - 1, gradeIdx || 0))];
    const lbl = g.idx === 11 ? 'UR++' : ((isSPlus && g.idx >= 3) ? `S+ · ${g.sPlusShort}` : g.label);
    return `<span class="rbadge" style="color:${g.color};background:${g.bg};border:1px solid ${g.border}">${lbl}${extra ? ' · ' + extra : ''}</span>`;
  }

  window.SGR_UI = {
    EQ_GRADES,
    uiIcon,
    currencyIconHtml,
    iconHtml,
    equipIconHtml,
    chassisConceptHtml,
    raidSilhouetteHtml,
    chassisTierBadgeHtml,
    starsHtml,
    traitBadgeHtml,
    gradeBadgeHtml,
    gradeLabel
  };
})();
