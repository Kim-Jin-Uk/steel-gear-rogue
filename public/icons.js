(() => {
  // ===========================================================================
  // Steel Gear Rogue v2.0 — Nano-Banana Glossy Cel-Shaded Icons & Gear Grades
  // (Survivor.io / TangTang Commando Style Multi-Layer Cel-Shaded Game Icons)
  // ===========================================================================

  const EQ_GRADES = [
    { id: 'c',   idx: 0,  label: 'C 일반',  short: 'C',   sPlusShort: 'C',    color: '#cbd5e1', bg: 'linear-gradient(180deg,#334155,#1e293b)', border: '#64748b', mult: 1.00 },
    { id: 'b',   idx: 1,  label: 'B 고급',  short: 'B',   sPlusShort: 'B',    color: '#86efac', bg: 'linear-gradient(180deg,#166534,#052e16)', border: '#22c55e', mult: 1.35 },
    { id: 'a',   idx: 2,  label: 'A 희귀',  short: 'A',   sPlusShort: 'A',    color: '#7dd3fc', bg: 'linear-gradient(180deg,#0369a1,#082f49)', border: '#38bdf8', mult: 1.75 },
    { id: 's',   idx: 3,  label: 'S 에픽',  short: 'S',   sPlusShort: 'S+',   color: '#e9d5ff', bg: 'linear-gradient(180deg,#7e22ce,#3b0764)', border: '#c084fc', mult: 2.30 },
    { id: 's1',  idx: 4,  label: 'S1',      short: 'S1',  sPlusShort: 'S1+',  color: '#f0abfc', bg: 'linear-gradient(180deg,#9333ea,#4a044e)', border: '#d946ef', mult: 2.75 },
    { id: 's2',  idx: 5,  label: 'S2',      short: 'S2',  sPlusShort: 'S2+',  color: '#f5d0fe', bg: 'linear-gradient(180deg,#a21caf,#4a044e)', border: '#e879f9', mult: 3.25 },
    { id: 'ss',  idx: 6,  label: 'SS 전설', short: 'SS',  sPlusShort: 'SS+',  color: '#fef08a', bg: 'linear-gradient(180deg,#d97706,#78350f)', border: '#fbbf24', mult: 3.90 },
    { id: 'ss1', idx: 7,  label: 'SS1',     short: 'SS1', sPlusShort: 'SS1+', color: '#fef08a', bg: 'linear-gradient(180deg,#ea580c,#7c2d12)', border: '#f59e0b', mult: 4.45 },
    { id: 'ss2', idx: 8,  label: 'SS2',     short: 'SS2', sPlusShort: 'SS2+', color: '#fef9c3', bg: 'linear-gradient(180deg,#eab308,#713f12)', border: '#facc15', mult: 5.05 },
    { id: 'ss3', idx: 9,  label: 'SS3',     short: 'SS3', sPlusShort: 'SS3+', color: '#ffffff', bg: 'linear-gradient(180deg,#f59e0b,#78350f)', border: '#fde047', mult: 5.70 },
    { id: 'ur',  idx: 10, label: 'UR 신화', short: 'UR',  sPlusShort: 'UR+',  color: '#ffe4e6', bg: 'linear-gradient(180deg,#e11d48,#4c0519)', border: '#fb7185', mult: 6.60 }
  ];

  // Helper to wrap each Nano-Banana style cel-shaded artwork in a beveled glossy game frame
  function frame(bg1, bg2, rim, inner) {
    return `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="60" height="60" rx="13" fill="#090d16" stroke="${rim}" stroke-width="3"/>
      <rect x="5" y="5" width="54" height="54" rx="10" fill="${bg1}"/>
      <path d="M5 15C5 9.5 9.5 5 15 5h34c5.5 0 10 4.5 10 10v12c-16 6-38 6-54 0V15z" fill="${bg2}" opacity="0.45"/>
      ${inner}
      <rect x="5.5" y="5.5" width="53" height="53" rx="9.5" stroke="rgba(255,255,255,0.24)" stroke-width="1.4"/>
    </svg>`;
  }

  const SVGS = {
    // ================= 6 Equipment Slots (Nano-Banana Design Sheet Match) =================
    weapon: frame('#274e2b', '#4ade80', '#94a3b8', `
      <path d="M26 49l5-13h19l4 13H26z" fill="#4d6b3c" stroke="#0f172a" stroke-width="2.6" stroke-linejoin="round"/>
      <rect x="28" y="25" width="24" height="14" rx="3" fill="#65834d" stroke="#0f172a" stroke-width="2.6"/>
      <path d="M12 17l24 7-4 11-24-7 4-11z" fill="#64748b" stroke="#0f172a" stroke-width="2.6" stroke-linejoin="round"/>
      <ellipse cx="13" cy="22.5" rx="4.8" ry="6.5" transform="rotate(-18 13 22.5)" fill="#0ea5e9" stroke="#0f172a" stroke-width="2.4"/>
      <ellipse cx="13" cy="22.5" rx="2.6" ry="3.8" transform="rotate(-18 13 22.5)" fill="#e0f2fe"/>
      <path d="M8 14l4 3M6 24l4-1M14 31l2-3M21 19l-2 5M26 21l-2 5" stroke="#67e8f9" stroke-width="2" stroke-linecap="round"/>
      <rect x="37" y="20" width="8" height="4" rx="1" fill="#38bdf8" stroke="#0f172a" stroke-width="1.8"/>
    `),
    optics: frame('#4a1d6e', '#c084fc', '#cbd5e1', `
      <rect x="24" y="42" width="22" height="9" rx="2" fill="#475569" stroke="#0f172a" stroke-width="2.5"/>
      <path d="M18 22l18-5 15 6v14l-15 6-18-5V22z" fill="#64748b" stroke="#0f172a" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M18 22l12-4 7 3-11 4-8-3z" fill="#7c8b65" stroke="#0f172a" stroke-width="2"/>
      <ellipse cx="21" cy="30" rx="8.5" ry="10.5" fill="#0c4a6e" stroke="#0f172a" stroke-width="2.6"/>
      <ellipse cx="21" cy="30" rx="6" ry="7.8" fill="#22d3ee"/>
      <ellipse cx="19" cy="27" rx="2.2" ry="3" fill="#ffffff" opacity="0.85"/>
      <circle cx="19" cy="31" r="9.5" stroke="#f43f5e" stroke-width="1.8" stroke-dasharray="4 3"/>
      <path d="M9 31h6M23 31h6M19 20v6M19 36v6" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/>
    `),
    servo: frame('#78350f', '#fbbf24', '#f59e0b', `
      <path d="M30 11l4 4 6-2 3 5 6 1-1 6 4 4-3 5 2 6-5 3-1 6-6 1-4 4-5-3-6 2-3-5-6-1 1-6-4-4 3-5-2-6 5-3 1-6 6-1 4-4z" fill="#eab308" stroke="#0f172a" stroke-width="2.6" stroke-linejoin="round"/>
      <circle cx="31" cy="32" r="11" fill="#475569" stroke="#0f172a" stroke-width="2.5"/>
      <circle cx="31" cy="32" r="6.5" fill="#f59e0b" stroke="#0f172a" stroke-width="2.2"/>
      <path d="M34 28l15-7v11l-15 5V28z" fill="#d97706" stroke="#0f172a" stroke-width="2.4" stroke-linejoin="round"/>
      <rect x="44" y="18" width="9" height="14" rx="3" fill="#94a3b8" stroke="#0f172a" stroke-width="2.2"/>
      <circle cx="48.5" cy="23" r="2" fill="#fde047"/><circle cx="44" cy="43" r="4.5" fill="#94a3b8" stroke="#0f172a" stroke-width="2.2"/>
      <circle cx="44" cy="43" r="2" fill="#fef08a"/>
    `),
    armor: frame('#4c1d95', '#a855f7', '#cbd5e1', `
      <path d="M18 13h26l8 8v22l-8 9H18l-7-9V21l7-8z" fill="#64748b" stroke="#0f172a" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M21 17h20l5 5v18l-5 6H21l-5-6V22l5-5z" fill="#eab308" stroke="#0f172a" stroke-width="2"/>
      <path d="M19 20l9 9M29 17l16 16M16 30l16 16" stroke="#18181b" stroke-width="4.5"/>
      <rect x="21" y="23" width="10" height="6" rx="1" fill="#94a3b8" stroke="#0f172a" stroke-width="2"/>
      <rect x="32" y="23" width="10" height="6" rx="1" fill="#94a3b8" stroke="#0f172a" stroke-width="2"/>
      <rect x="21" y="30" width="10" height="6" rx="1" fill="#94a3b8" stroke="#0f172a" stroke-width="2"/>
      <rect x="32" y="30" width="10" height="6" rx="1" fill="#94a3b8" stroke="#0f172a" stroke-width="2"/>
      <rect x="21" y="37" width="10" height="6" rx="1" fill="#94a3b8" stroke="#0f172a" stroke-width="2"/>
      <rect x="32" y="37" width="10" height="6" rx="1" fill="#94a3b8" stroke="#0f172a" stroke-width="2"/>
    `),
    reactor: frame('#0c4a6e', '#38bdf8', '#94a3b8', `
      <circle cx="32" cy="32" r="18" fill="#475569" stroke="#0f172a" stroke-width="2.8"/>
      <circle cx="32" cy="32" r="13.5" fill="#0284c7" stroke="#0f172a" stroke-width="2.2"/>
      <circle cx="32" cy="32" r="8.5" fill="#67e8f9"/>
      <circle cx="30" cy="30" r="4" fill="#ffffff"/>
      <path d="M32 14v5M32 45v5M14 32h5M45 32h5M19 19l4 4M41 41l4 4M45 19l-4 4M23 41l-4 4" stroke="#f59e0b" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M11 24l4 3-3 4M53 24l-4 3 3 4M26 10l4 3 4-3" stroke="#bae6fd" stroke-width="1.8" stroke-linecap="round"/>
    `),
    treads: frame('#1e4620', '#4ade80', '#94a3b8', `
      <path d="M14 33l20-16c6-3 16 1 17 8 1 6-3 12-10 15L22 49c-7 2-13-3-13-9 0-3 2-5 5-7z" fill="#475569" stroke="#0f172a" stroke-width="2.8"/>
      <path d="M19 34l18-12 10 4-18 13-10-5z" fill="#5f7a4b" stroke="#0f172a" stroke-width="2.2"/>
      <circle cx="19" cy="42" r="5" fill="#94a3b8" stroke="#0f172a" stroke-width="2.2"/>
      <circle cx="29" cy="39" r="5" fill="#94a3b8" stroke="#0f172a" stroke-width="2.2"/>
      <circle cx="39" cy="35" r="5" fill="#94a3b8" stroke="#0f172a" stroke-width="2.2"/>
      <circle cx="46" cy="29" r="4.5" fill="#94a3b8" stroke="#0f172a" stroke-width="2.2"/>
    `),

    // ================= 14 Attack Weapon Traits (Nano-Banana Skill Sheet Match) =================
    blade: frame('#0f2942', '#38bdf8', '#7dd3fc', `
      <path d="M51 12L31 24l9 9 12-21z" fill="#67e8f9" stroke="#0f172a" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M49 14L27 36l-4-4L45 12l4 2z" fill="#e0f2fe"/>
      <path d="M21 31l12 12-4 4-12-12 4-4z" fill="#38bdf8" stroke="#0f172a" stroke-width="2.4"/>
      <rect x="12" y="40" width="13" height="10" rx="2" transform="rotate(-45 12 40)" fill="#64748b" stroke="#0f172a" stroke-width="2.4"/>
      <circle cx="25" cy="39" r="4" fill="#22d3ee" stroke="#0f172a" stroke-width="2"/>
      <path d="M31 16l-3 6 5 1M45 29l-5 2 2 5" stroke="#bae6fd" stroke-width="1.8" stroke-linecap="round"/>
    `),
    orbital_saw: frame('#432008', '#fb923c', '#f59e0b', `
      <circle cx="32" cy="32" r="20" stroke="#fb923c" stroke-width="2.2" stroke-dasharray="5 3"/>
      <path d="M32 11l4 5 6-2 1 6 6 1-2 6 5 4-5 4 2 6-6 1-1 6-6-2-4 5-4-5-6 2-1-6-6-1 2-6-5-4 5-4-2-6 6-1 1-6 6 2 4-5z" fill="#cbd5e1" stroke="#0f172a" stroke-width="2.4" stroke-linejoin="round"/>
      <circle cx="32" cy="32" r="10" fill="#64748b" stroke="#0f172a" stroke-width="2.2"/>
      <circle cx="32" cy="32" r="4.5" fill="#1e293b" stroke="#fde047" stroke-width="2"/>
    `),
    he_cannon: frame('#451a03', '#f97316', '#fbbf24', `
      <circle cx="26" cy="38" r="14" fill="#ea580c"/>
      <circle cx="28" cy="36" r="9" fill="#fde047"/>
      <path d="M47 15c3 3 2 9-3 14L31 42l-9-9 13-13c5-5 9-7 12-5z" fill="#6b7280" stroke="#0f172a" stroke-width="2.6"/>
      <path d="M41 18l5 5-5 5-5-5 5-5z" fill="#f97316" stroke="#0f172a" stroke-width="2"/>
      <path d="M22 33l-7 2 5 5 2 7 5-5-5-9z" fill="#475569" stroke="#0f172a" stroke-width="2.2"/>
      <path d="M13 24l6 4M14 48l6-5M38 48l-3-6" stroke="#fef08a" stroke-width="2.2" stroke-linecap="round"/>
    `),
    missile: frame('#162a3d', '#38bdf8', '#94a3b8', `
      <path d="M12 50c4-8 10-12 16-10 2 6-2 12-10 14 0-2-2-4-6-4z" fill="#fb923c"/>
      <path d="M51 13c2 2 1 8-4 13L32 41l-9-9 15-15c5-5 11-6 13-4z" fill="#f8fafc" stroke="#0f172a" stroke-width="2.6"/>
      <path d="M51 13c2 2 1 7-3 11l-8-8c4-4 9-5 11-3z" fill="#ef4444" stroke="#0f172a" stroke-width="2.2"/>
      <path d="M42 18l5 3-4 2-3-3 2-2z" fill="#ffffff"/>
      <path d="M25 32l-9 1 4 7 7 4 1-9-3-3z" fill="#ef4444" stroke="#0f172a" stroke-width="2.2"/>
    `),
    lightning: frame('#0f2347', '#38bdf8', '#7dd3fc', `
      <ellipse cx="32" cy="48" rx="14" ry="4.5" fill="#64748b" stroke="#0f172a" stroke-width="2.2"/>
      <ellipse cx="32" cy="40" rx="12" ry="3.8" fill="#38bdf8" stroke="#0f172a" stroke-width="2"/>
      <ellipse cx="32" cy="33" rx="11" ry="3.5" fill="#7dd3fc" stroke="#0f172a" stroke-width="2"/>
      <path d="M35 9L22 26h9l-4 13 15-17h-9l2-13z" fill="#e0f2fe" stroke="#0284c7" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M11 20l9 5-5 6M53 18l-9 6 5 5M13 42l8-4M51 42l-8-4" stroke="#67e8f9" stroke-width="2" stroke-linecap="round"/>
    `),
    molotov: frame('#3b180c', '#f97316', '#fbbf24', `
      <ellipse cx="32" cy="48" rx="20" ry="7" fill="#7c2d12" stroke="#0f172a" stroke-width="2.4"/>
      <path d="M18 44c3-8 9-12 14-22 6 8 11 13 14 22-6 4-22 4-28 0z" fill="#f97316"/>
      <rect x="23" y="23" width="18" height="22" rx="3" transform="rotate(14 32 34)" fill="#b45309" stroke="#0f172a" stroke-width="2.5"/>
      <path d="M23 30l17 4M21 37l17 4" stroke="#0f172a" stroke-width="2.2"/>
      <path d="M26 22c1-7 6-9 8-13 2 5 6 7 5 13-3 3-10 3-13 0z" fill="#fde047" stroke="#ea580c" stroke-width="1.8"/>
    `),
    gatling: frame('#42290a', '#fbbf24', '#f59e0b', `
      <path d="M43 18l13-6-4 10 9 1-10 5 6 5-11-2" fill="#fde047"/>
      <rect x="14" y="28" width="18" height="14" rx="3" transform="rotate(-24 23 35)" fill="#d97706" stroke="#0f172a" stroke-width="2.5"/>
      <path d="M26 24l18-8 6 13-18 8-6-13z" fill="#eab308" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round"/>
      <ellipse cx="47" cy="22.5" rx="4.5" ry="7.2" transform="rotate(-24 47 22.5)" fill="#fef08a" stroke="#0f172a" stroke-width="2.4"/>
      <path d="M18 43c2 6 9 8 14 4" stroke="#fbbf24" stroke-width="4" stroke-dasharray="3 2"/>
    `),
    drill: frame('#0e2a47', '#38bdf8', '#7dd3fc', `
      <path d="M14 50l14-14" stroke="#94a3b8" stroke-width="5" stroke-linecap="round"/>
      <path d="M50 14L24 30l10 10L50 14z" fill="#e2e8f0" stroke="#0f172a" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M28 28l8 8M34 23l6 6M40 19l4 4" stroke="#0284c7" stroke-width="2.4"/>
      <ellipse cx="33" cy="31" rx="14" ry="5.5" transform="rotate(45 33 31)" stroke="#fde047" stroke-width="2.4"/>
      <ellipse cx="37" cy="27" rx="10" ry="4" transform="rotate(45 37 27)" stroke="#67e8f9" stroke-width="2.2"/>
    `),
    boomerang: frame('#1e1b4b', '#818cf8', '#60a5fa', `
      <path d="M32 10c9 0 15 6 14 14-4-4-9-4-14-1V10zM54 32c0 9-6 15-14 14 4-4 4-9 1-14h13zM32 54c-9 0-15-6-14-14 4 4 9 4 14 1v13zM10 32c0-9 6-15 14-14-4 4-4 9-1 14H10z" fill="#60a5fa" stroke="#0f172a" stroke-width="2.3" stroke-linejoin="round"/>
      <circle cx="32" cy="32" r="11" stroke="#c084fc" stroke-width="4.5"/>
      <circle cx="32" cy="32" r="5" fill="#0f172a" stroke="#67e8f9" stroke-width="2.2"/>
    `),
    shock_dash: frame('#422508', '#fbbf24', '#f59e0b', `
      <ellipse cx="32" cy="34" rx="22" ry="11" stroke="#fbbf24" stroke-width="3"/>
      <ellipse cx="32" cy="34" rx="14" ry="7" stroke="#fef08a" stroke-width="2.6"/>
      <circle cx="32" cy="33" r="6" fill="#ffffff"/>
      <path d="M32 11v12M32 43v10M10 33h12M42 33h12M16 18l9 9M48 18l-9 9M16 48l9-9M48 48l-9-9" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/>
    `),
    drone: frame('#112a3d', '#34d399', '#64748b', `
      <ellipse cx="16" cy="24" rx="8" ry="4" fill="#7dd3fc" opacity="0.55" stroke="#0f172a" stroke-width="1.8"/>
      <ellipse cx="48" cy="24" rx="8" ry="4" fill="#7dd3fc" opacity="0.55" stroke="#0f172a" stroke-width="1.8"/>
      <ellipse cx="18" cy="40" rx="7" ry="3.5" fill="#7dd3fc" opacity="0.55" stroke="#0f172a" stroke-width="1.8"/>
      <ellipse cx="46" cy="40" rx="7" ry="3.5" fill="#7dd3fc" opacity="0.55" stroke="#0f172a" stroke-width="1.8"/>
      <path d="M16 24l32 16M48 24L18 40" stroke="#475569" stroke-width="3.5"/>
      <rect x="23" y="23" width="18" height="16" rx="4" fill="#65834d" stroke="#0f172a" stroke-width="2.6"/>
      <circle cx="32" cy="36" r="3.2" fill="#22d3ee" stroke="#0f172a" stroke-width="1.8"/>
      <path d="M25 40l-3 7M39 40l3 7" stroke="#334155" stroke-width="3" stroke-linecap="round"/>
    `),
    turret_pod: frame('#431910', '#f87171', '#d97706', `
      <path d="M20 49l6-8h12l6 8M32 41v9" stroke="#64748b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="19" y="21" width="26" height="17" rx="4" fill="#94a3b8" stroke="#0f172a" stroke-width="2.6"/>
      <circle cx="32" cy="29.5" r="4.5" fill="#ef4444" stroke="#0f172a" stroke-width="2"/>
      <rect x="10" y="24" width="11" height="4.5" rx="1.5" fill="#475569" stroke="#0f172a" stroke-width="2"/>
      <rect x="10" y="30" width="11" height="4.5" rx="1.5" fill="#475569" stroke="#0f172a" stroke-width="2"/>
      <rect x="43" y="24" width="11" height="4.5" rx="1.5" fill="#475569" stroke="#0f172a" stroke-width="2"/>
      <rect x="43" y="30" width="11" height="4.5" rx="1.5" fill="#475569" stroke="#0f172a" stroke-width="2"/>
    `),
    forcefield: frame('#08362c', '#34d399', '#64748b', `
      <ellipse cx="32" cy="43" rx="20" ry="7" fill="#10b981" opacity="0.35" stroke="#6ee7b7" stroke-width="2"/>
      <path d="M12 43C12 27 20 17 32 17s20 10 20 26" fill="#34d399" fill-opacity="0.35" stroke="#a7f3d0" stroke-width="2.6"/>
      <path d="M22 23l10-4 10 4v9l-10 5-10-5v-9zM14 35l8-3v9l-8 2M50 35l-8-3v9l8 2" stroke="#ecfdf5" stroke-width="1.5" opacity="0.8"/>
    `),
    laser: frame('#2a124c', '#c084fc', '#e9d5ff', `
      <path d="M10 54L33 33" stroke="#fde047" stroke-width="8" stroke-linecap="round"/>
      <path d="M10 54L33 33" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/>
      <rect x="33" y="19" width="11" height="16" rx="2" transform="rotate(42 38 27)" fill="#cbd5e1" stroke="#0f172a" stroke-width="2.4"/>
      <rect x="21" y="12" width="13" height="8" rx="1" transform="rotate(42 27 16)" fill="#3b82f6" stroke="#0f172a" stroke-width="2.2"/>
      <rect x="44" y="31" width="13" height="8" rx="1" transform="rotate(42 50 35)" fill="#3b82f6" stroke="#0f172a" stroke-width="2.2"/>
      <ellipse cx="33" cy="33" rx="6" ry="3.5" transform="rotate(42 33 33)" fill="#f59e0b" stroke="#0f172a" stroke-width="2"/>
    `),

    // ================= 14 Support Traits (Nano-Banana Glossy Passive Icons) =================
    sup_maxhp: frame('#4c0519', '#fb7185', '#f43f5e', `
      <path d="M32 50S13 38 13 24a10 10 0 0119-4 10 10 0 0119 4c0 14-19 26-19 26z" fill="#f43f5e" stroke="#0f172a" stroke-width="2.8"/>
      <path d="M29 22h6v5h5v6h-5v5h-6v-5h-5v-6h5v-5z" fill="#fff1f2"/>
    `),
    sup_melee: frame('#450a0a', '#f87171', '#fb923c', `
      <path d="M15 47L47 15M35 15h12v12" stroke="#fde047" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M49 47L17 15M29 15H17v12" stroke="#fb7185" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    `),
    sup_aoe: frame('#431407', '#fb923c', '#fdba74', `
      <circle cx="32" cy="32" r="17" stroke="#fb923c" stroke-width="3" stroke-dasharray="5 3"/>
      <circle cx="32" cy="32" r="9" fill="#fde047" stroke="#0f172a" stroke-width="2.2"/>
      <path d="M32 9v7M32 48v7M9 32h7M48 32h7" stroke="#fef08a" stroke-width="3" stroke-linecap="round"/>
    `),
    sup_blast: frame('#451a03', '#f97316', '#fbbf24', `
      <path d="M32 10l5 11 12-3-6 11 10 8-12 2 2 12-11-7-11 7 2-12-12-2 10-8-6-11 12 3 5-11z" fill="#fb923c" stroke="#0f172a" stroke-width="2.4" stroke-linejoin="round"/>
      <circle cx="32" cy="32" r="6.5" fill="#fef08a"/>
    `),
    sup_vuln: frame('#1a2e05', '#a3e635', '#84cc16', `
      <path d="M25 13h14v7l9 19a7 7 0 01-6 10H22a7 7 0 01-6-10l9-19v-7z" fill="#4d7c0f" stroke="#0f172a" stroke-width="2.6"/>
      <path d="M18 37h28l-2 9H20l-2-9z" fill="#a3e635"/>
      <circle cx="28" cy="41" r="2.2" fill="#ecfccb"/><circle cx="36" cy="39" r="3" fill="#ecfccb"/>
    `),
    sup_scrap: frame('#422006', '#fbbf24', '#f59e0b', `
      <circle cx="32" cy="32" r="15" fill="#d97706" stroke="#0f172a" stroke-width="2.6"/>
      <circle cx="32" cy="32" r="8" fill="#fef08a" stroke="#0f172a" stroke-width="2.2"/>
      <path d="M32 12v5M32 47v5M12 32h5M47 32h5" stroke="#fde047" stroke-width="3.5" stroke-linecap="round"/>
    `),
    sup_pierce: frame('#2e1065', '#c084fc', '#a855f7', `
      <polygon points="32,12 49,45 15,45" fill="#9333ea" stroke="#0f172a" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M11 36l42-12M43 19l10 5-7 8" stroke="#fef08a" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    `),
    sup_projspd: frame('#083344', '#22d3ee', '#38bdf8', `
      <path d="M12 32h34M34 19l14 13-14 13M16 21l11 11-11 11" stroke="#67e8f9" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
    `),
    sup_spd: frame('#0c4a6e', '#38bdf8', '#7dd3fc', `
      <path d="M16 42l12-22h16l-8 14h12L26 51l4-9H16z" fill="#38bdf8" stroke="#0f172a" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M24 26h12l-5 9h8L28 45" fill="#e0f2fe"/>
    `),
    sup_crit: frame('#422006', '#facc15', '#fde047', `
      <circle cx="32" cy="32" r="15" stroke="#fde047" stroke-width="3"/>
      <polygon points="32,13 36,27 51,32 36,37 32,51 28,37 13,32 28,27" fill="#facc15" stroke="#0f172a" stroke-width="2"/>
      <circle cx="32" cy="32" r="3.5" fill="#ef4444"/>
    `),
    sup_cd: frame('#3b0764', '#c084fc', '#d8b4fe', `
      <circle cx="32" cy="33" r="16" fill="#6b21a8" stroke="#0f172a" stroke-width="2.6"/>
      <circle cx="32" cy="33" r="12" fill="#1e1b4b"/>
      <path d="M32 24v9l7 4" stroke="#fde047" stroke-width="3.4" stroke-linecap="round"/>
      <rect x="27" y="11" width="10" height="4" rx="1.5" fill="#e9d5ff"/>
    `),
    sup_dur: frame('#1e293b', '#38bdf8', '#94a3b8', `
      <path d="M20 14h24l-9 18 9 18H20l9-18-9-18z" fill="#38bdf8" stroke="#0f172a" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M25 46h14l-7-9-7 9z" fill="#fde047"/>
    `),
    sup_armor: frame('#14532d', '#4ade80', '#22c55e', `
      <path d="M32 11l18 7v13c0 11-7.5 18.5-18 22-10.5-3.5-18-11-18-22V18l18-7z" fill="#22c55e" stroke="#0f172a" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M32 16l12 5v10c0 7.5-5 13-12 15.5V16z" fill="#86efac"/>
    `),
    sup_regen: frame('#052e16', '#4ade80', '#34d399', `
      <circle cx="32" cy="32" r="18" fill="#15803d" stroke="#0f172a" stroke-width="2.6"/>
      <path d="M27 17h10v10h10v10H37v10H27V37H17V27h10V17z" fill="#86efac" stroke="#0f172a" stroke-width="2"/>
    `),

    // ================= Chassis, Evolution Cards & Utility Icons =================
    cannon: frame('#273b24', '#84cc16', '#65a30d', `
      <rect x="10" y="25" width="28" height="18" rx="4" fill="#4d6b3c" stroke="#0f172a" stroke-width="2.6"/>
      <rect x="33" y="29" width="21" height="8" rx="2" fill="#94a3b8" stroke="#0f172a" stroke-width="2.4"/>
      <circle cx="24" cy="34" r="6.5" fill="#273620" stroke="#a3e635" stroke-width="2"/>
    `),
    shark: frame('#0a1224', '#1e40af', '#38bdf8', `
      <path d="M8 38l7-13 9-10 5 10h14l11 8-7 11H11z" fill="#0f172a" stroke="#38bdf8" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M11 36h34l6 4-6 4H13z" fill="#172554"/>
      <path d="M37 36l15 1-5 6.5H37z" fill="#991b1b"/>
      <path d="M38 36.5l2.4 3.8 2.4-3.8 2.4 3.8 2.4-3.8 2.4 3.4" stroke="#f8fafc" stroke-width="2.1" stroke-linejoin="round"/>
      <circle cx="41" cy="31" r="2.2" fill="#38bdf8"/>
      <rect x="30" y="23" width="24" height="5.2" rx="1.5" fill="#1e293b" stroke="#64748b" stroke-width="1.6"/>
      <path d="M16 33h7M16 37.5h6" stroke="#22d3ee" stroke-width="2.2" stroke-linecap="round"/>
    `),
    dna_key: frame('#78350f', '#fde047', '#fbbf24', `
      <path d="M20 14c12 0 12 36 24 36M44 14C32 14 32 50 20 50" stroke="#fef08a" stroke-width="4" stroke-linecap="round"/>
      <path d="M23 22h18M21 32h22M23 42h18" stroke="#f97316" stroke-width="3" stroke-linecap="round"/>
    `),
    dna_stat: frame('#064e3b', '#34d399', '#10b981', `
      <polygon points="32,11 49,22 49,42 32,53 15,42 15,22" fill="#059669" stroke="#0f172a" stroke-width="2.6"/>
      <path d="M32 20v24M20 32h24" stroke="#ecfdf5" stroke-width="4.2" stroke-linecap="round"/>
    `),
    dmg:       frame('#450a0a', '#f87171', '#ef4444', `<path d="M16 46L44 18M32 16h14v14" stroke="#fecaca" stroke-width="4.5" stroke-linecap="round"/><circle cx="20" cy="42" r="5" fill="#ef4444"/>`),
    fortress:  frame('#14532d', '#4ade80', '#22c55e', `<path d="M32 12l16 7v12c0 10-7 17-16 20-9-3-16-10-16-20V19z" fill="#22c55e" stroke="#0f172a" stroke-width="2.4"/>`),
    overclock: frame('#3b0764', '#c084fc', '#a855f7', `<polygon points="32,12 50,32 32,52 14,32" fill="#a855f7" stroke="#0f172a" stroke-width="2.4"/><circle cx="32" cy="32" r="6" fill="#fde047"/>`),
    scavenger: frame('#422006', '#fbbf24', '#f59e0b', `<circle cx="32" cy="32" r="13" stroke="#fbbf24" stroke-width="5" stroke-dasharray="6 3"/><circle cx="32" cy="32" r="5" fill="#fef08a"/>`),
    heal:      frame('#052e16', '#4ade80', '#22c55e', `<path d="M26 16h12v10h10v12H38v10H26V38H16V26h10z" fill="#4ade80" stroke="#0f172a" stroke-width="2"/>`),
    crate:     frame('#78350f', '#fbbf24', '#f59e0b', `<rect x="12" y="16" width="40" height="32" rx="6" fill="#b45309" stroke="#0f172a" stroke-width="2.6"/><path d="M12 28h40" stroke="#fde047" stroke-width="3.5"/><rect x="27" y="23" width="10" height="10" rx="2" fill="#fef08a" stroke="#0f172a" stroke-width="2"/>`),
    relic:     frame('#1e293b', '#fbbf24', '#d97706', `<polygon points="32,12 48,24 42,48 22,48 16,24" fill="#d97706" stroke="#0f172a" stroke-width="2.4"/>`)
  };

  function iconHtml(key, size = 34) {
    const svg = SVGS[key] || SVGS.relic;
    return `<span class="sgr-ico" style="width:${size}px;height:${size}px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.45))">${svg}</span>`;
  }

  function starsHtml(lv, isEvo = false) {
    if (isEvo) return `<span style="color:#fb7185;font-weight:800;letter-spacing:0.5px">🔴 EVO 초월</span>`;
    let out = '';
    for (let i = 1; i <= 5; i++) {
      out += `<span style="color:${i <= lv ? '#fbbf24' : '#475569'}">★</span>`;
    }
    return `<span style="letter-spacing:1px;font-size:12px">${out}</span>`;
  }

  function traitBadgeHtml(kind, extra = '') {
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

  window.SGR_UI = { EQ_GRADES, iconHtml, starsHtml, traitBadgeHtml, gradeBadgeHtml, gradeLabel };
})();
