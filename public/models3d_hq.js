(() => {
  if (!window.THREE) {
    console.warn('THREE.js not loaded — falling back to 2D renderer.');
    return;
  }
  const THREE = window.THREE;

  // ===========================================================================
  // 0. Infinite 3D Elevation Heightfield, Broad Mountain Ranges, Mesas, Canyons
  //    & Flowing Rivers (Zero World Bounds: -∞ .. +∞)
  // ===========================================================================
  const RIVER_BAND_SPACING = 2850;
  const BRIDGE_SPACING = 2280;
  const BRIDGE_HALF_W = 54;
  const RIVER_HALF_W = 86;

  function hash2(ix, iy, seed = 1337) {
    let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed | 0, 1442695041);
    n = (n ^ (n >>> 13)) | 0;
    n = Math.imul(n, 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  function smoothstep(t) {
    return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  }

  function valueNoise2D(x, y, scale, seed = 1337) {
    const sx = x / scale;
    const sy = y / scale;
    const ix = Math.floor(sx);
    const iy = Math.floor(sy);
    const fx = smoothstep(sx - ix);
    const fy = smoothstep(sy - iy);
    const a = hash2(ix, iy, seed);
    const b = hash2(ix + 1, iy, seed);
    const c = hash2(ix, iy + 1, seed);
    const d = hash2(ix + 1, iy + 1, seed);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }

  function getRiverY(x, seed = 1337, bandIdx = 0) {
    const base = bandIdx * RIVER_BAND_SPACING + 420;
    const p1 = (seed % 97) * 0.13 + bandIdx * 1.7;
    const p2 = (seed % 53) * 0.21 - bandIdx * 0.9;
    return base + Math.sin(x * 0.00046 + p1 * 1.65) * 320 + Math.sin(x * 0.00145 + p1) * 220 + Math.sin(x * 0.0033 + p2) * 85;
  }

  function getRiverSlope(x, seed = 1337, bandIdx = 0) {
    const p1 = (seed % 97) * 0.13 + bandIdx * 1.7;
    const p2 = (seed % 53) * 0.21 - bandIdx * 0.9;
    return Math.cos(x * 0.00046 + p1 * 1.65) * 320 * 0.00046 + Math.cos(x * 0.00145 + p1) * 220 * 0.00145 + Math.cos(x * 0.0033 + p2) * 85 * 0.0033;
  }

  const BRIDGE_SPAN_HALF = RIVER_HALF_W + 58;

  function getNearestRiverInfo(x, y, seed = 1337) {
    const approxBand = Math.round((y - 420) / RIVER_BAND_SPACING);
    let bestDist = Infinity;
    let bestBand = approxBand;
    let bestRy = 0;
    let bestSlope = 0;
    for (let b = approxBand - 1; b <= approxBand + 1; b++) {
      const ry = getRiverY(x, seed, b);
      const sl = getRiverSlope(x, seed, b);
      const perpDist = Math.abs(y - ry) / Math.hypot(1, sl);
      if (perpDist < bestDist) {
        bestDist = perpDist;
        bestBand = b;
        bestRy = ry;
        bestSlope = sl;
      }
    }
    const bridgeIdx = Math.round(x / BRIDGE_SPACING);
    const bridgeX = bridgeIdx * BRIDGE_SPACING;
    const bridgeY = getRiverY(bridgeX, seed, bestBand);
    const bSlope = getRiverSlope(bridgeX, seed, bestBand);
    const invLen = 1 / Math.hypot(1, bSlope);
    const cosT = invLen;
    const sinT = bSlope * invLen;
    const dx = x - bridgeX;
    const dy = y - bridgeY;
    const bridgeLocalX = dx * cosT + dy * sinT;
    const bridgeLocalZ = -dx * sinT + dy * cosT;
    const onBridge = Math.abs(bridgeLocalX) < BRIDGE_HALF_W && Math.abs(bridgeLocalZ) < BRIDGE_SPAN_HALF;
    return {
      dist: bestDist,
      bandIdx: bestBand,
      riverY: bestRy,
      slope: bestSlope,
      inRiver: bestDist < RIVER_HALF_W && !onBridge,
      onBridge,
      bridgeX,
      bridgeY,
      bridgeIdx,
      bridgeLocalX,
      bridgeLocalZ
    };
  }

  // ===========================================================================
  // 8-Case Seamless Warped-Voronoi Stitched Open-World Atlas (Zero Seams!)
  // ===========================================================================
  const REGION_CELL_SIZE = 1620;
  const REGION_BLEND_WIDTH = 290;
  const OPEN_WORLD_CASES = [
    { idx: 0, id: 'highway_cross',      name: '중앙 전술 교차로',     poi: 'supply', desc: '포장 전술 고속도로 교차망 · 도로 주행 시 기동력 증가' },
    { idx: 1, id: 'trench_fortress',    name: '참호 방어선 성루',     poi: 'armory', desc: '대전차 참호 회랑 & 포병 벙커 진지 · 화력 무기고 배치' },
    { idx: 2, id: 'impact_caldera',     name: '운석 칼데라 분화구',   poi: 'radar',  desc: '원형 분화구 외벽 & 중앙 고밀도 코어 분지' },
    { idx: 3, id: 'mesa_canyon',        name: '계단식 고원 협곡문',   poi: 'supply', desc: '3단 계단식 고지대 & S자 협곡 돌파 회랑' },
    { idx: 4, id: 'industrial_grid',    name: '중공업 제련 시가지',   poi: 'armory', desc: '격자형 콘크리트 시가지 대로 & 제련소 블록' },
    { idx: 5, id: 'monolith_sanctuary', name: '고대 환상열석 성역',   poi: 'shrine', desc: '원형 의식 제단 & 4방위 진입로 · 차원 수호 성역 배치' },
    { idx: 6, id: 'crescent_oasis',     name: '초승달 오아시스 유역', poi: 'supply', desc: '초승달 석호 수역 & 중앙 육교 방조제' },
    { idx: 7, id: 'dragon_ridge',       name: '용의 등뼈 산맥고개',   poi: 'shrine', desc: '거대 대각선 산맥 능선 & 지그재그 안부 고개' }
  ];

  const _RING8_DIRS = [
    [-1, -1], [0, -1], [1, -1],
    [-1,  0],          [1,  0],
    [-1,  1], [0,  1], [1,  1]
  ];
  const _RING8_CASES = [1, 3, 5, 2, 4, 6, 7, 2];

  function _getCellCaseAndCenter(gx, gy, s, outObj) {
    if (gx === 0 && gy === 0) {
      outObj.cx = 0; outObj.cy = 0; outObj.caseIdx = 0;
      return;
    }
    const jx = 0.24 + hash2(gx, gy, s + 709) * 0.52;
    const jy = 0.24 + hash2(gx, gy, s + 727) * 0.52;
    outObj.cx = (gx + jx) * REGION_CELL_SIZE;
    outObj.cy = (gy + jy) * REGION_CELL_SIZE;
    if (Math.abs(gx) <= 1 && Math.abs(gy) <= 1) {
      for (let k = 0; k < 8; k++) {
        if (_RING8_DIRS[k][0] === gx && _RING8_DIRS[k][1] === gy) {
          const rot = (Math.abs(s) * 3) % 7;
          outObj.caseIdx = ((_RING8_CASES[k] - 1 + rot) % 7) + 1;
          return;
        }
      }
    }
    const shift = (Math.abs(s) * 5) & 7;
    const jitterBit = hash2(gx, gy, s + 743) < 0.5 ? 0 : 1;
    outObj.caseIdx = (((gx * 2 + gy * 5 + jitterBit + shift) % 8) + 8) % 8;
  }

  const _cellTmp = { cx: 0, cy: 0, caseIdx: 0 };
  const _blendScratch = {
    c1: 0, cx1: 0, cy1: 0, gx1: 0, gy1: 0, w1: 1,
    c2: 0, cx2: 0, cy2: 0, gx2: 0, gy2: 0, w2: 0
  };

  function _computeRegionBlend(x, y, s, out) {
    const wx = x + (valueNoise2D(x, y, 680, s + 911) - 0.5) * 275;
    const wy = y + (valueNoise2D(x, y, 680, s + 929) - 0.5) * 275;
    const gx0 = Math.floor(wx / REGION_CELL_SIZE);
    const gy0 = Math.floor(wy / REGION_CELL_SIZE);
    let d1 = 1e9, d2 = 1e9;
    for (let dy = -1; dy <= 1; dy++) {
      const gy = gy0 + dy;
      for (let dx = -1; dx <= 1; dx++) {
        const gx = gx0 + dx;
        _getCellCaseAndCenter(gx, gy, s, _cellTmp);
        const dist = Math.hypot(wx - _cellTmp.cx, wy - _cellTmp.cy);
        if (dist < d1) {
          d2 = d1;
          out.c2 = out.c1; out.cx2 = out.cx1; out.cy2 = out.cy1; out.gx2 = out.gx1; out.gy2 = out.gy1;
          d1 = dist;
          out.c1 = _cellTmp.caseIdx; out.cx1 = _cellTmp.cx; out.cy1 = _cellTmp.cy; out.gx1 = gx; out.gy1 = gy;
        } else if (dist < d2) {
          d2 = dist;
          out.c2 = _cellTmp.caseIdx; out.cx2 = _cellTmp.cx; out.cy2 = _cellTmp.cy; out.gx2 = gx; out.gy2 = gy;
        }
      }
    }
    const edge = d2 - d1;
    if (edge >= REGION_BLEND_WIDTH) {
      out.w1 = 1.0; out.w2 = 0.0;
    } else {
      const t = smoothstep(edge / REGION_BLEND_WIDTH);
      out.w1 = 0.5 + 0.5 * t;
      out.w2 = 1.0 - out.w1;
    }
    return out;
  }

  const _caseOut1 = { h: 8, road: 0, tint: 0, allowWater: false };
  const _caseOut2 = { h: 8, road: 0, tint: 0, allowWater: false };

  // tint codes: 0=default, 1=road/asphalt, 2=caldera_scorch, 3=concrete_plaza, 4=sanctuary_rune
  function _evalSingleCaseProfile(caseIdx, x, y, cx, cy, s, hillsRaw, out) {
    const dx = x - cx;
    const dy = y - cy;
    out.road = 0;
    out.tint = 0;
    out.allowWater = false;

    if (caseIdx === 0) {
      // Case 0: Tactical Highway Crossroads (+ Asphalt Roads & Gentle Berms)
      const roadDist = Math.min(Math.abs(dx), Math.abs(dy));
      const hubDist = Math.hypot(dx, dy);
      const rMask = Math.max(1 - smoothstep((roadDist - 54) / 36), 1 - smoothstep((hubDist - 125) / 48));
      const cornerBerm = smoothstep((roadDist - 135) / 140) * Math.max(0, (valueNoise2D(x, y, 420, s + 43) - 0.35) * 32);
      const plainH = Math.max(3.5, 7.6 + hillsRaw * 0.65 + cornerBerm);
      out.h = plainH * (1 - rMask) + 9.5 * rMask;
      out.road = rMask;
      out.tint = rMask > 0.45 ? 1 : 0;
    } else if (caseIdx === 1) {
      // Case 1: Fortified Trench & Artillery Rampart Line
      const ang = ((gxHashAngle(cx, cy, s)) * 0.65) - 0.32;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const ux = dx * ca - dy * sa;
      const uy = dx * sa + dy * ca;
      const chevronY = uy + Math.abs((ux % 460) - 230) * 0.28;
      const band = Math.sin(chevronY * 0.0175);
      const breach = 1 - smoothstep((Math.abs(((ux + 190) % 380 + 380) % 380 - 190) - 46) / 36);
      const centerPocket = 1 - smoothstep((Math.hypot(dx, dy) - 130) / 70);
      let h = 8.0 + hillsRaw * 0.35;
      if (band > 0.15) {
        const rampart = smoothstep((band - 0.15) / 0.55) * 38 * (1 - breach * 0.86) * (1 - centerPocket * 0.85);
        h += rampart;
      } else if (band < -0.20) {
        const trench = smoothstep((-0.20 - band) / 0.50) * 5.2 * (1 - centerPocket);
        h = Math.max(2.8, h - trench);
        out.tint = 2;
      }
      if (breach > 0.4 || centerPocket > 0.4) { out.road = Math.max(breach, centerPocket) * 0.7; }
      out.h = Math.max(2.8, h);
    } else if (caseIdx === 2) {
      // Case 2: Impact Caldera Crater Basin (Raised Jagged Rim + 3 Breach Gates + Glowing Core Mound)
      const r = Math.hypot(dx, dy);
      const th = Math.atan2(dy, dx);
      const wob = 1 + 0.07 * Math.sin(th * 3 + 0.7) + 0.05 * Math.cos(th * 5 - 1.1);
      const rw = r * wob;
      const gateCos = Math.cos(th * 3 + (cx * 0.001));
      const gateMask = smoothstep((gateCos - 0.72) / 0.22);
      let h = 7.5 + hillsRaw * 0.45;
      if (rw < 540) {
        const rimT = Math.exp(-Math.pow((rw - 415) / 82, 2));
        const basinT = 1 - smoothstep((rw - 285) / 85);
        const coreT = 1 - smoothstep(rw / 96);
        h = h * (1 - basinT) + 3.8 * basinT + rimT * 54 * (1 - gateMask * 0.84) + coreT * 21;
        if (rw < 390) out.tint = 2;
        if (coreT > 0.35) out.tint = 4;
      }
      out.h = Math.max(2.8, h);
    } else if (caseIdx === 3) {
      // Case 3: Terraced Mesa Citadel & S-Curve Canyon Pass
      const passOffset = Math.sin(dy * 0.0044 + (cx * 0.001)) * 145;
      const passDist = Math.abs(dx - passOffset);
      const passMask = 1 - smoothstep((passDist - 68) / 52);
      const rawMesa = valueNoise2D(x * 0.9, y * 0.9, 440, s + 83) * 0.65 + (1 - smoothstep((Math.hypot(dx, dy) - 220) / 480)) * 0.45;
      let stepH = 8.0;
      if (rawMesa > 0.36) stepH += smoothstep((rawMesa - 0.36) / 0.10) * 24;
      if (rawMesa > 0.56) stepH += smoothstep((rawMesa - 0.56) / 0.10) * 26;
      if (rawMesa > 0.75) stepH += smoothstep((rawMesa - 0.75) / 0.09) * 24;
      out.h = Math.max(3.0, (stepH + hillsRaw * 0.25) * (1 - passMask) + 7.8 * passMask);
      out.road = passMask;
      if (passMask > 0.45) out.tint = 1;
    } else if (caseIdx === 4) {
      // Case 4: Industrial Foundry & Urban 3x3 Street Grid
      const inTown = 1 - smoothstep((Math.max(Math.abs(dx), Math.abs(dy)) - 520) / 180);
      const gxMod = Math.abs(((dx + 155) % 310 + 310) % 310 - 155);
      const gyMod = Math.abs(((dy + 155) % 310 + 310) % 310 - 155);
      const streetDist = Math.min(gxMod, gyMod);
      const streetMask = (1 - smoothstep((streetDist - 46) / 22)) * inTown;
      const padH = 14.6;
      const streetH = 9.2;
      const urbanH = padH * (1 - streetMask) + streetH * streetMask;
      const outerH = Math.max(3.2, 8.2 + hillsRaw * 0.6);
      out.h = outerH * (1 - inTown) + urbanH * inTown;
      out.road = streetMask;
      out.tint = streetMask > 0.45 ? 1 : (inTown > 0.45 ? 3 : 0);
    } else if (caseIdx === 5) {
      // Case 5: Ancient Monolith Ring & 4-Causeway Dimensional Sanctuary
      const r = Math.hypot(dx, dy);
      const daisMask = 1 - smoothstep((r - 305) / 75);
      const causewayDist = Math.min(Math.abs(dx), Math.abs(dy));
      const causewayMask = (1 - smoothstep((causewayDist - 54) / 34)) * (1 - smoothstep((r - 560) / 90));
      const rampElev = 8.5 + (1 - smoothstep((r - 290) / 260)) * 19.0;
      const baseH = Math.max(3.4, 7.2 + hillsRaw * 0.5);
      let h = baseH * (1 - daisMask) + 27.5 * daisMask;
      if (causewayMask > 0.01 && r >= 290) {
        h = h * (1 - causewayMask) + Math.min(27.5, rampElev) * causewayMask;
      }
      out.h = h;
      out.road = Math.max(causewayMask * 0.85, daisMask * 0.4);
      const ringBand = Math.abs(r - 150) < 18 || Math.abs(r - 275) < 18;
      out.tint = (daisMask > 0.5 && ringBand) ? 4 : (daisMask > 0.5 ? 3 : 0);
    } else if (caseIdx === 6) {
      // Case 6: Crescent Oasis Lagoon & Central Stone Causeway Land-Bridge
      const rMain = Math.hypot(dx + 35, dy - 20);
      const rCut = Math.hypot(dx - 135, dy + 85);
      const lagoonRaw = (1 - smoothstep((rMain - 330) / 105)) * smoothstep((rCut - 145) / 110);
      const causewayDist = Math.abs(dy * 0.94 - dx * 0.34);
      const causewayMask = (1 - smoothstep((causewayDist - 56) / 36)) * (1 - smoothstep((rMain - 460) / 90));
      const duneH = Math.max(3.5, 9.5 + hillsRaw * 0.75 + smoothstep((rMain - 350) / 160) * 14);
      let h = duneH * (1 - lagoonRaw) + (-11.6) * lagoonRaw;
      h = h * (1 - causewayMask) + 10.4 * causewayMask;
      out.h = h;
      out.allowWater = lagoonRaw > 0.25 && causewayMask < 0.4;
      out.road = causewayMask;
      out.tint = causewayMask > 0.45 ? 1 : 0;
    } else {
      // Case 7: Dragon-Spine Serrated Mountain Ridge & Twin Switchback Saddle Passes
      const spineX = dx * 0.72 + dy * 0.69 + Math.sin((dx - dy) * 0.0042) * 92;
      const along = -dx * 0.69 + dy * 0.72;
      const spineDist = Math.abs(spineX);
      const pass1 = 1 - smoothstep((Math.abs(along - 245) - 64) / 48);
      const pass2 = 1 - smoothstep((Math.abs(along + 245) - 64) / 48);
      const passMask = Math.max(pass1, pass2);
      const serration = 0.82 + 0.18 * Math.abs(Math.sin(along * 0.016));
      const ridgeH = (1 - smoothstep(spineDist / 335)) * 102 * serration * (1 - passMask * 0.88);
      const baseH = Math.max(3.4, 8.2 + hillsRaw * 0.7);
      out.h = baseH + ridgeH;
      out.road = passMask * (1 - smoothstep(spineDist / 340)) * 0.8;
      if (out.road > 0.45) out.tint = 1;
    }
  }

  function gxHashAngle(cx, cy, s) {
    return hash2(Math.round(cx * 0.01), Math.round(cy * 0.01), s + 577) * Math.PI;
  }

  function getRegionAt(x, y, seed = 1337) {
    const s = seed || 1337;
    const b = _computeRegionBlend(x, y, s, _blendScratch);
    const meta = OPEN_WORLD_CASES[b.c1] || OPEN_WORLD_CASES[0];
    return {
      caseIdx: b.c1,
      id: meta.id,
      name: meta.name,
      poi: meta.poi,
      desc: meta.desc,
      cx: b.cx1,
      cy: b.cy1,
      gx: b.gx1,
      gy: b.gy1,
      blendWeight: b.w1
    };
  }

  function getRegionSitesNear(x, y, range = 2200, seed = 1337) {
    const s = seed || 1337;
    const sites = [];
    const minGx = Math.floor((x - range) / REGION_CELL_SIZE) - 1;
    const maxGx = Math.ceil((x + range) / REGION_CELL_SIZE) + 1;
    const minGy = Math.floor((y - range) / REGION_CELL_SIZE) - 1;
    const maxGy = Math.ceil((y + range) / REGION_CELL_SIZE) + 1;
    const tmp = { cx: 0, cy: 0, caseIdx: 0 };
    for (let gy = minGy; gy <= maxGy; gy++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        _getCellCaseAndCenter(gx, gy, s, tmp);
        if (Math.abs(tmp.cx - x) <= range && Math.abs(tmp.cy - y) <= range) {
          const meta = OPEN_WORLD_CASES[tmp.caseIdx] || OPEN_WORLD_CASES[0];
          sites.push({
            key: `${gx}_${gy}`,
            gx, gy,
            cx: tmp.cx, cy: tmp.cy,
            caseIdx: tmp.caseIdx,
            caseId: meta.id,
            name: meta.name,
            poi: meta.poi
          });
        }
      }
    }
    return sites;
  }

  // Zero-GC 32,768-slot Quantized Spatial Height Memoization (Eliminates Voronoi/River CPU lag while moving on mobile)
  const _QH_SIZE = 32768;
  const _QH_MASK = _QH_SIZE - 1;
  const _qhKeyX = new Int32Array(_QH_SIZE).fill(0x7fffffff);
  const _qhKeyY = new Int32Array(_QH_SIZE).fill(0x7fffffff);
  const _qhVal = new Float32Array(_QH_SIZE);
  let _qhSeed = -999999;

  function getTerrainHeight(x, y, seed = 1337) {
    const s = seed || 1337;
    if (_qhSeed !== s) {
      _qhSeed = s;
      _qhKeyX.fill(0x7fffffff);
    }
    const qx = Math.round(x * 0.125); // 8px spatial cell
    const qy = Math.round(y * 0.125);
    const slot = ((Math.imul(qx, 73856093) ^ Math.imul(qy, 19349663)) >>> 0) & _QH_MASK;
    if (_qhKeyX[slot] === qx && _qhKeyY[slot] === qy) {
      return _qhVal[slot];
    }
    const sx = qx * 8;
    const sy = qy * 8;
    const hillsRaw = (valueNoise2D(sx, sy, 330, s + 137) - 0.38) * 20
      + (valueNoise2D(sx, sy, 150, s + 173) - 0.5) * 5.8;
    const b = _computeRegionBlend(sx, sy, s, _blendScratch);
    _evalSingleCaseProfile(b.c1, sx, sy, b.cx1, b.cy1, s, hillsRaw, _caseOut1);
    let h = _caseOut1.h;
    let allowLagoon = _caseOut1.allowWater;
    if (b.w2 > 0.001) {
      _evalSingleCaseProfile(b.c2, sx, sy, b.cx2, b.cy2, s, hillsRaw, _caseOut2);
      h = h * b.w1 + _caseOut2.h * b.w2;
      allowLagoon = allowLagoon || (_caseOut2.allowWater && b.w2 > 0.35);
    }
    if (!allowLagoon) h = Math.max(2.6, h);

    const rv = getNearestRiverInfo(sx, sy, s);

    // Carve continuous winding riverbed & smooth unbroken banks across all stitched open-world regions
    if (rv.dist < RIVER_HALF_W + 118) {
      const bankT = smoothstep((rv.dist - RIVER_HALF_W) / 118);
      const bedDepth = rv.dist < RIVER_HALF_W
        ? -24 - (1 - rv.dist / RIVER_HALF_W) * 8
        : -22 * (1 - bankT);
      h = h * bankT + bedDepth * (1 - bankT);
    }

    // Grade bridge abutments & approaches smoothly so bridges never clip into cliffs or float
    const absBX = Math.abs(rv.bridgeLocalX);
    const absBZ = Math.abs(rv.bridgeLocalZ);
    if (absBX < BRIDGE_HALF_W + 58 && absBZ > RIVER_HALF_W + 12 && absBZ < BRIDGE_SPAN_HALF + 96) {
      const latFade = 1 - smoothstep((absBX - (BRIDGE_HALF_W + 6)) / 52);
      const rampDist = Math.abs(absBZ - (BRIDGE_SPAN_HALF - 4));
      const longFade = 1 - smoothstep((rampDist - 18) / 78);
      const gradeW = latFade * longFade;
      if (gradeW > 0.001) {
        h = h * (1 - gradeW) + 9.5 * gradeW;
      }
    }
    _qhKeyX[slot] = qx;
    _qhKeyY[slot] = qy;
    _qhVal[slot] = h;
    return h;
  }

  function getEntityHeight(x, y, seed = 1337) {
    const s = seed || 1337;
    const rv = getNearestRiverInfo(x, y, s);
    if (rv.onBridge) return 10;
    const h = getTerrainHeight(x, y, s);
    return Math.max(-10, h);
  }

  function getTerrainNormal(x, y, seed = 1337) {
    const eps = 14;
    const s = seed || 1337;
    const hx1 = getTerrainHeight(x - eps, y, s);
    const hx2 = getTerrainHeight(x + eps, y, s);
    const hz1 = getTerrainHeight(x, y - eps, s);
    const hz2 = getTerrainHeight(x, y + eps, s);
    const nx = -(hx2 - hx1) / (2 * eps);
    const nz = -(hz2 - hz1) / (2 * eps);
    const ny = 1;
    const len = Math.hypot(nx, ny, nz) || 1;
    return { x: nx / len, y: ny / len, z: nz / len };
  }

  const WATER_SURFACE_Y = -4.6;

  function getTerrainInfo(x, y, seed = 1337, stageIdx = 0) {
    const s = seed || 1337;
    const rv = getNearestRiverInfo(x, y, s);
    const h = getTerrainHeight(x, y, s);
    const n = getTerrainNormal(x, y, s);
    const slope = 1 - n.y;
    const slopePenalty = Math.max(0.74, 1 - Math.max(0, slope - 0.08) * 1.45);
    if (rv.onBridge) {
      return { h: 10, slope: 0, zone: 'bridge', label: '🌉 교량', onBridge: true, inRiver: false, inWater: false, spdMult: 1.06, dmgMult: 1.05 };
    }
    const isLava = stageIdx === 3 || stageIdx === 14 || stageIdx === 19;
    const isCryo = stageIdx === 6 || stageIdx === 13 || stageIdx === 15;
    // Main river channel AND flooded shallow riverbanks (강가 수역: visually underwater where h <= WATER_SURFACE_Y near river)
    if (rv.inRiver || (rv.dist < RIVER_HALF_W + 130 && h <= WATER_SURFACE_Y)) {
      const shallowBank = !rv.inRiver;
      if (isLava) {
        const sp = shallowBank ? 0.56 : 0.45;
        return { h, slope: 0, zone: 'river', isLavaRiver: true, label: `🌋 용암 강가 (이속 -${Math.round((1 - sp) * 100)}% · 화상 위험)`, onBridge: false, inRiver: true, inWater: true, spdMult: sp, dmgMult: 0.74 };
      }
      if (isCryo) {
        const sp = shallowBank ? 0.56 : 0.45;
        return { h, slope: 0, zone: 'river', isCryoRiver: true, label: `🧊 빙하 강가 (이속 -${Math.round((1 - sp) * 100)}% · 화력 -25%)`, onBridge: false, inRiver: true, inWater: true, spdMult: sp, dmgMult: 0.75 };
      }
      const sp = shallowBank ? 0.62 : 0.50;
      return { h, slope: 0, zone: 'river', label: `${shallowBank ? '🌊 얕은 강가' : '🌊 강물 수역'} (이속 -${Math.round((1 - sp) * 100)}% · 화력 -25%)`, onBridge: false, inRiver: true, inWater: true, spdMult: sp, dmgMult: 0.75 };
    }
    // Small field water puddles (작은 물웅덩이: terrain depressions below 3D water plane y = -5.2 away from main river)
    if (h <= WATER_SURFACE_Y) {
      if (isLava) {
        return { h, slope: 0, zone: 'puddle', isLavaRiver: true, label: '🌋 용암 웅덩이 (이속 -34% · 화상)', onBridge: false, inRiver: true, inPuddle: true, inWater: true, spdMult: 0.66, dmgMult: 0.86 };
      }
      return { h, slope: 0, zone: 'puddle', label: '💧 작은 물웅덩이 (이속 -30% · 화력 -10%)', onBridge: false, inRiver: true, inPuddle: true, inWater: true, spdMult: 0.70, dmgMult: 0.90 };
    }
    const b = _computeRegionBlend(x, y, s, _blendScratch);
    _evalSingleCaseProfile(b.c1, x, y, b.cx1, b.cy1, s, 0, _caseOut1);
    if (_caseOut1.road >= 0.48 && h > WATER_SURFACE_Y + 2) {
      return { h, slope, zone: 'road', label: '🛣 전술 포장도로 (이속 +12%)', onBridge: false, inRiver: false, onRoad: true, spdMult: 1.12, dmgMult: 1.0 };
    }
    if (h >= 68) {
      const mSpd = +(0.54 * slopePenalty).toFixed(3);
      return { h, slope, zone: 'mountain', label: `🏔 산맥 고지 (이속 -${Math.round((1 - mSpd) * 100)}% · 화력 +20%)`, onBridge: false, inRiver: false, spdMult: mSpd, dmgMult: 1.20 };
    }
    if (h >= 34) {
      const gSpd = +(0.76 * slopePenalty).toFixed(3);
      return { h, slope, zone: 'mesa', label: `⛰ 고원 성루 (이속 -${Math.round((1 - gSpd) * 100)}% · 화력 +12%)`, onBridge: false, inRiver: false, spdMult: gSpd, dmgMult: 1.12 };
    }
    if (_caseOut1.tint === 2) {
      return { h, slope, zone: 'caldera', label: '☄ 분화구·참호 분지 (화력 +6%)', onBridge: false, inRiver: false, spdMult: 0.98, dmgMult: 1.06 };
    }
    if (_caseOut1.tint === 4) {
      return { h, slope, zone: 'sanctuary', label: '⛩ 고대 공명 제단 (화력 +10%)', onBridge: false, inRiver: false, spdMult: 1.04, dmgMult: 1.10 };
    }
    return { h, slope, zone: 'plain', label: '🌿 개활 전술지', onBridge: false, inRiver: false, spdMult: 1.0, dmgMult: 1.0 };
  }

  // Infinite Open-World Macro-Cell POIs Anchored to Stitched Region Cases!
  const POI_CELL_SIZE = REGION_CELL_SIZE;

  function getSectorLabel(x, y, seed = 1337) {
    const sx = Math.round(x / 1000);
    const sy = Math.round(y / 1000);
    const reg = getRegionAt(x, y, seed);
    const coord = (sx === 0 && sy === 0) ? '기점' : `${sx >= 0 ? `E${sx}` : `W${Math.abs(sx)}`}·${sy <= 0 ? `N${Math.abs(sy)}` : `S${sy}`}`;
    return `${coord} · ${reg.name}`;
  }

  function getOpenWorldPoisInRange(cx, cy, range = 2400, seed = 1337) {
    const s = seed || 1337;
    const pois = [];
    const sites = getRegionSitesNear(cx, cy, range, s);
    for (let i = 0; i < sites.length; i++) {
      const st = sites[i];
      if (st.gx === 0 && st.gy === 0) continue;
      // Place signature POI right at the region focal plaza (or offset onto causeway/pass if river overlaps)
      let px = st.cx;
      let py = st.cy;
      if (st.caseIdx === 6) { px = st.cx + 15; py = st.cy + 5; }
      else if (st.caseIdx === 7) { px = st.cx - 170; py = st.cy + 175; }
      const rv = getNearestRiverInfo(px, py, s);
      if (rv.dist < RIVER_HALF_W + 95) {
        py += (py >= rv.riverY ? 1 : -1) * (RIVER_HALF_W + 125);
      }
      const pType = st.poi || 'supply';
      const labelMap = { supply: '야전 보급 기지', radar: '자력 회수 기지', armory: '화력 증폭 무기고', shrine: '차원 수호 성역' };
      pois.push({ id: `${pType}_${st.gx}_${st.gy}`, type: pType, x: px, y: py, label: labelMap[pType] || '전술 거점', regionName: st.name });
    }

    const minBand = Math.floor((cy - range - 420) / RIVER_BAND_SPACING);
    const maxBand = Math.ceil((cy + range - 420) / RIVER_BAND_SPACING);
    const minBi = Math.floor((cx - range) / BRIDGE_SPACING);
    const maxBi = Math.ceil((cx + range) / BRIDGE_SPACING);
    for (let b = minBand; b <= maxBand; b++) {
      for (let bi = minBi; bi <= maxBi; bi++) {
        const bx = bi * BRIDGE_SPACING;
        const by = getRiverY(bx, s, b);
        if (Math.abs(bx - cx) <= range && Math.abs(by - cy) <= range) {
          pois.push({ id: `bridge_${b}_${bi}`, type: 'bridge', x: bx, y: by, label: '교량' });
        }
      }
    }
    return pois;
  }

  window.SGR_TERRAIN = {
    RIVER_BAND_SPACING,
    BRIDGE_SPACING,
    BRIDGE_HALF_W,
    RIVER_HALF_W,
    POI_CELL_SIZE,
    REGION_CELL_SIZE,
    OPEN_WORLD_CASES,
    getRiverY,
    getRiverSlope,
    getNearestRiverInfo,
    getRegionAt,
    getRegionSitesNear,
    getTerrainHeight,
    getEntityHeight,
    getTerrainNormal,
    getTerrainInfo,
    getSectorLabel,
    getOpenWorldPoisInRange
  };

  function getTacticalGroundTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#dcdcdc';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 650; i++) {
      const v = 195 + ((i * 37) % 45);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect((i * 73) % 256, (i * 131) % 256, 3, 3);
    }
    g.strokeStyle = 'rgba(20,30,45,0.12)';
    g.lineWidth = 1;
    for (let p = 0; p < 256; p += 64) {
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(256, p); g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 12);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createWaterBumpTexture() {
    const sz = 256;
    const c = document.createElement('canvas');
    c.width = sz; c.height = sz;
    const g = c.getContext('2d');
    const img = g.createImageData(sz, sz);
    const data = img.data;
    const tau = Math.PI * 2;
    for (let y = 0; y < sz; y++) {
      const ny = y / sz;
      for (let x = 0; x < sz; x++) {
        const nx = x / sz;
        const w1 = Math.sin(nx * tau * 4 + Math.sin(ny * tau * 2) * 1.4) * 32;
        const w2 = Math.cos(nx * tau * 7 - ny * tau * 5) * 22;
        const w3 = Math.sin((nx * 11 + ny * 8) * tau) * 14;
        const w4 = Math.cos((nx * 3 - ny * 13) * tau) * 10;
        const v = Math.max(0, Math.min(255, Math.round(128 + w1 + w2 + w3 + w4)));
        const idx = (y * sz + x) * 4;
        data[idx] = data[idx + 1] = data[idx + 2] = v;
        data[idx + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(12, 9);
    return tex;
  }

  function createWaterCurrentTexture() {
    const sz = 512;
    const c = document.createElement('canvas');
    c.width = sz; c.height = sz;
    const g = c.getContext('2d');
    g.clearRect(0, 0, sz, sz);
    g.lineCap = 'round';
    for (let i = 0; i < 38; i++) {
      const x0 = (i * 137 + 29) % sz;
      const y0 = (i * 83 + 17) % sz;
      const len = 85 + (i % 5) * 34;
      const amp = 9 + (i % 4) * 5;
      const w = 1.6 + (i % 3) * 1.1;
      const alpha = 0.16 + (i % 4) * 0.06;
      for (const ox of [0, -sz, sz]) {
        const sx = x0 + ox;
        if (sx + len < -20 || sx > sz + 20) continue;
        const gr = g.createLinearGradient(sx, y0, sx + len, y0);
        gr.addColorStop(0, 'rgba(186,230,253,0)');
        gr.addColorStop(0.28, `rgba(125,211,252,${alpha * 0.75})`);
        gr.addColorStop(0.55, `rgba(240,249,255,${alpha * 1.35})`);
        gr.addColorStop(0.82, `rgba(125,211,252,${alpha * 0.65})`);
        gr.addColorStop(1, 'rgba(186,230,253,0)');
        g.strokeStyle = gr;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(sx, y0);
        g.bezierCurveTo(sx + len * 0.33, y0 - amp, sx + len * 0.66, y0 + amp, sx + len, y0);
        g.stroke();
      }
    }
    for (let i = 0; i < 46; i++) {
      const cx = (i * 97 + 41) % sz;
      const cy = (i * 151 + 23) % sz;
      const rx = 20 + (i % 4) * 11;
      const ry = 7 + (i % 3) * 4;
      const rg = g.createRadialGradient(cx, cy, 1, cx, cy, rx);
      rg.addColorStop(0, 'rgba(224,242,254,0.16)');
      rg.addColorStop(0.65, 'rgba(56,189,248,0.08)');
      rg.addColorStop(1, 'rgba(56,189,248,0)');
      g.fillStyle = rg;
      g.beginPath();
      g.ellipse(cx, cy, rx, ry, (i % 5 - 2) * 0.14, 0, Math.PI * 2);
      g.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 6);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createWaterSparkleTexture() {
    const sz = 512;
    const c = document.createElement('canvas');
    c.width = sz; c.height = sz;
    const g = c.getContext('2d');
    g.clearRect(0, 0, sz, sz);
    g.lineCap = 'round';
    for (let i = 0; i < 64; i++) {
      const cx = (i * 113 + 19) % sz;
      const cy = (i * 71 + 43) % sz;
      const len = 24 + (i % 5) * 14;
      const amp = 4 + (i % 3) * 3;
      const gr = g.createLinearGradient(cx, cy, cx + len, cy);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0.48)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.strokeStyle = gr;
      g.lineWidth = 1.2 + (i % 2) * 0.7;
      g.beginPath();
      g.moveTo(cx, cy);
      g.quadraticCurveTo(cx + len * 0.5, cy + (i % 2 ? amp : -amp), cx + len, cy);
      g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 7.5);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // 20 Distinct Stage Biome Color & Fluid Palettes (S1~S20 All Unique!)
  const STAGE_BIOME_PALETTES = [
    // S1: 신록 침엽수림 고원 (Lush Emerald Pine Forest)
    { ramp: [[0.14,0.22,0.17],[0.27,0.38,0.24],[0.21,0.42,0.22],[0.35,0.47,0.27],[0.68,0.74,0.75]], cliff: [0.32,0.31,0.28], waterBase: 0x0b5d8a, waterFlow: 0x7dd3fc, waterSparkle: 0xe0f2fe, skyBg: 0x13221b, rimHex: 0x38bdf8 },
    // S2: 사막화 모래폭풍 협곡 (Desertification Sandstorm & Quicksand Dunes)
    { ramp: [[0.28,0.22,0.14],[0.54,0.43,0.26],[0.66,0.52,0.31],[0.75,0.57,0.34],[0.85,0.74,0.55]], cliff: [0.45,0.32,0.21], waterBase: 0x2e584e, waterFlow: 0x6ee7b7, waterSparkle: 0xfef3c7, skyBg: 0x2a1f13, rimHex: 0xfbbf24 },
    // S3: 산성비 폐허 메트로 (Acid-Rain Ruined Metropolis)
    { ramp: [[0.15,0.17,0.16],[0.25,0.27,0.28],[0.32,0.34,0.35],[0.41,0.43,0.42],[0.56,0.58,0.56]], cliff: [0.22,0.24,0.22], waterBase: 0x214e22, waterFlow: 0x84cc16, waterSparkle: 0xd9f99d, skyBg: 0x141a18, rimHex: 0xa3e635 },
    // S4: 용암 화산 제철지대 (Volcanic Lava Foundry)
    { ramp: [[0.22,0.08,0.05],[0.18,0.15,0.15],[0.25,0.20,0.19],[0.36,0.23,0.18],[0.58,0.30,0.18]], cliff: [0.16,0.12,0.12], waterBase: 0x9a1b08, waterFlow: 0xff6b00, waterSparkle: 0xfef08a, skyBg: 0x240e0a, rimHex: 0xf97316 },
    // S5: 미래 사이버 네온 요새 (Futuristic Cyber-Grid Fortress)
    { ramp: [[0.06,0.12,0.22],[0.11,0.17,0.29],[0.15,0.23,0.38],[0.21,0.32,0.50],[0.36,0.58,0.78]], cliff: [0.10,0.22,0.36], waterBase: 0x09386b, waterFlow: 0x22d3ee, waterSparkle: 0xf0abfc, skyBg: 0x0a1324, rimHex: 0x22d3ee },
    // S6: 원시 쥐라기 거대밀림 (Prehistoric Primeval Jungle)
    { ramp: [[0.10,0.20,0.14],[0.18,0.34,0.18],[0.14,0.40,0.21],[0.29,0.48,0.20],[0.48,0.58,0.30]], cliff: [0.27,0.24,0.18], waterBase: 0x0d5c54, waterFlow: 0x2dd4bf, waterSparkle: 0xccfbf1, skyBg: 0x102117, rimHex: 0x34d399 },
    // S7: 극지 만년설 빙하지대 (Arctic Blizzard Glacier)
    { ramp: [[0.18,0.28,0.40],[0.48,0.60,0.72],[0.66,0.76,0.86],[0.80,0.88,0.95],[0.94,0.97,1.00]], cliff: [0.34,0.44,0.56], waterBase: 0x0c4a6e, waterFlow: 0xbae6fd, waterSparkle: 0xffffff, skyBg: 0x102030, rimHex: 0x7dd3fc },
    // S8: 적식 중력 단층대 (Blood-Eclipse Gravity Badlands)
    { ramp: [[0.16,0.07,0.14],[0.30,0.14,0.20],[0.42,0.19,0.25],[0.54,0.26,0.31],[0.70,0.42,0.44]], cliff: [0.24,0.11,0.18], waterBase: 0x4c0519, waterFlow: 0xf43f5e, waterSparkle: 0xfecdd3, skyBg: 0x1f0a14, rimHex: 0xfb7185 },
    // S9: 황금 성채 고대유적 (Golden Citadel Ancient Sanctuary)
    { ramp: [[0.22,0.18,0.12],[0.42,0.35,0.22],[0.54,0.45,0.27],[0.68,0.58,0.34],[0.86,0.78,0.54]], cliff: [0.38,0.31,0.20], waterBase: 0x0f5257, waterFlow: 0xfbbf24, waterSparkle: 0xfef9c3, skyBg: 0x211b11, rimHex: 0xfacc15 },
    // S10: 심연 흑요석 균열왕좌 (Obsidian Rift Abyss Throne)
    { ramp: [[0.07,0.06,0.13],[0.13,0.11,0.22],[0.19,0.15,0.31],[0.29,0.20,0.45],[0.50,0.34,0.72]], cliff: [0.14,0.10,0.24], waterBase: 0x3b0764, waterFlow: 0xc084fc, waterSparkle: 0xf3e8ff, skyBg: 0x120b20, rimHex: 0xc084fc },
    // S11: 달 크레이터 회색평원 (Lunar Regolith Sea of Tranquility)
    { ramp: [[0.11,0.13,0.18],[0.24,0.27,0.32],[0.35,0.38,0.44],[0.48,0.51,0.58],[0.68,0.72,0.79]], cliff: [0.22,0.24,0.30], waterBase: 0x1e293b, waterFlow: 0x60a5fa, waterSparkle: 0xe2e8f0, skyBg: 0x0f141d, rimHex: 0x93c5fd },
    // S12: 화성 적색 포자사막 (Mars Crimson Spore Dunes)
    { ramp: [[0.22,0.08,0.09],[0.42,0.16,0.13],[0.55,0.22,0.16],[0.68,0.30,0.20],[0.82,0.46,0.30]], cliff: [0.34,0.13,0.12], waterBase: 0x5c1124, waterFlow: 0xfb7185, waterSparkle: 0xffe4e6, skyBg: 0x220e12, rimHex: 0xf97316 },
    // S13: 소행성 금속 파편대 (Metallic Asteroid Belt Deck)
    { ramp: [[0.12,0.14,0.16],[0.20,0.23,0.27],[0.29,0.33,0.38],[0.40,0.45,0.52],[0.58,0.64,0.72]], cliff: [0.18,0.21,0.26], waterBase: 0x172554, waterFlow: 0x38bdf8, waterSparkle: 0xbae6fd, skyBg: 0x0d131c, rimHex: 0x38bdf8 },
    // S14: 유로파 심해 청빙원 (Europa Deep Cryo-Ocean)
    { ramp: [[0.05,0.18,0.32],[0.12,0.32,0.48],[0.19,0.44,0.62],[0.34,0.60,0.78],[0.70,0.88,0.98]], cliff: [0.12,0.28,0.44], waterBase: 0x074e6e, waterFlow: 0x67e8f9, waterSparkle: 0xecfeff, skyBg: 0x091929, rimHex: 0x22d3ee },
    // S15: 타이탄 황산·용암 제련소 (Titan Sulfur-Lava Forge)
    { ramp: [[0.18,0.14,0.06],[0.32,0.26,0.12],[0.45,0.35,0.14],[0.58,0.44,0.16],[0.76,0.62,0.24]], cliff: [0.28,0.21,0.10], waterBase: 0x7c2d12, waterFlow: 0xfbbf24, waterSparkle: 0xfef3c7, skyBg: 0x1e160a, rimHex: 0xf59e0b },
    // S16: 명왕성 암흑빙하 관문 (Pluto Dark-Nitrogen Glacier)
    { ramp: [[0.07,0.10,0.22],[0.14,0.20,0.36],[0.22,0.29,0.48],[0.35,0.44,0.66],[0.62,0.72,0.90]], cliff: [0.15,0.18,0.32], waterBase: 0x1e1b4b, waterFlow: 0x818cf8, waterSparkle: 0xe0e7ff, skyBg: 0x0b0f22, rimHex: 0x818cf8 },
    // S17: 제노 생체 혈육모성 (Xeno Bio-Flesh Broodworld)
    { ramp: [[0.18,0.05,0.11],[0.32,0.09,0.18],[0.45,0.13,0.24],[0.58,0.19,0.31],[0.75,0.34,0.46]], cliff: [0.26,0.07,0.15], waterBase: 0x650924, waterFlow: 0xf43f5e, waterSparkle: 0xfecdd3, skyBg: 0x1d0812, rimHex: 0xf43f5e },
    // S18: 자수정 성운 결정원 (Amethyst Crystal Nebula)
    { ramp: [[0.14,0.09,0.28],[0.25,0.17,0.44],[0.36,0.24,0.58],[0.50,0.35,0.75],[0.76,0.60,0.95]], cliff: [0.22,0.14,0.38], waterBase: 0x3b0764, waterFlow: 0xe879f9, waterSparkle: 0xfae8ff, skyBg: 0x160d29, rimHex: 0xe879f9 },
    // S19: 암흑성운 공허 성채 (Dark-Matter Void Citadel)
    { ramp: [[0.05,0.07,0.12],[0.09,0.13,0.20],[0.14,0.20,0.29],[0.20,0.30,0.42],[0.34,0.52,0.66]], cliff: [0.08,0.12,0.18], waterBase: 0x0f172a, waterFlow: 0x2dd4bf, waterSparkle: 0x99f6e4, skyBg: 0x070b12, rimHex: 0x2dd4bf },
    // S20: 항성 초신성 오메가 코어 (Supernova Omega Core)
    { ramp: [[0.20,0.06,0.14],[0.34,0.11,0.20],[0.48,0.18,0.24],[0.66,0.32,0.24],[0.92,0.68,0.32]], cliff: [0.30,0.12,0.18], waterBase: 0x7f1d1d, waterFlow: 0xfb923c, waterSparkle: 0xfef08a, skyBg: 0x1f0914, rimHex: 0xfbbf24 }
  ];

  function sampleBiomeColor(h, slope, stageIdx, alienStage, targetColor, wx = 0, wz = 0, seed = 1337) {
    const pal = STAGE_BIOME_PALETTES[Math.max(0, Math.min(STAGE_BIOME_PALETTES.length - 1, stageIdx || 0))];
    const ramp = pal.ramp;
    const regional = valueNoise2D(wx, wz, 2400, seed + 311) * 6 - 3;
    const hh = h + regional;
    let c;
    if (hh < -12) c = ramp[0];
    else if (hh < 4) c = ramp[1];
    else if (hh < 32) c = ramp[2];
    else if (hh < 64) c = ramp[3];
    else c = ramp[4];
    let r = c[0], g = c[1], b = c[2];

    // Regional Open-World Case Surface Tints (Paved Tactical Highways, Charred Calderas, Industrial Slabs, Runic Sanctuaries)
    if (h > WATER_SURFACE_Y + 1.5) {
      const reg = _computeRegionBlend(wx, wz, seed || 1337, _blendScratch);
      _evalSingleCaseProfile(reg.c1, wx, wz, reg.cx1, reg.cy1, seed || 1337, 0, _caseOut1);
      const roadW = _caseOut1.road * reg.w1;
      if (roadW > 0.15) {
        const m = Math.min(0.84, roadW * 0.85);
        const asphR = alienStage ? 0.16 : 0.21;
        const asphG = alienStage ? 0.19 : 0.24;
        const asphB = alienStage ? 0.28 : 0.28;
        r = r * (1 - m) + asphR * m;
        g = g * (1 - m) + asphG * m;
        b = b * (1 - m) + asphB * m;
        if (roadW > 0.42 && roadW < 0.56) {
          r = Math.min(1, r + 0.16); g = Math.min(1, g + 0.14); b = Math.min(1, b + 0.05);
        }
      } else if (_caseOut1.tint === 2) {
        const m = 0.48 * reg.w1;
        r = r * (1 - m) + 0.13 * m;
        g = g * (1 - m) + 0.10 * m;
        b = b * (1 - m) + 0.11 * m;
      } else if (_caseOut1.tint === 3) {
        const m = 0.44 * reg.w1;
        r = r * (1 - m) + 0.34 * m;
        g = g * (1 - m) + 0.37 * m;
        b = b * (1 - m) + 0.41 * m;
      } else if (_caseOut1.tint === 4) {
        const m = 0.55 * reg.w1;
        r = Math.min(1, r * (1 - m) + (alienStage ? 0.58 : 0.72) * m);
        g = Math.min(1, g * (1 - m) + (alienStage ? 0.32 : 0.58) * m);
        b = Math.min(1, b * (1 - m) + (alienStage ? 0.85 : 0.24) * m);
      }
    }

    // Exposed rocky cliff strata on steep slopes
    if (slope > 0.11) {
      const rockMix = Math.min(0.76, (slope - 0.11) * 4.2);
      r = r * (1 - rockMix) + pal.cliff[0] * rockMix;
      g = g * (1 - rockMix) + pal.cliff[1] * rockMix;
      b = b * (1 - rockMix) + pal.cliff[2] * rockMix;
    }
    // Crisp subtle contour bands every 18 units so elevation reads at a glance
    const band = Math.abs(((h % 18) + 18) % 18 - 9);
    if (band < 0.75 && h > -10) {
      r *= 0.86; g *= 0.86; b *= 0.86;
    }
    targetColor.setRGB(r, g, b);
  }

  function createBridge3D() {
    if (window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.createBridge3D) return window.SGR_BLENDER_AAA.createBridge3D();
    const g = new THREE.Group();
    const spanLen = BRIDGE_SPAN_HALF * 2;
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x5c6b7f, roughness: 0.76, metalness: 0.28 });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82, metalness: 0.22 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.48, metalness: 0.42 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x263244, roughness: 0.88, metalness: 0.16 });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(BRIDGE_HALF_W * 2, 7, spanLen), deckMat);
    deck.position.set(0, 6.5, 0);
    g.add(deck);

    for (let z = -BRIDGE_SPAN_HALF + 22; z <= BRIDGE_SPAN_HALF - 22; z += 36) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.5, 16), stripeMat);
      dash.position.set(0, 10.25, z);
      g.add(dash);
    }

    for (const dir of [-1, 1]) {
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(BRIDGE_HALF_W * 2 - 4, 6, 34), curbMat);
      ramp.position.set(0, 3.8, dir * (BRIDGE_SPAN_HALF + 14));
      ramp.rotation.x = dir * 0.19;
      g.add(ramp);
    }

    for (const sx of [-BRIDGE_HALF_W + 4, BRIDGE_HALF_W - 4]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(5, 8.5, spanLen - 4), railMat);
      rail.position.set(sx, 14, 0);
      g.add(rail);
      for (const pz of [-BRIDGE_SPAN_HALF * 0.78, -RIVER_HALF_W * 0.55, 0, RIVER_HALF_W * 0.55, BRIDGE_SPAN_HALF * 0.78]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(7, 13, 7), curbMat);
        post.position.set(sx, 15, pz);
        g.add(post);
      }
      for (const pz of [-RIVER_HALF_W * 0.65, 0, RIVER_HALF_W * 0.65]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(11, 44, 13), pillarMat);
        pil.position.set(sx, -16, pz);
        g.add(pil);
      }
    }
    return g;
  }

  function createChest3D(jackpot = false) {
    if (window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.createChest3D) return window.SGR_BLENDER_AAA.createChest3D(jackpot);
    const g = new THREE.Group();
    const baseMat = new THREE.MeshStandardMaterial({
      color: jackpot ? 0xf59e0b : 0xd97706,
      emissive: jackpot ? 0xb45309 : 0x78350f,
      emissiveIntensity: jackpot ? 0.95 : 0.55,
      metalness: 0.65,
      roughness: 0.28
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.4, metalness: 0.8, roughness: 0.2 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.45, 1.55), baseMat);
    box.position.y = 0.8;
    g.add(box);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 1.65), trimMat);
    lid.position.y = 1.65;
    g.add(lid);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.6, 2.0, 24),
      new THREE.MeshBasicMaterial({ color: jackpot ? 0xf43f5e : 0xfde047, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.12;
    g.add(ring);
    g.userData = { ring, bob: true, body: box, baseY: 0.8 };
    return g;
  }

  function createPoi3D(type = 'supply') {
    if (window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.createPoi3D) return window.SGR_BLENDER_AAA.createPoi3D(type);
    const g = new THREE.Group();
    const isSupply = type === 'supply';
    const accent = isSupply ? 0x22c55e : 0x38bdf8;
    const padMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82, metalness: 0.35 });
    const glowMat = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.45, 8), padMat);
    pad.position.y = 0.22;
    g.add(pad);
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.5, 4.15, 28), glowMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.16;
    g.add(ring);
    let spinner = null;
    if (isSupply) {
      const crateMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.55, metalness: 0.25 });
      const crossMat = new THREE.MeshStandardMaterial({ color: 0x86efac, emissive: 0x22c55e, emissiveIntensity: 1.4 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 1.8), crateMat);
      c1.position.set(0, 1.15, 0);
      g.add(c1);
      const bar1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 0.32), crossMat);
      bar1.position.set(0, 2.05, 0);
      g.add(bar1);
      const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.25, 1.1), crossMat);
      bar2.position.set(0, 2.05, 0);
      g.add(bar2);
    } else {
      const mastMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.6 });
      const dishMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0284c7, emissiveIntensity: 1.3 });
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 3.2, 8), mastMat);
      mast.position.set(0, 1.8, 0);
      g.add(mast);
      spinner = new THREE.Group();
      spinner.position.set(0, 3.5, 0);
      const dish = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 0.24), dishMat);
      dish.rotation.x = -0.35;
      spinner.add(dish);
      g.add(spinner);
    }
    g.userData = { ring, glowMat, spinner };
    return g;
  }

  // ===========================================================================
  // Steel Gear Rogue v2.0 — Military-Painted WebGL PBR 3D Model Factory
  // ===========================================================================

  function createArmorBumpTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const v = 122 + Math.floor(Math.random() * 14);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(0, y, 256, 1);
    }
    g.strokeStyle = '#383838';
    g.lineWidth = 3;
    g.strokeRect(8, 8, 240, 240);
    g.beginPath();
    g.moveTo(8, 128); g.lineTo(248, 128);
    g.moveTo(128, 8); g.lineTo(128, 248);
    g.stroke();
    g.fillStyle = '#d4d4d4';
    for (const rx of [20, 64, 112, 144, 192, 236]) {
      for (const ry of [20, 116, 140, 236]) {
        g.beginPath(); g.arc(rx, ry, 2.5, 0, Math.PI * 2); g.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  function createCamoTexture(base, patch1, patch2, accent) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    const blobs = [
      [30, 40, 68, 42, patch1], [150, 30, 82, 48, patch2], [210, 130, 74, 54, patch1],
      [70, 165, 92, 50, patch2], [175, 215, 76, 44, patch1], [18, 220, 60, 38, patch2]
    ];
    blobs.forEach(([x, y, rw, rh, col]) => {
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(x, y, rw * 0.65, rh * 0.55, 0.4, 0, Math.PI * 2);
      g.fill();
    });
    g.strokeStyle = 'rgba(0,0,0,0.28)';
    g.lineWidth = 3;
    g.strokeRect(4, 4, 248, 248);
    g.beginPath(); g.moveTo(4, 128); g.lineTo(252, 128); g.moveTo(128, 4); g.lineTo(128, 252); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.09)';
    g.lineWidth = 1.5;
    g.strokeRect(7, 7, 242, 242);
    if (accent) {
      g.fillStyle = accent;
      g.fillRect(14, 18, 36, 7);
      g.fillRect(14, 30, 22, 4);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createHazardTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#eab308';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#18181b';
    for (let i = -128; i < 256; i += 32) {
      g.beginPath();
      g.moveTo(i, 0); g.lineTo(i + 16, 0); g.lineTo(i - 48, 128); g.lineTo(i - 64, 128);
      g.closePath(); g.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createAuraDiscTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 18, 64, 64, 62);
    gr.addColorStop(0, 'rgba(251,191,36,0.0)');
    gr.addColorStop(0.55, 'rgba(251,191,36,0.16)');
    gr.addColorStop(0.80, 'rgba(253,224,71,0.52)');
    gr.addColorStop(0.92, 'rgba(245,158,11,0.28)');
    gr.addColorStop(1, 'rgba(245,158,11,0.0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  const bumpTex = createArmorBumpTexture();
  const hazardTex = createHazardTexture();
  const auraDiscTex = createAuraDiscTexture();

  // Military Paint + Environment Materials
  const MATS = {
    oliveCamo: new THREE.MeshStandardMaterial({
      map: createCamoTexture('#556b45', '#3f5034', '#6d7b54', 'rgba(250,204,21,0.45)'),
      metalness: 0.22, roughness: 0.68, bumpMap: bumpTex, bumpScale: 0.032
    }),
    forestCamo: new THREE.MeshStandardMaterial({
      map: createCamoTexture('#3d5239', '#2b3b28', '#566847', 'rgba(234,179,8,0.65)'),
      metalness: 0.24, roughness: 0.66, bumpMap: bumpTex, bumpScale: 0.035
    }),
    desertCamo: new THREE.MeshStandardMaterial({
      map: createCamoTexture('#a69169', '#8a7652', '#bda87e', 'rgba(234,88,12,0.7)'),
      metalness: 0.18, roughness: 0.72, bumpMap: bumpTex, bumpScale: 0.03
    }),
    navyCamo: new THREE.MeshStandardMaterial({
      map: createCamoTexture('#385263', '#263947', '#4b6878', 'rgba(34,211,238,0.65)'),
      metalness: 0.30, roughness: 0.58, bumpMap: bumpTex, bumpScale: 0.03
    }),
    khakiArmor: new THREE.MeshStandardMaterial({ color: 0x8d8263, metalness: 0.18, roughness: 0.72, bumpMap: bumpTex, bumpScale: 0.025 }),
    oliveDark: new THREE.MeshStandardMaterial({ color: 0x33402c, metalness: 0.25, roughness: 0.70, bumpMap: bumpTex, bumpScale: 0.025 }),
    hazard: new THREE.MeshStandardMaterial({ map: hazardTex, metalness: 0.20, roughness: 0.55 }),
    gunmetal: new THREE.MeshStandardMaterial({ color: 0x3b4452, metalness: 0.78, roughness: 0.34, bumpMap: bumpTex, bumpScale: 0.02 }),
    steelLight: new THREE.MeshStandardMaterial({ color: 0x8f9baa, metalness: 0.82, roughness: 0.28 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xb4733c, metalness: 0.82, roughness: 0.32 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x1a1e24, metalness: 0.12, roughness: 0.90 }),
    goldTrim: new THREE.MeshStandardMaterial({ color: 0xd99b26, metalness: 0.78, roughness: 0.30 }),
    cyanGlow: new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 2.1, metalness: 0.15, roughness: 0.12 }),
    flameGlow: new THREE.MeshStandardMaterial({ color: 0xfdba74, emissive: 0xf97316, emissiveIntensity: 2.5, transparent: true, opacity: 0.92, roughness: 0.1 }),
    acidGlow: new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x16a34a, emissiveIntensity: 1.8, metalness: 0.2, roughness: 0.2 }),

    // Subtle Golden Mastery Aura Materials
    auraDisc: new THREE.MeshBasicMaterial({ map: auraDiscTex, transparent: true, opacity: 0.82, depthWrite: false, blending: THREE.AdditiveBlending }),
    auraRing: new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }),
    auraMote: new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }),

    // Environment PBR Materials (Rocks, Concrete Ruins, Rust Steel, Sandbags, Alien Stone)
    rockDark: new THREE.MeshStandardMaterial({ color: 0x4a4d48, metalness: 0.08, roughness: 0.92, flatShading: true }),
    rockLight: new THREE.MeshStandardMaterial({ color: 0x67695e, metalness: 0.06, roughness: 0.88, flatShading: true }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x737773, metalness: 0.08, roughness: 0.88, bumpMap: bumpTex, bumpScale: 0.04 }),
    concreteDark: new THREE.MeshStandardMaterial({ color: 0x484b49, metalness: 0.10, roughness: 0.90 }),
    rustSteel: new THREE.MeshStandardMaterial({ color: 0x6e4736, metalness: 0.55, roughness: 0.72, bumpMap: bumpTex, bumpScale: 0.03 }),
    sandbag: new THREE.MeshStandardMaterial({ color: 0x9c8e6c, metalness: 0.05, roughness: 0.94 }),
    crateOlive: new THREE.MeshStandardMaterial({ color: 0x4f5c3d, metalness: 0.15, roughness: 0.78 }),
    moltenGlow: new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0xea580c, emissiveIntensity: 2.0, roughness: 0.25 }),
    alienObsidian: new THREE.MeshStandardMaterial({ color: 0x1e1938, metalness: 0.52, roughness: 0.34, flatShading: true }),
    alienCrystal: new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 1.1, metalness: 0.25, roughness: 0.18, flatShading: true }),

    // Empire Faction
    empPanzer: new THREE.MeshStandardMaterial({
      map: createCamoTexture('#3d424a', '#2b3036', '#4c5159', 'rgba(220,38,38,0.65)'),
      metalness: 0.35, roughness: 0.62, bumpMap: bumpTex, bumpScale: 0.035
    }),
    empCrimson: new THREE.MeshStandardMaterial({ color: 0x9f1c24, metalness: 0.32, roughness: 0.48, bumpMap: bumpTex, bumpScale: 0.025 }),
    empRedGlow: new THREE.MeshStandardMaterial({ color: 0xf87171, emissive: 0xdc2626, emissiveIntensity: 1.7, roughness: 0.2 }),
    empBrass: new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 0.84, roughness: 0.30 }),

    // Xeno Faction
    xenoCeramic: new THREE.MeshStandardMaterial({ color: 0xedf2f7, metalness: 0.28, roughness: 0.22 }),
    xenoIndigo: new THREE.MeshStandardMaterial({ color: 0x252052, metalness: 0.55, roughness: 0.28 }),
    goldCore: new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 2.4, metalness: 0.45, roughness: 0.12 }),
    violetGlow: new THREE.MeshStandardMaterial({ color: 0xd8b4fe, emissive: 0x9333ea, emissiveIntensity: 1.9, metalness: 0.2, roughness: 0.15 }),

    // Munitions, Drones & Volumetric Explosion PBR Materials
    brassShell: new THREE.MeshStandardMaterial({ color: 0xc99c42, metalness: 0.85, roughness: 0.26 }),
    tracerGold: new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 2.6, roughness: 0.12 }),
    emeraldGlow: new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 2.2, roughness: 0.14 }),
    crimsonCore: new THREE.MeshStandardMaterial({ color: 0xfb7185, emissive: 0xe11d48, emissiveIntensity: 2.6, roughness: 0.14 }),
    whiteHot: new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfef08a, emissiveIntensity: 2.9, roughness: 0.08 }),
    warheadWhite: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.25, roughness: 0.35 }),
    smokeDark: new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.05, roughness: 0.95, flatShading: true, transparent: true, opacity: 0.78 }),
    fireOrange: new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0xea580c, emissiveIntensity: 2.2, flatShading: true, transparent: true, opacity: 0.92 }),
    fireYellow: new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 2.5, flatShading: true, transparent: true, opacity: 0.95 }),

    // Skin-Specific Military Palettes (Default Green/Black vs Shark Tank Black/Navy)
    vanguardBlack: new THREE.MeshStandardMaterial({ color: 0x171c19, metalness: 0.42, roughness: 0.62, bumpMap: bumpTex, bumpScale: 0.02 }),
    vanguardEvoMain: new THREE.MeshStandardMaterial({
      map: createCamoTexture('#263b28', '#162318', '#354f34', 'rgba(250,204,21,0.72)'),
      metalness: 0.46, roughness: 0.44, bumpMap: bumpTex, bumpScale: 0.03
    }),
    vanguardEvoSub: new THREE.MeshStandardMaterial({ color: 0x111613, metalness: 0.62, roughness: 0.38, bumpMap: bumpTex, bumpScale: 0.02 }),
    sharkBlackNavyCamo: new THREE.MeshStandardMaterial({
      map: createCamoTexture('#121826', '#0a0d14', '#1a2c54', 'rgba(56,189,248,0.48)'),
      metalness: 0.46, roughness: 0.46, bumpMap: bumpTex, bumpScale: 0.03
    }),
    sharkMidnightNavy: new THREE.MeshStandardMaterial({ color: 0x17284a, metalness: 0.50, roughness: 0.44, bumpMap: bumpTex, bumpScale: 0.024 }),
    sharkMatteBlack: new THREE.MeshStandardMaterial({ color: 0x0d1118, metalness: 0.44, roughness: 0.56, bumpMap: bumpTex, bumpScale: 0.022 }),
    sharkSlateNavy: new THREE.MeshStandardMaterial({ color: 0x28406b, metalness: 0.56, roughness: 0.38 }),
    sharkEvoMain: new THREE.MeshStandardMaterial({
      map: createCamoTexture('#0b1120', '#060911', '#1e3a7a', 'rgba(34,211,238,0.75)'),
      metalness: 0.58, roughness: 0.34, bumpMap: bumpTex, bumpScale: 0.032
    }),
    sharkEvoSub: new THREE.MeshStandardMaterial({ color: 0x1d366b, metalness: 0.64, roughness: 0.32 }),
    sharkTitanium: new THREE.MeshStandardMaterial({ color: 0x8fb3e8, metalness: 0.84, roughness: 0.24 }),
    sharkGumRed: new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0x450a0a, emissiveIntensity: 0.45, roughness: 0.52, metalness: 0.15 }),
    sharkToothWhite: new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xcbd5e1, emissiveIntensity: 0.18, roughness: 0.24, metalness: 0.22 }),
    xenoChitin: new THREE.MeshStandardMaterial({ color: 0x2b1638, metalness: 0.42, roughness: 0.36, flatShading: true }),
    xenoBioRed: new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0x9f1239, emissiveIntensity: 1.4, roughness: 0.28, metalness: 0.25 }),
    xenoMirror: new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.92, roughness: 0.10, flatShading: true })
  };

  // Skin-aware weapon part material resolver (Default: Green/Black, Shark: Black/Navy, including EVO!)
  const EXTRA_SKIN_MATS = {};
  function getCachedColorMat(hex, metal = 0.52, rough = 0.38, emissiveHex = 0x000000, emInt = 0) {
    const key = `${hex}_${metal}_${rough}_${emissiveHex}_${emInt}`;
    if (!EXTRA_SKIN_MATS[key]) {
      EXTRA_SKIN_MATS[key] = new THREE.MeshStandardMaterial({
        color: hex, metalness: metal, roughness: rough,
        emissive: emissiveHex, emissiveIntensity: emInt, bumpMap: bumpTex, bumpScale: 0.02
      });
    }
    return EXTRA_SKIN_MATS[key];
  }

  const CUSTOM_CHASSIS_PALETTES = {
    rhino_bastion:   { b: 0x526071, s: 0x242f3d, t: 0x94a3b8, c: 0xd97706, a: 0xf59e0b, g: 0x38bdf8, eg: 0xfbbf24 },
    wolfhound:       { b: 0xe2efff, s: 0x172b4d, t: 0x64748b, c: 0xf8fafc, a: 0x38bdf8, g: 0x67e8f9, eg: 0xfef08a },
    scorpion_king:   { b: 0xb45309, s: 0x1c1917, t: 0x451a03, c: 0xeab308, a: 0xfacc15, g: 0xa3e635, eg: 0x4ade80 },
    goliath_carrier: { b: 0x243b55, s: 0x0f172a, t: 0x475569, c: 0xf59e0b, a: 0x38bdf8, g: 0x67e8f9, eg: 0xfde047 },
    salamander:      { b: 0x991b1b, s: 0x1c1917, t: 0x450a0a, c: 0xf59e0b, a: 0xf97316, g: 0xfb923c, eg: 0xfef08a },
    stealth_phantom: { b: 0x151922, s: 0x0b0e14, t: 0x2d3748, c: 0x38bdf8, a: 0x0ea5e9, g: 0x38bdf8, eg: 0xfef08a },
    aegis_paladin:   { b: 0xf8fafc, s: 0x1e3a8a, t: 0xcbd5e1, c: 0xf59e0b, a: 0xd99b26, g: 0xfde047, eg: 0x67e8f9 },
    nemesis_prime:   { b: 0x17161f, s: 0x7f1d1d, t: 0x334155, c: 0xf59e0b, a: 0xf43f5e, g: 0xfb7185, eg: 0xfde047 },
    astral_dragon:   { b: 0x0d7a8c, s: 0x072a3a, t: 0x14b8a6, c: 0xfbbf24, a: 0xf59e0b, g: 0x22d3ee, eg: 0xfef08a },
    chronos_titan:   { b: 0xf1f5f9, s: 0x0f172a, t: 0x334155, c: 0xf59e0b, a: 0xd99b26, g: 0x38bdf8, eg: 0xfde047 },
    omega_seraphim:  { b: 0xfff8f6, s: 0x881337, t: 0xfecdd3, c: 0xfbbf24, a: 0xf59e0b, g: 0xf43f5e, eg: 0xfef08a }
  };

  function getSkinPartPalette(skinId = 'vanguard', tier = 1) {
    const isEvo = tier >= 3;
    const isMax = tier >= 2;
    if (CUSTOM_CHASSIS_PALETTES[skinId]) {
      const cp = CUSTOM_CHASSIS_PALETTES[skinId];
      return {
        body: getCachedColorMat(cp.b, isEvo ? 0.64 : 0.48, isEvo ? 0.25 : 0.38),
        sub: getCachedColorMat(cp.s, 0.56, 0.36),
        trim: getCachedColorMat(cp.t || cp.s, 0.66, 0.30),
        crown: getCachedColorMat(cp.c || cp.a, 0.86, 0.18),
        dark: MATS.sharkMatteBlack,
        metal: isMax ? MATS.steelLight : MATS.gunmetal,
        accent: getCachedColorMat(cp.a, 0.80, 0.24),
        glow: getCachedColorMat(isEvo ? cp.eg : cp.g, 0.2, 0.15, isEvo ? cp.eg : cp.g, 2.3),
        secondaryGlow: getCachedColorMat(cp.eg, 0.2, 0.15, cp.eg, 2.5),
        flame: getCachedColorMat(cp.g, 0.1, 0.1, cp.g, 2.6)
      };
    }
    if (skinId === 'shark') {
      if (isEvo) {
        return {
          body: MATS.sharkEvoMain,
          sub: MATS.sharkEvoSub,
          dark: MATS.sharkMatteBlack,
          metal: MATS.sharkTitanium,
          accent: MATS.cyanGlow,
          glow: MATS.crimsonCore,
          secondaryGlow: MATS.cyanGlow,
          flame: MATS.cyanGlow
        };
      }
      return {
        body: isMax ? MATS.sharkMidnightNavy : MATS.sharkMatteBlack,
        sub: MATS.sharkSlateNavy,
        dark: MATS.sharkMatteBlack,
        metal: MATS.gunmetal,
        accent: isMax ? MATS.sharkTitanium : MATS.sharkSlateNavy,
        glow: MATS.cyanGlow,
        secondaryGlow: MATS.sharkTitanium,
        flame: MATS.cyanGlow
      };
    }
    // Default Vanguard skin: Military Olive Green & Matte Tactical Black
    if (isEvo) {
      return {
        body: MATS.vanguardEvoMain,
        sub: MATS.vanguardEvoSub,
        dark: MATS.vanguardBlack,
        metal: MATS.steelLight,
        accent: MATS.goldTrim,
        glow: MATS.emeraldGlow,
        secondaryGlow: MATS.goldCore,
        flame: MATS.fireYellow
      };
    }
    return {
      body: isMax ? MATS.forestCamo : MATS.oliveDark,
      sub: MATS.vanguardBlack,
      dark: MATS.vanguardBlack,
      metal: isMax ? MATS.steelLight : MATS.gunmetal,
      accent: isMax ? MATS.goldTrim : MATS.copper,
      glow: isMax ? MATS.emeraldGlow : MATS.cyanGlow,
      secondaryGlow: MATS.tracerGold,
      flame: MATS.fireOrange
    };
  }

  function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  }

  function createSlopedHullGeo(width, length, height) {
    const hl = length / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-hl * 0.92, 0);
    shape.lineTo(hl * 0.84, 0);
    shape.lineTo(hl, height * 0.42);
    shape.lineTo(hl * 0.62, height);
    shape.lineTo(-hl * 0.72, height);
    shape.lineTo(-hl, height * 0.62);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.07,
      bevelSegments: 2
    });
    geo.translate(0, 0, -width / 2);
    geo.rotateY(-Math.PI / 2);
    return geo;
  }

  // ===========================================================================
  // 1. SGR-00 Modular Tank — Military Paint + Subtle Golden Lv.5 Aura!
  // ===========================================================================
  function createSGR00Tank(mode = 'siege', masterFlags = 0, evoTier = 0) {
    if (window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.createSGR00Tank) return window.SGR_BLENDER_AAA.createSGR00Tank(mode, masterFlags, evoTier);
    const root = new THREE.Group();
    root.name = 'SGR00_ModularTank_Root';
    const isAwakened = evoTier >= 1 || masterFlags !== 0;
    const mMob = (masterFlags & 1) !== 0 || evoTier >= 1;
    const mBlast = (masterFlags & 2) !== 0;
    const mMg = (masterFlags & 4) !== 0;
    const mSup = (masterFlags & 16) !== 0;
    const mDeb = (masterFlags & 64) !== 0;

    // Default Skin Palette: Military Olive Green & Matte Tactical Black (Upgraded Armor on EVO!)
    const bodyPaint = isAwakened ? MATS.vanguardEvoMain
      : (mode === 'gatling' ? MATS.desertCamo
        : mode === 'siege' ? MATS.forestCamo
        : mode === 'blade' ? MATS.navyCamo
        : MATS.oliveCamo);
    const subBlack = isAwakened ? MATS.vanguardEvoSub : MATS.vanguardBlack;
    const trimPaint = isAwakened ? MATS.goldTrim : MATS.khakiArmor;
    const coreGlow = isAwakened ? MATS.emeraldGlow : (mDeb ? MATS.acidGlow : MATS.cyanGlow);

    const flames = [];
    const spinners = [];
    let bladePivot = null;
    let auraGroup = null;

    const shadow = addMesh(
      root,
      new THREE.CircleGeometry(isAwakened ? 2.65 : 2.40, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false }),
      0, 0.03, 0, -Math.PI / 2
    );

    if (isAwakened) {
      auraGroup = new THREE.Group();
      auraGroup.position.set(0, 0.08, 0);
      root.add(auraGroup);
      addMesh(auraGroup, new THREE.PlaneGeometry(6.8, 6.8), MATS.auraDisc, 0, 0.02, 0, -Math.PI / 2);
      const outerRing = addMesh(auraGroup, new THREE.RingGeometry(2.55, 2.74, 36), MATS.auraRing, 0, 0.06, 0, -Math.PI / 2);
      const motes = [];
      const moteGeo = new THREE.OctahedronGeometry(0.11, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const m = addMesh(auraGroup, moteGeo, MATS.auraMote, Math.cos(a) * 2.45, 0.45 + (i % 3) * 0.35, Math.sin(a) * 2.45);
        motes.push({ mesh: m, baseA: a, baseY: 0.45 + (i % 3) * 0.35 });
      }
      auraGroup.userData = { outerRing, motes };
    }

    // 1. Sloped Military-Painted Main Hull + Matte Black ERA Armor Bricks
    addMesh(root, createSlopedHullGeo(1.78, 3.25, 0.76), bodyPaint, 0, 0.24, 0);
    addMesh(root, new THREE.BoxGeometry(1.42, 0.16, 1.95), subBlack, 0, 1.02, -0.18);
    for (let i = 0; i < 4; i++) {
      addMesh(root, new THREE.BoxGeometry(0.96, 0.06, 0.12), MATS.rubber, 0, 1.11, -0.58 - i * 0.20);
    }
    for (const sx of [-0.52, 0, 0.52]) {
      addMesh(root, new THREE.BoxGeometry(0.42, 0.15, 0.34), subBlack, sx, 0.85, 1.18, 0.42);
    }
    for (const sx of [-0.58, 0.58]) {
      addMesh(root, new THREE.BoxGeometry(0.28, 0.09, 0.12), coreGlow, sx, 0.82, 1.46, 0.25);
    }

    // 2. Heavy Left & Right Military Track Skirts + 6 Road Wheels + Caution Stripes
    const wheelGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.46, 14);
    const hubGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.50, 10);
    for (const sx of [-1.18, 1.18]) {
      addMesh(root, new THREE.BoxGeometry(0.56, 0.44, 3.48), bodyPaint, sx, 0.68, 0);
      addMesh(root, new THREE.BoxGeometry(0.60, 0.12, 3.20), subBlack, sx, 0.90, 0);
      addMesh(root, new THREE.BoxGeometry(0.46, 0.34, 3.32), MATS.rubber, sx, 0.34, 0);
      for (let wi = 0; wi < 6; wi++) {
        const wz = -1.25 + wi * 0.50;
        addMesh(root, wheelGeo, MATS.rubber, sx, 0.26, wz, 0, 0, Math.PI / 2);
        addMesh(root, hubGeo, trimPaint, sx, 0.26, wz, 0, 0, Math.PI / 2);
      }
      addMesh(root, new THREE.BoxGeometry(0.54, 0.14, 0.42), MATS.hazard, sx, 0.72, 1.54);
      const sideOut = sx > 0 ? sx + 0.29 : sx - 0.29;
      addMesh(root, new THREE.CylinderGeometry(0.045, 0.045, 2.25, 10), coreGlow, sideOut, 0.68, -0.05, Math.PI / 2);
    }

    // 2.5 Awakened Exterior Hull Transformation (Spaced Composite Wing-Skirts + Dorsal Reactor Core + Quad Boosters)
    if (isAwakened) {
      for (const sx of [-1, 1]) {
        // Angled spaced composite side armor plates
        addMesh(root, new THREE.BoxGeometry(0.22, 0.52, 2.75), subBlack, sx * 1.56, 0.72, -0.05, 0, 0, sx * -0.22);
        addMesh(root, new THREE.BoxGeometry(0.08, 0.14, 2.45), trimPaint, sx * 1.66, 0.88, -0.05);
        // Swept rear aerodynamic winglet fins
        addMesh(root, new THREE.BoxGeometry(0.58, 0.10, 0.95), bodyPaint, sx * 1.72, 0.98, -1.18, 0.14, sx * -0.32, sx * 0.18);
        addMesh(root, new THREE.BoxGeometry(0.52, 0.05, 0.14), coreGlow, sx * 1.76, 1.02, -0.82, 0, sx * -0.32, 0);
        // Outboard secondary overdrive jet thrusters
        addMesh(root, new THREE.CylinderGeometry(0.18, 0.22, 0.48, 12), subBlack, sx * 0.96, 0.68, -1.78, Math.PI / 2);
        const auxFl = addMesh(root, new THREE.ConeGeometry(0.14, 0.82, 10), MATS.fireYellow, sx * 0.96, 0.68, -2.32, -Math.PI / 2);
        flames.push(auxFl);
      }
      // Exposed Rear Dorsal Overdrive Reactor Core & Armored Cooling Ribs
      addMesh(root, new THREE.BoxGeometry(0.92, 0.24, 0.96), subBlack, 0, 1.16, -1.08);
      addMesh(root, new THREE.OctahedronGeometry(0.26, 0), MATS.goldCore, 0, 1.36, -1.08);
      addMesh(root, new THREE.TorusGeometry(0.36, 0.04, 8, 18), coreGlow, 0, 1.28, -1.08, Math.PI / 2);
    }

    // 3. Front 7-Spike Dozer Blade (Upgraded Twin-Tier Siege Ram when Awakened)
    const bladeGroup = new THREE.Group();
    bladeGroup.position.set(0, 0.36, 1.88);
    root.add(bladeGroup);
    addMesh(bladeGroup, new THREE.BoxGeometry(isAwakened ? 3.18 : 2.86, 0.46, 0.18), MATS.gunmetal, 0, 0.02, 0, -0.34);
    addMesh(bladeGroup, new THREE.BoxGeometry(isAwakened ? 3.08 : 2.78, 0.14, 0.22), MATS.hazard, 0, 0.24, -0.06, -0.34);
    for (const sx of [-0.82, 0.82]) {
      addMesh(bladeGroup, new THREE.CylinderGeometry(0.08, 0.08, 0.58, 10), trimPaint, sx, 0.12, -0.26, Math.PI / 2);
    }
    const spikeGeo = new THREE.ConeGeometry(0.11, isAwakened ? 0.64 : 0.48, 4);
    for (let i = 0; i < 7; i++) {
      const px = -1.14 + i * 0.38;
      addMesh(bladeGroup, spikeGeo, isAwakened ? trimPaint : MATS.steelLight, px, -0.06, 0.24, Math.PI / 2 - 0.22);
    }

    // 4. Twin Rear Jet Afterburner Thrusters
    for (const sx of [-0.48, 0.48]) {
      addMesh(root, new THREE.CylinderGeometry(0.26, 0.30, 0.54, 16), MATS.gunmetal, sx, 0.68, -1.74, Math.PI / 2);
      addMesh(root, new THREE.TorusGeometry(0.23, 0.045, 8, 16), trimPaint, sx, 0.68, -2.00);
      const fl = addMesh(root, new THREE.ConeGeometry(0.19, mMob ? 1.05 : 0.55, 12), MATS.flameGlow, sx, 0.68, mMob ? -2.45 : -2.24, -Math.PI / 2);
      flames.push(fl);
    }

    // 5. Independent 360-Degree Octagonal Military-Painted Turret (Expanded Cheek Armor & Crest when Awakened)
    const turret = new THREE.Group();
    turret.name = 'Turret_Pivot';
    turret.position.set(0, 1.12, -0.05);
    root.add(turret);

    addMesh(turret, new THREE.CylinderGeometry(0.92, 1.08, 0.46, 8), bodyPaint, 0, 0.26, 0, 0, Math.PI / 8);
    addMesh(turret, new THREE.CylinderGeometry(0.76, 0.92, 0.16, 8), subBlack, 0, 0.56, 0, 0, Math.PI / 8);
    addMesh(turret, new THREE.BoxGeometry(1.18, 0.34, 0.52), subBlack, 0, 0.30, -0.88);
    addMesh(turret, new THREE.CylinderGeometry(0.32, 0.36, 0.16, 14), MATS.gunmetal, 0.24, 0.68, -0.18);
    addMesh(turret, new THREE.BoxGeometry(0.22, 0.08, 0.14), coreGlow, 0.24, 0.74, 0.04);
    for (const sx of [-0.96, 0.96]) {
      for (const dy of [0.22, 0.38]) {
        addMesh(turret, new THREE.CylinderGeometry(0.055, 0.055, 0.95, 10), coreGlow, sx, dy, 0.02, Math.PI / 2);
      }
      addMesh(turret, new THREE.BoxGeometry(0.14, 0.30, 0.18), trimPaint, sx, 0.30, 0.30);
      addMesh(turret, new THREE.BoxGeometry(0.14, 0.30, 0.18), trimPaint, sx, 0.30, -0.26);
    }

    if (isAwakened) {
      // Awakened Turret Spaced Cheek Wedges + Commander Battle Crest Fin
      for (const sx of [-1, 1]) {
        addMesh(turret, new THREE.BoxGeometry(0.28, 0.42, 1.24), bodyPaint, sx * 1.12, 0.34, 0.08, 0, sx * 0.18, sx * -0.18);
        addMesh(turret, new THREE.BoxGeometry(0.10, 0.12, 1.05), trimPaint, sx * 1.24, 0.48, 0.08, 0, sx * 0.18, 0);
      }
      addMesh(turret, new THREE.BoxGeometry(0.16, 0.38, 0.82), subBlack, -0.24, 0.78, -0.32, -0.24, 0, 0);
      addMesh(turret, new THREE.BoxGeometry(0.08, 0.26, 0.62), coreGlow, -0.24, 0.86, -0.36, -0.24, 0, 0);
    }

    // 6. Modular Weapon Socket
    const weapon = new THREE.Group();
    weapon.position.set(0, 0.30, 0.78);
    turret.add(weapon);

    if (mode === 'cannon') {
      const xs = (mBlast || isAwakened) ? [-0.24, 0.24] : [0];
      xs.forEach(sx => {
        addMesh(weapon, new THREE.BoxGeometry(0.34, 0.34, 0.56), subBlack, sx, 0, 0.18);
        addMesh(weapon, new THREE.CylinderGeometry(0.10, 0.13, isAwakened ? 2.25 : 1.95, 16), MATS.gunmetal, sx, 0, isAwakened ? 1.28 : 1.15, Math.PI / 2);
        addMesh(weapon, new THREE.CylinderGeometry(0.16, 0.16, 0.42, 16), bodyPaint, sx, 0, 1.05, Math.PI / 2);
        addMesh(weapon, new THREE.TorusGeometry(0.13, 0.03, 8, 16), coreGlow, sx, 0, 1.52);
        addMesh(weapon, new THREE.CylinderGeometry(0.18, 0.15, 0.38, 12), trimPaint, sx, 0, isAwakened ? 2.42 : 2.18, Math.PI / 2);
      });
    } else if (mode === 'siege') {
      addMesh(weapon, new THREE.BoxGeometry(0.92, 0.44, 0.62), subBlack, 0, 0, 0.15);
      for (const sx of [-0.28, 0.28]) {
        addMesh(weapon, new THREE.BoxGeometry(0.30, 0.30, 0.72), trimPaint, sx, 0, 0.45);
        addMesh(weapon, new THREE.CylinderGeometry(0.11, 0.135, 2.05, 16), MATS.gunmetal, sx, 0, 1.38, Math.PI / 2);
        addMesh(weapon, new THREE.TorusGeometry(0.145, 0.035, 8, 16), coreGlow, sx, 0, 1.05);
        addMesh(weapon, new THREE.TorusGeometry(0.135, 0.03, 8, 16), coreGlow, sx, 0, 1.65);
        addMesh(weapon, new THREE.CylinderGeometry(0.18, 0.15, 0.42, 12), trimPaint, sx, 0, 2.45, Math.PI / 2);
      }
    } else if (mode === 'gatling') {
      for (const sx of [-1.14, 1.14]) {
        const pod = new THREE.Group();
        pod.position.set(sx, 0, -0.45);
        weapon.add(pod);
        addMesh(pod, new THREE.BoxGeometry(0.46, 0.50, 0.92), subBlack, 0, 0, 0);
        addMesh(pod, new THREE.BoxGeometry(0.48, 0.14, 0.30), MATS.hazard, 0, 0.16, 0.24);
        const rotCluster = new THREE.Group();
        rotCluster.position.set(0, 0, 0.98);
        pod.add(rotCluster);
        for (let b = 0; b < 6; b++) {
          const ba = (b / 6) * Math.PI * 2;
          addMesh(rotCluster, new THREE.CylinderGeometry(0.038, 0.038, 1.48, 8), MATS.gunmetal, Math.cos(ba) * 0.12, Math.sin(ba) * 0.12, 0, Math.PI / 2);
        }
        addMesh(rotCluster, new THREE.CylinderGeometry(0.17, 0.17, 0.08, 14), trimPaint, 0, 0, 0.48, Math.PI / 2);
        addMesh(rotCluster, new THREE.CylinderGeometry(0.17, 0.17, 0.08, 14), trimPaint, 0, 0, -0.25, Math.PI / 2);
        spinners.push(rotCluster);
      }
    } else if (mode === 'blade') {
      addMesh(weapon, new THREE.BoxGeometry(0.48, 0.40, 0.92), MATS.gunmetal, 0, 0, 0.25);
      addMesh(weapon, new THREE.BoxGeometry(1.18, 0.22, 0.28), trimPaint, 0, 0, 0.78);
      addMesh(weapon, new THREE.BoxGeometry(0.84, 0.14, 0.16), coreGlow, 0, 0, 0.88);
      bladePivot = new THREE.Group();
      bladePivot.position.set(0, 0, 0.86);
      weapon.add(bladePivot);
      const bLen = 2.95;
      addMesh(bladePivot, new THREE.BoxGeometry(0.16, 0.20, bLen * 0.86), MATS.steelLight, 0, 0, bLen * 0.43);
      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(0, -0.22);
      bladeShape.lineTo(bLen * 0.84, -0.18);
      bladeShape.lineTo(bLen, 0);
      bladeShape.lineTo(bLen * 0.84, 0.18);
      bladeShape.lineTo(0, 0.22);
      bladeShape.closePath();
      const bGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
      bGeo.translate(0, 0, -0.035);
      bGeo.rotateY(-Math.PI / 2);
      addMesh(bladePivot, bGeo, coreGlow, 0, 0, 0);
    } else if (mode === 'command') {
      addMesh(weapon, new THREE.BoxGeometry(0.68, 0.44, 0.68), subBlack, -0.18, 0.46, -0.72);
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const r = (i / 8) * 0.68;
        pts.push(new THREE.Vector2(r, r * r * 0.45));
      }
      const dishGeo = new THREE.LatheGeometry(pts, 20);
      const dishGroup = new THREE.Group();
      dishGroup.position.set(0.28, 0.84, -0.78);
      dishGroup.rotation.set(0.75, 0, -0.25);
      weapon.add(dishGroup);
      addMesh(dishGroup, dishGeo, trimPaint, 0, 0, 0);
      addMesh(dishGroup, new THREE.CylinderGeometry(0.04, 0.04, 0.45, 8), MATS.copper, 0, 0.24, 0);
      addMesh(dishGroup, new THREE.OctahedronGeometry(0.12, 0), coreGlow, 0, 0.48, 0);
      const scanRing = addMesh(turret, new THREE.TorusGeometry(1.48, 0.035, 8, 28), coreGlow, 0, 0.62, 0, Math.PI / 2);
      spinners.push(scanRing);
    }

    if (mMg && mode !== 'gatling') {
      for (const sx of [-1.05, 1.05]) addMesh(turret, new THREE.CylinderGeometry(0.08, 0.08, 1.25, 8), MATS.gunmetal, sx, 0.34, 0.72, Math.PI / 2);
    }
    if (mSup && mode !== 'command') {
      addMesh(turret, new THREE.TorusGeometry(0.55, 0.03, 6, 18), coreGlow, 0, 0.92, -0.25, Math.PI / 2);
    }

    root.userData = { turret, weaponSocket: weapon, flames, spinners, shadow, bladePivot, auraGroup, skinId: 'vanguard' };
    return root;
  }

  // ===========================================================================
  // 1.5 Epic Character 3D Model: SHARK TANK (Military Matte Black & Deep Navy)
  //     + Prominent Front-Head Shark Jaws & Razor Teeth + Megalodon EVO Exterior
  // ===========================================================================
  function createSharkTank(masterFlags = 0, evoTier = 0) {
    if (window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.createSharkTank) return window.SGR_BLENDER_AAA.createSharkTank(masterFlags, evoTier);
    const root = new THREE.Group();
    root.name = 'SGR_SharkTank_Root';
    const isAwakened = evoTier >= 1 || masterFlags !== 0;

    // Military Matte Black & Deep Midnight Navy Palette
    const sharkCamoMat = isAwakened ? MATS.sharkEvoMain : MATS.sharkBlackNavyCamo;
    const sharkNavyMat = isAwakened ? MATS.sharkEvoSub : MATS.sharkMidnightNavy;
    const sharkBlackMat = MATS.sharkMatteBlack;
    const sharkTrimMat = isAwakened ? MATS.sharkTitanium : MATS.sharkSlateNavy;
    const teethMat = MATS.sharkToothWhite;
    const gumMat = MATS.sharkGumRed;
    const gillGlowMat = MATS.cyanGlow;
    const predatorGlowMat = isAwakened ? MATS.crimsonCore : MATS.cyanGlow;

    const flames = [];
    const spinners = [];
    let bladePivot = null;
    let auraGroup = null;

    const shadow = addMesh(
      root,
      new THREE.CircleGeometry(isAwakened ? 2.82 : 2.55, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.46, depthWrite: false }),
      0, 0.03, 0, -Math.PI / 2
    );

    if (isAwakened) {
      auraGroup = new THREE.Group();
      auraGroup.position.set(0, 0.08, 0);
      root.add(auraGroup);
      const sharkRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.52, depthWrite: false, blending: THREE.AdditiveBlending });
      const outerRing = addMesh(auraGroup, new THREE.RingGeometry(2.68, 2.90, 36), sharkRingMat, 0, 0.06, 0, -Math.PI / 2);
      const motes = [];
      const moteGeo = new THREE.OctahedronGeometry(0.11, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const m = addMesh(auraGroup, moteGeo, MATS.cyanGlow, Math.cos(a) * 2.58, 0.48 + (i % 3) * 0.35, Math.sin(a) * 2.58);
        motes.push({ mesh: m, baseA: a, baseY: 0.48 + (i % 3) * 0.35 });
      }
      auraGroup.userData = { outerRing, motes };
    }

    // 1. Stealth Matte-Black & Midnight-Navy Main Hull
    addMesh(root, createSlopedHullGeo(1.92, 3.38, 0.80), sharkCamoMat, 0, 0.25, 0);
    addMesh(root, new THREE.BoxGeometry(1.52, 0.16, 2.05), sharkBlackMat, 0, 1.05, -0.18);

    // 2. Prominent Shark Head Snout + Wide Crimson Gum Cavity + Interlocking White 3D Shark Teeth!
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.54, 1.56);
    root.add(headGroup);

    // Upper Shark Snout Hood (angled stealth navy-black nose cone visible from top-down camera)
    addMesh(headGroup, new THREE.BoxGeometry(1.76, 0.34, 0.86), sharkNavyMat, 0, 0.24, 0.22, 0.20, 0, 0);
    addMesh(headGroup, new THREE.ConeGeometry(0.98, 0.92, 4), sharkBlackMat, 0, 0.20, 0.68, Math.PI / 2 + 0.12, Math.PI / 4, 0);

    // Crimson Inner Shark Mouth / Gum Cavity wrapping across front head & side cheeks
    addMesh(headGroup, new THREE.BoxGeometry(1.66, 0.30, 0.72), gumMat, 0, -0.02, 0.32, 0.08, 0, 0);
    addMesh(headGroup, new THREE.ConeGeometry(0.86, 0.74, 4), gumMat, 0, -0.02, 0.62, Math.PI / 2 + 0.08, Math.PI / 4, 0);
    // Lower Jaw Armored Chin Plate
    addMesh(headGroup, new THREE.BoxGeometry(1.58, 0.16, 0.78), sharkBlackMat, 0, -0.22, 0.30, -0.12, 0, 0);

    // Upper Row of 9 Gleaming White 3D Razor Shark Fangs (front arc + left/right cheek jaws!)
    const upperToothGeo = new THREE.ConeGeometry(0.085, 0.30, 4);
    for (let i = -4; i <= 4; i++) {
      const tNorm = i / 4;
      const tx = tNorm * 0.78;
      const tz = 0.88 - Math.abs(tNorm) * 0.46;
      const yaw = -tNorm * 0.55;
      addMesh(headGroup, upperToothGeo, teethMat, tx, 0.06, tz, Math.PI - 0.32, yaw, tNorm * 0.15);
    }
    // Lower Row of 8 Interlocking White 3D Fangs biting upward
    const lowerToothGeo = new THREE.ConeGeometry(0.072, 0.25, 4);
    for (let i = 0; i < 8; i++) {
      const tNorm = (i - 3.5) / 3.5;
      const tx = tNorm * 0.70;
      const tz = 0.82 - Math.abs(tNorm) * 0.42;
      addMesh(headGroup, lowerToothGeo, teethMat, tx, -0.13, tz, 0.36, 0, -tNorm * 0.12);
    }
    // Additional Side-Cheek Painted Shark-Teeth Nose-Art Triangles along forward hull flanks
    for (const sx of [-0.97, 0.97]) {
      addMesh(headGroup, new THREE.BoxGeometry(0.06, 0.26, 0.82), gumMat, sx, 0.04, -0.05);
      for (let k = 0; k < 4; k++) {
        addMesh(headGroup, new THREE.ConeGeometry(0.055, 0.20, 3), teethMat, sx * 1.02, 0.12, 0.26 - k * 0.19, Math.PI, sx > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
        addMesh(headGroup, new THREE.ConeGeometry(0.048, 0.17, 3), teethMat, sx * 1.02, -0.05, 0.18 - k * 0.19, 0, sx > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
      }
    }
    // Fierce Angled Predator Shark Eyes + Angry Matte-Black Brow Plates on Tank Head!
    for (const sx of [-1, 1]) {
      addMesh(headGroup, new THREE.BoxGeometry(0.36, 0.11, 0.26), teethMat, sx * 0.58, 0.35, 0.16, 0.22, sx * -0.38, sx * -0.22);
      addMesh(headGroup, new THREE.BoxGeometry(0.20, 0.09, 0.18), predatorGlowMat, sx * 0.60, 0.37, 0.22, 0.22, sx * -0.38, sx * -0.22);
      addMesh(headGroup, new THREE.BoxGeometry(0.42, 0.07, 0.28), sharkBlackMat, sx * 0.56, 0.42, 0.15, 0.22, sx * -0.38, sx * -0.34);
    }

    // 3. Glowing Navy-Cyan Lateral Gill Vents + Matte-Black & Midnight-Navy Amphibious Treads
    for (const sx of [-1.02, 1.02]) {
      for (let g = 0; g < 5; g++) {
        addMesh(root, new THREE.BoxGeometry(0.06, 0.28, 0.08), gillGlowMat, sx, 0.78, 0.36 - g * 0.22, 0.25, 0, 0);
      }
      addMesh(root, new THREE.BoxGeometry(0.56, 0.64, 3.28), MATS.rubber, sx * 1.15, 0.34, -0.06);
      addMesh(root, new THREE.BoxGeometry(0.62, 0.38, 3.36), sharkBlackMat, sx * 1.15, 0.64, -0.06);
      addMesh(root, new THREE.BoxGeometry(0.64, 0.10, 2.86), sharkNavyMat, sx * 1.15, 0.84, -0.06);
      addMesh(root, new THREE.BoxGeometry(0.65, 0.08, 0.40), sharkTrimMat, sx * 1.15, 0.68, 0.86);
      for (let w = -2; w <= 2; w++) {
        addMesh(root, new THREE.CylinderGeometry(0.22, 0.22, 0.60, 10), sharkTrimMat, sx * 1.15, 0.24, w * 0.62, 0, 0, Math.PI / 2);
      }
    }

    // 3.5 Awakened Megalodon Exterior Transformation (Swept Pectoral Hydro-Wings + Caudal Tail Fin + Quad Jets)
    if (isAwakened) {
      for (const sx of [-1, 1]) {
        // Swept Pectoral Shark-Fin Hydro-Wings on both flanks
        const wingShape = new THREE.Shape();
        wingShape.moveTo(0, 0.65);
        wingShape.lineTo(sx * 0.95, -0.45);
        wingShape.lineTo(sx * 0.78, -0.92);
        wingShape.lineTo(0, -0.35);
        wingShape.closePath();
        const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.10, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
        wingGeo.rotateX(Math.PI / 2);
        addMesh(root, wingGeo, sharkNavyMat, sx * 1.40, 0.76, -0.15);
        addMesh(root, new THREE.BoxGeometry(0.86, 0.06, 0.12), predatorGlowMat, sx * 1.78, 0.76, -0.02, 0, sx * -0.68, 0);
        // Outboard secondary hydro-plasma jet nozzles
        addMesh(root, new THREE.CylinderGeometry(0.20, 0.25, 0.50, 12), sharkBlackMat, sx * 1.02, 0.58, -1.80, Math.PI / 2);
        const auxJet = addMesh(root, new THREE.ConeGeometry(0.15, 0.92, 10), predatorGlowMat, sx * 1.02, 0.58, -2.38, -Math.PI / 2);
        flames.push(auxJet);
      }
      // Vertical Caudal Shark-Tail Fin on Rear Deck
      const tailShape = new THREE.Shape();
      tailShape.moveTo(0, 0);
      tailShape.lineTo(0.68, 0);
      tailShape.lineTo(0.95, 0.92);
      tailShape.lineTo(0.38, 0.74);
      tailShape.lineTo(0, 0.20);
      tailShape.closePath();
      const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.10, bevelEnabled: false });
      tailGeo.translate(0, 0, -0.05);
      tailGeo.rotateY(-Math.PI / 2);
      addMesh(root, tailGeo, sharkBlackMat, 0, 0.98, -1.25);
      addMesh(root, new THREE.BoxGeometry(0.06, 0.66, 0.10), predatorGlowMat, 0, 1.42, -1.78, -0.35, 0, 0);
    }

    // 4. Twin Rear Hydro-Jet Thrusters
    for (const sx of [-0.54, 0.54]) {
      addMesh(root, new THREE.CylinderGeometry(0.28, 0.34, 0.55, 14), sharkBlackMat, sx, 0.58, -1.78, Math.PI / 2);
      addMesh(root, new THREE.TorusGeometry(0.26, 0.045, 8, 16), gillGlowMat, sx, 0.58, -2.02);
      const jet = addMesh(root, new THREE.ConeGeometry(0.20, isAwakened ? 1.15 : 0.85, 10), MATS.cyanGlow, sx, 0.58, isAwakened ? -2.50 : -2.35, -Math.PI / 2);
      flames.push(jet);
    }

    // 5. Stealth Naval Shark Turret + Dorsal Shark-Fin Radar + Wide-Bore Naval Cannon
    const turret = new THREE.Group();
    turret.position.set(0, 1.12, -0.06);
    root.add(turret);
    addMesh(turret, new THREE.CylinderGeometry(0.95, 1.12, 0.60, 8), sharkCamoMat, 0, 0.30, 0, 0, Math.PI / 8);
    addMesh(turret, new THREE.BoxGeometry(1.16, 0.42, 1.38), sharkNavyMat, 0, 0.36, -0.20);
    addMesh(turret, new THREE.BoxGeometry(0.42, 0.12, 0.46), predatorGlowMat, 0, 0.63, 0.28);

    // Tall Armored Dorsal Shark-Fin Radar on Turret Roof (Triple Jagged Spines when Awakened!)
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(0.88, 0);
    finShape.lineTo(0.20, isAwakened ? 1.32 : 1.05);
    finShape.lineTo(-0.20, isAwakened ? 1.12 : 0.92);
    finShape.lineTo(-0.08, 0);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
    finGeo.translate(0, 0, -0.07);
    finGeo.rotateY(Math.PI / 2);
    addMesh(turret, finGeo, sharkBlackMat, 0, 0.56, -0.22);
    addMesh(turret, new THREE.BoxGeometry(0.06, isAwakened ? 0.96 : 0.72, 0.08), predatorGlowMat, 0, isAwakened ? 1.18 : 1.05, -0.45, -0.22, 0, 0);
    if (isAwakened) {
      for (const sx of [-0.36, 0.36]) {
        addMesh(turret, finGeo, sharkNavyMat, sx, 0.50, -0.38, 0, 0, sx * -0.28).scale.setScalar(0.62);
      }
    }

    // Wide-Bore Naval Cannon inside modular weaponSocket (swappable when weapon equipment changes!)
    const weaponSocket = new THREE.Group();
    weaponSocket.position.set(0, 0.34, 0.78);
    turret.add(weaponSocket);
    addMesh(weaponSocket, new THREE.BoxGeometry(0.58, 0.44, 0.66), sharkBlackMat, 0, 0, 0);
    addMesh(weaponSocket, new THREE.CylinderGeometry(0.16, 0.20, isAwakened ? 2.52 : 2.25, 16), MATS.gunmetal, 0, 0, isAwakened ? 1.20 : 1.07, Math.PI / 2);
    addMesh(weaponSocket, new THREE.CylinderGeometry(0.25, 0.22, 0.48, 12), sharkBlackMat, 0, 0, isAwakened ? 2.50 : 2.24, Math.PI / 2);
    addMesh(weaponSocket, new THREE.TorusGeometry(0.20, 0.035, 8, 16), sharkTrimMat, 0, 0, 0.67);
    if (isAwakened) {
      addMesh(weaponSocket, new THREE.BoxGeometry(0.66, 0.12, 1.95), sharkNavyMat, 0, 0.20, 1.04);
      addMesh(weaponSocket, new THREE.TorusGeometry(0.22, 0.04, 8, 16), predatorGlowMat, 0, 0, 1.77);
    }

    // Turret-Side Cheek Hardpoint Pods
    for (const sx of [-0.94, 0.94]) {
      addMesh(turret, new THREE.BoxGeometry(0.26, 0.34, 0.68), sharkBlackMat, sx, 0.34, 0.06);
      addMesh(turret, new THREE.BoxGeometry(0.28, 0.08, 0.26), sharkTrimMat, sx, 0.48, 0.24);
    }

    root.userData = { turret, weaponSocket, flames, spinners, shadow, bladePivot, auraGroup, isShark: true, skinId: 'shark' };
    return root;
  }

  // ===========================================================================
  // 1.55 High-Detail 3D Mech Commander Pilot + 11 New Rare/Epic/Legend Chassis
  //      + Weapon-Equipment-Only 3D Main Barrel Swapping System
  // ===========================================================================
  function createPilot3D(skinId = 'vanguard') {
    if (window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.createPilot3D) return window.SGR_BLENDER_AAA.createPilot3D(skinId);
    const root = new THREE.Group();
    const P = getSkinPartPalette(skinId, 2);
    const suitDark = MATS.sharkMatteBlack;
    const suitArmor = P.body;
    const trim = P.accent;
    const visorMat = P.glow;

    addMesh(root, new THREE.CircleGeometry(0.95, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false }), 0, 0.02, 0, -Math.PI / 2);

    // Armored Tactical Boots & Articulated Greaves
    for (const sx of [-0.24, 0.24]) {
      addMesh(root, new THREE.BoxGeometry(0.24, 0.20, 0.38), suitDark, sx, 0.10, 0.05);
      addMesh(root, new THREE.CylinderGeometry(0.11, 0.10, 0.56, 10), suitArmor, sx, 0.46, 0);
      addMesh(root, new THREE.BoxGeometry(0.18, 0.16, 0.16), trim, sx, 0.72, 0.08);
      addMesh(root, new THREE.CylinderGeometry(0.13, 0.11, 0.52, 10), suitDark, sx, 1.00, 0);
    }

    // Exo-Suit Pelvis & Armored Flight Chest Rig + Glowing Reactor Core
    addMesh(root, new THREE.BoxGeometry(0.62, 0.26, 0.36), suitArmor, 0, 1.32, 0);
    addMesh(root, new THREE.CylinderGeometry(0.36, 0.28, 0.72, 10), suitDark, 0, 1.76, 0);
    addMesh(root, new THREE.BoxGeometry(0.68, 0.54, 0.44), suitArmor, 0, 1.82, 0.03);
    addMesh(root, new THREE.BoxGeometry(0.52, 0.12, 0.48), trim, 0, 1.98, 0.03);
    addMesh(root, new THREE.OctahedronGeometry(0.13, 0), visorMat, 0, 1.80, 0.28);

    // Twin Vector Jetpack Thrusters on Back
    const flames = [];
    addMesh(root, new THREE.BoxGeometry(0.54, 0.52, 0.24), MATS.gunmetal, 0, 1.82, -0.28);
    for (const sx of [-0.18, 0.18]) {
      addMesh(root, new THREE.CylinderGeometry(0.10, 0.13, 0.48, 10), MATS.steelLight, sx, 1.76, -0.40, 0.16, 0, 0);
      const fl = addMesh(root, new THREE.ConeGeometry(0.09, 0.42, 8), P.flame, sx, 1.42, -0.46, Math.PI + 0.16, 0, 0);
      flames.push(fl);
    }

    // Sculpted Shoulder Pauldrons & Tactical Arms/Gauntlets
    for (const sx of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.28, 0.26, 0.36), suitArmor, sx * 0.48, 1.98, 0, 0, 0, sx * -0.22);
      addMesh(root, new THREE.BoxGeometry(0.30, 0.08, 0.38), trim, sx * 0.50, 2.10, 0, 0, 0, sx * -0.22);
      addMesh(root, new THREE.CylinderGeometry(0.10, 0.09, 0.48, 10), suitDark, sx * 0.52, 1.66, 0.06, -0.25, 0, sx * -0.14);
      addMesh(root, new THREE.BoxGeometry(0.16, 0.38, 0.18), suitArmor, sx * 0.54, 1.34, 0.20, -0.65, 0, 0);
      addMesh(root, new THREE.SphereGeometry(0.10, 8, 8), trim, sx * 0.54, 1.16, 0.34);
    }

    // Angular Aero-Tactical Mech Helmet + Panoramic Glowing HUD Visor + Twin Comms Antennas
    const head = new THREE.Group();
    head.position.set(0, 2.38, 0.02);
    root.add(head);
    addMesh(head, new THREE.SphereGeometry(0.32, 14, 12), suitArmor, 0, 0, 0);
    addMesh(head, new THREE.BoxGeometry(0.56, 0.20, 0.42), suitArmor, 0, 0.12, -0.04, -0.12, 0, 0);
    addMesh(head, new THREE.BoxGeometry(0.46, 0.18, 0.22), visorMat, 0, 0.01, 0.22, -0.08, 0, 0);
    addMesh(head, new THREE.BoxGeometry(0.38, 0.13, 0.20), suitDark, 0, -0.15, 0.18);
    addMesh(head, new THREE.BoxGeometry(0.10, 0.14, 0.54), trim, 0, 0.26, -0.02);
    addMesh(head, new THREE.CylinderGeometry(0.018, 0.024, 0.46, 6), MATS.steelLight, -0.28, 0.26, -0.12, -0.18, 0, 0.08);
    addMesh(head, new THREE.SphereGeometry(0.038, 6, 6), visorMat, -0.30, 0.49, -0.16);

    root.userData = { turret: head, flames, spinners: [], skinId };
    return root;
  }

  function createSpecialtyChassis(chassisId, masterFlags = 0, evoTier = 0) {
    const root = new THREE.Group();
    const isAwakened = evoTier >= 1 || masterFlags !== 0;
    const isLegend = chassisId === 'astral_dragon' || chassisId === 'chronos_titan' || chassisId === 'omega_seraphim';
    const P = getSkinPartPalette(chassisId, isAwakened ? 3 : 2);
    const trimMat = P.trim || P.sub;
    const crownMat = P.crown || P.accent;
    const flames = [];
    const spinners = [];
    const rotors = [];
    let ring1 = null;
    let ring2 = null;
    let pylonOrbit = null;

    const shadow = addMesh(
      root,
      new THREE.CircleGeometry(isLegend ? 3.25 : (isAwakened ? 2.95 : 2.65), 28),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.46, depthWrite: false }),
      0, 0.03, 0, -Math.PI / 2
    );

    let auraGroup = null;
    if (isAwakened || isLegend) {
      auraGroup = new THREE.Group();
      auraGroup.position.y = 0.05;
      root.add(auraGroup);
      addMesh(auraGroup, new THREE.CircleGeometry(isLegend ? 3.15 : 2.75, 32), MATS.auraDisc, 0, 0, 0, -Math.PI / 2);
      const ar1 = addMesh(auraGroup, new THREE.RingGeometry(isLegend ? 2.62 : 2.25, isLegend ? 2.82 : 2.42, 36), MATS.auraRing, 0, 0.02, 0, -Math.PI / 2);
      spinners.push(ar1);
      if (isLegend) {
        const ar2 = addMesh(auraGroup, new THREE.RingGeometry(1.92, 2.04, 32), crownMat, 0, 0.025, 0, -Math.PI / 2);
        spinners.push(ar2);
      }
    }

    // Custom Hull Proportions per Archetype
    const isHover = chassisId === 'stealth_phantom' || chassisId === 'nemesis_prime' || isLegend;
    const isWide = chassisId === 'goliath_carrier' || chassisId === 'rhino_bastion' || chassisId === 'chronos_titan';
    const isSleek = chassisId === 'wolfhound' || chassisId === 'stealth_phantom' || chassisId === 'astral_dragon';
    const podX = isWide ? 1.48 : (isSleek ? 1.16 : 1.28);
    const hullW = isWide ? 2.38 : (isSleek ? 1.84 : 2.08);
    const hullL = chassisId === 'astral_dragon' ? 4.65 : (chassisId === 'goliath_carrier' ? 4.55 : (isSleek ? 4.25 : 4.05));

    // Propulsion Pods: Sculpted Multi-Wheel Armored Tracks vs Tri-Fin Anti-Grav Nacelles
    for (const sx of [-podX, podX]) {
      const side = sx > 0 ? 1 : -1;
      if (isHover) {
        addMesh(root, createSlopedHullGeo(0.58, hullL * 0.92, 0.38), P.sub, sx, 0.34, 0.06, 0, 0, side * -0.14);
        addMesh(root, new THREE.BoxGeometry(0.50, 0.14, hullL * 0.84), trimMat, sx * 0.98, 0.66, 0.02);
        addMesh(root, new THREE.BoxGeometry(0.62, 0.09, hullL * 0.80), P.glow, sx, 0.22, 0.05);
        if (isLegend) {
          addMesh(root, new THREE.BoxGeometry(0.16, 0.14, hullL * 0.86), crownMat, sx + side * 0.24, 0.52, 0.04);
        }
      } else {
        addMesh(root, new THREE.BoxGeometry(0.68, 0.56, hullL * 0.94), MATS.rubber, sx, 0.32, 0);
        for (let w = -2; w <= 2; w++) {
          addMesh(root, new THREE.CylinderGeometry(0.24, 0.24, 0.72, 12), MATS.gunmetal, sx, 0.27, w * (hullL * 0.18), 0, 0, Math.PI / 2);
          addMesh(root, new THREE.CylinderGeometry(0.11, 0.11, 0.75, 10), trimMat, sx, 0.27, w * (hullL * 0.18), 0, 0, Math.PI / 2);
        }
        addMesh(root, createSlopedHullGeo(0.76, hullL * 0.98, 0.30), P.body, sx, 0.62, 0);
        addMesh(root, new THREE.BoxGeometry(0.78, 0.10, hullL * 0.84), P.accent, sx, 0.84, 0);
        addMesh(root, new THREE.BoxGeometry(0.12, 0.24, hullL * 0.82), trimMat, sx + side * 0.36, 0.64, 0);
      }
    }

    // Multi-Tone Layered Main Hull
    addMesh(root, createSlopedHullGeo(hullW, hullL, 0.72), P.body, 0, 0.30, 0.06);
    addMesh(root, createSlopedHullGeo(hullW * 0.82, hullL * 0.72, 0.24), P.sub, 0, 0.92, -0.08);
    addMesh(root, new THREE.BoxGeometry(hullW * 0.58, 0.08, hullL * 0.62), trimMat, 0, 1.12, -0.10);
    if (isLegend) {
      for (const sx of [-hullW * 0.38, hullW * 0.38]) {
        addMesh(root, new THREE.BoxGeometry(0.14, 0.12, hullL * 0.76), crownMat, sx, 0.98, 0.02);
      }
    }

    // Rear Thrusters (Quad Afterburners on Legends & Speedsters, Heavy Twin Nozzles otherwise)
    const thrusterXs = (isLegend || isSleek) ? [-0.74, -0.28, 0.28, 0.74] : [-0.58, 0.58];
    const backZ = -hullL * 0.50;
    for (const tx of thrusterXs) {
      addMesh(root, new THREE.CylinderGeometry(0.17, 0.23, 0.44, 12), MATS.gunmetal, tx, 0.58, backZ, Math.PI / 2);
      addMesh(root, new THREE.TorusGeometry(0.20, 0.032, 8, 14), crownMat, tx, 0.58, backZ - 0.18);
      const fl = addMesh(root, new THREE.ConeGeometry(0.16, isAwakened || isLegend ? 1.18 : 0.78, 10), P.flame, tx, 0.58, backZ - (isAwakened || isLegend ? 0.68 : 0.48), -Math.PI / 2);
      flames.push(fl);
    }

    // Rotating Main Turret
    const turret = new THREE.Group();
    turret.position.set(0, 1.10, chassisId === 'goliath_carrier' ? -0.18 : 0.05);
    root.add(turret);
    const turW = chassisId === 'goliath_carrier' ? 1.34 : (isLegend ? 1.76 : 1.62);
    const turL = isSleek ? 2.28 : 2.12;
    addMesh(turret, createSlopedHullGeo(turW, turL, 0.56), P.body, 0, 0, 0);
    addMesh(turret, createSlopedHullGeo(turW * 0.74, turL * 0.72, 0.20), P.sub, 0, 0.50, -0.08);
    addMesh(turret, new THREE.CylinderGeometry(0.32, 0.38, 0.18, 12), trimMat, -0.24, 0.66, -0.20);
    addMesh(turret, new THREE.BoxGeometry(0.44, 0.14, 0.24), P.glow, 0.28, 0.62, 0.52);

    // =========================================================================
    // Bespoke Concept-Accurate Sculptures per Chassis
    // =========================================================================
    if (chassisId === 'rhino_bastion') {
      // V-Angled Hydraulic Siege Plow + Armor-Piercing Rhino Horn + Double ERA Bricks + APS Domes
      const plow = new THREE.Group();
      plow.position.set(0, 0.44, 2.28);
      root.add(plow);
      for (const sx of [-1, 1]) {
        addMesh(plow, new THREE.BoxGeometry(1.66, 0.78, 0.28), P.accent, sx * 0.76, 0.04, -0.12, 0.24, sx * -0.20, 0);
        addMesh(plow, new THREE.BoxGeometry(1.62, 0.24, 0.36), MATS.steelLight, sx * 0.75, -0.28, 0.04, -0.26, sx * -0.20, 0);
        addMesh(plow, new THREE.CylinderGeometry(0.09, 0.09, 0.85, 8), MATS.gunmetal, sx * 0.88, 0.12, -0.45, Math.PI / 2);
      }
      addMesh(plow, new THREE.ConeGeometry(0.28, 1.28, 5), MATS.steelLight, 0, 0.18, 0.56, Math.PI * 0.40, 0, 0);
      addMesh(plow, new THREE.BoxGeometry(0.48, 0.44, 0.52), P.sub, 0, 0.06, 0.06);
      for (const sx of [-1.05, -0.52, 0.52, 1.05]) {
        addMesh(root, new THREE.BoxGeometry(0.44, 0.22, 0.34), trimMat, sx, 0.96, 1.56, 0.36, 0, 0);
      }
      for (const sx of [-1, 1]) {
        for (let b = 0; b < 3; b++) {
          addMesh(turret, new THREE.BoxGeometry(0.20, 0.26, 0.46), P.accent, sx * 0.92, 0.28, -0.45 + b * 0.52, 0, 0, sx * -0.25);
        }
        addMesh(turret, new THREE.CylinderGeometry(0.18, 0.22, 0.28, 10), MATS.steelLight, sx * 0.56, 0.76, -0.48);
      }
    } else if (chassisId === 'wolfhound') {
      // FENRIR WOLFHOUND: Articulated Cyber-Wolf Head Snout, Glowing Eyes, 6 Razor Fangs, Swept Ears & 4 Shrouded VTOL Turbofans!
      const snout = new THREE.Group();
      snout.position.set(0, 0.62, 2.22);
      root.add(snout);
      addMesh(snout, createSlopedHullGeo(1.26, 1.52, 0.42), P.body, 0, 0.06, 0.12);
      addMesh(snout, new THREE.BoxGeometry(0.46, 0.22, 0.62), P.sub, 0, 0.26, 0.48, 0.18, 0, 0);
      addMesh(snout, new THREE.BoxGeometry(0.32, 0.16, 0.22), MATS.sharkMatteBlack, 0, 0.20, 0.88);
      for (const sx of [-0.42, 0.42]) {
        addMesh(snout, new THREE.BoxGeometry(0.28, 0.09, 0.36), P.glow, sx, 0.28, 0.16, 0.12, sx * -0.38, sx * -0.22);
      }
      addMesh(snout, createSlopedHullGeo(0.96, 1.18, 0.22), P.sub, 0, -0.24, 0.14);
      for (const fx of [-0.38, -0.20, 0.20, 0.38]) {
        const len = Math.abs(fx) > 0.3 ? 0.42 : 0.26;
        addMesh(snout, new THREE.ConeGeometry(0.075, len, 5), MATS.sharkToothWhite, fx, -0.02, 0.64, Math.PI * 0.92, 0, 0);
      }
      for (const fx of [-0.30, 0.30]) {
        addMesh(snout, new THREE.ConeGeometry(0.068, 0.32, 5), MATS.sharkToothWhite, fx, -0.14, 0.58, 0.18, 0, 0);
      }
      for (const sx of [-0.58, 0.58]) {
        addMesh(turret, new THREE.ConeGeometry(0.22, 1.05, 4), P.body, sx, 0.86, -0.52, -0.68, 0, sx * -0.26);
        addMesh(turret, new THREE.ConeGeometry(0.11, 0.82, 4), P.glow, sx * 0.98, 0.84, -0.44, -0.68, 0, sx * -0.26);
      }
      for (const sx of [-1.62, 1.62]) {
        const side = sx > 0 ? 1 : -1;
        for (const zz of [-0.88, 0.78]) {
          const pod = new THREE.Group();
          pod.position.set(sx, 0.78, zz);
          pod.rotation.z = side * -0.22;
          root.add(pod);
          addMesh(pod, new THREE.CylinderGeometry(0.46, 0.42, 0.30, 18, 1, true), P.sub, 0, 0, 0);
          addMesh(pod, new THREE.TorusGeometry(0.45, 0.055, 8, 20), P.accent, 0, 0.14, 0, Math.PI / 2);
          addMesh(pod, new THREE.TorusGeometry(0.42, 0.04, 8, 20), P.glow, 0, -0.12, 0, Math.PI / 2);
          const rotorHub = new THREE.Group();
          pod.add(rotorHub);
          addMesh(rotorHub, new THREE.CylinderGeometry(0.11, 0.11, 0.24, 10), MATS.steelLight, 0, 0, 0);
          for (let b = 0; b < 4; b++) {
            addMesh(rotorHub, new THREE.BoxGeometry(0.76, 0.03, 0.11), MATS.steelLight, 0, 0.04, 0, 0, (b * Math.PI) / 4, 0);
          }
          rotors.push(rotorHub);
        }
        addMesh(root, new THREE.BoxGeometry(0.10, 0.56, 0.92), P.body, sx * 0.72, 1.18, -1.78, 0.28, 0, side * -0.32);
      }
    } else if (chassisId === 'scorpion_king') {
      // Twin Multi-Jointed Hydraulic Pincer Claws + 7-Segment Arched Venom-Plasma Stinger Tail!
      for (const sx of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(sx * 1.18, 0.54, 1.72);
        root.add(arm);
        addMesh(arm, new THREE.BoxGeometry(0.36, 0.28, 0.92), P.sub, sx * 0.18, 0, 0.36, 0, sx * 0.32, 0);
        addMesh(arm, new THREE.SphereGeometry(0.22, 10, 10), P.accent, sx * 0.32, 0.02, 0.80);
        addMesh(arm, new THREE.BoxGeometry(0.42, 0.26, 0.96), P.body, sx * 0.14, 0, 1.24, 0, sx * -0.28, 0);
        addMesh(arm, new THREE.ConeGeometry(0.18, 0.86, 4), P.accent, sx * 0.16, 0.04, 1.98, Math.PI / 2, 0, sx * 0.34);
        addMesh(arm, new THREE.ConeGeometry(0.13, 0.72, 4), P.glow, -sx * 0.12, -0.02, 1.88, Math.PI / 2, 0, -sx * 0.26);
      }
      const tail = new THREE.Group();
      tail.position.set(0, 1.02, -1.52);
      root.add(tail);
      const tailPts = [
        [0, 0.22, -0.28, 0.35],
        [0, 0.62, -0.52, 0.72],
        [0, 1.10, -0.58, 1.15],
        [0, 1.60, -0.44, 1.58],
        [0, 2.02, -0.10, 2.02],
        [0, 2.26, 0.38, 2.45],
        [0, 2.24, 0.92, 2.82]
      ];
      for (let s = 0; s < tailPts.length; s++) {
        const [tx, ty, tz, rx] = tailPts[s];
        const sc = 1 - s * 0.07;
        addMesh(tail, new THREE.BoxGeometry(0.48 * sc, 0.38 * sc, 0.54), s % 2 === 0 ? P.body : P.sub, tx, ty, tz, rx, 0, 0);
        addMesh(tail, new THREE.BoxGeometry(0.54 * sc, 0.10, 0.18), P.accent, tx, ty + 0.08, tz, rx, 0, 0);
      }
      addMesh(tail, new THREE.SphereGeometry(0.28, 12, 12), P.glow, 0, 2.12, 1.28);
      addMesh(tail, new THREE.ConeGeometry(0.16, 0.95, 8), P.secondaryGlow, 0, 1.86, 1.76, Math.PI * 0.66, 0, 0);
    } else if (chassisId === 'goliath_carrier') {
      // GOLIATH DRONE CARRIER: Twin Full-Length Catapult Flight Decks + Starboard Carrier Island Bridge + Rotating Phased Radar + 4 Docked Quad-Drones + VLS Cells!
      for (const sx of [-1.58, 1.58]) {
        const side = sx > 0 ? 1 : -1;
        addMesh(root, new THREE.BoxGeometry(0.96, 0.20, 4.92), P.body, sx, 1.06, 0.14);
        addMesh(root, new THREE.BoxGeometry(1.02, 0.08, 4.98), trimMat, sx, 1.16, 0.14);
        for (const zz of [-1.45, 0.0, 1.45]) {
          addMesh(root, new THREE.BoxGeometry(0.32, 0.42, 0.36), P.sub, sx - side * 0.22, 0.84, zz, 0, 0, side * 0.35);
        }
        addMesh(root, new THREE.BoxGeometry(0.12, 0.03, 4.35), P.glow, sx, 1.21, 0.20);
        for (let m = -3; m <= 3; m++) {
          addMesh(root, new THREE.BoxGeometry(0.54, 0.02, 0.08), P.accent, sx, 1.205, m * 0.62 + 0.15);
        }
        addMesh(root, new THREE.BoxGeometry(0.76, 0.26, 0.08), P.accent, sx, 1.28, -2.05, -0.55, 0, 0);
        for (const dz of [-0.95, 0.95]) {
          const dr = new THREE.Group();
          dr.position.set(sx, 1.28, dz);
          root.add(dr);
          addMesh(dr, new THREE.BoxGeometry(0.30, 0.12, 0.38), P.sub, 0, 0.04, 0);
          addMesh(dr, new THREE.SphereGeometry(0.09, 8, 8), P.glow, 0, 0.08, 0.12);
          for (const rx of [-0.22, 0.22]) {
            for (const rz of [-0.20, 0.20]) {
              const prop = addMesh(dr, new THREE.CylinderGeometry(0.11, 0.11, 0.02, 10), P.accent, rx, 0.10, rz);
              rotors.push(prop);
            }
          }
        }
      }
      for (const vx of [-0.42, 0.42]) {
        for (const vz of [1.42, 1.84]) {
          addMesh(root, new THREE.BoxGeometry(0.34, 0.08, 0.34), trimMat, vx, 1.06, vz);
          addMesh(root, new THREE.BoxGeometry(0.24, 0.10, 0.24), P.accent, vx, 1.08, vz);
        }
      }
      const island = new THREE.Group();
      island.position.set(0.96, 1.22, -0.78);
      root.add(island);
      addMesh(island, new THREE.BoxGeometry(0.62, 0.86, 1.24), P.sub, 0, 0.42, 0);
      addMesh(island, new THREE.BoxGeometry(0.70, 0.32, 0.92), P.body, -0.04, 0.96, 0.08);
      addMesh(island, new THREE.BoxGeometry(0.72, 0.12, 0.84), P.glow, -0.05, 0.98, 0.12);
      addMesh(island, new THREE.CylinderGeometry(0.06, 0.10, 0.62, 8), trimMat, 0, 1.38, -0.10);
      const radarAssembly = new THREE.Group();
      radarAssembly.position.set(0, 1.68, -0.10);
      island.add(radarAssembly);
      addMesh(radarAssembly, new THREE.BoxGeometry(0.86, 0.22, 0.10), P.accent, 0, 0, 0);
      addMesh(radarAssembly, new THREE.BoxGeometry(0.76, 0.08, 0.14), P.glow, 0, 0, 0);
      rotors.push(radarAssembly);
    } else if (chassisId === 'salamander') {
      // Molten Magma Siege Plow + 4 Pressurized Dorsal Napalm Tanks + Twin Smokestack Vent Flues
      addMesh(root, new THREE.BoxGeometry(2.48, 0.58, 0.44), P.sub, 0, 0.50, 2.18);
      addMesh(root, new THREE.BoxGeometry(2.26, 0.42, 0.48), P.glow, 0, 0.50, 2.20);
      for (let g = -4; g <= 4; g++) {
        addMesh(root, new THREE.BoxGeometry(0.09, 0.56, 0.54), P.accent, g * 0.26, 0.50, 2.22);
      }
      for (const sx of [-0.68, 0.68]) {
        for (const zz of [-1.02, -1.64]) {
          addMesh(root, new THREE.CylinderGeometry(0.27, 0.27, 0.98, 14), P.accent, sx, 1.24, zz, 0, 0, Math.PI / 2);
          addMesh(root, new THREE.CylinderGeometry(0.22, 0.22, 1.04, 12), P.glow, sx, 1.24, zz, 0, 0, Math.PI / 2);
          addMesh(root, new THREE.TorusGeometry(0.27, 0.035, 8, 14), MATS.gunmetal, sx - 0.26, 1.24, zz, 0, Math.PI / 2, 0);
          addMesh(root, new THREE.TorusGeometry(0.27, 0.035, 8, 14), MATS.gunmetal, sx + 0.26, 1.24, zz, 0, Math.PI / 2, 0);
        }
        addMesh(root, new THREE.CylinderGeometry(0.12, 0.15, 0.78, 10), MATS.gunmetal, sx * 1.28, 1.38, -1.35);
        const stackFlame = addMesh(root, new THREE.ConeGeometry(0.13, 0.46, 8), P.flame, sx * 1.28, 1.92, -1.35);
        flames.push(stackFlame);
      }
    } else if (chassisId === 'stealth_phantom') {
      // Angular F-117/B-2 Faceted Matte-Obsidian Stealth Delta Wings + Chined Nose + Levitating Phase Prism
      addMesh(root, new THREE.ConeGeometry(0.92, 1.65, 4), P.body, 0, 0.56, 2.38, Math.PI / 2, Math.PI / 4, 0);
      for (const sx of [-1, 1]) {
        addMesh(root, new THREE.BoxGeometry(1.92, 0.10, 2.45), P.body, sx * 1.72, 0.64, -0.24, 0.04, sx * -0.46, sx * -0.08);
        addMesh(root, new THREE.BoxGeometry(1.78, 0.05, 0.14), P.glow, sx * 1.76, 0.66, 0.72, 0.04, sx * -0.46, sx * -0.08);
        addMesh(root, new THREE.BoxGeometry(0.10, 0.52, 1.05), P.sub, sx * 2.32, 0.88, -0.92, 0.18, 0, sx * -0.38);
      }
      const prismGroup = new THREE.Group();
      prismGroup.position.set(0, 1.02, -0.32);
      turret.add(prismGroup);
      addMesh(prismGroup, new THREE.OctahedronGeometry(0.34, 0), P.glow, 0, 0, 0);
      addMesh(prismGroup, new THREE.TorusGeometry(0.52, 0.035, 8, 20), P.accent, 0, 0, 0, Math.PI / 3);
      rotors.push(prismGroup);
    } else if (chassisId === 'aegis_paladin') {
      // Towering Cathedral Cross-Aegis Wing Shields + Gilded Sanctuary Bow + Orbiting Aegis Wards
      addMesh(root, new THREE.BoxGeometry(1.42, 0.48, 0.34), crownMat, 0, 0.56, 2.16, 0.24, 0, 0);
      for (const sx of [-1.66, 1.66]) {
        const side = sx > 0 ? 1 : -1;
        const sh = new THREE.Group();
        sh.position.set(sx, 0.98, 0.32);
        sh.rotation.y = side * -0.22;
        root.add(sh);
        addMesh(sh, new THREE.BoxGeometry(0.16, 1.32, 1.92), P.body, 0, 0, 0);
        addMesh(sh, new THREE.BoxGeometry(0.20, 1.40, 0.24), crownMat, 0, 0, 0);
        addMesh(sh, new THREE.BoxGeometry(0.20, 0.24, 1.98), crownMat, 0, 0, 0);
        addMesh(sh, new THREE.BoxGeometry(0.24, 1.06, 0.14), P.glow, side * 0.03, 0, 0);
        addMesh(sh, new THREE.BoxGeometry(0.24, 0.14, 1.56), P.glow, side * 0.03, 0, 0);
      }
      ring1 = new THREE.Group();
      ring1.position.set(0, 1.08, -0.18);
      turret.add(ring1);
      addMesh(ring1, new THREE.TorusGeometry(0.94, 0.06, 8, 28), crownMat, 0, 0, 0, Math.PI / 2);
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        addMesh(ring1, new THREE.OctahedronGeometry(0.14, 0), P.glow, Math.cos(a) * 0.94, 0, Math.sin(a) * 0.94);
      }
    } else if (chassisId === 'nemesis_prime') {
      // 6 Fanned Floating Xeno Fin-Funnels + Twin Forward Scythe Outriggers + Exposed Singularity Core
      for (const sx of [-1, 1]) {
        addMesh(root, new THREE.BoxGeometry(0.26, 0.16, 1.65), P.sub, sx * 1.18, 0.44, 2.05, 0, sx * -0.22, 0);
        addMesh(root, new THREE.BoxGeometry(0.10, 0.12, 1.48), P.glow, sx * 1.28, 0.44, 2.12, 0, sx * -0.22, 0);
        for (let f = 0; f < 3; f++) {
          const fx = sx * (1.16 + f * 0.36);
          const fy = 0.96 + f * 0.24;
          const fz = -0.48 - f * 0.24;
          addMesh(turret, new THREE.BoxGeometry(0.16, 1.52, 0.44), P.sub, fx, fy, fz, -0.34, 0, sx * (-0.26 - f * 0.14));
          addMesh(turret, new THREE.BoxGeometry(0.18, 1.46, 0.10), crownMat, fx, fy, fz + 0.18, -0.34, 0, sx * (-0.26 - f * 0.14));
          addMesh(turret, new THREE.BoxGeometry(0.08, 1.28, 0.14), P.glow, fx, fy, fz - 0.04, -0.34, 0, sx * (-0.26 - f * 0.14));
        }
      }
      addMesh(turret, new THREE.SphereGeometry(0.30, 14, 14), P.glow, 0, 0.78, 0.12);
      addMesh(turret, new THREE.ConeGeometry(0.28, 1.16, 4), P.accent, 0, 0.96, -0.28, -0.58, Math.PI / 4, 0);
    } else if (chassisId === 'astral_dragon') {
      // ★ LEGEND 1: AZURE ASTRAL DRAGON (4-Tone Jade Scale + Imperial Gold + Pearl Antlers + Azure Thunder Orbs)
      const dHead = new THREE.Group();
      dHead.position.set(0, 0.68, 2.42);
      root.add(dHead);
      addMesh(dHead, createSlopedHullGeo(1.36, 1.46, 0.46), P.body, 0, 0.10, 0);
      addMesh(dHead, new THREE.BoxGeometry(0.96, 0.16, 1.12), crownMat, 0, 0.36, 0.08, 0.12, 0, 0);
      addMesh(dHead, createSlopedHullGeo(1.06, 1.18, 0.22), P.sub, 0, -0.22, 0.10, -0.14, 0, 0);
      for (const sx of [-1, 1]) {
        addMesh(dHead, new THREE.BoxGeometry(0.26, 0.10, 0.34), P.secondaryGlow, sx * 0.52, 0.28, 0.18, 0.14, sx * -0.32, 0);
        addMesh(dHead, new THREE.ConeGeometry(0.09, 0.38, 6), MATS.sharkToothWhite, sx * 0.36, -0.02, 0.58, Math.PI * 0.90, 0, 0);
        addMesh(dHead, new THREE.CylinderGeometry(0.045, 0.015, 1.85, 8), crownMat, sx * 0.92, 0.04, 0.52, 0.22, sx * 0.58, Math.PI / 2);
      }
      addMesh(dHead, new THREE.SphereGeometry(0.26, 16, 16), P.glow, 0, 0.05, 0.88);
      addMesh(dHead, new THREE.TorusGeometry(0.36, 0.032, 8, 20), crownMat, 0, 0.05, 0.88, Math.PI / 3);

      for (const sx of [-1, 1]) {
        addMesh(turret, new THREE.ConeGeometry(0.17, 1.72, 8), crownMat, sx * 0.56, 0.96, -0.56, -0.86, 0, sx * -0.38);
        addMesh(turret, new THREE.ConeGeometry(0.10, 0.92, 6), MATS.sharkToothWhite, sx * 0.78, 1.24, -0.84, -0.52, 0, sx * -0.64);
        for (let w = 0; w < 3; w++) {
          addMesh(root, new THREE.BoxGeometry(1.75 - w * 0.24, 0.09, 0.42), w === 0 ? crownMat : trimMat, sx * (1.72 + w * 0.16), 0.92 + w * 0.24, -0.15 - w * 0.42, 0.16, sx * -0.44, sx * (0.28 - w * 0.12));
          addMesh(root, new THREE.BoxGeometry(1.52 - w * 0.20, 0.05, 0.16), P.glow, sx * (1.78 + w * 0.16), 0.90 + w * 0.24, -0.32 - w * 0.42, 0.16, sx * -0.44, sx * (0.28 - w * 0.12));
        }
        for (const cz of [-0.95, 1.05]) {
          addMesh(root, new THREE.ConeGeometry(0.12, 0.54, 5), crownMat, sx * 1.56, 0.34, cz, 0.45, 0, sx * -1.05);
        }
      }
      for (let f = 0; f < 6; f++) {
        const tz = -0.85 - f * 0.46;
        const ty = 1.12 - f * 0.05 + Math.sin(f * 0.9) * 0.12;
        addMesh(root, new THREE.ConeGeometry(0.20 - f * 0.018, 0.62 - f * 0.05, 4), f % 2 === 0 ? crownMat : P.glow, 0, ty, tz, -0.48, 0, 0);
      }
      pylonOrbit = new THREE.Group();
      pylonOrbit.position.set(0, 1.48, 0);
      root.add(pylonOrbit);
      for (let o = 0; o < 3; o++) {
        const oa = (o * Math.PI * 2) / 3;
        const ox = Math.cos(oa) * 2.35, oz = Math.sin(oa) * 2.35;
        addMesh(pylonOrbit, new THREE.SphereGeometry(0.20, 12, 12), P.glow, ox, 0, oz);
        addMesh(pylonOrbit, new THREE.TorusGeometry(0.29, 0.028, 8, 16), crownMat, ox, 0, oz, Math.PI / 2);
      }
    } else if (chassisId === 'chronos_titan') {
      // ★ LEGEND 2: CHRONOS TITAN (4-Tone Platinum Marble + Astral Navy + Horology Gold + Temporal Cyan)
      for (const sx of [-1.72, 1.72]) {
        const cog = new THREE.Group();
        cog.position.set(sx, 0.72, -0.12);
        cog.rotation.y = Math.PI / 2;
        root.add(cog);
        addMesh(cog, new THREE.TorusGeometry(0.68, 0.09, 8, 24), crownMat, 0, 0, 0);
        addMesh(cog, new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12), P.sub, 0, 0, 0, Math.PI / 2);
        for (let t = 0; t < 8; t++) {
          const ta = (t * Math.PI) / 4;
          addMesh(cog, new THREE.BoxGeometry(0.16, 0.22, 0.10), crownMat, Math.cos(ta) * 0.74, Math.sin(ta) * 0.74, 0, 0, 0, ta);
        }
        spinners.push(cog);
      }
      ring1 = new THREE.Group();
      ring1.position.set(0, 1.45, -0.42);
      ring1.rotation.x = 0.42;
      turret.add(ring1);
      addMesh(ring1, new THREE.TorusGeometry(1.56, 0.085, 10, 36), crownMat, 0, 0, 0);
      for (let h = 0; h < 12; h++) {
        const ha = (h * Math.PI) / 6;
        const isQuarter = h % 3 === 0;
        addMesh(ring1, new THREE.BoxGeometry(isQuarter ? 0.14 : 0.07, isQuarter ? 0.30 : 0.18, 0.08), isQuarter ? P.secondaryGlow : crownMat, Math.cos(ha) * 1.42, Math.sin(ha) * 1.42, 0, 0, 0, ha);
      }
      addMesh(ring1, new THREE.BoxGeometry(0.10, 1.24, 0.08), crownMat, 0, 0.46, 0.04);
      ring2 = new THREE.Group();
      ring2.position.set(0, 1.45, -0.42);
      ring2.rotation.x = -0.32;
      turret.add(ring2);
      addMesh(ring2, new THREE.TorusGeometry(1.12, 0.055, 8, 32), P.glow, 0, 0, 0);
      addMesh(ring2, new THREE.BoxGeometry(0.08, 0.88, 0.08), P.glow, 0.24, 0.24, 0, 0, 0, -0.78);

      pylonOrbit = new THREE.Group();
      pylonOrbit.position.set(0, 1.28, 0);
      root.add(pylonOrbit);
      for (let p = 0; p < 4; p++) {
        const pa = (p * Math.PI) / 2 + Math.PI / 4;
        const px = Math.cos(pa) * 2.45, pz = Math.sin(pa) * 2.45;
        const hg = new THREE.Group();
        hg.position.set(px, 0, pz);
        pylonOrbit.add(hg);
        addMesh(hg, new THREE.ConeGeometry(0.22, 0.42, 8), P.glow, 0, 0.22, 0, Math.PI, 0, 0);
        addMesh(hg, new THREE.ConeGeometry(0.22, 0.42, 8), P.glow, 0, -0.22, 0);
        addMesh(hg, new THREE.CylinderGeometry(0.25, 0.25, 0.06, 10), crownMat, 0, 0.44, 0);
        addMesh(hg, new THREE.CylinderGeometry(0.25, 0.25, 0.06, 10), crownMat, 0, -0.44, 0);
      }
    } else if (chassisId === 'omega_seraphim') {
      // ★ LEGEND 3: OMEGA SERAPHIM (4-Tone Alabaster Pearl + Royal Crimson + Sovereign Gold + Solar Rose Core)
      addMesh(root, new THREE.ConeGeometry(0.66, 1.35, 4), crownMat, 0, 0.62, 2.38, Math.PI / 2, Math.PI / 4, 0);
      addMesh(root, new THREE.OctahedronGeometry(0.34, 0), P.secondaryGlow, 0, 0.92, 1.55);
      addMesh(root, new THREE.TorusGeometry(0.46, 0.045, 8, 20), crownMat, 0, 0.92, 1.55, Math.PI / 3);

      for (const sx of [-1, 1]) {
        for (let w = 0; w < 3; w++) {
          const wing = new THREE.Group();
          wing.position.set(sx * 1.18, 1.06 + w * 0.34, -0.18 - w * 0.32);
          wing.rotation.set(0.16 + w * 0.08, sx * (-0.28 - w * 0.10), sx * (0.48 - w * 0.28));
          root.add(wing);
          const span = 2.15 - w * 0.20;
          addMesh(wing, new THREE.BoxGeometry(span, 0.15, 0.20), crownMat, sx * (span * 0.5), 0.08, 0.08);
          addMesh(wing, new THREE.BoxGeometry(span * 0.92, 0.10, 0.16), P.body, sx * (span * 0.48), 0.14, 0.12);
          for (let f = 0; f < 4; f++) {
            const fx = sx * (0.42 + f * 0.44);
            const flen = 0.92 - f * 0.12;
            addMesh(wing, new THREE.BoxGeometry(0.20, 0.06, flen), w === 1 ? P.secondaryGlow : P.glow, fx, -0.04, -flen * 0.42, -0.18, 0, sx * -0.16);
          }
        }
      }
      ring1 = new THREE.Group();
      ring1.position.set(0, 1.56, -0.38);
      ring1.rotation.x = 0.28;
      turret.add(ring1);
      addMesh(ring1, new THREE.TorusGeometry(1.26, 0.075, 10, 32), crownMat, 0, 0, 0);
      for (let r = 0; r < 8; r++) {
        const ra = (r * Math.PI) / 4;
        addMesh(ring1, new THREE.ConeGeometry(0.08, 0.34, 4), P.secondaryGlow, Math.cos(ra) * 1.44, Math.sin(ra) * 1.44, 0, 0, 0, ra - Math.PI / 2);
      }
      ring2 = new THREE.Group();
      ring2.position.set(0, 1.56, -0.38);
      ring2.rotation.x = -0.24;
      turret.add(ring2);
      addMesh(ring2, new THREE.TorusGeometry(0.86, 0.05, 8, 24), P.glow, 0, 0, 0);

      pylonOrbit = new THREE.Group();
      pylonOrbit.position.set(0, 1.38, 0);
      root.add(pylonOrbit);
      for (let s = 0; s < 4; s++) {
        const sa = (s * Math.PI) / 2;
        const lx = Math.cos(sa) * 2.48, lz = Math.sin(sa) * 2.48;
        addMesh(pylonOrbit, new THREE.ConeGeometry(0.12, 0.86, 4), crownMat, lx, 0.18, lz);
        addMesh(pylonOrbit, new THREE.OctahedronGeometry(0.15, 0), P.glow, lx, -0.28, lz);
      }
    }

    // Default Weapon Socket on Turret (swappable via applyEquippedWeaponBarrel!)
    const weaponSocket = new THREE.Group();
    weaponSocket.position.set(0, 0.28, 0.84);
    turret.add(weaponSocket);
    addMesh(weaponSocket, new THREE.BoxGeometry(0.58, 0.40, 0.64), P.sub, 0, 0, 0);
    addMesh(weaponSocket, new THREE.CylinderGeometry(0.15, 0.19, 2.38, 16), MATS.gunmetal, 0, 0, 1.19, Math.PI / 2);
    addMesh(weaponSocket, new THREE.CylinderGeometry(0.25, 0.20, 0.46, 12), crownMat, 0, 0, 2.38, Math.PI / 2);
    addMesh(weaponSocket, new THREE.TorusGeometry(0.20, 0.04, 8, 16), P.glow, 0, 0, 1.66);

    root.userData = { turret, weaponSocket, flames, spinners, rotors, ring1, ring2, pylonOrbit, shadow, bladePivot: null, auraGroup, skinId: chassisId };
    return root;
  }

  function createChassisById(chassisId = 'vanguard', mode = 'cannon', masterFlags = 0, evoTier = 0) {
    if (window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.createChassisById) {
      return window.SGR_BLENDER_AAA.createChassisById(chassisId || 'vanguard', mode, masterFlags, evoTier);
    }
    if (chassisId === 'shark') return createSharkTank(masterFlags, evoTier);
    if (chassisId === 'vanguard' || !chassisId) return createSGR00Tank(mode, masterFlags, evoTier);
    return createSpecialtyChassis(chassisId, masterFlags, evoTier);
  }

  // ★ Weapon-Equipment-Only 3D Barrel Swapper (Other 5 gear slots NEVER alter tank exterior!)
  function applyEquippedWeaponBarrel(tankGroup, weaponItem) {
    if (!tankGroup || !weaponItem) return;
    if (window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.applyEquippedWeaponBarrel) {
      return window.SGR_BLENDER_AAA.applyEquippedWeaponBarrel(tankGroup, weaponItem);
    }
    const ud = tankGroup.userData || {};
    const socket = ud.weaponSocket;
    if (!socket) return;
    while (socket.children.length > 0) socket.remove(socket.children[0]);

    const attr = weaponItem.attr || 'aoe';
    const grade = weaponItem.grade || 0;
    const isSPlus = !!weaponItem.isSPlus;
    const skinId = ud.skinId || 'vanguard';
    const tier = (isSPlus || grade >= 6) ? 3 : (grade >= 3 ? 2 : 1);
    const P = getSkinPartPalette(skinId, tier);
    const trimMat = (isSPlus || grade >= 6) ? MATS.goldTrim : P.accent;
    const glowMat = isSPlus ? P.secondaryGlow : P.glow;

    if (attr === 'melee') {
      // Twin Plasma Bayonet Lance Cannon
      addMesh(socket, new THREE.BoxGeometry(0.64, 0.42, 0.68), P.sub, 0, 0, 0.12);
      addMesh(socket, new THREE.CylinderGeometry(0.13, 0.16, 2.05, 14), MATS.gunmetal, 0, 0.04, 1.15, Math.PI / 2);
      for (const sx of [-0.26, 0.26]) {
        addMesh(socket, new THREE.BoxGeometry(0.08, 0.22, 2.25), glowMat, sx, -0.06, 1.48);
        addMesh(socket, new THREE.ConeGeometry(0.13, 0.68, 4), trimMat, sx, -0.06, 2.82, Math.PI / 2);
      }
    } else if (attr === 'aoe') {
      // Heavy Siege Howitzer + Triple-Vent Muzzle Brake
      addMesh(socket, new THREE.BoxGeometry(0.72, 0.48, 0.74), P.sub, 0, 0, 0.15);
      addMesh(socket, new THREE.CylinderGeometry(0.20, 0.24, 2.22, 16), MATS.gunmetal, 0, 0, 1.25, Math.PI / 2);
      addMesh(socket, new THREE.CylinderGeometry(0.28, 0.26, 0.56, 12), P.body, 0, 0, 0.95, Math.PI / 2);
      addMesh(socket, new THREE.BoxGeometry(0.62, 0.42, 0.54), trimMat, 0, 0, 2.45);
      addMesh(socket, new THREE.TorusGeometry(0.23, 0.04, 8, 16), glowMat, 0, 0, 1.82);
    } else if (attr === 'debuff') {
      // Tesla-Cryo Induction Rail Barrel + Side Chemical Tanks
      addMesh(socket, new THREE.BoxGeometry(0.58, 0.38, 0.64), P.sub, 0, 0, 0.12);
      for (const sx of [-0.36, 0.36]) {
        addMesh(socket, new THREE.CylinderGeometry(0.12, 0.12, 1.05, 10), glowMat, sx, 0.06, 0.62, Math.PI / 2);
      }
      addMesh(socket, new THREE.CylinderGeometry(0.12, 0.15, 2.30, 14), MATS.steelLight, 0, 0, 1.28, Math.PI / 2);
      for (const zz of [1.05, 1.55, 2.05]) {
        addMesh(socket, new THREE.TorusGeometry(0.21, 0.038, 8, 16), glowMat, 0, 0, zz);
      }
    } else if (attr === 'sub') {
      // 6-Barrel Rotary Gatling Main Cannon
      addMesh(socket, new THREE.BoxGeometry(0.66, 0.44, 0.72), P.sub, 0, 0, 0.16);
      const cluster = new THREE.Group();
      cluster.position.set(0, 0, 1.38);
      socket.add(cluster);
      for (let b = 0; b < 6; b++) {
        const ba = (b / 6) * Math.PI * 2;
        addMesh(cluster, new THREE.CylinderGeometry(0.048, 0.048, 2.05, 8), MATS.steelLight, Math.cos(ba) * 0.15, Math.sin(ba) * 0.15, 0, Math.PI / 2);
      }
      addMesh(cluster, new THREE.CylinderGeometry(0.22, 0.22, 0.12, 14), trimMat, 0, 0, 0.72, Math.PI / 2);
      addMesh(cluster, new THREE.TorusGeometry(0.22, 0.035, 8, 16), glowMat, 0, 0, 0.25);
      if (ud.spinners) ud.spinners.push(cluster);
    } else if (attr === 'mobility') {
      // Swept Aero-Fin High-Velocity Railgun
      addMesh(socket, new THREE.BoxGeometry(0.52, 0.34, 0.65), P.sub, 0, 0, 0.14);
      for (const sx of [-0.14, 0.14]) {
        addMesh(socket, new THREE.BoxGeometry(0.08, 0.22, 2.45), MATS.steelLight, sx, 0, 1.35);
      }
      addMesh(socket, new THREE.BoxGeometry(0.10, 0.10, 2.35), glowMat, 0, 0, 1.32);
      for (const sx of [-1, 1]) {
        addMesh(socket, new THREE.BoxGeometry(0.48, 0.06, 0.62), trimMat, sx * 0.36, 0.08, 0.85, 0, sx * -0.42, 0);
      }
    } else if (attr === 'summon') {
      // Command Drone-Catapult Rail + Coaxial Micro-Missile Pod Barrel
      addMesh(socket, new THREE.BoxGeometry(0.76, 0.46, 0.78), P.sub, 0, 0, 0.18);
      addMesh(socket, new THREE.CylinderGeometry(0.13, 0.15, 1.95, 12), MATS.gunmetal, 0, -0.05, 1.15, Math.PI / 2);
      addMesh(socket, new THREE.BoxGeometry(0.44, 0.14, 1.85), trimMat, 0, 0.22, 1.08);
      addMesh(socket, new THREE.OctahedronGeometry(0.16, 0), glowMat, 0, 0.36, 1.45);
    } else {
      // Support Harmonic Prism Emitter Cannon
      addMesh(socket, new THREE.BoxGeometry(0.60, 0.42, 0.66), P.sub, 0, 0, 0.14);
      addMesh(socket, new THREE.CylinderGeometry(0.14, 0.17, 2.05, 14), MATS.steelLight, 0, 0, 1.15, Math.PI / 2);
      addMesh(socket, new THREE.TorusGeometry(0.28, 0.04, 8, 20), glowMat, 0, 0, 1.45);
      addMesh(socket, new THREE.TorusGeometry(0.22, 0.035, 8, 20), trimMat, 0, 0, 2.02);
      addMesh(socket, new THREE.OctahedronGeometry(0.18, 0), glowMat, 0, 0, 2.32);
    }
    // ★ UR++ Raid Overdrive Prestige Crown & Twin Floating Rail-Blades (grade >= 11)
    if (grade >= 11) {
      const urGold = getCachedColorMat(0xfbbf24, 0.88, 0.14, 0xf59e0b, 1.4);
      const urCrimson = getCachedColorMat(0xf43f5e, 0.25, 0.15, 0xfb7185, 2.8);
      addMesh(socket, new THREE.TorusGeometry(0.38, 0.042, 8, 24), urGold, 0, 0.04, 0.92);
      addMesh(socket, new THREE.TorusGeometry(0.30, 0.032, 8, 20), urCrimson, 0, 0.04, 1.78);
      for (const sx of [-0.42, 0.42]) {
        addMesh(socket, new THREE.BoxGeometry(0.08, 0.14, 1.92), urGold, sx, 0.12, 1.38);
        addMesh(socket, new THREE.BoxGeometry(0.05, 0.08, 1.76), urCrimson, sx * 1.08, 0.12, 1.44);
      }
    }
  }

  // ===========================================================================
  // 1.6 Modular Attachable Tank Weapon Parts
  //     - 3 Distinct Exterior Tiers: Tier 1 (Lv.1~4) -> Tier 2 (Lv.5) -> Tier 3 (EVO Awakened!)
  //     - Skin-Matched Palette: Vanguard (Olive Green / Black) vs Shark Tank (Black / Navy)
  // ===========================================================================
  function createWeaponPart3D(weaponId, tier = 1, skinId = 'vanguard') {
    const g = new THREE.Group();
    const isMax = tier >= 2;
    const isEvo = tier >= 3;
    const P = getSkinPartPalette(skinId, tier);

    if (weaponId === 'he_cannon') {
      // Tier 1: Breach Shroud | Tier 2: Twin Auxiliary Barrels | Tier 3 (EVO): Triple-Rail Siege Juggernaut Mantle + Rangefinder
      addMesh(g, new THREE.BoxGeometry(isEvo ? 0.86 : 0.62, isEvo ? 0.58 : 0.48, isEvo ? 1.12 : 0.85), P.body, 0, 0.38, 1.05);
      addMesh(g, new THREE.BoxGeometry(isEvo ? 0.92 : 0.66, 0.12, 0.48), P.sub, 0, isEvo ? 0.70 : 0.62, 1.02);
      addMesh(g, new THREE.TorusGeometry(0.22, 0.04, 8, 16), P.glow, 0, 0.36, 1.65);
      if (isMax) {
        for (const sx of [-0.28, 0.28]) {
          addMesh(g, new THREE.CylinderGeometry(0.09, 0.11, isEvo ? 2.55 : 2.20, 10), P.metal, sx, 0.36, isEvo ? 2.10 : 1.92, Math.PI / 2);
          addMesh(g, new THREE.TorusGeometry(0.12, 0.03, 6, 12), P.secondaryGlow, sx, 0.36, isEvo ? 2.95 : 2.70);
        }
      }
      if (isEvo) {
        // EVO Exterior: Upper armored siege rail-bridge, heavy triple-baffle muzzle brakes & laser rangefinder pod
        addMesh(g, new THREE.BoxGeometry(0.76, 0.14, 1.85), P.sub, 0, 0.60, 2.02);
        addMesh(g, new THREE.BoxGeometry(0.30, 0.22, 0.44), P.dark, 0, 0.82, 0.92);
        addMesh(g, new THREE.BoxGeometry(0.20, 0.09, 0.10), P.glow, 0, 0.83, 1.16);
        for (const sx of [-0.28, 0.28]) {
          addMesh(g, new THREE.BoxGeometry(0.24, 0.24, 0.34), P.accent, sx, 0.36, 3.28);
        }
      }
    } else if (weaponId === 'missile') {
      // Tier 1: 4-cell Side Pod | Tier 2: 6-cell Pod | Tier 3 (EVO): Angled 12-Cell Open-Hatch MLRS Siege Battery + Stabilizer Fins
      for (const sx of [-1.24, 1.24]) {
        const sign = sx > 0 ? 1 : -1;
        const pw = isEvo ? 0.62 : 0.42;
        const ph = isEvo ? 0.68 : (isMax ? 0.56 : 0.42);
        const pl = isEvo ? 1.22 : (isMax ? 0.96 : 0.78);
        const pod = new THREE.Group();
        pod.position.set(sx + (isEvo ? sign * 0.12 : 0), isEvo ? 0.50 : 0.42, -0.05);
        if (isEvo) pod.rotation.x = -0.18;
        g.add(pod);
        addMesh(pod, new THREE.BoxGeometry(pw, ph, pl), P.body, 0, 0, 0);
        addMesh(pod, new THREE.BoxGeometry(pw + 0.04, 0.10, pl * 0.85), P.sub, 0, ph * 0.5 + 0.03, 0);
        const rows = isEvo ? [-0.20, -0.06, 0.08, 0.22] : (isMax ? [-0.14, 0.02, 0.18] : [-0.08, 0.10]);
        const cols = isEvo ? [-0.18, 0, 0.18] : [-0.10, 0.10];
        for (const ry of rows) {
          for (const rx of cols) {
            addMesh(pod, new THREE.ConeGeometry(0.052, 0.22, 8), isEvo ? P.glow : P.flame, rx, ry, pl * 0.5 + 0.06, Math.PI / 2);
          }
        }
        if (isEvo) {
          // Open armored blast-hatch lid + side stabilizer fin
          addMesh(pod, new THREE.BoxGeometry(pw, 0.07, 0.42), P.accent, 0, ph * 0.5 + 0.20, pl * 0.35, -0.65, 0, 0);
          addMesh(pod, new THREE.BoxGeometry(0.08, 0.44, 0.58), P.sub, sign * (pw * 0.5 + 0.06), 0.12, -0.22, 0, 0, sign * -0.35);
        }
      }
    } else if (weaponId === 'gatling') {
      // Tier 1: Single Coaxial | Tier 2: Dual Roof Rotary | Tier 3 (EVO): Quad-Vulcan Drum Pods with Armored Cooling Shrouds
      const xs = isMax ? [-0.68, 0.68] : [0.62];
      for (const sx of xs) {
        const sign = sx > 0 ? 1 : -1;
        addMesh(g, new THREE.BoxGeometry(isEvo ? 0.46 : 0.32, isEvo ? 0.34 : 0.26, isEvo ? 0.78 : 0.56), P.body, sx, 0.78, 0.12);
        if (isEvo) {
          // Cylindrical side ammo drum magazine + top feed chute
          addMesh(g, new THREE.CylinderGeometry(0.22, 0.22, 0.36, 12), P.sub, sx + sign * 0.28, 0.74, -0.04, 0, 0, Math.PI / 2);
          addMesh(g, new THREE.BoxGeometry(0.48, 0.08, 0.36), P.accent, sx, 0.98, 0.14);
        }
        const bCount = isEvo ? 8 : (isMax ? 6 : 4);
        const bLen = isEvo ? 1.85 : (isMax ? 1.45 : 1.10);
        for (let b = 0; b < bCount; b++) {
          const ba = (b / bCount) * Math.PI * 2;
          const br = isEvo ? 0.12 : 0.09;
          addMesh(g, new THREE.CylinderGeometry(0.032, 0.032, bLen, 6), P.metal, sx + Math.cos(ba) * br, 0.78 + Math.sin(ba) * br, 0.52 + bLen * 0.5, Math.PI / 2);
        }
        if (isMax) addMesh(g, new THREE.TorusGeometry(isEvo ? 0.17 : 0.14, 0.032, 6, 12), P.glow, sx, 0.78, 0.52 + bLen * 0.78);
        if (isEvo) addMesh(g, new THREE.CylinderGeometry(0.19, 0.19, 0.26, 12), P.sub, sx, 0.78, 0.85, Math.PI / 2);
      }
    } else if (weaponId === 'blade') {
      // Turret-Barrel Mounted Plasma Greatsword: physically swings with the main cannon barrel!
      addMesh(g, new THREE.CylinderGeometry(0.28, 0.32, 0.56, 12), P.sub, 0, 0.34, 1.35, Math.PI / 2);
      addMesh(g, new THREE.BoxGeometry(isEvo ? 1.38 : 0.82, 0.22, 0.38), P.accent, 0, 0.34, 1.56);
      const bLen = isEvo ? 3.45 : (isMax ? 2.75 : 2.05);
      addMesh(g, new THREE.BoxGeometry(isEvo ? 0.34 : 0.22, 0.11, bLen), P.glow, 0, 0.34, 1.68 + bLen * 0.5);
      addMesh(g, new THREE.BoxGeometry(0.12, 0.16, bLen * 0.82), P.metal, 0, 0.34, 1.68 + bLen * 0.41);
      addMesh(g, new THREE.ConeGeometry(isEvo ? 0.24 : 0.16, 0.68, 4), P.glow, 0, 0.34, 1.68 + bLen + 0.28, Math.PI / 2);
      if (isMax) {
        for (const sx of [-0.30, 0.30]) {
          addMesh(g, new THREE.BoxGeometry(0.09, 0.09, bLen * 0.76), P.secondaryGlow, sx, 0.36, 1.72 + bLen * 0.38);
        }
      }
      if (isEvo) {
        // Excalibur Swept Cross-Guard Wings & Twin Outrigger Floating Energy Blades on the Cannon Barrel
        for (const sx of [-1, 1]) {
          addMesh(g, new THREE.BoxGeometry(0.86, 0.14, 0.26), P.accent, sx * 0.76, 0.36, 1.64, 0, sx * -0.38, sx * 0.12);
          addMesh(g, new THREE.ConeGeometry(0.16, 1.95, 4), P.glow, sx * 0.62, 0.36, 2.75, Math.PI / 2, 0, sx * -0.10);
        }
      }
      g.userData.isBarrelBlade = true;
    } else if (weaponId === 'orbital_saw') {
      // Tier 1: Side Pylons | Tier 2: Wide Ring Pylons | Tier 3 (EVO): Elevated Twin-Gyro Magnetic Towers with Saw-Guard Arms
      for (const sx of [-1.44, 1.44]) {
        const sign = sx > 0 ? 1 : -1;
        addMesh(g, new THREE.CylinderGeometry(0.15, 0.20, isEvo ? 0.68 : 0.36, 10), P.body, sx, isEvo ? 0.92 : 0.78, 0.12);
        addMesh(g, new THREE.TorusGeometry(isEvo ? 0.46 : (isMax ? 0.34 : 0.25), 0.05, 8, 16), P.glow, sx, isEvo ? 1.28 : 0.98, 0.12, Math.PI / 2);
        if (isEvo) {
          addMesh(g, new THREE.TorusGeometry(0.34, 0.038, 8, 16), P.secondaryGlow, sx, 1.28, 0.12, Math.PI / 3, sign * 0.4, 0);
          addMesh(g, new THREE.OctahedronGeometry(0.16, 0), P.glow, sx, 1.44, 0.12);
          addMesh(g, new THREE.BoxGeometry(0.44, 0.10, 0.72), P.sub, sx + sign * 0.16, 0.76, 0.12);
        }
      }
    } else if (weaponId === 'lightning') {
      // Tier 1: Single Tesla Mast | Tier 2: Twin Masts | Tier 3 (EVO): Triple Cathedral Arc Spires + Bridging HV Busbar + Crown Prongs
      const xs = isEvo ? [-0.56, 0, 0.56] : (isMax ? [-0.46, 0.46] : [-0.48]);
      for (const sx of xs) {
        const h = (isEvo && sx === 0) ? 1.48 : (isMax ? 1.15 : 0.85);
        addMesh(g, new THREE.CylinderGeometry(0.09, 0.16, h, 10), P.accent, sx, 0.62 + h * 0.5, -0.62);
        addMesh(g, new THREE.TorusGeometry(0.22, 0.04, 8, 14), P.glow, sx, 0.82 + h * 0.45, -0.62, Math.PI / 2);
        if (isEvo) addMesh(g, new THREE.TorusGeometry(0.17, 0.035, 8, 14), P.secondaryGlow, sx, 0.82 + h * 0.72, -0.62, Math.PI / 2);
        addMesh(g, new THREE.SphereGeometry(isEvo ? 0.21 : (isMax ? 0.17 : 0.13), 10, 10), P.glow, sx, 0.66 + h, -0.62);
      }
      if (isEvo) {
        // Horizontal HV Capacitor Arch bridging all 3 spires
        addMesh(g, new THREE.BoxGeometry(1.28, 0.12, 0.18), P.sub, 0, 1.42, -0.62);
        addMesh(g, new THREE.CylinderGeometry(0.04, 0.04, 1.16, 8), P.glow, 0, 1.56, -0.62, 0, 0, Math.PI / 2);
      }
    } else if (weaponId === 'drill') {
      // Tier 1: Left Rail-Drill | Tier 2: Twin Coils | Tier 3 (EVO): Symmetrical Twin-Cheek Winged Hyper-Lance Catapults!
      const xs = isEvo ? [-1.08, 1.08] : [-1.05];
      for (const sx of xs) {
        const sign = sx > 0 ? 1 : -1;
        addMesh(g, new THREE.BoxGeometry(0.30, 0.30, isEvo ? 1.92 : 1.55), P.body, sx, 0.42, 0.78);
        addMesh(g, new THREE.ConeGeometry(isEvo ? 0.26 : (isMax ? 0.22 : 0.18), isEvo ? 1.15 : (isMax ? 0.84 : 0.62), 8), P.metal, sx, 0.42, isEvo ? 2.22 : 1.82, Math.PI / 2);
        addMesh(g, new THREE.TorusGeometry(0.22, 0.035, 6, 14), P.glow, sx, 0.42, 1.25);
        if (isMax) addMesh(g, new THREE.TorusGeometry(0.22, 0.035, 6, 14), P.secondaryGlow, sx, 0.42, 1.62);
        if (isEvo) {
          addMesh(g, new THREE.TorusGeometry(0.25, 0.04, 6, 14), P.glow, sx, 0.42, 1.96);
          addMesh(g, new THREE.BoxGeometry(0.46, 0.07, 0.82), P.sub, sx + sign * 0.26, 0.46, 0.68, 0, sign * -0.25, 0);
        }
      }
    } else if (weaponId === 'molotov') {
      // Tier 1: Dual Fuel Drums | Tier 2: Larger Drums | Tier 3 (EVO): Quad-Drum Armored Hellfire Reactor Cage + Vertical Flame Stacks
      const pairs = isEvo ? [[-0.64, 1.14], [0.64, 1.14], [-0.36, 1.44], [0.36, 1.44]] : [[-0.52, 1.15], [0.52, 1.15]];
      for (const [sx, sy] of pairs) {
        addMesh(g, new THREE.CylinderGeometry(0.18, 0.18, isEvo ? 0.96 : (isMax ? 0.84 : 0.66), 10), isEvo ? P.glow : P.flame, sx, sy, -1.14, Math.PI / 2);
        addMesh(g, new THREE.TorusGeometry(0.20, 0.03, 6, 12), P.sub, sx, sy, -1.14);
      }
      if (isEvo) {
        addMesh(g, new THREE.BoxGeometry(1.56, 0.10, 0.92), P.body, 0, 1.66, -1.14);
        for (const sx of [-0.68, 0.68]) {
          addMesh(g, new THREE.CylinderGeometry(0.07, 0.09, 0.56, 8), P.metal, sx, 1.84, -1.36);
          addMesh(g, new THREE.ConeGeometry(0.10, 0.34, 8), P.glow, sx, 2.22, -1.36);
        }
      }
    } else if (weaponId === 'boomerang') {
      // Tier 1: Right Disc Launcher | Tier 2: Larger Ring | Tier 3 (EVO): Dual-Cheek Magnetic Star-Chakram Catapult Arms
      const xs = isEvo ? [-1.04, 1.04] : [1.02];
      for (const sx of xs) {
        addMesh(g, new THREE.BoxGeometry(isEvo ? 0.40 : 0.32, 0.20, isEvo ? 0.92 : 0.68), P.body, sx, 0.46, 0.48);
        addMesh(g, new THREE.TorusGeometry(isEvo ? 0.40 : (isMax ? 0.32 : 0.24), 0.045, 6, 16), P.glow, sx, 0.58, 0.74, Math.PI / 2);
        if (isEvo) {
          for (let k = 0; k < 4; k++) {
            const ka = (k / 4) * Math.PI * 2;
            addMesh(g, new THREE.ConeGeometry(0.08, 0.28, 4), P.metal, sx + Math.cos(ka) * 0.44, 0.58, 0.74 + Math.sin(ka) * 0.44, Math.PI / 2, 0, -ka);
          }
        }
      }
    } else if (weaponId === 'shock_dash') {
      // Tier 1: Side Thrusters | Tier 2: Longer Pods | Tier 3 (EVO): Swept Delta-Wing Hyper-Sonic Booster Nacelles + Twin Cones
      for (const sx of [-1.28, 1.28]) {
        const sign = sx > 0 ? 1 : -1;
        addMesh(g, new THREE.BoxGeometry(isEvo ? 0.42 : 0.32, isEvo ? 0.36 : 0.30, isEvo ? 1.42 : (isMax ? 1.15 : 0.88)), P.body, sx, 0.68, -0.58);
        addMesh(g, new THREE.ConeGeometry(isEvo ? 0.24 : (isMax ? 0.20 : 0.15), isEvo ? 0.95 : (isMax ? 0.74 : 0.52), 8), P.glow, sx, 0.68, isEvo ? -1.52 : -1.28, -Math.PI / 2);
        if (isEvo) {
          addMesh(g, new THREE.BoxGeometry(0.72, 0.08, 0.96), P.sub, sx + sign * 0.38, 0.74, -0.64, 0, sign * -0.42, sign * 0.16);
          addMesh(g, new THREE.BoxGeometry(0.64, 0.05, 0.14), P.secondaryGlow, sx + sign * 0.40, 0.77, -0.32, 0, sign * -0.42, 0);
        }
      }
    } else if (weaponId === 'drone') {
      // Tier 1: Rear Pad | Tier 2: Expanded Ring | Tier 3 (EVO): Angled Twin-Catapult Carrier Flight Deck + Control Tower
      addMesh(g, new THREE.BoxGeometry(isEvo ? 1.58 : 1.12, isEvo ? 0.18 : 0.12, isEvo ? 1.18 : 0.86), P.body, 0, 1.16, -1.22);
      addMesh(g, new THREE.TorusGeometry(isEvo ? 0.54 : (isMax ? 0.44 : 0.34), 0.04, 6, 18), P.glow, 0, 1.28, -1.22, Math.PI / 2);
      if (isEvo) {
        for (const sx of [-0.56, 0.56]) {
          addMesh(g, new THREE.BoxGeometry(0.22, 0.10, 1.32), P.sub, sx, 1.28, -1.16, 0.08, 0, 0);
          addMesh(g, new THREE.BoxGeometry(0.08, 0.05, 1.18), P.secondaryGlow, sx, 1.34, -1.16, 0.08, 0, 0);
        }
        addMesh(g, new THREE.BoxGeometry(0.24, 0.46, 0.28), P.dark, 0.68, 1.46, -1.52);
        addMesh(g, new THREE.SphereGeometry(0.11, 8, 8), P.glow, 0.68, 1.74, -1.52);
      }
    } else if (weaponId === 'turret_pod') {
      // Tier 1: Right Sentry | Tier 2: Dual Sentries | Tier 3 (EVO): Armored Aegis Mini-Turrets with Twin Barrels & Radar Dome
      const xs = isMax ? [-0.94, 0.94] : [0.92];
      for (const sx of xs) {
        addMesh(g, new THREE.CylinderGeometry(isEvo ? 0.28 : 0.20, isEvo ? 0.34 : 0.24, isEvo ? 0.36 : 0.28, 10), P.body, sx, 1.14, 0.74);
        if (isEvo) {
          for (const bx of [-0.08, 0.08]) {
            addMesh(g, new THREE.CylinderGeometry(0.048, 0.055, 0.95, 8), P.metal, sx + bx, 1.20, 1.22, Math.PI / 2);
          }
          addMesh(g, new THREE.SphereGeometry(0.16, 10, 8), P.glow, sx, 1.38, 0.74);
          addMesh(g, new THREE.TorusGeometry(0.28, 0.03, 6, 14), P.accent, sx, 1.32, 0.74, Math.PI / 2);
        } else {
          addMesh(g, new THREE.CylinderGeometry(0.05, 0.05, 0.72, 8), P.metal, sx, 1.18, 1.12, Math.PI / 2);
          if (isMax) addMesh(g, new THREE.SphereGeometry(0.11, 8, 8), P.glow, sx, 1.32, 0.74);
        }
      }
    } else if (weaponId === 'forcefield') {
      // Tier 1: Dome | Tier 2: Ringed Dome | Tier 3 (EVO): Crowned Geodesic Spire + 4 Floating Perimeter Shield Pylons
      addMesh(g, new THREE.CylinderGeometry(0.32, 0.40, 0.16, 10), P.sub, 0, 0.76, -0.05);
      addMesh(g, new THREE.SphereGeometry(isEvo ? 0.40 : (isMax ? 0.33 : 0.26), 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), P.glow, 0, 0.80, -0.05);
      if (isMax) addMesh(g, new THREE.TorusGeometry(0.46, 0.035, 8, 20), P.secondaryGlow, 0, 0.90, -0.05, Math.PI / 2);
      if (isEvo) {
        addMesh(g, new THREE.TorusGeometry(0.58, 0.035, 8, 22), P.glow, 0, 1.02, -0.05, Math.PI / 2 + 0.32);
        for (let k = 0; k < 4; k++) {
          const ka = (k / 4) * Math.PI * 2 + Math.PI / 4;
          addMesh(g, new THREE.OctahedronGeometry(0.12, 0), P.glow, Math.cos(ka) * 0.62, 1.06, -0.05 + Math.sin(ka) * 0.62);
        }
      }
    } else if (weaponId === 'laser') {
      // Tier 1: Uplink Dish | Tier 2: Wide Dish | Tier 3 (EVO): Articulated Orbital Prism Tower with 3 Focusing Crystal Fins
      addMesh(g, new THREE.CylinderGeometry(0.09, 0.15, isEvo ? 0.78 : 0.52, 8), P.sub, 0.44, isEvo ? 1.02 : 0.92, -0.62);
      addMesh(g, new THREE.ConeGeometry(isEvo ? 0.48 : (isMax ? 0.36 : 0.28), 0.28, 14), P.accent, 0.44, isEvo ? 1.44 : 1.22, -0.62, Math.PI);
      addMesh(g, new THREE.OctahedronGeometry(isEvo ? 0.18 : 0.10, 0), P.glow, 0.44, isEvo ? 1.66 : 1.38, -0.62);
      if (isEvo) {
        for (let k = 0; k < 3; k++) {
          const ka = (k / 3) * Math.PI * 2;
          addMesh(g, new THREE.BoxGeometry(0.07, 0.48, 0.18), P.secondaryGlow, 0.44 + Math.cos(ka) * 0.38, 1.56, -0.62 + Math.sin(ka) * 0.38, 0, -ka, 0.28);
        }
      }
    } else if (weaponId === 'chain_flail') {
      // Turret-roof heavy chain-winch anchor + spiked flail cradle
      addMesh(g, new THREE.CylinderGeometry(0.28, 0.34, 0.36, 10), P.sub, 0, 0.88, -0.35);
      addMesh(g, new THREE.TorusGeometry(0.32, 0.05, 8, 16), P.glow, 0, 1.06, -0.35, Math.PI / 2);
      if (isEvo) addMesh(g, new THREE.DodecahedronGeometry(0.26, 0), P.accent, 0, 1.24, -0.35);
    } else if (weaponId === 'seismic_hammer') {
      // Front hull twin hydraulic seismic slam rams
      for (const sx of [-0.95, 0.95]) {
        addMesh(g, new THREE.BoxGeometry(0.36, 0.42, isEvo ? 1.15 : 0.82), P.body, sx, 0.56, 1.58);
        addMesh(g, new THREE.BoxGeometry(0.46, 0.32, 0.28), P.glow, sx, 0.52, isEvo ? 2.18 : 1.98);
      }
    } else if (weaponId === 'cluster_mortar') {
      // Rear-deck angled twin/quad siege mortar tubes
      const xs = isEvo ? [-0.72, -0.26, 0.26, 0.72] : [-0.48, 0.48];
      for (const sx of xs) {
        addMesh(g, new THREE.CylinderGeometry(0.16, 0.20, isEvo ? 1.05 : 0.78, 10), P.body, sx, 1.05, -0.88, -0.45);
        addMesh(g, new THREE.TorusGeometry(0.17, 0.035, 6, 12), P.glow, sx, 1.35, -0.72, -0.45);
      }
    } else if (weaponId === 'flak_burst') {
      // Turret cheek quad flak scatter-barrels
      for (const sx of [-0.76, 0.76]) {
        addMesh(g, new THREE.BoxGeometry(0.28, 0.28, 0.65), P.sub, sx, 0.58, 0.35);
        addMesh(g, new THREE.CylinderGeometry(0.08, 0.11, isEvo ? 1.15 : 0.82, 8), P.metal, sx, 0.58, 0.92, Math.PI / 2);
      }
    } else if (weaponId === 'cryo_thrower') {
      // Frost-nozzle projector + cyan liquid-nitrogen side canisters
      for (const sx of [-0.82, 0.82]) {
        addMesh(g, new THREE.CylinderGeometry(0.16, 0.16, 0.82, 10), MATS.cyanGlow, sx, 0.64, -0.22, Math.PI / 2);
      }
      addMesh(g, new THREE.ConeGeometry(0.22, 0.58, 10), P.glow, -0.52, 0.52, 1.25, -Math.PI / 2);
    } else if (weaponId === 'acid_sprayer') {
      // Pressurized bio-acid globe tank + twin sprayer nozzles
      addMesh(g, new THREE.SphereGeometry(isEvo ? 0.38 : 0.28, 10, 10), MATS.emeraldGlow, -0.55, 0.95, -0.55);
      addMesh(g, new THREE.CylinderGeometry(0.08, 0.10, 0.95, 8), P.sub, -0.55, 0.56, 0.95, Math.PI / 2);
    } else if (weaponId === 'twin_autocannon') {
      // Heavy long-barrel twin autocannons flanking main turret
      for (const sx of [-0.52, 0.52]) {
        addMesh(g, new THREE.CylinderGeometry(0.075, 0.095, isEvo ? 2.15 : 1.55, 10), P.metal, sx, 0.46, 1.28, Math.PI / 2);
        if (isEvo) addMesh(g, new THREE.TorusGeometry(0.11, 0.028, 6, 12), P.glow, sx, 0.46, 1.95);
      }
    } else if (weaponId === 'ricochet_disc') {
      // Roof magnetic disc-slinger rail
      addMesh(g, new THREE.BoxGeometry(0.56, 0.14, 0.92), P.sub, 0, 0.94, 0.22);
      addMesh(g, new THREE.CylinderGeometry(0.32, 0.32, 0.08, 14), P.glow, 0, 1.04, 0.34);
    } else if (weaponId === 'afterburner_trail') {
      // Rear triple plasma afterburner exhaust nozzles
      for (const sx of [-0.75, 0, 0.75]) {
        addMesh(g, new THREE.ConeGeometry(0.20, isEvo ? 0.95 : 0.65, 10), P.flame, sx, 0.58, -2.18, -Math.PI / 2);
      }
    } else if (weaponId === 'arc_whip') {
      // Side flexible plasma-whip emitter coils
      for (const sx of [-1.32, 1.32]) {
        addMesh(g, new THREE.CylinderGeometry(0.14, 0.18, 0.52, 10), P.accent, sx, 0.84, 0.42);
        addMesh(g, new THREE.SphereGeometry(0.16, 8, 8), P.glow, sx, 1.14, 0.42);
      }
    } else if (weaponId === 'mine_layer') {
      // Rear hull armored mine-chute dispenser rack
      addMesh(g, new THREE.BoxGeometry(1.36, 0.36, 0.52), P.body, 0, 0.66, -1.92);
      for (const sx of [-0.42, 0, 0.42]) {
        addMesh(g, new THREE.CylinderGeometry(0.16, 0.16, 0.12, 10), P.glow, sx, 0.68, -2.18, Math.PI / 2);
      }
    } else if (weaponId === 'hover_sentinel') {
      // Elevated holographic sentinel command mast
      addMesh(g, new THREE.CylinderGeometry(0.08, 0.12, 0.85, 8), P.metal, -0.46, 1.12, -0.58);
      addMesh(g, new THREE.OctahedronGeometry(isEvo ? 0.28 : 0.20, 0), P.secondaryGlow, -0.46, 1.64, -0.58);
    } else if (weaponId === 'emp_nova') {
      // Dorsal pulsing electromagnetic torus ring
      addMesh(g, new THREE.TorusGeometry(isEvo ? 0.86 : 0.64, 0.05, 8, 22), MATS.cyanGlow, 0, 0.96, -0.08, Math.PI / 2);
    } else if (weaponId === 'nano_swarm') {
      // Emerald nano-hive canisters on hull flanks
      for (const sx of [-1.26, 1.26]) {
        addMesh(g, new THREE.CylinderGeometry(0.16, 0.16, 0.62, 10), MATS.emeraldGlow, sx, 0.82, -0.75);
      }
    } else if (weaponId === 'astral_bladestorm') {
      // ★ TRANSCENDENT 2-SLOT PART: Twin Golden-Cyan Astral Excalibur Barrel Greatsword + Swept Halo Wings!
      addMesh(g, new THREE.CylinderGeometry(0.34, 0.38, 0.68, 12), MATS.goldCore, 0, 0.36, 1.38, Math.PI / 2);
      addMesh(g, new THREE.BoxGeometry(1.78, 0.26, 0.44), MATS.goldCore, 0, 0.36, 1.62);
      const bLen = 4.15;
      addMesh(g, new THREE.BoxGeometry(0.44, 0.13, bLen), MATS.cyanGlow, 0, 0.36, 1.75 + bLen * 0.5);
      addMesh(g, new THREE.BoxGeometry(0.20, 0.19, bLen * 0.90), MATS.goldCore, 0, 0.36, 1.75 + bLen * 0.45);
      addMesh(g, new THREE.ConeGeometry(0.30, 0.92, 4), MATS.whiteHot, 0, 0.36, 1.75 + bLen + 0.38, Math.PI / 2);
      for (const sx of [-1, 1]) {
        addMesh(g, new THREE.BoxGeometry(1.08, 0.16, 0.30), MATS.goldCore, sx * 0.92, 0.38, 1.68, 0, sx * -0.42, sx * 0.14);
        addMesh(g, new THREE.ConeGeometry(0.20, 2.55, 4), MATS.cyanGlow, sx * 0.78, 0.38, 3.05, Math.PI / 2, 0, sx * -0.10);
        addMesh(g, new THREE.TorusGeometry(0.42, 0.05, 8, 18), MATS.goldCore, sx * 1.12, 0.88, 0.05, Math.PI / 2);
      }
      g.userData.isBarrelBlade = true;
    } else if (weaponId === 'armageddon_siege') {
      // ★ TRANSCENDENT 2-SLOT [아마겟돈 열핵 공성포]: Twin Heavy Thermonuclear Siege Howitzers + Rear Blue-Hellfire Fusion Reactor Drum
      addMesh(g, new THREE.BoxGeometry(1.48, 0.34, 1.16), P.body, 0, 0.72, 0.38);
      addMesh(g, new THREE.BoxGeometry(1.16, 0.16, 0.62), MATS.goldCore, 0, 0.96, 0.36);
      // Upper ballistic rangefinder optic pod
      addMesh(g, new THREE.BoxGeometry(0.46, 0.24, 0.52), P.dark, 0, 1.14, 0.48);
      addMesh(g, new THREE.BoxGeometry(0.32, 0.10, 0.08), MATS.cyanGlow, 0, 1.15, 0.76);
      for (const sx of [-0.62, 0.62]) {
        addMesh(g, new THREE.BoxGeometry(0.42, 0.44, 1.05), MATS.goldCore, sx, 0.58, 0.88);
        addMesh(g, new THREE.CylinderGeometry(0.18, 0.23, 2.45, 14), P.metal, sx, 0.58, 2.08, Math.PI / 2);
        addMesh(g, new THREE.CylinderGeometry(0.24, 0.24, 0.55, 12), P.sub, sx, 0.58, 1.45, Math.PI / 2);
        addMesh(g, new THREE.TorusGeometry(0.21, 0.045, 8, 16), MATS.cyanGlow, sx, 0.58, 2.55);
        addMesh(g, new THREE.BoxGeometry(0.36, 0.34, 0.44), MATS.goldCore, sx, 0.58, 3.32);
        addMesh(g, new THREE.CylinderGeometry(0.13, 0.13, 0.12, 12), MATS.whiteHot, sx, 0.58, 3.55, Math.PI / 2);
      }
      // Rear Quad Blue-Plasma Napalm Core Cage & Exhaust Stacks
      addMesh(g, new THREE.BoxGeometry(1.56, 0.24, 0.88), P.sub, 0, 0.92, -0.96);
      for (const [cx, cy] of [[-0.50, 1.14], [0.50, 1.14], [-0.20, 1.36], [0.20, 1.36]]) {
        addMesh(g, new THREE.CylinderGeometry(0.16, 0.16, 0.86, 12), MATS.cyanGlow, cx, cy, -0.98, Math.PI / 2);
        addMesh(g, new THREE.TorusGeometry(0.17, 0.03, 6, 12), MATS.goldCore, cx, cy, -0.76);
      }
      for (const sx of [-0.66, 0.66]) {
        addMesh(g, new THREE.CylinderGeometry(0.09, 0.12, 0.72, 10), MATS.gunmetal, sx, 1.38, -1.24, -0.25);
        addMesh(g, new THREE.ConeGeometry(0.13, 0.34, 10), MATS.cyanGlow, sx, 1.76, -1.33);
      }
    } else if (weaponId === 'zeus_judgement') {
      // ★ TRANSCENDENT 2-SLOT [천벌의 제우스 궤도포]: Olympus Grand Tesla Spire + Satellite Orbital Parabola Dish + Dual Lightning Halo Rings
      addMesh(g, new THREE.CylinderGeometry(0.46, 0.58, 0.34, 12), P.sub, 0, 0.84, -0.25);
      addMesh(g, new THREE.CylinderGeometry(0.16, 0.28, 1.55, 10), MATS.goldCore, 0, 1.62, -0.25);
      for (let k = 0; k < 4; k++) {
        addMesh(g, new THREE.TorusGeometry(0.34 - k * 0.04, 0.038, 8, 18), MATS.cyanGlow, 0, 1.14 + k * 0.30, -0.25, Math.PI / 2);
      }
      addMesh(g, new THREE.OctahedronGeometry(0.32, 0), MATS.whiteHot, 0, 2.56, -0.25);
      addMesh(g, new THREE.TorusGeometry(0.76, 0.042, 8, 28), MATS.goldCore, 0, 2.08, -0.25, Math.PI / 2 + 0.34, 0, 0.24);
      addMesh(g, new THREE.TorusGeometry(0.64, 0.036, 8, 24), MATS.cyanGlow, 0, 2.08, -0.25, Math.PI / 2 - 0.34, 0, -0.24);
      // Twin Flanking Storm Arc Pylons + Orbital Laser Dish
      for (const sx of [-0.82, 0.82]) {
        addMesh(g, new THREE.CylinderGeometry(0.11, 0.18, 1.05, 8), P.body, sx, 1.18, -0.18, 0, 0, sx > 0 ? -0.18 : 0.18);
        addMesh(g, new THREE.TorusGeometry(0.22, 0.035, 6, 14), MATS.goldCore, sx * 1.08, 1.46, -0.18, Math.PI / 2);
        addMesh(g, new THREE.OctahedronGeometry(0.18, 0), MATS.violetGlow, sx * 1.14, 1.78, -0.18);
      }
      // Forward Orbital Focusing Parabola Dish
      addMesh(g, new THREE.CylinderGeometry(0.08, 0.12, 0.62, 8), MATS.goldCore, 0, 1.08, 0.68, 0.45);
      addMesh(g, new THREE.ConeGeometry(0.46, 0.26, 16), P.metal, 0, 1.36, 0.88, Math.PI + 0.45);
      addMesh(g, new THREE.SphereGeometry(0.13, 10, 10), MATS.cyanGlow, 0, 1.48, 0.98);
    } else if (weaponId === 'valkyrie_armada') {
      // ★ TRANSCENDENT 2-SLOT [발키리 강습 모함단]: Twin Angled Carrier Flight Decks + Docked Valkyrie Drones + Island Bridge & VLS Silos
      addMesh(g, new THREE.BoxGeometry(1.62, 0.24, 1.36), P.sub, 0, 0.92, -0.68);
      // Starboard Carrier Island Command Bridge & Radar Mast
      addMesh(g, new THREE.BoxGeometry(0.38, 0.56, 0.74), P.body, 0.56, 1.30, -0.78);
      addMesh(g, new THREE.BoxGeometry(0.42, 0.14, 0.52), MATS.cyanGlow, 0.56, 1.46, -0.74);
      addMesh(g, new THREE.CylinderGeometry(0.04, 0.05, 0.46, 8), MATS.goldCore, 0.56, 1.80, -0.82);
      addMesh(g, new THREE.BoxGeometry(0.44, 0.10, 0.06), MATS.goldCore, 0.56, 1.98, -0.82);
      // Port & Starboard Angled Catapult Flight Decks + Mini Valkyrie Strike Drones
      for (const sx of [-1.22, 1.22]) {
        const sign = sx > 0 ? 1 : -1;
        const deck = new THREE.Group();
        deck.position.set(sx, 0.88, -0.15);
        deck.rotation.z = sign * -0.10;
        g.add(deck);
        addMesh(deck, new THREE.BoxGeometry(0.86, 0.14, 2.48), P.body, 0, 0, 0);
        addMesh(deck, new THREE.BoxGeometry(0.12, 0.16, 2.26), MATS.cyanGlow, -sign * 0.10, 0.02, 0.04);
        addMesh(deck, new THREE.BoxGeometry(0.76, 0.16, 0.12), MATS.goldCore, 0, 0.02, 1.12);
        // Miniature Valkyrie Delta-Wing Drone ready on catapult
        addMesh(deck, new THREE.ConeGeometry(0.22, 0.68, 4), MATS.goldCore, 0, 0.20, 0.36, Math.PI / 2);
        addMesh(deck, new THREE.BoxGeometry(0.62, 0.05, 0.32), P.metal, 0, 0.19, 0.22);
        addMesh(deck, new THREE.SphereGeometry(0.08, 8, 8), MATS.whiteHot, 0, 0.22, 0.02);
        // Under-wing 6-cell MLRS VLS Missile Pod
        addMesh(deck, new THREE.BoxGeometry(0.54, 0.38, 0.86), P.sub, sign * 0.14, -0.26, 0.42);
        for (const rx of [-0.14, 0.14]) {
          for (const ry of [-0.08, 0.08]) {
            addMesh(deck, new THREE.ConeGeometry(0.055, 0.22, 8), MATS.fireOrange, sign * 0.14 + rx, -0.26 + ry, 0.90, Math.PI / 2);
          }
        }
      }
    } else if (weaponId === 'hyper_railstorm') {
      // ★ TRANSCENDENT 2-SLOT [하이퍼 레일 벌컨]: Central 5-Gate Electromagnetic Hyper-Rail Lance + Dual 6-Barrel Rotary Vulcan Drum Pods
      addMesh(g, new THREE.BoxGeometry(0.74, 0.36, 1.38), P.sub, 0, 0.86, 0.62);
      for (const rx of [-0.17, 0.17]) {
        addMesh(g, new THREE.BoxGeometry(0.10, 0.16, 3.05), MATS.goldCore, rx, 0.92, 1.88);
      }
      addMesh(g, new THREE.CylinderGeometry(0.07, 0.09, 2.95, 10), MATS.whiteHot, 0, 0.92, 1.86, Math.PI / 2);
      for (let k = 0; k < 5; k++) {
        addMesh(g, new THREE.TorusGeometry(0.26, 0.036, 6, 16), k % 2 === 0 ? MATS.cyanGlow : MATS.goldCore, 0, 0.92, 0.95 + k * 0.54);
      }
      // Flanking Dual 6-Barrel Rotary Vulcan Pods with Side Ammo Drums
      for (const sx of [-0.96, 0.96]) {
        const sign = sx > 0 ? 1 : -1;
        addMesh(g, new THREE.BoxGeometry(0.48, 0.42, 0.96), P.body, sx, 0.66, 0.44);
        addMesh(g, new THREE.CylinderGeometry(0.25, 0.25, 0.44, 12), MATS.goldCore, sx + sign * 0.34, 0.62, 0.38, 0, 0, Math.PI / 2);
        for (let b = 0; b < 6; b++) {
          const ba = (b / 6) * Math.PI * 2;
          addMesh(g, new THREE.CylinderGeometry(0.042, 0.042, 1.95, 8), P.metal, sx + Math.cos(ba) * 0.13, 0.66 + Math.sin(ba) * 0.13, 1.62, Math.PI / 2);
        }
        addMesh(g, new THREE.CylinderGeometry(0.21, 0.21, 0.24, 14), MATS.goldCore, sx, 0.66, 1.34, Math.PI / 2);
        addMesh(g, new THREE.TorusGeometry(0.19, 0.035, 6, 14), MATS.cyanGlow, sx, 0.66, 2.38);
      }
    } else if (weaponId === 'tempest_chakram') {
      // ★ TRANSCENDENT 2-SLOT [시공 폭풍 차크람]: Swept Supersonic Delta-Wing Booster Nacelles + Dual Floating 8-Blade Star-Chakram Launchers
      for (const sx of [-1.24, 1.24]) {
        const sign = sx > 0 ? 1 : -1;
        // Supersonic swept delta wing & plasma afterburner cone
        addMesh(g, new THREE.BoxGeometry(0.44, 0.36, 1.68), P.body, sx, 0.66, -0.35);
        addMesh(g, new THREE.BoxGeometry(1.12, 0.08, 1.04), MATS.goldCore, sx + sign * 0.52, 0.68, -0.45, 0, sign * -0.42, sign * -0.10);
        addMesh(g, new THREE.BoxGeometry(0.86, 0.05, 0.32), MATS.cyanGlow, sx + sign * 0.46, 0.72, -0.28, 0, sign * -0.42, sign * -0.10);
        addMesh(g, new THREE.ConeGeometry(0.23, 0.96, 10), MATS.cyanGlow, sx, 0.66, -1.52, -Math.PI / 2);
        // Elevated Magnetic Chakram Slinger Rail + Hovering 8-Blade Star Chakram
        addMesh(g, new THREE.BoxGeometry(0.36, 0.18, 1.12), P.sub, sx * 0.76, 0.94, 0.58);
        const cx = sx * 0.76, cy = 1.14, cz = 0.78;
        addMesh(g, new THREE.TorusGeometry(0.46, 0.052, 8, 22), MATS.cyanGlow, cx, cy, cz, Math.PI / 2);
        addMesh(g, new THREE.CylinderGeometry(0.18, 0.18, 0.09, 12), MATS.goldCore, cx, cy, cz);
        for (let b = 0; b < 4; b++) {
          addMesh(g, new THREE.BoxGeometry(1.14, 0.045, 0.13), b % 2 === 0 ? MATS.goldCore : MATS.whiteHot, cx, cy, cz, 0, (b / 4) * Math.PI, 0);
        }
      }
    } else if (weaponId === 'aegis_sanctuary') {
      // ★ TRANSCENDENT 2-SLOT [이지스 절대 성역]: Sacred Chalice Forcefield Dome + Golden Maltese Halo + 4 Corner Bastion Sentry Turrets
      addMesh(g, new THREE.CylinderGeometry(0.56, 0.68, 0.28, 16), MATS.goldCore, 0, 0.84, -0.06);
      addMesh(g, new THREE.SphereGeometry(0.52, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), MATS.emeraldGlow, 0, 0.94, -0.06);
      addMesh(g, new THREE.TorusGeometry(0.86, 0.055, 8, 28), MATS.goldCore, 0, 1.16, -0.06, Math.PI / 2);
      addMesh(g, new THREE.TorusGeometry(0.68, 0.038, 8, 24), MATS.cyanGlow, 0, 1.44, -0.06, Math.PI / 2);
      // Floating Sanctuary Cross Crown
      addMesh(g, new THREE.OctahedronGeometry(0.26, 0), MATS.whiteHot, 0, 1.72, -0.06);
      addMesh(g, new THREE.BoxGeometry(0.68, 0.10, 0.10), MATS.goldCore, 0, 1.72, -0.06);
      addMesh(g, new THREE.BoxGeometry(0.10, 0.10, 0.68), MATS.goldCore, 0, 1.72, -0.06);
      // 4 Hovering Bastion Twin-Barrel Mini-Turrets + Flanking Paladin Bulwark Shields
      for (const sx of [-0.94, 0.94]) {
        addMesh(g, new THREE.BoxGeometry(0.16, 0.72, 1.48), MATS.goldCore, sx * 1.32, 0.72, 0.05, 0, 0, sx > 0 ? -0.20 : 0.20);
        addMesh(g, new THREE.BoxGeometry(0.08, 0.44, 1.12), MATS.emeraldGlow, sx * 1.38, 0.74, 0.05, 0, 0, sx > 0 ? -0.20 : 0.20);
        for (const sz of [-0.68, 0.68]) {
          addMesh(g, new THREE.CylinderGeometry(0.22, 0.26, 0.24, 10), P.body, sx, 1.10, sz);
          addMesh(g, new THREE.SphereGeometry(0.15, 10, 8), MATS.goldCore, sx, 1.26, sz);
          for (const bx of [-0.07, 0.07]) {
            addMesh(g, new THREE.CylinderGeometry(0.035, 0.04, 0.56, 8), MATS.cyanGlow, sx + bx, 1.16, sz + 0.34, Math.PI / 2);
          }
        }
      }
    }
    return g;
  }

  const TURRET_MOUNTED_PARTS = new Set([
    'he_cannon', 'missile', 'gatling', 'lightning', 'drill', 'boomerang', 'forcefield', 'laser', 'blade',
    'chain_flail', 'flak_burst', 'cryo_thrower', 'acid_sprayer', 'twin_autocannon', 'ricochet_disc', 'hover_sentinel', 'emp_nova',
    'astral_bladestorm', 'armageddon_siege', 'zeus_judgement', 'valkyrie_armada', 'hyper_railstorm', 'tempest_chakram', 'aegis_sanctuary'
  ]);

  function attachWeaponParts(tankGroup, atkTraits, evos, skinId = null, transcends = null) {
    if (!tankGroup || !atkTraits) return;
    const ud = tankGroup.userData || {};
    const resolvedSkin = skinId || ud.skinId || (ud.isShark ? 'shark' : 'vanguard');
    const turret = ud.turret || tankGroup;
    if (ud.hullPartsGroup) tankGroup.remove(ud.hullPartsGroup);
    if (ud.turretPartsGroup) turret.remove(ud.turretPartsGroup);
    const hullParts = new THREE.Group();
    hullParts.name = 'AttachedHullParts';
    const turretParts = new THREE.Group();
    turretParts.name = 'AttachedTurretParts';
    const ids = Object.keys(atkTraits);
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const lv = atkTraits[id] || 0;
      if (lv <= 0) continue;
      const tier = (evos && evos[id]) ? 3 : (lv >= 5 ? 2 : 1);
      const part = createWeaponPart3D(id, tier, resolvedSkin);
      if (TURRET_MOUNTED_PARTS.has(id)) turretParts.add(part);
      else hullParts.add(part);
    }
    if (transcends) {
      for (const tid of Object.keys(transcends)) {
        if (!transcends[tid]) continue;
        const tPart = createWeaponPart3D(tid, 3, resolvedSkin);
        if (TURRET_MOUNTED_PARTS.has(tid)) turretParts.add(tPart);
        else hullParts.add(tPart);
      }
    }
    tankGroup.add(hullParts);
    turret.add(turretParts);
    ud.hullPartsGroup = hullParts;
    ud.turretPartsGroup = turretParts;
    tankGroup.userData = ud;
  }

  // ===========================================================================
  // 2. Stage-Themed 3D Environment Models (Rocks, Ruins, Bunkers, Silos, Xeno)
  // ===========================================================================
  function createEnvObject(type) {
    if (window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.createEnvObject) return window.SGR_BLENDER_AAA.createEnvObject(type);
    const root = new THREE.Group();
    const shMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.36, depthWrite: false });

    if (type === 'rock') {
      addMesh(root, new THREE.CircleGeometry(2.6, 16), shMat, 0, 0.03, 0, -Math.PI / 2);
      addMesh(root, new THREE.DodecahedronGeometry(1.65, 0), MATS.rockDark, -0.3, 1.05, 0.1, 0.2, 0.5, 0.1);
      addMesh(root, new THREE.DodecahedronGeometry(1.15, 0), MATS.rockLight, 1.05, 0.72, -0.55, 0.4, 1.1, 0.2);
      addMesh(root, new THREE.DodecahedronGeometry(0.75, 0), MATS.rockLight, -1.15, 0.48, 0.85, 0.1, 0.3, 0.5);
    } else if (type === 'ruin') {
      addMesh(root, new THREE.CircleGeometry(3.4, 18), shMat, 0, 0.03, 0, -Math.PI / 2);
      // L-shaped bombed concrete building walls
      addMesh(root, new THREE.BoxGeometry(3.6, 2.6, 0.48), MATS.concrete, 0, 1.3, -1.4);
      addMesh(root, new THREE.BoxGeometry(0.48, 2.2, 3.0), MATS.concrete, -1.6, 1.1, 0.1);
      // Broken upper corner & dark interior floor
      addMesh(root, new THREE.BoxGeometry(3.2, 0.18, 2.6), MATS.concreteDark, 0, 0.09, 0);
      addMesh(root, new THREE.BoxGeometry(1.5, 0.85, 0.50), MATS.concreteDark, -0.95, 2.85, -1.4, 0, 0, 0.12);
      // Exposed steel rebar pillars & rubble chunks
      for (const rx of [-1.2, 0.2, 1.4]) {
        addMesh(root, new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), MATS.rustSteel, rx, 2.85, -1.4, 0.12, 0, -0.15);
      }
      addMesh(root, new THREE.DodecahedronGeometry(0.65, 0), MATS.concreteDark, 0.85, 0.38, 0.55);
      addMesh(root, new THREE.BoxGeometry(0.9, 0.25, 0.7), MATS.concrete, 0.1, 0.2, 0.95, 0.1, 0.5, 0.2);
    } else if (type === 'bunker') {
      addMesh(root, new THREE.CircleGeometry(3.5, 20), shMat, 0, 0.03, 0, -Math.PI / 2);
      addMesh(root, new THREE.CylinderGeometry(2.3, 2.75, 1.55, 8), MATS.concrete, 0, 0.78, 0, 0, Math.PI / 8);
      addMesh(root, new THREE.CylinderGeometry(2.45, 2.45, 0.32, 8), MATS.concreteDark, 0, 1.65, 0, 0, Math.PI / 8);
      // Firing slit embrasure
      addMesh(root, new THREE.BoxGeometry(1.65, 0.34, 0.4), MATS.rubber, 0, 1.12, 2.35);
      // Sandbag barricade arc
      for (let i = -2; i <= 2; i++) {
        addMesh(root, new THREE.BoxGeometry(0.62, 0.32, 0.42), MATS.sandbag, i * 0.66, 0.22, 2.85, 0, i * 0.14);
      }
    } else if (type === 'silo') {
      addMesh(root, new THREE.CircleGeometry(2.8, 18), shMat, 0, 0.03, 0, -Math.PI / 2);
      addMesh(root, new THREE.CylinderGeometry(1.55, 1.55, 3.2, 16), MATS.rustSteel, 0, 1.6, 0);
      addMesh(root, new THREE.CylinderGeometry(1.60, 1.60, 0.38, 16), MATS.hazard, 0, 2.1, 0);
      addMesh(root, new THREE.SphereGeometry(1.55, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), MATS.concreteDark, 0, 3.2, 0);
      addMesh(root, new THREE.CylinderGeometry(0.22, 0.22, 2.6, 8), MATS.gunmetal, 1.75, 1.3, 0);
    } else if (type === 'crate') {
      addMesh(root, new THREE.CircleGeometry(2.3, 14), shMat, 0, 0.03, 0, -Math.PI / 2);
      addMesh(root, new THREE.BoxGeometry(1.45, 1.05, 1.45), MATS.crateOlive, -0.65, 0.52, 0.25, 0, 0.18);
      addMesh(root, new THREE.BoxGeometry(1.35, 0.95, 1.35), MATS.khakiArmor, 0.82, 0.48, -0.25, 0, -0.28);
      addMesh(root, new THREE.BoxGeometry(1.10, 0.85, 1.10), MATS.crateOlive, -0.15, 1.45, 0.05, 0, 0.42);
      addMesh(root, new THREE.BoxGeometry(1.14, 0.16, 1.14), MATS.hazard, -0.15, 1.50, 0.05, 0, 0.42);
    } else if (type === 'czech') {
      addMesh(root, new THREE.CircleGeometry(2.1, 14), shMat, 0, 0.03, 0, -Math.PI / 2);
      // Steel hedgehog anti-tank beams
      const beam = new THREE.BoxGeometry(0.26, 2.6, 0.26);
      addMesh(root, beam, MATS.rustSteel, 0, 0.92, 0, 0.65, 0, 0.55);
      addMesh(root, beam, MATS.rustSteel, 0, 0.92, 0, -0.65, 0.4, -0.55);
      addMesh(root, beam, MATS.gunmetal, 0, 0.92, 0, 0.2, -0.5, 0.95);
    } else if (type === 'foundry') {
      addMesh(root, new THREE.CircleGeometry(3.0, 18), shMat, 0, 0.03, 0, -Math.PI / 2);
      addMesh(root, new THREE.CylinderGeometry(1.1, 1.45, 3.6, 12), MATS.concreteDark, -0.6, 1.8, 0);
      addMesh(root, new THREE.CylinderGeometry(0.75, 0.95, 2.8, 12), MATS.rustSteel, 1.0, 1.4, 0.4);
      addMesh(root, new THREE.TorusGeometry(0.85, 0.18, 8, 16), MATS.moltenGlow, -0.6, 3.55, 0, Math.PI / 2);
      addMesh(root, new THREE.BoxGeometry(2.6, 0.36, 0.45), MATS.hazard, 0.1, 0.8, 1.2);
    } else if (type === 'monolith') {
      addMesh(root, new THREE.CircleGeometry(2.6, 18), shMat, 0, 0.03, 0, -Math.PI / 2);
      const body = new THREE.Group();
      body.position.set(0, 2.4, 0);
      root.add(body);
      addMesh(body, new THREE.CylinderGeometry(0.45, 1.15, 4.2, 4), MATS.alienObsidian, 0, 0, 0);
      const ring1 = addMesh(body, new THREE.TorusGeometry(1.55, 0.08, 8, 24), MATS.cyanGlow, 0, 0.2, 0, Math.PI / 2 + 0.25);
      root.userData = { body, ring1, bob: true };
    } else if (type === 'spire') {
      addMesh(root, new THREE.CircleGeometry(2.4, 16), shMat, 0, 0.03, 0, -Math.PI / 2);
      addMesh(root, new THREE.ConeGeometry(0.95, 3.8, 5), MATS.alienCrystal, 0, 1.9, 0, 0.08, 0.2, 0.05);
      addMesh(root, new THREE.ConeGeometry(0.65, 2.5, 5), MATS.cyanGlow, 0.95, 1.25, 0.45, 0.18, 0.6, -0.25);
      addMesh(root, new THREE.ConeGeometry(0.55, 2.1, 5), MATS.alienObsidian, -0.85, 1.05, -0.35, -0.15, 0.3, 0.22);
    } else if (type === 'hive_pod') {
      addMesh(root, new THREE.CircleGeometry(2.9, 18), shMat, 0, 0.03, 0, -Math.PI / 2);
      addMesh(root, new THREE.CylinderGeometry(1.65, 2.15, 0.65, 9), MATS.xenoChitin, 0, 0.32, 0);
      addMesh(root, new THREE.SphereGeometry(1.15, 10, 10), MATS.xenoBioRed, 0, 1.35, 0).scale.set(1, 1.38, 1);
      for (let k = 0; k < 4; k++) {
        const ka = (k / 4) * Math.PI * 2 + 0.4;
        addMesh(root, new THREE.ConeGeometry(0.42, 2.35, 5), MATS.xenoChitin, Math.cos(ka) * 1.35, 1.15, Math.sin(ka) * 1.35, Math.sin(ka) * -0.28, 0, Math.cos(ka) * 0.28);
      }
    } else if (type === 'ice_crystal') {
      addMesh(root, new THREE.CircleGeometry(2.7, 16), shMat, 0, 0.03, 0, -Math.PI / 2);
      const iceMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x0284c7, emissiveIntensity: 0.65, roughness: 0.12, metalness: 0.35, flatShading: true });
      addMesh(root, new THREE.ConeGeometry(1.12, 4.1, 6), iceMat, 0, 2.05, 0, 0.06, 0.4, -0.05);
      addMesh(root, new THREE.ConeGeometry(0.75, 2.8, 6), MATS.cyanGlow, -0.95, 1.35, 0.48, -0.2, 0.1, 0.24);
      addMesh(root, new THREE.ConeGeometry(0.68, 2.4, 6), iceMat, 0.92, 1.18, -0.42, 0.16, 0.5, -0.26);
    } else if (type === 'warp_gate') {
      addMesh(root, new THREE.CircleGeometry(3.1, 18), shMat, 0, 0.03, 0, -Math.PI / 2);
      addMesh(root, new THREE.CylinderGeometry(1.9, 2.2, 0.42, 8), MATS.alienObsidian, 0, 0.21, 0);
      const arch = addMesh(root, new THREE.TorusGeometry(1.85, 0.24, 8, 24, Math.PI * 1.3), MATS.xenoIndigo, 0, 2.05, 0, 0, 0, -Math.PI * 0.15);
      const core = addMesh(root, new THREE.OctahedronGeometry(0.62, 0), MATS.cyanGlow, 0, 2.05, 0);
      root.userData = { spinCore: core, arch };
    } else if (type === 'dyson_node') {
      addMesh(root, new THREE.CircleGeometry(2.9, 18), shMat, 0, 0.03, 0, -Math.PI / 2);
      addMesh(root, new THREE.CylinderGeometry(1.15, 1.55, 2.8, 6), MATS.alienObsidian, 0, 1.4, 0);
      addMesh(root, new THREE.TorusGeometry(1.42, 0.10, 8, 18), MATS.goldCore, 0, 2.55, 0, Math.PI / 2);
      const core = addMesh(root, new THREE.OctahedronGeometry(0.68, 0), MATS.goldCore, 0, 3.35, 0);
      root.userData = { spinCore: core };
    } else if (type === 'pine_tree') {
      addMesh(root, new THREE.CircleGeometry(2.7, 16), shMat, 0, 0.03, 0, -Math.PI / 2);
      const barkMat = new THREE.MeshStandardMaterial({ color: 0x4a321f, roughness: 0.9 });
      const leafDark = new THREE.MeshStandardMaterial({ color: 0x1b4d2e, roughness: 0.78, flatShading: true });
      const leafMid = new THREE.MeshStandardMaterial({ color: 0x266b3c, roughness: 0.75, flatShading: true });
      for (const [tx, tz, sc] of [[0, 0, 1.0], [-1.05, 0.65, 0.72], [0.95, -0.55, 0.64]]) {
        addMesh(root, new THREE.CylinderGeometry(0.18 * sc, 0.28 * sc, 1.5 * sc, 7), barkMat, tx, 0.75 * sc, tz);
        addMesh(root, new THREE.ConeGeometry(1.35 * sc, 1.85 * sc, 7), leafDark, tx, 1.85 * sc, tz);
        addMesh(root, new THREE.ConeGeometry(1.05 * sc, 1.65 * sc, 7), leafMid, tx, 2.85 * sc, tz);
        addMesh(root, new THREE.ConeGeometry(0.72 * sc, 1.35 * sc, 7), leafMid, tx, 3.75 * sc, tz);
      }
    } else if (type === 'cactus') {
      addMesh(root, new THREE.CircleGeometry(2.2, 14), shMat, 0, 0.03, 0, -Math.PI / 2);
      const cacMat = new THREE.MeshStandardMaterial({ color: 0x2e6f40, roughness: 0.72, flatShading: true });
      addMesh(root, new THREE.CylinderGeometry(0.36, 0.44, 3.5, 8), cacMat, 0, 1.75, 0);
      addMesh(root, new THREE.SphereGeometry(0.36, 8, 6), cacMat, 0, 3.5, 0);
      addMesh(root, new THREE.CylinderGeometry(0.24, 0.26, 0.95, 7), cacMat, 0.62, 1.85, 0, 0, 0, Math.PI / 2);
      addMesh(root, new THREE.CylinderGeometry(0.22, 0.24, 1.25, 7), cacMat, 1.02, 2.45, 0);
      addMesh(root, new THREE.CylinderGeometry(0.22, 0.24, 0.85, 7), cacMat, -0.58, 1.45, 0.1, 0, 0, Math.PI / 2);
      addMesh(root, new THREE.CylinderGeometry(0.20, 0.22, 1.05, 7), cacMat, -0.95, 1.95, 0.1);
      addMesh(root, new THREE.DodecahedronGeometry(0.65, 0), MATS.sandbag, 0.75, 0.35, 0.65);
    } else if (type === 'dead_tree') {
      addMesh(root, new THREE.CircleGeometry(2.3, 14), shMat, 0, 0.03, 0, -Math.PI / 2);
      const dryWood = new THREE.MeshStandardMaterial({ color: 0x6b533b, roughness: 0.92, flatShading: true });
      addMesh(root, new THREE.CylinderGeometry(0.22, 0.45, 2.6, 6), dryWood, 0, 1.3, 0, 0.08, 0, -0.06);
      addMesh(root, new THREE.CylinderGeometry(0.10, 0.20, 1.75, 5), dryWood, 0.55, 2.75, 0.15, 0.2, 0, -0.58);
      addMesh(root, new THREE.CylinderGeometry(0.09, 0.18, 1.55, 5), dryWood, -0.52, 2.45, -0.2, -0.25, 0, 0.62);
      addMesh(root, new THREE.CylinderGeometry(0.07, 0.14, 1.15, 5), dryWood, 0.12, 2.95, -0.45, -0.55, 0, 0.12);
    } else if (type === 'jungle_tree') {
      addMesh(root, new THREE.CircleGeometry(3.2, 16), shMat, 0, 0.03, 0, -Math.PI / 2);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.88 });
      const frondMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65, flatShading: true });
      addMesh(root, new THREE.CylinderGeometry(0.32, 0.62, 3.6, 8), trunkMat, 0, 1.8, 0, 0.06, 0, 0.08);
      for (let f = 0; f < 7; f++) {
        const fa = (f / 7) * Math.PI * 2;
        addMesh(root, new THREE.ConeGeometry(0.55, 2.45, 4), frondMat, Math.cos(fa) * 1.15, 3.55, Math.sin(fa) * 1.15, Math.sin(fa) * 1.05, 0, -Math.cos(fa) * 1.05);
      }
      addMesh(root, new THREE.SphereGeometry(0.42, 8, 8), MATS.goldCore, 0.25, 3.35, 0.15);
      addMesh(root, new THREE.SphereGeometry(0.35, 8, 8), MATS.emeraldGlow, -0.75, 0.42, 0.65);
    } else if (type === 'dino_fossil') {
      addMesh(root, new THREE.CircleGeometry(3.3, 16), shMat, 0, 0.03, 0, -Math.PI / 2);
      const boneMat = new THREE.MeshStandardMaterial({ color: 0xe7e0d0, roughness: 0.68, metalness: 0.05 });
      addMesh(root, new THREE.BoxGeometry(0.35, 0.35, 3.8), boneMat, 0, 1.85, 0);
      for (let r = -2; r <= 2; r++) {
        addMesh(root, new THREE.TorusGeometry(1.35 - Math.abs(r) * 0.12, 0.13, 6, 14, Math.PI), boneMat, 0, 0.45, r * 0.72);
      }
      addMesh(root, new THREE.ConeGeometry(0.68, 1.55, 5), boneMat, 0, 0.85, 2.35, Math.PI * 0.42, 0, 0);
    } else if (type === 'cyber_tower') {
      addMesh(root, new THREE.CircleGeometry(2.6, 16), shMat, 0, 0.03, 0, -Math.PI / 2);
      addMesh(root, new THREE.CylinderGeometry(0.75, 1.18, 4.2, 6), MATS.navyCamo, 0, 2.1, 0);
      addMesh(root, new THREE.BoxGeometry(0.18, 3.8, 1.32), MATS.cyanGlow, 0, 2.1, 0);
      const ring = addMesh(root, new THREE.TorusGeometry(1.35, 0.07, 8, 20), MATS.violetGlow, 0, 3.2, 0, Math.PI / 2);
      const core = addMesh(root, new THREE.OctahedronGeometry(0.48, 0), MATS.cyanGlow, 0, 4.55, 0);
      root.userData = { spinCore: core, ring1: ring };
    } else if (type === 'lava_vent') {
      addMesh(root, new THREE.CircleGeometry(2.9, 18), shMat, 0, 0.03, 0, -Math.PI / 2);
      addMesh(root, new THREE.CylinderGeometry(1.05, 2.15, 2.1, 9), MATS.rockDark, 0, 1.05, 0);
      addMesh(root, new THREE.CircleGeometry(0.95, 14), MATS.moltenGlow, 0, 2.12, 0, -Math.PI / 2);
      addMesh(root, new THREE.TorusGeometry(1.02, 0.14, 8, 16), MATS.fireOrange, 0, 2.10, 0, Math.PI / 2);
      const core = addMesh(root, new THREE.OctahedronGeometry(0.46, 0), MATS.fireYellow, 0, 2.65, 0);
      root.userData = { spinCore: core, bob: true };
    } else {
      // Alien energy conduit arch
      addMesh(root, new THREE.CircleGeometry(2.8, 16), shMat, 0, 0.03, 0, -Math.PI / 2);
      addMesh(root, new THREE.BoxGeometry(0.65, 3.2, 0.65), MATS.alienObsidian, -1.4, 1.6, 0);
      addMesh(root, new THREE.BoxGeometry(0.65, 3.2, 0.65), MATS.alienObsidian, 1.4, 1.6, 0);
      addMesh(root, new THREE.BoxGeometry(3.45, 0.55, 0.72), MATS.xenoIndigo, 0, 3.15, 0);
      const core = addMesh(root, new THREE.OctahedronGeometry(0.58, 0), MATS.violetGlow, 0, 1.85, 0);
      root.userData = { spinCore: core };
    }
    return root;
  }

  // ===========================================================================
  // 3. Empire Regular Armored Tank
  // ===========================================================================
  function createEmpireTank() {
    if (window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.createEmpireTank) return window.SGR_BLENDER_AAA.createEmpireTank();
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.75, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, createSlopedHullGeo(1.42, 2.45, 0.62), MATS.empPanzer, 0, 0.20, 0);
    for (const sx of [-0.90, 0.90]) {
      addMesh(root, new THREE.BoxGeometry(0.40, 0.42, 2.58), MATS.rubber, sx, 0.34, 0);
      addMesh(root, new THREE.BoxGeometry(0.44, 0.18, 2.52), MATS.empCrimson, sx, 0.56, 0);
    }
    addMesh(root, new THREE.BoxGeometry(1.46, 0.14, 0.34), MATS.empCrimson, 0, 0.78, 0.84, 0.35);
    const turret = new THREE.Group();
    turret.position.set(0, 0.84, -0.05);
    root.add(turret);
    addMesh(turret, new THREE.CylinderGeometry(0.68, 0.80, 0.38, 8), MATS.empPanzer, 0, 0.20, 0, 0, Math.PI / 8);
    addMesh(turret, new THREE.CylinderGeometry(0.08, 0.10, 1.58, 12), MATS.gunmetal, 0, 0.22, 1.05, Math.PI / 2);
    addMesh(turret, new THREE.CylinderGeometry(0.12, 0.11, 0.22, 10), MATS.empBrass, 0, 0.22, 1.78, Math.PI / 2);
    addMesh(turret, new THREE.BoxGeometry(0.22, 0.10, 0.12), MATS.empRedGlow, 0, 0.38, 0.58);
    root.userData = { turret };
    return root;
  }

  // ===========================================================================
  // 4. Xeno Prism Hover Drone
  // ===========================================================================
  function createPrismDrone() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.35, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 1.55, 0);
    root.add(body);
    addMesh(body, new THREE.ConeGeometry(0.95, 1.35, 4), MATS.xenoCeramic, 0, 0.68, 0);
    addMesh(body, new THREE.ConeGeometry(0.95, 1.15, 4), MATS.xenoIndigo, 0, -0.58, 0, Math.PI);
    const ring = addMesh(body, new THREE.TorusGeometry(1.22, 0.075, 10, 24), MATS.cyanGlow, 0, 0, 0, Math.PI / 2);
    addMesh(body, new THREE.OctahedronGeometry(0.32, 0), MATS.violetGlow, 0, 0, 0.86);
    root.userData = { body, ring1: ring, bob: true };
    return root;
  }

  // ===========================================================================
  // 5. Boss 01: Empire Eisenhardt Nemesis
  // ===========================================================================
  function createNemesisBoss() {
    if (window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.createNemesisBoss) return window.SGR_BLENDER_AAA.createNemesisBoss();
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(3.85, 28), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, createSlopedHullGeo(3.25, 5.10, 1.05), MATS.empPanzer, 0, 0.36, 0);
    addMesh(root, new THREE.BoxGeometry(2.60, 0.56, 3.65), MATS.empCrimson, 0, 1.48, -0.15);
    addMesh(root, new THREE.BoxGeometry(2.68, 0.16, 0.48), MATS.empBrass, 0, 1.54, 1.48);
    addMesh(root, new THREE.BoxGeometry(4.15, 0.68, 0.42), MATS.gunmetal, 0, 0.54, 2.75, -0.35);
    addMesh(root, new THREE.BoxGeometry(4.05, 0.20, 0.46), MATS.hazard, 0, 0.82, 2.66, -0.35);
    for (let i = 0; i < 5; i++) {
      addMesh(root, new THREE.ConeGeometry(0.18, 0.68, 4), MATS.empBrass, -1.6 + i * 0.8, 0.38, 3.05, Math.PI / 2 - 0.2);
    }
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.68, 12);
    for (const [sx, sz] of [[-2.02, 1.48], [2.02, 1.48], [-2.02, -1.48], [2.02, -1.48]]) {
      addMesh(root, new THREE.BoxGeometry(0.82, 0.66, 2.02), MATS.empPanzer, sx, 0.72, sz);
      addMesh(root, new THREE.BoxGeometry(0.84, 0.16, 1.80), MATS.empCrimson, sx, 0.98, sz);
      addMesh(root, new THREE.BoxGeometry(0.70, 0.52, 1.88), MATS.rubber, sx, 0.38, sz);
      for (const wz of [-0.55, 0, 0.55]) {
        addMesh(root, wheelGeo, MATS.empBrass, sx, 0.32, sz + wz, 0, 0, Math.PI / 2);
      }
    }
    const core = addMesh(root, new THREE.OctahedronGeometry(0.68, 0), MATS.cyanGlow, 0, 1.98, -1.42);
    addMesh(root, new THREE.TorusGeometry(0.84, 0.06, 8, 20), MATS.empBrass, 0, 1.88, -1.42, Math.PI / 2);
    for (const [sx, sz] of [[-1.12, 1.40], [1.12, 1.40], [-1.12, -0.88], [1.12, -0.88]]) {
      addMesh(root, new THREE.CylinderGeometry(0.36, 0.42, 0.34, 8), MATS.empCrimson, sx, 1.90, sz);
      addMesh(root, new THREE.CylinderGeometry(0.06, 0.06, 0.88, 8), MATS.empBrass, sx, 1.94, sz + 0.48, Math.PI / 2);
    }
    const turret = new THREE.Group();
    turret.position.set(0, 1.78, 0.22);
    root.add(turret);
    addMesh(turret, new THREE.CylinderGeometry(1.22, 1.42, 0.68, 8), MATS.empPanzer, 0, 0.34, 0, 0, Math.PI / 8);
    addMesh(turret, new THREE.CylinderGeometry(0.95, 1.22, 0.18, 8), MATS.empCrimson, 0, 0.76, 0, 0, Math.PI / 8);
    for (const sx of [-0.38, 0.38]) {
      addMesh(turret, new THREE.CylinderGeometry(0.14, 0.17, 3.25, 16), MATS.gunmetal, sx, 0.36, 2.05, Math.PI / 2);
      for (const cz of [1.15, 1.85, 2.55]) {
        addMesh(turret, new THREE.TorusGeometry(0.20, 0.045, 8, 16), MATS.cyanGlow, sx, 0.36, cz);
      }
      addMesh(turret, new THREE.CylinderGeometry(0.23, 0.19, 0.46, 12), MATS.empRedGlow, sx, 0.36, 3.68, Math.PI / 2);
    }
    root.userData = { turret, spinCore: core };
    return root;
  }

  // ===========================================================================
  // 6. Boss 03: Xeno Graviton Sentinel
  // ===========================================================================
  function createSentinelBoss() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(2.85, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.40, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 2.25, 0);
    root.add(body);
    addMesh(body, new THREE.ConeGeometry(0.92, 2.45, 6), MATS.xenoIndigo, 0, 1.25, 0);
    addMesh(body, new THREE.ConeGeometry(0.92, 1.45, 6), MATS.xenoCeramic, 0, -0.75, 0, Math.PI);
    addMesh(body, new THREE.OctahedronGeometry(0.58, 0), MATS.cyanGlow, 0, 0.15, 0);
    const ring1 = addMesh(body, new THREE.TorusGeometry(2.05, 0.11, 12, 36), MATS.cyanGlow, 0, 0.10, 0, Math.PI / 2 + 0.22);
    const wingGroup = new THREE.Group();
    body.add(wingGroup);
    const wShape = new THREE.Shape();
    wShape.moveTo(0, -1.15);
    wShape.lineTo(0.45, -0.35);
    wShape.lineTo(0.55, 0.95);
    wShape.lineTo(0.08, 1.35);
    wShape.lineTo(-0.18, 0.45);
    wShape.closePath();
    const wGeo = new THREE.ExtrudeGeometry(wShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
    wGeo.translate(0, 0, -0.07);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const w = addMesh(wingGroup, wGeo, MATS.xenoCeramic, Math.cos(a) * 1.75, 0.15, Math.sin(a) * 1.75, 0, -a);
      addMesh(w, new THREE.BoxGeometry(0.08, 1.65, 0.18), MATS.goldTrim, 0.22, 0.1, 0);
    }
    root.userData = { body, ring1, ring2: wingGroup, bob: true };
    return root;
  }

  // ===========================================================================
  // 7. Final Boss: Archon Prime
  // ===========================================================================
  function createArchonBoss(withPylons = false) {
    if (window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.createArchonBoss) return window.SGR_BLENDER_AAA.createArchonBoss(withPylons);
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(3.65, 28), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 2.55, 0);
    root.add(body);
    const core = addMesh(body, new THREE.OctahedronGeometry(1.32, 0), MATS.goldCore, 0, 0, 0);
    addMesh(core, new THREE.OctahedronGeometry(1.48, 0), new THREE.MeshBasicMaterial({ color: 0xfef08a, wireframe: true, transparent: true, opacity: 0.45 }));
    const ring1 = new THREE.Group();
    body.add(ring1);
    addMesh(ring1, new THREE.TorusGeometry(2.22, 0.15, 14, 42), MATS.xenoCeramic, 0, 0, 0, 0.55);
    addMesh(ring1, new THREE.TorusGeometry(2.02, 0.065, 10, 42), MATS.cyanGlow, 0, 0, 0, 0.55);
    const ring2 = new THREE.Group();
    body.add(ring2);
    addMesh(ring2, new THREE.TorusGeometry(3.02, 0.20, 14, 48), MATS.xenoIndigo, 0, 0, 0, -0.45, 0, 0.35);
    addMesh(ring2, new THREE.TorusGeometry(3.22, 0.06, 10, 48), MATS.goldCore, 0, 0, 0, -0.45, 0, 0.35);

    let pylonOrbit = null;
    if (withPylons) {
      pylonOrbit = new THREE.Group();
      body.add(pylonOrbit);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const p = createPrismPylon();
        p.position.set(Math.cos(a) * 3.95, -1.35, Math.sin(a) * 3.95);
        pylonOrbit.add(p);
      }
    }
    root.userData = { body, spinCore: core, ring1, ring2, pylonOrbit, bob: true };
    return root;
  }

  function createPrismPylon() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(0.95, 14), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 1.45, 0);
    root.add(body);
    addMesh(body, new THREE.ConeGeometry(0.55, 1.30, 4), MATS.xenoCeramic, 0, 0.65, 0);
    addMesh(body, new THREE.ConeGeometry(0.55, 1.45, 4), MATS.cyanGlow, 0, -0.72, 0, Math.PI);
    const ring1 = addMesh(body, new THREE.TorusGeometry(0.86, 0.065, 8, 20), MATS.violetGlow, 0, 0, 0, Math.PI / 2 + 0.25);
    root.userData = { body, ring1, bob: true };
    return root;
  }

  // ===========================================================================
  // 7.5 Extended Stage-Specific 3D Enemy Models (11 New Archetypes) & 6 Boss Models
  // ===========================================================================
  function createScoutBuggy() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.45, 14), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, createSlopedHullGeo(1.08, 2.25, 0.44), MATS.empBrass, 0, 0.26, 0);
    addMesh(root, new THREE.BoxGeometry(0.92, 0.28, 0.85), MATS.empPanzer, 0, 0.64, -0.22);
    const wGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.26, 10);
    for (const [sx, sz] of [[-0.72, 0.72], [0.72, 0.72], [-0.72, -0.72], [0.72, -0.72]]) {
      addMesh(root, wGeo, MATS.rubber, sx, 0.32, sz, 0, 0, Math.PI / 2);
    }
    const turret = new THREE.Group();
    turret.position.set(0, 0.78, 0.15);
    root.add(turret);
    addMesh(turret, new THREE.CylinderGeometry(0.06, 0.08, 1.25, 8), MATS.gunmetal, 0, 0.08, 0.75, Math.PI / 2);
    addMesh(turret, new THREE.BoxGeometry(0.32, 0.14, 0.28), MATS.empRedGlow, 0, 0.14, 0.12);
    root.userData = { turret };
    return root;
  }

  function createMortarCrawler() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.95, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, new THREE.CylinderGeometry(1.05, 1.22, 0.56, 8), MATS.empPanzer, 0, 0.42, 0);
    for (const [sx, sz] of [[-1.12, 0.85], [1.12, 0.85], [-1.12, -0.85], [1.12, -0.85]]) {
      addMesh(root, new THREE.BoxGeometry(0.54, 0.38, 0.92), MATS.rubber, sx, 0.28, sz);
      addMesh(root, new THREE.BoxGeometry(0.58, 0.14, 0.82), MATS.hazard, sx, 0.50, sz);
    }
    const turret = new THREE.Group();
    turret.position.set(0, 0.72, 0);
    root.add(turret);
    addMesh(turret, new THREE.CylinderGeometry(0.30, 0.38, 1.55, 12), MATS.gunmetal, 0, 0.56, 0.32, Math.PI / 4);
    addMesh(turret, new THREE.TorusGeometry(0.34, 0.07, 8, 14), MATS.empRedGlow, 0, 1.05, 0.78, Math.PI / 4);
    root.userData = { turret };
    return root;
  }

  function createShieldWalker() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.85, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.40, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, createSlopedHullGeo(1.65, 2.35, 0.78), MATS.empPanzer, 0, 0.24, -0.1);
    for (const sx of [-1.02, 1.02]) {
      addMesh(root, new THREE.BoxGeometry(0.46, 0.52, 2.55), MATS.rubber, sx, 0.36, -0.1);
    }
    // Wide curved glowing riot energy shield on front
    const shieldMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.58, side: THREE.DoubleSide });
    addMesh(root, new THREE.BoxGeometry(2.55, 1.25, 0.18), shieldMat, 0, 0.82, 1.38);
    addMesh(root, new THREE.BoxGeometry(2.65, 0.16, 0.24), MATS.empBrass, 0, 1.44, 1.38);
    addMesh(root, new THREE.BoxGeometry(2.65, 0.16, 0.24), MATS.empBrass, 0, 0.24, 1.38);
    const turret = new THREE.Group();
    turret.position.set(0, 1.02, -0.2);
    root.add(turret);
    addMesh(turret, new THREE.BoxGeometry(0.88, 0.44, 0.96), MATS.empCrimson, 0, 0.22, 0);
    root.userData = { turret };
    return root;
  }

  function createBomberDrone() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.2, 14), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 1.35, 0);
    root.add(body);
    const core = addMesh(body, new THREE.OctahedronGeometry(0.82, 1), MATS.empRedGlow, 0, 0, 0);
    const ring1 = addMesh(body, new THREE.TorusGeometry(1.12, 0.09, 8, 18), MATS.hazard, 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addMesh(body, new THREE.ConeGeometry(0.18, 0.62, 5), MATS.gunmetal, Math.cos(a) * 0.92, 0, Math.sin(a) * 0.92, 0, -a, -Math.PI / 2);
    }
    root.userData = { body, spinCore: core, ring1, bob: true };
    return root;
  }

  function createSniperTurret() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.65, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.36, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, createSlopedHullGeo(1.28, 2.55, 0.46), MATS.empPanzer, 0, 0.20, 0);
    for (const sx of [-0.82, 0.82]) addMesh(root, new THREE.BoxGeometry(0.32, 0.34, 2.65), MATS.rubber, sx, 0.28, 0);
    const turret = new THREE.Group();
    turret.position.set(0, 0.68, -0.25);
    root.add(turret);
    addMesh(turret, new THREE.BoxGeometry(0.82, 0.34, 1.35), MATS.gunmetal, 0, 0.18, 0);
    // Extra-long rail sniper barrel + crimson laser emitter
    addMesh(turret, new THREE.CylinderGeometry(0.06, 0.09, 2.85, 10), MATS.gunmetal, 0, 0.22, 1.65, Math.PI / 2);
    addMesh(turret, new THREE.BoxGeometry(0.22, 0.08, 2.25), MATS.empRedGlow, 0, 0.34, 1.45);
    root.userData = { turret };
    return root;
  }

  function createFoundryJuggernaut() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.95, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, createSlopedHullGeo(1.75, 2.65, 0.75), MATS.empCrimson, 0, 0.24, 0);
    for (const sx of [-1.05, 1.05]) {
      addMesh(root, new THREE.BoxGeometry(0.46, 0.48, 2.72), MATS.rubber, sx, 0.34, 0);
      // Twin pressurized napalm fuel tanks
      addMesh(root, new THREE.CylinderGeometry(0.24, 0.24, 1.42, 10), MATS.empBrass, sx * 0.72, 1.02, -0.45, Math.PI / 2);
    }
    const turret = new THREE.Group();
    turret.position.set(0, 0.96, 0.1);
    root.add(turret);
    addMesh(turret, new THREE.CylinderGeometry(0.72, 0.86, 0.46, 8), MATS.empPanzer, 0, 0.22, 0);
    addMesh(turret, new THREE.CylinderGeometry(0.18, 0.14, 1.55, 10), MATS.gunmetal, 0, 0.24, 1.05, Math.PI / 2);
    addMesh(turret, new THREE.SphereGeometry(0.24, 8, 8), MATS.empRedGlow, 0, 0.24, 1.85);
    root.userData = { turret };
    return root;
  }

  function createEmpDisruptor() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.7, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.36, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, createSlopedHullGeo(1.45, 2.35, 0.56), MATS.empPanzer, 0, 0.22, 0);
    for (const sx of [-0.90, 0.90]) addMesh(root, new THREE.BoxGeometry(0.38, 0.40, 2.45), MATS.rubber, sx, 0.32, 0);
    addMesh(root, new THREE.CylinderGeometry(0.22, 0.30, 0.95, 10), MATS.gunmetal, 0, 1.05, -0.1);
    const ring1 = addMesh(root, new THREE.TorusGeometry(0.88, 0.08, 8, 20), MATS.cyanGlow, 0, 1.48, -0.1, Math.PI / 2);
    const spinCore = addMesh(root, new THREE.OctahedronGeometry(0.42, 0), MATS.cyanGlow, 0, 1.55, -0.1);
    root.userData = { ring1, spinCore };
    return root;
  }

  function createCryoWeaver() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.35, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 1.62, 0);
    root.add(body);
    const iceMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0284c7, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.3 });
    const spinCore = addMesh(body, new THREE.OctahedronGeometry(0.88, 0), iceMat, 0, 0, 0);
    const ring1 = new THREE.Group();
    body.add(ring1);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      addMesh(ring1, new THREE.ConeGeometry(0.22, 0.85, 4), MATS.cyanGlow, Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25, 0, -a, Math.PI / 2);
    }
    root.userData = { body, spinCore, ring1, bob: true };
    return root;
  }

  function createGravityOrb() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.45, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 1.75, 0);
    root.add(body);
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, emissive: 0x581c87, emissiveIntensity: 0.7, roughness: 0.1, metalness: 0.9 });
    const spinCore = addMesh(body, new THREE.SphereGeometry(0.72, 14, 14), darkMat, 0, 0, 0);
    const ring1 = addMesh(body, new THREE.TorusGeometry(1.22, 0.08, 8, 24), MATS.violetGlow, 0, 0, 0, 0.65);
    const ring2 = addMesh(body, new THREE.TorusGeometry(1.52, 0.06, 8, 24), MATS.cyanGlow, 0, 0, 0, -0.55, 0, 0.45);
    root.userData = { body, spinCore, ring1, ring2, bob: true };
    return root;
  }

  function createArchonHealer() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.35, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.30, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 1.72, 0);
    root.add(body);
    const healMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
    addMesh(body, new THREE.OctahedronGeometry(0.68, 0), MATS.goldCore, 0, 0, 0);
    const ring1 = addMesh(body, new THREE.TorusGeometry(1.18, 0.075, 8, 22), healMat, 0, 0, 0, Math.PI / 2);
    // 3D Floating Medic Cross
    addMesh(body, new THREE.BoxGeometry(0.24, 0.95, 0.24), healMat, 0, 0.92, 0);
    addMesh(body, new THREE.BoxGeometry(0.95, 0.24, 0.24), healMat, 0, 0.92, 0);
    root.userData = { body, ring1, bob: true };
    return root;
  }

  function createVoidReaper() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.5, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.36, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 1.52, 0);
    root.add(body);
    addMesh(body, new THREE.ConeGeometry(0.55, 2.25, 4), MATS.xenoIndigo, 0, 0, 0.2, Math.PI / 2);
    for (const sx of [-1, 1]) {
      addMesh(body, new THREE.BoxGeometry(1.45, 0.09, 0.55), MATS.xenoCeramic, sx * 0.95, 0, -0.15, 0, sx * -0.42);
      addMesh(body, new THREE.BoxGeometry(1.55, 0.06, 0.14), MATS.violetGlow, sx * 1.02, 0, 0.14, 0, sx * -0.42);
    }
    root.userData = { body, bob: true };
    return root;
  }

  // --- 6 New Distinct 3D Boss Models ---
  function createBossDreadnought() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(3.7, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, createSlopedHullGeo(3.45, 4.85, 1.15), MATS.empPanzer, 0, 0.38, 0);
    for (const sx of [-2.05, 2.05]) {
      addMesh(root, new THREE.BoxGeometry(0.88, 0.78, 4.65), MATS.rubber, sx, 0.48, 0);
      addMesh(root, new THREE.BoxGeometry(0.95, 0.24, 4.35), MATS.empBrass, sx, 0.94, 0);
      // Side sponson cannons
      addMesh(root, new THREE.CylinderGeometry(0.14, 0.16, 1.85, 10), MATS.gunmetal, sx, 0.85, 1.55, Math.PI / 2);
    }
    const turret = new THREE.Group();
    turret.position.set(0, 1.55, 0.1);
    root.add(turret);
    addMesh(turret, new THREE.BoxGeometry(2.35, 0.82, 2.55), MATS.empCrimson, 0, 0.42, -0.1);
    for (const sx of [-0.52, 0.52]) {
      addMesh(turret, new THREE.CylinderGeometry(0.18, 0.22, 3.15, 12), MATS.gunmetal, sx, 0.44, 1.95, Math.PI / 2);
      addMesh(turret, new THREE.CylinderGeometry(0.26, 0.22, 0.42, 10), MATS.empRedGlow, sx, 0.44, 3.52, Math.PI / 2);
    }
    root.userData = { turret };
    return root;
  }

  function createBossArtillery() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(3.6, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, createSlopedHullGeo(3.15, 4.95, 0.98), MATS.empPanzer, 0, 0.34, 0);
    for (const sx of [-1.85, 1.85]) {
      addMesh(root, new THREE.BoxGeometry(0.76, 0.66, 4.85), MATS.rubber, sx, 0.42, 0);
      addMesh(root, new THREE.BoxGeometry(0.82, 0.18, 4.55), MATS.hazard, sx, 0.80, 0);
    }
    const turret = new THREE.Group();
    turret.position.set(0, 1.38, -0.35);
    root.add(turret);
    addMesh(turret, new THREE.BoxGeometry(2.65, 1.15, 1.85), MATS.empCrimson, 0, 0.72, 0, -0.35);
    // 8 MLRS Rocket Launch Tubes
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        addMesh(turret, new THREE.CylinderGeometry(0.16, 0.16, 1.95, 8), MATS.empBrass, -0.9 + c * 0.6, 0.52 + r * 0.42, 0.65, Math.PI / 2 - 0.35);
      }
    }
    root.userData = { turret };
    return root;
  }

  function createBossBladeTitan() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(3.75, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, createSlopedHullGeo(3.15, 4.45, 1.05), MATS.empCrimson, 0, 0.38, -0.2);
    for (const sx of [-1.88, 1.88]) addMesh(root, new THREE.BoxGeometry(0.74, 0.64, 4.25), MATS.rubber, sx, 0.42, -0.2);
    // Giant front spinning plasma saw blade
    const saw = new THREE.Group();
    saw.position.set(0, 0.78, 2.35);
    root.add(saw);
    addMesh(saw, new THREE.CylinderGeometry(1.75, 1.75, 0.18, 16), MATS.gunmetal, 0, 0, 0);
    addMesh(saw, new THREE.TorusGeometry(1.82, 0.14, 8, 24), MATS.empRedGlow, 0, 0, 0, Math.PI / 2);
    const turret = new THREE.Group();
    turret.position.set(0, 1.48, -0.35);
    root.add(turret);
    addMesh(turret, new THREE.CylinderGeometry(1.15, 1.32, 0.68, 8), MATS.empPanzer, 0, 0.34, 0);
    root.userData = { turret, rotors: [saw] };
    return root;
  }

  function createBossCarrier() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(3.85, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 2.15, 0);
    root.add(body);
    addMesh(body, new THREE.BoxGeometry(4.25, 0.75, 2.85), MATS.empPanzer, 0, 0, 0);
    addMesh(body, new THREE.BoxGeometry(1.65, 1.15, 2.25), MATS.empCrimson, 0, 0.65, -0.2);
    for (const sx of [-1.75, 1.75]) {
      addMesh(body, new THREE.BoxGeometry(0.95, 0.35, 3.45), MATS.empBrass, sx, 0.15, 0.15);
      addMesh(body, new THREE.BoxGeometry(0.65, 0.12, 2.85), MATS.cyanGlow, sx, 0.38, 0.15);
    }
    const ring1 = addMesh(body, new THREE.TorusGeometry(2.65, 0.09, 8, 28), MATS.cyanGlow, 0, -0.42, 0, Math.PI / 2);
    root.userData = { body, ring1, bob: true };
    return root;
  }

  function createBossObelisk() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(3.4, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 2.65, 0);
    root.add(body);
    addMesh(body, new THREE.ConeGeometry(1.25, 3.65, 4), MATS.xenoIndigo, 0, 1.35, 0);
    addMesh(body, new THREE.ConeGeometry(1.25, 2.15, 4), MATS.xenoCeramic, 0, -1.55, 0, Math.PI);
    const spinCore = addMesh(body, new THREE.OctahedronGeometry(0.85, 0), MATS.violetGlow, 0, 0, 0);
    const ring1 = addMesh(body, new THREE.TorusGeometry(2.35, 0.12, 10, 32), MATS.cyanGlow, 0, 0.2, 0, Math.PI / 2 + 0.25);
    const ring2 = addMesh(body, new THREE.TorusGeometry(2.85, 0.09, 10, 32), MATS.violetGlow, 0, -0.2, 0, Math.PI / 2 - 0.3);
    root.userData = { body, spinCore, ring1, ring2, bob: true };
    return root;
  }

  function createBossLeviathan() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(3.95, 28), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.46, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 2.55, 0);
    root.add(body);
    const spinCore = addMesh(body, new THREE.IcosahedronGeometry(1.38, 1), MATS.violetGlow, 0, 0, 0);
    const ring1 = addMesh(body, new THREE.TorusGeometry(2.45, 0.16, 12, 36), MATS.xenoCeramic, 0, 0, 0, 0.6);
    const ring2 = addMesh(body, new THREE.TorusGeometry(3.25, 0.14, 12, 40), MATS.goldCore, 0, 0, 0, -0.5, 0, 0.4);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addMesh(body, new THREE.ConeGeometry(0.38, 1.65, 5), MATS.xenoIndigo, Math.cos(a) * 2.15, 0, Math.sin(a) * 2.15, 0, -a, Math.PI / 2);
    }
    root.userData = { body, spinCore, ring1, ring2, bob: true };
    return root;
  }

  // ===========================================================================
  // 7.6 Alien War 3D Normal Enemy Archetypes (Stages 11~20) & 5 Alien War Bosses
  // ===========================================================================
  function createXenoLarva() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(0.95, 12), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.30, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, new THREE.ConeGeometry(0.48, 1.45, 6), MATS.xenoChitin, 0, 0.36, 0.1, Math.PI / 2);
    addMesh(root, new THREE.SphereGeometry(0.36, 8, 8), MATS.xenoBioRed, 0, 0.42, -0.35);
    for (const sx of [-1, 1]) {
      addMesh(root, new THREE.ConeGeometry(0.10, 0.72, 4), MATS.xenoCeramic, sx * 0.48, 0.32, 0.65, Math.PI / 2 - 0.2, sx * -0.35, 0);
    }
    return root;
  }

  function createXenoStalker() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.55, 14), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.36, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, new THREE.ConeGeometry(0.68, 2.35, 5), MATS.xenoChitin, 0, 0.62, 0.15, Math.PI / 2);
    addMesh(root, new THREE.BoxGeometry(0.72, 0.22, 0.42), MATS.xenoBioRed, 0, 0.76, 0.85);
    for (const sx of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.14, 0.16, 1.45), MATS.xenoCeramic, sx * 0.82, 0.64, 0.85, 0.18, sx * -0.32, 0);
      addMesh(root, new THREE.BoxGeometry(0.08, 0.10, 1.15), MATS.crimsonCore, sx * 0.88, 0.66, 0.95, 0.18, sx * -0.32, 0);
      for (const sz of [-0.55, 0.35]) {
        addMesh(root, new THREE.BoxGeometry(0.95, 0.14, 0.18), MATS.alienObsidian, sx * 0.88, 0.38, sz, 0, sx * 0.25, sx * -0.45);
      }
    }
    return root;
  }

  function createBroodSpitter() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.75, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, new THREE.SphereGeometry(0.96, 10, 10), MATS.xenoChitin, 0, 0.74, -0.25).scale.set(1.05, 0.82, 1.35);
    addMesh(root, new THREE.SphereGeometry(0.68, 10, 10), MATS.xenoBioRed, 0, 1.05, -0.48);
    const turret = new THREE.Group();
    turret.position.set(0, 0.92, 0.25);
    root.add(turret);
    addMesh(turret, new THREE.CylinderGeometry(0.24, 0.38, 1.45, 8), MATS.alienObsidian, 0, 0.42, 0.42, Math.PI / 3);
    addMesh(turret, new THREE.TorusGeometry(0.26, 0.06, 6, 12), MATS.crimsonCore, 0, 0.78, 0.92, Math.PI / 3);
    for (const sx of [-1, 1]) {
      for (const sz of [-0.65, 0, 0.65]) {
        addMesh(root, new THREE.BoxGeometry(0.75, 0.16, 0.20), MATS.xenoChitin, sx * 0.98, 0.32, sz, 0, 0, sx * -0.42);
      }
    }
    root.userData = { turret };
    return root;
  }

  function createAegisWeaver() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.5, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 1.62, 0);
    root.add(body);
    addMesh(body, new THREE.CylinderGeometry(0.82, 0.82, 0.38, 6), MATS.xenoCeramic, 0, 0, 0);
    const spinCore = addMesh(body, new THREE.OctahedronGeometry(0.54, 0), MATS.goldCore, 0, 0.36, 0);
    const ring1 = addMesh(body, new THREE.TorusGeometry(1.24, 0.08, 8, 20), MATS.cyanGlow, 0, 0.06, 0, Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      addMesh(body, new THREE.BoxGeometry(0.22, 0.85, 0.48), MATS.xenoIndigo, Math.cos(a) * 1.05, 0.12, Math.sin(a) * 1.05, 0, -a, 0);
    }
    root.userData = { body, spinCore, ring1, bob: true };
    return root;
  }

  function createAbyssSerpent() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.65, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 1.15, 0);
    root.add(body);
    addMesh(body, new THREE.ConeGeometry(0.68, 1.35, 5), MATS.xenoIndigo, 0, 0.1, 0.95, Math.PI / 2);
    addMesh(body, new THREE.SphereGeometry(0.58, 10, 8), MATS.alienObsidian, 0, 0.06, 0.05).scale.set(1, 0.75, 1.35);
    addMesh(body, new THREE.ConeGeometry(0.45, 1.45, 5), MATS.xenoIndigo, 0, 0.02, -1.15, -Math.PI / 2);
    addMesh(body, new THREE.SphereGeometry(0.24, 8, 8), MATS.cyanGlow, 0, 0.16, 1.35);
    for (const sx of [-1, 1]) {
      addMesh(body, new THREE.BoxGeometry(1.25, 0.07, 0.56), MATS.cyanGlow, sx * 0.92, 0.08, 0.18, 0, sx * -0.45, 0);
    }
    root.userData = { body, bob: true };
    return root;
  }

  function createBioHarvester() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(2.05, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, new THREE.CylinderGeometry(1.18, 1.38, 0.85, 7), MATS.xenoChitin, 0, 0.62, 0);
    addMesh(root, new THREE.CylinderGeometry(0.46, 0.62, 1.15, 8), MATS.alienObsidian, 0, 1.32, -0.28);
    addMesh(root, new THREE.TorusGeometry(0.50, 0.11, 8, 14), MATS.moltenGlow, 0, 1.86, -0.28, Math.PI / 2);
    for (const sx of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.46, 0.36, 1.55), MATS.alienObsidian, sx * 1.15, 0.58, 0.78, 0, sx * 0.22, 0);
      addMesh(root, new THREE.ConeGeometry(0.26, 0.78, 4), MATS.moltenGlow, sx * 1.02, 0.58, 1.65, Math.PI / 2);
      for (const sz of [-0.75, 0, 0.75]) {
        addMesh(root, new THREE.BoxGeometry(0.85, 0.22, 0.24), MATS.xenoChitin, sx * 1.32, 0.34, sz, 0, 0, sx * -0.36);
      }
    }
    return root;
  }

  function createChronoWarden() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.5, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 1.78, 0);
    root.add(body);
    addMesh(body, new THREE.ConeGeometry(0.66, 1.15, 6), MATS.xenoCeramic, 0, 0.66, 0, Math.PI);
    addMesh(body, new THREE.ConeGeometry(0.66, 1.15, 6), MATS.xenoIndigo, 0, -0.66, 0);
    const spinCore = addMesh(body, new THREE.OctahedronGeometry(0.38, 0), MATS.goldCore, 0, 0, 0);
    const ring1 = addMesh(body, new THREE.TorusGeometry(1.18, 0.07, 8, 24), MATS.goldCore, 0, 0, 0, Math.PI / 2);
    root.userData = { body, spinCore, ring1, bob: true };
    return root;
  }

  function createHiveCarrier() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.95, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.40, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 1.65, 0);
    root.add(body);
    addMesh(body, new THREE.BoxGeometry(1.55, 0.68, 2.35), MATS.xenoChitin, 0, 0, 0);
    for (const sx of [-1, 1]) {
      addMesh(body, new THREE.BoxGeometry(1.15, 0.14, 1.35), MATS.alienObsidian, sx * 1.12, 0.12, -0.1, 0, sx * -0.25, sx * 0.15);
      addMesh(body, new THREE.SphereGeometry(0.34, 8, 8), MATS.xenoBioRed, sx * 0.58, -0.34, -0.25);
      addMesh(body, new THREE.SphereGeometry(0.30, 8, 8), MATS.xenoBioRed, sx * 0.58, -0.34, 0.48);
    }
    root.userData = { body, bob: true };
    return root;
  }

  function createMirrorPrism() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.55, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 1.72, 0);
    root.add(body);
    const spinCore = addMesh(body, new THREE.OctahedronGeometry(0.86, 0), MATS.xenoMirror, 0, 0, 0);
    const ring1 = new THREE.Group();
    body.add(ring1);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      addMesh(ring1, new THREE.BoxGeometry(0.92, 1.12, 0.09), MATS.cyanGlow, Math.cos(a) * 1.28, 0, Math.sin(a) * 1.28, 0, -a + Math.PI / 2, 0);
    }
    root.userData = { body, spinCore, ring1, bob: true };
    return root;
  }

  function createVoidSiphon() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.6, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 1.72, 0);
    root.add(body);
    addMesh(body, new THREE.TorusGeometry(1.02, 0.22, 10, 22, Math.PI * 1.45), MATS.alienObsidian, 0, 0, 0, Math.PI / 2, 0, -Math.PI * 0.72);
    const spinCore = addMesh(body, new THREE.SphereGeometry(0.52, 12, 12), MATS.crimsonCore, 0, 0, 0);
    const ring1 = addMesh(body, new THREE.TorusGeometry(1.34, 0.06, 8, 22), MATS.violetGlow, 0, 0, 0, Math.PI / 2);
    root.userData = { body, spinCore, ring1, bob: true };
    return root;
  }

  function createOmegaPraetor() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.85, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 1.78, 0);
    root.add(body);
    addMesh(body, new THREE.ConeGeometry(0.76, 1.85, 6), MATS.alienObsidian, 0, 0.15, 0);
    addMesh(body, new THREE.OctahedronGeometry(0.46, 0), MATS.goldCore, 0, 0.45, 0.38);
    const ring1 = addMesh(body, new THREE.TorusGeometry(0.92, 0.065, 8, 22), MATS.goldCore, 0, 1.18, -0.1, Math.PI / 2);
    for (const sx of [-1, 1]) {
      addMesh(body, new THREE.BoxGeometry(1.38, 0.12, 0.62), MATS.xenoCeramic, sx * 1.08, 0.42, -0.22, 0.15, sx * -0.35, sx * 0.28);
      addMesh(body, new THREE.CylinderGeometry(0.09, 0.12, 1.85, 8), MATS.goldTrim, sx * 0.78, 0.08, 0.75, Math.PI / 2);
      addMesh(body, new THREE.ConeGeometry(0.16, 0.56, 4), MATS.crimsonCore, sx * 0.78, 0.08, 1.78, Math.PI / 2);
    }
    root.userData = { body, ring1, bob: true };
    return root;
  }

  // --- 5 New Alien War 3D Bosses (Stages 11~20) ---
  function createBossHiveQueen() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(4.0, 26), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.46, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, new THREE.SphereGeometry(1.65, 14, 12), MATS.xenoChitin, 0, 1.15, -1.25).scale.set(1.15, 0.92, 1.55);
    addMesh(root, new THREE.SphereGeometry(1.22, 12, 10), MATS.xenoBioRed, 0, 1.55, -1.45);
    addMesh(root, new THREE.CylinderGeometry(1.25, 1.48, 1.25, 8), MATS.alienObsidian, 0, 1.15, 0.65);
    for (let i = -2; i <= 2; i++) {
      addMesh(root, new THREE.ConeGeometry(0.24, 1.55, 5), MATS.xenoCeramic, i * 0.45, 2.25, 0.45, -0.35, 0, i * -0.18);
    }
    for (const sx of [-1, 1]) {
      addMesh(root, new THREE.BoxGeometry(0.38, 0.34, 2.35), MATS.xenoCeramic, sx * 1.18, 1.05, 1.95, 0, sx * -0.24, 0);
      addMesh(root, new THREE.SphereGeometry(0.34, 10, 8), MATS.crimsonCore, sx * 0.72, 1.28, 1.85);
      for (const sz of [-1.2, 0, 1.1]) {
        addMesh(root, new THREE.BoxGeometry(1.65, 0.28, 0.34), MATS.xenoChitin, sx * 1.95, 0.56, sz, 0, sx * 0.18, sx * -0.38);
      }
    }
    return root;
  }

  function createBossChronoTitan() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(3.8, 26), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 2.55, 0);
    root.add(body);
    addMesh(body, new THREE.ConeGeometry(1.35, 2.45, 6), MATS.xenoCeramic, 0, 1.25, 0, Math.PI);
    addMesh(body, new THREE.ConeGeometry(1.35, 2.45, 6), MATS.xenoIndigo, 0, -1.25, 0);
    const spinCore = addMesh(body, new THREE.OctahedronGeometry(0.95, 0), MATS.goldCore, 0, 0, 0);
    const ring1 = addMesh(body, new THREE.TorusGeometry(2.65, 0.14, 10, 36), MATS.goldCore, 0, 0, 0, Math.PI / 2);
    const ring2 = addMesh(body, new THREE.TorusGeometry(3.25, 0.11, 10, 40), MATS.cyanGlow, 0, 0, 0, Math.PI / 2 + 0.38);
    for (const sx of [-1, 1]) {
      addMesh(body, new THREE.CylinderGeometry(0.18, 0.24, 3.15, 10), MATS.goldTrim, sx * 1.55, -0.15, 1.25, Math.PI / 2);
    }
    root.userData = { body, spinCore, ring1, ring2, bob: true };
    return root;
  }

  function createBossVoidMothership() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(4.2, 28), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.46, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 2.35, 0);
    root.add(body);
    addMesh(body, new THREE.TorusGeometry(2.55, 0.56, 12, 28, Math.PI * 1.35), MATS.alienObsidian, 0, 0, 0.2, Math.PI / 2, 0, -Math.PI * 0.675);
    addMesh(body, new THREE.CylinderGeometry(1.25, 1.55, 1.15, 8), MATS.xenoIndigo, 0, 0.28, -0.25);
    const spinCore = addMesh(body, new THREE.SphereGeometry(0.88, 14, 14), MATS.crimsonCore, 0, -0.1, 0.35);
    const ring1 = addMesh(body, new THREE.TorusGeometry(1.85, 0.09, 8, 28), MATS.violetGlow, 0, -0.25, 0.35, Math.PI / 2);
    for (const sx of [-1.85, -0.85, 0.85, 1.85]) {
      addMesh(body, new THREE.CylinderGeometry(0.12, 0.16, 2.05, 8), MATS.xenoCeramic, sx, -0.15, 1.45, Math.PI / 2);
    }
    root.userData = { body, spinCore, ring1, bob: true };
    return root;
  }

  function createBossCrystalSeraph() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(3.85, 26), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 2.65, 0);
    root.add(body);
    const spinCore = addMesh(body, new THREE.OctahedronGeometry(1.28, 0), MATS.xenoMirror, 0, 0, 0);
    const ring1 = addMesh(body, new THREE.TorusGeometry(2.35, 0.10, 8, 32), MATS.cyanGlow, 0, 0.35, 0, Math.PI / 2);
    for (const sx of [-1, 1]) {
      for (let w = 0; w < 3; w++) {
        const wy = 0.75 - w * 0.65;
        const tilt = 0.45 - w * 0.35;
        addMesh(body, new THREE.ConeGeometry(0.32, 2.85, 4), w === 1 ? MATS.cyanGlow : MATS.alienCrystal, sx * 2.15, wy, -0.35, 0, sx * -0.28, sx * (-Math.PI / 2 + tilt));
      }
    }
    root.userData = { body, spinCore, ring1, bob: true };
    return root;
  }

  function createBossCosmicOverlord() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(4.45, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.50, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 2.85, 0);
    root.add(body);
    const spinCore = addMesh(body, new THREE.IcosahedronGeometry(1.48, 1), MATS.crimsonCore, 0, 0, 0);
    addMesh(body, new THREE.CylinderGeometry(1.75, 1.15, 1.15, 8), MATS.alienObsidian, 0, 1.35, 0);
    for (let c = 0; c < 6; c++) {
      const ca = (c / 6) * Math.PI * 2;
      addMesh(body, new THREE.ConeGeometry(0.24, 1.35, 4), MATS.goldCore, Math.cos(ca) * 1.35, 2.25, Math.sin(ca) * 1.35);
    }
    const ring1 = addMesh(body, new THREE.TorusGeometry(2.75, 0.16, 12, 40), MATS.goldCore, 0, 0, 0, Math.PI / 2);
    const ring2 = new THREE.Group();
    body.add(ring2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * 3.55, pz = Math.sin(a) * 3.55;
      addMesh(ring2, new THREE.ConeGeometry(0.38, 1.95, 4), MATS.alienObsidian, px, 0.25, pz);
      addMesh(ring2, new THREE.OctahedronGeometry(0.32, 0), MATS.cyanGlow, px, -0.85, pz);
    }
    root.userData = { body, spinCore, ring1, ring2, bob: true };
    return root;
  }

  // ===========================================================================
  // 7.9 New Biome & Era Enemy Archetypes (8 Distinct 3D Models)
  // ===========================================================================
  function createSandWorm() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.85, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xc29552, roughness: 0.85, flatShading: true });
    const chitinMat = new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.55, metalness: 0.25, flatShading: true });
    addMesh(root, new THREE.TorusGeometry(1.35, 0.28, 7, 16), sandMat, 0, 0.18, 0, Math.PI / 2);
    const body = new THREE.Group();
    root.add(body);
    for (let s = 0; s < 4; s++) {
      const r = 1.02 - s * 0.10;
      addMesh(body, new THREE.CylinderGeometry(r * 0.92, r, 0.65, 10), s % 2 === 0 ? chitinMat : sandMat, 0, 0.45 + s * 0.52, s * 0.18, 0.28, 0, 0);
    }
    const maw = addMesh(body, new THREE.SphereGeometry(0.62, 10, 8), MATS.moltenGlow, 0, 2.45, 0.72);
    for (let j = 0; j < 4; j++) {
      const ja = (j / 4) * Math.PI * 2 + Math.PI / 4;
      addMesh(body, new THREE.ConeGeometry(0.22, 0.82, 4), MATS.boneWhite || MATS.steelLight, Math.cos(ja) * 0.55, 2.65 + Math.sin(ja) * 0.35, 1.05, Math.PI * 0.42, 0, -ja);
    }
    root.userData = { body, spinCore: maw, bob: true };
    return root;
  }

  function createMagmaGolem() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.95, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    root.add(body);
    addMesh(body, new THREE.DodecahedronGeometry(1.18, 0), MATS.rockDark, 0, 1.55, 0);
    const core = addMesh(body, new THREE.OctahedronGeometry(0.68, 0), MATS.moltenGlow, 0, 1.58, 0.52);
    addMesh(body, new THREE.DodecahedronGeometry(0.58, 0), MATS.rockDark, 0, 2.62, 0.18);
    addMesh(body, new THREE.BoxGeometry(0.62, 0.16, 0.22), MATS.fireYellow, 0, 2.66, 0.66);
    for (const sx of [-1, 1]) {
      addMesh(body, new THREE.BoxGeometry(0.56, 0.95, 0.56), MATS.rockDark, sx * 0.62, 0.55, 0);
      addMesh(body, new THREE.DodecahedronGeometry(0.62, 0), MATS.rockDark, sx * 1.42, 1.85, 0.15);
      addMesh(body, new THREE.DodecahedronGeometry(0.58, 0), MATS.moltenGlow, sx * 1.52, 1.05, 0.55);
    }
    root.userData = { body, spinCore: core };
    return root;
  }

  function createFrostMammoth() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(2.15, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const frostArmor = new THREE.MeshStandardMaterial({ color: 0x476a8a, roughness: 0.42, metalness: 0.48, flatShading: true });
    addMesh(root, new THREE.BoxGeometry(1.95, 1.25, 2.75), frostArmor, 0, 0.95, 0);
    addMesh(root, new THREE.BoxGeometry(1.55, 1.05, 1.25), MATS.steelLight, 0, 1.35, 1.25);
    for (const sx of [-1.05, 1.05]) {
      addMesh(root, new THREE.BoxGeometry(0.45, 0.52, 2.85), MATS.rubber, sx, 0.34, 0);
      addMesh(root, new THREE.TorusGeometry(0.95, 0.14, 7, 14, Math.PI * 0.68), MATS.cyanGlow, sx * 0.68, 1.05, 1.85, 0, Math.PI / 2, -0.35);
    }
    addMesh(root, new THREE.CylinderGeometry(0.32, 0.42, 1.45, 10), MATS.gunmetal, 0, 1.05, 2.15, Math.PI * 0.35);
    const core = addMesh(root, new THREE.OctahedronGeometry(0.52, 0), MATS.cyanGlow, 0, 1.95, -0.45);
    root.userData = { spinCore: core };
    return root;
  }

  function createRaptorOid() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.55, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const scaleMat = new THREE.MeshStandardMaterial({ color: 0x2f6b3c, roughness: 0.52, metalness: 0.32, flatShading: true });
    const body = new THREE.Group();
    root.add(body);
    addMesh(body, new THREE.ConeGeometry(0.65, 2.15, 6), scaleMat, 0, 1.15, 0.15, Math.PI * 0.42);
    addMesh(body, new THREE.ConeGeometry(0.42, 1.35, 5), scaleMat, 0, 1.75, 1.18, Math.PI * 0.48);
    addMesh(body, new THREE.BoxGeometry(0.14, 0.48, 0.95), MATS.empRedGlow, 0, 2.05, 0.95, 0.25);
    addMesh(body, new THREE.ConeGeometry(0.28, 1.95, 5), scaleMat, 0, 1.18, -1.55, -Math.PI * 0.48);
    for (const sx of [-0.56, 0.56]) {
      addMesh(body, new THREE.BoxGeometry(0.24, 1.05, 0.34), MATS.gunmetal, sx, 0.58, -0.1);
      addMesh(body, new THREE.ConeGeometry(0.12, 0.65, 4), MATS.empRedGlow, sx, 0.95, 0.92, Math.PI * 0.35);
    }
    root.userData = { body };
    return root;
  }

  function createStealthDrone() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.65, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.30, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 1.65, 0);
    root.add(body);
    addMesh(body, new THREE.ConeGeometry(1.55, 2.55, 3), MATS.alienObsidian, 0, 0, 0.15, Math.PI / 2);
    addMesh(body, new THREE.BoxGeometry(2.65, 0.10, 0.62), MATS.navyCamo, 0, 0.05, -0.35);
    addMesh(body, new THREE.BoxGeometry(0.46, 0.16, 0.72), MATS.empRedGlow, 0, 0.18, 0.55);
    for (const sx of [-0.65, 0.65]) {
      addMesh(body, new THREE.CylinderGeometry(0.14, 0.18, 0.72, 8), MATS.cyanGlow, sx, -0.05, -1.15, Math.PI / 2);
    }
    root.userData = { body, bob: true };
    return root;
  }

  function createTreantMech() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.9, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.40, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const woodArmor = new THREE.MeshStandardMaterial({ color: 0x543822, roughness: 0.88, flatShading: true });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1e6b38, roughness: 0.74, flatShading: true });
    addMesh(root, new THREE.CylinderGeometry(0.85, 1.12, 2.2, 7), woodArmor, 0, 1.25, 0);
    addMesh(root, new THREE.DodecahedronGeometry(1.15, 0), canopyMat, 0, 2.65, -0.15);
    const core = addMesh(root, new THREE.SphereGeometry(0.42, 8, 8), MATS.empRedGlow, 0, 1.55, 0.82);
    for (const sx of [-1.15, 1.15]) {
      addMesh(root, new THREE.CylinderGeometry(0.24, 0.30, 1.65, 6), woodArmor, sx, 1.35, 0.35, 0.45);
    }
    root.userData = { spinCore: core };
    return root;
  }

  function createRailSpider() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.85, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, new THREE.CylinderGeometry(0.82, 0.96, 0.62, 8), MATS.empPanzer, 0, 1.05, 0);
    for (let l = 0; l < 4; l++) {
      const la = (l / 4) * Math.PI * 2 + Math.PI / 4;
      addMesh(root, new THREE.BoxGeometry(0.20, 1.25, 0.24), MATS.gunmetal, Math.cos(la) * 1.18, 0.65, Math.sin(la) * 1.18, Math.sin(la) * -0.45, 0, Math.cos(la) * 0.45);
    }
    for (const sx of [-0.28, 0.28]) {
      addMesh(root, new THREE.BoxGeometry(0.16, 0.22, 2.65), MATS.steelLight, sx, 1.48, 0.72);
    }
    const core = addMesh(root, new THREE.SphereGeometry(0.28, 8, 8), MATS.empRedGlow, 0, 1.48, 0.85);
    root.userData = { spinCore: core };
    return root;
  }

  function createXenoBehemoth() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(2.25, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.44, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, new THREE.DodecahedronGeometry(1.32, 0), MATS.xenoChitin, 0, 1.35, 0).scale.set(1.05, 0.88, 1.35);
    const sac = addMesh(root, new THREE.SphereGeometry(0.88, 10, 10), MATS.xenoBioRed, 0, 2.05, -0.25);
    for (const sx of [-1, 1]) {
      addMesh(root, new THREE.ConeGeometry(0.28, 1.55, 5), MATS.alienCrystal, sx * 0.78, 1.35, 1.75, Math.PI * 0.40, 0, sx * -0.22);
      for (const sz of [-0.95, 0.95]) {
        addMesh(root, new THREE.CylinderGeometry(0.26, 0.18, 1.15, 6), MATS.xenoChitin, sx * 1.18, 0.58, sz);
      }
    }
    root.userData = { spinCore: sac };
    return root;
  }

  function createEnemyOrBossModel(mt, tint) {
    if (window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.createEnemyOrBossModel) {
      return window.SGR_BLENDER_AAA.createEnemyOrBossModel(mt, tint);
    }
    let obj;
    if (mt === 'sand_worm') obj = createSandWorm();
    else if (mt === 'magma_golem') obj = createMagmaGolem();
    else if (mt === 'frost_mammoth') obj = createFrostMammoth();
    else if (mt === 'raptor_oid') obj = createRaptorOid();
    else if (mt === 'stealth_drone') obj = createStealthDrone();
    else if (mt === 'treant_mech') obj = createTreantMech();
    else if (mt === 'rail_spider') obj = createRailSpider();
    else if (mt === 'xeno_behemoth') obj = createXenoBehemoth();
    else if (mt === 'scout_buggy') obj = createScoutBuggy();
    else if (mt === 'mortar_crawler') obj = createMortarCrawler();
    else if (mt === 'shield_walker') obj = createShieldWalker();
    else if (mt === 'bomber_drone') obj = createBomberDrone();
    else if (mt === 'sniper_turret') obj = createSniperTurret();
    else if (mt === 'foundry_juggernaut') obj = createFoundryJuggernaut();
    else if (mt === 'emp_disruptor') obj = createEmpDisruptor();
    else if (mt === 'prism') obj = createPrismDrone();
    else if (mt === 'cryo_weaver') obj = createCryoWeaver();
    else if (mt === 'gravity_orb') obj = createGravityOrb();
    else if (mt === 'archon_healer') obj = createArchonHealer();
    else if (mt === 'void_reaper') obj = createVoidReaper();
    else if (mt === 'xeno_larva') obj = createXenoLarva();
    else if (mt === 'xeno_stalker') obj = createXenoStalker();
    else if (mt === 'brood_spitter') obj = createBroodSpitter();
    else if (mt === 'aegis_weaver') obj = createAegisWeaver();
    else if (mt === 'abyss_serpent') obj = createAbyssSerpent();
    else if (mt === 'bio_harvester') obj = createBioHarvester();
    else if (mt === 'chrono_warden') obj = createChronoWarden();
    else if (mt === 'hive_carrier') obj = createHiveCarrier();
    else if (mt === 'mirror_prism') obj = createMirrorPrism();
    else if (mt === 'void_siphon') obj = createVoidSiphon();
    else if (mt === 'omega_praetor') obj = createOmegaPraetor();
    else if (mt === 'nemesis') obj = createNemesisBoss();
    else if (mt === 'sentinel') obj = createSentinelBoss();
    else if (mt === 'archon') obj = createArchonBoss(false);
    else if (mt === 'boss_dreadnought') obj = createBossDreadnought();
    else if (mt === 'boss_artillery') obj = createBossArtillery();
    else if (mt === 'boss_blade_titan') obj = createBossBladeTitan();
    else if (mt === 'boss_carrier') obj = createBossCarrier();
    else if (mt === 'boss_obelisk') obj = createBossObelisk();
    else if (mt === 'boss_leviathan') obj = createBossLeviathan();
    else if (mt === 'boss_hive_queen') obj = createBossHiveQueen();
    else if (mt === 'boss_chrono_titan') obj = createBossChronoTitan();
    else if (mt === 'boss_void_mothership') obj = createBossVoidMothership();
    else if (mt === 'boss_crystal_seraph') obj = createBossCrystalSeraph();
    else if (mt === 'boss_cosmic_overlord') obj = createBossCosmicOverlord();
    else if (mt === 'pylon') obj = createPrismPylon();
    else obj = createEmpireTank();

    if (tint) {
      const auraMat = new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
      const isBoss = mt.startsWith('boss_') || mt === 'nemesis' || mt === 'sentinel' || mt === 'archon';
      const r = isBoss ? 3.55 : 1.55;
      addMesh(obj, new THREE.TorusGeometry(r, isBoss ? 0.14 : 0.08, 8, 28), auraMat, 0, 0.14, 0, Math.PI / 2);
    }
    return obj;
  }

  // --- Remaining 2D-to-3D World VFX (13 Giant High-Contrast Skin-Specific Treads & Wakes, Blade Crescent Slash, Enemy Hazard Zones) ---
  const TREAD_SKIN_STYLES = {
    vanguard:        { base: 0x111a13, acc: 0x84cc16, glow: 0xa3e635, opB: 0.76, opA: 0.68, opG: 0.42, span: 17.8, kind: 'cleat' },
    rhino_bastion:   { base: 0x241a10, acc: 0xf59e0b, glow: 0xfde047, opB: 0.84, opA: 0.78, opG: 0.52, span: 20.6, kind: 'dozer' },
    shark:           { base: 0x071a38, acc: 0x22d3ee, glow: 0x7dd3fc, opB: 0.78, opA: 0.82, opG: 0.65, span: 18.8, kind: 'chevron_wake' },
    wolfhound:       { base: 0x09152b, acc: 0x38bdf8, glow: 0xe0f2fe, opB: 0.74, opA: 0.88, opG: 0.72, span: 18.2, kind: 'claw_nitro' },
    scorpion_king:   { base: 0x1b160d, acc: 0x84cc16, glow: 0xd9f99d, opB: 0.80, opA: 0.86, opG: 0.68, span: 19.2, kind: 'venom_seg' },
    goliath_carrier: { base: 0x0c1627, acc: 0xfacc15, glow: 0x38bdf8, opB: 0.84, opA: 0.82, opG: 0.58, span: 22.0, kind: 'carrier_bogey' },
    salamander:      { base: 0x1c0704, acc: 0xf97316, glow: 0xfef08a, opB: 0.84, opA: 0.88, opG: 0.75, span: 18.6, kind: 'ember_burn' },
    stealth_phantom: { base: 0x110726, acc: 0xc084fc, glow: 0x38bdf8, opB: 0.68, opA: 0.86, opG: 0.74, span: 18.2, kind: 'phase_diamond' },
    aegis_paladin:   { base: 0x172554, acc: 0xfbbf24, glow: 0xfef9c3, opB: 0.76, opA: 0.86, opG: 0.70, span: 19.0, kind: 'paladin_cross' },
    nemesis_prime:   { base: 0x18040a, acc: 0xf43f5e, glow: 0xfda4af, opB: 0.82, opA: 0.90, opG: 0.76, span: 20.0, kind: 'reaper_slash' },
    astral_dragon:   { base: 0x052c3b, acc: 0x2dd4bf, glow: 0xfde047, opB: 0.76, opA: 0.86, opG: 0.80, span: 19.6, kind: 'dragon_scale' },
    chronos_titan:   { base: 0x171f30, acc: 0xf59e0b, glow: 0x67e8f9, opB: 0.78, opA: 0.86, opG: 0.78, span: 21.0, kind: 'chrono_ring' },
    omega_seraphim:  { base: 0x270e21, acc: 0xfbbf24, glow: 0xffffff, opB: 0.72, opA: 0.88, opG: 0.82, span: 19.8, kind: 'seraph_wing' }
  };

  const _TREAD_PROTO_GEOS = new Map();
  function _bakeTreadLayerGeos(skinId) {
    if (_TREAD_PROTO_GEOS.has(skinId)) return _TREAD_PROTO_GEOS.get(skinId);
    const st = TREAD_SKIN_STYLES[skinId] || TREAD_SKIN_STYLES.vanguard;
    const baseBucket = [], accBucket = [], glowBucket = [];
    const pushG = (bucket, geo, x, y, z, rx = -Math.PI / 2, ry = 0, rz = 0) => {
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
      m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
      const c = geo.clone();
      c.applyMatrix4(m4);
      bucket.push(c);
    };
    const mergeBucket = (arr) => {
      if (!arr.length) return null;
      let vSum = 0, iSum = 0;
      for (const g of arr) {
        vSum += g.attributes.position.count;
        iSum += g.index ? g.index.count : g.attributes.position.count;
      }
      const pos = new Float32Array(vSum * 3);
      const idx = new Uint16Array(iSum);
      let vOff = 0, iOff = 0;
      for (const g of arr) {
        const p = g.attributes.position;
        pos.set(p.array, vOff * 3);
        if (g.index) {
          const gi = g.index.array;
          for (let k = 0; k < gi.length; k++) idx[iOff + k] = gi[k] + vOff;
          iOff += gi.length;
        } else {
          for (let k = 0; k < p.count; k++) idx[iOff + k] = vOff + k;
          iOff += p.count;
        }
        vOff += p.count;
      }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      out.setIndex(new THREE.BufferAttribute(idx, 1));
      return out;
    };

    const span = st.span || 18.4;
    for (const side of [-1, 1]) {
      const sx = side * span;
      if (st.kind === 'chevron_wake') {
        for (const dz of [-4.4, 1.2, 6.8]) {
          pushG(baseBucket, new THREE.PlaneGeometry(8.2, 3.6), sx - 2.6, 0.08, dz, -Math.PI / 2, 0, 0.52);
          pushG(baseBucket, new THREE.PlaneGeometry(8.2, 3.6), sx + 2.6, 0.08, dz, -Math.PI / 2, 0, -0.52);
          pushG(accBucket, new THREE.PlaneGeometry(6.8, 1.5), sx - 2.3, 0.11, dz + 0.4, -Math.PI / 2, 0, 0.52);
          pushG(accBucket, new THREE.PlaneGeometry(6.8, 1.5), sx + 2.3, 0.11, dz + 0.4, -Math.PI / 2, 0, -0.52);
        }
        pushG(glowBucket, new THREE.PlaneGeometry(2.4, 18.5), sx + side * 7.2, 0.13, -0.6, -Math.PI / 2, 0, side * -0.18);
      } else if (st.kind === 'dozer') {
        pushG(baseBucket, new THREE.PlaneGeometry(16.8, 16.4), sx, 0.08, 0);
        for (const dz of [-5.2, 0, 5.2]) {
          pushG(accBucket, new THREE.PlaneGeometry(15.6, 2.8), sx, 0.11, dz, -Math.PI / 2, 0, side * 0.16);
          pushG(glowBucket, new THREE.PlaneGeometry(12.4, 0.9), sx, 0.13, dz, -Math.PI / 2, 0, side * 0.16);
        }
      } else if (st.kind === 'claw_nitro') {
        pushG(baseBucket, new THREE.PlaneGeometry(14.4, 16.5), sx, 0.07, 0);
        for (const ox of [-4.4, 0, 4.4]) {
          pushG(accBucket, new THREE.PlaneGeometry(2.3, 17.6), sx + ox, 0.11, 0, -Math.PI / 2, 0, side * 0.08);
          pushG(glowBucket, new THREE.PlaneGeometry(1.05, 16.2), sx + ox, 0.14, 0, -Math.PI / 2, 0, side * 0.08);
        }
      } else if (st.kind === 'venom_seg') {
        for (const dz of [-4.8, 0, 4.8]) {
          pushG(baseBucket, new THREE.PlaneGeometry(13.8, 4.2), sx, 0.08, dz, -Math.PI / 2, 0, side * 0.24);
          pushG(accBucket, new THREE.PlaneGeometry(11.4, 1.7), sx, 0.11, dz, -Math.PI / 2, 0, side * 0.24);
        }
        pushG(glowBucket, new THREE.CircleGeometry(3.8, 12), sx + side * 3.2, 0.13, 1.4);
        pushG(accBucket, new THREE.CircleGeometry(2.4, 10), sx - side * 2.8, 0.12, -3.2);
      } else if (st.kind === 'carrier_bogey') {
        pushG(baseBucket, new THREE.PlaneGeometry(17.6, 16.6), sx, 0.08, 0);
        for (const ox of [-4.6, 4.6]) {
          pushG(accBucket, new THREE.PlaneGeometry(5.6, 15.2), sx + ox, 0.10, 0);
        }
        pushG(glowBucket, new THREE.PlaneGeometry(1.8, 16.6), sx + side * 7.8, 0.13, 0);
      } else if (st.kind === 'ember_burn') {
        pushG(baseBucket, new THREE.PlaneGeometry(15.4, 16.4), sx, 0.08, 0);
        for (const dz of [-4.6, 0, 4.6]) {
          pushG(accBucket, new THREE.PlaneGeometry(13.6, 2.9), sx, 0.11, dz, -Math.PI / 2, 0, (dz === 0 ? -side : side) * 0.22);
          pushG(glowBucket, new THREE.PlaneGeometry(10.8, 1.15), sx, 0.14, dz, -Math.PI / 2, 0, (dz === 0 ? -side : side) * 0.22);
        }
        pushG(glowBucket, new THREE.CircleGeometry(2.6, 10), sx + side * 4.4, 0.13, 0);
      } else if (st.kind === 'phase_diamond') {
        for (const dz of [-4.4, 4.4]) {
          pushG(baseBucket, new THREE.CircleGeometry(6.4, 4), sx, 0.08, dz);
          pushG(accBucket, new THREE.RingGeometry(3.8, 6.0, 4), sx, 0.11, dz);
          pushG(glowBucket, new THREE.RingGeometry(1.8, 3.0, 4), sx, 0.14, dz);
        }
        pushG(glowBucket, new THREE.PlaneGeometry(1.5, 17.8), sx + side * 6.4, 0.13, 0);
      } else if (st.kind === 'paladin_cross') {
        pushG(baseBucket, new THREE.PlaneGeometry(14.4, 16.0), sx, 0.08, 0);
        pushG(accBucket, new THREE.PlaneGeometry(12.2, 2.8), sx, 0.11, 0);
        pushG(accBucket, new THREE.PlaneGeometry(2.8, 13.6), sx, 0.11, 0);
        pushG(glowBucket, new THREE.PlaneGeometry(9.6, 1.2), sx, 0.14, 0);
        pushG(glowBucket, new THREE.PlaneGeometry(1.2, 10.8), sx, 0.14, 0);
      } else if (st.kind === 'reaper_slash') {
        pushG(baseBucket, new THREE.PlaneGeometry(12.6, 18.2), sx, 0.08, 0, -Math.PI / 2, 0, side * 0.30);
        pushG(accBucket, new THREE.PlaneGeometry(4.2, 19.6), sx + side * 2.8, 0.11, 0, -Math.PI / 2, 0, side * 0.32);
        pushG(glowBucket, new THREE.PlaneGeometry(1.8, 19.8), sx + side * 4.4, 0.14, 0, -Math.PI / 2, 0, side * 0.32);
      } else if (st.kind === 'dragon_scale') {
        for (const dz of [-4.8, 0, 4.8]) {
          pushG(baseBucket, new THREE.CircleGeometry(6.2, 6), sx, 0.08, dz);
          pushG(accBucket, new THREE.RingGeometry(3.8, 5.8, 6), sx, 0.11, dz);
        }
        for (const ca of [-0.38, 0, 0.38]) {
          pushG(glowBucket, new THREE.PlaneGeometry(1.5, 8.8), sx + Math.sin(ca) * 3.4, 0.14, Math.cos(ca) * 1.4, -Math.PI / 2, 0, -ca);
        }
      } else if (st.kind === 'chrono_ring') {
        pushG(baseBucket, new THREE.CircleGeometry(7.8, 18), sx, 0.08, 0);
        pushG(accBucket, new THREE.RingGeometry(5.2, 7.4, 18), sx, 0.11, 0);
        for (let t = 0; t < 6; t++) {
          const ta = (t * Math.PI) / 3;
          pushG(accBucket, new THREE.PlaneGeometry(2.4, 16.8), sx, 0.11, 0, -Math.PI / 2, 0, ta);
        }
        pushG(glowBucket, new THREE.RingGeometry(2.6, 4.0, 16), sx, 0.14, 0);
        pushG(glowBucket, new THREE.PlaneGeometry(11.5, 1.3), sx, 0.15, 0, -Math.PI / 2, 0, 0.55);
      } else if (st.kind === 'seraph_wing') {
        pushG(baseBucket, new THREE.PlaneGeometry(11.8, 17.4), sx, 0.08, 0, -Math.PI / 2, 0, side * -0.22);
        for (let f = 0; f < 3; f++) {
          pushG(accBucket, new THREE.PlaneGeometry(3.2, 16.8 - f * 2.4), sx + side * (1.8 + f * 3.0), 0.11, -f * 1.2, -Math.PI / 2, 0, side * (-0.24 - f * 0.12));
          pushG(glowBucket, new THREE.PlaneGeometry(1.4, 14.8 - f * 2.2), sx + side * (2.2 + f * 3.0), 0.14, -f * 1.2, -Math.PI / 2, 0, side * (-0.24 - f * 0.12));
        }
      } else {
        pushG(baseBucket, new THREE.PlaneGeometry(13.6, 15.8), sx, 0.08, 0);
        for (const dz of [-4.6, 0, 4.6]) {
          pushG(accBucket, new THREE.PlaneGeometry(6.8, 2.3), sx - 2.6, 0.11, dz, -Math.PI / 2, 0, 0.32);
          pushG(accBucket, new THREE.PlaneGeometry(6.8, 2.3), sx + 2.6, 0.11, dz, -Math.PI / 2, 0, -0.32);
        }
        pushG(glowBucket, new THREE.PlaneGeometry(1.4, 15.4), sx + side * 5.8, 0.13, 0);
      }
    }

    if (st.kind === 'carrier_bogey') {
      pushG(accBucket, new THREE.PlaneGeometry(5.2, 1.8), -2.0, 0.12, 0, -Math.PI / 2, 0, 0.55);
      pushG(accBucket, new THREE.PlaneGeometry(5.2, 1.8),  2.0, 0.12, 0, -Math.PI / 2, 0, -0.55);
    } else if (st.kind === 'paladin_cross') {
      pushG(glowBucket, new THREE.RingGeometry(3.2, 4.6, 16), 0, 0.13, 0);
      pushG(accBucket, new THREE.PlaneGeometry(6.8, 1.4), 0, 0.13, 0);
      pushG(accBucket, new THREE.PlaneGeometry(1.4, 6.8), 0, 0.13, 0);
    } else if (st.kind === 'dragon_scale') {
      pushG(glowBucket, new THREE.PlaneGeometry(2.6, 16.5), 0, 0.13, 0, -Math.PI / 2, 0, 0.22);
      pushG(accBucket, new THREE.RingGeometry(2.8, 4.2, 6), 0, 0.14, 0);
    } else if (st.kind === 'chrono_ring') {
      pushG(glowBucket, new THREE.RingGeometry(3.8, 5.2, 18), 0, 0.14, 0);
    } else if (st.kind === 'seraph_wing') {
      pushG(glowBucket, new THREE.RingGeometry(4.0, 5.6, 20), 0, 0.14, 0);
      pushG(accBucket, new THREE.CircleGeometry(2.2, 4), 0, 0.15, 0);
    } else if (st.kind === 'chevron_wake') {
      pushG(glowBucket, new THREE.PlaneGeometry(2.0, 15.0), 0, 0.13, 0);
    } else if (st.kind === 'reaper_slash') {
      pushG(glowBucket, new THREE.PlaneGeometry(1.8, 16.0), 0, 0.13, 0);
    }

    const baked = {
      baseGeo: mergeBucket(baseBucket),
      accGeo: mergeBucket(accBucket),
      glowGeo: mergeBucket(glowBucket)
    };
    _TREAD_PROTO_GEOS.set(skinId, baked);
    return baked;
  }

  function createTreadMark3D(skinId = 'vanguard') {
    const g = new THREE.Group();
    const st = TREAD_SKIN_STYLES[skinId] || TREAD_SKIN_STYLES.vanguard;
    const geos = _bakeTreadLayerGeos(skinId);
    const mats = [];
    const baseOpacities = [];
    if (geos.baseGeo) {
      const baseMat = new THREE.MeshBasicMaterial({
        color: st.base, transparent: true, opacity: st.opB,
        side: THREE.DoubleSide, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
      });
      g.add(new THREE.Mesh(geos.baseGeo, baseMat));
      mats.push(baseMat); baseOpacities.push(st.opB);
    }
    if (geos.accGeo) {
      const accMat = new THREE.MeshBasicMaterial({
        color: st.acc, transparent: true, opacity: st.opA,
        side: THREE.DoubleSide, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
      });
      g.add(new THREE.Mesh(geos.accGeo, accMat));
      mats.push(accMat); baseOpacities.push(st.opA);
    }
    if (geos.glowGeo) {
      const glowMat = new THREE.MeshBasicMaterial({
        color: st.glow || st.acc, transparent: true, opacity: st.opG || 0.55,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
      });
      g.add(new THREE.Mesh(geos.glowGeo, glowMat));
      mats.push(glowMat); baseOpacities.push(st.opG || 0.55);
    }
    g.userData = { mat: mats[0], mats, baseOpacities };
    return g;
  }

  function createBladeArc3D(evo = false, arcHalf = 1.05) {
    const g = new THREE.Group();
    const span = Math.max(0.6, arcHalf * 2);
    const outerMat = new THREE.MeshBasicMaterial({
      color: evo ? 0xf43f5e : 0x38bdf8,
      transparent: true,
      opacity: 0.80,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const outer = new THREE.Mesh(new THREE.RingGeometry(0.76, 1.04, 24, 1, -arcHalf, span), outerMat);
    outer.rotation.x = -Math.PI / 2;
    g.add(outer);
    const core = new THREE.Mesh(new THREE.RingGeometry(0.87, 0.96, 24, 1, -arcHalf * 0.88, span * 0.88), coreMat);
    core.rotation.x = -Math.PI / 2;
    core.position.y = 0.04;
    g.add(core);
    if (evo) {
      // Awakened Excalibur: Secondary shockwave crown + jagged plasma teeth
      const crown = new THREE.Mesh(new THREE.RingGeometry(1.06, 1.24, 28, 1, -arcHalf * 1.06, span * 1.06), outerMat);
      crown.rotation.x = -Math.PI / 2;
      crown.position.y = 0.06;
      g.add(crown);
      const trail = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.72, 24, 1, -arcHalf * 0.85, span * 0.85), coreMat);
      trail.rotation.x = -Math.PI / 2;
      trail.position.y = 0.03;
      g.add(trail);
      for (let i = 0; i < 7; i++) {
        const a = -arcHalf + (span * i) / 6;
        const spike = addMesh(g, new THREE.ConeGeometry(0.055, 0.22, 4), coreMat, Math.cos(a) * 1.18, 0.08, -Math.sin(a) * 1.18, Math.PI / 2, 0, -a + Math.PI / 2);
        spike.scale.set(1, 1, 0.6);
      }
    }
    g.userData = { outerMat, coreMat };
    return g;
  }

  // All Enemy Attack Zones use High-Visibility Red/Crimson Palette with Rich 3D Layering
  // Organic River-Style Multi-Ring Contour Terrain Patch (drapes naturally over rolling hills & valleys!)
  function sampleOrganicLobe(ang, phase = 0, irregularity = 0.18) {
    return 1.0
      + irregularity * 0.62 * Math.sin(ang * 3 + phase)
      + irregularity * 0.42 * Math.cos(ang * 5 - phase * 1.7)
      + irregularity * 0.25 * Math.sin(ang * 7 + phase * 2.3);
  }

  function createOrganicPatchGeo(radiusScale = 1.0, phase = 0, irregularity = 0.18, rings = 3, segs = 20) {
    const geo = new THREE.BufferGeometry();
    const positions = [];
    const baseXZ = [];
    const indices = [];
    // Center vertex
    positions.push(0, 0.04, 0);
    baseXZ.push(0, 0);
    for (let ri = 1; ri <= rings; ri++) {
      const rf = (ri / rings) * radiusScale;
      const lobeW = Math.pow(ri / rings, 0.85);
      for (let si = 0; si < segs; si++) {
        const ang = (si / segs) * Math.PI * 2;
        const rad = rf * (1 + (sampleOrganicLobe(ang, phase, irregularity) - 1) * lobeW);
        const vx = Math.cos(ang) * rad;
        const vz = Math.sin(ang) * rad;
        positions.push(vx, 0.04, vz);
        baseXZ.push(vx, vz);
      }
    }
    for (let si = 0; si < segs; si++) {
      const next = (si + 1) % segs;
      indices.push(0, 1 + si, 1 + next);
    }
    for (let ri = 1; ri < rings; ri++) {
      const rowA = 1 + (ri - 1) * segs;
      const rowB = 1 + ri * segs;
      for (let si = 0; si < segs; si++) {
        const next = (si + 1) % segs;
        indices.push(rowA + si, rowB + si, rowB + next);
        indices.push(rowA + si, rowB + next, rowA + next);
      }
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.userData = { baseXZ };
    return geo;
  }

  function createOrganicShorelineLine(radiusScale = 1.0, phase = 0, irregularity = 0.18, mat = null, yOff = 0.07) {
    const segs = 36;
    const pts = [];
    const baseXZ = [];
    for (let si = 0; si <= segs; si++) {
      const ang = (si / segs) * Math.PI * 2;
      const rad = radiusScale * sampleOrganicLobe(ang, phase, irregularity);
      const vx = Math.cos(ang) * rad;
      const vz = Math.sin(ang) * rad;
      pts.push(new THREE.Vector3(vx, yOff, vz));
      baseXZ.push(vx, vz);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    geo.userData = { baseXZ, yOff };
    return new THREE.Line(geo, mat || new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
  }

  const IS_MOBILE_HQ = Boolean(
    (typeof window !== 'undefined' && (window.__SGR_IS_MOBILE || window.__SGR_NATIVE_IOS)) ||
    /Android|iPhone|iPad|iPod|Mobile/i.test((typeof navigator !== 'undefined' && navigator.userAgent) || '') ||
    (typeof window !== 'undefined' && ('ontouchstart' in window) && Math.min(window.innerWidth, window.innerHeight) < 1024) ||
    (typeof location !== 'undefined' && /[?&]mobile=1/.test(location.search || ''))
  );

  function conformOrganicGroupToTerrain(group, wx, wy, rX, rY, seed) {
    if (IS_MOBILE_HQ) return;
    if (!group || !group.userData || !group.userData.conformalMeshes) return;
    const key = `${Math.round(wx * 0.25)}_${Math.round(wy * 0.25)}_${Math.round(rX)}`;
    if (group.userData._confKey === key) return;
    group.userData._confKey = key;
    const centerH = getEntityHeight(wx, wy, seed);
    const invY = 1 / Math.max(1, rY);
    for (const m of group.userData.conformalMeshes) {
      const geo = m.geometry;
      const bxz = geo && geo.userData && geo.userData.baseXZ;
      if (!bxz) continue;
      const pos = geo.attributes.position;
      const yBase = (geo.userData.yOff !== undefined) ? geo.userData.yOff : (m.userData.yLift || 0.04);
      for (let vi = 0; vi < pos.count; vi++) {
        const lx = bxz[vi * 2];
        const lz = bxz[vi * 2 + 1];
        const hDiff = getEntityHeight(wx + lx * rX, wy + lz * rX, seed) - centerH;
        pos.setY(vi, hDiff * invY + yBase);
      }
      pos.needsUpdate = true;
    }
  }

  function createEnemyZone3D(colHex = 0xff1e42, kind = 'mortar', phaseSeed = 1.1) {
    const g = new THREE.Group();
    const isHeal = kind === 'heal';
    const cHex = isHeal ? 0xfb7185 : 0xff1e42;
    const innerHex = isHeal ? 0xf43f5e : 0xdc2626;
    const irr = kind === 'acid' ? 0.22 : (kind === 'mortar' ? 0.06 : 0.14);
    const ringMat = new THREE.MeshBasicMaterial({ color: cHex, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false });
    const fillMat = new THREE.MeshBasicMaterial({ color: innerHex, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
    const lineMat = new THREE.LineBasicMaterial({ color: cHex, transparent: true, opacity: 0.90 });

    const disc = new THREE.Mesh(createOrganicPatchGeo(1.0, phaseSeed, irr, 4, 28), fillMat);
    disc.userData.yLift = 0.04;
    g.add(disc);
    const shore = createOrganicShorelineLine(1.0, phaseSeed, irr, lineMat, 0.07);
    g.add(shore);
    const innerRing = addMesh(g, new THREE.TorusGeometry(0.62, 0.028, 6, 26), ringMat, 0, 0.08, 0, Math.PI / 2);

    let dome = null;
    let beam = null;
    const bubbles = [];
    if (kind === 'emp' || kind === 'gravity' || kind === 'heal') {
      dome = addMesh(g, new THREE.SphereGeometry(0.96, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), fillMat, 0, 0.04, 0);
    }
    if (kind === 'mortar') {
      addMesh(g, new THREE.BoxGeometry(1.75, 0.025, 0.05), ringMat, 0, 0.10, 0);
      addMesh(g, new THREE.BoxGeometry(0.05, 0.025, 1.75), ringMat, 0, 0.10, 0);
      beam = addMesh(g, new THREE.CylinderGeometry(0.03, 0.10, 2.0, 8), ringMat, 0, 1.05, 0);
    } else if (kind === 'acid') {
      const corePatch = new THREE.Mesh(createOrganicPatchGeo(0.62, phaseSeed + 1.4, 0.24, 3, 22), ringMat);
      corePatch.userData.yLift = 0.06;
      g.add(corePatch);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const r = i === 0 ? 0 : (0.32 + (i % 2) * 0.30);
        const bMesh = addMesh(g, new THREE.SphereGeometry(0.12, 8, 8), ringMat, Math.cos(a) * r, 0.15, Math.sin(a) * r);
        bubbles.push({ mesh: bMesh, phase: i * 1.1 });
      }
      g.userData = { innerRing, disc, dome, beam, bubbles, ringMat, fillMat, conformalMeshes: [disc, corePatch, shore] };
      return g;
    } else if (kind === 'gravity') {
      addMesh(g, new THREE.TorusGeometry(0.40, 0.038, 8, 24), ringMat, 0, 0.20, 0, Math.PI / 2 + 0.22);
    }
    g.userData = { innerRing, disc, dome, beam, bubbles, ringMat, fillMat, conformalMeshes: [disc, shore] };
    return g;
  }

  // Interactive 3D Biome Field Hazards — Natural Organic Terrain-Draping Marshes, Magma Flows & Glacial Sheets!
  function createFieldHazard3D(kind = 'quicksand', phaseSeed = 0.7) {
    const g = new THREE.Group();
    const conformalMeshes = [];
    if (kind === 'lava_pool') {
      const crustMat = new THREE.MeshBasicMaterial({ color: 0x29130c, transparent: true, opacity: 0.76, side: THREE.DoubleSide, depthWrite: false });
      const poolMat = new THREE.MeshBasicMaterial({ color: 0xea3c00, transparent: true, opacity: 0.74, side: THREE.DoubleSide, depthWrite: false });
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.68, side: THREE.DoubleSide, depthWrite: false });
      const crust = new THREE.Mesh(createOrganicPatchGeo(1.14, phaseSeed, 0.24, 5, 32), crustMat);
      crust.userData.yLift = 0.03;
      const pool = new THREE.Mesh(createOrganicPatchGeo(0.96, phaseSeed + 0.3, 0.22, 5, 32), poolMat);
      pool.userData.yLift = 0.055;
      const hotCore = new THREE.Mesh(createOrganicPatchGeo(0.54, phaseSeed + 1.1, 0.26, 3, 24), coreMat);
      hotCore.userData.yLift = 0.08;
      g.add(crust, pool, hotCore);
      conformalMeshes.push(crust, pool, hotCore);

      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2;
        const rad = 0.98 * sampleOrganicLobe(a, phaseSeed, 0.22);
        const rk = addMesh(g, new THREE.DodecahedronGeometry(0.09 + (i % 3) * 0.03, 0), MATS.rockDark, Math.cos(a) * rad, 0.08, Math.sin(a) * rad);
        rk.scale.set(1.3, 0.65, 1.1);
      }
      const blisters = [];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + phaseSeed;
        const bl = addMesh(g, new THREE.SphereGeometry(0.10, 8, 6), coreMat, Math.cos(a) * 0.46, 0.10, Math.sin(a) * 0.46);
        blisters.push({ mesh: bl, phase: i * 1.3 });
      }
      g.userData = { swirl: null, blisters, kind, conformalMeshes };
    } else if (kind === 'ice_patch') {
      const snowBankMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
      const iceMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.46, side: THREE.DoubleSide, depthWrite: false });
      const sheenMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false });
      const bank = new THREE.Mesh(createOrganicPatchGeo(1.12, phaseSeed, 0.22, 4, 30), snowBankMat);
      bank.userData.yLift = 0.03;
      const sheet = new THREE.Mesh(createOrganicPatchGeo(0.96, phaseSeed + 0.2, 0.20, 4, 30), iceMat);
      sheet.userData.yLift = 0.05;
      const sheen = new THREE.Mesh(createOrganicPatchGeo(0.58, phaseSeed + 0.9, 0.24, 3, 22), sheenMat);
      sheen.userData.yLift = 0.07;
      g.add(bank, sheet, sheen);
      conformalMeshes.push(bank, sheet, sheen);

      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        const rad = 0.94 * sampleOrganicLobe(a, phaseSeed + 0.2, 0.20);
        addMesh(g, new THREE.ConeGeometry(0.08, 0.34 + (i % 2) * 0.14, 5), sheenMat, Math.cos(a) * rad, 0.16, Math.sin(a) * rad, (i % 2) * 0.2, a, 0.18);
      }
      g.userData = { swirl: null, kind, conformalMeshes };
    } else {
      // Quicksand Dune Basin (자연스러운 유선형 유사 지대)
      const bankMat = new THREE.MeshBasicMaterial({ color: 0xd6a667, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false });
      const outerMat = new THREE.MeshBasicMaterial({ color: 0x9c6628, transparent: true, opacity: 0.66, side: THREE.DoubleSide, depthWrite: false });
      const pitMat = new THREE.MeshBasicMaterial({ color: 0x3b2009, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false });
      const flowLineMat = new THREE.LineBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.42 });

      const bank = new THREE.Mesh(createOrganicPatchGeo(1.16, phaseSeed, 0.22, 4, 30), bankMat);
      bank.userData.yLift = 0.025;
      const outer = new THREE.Mesh(createOrganicPatchGeo(0.96, phaseSeed + 0.25, 0.19, 4, 30), outerMat);
      outer.userData.yLift = 0.045;
      const pit = new THREE.Mesh(createOrganicPatchGeo(0.48, phaseSeed + 0.6, 0.16, 3, 22), pitMat);
      pit.userData.yLift = 0.065;
      const contour1 = createOrganicShorelineLine(0.76, phaseSeed + 0.3, 0.18, flowLineMat, 0.08);
      const contour2 = createOrganicShorelineLine(0.46, phaseSeed + 0.6, 0.15, flowLineMat, 0.09);
      g.add(bank, outer, pit, contour1, contour2);
      conformalMeshes.push(bank, outer, pit, contour1, contour2);
      g.userData = { swirl: null, kind, conformalMeshes };
    }
    return g;
  }

  // ===========================================================================
  // 8. 3D Munitions, Projectiles, Tactical Drones, Deployables & Explosions
  //    (Faithfully Modeled from Concept Art Sheets)
  // ===========================================================================
  const GEO = {
    projShadow: new THREE.CircleGeometry(0.65, 12),
    shellBody: new THREE.CylinderGeometry(0.32, 0.34, 1.15, 12),
    shellBand: new THREE.CylinderGeometry(0.345, 0.345, 0.24, 12),
    shellNose: new THREE.ConeGeometry(0.32, 0.72, 12),
    shellTip: new THREE.CylinderGeometry(0.09, 0.14, 0.16, 10),
    shellFin: new THREE.BoxGeometry(0.06, 0.42, 0.48),
    shellFlame: new THREE.ConeGeometry(0.24, 1.05, 8),
    bulletCase: new THREE.CylinderGeometry(0.14, 0.145, 0.68, 8),
    bulletNeck: new THREE.CylinderGeometry(0.11, 0.14, 0.16, 8),
    bulletTip: new THREE.ConeGeometry(0.11, 0.44, 8),
    bulletTrail: new THREE.ConeGeometry(0.12, 1.45, 6),
    missileBody: new THREE.CylinderGeometry(0.24, 0.25, 1.55, 12),
    missileNose: new THREE.ConeGeometry(0.24, 0.68, 12),
    missileBand: new THREE.CylinderGeometry(0.262, 0.262, 0.20, 12),
    missileFin: new THREE.BoxGeometry(0.055, 0.48, 0.52),
    missileCanard: new THREE.BoxGeometry(0.045, 0.28, 0.26),
    missileNozzle: new THREE.CylinderGeometry(0.18, 0.24, 0.22, 10),
    missileFlame: new THREE.ConeGeometry(0.20, 1.15, 8),
    missileSmoke: new THREE.DodecahedronGeometry(0.24, 0),
    drillCone: new THREE.ConeGeometry(0.36, 1.38, 8),
    drillCore: new THREE.CylinderGeometry(0.28, 0.32, 0.72, 8),
    drillRing1: new THREE.TorusGeometry(0.33, 0.055, 6, 14),
    drillRing2: new THREE.TorusGeometry(0.24, 0.05, 6, 14),
    drillRing3: new THREE.TorusGeometry(0.15, 0.045, 6, 12),
    drillFin: new THREE.BoxGeometry(0.06, 0.38, 0.42),
    chakramHub: new THREE.CylinderGeometry(0.42, 0.46, 0.24, 12),
    chakramCore: new THREE.TorusGeometry(0.76, 0.085, 8, 20),
    chakramBlade: new THREE.BoxGeometry(0.95, 0.09, 0.24),
    chakramEdge: new THREE.BoxGeometry(0.98, 0.06, 0.11),
    sawDisc: new THREE.CylinderGeometry(0.92, 0.92, 0.14, 16),
    sawHub: new THREE.CylinderGeometry(0.34, 0.38, 0.28, 10),
    sawRim: new THREE.TorusGeometry(0.95, 0.075, 8, 24),
    sawTooth: new THREE.ConeGeometry(0.17, 0.42, 4),
    flameCone: new THREE.ConeGeometry(0.28, 0.95, 6),
    ffDome: new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.46),
    ffRing: new THREE.TorusGeometry(1, 0.032, 8, 36),
    boltSeg: new THREE.CylinderGeometry(0.16, 0.20, 1, 6),
    boltRing: new THREE.TorusGeometry(1.15, 0.11, 6, 20),
    orbCore: new THREE.IcosahedronGeometry(0.38, 1),
    orbRing: new THREE.TorusGeometry(0.54, 0.06, 6, 16),
    orbTail: new THREE.ConeGeometry(0.28, 1.05, 8),
    expCore: new THREE.IcosahedronGeometry(0.62, 1),
    expPuff: new THREE.IcosahedronGeometry(0.50, 1),
    expSmoke: new THREE.DodecahedronGeometry(0.46, 0),
    expShock: new THREE.TorusGeometry(1.15, 0.085, 8, 24),
    expSpark: new THREE.BoxGeometry(0.08, 0.08, 0.72),
    xpOct: new THREE.OctahedronGeometry(0.48, 0),
    xpRing: new THREE.TorusGeometry(0.68, 0.045, 6, 16),
    beamCore: new THREE.CylinderGeometry(0.32, 0.38, 18, 12),
    beamOuter: new THREE.CylinderGeometry(0.75, 0.95, 18, 14),
    beamRing: new THREE.TorusGeometry(1.45, 0.12, 8, 24)
  };
  const PROJ_SHADOW_MAT = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false });

  function createCrescentGeo() {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 1.25, -Math.PI * 0.46, Math.PI * 0.46, false);
    shape.absarc(-0.36, 0, 1.08, Math.PI * 0.41, -Math.PI * 0.41, true);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
    g.translate(0, 0, -0.07);
    g.rotateX(Math.PI / 2);
    g.rotateY(-Math.PI / 2);
    return g;
  }
  GEO.crescent = createCrescentGeo();

  // 8.1 Heavy Military Artillery HE Shell (Upgraded Cluster Warhead Geometry when EVO/Boosted)
  function createShellProjectile(boosted = false) {
    const root = new THREE.Group();
    const shadow = addMesh(root, GEO.projShadow, PROJ_SHADOW_MAT, 0, -1.45, 0, -Math.PI / 2);
    shadow.scale.set(boosted ? 1.25 : 0.95, boosted ? 1.9 : 1.55, 1);
    const spinBody = new THREE.Group();
    root.add(spinBody);
    addMesh(spinBody, GEO.shellBody, MATS.brassShell, 0, 0, -0.10, Math.PI / 2);
    addMesh(spinBody, GEO.shellBand, MATS.hazard, 0, 0, 0.30, Math.PI / 2);
    addMesh(spinBody, GEO.shellNose, boosted ? MATS.fireOrange : MATS.oliveCamo, 0, 0, 0.80, Math.PI / 2);
    addMesh(spinBody, GEO.shellTip, MATS.gunmetal, 0, 0, 1.18, Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      addMesh(spinBody, GEO.shellFin, boosted ? MATS.steelLight : MATS.oliveDark, Math.cos(a) * 0.36, Math.sin(a) * 0.36, -0.58, 0, 0, a);
    }
    const flames = [addMesh(spinBody, GEO.shellFlame, boosted ? MATS.fireOrange : MATS.flameGlow, 0, 0, -1.16, -Math.PI / 2)];
    if (boosted) {
      // Awakened Juggernaut Shell: Twin plasma accelerator rings + armored shroud + dual side micro-boosters
      addMesh(spinBody, new THREE.TorusGeometry(0.56, 0.06, 8, 18), MATS.goldCore, 0, 0, 0.15);
      addMesh(spinBody, new THREE.TorusGeometry(0.46, 0.05, 8, 16), MATS.fireYellow, 0, 0, 0.65);
      for (const sx of [-0.46, 0.46]) {
        addMesh(spinBody, new THREE.CylinderGeometry(0.11, 0.13, 0.85, 8), MATS.gunmetal, sx, 0, -0.18, Math.PI / 2);
        flames.push(addMesh(spinBody, new THREE.ConeGeometry(0.11, 0.72, 6), MATS.fireYellow, sx, 0, -0.92, -Math.PI / 2));
      }
    }
    root.userData = { flames, spinBody, spinRoll: boosted ? 14 : 10, shadow };
    return root;
  }

  // 8.2 Armor-Piercing Gatling / Ally Tracer Bullet (Upgraded Winged Plasma Lance when EVO/Boosted)
  function createBulletProjectile(kind = 'mg', boosted = false) {
    const root = new THREE.Group();
    const shadow = addMesh(root, GEO.projShadow, PROJ_SHADOW_MAT, 0, -1.45, 0, -Math.PI / 2);
    shadow.scale.set(boosted ? 0.85 : 0.55, boosted ? 1.55 : 1.15, 1);
    const glowMat = boosted ? MATS.violetGlow : (kind === 'ally' ? MATS.emeraldGlow : MATS.tracerGold);
    addMesh(root, GEO.bulletCase, MATS.brassShell, 0, 0, -0.10, Math.PI / 2);
    addMesh(root, GEO.bulletNeck, MATS.copper, 0, 0, 0.30, Math.PI / 2);
    addMesh(root, GEO.bulletTip, glowMat, 0, 0, 0.60, Math.PI / 2);
    const flame = addMesh(root, GEO.bulletTrail, glowMat, 0, 0, -1.08, -Math.PI / 2);
    if (boosted) {
      // Awakened Quad-Vulcan Round: Swept plasma winglets + dual energy rings + white-hot spear tip
      addMesh(root, new THREE.BoxGeometry(0.68, 0.05, 0.42), glowMat, 0, 0, -0.15);
      addMesh(root, new THREE.TorusGeometry(0.28, 0.035, 6, 14), MATS.whiteHot, 0, 0, 0.22);
      addMesh(root, new THREE.ConeGeometry(0.14, 0.65, 8), MATS.whiteHot, 0, 0, 0.92, Math.PI / 2);
    }
    root.userData = { flames: [flame], shadow };
    return root;
  }

  // 8.2b Finned Tactical Homing Missile (Upgraded Sharkmouth Heavy Cluster Rocket when EVO/Boosted)
  function createHomingMissile3D(boosted = false) {
    if (window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.createHomingMissile3D) return window.SGR_BLENDER_AAA.createHomingMissile3D(boosted);
    const root = new THREE.Group();
    const shadow = addMesh(root, GEO.projShadow, PROJ_SHADOW_MAT, 0, -1.45, 0, -Math.PI / 2);
    shadow.scale.set(boosted ? 1.35 : 0.95, boosted ? 2.4 : 2.0, 1);
    const spinBody = new THREE.Group();
    root.add(spinBody);
    addMesh(spinBody, GEO.missileBody, boosted ? MATS.steelLight : MATS.warheadWhite, 0, 0, 0, Math.PI / 2);
    addMesh(spinBody, GEO.missileBand, boosted ? MATS.goldCore : MATS.hazard, 0, 0, 0.42, Math.PI / 2);
    addMesh(spinBody, GEO.missileNose, boosted ? MATS.fireOrange : MATS.empCrimson, 0, 0, 1.08, Math.PI / 2);
    addMesh(spinBody, GEO.missileNozzle, MATS.gunmetal, 0, 0, -0.86, Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      addMesh(spinBody, GEO.missileFin, boosted ? MATS.fireOrange : MATS.empCrimson, Math.cos(a) * 0.34, Math.sin(a) * 0.34, -0.60, 0, 0, a);
      addMesh(spinBody, GEO.missileCanard, MATS.gunmetal, Math.cos(a) * 0.28, Math.sin(a) * 0.28, 0.56, 0, 0, a);
    }
    const flames = [addMesh(spinBody, GEO.missileFlame, boosted ? MATS.fireYellow : MATS.flameGlow, 0, 0, -1.48, -Math.PI / 2)];
    if (boosted) {
      // Awakened Heavy Cluster Rocket: Side twin sub-munition pods + plasma collar + double thruster flares
      addMesh(spinBody, new THREE.TorusGeometry(0.42, 0.055, 8, 16), MATS.goldCore, 0, 0, 0.20);
      for (const sx of [-0.42, 0.42]) {
        addMesh(spinBody, new THREE.CylinderGeometry(0.12, 0.13, 1.10, 8), MATS.gunmetal, sx, 0, -0.10, Math.PI / 2);
        addMesh(spinBody, new THREE.ConeGeometry(0.12, 0.36, 8), MATS.fireYellow, sx, 0, 0.60, Math.PI / 2);
        flames.push(addMesh(spinBody, new THREE.ConeGeometry(0.10, 0.82, 6), MATS.fireOrange, sx, 0, -0.95, -Math.PI / 2));
      }
    }
    const smoke1 = addMesh(root, GEO.missileSmoke, MATS.smokeDark, 0, 0.04, -2.05);
    const smoke2 = addMesh(root, GEO.missileSmoke, MATS.smokeDark, 0.06, 0.08, -2.55);
    smoke2.scale.setScalar(1.32);
    root.userData = { flames, smokePuffs: [smoke1, smoke2], spinBody, spinRoll: boosted ? 6.5 : 4.5, shadow };
    return root;
  }

  // 8.2c Corkscrew Armor-Piercing Rail-Drill (Upgraded Whistling Arrow Accelerator when EVO/Boosted)
  function createRailDrill3D(boosted = false) {
    const root = new THREE.Group();
    const shadow = addMesh(root, GEO.projShadow, PROJ_SHADOW_MAT, 0, -1.45, 0, -Math.PI / 2);
    shadow.scale.set(boosted ? 1.15 : 0.85, boosted ? 2.1 : 1.75, 1);
    const spinBody = new THREE.Group();
    root.add(spinBody);
    const glowMat = boosted ? MATS.violetGlow : MATS.cyanGlow;
    addMesh(spinBody, GEO.drillCore, MATS.gunmetal, 0, 0, -0.42, Math.PI / 2);
    addMesh(spinBody, GEO.drillCone, MATS.steelLight, 0, 0, 0.58, Math.PI / 2);
    addMesh(spinBody, GEO.drillRing1, glowMat, 0, 0, 0.14);
    addMesh(spinBody, GEO.drillRing2, glowMat, 0, 0, 0.52);
    addMesh(spinBody, GEO.drillRing3, MATS.whiteHot, 0, 0, 0.88);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      addMesh(spinBody, GEO.drillFin, MATS.oliveDark, Math.cos(a) * 0.34, Math.sin(a) * 0.34, -0.64, 0, 0, a);
    }
    if (boosted) {
      // Awakened Whistling Arrow: Extended spearhead + twin swept energy wings + outer plasma coil
      addMesh(spinBody, new THREE.ConeGeometry(0.22, 0.95, 8), MATS.whiteHot, 0, 0, 1.48, Math.PI / 2);
      addMesh(spinBody, new THREE.TorusGeometry(0.56, 0.055, 8, 18), glowMat, 0, 0, 0.02);
      addMesh(spinBody, new THREE.BoxGeometry(1.35, 0.06, 0.46), glowMat, 0, 0, -0.35);
      addMesh(spinBody, new THREE.BoxGeometry(0.06, 1.35, 0.46), glowMat, 0, 0, -0.35);
    }
    const flame = addMesh(spinBody, GEO.shellFlame, glowMat, 0, 0, -1.24, -Math.PI / 2);
    root.userData = { flames: [flame], spinBody, spinRoll: boosted ? 12 : 9, shadow };
    return root;
  }

  // 8.2d 3D Spinning Energy Chakram Gyro-Boomerang (Dual-Tier 8-Blade Star when EVO/Boosted)
  function createGyroBoomerang3D(boosted = false) {
    const root = new THREE.Group();
    const shadow = addMesh(root, GEO.projShadow, PROJ_SHADOW_MAT, 0, -1.45, 0, -Math.PI / 2);
    shadow.scale.set(boosted ? 1.85 : 1.45, boosted ? 1.85 : 1.45, 1);
    const rotor = new THREE.Group();
    root.add(rotor);
    const glowMat = boosted ? MATS.goldCore : MATS.cyanGlow;
    addMesh(rotor, GEO.chakramHub, MATS.gunmetal, 0, 0, 0);
    addMesh(rotor, GEO.chakramCore, glowMat, 0, 0.04, 0, Math.PI / 2);
    const bladeCount = boosted ? 8 : 4;
    for (let i = 0; i < bladeCount; i++) {
      const a = (i / bladeCount) * Math.PI * 2;
      const arm = new THREE.Group();
      arm.rotation.y = a;
      const yOff = (boosted && i % 2 === 1) ? 0.16 : 0.02;
      addMesh(arm, GEO.chakramBlade, MATS.steelLight, 0.76, yOff, 0.18, 0, -0.32, 0);
      addMesh(arm, GEO.chakramEdge, glowMat, 0.80, yOff + 0.03, 0.28, 0, -0.32, 0);
      rotor.add(arm);
    }
    if (boosted) {
      addMesh(rotor, new THREE.TorusGeometry(1.12, 0.06, 8, 24), MATS.violetGlow, 0, 0.08, 0, Math.PI / 2);
      addMesh(rotor, new THREE.OctahedronGeometry(0.32, 0), MATS.whiteHot, 0, 0.24, 0);
    }
    root.userData = { rotors: [rotor], shadow };
    return root;
  }

  // 8.3 Cyan Plasma Crescent Sword Wave (Triple Stacked Shock-Crescent when EVO/Boosted)
  function createWaveProjectile(boosted = false) {
    const root = new THREE.Group();
    const shadow = addMesh(root, GEO.projShadow, PROJ_SHADOW_MAT, 0, -1.45, 0, -Math.PI / 2);
    shadow.scale.set(boosted ? 1.75 : 1.35, boosted ? 1.15 : 0.85, 1);
    const outer = addMesh(root, GEO.crescent, boosted ? MATS.violetGlow : MATS.cyanGlow, 0, 0, 0);
    const inner = addMesh(root, GEO.crescent, MATS.whiteHot, 0, 0.05, 0.08);
    inner.scale.set(0.76, 0.72, 0.76);
    if (boosted) {
      const front = addMesh(root, GEO.crescent, MATS.goldCore, 0, 0.08, 0.32);
      front.scale.set(1.22, 1.1, 1.22);
      const rear = addMesh(root, GEO.crescent, MATS.cyanGlow, 0, -0.02, -0.28);
      rear.scale.set(0.92, 0.9, 0.92);
      addMesh(root, new THREE.TorusGeometry(0.55, 0.045, 6, 16), MATS.whiteHot, 0, 0.06, -0.10, Math.PI / 2);
    }
    root.userData = { outer, shadow };
    return root;
  }

  // 8.4 Enemy Crimson Plasma Energy Orb (ALL Enemy Attacks Unified to High-Visibility Red/Crimson)
  function createEnemyOrbProjectile(isSlow = false) {
    const root = new THREE.Group();
    const shadow = addMesh(root, GEO.projShadow, PROJ_SHADOW_MAT, 0, -1.5, 0, -Math.PI / 2);
    shadow.scale.set(0.95, 0.95, 1);
    const primaryHex = isSlow ? 0xff3b30 : 0xff1744;
    const whiteCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff1f2 });
    const shellMat = new THREE.MeshBasicMaterial({ color: primaryHex, transparent: true, opacity: 0.92 });
    const auraMat = new THREE.MeshBasicMaterial({ color: isSlow ? 0xfb7185 : 0xff4d6d, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
    const core = addMesh(root, new THREE.OctahedronGeometry(0.44, 1), whiteCoreMat, 0, 0, 0);
    addMesh(root, new THREE.SphereGeometry(0.64, 12, 12), shellMat, 0, 0, 0);
    addMesh(root, new THREE.SphereGeometry(0.86, 12, 12), auraMat, 0, 0, 0);
    const ring1 = addMesh(root, GEO.orbRing, MATS.empRedGlow, 0, 0, 0, 0.85, 0.45, 0);
    ring1.scale.setScalar(0.96);
    const ring2 = addMesh(root, GEO.orbRing, MATS.fireOrange, 0, 0, 0, -0.75, 0, 0.85);
    ring2.scale.setScalar(0.88);
    const tail = addMesh(root, new THREE.ConeGeometry(0.42, 2.10, 8), auraMat, 0, 0, -1.05, -Math.PI / 2);
    root.userData = { spinCore: core, ring1, ring2, shadow, tail };
    return root;
  }

  // Volumetric 3D Roaring Flamethrower Fireball Jet (for Foundry Juggernaut & Flame Enemies — zero flat discs!)
  function createEnemyFlameProjectile3D() {
    const root = new THREE.Group();
    const shadow = addMesh(root, GEO.projShadow, PROJ_SHADOW_MAT, 0, -1.4, 0, -Math.PI / 2);
    shadow.scale.set(1.05, 1.05, 1);
    const hotMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const flameMidMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.90, blending: THREE.AdditiveBlending, depthWrite: false });
    const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });
    const smokeMat = new THREE.MeshBasicMaterial({ color: 0x291714, transparent: true, opacity: 0.52, depthWrite: false });

    const plume = new THREE.Group();
    root.add(plume);
    const core = addMesh(plume, new THREE.DodecahedronGeometry(0.52, 0), hotMat, 0, 0, 0.22);
    addMesh(plume, new THREE.DodecahedronGeometry(0.76, 0), flameMidMat, 0, 0.04, 0.05);
    addMesh(plume, new THREE.ConeGeometry(0.68, 2.25, 7), flameMidMat, 0, 0, -0.72, -Math.PI / 2);
    addMesh(plume, new THREE.ConeGeometry(0.88, 2.65, 7), flameOuterMat, 0.08, 0.06, -0.95, -Math.PI / 2 + 0.08, 0.12, 0.4);
    addMesh(plume, new THREE.ConeGeometry(0.52, 1.65, 6), hotMat, -0.06, -0.04, -0.38, -Math.PI / 2 - 0.06);
    const smoke = addMesh(root, new THREE.DodecahedronGeometry(0.56, 0), smokeMat, 0, 0.14, -1.85);
    root.userData = { spinCore: core, plume, smoke, shadow, isFlameJet: true };
    return root;
  }

  // 8.5 Allied Tactical Combat Drones (Recon Gunship / Heavy Missile-Repair Drone)
  function createAllyDrone(variant = 'recon') {
    if (window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.createAllyDrone) return window.SGR_BLENDER_AAA.createAllyDrone(variant === 'heavy');
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.15, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 1.55, 0);
    root.add(body);

    const rotors = [];
    const rotorBladeGeo = new THREE.BoxGeometry(0.74, 0.04, 0.11);

    if (variant === 'heavy') {
      // Heavy Missile & Repair Support Drone
      addMesh(body, new THREE.BoxGeometry(1.18, 0.42, 1.48), MATS.oliveCamo, 0, 0, 0);
      addMesh(body, new THREE.BoxGeometry(0.92, 0.14, 1.12), MATS.oliveDark, 0, 0.26, -0.08);
      addMesh(body, new THREE.BoxGeometry(0.32, 0.10, 0.45), MATS.hazard, 0, 0.24, 0.45);
      // Emerald repair sensor + underslung emitter
      addMesh(body, new THREE.BoxGeometry(0.34, 0.24, 0.22), MATS.emeraldGlow, 0, 0.02, 0.78);
      addMesh(body, new THREE.CylinderGeometry(0.11, 0.14, 0.68, 10), MATS.gunmetal, 0, -0.22, 0.85, Math.PI / 2);
      addMesh(body, new THREE.SphereGeometry(0.12, 10, 8), MATS.emeraldGlow, 0, -0.22, 1.20);
      // Dual Side 6-Tube Micro-Missile Pods
      for (const sx of [-0.94, 0.94]) {
        addMesh(body, new THREE.BoxGeometry(0.56, 0.50, 0.84), MATS.oliveDark, sx, 0.04, 0.12);
        for (const mx of [-0.14, 0.14]) {
          for (const my of [-0.12, 0.04, 0.20]) {
            addMesh(body, new THREE.ConeGeometry(0.06, 0.18, 8), MATS.warheadWhite, sx + mx, my, 0.58, Math.PI / 2);
          }
        }
      }
      // Twin Rear Ducted Hover Thrusters
      for (const sx of [-0.92, 0.92]) {
        addMesh(body, new THREE.TorusGeometry(0.46, 0.10, 8, 18), MATS.oliveCamo, sx, 0.05, -0.76, Math.PI / 2);
        const rg = new THREE.Group();
        rg.position.set(sx, 0.05, -0.76);
        addMesh(rg, rotorBladeGeo, MATS.gunmetal, 0, 0, 0);
        addMesh(rg, rotorBladeGeo, MATS.gunmetal, 0, 0, 0, 0, Math.PI / 2);
        body.add(rg);
        rotors.push(rg);
      }
    } else {
      // Allied Recon Gunship Drone
      addMesh(body, new THREE.BoxGeometry(0.76, 0.36, 1.56), MATS.oliveCamo, 0, 0, 0);
      addMesh(body, new THREE.BoxGeometry(0.52, 0.16, 0.95), MATS.khakiArmor, 0, 0.24, -0.10);
      // Cyan optical sensor nose
      addMesh(body, new THREE.BoxGeometry(0.32, 0.22, 0.18), MATS.cyanGlow, 0, -0.02, 0.80);
      // Twin Chin Coaxial Micro-Cannons
      for (const sx of [-0.22, 0.22]) {
        addMesh(body, new THREE.CylinderGeometry(0.05, 0.06, 0.96, 8), MATS.gunmetal, sx, -0.22, 0.88, Math.PI / 2);
      }
      // Twin Side Ducted Hover Fans
      for (const sx of [-0.98, 0.98]) {
        addMesh(body, new THREE.BoxGeometry(0.52, 0.14, 0.26), MATS.oliveDark, sx * 0.56, 0.02, 0.04);
        addMesh(body, new THREE.TorusGeometry(0.48, 0.10, 8, 18), MATS.oliveCamo, sx, 0.02, 0.04, Math.PI / 2);
        const rg = new THREE.Group();
        rg.position.set(sx, 0.02, 0.04);
        addMesh(rg, rotorBladeGeo, MATS.steelLight, 0, 0, 0);
        addMesh(rg, rotorBladeGeo, MATS.steelLight, 0, 0, 0, 0, Math.PI / 2);
        body.add(rg);
        rotors.push(rg);
      }
      // Twin Vertical Tail Fins
      for (const sx of [-0.30, 0.30]) {
        addMesh(body, new THREE.BoxGeometry(0.07, 0.44, 0.36), MATS.oliveDark, sx, 0.26, -0.78, -0.22);
      }
    }

    root.userData = { body, rotors, bob: true, baseY: 1.55 };
    return root;
  }

  // 8.6 Kamikaze Interceptor Jet Drone
  function createKamikazeDrone() {
    const root = new THREE.Group();
    addMesh(root, new THREE.BoxGeometry(0.46, 0.28, 1.75), MATS.gunmetal, 0, 0, 0);
    addMesh(root, new THREE.ConeGeometry(0.24, 0.68, 10), MATS.flameGlow, 0, 0, 1.18, Math.PI / 2);
    // Swept Delta Wings
    const wShape = new THREE.Shape();
    wShape.moveTo(0, 0.35); wShape.lineTo(1.38, -0.58); wShape.lineTo(1.22, -0.82); wShape.lineTo(0, -0.52);
    wShape.lineTo(-1.22, -0.82); wShape.lineTo(-1.38, -0.58); wShape.closePath();
    const wGeo = new THREE.ExtrudeGeometry(wShape, { depth: 0.07, bevelEnabled: false });
    wGeo.rotateX(Math.PI / 2);
    addMesh(root, wGeo, MATS.steelLight, 0, 0.02, -0.05);
    // Twin Vertical Tail Stabilizers + Twin Jet Afterburners
    const flames = [];
    for (const sx of [-0.26, 0.26]) {
      addMesh(root, new THREE.BoxGeometry(0.06, 0.42, 0.44), MATS.empCrimson, sx, 0.26, -0.68, -0.25, 0, sx > 0 ? -0.22 : 0.22);
      const fl = addMesh(root, GEO.shellFlame, MATS.flameGlow, sx * 0.72, 0, -1.25, -Math.PI / 2);
      fl.scale.set(0.65, 0.95, 0.65);
      flames.push(fl);
    }
    root.userData = { flames };
    return root;
  }

  // 8.7 Tactical Anti-Tank Proximity Mine
  function createTacticalMine() {
    if (window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.createTacticalMine) return window.SGR_BLENDER_AAA.createTacticalMine(false);
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.15, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false }), 0, 0.02, 0, -Math.PI / 2);
    addMesh(root, new THREE.CylinderGeometry(0.76, 0.94, 0.36, 8), MATS.oliveCamo, 0, 0.22, 0, 0, Math.PI / 8);
    addMesh(root, new THREE.CylinderGeometry(0.56, 0.68, 0.14, 8), MATS.gunmetal, 0, 0.44, 0, 0, Math.PI / 8);
    const ledCore = addMesh(root, new THREE.OctahedronGeometry(0.24, 0), MATS.cyanGlow, 0, 0.56, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      addMesh(root, new THREE.BoxGeometry(0.28, 0.22, 0.48), MATS.oliveDark, Math.cos(a) * 0.92, 0.14, Math.sin(a) * 0.92, 0, -a + Math.PI / 2);
      addMesh(root, new THREE.SphereGeometry(0.08, 8, 6), MATS.empRedGlow, Math.cos(a) * 0.72, 0.34, Math.sin(a) * 0.72);
    }
    root.userData = { spinCore: ledCore };
    return root;
  }

  // 8.8 Faceted Energy XP Core Crystal
  function createXpCore(big = false) {
    const root = new THREE.Group();
    const body = new THREE.Group();
    body.position.set(0, 0.85, 0);
    root.add(body);
    const core = addMesh(body, GEO.xpOct, big ? MATS.goldCore : MATS.cyanGlow, 0, 0, 0);
    const ring1 = addMesh(body, GEO.xpRing, big ? MATS.tracerGold : MATS.whiteHot, 0, 0, 0, Math.PI / 2 + 0.35);
    root.userData = { body, spinCore: core, ring1, bob: true, baseY: 0.85 };
    return root;
  }

  // 8.9 Multi-Layered Volumetric 3D Explosion VFX
  function createExplosion3D(style = 'fire') {
    const root = new THREE.Group();
    const isPlasma = style === 'plasma';
    const isCrimson = style === 'crimson';
    const isViolet = style === 'violet';
    const isAcid = style === 'acid';

    const coreCol = isPlasma ? 0xe0f2fe : (isAcid ? 0xdcfce7 : 0xfffbeb);
    const fireCol = isPlasma ? 0x38bdf8 : (isCrimson ? 0xf43f5e : (isViolet ? 0xc084fc : (isAcid ? 0x4ade80 : 0xfb923c)));
    const fireEm = isPlasma ? 0x0284c7 : (isCrimson ? 0xbe123c : (isViolet ? 0x9333ea : (isAcid ? 0x16a34a : 0xea580c)));
    const shockCol = isPlasma ? 0x67e8f9 : (isCrimson ? 0xfb7185 : (isViolet ? 0xe879f9 : (isAcid ? 0x86efac : 0xfde047)));

    const coreMat = new THREE.MeshBasicMaterial({ color: coreCol, transparent: true, opacity: 1.0, depthWrite: false });
    const fireMat = new THREE.MeshStandardMaterial({ color: fireCol, emissive: fireEm, emissiveIntensity: 2.3, flatShading: true, transparent: true, opacity: 0.95, depthWrite: false });
    const smokeMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.95, flatShading: true, transparent: true, opacity: 0.72, depthWrite: false });
    const shockMat = new THREE.MeshBasicMaterial({ color: shockCol, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });

    const core = addMesh(root, GEO.expCore, coreMat, 0, 0.55, 0);
    const puffs = [];
    const puffDirs = [
      [0, 0.85, 0, 1.15], [0.58, 0.55, 0.35, 0.88], [-0.55, 0.62, 0.42, 0.85],
      [0.32, 0.48, -0.62, 0.90], [-0.46, 0.45, -0.50, 0.82], [0.68, 0.32, -0.22, 0.74], [-0.66, 0.35, -0.15, 0.72]
    ];
    puffDirs.forEach(([dx, dy, dz, sc]) => {
      const m = addMesh(root, GEO.expPuff, fireMat, dx * 0.3, dy * 0.3, dz * 0.3, dx, dy, dz);
      puffs.push({ mesh: m, dx, dy, dz, sc });
    });

    const smokes = [];
    const smokeDirs = [[0.78, 0.68, 0.55], [-0.72, 0.75, 0.45], [0.45, 0.82, -0.72], [-0.55, 0.65, -0.68], [0, 1.12, 0]];
    smokeDirs.forEach(([dx, dy, dz]) => {
      const m = addMesh(root, GEO.expSmoke, smokeMat, dx * 0.35, dy * 0.35, dz * 0.35, dx, dz, dy);
      smokes.push({ mesh: m, dx, dy, dz });
    });

    const shock = addMesh(root, GEO.expShock, shockMat, 0, 0.14, 0, Math.PI / 2);
    const sparks = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const sp = addMesh(root, GEO.expSpark, shockMat, Math.cos(a) * 0.4, 0.45, Math.sin(a) * 0.4, 0.25, -a + Math.PI / 2, 0);
      sparks.push({ mesh: sp, a });
    }

    root.userData = { isExplosion: true, core, puffs, smokes, shock, sparks, coreMat, fireMat, smokeMat, shockMat };
    return root;
  }

  function animateExplosion3D(exp, prog, alphaMult = 1.0) {
    const ud = exp.userData;
    if (!ud || !ud.isExplosion) return;
    const p = Math.max(0, Math.min(1, prog));
    const easeOut = 1 - Math.pow(1 - p, 3);

    // Incandescent core flash
    const coreSc = Math.max(0.01, (1 - p * 1.35) * 1.45);
    ud.core.scale.setScalar(coreSc);
    ud.coreMat.opacity = Math.max(0, (1 - p * 1.5) * 0.78 * alphaMult);

    // Billowing fireball puffs
    for (let i = 0; i < ud.puffs.length; i++) {
      const pf = ud.puffs[i];
      const dist = 0.25 + easeOut * 1.05;
      pf.mesh.position.set(pf.dx * dist, pf.dy * (0.35 + easeOut * 1.15), pf.dz * dist);
      const sc = pf.sc * (0.45 + easeOut * 1.05) * (1 - p * 0.35);
      pf.mesh.scale.setScalar(Math.max(0.01, sc));
      pf.mesh.rotation.y += 0.04;
    }
    ud.fireMat.opacity = Math.max(0, (1 - Math.pow(p, 1.6)) * 0.78 * alphaMult);

    // Expanding dark smoke plumes
    for (let i = 0; i < ud.smokes.length; i++) {
      const sm = ud.smokes[i];
      const dist = 0.45 + easeOut * 1.35;
      sm.mesh.position.set(sm.dx * dist, sm.dy * (0.4 + easeOut * 1.45), sm.dz * dist);
      sm.mesh.scale.setScalar(0.4 + easeOut * 1.25);
    }
    ud.smokeMat.opacity = Math.max(0, 0.48 * Math.sin(p * Math.PI) * alphaMult);

    // Horizontal shockwave ring & radial shrapnel
    const ringSc = 0.35 + easeOut * 1.55;
    ud.shock.scale.set(ringSc, ringSc, 1);
    ud.shockMat.opacity = Math.max(0, 0.75 * (1 - p) * alphaMult);
    for (let i = 0; i < ud.sparks.length; i++) {
      const sp = ud.sparks[i];
      const d = 0.4 + easeOut * 1.95;
      sp.mesh.position.set(Math.cos(sp.a) * d, 0.35 + (1 - p) * 0.5, Math.sin(sp.a) * d);
    }
  }

  // 8.10 3D Vertical Orbital Laser Strike Pillar (Upgraded Helical Annihilation Spire on EVO)
  function createOrbitalBeam3D(colHex = 0xfacc15, evo = false) {
    const root = new THREE.Group();
    const isEvo = evo || colHex === 0xe879f9;
    const outerMat = new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.68, depthWrite: false, blending: THREE.AdditiveBlending });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.96, depthWrite: false });
    addMesh(root, GEO.beamCore, coreMat, 0, 9, 0).scale.set(isEvo ? 1.55 : 1, 1, isEvo ? 1.55 : 1);
    addMesh(root, GEO.beamOuter, outerMat, 0, 9, 0).scale.set(isEvo ? 1.65 : 1, 1, isEvo ? 1.65 : 1);
    const ring = addMesh(root, GEO.beamRing, outerMat, 0, 0.12, 0, Math.PI / 2);
    if (isEvo) {
      for (const hy of [2.4, 5.6, 9.2]) {
        addMesh(root, new THREE.TorusGeometry(1.35, 0.09, 8, 24), coreMat, 0, hy, 0, Math.PI / 2 + 0.22);
      }
      for (let k = 0; k < 4; k++) {
        const ka = (k / 4) * Math.PI * 2;
        addMesh(root, new THREE.ConeGeometry(0.28, 2.2, 4), outerMat, Math.cos(ka) * 1.45, 1.1, Math.sin(ka) * 1.45, 0, -ka, 0.22);
      }
    }
    root.userData = { isBeam: true, outerMat, coreMat, ring };
    return root;
  }

  // 8.11 3D Serrated Orbital Saw Blade Satellite (Double-Layer Armored Guardian Saw when EVO)
  function createOrbitalSaw3D(evo = false) {
    const root = new THREE.Group();
    const shadow = addMesh(root, GEO.projShadow, PROJ_SHADOW_MAT, 0, -1.25, 0, -Math.PI / 2);
    shadow.scale.set(evo ? 2.0 : 1.6, evo ? 2.0 : 1.6, 1);
    const rotor = new THREE.Group();
    root.add(rotor);
    addMesh(rotor, GEO.sawDisc, evo ? MATS.empCrimson : MATS.steelLight, 0, 0, 0);
    addMesh(rotor, GEO.sawHub, MATS.gunmetal, 0, 0.05, 0);
    addMesh(rotor, GEO.sawRim, evo ? MATS.goldCore : MATS.cyanGlow, 0, 0.02, 0, Math.PI / 2);
    const toothCount = evo ? 12 : 8;
    for (let i = 0; i < toothCount; i++) {
      const a = (i / toothCount) * Math.PI * 2;
      const t = addMesh(rotor, GEO.sawTooth, evo ? MATS.tracerGold : MATS.steelLight, Math.cos(a) * (evo ? 1.18 : 1.05), 0.01, Math.sin(a) * (evo ? 1.18 : 1.05), Math.PI / 2, 0, -a - 0.35);
      if (evo) t.scale.set(1.25, 1.35, 1.25);
    }
    if (evo) {
      // Awakened Guardian Saw: Upper counter-beveled rotor disc + glowing outer plasma ring + core dome
      addMesh(rotor, new THREE.CylinderGeometry(0.72, 0.86, 0.16, 16), MATS.gunmetal, 0, 0.16, 0);
      addMesh(rotor, new THREE.TorusGeometry(1.32, 0.06, 8, 28), MATS.fireOrange, 0, 0.04, 0, Math.PI / 2);
      addMesh(rotor, new THREE.SphereGeometry(0.28, 10, 10), MATS.goldCore, 0, 0.24, 0);
    }
    root.userData = { rotors: [rotor], shadow };
    return root;
  }

  // 8.12 3D Volumetric Napalm / Blue-Hellfire Zone (High-Visibility DoubleSide + 3D Flame Pillars)
  // Parabolic 3D Lobbed Napalm Canister / Fuel Drum Projectile
  function createNapalmCanister3D(evo = false) {
    const root = new THREE.Group();
    const drumGroup = new THREE.Group();
    root.add(drumGroup);
    const bodyMat = evo ? MATS.navyCamo : MATS.empCrimson;
    const bandMat = evo ? MATS.cyanGlow : MATS.hazard;
    const flameMat = evo ? MATS.cyanGlow : MATS.fireOrange;
    const coreMat = evo ? MATS.whiteHot : MATS.fireYellow;

    addMesh(drumGroup, new THREE.CylinderGeometry(0.36, 0.36, 0.92, 12), bodyMat, 0, 0, 0, Math.PI / 2);
    addMesh(drumGroup, new THREE.CylinderGeometry(0.38, 0.38, 0.16, 12), bandMat, 0, 0, 0.22, Math.PI / 2);
    addMesh(drumGroup, new THREE.CylinderGeometry(0.38, 0.38, 0.16, 12), bandMat, 0, 0, -0.22, Math.PI / 2);
    addMesh(drumGroup, new THREE.CylinderGeometry(0.12, 0.16, 0.26, 8), MATS.gunmetal, 0, 0.22, 0.48, Math.PI / 4);
    const fuseFlame = addMesh(drumGroup, new THREE.ConeGeometry(0.28, 1.15, 7), flameMat, 0, 0.38, 0.85, Math.PI / 3);
    addMesh(drumGroup, new THREE.SphereGeometry(0.24, 8, 8), coreMat, 0, 0.28, 0.62);
    const trail = addMesh(root, new THREE.ConeGeometry(0.42, 1.85, 8), flameMat, 0, 0, -0.95, -Math.PI / 2);
    root.userData = { drumGroup, fuseFlame, trail };
    return root;
  }

  function createMolotovZone3D(evo = false) {
    // Pure Organic Napalm Fire Pool — ZERO bottles/drums, ZERO rim rocks, ZERO radial/web lines!
    const root = new THREE.Group();
    const scorchMat = new THREE.MeshBasicMaterial({
      color: evo ? 0x07192e : 0x260f06, transparent: true, opacity: 0.24,
      side: THREE.DoubleSide, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    });
    const baseMat = new THREE.MeshBasicMaterial({
      color: evo ? 0x0284c7 : 0xea580c, transparent: true, opacity: 0.30,
      side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: evo ? 0x38bdf8 : 0xfb923c, transparent: true, opacity: 0.34,
      side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
    });
    const fissureMat = new THREE.MeshBasicMaterial({
      color: evo ? 0xbae6fd : 0xfef08a, transparent: true, opacity: 0.38,
      side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
    });
    const flameMat = new THREE.MeshBasicMaterial({
      color: evo ? 0x38bdf8 : 0xf97316, transparent: true, opacity: 0.52,
      depthWrite: false, blending: THREE.AdditiveBlending
    });
    const tipMat = new THREE.MeshBasicMaterial({
      color: evo ? 0xe0f2fe : 0xfef08a, transparent: true, opacity: 0.56,
      depthWrite: false, blending: THREE.AdditiveBlending
    });

    // Smooth organic layered liquid-fire terrain patches (no outline wires, no spokes, no stones)
    const pSeed = Math.random() * 6.28;
    const scorchPatch = new THREE.Mesh(createOrganicPatchGeo(1.08, pSeed, 0.20, 3, 28), scorchMat);
    scorchPatch.userData.yLift = 0.025;
    const basePatch = new THREE.Mesh(createOrganicPatchGeo(0.94, pSeed + 0.4, 0.19, 3, 28), baseMat);
    basePatch.userData.yLift = 0.045;
    const midGlowPatch = new THREE.Mesh(createOrganicPatchGeo(0.74, pSeed + 0.9, 0.21, 2, 24), ringMat);
    midGlowPatch.userData.yLift = 0.062;
    const corePatch = new THREE.Mesh(createOrganicPatchGeo(0.46, pSeed + 1.5, 0.22, 2, 20), fissureMat);
    corePatch.userData.yLift = 0.078;
    root.add(scorchPatch, basePatch, midGlowPatch, corePatch);

    // Multi-height 3D flickering flame plumes & rising ember wisps
    const tongues = [];
    const offsets = evo
      ? [[0, 0], [0.38, 0.22], [-0.36, 0.26], [0.30, -0.38], [-0.34, -0.30], [0.64, -0.06], [-0.62, 0.08], [0.06, 0.64], [-0.08, -0.62], [0.46, 0.44], [-0.44, -0.44], [0.18, -0.14]]
      : [[0, 0], [0.40, 0.24], [-0.38, 0.28], [0.30, -0.38], [-0.36, -0.30], [0.62, -0.05], [-0.60, 0.06], [0.06, 0.60], [-0.06, -0.58]];
    offsets.forEach(([ox, oz], idx) => {
      const h = (evo ? 0.92 : 0.68) + (idx % 3) * 0.24;
      const w = (evo ? 0.35 : 0.29) * (idx === 0 ? 1.25 : 1.0);
      const m = addMesh(root, GEO.flameCone, idx % 2 === 0 ? flameMat : tipMat, ox, h * 0.44 + 0.06, oz);
      m.scale.set(w, h, w);
      tongues.push({ mesh: m, phase: idx * 1.15, baseScaleY: h });
    });

    const sparks = [];
    for (let s = 0; s < (evo ? 8 : 5); s++) {
      const sa = (s / (evo ? 8 : 5)) * Math.PI * 2;
      const sm = addMesh(root, new THREE.SphereGeometry(0.045, 6, 6), tipMat, Math.cos(sa) * 0.42, 0.22, Math.sin(sa) * 0.42);
      sparks.push({ mesh: sm, phase: s * 0.19, rad: 0.26 + (s % 3) * 0.18, ang: sa });
    }

    root.userData = {
      tongues,
      blisters: [],
      sparks,
      vortex: null,
      scorchMat,
      baseMat,
      ringMat,
      fissureMat,
      flameMat,
      tipMat,
      conformalMeshes: [scorchPatch, basePatch, midGlowPatch, corePatch]
    };
    return root;
  }

  // 8.13 3D Geodesic Forcefield Dome (Double-Shell Gravity Rings when EVO)
  function createForcefield3D(evo = false) {
    const root = new THREE.Group();
    const col = evo ? 0xc084fc : 0x4ade80;
    const domeMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: evo ? 0.18 : 0.14, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const wireMat = new THREE.MeshBasicMaterial({ color: evo ? 0xe879f9 : 0x86efac, wireframe: true, transparent: true, opacity: evo ? 0.34 : 0.24, depthWrite: false, blending: THREE.AdditiveBlending });
    const ringMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const dome = addMesh(root, GEO.ffDome, domeMat, 0, 0.02, 0);
    const wire = addMesh(root, GEO.ffDome, wireMat, 0, 0.03, 0);
    const ring = addMesh(root, GEO.ffRing, ringMat, 0, 0.05, 0, Math.PI / 2);
    if (evo) {
      // Awakened Pressure Forcefield: Tilted dual gravity rings + 4 perimeter emitter pylons
      addMesh(root, new THREE.TorusGeometry(1.06, 0.035, 8, 32), ringMat, 0, 0.35, 0, Math.PI / 2 + 0.26, 0, 0.18);
      addMesh(root, new THREE.TorusGeometry(0.82, 0.03, 8, 28), ringMat, 0, 0.58, 0, Math.PI / 2 - 0.24, 0, -0.22);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        addMesh(root, new THREE.OctahedronGeometry(0.09, 0), MATS.violetGlow, Math.cos(a) * 1.02, 0.22, Math.sin(a) * 1.02);
      }
    }
    root.userData = { dome, wire, ring, domeMat, wireMat, ringMat };
    return root;
  }

  // 8.14 3D Jagged Sky-to-Ground Tesla Lightning Bolt (Forked Branches + Impact Spikes when EVO)
  function createLightningBolt3D(evo = false) {
    const root = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: evo ? 0xe879f9 : 0x7dd3fc, transparent: true, opacity: 0.96, depthWrite: false, blending: THREE.AdditiveBlending });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.98, depthWrite: false });
    const pts = [
      [0, 0, 0],
      [(Math.random() - 0.5) * 1.4, 3.2, (Math.random() - 0.5) * 1.4],
      [(Math.random() - 0.5) * 2.2, 7.0, (Math.random() - 0.5) * 2.2],
      [(Math.random() - 0.5) * 1.8, 11.4, (Math.random() - 0.5) * 1.8],
      [(Math.random() - 0.5) * 2.4, 16.0, (Math.random() - 0.5) * 2.4]
    ];
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = new THREE.Vector3(pts[i][0], pts[i][1], pts[i][2]);
      const b = new THREE.Vector3(pts[i + 1][0], pts[i + 1][1], pts[i + 1][2]);
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length() || 1;
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      const seg = new THREE.Mesh(GEO.boltSeg, i % 2 === 0 ? mat : coreMat);
      seg.position.copy(mid);
      seg.scale.set(evo ? 1.45 : 1.0, len, evo ? 1.45 : 1.0);
      seg.quaternion.setFromUnitVectors(up, dir.normalize());
      root.add(seg);
    }
    const ring = addMesh(root, GEO.boltRing, mat, 0, 0.12, 0, Math.PI / 2);
    if (evo) {
      // Awakened Supercell Thunderstorm: Forked secondary arcs + electrified impact spikes
      for (let f = 0; f < 3; f++) {
        const fa = (f / 3) * Math.PI * 2;
        const branch = new THREE.Mesh(GEO.boltSeg, mat);
        branch.position.set(Math.cos(fa) * 1.1, 4.2 + f * 1.5, Math.sin(fa) * 1.1);
        branch.scale.set(0.85, 5.2, 0.85);
        branch.rotation.set(0.55 * Math.sin(fa), 0, -0.55 * Math.cos(fa));
        root.add(branch);
      }
      addMesh(root, new THREE.TorusGeometry(2.1, 0.14, 8, 24), coreMat, 0, 0.18, 0, Math.PI / 2);
    }
    root.userData = { mat, coreMat, ring };
    return root;
  }

  function animateModel(obj, dt, time, hullAng, turAng, opts = {}) {
    const ud = obj.userData || {};
    if (hullAng !== undefined && !ud.bob) {
      obj.rotation.y = Math.PI / 2 - hullAng;
    } else if (hullAng !== undefined && ud.rotors) {
      obj.rotation.y = Math.PI / 2 - hullAng;
    }
    if (ud.turret && turAng !== undefined) {
      const baseY = ud.bob ? 0 : obj.rotation.y;
      ud.turret.rotation.y = (Math.PI / 2 - turAng) - baseY;
    }
    if (ud.bladePivot && opts.meleeScale) {
      const s = Math.max(1, Math.min(2.6, opts.meleeScale));
      ud.bladePivot.scale.set(1, 1, s);
    }
    if (ud.auraGroup) {
      ud.auraGroup.rotation.y = time * 0.85;
      const pulse = 0.96 + Math.sin(time * 4.2) * 0.06;
      ud.auraGroup.scale.set(pulse, 1, pulse);
      const motes = ud.auraGroup.userData?.motes;
      if (motes) {
        for (const mt of motes) {
          mt.mesh.position.y = mt.baseY + Math.sin(time * 3.2 + mt.baseA * 2) * 0.25;
        }
      }
    }
    if (ud.spinBody && ud.spinRoll) {
      ud.spinBody.rotation.z += dt * ud.spinRoll;
    }
    if (ud.smokePuffs) {
      ud.smokePuffs.forEach((sm, idx) => {
        const p = 0.78 + Math.sin(time * 22 + idx * 2.1) * 0.28;
        sm.scale.setScalar((idx === 0 ? 0.95 : 1.3) * p);
        sm.rotation.y += dt * 4;
      });
    }
    if (ud.flames) {
      const pulse = (opts.dashActive ? 1.85 : 1.0) * (0.88 + Math.sin(time * 28) * 0.22);
      ud.flames.forEach(fl => { fl.scale.set(1, pulse, 1); });
    }
    if (ud.rotors) ud.rotors.forEach(r => { r.rotation.y += dt * 8.5; });
    if (ud.spinners) ud.spinners.forEach(sp => { sp.rotation.z += dt * 6.0; });
    if (ud.spinCore) {
      ud.spinCore.rotation.y += dt * 0.55;
      ud.spinCore.rotation.x = Math.sin(time * 1.1 + (opts.seed || 0)) * 0.12;
    }
    if (ud.ring1) {
      if (ud.ring1.isGroup) ud.ring1.rotation.y += dt * 0.52;
      else ud.ring1.rotation.z += dt * 0.55;
    }
    if (ud.ring2) {
      if (ud.ring2.isGroup) ud.ring2.rotation.y -= dt * 0.42;
      else ud.ring2.rotation.z -= dt * 0.45;
    }
    if (ud.pylonOrbit) ud.pylonOrbit.rotation.y -= dt * 0.38;
    if (ud.body && ud.bob) {
      ud.body.position.y = (ud.baseY || (ud.baseY = ud.body.position.y)) + Math.sin(time * 2.8 + (opts.seed || 0)) * 0.24;
    }
  }

  // ===========================================================================
  // 9. Open-Field Synchronized WebGL 3D Overlay Renderer (Full 3D World!)
  // ===========================================================================
  class GameRenderer {
    constructor(canvas, width, height) {
      this.W = width;
      this.H = height;
      this.isMobile = Boolean(IS_MOBILE_HQ || window.__SGR_IS_MOBILE || window.__SGR_NATIVE_IOS);
      this._frameTick = 0;
      this._chunkHasWater = true;
      // Orbitable & Tiltable Tactical 3/4 Perspective Camera (Zoomed closer on mobile so tank is crisp & large!)
      this.yaw = 0;
      this.pitch = this.isMobile ? 0.69 : 0.73;
      this.zoom = 1.0;
      this.fov = 35;
      this.distFactor = this.isMobile ? 0.32 : 0.43;
      this.camLookZOffset = this.isMobile ? -24 : -36;
      this._camLeadX = 0;
      this._camLeadZ = 0;
      this._curCX = 0;
      this._curCY = 0;
      this._projVec = new THREE.Vector3();
      this._projOut = { x: 0, y: 0, visible: true };

      const glOpts = {
        canvas,
        alpha: false,
        antialias: !this.isMobile,
        depth: true,
        stencil: true
      };
      if (!this.isMobile) glOpts.powerPreference = 'high-performance';
      this.renderer = new THREE.WebGLRenderer(glOpts);
      this.isContextLost = () => {
        try {
          const gl = this.renderer && this.renderer.getContext && this.renderer.getContext();
          return !gl || (typeof gl.isContextLost === 'function' && gl.isContextLost());
        } catch (_) {
          return true;
        }
      };
      if (this.isContextLost()) throw new Error('WebGL context lost during initialization');
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.0 : 1.5));
      this.renderer.setSize(Math.max(1, width), Math.max(1, height), false);
      this.renderer.toneMapping = this.isMobile ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.24;
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.shadowMap.enabled = !this.isMobile;
      if (!this.isMobile) this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x16202c);
      this.scene.fog = this.isMobile
        ? new THREE.Fog(0x16202c, 1300, 2500)
        : new THREE.FogExp2(0x16202c, 0.00023);
      if (!this.isMobile && window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.ensureStudioEnvironment) {
        window.SGR_BLENDER_AAA.ensureStudioEnvironment(this.renderer, this.scene);
      }
      // Zero-Stutter Spatial Terrain Vertex Cache (16384 slots) & Universal Scene-Graph Object Pool
      this._tCacheSize = 16384;
      this._tCacheKeyX = new Int32Array(16384).fill(0x7fffffff);
      this._tCacheKeyZ = new Int32Array(16384).fill(0x7fffffff);
      this._tCacheData = new Float32Array(16384 * 7); // h, r, g, b, nx, ny, nz
      this._tCacheEpoch = '';
      this._objPools = new Map();
      this._seenSets = new Map();
      this._activeFxBuf = [];

      const halfFovRad = (this.fov * 0.5) * (Math.PI / 180);
      this.camDist = (height * this.distFactor) / Math.tan(halfFovRad);
      const sinP = Math.sin(this.pitch), cosP = Math.cos(this.pitch);
      this.camera = new THREE.PerspectiveCamera(this.fov, width / Math.max(1, height), 14, 3400);
      this.camera.position.set(0, this.camDist * sinP, this.camLookZOffset + this.camDist * cosP);
      this.camera.lookAt(0, 0, this.camLookZOffset);

      // Grazing sunlight (Real-time PCF shadows on desktop, zero-overhead analytic contact shadows on mobile)
      this.hemi = new THREE.HemisphereLight(0xdbeafe, 0x2d3228, this.isMobile ? 1.24 : 0.94);
      this.scene.add(this.hemi);

      this.keyLight = new THREE.DirectionalLight(0xfff1d6, this.isMobile ? 1.55 : 1.92);
      this.keyLight.position.set(440, 560, 320);
      this.keyLight.castShadow = !this.isMobile;
      if (!this.isMobile) {
        this.keyLight.shadow.mapSize.width = 2048;
        this.keyLight.shadow.mapSize.height = 2048;
        this.keyLight.shadow.camera.near = 60;
        this.keyLight.shadow.camera.far = 2100;
        this.keyLight.shadow.camera.left = -860;
        this.keyLight.shadow.camera.right = 860;
        this.keyLight.shadow.camera.top = 920;
        this.keyLight.shadow.camera.bottom = -720;
        this.keyLight.shadow.bias = -0.0005;
        this.keyLight.shadow.normalBias = 0.04;
      }
      this.scene.add(this.keyLight);

      this.rimLight = new THREE.DirectionalLight(0x38bdf8, this.isMobile ? 0.65 : 0.82);
      this.rimLight.position.set(-360, 240, -280);
      this.scene.add(this.rimLight);

      this.playerGlow = new THREE.PointLight(0x22d3ee, 1.35, 230);
      if (!this.isMobile) this.scene.add(this.playerGlow);

      // Isotropic 360-deg Rolling 3D Terrain (Mobile uses 32x32 Lambert grid & 84px snapStep for ultra-fast streaming!)
      this.terrainW = this.isMobile ? 2352 : 2496;
      this.terrainH = this.isMobile ? 2352 : 2496;
      this.terrainForwardShiftZ = -240;
      this.segX = this.isMobile ? 32 : 68;
      this.segZ = this.isMobile ? 32 : 68;
      this.snapStep = this.isMobile ? 84 : 38;
      this._lastSnapX = 1e9;
      this._lastSnapZ = 1e9;
      this._lastTerrainKey = '';

      this.groundTex = getTacticalGroundTexture();
      this.groundTex.repeat.set(24, 24);
      const tGeo = new THREE.PlaneGeometry(this.terrainW, this.terrainH, this.segX, this.segZ);
      tGeo.rotateX(-Math.PI / 2);
      const vCount = tGeo.attributes.position.count;
      tGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(vCount * 3), 3));
      this.terrainMat = this.isMobile
        ? new THREE.MeshLambertMaterial({ map: this.groundTex, vertexColors: true })
        : new THREE.MeshStandardMaterial({ map: this.groundTex, vertexColors: true, roughness: 0.88, metalness: 0.06 });
      this.terrainMesh = new THREE.Mesh(tGeo, this.terrainMat);
      this.terrainMesh.receiveShadow = !this.isMobile;
      this.scene.add(this.terrainMesh);

      this.waterBump = createWaterBumpTexture();
      this.waterCurrent = createWaterCurrentTexture();
      this.waterSparkle = createWaterSparkleTexture();
      const wGeo = new THREE.PlaneGeometry(this.terrainW + 240, this.terrainH + 240, 1, 1);
      wGeo.rotateX(-Math.PI / 2);
      this.waterBaseMat = this.isMobile
        ? new THREE.MeshLambertMaterial({
            map: this.waterCurrent,
            color: 0x0d6b9c,
            emissive: 0x062942,
            emissiveIntensity: 0.35,
            transparent: true,
            opacity: 0.84
          })
        : new THREE.MeshStandardMaterial({
            color: 0x0b5d8a,
            emissive: 0x062942,
            emissiveIntensity: 0.38,
            roughness: 0.14,
            metalness: 0.46,
            bumpMap: this.waterBump,
            bumpScale: 2.2,
            transparent: true,
            opacity: 0.86
          });
      this.waterBaseMesh = new THREE.Mesh(wGeo, this.waterBaseMat);
      this.waterBaseMesh.position.y = -6.5;
      this.scene.add(this.waterBaseMesh);

      this.waterFlowMat = new THREE.MeshBasicMaterial({
        map: this.waterCurrent,
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.waterFlowMesh = new THREE.Mesh(wGeo, this.waterFlowMat);
      this.waterFlowMesh.position.y = -5.8;
      if (!this.isMobile) this.scene.add(this.waterFlowMesh);

      this.waterSparkleMat = new THREE.MeshBasicMaterial({
        map: this.waterSparkle,
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.waterSparkleMesh = new THREE.Mesh(wGeo, this.waterSparkleMat);
      this.waterSparkleMesh.position.y = -5.3;
      if (!this.isMobile) this.scene.add(this.waterSparkleMesh);

      this.bridgeMap = new Map();
      this.poiMap = new Map();
      this.playerMesh = null;
      this.playerKey = '';
      this.entityMap = new Map();
      this.envMap = new Map();
      this.allyMap = new Map();
      this.bulletMap = new Map();
      this.eBulletMap = new Map();
      this.mineMap = new Map();
      this.orbMap = new Map();
      this.chestMap = new Map();
      this.fxMap = new Map();
      this.sawMap = new Map();
      this.molotovMap = new Map();
      this.lobMap = new Map();
      this.hazardMap = new Map();
      this.boltMap = new Map();
      this.treadMap = new Map();
      this.bladeArcMap = new Map();
      this.dragonBreathMap = new Map();
      this.enemyZoneMap = new Map();
      this.forcefieldMesh = null;
      this.forcefieldEvo = null;
      this.envStageKey = '';
      this._nextId = 1;

      this._upVec = new THREE.Vector3(0, 1, 0);
      this._normVec = new THREE.Vector3();
      this._tiltQuat = new THREE.Quaternion();
      this._yawQuat = new THREE.Quaternion();
      this._tmpColor = new THREE.Color();
    }

    _getSeenSet(key) {
      let s = this._seenSets.get(key);
      if (!s) { s = new Set(); this._seenSets.set(key, s); }
      else s.clear();
      return s;
    }

    _inView(lx, lz, pad = 0) {
      const maxR = (this.isMobile ? 940 : 1180) + pad;
      return (lx * lx + lz * lz) <= (maxR * maxR);
    }

    _mountPooled(obj) {
      if (obj.parent !== this.scene) this.scene.add(obj);
    }

    resize(width, height) {
      if (!width || !height) return;
      this.W = width;
      this.H = height;
      const halfFovRad = (this.fov * 0.5) * (Math.PI / 180);
      this.camDist = (height * this.distFactor) / Math.tan(halfFovRad);
      this.renderer.setSize(width, height, false);
      this.camera.aspect = width / Math.max(1, height);
      this.camera.updateProjectionMatrix();
    }

    projectWorld(wx, wy, yLift = 0, seed = 1337) {
      const lx = (wx - this._curCX) - this.W * 0.5;
      const lz = (wy - this._curCY) - this.H * 0.5;
      const ly = getEntityHeight(wx, wy, seed) + yLift;
      this._projVec.set(lx, ly, lz).project(this.camera);
      this._projOut.x = (this._projVec.x * 0.5 + 0.5) * this.W;
      this._projOut.y = (-this._projVec.y * 0.5 + 0.5) * this.H;
      this._projOut.visible = this._projVec.z >= -1.0 && this._projVec.z <= 1.04;
      return this._projOut;
    }

    _acquirePooled(poolKey, factoryFn) {
      const stack = this._objPools && this._objPools.get(poolKey);
      let obj = (stack && stack.length > 0) ? stack.pop() : null;
      if (!obj) {
        obj = factoryFn();
        obj.__poolKey = poolKey;
      } else if (obj.userData) {
        obj.userData._confKey = '';
      }
      obj.visible = true;
      return obj;
    }

    _releasePooled(obj) {
      if (!obj) return;
      obj.visible = false;
      const pk = obj.__poolKey;
      if (!pk || !this._objPools) {
        this.scene.remove(obj);
        return;
      }
      let stack = this._objPools.get(pk);
      if (!stack) { stack = []; this._objPools.set(pk, stack); }
      if (stack.length < 160) {
        stack.push(obj);
      } else {
        this.scene.remove(obj);
      }
    }

    _clearMap(m) {
      for (const obj of m.values()) this._releasePooled(obj);
      m.clear();
    }

    clear() {
      if (this.playerMesh) { this.scene.remove(this.playerMesh); this.playerMesh = null; this.playerKey = ''; }
      if (this.forcefieldMesh) { this.scene.remove(this.forcefieldMesh); this.forcefieldMesh = null; this.forcefieldEvo = null; }
      this._clearMap(this.entityMap);
      this._clearMap(this.envMap);
      this._clearMap(this.allyMap);
      this._clearMap(this.bulletMap);
      this._clearMap(this.eBulletMap);
      this._clearMap(this.mineMap);
      this._clearMap(this.orbMap);
      this._clearMap(this.chestMap);
      this._clearMap(this.fxMap);
      this._clearMap(this.sawMap);
      this._clearMap(this.molotovMap);
      this._clearMap(this.lobMap);
      this._clearMap(this.hazardMap);
      this._clearMap(this.boltMap);
      this._clearMap(this.treadMap);
      this._clearMap(this.bladeArcMap);
      this._clearMap(this.dragonBreathMap);
      this._clearMap(this.enemyZoneMap);
      this._clearMap(this.bridgeMap);
      this._clearMap(this.poiMap);
      this.envStageKey = '';
      this._lastSnapX = 1e9;
      this._lastSnapZ = 1e9;
      this.renderer.render(this.scene, this.camera);
    }

    _alignGroundUnit(obj, wx, wy, seed, yawRad, tiltStrength = 0.72, isEnemy = false) {
      let nx = 0, nz = 0;
      const ud = obj.userData || (obj.userData = {});
      if (isEnemy && ud._hasTilt && Math.abs(wx - ud._tx) < 22 && Math.abs(wy - ud._ty) < 22) {
        nx = ud._tnx;
        nz = ud._tnz;
      } else {
        const n = getTerrainNormal(wx, wy, seed);
        nx = n.x; nz = n.z;
        if (isEnemy) { ud._hasTilt = true; ud._tx = wx; ud._ty = wy; ud._tnx = nx; ud._tnz = nz; }
      }
      this._normVec.set(nx * tiltStrength, 1, nz * tiltStrength).normalize();
      this._tiltQuat.setFromUnitVectors(this._upVec, this._normVec);
      this._yawQuat.setFromAxisAngle(this._upVec, yawRad);
      obj.quaternion.copy(this._tiltQuat).multiply(this._yawQuat);
    }

    _updateRollingTerrain(camX, camY, seed, stageIdx, alienStage, time) {
      const halfW = this.W / 2, halfH = this.H / 2;
      const centerX = camX + halfW;
      const centerZ = camY + halfH;
      const shiftMag = Math.cos(this.pitch) * 280;
      const fShiftX = -Math.sin(this.yaw) * shiftMag;
      const fShiftZ = -Math.cos(this.yaw) * shiftMag;
      const snapX = Math.round((centerX + fShiftX) / this.snapStep) * this.snapStep;
      const snapZ = Math.round((centerZ + fShiftZ) / this.snapStep) * this.snapStep;
      const tKey = `${seed}_${stageIdx}_${alienStage ? 1 : 0}`;

      // Keep terrain mesh grid-snapped & water planes shifted along current 360-deg camera gaze
      this.terrainMesh.position.set(snapX - centerX, 0, snapZ - centerZ);
      const pal = STAGE_BIOME_PALETTES[Math.max(0, Math.min(STAGE_BIOME_PALETTES.length - 1, stageIdx || 0))];
      this.scene.background.setHex(pal.skyBg);
      if (this.scene.fog) this.scene.fog.color.setHex(pal.skyBg);
      this.rimLight.color.setHex(pal.rimHex || (alienStage ? 0xc084fc : 0x38bdf8));

      if (snapX !== this._lastSnapX || snapZ !== this._lastSnapZ || tKey !== this._lastTerrainKey) {
        this._lastSnapX = snapX;
        this._lastSnapZ = snapZ;
        this._lastTerrainKey = tKey;
        if (this._tCacheEpoch !== tKey) {
          this._tCacheEpoch = tKey;
          this._tCacheKeyX.fill(0x7fffffff);
        }

        const geo = this.terrainMesh.geometry;
        const pos = geo.attributes.position;
        const col = geo.attributes.color;
        const nrm = geo.attributes.normal;
        const n = pos.count;
        const kxArr = this._tCacheKeyX;
        const kzArr = this._tCacheKeyZ;
        const dArr = this._tCacheData;
        const mask = this._tCacheSize - 1;
        const eps = 12;
        let minChunkH = 9999;
        for (let i = 0; i < n; i++) {
          const wx = Math.round(snapX + pos.getX(i));
          const wz = Math.round(snapZ + pos.getZ(i));
          const slot = ((Math.imul(wx, 73856093) ^ Math.imul(wz, 19349663)) >>> 0) & mask;
          const base = slot * 7;
          let h, r, gC, bC, nx, ny, nz;
          if (kxArr[slot] === wx && kzArr[slot] === wz) {
            h = dArr[base];
            r = dArr[base + 1]; gC = dArr[base + 2]; bC = dArr[base + 3];
            nx = dArr[base + 4]; ny = dArr[base + 5]; nz = dArr[base + 6];
          } else {
            h = getTerrainHeight(wx, wz, seed);
            const hR = getTerrainHeight(wx + eps, wz, seed);
            const hL = getTerrainHeight(wx - eps, wz, seed);
            const hD = getTerrainHeight(wx, wz + eps, seed);
            const hU = getTerrainHeight(wx, wz - eps, seed);
            const dx = hL - hR, dz = hU - hD, dy = eps * 2;
            const invL = 1 / Math.hypot(dx, dy, dz);
            nx = dx * invL; ny = dy * invL; nz = dz * invL;
            sampleBiomeColor(h, 1 - ny, stageIdx, alienStage, this._tmpColor, wx, wz, seed);
            r = this._tmpColor.r; gC = this._tmpColor.g; bC = this._tmpColor.b;
            kxArr[slot] = wx; kzArr[slot] = wz;
            dArr[base] = h;
            dArr[base + 1] = r; dArr[base + 2] = gC; dArr[base + 3] = bC;
            dArr[base + 4] = nx; dArr[base + 5] = ny; dArr[base + 6] = nz;
          }
          if (h < minChunkH) minChunkH = h;
          pos.setY(i, h);
          col.setXYZ(i, r, gC, bC);
          if (nrm) nrm.setXYZ(i, nx, ny, nz);
        }
        this._chunkHasWater = (minChunkH <= -4.8);
        pos.needsUpdate = true;
        col.needsUpdate = true;
        if (nrm) nrm.needsUpdate = true;
        const tileW = this.terrainW / 24;
        const tileH = this.terrainH / 24;
        const uOff = ((snapX / tileW) % 1 + 1) % 1;
        const vOff = ((-snapZ / tileH) % 1 + 1) % 1;
        this.groundTex.offset.set(uOff, vOff);
      }

      this.waterBaseMesh.visible = this._chunkHasWater;
      if (!this.isMobile) {
        this.waterFlowMesh.visible = this._chunkHasWater;
        this.waterSparkleMesh.visible = this._chunkHasWater;
      }
      if (this._chunkHasWater) {
        const waveBob = Math.sin(time * 2.0) * 0.55;
        this.waterBaseMesh.position.set(fShiftX, -6.5 + waveBob, fShiftZ);
        const uvScaleX = 1 / (this.terrainW + 240);
        const uvScaleZ = 1 / (this.terrainH + 240);
        this.waterBaseMat.color.setHex(pal.waterBase);
        this.waterCurrent.offset.set(centerX * 8 * uvScaleX - time * 0.28, -centerZ * 6 * uvScaleZ + Math.cos(time * 0.85) * 0.02);
        if (!this.isMobile) {
          this.waterFlowMesh.position.set(fShiftX, -5.8 + waveBob, fShiftZ);
          this.waterSparkleMesh.position.set(fShiftX, -5.3 + waveBob * 1.1, fShiftZ);
          this.waterBump.offset.set(centerX * 12 * uvScaleX - time * 0.14, -centerZ * 9 * uvScaleZ + Math.sin(time * 0.65) * 0.025);
          this.waterSparkle.offset.set(centerX * 10 * uvScaleX - time * 0.44, -centerZ * 7.5 * uvScaleZ + Math.sin(time * 1.35) * 0.025);
          this.waterFlowMat.color.setHex(pal.waterFlow);
          this.waterSparkleMat.color.setHex(pal.waterSparkle);
        }
      }

      // Sync infinite 3D bridges over visible river bands (expanded for forward-angled perspective horizon)
      const minBand = Math.floor((centerZ - 1400 - 420) / RIVER_BAND_SPACING);
      const maxBand = Math.ceil((centerZ + 900 - 420) / RIVER_BAND_SPACING);
      const minBx = Math.floor((centerX - 1300) / BRIDGE_SPACING);
      const maxBx = Math.ceil((centerX + 1300) / BRIDGE_SPACING);
      const seenBridges = this._getSeenSet('bridges');
      for (let b = minBand; b <= maxBand; b++) {
        for (let bi = minBx; bi <= maxBx; bi++) {
          const bx = bi * BRIDGE_SPACING;
          const by = getRiverY(bx, seed, b);
          if (!this._inView(bx - centerX, by - centerZ, 260)) continue;
          const bKey = `${b}_${bi}`;
          seenBridges.add(bKey);
          let br = this.bridgeMap.get(bKey);
          if (!br) {
            br = this._acquirePooled('bridge_truss', () => createBridge3D());
            this._mountPooled(br);
            this.bridgeMap.set(bKey, br);
          }
          br.position.set(bx - centerX, 0, by - centerZ);
          br.rotation.y = -Math.atan(getRiverSlope(bx, seed, b));
        }
      }
      for (const [k, obj] of this.bridgeMap.entries()) {
        if (!seenBridges.has(k)) { this._releasePooled(obj); this.bridgeMap.delete(k); }
      }
    }

    syncAndRender(G, dt, time, masterFlags, alienStage, camX = 0, camY = 0) {
      if (!G) { this.clear(); return; }
      this._frameTick = (this._frameTick + 1) & 0x3fffffff;
      const seed = (G.terrain && G.terrain.seed) ? G.terrain.seed : 1337;
      const shakeX = G.shakeX || 0;
      const shakeY = G.shakeY || 0;
      const cX = camX + shakeX;
      const cY = camY + shakeY;
      this._curCX = cX;
      this._curCY = cY;

      this.rimLight.color.setHex(alienStage ? 0xc084fc : 0x38bdf8);
      const halfW = this.W / 2, halfH = this.H / 2;

      // -1. Update infinite rolling 3D terrain, auto-culled river & bridges
      this._updateRollingTerrain(cX, cY, seed, G.stageIdx || 0, !!alienStage, time);

      // 0. Sync 3D Stage Environment Objects (Rocks, Ruins, Bunkers, Silos, Monoliths — cached _th height)
      const stageKey = `${G.stageIdx || 0}_${seed}`;
      if (this.envStageKey !== stageKey) {
        this._clearMap(this.envMap);
        this.envStageKey = stageKey;
      }
      const seenEnv = this._getSeenSet('env');
      if (G.envObjs) {
        for (let i = 0; i < G.envObjs.length; i++) {
          const eo = G.envObjs[i];
          const ex = (eo.x - cX) - halfW, ez = (eo.y - cY) - halfH;
          if (!this._inView(ex, ez, 160)) continue;
          seenEnv.add(eo.id);
          let mesh = this.envMap.get(eo.id);
          if (!mesh) {
            mesh = this._acquirePooled(`env_${eo.type}`, () => createEnvObject(eo.type));
            mesh.scale.setScalar(eo.scale || 12);
            mesh.rotation.y = eo.rot || 0;
            this._mountPooled(mesh);
            this.envMap.set(eo.id, mesh);
          }
          if (eo._th === undefined) eo._th = getEntityHeight(eo.x, eo.y, seed);
          mesh.visible = true;
          mesh.position.set(ex, eo._th, ez);
          if (!this.isMobile && mesh.userData && (mesh.userData.bob || mesh.userData.spinCore)) {
            animateModel(mesh, dt, time, undefined, undefined, { seed: i * 1.7 });
          }
        }
      }
      for (const [id, obj] of this.envMap.entries()) {
        if (!seenEnv.has(id)) { this._releasePooled(obj); this.envMap.delete(id); }
      }

      // 1. Sync Player 3D Tank (Vanguard or Epic Shark Tank + Skin-Matched 3-Tier Awakened Weapon Parts)
      const chassisId = (G.ch && G.ch.id) ? G.ch.id : 'vanguard';
      const mode = (G.ch && G.ch.mode) ? G.ch.mode : 'cannon';
      const trCount = G.transcends ? Object.keys(G.transcends).length : 0;
      const evoCount = (G.evos ? Object.keys(G.evos).length : 0) + trCount;
      const evoTier = evoCount > 0 ? 1 : 0;
      const partsSig = G.atkTraits
        ? Object.keys(G.atkTraits).sort().map(k => {
            const lv = G.atkTraits[k] || 0;
            if (lv <= 0) return '';
            const pTier = (G.evos && G.evos[k]) ? 3 : (lv >= 5 ? 2 : 1);
            return `${k}:${pTier}`;
          }).filter(Boolean).join(',')
        : '';
      const trSig = G.transcends ? Object.keys(G.transcends).filter(k => G.transcends[k]).sort().join(',') : '';
      const wVis = G.equippedWeaponVisual || null;
      const wSig = wVis ? `${wVis.attr}_${wVis.grade}_${wVis.isSPlus ? 1 : 0}` : 'default';
      const pKey = `${chassisId}_${mode}_${masterFlags}_${evoTier}_${wSig}_${partsSig}|${trSig}`;
      if (this.playerKey !== pKey) {
        if (this.playerMesh) this.scene.remove(this.playerMesh);
        this.playerMesh = createChassisById(chassisId, mode, masterFlags, evoTier);
        if (wVis) applyEquippedWeaponBarrel(this.playerMesh, wVis);
        attachWeaponParts(this.playerMesh, G.atkTraits, G.evos, chassisId, G.transcends);
        this.playerMesh.scale.setScalar(11.2);
        this.scene.add(this.playerMesh);
        this.playerKey = pKey;
      }
      const px = (G.x - cX) - halfW, pz = (G.y - cY) - halfH;
      const ph = getEntityHeight(G.x, G.y, seed);
      this.playerMesh.position.set(px, ph, pz);
      this.playerGlow.position.set(px, ph + 32, pz);

      // Update Orbitable & Tiltable 3D Perspective Camera (Synced with Right-Side Camera Touchpad!)
      const camCtrl = window.__SGR_CAMERA_CTRL;
      if (camCtrl) {
        const rotLerp = Math.min(1, (dt || 0.016) * 14.0);
        let dYaw = (camCtrl.yaw || 0) - this.yaw;
        this.yaw += dYaw * rotLerp;
        this.pitch += ((camCtrl.pitch || 0.73) - this.pitch) * rotLerp;
        this.zoom += ((camCtrl.zoom || 1.0) - this.zoom) * rotLerp;
      }
      const targetLeadX = Math.max(-20, Math.min(20, (G.vx || 0) * 0.07));
      const targetLeadZ = Math.max(-20, Math.min(20, (G.vy || 0) * 0.07));
      const camLerp = Math.min(1, (dt || 0.016) * 5.5);
      this._camLeadX += (targetLeadX - this._camLeadX) * camLerp;
      this._camLeadZ += (targetLeadZ - this._camLeadZ) * camLerp;
      const effDist = this.camDist * this.zoom;
      const sinP = Math.sin(this.pitch), cosP = Math.cos(this.pitch);
      const horizDist = effDist * cosP;
      const lookAheadMag = (this.isMobile ? 26 : 38) * cosP;
      const focusX = px + this._camLeadX - Math.sin(this.yaw) * lookAheadMag;
      const focusY = ph * 0.42;
      const focusZ = pz + this._camLeadZ - Math.cos(this.yaw) * lookAheadMag;
      this.camera.position.set(
        focusX + Math.sin(this.yaw) * horizDist,
        focusY + effDist * sinP,
        focusZ + Math.cos(this.yaw) * horizDist
      );
      this.camera.lookAt(focusX, focusY, focusZ);
      this.camera.updateMatrixWorld();
      if (G.hitFlash > 0) {
        this.playerGlow.color.setHex(0xef4444);
        this.playerGlow.intensity = 3.6;
      } else {
        this.playerGlow.color.setHex(masterFlags !== 0 ? 0xfbbf24 : 0x22d3ee);
        this.playerGlow.intensity = 1.35;
      }
      const bladeSwinging = (G.bladeSwingT || 0) > 0;
      const tur = (bladeSwinging || mode === 'blade') ? (G.bladeAng || 0) : (mode === 'command' ? (G.radarAng || 0) : (G.turAng || 0));
      const meleeScale = 1 + ((G.build && G.build.meleeReach) || 0);
      animateModel(this.playerMesh, dt, time, G.ang || 0, tur, { dashActive: G.dashActive > 0, meleeScale });
      this._alignGroundUnit(this.playerMesh, G.x, G.y, seed, Math.PI / 2 - (G.ang || 0), 0.72);
      if (this.playerMesh.userData && this.playerMesh.userData.turret) {
        this.playerMesh.userData.turret.rotation.y = (Math.PI / 2 - tur) - (Math.PI / 2 - (G.ang || 0));
        if (this.playerMesh.userData.turretPartsGroup) {
          const children = this.playerMesh.userData.turretPartsGroup.children;
          for (let ci = 0; ci < children.length; ci++) {
            if (children[ci].userData && children[ci].userData.isBarrelBlade) {
              const bScale = bladeSwinging ? (1.22 * meleeScale) : (0.94 * meleeScale);
              children[ci].scale.set(bScale, bScale, bScale);
            }
          }
        }
      }
      this.playerMesh.visible = !(G.ejectAnim && G.ejectAnim.active);

      // 2. Sync Enemies, Bosses & Pylons
      const seenEnemies = this._getSeenSet('enemies');
      for (let i = 0; i < G.enemies.length; i++) {
        const e = G.enemies[i];
        if (!e._gid) e._gid = this._nextId++;
        seenEnemies.add(e._gid);
        let obj = this.entityMap.get(e._gid);
        if (!obj) {
          const mKey = e.model || 'empire';
          const pKey = `ent_${mKey}_${e.tint || 0}`;
          obj = this._acquirePooled(pKey, () => createEnemyOrBossModel(mKey, e.tint));
          obj.scale.setScalar((e.scale || 7) * 1.12);
          this._mountPooled(obj);
          this.entityMap.set(e._gid, obj);
        }
        const ex = (e.x - cX) - halfW, ez = (e.y - cY) - halfH;
        const onScreen = this._inView(ex, ez, 150);
        obj.visible = onScreen;
        if (onScreen) {
          if (e._th === undefined || Math.abs(e.x - e._thx) > 7 || Math.abs(e.y - e._thy) > 7) {
            e._th = getEntityHeight(e.x, e.y, seed);
            e._thx = e.x; e._thy = e.y;
          }
          obj.position.set(ex, e._th, ez);
          if (!this.isMobile || e.boss || ((i + this._frameTick) % 3 === 0)) {
            animateModel(obj, dt, time, e.ang || 0, e.turAng || 0, { seed: e._gid });
          }
          if (!obj.userData?.bob) {
            this._alignGroundUnit(obj, e.x, e.y, seed, Math.PI / 2 - (e.ang || 0), 0.65, true);
            if (obj.userData && obj.userData.turret) {
              obj.userData.turret.rotation.y = (Math.PI / 2 - (e.turAng || 0)) - (Math.PI / 2 - (e.ang || 0));
            }
          }
        }
      }
      for (const [id, obj] of this.entityMap.entries()) {
        if (!seenEnemies.has(id)) { this._releasePooled(obj); this.entityMap.delete(id); }
      }

      // 3. Sync Allied Tactical 3D Drones
      const droneVar = (G.evos && G.evos.drone) ? 'heavy' : 'recon';
      const seenAllies = this._getSeenSet('allies');
      if (G.allies) {
        for (let i = 0; i < G.allies.length; i++) {
          const al = G.allies[i];
          if (!al._gid) al._gid = this._nextId++;
          const key = `${al._gid}_${droneVar}`;
          seenAllies.add(key);
          let obj = this.allyMap.get(key);
          if (!obj) {
            obj = this._acquirePooled(`ally_${droneVar}`, () => createAllyDrone(droneVar));
            obj.scale.setScalar(droneVar === 'heavy' ? 8.4 : 7.5);
            this._mountPooled(obj);
            this.allyMap.set(key, obj);
          }
          const ah = getEntityHeight(al.x, al.y, seed);
          obj.position.set((al.x - cX) - halfW, ah + 14, (al.y - cY) - halfH);
          animateModel(obj, dt, time, G.turAng || 0, G.turAng || 0, { seed: i * 2.1 });
        }
      }
      for (const [id, obj] of this.allyMap.entries()) {
        if (!seenAllies.has(id)) { this._releasePooled(obj); this.allyMap.delete(id); }
      }

      // 4. Sync Player 3D Projectiles (100% Pooled Across ALL Ordnance Types!)
      const seenBullets = this._getSeenSet('bullets');
      for (let i = 0; i < G.bullets.length; i++) {
        const bl = G.bullets[i];
        if (!bl._gid) bl._gid = this._nextId++;
        const bx = (bl.x - cX) - halfW, bz = (bl.y - cY) - halfH;
        if (!this._inView(bx, bz, 80)) continue;
        seenBullets.add(bl._gid);
        let obj = this.bulletMap.get(bl._gid);
        if (!obj) {
          let sc = 9.4;
          const bst = bl.boosted ? 1 : 0;
          if (bl.kind === 'missile') {
            obj = this._acquirePooled(`bul_missile_${bst}`, () => createHomingMissile3D(!!bl.boosted));
            sc = bl.boosted ? 12.2 : 10.4;
          } else if (bl.kind === 'kamikaze') {
            obj = this._acquirePooled('bul_kamikaze', () => createKamikazeDrone());
            sc = bl.boosted ? 9.5 : 8.2;
          } else if (bl.kind === 'drill') {
            obj = this._acquirePooled(`bul_drill_${bst}`, () => createRailDrill3D(!!bl.boosted));
            sc = bl.boosted ? 11.8 : 9.8;
          } else if (bl.kind === 'boomerang') {
            obj = this._acquirePooled(`bul_boom_${bst}`, () => createGyroBoomerang3D(!!bl.boosted));
            sc = bl.boosted ? 13.0 : 10.6;
          } else if (bl.wave || bl.kind === 'wave') {
            obj = this._acquirePooled(`bul_wave_${bst}`, () => createWaveProjectile(!!bl.boosted));
            sc = Math.max(10.5, (bl.r || 15) * 0.92);
          } else if (bl.kind === 'shell' || bl.aoe > 0) {
            obj = this._acquirePooled(`bul_shell_${bst}`, () => createShellProjectile(!!bl.boosted));
            sc = Math.max(9.2, (bl.r || 8) * 1.18);
          } else {
            obj = this._acquirePooled(`bul_${bl.kind || 'mg'}_${bst}`, () => createBulletProjectile(bl.kind || 'mg', !!bl.boosted));
            sc = bl.boosted ? 10.8 : 9.4;
          }
          obj.scale.setScalar(sc);
          if (obj.userData && obj.userData.shadow) {
            obj.userData.shadow.position.y = -15.5 / sc;
          }
          this._mountPooled(obj);
          this.bulletMap.set(bl._gid, obj);
        }
        const bh = this.isMobile ? ph : getEntityHeight(bl.x, bl.y, seed);
        const ang = Math.atan2(bl.vy, bl.vx);
        obj.position.set(bx, bh + 16, bz);
        obj.rotation.y = bl.kind === 'boomerang' ? 0 : (Math.PI / 2 - ang);
        if (!this.isMobile || bl.kind === 'boomerang') animateModel(obj, dt, time, undefined, undefined, {});
      }
      for (const [id, obj] of this.bulletMap.entries()) {
        if (!seenBullets.has(id)) { this._releasePooled(obj); this.bulletMap.delete(id); }
      }

      // 5. Sync Enemy 3D Crimson Plasma Orbs
      const seenEB = this._getSeenSet('ebullets');
      for (let i = 0; i < G.eBullets.length; i++) {
        const eb = G.eBullets[i];
        if (!eb._gid) eb._gid = this._nextId++;
        const bx = (eb.x - cX) - halfW, bz = (eb.y - cY) - halfH;
        if (!this._inView(bx, bz, 60)) continue;
        seenEB.add(eb._gid);
        let obj = this.eBulletMap.get(eb._gid);
        if (!obj) {
          obj = this._acquirePooled(`ebul_${eb.kind === 'flame' ? 'flame' : (eb.slow ? 'slow' : 'orb')}`, () => eb.kind === 'flame' ? createEnemyFlameProjectile3D() : createEnemyOrbProjectile(!!eb.slow));
          this._mountPooled(obj);
          this.eBulletMap.set(eb._gid, obj);
        }
        const isFlame = eb.kind === 'flame';
        const ageGrow = isFlame ? (1.0 + Math.max(0, 1 - (eb.life || 0.8) / 1.15) * 0.72) : 1.0;
        const baseScale = isFlame ? (13.5 * ageGrow) : (eb.fromBoss ? 19.5 : ((eb.r && eb.r >= 8) ? 14.5 : 12.0));
        const pulse = 1 + Math.sin(time * 22 + eb._gid) * (isFlame ? 0.16 : 0.12);
        obj.scale.setScalar(baseScale * pulse);
        const bh = this.isMobile ? ph : getEntityHeight(eb.x, eb.y, seed);
        const ang = Math.atan2(eb.vy, eb.vx);
        obj.position.set(bx, bh + (isFlame ? 16 : 18), bz);
        obj.rotation.y = Math.PI / 2 - ang;
        if (isFlame && obj.userData && obj.userData.plume) {
          obj.userData.plume.rotation.z = time * 11 + eb._gid;
        }
        if (!this.isMobile) animateModel(obj, dt, time, undefined, undefined, {});
      }
      for (const [id, obj] of this.eBulletMap.entries()) {
        if (!seenEB.has(id)) { this._releasePooled(obj); this.eBulletMap.delete(id); }
      }

      // 6. Sync 3D Tactical Proximity Mines (Pooled)
      const seenMines = this._getSeenSet('mines');
      if (G.mines) {
        for (let i = 0; i < G.mines.length; i++) {
          const m = G.mines[i];
          if (m.zone) continue;
          if (!m._gid) m._gid = this._nextId++;
          const mx = (m.x - cX) - halfW, mz = (m.y - cY) - halfH;
          if (!this._inView(mx, mz, 70)) continue;
          seenMines.add(m._gid);
          let obj = this.mineMap.get(m._gid);
          if (!obj) {
            obj = this._acquirePooled('mine_std', () => createTacticalMine());
            obj.scale.setScalar(8.5);
            this._mountPooled(obj);
            this.mineMap.set(m._gid, obj);
          }
          if (m._th === undefined) m._th = getEntityHeight(m.x, m.y, seed);
          obj.position.set(mx, m._th, mz);
          if (!this.isMobile) animateModel(obj, dt, time, undefined, undefined, {});
        }
      }
      for (const [id, obj] of this.mineMap.entries()) {
        if (!seenMines.has(id)) { this._releasePooled(obj); this.mineMap.delete(id); }
      }

      // 7. Sync 3D Faceted Energy XP Cores (Cached terrain height + zero per-orb hierarchy walk on mobile)
      const seenOrbs = this._getSeenSet('orbs');
      for (let i = 0; i < G.orbs.length; i++) {
        const o = G.orbs[i];
        if (!o._gid) o._gid = this._nextId++;
        const ox = (o.x - cX) - halfW, oz = (o.y - cY) - halfH;
        if (!this._inView(ox, oz, 48)) continue;
        seenOrbs.add(o._gid);
        let obj = this.orbMap.get(o._gid);
        if (!obj) {
          obj = this._acquirePooled(`orb_${o.big ? 1 : 0}`, () => createXpCore(!!o.big));
          obj.scale.setScalar(o.big ? 11.5 : 7.5);
          this._mountPooled(obj);
          this.orbMap.set(o._gid, obj);
        }
        if (o._th === undefined || Math.abs(o.x - o._thx) > 12 || Math.abs(o.y - o._thy) > 12) {
          o._th = getEntityHeight(o.x, o.y, seed);
          o._thx = o.x; o._thy = o.y;
        }
        obj.position.set(ox, o._th, oz);
        if (this.isMobile) obj.rotation.y = time * 1.8;
        else animateModel(obj, dt, time, undefined, undefined, { seed: o._gid });
      }
      for (const [id, obj] of this.orbMap.entries()) {
        if (!seenOrbs.has(id)) { this._releasePooled(obj); this.orbMap.delete(id); }
      }

      // 7.5 Sync 3D Boss Lucky Chests (Pooled)
      const seenChests = this._getSeenSet('chests');
      if (G.chests) {
        for (let i = 0; i < G.chests.length; i++) {
          const ch = G.chests[i];
          if (!ch._gid) ch._gid = this._nextId++;
          const cx = (ch.x - cX) - halfW, cz = (ch.y - cY) - halfH;
          if (!this._inView(cx, cz, 90)) continue;
          seenChests.add(ch._gid);
          let obj = this.chestMap.get(ch._gid);
          if (!obj) {
            const isJackpot = ch.rolls >= 5;
            obj = this._acquirePooled(`chest_${isJackpot ? 1 : 0}`, () => createChest3D(isJackpot));
            obj.scale.setScalar(10.5);
            this._mountPooled(obj);
            this.chestMap.set(ch._gid, obj);
          }
          if (ch._th === undefined) ch._th = getEntityHeight(ch.x, ch.y, seed);
          obj.position.set(cx, ch._th, cz);
          obj.rotation.y = time * 1.4;
          if (obj.userData && obj.userData.ring) {
            const s = 0.95 + Math.sin(time * 5) * 0.14;
            obj.userData.ring.scale.setScalar(s);
          }
        }
      }
      for (const [id, obj] of this.chestMap.entries()) {
        if (!seenChests.has(id)) { this._releasePooled(obj); this.chestMap.delete(id); }
      }

      // 7.75 Sync 3D Infinite Open-World POIs (Pooled)
      const seenPois = this._getSeenSet('pois');
      if (G.pois) {
        for (let i = 0; i < G.pois.length; i++) {
          const p = G.pois[i];
          if (p.type !== 'supply' && p.type !== 'radar' && p.type !== 'armory' && p.type !== 'shrine') continue;
          const px2 = (p.x - cX) - halfW, pz2 = (p.y - cY) - halfH;
          if (!this._inView(px2, pz2, 175)) continue;
          seenPois.add(p.id);
          let obj = this.poiMap.get(p.id);
          if (!obj) {
            obj = this._acquirePooled(`poi_${p.type}`, () => createPoi3D(p.type));
            obj.scale.setScalar(12.2);
            this._mountPooled(obj);
            this.poiMap.set(p.id, obj);
          }
          if (p._th === undefined) p._th = getEntityHeight(p.x, p.y, seed);
          obj.position.set(px2, p._th, pz2);
          const visited = G.visitedPois && G.visitedPois.has(p.id);
          obj.scale.setScalar(visited ? 9.5 : 12.6);
          animateModel(obj, dt * (visited ? 0.25 : 1.0), time, undefined, undefined, {});
          if (obj.userData && obj.userData.glowMat) {
            obj.userData.glowMat.opacity = visited ? 0.18 : (0.55 + Math.sin(time * 4.2 + i) * 0.22);
          }
          if (obj.userData && obj.userData.spinner) {
            obj.userData.spinner.rotation.y = time * (visited ? 0.5 : 2.1);
          }
        }
      }
      for (const [id, obj] of this.poiMap.entries()) {
        if (!seenPois.has(id)) { this._releasePooled(obj); this.poiMap.delete(id); }
      }

      // 8. Sync 3D Volumetric Explosions & Orbital Laser Pillars (Pooled + Mobile Capped)
      const seenFx = this._getSeenSet('fx');
      const activeFx = this._activeFxBuf;
      activeFx.length = 0;
      for (let i = 0; i < G.fx.length; i++) {
        const f = G.fx[i];
        if (f.t === 'ring' || f.t === 'beam') activeFx.push(f);
      }
      const expCap = this.isMobile ? 10 : 24;
      let expCount = 0;
      for (let i = 0; i < activeFx.length; i++) {
        const f = activeFx[i];
        const fx = (f.x - cX) - halfW, fz = (f.y - cY) - halfH;
        if (!this._inView(fx, fz, 170)) continue;
        if (f.t === 'ring' && expCount >= expCap) continue;
        if (!f._gid) f._gid = this._nextId++;
        seenFx.add(f._gid);
        let obj = this.fxMap.get(f._gid);
        if (!obj) {
          if (f.t === 'beam') {
            const isEvoBeam = f.col === '#e879f9';
            const colHex = isEvoBeam ? 0xe879f9 : 0xfacc15;
            obj = this._acquirePooled(`fx_beam_${isEvoBeam ? 1 : 0}`, () => createOrbitalBeam3D(colHex, isEvoBeam));
            obj.scale.setScalar(18);
          } else {
            let style = 'fire';
            if (f.col === '#38bdf8' || f.col === '#22d3ee' || f.col === '#67e8f9') style = 'plasma';
            else if (f.col === '#f43f5e' || f.col === '#f472b6') style = 'crimson';
            else if (f.col === '#4ade80') style = 'acid';
            else if (f.col === '#c084fc' || f.col === '#e879f9') style = 'violet';
            obj = this._acquirePooled(`fx_exp_${style}`, () => createExplosion3D(style));
          }
          this._mountPooled(obj);
          this.fxMap.set(f._gid, obj);
        }
        if (f.t === 'ring') obj.scale.setScalar(Math.max(14, (f.r || 48) * 0.56));
        obj.position.set(fx, getEntityHeight(f.x, f.y, seed), fz);
        let fxOverlap = 0;
        for (let j = 0; j < activeFx.length; j++) {
          if (j === i) continue;
          const f2 = activeFx[j];
          if (Math.abs(f2.x - f.x) < 125 && Math.abs(f2.y - f.y) < 125) fxOverlap++;
        }
        const fxCrowdAlpha = Math.max(0.20, 1 / (1 + fxOverlap * 0.55));
        const prog = 1 - Math.max(0, f.life / (f.max || 0.32));
        if (f.t === 'ring') {
          expCount++;
          animateExplosion3D(obj, prog, fxCrowdAlpha);
        } else if (obj.userData && obj.userData.isBeam) {
          const fade = Math.max(0, 1 - prog) * fxCrowdAlpha;
          obj.userData.outerMat.opacity = 0.52 * fade;
          obj.userData.coreMat.opacity = 0.74 * fade;
          obj.userData.ring.scale.setScalar(0.6 + prog * 1.4);
        }
      }
      for (const [id, obj] of this.fxMap.entries()) {
        if (!seenFx.has(id)) { this._releasePooled(obj); this.fxMap.delete(id); }
      }

      // 8.5 Sync 3D Orbital Saws, Molotov Fire Craters, Forcefield Dome & Lightning Bolts (Pooled)
      const seenSaws = this._getSeenSet('saws');
      if (G._sawState && G._sawState.active) {
        const st = G._sawState;
        for (let s = 0; s < st.count; s++) {
          const isOuter = !!(st.astral && s % 2 === 1);
          const key = `${s}_${st.evo ? 1 : 0}_${st.astral ? 2 : 0}`;
          seenSaws.add(key);
          let obj = this.sawMap.get(key);
          if (!obj) {
            const isEvoSaw = !!(st.evo || st.astral);
            obj = this._acquirePooled(`saw_${isEvoSaw ? 1 : 0}`, () => createOrbitalSaw3D(isEvoSaw));
            const sc = st.astral ? 18.2 : (st.evo ? 16.5 : 13.2);
            obj.scale.setScalar(sc);
            if (obj.userData && obj.userData.shadow) obj.userData.shadow.position.y = -15 / sc;
            this._mountPooled(obj);
            this.sawMap.set(key, obj);
          }
          const ringR = isOuter ? st.r * 1.42 : st.r;
          const dirAng = isOuter ? -st.ang * 1.25 : st.ang;
          const sa = dirAng + (s * Math.PI * 2) / st.count;
          const sx = G.x + Math.cos(sa) * ringR;
          const sy = G.y + Math.sin(sa) * ringR;
          const sh = this.isMobile ? ph : getEntityHeight(sx, sy, seed);
          obj.position.set((sx - cX) - halfW, sh + 15, (sy - cY) - halfH);
          animateModel(obj, dt, time, undefined, undefined, {});
        }
      }
      if (G._flailState && G._flailState.active) {
        const fs = G._flailState;
        for (let k = 0; k < fs.count; k++) {
          const key = `flail_${k}_${fs.evo ? 1 : 0}`;
          seenSaws.add(key);
          let obj = this.sawMap.get(key);
          if (!obj) {
            obj = this._acquirePooled(`flail_${fs.evo ? 1 : 0}`, () => {
              const fg = new THREE.Group();
              const ballMat = fs.evo ? MATS.empRedGlow : MATS.gunmetal;
              addMesh(fg, new THREE.DodecahedronGeometry(0.85, 0), ballMat, 0, 0, 0);
              for (let sp = 0; sp < 6; sp++) {
                const spa = (sp / 6) * Math.PI * 2;
                addMesh(fg, new THREE.ConeGeometry(0.22, 0.65, 4), MATS.goldCore, Math.cos(spa) * 0.85, 0, Math.sin(spa) * 0.85, 0, -spa, -Math.PI / 2);
              }
              return fg;
            });
            obj.scale.setScalar(fs.evo ? 15.5 : 12.2);
            this._mountPooled(obj);
            this.sawMap.set(key, obj);
          }
          const fa = fs.ang + (k * Math.PI * 2) / fs.count;
          const fx2 = G.x + Math.cos(fa) * fs.r;
          const fy2 = G.y + Math.sin(fa) * fs.r;
          obj.position.set((fx2 - cX) - halfW, (this.isMobile ? ph : getEntityHeight(fx2, fy2, seed)) + 16, (fy2 - cY) - halfH);
          obj.rotation.y = time * 6;
          obj.rotation.x = time * 4;
        }
      }
      for (const [k, obj] of this.sawMap.entries()) {
        if (!seenSaws.has(k)) { this._releasePooled(obj); this.sawMap.delete(k); }
      }

      const seenZones = this._getSeenSet('molotov');
      if (G.molotovZones && G.molotovZones.length) {
        for (let i = 0; i < G.molotovZones.length; i++) {
          const z = G.molotovZones[i];
          if (!z._gid) z._gid = this._nextId++;
          const zx = (z.x - cX) - halfW, zz = (z.y - cY) - halfH;
          if (!this._inView(zx, zz, z.r + 80)) continue;
          seenZones.add(z._gid);
          let obj = this.molotovMap.get(z._gid);
          if (!obj) {
            obj = this._acquirePooled(`molotov_${z.evo ? 1 : 0}`, () => createMolotovZone3D(!!z.evo));
            this._mountPooled(obj);
            this.molotovMap.set(z._gid, obj);
          }
          if (z._th === undefined) z._th = getEntityHeight(z.x, z.y, seed);
          const zh = z._th;
          const mScaleY = Math.max(32, z.r * 0.62);
          obj.position.set(zx, zh + 1.4, zz);
          obj.rotation.set(0, 0, 0);
          obj.scale.set(z.r, mScaleY, z.r);
          conformOrganicGroupToTerrain(obj, z.x, z.y, z.r, mScaleY, seed);
          // Dynamic Overlap Crowd-Translucency: when Napalm zones stack or cover player, lower opacity automatically!
          let overlapCnt = 0;
          for (let j = 0; j < G.molotovZones.length; j++) {
            if (j === i) continue;
            const z2 = G.molotovZones[j];
            if (Math.hypot(z2.x - z.x, z2.y - z.y) < (z.r + z2.r) * 0.86) overlapCnt++;
          }
          const playerNear = Math.hypot(z.x - G.x, z.y - G.y) < z.r + 42;
          const crowdAlpha = Math.max(0.16, 1 / (1 + overlapCnt * 0.72)) * (playerNear ? 0.66 : 1.0);
          const fade = Math.min(1, z.life / 0.65) * crowdAlpha;
          const ud = obj.userData;
          if (ud) {
            if (ud.scorchMat) ud.scorchMat.opacity = 0.26 * fade;
            ud.baseMat.opacity = 0.24 * fade;
            ud.ringMat.opacity = (0.44 + Math.sin(time * 11 + i) * 0.10) * fade;
            if (ud.fissureMat) ud.fissureMat.opacity = (0.36 + Math.sin(time * 15 + i) * 0.10) * fade;
            if (ud.flameMat) ud.flameMat.opacity = 0.42 * fade;
            if (ud.tipMat) ud.tipMat.opacity = 0.46 * fade;
            if (ud.vortex) ud.vortex.rotation.z = time * 3.6 + i;
            if (ud.blisters) {
              for (const bl of ud.blisters) {
                const pop = 0.65 + Math.abs(Math.sin(time * 7.5 + bl.phase)) * 0.85;
                bl.mesh.scale.setScalar(pop * fade);
              }
            }
            if (ud.sparks) {
              for (const sp of ud.sparks) {
                const cyc = (time * 1.45 + sp.phase) % 1;
                sp.mesh.position.y = 0.12 + cyc * 1.35;
                sp.mesh.position.x = Math.cos(sp.ang + time * 1.8) * sp.rad * (1 - cyc * 0.35);
                sp.mesh.position.z = Math.sin(sp.ang + time * 1.8) * sp.rad * (1 - cyc * 0.35);
                sp.mesh.scale.setScalar((1 - cyc * 0.7) * fade);
              }
            }
            for (const tg of ud.tongues) {
              const flick = 0.78 + Math.sin(time * 17 + tg.phase) * 0.36;
              tg.mesh.scale.y = tg.baseScaleY * flick * fade;
              tg.mesh.rotation.y += dt * 3.8;
            }
          }
        }
      }
      for (const [k, obj] of this.molotovMap.entries()) {
        if (!seenZones.has(k)) { this._releasePooled(obj); this.molotovMap.delete(k); }
      }

      // Sync Parabolic 3D Lobbed Napalm Canisters (Pooled)
      const seenLobs = this._getSeenSet('lobs');
      if (G.lobProjectiles && G.lobProjectiles.length) {
        for (let i = 0; i < G.lobProjectiles.length; i++) {
          const lp = G.lobProjectiles[i];
          if (!lp._gid) lp._gid = this._nextId++;
          seenLobs.add(lp._gid);
          let obj = this.lobMap.get(lp._gid);
          if (!obj) {
            obj = this._acquirePooled(`lob_${lp.evo ? 1 : 0}`, () => createNapalmCanister3D(!!lp.evo));
            obj.scale.setScalar(lp.evo ? 13.5 : 11.5);
            this._mountPooled(obj);
            this.lobMap.set(lp._gid, obj);
          }
          const lx = (lp.x - cX) - halfW, lz = (lp.y - cY) - halfH;
          const lh = this.isMobile ? ph : getEntityHeight(lp.x, lp.y, seed);
          obj.position.set(lx, lh + 15 + (lp.arcZ || 0), lz);
          obj.rotation.y = Math.PI / 2 - (lp.ang || 0);
          if (obj.userData && obj.userData.drumGroup) {
            obj.userData.drumGroup.rotation.x = time * 14 + lp._gid;
            obj.userData.drumGroup.rotation.z = time * 7;
          }
        }
      }
      for (const [k, obj] of this.lobMap.entries()) {
        if (!seenLobs.has(k)) { this._releasePooled(obj); this.lobMap.delete(k); }
      }

      // Sync Interactive 3D Biome Field Hazards (Pooled)
      const seenHaz = this._getSeenSet('hazards');
      if (G.fieldHazards && G.fieldHazards.length) {
        for (let i = 0; i < G.fieldHazards.length; i++) {
          const hz = G.fieldHazards[i];
          if (!hz._gid) hz._gid = this._nextId++;
          const hx = (hz.x - cX) - halfW, hzz = (hz.y - cY) - halfH;
          if (!this._inView(hx, hzz, hz.r + 90)) continue;
          seenHaz.add(hz._gid);
          let obj = this.hazardMap.get(hz._gid);
          if (!obj) {
            const bucket = hz._gid % 4;
            obj = this._acquirePooled(`haz_${hz.kind}_${bucket}`, () => createFieldHazard3D(hz.kind, bucket * 1.37));
            this._mountPooled(obj);
            this.hazardMap.set(hz._gid, obj);
          }
          if (hz._th === undefined) hz._th = getEntityHeight(hz.x, hz.y, seed);
          const hh = hz._th;
          const hScaleY = Math.max(18, hz.r * 0.35);
          obj.position.set(hx, hh + 1.1, hzz);
          obj.rotation.set(0, 0, 0);
          obj.scale.set(hz.r, hScaleY, hz.r);
          conformOrganicGroupToTerrain(obj, hz.x, hz.y, hz.r, hScaleY, seed);
          if (obj.userData) {
            if (obj.userData.swirl) {
              if (hz.kind === 'quicksand') obj.userData.swirl.rotation.y = -time * 2.4;
              else obj.userData.swirl.rotation.z = time * 0.8;
            }
            if (obj.userData.blisters) {
              for (const bl of obj.userData.blisters) {
                bl.mesh.scale.setScalar(0.65 + Math.abs(Math.sin(time * 5.5 + bl.phase)) * 0.75);
              }
            }
          }
        }
      }
      for (const [k, obj] of this.hazardMap.entries()) {
        if (!seenHaz.has(k)) { this._releasePooled(obj); this.hazardMap.delete(k); }
      }

      if (G._ffRadius > 0) {
        const evo = !!((G.evos && G.evos.forcefield) || (G.transcends && G.transcends.aegis_sanctuary));
        if (!this.forcefieldMesh || this.forcefieldEvo !== evo) {
          if (this.forcefieldMesh) this.scene.remove(this.forcefieldMesh);
          this.forcefieldMesh = createForcefield3D(evo);
          this.forcefieldEvo = evo;
          this.scene.add(this.forcefieldMesh);
        }
        this.forcefieldMesh.visible = true;
        const ffR = G._ffRadius;
        this.forcefieldMesh.position.set(px, ph + 1, pz);
        this.forcefieldMesh.scale.set(ffR, Math.min(82, ffR * 0.42), ffR);
        this.forcefieldMesh.rotation.y = time * (evo ? 0.85 : 0.45);
        let nearZones = 0;
        if (G.molotovZones) {
          for (let zi = 0; zi < G.molotovZones.length; zi++) {
            const zz = G.molotovZones[zi];
            if (Math.hypot(zz.x - G.x, zz.y - G.y) < ffR + zz.r) nearZones++;
          }
        }
        const ffCrowd = Math.max(0.35, 1 / (1 + nearZones * 0.45));
        const pulse = (0.85 + Math.sin(time * 5.2) * 0.15) * ffCrowd;
        if (this.forcefieldMesh.userData) {
          this.forcefieldMesh.userData.domeMat.opacity = (evo ? 0.13 : 0.10) * pulse;
          this.forcefieldMesh.userData.wireMat.opacity = (evo ? 0.25 : 0.19) * pulse;
        }
      } else if (this.forcefieldMesh) {
        this.forcefieldMesh.visible = false;
      }

      const seenBolts = this._getSeenSet('bolts');
      if (G.lightningBolts && G.lightningBolts.length) {
        for (let i = 0; i < G.lightningBolts.length; i++) {
          const lb = G.lightningBolts[i];
          if (!lb._gid) lb._gid = this._nextId++;
          seenBolts.add(lb._gid);
          let obj = this.boltMap.get(lb._gid);
          if (!obj) {
            obj = this._acquirePooled(`bolt_${lb.evo ? 1 : 0}`, () => createLightningBolt3D(!!lb.evo));
            obj.scale.setScalar(16);
            this._mountPooled(obj);
            this.boltMap.set(lb._gid, obj);
          }
          if (lb._th === undefined) lb._th = getEntityHeight(lb.x, lb.y, seed);
          obj.position.set((lb.x - cX) - halfW, lb._th, (lb.y - cY) - halfH);
          const boltCrowd = Math.max(0.28, 1 / (1 + Math.max(0, G.lightningBolts.length - 1) * 0.32));
          const alpha = Math.max(0, lb.life / (lb.max || 0.24)) * boltCrowd;
          if (obj.userData) {
            obj.userData.mat.opacity = 0.85 * alpha;
            obj.userData.coreMat.opacity = 0.9 * alpha;
            obj.userData.ring.scale.setScalar(0.8 + (1 - alpha) * 1.4);
          }
        }
      }
      for (const [k, obj] of this.boltMap.entries()) {
        if (!seenBolts.has(k)) { this._releasePooled(obj); this.boltMap.delete(k); }
      }

      // 8.75 Sync Giant 3D Tank Treads (Spawn-Once Cached Terrain Alignment = Zero Per-Frame Perlin Cost!)
      const seenTreads = this._getSeenSet('treads');
      if (G.treads && G.treads.length) {
        for (let i = 0; i < G.treads.length; i++) {
          const tr = G.treads[i];
          if (!tr._gid) tr._gid = this._nextId++;
          const tx = (tr.x - cX) - halfW, tz = (tr.y - cY) - halfH;
          if (!this._inView(tx, tz, 70)) continue;
          seenTreads.add(tr._gid);
          if (tr._th === undefined) {
            const tn = getTerrainNormal(tr.x, tr.y, seed);
            tr._th = getEntityHeight(tr.x, tr.y, seed) + tn.y * 1.45;
            tr._tnx = tn.x * 1.45;
            tr._tnz = tn.z * 1.45;
            this._normVec.set(tn.x * 0.96, 1, tn.z * 0.96).normalize();
            this._tiltQuat.setFromUnitVectors(this._upVec, this._normVec);
            this._yawQuat.setFromAxisAngle(this._upVec, Math.PI / 2 - (tr.ang || 0));
            this._tiltQuat.multiply(this._yawQuat);
            tr._qx = this._tiltQuat.x; tr._qy = this._tiltQuat.y;
            tr._qz = this._tiltQuat.z; tr._qw = this._tiltQuat.w;
          }
          let obj = this.treadMap.get(tr._gid);
          if (!obj) {
            obj = this._acquirePooled(`tread_${tr.skin || chassisId}`, () => createTreadMark3D(tr.skin || chassisId));
            this._mountPooled(obj);
            this.treadMap.set(tr._gid, obj);
          }
          obj.quaternion.set(tr._qx, tr._qy, tr._qz, tr._qw);
          obj.position.set(tx + tr._tnx, tr._th, tz + tr._tnz);
          if (obj.userData && obj.userData.mats) {
            const maxL = tr.maxLife || 2.8;
            const fade = Math.max(0, Math.min(1, Math.pow((tr.life || 0) / maxL, 0.72)));
            for (let mi = 0; mi < obj.userData.mats.length; mi++) {
              obj.userData.mats[mi].opacity = (obj.userData.baseOpacities[mi] || 0.75) * fade;
            }
          }
        }
      }
      for (const [k, obj] of this.treadMap.entries()) {
        if (!seenTreads.has(k)) { this._releasePooled(obj); this.treadMap.delete(k); }
      }

      const seenBladeArcs = this._getSeenSet('bladeArcs');
      if (G.bladeArcs && G.bladeArcs.length) {
        for (let i = 0; i < G.bladeArcs.length; i++) {
          const ba = G.bladeArcs[i];
          if (!ba._gid) ba._gid = this._nextId++;
          seenBladeArcs.add(ba._gid);
          let obj = this.bladeArcMap.get(ba._gid);
          if (!obj) {
            const arcKey = Math.round((ba.arc || 1.05) * 20);
            obj = this._acquirePooled(`barc_${ba.evo ? 1 : 0}_${arcKey}`, () => createBladeArc3D(!!ba.evo, ba.arc || 1.05));
            this._mountPooled(obj);
            this.bladeArcMap.set(ba._gid, obj);
          }
          const bh = getEntityHeight(ba.x, ba.y, seed);
          obj.position.set((ba.x - cX) - halfW, bh + 18, (ba.y - cY) - halfH);
          obj.rotation.y = -(ba.ang || 0);
          const alpha = Math.max(0, ba.life / (ba.max || 0.22));
          const sc = (ba.r || 120) * (0.92 + (1 - alpha) * 0.14);
          obj.scale.set(sc, 1, sc);
          const arcCrowd = Math.max(0.28, 1 / (1 + (G.bladeArcs.length - 1) * 0.45));
          if (obj.userData) {
            obj.userData.outerMat.opacity = 0.56 * alpha * arcCrowd;
            obj.userData.coreMat.opacity = 0.72 * alpha * arcCrowd;
          }
        }
      }
      for (const [k, obj] of this.bladeArcMap.entries()) {
        if (!seenBladeArcs.has(k)) { this._releasePooled(obj); this.bladeArcMap.delete(k); }
      }

      // ★ 3D Coiling Azure Dragon Breath Torrent & Golden Thunder Spirit Head (Pooled!)
      const seenBreaths = this._getSeenSet('breaths');
      if (G.dragonBreaths && G.dragonBreaths.length) {
        for (let i = 0; i < G.dragonBreaths.length; i++) {
          const db = G.dragonBreaths[i];
          if (!db._gid) db._gid = this._nextId++;
          seenBreaths.add(db._gid);
          let obj = this.dragonBreathMap.get(db._gid);
          const targetLen = db.len || 360;
          if (!obj) {
            obj = this._acquirePooled('dragon_breath_torrent', () => {
              const dg = new THREE.Group();
              const baseLen = 360;
              const coreMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false });
              const azureMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false });
              const goldMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false });
              const coreBeam = addMesh(dg, new THREE.CylinderGeometry(24, 8, baseLen, 16, 1, true), coreMat, 0, 0, baseLen * 0.5, Math.PI / 2);
              const outerBeam = addMesh(dg, new THREE.CylinderGeometry(48, 15, baseLen * 1.02, 18, 1, true), azureMat, 0, 0, baseLen * 0.5, Math.PI / 2);
              const helix = new THREE.Group();
              dg.add(helix);
              for (let s = 0; s < 14; s++) {
                const u = (s + 0.5) / 14;
                const zz = u * baseLen;
                const rad = 14 + u * 28;
                const a1 = u * Math.PI * 5.2;
                const a2 = a1 + Math.PI;
                addMesh(helix, new THREE.SphereGeometry(5.5 + u * 4.5, 8, 8), azureMat, Math.cos(a1) * rad, Math.sin(a1) * rad * 0.65, zz);
                addMesh(helix, new THREE.OctahedronGeometry(4.2 + u * 3.5, 0), goldMat, Math.cos(a2) * (rad * 0.88), Math.sin(a2) * rad * 0.58, zz);
                if (s % 3 === 1) {
                  addMesh(helix, new THREE.TorusGeometry(rad * 0.92, 2.2, 6, 18), s % 2 === 0 ? goldMat : azureMat, 0, 0, zz);
                }
              }
              const spiritHead = new THREE.Group();
              dg.add(spiritHead);
              addMesh(spiritHead, new THREE.ConeGeometry(24, 58, 6), azureMat, 0, 4, 0, Math.PI / 2);
              addMesh(spiritHead, new THREE.ConeGeometry(16, 44, 5), coreMat, 0, 2, 6, Math.PI / 2);
              for (const sx of [-1, 1]) {
                addMesh(spiritHead, new THREE.ConeGeometry(5.5, 36, 5), goldMat, sx * 14, 16, -18, -0.78, 0, sx * -0.45);
                addMesh(spiritHead, new THREE.SphereGeometry(4.8, 8, 8), goldMat, sx * 11, 8, 8);
              }
              dg.userData = { coreMat, azureMat, goldMat, helix, spiritHead, coreBeam, outerBeam, len: baseLen };
              return dg;
            });
            this.scene.add(obj);
            this.dragonBreathMap.set(db._gid, obj);
          }
          obj.scale.set(1, 1, targetLen / 360);
          const maxT = Math.max(0.05, db.maxT || 0.95);
          const prog = 1 - Math.max(0, db.t) / maxT;
          const fade = prog < 0.15 ? (prog / 0.15) : (prog > 0.72 ? (1 - prog) / 0.28 : 1.0);
          const wx = (db.x - cX) - halfW, wz = (db.y - cY) - halfH;
          const gy = getEntityHeight(db.x, db.y, seed);
          obj.position.set(wx, gy + 18, wz);
          obj.rotation.set(0, Math.PI / 2 - (db.a || 0), 0);
          const ud = obj.userData;
          if (ud) {
            ud.helix.rotation.z = time * 8.5;
            const headZ = Math.min(ud.len * 0.96, (0.24 + prog * 0.88) * ud.len);
            ud.spiritHead.position.set(0, Math.sin(time * 16) * 4, headZ);
            const pulse = 0.90 + Math.sin(time * 26) * 0.14;
            ud.outerBeam.scale.set(pulse, 1, pulse);
            ud.coreMat.opacity = 0.88 * fade;
            ud.azureMat.opacity = 0.64 * fade;
            ud.goldMat.opacity = 0.82 * fade;
          }
        }
      }
      for (const [k, obj] of this.dragonBreathMap.entries()) {
        if (!seenBreaths.has(k)) { this._releasePooled(obj); this.dragonBreathMap.delete(k); }
      }

      const seenEZ = this._getSeenSet('enemyZones');
      if (G.enemyZones && G.enemyZones.length) {
        for (let i = 0; i < G.enemyZones.length; i++) {
          const ez = G.enemyZones[i];
          if (!ez._gid) ez._gid = this._nextId++;
          const zx = (ez.x - cX) - halfW, zz = (ez.y - cY) - halfH;
          if (!this._inView(zx, zz, (ez.r || 60) + 60)) continue;
          seenEZ.add(ez._gid);
          let obj = this.enemyZoneMap.get(ez._gid);
          if (!obj) {
            const ezBucket = ez._gid % 4;
            const kindKey = ez.kind || 'mortar';
            obj = this._acquirePooled(`ez_${kindKey}_${ezBucket}`, () => createEnemyZone3D(0xff1e42, kindKey, ezBucket * 1.13));
            this._mountPooled(obj);
            this.enemyZoneMap.set(ez._gid, obj);
          }
          if (ez._th === undefined) ez._th = getEntityHeight(ez.x, ez.y, seed);
          const zh = ez._th;
          const r = ez.r || 55;
          const ezScaleY = Math.min(48, r * 0.45);
          obj.position.set(zx, zh + 1.0, zz);
          obj.scale.set(r, ezScaleY, r);
          conformOrganicGroupToTerrain(obj, ez.x, ez.y, r, ezScaleY, seed);
          const prog = 1 - Math.max(0, ez.life / (ez.max || 1));
          if (obj.userData) {
            obj.userData.ringMat.opacity = 0.58 + Math.sin(time * 14) * 0.26;
            obj.userData.fillMat.opacity = ez.kind === 'mortar' ? (0.16 + prog * 0.36) : (0.30 * (1 - prog * 0.55));
            if (obj.userData.innerRing && ez.kind === 'mortar') {
              obj.userData.innerRing.scale.setScalar(Math.max(0.15, 1.0 - prog * 0.85));
            }
            if (obj.userData.bubbles) {
              for (const bb of obj.userData.bubbles) {
                bb.mesh.position.y = 0.12 + ((time * 1.1 + bb.phase) % 1) * 0.55;
              }
            }
          }
        }
      }
      for (const [k, obj] of this.enemyZoneMap.entries()) {
        if (!seenEZ.has(k)) { this._releasePooled(obj); this.enemyZoneMap.delete(k); }
      }

      this.renderer.render(this.scene, this.camera);
    }
  }

  function exportGroupToOBJ(group, title = 'SGR_HQ_Model') {
    group.updateMatrixWorld(true);
    let out = `# ${title} (Wavefront OBJ)\n`;
    let vOff = 1;
    const v = new THREE.Vector3();
    group.traverse(child => {
      if (!child.isMesh || !child.geometry || child.material?.opacity < 0.5) return;
      const g = child.geometry;
      const pos = g.attributes.position;
      if (!pos) return;
      out += `o ${child.name || 'Part_' + vOff}\n`;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(child.matrixWorld);
        out += `v ${v.x.toFixed(4)} ${v.y.toFixed(4)} ${v.z.toFixed(4)}\n`;
      }
      if (g.index) {
        const idx = g.index.array;
        for (let i = 0; i < idx.length; i += 3) {
          out += `f ${idx[i] + vOff} ${idx[i + 1] + vOff} ${idx[i + 2] + vOff}\n`;
        }
      } else {
        for (let i = 0; i < pos.count; i += 3) {
          out += `f ${i + vOff} ${i + 1 + vOff} ${i + 2 + vOff}\n`;
        }
      }
      vOff += pos.count;
    });
    return out;
  }

  window.SGR3D_HQ = {
    MATS,
    createSGR00Tank,
    createSharkTank,
    createWeaponPart3D,
    attachWeaponParts,
    createEnvObject,
    createEmpireTank,
    createPrismDrone,
    createNemesisBoss,
    createSentinelBoss,
    createArchonBoss,
    createPrismPylon,
    createEnemyOrBossModel,
    createBridge3D,
    createChest3D,
    createPoi3D,
    createBladeArc3D,
    createEnemyZone3D,
    createTreadMark3D,
    createShellProjectile,
    createBulletProjectile,
    createHomingMissile3D,
    createRailDrill3D,
    createGyroBoomerang3D,
    createWaveProjectile,
    STAGE_BIOME_PALETTES,
    createEnemyOrbProjectile,
    createEnemyFlameProjectile3D,
    createNapalmCanister3D,
    createFieldHazard3D,
    createAllyDrone,
    createKamikazeDrone,
    createTacticalMine,
    createXpCore,
    createExplosion3D,
    animateExplosion3D,
    createOrbitalBeam3D,
    createOrbitalSaw3D,
    createMolotovZone3D,
    createForcefield3D,
    createLightningBolt3D,
    createTreadMark3D,
    animateModel,
    // Live Interactive 3D Hangar Tank Renderer (Single Persistent WebGL Canvas + Auto-Fit Camera!)
    disposeHangarPreviews: () => { if (window.__SGR_DISPOSE_HANGAR_PREVIEWS) window.__SGR_DISPOSE_HANGAR_PREVIEWS(); },
    mountHangarTankPreview: (() => {
      const instances = new Map();

      function updateCameraOrbit(st) {
        const d = (st.baseDist || 8.0) * (st.zoom || 1.0);
        const pitch = st.pitch || 0.36;
        const cy = st.lookY || 0.95;
        st.camera.position.set(0, Math.max(1.4, cy + Math.sin(pitch) * d), Math.cos(pitch) * d);
        st.camera.lookAt(0, cy, 0);
      }

      const activePreviewSet = new Set();
      function buildPreviewRendererAndCanvas(heightPx) {
        const isMobPrev = Boolean(IS_MOBILE_HQ || window.__SGR_IS_MOBILE || window.__SGR_NATIVE_IOS);
        const pCanvas = document.createElement('canvas');
        pCanvas.className = 'sgr-preview-canvas';
        pCanvas.style.cssText = `width:100%;height:${heightPx}px;display:block;cursor:grab;touch-action:none;`;
        const renderer = new THREE.WebGLRenderer({ canvas: pCanvas, antialias: !isMobPrev, alpha: true, stencil: true });
        renderer.setPixelRatio(Math.min(isMobPrev ? 1.25 : 2, window.devicePixelRatio || 1));
        renderer.toneMapping = isMobPrev ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.24;
        renderer.shadowMap.enabled = !isMobPrev;
        if (!isMobPrev) renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        return { pCanvas, renderer, isMobPrev };
      }

      function bindPreviewCanvasEvents(st, pCanvas) {
        pCanvas.addEventListener('pointerdown', e => {
          st.dragging = true;
          st.lastX = e.clientX;
          st.lastY = e.clientY;
          pCanvas.style.cursor = 'grabbing';
          try { pCanvas.setPointerCapture(e.pointerId); } catch (_) {}
        });
        pCanvas.addEventListener('pointermove', e => {
          if (!st.dragging) return;
          st.rotY += (e.clientX - st.lastX) * 0.013;
          st.pitch = Math.max(0.10, Math.min(0.88, st.pitch + (e.clientY - st.lastY) * 0.006));
          st.lastX = e.clientX;
          st.lastY = e.clientY;
          updateCameraOrbit(st);
        });
        const endDrag = () => {
          st.dragging = false;
          pCanvas.style.cursor = 'grab';
        };
        pCanvas.addEventListener('pointerup', endDrag);
        pCanvas.addEventListener('pointercancel', endDrag);
        pCanvas.addEventListener('wheel', e => {
          e.preventDefault();
          st.zoom = Math.max(0.68, Math.min(1.52, st.zoom + (e.deltaY > 0 ? 0.08 : -0.08)));
          updateCameraOrbit(st);
        }, { passive: false });
      }

      window.__SGR_DISPOSE_HANGAR_PREVIEWS = function disposeHangarPreviews() {
        for (const st of activePreviewSet) {
          if (st.raf) {
            cancelAnimationFrame(st.raf);
            st.raf = 0;
          }
          if (st.renderer) {
            try { st.renderer.dispose(); } catch (_) {}
            try { if (st.renderer.forceContextLoss) st.renderer.forceContextLoss(); } catch (_) {}
            st.renderer = null;
          }
          st.disposed = true;
          st.lastW = 0;
          st.lastH = 0;
        }
      };

      function revivePreviewRendererIfNeeded(st, heightPx) {
        if (!st.disposed && st.renderer) {
          try {
            const gl = st.renderer.getContext && st.renderer.getContext();
            if (gl && (typeof gl.isContextLost !== 'function' || !gl.isContextLost())) {
              return true;
            }
          } catch (_) {}
        }
        try {
          const built = buildPreviewRendererAndCanvas(heightPx || st.heightPx || 186);
          if (st.pCanvas && st.pCanvas.parentNode) {
            st.pCanvas.parentNode.replaceChild(built.pCanvas, st.pCanvas);
          }
          st.pCanvas = built.pCanvas;
          st.renderer = built.renderer;
          st.disposed = false;
          st.lastW = 0;
          st.lastH = 0;
          bindPreviewCanvasEvents(st, built.pCanvas);
          if (!built.isMobPrev && window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.ensureStudioEnvironment) {
            window.SGR_BLENDER_AAA.ensureStudioEnvironment(st.renderer, st.scene);
          }
          return true;
        } catch (err) {
          console.warn('[SGR Hangar Preview WebGL unavailable]', err);
          st.renderer = null;
          st.disposed = true;
          return false;
        }
      }

      function ensureLoop(st) {
        if (!revivePreviewRendererIfNeeded(st, st.heightPx || 186)) return;
        if (st.raf) return;
        const tick = (now) => {
          if (st.disposed || !st.renderer || !st.pCanvas || !st.pCanvas.isConnected) {
            st.raf = 0;
            return;
          }
          st.raf = requestAnimationFrame(tick);
          const cw = st.pCanvas.clientWidth;
          const ch = st.pCanvas.clientHeight;
          if (cw > 20 && ch > 20 && (Math.abs(cw - st.lastW) > 2 || Math.abs(ch - st.lastH) > 2)) {
            st.lastW = cw;
            st.lastH = ch;
            st.renderer.setSize(cw, ch, false);
            st.camera.aspect = cw / Math.max(1, ch);
            const aspectSafe = Math.min(1.38, Math.max(0.74, st.camera.aspect || 1.2));
        const fitSpan = Math.max((st.tankHorizDiag || 6.4) / aspectSafe, st.tankVertSpan || 4.8);
        st.baseDist = Math.max(10.2, fitSpan * (isModal ? 1.38 : 1.48));
        st.camera.updateProjectionMatrix();
          }
          const dt = 0.016;
          const t = now * 0.001;
          if (!st.dragging && st.autoRotate !== false) st.rotY += 0.0085;
          if (st.tank) {
            st.tank.rotation.y = st.rotY;
            animateModel(st.tank, dt, t, 0, 0.32 * Math.sin(t * 0.72), {});
          }
          st.renderer.render(st.scene, st.camera);
        };
        st.raf = requestAnimationFrame(tick);
      }

      function createPreviewInstance(slotKey, heightPx) {
        const { pCanvas, renderer, isMobPrev } = buildPreviewRendererAndCanvas(heightPx);
        const scene = new THREE.Scene();
        if (!isMobPrev && window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.ensureStudioEnvironment) {
          window.SGR_BLENDER_AAA.ensureStudioEnvironment(renderer, scene);
        }
        const camera = new THREE.PerspectiveCamera(33, 300 / heightPx, 0.1, 140);

        scene.add(new THREE.AmbientLight(0xdbeafe, isMobPrev ? 1.24 : 1.12));
        const keyL = new THREE.DirectionalLight(0xfff7ed, 1.78);
        keyL.position.set(6, 10, 7);
        keyL.castShadow = !isMobPrev;
        if (!isMobPrev) {
          keyL.shadow.mapSize.width = 1024;
          keyL.shadow.mapSize.height = 1024;
          keyL.shadow.bias = -0.0005;
        }
        scene.add(keyL);
        const rimL = new THREE.DirectionalLight(0x38bdf8, 1.05);
        rimL.position.set(-7, 5, -6);
        scene.add(rimL);
        const fillL = new THREE.DirectionalLight(0xf59e0b, 0.52);
        fillL.position.set(0, 3, 9);
        scene.add(fillL);

        const pad = new THREE.Group();
        const padBase = addMesh(pad, new THREE.CylinderGeometry(3.25, 3.55, 0.24, 40), MATS.gunmetal, 0, -0.12, 0);
        padBase.receiveShadow = !isMobPrev;
        addMesh(pad, new THREE.TorusGeometry(3.26, 0.048, 8, 44), MATS.cyanGlow, 0, 0.01, 0, Math.PI / 2);
        addMesh(pad, new THREE.RingGeometry(2.02, 2.09, 36), MATS.goldCore, 0, 0.015, 0, -Math.PI / 2);
        scene.add(pad);

        const st = {
          slotKey, heightPx, pCanvas, renderer, scene, camera, tank: null, sig: '',
          rotY: 0.58, pitch: 0.36, zoom: 1.0, baseDist: 8.2, lookY: 0.95,
          autoRotate: true, dragging: false, lastX: 0, lastY: 0, raf: 0, lastW: 0, lastH: 0, disposed: false
        };
        bindPreviewCanvasEvents(st, pCanvas);
        activePreviewSet.add(st);
        return st;
      }

      return function mountHangarTankPreview(targetEl, opts = {}) {
        if (!targetEl || !window.THREE) return;
        try {
        const wrap = targetEl.tagName === 'CANVAS' ? (targetEl.parentElement || targetEl) : targetEl;
        const isModal = wrap.id === 'modalTankPreviewWrap' || !!opts.studioModal;
        const slotKey = isModal ? 'modal' : 'hangar';
        const heightPx = opts.heightPx || (isModal ? 300 : 186);
        let st = instances.get(slotKey);
        if (!st) {
          st = createPreviewInstance(slotKey, heightPx);
          instances.set(slotKey, st);
        } else {
          st.heightPx = heightPx;
          if (!revivePreviewRendererIfNeeded(st, heightPx)) return;
        }
        if (!st || !st.renderer || !st.pCanvas) return;
        st.pCanvas.style.height = `${heightPx}px`;
        if (typeof opts.autoRotate === 'boolean') st.autoRotate = opts.autoRotate;
        if (opts.resetView) { st.zoom = 1.0; st.pitch = 0.36; st.rotY = 0.58; }

        if (wrap && st.pCanvas.parentElement !== wrap) {
          const oldCanvas = wrap.querySelector ? wrap.querySelector('canvas') : null;
          if (oldCanvas && oldCanvas !== st.pCanvas && wrap.replaceChild) wrap.replaceChild(st.pCanvas, oldCanvas);
          else if (wrap.insertBefore) wrap.insertBefore(st.pCanvas, wrap.firstChild || null);
          else if (wrap.appendChild) wrap.appendChild(st.pCanvas);
        }

        const w = Math.max(240, st.pCanvas.clientWidth || wrap.clientWidth || (isModal ? 420 : 280));
        const h = Math.max(165, st.pCanvas.clientHeight || heightPx);
        st.lastW = w;
        st.lastH = h;
        st.renderer.setSize(w, h, false);
        st.camera.aspect = w / Math.max(1, h);

        const chId = opts.chassisId || 'vanguard';
        const evo = 0; // Awakened appearance preview removed (does not exist)
        const wp = opts.weaponItem || null;
        const wSig = wp ? `${wp.attr}_${wp.grade}_${wp.isSPlus ? 1 : 0}` : 'none';
        const nextSig = `${chId}_${evo}_${wSig}`;
        if (st.sig !== nextSig) {
          if (st.tank) st.scene.remove(st.tank);
          const tank = createChassisById(chId, 'cannon', 0, 0);
          if (wp) applyEquippedWeaponBarrel(tank, wp);
          tank.rotation.y = 0;
          const box = new THREE.Box3().setFromObject(tank);
          const sz = new THREE.Vector3();
          const ctr = new THREE.Vector3();
          box.getSize(sz);
          box.getCenter(ctr);
          st.tankHorizDiag = Math.max(5.0, Math.hypot(sz.x, sz.z) * 1.22);
          st.tankVertSpan = Math.max(3.6, sz.y * 1.78);
          st.lookY = Math.max(0.75, ctr.y * 0.88);
          updateCameraOrbit(st);
          tank.rotation.y = st.rotY;
          st.scene.add(tank);
          st.tank = tank;
          st.sig = nextSig;
        } else {
          updateCameraOrbit(st);
        }
        st.camera.updateProjectionMatrix();
        st.renderer.render(st.scene, st.camera);
        ensureLoop(st);
        } catch (err) {
          console.warn('[SGR mountHangarTankPreview skipped]', err);
        }
      };
    })(),
    createChassisById,
    createPilot3D,
    applyEquippedWeaponBarrel,
    exportGroupToOBJ,
    exportGroupToGLB: (group, title) => (window.SGR_BLENDER_AAA && window.SGR_BLENDER_AAA.exportGroupToGLB ? window.SGR_BLENDER_AAA.exportGroupToGLB(group, title) : null),
    GameRenderer
  };
  window.MODELS3D = window.SGR3D_HQ;
})();
