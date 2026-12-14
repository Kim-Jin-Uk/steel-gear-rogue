(() => {
  // ===========================================================================
  // Steel Gear Rogue v2.0 — Equal-Tier Trait Icons & Survivor-Style Gear Grades
  // ===========================================================================

  // Equipment Grades (11-Tier Survivor.io Progression: C -> B -> A -> S/S1/S2 -> SS/SS1/SS2/SS3 -> UR, with S+ line)
  const EQ_GRADES = [
    { id: 'c',   idx: 0,  label: 'C 일반',  short: 'C',   sPlusShort: 'C',    color: '#94a3b8', bg: 'rgba(148,163,184,0.16)', border: '#64748b', mult: 1.00 },
    { id: 'b',   idx: 1,  label: 'B 고급',  short: 'B',   sPlusShort: 'B',    color: '#4ade80', bg: 'rgba(74,222,128,0.16)',  border: '#16a34a', mult: 1.35 },
    { id: 'a',   idx: 2,  label: 'A 희귀',  short: 'A',   sPlusShort: 'A',    color: '#38bdf8', bg: 'rgba(56,189,248,0.18)',  border: '#0284c7', mult: 1.75 },
    { id: 's',   idx: 3,  label: 'S',       short: 'S',   sPlusShort: 'S+',   color: '#c084fc', bg: 'rgba(192,132,252,0.20)', border: '#9333ea', mult: 2.30 },
    { id: 's1',  idx: 4,  label: 'S1',      short: 'S1',  sPlusShort: 'S1+',  color: '#d8b4fe', bg: 'rgba(192,132,252,0.24)', border: '#a855f7', mult: 2.75 },
    { id: 's2',  idx: 5,  label: 'S2',      short: 'S2',  sPlusShort: 'S2+',  color: '#e879f9', bg: 'rgba(217,70,239,0.24)',  border: '#c026d3', mult: 3.25 },
    { id: 'ss',  idx: 6,  label: 'SS',      short: 'SS',  sPlusShort: 'SS+',  color: '#fbbf24', bg: 'rgba(251,191,36,0.22)',  border: '#d97706', mult: 3.90 },
    { id: 'ss1', idx: 7,  label: 'SS1',     short: 'SS1', sPlusShort: 'SS1+', color: '#fcd34d', bg: 'rgba(251,191,36,0.25)',  border: '#f59e0b', mult: 4.45 },
    { id: 'ss2', idx: 8,  label: 'SS2',     short: 'SS2', sPlusShort: 'SS2+', color: '#fde047', bg: 'rgba(250,204,21,0.28)',  border: '#eab308', mult: 5.05 },
    { id: 'ss3', idx: 9,  label: 'SS3',     short: 'SS3', sPlusShort: 'SS3+', color: '#fef08a', bg: 'rgba(254,240,138,0.28)', border: '#facc15', mult: 5.70 },
    { id: 'ur',  idx: 10, label: 'UR 신화', short: 'UR',  sPlusShort: 'UR+',  color: '#fb7185', bg: 'rgba(244,63,94,0.26)',   border: '#e11d48', mult: 6.60 }
  ];

  const SVGS = {
    // 12 Attack / Weapon Traits
    he_cannon:   `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#451a03" stroke="#f97316" stroke-width="2"/><path d="M16 5l2.8 6.4 6.7-2.2-3.4 6.1 5.9 3.7-7 .8 1.5 6.8-6.5-3.9-6.5 3.9 1.5-6.8-7-.8 5.9-3.7-3.4-6.1 6.7 2.2z" fill="#fb923c" stroke="#fef08a" stroke-width="1"/></svg>`,
    gatling:     `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#1e293b" stroke="#facc15" stroke-width="2"/><rect x="6" y="10" width="14" height="3" rx="1" fill="#fde047"/><rect x="6" y="14.5" width="17" height="3" rx="1" fill="#facc15"/><rect x="6" y="19" width="14" height="3" rx="1" fill="#fde047"/><path d="M23 14l5 2-5 2z" fill="#fb923c"/></svg>`,
    blade:       `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#082f49" stroke="#38bdf8" stroke-width="2"/><path d="M24 7L12 19l-3-1-2 2 5 5 2-2-1-3L25 8z" fill="#e0f2fe" stroke="#38bdf8" stroke-width="1.2"/><path d="M18 11l3 3" stroke="#22d3ee" stroke-width="2"/></svg>`,
    drone:       `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#064e3b" stroke="#34d399" stroke-width="2"/><polygon points="16,7 22,14 16,18 10,14" fill="#6ee7b7"/><polygon points="9,18 14,22 9,25 6,22" fill="#34d399"/><polygon points="23,18 26,22 23,25 18,22" fill="#34d399"/></svg>`,
    orbital_saw: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/><path d="M16 5l3 5 6-1-2 6 5 3-5 3 2 6-6-1-3 5-3-5-6 1 2-6-5-3 5-3-2-6 6 1z" fill="#cbd5e1" stroke="#38bdf8" stroke-width="1"/><circle cx="16" cy="16" r="4" fill="#0f172a" stroke="#38bdf8" stroke-width="1.5"/></svg>`,
    lightning:   `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#1e1b4b" stroke="#818cf8" stroke-width="2"/><path d="M18 5L9 17h6l-2 10 10-13h-6l1-9z" fill="#fde047" stroke="#fef9c3" stroke-width="1"/></svg>`,
    drill:       `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#0c4a6e" stroke="#22d3ee" stroke-width="2"/><path d="M25 7l-4 11-7-7L25 7z" fill="#e0f2fe"/><path d="M14 11l7 7-10 7-4-4 7-10z" fill="#38bdf8" stroke="#bae6fd" stroke-width="1"/></svg>`,
    molotov:     `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#450a0a" stroke="#ef4444" stroke-width="2"/><path d="M16 6c2 4 6 6 6 11a6 6 0 11-12 0c0-3 2-5 3-7 0 2 1 3 2 3 0-3 1-5 1-7z" fill="#fb923c" stroke="#fde047" stroke-width="1"/></svg>`,
    boomerang:   `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#172554" stroke="#60a5fa" stroke-width="2"/><path d="M8 22C9 12 14 8 24 8c-2 4-5 6-9 7-1 4-3 7-7 7z" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.2"/></svg>`,
    forcefield:  `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#052e16" stroke="#22c55e" stroke-width="2"/><circle cx="16" cy="16" r="9" stroke="#4ade80" stroke-width="2" stroke-dasharray="4 2"/><circle cx="16" cy="16" r="4.5" fill="#86efac" opacity="0.85"/></svg>`,
    missile:     `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#3b0764" stroke="#f43f5e" stroke-width="2"/><path d="M23 9l-3 9-6-6 9-3z" fill="#fda4af"/><path d="M14 12l6 6-7 5-4-4 5-7z" fill="#f43f5e" stroke="#ffe4e6" stroke-width="1"/><path d="M9 21l-3 4 4-3" stroke="#fde047" stroke-width="2"/></svg>`,
    laser:       `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#2e1065" stroke="#e879f9" stroke-width="2"/><rect x="13.5" y="5" width="5" height="22" rx="2" fill="#e879f9"/><rect x="15" y="5" width="2" height="22" fill="#ffffff"/><circle cx="16" cy="23" r="4.5" stroke="#f0abfc" stroke-width="1.6"/></svg>`,
    shock_dash:  `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#422006" stroke="#facc15" stroke-width="2"/><path d="M7 16c3-6 8-9 15-9-2 4-2 14 0 18-7 0-12-3-15-9z" fill="#fde047" opacity="0.85"/><path d="M12 16h12M18 11l6 5-6 5" stroke="#fef9c3" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    turret_pod:  `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#2e1065" stroke="#a855f7" stroke-width="2"/><rect x="10" y="13" width="12" height="9" rx="2" fill="#c084fc"/><rect x="18" y="15" width="9" height="3" rx="1" fill="#f0abfc"/><path d="M9 24h14M12 22l-2 3M20 22l2 3" stroke="#e9d5ff" stroke-width="2" stroke-linecap="round"/></svg>`,

    // 12 Support Traits
    sup_aoe:     `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#431407" stroke="#fb923c" stroke-width="2"/><circle cx="16" cy="16" r="8" stroke="#fdba74" stroke-width="2" stroke-dasharray="3 2"/><path d="M16 6v4M16 22v4M6 16h4M22 16h4" stroke="#fef08a" stroke-width="2"/></svg>`,
    sup_cd:      `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#3b0764" stroke="#c084fc" stroke-width="2"/><circle cx="16" cy="16" r="8" stroke="#e9d5ff" stroke-width="2"/><path d="M16 11v5l4 2" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    sup_regen:   `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#052e16" stroke="#4ade80" stroke-width="2"/><path d="M13 8h6v5h5v6h-5v5h-6v-5H8v-6h5z" fill="#4ade80"/></svg>`,
    sup_magnet:  `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#172554" stroke="#38bdf8" stroke-width="2"/><path d="M10 9v8a6 6 0 0012 0V9" stroke="#f43f5e" stroke-width="3.2" stroke-linecap="round"/><rect x="8" y="8" width="4" height="4" fill="#e2e8f0"/><rect x="20" y="8" width="4" height="4" fill="#e2e8f0"/></svg>`,
    sup_dur:     `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/><path d="M10 8h12l-5 8 5 8H10l5-8-5-8z" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.2"/></svg>`,
    sup_xp:      `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#064e3b" stroke="#34d399" stroke-width="2"/><polygon points="16,6 24,16 16,26 8,16" fill="#10b981" stroke="#a7f3d0" stroke-width="1.4"/><circle cx="16" cy="16" r="2.8" fill="#ecfdf5"/></svg>`,
    sup_projspd: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#083344" stroke="#22d3ee" stroke-width="2"/><path d="M7 16h16M17 10l6 6-6 6M10 11l4 5-4 5" stroke="#67e8f9" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    sup_scrap:   `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#422006" stroke="#fbbf24" stroke-width="2"/><circle cx="16" cy="16" r="6" stroke="#fbbf24" stroke-width="3" stroke-dasharray="4 2"/><circle cx="16" cy="16" r="2.5" fill="#fef08a"/></svg>`,
    sup_spd:     `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#0c4a6e" stroke="#38bdf8" stroke-width="2"/><path d="M8 20h11l-3-7h7l2 7" stroke="#7dd3fc" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    sup_armor:   `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#14532d" stroke="#22c55e" stroke-width="2"/><path d="M16 6l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z" fill="#22c55e" stroke="#bbf7d0" stroke-width="1.2"/></svg>`,
    sup_maxhp:   `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#4c0519" stroke="#fb7185" stroke-width="2"/><path d="M16 24s-8-4.8-8-10.5A4.5 4.5 0 0116 10a4.5 4.5 0 018 3.5C24 19.2 16 24 16 24z" fill="#f43f5e" stroke="#ffe4e6" stroke-width="1.2"/></svg>`,
    sup_pierce:  `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#312e81" stroke="#a78bfa" stroke-width="2"/><path d="M7 23L23 7M15 7h8v8" stroke="#e9d5ff" stroke-width="2.4" stroke-linecap="round"/><circle cx="15" cy="15" r="3" stroke="#f472b6" stroke-width="1.8"/></svg>`,
    sup_melee:   `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#450a0a" stroke="#f87171" stroke-width="2"/><path d="M9 23L23 9M15 9h8v8" stroke="#fecaca" stroke-width="2.4" stroke-linecap="round"/><path d="M8 15l9 9" stroke="#fb923c" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    sup_blast:   `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#431407" stroke="#f97316" stroke-width="2"/><path d="M16 6l2.5 6 6.5-1.5-4 5.5 5 4.5-6.5.5 1 6-4.5-4.5-4.5 4.5 1-6-6.5-.5 5-4.5-4-5.5 6.5 1.5z" fill="#fb923c" stroke="#fef08a" stroke-width="1"/></svg>`,
    sup_vuln:    `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#1a2e05" stroke="#a3e635" stroke-width="2"/><circle cx="16" cy="16" r="7" stroke="#bef264" stroke-width="2"/><path d="M16 9v14M9 16h14" stroke="#ecfccb" stroke-width="2"/><circle cx="16" cy="16" r="2.5" fill="#ef4444"/></svg>`,
    sup_crit:    `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#422006" stroke="#facc15" stroke-width="2"/><polygon points="16,6 19,13 26,16 19,19 16,26 13,19 6,16 13,13" fill="#fde047" stroke="#fef9c3" stroke-width="1.2"/></svg>`,

    // 6 Equipment Slots
    weapon:  `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#29150b" stroke="#f97316" stroke-width="1.8"/><rect x="6" y="13" width="16" height="6" rx="1.5" fill="#fb923c"/><rect x="20" y="14.5" width="7" height="3" rx="1" fill="#fef08a"/><rect x="8" y="19" width="5" height="5" rx="1" fill="#9a3412"/></svg>`,
    optics:  `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#0f2942" stroke="#38bdf8" stroke-width="1.8"/><circle cx="16" cy="16" r="7" stroke="#7dd3fc" stroke-width="2"/><circle cx="16" cy="16" r="2.5" fill="#f43f5e"/><path d="M16 6v4M16 22v4M6 16h4M22 16h4" stroke="#38bdf8" stroke-width="1.6"/></svg>`,
    servo:   `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#2e1065" stroke="#c084fc" stroke-width="1.8"/><circle cx="16" cy="16" r="6" stroke="#d8b4fe" stroke-width="3" stroke-dasharray="4 2"/><circle cx="16" cy="16" r="2.8" fill="#fde047"/></svg>`,
    armor:   `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#064e3b" stroke="#34d399" stroke-width="1.8"/><path d="M16 6l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z" fill="#10b981" stroke="#a7f3d0" stroke-width="1.2"/></svg>`,
    reactor: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#3f2704" stroke="#fbbf24" stroke-width="1.8"/><circle cx="16" cy="16" r="7" stroke="#fde047" stroke-width="2"/><circle cx="16" cy="16" r="3.2" fill="#38bdf8"/></svg>`,
    treads:  `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#1e293b" stroke="#94a3b8" stroke-width="1.8"/><rect x="6" y="11" width="20" height="10" rx="5" stroke="#cbd5e1" stroke-width="2.2"/><circle cx="11" cy="16" r="2.4" fill="#38bdf8"/><circle cx="16" cy="16" r="2.4" fill="#38bdf8"/><circle cx="21" cy="16" r="2.4" fill="#38bdf8"/></svg>`,

    // Hangar & Utility Icons
    dmg:       `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#450a0a" stroke="#f87171" stroke-width="2"/><path d="M9 23L21 11M16 9h7v7" stroke="#fca5a5" stroke-width="2.5" stroke-linecap="round"/><circle cx="11" cy="21" r="3" fill="#ef4444"/></svg>`,
    fortress:  `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#14532d" stroke="#4ade80" stroke-width="2"/><path d="M16 6l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z" fill="#22c55e" stroke="#bbf7d0" stroke-width="1.2"/></svg>`,
    overclock: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#3b0764" stroke="#c084fc" stroke-width="2"/><polygon points="16,6 25,16 16,26 7,16" fill="#a855f7" stroke="#f3e8ff" stroke-width="1.3"/><circle cx="16" cy="16" r="3.5" fill="#fde047"/></svg>`,
    scavenger: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#422006" stroke="#fbbf24" stroke-width="2"/><circle cx="16" cy="16" r="6" stroke="#fbbf24" stroke-width="3" stroke-dasharray="4 2"/><circle cx="16" cy="16" r="2.5" fill="#fef08a"/></svg>`,
    heal:      `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#052e16" stroke="#4ade80" stroke-width="2"/><path d="M13 8h6v5h5v6h-5v5h-6v-5H8v-6h5z" fill="#4ade80"/></svg>`,
    crate:     `<svg viewBox="0 0 32 32" fill="none"><rect x="4" y="6" width="24" height="20" rx="4" fill="#78350f" stroke="#fbbf24" stroke-width="2"/><path d="M4 14h24" stroke="#fde047" stroke-width="2"/><rect x="13" y="11" width="6" height="6" rx="1" fill="#fef08a"/></svg>`,
    relic:     `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#1e293b" stroke="#fbbf24" stroke-width="2"/><polygon points="16,6 24,12 21,24 11,24 8,12" fill="#d97706" stroke="#fde68a" stroke-width="1.4"/></svg>`,

    // Chassis Icons
    cannon:     `<svg viewBox="0 0 32 32" fill="none"><rect x="4" y="12" width="16" height="10" rx="2" fill="#4d5d42" stroke="#a3b18a" stroke-width="1.5"/><rect x="16" y="15" width="12" height="4" rx="1" fill="#cbd5e1"/><circle cx="12" cy="17" r="4" fill="#6b7f5e"/></svg>`,
    shark:      `<svg viewBox="0 0 32 32" fill="none"><path d="M3 19l4-7 5-5 3 5h7l6 4-4 6H5z" fill="#0f172a" stroke="#1e3a8a" stroke-width="1.6"/><path d="M5 18h18l3 2-3 2H6z" fill="#172554"/><path d="M11 11l3-6 2.5 6z" fill="#0f172a" stroke="#38bdf8" stroke-width="1.1"/><path d="M19 18.5l8 0.5-3 3.2h-5z" fill="#991b1b"/><path d="M19.5 18.5l1.3 2 1.3-2 1.3 2 1.3-2 1.3 1.8" stroke="#f8fafc" stroke-width="1.3" stroke-linejoin="round"/><circle cx="21.5" cy="15.5" r="1.2" fill="#38bdf8"/><rect x="15" y="11.5" width="13" height="2.8" rx="1" fill="#1e293b" stroke="#475569" stroke-width="0.8"/><path d="M8 16.8h3.5M8 19.2h3" stroke="#38bdf8" stroke-width="1.2" stroke-linecap="round"/></svg>`,
    siege:      `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="10" width="16" height="12" rx="2" fill="#3f5236" stroke="#fbbf24" stroke-width="1.5"/><rect x="16" y="12" width="13" height="3.2" rx="1" fill="#e2e8f0"/><rect x="16" y="16.8" width="13" height="3.2" rx="1" fill="#e2e8f0"/></svg>`,
    gatling_ch: `<svg viewBox="0 0 32 32" fill="none"><rect x="5" y="10" width="14" height="12" rx="2" fill="#8c7d5e" stroke="#fb923c" stroke-width="1.5"/><rect x="17" y="10" width="11" height="2.4" fill="#fde047"/><rect x="17" y="14.8" width="11" height="2.4" fill="#fde047"/><rect x="17" y="19.6" width="11" height="2.4" fill="#fde047"/></svg>`,
    blade_ch:   `<svg viewBox="0 0 32 32" fill="none"><rect x="4" y="12" width="12" height="10" rx="2" fill="#3b4d5e" stroke="#38bdf8" stroke-width="1.5"/><path d="M15 15l14-5-4 7 4 3-14-1z" fill="#22d3ee" stroke="#e0f2fe" stroke-width="1"/></svg>`,
    command:    `<svg viewBox="0 0 32 32" fill="none"><rect x="5" y="14" width="16" height="10" rx="2" fill="#4d5d42" stroke="#34d399" stroke-width="1.5"/><path d="M14 14l4-7c3 1 5 4 4 7z" fill="#cbd5e1"/><circle cx="19" cy="10" r="2" fill="#22d3ee"/></svg>`
  };

  function iconHtml(key, size = 32) {
    const svg = SVGS[key] || SVGS.relic;
    return `<span class="sgr-ico" style="width:${size}px;height:${size}px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0">${svg}</span>`;
  }

  function starsHtml(lv, isEvo = false) {
    if (isEvo) return `<span style="color:#f43f5e;font-weight:800;letter-spacing:1px">🔴 EVO 각성</span>`;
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
