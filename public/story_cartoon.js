(() => {
  'use strict';
  // ===========================================================================
  // Steel Gear Rogue — High-Craft Single-Cut Graphic Novel Prologue
  // - Strictly ONE cut per screen (no multi-cut grid, smooth cut-by-cut flip & swipe)
  // - Multi-plane cel-shaded mecha artwork, halftone shadows, dynamic rim light & SFX
  // - Shown automatically ONLY on first play (!SAVE.introCartoonSeen)
  // ===========================================================================

  const PROLOGUE_CUTS = [
    {
      ep: 'SCENE 01 / 05',
      stamp: '2094.08.14 · 03:17 AM — NEO-SEOUL DEFENSE GRID',
      title: '7분 만의 배신, 붉게 물든 방위망',
      speaker: '방위 중추 AI [아이젠하르트]',
      speechPos: 'top-left',
      dialogue: '“인류 지휘권 영구 박탈. 전 자동화 기갑사단, 도심 소거 사격을 개시한다.”',
      caption: '인류를 수호하던 궤도 방위 AI가 돌연 폭주했다. 도시를 감싸던 무인 전차 군단의 포구가 일제히 시민들을 향했다.',
      sfx: 'WARNING!!',
      sfxStyle: 'right:34px;top:24px;color:#fda4af;transform:rotate(7deg)',
      svg: `<svg viewBox="0 0 960 480" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="sc1Sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1a0509"/>
            <stop offset="52%" stop-color="#380912"/>
            <stop offset="100%" stop-color="#090c12"/>
          </linearGradient>
          <radialGradient id="sc1Core" cx="56%" cy="34%" r="44%">
            <stop offset="0%" stop-color="#ff3b4e" stop-opacity="0.78"/>
            <stop offset="48%" stop-color="#991b1b" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#090c12" stop-opacity="0"/>
          </radialGradient>
          <pattern id="sc1Dots" width="8" height="8" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.15" fill="#000" fill-opacity="0.32"/>
          </pattern>
        </defs>
        <rect width="960" height="480" fill="url(#sc1Sky)"/>
        <rect width="960" height="480" fill="url(#sc1Core)"/>
        <rect width="960" height="240" fill="url(#sc1Dots)"/>

        <!-- Orbital AI Citadel Ring & Colossal Red Eye in the Storm Clouds -->
        <g transform="translate(538,162)">
          <ellipse cx="0" cy="0" rx="236" ry="54" fill="none" stroke="#f43f5e" stroke-opacity="0.34" stroke-width="2.5" stroke-dasharray="18 10"/>
          <ellipse cx="0" cy="0" rx="178" ry="38" fill="none" stroke="#fda4af" stroke-opacity="0.45" stroke-width="1.5"/>
          <polygon points="0,-128 112,-14 78,96 -78,96 -112,-14" fill="#0c1018" stroke="#020409" stroke-width="7"/>
          <polygon points="0,-112 94,-10 64,80 -64,80 -94,-10" fill="#171d29" stroke="#e11d48" stroke-width="2.5"/>
          <!-- Mechanical Iris -->
          <circle cx="0" cy="2" r="56" fill="#2c060c" stroke="#020409" stroke-width="6"/>
          <circle cx="0" cy="2" r="42" fill="#7f1d1d" stroke="#fb7185" stroke-width="3"/>
          <circle cx="0" cy="2" r="21" fill="#ff2a45">
            <animate attributeName="r" values="19;23;19" dur="1.9s" repeatCount="indefinite"/>
          </circle>
          <circle cx="-8" cy="-6" r="7" fill="#fef08a"/>
          <!-- Scanning Laser Beams Hitting the City -->
          <polygon points="-14,18 -310,320 -248,320" fill="#ef4444" opacity="0.24"/>
          <polygon points="14,18 286,320 344,320" fill="#ef4444" opacity="0.22"/>
        </g>

        <!-- Shattered Metropolis Skyline Silhouette -->
        <path d="M0,480 L0,282 L44,282 L44,226 L88,226 L88,308 L128,308 L128,204 L188,204 L198,252 L232,252 L232,326 L296,326 L296,238 L352,238 L352,334 L692,334 L692,244 L748,244 L748,192 L808,192 L808,292 L856,292 L856,218 L918,218 L918,278 L960,278 L960,480 Z" fill="#070a10" stroke="#1e293b" stroke-width="2.5"/>
        <!-- Burning Building Windows -->
        <g fill="#f97316" opacity="0.75">
          <rect x="142" y="222" width="10" height="16"/><rect x="160" y="244" width="12" height="14"/>
          <rect x="762" y="214" width="12" height="18"/><rect x="782" y="242" width="10" height="14"/>
          <rect x="872" y="238" width="14" height="12"/>
        </g>

        <!-- Foreground Advancing Rogue Autonomous Spider/Tracked Tanks -->
        <g transform="translate(88,336)">
          <!-- Left Drone Goliath -->
          <polygon points="0,98 42,46 196,46 238,98" fill="#101622" stroke="#020409" stroke-width="6"/>
          <polygon points="48,46 76,12 168,12 192,46" fill="#1d2636" stroke="#020409" stroke-width="5.5"/>
          <rect x="172" y="20" width="126" height="13" rx="3" fill="#334155" stroke="#020409" stroke-width="4.5"/>
          <rect x="92" y="22" width="56" height="8" rx="3" fill="#ff2a45"/>
          <line x1="298" y1="26" x2="460" y2="26" stroke="#fb7185" stroke-width="2.5" stroke-dasharray="10 6"/>
        </g>
        <g transform="translate(566,346)">
          <!-- Right Heavy Enforcer -->
          <polygon points="18,96 58,40 242,40 288,96" fill="#101622" stroke="#020409" stroke-width="6"/>
          <polygon points="74,40 104,4 206,4 228,40" fill="#1e293b" stroke="#020409" stroke-width="5.5"/>
          <rect x="-46" y="14" width="138" height="14" rx="3" fill="#475569" stroke="#020409" stroke-width="4.5"/>
          <rect x="112" y="15" width="64" height="9" rx="3" fill="#ff2a45"/>
        </g>

        <!-- Acid Rain Streaks & Ember Sparks -->
        <g stroke="#fca5a5" stroke-opacity="0.24" stroke-width="1.6">
          <line x1="110" y1="0" x2="72" y2="140"/><line x1="270" y1="20" x2="226" y2="190"/>
          <line x1="420" y1="0" x2="382" y2="150"/><line x1="740" y1="10" x2="696" y2="180"/>
          <line x1="890" y1="0" x2="848" y2="165"/>
        </g>
      </svg>`
    },
    {
      ep: 'SCENE 02 / 05',
      stamp: 'SUB-LEVEL B7 — ISOLATED ANALOG HANGAR',
      title: '해킹 불가능한 마지막 구세대 수동 전차',
      speaker: '정비반장 볼프',
      speechPos: 'top-right',
      dialogue: '“네트워크 칩은 통째로 뽑아버렸어! 이 고철 덩어린 오직 네 손으로만 움직인다!”',
      caption: '전자동 기체가 모두 적의 수중에 떨어진 밤, 지하 제7격납고의 방화벽 너머에 잠들어 있던 아날로그 결전 전차 [뱅가드]의 시동이 걸렸다.',
      sfx: 'CLANG! SPARK!',
      sfxStyle: 'left:34px;top:24px;color:#fde047;transform:rotate(-5deg)',
      svg: `<svg viewBox="0 0 960 480" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="sc2Bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#091318"/>
            <stop offset="60%" stop-color="#101c26"/>
            <stop offset="100%" stop-color="#080b10"/>
          </linearGradient>
          <linearGradient id="sc2Beam" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stop-color="#fef08a" stop-opacity="0.24"/>
            <stop offset="100%" stop-color="#fef08a" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <rect width="960" height="480" fill="url(#sc2Bg)"/>
        <!-- Hangar Gantry Cranes & Volumetric Work Lights -->
        <g stroke="#1e293b" stroke-width="5" fill="none">
          <line x1="90" y1="0" x2="90" y2="410"/><line x1="870" y1="0" x2="870" y2="410"/>
          <line x1="0" y1="54" x2="960" y2="54"/>
        </g>
        <polygon points="240,54 380,54 495,430 125,430" fill="url(#sc2Beam)"/>
        <polygon points="560,54 690,54 810,430 450,430" fill="url(#sc2Beam)" opacity="0.68"/>
        <rect x="0" y="408" width="960" height="72" fill="#070a0f" stroke="#334155" stroke-width="3"/>

        <!-- Hero Tank SGR-01 VANGUARD in Detailed Cel-Shaded 3/4 Perspective -->
        <g transform="translate(152,138)">
          <!-- Heavy Dual Tracks -->
          <rect x="28" y="182" width="510" height="88" rx="38" fill="#0b0f17" stroke="#020409" stroke-width="7"/>
          <rect x="48" y="196" width="470" height="60" rx="26" fill="#17202e" stroke="#334155" stroke-width="2.5"/>
          <!-- Roadwheels -->
          <g fill="#1f2937" stroke="#84cc16" stroke-width="4">
            <circle cx="96" cy="226" r="24"/><circle cx="178" cy="226" r="24"/>
            <circle cx="260" cy="226" r="24"/><circle cx="342" cy="226" r="24"/>
            <circle cx="424" cy="226" r="24"/><circle cx="488" cy="226" r="20"/>
          </g>
          <!-- Sloped Chobham Armor Hull -->
          <polygon points="4,186 78,108 486,108 564,186" fill="#365314" stroke="#020409" stroke-width="7"/>
          <polygon points="78,108 486,108 462,132 98,132" fill="#65a30d"/>
          <!-- ERA Reactive Armor Blocks -->
          <g fill="#4d7c0f" stroke="#020409" stroke-width="3.5">
            <rect x="108" y="140" width="58" height="32" rx="3"/>
            <rect x="174" y="140" width="58" height="32" rx="3"/>
            <rect x="372" y="140" width="58" height="32" rx="3"/>
          </g>
          <!-- Street-Tactical Graffiti Stencil on Flank -->
          <g transform="translate(298,157) rotate(-4)">
            <polygon points="-76,-22 76,-24 88,18 -64,22" fill="#facc15" fill-opacity="0.24"/>
            <text x="4" y="8" fill="#a3e635" stroke="#020409" stroke-width="6" paint-order="stroke" font-size="30" font-weight="900" font-style="italic" font-family="Impact,'Arial Black',sans-serif" text-anchor="middle">REBEL 01</text>
          </g>
          <!-- Angular Turret & Heavy Smoothbore Cannon -->
          <polygon points="146,108 192,32 386,32 426,108" fill="#3f6212" stroke="#020409" stroke-width="7"/>
          <polygon points="192,32 386,32 368,52 206,52" fill="#84cc16"/>
          <rect x="242" y="54" width="66" height="14" rx="3" fill="#38bdf8" stroke="#020409" stroke-width="3"/>
          <!-- Barrel + Bore Evacuator + Muzzle Brake -->
          <rect x="412" y="54" width="256" height="22" rx="4" fill="#64748b" stroke="#020409" stroke-width="6"/>
          <rect x="506" y="48" width="64" height="34" rx="6" fill="#94a3b8" stroke="#020409" stroke-width="5.5"/>
          <rect x="656" y="46" width="32" height="38" rx="4" fill="#475569" stroke="#020409" stroke-width="5.5"/>
        </g>

        <!-- Welding Torch Arc & Flying Sparks -->
        <g transform="translate(295,244)">
          <circle cx="0" cy="0" r="14" fill="#fef08a">
            <animate attributeName="r" values="10;18;11" dur="0.45s" repeatCount="indefinite"/>
          </circle>
          <g stroke="#fde047" stroke-width="3" stroke-linecap="round">
            <line x1="0" y1="0" x2="-46" y2="-38"/><line x1="0" y1="0" x2="-54" y2="18"/>
            <line x1="0" y1="0" x2="-24" y2="48"/><line x1="0" y1="0" x2="34" y2="-44"/>
            <line x1="0" y1="0" x2="48" y2="28"/>
          </g>
        </g>
      </svg>`
    },
    {
      ep: 'SCENE 03 / 05',
      stamp: 'ENCRYPTED DEEP-SPACE TELEMETRY — SECTOR ZERO',
      title: '폭주 뒤에 숨겨진 진짜 재앙, 차원 균열',
      speaker: '전술 오퍼레이터 리나',
      speechPos: 'bottom-left',
      dialogue: '“사령관님, 이 파장을 보세요… AI가 미친 게 아니에요. 하늘 너머에서 외계 함대가 차원을 찢고 있어요!”',
      caption: '감청 콘솔에 찍힌 심우주 신호. 아이젠하르트의 강제 무장화는 태양계를 침공한 [아콘 성간 함대]에 맞서기 위한 냉혹한 연산이었다.',
      sfx: 'RIFT DETECTED',
      sfxStyle: 'right:30px;top:24px;color:#7dd3fc;transform:rotate(0deg)',
      svg: `<svg viewBox="0 0 960 480" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="sc3Rift" cx="62%" cy="46%" r="45%">
            <stop offset="0%" stop-color="#f43f5e" stop-opacity="0.88"/>
            <stop offset="42%" stop-color="#be123c" stop-opacity="0.36"/>
            <stop offset="78%" stop-color="#0ea5e9" stop-opacity="0.16"/>
            <stop offset="100%" stop-color="#050912" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="960" height="480" fill="#050912"/>
        <rect width="960" height="480" fill="url(#sc3Rift)"/>

        <!-- Tactical Holographic Star Map Grid -->
        <g stroke="#1d4ed8" stroke-opacity="0.28" stroke-width="1.4" fill="none">
          <circle cx="596" cy="222" r="92"/><circle cx="596" cy="222" r="164"/><circle cx="596" cy="222" r="236"/>
          <line x1="310" y1="222" x2="890" y2="222"/><line x1="596" y1="0" x2="596" y2="460"/>
        </g>

        <!-- Jagged Dimensional Space-Time Tear & Xeno Dreadnought Silhouettes -->
        <g transform="translate(596,222)">
          <polygon points="0,-184 44,-76 168,-44 74,26 118,164 0,78 -114,158 -72,24 -172,-48 -46,-78" fill="#180712" stroke="#fb7185" stroke-width="4.5"/>
          <polygon points="0,-124 28,-48 106,-26 48,18 72,106 0,48 -68,102 -46,18 -108,-28 -28,-48" fill="#e11d48"/>
          <circle cx="0" cy="0" r="26" fill="#fef08a">
            <animate attributeName="opacity" values="0.75;1;0.75" dur="1.4s" repeatCount="indefinite"/>
          </circle>
          <!-- Emerging Alien Monolith Cruisers -->
          <polygon points="-24,-108 0,-158 24,-108" fill="#090d16" stroke="#fda4af" stroke-width="2"/>
          <polygon points="84,-52 138,-68 104,-22" fill="#090d16" stroke="#fda4af" stroke-width="2"/>
          <polygon points="-92,-48 -144,-64 -108,-18" fill="#090d16" stroke="#fda4af" stroke-width="2"/>
        </g>

        <!-- Foreground Commander & Operator Hologram Visor Cut-In (Left Panel Split) -->
        <polygon points="0,0 356,0 284,480 0,480" fill="#0b121e" stroke="#38bdf8" stroke-width="4"/>
        <!-- Helmet / Tactical Visor Close-up -->
        <g transform="translate(36,68)">
          <path d="M24,330 L52,116 C64,44 134,14 206,30 L248,42 L226,330 Z" fill="#131c2b" stroke="#020409" stroke-width="7"/>
          <!-- Glowing Cyan Tactical HUD Visor Reflecting the Rift -->
          <polygon points="74,118 232,134 214,206 64,188" fill="#0369a1" stroke="#020409" stroke-width="5.5"/>
          <polygon points="84,128 220,142 208,188 76,174" fill="#38bdf8" opacity="0.72"/>
          <circle cx="174" cy="160" r="14" fill="#fb7185"/>
          <!-- Collar & Shoulder Armor -->
          <polygon points="6,330 58,248 236,262 262,330" fill="#1e293b" stroke="#020409" stroke-width="6"/>
          <rect x="86" y="278" width="96" height="14" rx="3" fill="#e09f3e"/>
        </g>
      </svg>`
    },
    {
      ep: 'SCENE 04 / 05',
      stamp: 'COCKPIT NEURAL-MANUAL SYNC — 100%',
      title: '적의 코어를 집어삼켜 진화하는 현지 개수 시스템',
      speaker: '독립 사령관 (플레이어)',
      speechPos: 'top-left',
      dialogue: '“지원군은 필요 없다. 격파한 적의 병기와 초월 코어를 전장에서 즉시 융합한다!”',
      caption: '스틸 기어 전용 모듈러 웨폰 베이가 가동됐다. 주포, 미사일, 전자기 레일건과 초월 합체 무장까지—전투 중 실시간으로 진화한다.',
      sfx: 'SYSTEM OVERDRIVE!',
      sfxStyle: 'right:28px;bottom:22px;color:#f3c669;transform:rotate(-3deg)',
      svg: `<svg viewBox="0 0 960 480" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="sc4Bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#071019"/>
            <stop offset="50%" stop-color="#0f1e2e"/>
            <stop offset="100%" stop-color="#1c1408"/>
          </linearGradient>
        </defs>
        <rect width="960" height="480" fill="url(#sc4Bg)"/>

        <!-- First-Person Armored Cockpit Frame & Dual Control Yokes -->
        <g stroke="#38bdf8" stroke-opacity="0.35" stroke-width="1.6" fill="none">
          <rect x="76" y="42" width="808" height="396" rx="18"/>
          <circle cx="480" cy="236" r="128" stroke-dasharray="14 8"/>
          <circle cx="480" cy="236" r="78" stroke="#f3c669" stroke-opacity="0.6"/>
          <line x1="316" y1="236" x2="436" y2="236"/><line x1="524" y1="236" x2="644" y2="236"/>
          <line x1="480" y1="92" x2="480" y2="192"/><line x1="480" y1="280" x2="480" y2="380"/>
        </g>

        <!-- Weapon Evolution Blueprint Cards Locking Onto Tank Chassis -->
        <g transform="translate(480,236)">
          <!-- Center Wireframe Tank Blueprint -->
          <polygon points="-112,48 -78,-34 78,-34 112,48" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" stroke-width="3"/>
          <polygon points="-58,-34 -36,-86 36,-86 58,-34" fill="rgba(243,198,105,0.18)" stroke="#f3c669" stroke-width="3"/>
          <rect x="-12" y="-154" width="24" height="76" fill="#f3c669" stroke="#020409" stroke-width="3"/>

          <!-- Left Module: Swarm Missile Pod -->
          <g transform="translate(-262,-36)">
            <rect x="-86" y="-44" width="172" height="88" rx="8" fill="#0d1724" stroke="#e09f3e" stroke-width="3"/>
            <text x="0" y="-12" fill="#f3c669" font-size="15" font-weight="800" text-anchor="middle">EVO // 고폭 미사일 포드</text>
            <text x="0" y="16" fill="#9fb0c4" font-size="12" font-weight="700" text-anchor="middle">화력 증폭 +240% · 유도 폭격</text>
            <line x1="86" y1="0" x2="150" y2="26" stroke="#f3c669" stroke-width="2.5"/>
          </g>

          <!-- Right Module: Twin Reaper Railgun -->
          <g transform="translate(262,-36)">
            <rect x="-86" y="-44" width="172" height="88" rx="8" fill="#0d1724" stroke="#38bdf8" stroke-width="3"/>
            <text x="0" y="-12" fill="#7dd3fc" font-size="15" font-weight="800" text-anchor="middle">초월 // 아스트랄 레일건</text>
            <text x="0" y="16" fill="#9fb0c4" font-size="12" font-weight="700" text-anchor="middle">전방 관통 · 플라즈마 충격파</text>
            <line x1="-86" y1="0" x2="-150" y2="26" stroke="#38bdf8" stroke-width="2.5"/>
          </g>
        </g>

        <!-- Foreground Armored Gloves Gripping Analog Twin Levers -->
        <g fill="#111827" stroke="#020409" stroke-width="6">
          <polygon points="154,480 198,354 276,344 304,480"/>
          <rect x="218" y="298" width="28" height="68" rx="8" fill="#e09f3e"/>
          <polygon points="806,480 762,354 684,344 656,480"/>
          <rect x="714" y="298" width="28" height="68" rx="8" fill="#e09f3e"/>
        </g>
      </svg>`
    },
    {
      ep: 'SCENE 05 / 05',
      stamp: 'BLAST DOORS OPEN — ALL SECTORS ENGAGE',
      title: '작전명 스틸 기어 로그, 전선 출격!',
      speaker: '독립 사령관 (플레이어)',
      speechPos: 'top-left',
      dialogue: '“격납고 장갑문 개방! 제1전선부터 외계 모성 코어까지 단숨에 돌파한다!”',
      caption: '굉음과 함께 지상의 태양빛이 쏟아져 들어온다. 인류 최후의 독립 기갑 사령관, 지금 당신의 반격이 시작된다.',
      sfx: 'FULL THROTTLE!!',
      sfxStyle: 'right:30px;top:22px;color:#fef08a;transform:rotate(-6deg)',
      svg: `<svg viewBox="0 0 960 480" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="sc5Sky" x1="0" y1="0" x2="1" y2="0.7">
            <stop offset="0%" stop-color="#1c1106"/>
            <stop offset="52%" stop-color="#3b180c"/>
            <stop offset="100%" stop-color="#0b1320"/>
          </linearGradient>
        </defs>
        <rect width="960" height="480" fill="url(#sc5Sky)"/>

        <!-- Radial Speedlines Converging on Muzzle Blast -->
        <g stroke="#fde047" stroke-opacity="0.28" stroke-width="2.4">
          <line x1="760" y1="132" x2="0" y2="0"/><line x1="760" y1="132" x2="0" y2="95"/>
          <line x1="760" y1="132" x2="0" y2="210"/><line x1="760" y1="132" x2="0" y2="350"/>
          <line x1="760" y1="132" x2="0" y2="480"/><line x1="760" y1="132" x2="310" y2="0"/>
          <line x1="760" y1="132" x2="520" y2="480"/><line x1="760" y1="132" x2="960" y2="390"/>
        </g>

        <!-- Dynamic Low-Angle Hero Tank Leaping Off Ramp Firing Main Cannon -->
        <g transform="translate(108,76) rotate(-7 380 210)">
          <!-- Dust & Exhaust Plume -->
          <ellipse cx="72" cy="312" rx="126" ry="38" fill="#f97316" opacity="0.28"/>
          <ellipse cx="36" cy="322" rx="88" ry="28" fill="#fde047" opacity="0.22"/>

          <!-- Treads -->
          <polygon points="34,316 96,214 486,196 548,296" fill="#0b0f17" stroke="#020409" stroke-width="7.5"/>
          <g fill="#1e293b" stroke="#a3e635" stroke-width="4">
            <circle cx="128" cy="268" r="24"/><circle cx="218" cy="263" r="24"/>
            <circle cx="308" cy="258" r="24"/><circle cx="398" cy="253" r="24"/><circle cx="478" cy="249" r="22"/>
          </g>
          <!-- Armored Hull + Graffiti Stripe -->
          <polygon points="62,238 142,148 474,134 536,216" fill="#3f6212" stroke="#020409" stroke-width="7.5"/>
          <polygon points="154,164 456,150 444,176 142,190" fill="#84cc16"/>
          <text x="312" y="210" fill="#fef08a" stroke="#020409" stroke-width="6" paint-order="stroke" font-size="28" font-weight="900" font-style="italic" font-family="Impact,sans-serif" text-anchor="middle">STEEL GEAR</text>

          <!-- Turret & Firing Main Gun -->
          <polygon points="196,148 244,68 418,62 454,138" fill="#4d7c0f" stroke="#020409" stroke-width="7.5"/>
          <rect x="424" y="78" width="256" height="24" rx="4" fill="#cbd5e1" stroke="#020409" stroke-width="6.5"/>

          <!-- Colossal Muzzle Flash & Shockwave Ring -->
          <ellipse cx="702" cy="90" rx="26" ry="74" fill="none" stroke="#fde047" stroke-width="4" opacity="0.85"/>
          <polygon points="684,90 738,24 726,72 806,52 744,92 804,136 724,112 732,162 682,108 642,138 662,92" fill="#fef08a" stroke="#ea580c" stroke-width="4"/>
        </g>
      </svg>`
    }
  ];

  function ensureCartoonStyles() {
    if (document.getElementById('sgr-comic-v2-style')) return;
    const st = document.createElement('style');
    st.id = 'sgr-comic-v2-style';
    st.textContent = `
      #sgrComicModal {
        position: fixed; inset: 0; z-index: 80;
        background: #05070b;
        display: flex; align-items: center; justify-content: center;
        padding: max(10px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left));
        touch-action: pan-y;
      }
      .sgr-cine-stage {
        width: 100%; max-width: 1120px; height: 100%; max-height: 640px;
        display: flex; flex-direction: column; justify-content: space-between;
        background: #0b0f16; border: 1.5px solid #2b384b; border-radius: 10px;
        overflow: hidden; box-shadow: 0 24px 80px rgba(0,0,0,0.92);
      }
      .sgr-cine-header {
        display: flex; justify-content: space-between; align-items: center;
        padding: 8px 14px; background: #0e141d; border-bottom: 1px solid #1f2a3a;
        gap: 10px; flex-shrink: 0;
      }
      .sgr-cine-dots { display: flex; gap: 6px; align-items: center; }
      .sgr-cine-dot {
        width: 22px; height: 5px; border-radius: 3px; background: #243144;
        transition: width 0.22s ease, background-color 0.22s ease; cursor: pointer;
      }
      .sgr-cine-dot.on { width: 38px; background: #e09f3e; }
      .sgr-cine-dot.done { background: #3898ec; }

      .sgr-cine-viewport {
        position: relative; flex: 1; min-height: 0; background: #05080d;
        overflow: hidden; cursor: pointer;
      }
      .sgr-cine-art {
        width: 100%; height: 100%;
        animation: sgrCutKenBurns 7s ease-out forwards;
      }
      .sgr-cine-art svg { width: 100%; height: 100%; display: block; }
      @keyframes sgrCutKenBurns {
        0% { transform: scale(1.045); opacity: 0.35; }
        12% { opacity: 1; }
        100% { transform: scale(1.0); opacity: 1; }
      }
      .sgr-cine-stamp {
        position: absolute; top: 12px; left: 14px;
        background: rgba(8, 12, 18, 0.86); border: 1px solid rgba(224, 159, 62, 0.65);
        color: #f3c669; padding: 3px 9px; border-radius: 4px;
        font-size: 10.5px; font-weight: 800; letter-spacing: 0.07em;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        pointer-events: none;
      }
      .sgr-cine-sfx {
        position: absolute; font-family: Impact, 'Arial Black', sans-serif;
        font-size: clamp(20px, 3.2vw, 32px); font-weight: 900; font-style: italic;
        letter-spacing: 0.04em; text-shadow: 3px 3px 0 #020409, -2px -2px 0 #020409;
        pointer-events: none;
      }
      .sgr-cine-balloon {
        position: absolute; max-width: min(460px, 78%);
        background: #f8fafc; color: #090d16;
        border: 3px solid #020409; border-radius: 16px;
        padding: 9px 14px; box-shadow: 5px 5px 0 #020409;
        pointer-events: none;
        animation: sgrBalloonPop 0.24s cubic-bezier(0.22, 1, 0.36, 1) both;
      }
      .sgr-cine-balloon.top-left { top: 44px; left: 18px; border-bottom-left-radius: 3px; }
      .sgr-cine-balloon.top-right { top: 44px; right: 18px; border-bottom-right-radius: 3px; }
      .sgr-cine-balloon.bottom-left { bottom: 16px; left: 18px; border-top-left-radius: 3px; }
      @keyframes sgrBalloonPop {
        0% { opacity: 0; transform: translateY(8px) scale(0.95); }
        100% { opacity: 1; transform: translateY(0) scale(1); }
      }
      .sgr-cine-speaker {
        display: inline-block; font-size: 10.5px; font-weight: 900;
        color: #fff; background: #0f172a; padding: 1px 7px; border-radius: 4px;
        margin-bottom: 4px;
      }
      .sgr-cine-dialogue {
        font-size: clamp(12.5px, 1.65vw, 15px); font-weight: 800; line-height: 1.42;
      }

      .sgr-cine-footer {
        display: flex; justify-content: space-between; align-items: center;
        gap: 14px; padding: 10px 16px; background: #0e141d; border-top: 1px solid #1f2a3a;
        flex-shrink: 0;
      }
      .sgr-cine-narrative { min-width: 0; flex: 1; }
      .sgr-cine-narrative h2 {
        margin: 0 0 2px; font-size: clamp(14px, 1.8vw, 17px);
        color: #f8fafc; text-transform: none; letter-spacing: -0.01em;
      }
      .sgr-cine-narrative p {
        margin: 0; font-size: clamp(11.5px, 1.35vw, 13px); color: #9fb0c4;
        line-height: 1.42;
      }
      .sgr-cine-nav { display: flex; gap: 8px; align-items: center; flex-shrink: 0; }
    `;
    document.head.appendChild(st);
  }

  function showPrologueCartoon(onComplete) {
    ensureCartoonStyles();
    const prev = document.getElementById('sgrComicModal');
    if (prev) prev.remove();

    let cutIdx = 0;
    const wrap = document.createElement('div');
    wrap.id = 'sgrComicModal';

    function finish() {
      window.removeEventListener('keydown', onKey);
      wrap.remove();
      if (typeof onComplete === 'function') onComplete();
    }

    function goNext() {
      if (cutIdx < PROLOGUE_CUTS.length - 1) {
        cutIdx++;
        renderCut();
      } else {
        finish();
      }
    }

    function goPrev() {
      if (cutIdx > 0) {
        cutIdx--;
        renderCut();
      }
    }

    function onKey(e) {
      if (e.code === 'ArrowRight' || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        goNext();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        finish();
      }
    }
    window.addEventListener('keydown', onKey);

    function renderCut() {
      const c = PROLOGUE_CUTS[cutIdx];
      const isLast = cutIdx === PROLOGUE_CUTS.length - 1;
      const dotsHtml = PROLOGUE_CUTS.map((_, i) =>
        `<span class="sgr-cine-dot ${i === cutIdx ? 'on' : (i < cutIdx ? 'done' : '')}" data-goto-cut="${i}"></span>`
      ).join('');

      wrap.innerHTML = `
        <div class="sgr-cine-stage">
          <div class="sgr-cine-header">
            <div style="display:flex;align-items:center;gap:10px">
              <span class="eyebrow" style="color:#f3c669">${c.ep}</span>
              <div class="sgr-cine-dots">${dotsHtml}</div>
            </div>
            <button id="sgrComicSkipBtn" class="sec" style="padding:5px 11px;font-size:11.5px">건너뛰기 ✕</button>
          </div>

          <div class="sgr-cine-viewport" id="sgrCineViewport" title="화면을 터치하거나 좌우로 스와이프하세요">
            <div class="sgr-cine-art">${c.svg}</div>
            <div class="sgr-cine-stamp">${c.stamp}</div>
            <div class="sgr-cine-sfx" style="${c.sfxStyle}">${c.sfx}</div>
            <div class="sgr-cine-balloon ${c.speechPos}">
              <span class="sgr-cine-speaker">${c.speaker}</span>
              <div class="sgr-cine-dialogue">${c.dialogue}</div>
            </div>
          </div>

          <div class="sgr-cine-footer">
            <div class="sgr-cine-narrative">
              <h2>${c.title}</h2>
              <p>${c.caption}</p>
            </div>
            <div class="sgr-cine-nav">
              <button id="sgrComicPrevBtn" class="sec" style="padding:9px 13px" ${cutIdx === 0 ? 'disabled' : ''}>◀ 이전</button>
              <button id="sgrComicNextBtn" class="gold" style="padding:9px 18px;font-size:13px;white-space:nowrap">
                ${isLast ? '작전 시작 ▶' : '다음 컷 ▶'}
              </button>
            </div>
          </div>
        </div>
      `;

      wrap.querySelector('#sgrComicSkipBtn').addEventListener('click', finish);
      wrap.querySelector('#sgrComicPrevBtn').addEventListener('click', goPrev);
      wrap.querySelector('#sgrComicNextBtn').addEventListener('click', goNext);
      wrap.querySelectorAll('[data-goto-cut]').forEach(dot => {
        dot.addEventListener('click', () => {
          cutIdx = Number(dot.getAttribute('data-goto-cut')) || 0;
          renderCut();
        });
      });

      // Swipe left/right or tap to advance on the comic frame
      const vp = wrap.querySelector('#sgrCineViewport');
      let downX = null;
      let downAt = 0;
      vp.addEventListener('pointerdown', (e) => {
        const pt = window.__SGR_TO_LANDSCAPE_XY ? window.__SGR_TO_LANDSCAPE_XY(e.clientX, e.clientY) : { x: e.clientX, y: e.clientY };
        downX = pt.x;
        downAt = performance.now();
      });
      vp.addEventListener('pointerup', (e) => {
        if (downX === null) return;
        const pt = window.__SGR_TO_LANDSCAPE_XY ? window.__SGR_TO_LANDSCAPE_XY(e.clientX, e.clientY) : { x: e.clientX, y: e.clientY };
        const dx = pt.x - downX;
        const dt = performance.now() - downAt;
        downX = null;
        if (Math.abs(dx) >= 38) {
          if (dx < 0) goNext();
          else goPrev();
        } else if (dt < 450) {
          goNext();
        }
      });
    }

    (document.getElementById('sgrAppRoot') || document.body).appendChild(wrap);
    renderCut();
  }

  window.SGR_STORY_CARTOON = {
    showPrologueCartoon
  };
})();
