/**
 * Steel Gear Rogue — Mobile Touch Controls & Responsive Viewport Patch
 */
(function initSteelGearMobileControls() {
  if (window.__SGR_MOBILE_LOADED__) return;
  window.__SGR_MOBILE_LOADED__ = true;

  const joyState = { active: false, dx: 0, dy: 0 };
  window.__SGR_JOYSTICK = joyState;

  const style = document.createElement('style');
  style.id = 'sgr-mobile-style';
  style.textContent = `
    html, body { width:100%; height:100%; overflow:hidden; overscroll-behavior:none; touch-action:manipulation; }
    #stageWrap { transform-origin:center center; touch-action:none; will-change:transform; }
    #sgrTouchToggle { padding:4px 9px; font-size:11.2px; border-radius:99px; background:#1e3a5f; border:1px solid #38bdf8; color:#e0f2fe; cursor:pointer; white-space:nowrap; }
    #sgrTouchToggle.off { background:#1e293b; border-color:#475569; color:#94a3b8; }
    #sgrMobileLayer { position:fixed; inset:0; z-index:9; pointer-events:none; transition:opacity .18s ease; }
    #sgrMobileLayer.sgr-mc-hidden, #sgrMobileLayer.sgr-mc-disabled { opacity:0 !important; pointer-events:none !important; visibility:hidden; }
    #sgrJoyZone { position:fixed; left:0; bottom:0; width:50vw; height:58vh; pointer-events:auto; touch-action:none; }
    #sgrJoyBase { position:fixed; left:24px; bottom:24px; width:118px; height:118px; border-radius:50%; background:radial-gradient(circle, rgba(15,23,42,.35) 0%, rgba(15,23,42,.72) 100%); border:2px solid rgba(56,189,248,.55); display:flex; align-items:center; justify-content:center; pointer-events:none; }
    #sgrJoyKnob { width:48px; height:48px; border-radius:50%; background:radial-gradient(circle at 35% 35%, #bae6fd, #0284c7); border:2px solid #e0f2fe; box-shadow:0 4px 14px rgba(2,132,199,.55); }
    #sgrActionCluster { position:fixed; right:22px; bottom:22px; display:flex; flex-direction:column; align-items:flex-end; gap:10px; pointer-events:auto; }
    #sgrBoostBtn { width:84px; height:84px; border-radius:50%; background:radial-gradient(circle at 30% 30%, #38bdf8, #0369a1); border:2px solid #bae6fd; color:#fff; font-weight:800; font-size:13px; box-shadow:0 8px 22px rgba(2,132,199,.45); display:flex; flex-direction:column; align-items:center; justify-content:center; cursor:pointer; }
    #sgrBoostBtn.empty { opacity:.45; filter:grayscale(.6); }
    .sgr-sub-row { display:flex; gap:8px; }
    .sgr-mini-btn { padding:8px 12px; border-radius:99px; background:rgba(15,23,42,.85); border:1px solid #38bdf8; color:#e0f2fe; font-size:11.5px; font-weight:700; cursor:pointer; }
  `;
  document.head.appendChild(style);

  const stageWrap = document.getElementById('stageWrap');
  const overlayEl = document.getElementById('overlay');
  const hudRight = document.querySelector('#hud > div:last-child');

  function fitStage() {
    if (!stageWrap) return;
    const scale = Math.min((window.innerWidth - 12) / 980, (window.innerHeight - 92) / 620, 1.35);
    stageWrap.style.transform = `scale(${Math.max(0.32, scale).toFixed(4)})`;
  }
  window.addEventListener('resize', fitStage);
  fitStage();

  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  let savedTouch = null;
  try { savedTouch = localStorage.getItem('sgr_touch_on'); } catch (_) {}
  let touchEnabled = savedTouch !== null ? savedTouch === '1' : isTouch;

  const layer = document.createElement('div');
  layer.id = 'sgrMobileLayer';
  layer.innerHTML = `
    <div id="sgrJoyZone"></div>
    <div id="sgrJoyBase"><div id="sgrJoyKnob"></div></div>
    <div id="sgrActionCluster">
      <div class="sgr-sub-row">
        <button class="sgr-mini-btn" id="sgrMobBag">🎒 빌드</button>
        <button class="sgr-mini-btn" id="sgrMobSpd">⏩ <span id="sgrMobSpdLbl">1.0x</span></button>
      </div>
      <button id="sgrBoostBtn">🚀 BOOST<span id="sgrBoostCharges" style="font-size:11px;opacity:.9">1/1</span></button>
    </div>
  `;
  document.body.appendChild(layer);

  let joyPointerId = null;
  let originX = 83, originY = window.innerHeight - 83;
  const maxR = 44;
  const joyZone = document.getElementById('sgrJoyZone');
  const joyBase = document.getElementById('sgrJoyBase');
  const joyKnob = document.getElementById('sgrJoyKnob');

  function resetJoy() {
    joyPointerId = null;
    joyState.active = false; joyState.dx = 0; joyState.dy = 0;
    joyKnob.style.transform = 'translate(0px,0px)';
  }

  function syncOverlayVisibility() {
    const ovOpen = overlayEl && !overlayEl.classList.contains('hidden');
    layer.classList.toggle('sgr-mc-hidden', !!ovOpen);
    layer.classList.toggle('sgr-mc-disabled', !touchEnabled);
    if (ovOpen || !touchEnabled) resetJoy();
  }

  if (hudRight) {
    const tBtn = document.createElement('button');
    tBtn.id = 'sgrTouchToggle';
    const syncT = () => {
      tBtn.textContent = touchEnabled ? '📱 패드 ON' : '📱 패드 OFF';
      tBtn.classList.toggle('off', !touchEnabled);
      syncOverlayVisibility();
    };
    tBtn.onclick = () => {
      touchEnabled = !touchEnabled;
      localStorage.setItem('sgr_touch_on', touchEnabled ? '1' : '0');
      syncT();
    };
    hudRight.appendChild(tBtn);
    syncT();
  }
  if (overlayEl) new MutationObserver(syncOverlayVisibility).observe(overlayEl, { attributes: true, attributeFilter: ['class'] });
  syncOverlayVisibility();

  joyZone.addEventListener('pointerdown', (e) => {
    if (joyPointerId !== null) return;
    joyPointerId = e.pointerId;
    joyZone.setPointerCapture(e.pointerId);
    originX = e.clientX; originY = e.clientY;
    joyBase.style.left = `${originX - 59}px`;
    joyBase.style.top = `${originY - 59}px`;
    joyBase.style.bottom = 'auto';
    joyState.active = true; joyState.dx = 0; joyState.dy = 0;
  });
  joyZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return;
    let dx = e.clientX - originX, dy = e.clientY - originY;
    let dist = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    // Floating re-centering origin: if thumb moves past maxR, pull origin along so reversing direction after stopping has zero dead-travel!
    if (dist > maxR) {
      originX = e.clientX - Math.cos(ang) * maxR;
      originY = e.clientY - Math.sin(ang) * maxR;
      joyBase.style.left = `${originX - 59}px`;
      joyBase.style.top = `${originY - 59}px`;
      dx = e.clientX - originX;
      dy = e.clientY - originY;
      dist = Math.hypot(dx, dy);
    }
    const clamped = Math.min(maxR, dist);
    joyKnob.style.transform = `translate(${Math.cos(ang) * clamped}px, ${Math.sin(ang) * clamped}px)`;
    if (dist > 5) {
      joyState.dx = Math.cos(ang);
      joyState.dy = Math.sin(ang);
    } else {
      joyState.dx = 0;
      joyState.dy = 0;
    }
  });
  joyZone.addEventListener('pointerup', (e) => { if (e.pointerId === joyPointerId) resetJoy(); });
  joyZone.addEventListener('pointercancel', (e) => { if (e.pointerId === joyPointerId) resetJoy(); });

  document.getElementById('sgrBoostBtn').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true }));
    setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ', bubbles: true })), 80);
  });
  document.getElementById('sgrMobSpd').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const b = document.getElementById('spdBtn'); if (b) b.click();
  });
  document.getElementById('sgrMobBag').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const b = document.getElementById('bagHudBtn'); if (b) b.click();
  });

  setInterval(() => {
    const hd = document.getElementById('hDash');
    const bc = document.getElementById('sgrBoostCharges');
    const bb = document.getElementById('sgrBoostBtn');
    if (hd && bc && bb) {
      bc.textContent = hd.textContent.trim();
      bb.classList.toggle('empty', parseInt(hd.textContent, 10) <= 0);
    }
    const sb = document.getElementById('spdBtn');
    const sl = document.getElementById('sgrMobSpdLbl');
    if (sb && sl) sl.textContent = sb.classList.contains('fast') ? '2.0x' : '1.0x';
  }, 150);
})();
