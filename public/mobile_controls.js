/**
 * Steel Gear Rogue — Forced Landscape Viewport, Full-Bleed Widescreen & Dual-Thumb Touchpads
 * - Forces Landscape orientation on mobile (screen.orientation.lock + automatic 90deg CSS landscape container when held vertically)
 * - Left Touchpad: Zero-reflow GPU-accelerated (`translate3d`) Floating Movement Joystick
 * - Right Touchpad: 3D Camera Orbit (Yaw) & Angle/Zoom (Pitch) Touchpad
 */
(function initSteelGearMobileControls() {
  if (window.__SGR_MOBILE_LOADED__) return;
  window.__SGR_MOBILE_LOADED__ = true;

  const appRoot = document.getElementById('sgrAppRoot') || document.body;
  const overlayEl = document.getElementById('overlay');

  const isNativeIos = Boolean(window.__SGR_NATIVE_IOS);
  const isMobileDevice = Boolean(window.__SGR_IS_MOBILE) || isNativeIos ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
    (('ontouchstart' in window || navigator.maxTouchPoints > 0) && Math.min(window.innerWidth || 9999, window.innerHeight || 9999) < 1024) ||
    /[?&]mobile=1/.test(location.search || '');
  window.__SGR_IS_MOBILE = isMobileDevice;
  if (isMobileDevice) {
    document.body.classList.add('is-mobile-ui');
  }

  // Forced Landscape Layout & Coordinate Remapper (Native iOS WKWebView handles OS landscape directly without double 90deg CSS rotation)
  let rotatedPortrait = false;
  let landW = Math.max(320, window.innerWidth || 852);
  let landH = Math.max(240, window.innerHeight || 393);

  function readSafeViewport() {
    let vw = Number(window.innerWidth) || 0;
    let vh = Number(window.innerHeight) || 0;
    if (vw < 80 || vh < 80) {
      const sw = Number(window.screen && window.screen.width) || 852;
      const sh = Number(window.screen && window.screen.height) || 393;
      vw = Math.max(sw, sh);
      vh = Math.min(sw, sh);
    }
    return { vw, vh };
  }

  function syncLandscapeLayout() {
    const { vw, vh } = readSafeViewport();
    if (window.__SGR_NATIVE_IOS) {
      rotatedPortrait = false;
      landW = Math.max(vw, vh);
      landH = Math.min(vw, vh);
      appRoot.style.width = '100%';
      appRoot.style.height = '100%';
      appRoot.style.transform = 'none';
    } else if (isMobileDevice && vh > vw) {
      rotatedPortrait = true;
      landW = vh;
      landH = vw;
      appRoot.style.width = `${vh}px`;
      appRoot.style.height = `${vw}px`;
      appRoot.style.transform = `translate(${vw}px, 0px) rotate(90deg)`;
    } else {
      rotatedPortrait = false;
      landW = vw;
      landH = vh;
      appRoot.style.width = `${vw}px`;
      appRoot.style.height = `${vh}px`;
      appRoot.style.transform = 'none';
    }
    window.__SGR_VIEWPORT = { w: landW, h: landH, rotated: rotatedPortrait };
    if (typeof window.__SGR_ON_VIEWPORT_RESIZE === 'function') {
      window.__SGR_ON_VIEWPORT_RESIZE(landW, landH);
    }
  }
  window.__SGR_FORCE_LAYOUT_SYNC = syncLandscapeLayout;

  function toLandscapeXY(clientX, clientY) {
    if (!rotatedPortrait) {
      return { x: clientX, y: clientY };
    }
    const { vw } = readSafeViewport();
    return { x: clientY, y: vw - clientX };
  }
  window.__SGR_TO_LANDSCAPE_XY = toLandscapeXY;

  window.addEventListener('resize', syncLandscapeLayout, { passive: true });
  window.addEventListener('orientationchange', () => setTimeout(syncLandscapeLayout, 60), { passive: true });
  window.addEventListener('load', syncLandscapeLayout, { passive: true });
  window.addEventListener('pageshow', syncLandscapeLayout, { passive: true });
  setTimeout(syncLandscapeLayout, 120);
  setTimeout(syncLandscapeLayout, 400);
  syncLandscapeLayout();

  // Attempt OS-level Screen Orientation Lock on first user gesture where supported (Android Chrome / Installed PWA)
  const tryLockLandscapeOnce = () => {
    if (isMobileDevice && screen.orientation && typeof screen.orientation.lock === 'function') {
      screen.orientation.lock('landscape').catch(() => {});
    }
  };
  window.addEventListener('pointerdown', tryLockLandscapeOnce, { once: true, passive: true });

  const joyState = { active: false, dx: 0, dy: 0 };
  window.__SGR_JOYSTICK = joyState;

  const DEFAULT_PITCH = isMobileDevice ? 0.69 : 0.73;
  const camState = {
    yaw: 0,
    pitch: DEFAULT_PITCH,
    zoom: 1.0,
    active: false,
    presetIdx: 0,
    reset() {
      this.yaw = 0;
      this.pitch = DEFAULT_PITCH;
      this.zoom = 1.0;
      this.presetIdx = 0;
    },
    cyclePreset() {
      const presets = [
        { pitch: DEFAULT_PITCH, zoom: 1.00, label: '표준 시점' },
        { pitch: 0.50, zoom: 0.80, label: '근접 확대 시점' },
        { pitch: 1.12, zoom: 1.16, label: '전술 광각 시점' }
      ];
      this.presetIdx = (this.presetIdx + 1) % presets.length;
      const p = presets[this.presetIdx];
      this.pitch = p.pitch;
      this.zoom = p.zoom;
      return p.label;
    }
  };
  window.__SGR_CAMERA_CTRL = camState;

  const style = document.createElement('style');
  style.id = 'sgr-mobile-style';
  style.textContent = `
    #sgrMobileLayer { position:absolute; inset:0; z-index:9; pointer-events:none; contain:layout style; }
    #sgrMobileLayer.sgr-mc-hidden { opacity:0 !important; pointer-events:none !important; visibility:hidden; }
    #sgrJoyZone { position:absolute; left:0; bottom:0; width:46%; height:64%; pointer-events:auto; touch-action:none; }
    #sgrJoyBase { position:absolute; left:0; top:0; width:112px; height:112px; border-radius:50%; background:radial-gradient(circle, rgba(15,23,42,.30) 0%, rgba(15,23,42,.74) 100%); border:2px solid rgba(56,189,248,.58); display:flex; align-items:center; justify-content:center; pointer-events:none; will-change:transform; }
    #sgrJoyKnob { width:44px; height:44px; border-radius:50%; background:radial-gradient(circle at 35% 35%, #bae6fd, #0284c7); border:2px solid #e0f2fe; will-change:transform; }

    #sgrCamZone { position:absolute; right:0; bottom:0; width:46%; height:58%; pointer-events:auto; touch-action:none; }
    #sgrCamPadBase {
      position:absolute; right:max(20px, env(safe-area-inset-right)); bottom:max(18px, env(safe-area-inset-bottom));
      width:112px; height:112px; border-radius:50%;
      background:radial-gradient(circle, rgba(20,27,37,.42) 0%, rgba(12,17,25,.82) 100%);
      border:2px solid rgba(224,159,62,.72);
      display:flex; flex-direction:column; align-items:center; justify-content:center;
      pointer-events:none; will-change:transform;
    }
    #sgrCamPadCrossH { position:absolute; width:74%; height:1px; background:rgba(243,198,105,.24); }
    #sgrCamPadCrossV { position:absolute; height:74%; width:1px; background:rgba(243,198,105,.24); }
    #sgrCamPadLabel { position:absolute; top:9px; font-size:9px; font-weight:800; letter-spacing:.05em; color:#f3c669; pointer-events:none; }
    #sgrCamPadSub { position:absolute; bottom:9px; font-size:8.8px; font-weight:700; color:#9fb0c4; pointer-events:none; }
    #sgrCamPadKnob {
      width:42px; height:42px; border-radius:50%;
      background:radial-gradient(circle at 35% 35%, #fde68a, #d97706);
      border:2px solid #fef3c7; will-change:transform; z-index:2;
      display:flex; align-items:center; justify-content:center;
      color:#141008; font-size:9.5px; font-weight:900;
    }

    #sgrCamQuickBar {
      position:absolute; right:max(20px, env(safe-area-inset-right)); bottom:calc(max(18px, env(safe-area-inset-bottom)) + 120px);
      display:flex; gap:5px; pointer-events:auto; z-index:10;
    }
    .sgr-cam-pill { padding:6px 11px; border-radius:6px; background:rgba(13,18,26,.90); border:1px solid rgba(224,159,62,.65); color:#f3c669; font-size:11.5px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:4px; }
    .sgr-cam-pill.spd-locked { border-color:rgba(56,189,248,.65); color:#bae6fd; background:rgba(12,24,38,.92); }
    .sgr-cam-pill.spd-fast { border-color:#fbbf24; color:#141008; background:linear-gradient(180deg,#fbbf24,#d97706); }
    body:not(.is-mobile-ui) #sgrJoyZone,
    body:not(.is-mobile-ui) #sgrJoyBase,
    body:not(.is-mobile-ui) #sgrCamZone,
    body:not(.is-mobile-ui) #sgrCamPadBase { display:none !important; }
    body:not(.is-mobile-ui) #sgrCamQuickBar { bottom:max(20px, env(safe-area-inset-bottom)); right:max(20px, env(safe-area-inset-right)); }
  `;
  document.head.appendChild(style);

  const layer = document.createElement('div');
  layer.id = 'sgrMobileLayer';
  layer.innerHTML = `
    <div id="sgrJoyZone"></div>
    <div id="sgrJoyBase"><div id="sgrJoyKnob"></div></div>
    <div id="sgrCamZone"></div>
    <div id="sgrCamPadBase">
      <div id="sgrCamPadCrossH"></div>
      <div id="sgrCamPadCrossV"></div>
      <span id="sgrCamPadLabel">시점 조작</span>
      <div id="sgrCamPadKnob">360°</div>
      <span id="sgrCamPadSub">0° · 40°</span>
    </div>
    <div id="sgrCamQuickBar">
      <button class="sgr-cam-pill" id="sgrMobCamPreset">시점 전환</button>
      <button class="sgr-cam-pill spd-locked" id="sgrSpeedCtrlBtn" title="전투 배속 전환 (유료 특전)">🔒 배속 1.0x</button>
    </div>
  `;
  appRoot.appendChild(layer);

  // Left Movement Joystick
  let joyPointerId = null;
  let originX = 78;
  let originY = Math.max(130, landH - 74);
  const maxR = 42;
  const joyZone = document.getElementById('sgrJoyZone');
  const joyBase = document.getElementById('sgrJoyBase');
  const joyKnob = document.getElementById('sgrJoyKnob');

  function placeJoyBase(x, y) {
    joyBase.style.transform = `translate3d(${(x - 56).toFixed(1)}px, ${(y - 56).toFixed(1)}px, 0)`;
  }
  placeJoyBase(originX, originY);
  window.addEventListener('resize', () => {
    if (joyPointerId === null) {
      originX = 78;
      originY = Math.max(130, landH - 74);
      placeJoyBase(originX, originY);
    }
  }, { passive: true });

  function resetJoy() {
    joyPointerId = null;
    joyState.active = false;
    joyState.dx = 0;
    joyState.dy = 0;
    joyKnob.style.transform = 'translate3d(0px,0px,0)';
  }

  // Right Camera Viewpoint Touchpad
  let camPointerId = null;
  let camLastX = 0;
  let camLastY = 0;
  let camStartX = 0;
  let camStartY = 0;
  let lastCamTapAt = 0;
  const camZone = document.getElementById('sgrCamZone');
  const camKnob = document.getElementById('sgrCamPadKnob');
  const camSub = document.getElementById('sgrCamPadSub');

  function updateCamReadout() {
    const degYaw = Math.round(((camState.yaw * 180 / Math.PI) % 360 + 360) % 360);
    const degPitch = Math.round(camState.pitch * 180 / Math.PI);
    if (camSub) camSub.textContent = `${degYaw}° · ${degPitch}°`;
  }

  function resetCamPadKnob() {
    camPointerId = null;
    camState.active = false;
    camKnob.style.transform = 'translate3d(0px,0px,0)';
  }

  function syncOverlayVisibility() {
    const ovOpen = overlayEl && !overlayEl.classList.contains('hidden');
    layer.classList.toggle('sgr-mc-hidden', !!ovOpen);
    if (ovOpen) {
      resetJoy();
      resetCamPadKnob();
    }
  }
  if (overlayEl) new MutationObserver(syncOverlayVisibility).observe(overlayEl, { attributes: true, attributeFilter: ['class'] });
  syncOverlayVisibility();

  joyZone.addEventListener('pointerdown', (e) => {
    if (joyPointerId !== null) return;
    joyPointerId = e.pointerId;
    try { joyZone.setPointerCapture(e.pointerId); } catch (_) {}
    const pt = toLandscapeXY(e.clientX, e.clientY);
    originX = pt.x;
    originY = pt.y;
    placeJoyBase(originX, originY);
    joyState.active = true;
    joyState.dx = 0;
    joyState.dy = 0;
  });
  joyZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return;
    const pt = toLandscapeXY(e.clientX, e.clientY);
    let dx = pt.x - originX;
    let dy = pt.y - originY;
    let dist = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    if (dist > maxR) {
      originX = pt.x - Math.cos(ang) * maxR;
      originY = pt.y - Math.sin(ang) * maxR;
      placeJoyBase(originX, originY);
      dx = pt.x - originX;
      dy = pt.y - originY;
      dist = maxR;
    }
    joyKnob.style.transform = `translate3d(${(Math.cos(ang) * dist).toFixed(1)}px, ${(Math.sin(ang) * dist).toFixed(1)}px, 0)`;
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

  camZone.addEventListener('pointerdown', (e) => {
    if (camPointerId !== null) return;
    const now = performance.now();
    if (now - lastCamTapAt < 280) {
      camState.reset();
      updateCamReadout();
      lastCamTapAt = 0;
      return;
    }
    lastCamTapAt = now;
    camPointerId = e.pointerId;
    try { camZone.setPointerCapture(e.pointerId); } catch (_) {}
    const pt = toLandscapeXY(e.clientX, e.clientY);
    camStartX = camLastX = pt.x;
    camStartY = camLastY = pt.y;
    camState.active = true;
  });
  camZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== camPointerId) return;
    const pt = toLandscapeXY(e.clientX, e.clientY);
    const stepDx = pt.x - camLastX;
    const stepDy = pt.y - camLastY;
    camLastX = pt.x;
    camLastY = pt.y;

    camState.yaw -= stepDx * 0.0135;
    camState.pitch = Math.max(0.38, Math.min(1.32, camState.pitch + stepDy * 0.0085));
    camState.zoom = 0.78 + ((camState.pitch - 0.38) / (1.32 - 0.38)) * 0.38;

    const visDx = pt.x - camStartX;
    const visDy = pt.y - camStartY;
    const visDist = Math.min(34, Math.hypot(visDx, visDy));
    const visAng = Math.atan2(visDy, visDx);
    camKnob.style.transform = `translate3d(${(Math.cos(visAng) * visDist).toFixed(1)}px, ${(Math.sin(visAng) * visDist).toFixed(1)}px, 0)`;
    updateCamReadout();
  });
  camZone.addEventListener('pointerup', (e) => { if (e.pointerId === camPointerId) resetCamPadKnob(); });
  camZone.addEventListener('pointercancel', (e) => { if (e.pointerId === camPointerId) resetCamPadKnob(); });

  document.getElementById('sgrMobCamPreset').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    camState.cyclePreset();
    updateCamReadout();
  });
  const speedCtrlBtn = document.getElementById('sgrSpeedCtrlBtn');
  if (speedCtrlBtn) {
    speedCtrlBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (typeof window.__SGR_ON_SPEED_BTN === 'function') {
        window.__SGR_ON_SPEED_BTN();
      }
    });
  }
  window.__SGR_SYNC_SPEED_BTN = function syncSpeedBtn(owned, spd) {
    const b = document.getElementById('sgrSpeedCtrlBtn');
    if (!b) return;
    const s = Number(spd || 1.0);
    if (!owned) {
      b.textContent = '🔒 배속 1.0x';
      b.classList.add('spd-locked');
      b.classList.remove('spd-fast');
    } else {
      b.textContent = `⚡ ${s.toFixed(1)}x`;
      b.classList.remove('spd-locked');
      b.classList.toggle('spd-fast', s > 1.05);
    }
  };

  window.addEventListener('keydown', (e) => {
    const ovOpen = overlayEl && !overlayEl.classList.contains('hidden');
    if (ovOpen) return;
    if (e.code === 'KeyQ') { camState.yaw += 0.14; updateCamReadout(); }
    else if (e.code === 'KeyE') { camState.yaw -= 0.14; updateCamReadout(); }
    else if (e.code === 'KeyR') { camState.reset(); updateCamReadout(); }
  });

  if (window.__SGR_SPEED_STATE && typeof window.__SGR_SYNC_SPEED_BTN === 'function') {
    window.__SGR_SYNC_SPEED_BTN(!!window.__SGR_SPEED_STATE.owned, window.__SGR_SPEED_STATE.speed || 1.0);
  }
  updateCamReadout();
})();
