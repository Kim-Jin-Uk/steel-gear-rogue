/**
 * Steel Gear Rogue — Dual-Thumb Mobile Touch Controls & Camera Viewpoint Touchpad
 * - Left Touchpad: Zero-reflow GPU-accelerated (`translate3d`) Floating Movement Joystick
 * - Right Touchpad (Replaces removed Booster button): 3D Camera Orbit (Yaw) & Angle (Pitch/Zoom) Touchpad
 */
(function initSteelGearMobileControls() {
  if (window.__SGR_MOBILE_LOADED__) return;
  window.__SGR_MOBILE_LOADED__ = true;

  const joyState = { active: false, dx: 0, dy: 0 };
  window.__SGR_JOYSTICK = joyState;

  const DEFAULT_PITCH = 0.73;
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
        { pitch: 0.73, zoom: 1.00, label: '기본 3/4 시점' },
        { pitch: 0.46, zoom: 0.86, label: '로우 숄더 박진감 시점' },
        { pitch: 1.18, zoom: 1.14, label: '하이 전술 탑뷰 시점' }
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
    html, body { width:100%; height:100%; overflow:hidden; overscroll-behavior:none; touch-action:none; }
    #stageWrap { transform-origin:center center; touch-action:none; will-change:transform; }
    #sgrTouchToggle { padding:4px 9px; font-size:11.2px; border-radius:6px; background:#182c42; border:1px solid #3898ec; color:#e0f2fe; cursor:pointer; white-space:nowrap; }
    #sgrTouchToggle.off { background:#1a2330; border-color:#36465e; color:#8fa0b5; }
    #sgrMobileLayer { position:fixed; inset:0; z-index:9; pointer-events:none; contain:layout style; }
    #sgrMobileLayer.sgr-mc-hidden, #sgrMobileLayer.sgr-mc-disabled { opacity:0 !important; pointer-events:none !important; visibility:hidden; }
    #sgrJoyZone { position:fixed; left:0; bottom:0; width:48vw; height:60vh; pointer-events:auto; touch-action:none; }
    #sgrJoyBase { position:fixed; left:0; top:0; width:116px; height:116px; border-radius:50%; background:radial-gradient(circle, rgba(15,23,42,.32) 0%, rgba(15,23,42,.74) 100%); border:2px solid rgba(56,189,248,.58); display:flex; align-items:center; justify-content:center; pointer-events:none; will-change:transform; }
    #sgrJoyKnob { width:46px; height:46px; border-radius:50%; background:radial-gradient(circle at 35% 35%, #bae6fd, #0284c7); border:2px solid #e0f2fe; will-change:transform; }

    /* Right-Hand Camera Viewpoint Touchpad (Replaces former Booster button) */
    #sgrCamZone { position:fixed; right:0; bottom:0; width:48vw; height:52vh; pointer-events:auto; touch-action:none; }
    #sgrCamPadBase {
      position:fixed; right:22px; bottom:20px; width:116px; height:116px; border-radius:50%;
      background:radial-gradient(circle, rgba(20,27,37,.42) 0%, rgba(12,17,25,.82) 100%);
      border:2px solid rgba(224,159,62,.72);
      display:flex; flex-direction:column; align-items:center; justify-content:center;
      pointer-events:none; will-change:transform;
    }
    #sgrCamPadCrossH { position:absolute; width:74%; height:1px; background:rgba(243,198,105,.25); }
    #sgrCamPadCrossV { position:absolute; height:74%; width:1px; background:rgba(243,198,105,.25); }
    #sgrCamPadLabel { position:absolute; top:10px; font-size:9.5px; font-weight:800; letter-spacing:.05em; color:#f3c669; pointer-events:none; }
    #sgrCamPadSub { position:absolute; bottom:10px; font-size:9px; font-weight:700; color:#9fb0c4; pointer-events:none; }
    #sgrCamPadKnob {
      width:44px; height:44px; border-radius:50%;
      background:radial-gradient(circle at 35% 35%, #fde68a, #d97706);
      border:2px solid #fef3c7; will-change:transform; z-index:2;
      display:flex; align-items:center; justify-content:center;
      color:#141008; font-size:10px; font-weight:900;
    }

    #sgrActionCluster { position:fixed; right:22px; bottom:148px; display:flex; flex-direction:column; align-items:flex-end; gap:8px; pointer-events:auto; z-index:10; }
    .sgr-sub-row { display:flex; gap:6px; }
    .sgr-mini-btn { padding:7px 11px; border-radius:6px; background:rgba(15,20,28,.90); border:1px solid #36465e; color:#f0f4f8; font-size:11.2px; font-weight:700; cursor:pointer; }
    .sgr-mini-btn.cam { border-color:rgba(224,159,62,.7); color:#f3c669; }
  `;
  document.head.appendChild(style);

  const stageWrap = document.getElementById('stageWrap');
  const overlayEl = document.getElementById('overlay');
  const hudRight = document.querySelector('#hud > div:last-child');

  function fitStage() {
    if (!stageWrap) return;
    const scale = Math.min((window.innerWidth - 8) / 980, (window.innerHeight - 86) / 620, 1.35);
    stageWrap.style.transform = `scale(${Math.max(0.32, scale).toFixed(4)})`;
  }
  window.addEventListener('resize', fitStage, { passive: true });
  fitStage();

  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  let savedTouch = null;
  try { savedTouch = localStorage.getItem('sgr_touch_on'); } catch (_) {}
  // Default ON so both mobile and desktop testers can immediately drag the new right-side camera touchpad
  let touchEnabled = savedTouch !== null ? savedTouch === '1' : true;

  const layer = document.createElement('div');
  layer.id = 'sgrMobileLayer';
  layer.innerHTML = `
    <div id="sgrJoyZone"></div>
    <div id="sgrJoyBase"><div id="sgrJoyKnob"></div></div>
    <div id="sgrCamZone" title="드래그하여 3D 카메라 회전·각도 조절 / 더블탭 시점 초기화"></div>
    <div id="sgrCamPadBase">
      <div id="sgrCamPadCrossH"></div>
      <div id="sgrCamPadCrossV"></div>
      <span id="sgrCamPadLabel">CAM VIEW</span>
      <div id="sgrCamPadKnob">360°</div>
      <span id="sgrCamPadSub">시점 드래그</span>
    </div>
    <div id="sgrActionCluster">
      <div class="sgr-sub-row">
        <button class="sgr-mini-btn cam" id="sgrMobCamPreset">시점 전환</button>
        <button class="sgr-mini-btn cam" id="sgrMobCamReset">정면 ↺</button>
      </div>
      <div class="sgr-sub-row">
        <button class="sgr-mini-btn" id="sgrMobBag">빌드</button>
        <button class="sgr-mini-btn" id="sgrMobSpd"><span id="sgrMobSpdLbl">1.0x</span></button>
      </div>
    </div>
  `;
  document.body.appendChild(layer);

  // Left Movement Joystick (100% GPU translate3d, zero DOM layout reflow)
  let joyPointerId = null;
  let originX = 82;
  let originY = Math.max(140, window.innerHeight - 82);
  const maxR = 44;
  const joyZone = document.getElementById('sgrJoyZone');
  const joyBase = document.getElementById('sgrJoyBase');
  const joyKnob = document.getElementById('sgrJoyKnob');

  function placeJoyBase(x, y) {
    joyBase.style.transform = `translate3d(${(x - 58).toFixed(1)}px, ${(y - 58).toFixed(1)}px, 0)`;
  }
  placeJoyBase(originX, originY);
  window.addEventListener('resize', () => {
    if (joyPointerId === null) {
      originX = 82;
      originY = Math.max(140, window.innerHeight - 82);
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

  // Right Camera Viewpoint Touchpad (Orbit Yaw + Pitch Elevation + Zoom)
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
    if (camSub) camSub.textContent = `${degYaw}° · 각도 ${degPitch}°`;
    const hudCam = document.getElementById('hCamView');
    if (hudCam) hudCam.textContent = `${degYaw}°/${degPitch}°`;
  }

  function resetCamPadKnob() {
    camPointerId = null;
    camState.active = false;
    camKnob.style.transform = 'translate3d(0px,0px,0)';
  }

  function syncOverlayVisibility() {
    const ovOpen = overlayEl && !overlayEl.classList.contains('hidden');
    layer.classList.toggle('sgr-mc-hidden', !!ovOpen);
    layer.classList.toggle('sgr-mc-disabled', !touchEnabled);
    if (ovOpen || !touchEnabled) {
      resetJoy();
      resetCamPadKnob();
    }
  }

  if (hudRight) {
    const tBtn = document.createElement('button');
    tBtn.id = 'sgrTouchToggle';
    const syncT = () => {
      tBtn.textContent = touchEnabled ? '패드 ON' : '패드 OFF';
      tBtn.classList.toggle('off', !touchEnabled);
      syncOverlayVisibility();
    };
    tBtn.onclick = () => {
      touchEnabled = !touchEnabled;
      try { localStorage.setItem('sgr_touch_on', touchEnabled ? '1' : '0'); } catch (_) {}
      syncT();
    };
    hudRight.appendChild(tBtn);
    syncT();
  }
  if (overlayEl) new MutationObserver(syncOverlayVisibility).observe(overlayEl, { attributes: true, attributeFilter: ['class'] });
  syncOverlayVisibility();

  // Left Movement Pad Events
  joyZone.addEventListener('pointerdown', (e) => {
    if (joyPointerId !== null) return;
    joyPointerId = e.pointerId;
    try { joyZone.setPointerCapture(e.pointerId); } catch (_) {}
    originX = e.clientX;
    originY = e.clientY;
    placeJoyBase(originX, originY);
    joyState.active = true;
    joyState.dx = 0;
    joyState.dy = 0;
  });
  joyZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return;
    let dx = e.clientX - originX;
    let dy = e.clientY - originY;
    let dist = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    if (dist > maxR) {
      originX = e.clientX - Math.cos(ang) * maxR;
      originY = e.clientY - Math.sin(ang) * maxR;
      placeJoyBase(originX, originY);
      dx = e.clientX - originX;
      dy = e.clientY - originY;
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

  // Right Camera Viewpoint Touchpad Events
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
    camStartX = camLastX = e.clientX;
    camStartY = camLastY = e.clientY;
    camState.active = true;
  });
  camZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== camPointerId) return;
    const stepDx = e.clientX - camLastX;
    const stepDy = e.clientY - camLastY;
    camLastX = e.clientX;
    camLastY = e.clientY;

    // Smooth 360-degree horizontal camera yaw + vertical pitch elevation
    camState.yaw -= stepDx * 0.0135;
    camState.pitch = Math.max(0.38, Math.min(1.36, camState.pitch + stepDy * 0.0085));
    // Subtle dynamic zoom coupled to pitch (closer at low action angle, wider at tactical top view)
    camState.zoom = 0.84 + ((camState.pitch - 0.38) / (1.36 - 0.38)) * 0.32;

    const visDx = e.clientX - camStartX;
    const visDy = e.clientY - camStartY;
    const visDist = Math.min(36, Math.hypot(visDx, visDy));
    const visAng = Math.atan2(visDy, visDx);
    camKnob.style.transform = `translate3d(${(Math.cos(visAng) * visDist).toFixed(1)}px, ${(Math.sin(visAng) * visDist).toFixed(1)}px, 0)`;
    updateCamReadout();
  });
  camZone.addEventListener('pointerup', (e) => { if (e.pointerId === camPointerId) resetCamPadKnob(); });
  camZone.addEventListener('pointercancel', (e) => { if (e.pointerId === camPointerId) resetCamPadKnob(); });

  // Quick Camera Preset & Reset Buttons
  document.getElementById('sgrMobCamPreset').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    camState.cyclePreset();
    updateCamReadout();
  });
  document.getElementById('sgrMobCamReset').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    camState.reset();
    updateCamReadout();
  });

  document.getElementById('sgrMobSpd').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const b = document.getElementById('spdBtn');
    if (b) b.click();
  });
  document.getElementById('sgrMobBag').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const b = document.getElementById('bagHudBtn');
    if (b) b.click();
  });

  // Keyboard Q / E / R support for Camera Rotation & Reset on Desktop
  window.addEventListener('keydown', (e) => {
    const ovOpen = overlayEl && !overlayEl.classList.contains('hidden');
    if (ovOpen) return;
    if (e.code === 'KeyQ') { camState.yaw += 0.14; updateCamReadout(); }
    else if (e.code === 'KeyE') { camState.yaw -= 0.14; updateCamReadout(); }
    else if (e.code === 'KeyR') { camState.reset(); updateCamReadout(); }
  });

  updateCamReadout();
})();
