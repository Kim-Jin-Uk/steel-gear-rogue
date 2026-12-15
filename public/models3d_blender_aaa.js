/* ============================================================================
 * Steel Gear Rogue — AAA Blender-Grade Hard-Surface & Biomechanical 3D Engine
 * ============================================================================
 * - Procedural Studio HDRI Environment Reflections (THREE.PMREMGenerator)
 * - 512x512 Procedural PBR Surface Micro-Detail Maps (CNC Armor Panels, Rivets,
 *   Brushed Titanium Roughness, Stealth Hex-Carbon, Alien Bio-Chitin Carapace)
 * - Clearcoat MeshPhysicalMaterial Library (Zero Runtime Shader Recompilation)
 * - Chamfered/Beveled Extrude Hulls, 28-Seg Lathed Ordnance Barrels, Tapered
 *   CatmullRom Spline Tubes/Limbs, 14-Grouser Caterpillar Track Assemblies
 * - Unity-Style Static Sub-Mesh BufferGeometry Baker (70~130 parts -> 3~5 draw calls!)
 * - Binary glTF 2.0 (.GLB) PBR Exporter for direct Blender 4.x & Unity URP import
 * ============================================================================ */
(function () {
  'use strict';
  if (typeof window === 'undefined' || !window.THREE) return;
  const THREE = window.THREE;

  // ---------------------------------------------------------------------------
  // 1. Procedural 512x512 PBR Micro-Detail Bump & Roughness Maps + Studio HDRI
  // ---------------------------------------------------------------------------
  let _armorBumpTex = null;
  let _armorNormalTex = null;
  let _armorRoughTex = null;
  let _carbonBumpTex = null;
  let _carbonNormalTex = null;
  let _chitinBumpTex = null;
  let _chitinNormalTex = null;
  const _envMapByRenderer = new WeakMap();

  function makeCanvas(size) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    return c;
  }

  // Sobel Height-to-Tangent-Space RGB Normal Map Converter (Blender Principled BSDF Grade!)
  function heightCanvasToNormalTex(srcCanvas, strength = 2.6, repeat = 2) {
    if (!srcCanvas) return null;
    const w = srcCanvas.width, h = srcCanvas.height;
    const sCtx = srcCanvas.getContext('2d');
    const src = sCtx.getImageData(0, 0, w, h).data;
    const dstCanvas = makeCanvas(w);
    const dCtx = dstCanvas.getContext('2d');
    const img = dCtx.createImageData(w, h);
    const dst = img.data;
    const maskX = w - 1, maskY = h - 1;
    const hAt = (x, y) => src[(((y & maskY) * w) + (x & maskX)) * 4] / 255;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tl = hAt(x - 1, y - 1), t = hAt(x, y - 1), tr = hAt(x + 1, y - 1);
        const l  = hAt(x - 1, y),                         r  = hAt(x + 1, y);
        const bl = hAt(x - 1, y + 1), b = hAt(x, y + 1), br = hAt(x + 1, y + 1);
        const dX = ((tr + 2 * r + br) - (tl + 2 * l + bl)) * strength;
        const dY = ((bl + 2 * b + br) - (tl + 2 * t + tr)) * strength;
        let nx = -dX, ny = -dY, nz = 1.0;
        const invL = 1.0 / (Math.hypot(nx, ny, nz) || 1.0);
        nx *= invL; ny *= invL; nz *= invL;
        const idx = (y * w + x) * 4;
        dst[idx]     = Math.round((nx * 0.5 + 0.5) * 255);
        dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        dst[idx + 3] = 255;
      }
    }
    dCtx.putImageData(img, 0, 0);
    const nTex = new THREE.CanvasTexture(dstCanvas);
    nTex.wrapS = nTex.wrapT = THREE.RepeatWrapping;
    nTex.repeat.set(repeat, repeat);
    return nTex;
  }

  function getArmorBumpTex() {
    if (_armorBumpTex) return _armorBumpTex;
    const c = makeCanvas(512);
    if (!c) return null;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 512, 512);
    // Directional brushed metal micro-grain
    for (let y = 0; y < 512; y += 2) {
      const v = 122 + ((y * 17) % 13);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, 512, 1);
    }
    // CNC milled armor panel seams & inspection hatches
    ctx.strokeStyle = '#262626';
    ctx.lineWidth = 3;
    const panels = [
      [16, 16, 224, 144], [256, 16, 240, 144],
      [16, 176, 152, 160], [184, 176, 312, 160],
      [16, 352, 280, 144], [312, 352, 184, 144]
    ];
    for (const [x, y, w, h] of panels) {
      ctx.strokeRect(x, y, w, h);
      ctx.strokeStyle = '#a8a8a8';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
      ctx.strokeStyle = '#262626';
      ctx.lineWidth = 3;
      // Countersunk corner rivets
      for (const [rx, ry] of [[x + 10, y + 10], [x + w - 10, y + 10], [x + 10, y + h - 10], [x + w - 10, y + h - 10]]) {
        ctx.fillStyle = '#383838';
        ctx.beginPath(); ctx.arc(rx, ry, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#bcbcbc';
        ctx.beginPath(); ctx.arc(rx - 0.8, ry - 0.8, 1.6, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Welded Louver Slats & Hex Bolt Rows for Micro Hard-Surface Fidelity
    for (let lv = 0; lv < 5; lv++) {
      ctx.fillStyle = '#303030';
      ctx.fillRect(204, 198 + lv * 14, 108, 6);
      ctx.fillStyle = '#b6b6b6';
      ctx.fillRect(204, 204 + lv * 14, 108, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    _armorBumpTex = tex;
    _armorNormalTex = heightCanvasToNormalTex(c, 2.8, 2);
    return tex;
  }

  function getArmorRoughTex() {
    if (_armorRoughTex) return _armorRoughTex;
    const c = makeCanvas(256);
    if (!c) return null;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#909090';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const x = (i * 73) % 256;
      const y = (i * 137) % 256;
      const g = 115 + (i % 65);
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(x, y, 8 + (i % 14), 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    _armorRoughTex = tex;
    return tex;
  }

  function getCarbonHexBumpTex() {
    if (_carbonBumpTex) return _carbonBumpTex;
    const c = makeCanvas(256);
    if (!c) return null;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#787878';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#343434';
    ctx.lineWidth = 1.6;
    const step = 16;
    for (let y = 0; y < 272; y += step) {
      for (let x = 0; x < 272; x += step) {
        const ox = ((y / step) % 2) * (step * 0.5);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const px = x + ox + Math.cos(a) * 7.2;
          const py = y + Math.sin(a) * 7.2;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    _carbonBumpTex = tex;
    _carbonNormalTex = heightCanvasToNormalTex(c, 2.4, 3);
    return tex;
  }

  function getBioChitinBumpTex() {
    if (_chitinBumpTex) return _chitinBumpTex;
    const c = makeCanvas(256);
    if (!c) return null;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6e6e6e';
    ctx.fillRect(0, 0, 256, 256);
    // Overlapping organic chitin scales & ribbed bio-ridges
    for (let row = 0; row < 12; row++) {
      const y = row * 22;
      for (let col = 0; col < 10; col++) {
        const x = col * 28 + (row % 2) * 14;
        const grad = ctx.createRadialGradient(x, y, 2, x, y, 18);
        grad.addColorStop(0, '#d8d8d8');
        grad.addColorStop(0.7, '#7c7c7c');
        grad.addColorStop(1, '#2a2a2a');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, 16, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    _chitinBumpTex = tex;
    _chitinNormalTex = heightCanvasToNormalTex(c, 3.2, 2);
    return tex;
  }

  // Procedural Studio HDRI Reflection Environment via PMREMGenerator
  function ensureStudioEnvironment(renderer, scene) {
    if (!renderer || !scene || !THREE.PMREMGenerator) return null;
    let envTex = _envMapByRenderer.get(renderer);
    if (!envTex) {
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        if (pmrem.compileCubemapShader) pmrem.compileCubemapShader();
        const envScene = new THREE.Scene();
        envScene.background = new THREE.Color(0x162232);

        // Sky dome hemisphere + Studio Softbox Area Panels (Key, Cool Cyan Rim, Warm Gold Bounce, Ground)
        const skyGeo = new THREE.SphereGeometry(60, 24, 16);
        const skyMat = new THREE.MeshBasicMaterial({ color: 0x243854, side: THREE.BackSide });
        envScene.add(new THREE.Mesh(skyGeo, skyMat));

        const addPanel = (col, w, h, x, y, z) => {
          const m = new THREE.Mesh(
            new THREE.PlaneGeometry(w, h),
            new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })
          );
          m.position.set(x, y, z);
          m.lookAt(0, 0, 0);
          envScene.add(m);
        };
        addPanel(0xfff7e6, 36, 22, 24, 34, 22);   // Warm Key Studio Softbox
        addPanel(0x67e8f9, 32, 18, -28, 22, -20); // Cool Cyan Rim Reflector
        addPanel(0xfbbf24, 22, 12, 0, 10, 32);    // Warm Horizon Fill
        addPanel(0xdbeafe, 40, 40, 0, 46, 0);     // Overhead Skylight
        addPanel(0x090d14, 55, 55, 0, -28, 0);    // Dark Ground Absorption

        const rt = pmrem.fromScene(envScene, 0.035);
        envTex = rt.texture;
        pmrem.dispose();
        _envMapByRenderer.set(renderer, envTex);
      } catch (_) {
        return null;
      }
    }
    scene.environment = envTex;
    return envTex;
  }

  // ---------------------------------------------------------------------------
  // 2. Global Zero-Recompile Material Cache (Desktop Full PBR / Mobile Fast Lambert)
  // ---------------------------------------------------------------------------
  const IS_MOBILE_3D = Boolean(
    (typeof window !== 'undefined' && (window.__SGR_IS_MOBILE || window.__SGR_NATIVE_IOS)) ||
    /Android|iPhone|iPad|iPod|Mobile/i.test((typeof navigator !== 'undefined' && navigator.userAgent) || '') ||
    (typeof window !== 'undefined' && ('ontouchstart' in window) && Math.min(window.innerWidth, window.innerHeight) < 1024) ||
    (typeof location !== 'undefined' && /[?&]mobile=1/.test(location.search || ''))
  );
  const MAT_CACHE = new Map();
  const MatClass = IS_MOBILE_3D
    ? THREE.MeshLambertMaterial
    : (THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial);

  function getPbrMat(hex, opts = {}) {
    const metal = opts.metal !== undefined ? opts.metal : 0.68;
    const rough = opts.rough !== undefined ? opts.rough : 0.30;
    const coat = opts.coat !== undefined ? opts.coat : 0.48;
    const bump = opts.bump || 'armor'; // 'armor' | 'carbon' | 'chitin' | 'none'
    const emHex = opts.emHex || 0x000000;
    const emInt = opts.emInt || 0;
    const alpha = opts.opacity !== undefined ? opts.opacity : 1.0;
    const key = `${IS_MOBILE_3D ? 'm' : 'd'}_${hex}_${metal.toFixed(2)}_${rough.toFixed(2)}_${coat.toFixed(2)}_${bump}_${emHex}_${emInt.toFixed(1)}_${alpha.toFixed(2)}`;
    let m = MAT_CACHE.get(key);
    if (m) return m;

    if (IS_MOBILE_3D) {
      const mParams = { color: hex };
      if (emInt > 0) {
        mParams.emissive = emHex || hex;
        mParams.emissiveIntensity = Math.min(1.6, emInt * 0.65);
      }
      if (alpha < 1.0) {
        mParams.transparent = true;
        mParams.opacity = alpha;
      }
      m = new THREE.MeshLambertMaterial(mParams);
      MAT_CACHE.set(key, m);
      return m;
    }

    const params = {
      color: hex,
      metalness: metal,
      roughness: rough,
      envMapIntensity: 1.42
    };
    if (MatClass === THREE.MeshPhysicalMaterial && coat > 0) {
      params.clearcoat = coat;
      params.clearcoatRoughness = 0.16;
    }
    if (emInt > 0) {
      params.emissive = emHex || hex;
      params.emissiveIntensity = emInt;
    }
    if (alpha < 1.0) {
      params.transparent = true;
      params.opacity = alpha;
    }
    if (bump === 'armor') {
      getArmorBumpTex();
      params.normalMap = _armorNormalTex;
      params.normalScale = new THREE.Vector2(0.75, 0.75);
      params.roughnessMap = getArmorRoughTex();
    } else if (bump === 'carbon') {
      getCarbonHexBumpTex();
      params.normalMap = _carbonNormalTex;
      params.normalScale = new THREE.Vector2(0.65, 0.65);
    } else if (bump === 'chitin') {
      getBioChitinBumpTex();
      params.normalMap = _chitinNormalTex;
      params.normalScale = new THREE.Vector2(0.92, 0.92);
    }
    m = new MatClass(params);
    MAT_CACHE.set(key, m);
    return m;
  }

  const COMMON_MATS = {
    gunmetal:   () => getPbrMat(0x28303b, { metal: 0.88, rough: 0.26, coat: 0.25, bump: 'armor' }),
    chrome:     () => getPbrMat(0xcbd5e1, { metal: 0.95, rough: 0.14, coat: 0.65, bump: 'none' }),
    darkSteel:  () => getPbrMat(0x13171f, { metal: 0.72, rough: 0.42, coat: 0.20, bump: 'carbon' }),
    rubber:     () => getPbrMat(0x14171c, { metal: 0.08, rough: 0.88, coat: 0.04, bump: 'none' }),
    ivoryFang:  () => getPbrMat(0xf8fafc, { metal: 0.25, rough: 0.18, coat: 0.75, bump: 'none' }),
    royalGold:  () => getPbrMat(0xf59e0b, { metal: 0.92, rough: 0.17, coat: 0.78, bump: 'armor' }),
    glassVisor: () => getPbrMat(0x38bdf8, { metal: 0.90, rough: 0.06, coat: 0.98, bump: 'none', emHex: 0x0284c7, emInt: 1.4 }),
    shadowDisc: () => getPbrMat(0x000000, { metal: 0, rough: 1, coat: 0, bump: 'none', opacity: 0.42 })
  };

  const CHASSIS_THEMES = {
    vanguard:        { b: 0x45583a, s: 0x1c221d, t: 0x6b7c5e, c: 0xd99b26, g: 0x34d399, eg: 0xfbbf24, bump: 'armor' },
    rhino_bastion:   { b: 0x526071, s: 0x242f3d, t: 0x94a3b8, c: 0xf59e0b, g: 0x38bdf8, eg: 0xfbbf24, bump: 'armor' },
    shark:           { b: 0x121d33, s: 0x0a0e17, t: 0x2b3d5c, c: 0x94a3b8, g: 0x22d3ee, eg: 0xf43f5e, bump: 'carbon' },
    wolfhound:       { b: 0xe2efff, s: 0x172b4d, t: 0x64748b, c: 0xf8fafc, g: 0x38bdf8, eg: 0xfef08a, bump: 'armor' },
    scorpion_king:   { b: 0xb45309, s: 0x1c1917, t: 0x451a03, c: 0xfacc15, g: 0xa3e635, eg: 0x4ade80, bump: 'chitin' },
    goliath_carrier: { b: 0x243b55, s: 0x0f172a, t: 0x475569, c: 0xf59e0b, g: 0x38bdf8, eg: 0xfde047, bump: 'armor' },
    salamander:      { b: 0x991b1b, s: 0x1c1917, t: 0x450a0a, c: 0xf97316, g: 0xfb923c, eg: 0xfef08a, bump: 'armor' },
    stealth_phantom: { b: 0x131720, s: 0x090c12, t: 0x283242, c: 0x38bdf8, g: 0x38bdf8, eg: 0xfef08a, bump: 'carbon' },
    aegis_paladin:   { b: 0xf8fafc, s: 0x1e3a8a, t: 0xcbd5e1, c: 0xf59e0b, g: 0xfde047, eg: 0x38bdf8, bump: 'armor' },
    nemesis_prime:   { b: 0x17161f, s: 0x7f1d1d, t: 0x334155, c: 0xf59e0b, g: 0xf43f5e, eg: 0xfde047, bump: 'carbon' },
    astral_dragon:   { b: 0x0d7a8c, s: 0x072a3a, t: 0x14b8a6, c: 0xfbbf24, g: 0x22d3ee, eg: 0xfef08a, bump: 'chitin' },
    chronos_titan:   { b: 0xf1f5f9, s: 0x0f172a, t: 0x334155, c: 0xd99b26, g: 0x38bdf8, eg: 0xfde047, bump: 'armor' },
    omega_seraphim:  { b: 0xfff8f6, s: 0x881337, t: 0xfecdd3, c: 0xfbbf24, g: 0xf43f5e, eg: 0xfef08a, bump: 'armor' }
  };

  function getChassisPbrPalette(skinId = 'vanguard', isEvo = false) {
    const th = CHASSIS_THEMES[skinId] || CHASSIS_THEMES.vanguard;
    const gCol = isEvo ? th.eg : th.g;
    return {
      body:      getPbrMat(th.b, { metal: isEvo ? 0.74 : 0.62, rough: isEvo ? 0.22 : 0.29, coat: 0.64, bump: th.bump }),
      sub:       getPbrMat(th.s, { metal: 0.66, rough: 0.36, coat: 0.35, bump: th.bump }),
      trim:      getPbrMat(th.t, { metal: 0.78, rough: 0.26, coat: 0.48, bump: 'armor' }),
      crown:     getPbrMat(th.c, { metal: 0.90, rough: 0.18, coat: 0.76, bump: 'armor' }),
      glow:      getPbrMat(gCol, { metal: 0.15, rough: 0.12, coat: 0.50, bump: 'none', emHex: gCol, emInt: 2.6 }),
      secGlow:   getPbrMat(th.eg, { metal: 0.15, rough: 0.12, coat: 0.50, bump: 'none', emHex: th.eg, emInt: 2.8 }),
      gunmetal:  COMMON_MATS.gunmetal(),
      chrome:    COMMON_MATS.chrome(),
      dark:      COMMON_MATS.darkSteel(),
      darkSteel: COMMON_MATS.darkSteel(),
      rubber:    COMMON_MATS.rubber(),
      ivory:     COMMON_MATS.ivoryFang()
    };
  }

  // ---------------------------------------------------------------------------
  // 3. Cached Hard-Surface & Organic Geometry Kitbash Builders (Mobile LOD Tuned)
  // ---------------------------------------------------------------------------
  const GEO_CACHE = new Map();

  function cachedGeo(key, buildFn) {
    let g = GEO_CACHE.get(key);
    if (!g) {
      g = buildFn();
      GEO_CACHE.set(key, g);
    }
    return g;
  }

  function chamferBox(w, h, d, bev = 0.045) {
    const b = Math.min(bev, w * 0.22, h * 0.22, d * 0.22);
    const bevSegs = IS_MOBILE_3D ? 1 : 2;
    const key = `cbox_${w.toFixed(2)}_${h.toFixed(2)}_${d.toFixed(2)}_${b.toFixed(3)}_${bevSegs}`;
    return cachedGeo(key, () => {
      const iw = Math.max(0.02, w - b * 2);
      const ih = Math.max(0.02, h - b * 2);
      const shape = new THREE.Shape();
      const hw = iw * 0.5, hh = ih * 0.5;
      shape.moveTo(-hw, -hh);
      shape.lineTo(hw, -hh);
      shape.lineTo(hw, hh);
      shape.lineTo(-hw, hh);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: Math.max(0.02, d - b * 2),
        bevelEnabled: true,
        bevelSegments: bevSegs,
        steps: 1,
        bevelSize: b,
        bevelThickness: b
      });
      geo.center();
      geo.computeVertexNormals();
      return geo;
    });
  }

  // Sloped Trapezoidal Armor Hull (extruded side profile along X, beveled in 3D!)
  function slopedArmorGeo(width, height, length, frontSlope = 0.55, rearSlope = 0.30, bev = 0.05) {
    const bevSegs = IS_MOBILE_3D ? 1 : 2;
    const key = `shull_${width.toFixed(2)}_${height.toFixed(2)}_${length.toFixed(2)}_${frontSlope.toFixed(2)}_${rearSlope.toFixed(2)}_${bevSegs}`;
    return cachedGeo(key, () => {
      const b = Math.min(bev, width * 0.16, height * 0.22);
      const hl = Math.max(0.2, (length - b * 2) * 0.5);
      const hh = Math.max(0.08, (height - b * 2) * 0.5);
      const fs = Math.min(hl * 0.7, frontSlope);
      const rs = Math.min(hl * 0.6, rearSlope);
      // 2D side silhouette in (Z, Y) plane -> extruded along X
      const s = new THREE.Shape();
      s.moveTo(-hl + rs * 0.5, -hh);
      s.lineTo(hl - fs * 0.65, -hh);
      s.lineTo(hl, -hh * 0.08);
      s.lineTo(hl - fs, hh);
      s.lineTo(-hl + rs, hh);
      s.lineTo(-hl, hh * 0.12);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, {
        depth: Math.max(0.08, width - b * 2),
        bevelEnabled: true,
        bevelSegments: bevSegs,
        steps: 1,
        bevelSize: b,
        bevelThickness: b
      });
      geo.center();
      // Rotate so X = width, Y = height, Z = +forward length!
      geo.rotateY(Math.PI / 2);
      geo.computeVertexNormals();
      return geo;
    });
  }

  function cylGeo(rt, rb, h, segs = 20) {
    const s = IS_MOBILE_3D ? Math.max(7, Math.round(segs * 0.55)) : segs;
    const key = `cyl_${rt.toFixed(3)}_${rb.toFixed(3)}_${h.toFixed(2)}_${s}`;
    return cachedGeo(key, () => new THREE.CylinderGeometry(rt, rb, h, s));
  }

  function sphereGeo(r, ws = 18, hs = 14) {
    const wSeg = IS_MOBILE_3D ? Math.max(8, Math.round(ws * 0.55)) : ws;
    const hSeg = IS_MOBILE_3D ? Math.max(6, Math.round(hs * 0.55)) : hs;
    const key = `sph_${r.toFixed(3)}_${wSeg}_${hSeg}`;
    return cachedGeo(key, () => new THREE.SphereGeometry(r, wSeg, hSeg));
  }

  function torusGeo(R, r, rs = 10, ts = 28) {
    const rSeg = IS_MOBILE_3D ? Math.max(6, Math.round(rs * 0.6)) : rs;
    const tSeg = IS_MOBILE_3D ? Math.max(12, Math.round(ts * 0.55)) : ts;
    const key = `tor_${R.toFixed(3)}_${r.toFixed(3)}_${rSeg}_${tSeg}`;
    return cachedGeo(key, () => new THREE.TorusGeometry(R, r, rSeg, tSeg));
  }

  // Turned Ordnance Barrel (aligned along +Z forward!)
  function lathedOrdnanceGeo(style = 'mbt', len = 2.45, cal = 0.16) {
    const latheSegs = IS_MOBILE_3D ? 12 : 24;
    const key = `lathe_${style}_${len.toFixed(2)}_${cal.toFixed(3)}_${latheSegs}`;
    return cachedGeo(key, () => {
      let profile;
      if (style === 'howitzer') {
        profile = [
          [cal * 1.45, 0.0], [cal * 1.45, len * 0.24], [cal * 1.18, len * 0.28],
          [cal * 1.15, len * 0.52], [cal * 1.52, len * 0.56], [cal * 1.52, len * 0.72],
          [cal * 1.10, len * 0.75], [cal * 1.08, len * 0.86], [cal * 1.68, len * 0.88],
          [cal * 1.68, len * 1.00], [cal * 0.72, len * 1.00], [cal * 0.72, len * 0.90]
        ];
      } else if (style === 'thruster') {
        profile = [
          [cal * 0.85, 0.0], [cal * 1.18, len * 0.35], [cal * 0.92, len * 0.62],
          [cal * 1.28, len * 1.00], [cal * 0.86, len * 1.00], [cal * 0.72, len * 0.55]
        ];
      } else {
        // Rifled MBT / Rail Barrel with Bore Evacuator & Muzzle Brake
        profile = [
          [cal * 1.32, 0.0], [cal * 1.28, len * 0.26], [cal * 1.04, len * 0.30],
          [cal * 1.02, len * 0.48], [cal * 1.36, len * 0.51], [cal * 1.36, len * 0.66],
          [cal * 0.96, len * 0.69], [cal * 0.94, len * 0.88], [cal * 1.38, len * 0.90],
          [cal * 1.38, len * 1.00], [cal * 0.62, len * 1.00], [cal * 0.62, len * 0.90]
        ];
      }
      const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.005, r), y));
      const geo = new THREE.LatheGeometry(pts, latheSegs);
      geo.rotateX(Math.PI / 2); // Orient along +Z forward
      geo.computeVertexNormals();
      return geo;
    });
  }

  // Tapered 3D Spline Limb / Horn / Stinger / Hose Geometry
  function taperedSplineGeo(sig, pts3, rStart = 0.14, rEnd = 0.03, tubSegs = 18, radSegs = 10) {
    const tSeg = IS_MOBILE_3D ? Math.max(8, Math.round(tubSegs * 0.55)) : tubSegs;
    const rSeg = IS_MOBILE_3D ? Math.max(5, Math.round(radSegs * 0.6)) : radSegs;
    const key = `spline_${sig}_${rStart.toFixed(3)}_${rEnd.toFixed(3)}_${tSeg}_${rSeg}`;
    return cachedGeo(key, () => {
      const curve = new THREE.CatmullRomCurve3(pts3.map(p => new THREE.Vector3(p[0], p[1], p[2])));
      const geo = new THREE.TubeGeometry(curve, tSeg, 1.0, rSeg, false);
      const pos = geo.attributes.position;
      const center = new THREE.Vector3();
      const vtx = new THREE.Vector3();
      const ringSize = rSeg + 1;
      for (let i = 0; i <= tSeg; i++) {
        const u = i / tSeg;
        const r = rStart * (1 - u) + rEnd * u;
        curve.getPointAt(u, center);
        for (let j = 0; j < ringSize; j++) {
          const idx = i * ringSize + j;
          if (idx >= pos.count) continue;
          vtx.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(r).add(center);
          pos.setXYZ(idx, vtx.x, vtx.y, vtx.z);
        }
      }
      geo.computeVertexNormals();
      return geo;
    });
  }

  function addPart(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    if (sx !== 1 || sy !== 1 || sz !== 1) m.scale.set(sx, sy, sz);
    parent.add(m);
    return m;
  }

  // ---------------------------------------------------------------------------
  // 4. Unity-Style Static Sub-Mesh BufferGeometry Baker (Zero-Stutter Secret!)
  //    Merges static same-material meshes inside each rigid pivot into 1 VBO!
  // ---------------------------------------------------------------------------
  function mergeIndexedGeometries(geos) {
    if (geos.length === 1) return geos[0];
    let totalVerts = 0;
    let totalIndices = 0;
    const prepared = [];
    for (const src of geos) {
      const pos = src.attributes.position;
      const norm = src.attributes.normal;
      if (!pos || !norm) continue;
      totalVerts += pos.count;
      if (src.index) totalIndices += src.index.count;
      else totalIndices += pos.count;
      prepared.push(src);
    }
    if (!prepared.length) return null;

    const posArr = new Float32Array(totalVerts * 3);
    const normArr = new Float32Array(totalVerts * 3);
    const uvArr = new Float32Array(totalVerts * 2);
    const idxArr = totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

    let vOff = 0;
    let iOff = 0;
    for (const g of prepared) {
      const p = g.attributes.position;
      const n = g.attributes.normal;
      const uv = g.attributes.uv;
      posArr.set(p.array.subarray(0, p.count * 3), vOff * 3);
      normArr.set(n.array.subarray(0, n.count * 3), vOff * 3);
      if (uv && uv.itemSize === 2) {
        uvArr.set(uv.array.subarray(0, p.count * 2), vOff * 2);
      }
      if (g.index) {
        const ix = g.index.array;
        const ic = g.index.count;
        for (let k = 0; k < ic; k++) idxArr[iOff + k] = ix[k] + vOff;
        iOff += ic;
      } else {
        for (let k = 0; k < p.count; k++) idxArr[iOff + k] = vOff + k;
        iOff += p.count;
      }
      vOff += p.count;
    }

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    merged.setIndex(new THREE.BufferAttribute(idxArr, 1));
    return merged;
  }

  function bakeRigidContainer(container, protectedSet) {
    container.updateMatrixWorld(true);
    const invParent = new THREE.Matrix4().copy(container.matrixWorld).invert();
    const buckets = new Map();
    const toRemove = [];

    function collect(node) {
      for (const ch of node.children) {
        if (protectedSet.has(ch)) continue;
        if (ch.isMesh && ch.geometry && ch.material && !Array.isArray(ch.material)) {
          const relMat = new THREE.Matrix4().multiplyMatrices(invParent, ch.matrixWorld);
          const cloned = ch.geometry.clone();
          cloned.applyMatrix4(relMat);
          let list = buckets.get(ch.material);
          if (!list) { list = []; buckets.set(ch.material, list); }
          list.push(cloned);
          toRemove.push(ch);
        } else if (ch.isGroup || ch.type === 'Group' || ch.type === 'Object3D') {
          collect(ch);
        }
      }
    }
    collect(container);

    if (toRemove.length <= buckets.size) return; // Already minimal
    for (const ch of toRemove) {
      if (ch.parent) ch.parent.remove(ch);
    }
    // Remove now-empty helper sub-groups
    for (let i = container.children.length - 1; i >= 0; i--) {
      const c = container.children[i];
      if (!protectedSet.has(c) && !c.isMesh && c.children.length === 0) container.remove(c);
    }
    for (const [mat, geos] of buckets.entries()) {
      const mergedGeo = mergeIndexedGeometries(geos);
      if (mergedGeo) {
        const bakedMesh = new THREE.Mesh(mergedGeo, mat);
        bakedMesh.name = container.name ? `${container.name}_Baked` : 'BakedSubMesh';
        const isOpaque = !(mat && mat.transparent);
        bakedMesh.castShadow = isOpaque;
        bakedMesh.receiveShadow = isOpaque;
        container.add(bakedMesh);
      }
    }
  }

  function bakeModelHierarchy(root) {
    const ud = root.userData || {};
    const protectedSet = new Set();
    const addProt = (o) => { if (o) protectedSet.add(o); };
    addProt(ud.turret);
    addProt(ud.weaponSocket);
    addProt(ud.auraGroup);
    addProt(ud.shadow);
    addProt(ud.spinCore);
    addProt(ud.ring1);
    addProt(ud.ring2);
    addProt(ud.pylonOrbit);
    addProt(ud.body);
    if (Array.isArray(ud.flames)) ud.flames.forEach(addProt);
    if (Array.isArray(ud.spinners)) ud.spinners.forEach(addProt);
    if (Array.isArray(ud.rotors)) ud.rotors.forEach(addProt);

    bakeRigidContainer(root, protectedSet);
    if (ud.turret) bakeRigidContainer(ud.turret, protectedSet);
    if (ud.body && ud.body.isGroup) bakeRigidContainer(ud.body, protectedSet);
    if (ud.ring1 && ud.ring1.isGroup) bakeRigidContainer(ud.ring1, protectedSet);
    if (ud.ring2 && ud.ring2.isGroup) bakeRigidContainer(ud.ring2, protectedSet);
    if (ud.pylonOrbit && ud.pylonOrbit.isGroup) bakeRigidContainer(ud.pylonOrbit, protectedSet);
    return root;
  }

  // Fast Prototype Cache + Deep Cloner (preserves userData animation references!)
  const PROTO_CACHE = new Map();

  function cloneBakedModel(protoKey, buildFn) {
    let proto = PROTO_CACHE.get(protoKey);
    if (!proto) {
      proto = bakeModelHierarchy(buildFn());
      PROTO_CACHE.set(protoKey, proto);
    }
    // Map original node -> cloned node so userData animation refs stay 100% live!
    const nodeMap = new Map();
    function cloneTree(src) {
      const dst = src.isMesh ? new THREE.Mesh(src.geometry, src.material) : new THREE.Group();
      dst.name = src.name;
      if (src.isMesh) {
        dst.castShadow = src.castShadow;
        dst.receiveShadow = src.receiveShadow;
      }
      dst.position.copy(src.position);
      dst.rotation.copy(src.rotation);
      dst.scale.copy(src.scale);
      nodeMap.set(src, dst);
      for (const ch of src.children) dst.add(cloneTree(ch));
      return dst;
    }
    const clonedRoot = cloneTree(proto);
    const pud = proto.userData || {};
    const mapRef = (r) => (r ? (nodeMap.get(r) || null) : null);
    clonedRoot.userData = {
      ...pud,
      turret: mapRef(pud.turret),
      weaponSocket: mapRef(pud.weaponSocket),
      auraGroup: mapRef(pud.auraGroup),
      shadow: mapRef(pud.shadow),
      spinCore: mapRef(pud.spinCore),
      ring1: mapRef(pud.ring1),
      ring2: mapRef(pud.ring2),
      pylonOrbit: mapRef(pud.pylonOrbit),
      body: mapRef(pud.body),
      flames: Array.isArray(pud.flames) ? pud.flames.map(mapRef).filter(Boolean) : undefined,
      spinners: Array.isArray(pud.spinners) ? pud.spinners.map(mapRef).filter(Boolean) : undefined,
      rotors: Array.isArray(pud.rotors) ? pud.rotors.map(mapRef).filter(Boolean) : undefined
    };
    return clonedRoot;
  }

  // ---------------------------------------------------------------------------
  // 5. Shared High-Detail Mechanical Sub-Assemblies (Tracks, Hover Pods, Turrets)
  // ---------------------------------------------------------------------------
  function buildTrackAssembly(parent, sx, length, width, height, P, opts = {}) {
    const pod = new THREE.Group();
    pod.position.set(sx, 0, 0);
    parent.add(pod);
    const side = sx >= 0 ? 1 : -1;
    const hl = length * 0.5;

    // Track belt core & upper/lower runs
    addPart(pod, chamferBox(width * 0.86, height * 0.72, length * 0.86, 0.04), P.rubber, 0, height * 0.42, 0);
    // Upper & Lower Bolted Steel Grouser Shoes + Front/Rear Mudflaps
    for (let i = 0; i < 9; i++) {
      const zz = -hl * 0.76 + (i / 8) * (length * 0.76);
      addPart(pod, chamferBox(width * 0.96, 0.055, 0.19, 0.012), P.gunmetal, 0, height * 0.80, zz);
      addPart(pod, chamferBox(width * 0.96, 0.045, 0.18, 0.010), P.gunmetal, 0, 0.04, zz);
    }
    for (const mz of [hl * 0.98, -hl * 0.98]) {
      addPart(pod, chamferBox(width * 1.04, 0.26, 0.06, 0.012), P.sub, 0, height * 0.62, mz, mz > 0 ? -0.34 : 0.34, 0, 0);
    }
    // Front Toothed Drive Sprocket & Rear Tension Idler + 3 Upper Return Rollers
    for (const [zz, isSprocket] of [[hl * 0.82, true], [-hl * 0.82, false]]) {
      addPart(pod, cylGeo(0.25, 0.25, width * 0.88, 20), P.gunmetal, 0, height * 0.52, zz, 0, 0, Math.PI / 2);
      addPart(pod, cylGeo(0.13, 0.13, width * 0.98, 14), P.crown, 0, height * 0.52, zz, 0, 0, Math.PI / 2);
      if (isSprocket) {
        for (let t = 0; t < 10; t++) {
          const a = (t * Math.PI) / 5;
          addPart(pod, chamferBox(width * 0.82, 0.065, 0.055, 0.01), P.chrome, 0, height * 0.52 + Math.sin(a) * 0.26, zz + Math.cos(a) * 0.26, -a, 0, 0);
        }
      }
    }
    for (const rz of [-hl * 0.44, 0, hl * 0.44]) {
      addPart(pod, cylGeo(0.08, 0.08, width * 0.86, 12), P.chrome, 0, height * 0.68, rz, 0, 0, Math.PI / 2);
    }
    // 5 Dual Road Wheels + Torsion Arms + Hydraulic Coil-Over Shock Struts
    for (let w = 0; w < 5; w++) {
      const wz = -hl * 0.62 + (w / 4) * (length * 0.62);
      addPart(pod, cylGeo(0.23, 0.23, width * 0.90, 18), P.rubber, 0, 0.24, wz, 0, 0, Math.PI / 2);
      addPart(pod, cylGeo(0.14, 0.14, width * 0.95, 14), P.trim, 0, 0.24, wz, 0, 0, Math.PI / 2);
      addPart(pod, cylGeo(0.06, 0.06, width * 1.00, 10), P.crown, 0, 0.24, wz, 0, 0, Math.PI / 2);
      addPart(pod, chamferBox(0.09, 0.09, 0.30, 0.015), P.gunmetal, -side * width * 0.42, 0.30, wz - 0.08, 0.38, 0, 0);
      if (w === 0 || w === 4) {
        addPart(pod, cylGeo(0.045, 0.045, 0.36, 10), P.chrome, side * width * 0.36, 0.48, wz, -0.26, 0, 0);
      }
    }
    // Sloped Armored Fender Skirt + 5 Sloped ERA Reactive Armor Bricks with Mounting Bolts
    addPart(pod, slopedArmorGeo(width * 1.08, 0.28, length * 1.02, 0.38, 0.28, 0.035), P.body, 0, height * 0.92, 0);
    addPart(pod, chamferBox(width * 1.10, 0.07, length * 0.84, 0.015), P.crown, 0, height * 1.08, 0);
    if (opts.era !== false) {
      for (let e = 0; e < 5; e++) {
        const ez = -hl * 0.60 + (e / 4) * (length * 0.60);
        addPart(pod, chamferBox(0.12, 0.25, 0.40, 0.02), P.sub, side * width * 0.54, height * 0.74, ez, 0, 0, side * -0.22);
        addPart(pod, chamferBox(0.04, 0.06, 0.32, 0.008), P.crown, side * width * 0.60, height * 0.82, ez, 0, 0, side * -0.22);
      }
    }
    return pod;
  }

  function buildHoverAssembly(parent, sx, length, P, isLegend = false) {
    const pod = new THREE.Group();
    pod.position.set(sx, 0, 0);
    parent.add(pod);
    const side = sx >= 0 ? 1 : -1;
    addPart(pod, slopedArmorGeo(0.62, 0.38, length * 0.94, 0.68, 0.42, 0.04), P.sub, 0, 0.44, 0.05, 0, 0, side * -0.14);
    addPart(pod, chamferBox(0.50, 0.14, length * 0.82, 0.025), P.body, -side * 0.03, 0.66, 0.02);
    addPart(pod, chamferBox(0.56, 0.08, length * 0.78, 0.015), P.glow, 0, 0.23, 0.04);
    for (let v = -2; v <= 2; v++) {
      addPart(pod, chamferBox(0.46, 0.04, 0.16, 0.01), P.gunmetal, 0, 0.19, v * (length * 0.16), 0.25, 0, 0);
    }
    if (isLegend) {
      addPart(pod, chamferBox(0.14, 0.13, length * 0.86, 0.02), P.crown, side * 0.27, 0.52, 0.04);
    }
    return pod;
  }

  // ---------------------------------------------------------------------------
  // 5.5 Street-Tactical Graffiti, Nose-Art Murals & Asymmetric Two-Tone Liveries
  // ---------------------------------------------------------------------------
  const GRAFFITI_SPECS = {
    vanguard:        { tag: 'REBEL 01',   sub: 'STEEL GEAR',   c1: '#a3e635', c2: '#facc15', c3: '#ffffff', motif: 'star_tiger',   stripe: 0xd99b26, stripe2: 0x84cc16 },
    rhino_bastion:   { tag: 'CRUSH!',     sub: '99T SIEGE',    c1: '#fb923c', c2: '#fde047', c3: '#ffffff', motif: 'hazard_bull',  stripe: 0xf59e0b, stripe2: 0xdc2626 },
    shark:           { tag: 'JAWS // 07', sub: 'APEX BITE',    c1: '#22d3ee', c2: '#f43f5e', c3: '#ffffff', motif: 'shark_jaws',   stripe: 0xe11d48, stripe2: 0x38bdf8 },
    wolfhound:       { tag: 'FENRIR',     sub: 'ICE PACK',     c1: '#0284c7', c2: '#e11d48', c3: '#38bdf8', motif: 'wolf_claws',   stripe: 0x0284c7, stripe2: 0xf43f5e },
    scorpion_king:   { tag: 'VENOM!',     sub: 'BIO-HAZARD',   c1: '#a3e635', c2: '#fde047', c3: '#ffffff', motif: 'bio_drip',     stripe: 0x84cc16, stripe2: 0x16a34a },
    goliath_carrier: { tag: 'SKY-09',     sub: 'FLIGHT DECK',  c1: '#facc15', c2: '#38bdf8', c3: '#ffffff', motif: 'runway_wings', stripe: 0xfacc15, stripe2: 0x0ea5e9 },
    salamander:      { tag: 'INFERNO',    sub: 'HELLFIRE',     c1: '#fde047', c2: '#fb923c', c3: '#ffffff', motif: 'hotrod_flames',stripe: 0xfacc15, stripe2: 0xf97316 },
    stealth_phantom: { tag: 'GHOST 404',  sub: 'PHASE ZERO',   c1: '#22d3ee', c2: '#c084fc', c3: '#f43f5e', motif: 'cyber_glitch', stripe: 0xa855f7, stripe2: 0x22d3ee },
    aegis_paladin:   { tag: 'SANCTUS',    sub: 'AEGIS VII',    c1: '#1d4ed8', c2: '#f59e0b', c3: '#dc2626', motif: 'wing_cross',   stripe: 0x1e40af, stripe2: 0xd97706 },
    nemesis_prime:   { tag: 'REAPER X',   sub: 'DARK MATTER',  c1: '#f43f5e', c2: '#fde047', c3: '#ffffff', motif: 'reaper_skull', stripe: 0xe11d48, stripe2: 0xfbbf24 },
    astral_dragon:   { tag: 'DRAGON 龍',  sub: 'AZURE WYRM',   c1: '#fde047', c2: '#2dd4bf', c3: '#f43f5e', motif: 'dragon_cloud', stripe: 0xfbbf24, stripe2: 0x22d3ee },
    chronos_titan:   { tag: 'XII // ARC', sub: 'CHRONOS',      c1: '#67e8f9', c2: '#fbbf24', c3: '#f472b6', motif: 'clock_gear',   stripe: 0x38bdf8, stripe2: 0xf59e0b },
    omega_seraphim:  { tag: 'OMEGA Ω',    sub: 'SERAPHIM',     c1: '#fbbf24', c2: '#e11d48', c3: '#38bdf8', motif: 'seraph_eye',   stripe: 0xe11d48, stripe2: 0xf59e0b }
  };

  const _GRAFFITI_MAT_CACHE = new Map();

  function _drawGraffitiMotif(ctx, motif, x, y, scale, G) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    if (motif === 'shark_jaws') {
      // Classic Flying-Tiger / Street Shark Jaws + Fierce Predator Eye
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-68, 4); ctx.quadraticCurveTo(0, -34, 72, -6); ctx.quadraticCurveTo(10, 34, -68, 4);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      for (let t = -52; t <= 52; t += 17) {
        ctx.beginPath(); ctx.moveTo(t, -10); ctx.lineTo(t + 8, 8); ctx.lineTo(t + 15, -9); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(t + 3, 15); ctx.lineTo(t + 9, 1); ctx.lineTo(t + 15, 14); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(38, -22, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#090d16';
      ctx.fillRect(37, -28, 3, 12);
    } else if (motif === 'wolf_claws') {
      // 3 Jagged Neon-Cyan & Crimson Street Claw Slashes
      for (let k = -1; k <= 1; k++) {
        ctx.fillStyle = k === 0 ? G.c2 : G.c1;
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-48 + k * 22, -34);
        ctx.lineTo(-10 + k * 22, 2);
        ctx.lineTo(42 + k * 22, 34);
        ctx.lineTo(24 + k * 22, 36);
        ctx.lineTo(-22 + k * 22, 4);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
    } else if (motif === 'reaper_skull') {
      // Stylized Street-Art Crimson-Bone Reaper Skull + Lightning Slash
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, -6, 24, Math.PI * 0.85, Math.PI * 0.15, false);
      ctx.lineTo(14, 22); ctx.lineTo(-14, 22); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = G.c1;
      ctx.beginPath(); ctx.polygon ? null : null;
      ctx.beginPath(); ctx.arc(-9, -6, 6.5, 0, Math.PI * 2); ctx.arc(9, -6, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = G.c2; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-48, -26); ctx.lineTo(-12, -2); ctx.lineTo(-24, 6); ctx.lineTo(48, 28); ctx.stroke();
    } else if (motif === 'hotrod_flames') {
      for (const [col, sc] of [[ '#dc2626', 1.0 ], [ '#f97316', 0.78 ], [ '#fde047', 0.52 ]]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-65 * sc, 20);
        ctx.quadraticCurveTo(-20 * sc, -36 * sc, 28 * sc, -14 * sc);
        ctx.lineTo(8 * sc, -2 * sc);
        ctx.quadraticCurveTo(45 * sc, -8 * sc, 70 * sc, 12 * sc);
        ctx.quadraticCurveTo(10 * sc, 30 * sc, -65 * sc, 20);
        ctx.fill();
      }
    } else if (motif === 'bio_drip') {
      ctx.strokeStyle = G.c1; ctx.lineWidth = 7;
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI * 2) / 3 - Math.PI / 2;
        ctx.beginPath(); ctx.arc(Math.cos(a) * 14, Math.sin(a) * 14, 15, a - 1.1, a + 1.1); ctx.stroke();
      }
      ctx.fillStyle = G.c2; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    } else if (motif === 'cyber_glitch') {
      ctx.fillStyle = G.c2; ctx.fillRect(-48, -18, 66, 10);
      ctx.fillStyle = G.c1; ctx.fillRect(-30, -4, 78, 9);
      ctx.fillStyle = G.c3; ctx.fillRect(-42, 10, 54, 8);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-20, -30); ctx.lineTo(8, -4); ctx.lineTo(-8, 2); ctx.lineTo(24, 30); ctx.stroke();
    } else if (motif === 'dragon_cloud') {
      ctx.strokeStyle = G.c1; ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-55, 12); ctx.bezierCurveTo(-25, -32, 25, 34, 55, -14);
      ctx.stroke();
      ctx.strokeStyle = G.c2; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(-18, -4, 14, 0, Math.PI * 1.5); ctx.stroke();
      ctx.beginPath(); ctx.arc(20, 6, 12, Math.PI * 0.4, Math.PI * 1.9); ctx.stroke();
    } else if (motif === 'clock_gear') {
      ctx.strokeStyle = G.c2; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = G.c1; ctx.lineWidth = 3.5;
      for (let t = 0; t < 8; t++) {
        const a = (t * Math.PI) / 4;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18); ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -15); ctx.moveTo(0, 0); ctx.lineTo(13, 6); ctx.stroke();
    } else if (motif === 'wing_cross' || motif === 'seraph_eye') {
      ctx.fillStyle = G.c2;
      ctx.strokeStyle = '#090d16'; ctx.lineWidth = 3;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * 10, 0); ctx.lineTo(s * 54, -22); ctx.lineTo(s * 42, 4); ctx.lineTo(s * 50, 16); ctx.lineTo(s * 10, 10);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = G.c1;
      ctx.fillRect(-6, -24, 12, 48); ctx.fillRect(-20, -8, 40, 12);
    } else {
      // Star / Hazard Rebel Crest + Diagonal Chevrons
      ctx.fillStyle = G.c2;
      for (let h = -2; h <= 1; h++) {
        ctx.beginPath();
        ctx.moveTo(h * 22, 24); ctx.lineTo(h * 22 + 12, 24); ctx.lineTo(h * 22 + 26, -24); ctx.lineTo(h * 22 + 14, -24);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#090d16'; ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let p = 0; p < 10; p++) {
        const r = p % 2 === 0 ? 24 : 10;
        const a = (p * Math.PI) / 5 - Math.PI / 2;
        if (p === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function getChassisGraffitiMat(chassisId = 'vanguard', placement = 'side') {
    const key = `${chassisId}_${placement}`;
    if (_GRAFFITI_MAT_CACHE.has(key)) return _GRAFFITI_MAT_CACHE.get(key);
    const G = GRAFFITI_SPECS[chassisId] || GRAFFITI_SPECS.vanguard;
    const isSide = placement === 'side';
    const w = isSide ? 512 : 384;
    const h = isSide ? 192 : 256;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    // 1. Aerosol Spray-Paint Mist Backdrop & Splatter Dots + Gravity Paint Drips
    const cx = isSide ? w * 0.54 : w * 0.5;
    const cy = h * 0.50;
    const rg = ctx.createRadialGradient(cx, cy, 10, cx, cy, isSide ? 185 : 145);
    rg.addColorStop(0, G.c1 + '66');
    rg.addColorStop(0.55, G.c2 + '38');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);

    // Deterministic aerosol splatter & paint drips
    let seed = 0;
    for (let i = 0; i < chassisId.length; i++) seed = (seed * 31 + chassisId.charCodeAt(i)) >>> 0;
    const rnd = () => { seed = (Math.imul(seed ^ 0x9e3779b9, 1664525) + 1013904223) >>> 0; return (seed % 1000) / 1000; };
    for (let s = 0; s < 38; s++) {
      const sx = 28 + rnd() * (w - 56);
      const sy = 20 + rnd() * (h - 40);
      const sr = 2.2 + rnd() * 6.5;
      ctx.fillStyle = s % 3 === 0 ? G.c1 : (s % 3 === 1 ? G.c2 : G.c3);
      ctx.globalAlpha = 0.55 + rnd() * 0.4;
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
    }
    // Paint drips running downward from tag!
    ctx.globalAlpha = 0.88;
    for (let d = 0; d < 8; d++) {
      const dx = (isSide ? 130 : 75) + d * (isSide ? 40 : 32) + rnd() * 14;
      const dy = cy + 12 + rnd() * 12;
      const dLen = 18 + rnd() * 38;
      ctx.fillStyle = d % 2 === 0 ? G.c1 : G.c2;
      ctx.fillRect(dx - 2.2, dy, 4.4, dLen);
      ctx.beginPath(); ctx.arc(dx, dy + dLen, 3.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1.0;

    // 2. Diagonal Hazard Stencil Corner Bars & Kill-Tally Chalk Marks (||||/)
    ctx.save();
    ctx.fillStyle = G.c2;
    for (let b = 0; b < 4; b++) {
      ctx.beginPath();
      ctx.moveTo(16 + b * 22, h - 14);
      ctx.lineTo(27 + b * 22, h - 14);
      ctx.lineTo(41 + b * 22, h - 42);
      ctx.lineTo(30 + b * 22, h - 42);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = G.c3;
    ctx.lineWidth = 3.2;
    const tx0 = w - (isSide ? 88 : 78), ty0 = 22;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath(); ctx.moveTo(tx0 + k * 11, ty0); ctx.lineTo(tx0 + k * 11 - 3, ty0 + 24); ctx.stroke();
    }
    ctx.strokeStyle = G.c1; ctx.lineWidth = 3.8;
    ctx.beginPath(); ctx.moveTo(tx0 - 6, ty0 + 21); ctx.lineTo(tx0 + 40, ty0 + 3); ctx.stroke();
    ctx.restore();

    // 3. Bespoke Vector Nose-Art / Mascot Illustration
    _drawGraffitiMotif(ctx, G.motif, isSide ? 105 : w * 0.5, isSide ? cy + 2 : h * 0.36, isSide ? 1.12 : 1.25, G);

    // 4. Outlined Wildstyle Street-Graffiti Typography + Tactical Stencil Sub-Tag
    ctx.save();
    ctx.translate(isSide ? 305 : w * 0.5, isSide ? cy + 6 : h * 0.75);
    ctx.rotate(-0.075);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 italic ${isSide ? 50 : 44}px Impact, "Arial Black", sans-serif`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 11;
    ctx.strokeStyle = '#070a12';
    ctx.strokeText(G.tag, 0, 0);
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = G.c3;
    ctx.strokeText(G.tag, -2, -2);
    const tg = ctx.createLinearGradient(0, -24, 0, 24);
    tg.addColorStop(0, G.c2);
    tg.addColorStop(0.55, G.c1);
    tg.addColorStop(1, G.c3);
    ctx.fillStyle = tg;
    ctx.fillText(G.tag, 0, 0);

    ctx.font = '800 16px "Arial Black", sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#070a12';
    ctx.strokeText(`[ ${G.sub} ]`, 0, 34);
    ctx.fillStyle = G.c3;
    ctx.fillText(`[ ${G.sub} ]`, 0, 34);
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    const matParams = {
      map: tex,
      transparent: true,
      alphaTest: 0.04,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3
    };
    if (!IS_MOBILE_3D) {
      matParams.roughness = 0.32;
      matParams.metalness = 0.18;
    }
    const mat = new MatClass(matParams);
    _GRAFFITI_MAT_CACHE.set(key, mat);
    return mat;
  }

  function attachChassisGraffitiAndLivery(root, turret, chassisId, hullW, hullL, turW, turL, podX, isHover, P) {
    const G = GRAFFITI_SPECS[chassisId] || GRAFFITI_SPECS.vanguard;
    const stripeMat1 = getPbrMat(G.stripe, { metal: 0.42, rough: 0.28, coat: 0.68, bump: 'armor' });
    const stripeMat2 = getPbrMat(G.stripe2, { metal: 0.38, rough: 0.26, coat: 0.72, bump: 'armor' });
    const sideDecalMat = getChassisGraffitiMat(chassisId, 'side');
    const hoodDecalMat = getChassisGraffitiMat(chassisId, 'hood');

    // 1. Asymmetric Two-Tone Racing & Tactical Camo Color-Block Stripes (breaks up monotone paint!)
    addPart(root, chamferBox(0.32, 0.045, hullL * 0.70, 0.01), stripeMat1, hullW * 0.24, 1.155, -0.04);
    addPart(root, chamferBox(0.14, 0.048, hullL * 0.66, 0.008), stripeMat2, hullW * 0.24 - 0.23, 1.158, -0.04);
    addPart(turret, chamferBox(0.24, 0.045, turL * 0.68, 0.008), stripeMat1, turW * 0.20, 0.685, -0.06);
    addPart(turret, chamferBox(0.11, 0.048, turL * 0.64, 0.006), stripeMat2, turW * 0.20 - 0.17, 0.688, -0.06);

    // 2. Front Glacis Hood Graffiti Nose-Art Mural (clearly visible from 3/4 forward camera & Hangar!)
    if (chassisId === 'nemesis_prime') {
      for (const sx of [-0.82, 0.82]) {
        addPart(root, new THREE.PlaneGeometry(0.66, 1.12), hoodDecalMat, sx, 0.85, 1.92, -Math.PI / 2 + 0.12, 0, sx > 0 ? -0.14 : 0.14);
      }
    } else {
      addPart(root, new THREE.PlaneGeometry(hullW * 0.76, 1.08), hoodDecalMat, 0, 0.96, hullL * 0.33, -Math.PI / 2 + 0.42, 0, 0);
    }

    // 3. Left & Right Full-Length Side-Skirt / Outrigger Street-Graffiti Murals
    const flankX = chassisId === 'nemesis_prime' ? 1.93 : (isHover ? podX + 0.34 : podX + 0.40);
    const flankY = isHover ? 0.56 : 0.66;
    const flankW = Math.min(3.15, hullL * 0.68);
    addPart(root, new THREE.PlaneGeometry(flankW, 0.58), sideDecalMat,  flankX, flankY, 0.08, 0,  Math.PI / 2, 0);
    addPart(root, new THREE.PlaneGeometry(flankW, 0.58), sideDecalMat, -flankX, flankY, 0.08, 0, -Math.PI / 2, 0);

    // 4. Turret Roof & Left/Right Cheek Graffiti Stencils
    addPart(turret, new THREE.PlaneGeometry(turW * 0.68, turL * 0.54), hoodDecalMat, 0.08, 0.695, -0.08, -Math.PI / 2, 0, 0);
    const cheekX = turW * 0.515;
    addPart(turret, new THREE.PlaneGeometry(turL * 0.62, 0.38), sideDecalMat,  cheekX, 0.34, -0.04, 0,  Math.PI / 2, -0.12);
    addPart(turret, new THREE.PlaneGeometry(turL * 0.62, 0.38), sideDecalMat, -cheekX, 0.34, -0.04, 0, -Math.PI / 2,  0.12);
  }

  // ---------------------------------------------------------------------------
  // 6. All 13 High-Poly Player Chassis + Exo-Suit Pilot + Barrels
  // ---------------------------------------------------------------------------
  function buildPlayerChassisUncached(chassisId = 'vanguard', mode = 'cannon', masterFlags = 0, evoTier = 0) {
    const isAwakened = evoTier >= 1 || masterFlags !== 0;
    const isLegend = chassisId === 'astral_dragon' || chassisId === 'chronos_titan' || chassisId === 'omega_seraphim';
    const P = getChassisPbrPalette(chassisId, isAwakened);
    const root = new THREE.Group();
    root.name = `Chassis_${chassisId}_Root`;

    const flames = [];
    const spinners = [];
    const rotors = [];
    let ring1 = null;
    let ring2 = null;
    let pylonOrbit = null;

    const shadow = addPart(root, new THREE.CircleGeometry(isLegend ? 3.25 : 2.72, 28), COMMON_MATS.shadowDisc(), 0, 0.03, 0, -Math.PI / 2);

    let auraGroup = null;
    if (isAwakened || isLegend) {
      auraGroup = new THREE.Group();
      auraGroup.position.y = 0.05;
      root.add(auraGroup);
      const rMat = getPbrMat(isLegend ? 0xfbbf24 : 0x38bdf8, { metal: 0.2, rough: 0.2, coat: 0, bump: 'none', emHex: isLegend ? 0xf59e0b : 0x0ea5e9, emInt: 2.2, opacity: 0.62 });
      const ar = addPart(auraGroup, new THREE.RingGeometry(isLegend ? 2.58 : 2.22, isLegend ? 2.78 : 2.40, 36), rMat, 0, 0.02, 0, -Math.PI / 2);
      spinners.push(ar);
    }

    const isHover = chassisId === 'stealth_phantom' || chassisId === 'nemesis_prime' || isLegend;
    const isWide = chassisId === 'goliath_carrier' || chassisId === 'rhino_bastion' || chassisId === 'chronos_titan';
    const isSleek = chassisId === 'wolfhound' || chassisId === 'stealth_phantom' || chassisId === 'astral_dragon' || chassisId === 'shark';
    const podX = isWide ? 1.48 : (isSleek ? 1.18 : 1.28);
    const hullW = isWide ? 2.36 : (isSleek ? 1.88 : 2.08);
    const hullL = chassisId === 'astral_dragon' ? 4.65 : (chassisId === 'goliath_carrier' ? 4.58 : (isSleek ? 4.22 : 4.06));

    for (const sx of [-podX, podX]) {
      if (isHover) buildHoverAssembly(root, sx, hullL, P, isLegend);
      else buildTrackAssembly(root, sx, hullL * 0.96, 0.68, 0.66, P);
    }

    // Compound Beveled Main Hull + Appliqué Glacis Plate + Driver Periscope Hatch + Radiator Louvers
    addPart(root, slopedArmorGeo(hullW, 0.72, hullL, 0.65, 0.36, 0.055), P.body, 0, 0.60, 0.05);
    addPart(root, slopedArmorGeo(hullW * 0.82, 0.24, hullL * 0.74, 0.45, 0.30, 0.035), P.sub, 0, 1.02, -0.08);
    addPart(root, chamferBox(hullW * 0.72, 0.08, 0.78, 0.02), P.trim, 0, 0.84, hullL * 0.34, 0.42, 0, 0);
    addPart(root, chamferBox(0.46, 0.09, 0.34, 0.015), P.gunmetal, 0, 1.06, hullL * 0.26);
    addPart(root, chamferBox(0.34, 0.05, 0.08, 0.008), COMMON_MATS.glassVisor(), 0, 1.10, hullL * 0.41);
    for (let lv = 0; lv < 6; lv++) {
      addPart(root, chamferBox(hullW * 0.58, 0.05, 0.11, 0.01), P.gunmetal, 0, 1.15, -hullL * 0.16 - lv * 0.17);
    }
    // Braided Steel Recovery Tow-Cable Draped Across Front Glacis + Clevis Shackles + Armored LED Headlights
    addPart(root, taperedSplineGeo(`glacis_cable_${hullW.toFixed(2)}`, [[-0.64, 0.56, hullL * 0.47], [-0.28, 0.46, hullL * 0.51], [0.28, 0.46, hullL * 0.51], [0.64, 0.56, hullL * 0.47]], 0.034, 0.034, 14, 8), P.chrome);
    const tailRedMat = getPbrMat(0xef4444, { metal: 0.2, rough: 0.15, coat: 0.5, bump: 'none', emHex: 0xdc2626, emInt: 2.2 });
    for (const sx of [-0.58, 0.58]) {
      addPart(root, torusGeo(0.10, 0.028, 8, 16), P.gunmetal, sx * 1.10, 0.46, hullL * 0.49, 0, Math.PI / 2, 0);
      // Armored Headlight Housing + Lens + Brush Guard
      addPart(root, cylGeo(0.11, 0.12, 0.18, 14), P.gunmetal, sx * 1.38, 0.84, hullL * 0.43, Math.PI / 2, 0, 0);
      addPart(root, sphereGeo(0.095, 12, 10), P.glow, sx * 1.38, 0.84, hullL * 0.50);
      addPart(root, chamferBox(0.28, 0.03, 0.12, 0.008), P.crown, sx * 1.38, 0.96, hullL * 0.45);
      // Rear Perforated Exhaust Muffler + Red Tactical Tail-Light
      addPart(root, cylGeo(0.11, 0.11, 0.62, 14), P.darkSteel, sx * 1.32, 0.96, -hullL * 0.43, 0, 0, Math.PI / 2);
      addPart(root, chamferBox(0.16, 0.07, 0.06, 0.01), tailRedMat, sx * 1.44, 0.78, -hullL * 0.48);
    }

    // Rear Turned Lathed Afterburners
    const thrusterXs = (isLegend || isSleek || isAwakened) ? [-0.74, -0.28, 0.28, 0.74] : [-0.58, 0.58];
    const backZ = -hullL * 0.49;
    for (const tx of thrusterXs) {
      addPart(root, lathedOrdnanceGeo('thruster', 0.46, 0.19), P.gunmetal, tx, 0.58, backZ, 0, Math.PI, 0);
      const fl = addPart(root, cylGeo(0.01, 0.15, isAwakened || isLegend ? 1.18 : 0.78, 12), P.glow, tx, 0.58, backZ - (isAwakened || isLegend ? 0.82 : 0.62), -Math.PI / 2);
      flames.push(fl);
    }

    // Independent Turret_Pivot (Unity Prefab Standard Naming!)
    const turret = new THREE.Group();
    turret.name = 'Turret_Pivot';
    turret.position.set(0, 1.12, chassisId === 'goliath_carrier' ? -0.18 : 0.05);
    root.add(turret);
    const turW = chassisId === 'goliath_carrier' ? 1.36 : (isLegend ? 1.78 : 1.64);
    const turL = isSleek ? 2.26 : 2.14;
    addPart(turret, slopedArmorGeo(turW, 0.56, turL, 0.54, 0.34, 0.045), P.body, 0, 0.26, 0);
    addPart(turret, slopedArmorGeo(turW * 0.74, 0.18, turL * 0.70, 0.35, 0.25, 0.025), P.sub, 0, 0.58, -0.08);
    // Turret Rear Bustle Stowage Rack + APS Trophy Radar Pods
    addPart(turret, chamferBox(turW * 0.78, 0.26, 0.42, 0.025), P.gunmetal, 0, 0.36, -turL * 0.52);
    // Commander Cupola + 6 Optical Periscopes + Pintle Coaxial Heavy MG + FCS Rangefinder + 2x4 Smoke Dischargers
    addPart(turret, cylGeo(0.32, 0.36, 0.16, 18), P.trim, -0.28, 0.68, -0.22);
    addPart(turret, cylGeo(0.24, 0.24, 0.05, 16), P.sub, -0.28, 0.78, -0.22);
    for (let p = 0; p < 6; p++) {
      const pa = (p * Math.PI) / 3;
      addPart(turret, chamferBox(0.08, 0.06, 0.08, 0.01), COMMON_MATS.glassVisor(), -0.28 + Math.cos(pa) * 0.27, 0.75, -0.22 + Math.sin(pa) * 0.27, 0, -pa, 0);
    }
    // Pintle-Mounted Heavy Machine Gun on Cupola Ring
    addPart(turret, chamferBox(0.12, 0.14, 0.30, 0.015), P.gunmetal, -0.34, 0.90, -0.08);
    addPart(turret, cylGeo(0.026, 0.032, 0.66, 10), P.chrome, -0.34, 0.91, 0.36, Math.PI / 2, 0, 0);
    addPart(turret, chamferBox(0.10, 0.12, 0.18, 0.012), P.crown, -0.44, 0.88, -0.10);
    // FCS Optical/Thermal Doghouse + APS Radar Sensors
    addPart(turret, chamferBox(0.40, 0.18, 0.28, 0.025), P.sub, 0.34, 0.68, 0.46);
    addPart(turret, chamferBox(0.30, 0.10, 0.06, 0.01), P.glow, 0.34, 0.68, 0.60);
    for (const sx of [-1, 1]) {
      addPart(turret, cylGeo(0.09, 0.11, 0.22, 12), P.crown, sx * (turW * 0.46), 0.56, -0.32, 0, sx * 0.35, 0);
      for (let sg = 0; sg < 4; sg++) {
        addPart(turret, cylGeo(0.044, 0.044, 0.28, 10), P.gunmetal, sx * (turW * 0.53), 0.30 + sg * 0.065, 0.12 + sg * 0.10, Math.PI * 0.32, sx * 0.24, 0);
      }
    }
    if (isAwakened) {
      // EVO Awakened Reactive Wing-Fins & Glowing Reactor Spine on ANY Chassis
      for (const sx of [-1, 1]) {
        addPart(turret, chamferBox(0.14, 0.56, 1.36, 0.02), P.crown, sx * (turW * 0.62), 0.58, -0.45, -0.28, sx * -0.22, sx * -0.35);
        addPart(turret, chamferBox(0.06, 0.44, 1.18, 0.01), P.secGlow, sx * (turW * 0.66), 0.58, -0.42, -0.28, sx * -0.22, sx * -0.35);
      }
    }

    // Bespoke Archetype Sculptures
    if (chassisId === 'vanguard') {
      // 7-Spike Beveled Ramming Dozer Blade + Hydraulic Struts
      addPart(root, chamferBox(2.74, 0.48, 0.26, 0.03), P.trim, 0, 0.38, 2.22, 0.24, 0, 0);
      for (let sp = -3; sp <= 3; sp++) {
        addPart(root, cylGeo(0.01, 0.10, 0.42, 6), P.chrome, sp * 0.38, 0.22, 2.44, Math.PI * 0.44, 0, 0);
      }
    } else if (chassisId === 'shark') {
      // Predator Shark Head Bow + 14 Curved Ivory Fangs + Gill Plasma Vents + Dorsal Fin
      addPart(root, slopedArmorGeo(1.82, 0.54, 1.46, 0.85, 0.15, 0.04), P.body, 0, 0.58, 2.18);
      addPart(root, slopedArmorGeo(1.48, 0.22, 1.12, 0.65, 0.15, 0.025), P.sub, 0, 0.28, 2.12, -0.14, 0, 0);
      for (let f = -3; f <= 3; f++) {
        addPart(root, cylGeo(0.008, 0.068, 0.28, 7), P.ivory, f * 0.19, 0.42, 2.68 - Math.abs(f) * 0.05, Math.PI * 0.90, 0, 0);
        if (Math.abs(f) <= 2) {
          addPart(root, cylGeo(0.008, 0.055, 0.22, 7), P.ivory, f * 0.20, 0.30, 2.58 - Math.abs(f) * 0.04, 0.18, 0, 0);
        }
      }
      for (const sx of [-1, 1]) {
        addPart(root, chamferBox(0.24, 0.09, 0.34, 0.015), P.glow, sx * 0.72, 0.72, 2.28, 0.12, sx * -0.35, 0);
        for (let g = 0; g < 3; g++) {
          addPart(root, chamferBox(0.06, 0.24, 0.08, 0.01), P.glow, sx * 0.94, 0.60, 1.45 - g * 0.22, 0, 0, 0.25);
        }
      }
      addPart(turret, slopedArmorGeo(0.14, 0.78, 1.22, 0.72, 0.12, 0.02), P.sub, 0, 0.88, -0.45);
    } else if (chassisId === 'rhino_bastion') {
      for (const sx of [-1, 1]) {
        addPart(root, chamferBox(1.66, 0.78, 0.28, 0.03), P.crown, sx * 0.76, 0.48, 2.22, 0.24, sx * -0.20, 0);
        addPart(root, cylGeo(0.08, 0.08, 0.82, 12), P.chrome, sx * 0.88, 0.52, 1.85, Math.PI / 2);
      }
      addPart(root, taperedSplineGeo('rhino_horn', [[0, 0.46, 2.15], [0, 0.64, 2.75], [0, 1.02, 3.25]], 0.26, 0.03), P.chrome, 0, 0, 0);
    } else if (chassisId === 'wolfhound') {
      addPart(root, slopedArmorGeo(1.26, 0.44, 1.54, 0.78, 0.18, 0.035), P.body, 0, 0.66, 2.24);
      addPart(root, slopedArmorGeo(0.96, 0.22, 1.18, 0.60, 0.15, 0.02), P.sub, 0, 0.38, 2.26);
      for (const sx of [-0.42, 0.42]) {
        addPart(root, chamferBox(0.26, 0.08, 0.34, 0.01), P.glow, sx, 0.86, 2.38, 0.12, sx * -0.38, 0);
        addPart(turret, slopedArmorGeo(0.18, 0.92, 0.56, 0.42, 0.12, 0.02), P.body, sx * 1.35, 0.86, -0.52, -0.56, 0, sx * -0.24);
      }
      for (const fx of [-0.36, -0.18, 0.18, 0.36]) {
        addPart(root, cylGeo(0.006, 0.068, Math.abs(fx) > 0.25 ? 0.40 : 0.26, 7), P.ivory, fx, 0.56, 2.82, Math.PI * 0.92, 0, 0);
      }
      for (const sx of [-1.64, 1.64]) {
        for (const zz of [-0.88, 0.78]) {
          addPart(root, torusGeo(0.45, 0.065, 10, 24), P.sub, sx, 0.78, zz, Math.PI / 2, 0, sx > 0 ? -0.22 : 0.22);
          addPart(root, torusGeo(0.40, 0.032, 8, 20), P.glow, sx, 0.74, zz, Math.PI / 2, 0, sx > 0 ? -0.22 : 0.22);
          const hub = new THREE.Group();
          hub.position.set(sx, 0.78, zz);
          root.add(hub);
          for (let b = 0; b < 4; b++) {
            addPart(hub, chamferBox(0.74, 0.03, 0.11, 0.008), P.chrome, 0, 0, 0, 0, (b * Math.PI) / 4, 0);
          }
          rotors.push(hub);
        }
      }
    } else if (chassisId === 'scorpion_king') {
      for (const sx of [-1, 1]) {
        addPart(root, taperedSplineGeo(`scorp_arm_${sx}`, [[sx * 1.05, 0.54, 1.65], [sx * 1.52, 0.58, 2.42], [sx * 1.18, 0.56, 3.16]], 0.20, 0.13), P.crown);
        addPart(root, cylGeo(0.01, 0.17, 0.86, 6), P.crown, sx * 1.24, 0.58, 3.55, Math.PI / 2, 0, sx * 0.32);
        addPart(root, cylGeo(0.01, 0.12, 0.72, 6), P.glow, sx * 0.96, 0.54, 3.48, Math.PI / 2, 0, -sx * 0.26);
      }
      addPart(root, taperedSplineGeo('scorp_tail', [[0, 0.98, -1.55], [0, 1.58, -2.18], [0, 2.42, -2.24], [0, 3.10, -1.62], [0, 3.28, -0.65], [0, 2.98, 0.28]], 0.28, 0.10, 24, 12), P.body);
      addPart(root, sphereGeo(0.28, 16, 12), P.glow, 0, 2.94, 0.38);
      addPart(root, cylGeo(0.01, 0.14, 0.88, 10), P.secGlow, 0, 2.66, 0.82, Math.PI * 0.68, 0, 0);
    } else if (chassisId === 'goliath_carrier') {
      for (const sx of [-1.60, 1.60]) {
        addPart(root, chamferBox(0.98, 0.20, 4.94, 0.03), P.body, sx, 1.08, 0.14);
        addPart(root, chamferBox(0.12, 0.035, 4.38, 0.008), P.glow, sx, 1.20, 0.18);
        for (let m = -3; m <= 3; m++) addPart(root, chamferBox(0.56, 0.025, 0.08, 0.005), P.crown, sx, 1.195, m * 0.62 + 0.15);
        for (const dz of [-0.96, 0.96]) {
          addPart(root, chamferBox(0.32, 0.12, 0.38, 0.02), P.sub, sx, 1.28, dz);
          for (const rx of [-0.22, 0.22]) {
            for (const rz of [-0.20, 0.20]) {
              const prop = addPart(root, cylGeo(0.11, 0.11, 0.02, 10), P.crown, sx + rx, 1.36, dz + rz);
              rotors.push(prop);
            }
          }
        }
      }
      addPart(root, chamferBox(0.64, 0.92, 1.26, 0.035), P.sub, 0.98, 1.64, -0.78);
      addPart(root, chamferBox(0.70, 0.14, 0.86, 0.02), COMMON_MATS.glassVisor(), 0.94, 2.02, -0.70);
      const radar = new THREE.Group();
      radar.position.set(0.98, 2.42, -0.84);
      root.add(radar);
      addPart(radar, chamferBox(0.90, 0.24, 0.12, 0.02), P.crown, 0, 0, 0);
      addPart(radar, chamferBox(0.78, 0.08, 0.15, 0.01), P.glow, 0, 0, 0);
      rotors.push(radar);
    } else if (chassisId === 'salamander') {
      addPart(root, chamferBox(2.48, 0.58, 0.44, 0.035), P.sub, 0, 0.50, 2.18);
      addPart(root, chamferBox(2.26, 0.40, 0.48, 0.02), P.glow, 0, 0.50, 2.20);
      for (let g = -4; g <= 4; g++) addPart(root, chamferBox(0.09, 0.56, 0.54, 0.015), P.crown, g * 0.26, 0.50, 2.22);
      for (const sx of [-0.68, 0.68]) {
        for (const zz of [-1.02, -1.64]) {
          addPart(root, cylGeo(0.27, 0.27, 0.98, 18), P.crown, sx, 1.26, zz, 0, 0, Math.PI / 2);
          addPart(root, cylGeo(0.22, 0.22, 1.04, 16), P.glow, sx, 1.26, zz, 0, 0, Math.PI / 2);
        }
        addPart(root, lathedOrdnanceGeo('thruster', 0.78, 0.13), P.gunmetal, sx * 1.28, 1.15, -1.35, -Math.PI / 2, 0, 0);
        const sf = addPart(root, cylGeo(0.01, 0.13, 0.48, 10), P.glow, sx * 1.28, 2.02, -1.35);
        flames.push(sf);
      }
    } else if (chassisId === 'stealth_phantom') {
      addPart(root, slopedArmorGeo(1.42, 0.36, 1.55, 0.92, 0.10, 0.03), P.body, 0, 0.56, 2.35);
      for (const sx of [-1, 1]) {
        addPart(root, chamferBox(1.96, 0.09, 2.48, 0.02), P.body, sx * 1.74, 0.64, -0.24, 0.04, sx * -0.46, sx * -0.08);
        addPart(root, chamferBox(1.80, 0.045, 0.14, 0.01), P.glow, sx * 1.78, 0.66, 0.72, 0.04, sx * -0.46, sx * -0.08);
      }
      const prism = new THREE.Group();
      prism.position.set(0, 1.12, -0.32);
      turret.add(prism);
      addPart(prism, new THREE.OctahedronGeometry(0.36, 0), P.glow, 0, 0, 0);
      addPart(prism, torusGeo(0.54, 0.035, 8, 24), P.crown, 0, 0, 0, Math.PI / 3);
      rotors.push(prism);
    } else if (chassisId === 'aegis_paladin') {
      addPart(root, chamferBox(1.46, 0.48, 0.34, 0.03), P.crown, 0, 0.56, 2.16, 0.24, 0, 0);
      for (const sx of [-1.68, 1.68]) {
        const side = sx > 0 ? 1 : -1;
        addPart(root, chamferBox(0.16, 1.34, 1.94, 0.03), P.body, sx, 0.98, 0.32, 0, side * -0.22, 0);
        addPart(root, chamferBox(0.22, 1.40, 0.24, 0.02), P.crown, sx, 0.98, 0.32, 0, side * -0.22, 0);
        addPart(root, chamferBox(0.22, 0.24, 1.98, 0.02), P.crown, sx, 0.98, 0.32, 0, side * -0.22, 0);
        addPart(root, chamferBox(0.25, 1.08, 0.13, 0.015), P.glow, sx, 0.98, 0.32, 0, side * -0.22, 0);
      }
      ring1 = new THREE.Group();
      ring1.position.set(0, 1.16, -0.18);
      turret.add(ring1);
      addPart(ring1, torusGeo(0.96, 0.06, 10, 32), P.crown, 0, 0, 0, Math.PI / 2);
    } else if (chassisId === 'nemesis_prime') {
      // ★ Complete Flagship Redesign: Split-Prong Stealth Supercar x Dark-Matter Reaper Dreadnought!
      // 1. Twin Forward-Swept Catamaran Stealth Sponsons + Curved Plasma Reaper Scythes
      for (const sx of [-1, 1]) {
        addPart(root, slopedArmorGeo(0.76, 0.44, 1.92, 0.88, 0.22, 0.035), P.body, sx * 0.82, 0.54, 1.98, 0.04, sx * -0.14, sx * -0.08);
        addPart(root, chamferBox(0.62, 0.10, 1.56, 0.018), P.sub, sx * 0.84, 0.78, 1.92, 0.06, sx * -0.14, 0);
        addPart(root, chamferBox(0.10, 0.08, 1.48, 0.012), P.crown, sx * 1.12, 0.64, 1.96, 0.04, sx * -0.14, 0);
        // Forward Curved Reaper Scythe Blade + Glowing Crimson Plasma Cutting Edge
        addPart(root, taperedSplineGeo(`nem_scythe_${sx}`, [
          [sx * 0.92, 0.44, 2.55],
          [sx * 1.16, 0.42, 3.18],
          [sx * 0.68, 0.46, 3.62]
        ], 0.13, 0.022, 16, 8), P.chrome);
        addPart(root, taperedSplineGeo(`nem_scythe_glow_${sx}`, [
          [sx * 0.84, 0.44, 2.60],
          [sx * 1.04, 0.42, 3.15],
          [sx * 0.62, 0.46, 3.56]
        ], 0.055, 0.012, 14, 6), P.glow);
        // Wide-Stance Aerodynamic Swept Stealth Outrigger Pods & Low Gullwing Rear Stabilizers
        addPart(root, slopedArmorGeo(0.58, 0.30, 2.75, 0.76, 0.48, 0.03), P.body, sx * 1.62, 0.54, -0.08, 0, sx * -0.08, sx * -0.18);
        addPart(root, chamferBox(0.48, 0.07, 2.35, 0.012), P.glow, sx * 1.64, 0.36, -0.06, 0, sx * -0.08, 0);
        // Sleek Low-Slung Backward-Swept Gullwing Aero Cowls on Turret (replaces old vertical sticks!)
        addPart(turret, slopedArmorGeo(0.92, 0.14, 1.95, 0.82, 0.35, 0.022), P.body, sx * 1.12, 0.54, -0.58, -0.14, sx * -0.34, sx * 0.16);
        addPart(turret, chamferBox(0.76, 0.055, 1.62, 0.01), P.sub, sx * 1.18, 0.62, -0.62, -0.14, sx * -0.34, sx * 0.16);
        addPart(turret, chamferBox(0.10, 0.05, 1.68, 0.008), P.glow, sx * 1.48, 0.56, -0.64, -0.14, sx * -0.34, sx * 0.16);
        addPart(turret, chamferBox(0.08, 0.05, 1.52, 0.008), P.crown, sx * 0.82, 0.64, -0.56, -0.14, sx * -0.34, sx * 0.16);
        // Flush Shoulder 3-Cell Micro-Missile Pods
        addPart(turret, chamferBox(0.36, 0.24, 0.54, 0.025), P.gunmetal, sx * 0.88, 0.58, 0.28, -0.10, sx * -0.12, 0);
        for (const mx of [-0.09, 0, 0.09]) {
          addPart(turret, sphereGeo(0.038, 8, 8), P.secGlow, sx * 0.88 + mx, 0.59, 0.56);
        }
      }
      // 2. Recessed Center Singularity Core Between Split Front Prongs
      const noseCore = new THREE.Group();
      noseCore.position.set(0, 0.62, 2.15);
      root.add(noseCore);
      addPart(noseCore, new THREE.OctahedronGeometry(0.24, 0), P.glow, 0, 0, 0);
      addPart(noseCore, torusGeo(0.34, 0.032, 8, 20), P.crown, 0, 0, 0, Math.PI / 2.6);
      rotors.push(noseCore);
      // 3. Menacing Predator V-Visor Brow on Turret + Tilted Crimson Eclipse Halo Ring
      addPart(turret, slopedArmorGeo(1.46, 0.26, 1.68, 0.78, 0.30, 0.03), P.darkSteel, 0, 0.48, 0.16);
      for (const sx of [-1, 1]) {
        addPart(turret, chamferBox(0.56, 0.065, 0.10, 0.01), P.glow, sx * 0.34, 0.52, 0.96, 0, sx * -0.28, sx * -0.12);
      }
      ring1 = new THREE.Group();
      ring1.name = 'Archon_GyroRing_Outer';
      ring1.position.set(0, 0.88, -0.72);
      ring1.rotation.x = 1.18;
      turret.add(ring1);
      addPart(ring1, torusGeo(1.06, 0.055, 10, 32), P.crown);
      addPart(ring1, torusGeo(0.88, 0.032, 8, 28), P.glow);
    } else if (chassisId === 'astral_dragon') {
      addPart(root, slopedArmorGeo(1.38, 0.48, 1.48, 0.68, 0.20, 0.04), P.body, 0, 0.76, 2.44);
      addPart(root, chamferBox(0.96, 0.16, 1.12, 0.025), P.crown, 0, 1.04, 2.50, 0.12, 0, 0);
      addPart(root, sphereGeo(0.27, 18, 14), P.glow, 0, 0.74, 3.30);
      addPart(root, torusGeo(0.37, 0.032, 8, 22), P.crown, 0, 0.74, 3.30, Math.PI / 3);
      for (const sx of [-1, 1]) {
        addPart(root, taperedSplineGeo(`drg_whisk_${sx}`, [[sx * 0.56, 0.70, 2.85], [sx * 1.32, 0.74, 3.35], [sx * 1.92, 0.95, 3.02]], 0.048, 0.012), P.crown);
        addPart(turret, taperedSplineGeo(`drg_antler_${sx}`, [[sx * 0.42, 0.65, -0.25], [sx * 0.72, 1.28, -0.95], [sx * 1.02, 1.85, -1.68]], 0.15, 0.025), P.crown);
        addPart(turret, taperedSplineGeo(`drg_tine_${sx}`, [[sx * 0.68, 1.18, -0.85], [sx * 1.08, 1.62, -1.12]], 0.08, 0.018), P.ivory);
        for (let w = 0; w < 3; w++) {
          addPart(root, chamferBox(1.76 - w * 0.24, 0.09, 0.44, 0.02), w === 0 ? P.crown : P.trim, sx * (1.72 + w * 0.16), 0.94 + w * 0.24, -0.15 - w * 0.42, 0.16, sx * -0.44, sx * (0.28 - w * 0.12));
          addPart(root, chamferBox(1.54 - w * 0.20, 0.05, 0.16, 0.01), P.glow, sx * (1.78 + w * 0.16), 0.92 + w * 0.24, -0.32 - w * 0.42, 0.16, sx * -0.44, sx * (0.28 - w * 0.12));
        }
      }
      pylonOrbit = new THREE.Group();
      pylonOrbit.position.set(0, 1.52, 0);
      root.add(pylonOrbit);
      for (let o = 0; o < 3; o++) {
        const oa = (o * Math.PI * 2) / 3;
        addPart(pylonOrbit, sphereGeo(0.20, 14, 12), P.glow, Math.cos(oa) * 2.38, 0, Math.sin(oa) * 2.38);
        addPart(pylonOrbit, torusGeo(0.29, 0.028, 8, 18), P.crown, Math.cos(oa) * 2.38, 0, Math.sin(oa) * 2.38, Math.PI / 2);
      }
    } else if (chassisId === 'chronos_titan') {
      for (const sx of [-1.74, 1.74]) {
        const cog = new THREE.Group();
        cog.position.set(sx, 0.74, -0.12);
        cog.rotation.y = Math.PI / 2;
        root.add(cog);
        addPart(cog, torusGeo(0.68, 0.09, 10, 28), P.crown);
        for (let t = 0; t < 8; t++) {
          const ta = (t * Math.PI) / 4;
          addPart(cog, chamferBox(0.16, 0.22, 0.10, 0.015), P.crown, Math.cos(ta) * 0.74, Math.sin(ta) * 0.74, 0, 0, 0, ta);
        }
        spinners.push(cog);
      }
      ring1 = new THREE.Group();
      ring1.position.set(0, 1.52, -0.42);
      ring1.rotation.x = 0.42;
      turret.add(ring1);
      addPart(ring1, torusGeo(1.56, 0.085, 10, 36), P.crown);
      for (let h = 0; h < 12; h++) {
        const ha = (h * Math.PI) / 6;
        addPart(ring1, chamferBox(h % 3 === 0 ? 0.14 : 0.07, h % 3 === 0 ? 0.30 : 0.18, 0.08, 0.01), h % 3 === 0 ? P.secGlow : P.crown, Math.cos(ha) * 1.42, Math.sin(ha) * 1.42, 0, 0, 0, ha);
      }
      ring2 = new THREE.Group();
      ring2.position.set(0, 1.52, -0.42);
      ring2.rotation.x = -0.32;
      turret.add(ring2);
      addPart(ring2, torusGeo(1.12, 0.055, 8, 32), P.glow);
      pylonOrbit = new THREE.Group();
      pylonOrbit.position.set(0, 1.32, 0);
      root.add(pylonOrbit);
      for (let p = 0; p < 4; p++) {
        const pa = (p * Math.PI) / 2 + Math.PI / 4;
        const px = Math.cos(pa) * 2.48, pz = Math.sin(pa) * 2.48;
        addPart(pylonOrbit, cylGeo(0.02, 0.22, 0.42, 10), P.glow, px, 0.22, pz, Math.PI, 0, 0);
        addPart(pylonOrbit, cylGeo(0.02, 0.22, 0.42, 10), P.glow, px, -0.22, pz);
      }
    } else if (chassisId === 'omega_seraphim') {
      addPart(root, new THREE.OctahedronGeometry(0.34, 0), P.secGlow, 0, 0.94, 1.62);
      addPart(root, torusGeo(0.46, 0.045, 8, 22), P.crown, 0, 0.94, 1.62, Math.PI / 3);
      for (const sx of [-1, 1]) {
        for (let w = 0; w < 3; w++) {
          const wing = new THREE.Group();
          wing.position.set(sx * 1.18, 1.08 + w * 0.34, -0.18 - w * 0.32);
          wing.rotation.set(0.16 + w * 0.08, sx * (-0.28 - w * 0.10), sx * (0.48 - w * 0.28));
          root.add(wing);
          const span = 2.15 - w * 0.20;
          addPart(wing, chamferBox(span, 0.15, 0.22, 0.025), P.crown, sx * span * 0.5, 0.08, 0.08);
          for (let f = 0; f < 4; f++) {
            const flen = 0.94 - f * 0.12;
            addPart(wing, chamferBox(0.22, 0.06, flen, 0.012), w === 1 ? P.secGlow : P.glow, sx * (0.42 + f * 0.44), -0.04, -flen * 0.42, -0.18, 0, sx * -0.16);
          }
        }
      }
      ring1 = new THREE.Group();
      ring1.position.set(0, 1.62, -0.38);
      ring1.rotation.x = 0.28;
      turret.add(ring1);
      addPart(ring1, torusGeo(1.26, 0.075, 10, 32), P.crown);
      ring2 = new THREE.Group();
      ring2.position.set(0, 1.62, -0.38);
      ring2.rotation.x = -0.24;
      turret.add(ring2);
      addPart(ring2, torusGeo(0.86, 0.05, 8, 24), P.glow);
      pylonOrbit = new THREE.Group();
      pylonOrbit.position.set(0, 1.42, 0);
      root.add(pylonOrbit);
      for (let s = 0; s < 4; s++) {
        const sa = (s * Math.PI) / 2;
        addPart(pylonOrbit, cylGeo(0.01, 0.13, 0.88, 6), P.crown, Math.cos(sa) * 2.50, 0.18, Math.sin(sa) * 2.50);
        addPart(pylonOrbit, new THREE.OctahedronGeometry(0.15, 0), P.glow, Math.cos(sa) * 2.50, -0.28, Math.sin(sa) * 2.50);
      }
    }

    // ★ Asymmetric Two-Tone Livery Armor Stripes + Custom Street-Tactical Graffiti & Nose-Art Murals!
    attachChassisGraffitiAndLivery(root, turret, chassisId, hullW, hullL, turW, turL, podX, isHover, P);

    // Swappable Weapon_Socket (Unity Prefab Standard Naming!)
    const weaponSocket = new THREE.Group();
    weaponSocket.name = 'Weapon_Socket';
    weaponSocket.position.set(0, 0.28, 0.86);
    turret.add(weaponSocket);
    addPart(weaponSocket, chamferBox(0.62, 0.42, 0.66, 0.035), P.sub, 0, 0, 0);
    if (chassisId === 'nemesis_prime') {
      // Nemesis Prime Bespoke Twin Electromagnetic Reaper Railgun Shrouds
      for (const sx of [-0.22, 0.22]) {
        addPart(weaponSocket, chamferBox(0.16, 0.24, 2.58, 0.022), P.darkSteel, sx, 0.02, 1.38);
        addPart(weaponSocket, chamferBox(0.06, 0.09, 2.38, 0.01), P.glow, sx, 0.02, 1.42);
        addPart(weaponSocket, chamferBox(0.18, 0.05, 1.95, 0.008), P.crown, sx, 0.15, 1.24);
      }
      addPart(weaponSocket, torusGeo(0.28, 0.032, 8, 20), P.glow, 0, 0.02, 2.25);
    } else if (mode === 'siege') {
      for (const sx of [-0.22, 0.22]) {
        addPart(weaponSocket, lathedOrdnanceGeo('howitzer', 2.38, 0.15), P.gunmetal, sx, 0, 0.16);
        addPart(weaponSocket, torusGeo(0.18, 0.032, 8, 16), P.glow, sx, 0, 1.45);
      }
    } else if (mode === 'blade') {
      addPart(weaponSocket, lathedOrdnanceGeo('mbt', 2.25, 0.14), P.gunmetal, 0, 0.06, 0.16);
      addPart(weaponSocket, chamferBox(0.10, 0.26, 2.85, 0.02), P.glow, 0, -0.10, 1.65);
    } else {
      addPart(weaponSocket, lathedOrdnanceGeo('mbt', 2.52, 0.16), P.gunmetal, 0, 0, 0.16);
      addPart(weaponSocket, torusGeo(0.20, 0.036, 8, 18), P.glow, 0, 0, 1.68);
    }

    root.userData = { turret, weaponSocket, flames, spinners, rotors, ring1, ring2, pylonOrbit, shadow, bladePivot: null, auraGroup, skinId: chassisId };
    return root;
  }

  function createChassisAAA(chassisId = 'vanguard', mode = 'cannon', masterFlags = 0, evoTier = 0) {
    const isAwakened = evoTier >= 1 || masterFlags !== 0 ? 1 : 0;
    return cloneBakedModel(`chassis_${chassisId}_${mode}_${isAwakened}`, () =>
      buildPlayerChassisUncached(chassisId, mode, masterFlags, evoTier)
    );
  }

  function applyEquippedWeaponBarrelAAA(tankGroup, weaponItem) {
    if (!tankGroup || !weaponItem) return;
    const ud = tankGroup.userData || {};
    const socket = ud.weaponSocket;
    if (!socket) return;
    while (socket.children.length > 0) socket.remove(socket.children[0]);

    const attr = weaponItem.attr || 'aoe';
    const grade = weaponItem.grade || 0;
    const isSPlus = !!weaponItem.isSPlus || grade >= 11;
    const P = getChassisPbrPalette(ud.skinId || 'vanguard', isSPlus || grade >= 6);
    const trimMat = (isSPlus || grade >= 6) ? COMMON_MATS.royalGold() : P.crown;
    const glowMat = isSPlus ? P.secGlow : P.glow;

    addPart(socket, chamferBox(0.66, 0.44, 0.70, 0.035), P.sub, 0, 0, 0.10);
    if (attr === 'melee') {
      addPart(socket, lathedOrdnanceGeo('mbt', 2.22, 0.14), P.gunmetal, 0, 0.06, 0.18);
      for (const sx of [-0.28, 0.28]) {
        addPart(socket, chamferBox(0.08, 0.24, 2.38, 0.015), glowMat, sx, -0.06, 1.50);
        addPart(socket, cylGeo(0.01, 0.13, 0.72, 5), trimMat, sx, -0.06, 2.90, Math.PI / 2);
      }
    } else if (attr === 'aoe') {
      addPart(socket, lathedOrdnanceGeo('howitzer', 2.55, 0.21), P.gunmetal, 0, 0, 0.18);
      addPart(socket, chamferBox(0.64, 0.44, 0.54, 0.03), trimMat, 0, 0, 2.52);
      addPart(socket, torusGeo(0.25, 0.04, 8, 18), glowMat, 0, 0, 1.82);
    } else if (attr === 'debuff') {
      addPart(socket, lathedOrdnanceGeo('mbt', 2.42, 0.14), P.chrome, 0, 0, 0.18);
      for (const sx of [-0.38, 0.38]) addPart(socket, cylGeo(0.12, 0.12, 1.12, 14), glowMat, sx, 0.05, 0.68, Math.PI / 2);
      for (const zz of [1.10, 1.60, 2.10]) addPart(socket, torusGeo(0.22, 0.038, 8, 18), glowMat, 0, 0, zz);
    } else if (attr === 'sub') {
      const cluster = new THREE.Group();
      cluster.position.set(0, 0, 1.42);
      socket.add(cluster);
      for (let b = 0; b < 6; b++) {
        const ba = (b / 6) * Math.PI * 2;
        addPart(cluster, cylGeo(0.05, 0.05, 2.18, 10), P.chrome, Math.cos(ba) * 0.16, Math.sin(ba) * 0.16, 0, Math.PI / 2);
      }
      addPart(cluster, cylGeo(0.24, 0.24, 0.14, 18), trimMat, 0, 0, 0.76, Math.PI / 2);
      addPart(cluster, torusGeo(0.24, 0.036, 8, 18), glowMat, 0, 0, 0.24);
      if (ud.spinners) ud.spinners.push(cluster);
    } else if (attr === 'mobility') {
      for (const sx of [-0.15, 0.15]) addPart(socket, chamferBox(0.09, 0.24, 2.55, 0.015), P.chrome, sx, 0, 1.40);
      addPart(socket, chamferBox(0.10, 0.10, 2.42, 0.01), glowMat, 0, 0, 1.36);
      for (const sx of [-1, 1]) addPart(socket, chamferBox(0.50, 0.06, 0.66, 0.012), trimMat, sx * 0.38, 0.08, 0.88, 0, sx * -0.42, 0);
    } else if (attr === 'summon') {
      addPart(socket, lathedOrdnanceGeo('mbt', 2.15, 0.14), P.gunmetal, 0, -0.06, 0.18);
      addPart(socket, chamferBox(0.46, 0.14, 1.95, 0.02), trimMat, 0, 0.22, 1.12);
      addPart(socket, new THREE.OctahedronGeometry(0.17, 0), glowMat, 0, 0.38, 1.52);
    } else {
      addPart(socket, lathedOrdnanceGeo('mbt', 2.28, 0.15), P.chrome, 0, 0, 0.18);
      addPart(socket, torusGeo(0.29, 0.04, 8, 22), glowMat, 0, 0, 1.48);
      addPart(socket, new THREE.OctahedronGeometry(0.19, 0), glowMat, 0, 0, 2.45);
    }

    if (grade >= 11) {
      const urGold = COMMON_MATS.royalGold();
      const urCrimson = getPbrMat(0xf43f5e, { metal: 0.2, rough: 0.12, coat: 0.6, bump: 'none', emHex: 0xfb7185, emInt: 3.0 });
      addPart(socket, torusGeo(0.40, 0.045, 8, 24), urGold, 0, 0.04, 0.94);
      addPart(socket, torusGeo(0.32, 0.034, 8, 22), urCrimson, 0, 0.04, 1.82);
      for (const sx of [-0.44, 0.44]) {
        addPart(socket, chamferBox(0.09, 0.15, 1.96, 0.015), urGold, sx, 0.12, 1.40);
        addPart(socket, chamferBox(0.05, 0.08, 1.80, 0.01), urCrimson, sx * 1.08, 0.12, 1.46);
      }
    }
  }

  // Sculpted Mecha-Commander Exo-Suit Pilot
  function createPilotAAA(skinId = 'vanguard') {
    return cloneBakedModel(`pilot_${skinId}`, () => {
      const P = getChassisPbrPalette(skinId, false);
      const root = new THREE.Group();
      root.name = `Pilot_${skinId}`;
      const body = new THREE.Group();
      root.add(body);
      // Chest Exo-Rig + Arc Reactor Core + Jump-Jet Pack
      addPart(body, chamferBox(0.68, 0.74, 0.44, 0.05), P.body, 0, 1.18, 0);
      addPart(body, chamferBox(0.52, 0.34, 0.48, 0.03), P.sub, 0, 1.24, 0.02);
      addPart(body, sphereGeo(0.11, 14, 12), P.glow, 0, 1.26, 0.24);
      addPart(body, torusGeo(0.14, 0.025, 8, 16), P.crown, 0, 1.26, 0.24);
      addPart(body, chamferBox(0.48, 0.56, 0.26, 0.035), P.sub, 0, 1.22, -0.30);
      for (const sx of [-0.15, 0.15]) {
        addPart(body, lathedOrdnanceGeo('thruster', 0.24, 0.08), P.gunmetal, sx, 0.94, -0.34, Math.PI / 2, 0, 0);
      }
      // Aerospace Domed Helmet + Reflective Panoramic Visor + Comms Antenna
      addPart(body, sphereGeo(0.29, 20, 16), P.body, 0, 1.78, 0.02, 0, 0, 0, 0.96, 1.04, 1.06);
      addPart(body, sphereGeo(0.25, 18, 14), COMMON_MATS.glassVisor(), 0, 1.78, 0.11, 0, 0, 0, 0.92, 0.62, 0.86);
      addPart(body, chamferBox(0.14, 0.10, 0.36, 0.02), P.crown, 0, 2.04, -0.02);
      addPart(body, cylGeo(0.012, 0.02, 0.38, 8), P.chrome, -0.27, 2.02, -0.06);
      // Pauldrons, Arms, Gauntlets & Greave Boots
      for (const sx of [-1, 1]) {
        addPart(body, chamferBox(0.28, 0.26, 0.36, 0.035), P.crown, sx * 0.46, 1.44, 0, 0, 0, sx * -0.24);
        addPart(body, cylGeo(0.10, 0.09, 0.42, 14), P.darkSteel, sx * 0.47, 1.14, 0.02);
        addPart(body, chamferBox(0.18, 0.36, 0.22, 0.025), P.body, sx * 0.49, 0.82, 0.12, 0.35, 0, 0);
        addPart(body, cylGeo(0.13, 0.11, 0.48, 14), P.darkSteel, sx * 0.19, 0.62, 0);
        addPart(body, chamferBox(0.22, 0.46, 0.32, 0.03), P.body, sx * 0.20, 0.24, 0.04);
      }
      root.userData = { body, bob: false };
      return root;
    });
  }

  // ---------------------------------------------------------------------------
  // 7. All 32 Enemy Archetypes + All 15 Stage/Raid Bosses (High-Poly Baked!)
  // ---------------------------------------------------------------------------
  const ENEMY_SPECS = {
    scout_buggy:        { fam: 'buggy',    pri: 0x3b4452, sub: 0x1a202c, acc: 0xea580c, glow: 0xff4d4d, bump: 'armor' },
    empire:             { fam: 'mbt',      pri: 0x2c333d, sub: 0x15181e, acc: 0xdc2626, glow: 0xff3344, bump: 'armor' },
    mortar_crawler:     { fam: 'spider',   pri: 0x424a3d, sub: 0x1e241b, acc: 0xd97706, glow: 0xf97316, bump: 'armor', mortar: true },
    shield_walker:      { fam: 'walker',   pri: 0x334155, sub: 0x0f172a, acc: 0x94a3b8, glow: 0x38bdf8, bump: 'armor', shield: true },
    bomber_drone:       { fam: 'uav',      pri: 0x27272a, sub: 0x18181b, acc: 0xef4444, glow: 0xf97316, bump: 'carbon' },
    sniper_turret:      { fam: 'mbt',      pri: 0x243447, sub: 0x0f172a, acc: 0x64748b, glow: 0xf43f5e, bump: 'armor', sniper: true },
    foundry_juggernaut: { fam: 'mbt',      pri: 0x5c1d1d, sub: 0x1c1917, acc: 0xea580c, glow: 0xfb923c, bump: 'armor', flamer: true },
    emp_disruptor:      { fam: 'orb',      pri: 0x1e3a5f, sub: 0x0f172a, acc: 0x38bdf8, glow: 0x22d3ee, bump: 'carbon' },
    prism:              { fam: 'crystal',  pri: 0xdbeafe, sub: 0x1e293b, acc: 0x38bdf8, glow: 0x22d3ee, bump: 'none' },
    cryo_weaver:        { fam: 'crystal',  pri: 0xbae6fd, sub: 0x0c4a6e, acc: 0x38bdf8, glow: 0x67e8f9, bump: 'none' },
    gravity_orb:        { fam: 'orb',      pri: 0x1f2430, sub: 0x0b0e14, acc: 0xd99b26, glow: 0xfbbf24, bump: 'carbon' },
    archon_healer:      { fam: 'orb',      pri: 0xecfdf5, sub: 0x064e3b, acc: 0x10b981, glow: 0x34d399, bump: 'armor' },
    void_reaper:        { fam: 'wraith',   pri: 0x161822, sub: 0x4c0519, acc: 0xe11d48, glow: 0xfb7185, bump: 'carbon' },
    // Stages 11~20 Alien Xeno Bio-Mechanical
    xeno_larva:         { fam: 'xeno_bug', pri: 0x3b1d4a, sub: 0x1a0b24, acc: 0x84cc16, glow: 0xa3e635, bump: 'chitin', small: true },
    xeno_stalker:       { fam: 'mantis',   pri: 0x1e293b, sub: 0x0f172a, acc: 0x06b6d4, glow: 0x22d3ee, bump: 'chitin' },
    brood_spitter:      { fam: 'xeno_bug', pri: 0x2ec4b6, sub: 0x134e4a, acc: 0xa3e635, glow: 0xbef264, bump: 'chitin', sac: true },
    aegis_weaver:       { fam: 'crystal',  pri: 0xf1f5f9, sub: 0x1e3a8a, acc: 0xf59e0b, glow: 0x38bdf8, bump: 'armor' },
    abyss_serpent:      { fam: 'serpent',  pri: 0x0e7490, sub: 0x083344, acc: 0x2dd4bf, glow: 0x22d3ee, bump: 'chitin' },
    bio_harvester:      { fam: 'spider',   pri: 0x4c1d24, sub: 0x1f0a0e, acc: 0xf97316, glow: 0xfb923c, bump: 'chitin' },
    chrono_warden:      { fam: 'crystal',  pri: 0xe2e8f0, sub: 0x0f172a, acc: 0xd97706, glow: 0x38bdf8, bump: 'armor' },
    hive_carrier:       { fam: 'xeno_bug', pri: 0x451a03, sub: 0x1c1917, acc: 0xf59e0b, glow: 0xfacc15, bump: 'chitin', sac: true },
    mirror_prism:       { fam: 'crystal',  pri: 0xf8fafc, sub: 0x334155, acc: 0x60a5fa, glow: 0x93c5fd, bump: 'none' },
    void_siphon:        { fam: 'wraith',   pri: 0x11131c, sub: 0x500724, acc: 0xf43f5e, glow: 0xfb7185, bump: 'chitin' },
    omega_praetor:      { fam: 'walker',   pri: 0x18181b, sub: 0x7f1d1d, acc: 0xf59e0b, glow: 0xf43f5e, bump: 'armor', praetor: true },
    // Biome Specialists
    treant_mech:        { fam: 'walker',   pri: 0x4a3728, sub: 0x1f291e, acc: 0x22c55e, glow: 0x4ade80, bump: 'chitin' },
    sand_worm:          { fam: 'serpent',  pri: 0xb45309, sub: 0x451a03, acc: 0xf59e0b, glow: 0xfde047, bump: 'chitin' },
    magma_golem:        { fam: 'walker',   pri: 0x292524, sub: 0x450a0a, acc: 0xea580c, glow: 0xf97316, bump: 'chitin' },
    stealth_drone:      { fam: 'uav',      pri: 0x111827, sub: 0x030712, acc: 0x0ea5e9, glow: 0x38bdf8, bump: 'carbon', delta: true },
    raptor_oid:         { fam: 'mantis',   pri: 0x365314, sub: 0x1a2e05, acc: 0xf59e0b, glow: 0xfacc15, bump: 'chitin' },
    frost_mammoth:      { fam: 'mbt',      pri: 0xcbd5e1, sub: 0x1e3a5f, acc: 0x38bdf8, glow: 0x67e8f9, bump: 'armor', tusks: true },
    rail_spider:        { fam: 'spider',   pri: 0x1e293b, sub: 0x0f172a, acc: 0x38bdf8, glow: 0x67e8f9, bump: 'carbon', sniper: true },
    xeno_behemoth:      { fam: 'spider',   pri: 0x3b0712, sub: 0x180409, acc: 0xf43f5e, glow: 0xfb7185, bump: 'chitin' }
  };

  function buildEnemyUncached(mt, spec) {
    const isBio = spec.bump === 'chitin';
    const P = {
      body: getPbrMat(spec.pri, { metal: isBio ? 0.28 : 0.74, rough: isBio ? 0.20 : 0.30, coat: isBio ? 0.82 : 0.48, bump: spec.bump }),
      sub:  getPbrMat(spec.sub, { metal: 0.62, rough: 0.38, coat: 0.30, bump: spec.bump }),
      crown: getPbrMat(spec.acc, { metal: 0.85, rough: 0.22, coat: 0.60, bump: 'armor' }),
      trim: getPbrMat(spec.acc, { metal: 0.76, rough: 0.28, coat: 0.45, bump: 'armor' }),
      glow: getPbrMat(spec.glow, { metal: 0.15, rough: 0.12, coat: 0.5, bump: 'none', emHex: spec.glow, emInt: 2.6 }),
      gunmetal: COMMON_MATS.gunmetal(),
      chrome: COMMON_MATS.chrome(),
      rubber: COMMON_MATS.rubber(),
      ivory: COMMON_MATS.ivoryFang()
    };

    const root = new THREE.Group();
    root.name = `Enemy_${mt}`;
    const rotors = [];
    const spinners = [];
    let turret = null;
    let spinCore = null;
    let ring1 = null;
    let ring2 = null;
    let body = null;

    if (spec.fam === 'buggy') {
      addPart(root, slopedArmorGeo(1.42, 0.48, 2.85, 0.72, 0.30, 0.04), P.body, 0, 0.56, 0);
      // Roll-cage bars + 4 knobby off-road wheels with suspension springs
      for (const sx of [-0.92, 0.92]) {
        addPart(root, taperedSplineGeo(`buggy_cage_${sx}`, [[sx * 0.6, 0.78, 0.75], [sx * 0.58, 1.24, 0.18], [sx * 0.6, 0.80, -0.85]], 0.045, 0.045, 12, 8), P.chrome);
        for (const wz of [-0.92, 0.95]) {
          addPart(root, cylGeo(0.38, 0.38, 0.30, 20), P.rubber, sx, 0.38, wz, 0, 0, Math.PI / 2);
          addPart(root, cylGeo(0.21, 0.21, 0.33, 14), P.crown, sx, 0.38, wz, 0, 0, Math.PI / 2);
          addPart(root, cylGeo(0.05, 0.05, 0.45, 8), P.chrome, sx * 0.72, 0.58, wz, 0, 0, sx > 0 ? 0.38 : -0.38);
        }
      }
      turret = new THREE.Group();
      turret.position.set(0, 1.18, -0.05);
      root.add(turret);
      addPart(turret, chamferBox(0.52, 0.30, 0.62, 0.03), P.sub, 0, 0.12, 0);
      for (const sx of [-0.14, 0.14]) addPart(turret, lathedOrdnanceGeo('mbt', 1.35, 0.08), P.gunmetal, sx, 0.14, 0.22);
      addPart(turret, chamferBox(0.24, 0.10, 0.08, 0.01), P.glow, 0, 0.26, 0.32);
    } else if (spec.fam === 'mbt') {
      for (const sx of [-1.02, 1.02]) buildTrackAssembly(root, sx, 3.25, 0.54, 0.54, P);
      addPart(root, slopedArmorGeo(1.66, 0.58, 3.28, 0.56, 0.32, 0.045), P.body, 0, 0.52, 0);
      addPart(root, chamferBox(0.56, 0.12, 0.10, 0.015), P.glow, 0, 0.68, 1.56);
      turret = new THREE.Group();
      turret.position.set(0, 0.94, -0.06);
      root.add(turret);
      addPart(turret, slopedArmorGeo(1.32, 0.46, 1.72, 0.44, 0.28, 0.035), P.body, 0, 0.22, 0);
      if (spec.sniper) {
        addPart(turret, lathedOrdnanceGeo('mbt', 2.85, 0.12), P.chrome, 0, 0.24, 0.55);
        addPart(turret, chamferBox(0.24, 0.16, 0.42, 0.02), P.glow, 0.28, 0.48, 0.35);
      } else if (spec.flamer) {
        for (const sx of [-0.52, 0.52]) addPart(root, sphereGeo(0.36, 16, 12), P.crown, sx, 1.08, -1.18);
        for (const sx of [-0.26, 0.26]) {
          addPart(turret, lathedOrdnanceGeo('howitzer', 1.55, 0.16), P.gunmetal, sx, 0.22, 0.55);
          addPart(turret, sphereGeo(0.11, 10, 8), P.glow, sx, 0.22, 2.12);
        }
      } else {
        addPart(turret, lathedOrdnanceGeo('mbt', 1.95, 0.14), P.gunmetal, 0, 0.22, 0.55);
      }
      if (spec.tusks) {
        for (const sx of [-0.72, 0.72]) {
          addPart(root, taperedSplineGeo(`tusk_${sx}`, [[sx, 0.48, 1.48], [sx * 1.18, 0.42, 2.35], [sx * 0.92, 0.96, 2.88]], 0.18, 0.03), P.ivory);
        }
      }
    } else if (spec.fam === 'spider') {
      addPart(root, slopedArmorGeo(1.68, 0.68, 1.96, 0.45, 0.38, 0.045), P.body, 0, 0.96, 0);
      addPart(root, sphereGeo(0.34, 16, 12), P.glow, 0, 0.78, 0.82);
      // 4 or 6 Articulated Hydraulic / Bio-Chitin Spider Legs
      const legPairs = isBio ? [-0.78, 0.0, 0.78] : [-0.72, 0.72];
      for (const sx of [-1, 1]) {
        for (let li = 0; li < legPairs.length; li++) {
          const lz = legPairs[li];
          addPart(root, taperedSplineGeo(`sp_leg_${mt}_${sx}_${li}`, [[sx * 0.72, 0.92, lz * 0.65], [sx * 1.56, 1.42, lz * 1.10], [sx * 1.96, 0.06, lz * 1.32]], 0.16, 0.045, 16, 10), isBio ? P.crown : P.gunmetal);
          addPart(root, sphereGeo(0.15, 10, 8), P.crown, sx * 1.52, 1.38, lz * 1.08);
        }
      }
      turret = new THREE.Group();
      turret.position.set(0, 1.32, -0.08);
      root.add(turret);
      if (spec.mortar) {
        addPart(turret, lathedOrdnanceGeo('howitzer', 1.55, 0.28), P.gunmetal, 0, 0.15, 0, -0.62, 0, 0);
      } else {
        addPart(turret, lathedOrdnanceGeo('mbt', 2.25, 0.13), P.chrome, 0, 0.16, 0.25);
      }
    } else if (spec.fam === 'walker') {
      // Bipedal Armored Mech / Shield Riot Mech / Praetor
      for (const sx of [-0.48, 0.48]) {
        addPart(root, chamferBox(0.36, 0.18, 0.56, 0.03), P.sub, sx, 0.10, 0.06);
        addPart(root, cylGeo(0.18, 0.22, 0.62, 16), P.body, sx, 0.48, 0);
        addPart(root, sphereGeo(0.19, 12, 10), P.gunmetal, sx, 0.82, 0.04);
        addPart(root, cylGeo(0.20, 0.17, 0.56, 16), P.sub, sx, 1.12, -0.02);
      }
      addPart(root, slopedArmorGeo(1.42, 0.96, 1.05, 0.28, 0.22, 0.05), P.body, 0, 1.72, 0);
      addPart(root, chamferBox(0.56, 0.16, 0.14, 0.02), P.glow, 0, 1.92, 0.52);
      for (const sx of [-0.94, 0.94]) addPart(root, chamferBox(0.42, 0.42, 0.54, 0.04), P.crown, sx, 2.02, 0);
      if (spec.shield) {
        addPart(root, chamferBox(1.62, 1.98, 0.20, 0.04), P.crown, -0.25, 1.24, 0.88, -0.10, 0.12, 0);
        addPart(root, chamferBox(0.88, 0.14, 0.24, 0.015), P.glow, -0.25, 1.68, 0.90, -0.10, 0.12, 0);
        addPart(root, lathedOrdnanceGeo('mbt', 1.45, 0.12), P.gunmetal, 0.96, 1.56, 0.35);
      } else {
        for (const sx of [-1, 1]) {
          addPart(root, chamferBox(0.12, 0.28, 1.85, 0.02), P.glow, sx * 1.02, 1.48, 0.72);
        }
      }
    } else if (spec.fam === 'uav') {
      body = new THREE.Group();
      body.position.y = 1.35;
      root.add(body);
      addPart(body, slopedArmorGeo(0.96, 0.36, 1.78, 0.68, 0.35, 0.035), P.body, 0, 0, 0);
      addPart(body, sphereGeo(0.24, 14, 12), P.glow, 0, -0.14, 0.48);
      if (spec.delta) {
        for (const sx of [-1, 1]) addPart(body, chamferBox(1.55, 0.07, 1.45, 0.015), P.body, sx * 1.05, 0.02, -0.15, 0, sx * -0.45, 0);
      } else {
        for (const sx of [-0.92, 0.92]) {
          for (const rz of [-0.72, 0.72]) {
            addPart(body, torusGeo(0.36, 0.045, 8, 20), P.sub, sx, 0.08, rz, Math.PI / 2);
            const prop = addPart(body, chamferBox(0.62, 0.025, 0.09, 0.005), P.crown, sx, 0.10, rz);
            rotors.push(prop);
          }
        }
      }
    } else if (spec.fam === 'xeno_bug' || spec.fam === 'mantis') {
      const sc = spec.small ? 0.76 : 1.0;
      addPart(root, sphereGeo(0.64 * sc, 18, 14), P.body, 0, 0.68 * sc, 0.42 * sc, 0, 0, 0, 0.92, 0.78, 1.32);
      addPart(root, sphereGeo(0.82 * sc, 18, 14), spec.sac ? P.glow : P.sub, 0, 0.88 * sc, -0.82 * sc, 0.22, 0, 0, 1.08, 0.92, 1.38);
      for (const sx of [-1, 1]) {
        // Curved chitin mandibles / mantis reaper scythes
        const bladeLen = spec.fam === 'mantis' ? 1.85 : 0.95;
        addPart(root, taperedSplineGeo(`xeno_claw_${mt}_${sx}`, [[sx * 0.42 * sc, 0.64 * sc, 0.92 * sc], [sx * 0.88 * sc, 0.88 * sc, (0.95 + bladeLen * 0.5) * sc], [sx * 0.34 * sc, 0.36 * sc, (0.95 + bladeLen) * sc]], 0.14 * sc, 0.02 * sc), P.crown);
        for (let l = 0; l < 3; l++) {
          const lz = (-0.62 + l * 0.62) * sc;
          addPart(root, taperedSplineGeo(`xeno_leg_${mt}_${sx}_${l}`, [[sx * 0.52 * sc, 0.64 * sc, lz], [sx * 1.34 * sc, 1.12 * sc, lz + 0.14], [sx * 1.66 * sc, 0.04, lz + 0.22]], 0.11 * sc, 0.025 * sc), P.sub);
        }
      }
    } else if (spec.fam === 'serpent') {
      for (let s = 0; s < 7; s++) {
        const sc = 1 - s * 0.09;
        const sx = Math.sin(s * 0.8) * 0.36;
        const sz = 1.28 - s * 0.58;
        addPart(root, sphereGeo(0.64 * sc, 16, 12), s === 0 ? P.body : (s % 2 === 0 ? P.body : P.sub), sx, 0.62 + Math.cos(s * 0.7) * 0.12, sz, 0, 0, 0, 0.96, 0.86, 1.24);
        addPart(root, cylGeo(0.01, 0.14 * sc, 0.52 * sc, 5), P.glow, sx, 1.18 * sc + 0.2, sz, -0.45, 0, 0);
      }
      for (const sx of [-0.42, 0.42]) addPart(root, cylGeo(0.01, 0.10, 0.62, 6), P.ivory, sx, 0.52, 1.92, Math.PI * 0.46, sx * -0.24, 0);
    } else {
      // Floating Crystal / Wraith / Gravity-EMP Singularity Sentinel
      body = new THREE.Group();
      body.position.y = 1.48;
      root.add(body);
      spinCore = addPart(body, new THREE.OctahedronGeometry(0.82, spec.fam === 'orb' ? 2 : 0), P.body);
      addPart(body, sphereGeo(0.36, 14, 12), P.glow, 0, 0, 0.42);
      ring1 = new THREE.Group();
      body.add(ring1);
      addPart(ring1, torusGeo(1.18, 0.065, 10, 28), P.crown, 0, 0, 0, 0.44, 0, 0);
      ring2 = new THREE.Group();
      body.add(ring2);
      addPart(ring2, torusGeo(0.94, 0.045, 8, 24), P.glow, 0, 0, 0, -0.38, 0.36, 0);
      if (spec.fam === 'wraith') {
        for (const sx of [-1, 1]) {
          addPart(body, taperedSplineGeo(`wraith_scythe_${mt}_${sx}`, [[sx * 0.55, 0.15, 0], [sx * 1.55, 0.45, 0.45], [sx * 1.12, -0.45, 1.45]], 0.14, 0.02), P.crown);
        }
      }
    }

    root.userData = { turret, rotors, spinners, spinCore, ring1, ring2, body, bob: !!body };
    return root;
  }

  const BOSS_SPECS = {
    nemesis:              { fam: 'fortress',  pri: 0x242933, sub: 0x111318, acc: 0xdc2626, glow: 0x22d3ee, bump: 'armor' },
    boss_dreadnought:     { fam: 'fortress',  pri: 0x2c3645, sub: 0x141a24, acc: 0xf59e0b, glow: 0x38bdf8, bump: 'armor' },
    boss_colossus:        { fam: 'fortress',  pri: 0x334155, sub: 0x0f172a, acc: 0xfbbf24, glow: 0x38bdf8, bump: 'armor' },
    boss_artillery:       { fam: 'fortress',  pri: 0x3f4739, sub: 0x1a2016, acc: 0xf59e0b, glow: 0xf97316, bump: 'armor', arty: true },
    boss_carrier:         { fam: 'fortress',  pri: 0x1e3a5f, sub: 0x0f172a, acc: 0x38bdf8, glow: 0x67e8f9, bump: 'armor', carrier: true },
    boss_blade_titan:     { fam: 'titan',     pri: 0x271824, sub: 0x120910, acc: 0xf43f5e, glow: 0xfb7185, bump: 'armor' },
    sentinel:             { fam: 'obelisk',   pri: 0x171c28, sub: 0xdbeafe, acc: 0x94a3b8, glow: 0x22d3ee, bump: 'carbon' },
    boss_obelisk:         { fam: 'obelisk',   pri: 0x181826, sub: 0x312e81, acc: 0xf59e0b, glow: 0x38bdf8, bump: 'carbon' },
    boss_monolith:        { fam: 'obelisk',   pri: 0x141820, sub: 0x1e293b, acc: 0xfbbf24, glow: 0xf43f5e, bump: 'carbon' },
    boss_leviathan:       { fam: 'leviathan', pri: 0x0e4f63, sub: 0x062430, acc: 0x14b8a6, glow: 0x2dd4bf, bump: 'chitin' },
    boss_hive_queen:      { fam: 'leviathan', pri: 0x4a1d35, sub: 0x1f0915, acc: 0xa3e635, glow: 0xbef264, bump: 'chitin' },
    boss_chrono_titan:    { fam: 'celestial', pri: 0xf1f5f9, sub: 0x0f172a, acc: 0xd97706, glow: 0x38bdf8, bump: 'armor' },
    boss_void_mothership: { fam: 'celestial', pri: 0x11131f, sub: 0x4c0519, acc: 0xf43f5e, glow: 0xfb7185, bump: 'carbon' },
    boss_crystal_seraph:  { fam: 'celestial', pri: 0xfff8f6, sub: 0x881337, acc: 0xfbbf24, glow: 0x38bdf8, bump: 'armor' },
    boss_cosmic_overlord: { fam: 'celestial', pri: 0x14141f, sub: 0x7f1d1d, acc: 0xf59e0b, glow: 0xf43f5e, bump: 'carbon' },
    boss_overlord:        { fam: 'celestial', pri: 0x14141f, sub: 0x7f1d1d, acc: 0xf59e0b, glow: 0xf43f5e, bump: 'carbon' },
    archon:               { fam: 'celestial', pri: 0xe2e8f0, sub: 0x171c28, acc: 0xf59e0b, glow: 0x22d3ee, bump: 'armor' }
  };

  function buildBossUncached(mt, spec) {
    const isBio = spec.bump === 'chitin';
    const P = {
      body: getPbrMat(spec.pri, { metal: isBio ? 0.30 : 0.80, rough: isBio ? 0.18 : 0.24, coat: 0.72, bump: spec.bump }),
      sub:  getPbrMat(spec.sub, { metal: 0.68, rough: 0.34, coat: 0.38, bump: spec.bump }),
      crown: getPbrMat(spec.acc, { metal: 0.90, rough: 0.18, coat: 0.74, bump: 'armor' }),
      trim: getPbrMat(spec.acc, { metal: 0.80, rough: 0.25, coat: 0.50, bump: 'armor' }),
      glow: getPbrMat(spec.glow, { metal: 0.15, rough: 0.10, coat: 0.6, bump: 'none', emHex: spec.glow, emInt: 3.0 }),
      gunmetal: COMMON_MATS.gunmetal(),
      chrome: COMMON_MATS.chrome(),
      rubber: COMMON_MATS.rubber(),
      ivory: COMMON_MATS.ivoryFang()
    };

    const root = new THREE.Group();
    root.name = `Boss_${mt}_Root`;
    const rotors = [];
    const spinners = [];
    let turret = null;
    let spinCore = null;
    let ring1 = null;
    let ring2 = null;
    let pylonOrbit = null;

    if (spec.fam === 'fortress') {
      // Quad-Track Super-Heavy Citadel Fortress + Exposed Alien Reactor + Sub-Turrets
      for (const sx of [-1.95, 1.95]) {
        for (const sz of [-1.42, 1.42]) {
          const tp = buildTrackAssembly(root, sx, 2.08, 0.76, 0.72, P);
          tp.position.z = sz;
        }
      }
      addPart(root, slopedArmorGeo(3.26, 0.88, 5.12, 0.68, 0.42, 0.065), P.body, 0, 0.80, 0);
      addPart(root, slopedArmorGeo(2.58, 0.56, 3.65, 0.48, 0.36, 0.05), P.sub, 0, 1.42, -0.14);
      addPart(root, chamferBox(3.96, 0.72, 0.44, 0.045), P.crown, 0, 0.52, 2.74, 0.26, 0, 0);
      spinCore = addPart(root, new THREE.OctahedronGeometry(0.58, 0), P.glow, 0, 1.98, -1.38);
      for (const sx of [-1.06, 1.06]) {
        for (const sz of [-0.95, 1.25]) {
          addPart(root, cylGeo(0.32, 0.36, 0.32, 14), P.gunmetal, sx, 1.76, sz);
          addPart(root, lathedOrdnanceGeo('mbt', 0.92, 0.07), P.crown, sx, 1.80, sz + 0.25);
        }
      }
      turret = new THREE.Group();
      turret.name = 'Nemesis_MainTurret_Pivot';
      turret.position.set(0, 1.72, 0.22);
      root.add(turret);
      addPart(turret, slopedArmorGeo(2.24, 0.68, 2.65, 0.52, 0.36, 0.05), P.body, 0, 0.34, 0);
      for (const sx of [-0.38, 0.38]) {
        addPart(turret, lathedOrdnanceGeo(spec.arty ? 'howitzer' : 'mbt', 3.15, spec.arty ? 0.24 : 0.17), P.gunmetal, sx, 0.36, 0.95, spec.arty ? -0.35 : 0, 0, 0);
        addPart(turret, torusGeo(0.22, 0.04, 8, 18), P.glow, sx, 0.36, 1.75);
      }
    } else if (spec.fam === 'titan') {
      // Towering Quad-Armed Plasma-Cleaver Blade Titan Mech
      for (const sx of [-0.88, 0.88]) {
        addPart(root, chamferBox(0.68, 0.28, 1.02, 0.04), P.sub, sx, 0.14, 0.10);
        addPart(root, cylGeo(0.34, 0.40, 1.15, 18), P.body, sx, 0.82, 0);
        addPart(root, cylGeo(0.38, 0.32, 1.05, 18), P.sub, sx, 1.85, -0.05);
      }
      addPart(root, slopedArmorGeo(2.45, 1.48, 1.65, 0.36, 0.28, 0.06), P.body, 0, 2.95, 0);
      addPart(root, sphereGeo(0.42, 18, 14), P.glow, 0, 3.05, 0.78);
      const bladeRotor = new THREE.Group();
      bladeRotor.position.set(0, 2.85, 0);
      root.add(bladeRotor);
      for (let b = 0; b < 4; b++) {
        const a = (b * Math.PI) / 2 + Math.PI / 4;
        addPart(bladeRotor, chamferBox(0.16, 0.42, 3.25, 0.025), P.crown, Math.cos(a) * 1.65, 0, Math.sin(a) * 1.65, 0, -a, 0);
        addPart(bladeRotor, chamferBox(0.08, 0.56, 3.05, 0.015), P.glow, Math.cos(a) * 1.75, 0, Math.sin(a) * 1.75, 0, -a, 0);
      }
      rotors.push(bladeRotor);
    } else if (spec.fam === 'obelisk') {
      spinCore = new THREE.Group();
      spinCore.position.y = 2.35;
      root.add(spinCore);
      addPart(spinCore, cylGeo(0.22, 0.92, 2.85, 6), P.body, 0, 0.65, 0);
      addPart(spinCore, cylGeo(0.92, 0.04, 1.45, 6), P.sub, 0, -1.48, 0);
      ring1 = new THREE.Group();
      ring1.position.y = 2.25;
      root.add(ring1);
      addPart(ring1, torusGeo(1.78, 0.09, 10, 36), P.glow, 0, 0, 0, Math.PI / 2);
      pylonOrbit = new THREE.Group();
      pylonOrbit.position.y = 2.30;
      root.add(pylonOrbit);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        addPart(pylonOrbit, chamferBox(0.16, 2.15, 0.56, 0.025), P.crown, Math.cos(a) * 1.62, 0, Math.sin(a) * 1.62, 0, -a, 0);
      }
    } else if (spec.fam === 'leviathan') {
      for (let s = 0; s < 8; s++) {
        const sc = 1.35 - s * 0.11;
        const sz = 1.95 - s * 0.78;
        addPart(root, sphereGeo(0.92 * sc, 20, 16), s % 2 === 0 ? P.body : P.sub, Math.sin(s * 0.65) * 0.45, 1.15 + Math.cos(s * 0.6) * 0.18, sz, 0, 0, 0, 1.12, 0.88, 1.28);
        for (const sx of [-1, 1]) {
          addPart(root, taperedSplineGeo(`lev_rib_${mt}_${s}_${sx}`, [[sx * 0.75 * sc, 1.10, sz], [sx * 1.95 * sc, 1.75, sz - 0.35], [sx * 2.45 * sc, 0.35, sz - 0.65]], 0.18 * sc, 0.03 * sc), P.crown);
        }
      }
      addPart(root, sphereGeo(0.55, 16, 12), P.glow, 0, 1.24, 2.55);
    } else {
      // Celestial Archon Prime / Cosmic Overlord / Crystal Seraph / Chrono Titan Boss
      spinCore = addPart(root, new THREE.OctahedronGeometry(1.22, 0), P.glow, 0, 2.75, 0);
      ring1 = new THREE.Group();
      ring1.name = 'Archon_GyroRing_Inner';
      ring1.position.set(0, 2.75, 0);
      root.add(ring1);
      addPart(ring1, torusGeo(2.05, 0.13, 12, 36), P.body, 0, 0, 0, 0.56, 0, 0);
      addPart(ring1, torusGeo(1.88, 0.055, 8, 32), P.glow, 0, 0, 0, 0.56, 0, 0);

      ring2 = new THREE.Group();
      ring2.name = 'Archon_GyroRing_Outer';
      ring2.position.set(0, 2.75, 0);
      root.add(ring2);
      addPart(ring2, torusGeo(2.88, 0.17, 12, 40), P.crown, 0, 0, 0, -0.44, 0.38, 0);

      pylonOrbit = new THREE.Group();
      pylonOrbit.position.set(0, 2.75, 0);
      root.add(pylonOrbit);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const px = Math.cos(a) * 3.65, pz = Math.sin(a) * 3.65;
        addPart(pylonOrbit, cylGeo(0.02, 0.46, 1.20, 6), P.body, px, 0.62, pz);
        addPart(pylonOrbit, cylGeo(0.46, 0.02, 1.45, 6), P.glow, px, -0.72, pz);
      }
    }

    root.userData = { turret, rotors, spinners, spinCore, ring1, ring2, pylonOrbit };
    return root;
  }

  function applyBossTintClone(root, tintHex) {
    if (!tintHex) return root;
    const tintMat = getPbrMat(tintHex, { metal: 0.78, rough: 0.24, coat: 0.65, bump: 'armor' });
    let replaced = 0;
    root.traverse(o => {
      if (o.isMesh && replaced < 2 && o.material && !o.material.emissiveIntensity) {
        o.material = tintMat;
        replaced++;
      }
    });
    return root;
  }

  function createEnemyOrBossAAA(mt = 'empire', tint = null) {
    if (mt === 'pylon') {
      return cloneBakedModel('boss_pylon', () => {
        const g = new THREE.Group();
        const mPlat = getPbrMat(0xe2e8f0, { metal: 0.88, rough: 0.18, coat: 0.6, bump: 'armor' });
        const mGlow = getPbrMat(0x22d3ee, { metal: 0.15, rough: 0.1, coat: 0.5, bump: 'none', emHex: 0x22d3ee, emInt: 2.8 });
        const spinCore = new THREE.Group();
        spinCore.position.y = 1.65;
        g.add(spinCore);
        addPart(spinCore, cylGeo(0.02, 0.52, 1.18, 6), mPlat, 0, 0.60, 0);
        addPart(spinCore, cylGeo(0.52, 0.02, 1.38, 6), mGlow, 0, -0.68, 0);
        const ring1 = addPart(g, torusGeo(0.82, 0.05, 8, 24), mGlow, 0, 1.65, 0, Math.PI / 2);
        g.userData = { spinCore, ring1 };
        return g;
      });
    }
    if (BOSS_SPECS[mt]) {
      const b = cloneBakedModel(`boss_${mt}`, () => buildBossUncached(mt, BOSS_SPECS[mt]));
      return tint ? applyBossTintClone(b, tint) : b;
    }
    const espec = ENEMY_SPECS[mt] || ENEMY_SPECS.empire;
    const e = cloneBakedModel(`enemy_${ENEMY_SPECS[mt] ? mt : 'empire'}`, () => buildEnemyUncached(mt, espec));
    return tint ? applyBossTintClone(e, tint) : e;
  }

  // ---------------------------------------------------------------------------
  // 8. High-Detail World Structures, Chests, Drones & Munitions
  // ---------------------------------------------------------------------------
  function createChestAAA(jackpot = false) {
    return cloneBakedModel(`chest_${jackpot ? 'jp' : 'std'}`, () => {
      const g = new THREE.Group();
      const bodyMat = getPbrMat(jackpot ? 0x881337 : 0x1e3a5f, { metal: 0.72, rough: 0.28, coat: 0.58, bump: 'armor' });
      const goldMat = COMMON_MATS.royalGold();
      const glowCol = jackpot ? 0xf43f5e : 0x38bdf8;
      const glowMat = getPbrMat(glowCol, { metal: 0.15, rough: 0.12, coat: 0.5, bump: 'none', emHex: glowCol, emInt: 2.8 });
      addPart(g, chamferBox(2.24, 1.28, 1.62, 0.08), bodyMat, 0, 0.68, 0);
      addPart(g, slopedArmorGeo(2.34, 0.44, 1.72, 0.24, 0.24, 0.06), goldMat, 0, 1.46, 0);
      addPart(g, chamferBox(0.46, 0.42, 1.78, 0.03), goldMat, 0, 1.18, 0);
      addPart(g, chamferBox(0.28, 0.24, 0.14, 0.02), glowMat, 0, 1.16, 0.90);
      for (const sx of [-0.96, 0.96]) {
        for (const sz of [-0.68, 0.68]) addPart(g, chamferBox(0.26, 1.38, 0.26, 0.03), COMMON_MATS.gunmetal(), sx, 0.72, sz);
      }
      const ring = addPart(g, new THREE.RingGeometry(1.75, 2.08, 32), glowMat, 0, 0.06, 0, -Math.PI / 2);
      g.userData = { spinners: [ring] };
      return g;
    });
  }

  function createAllyDroneAAA(isEvo = false) {
    return cloneBakedModel(`ally_drone_${isEvo ? 'evo' : 'base'}`, () => {
      const g = new THREE.Group();
      const mBody = getPbrMat(isEvo ? 0x0f172a : 0x1e293b, { metal: 0.78, rough: 0.24, coat: 0.6, bump: 'carbon' });
      const mTrim = isEvo ? COMMON_MATS.royalGold() : COMMON_MATS.chrome();
      const gCol = isEvo ? 0xf43f5e : 0x38bdf8;
      const mGlow = getPbrMat(gCol, { metal: 0.15, rough: 0.1, coat: 0.5, bump: 'none', emHex: gCol, emInt: 2.8 });
      const rotors = [];
      addPart(g, slopedArmorGeo(0.76, 0.28, 1.36, 0.48, 0.28, 0.03), mBody, 0, 0, 0);
      addPart(g, sphereGeo(0.18, 14, 12), mGlow, 0, -0.12, 0.36);
      for (const sx of [-0.22, 0.22]) addPart(g, lathedOrdnanceGeo('mbt', 0.68, 0.045), mTrim, sx, -0.08, 0.35);
      for (const sx of [-0.72, 0.72]) {
        for (const sz of [-0.52, 0.52]) {
          addPart(g, torusGeo(0.26, 0.035, 8, 18), mTrim, sx, 0.06, sz, Math.PI / 2);
          const prop = addPart(g, chamferBox(0.44, 0.02, 0.07, 0.004), mGlow, sx, 0.07, sz);
          rotors.push(prop);
        }
      }
      g.userData = { rotors };
      return g;
    });
  }

  // ---------------------------------------------------------------------------
  // 9. Binary glTF 2.0 (.GLB) PBR Exporter (Direct Unity URP & Blender 4.x Import!)
  // ---------------------------------------------------------------------------
  function exportGroupToGLB(rootGroup, assetName = 'SGR_Asset') {
    if (!rootGroup) return null;
    rootGroup.updateMatrixWorld(true);
    const invRoot = new THREE.Matrix4().copy(rootGroup.matrixWorld).invert();

    const materials = [];
    const matIndexMap = new Map();
    const meshes = [];
    const nodes = [];
    const accessors = [];
    const bufferViews = [];
    const binChunks = [];
    let byteOffset = 0;

    function pushAligned(typedArr, target) {
      const bytes = new Uint8Array(typedArr.buffer, typedArr.byteOffset, typedArr.byteLength);
      const pad = (4 - (bytes.byteLength % 4)) % 4;
      const bvIdx = bufferViews.length;
      const bv = { buffer: 0, byteOffset, byteLength: bytes.byteLength };
      if (target) bv.target = target;
      bufferViews.push(bv);
      binChunks.push(bytes);
      if (pad > 0) binChunks.push(new Uint8Array(pad));
      byteOffset += bytes.byteLength + pad;
      return bvIdx;
    }

    function getMatIdx(mat) {
      if (matIndexMap.has(mat)) return matIndexMap.get(mat);
      const col = mat.color ? [mat.color.r, mat.color.g, mat.color.b, mat.opacity !== undefined ? mat.opacity : 1.0] : [0.7, 0.7, 0.7, 1.0];
      const gMat = {
        name: mat.name || `Mat_${materials.length}`,
        pbrMetallicRoughness: {
          baseColorFactor: col,
          metallicFactor: mat.metalness !== undefined ? mat.metalness : 0.6,
          roughnessFactor: mat.roughness !== undefined ? mat.roughness : 0.35
        }
      };
      if (mat.emissive && (mat.emissiveIntensity || 0) > 0) {
        const s = Math.min(1, mat.emissiveIntensity * 0.5);
        gMat.emissiveFactor = [mat.emissive.r * s, mat.emissive.g * s, mat.emissive.b * s];
      }
      if (mat.transparent) gMat.alphaMode = 'BLEND';
      const idx = materials.length;
      materials.push(gMat);
      matIndexMap.set(mat, idx);
      return idx;
    }

    function serializeNode(obj, isRoot = false) {
      const node = { name: obj.name || `Node_${nodes.length}` };
      if (!isRoot) {
        if (obj.position.lengthSq() > 1e-8) node.translation = [obj.position.x, obj.position.y, obj.position.z];
        const q = obj.quaternion;
        if (Math.abs(q.x) > 1e-6 || Math.abs(q.y) > 1e-6 || Math.abs(q.z) > 1e-6 || Math.abs(q.w - 1) > 1e-6) {
          node.rotation = [q.x, q.y, q.z, q.w];
        }
        if (Math.abs(obj.scale.x - 1) > 1e-6 || Math.abs(obj.scale.y - 1) > 1e-6 || Math.abs(obj.scale.z - 1) > 1e-6) {
          node.scale = [obj.scale.x, obj.scale.y, obj.scale.z];
        }
      }
      if (obj.isMesh && obj.geometry && obj.geometry.attributes.position) {
        const g = obj.geometry;
        const pos = g.attributes.position;
        const norm = g.attributes.normal;
        const vCount = pos.count;
        const pArr = new Float32Array(vCount * 3);
        const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < vCount; i++) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          pArr[i * 3] = x; pArr[i * 3 + 1] = y; pArr[i * 3 + 2] = z;
          if (x < min[0]) min[0] = x; if (y < min[1]) min[1] = y; if (z < min[2]) min[2] = z;
          if (x > max[0]) max[0] = x; if (y > max[1]) max[1] = y; if (z > max[2]) max[2] = z;
        }
        const posBv = pushAligned(pArr, 34962);
        const posAcc = accessors.length;
        accessors.push({ bufferView: posBv, componentType: 5126, count: vCount, type: 'VEC3', min, max });

        const attrs = { POSITION: posAcc };
        if (norm) {
          const nArr = new Float32Array(vCount * 3);
          for (let i = 0; i < vCount; i++) {
            nArr[i * 3] = norm.getX(i); nArr[i * 3 + 1] = norm.getY(i); nArr[i * 3 + 2] = norm.getZ(i);
          }
          const nBv = pushAligned(nArr, 34962);
          const nAcc = accessors.length;
          accessors.push({ bufferView: nBv, componentType: 5126, count: vCount, type: 'VEC3' });
          attrs.NORMAL = nAcc;
        }

        const prim = { attributes: attrs, material: getMatIdx(Array.isArray(obj.material) ? obj.material[0] : obj.material) };
        if (g.index) {
          const use32 = vCount > 65535;
          const iArr = use32 ? new Uint32Array(g.index.count) : new Uint16Array(g.index.count);
          for (let i = 0; i < g.index.count; i++) iArr[i] = g.index.getX(i);
          const iBv = pushAligned(iArr, 34963);
          const iAcc = accessors.length;
          accessors.push({ bufferView: iBv, componentType: use32 ? 5125 : 5123, count: g.index.count, type: 'SCALAR' });
          prim.indices = iAcc;
        }
        const mIdx = meshes.length;
        meshes.push({ name: `${node.name}_Mesh`, primitives: [prim] });
        node.mesh = mIdx;
      }

      const myIdx = nodes.length;
      nodes.push(node);
      if (obj.children && obj.children.length) {
        const chIndices = [];
        for (const ch of obj.children) chIndices.push(serializeNode(ch, false));
        node.children = chIndices;
      }
      return myIdx;
    }

    const rootIdx = serializeNode(rootGroup, true);
    const gltf = {
      asset: { version: '2.0', generator: 'SteelGearRogue AAA Blender-Unity PBR Exporter' },
      scene: 0,
      scenes: [{ name: assetName, nodes: [rootIdx] }],
      nodes,
      meshes,
      materials,
      accessors,
      bufferViews,
      buffers: [{ byteLength: byteOffset }]
    };

    const jsonEncoder = new TextEncoder();
    const jsonBytesRaw = jsonEncoder.encode(JSON.stringify(gltf));
    const jsonPad = (4 - (jsonBytesRaw.byteLength % 4)) % 4;
    const jsonChunkLen = jsonBytesRaw.byteLength + jsonPad;
    const totalLen = 12 + 8 + jsonChunkLen + 8 + byteOffset;

    const glb = new ArrayBuffer(totalLen);
    const dv = new DataView(glb);
    const u8 = new Uint8Array(glb);

    // GLB Header (magic 'glTF' = 0x46546C67, version = 2, length = totalLen)
    dv.setUint32(0, 0x46546C67, true);
    dv.setUint32(4, 2, true);
    dv.setUint32(8, totalLen, true);

    // Chunk 0: JSON (0x4E4F534A)
    dv.setUint32(12, jsonChunkLen, true);
    dv.setUint32(16, 0x4E4F534A, true);
    u8.set(jsonBytesRaw, 20);
    for (let p = 0; p < jsonPad; p++) u8[20 + jsonBytesRaw.byteLength + p] = 0x20;

    // Chunk 1: BIN (0x004E4942)
    const binHeaderOff = 20 + jsonChunkLen;
    dv.setUint32(binHeaderOff, byteOffset, true);
    dv.setUint32(binHeaderOff + 4, 0x004E4942, true);
    let writePtr = binHeaderOff + 8;
    for (const chunk of binChunks) {
      u8.set(chunk, writePtr);
      writePtr += chunk.byteLength;
    }
    return new Blob([glb], { type: 'model/gltf-binary' });
  }

  // ---------------------------------------------------------------------------
  // 10. All 20 Biome Obstacles, Truss Bridge, POIs & 3D Munitions (Baked!)
  // ---------------------------------------------------------------------------
  function createBridgeAAA() {
    return cloneBakedModel('world_bridge_truss', () => {
      const g = new THREE.Group();
      const spanLen = 206;
      const halfW = 54;
      const deckMat = getPbrMat(0x475569, { metal: 0.65, rough: 0.42, coat: 0.30, bump: 'armor' });
      const girderMat = getPbrMat(0x1e293b, { metal: 0.80, rough: 0.32, coat: 0.35, bump: 'armor' });
      const railMat = getPbrMat(0xe09f3e, { metal: 0.85, rough: 0.24, coat: 0.65, bump: 'armor' });
      const beaconMat = getPbrMat(0x38bdf8, { metal: 0.15, rough: 0.12, coat: 0.5, bump: 'none', emHex: 0x38bdf8, emInt: 2.6 });

      // Beveled armored roadway deck + center lane plates + approach ramps
      addPart(g, chamferBox(halfW * 2, 6.5, spanLen, 0.8), deckMat, 0, -2.5, 0);
      for (let d = -3; d <= 3; d++) {
        addPart(g, chamferBox(3.4, 0.5, 16, 0.1), railMat, 0, 1.0, d * 26);
      }
      for (const sz of [-1, 1]) {
        addPart(g, chamferBox(halfW * 2 - 4, 5.5, 34, 0.6), girderMat, 0, -4.0, sz * (spanLen * 0.5 + 12), sz * 0.16, 0, 0);
      }
      // Left & Right Steel Bailey Truss Side-Girders + Bollards + Underwater Piers
      for (const sx of [-halfW + 3, halfW - 3]) {
        addPart(g, chamferBox(4.8, 3.2, spanLen - 4, 0.4), railMat, sx, 9.5, 0);
        addPart(g, chamferBox(5.6, 3.0, spanLen - 2, 0.4), girderMat, sx, 2.2, 0);
        for (let p = -3; p <= 3; p++) {
          const pz = p * 28;
          addPart(g, chamferBox(6.0, 10.5, 5.2, 0.4), girderMat, sx, 5.5, pz);
          if (Math.abs(p) === 3) addPart(g, sphereGeo(2.2, 12, 10), beaconMat, sx, 12.2, pz);
          if (p < 3) {
            addPart(g, chamferBox(3.2, 10.5, 2.6, 0.25), railMat, sx, 5.8, pz + 14, 0.72 * (p % 2 === 0 ? 1 : -1), 0, 0);
          }
        }
        for (const pz of [-58, 58]) {
          addPart(g, cylGeo(6.0, 8.2, 46, 16), girderMat, sx * 0.86, -24, pz);
        }
      }
      return g;
    });
  }

  function createPoiAAA(type = 'supply') {
    return cloneBakedModel(`world_poi_${type}`, () => {
      const g = new THREE.Group();
      const padMat = getPbrMat(0x243040, { metal: 0.72, rough: 0.36, coat: 0.35, bump: 'armor' });
      const glowCol = type === 'supply' ? 0x22c55e : (type === 'armory' ? 0xf59e0b : (type === 'shrine' ? 0xc084fc : 0x38bdf8));
      const glowMat = getPbrMat(glowCol, { metal: 0.15, rough: 0.12, coat: 0.5, bump: 'none', emHex: glowCol, emInt: 2.9 });
      addPart(g, cylGeo(3.4, 3.8, 0.48, 12), padMat, 0, 0.24, 0);
      const ring = addPart(g, new THREE.RingGeometry(3.65, 4.28, 32), glowMat, 0, 0.09, 0, -Math.PI / 2);
      const rotors = [];
      if (type === 'supply') {
        const crateMat = getPbrMat(0x166534, { metal: 0.48, rough: 0.36, coat: 0.50, bump: 'armor' });
        addPart(g, chamferBox(2.1, 1.42, 1.75, 0.08), crateMat, -0.25, 1.18, 0);
        addPart(g, chamferBox(1.15, 0.95, 1.15, 0.06), COMMON_MATS.gunmetal(), 1.15, 0.95, 0.45, 0, 0.35, 0);
        addPart(g, chamferBox(1.12, 0.22, 0.30, 0.02), glowMat, -0.25, 1.94, 0);
        addPart(g, chamferBox(0.30, 0.22, 1.12, 0.02), glowMat, -0.25, 1.94, 0);
      } else if (type === 'armory') {
        // Tactical Overdrive Armory: Twin Missile Ordnance Racks + Spinning Ammo Core
        const rackMat = getPbrMat(0x7c2d12, { metal: 0.76, rough: 0.28, coat: 0.52, bump: 'armor' });
        for (const sx of [-1.25, 1.25]) {
          addPart(g, chamferBox(0.86, 2.25, 1.24, 0.06), rackMat, sx, 1.55, 0, 0, 0, sx * -0.10);
          for (const mz of [-0.32, 0.32]) {
            addPart(g, cylGeo(0.05, 0.16, 1.65, 12), COMMON_MATS.chrome(), sx, 2.55, mz);
            addPart(g, cylGeo(0.01, 0.16, 0.42, 10), glowMat, sx, 3.55, mz);
          }
        }
        const corePivot = new THREE.Group();
        corePivot.position.set(0, 2.35, 0);
        g.add(corePivot);
        addPart(corePivot, new THREE.OctahedronGeometry(0.68, 0), glowMat, 0, 0, 0);
        addPart(corePivot, torusGeo(1.05, 0.08, 8, 24), COMMON_MATS.royalGold(), 0, 0, 0, Math.PI / 3);
        rotors.push(corePivot);
      } else if (type === 'shrine') {
        // Ancient Dimensional Sanctuary Shrine: 4 Runic Obelisks + Levitating Crystal Altar
        const obMat = getPbrMat(0x312e81, { metal: 0.65, rough: 0.22, coat: 0.78, bump: 'chitin' });
        for (let k = 0; k < 4; k++) {
          const ka = (k * Math.PI) / 2 + Math.PI / 4;
          addPart(g, cylGeo(0.16, 0.36, 2.95, 6), obMat, Math.cos(ka) * 2.15, 1.72, Math.sin(ka) * 2.15, 0, -ka, 0.10);
          addPart(g, chamferBox(0.12, 1.95, 0.14, 0.02), glowMat, Math.cos(ka) * 1.98, 1.72, Math.sin(ka) * 1.98);
        }
        const altarPivot = new THREE.Group();
        altarPivot.position.set(0, 2.75, 0);
        g.add(altarPivot);
        addPart(altarPivot, new THREE.OctahedronGeometry(0.86, 0), glowMat, 0, 0, 0);
        addPart(altarPivot, torusGeo(1.38, 0.07, 8, 28), COMMON_MATS.royalGold(), 0, 0, 0, Math.PI / 2);
        rotors.push(altarPivot);
      } else {
        addPart(g, cylGeo(0.32, 0.58, 3.15, 12), COMMON_MATS.gunmetal(), 0, 1.82, 0);
        const dishPivot = new THREE.Group();
        dishPivot.position.set(0, 3.48, 0);
        g.add(dishPivot);
        addPart(dishPivot, chamferBox(2.45, 0.88, 0.22, 0.04), COMMON_MATS.chrome(), 0, 0, 0, -0.28, 0, 0);
        addPart(dishPivot, chamferBox(2.10, 0.16, 0.28, 0.02), glowMat, 0, 0, 0.04, -0.28, 0, 0);
        rotors.push(dishPivot);
      }
      g.userData = { spinners: [ring], rotors };
      return g;
    });
  }

  function createEnvObjectAAA(type = 'rock') {
    return cloneBakedModel(`env_${type}`, () => {
      const g = new THREE.Group();
      const mStone = getPbrMat(0x525860, { metal: 0.12, rough: 0.82, coat: 0.08, bump: 'chitin' });
      const mDarkStone = getPbrMat(0x333840, { metal: 0.16, rough: 0.86, coat: 0.05, bump: 'chitin' });
      const mSteel = COMMON_MATS.gunmetal();
      const mGold = COMMON_MATS.royalGold();
      const mCyan = getPbrMat(0x22d3ee, { metal: 0.15, rough: 0.12, coat: 0.6, bump: 'none', emHex: 0x06b6d4, emInt: 2.6 });
      const mOrange = getPbrMat(0xf97316, { metal: 0.15, rough: 0.12, coat: 0.5, bump: 'none', emHex: 0xea580c, emInt: 2.8 });

      if (type === 'rock') {
        addPart(g, new THREE.DodecahedronGeometry(1.45, 1), mStone, 0, 0.95, 0, 0.2, 0.4, 0.1, 1.25, 0.88, 1.1);
        addPart(g, new THREE.DodecahedronGeometry(0.92, 1), mDarkStone, 0.95, 0.58, 0.55, 0.5, 0.1, 0.3, 1.1, 0.78, 1.0);
        addPart(g, new THREE.DodecahedronGeometry(0.74, 0), mStone, -0.88, 0.48, -0.45);
      } else if (type === 'czech') {
        for (const [rx, ry, rz] of [[0.62, 0.2, 0.62], [-0.62, 0.5, 0.62], [0, 0.9, -0.78]]) {
          addPart(g, chamferBox(0.28, 2.75, 0.28, 0.03), mSteel, 0, 1.05, 0, rx, ry, rz);
        }
        addPart(g, chamferBox(0.62, 0.62, 0.62, 0.05), mGold, 0, 1.05, 0);
      } else if (type === 'bunker') {
        addPart(g, slopedArmorGeo(3.25, 1.45, 2.85, 0.52, 0.42, 0.08), mStone, 0, 0.72, 0);
        addPart(g, chamferBox(2.15, 0.26, 0.24, 0.02), COMMON_MATS.darkSteel(), 0, 0.98, 1.32);
        addPart(g, cylGeo(0.58, 0.72, 0.38, 14), mSteel, -0.55, 1.56, -0.35);
      } else if (type === 'silo') {
        addPart(g, cylGeo(1.32, 1.42, 3.25, 22), mSteel, 0, 1.62, 0);
        addPart(g, sphereGeo(1.32, 20, 12), mGold, 0, 3.25, 0, 0, 0, 0, 1, 0.45, 1);
        addPart(g, torusGeo(1.36, 0.07, 8, 24), mOrange, 0, 2.35, 0, Math.PI / 2);
      } else if (type === 'crate') {
        addPart(g, chamferBox(1.85, 1.35, 1.45, 0.06), getPbrMat(0x365314, { metal: 0.45, rough: 0.42, coat: 0.35, bump: 'armor' }), -0.25, 0.68, 0);
        addPart(g, chamferBox(1.25, 1.05, 1.25, 0.05), mGold, 0.65, 0.52, 0.62, 0, 0.35, 0);
      } else if (type === 'ruin') {
        addPart(g, chamferBox(2.65, 2.15, 0.44, 0.04), mStone, 0, 1.08, 0);
        addPart(g, chamferBox(0.44, 1.65, 2.10, 0.04), mDarkStone, -1.12, 0.82, 0.85);
        for (let r = -2; r <= 2; r++) addPart(g, cylGeo(0.035, 0.035, 0.75, 8), mSteel, r * 0.45, 2.38, 0);
      } else if (type === 'foundry' || type === 'lava_vent') {
        addPart(g, cylGeo(1.05, 1.68, 2.15, 16), mDarkStone, 0, 1.08, 0);
        addPart(g, cylGeo(0.78, 0.78, 0.32, 16), mOrange, 0, 2.08, 0);
      } else if (type === 'pine_tree' || type === 'jungle_tree') {
        const trunkM = getPbrMat(0x4a3222, { metal: 0.05, rough: 0.88, coat: 0.05, bump: 'chitin' });
        const leafM = getPbrMat(type === 'jungle_tree' ? 0x15803d : 0x166534, { metal: 0.06, rough: 0.72, coat: 0.18, bump: 'chitin' });
        addPart(g, cylGeo(0.22, 0.36, 1.85, 12), trunkM, 0, 0.92, 0);
        for (let t = 0; t < 3; t++) {
          addPart(g, cylGeo(0.06, 1.42 - t * 0.28, 1.35, 12), leafM, 0, 1.95 + t * 0.82, 0);
        }
      } else if (type === 'cactus') {
        const cacM = getPbrMat(0x15803d, { metal: 0.08, rough: 0.65, coat: 0.25, bump: 'chitin' });
        addPart(g, cylGeo(0.32, 0.36, 2.85, 14), cacM, 0, 1.42, 0);
        addPart(g, taperedSplineGeo('cac_arm_l', [[-0.25, 1.25, 0], [-0.95, 1.35, 0], [-0.95, 2.25, 0]], 0.22, 0.18), cacM);
        addPart(g, taperedSplineGeo('cac_arm_r', [[0.25, 1.65, 0], [0.88, 1.75, 0], [0.88, 2.45, 0]], 0.20, 0.16), cacM);
      } else if (type === 'dead_tree' || type === 'dino_fossil') {
        const boneM = type === 'dino_fossil' ? COMMON_MATS.ivoryFang() : getPbrMat(0x3f2e21, { metal: 0.05, rough: 0.88, coat: 0.05, bump: 'chitin' });
        for (let i = -2; i <= 2; i++) {
          addPart(g, taperedSplineGeo(`rib_${type}_${i}`, [[0, 0.1, i * 0.55], [0.95, 1.35, i * 0.55], [0.25, 1.95, i * 0.55]], 0.16, 0.04), boneM);
        }
      } else if (type === 'ice_crystal') {
        const iceM = getPbrMat(0x7dd3fc, { metal: 0.35, rough: 0.08, coat: 0.96, bump: 'none', emHex: 0x0284c7, emInt: 1.1, opacity: 0.88 });
        for (const [ox, oz, h, rz] of [[0, 0, 3.1, 0], [0.65, 0.35, 2.1, -0.28], [-0.62, -0.32, 2.3, 0.26]]) {
          addPart(g, cylGeo(0.04, 0.56, h, 6), iceM, ox, h * 0.48, oz, 0, 0, rz);
        }
      } else if (type === 'hive_pod') {
        const podM = getPbrMat(0x4c1d3d, { metal: 0.22, rough: 0.24, coat: 0.82, bump: 'chitin' });
        const bioG = getPbrMat(0xa3e635, { metal: 0.15, rough: 0.12, coat: 0.6, bump: 'none', emHex: 0x84cc16, emInt: 2.6 });
        addPart(g, sphereGeo(1.18, 18, 14), podM, 0, 1.15, 0, 0, 0, 0, 1.0, 1.35, 1.0);
        addPart(g, sphereGeo(0.62, 14, 12), bioG, 0, 2.15, 0);
      } else if (type === 'warp_gate' || type === 'dyson_node' || type === 'cyber_tower' || type === 'monolith' || type === 'spire') {
        const obsM = getPbrMat(0x131824, { metal: 0.86, rough: 0.20, coat: 0.70, bump: 'carbon' });
        addPart(g, cylGeo(0.32, 0.88, 3.65, 6), obsM, 0, 1.82, 0);
        addPart(g, torusGeo(1.18, 0.08, 10, 28), mCyan, 0, 2.45, 0, type === 'warp_gate' ? 0 : Math.PI / 2);
        addPart(g, new THREE.OctahedronGeometry(0.46, 0), mGold, 0, 3.85, 0);
      } else {
        addPart(g, chamferBox(1.8, 1.6, 1.8, 0.08), mStone, 0, 0.8, 0);
      }
      return g;
    });
  }

  function createHomingMissileAAA(boosted = false) {
    return cloneBakedModel(`mun_missile_${boosted ? 1 : 0}`, () => {
      const g = new THREE.Group();
      const bodyM = boosted ? COMMON_MATS.royalGold() : COMMON_MATS.chrome();
      const finM = getPbrMat(0xdc2626, { metal: 0.72, rough: 0.28, coat: 0.5, bump: 'none' });
      const glowM = getPbrMat(0xf97316, { metal: 0.1, rough: 0.1, coat: 0, bump: 'none', emHex: 0xf97316, emInt: 3.0 });
      addPart(g, cylGeo(0.16, 0.16, 1.35, 14), bodyM, 0, 0, 0, Math.PI / 2);
      addPart(g, cylGeo(0.01, 0.16, 0.48, 14), finM, 0, 0, 0.91, Math.PI / 2);
      for (let f = 0; f < 4; f++) {
        const a = (f * Math.PI) / 2;
        addPart(g, chamferBox(0.46, 0.04, 0.36, 0.008), finM, Math.cos(a) * 0.20, Math.sin(a) * 0.20, -0.46, 0, 0, a);
      }
      addPart(g, cylGeo(0.13, 0.01, 0.55, 10), glowM, 0, 0, -0.92, Math.PI / 2);
      return g;
    });
  }

  function createTacticalMineAAA(isEvo = false) {
    return cloneBakedModel(`mun_mine_${isEvo ? 1 : 0}`, () => {
      const g = new THREE.Group();
      const mBase = COMMON_MATS.gunmetal();
      const gCol = isEvo ? 0xf43f5e : 0xfacc15;
      const mGlow = getPbrMat(gCol, { metal: 0.15, rough: 0.1, coat: 0.5, bump: 'none', emHex: gCol, emInt: 2.8 });
      addPart(g, cylGeo(0.56, 0.68, 0.24, 16), mBase, 0, 0.12, 0);
      addPart(g, sphereGeo(0.22, 12, 10), mGlow, 0, 0.26, 0);
      for (let p = 0; p < 6; p++) {
        const a = (p * Math.PI) / 3;
        addPart(g, chamferBox(0.14, 0.10, 0.28, 0.02), COMMON_MATS.royalGold(), Math.cos(a) * 0.64, 0.10, Math.sin(a) * 0.64, 0, -a, 0);
      }
      return g;
    });
  }

  window.SGR_BLENDER_AAA = {
    ensureStudioEnvironment,
    getChassisPbrPalette,
    createChassisById: createChassisAAA,
    createSGR00Tank: (mode = 'siege', masterFlags = 0, evoTier = 0) => createChassisAAA('vanguard', mode, masterFlags, evoTier),
    createSharkTank: (masterFlags = 0, evoTier = 0) => createChassisAAA('shark', 'cannon', masterFlags, evoTier),
    createSpecialtyChassis: (chassisId, masterFlags = 0, evoTier = 0) => createChassisAAA(chassisId, 'cannon', masterFlags, evoTier),
    createPilot3D: createPilotAAA,
    applyEquippedWeaponBarrel: applyEquippedWeaponBarrelAAA,
    createEnemyOrBossModel: createEnemyOrBossAAA,
    createEmpireTank: () => createEnemyOrBossAAA('empire'),
    createPrismDrone: () => createEnemyOrBossAAA('prism'),
    createNemesisBoss: () => createEnemyOrBossAAA('nemesis'),
    createSentinelBoss: () => createEnemyOrBossAAA('sentinel'),
    createArchonBoss: () => createEnemyOrBossAAA('archon'),
    createPrismPylon: () => createEnemyOrBossAAA('pylon'),
    createBridge3D: createBridgeAAA,
    createChest3D: createChestAAA,
    createPoi3D: createPoiAAA,
    createEnvObject: createEnvObjectAAA,
    createAllyDrone: createAllyDroneAAA,
    createHomingMissile3D: createHomingMissileAAA,
    createTacticalMine: createTacticalMineAAA,
    exportGroupToGLB
  };
})();
