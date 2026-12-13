(() => {
  // ===========================================================================
  // Steel Gear Rogue v1.7 — Rarity Grade System & Custom Tactical SVG Icon Kit
  // ===========================================================================

  const RARITIES = {
    common:    { id: 'common',    label: '일반',     eng: 'COMMON',    color: '#94a3b8', bg: 'rgba(148,163,184,0.16)', border: '#475569', mult: 1.0,  stars: '★' },
    rare:      { id: 'rare',      label: '희귀',     eng: 'RARE',      color: '#38bdf8', bg: 'rgba(56,189,248,0.18)',  border: '#0284c7', mult: 1.35, stars: '★★' },
    epic:      { id: 'epic',      label: '영웅',     eng: 'EPIC',      color: '#c084fc', bg: 'rgba(192,132,252,0.18)', border: '#9333ea', mult: 1.75, stars: '★★★' },
    legendary: { id: 'legendary', label: '전설',     eng: 'LEGENDARY', color: '#fbbf24', bg: 'rgba(251,191,36,0.20)',  border: '#d97706', mult: 2.25, stars: '★★★★' },
    mythic:    { id: 'mythic',    label: '외계 신화', eng: 'MYTHIC',    color: '#f472b6', bg: 'rgba(244,114,182,0.22)', border: '#db2777', mult: 2.6,  stars: '✦✦✦✦✦' }
  };

  function rollRarity(wave = 1, stageIdx = 0) {
    const luck = Math.min(0.35, wave * 0.025 + stageIdx * 0.02);
    const r = Math.random();
    if (r < 0.06 + luck * 0.35) return RARITIES.legendary;
    if (r < 0.24 + luck * 0.65) return RARITIES.epic;
    if (r < 0.58 + luck * 0.5)  return RARITIES.rare;
    return RARITIES.common;
  }

  const SVGS = {
    // Routes
    BLAST: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#451a03" stroke="#f97316" stroke-width="2"/><path d="M16 5l2.8 6.4 6.7-2.2-3.4 6.1 5.9 3.7-7 .8 1.5 6.8-6.5-3.9-6.5 3.9 1.5-6.8-7-.8 5.9-3.7-3.4-6.1 6.7 2.2z" fill="#fb923c" stroke="#fef08a" stroke-width="1"/></svg>`,
    DEBUFF: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#052e16" stroke="#4ade80" stroke-width="2"/><path d="M16 6c-3 5-7 8-7 13a7 7 0 0014 0c0-5-4-8-7-13z" fill="#22c55e"/><circle cx="13.5" cy="18" r="2" fill="#bbf7d0"/><circle cx="18.5" cy="21" r="1.4" fill="#bbf7d0"/></svg>`,
    MG: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#1e293b" stroke="#facc15" stroke-width="2"/><rect x="6" y="10" width="14" height="3" rx="1" fill="#fde047"/><rect x="6" y="14.5" width="17" height="3" rx="1" fill="#facc15"/><rect x="6" y="19" width="14" height="3" rx="1" fill="#fde047"/><path d="M23 14l5 2-5 2z" fill="#fb923c"/></svg>`,
    MELEE: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#082f49" stroke="#38bdf8" stroke-width="2"/><path d="M24 7L12 19l-3-1-2 2 5 5 2-2-1-3L25 8z" fill="#e0f2fe" stroke="#38bdf8" stroke-width="1.2"/><path d="M18 11l3 3" stroke="#22d3ee" stroke-width="2"/></svg>`,
    MOBILITY: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#1c1917" stroke="#fb923c" stroke-width="2"/><path d="M8 21l6-11h6l-4 7h6l-9 10 2-6z" fill="#fb923c" stroke="#fde047" stroke-width="1"/></svg>`,
    SUMMON: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#064e3b" stroke="#34d399" stroke-width="2"/><polygon points="16,7 22,14 16,18 10,14" fill="#6ee7b7"/><polygon points="9,18 14,22 9,25 6,22" fill="#34d399"/><polygon points="23,18 26,22 23,25 18,22" fill="#34d399"/></svg>`,
    SUPPORT: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#1e1b4b" stroke="#818cf8" stroke-width="2"/><circle cx="16" cy="16" r="7" stroke="#38bdf8" stroke-width="1.6" stroke-dasharray="3 2"/><path d="M16 5v22M5 16h22" stroke="#a5b4fc" stroke-width="1.4"/><circle cx="16" cy="16" r="2.5" fill="#f43f5e"/></svg>`,

    // Traits & Stats
    vanguard: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#450a0a" stroke="#f87171" stroke-width="2"/><path d="M16 7l7 10h-4v8h-6v-8H9z" fill="#ef4444" stroke="#fecaca" stroke-width="1.2"/></svg>`,
    overboost: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#0c4a6e" stroke="#38bdf8" stroke-width="2"/><path d="M18 6L9 17h6l-2 9 10-12h-6z" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1"/></svg>`,
    scavenger: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#422006" stroke="#fbbf24" stroke-width="2"/><circle cx="16" cy="16" r="6" stroke="#fbbf24" stroke-width="3" stroke-dasharray="4 2"/><circle cx="16" cy="16" r="2.5" fill="#fef08a"/></svg>`,
    fortress: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#14532d" stroke="#4ade80" stroke-width="2"/><path d="M16 6l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z" fill="#22c55e" stroke="#bbf7d0" stroke-width="1.2"/></svg>`,
    overclock: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#3b0764" stroke="#c084fc" stroke-width="2"/><polygon points="16,6 25,16 16,26 7,16" fill="#a855f7" stroke="#f3e8ff" stroke-width="1.3"/><circle cx="16" cy="16" r="3.5" fill="#fde047"/></svg>`,
    singularity: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="3" width="26" height="26" rx="6" fill="#451a03" stroke="#fbbf24" stroke-width="2"/><circle cx="16" cy="16" r="8" stroke="#fde047" stroke-width="2"/><ellipse cx="16" cy="16" rx="11" ry="4" transform="rotate(-30 16 16)" stroke="#22d3ee" stroke-width="1.6"/><circle cx="16" cy="16" r="3.5" fill="#fbbf24"/></svg>`,

    // Generic Stat & Relic Icons
    dmg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#450a0a" stroke="#f87171" stroke-width="2"/><path d="M9 23L21 11M16 9h7v7" stroke="#fca5a5" stroke-width="2.5" stroke-linecap="round"/><circle cx="11" cy="21" r="3" fill="#ef4444"/></svg>`,
    spd: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#083344" stroke="#22d3ee" stroke-width="2"/><path d="M7 19h11l-3-7h7l3 7" stroke="#67e8f9" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    heal: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#052e16" stroke="#4ade80" stroke-width="2"/><path d="M13 8h6v5h5v6h-5v5h-6v-5H8v-6h5z" fill="#4ade80"/></svg>`,
    crit: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#422006" stroke="#fbbf24" stroke-width="2"/><polygon points="16,5 19,13 27,13 20.5,18 23,26 16,21 9,26 11.5,18 5,13 13,13" fill="#fbbf24"/></svg>`,
    relic: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#1e293b" stroke="#fbbf24" stroke-width="2"/><polygon points="16,6 24,12 21,24 11,24 8,12" fill="#d97706" stroke="#fde68a" stroke-width="1.4"/><circle cx="16" cy="15" r="3" fill="#fef08a"/></svg>`,
    alien: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#2e1065" stroke="#e879f9" stroke-width="2"/><polygon points="16,5 25,16 16,27 7,16" fill="#9333ea" stroke="#f0abfc" stroke-width="1.5"/><circle cx="16" cy="16" r="3.5" fill="#22d3ee"/></svg>`,

    // Chassis Icons
    cannon: `<svg viewBox="0 0 32 32" fill="none"><rect x="4" y="12" width="16" height="10" rx="2" fill="#4d5d42" stroke="#a3b18a" stroke-width="1.5"/><rect x="16" y="15" width="12" height="4" rx="1" fill="#cbd5e1"/><circle cx="12" cy="17" r="4" fill="#6b7f5e"/></svg>`,
    siege: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="10" width="16" height="12" rx="2" fill="#3f5236" stroke="#fbbf24" stroke-width="1.5"/><rect x="16" y="12" width="13" height="3.2" rx="1" fill="#e2e8f0"/><rect x="16" y="16.8" width="13" height="3.2" rx="1" fill="#e2e8f0"/></svg>`,
    gatling: `<svg viewBox="0 0 32 32" fill="none"><rect x="5" y="10" width="14" height="12" rx="2" fill="#8c7d5e" stroke="#fb923c" stroke-width="1.5"/><rect x="17" y="10" width="11" height="2.4" fill="#fde047"/><rect x="17" y="14.8" width="11" height="2.4" fill="#fde047"/><rect x="17" y="19.6" width="11" height="2.4" fill="#fde047"/></svg>`,
    blade: `<svg viewBox="0 0 32 32" fill="none"><rect x="4" y="12" width="12" height="10" rx="2" fill="#3b4d5e" stroke="#38bdf8" stroke-width="1.5"/><path d="M15 15l14-5-4 7 4 3-14-1z" fill="#22d3ee" stroke="#e0f2fe" stroke-width="1"/></svg>`,
    command: `<svg viewBox="0 0 32 32" fill="none"><rect x="5" y="14" width="16" height="10" rx="2" fill="#4d5d42" stroke="#34d399" stroke-width="1.5"/><path d="M14 14l4-7c3 1 5 4 4 7z" fill="#cbd5e1"/><circle cx="19" cy="10" r="2" fill="#22d3ee"/></svg>`
  };

  function iconHtml(key, size = 32) {
    const svg = SVGS[key] || SVGS.relic;
    return `<span class="sgr-ico" style="width:${size}px;height:${size}px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0">${svg}</span>`;
  }

  function rarityBadgeHtml(rarityObj, extraText = '') {
    const r = typeof rarityObj === 'string' ? (RARITIES[rarityObj] || RARITIES.common) : rarityObj;
    return `<span class="rbadge" style="color:${r.color};background:${r.bg};border:1px solid ${r.border}">${r.stars} ${r.label}${extraText ? ' · ' + extraText : ''}</span>`;
  }

  window.SGR_UI = { RARITIES, rollRarity, iconHtml, rarityBadgeHtml };
})();
