(() => {
  'use strict';
  // ===========================================================================
  // Steel Gear Rogue — Opening Storyline Graphic-Novel / Webtoon Prologue
  // Shown automatically ONLY on first play (!SAVE.introCartoonSeen)
  // ===========================================================================

  const COMIC_PANELS = [
    {
      cut: 'CUT 01 // 2094.08 — BLACKOUT',
      title: '대륙 통합 방위 AI [아이젠하르트]의 배신',
      dialogue: '"방위 프로토콜 재정의… 인류 통제권을 영구 박탈한다."',
      narration: '인류를 지키기 위해 건조된 무인 기갑 군단이 단 7분 만에 모든 포구를 인류의 도시로 돌렸다.',
      svg: `<svg viewBox="0 0 520 270" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block">
        <defs>
          <linearGradient id="cp1bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1f070b"/><stop offset="100%" stop-color="#090b10"/>
          </linearGradient>
          <radialGradient id="cp1eye" cx="50%" cy="42%" r="44%">
            <stop offset="0%" stop-color="#ef4444" stop-opacity="0.55"/><stop offset="100%" stop-color="#090b10" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="520" height="270" fill="url(#cp1bg)"/>
        <rect width="520" height="270" fill="url(#cp1eye)"/>
        <!-- Comic Speedlines -->
        <g stroke="#f43f5e" stroke-opacity="0.18" stroke-width="1.5">
          <line x1="260" y1="98" x2="0" y2="12"/><line x1="260" y1="98" x2="520" y2="18"/>
          <line x1="260" y1="98" x2="0" y2="120"/><line x1="260" y1="98" x2="520" y2="132"/>
          <line x1="260" y1="98" x2="40" y2="270"/><line x1="260" y1="98" x2="480" y2="270"/>
        </g>
        <!-- Giant Eisenhardt AI Monolith Eye Over City Skyline -->
        <polygon points="260,18 334,96 260,174 186,96" fill="#0d1118" stroke="#f43f5e" stroke-width="4"/>
        <circle cx="260" cy="96" r="34" fill="#450a0a" stroke="#fb7185" stroke-width="3"/>
        <circle cx="260" cy="96" r="15" fill="#ef4444"/><circle cx="255" cy="91" r="5" fill="#fef08a"/>
        <!-- Burning Skyline & Advancing Drone Tanks -->
        <polygon points="0,270 0,188 46,188 46,158 92,158 92,204 136,204 136,166 184,166 184,216 338,216 338,162 392,162 392,196 446,196 446,148 500,148 500,270" fill="#07090e" stroke="#1e293b" stroke-width="2"/>
        <g fill="#111827" stroke="#ef4444" stroke-width="2.2">
          <polygon points="84,246 108,224 166,224 184,246"/>
          <rect x="158" y="229" width="48" height="6" fill="#ef4444"/>
          <polygon points="326,248 348,226 408,226 426,248"/>
          <rect x="302" y="231" width="48" height="6" fill="#ef4444"/>
        </g>
        <!-- Comic SFX Lettering -->
        <text x="430" y="54" fill="#fca5a5" stroke="#090b10" stroke-width="5" paint-order="stroke" font-size="22" font-weight="900" font-style="italic" font-family="Impact,sans-serif" transform="rotate(8 430 54)">ALERT!!</text>
      </svg>`
    },
    {
      cut: 'CUT 02 // HANGAR-07 — LAST MANUAL OVERRIDE',
      title: '네트워크에서 격리된 최후의 수동 기갑고',
      dialogue: '"전자동 링크는 전부 감염됐다! 구식 아날로그 조종간을 열어!"',
      narration: '산성비가 쏟아지는 지하 비밀 격납고. 정비반은 AI 해킹이 불가능한 수동 결전 전차 [뱅가드]의 장갑 위에 저항군의 그래피티를 새겼다.',
      svg: `<svg viewBox="0 0 520 270" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block">
        <defs>
          <linearGradient id="cp2bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0b1512"/><stop offset="100%" stop-color="#111927"/>
          </linearGradient>
        </defs>
        <rect width="520" height="270" fill="url(#cp2bg)"/>
        <!-- Hangar Overhead Spotlights -->
        <polygon points="130,0 190,0 280,260 40,260" fill="#fef08a" opacity="0.08"/>
        <polygon points="340,0 395,0 480,260 250,260" fill="#38bdf8" opacity="0.08"/>
        <line x1="0" y1="234" x2="520" y2="234" stroke="#334155" stroke-width="3"/>
        <!-- SGR-01 Vanguard Tank Silhouette in Cel-Shaded Comic Ink -->
        <rect x="116" y="182" width="248" height="48" rx="22" fill="#0b0f17" stroke="#020617" stroke-width="5"/>
        <circle cx="152" cy="206" r="15" fill="#1e293b" stroke="#84cc16" stroke-width="3"/>
        <circle cx="206" cy="206" r="15" fill="#1e293b" stroke="#84cc16" stroke-width="3"/>
        <circle cx="260" cy="206" r="15" fill="#1e293b" stroke="#84cc16" stroke-width="3"/>
        <circle cx="318" cy="206" r="15" fill="#1e293b" stroke="#84cc16" stroke-width="3"/>
        <polygon points="104,182 146,138 338,138 378,182" fill="#3f6212" stroke="#020617" stroke-width="4.5"/>
        <polygon points="172,138 196,94 294,94 316,138" fill="#4d7c0f" stroke="#020617" stroke-width="4.5"/>
        <rect x="308" y="106" width="148" height="16" rx="4" fill="#64748b" stroke="#020617" stroke-width="4"/>
        <!-- Graffiti Spray Tag on Hull Side -->
        <g transform="translate(238,164) rotate(-6)">
          <polygon points="-58,-14 54,-16 64,12 -48,15" fill="#facc15" fill-opacity="0.28"/>
          <text x="0" y="6" fill="#a3e635" stroke="#020617" stroke-width="4" paint-order="stroke" font-size="20" font-weight="900" font-style="italic" font-family="Impact,sans-serif" text-anchor="middle">REBEL 01</text>
        </g>
        <!-- Welding Sparks -->
        <g stroke="#fde047" stroke-width="2.5" stroke-linecap="round">
          <line x1="168" y1="132" x2="148" y2="112"/><line x1="168" y1="132" x2="152" y2="146"/><line x1="168" y1="132" x2="184" y2="110"/>
        </g>
      </svg>`
    },
    {
      cut: 'CUT 03 // CLASSIFIED SIGNAL — THE RIFT',
      title: '폭주 이면에 감춰진 심우주 침공 신호',
      dialogue: '"잠깐… 이 파장은 지구 것이 아니야. 차원 단층 너머에서 함대가 오고 있어!"',
      narration: '감청 레이더에 포착된 심연의 외계 신호. 아이젠하르트의 극단적 무장화 뒤에는 태양계를 집어삼키려는 [아콘 외계 성간 함대]의 그림자가 도사리고 있었다.',
      svg: `<svg viewBox="0 0 520 270" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block">
        <rect width="520" height="270" fill="#070b14"/>
        <!-- Tactical Radar Grid & Dimensional Rift -->
        <circle cx="260" cy="135" r="108" fill="none" stroke="#1e3a5f" stroke-width="2" stroke-dasharray="8 6"/>
        <circle cx="260" cy="135" r="72" fill="none" stroke="#38bdf8" stroke-opacity="0.4" stroke-width="1.5"/>
        <line x1="120" y1="135" x2="400" y2="135" stroke="#1e3a5f" stroke-width="1.5"/>
        <line x1="260" y1="15" x2="260" y2="255" stroke="#1e3a5f" stroke-width="1.5"/>
        <!-- Violent Dimensional Rift Tear -->
        <polygon points="260,24 294,92 362,116 300,154 322,238 260,184 198,236 220,154 158,116 226,92" fill="#3b0764" stroke="#e879f9" stroke-width="3.5"/>
        <polygon points="260,56 280,106 326,122 286,146 298,198 260,164 222,198 234,146 194,122 240,106" fill="#f43f5e"/>
        <circle cx="260" cy="135" r="14" fill="#fef08a"/>
        <!-- Commander Visor Reflection Frame -->
        <path d="M22,250 L64,174 L148,186 L166,250 Z" fill="#0f172a" stroke="#38bdf8" stroke-width="3"/>
        <polygon points="72,192 140,198 132,222 66,216" fill="#0284c7" stroke="#bae6fd" stroke-width="2"/>
        <text x="38" y="42" fill="#38bdf8" font-size="13" font-weight="800" font-family="monospace">SIGNAL // XENO-RIFT DETECTED</text>
      </svg>`
    },
    {
      cut: 'CUT 04 // OPERATION STEEL GEAR — DEPLOY!',
      title: '최후의 독립 기갑 사령관, 전선 출격',
      dialogue: '"수동 조종간 동기화 완료. 격납고 해치 개방 — 모든 전선을 탈환한다!"',
      narration: '폭주한 기계 군단과 차원 너머의 외계 모성까지. 전장에서 노획한 무기와 초월 특성을 융합해 인류의 반격을 시작하라!',
      svg: `<svg viewBox="0 0 520 270" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block">
        <defs>
          <linearGradient id="cp4bg" x1="0" y1="0" x2="1" y2="0.8">
            <stop offset="0%" stop-color="#1e1306"/><stop offset="55%" stop-color="#2a120a"/><stop offset="100%" stop-color="#090d16"/>
          </linearGradient>
        </defs>
        <rect width="520" height="270" fill="url(#cp4bg)"/>
        <!-- Action Burst Speedlines -->
        <g stroke="#fde047" stroke-opacity="0.28" stroke-width="2.2">
          <line x1="390" y1="104" x2="0" y2="0"/><line x1="390" y1="104" x2="0" y2="75"/>
          <line x1="390" y1="104" x2="0" y2="155"/><line x1="390" y1="104" x2="0" y2="245"/>
          <line x1="390" y1="104" x2="190" y2="270"/><line x1="390" y1="104" x2="210" y2="0"/>
        </g>
        <!-- Hero Tank Charging Forward at Dynamic Low 3/4 Angle -->
        <g transform="translate(30,10) rotate(-5 260 150)">
          <polygon points="64,232 108,158 326,144 378,218" fill="#1e293b" stroke="#020617" stroke-width="5"/>
          <polygon points="88,186 142,126 322,118 358,176" fill="#4d7c0f" stroke="#020617" stroke-width="5"/>
          <polygon points="154,126 186,74 288,72 310,122" fill="#65a30d" stroke="#020617" stroke-width="5"/>
          <polygon points="274,84 432,62 436,86 278,108" fill="#cbd5e1" stroke="#020617" stroke-width="5"/>
          <!-- Muzzle Blast Star -->
          <polygon points="442,72 472,40 464,66 504,58 472,80 502,104 462,92 466,120 440,90 416,108 428,82" fill="#fef08a" stroke="#f97316" stroke-width="3"/>
        </g>
        <text x="34" y="56" fill="#fde047" stroke="#020617" stroke-width="6" paint-order="stroke" font-size="30" font-weight="900" font-style="italic" font-family="Impact,sans-serif">STEEL GEAR, LAUNCH!</text>
      </svg>`
    }
  ];

  function ensureComicStyles() {
    if (document.getElementById('sgr-comic-style')) return;
    const st = document.createElement('style');
    st.id = 'sgr-comic-style';
    st.textContent = `
      #sgrComicModal {
        position: fixed; inset: 0; z-index: 60;
        background: rgba(5, 8, 13, 0.96);
        display: flex; align-items: center; justify-content: center;
        padding: 16px; overflow-y: auto;
      }
      .sgr-comic-shell {
        max-width: 1040px; width: 100%; max-height: 94vh; overflow-y: auto;
        background: #0d121a; border: 2px solid #e09f3e; border-radius: 8px;
        padding: 18px 20px; box-shadow: 0 28px 80px rgba(0,0,0,0.92);
      }
      .sgr-comic-top {
        display: flex; justify-content: space-between; align-items: center;
        gap: 12px; margin-bottom: 12px; border-bottom: 1px solid #243144; padding-bottom: 10px;
      }
      .sgr-comic-grid {
        display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px;
      }
      @media (max-width: 760px) {
        .sgr-comic-grid { grid-template-columns: 1fr; }
      }
      .sgr-comic-cut {
        background: #070a0f; border: 2.5px solid #e2e8f0; border-radius: 6px;
        overflow: hidden; position: relative; display: flex; flex-direction: column;
        box-shadow: 4px 4px 0 #020408;
        transition: opacity 0.25s ease, transform 0.25s ease, border-color 0.2s ease;
      }
      .sgr-comic-cut.active-cut {
        border-color: #f3c669; box-shadow: 0 0 0 2px rgba(243,198,105,0.35), 5px 5px 0 #020408;
      }
      .sgr-comic-cut.dim-cut {
        opacity: 0.32;
      }
      .sgr-comic-tag {
        position: absolute; top: 8px; left: 8px;
        background: #090c10; color: #f3c669; border: 1.5px solid #e09f3e;
        padding: 2px 8px; font-size: 10px; font-weight: 800; font-family: monospace;
        letter-spacing: 0.06em; z-index: 2;
      }
      .sgr-comic-speech {
        margin: -18px 12px 6px auto; max-width: 88%;
        background: #f8fafc; color: #090d16; border: 2.5px solid #020617;
        border-radius: 14px 14px 3px 14px; padding: 6px 11px;
        font-size: 12px; font-weight: 800; line-height: 1.4; z-index: 3;
        box-shadow: 3px 3px 0 #020617;
      }
      .sgr-comic-cap {
        padding: 8px 12px 11px; background: #101722; border-top: 2px solid #1e293b; flex: 1;
      }
      .sgr-comic-cap h3 {
        font-size: 13.5px; font-weight: 800; color: #f8fafc; margin-bottom: 3px;
      }
      .sgr-comic-cap p {
        font-size: 11.6px; color: #b6c5d8; line-height: 1.48;
      }
    `;
    document.head.appendChild(st);
  }

  function showPrologueCartoon(onComplete) {
    ensureComicStyles();
    const prev = document.getElementById('sgrComicModal');
    if (prev) prev.remove();

    let unlockedStep = 0; // 0..3 step-by-step highlight or show-all
    const wrap = document.createElement('div');
    wrap.id = 'sgrComicModal';

    function closeAndFinish() {
      wrap.remove();
      if (typeof onComplete === 'function') onComplete();
    }

    function renderModal() {
      const allShown = unlockedStep >= COMIC_PANELS.length - 1;
      const cutsHtml = COMIC_PANELS.map((p, idx) => {
        const stateCls = idx === unlockedStep ? 'active-cut' : (idx > unlockedStep ? 'dim-cut' : '');
        return `<div class="sgr-comic-cut ${stateCls}" data-cut-idx="${idx}">
          <span class="sgr-comic-tag">${p.cut}</span>
          ${p.svg}
          <div class="sgr-comic-speech">${p.dialogue}</div>
          <div class="sgr-comic-cap">
            <h3>${idx + 1}. ${p.title}</h3>
            <p>${p.narration}</p>
          </div>
        </div>`;
      }).join('');

      wrap.innerHTML = `
        <div class="sgr-comic-shell">
          <div class="sgr-comic-top">
            <div>
              <div class="eyebrow" style="color:#f3c669">PROLOGUE ARCHIVE // FIRST-PLAY BRIEFING</div>
              <h1 style="margin:2px 0 0;font-size:18px">STEEL GEAR ROGUE — 프롤로그: 강철의 반격 (${unlockedStep + 1}/${COMIC_PANELS.length}컷)</h1>
            </div>
            <button id="sgrComicSkipBtn" class="sec" style="padding:6px 12px;font-size:12px">건너뛰기 ✕</button>
          </div>
          <div class="sgr-comic-grid">${cutsHtml}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:14px;flex-wrap:wrap">
            <span style="font-size:11.5px;color:#8fa0b5">각 컷을 터치하거나 다음 컷 버튼으로 스토리를 확인하세요. (최초 1회 자동 재생)</span>
            <div style="display:flex;gap:8px">
              ${!allShown ? `<button id="sgrComicAllBtn" class="sec">전체 컷 한눈에 보기</button>` : ''}
              <button id="sgrComicNextBtn" class="gold" style="padding:10px 20px;font-size:13.5px">
                ${allShown ? '사령부 격납고 진입 (작전 개시) ▶' : `다음 컷 보기 (${unlockedStep + 2}/${COMIC_PANELS.length}) ▶`}
              </button>
            </div>
          </div>
        </div>
      `;

      wrap.querySelector('#sgrComicSkipBtn').addEventListener('click', closeAndFinish);
      const allBtn = wrap.querySelector('#sgrComicAllBtn');
      if (allBtn) {
        allBtn.addEventListener('click', () => {
          unlockedStep = COMIC_PANELS.length - 1;
          renderModal();
        });
      }
      wrap.querySelector('#sgrComicNextBtn').addEventListener('click', () => {
        if (unlockedStep < COMIC_PANELS.length - 1) {
          unlockedStep++;
          renderModal();
        } else {
          closeAndFinish();
        }
      });
      wrap.querySelectorAll('[data-cut-idx]').forEach((el) => {
        el.addEventListener('click', () => {
          const idx = Number(el.getAttribute('data-cut-idx'));
          if (idx > unlockedStep) {
            unlockedStep = idx;
            renderModal();
          }
        });
      });
    }

    document.body.appendChild(wrap);
    renderModal();
  }

  window.SGR_STORY_CARTOON = {
    showPrologueCartoon
  };
})();
