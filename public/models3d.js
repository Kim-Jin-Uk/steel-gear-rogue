(() => {
  // ===========================================================================
  // Steel Gear Rogue — Real-Time 3D Procedural Model Renderer (Canvas 2.5D/3D)
  // Unified mesh definitions matching:
  //   - blender/build_sgr00_modular_tank.py & 3d_viewer/viewer_3d_sgr00.html
  //   - blender/build_empire_and_xenogear_bosses.py & 3d_viewer/viewer_3d_enemies_and_bosses.html
  // ===========================================================================

  // Top-down angled camera (~54 deg pitch) for crisp 3D depth on a 2D arena
  const PITCH = 0.94;
  const CP = Math.cos(PITCH), SP = Math.sin(PITCH);

  function boxMesh(sx, sy, sz, ox, oy, oz, col, part = 'hull') {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const v = [
      [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
      [-hx, -hy,  hz], [hx, -hy,  hz], [hx, hy,  hz], [-hx, hy,  hz]
    ].map(p => [p[0] + ox, p[1] + oy, p[2] + oz]);
    const f = [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]];
    return { v, f, col, part };
  }

  function octaMesh(rx, ry, rz, ox, oy, oz, col, part = 'hull') {
    const v = [
      [0, ry, 0], [rx, 0, 0], [0, 0, rz], [-rx, 0, 0], [0, 0, -rz], [0, -ry, 0]
    ].map(p => [p[0] + ox, p[1] + oy, p[2] + oz]);
    const f = [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1], [5, 2, 1], [5, 3, 2], [5, 4, 3], [5, 1, 4]];
    return { v, f, col, part };
  }

  function ringSegments(rad, thick, ox, oy, oz, col, n = 10, tiltX = 0, tiltZ = 0, part = 'ring1') {
    const list = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const segLen = (2 * Math.PI * rad / n) * 0.92;
      let x = Math.cos(a) * rad, y = 0, z = Math.sin(a) * rad;
      if (tiltX) {
        const c = Math.cos(tiltX), s = Math.sin(tiltX);
        const ny = y * c - z * s, nz = y * s + z * c;
        y = ny; z = nz;
      }
      if (tiltZ) {
        const c = Math.cos(tiltZ), s = Math.sin(tiltZ);
        const nx = x * c - y * s, ny = x * s + y * c;
        x = nx; y = ny;
      }
      list.push(boxMesh(thick, thick, segLen, ox + x, oy + y, oz + z, col, part));
    }
    return list;
  }

  // --- Cached static mesh templates for 60 FPS performance ---
  const PLAYER_CACHE = {};
  function getPlayerModel(mode, masterFlags) {
    const key = `${mode}_${masterFlags}`;
    if (PLAYER_CACHE[key]) return PLAYER_CACHE[key];
    const M = [];
    const mMob = (masterFlags & 1) !== 0;
    const mBlast = (masterFlags & 2) !== 0;
    const mMg = (masterFlags & 4) !== 0;
    const mMelee = (masterFlags & 8) !== 0;
    const mSup = (masterFlags & 16) !== 0;
    const mSum = (masterFlags & 32) !== 0;
    const mDeb = (masterFlags & 64) !== 0;

    // 1. Main Hull & Sloped Upper Deck
    M.push(boxMesh(1.75, 0.66, 3.05, 0, 0.56, 0, '#4b5563', 'hull'));
    M.push(boxMesh(1.40, 0.26, 2.30, 0, 0.98, -0.10, mDeb ? '#15803d' : '#64748b', 'hull'));
    // Left & Right Heavy Armored Treads + Cyan Conduits
    for (const sx of [-1.14, 1.14]) {
      M.push(boxMesh(0.50, 0.50, 3.42, sx, 0.60, 0, '#525d6d', 'hull'));
      M.push(boxMesh(0.42, 0.44, 3.30, sx, 0.28, 0, '#1f2937', 'hull'));
      M.push(boxMesh(0.08, 0.12, 1.55, sx * 0.88, 0.68, 0.2, mDeb ? '#4ade80' : '#22d3ee', 'hull'));
    }
    // Front 7-Spike Dozer Blade
    M.push(boxMesh(2.64, 0.44, 0.26, 0, 0.36, 1.88, '#64748b', 'hull'));
    for (let i = 0; i < 5; i++) {
      M.push(boxMesh(0.16, 0.24, 0.38, -0.96 + i * 0.48, 0.24, 2.12, '#94a3b8', 'hull'));
    }
    // Twin Rear Jet Afterburner Thrusters
    for (const sx of [-0.52, 0.52]) {
      M.push(boxMesh(0.42, 0.42, 0.46, sx, 0.66, -1.72, '#1e293b', 'hull'));
      M.push(boxMesh(0.30, 0.30, mMob ? 0.52 : 0.18, sx, 0.66, mMob ? -2.14 : -1.98, '#fb923c', 'hull'));
    }

    // 2. Octagonal Turret + Alien Cyan Core Conduits
    M.push(boxMesh(1.52, 0.54, 1.62, 0, 1.36, -0.05, mSum ? '#ca8a04' : '#5b6777', 'tur'));
    M.push(boxMesh(0.54, 0.14, 0.54, 0.18, 1.68, -0.15, '#334155', 'tur'));
    for (const sx of [-0.82, 0.82]) {
      M.push(boxMesh(0.10, 0.12, 0.78, sx, 1.42, -0.05, '#22d3ee', 'tur'));
    }

    // 3. Modular Weapon Socket (5 Chassis Variants)
    if (mode === 'cannon') {
      if (mBlast) {
        for (const sx of [-0.22, 0.22]) {
          M.push(boxMesh(0.22, 0.22, 2.10, sx, 1.36, 1.75, '#cbd5e1', 'tur'));
          M.push(boxMesh(0.28, 0.28, 0.32, sx, 1.36, 2.82, '#fbbf24', 'tur'));
        }
      } else {
        M.push(boxMesh(0.24, 0.24, 1.95, 0, 1.36, 1.68, '#94a3b8', 'tur'));
        M.push(boxMesh(0.32, 0.32, 0.34, 0, 1.36, 2.66, '#334155', 'tur'));
      }
    } else if (mode === 'siege') {
      for (const sx of [-0.25, 0.25]) {
        M.push(boxMesh(0.28, 0.28, 0.64, sx, 1.36, 0.98, '#334155', 'tur'));
        M.push(boxMesh(0.22, 0.22, 2.05, sx, 1.36, 1.92, '#94a3b8', 'tur'));
        M.push(boxMesh(0.26, 0.26, 0.12, sx, 1.36, 1.40, '#22d3ee', 'tur'));
        M.push(boxMesh(0.30, 0.30, 0.36, sx, 1.36, 2.92, mBlast ? '#fbbf24' : '#1e293b', 'tur'));
      }
    } else if (mode === 'gatling') {
      for (const sx of [-0.96, 0.96]) {
        M.push(boxMesh(0.38, 0.42, 0.74, sx, 1.36, 0.20, '#334155', 'tur'));
        M.push(boxMesh(0.16, 0.16, 1.42, sx, 1.46, 1.10, mMg ? '#fbbf24' : '#cbd5e1', 'tur'));
        M.push(boxMesh(0.16, 0.16, 1.42, sx, 1.24, 1.10, '#94a3b8', 'tur'));
      }
    } else if (mode === 'blade') {
      M.push(boxMesh(0.40, 0.36, 0.92, 0, 1.36, 1.05, '#334155', 'tur'));
      M.push(boxMesh(0.16, 0.22, 2.85, 0, 1.36, 2.70, '#e2e8f0', 'tur'));
      M.push(boxMesh(0.10, 0.42, mMelee ? 3.55 : 3.15, 0, 1.36, mMelee ? 3.10 : 2.95, mMelee ? '#fbbf24' : '#22d3ee', 'tur'));
    } else if (mode === 'command') {
      M.push(boxMesh(0.54, 0.40, 0.54, -0.18, 1.82, -0.05, '#64748b', 'tur'));
      M.push(boxMesh(0.84, 0.62, 0.12, 0.32, 2.08, -0.20, '#cbd5e1', 'tur'));
      M.push(boxMesh(0.20, 0.20, 0.20, 0.32, 2.08, -0.04, '#22d3ee', 'tur'));
    }

    // Extra Master visual sockets if unlocked on another chassis
    if (mMg && mode !== 'gatling') {
      for (const sx of [-0.98, 0.98]) {
        M.push(boxMesh(0.18, 0.18, 1.20, sx, 1.38, 0.95, '#fbbf24', 'tur'));
      }
    }
    if (mSup && mode !== 'command') {
      M.push(boxMesh(0.60, 0.42, 0.10, 0.25, 2.05, -0.25, '#22d3ee', 'tur'));
    }

    PLAYER_CACHE[key] = M;
    return M;
  }

  // Empire Regular Tank (Stages 1~5 standard enemy)
  const EMPIRE_TANK_MODEL = (() => {
    const M = [];
    M.push(boxMesh(1.45, 0.56, 2.35, 0, 0.48, 0, '#475569', 'hull'));
    for (const sx of [-0.90, 0.90]) {
      M.push(boxMesh(0.38, 0.44, 2.55, sx, 0.38, 0, '#1f2937', 'hull'));
    }
    M.push(boxMesh(1.48, 0.18, 0.35, 0, 0.80, 0.95, '#dc2626', 'hull'));
    M.push(boxMesh(1.08, 0.44, 1.15, 0, 1.02, -0.05, '#64748b', 'tur'));
    M.push(boxMesh(0.20, 0.20, 1.55, 0, 1.04, 1.22, '#f87171', 'tur'));
    return M;
  })();

  // Xeno Prism Hover Drone (Stages 6~10 standard enemy)
  const PRISM_DRONE_MODEL = (() => {
    const M = [];
    M.push(octaMesh(1.05, 1.50, 1.05, 0, 1.45, 0, '#e2e8f0', 'spin'));
    M.push(octaMesh(0.45, 0.45, 0.45, 0, 1.45, 0.78, '#22d3ee', 'spin'));
    M.push(...ringSegments(1.32, 0.14, 0, 1.45, 0, '#c084fc', 8, 0, 0, 'ring1'));
    return M;
  })();

  // Boss 01: Empire Eisenhardt Nemesis (Quad-Track Multi-Turret Fortress)
  const NEMESIS_MODEL = (() => {
    const M = [];
    M.push(boxMesh(3.1, 0.82, 4.8, 0, 0.70, 0, '#374151', 'hull'));
    M.push(boxMesh(2.45, 0.60, 3.5, 0, 1.38, -0.15, '#4b5563', 'hull'));
    M.push(boxMesh(2.55, 0.22, 0.45, 0, 1.42, 1.48, '#dc2626', 'hull'));
    M.push(boxMesh(3.85, 0.68, 0.48, 0, 0.48, 2.68, '#64748b', 'hull'));
    for (const [sx, sz] of [[-1.9, 1.4], [1.9, 1.4], [-1.9, -1.4], [1.9, -1.4]]) {
      M.push(boxMesh(0.74, 0.70, 1.88, sx, 0.66, sz, '#475569', 'hull'));
      M.push(boxMesh(0.62, 0.50, 1.76, sx, 0.34, sz, '#1f2937', 'hull'));
    }
    // Exposed Alien Seed Core in Rear Deck
    M.push(octaMesh(0.60, 0.82, 0.60, 0, 1.88, -1.35, '#22d3ee', 'hull'));
    // Main Turret + Twin Rail-Siege Cannons
    M.push(boxMesh(1.85, 0.64, 1.95, 0, 2.02, 0.25, '#525d6d', 'tur'));
    for (const sx of [-0.36, 0.36]) {
      M.push(boxMesh(0.26, 0.26, 3.10, sx, 2.04, 2.28, '#cbd5e1', 'tur'));
      M.push(boxMesh(0.32, 0.32, 0.30, sx, 2.04, 1.55, '#22d3ee', 'tur'));
    }
    // 4 Corner Sub-Turrets
    for (const [sx, sz] of [[-1.05, 1.35], [1.05, 1.35], [-1.05, -0.85], [1.05, -0.85]]) {
      M.push(boxMesh(0.50, 0.36, 0.50, sx, 1.80, sz, '#dc2626', 'hull'));
    }
    return M;
  })();

  // Boss 03: Xeno Graviton Sentinel (Elite Boss — Floating Obelisk + Gravity Halo + 4 Wing Blades)
  const SENTINEL_MODEL = (() => {
    const M = [];
    M.push(octaMesh(1.05, 2.55, 1.05, 0, 1.90, 0, '#1e293b', 'spin'));
    M.push(octaMesh(0.55, 0.90, 0.55, 0, 2.55, 0, '#22d3ee', 'spin'));
    M.push(...ringSegments(2.05, 0.16, 0, 1.90, 0, '#22d3ee', 12, 0.22, 0, 'ring1'));
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      M.push(boxMesh(0.24, 2.05, 0.58, Math.cos(a) * 1.75, 1.95, Math.sin(a) * 1.75, '#e2e8f0', 'ring2'));
    }
    return M;
  })();

  // Final Boss: Archon Prime (Golden Octahedral Singularity + Dual Interlocking Gyro Rings)
  const ARCHON_MODEL = (() => {
    const M = [];
    M.push(octaMesh(1.25, 1.75, 1.25, 0, 2.0, 0, '#fbbf24', 'spin'));
    M.push(...ringSegments(2.20, 0.18, 0, 2.0, 0, '#e2e8f0', 12, 0.52, 0, 'ring1'));
    M.push(...ringSegments(2.95, 0.22, 0, 2.0, 0, '#334155', 14, -0.45, 0.35, 'ring2'));
    return M;
  })();

  // Destructible Orbiting Prism Pylon (for Elite/Final Boss Special Gimmicks)
  const PYLON_MODEL = (() => {
    const M = [];
    M.push(octaMesh(0.62, 1.45, 0.62, 0, 1.35, 0, '#22d3ee', 'spin'));
    M.push(...ringSegments(0.82, 0.12, 0, 1.35, 0, '#f0abfc', 6, 0.2, 0, 'ring1'));
    return M;
  })();

  function shadeHex(hex, k) {
    if (hex === '#22d3ee' || hex === '#fbbf24' || hex === '#fb923c' || hex === '#f0abfc' || hex === '#4ade80') return hex;
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.round(((n >> 16) & 255) * k));
    const g = Math.min(255, Math.round(((n >> 8) & 255) * k));
    const b = Math.min(255, Math.round((n & 255) * k));
    return `rgb(${r},${g},${b})`;
  }

  // Transform a 3D point into top-down tilted screen space.
  // In model space: +Z is forward, +Y is up, +X is right.
  // In 2D game space: angle 0 points +X (right), +PI/2 points +Y (down).
  // So rotating model +Z to game angle `ang` uses yaw = PI/2 - ang.
  function projectModel(ctx, meshes, sx, sy, scale, opts) {
    const hullYaw = Math.PI / 2 - (opts.hullAng || 0);
    const turYaw = Math.PI / 2 - (opts.turAng !== undefined ? opts.turAng : (opts.hullAng || 0));
    const time = opts.time || 0;
    const tint = opts.tint || null;
    const bob = opts.bob ? Math.sin(time * 2.8) * 0.22 : 0;

    // Ground shadow
    if (opts.shadowRad) {
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + opts.shadowRad * 0.22, opts.shadowRad, opts.shadowRad * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const faces = [];
    for (let mi = 0; mi < meshes.length; mi++) {
      const m = meshes[mi];
      let yaw = hullYaw;
      if (m.part === 'tur') yaw = turYaw;
      else if (m.part === 'spin') yaw = time * 1.4;
      else if (m.part === 'ring1') yaw = time * 1.8;
      else if (m.part === 'ring2') yaw = -time * 1.25;

      const cy = Math.cos(yaw), syaw = Math.sin(yaw);
      const tv = new Array(m.v.length);
      for (let vi = 0; vi < m.v.length; vi++) {
        const p = m.v[vi];
        const x1 = p[0] * cy + p[2] * syaw;
        const z1 = -p[0] * syaw + p[2] * cy;
        const y1 = p[1] + bob;
        // Tilt camera by PITCH around X axis
        const y2 = y1 * CP - z1 * SP;
        const z2 = y1 * SP + z1 * CP;
        tv[vi] = [x1, y2, z2];
      }

      for (let fi = 0; fi < m.f.length; fi++) {
        const idx = m.f[fi];
        const p0 = tv[idx[0]], p1 = tv[idx[1]], p2 = tv[idx[2]];
        const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
        const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;
        // Backface culling for closed boxes (skip for thin/octa if needed, nz < 0 faces camera)
        if (idx.length === 4 && nz > 0.08) continue;
        const nl = Math.hypot(nx, ny, nz) || 1;
        const light = Math.max(0.48, Math.min(1.30, 0.78 + (-nx * 0.30 - ny * 0.78 - nz * 0.45) / nl * 0.52));
        let zAvg = 0;
        const pts = new Array(idx.length);
        for (let k = 0; k < idx.length; k++) {
          const pt = tv[idx[k]];
          pts[k] = pt;
          zAvg += pt[2];
        }
        zAvg /= idx.length;
        const baseCol = tint || m.col;
        const isGlow = baseCol === '#22d3ee' || baseCol === '#fbbf24' || baseCol === '#fb923c' || baseCol === '#f0abfc' || baseCol === '#4ade80';
        faces.push({ pts, zAvg, col: shadeHex(baseCol, light), glow: isGlow });
      }
    }

    faces.sort((a, b) => a.zAvg - b.zAvg);
    for (let i = 0; i < faces.length; i++) {
      const fc = faces[i];
      ctx.beginPath();
      for (let k = 0; k < fc.pts.length; k++) {
        const pt = fc.pts[k];
        const px = sx + pt[0] * scale;
        const py = sy - pt[1] * scale;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = fc.col;
      ctx.fill();
      ctx.strokeStyle = fc.glow ? 'rgba(224,242,254,0.85)' : 'rgba(15,23,42,0.58)';
      ctx.lineWidth = fc.glow ? 1.15 : 0.7;
      ctx.stroke();
    }
  }

  window.SGR3D = {
    drawPlayer(ctx, x, y, mode, hullAng, turAng, masterFlags, dashActive, time) {
      const meshes = getPlayerModel(mode, masterFlags);
      projectModel(ctx, meshes, x, y, 10.5, {
        hullAng,
        turAng,
        time,
        tint: dashActive ? '#38bdf8' : null,
        shadowRad: 21
      });
    },
    drawEnemy(ctx, x, y, modelType, hullAng, turAng, scale, time, burnOrAcid, phase2) {
      let meshes = EMPIRE_TANK_MODEL;
      let bob = false;
      let shadowRad = scale * 1.45;
      if (modelType === 'prism') { meshes = PRISM_DRONE_MODEL; bob = true; shadowRad = scale * 1.15; }
      else if (modelType === 'nemesis') { meshes = NEMESIS_MODEL; shadowRad = scale * 2.55; }
      else if (modelType === 'sentinel') { meshes = SENTINEL_MODEL; bob = true; shadowRad = scale * 2.15; }
      else if (modelType === 'archon') { meshes = ARCHON_MODEL; bob = true; shadowRad = scale * 2.85; }
      else if (modelType === 'pylon') { meshes = PYLON_MODEL; bob = true; shadowRad = scale * 0.95; }

      projectModel(ctx, meshes, x, y, scale, {
        hullAng,
        turAng,
        time,
        bob,
        tint: phase2 && Math.floor(time * 8) % 2 === 0 ? '#f43f5e' : null,
        shadowRad
      });

      if (burnOrAcid) {
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, shadowRad * 0.85, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 1;
      }
    }
  };
})();
