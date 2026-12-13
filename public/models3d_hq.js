(() => {
  if (!window.THREE) {
    console.warn('THREE.js not loaded — falling back to 2D renderer.');
    return;
  }
  const THREE = window.THREE;

  // ===========================================================================
  // Steel Gear Rogue v1.6 — High-Quality WebGL PBR 3D Model Factory & Renderer
  // Shared by:
  //   1. Playable Game (index.html + public/standalone.js WebGL 3D Overlay)
  //   2. 3d_viewer/viewer_3d_sgr00.html (Studio PBR Viewer & OBJ Exporter)
  //   3. 3d_viewer/viewer_3d_enemies_and_bosses.html (Boss PBR Viewer & Exporter)
  // ===========================================================================

  function createArmorBumpTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 256, 256);
    // Brushed steel micro-grain
    for (let y = 0; y < 256; y += 2) {
      const v = 122 + Math.floor(Math.random() * 14);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(0, y, 256, 1);
    }
    // Panel seam lines
    g.strokeStyle = '#383838';
    g.lineWidth = 3;
    g.strokeRect(8, 8, 240, 240);
    g.beginPath();
    g.moveTo(8, 128); g.lineTo(248, 128);
    g.moveTo(128, 8); g.lineTo(128, 248);
    g.stroke();
    // Rivets along seams
    g.fillStyle = '#d0d0d0';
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

  const bumpTex = createArmorBumpTexture();

  const MATS = {
    steel: new THREE.MeshStandardMaterial({ color: 0x4b5868, metalness: 0.84, roughness: 0.34, bumpMap: bumpTex, bumpScale: 0.03 }),
    steelLight: new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.25, bumpMap: bumpTex, bumpScale: 0.02 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x26303d, metalness: 0.78, roughness: 0.44, bumpMap: bumpTex, bumpScale: 0.025 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x161b24, metalness: 0.28, roughness: 0.82 }),
    goldTrim: new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.90, roughness: 0.22, emissive: 0x92400e, emissiveIntensity: 0.35 }),
    cyanGlow: new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 2.2, metalness: 0.15, roughness: 0.12 }),
    flameGlow: new THREE.MeshStandardMaterial({ color: 0xfdba74, emissive: 0xf97316, emissiveIntensity: 2.6, transparent: true, opacity: 0.92, roughness: 0.1 }),
    acidGlow: new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x16a34a, emissiveIntensity: 1.8, metalness: 0.2, roughness: 0.2 }),
    empSteel: new THREE.MeshStandardMaterial({ color: 0x29303b, metalness: 0.88, roughness: 0.32, bumpMap: bumpTex, bumpScale: 0.035 }),
    empRed: new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.85, metalness: 0.65, roughness: 0.28 }),
    xenoPlat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.14 }),
    xenoObs: new THREE.MeshStandardMaterial({ color: 0x141b29, metalness: 0.88, roughness: 0.18 }),
    goldCore: new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 2.4, metalness: 0.45, roughness: 0.12 }),
    violetGlow: new THREE.MeshStandardMaterial({ color: 0xd8b4fe, emissive: 0x9333ea, emissiveIntensity: 1.9, metalness: 0.2, roughness: 0.15 })
  };

  function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  }

  // Helper: Sloped armored hull using ExtrudeGeometry (along X width, profile in Z-Y)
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
    // Center along extrusion depth (Z) then rotate so profile X->+Z (forward), Y->+Y (up), depth->X (width)
    geo.translate(0, 0, -width / 2);
    geo.rotateY(-Math.PI / 2);
    return geo;
  }

  // ===========================================================================
  // 1. SGR-00 Modular Tank (All 5 Chassis Weapons + Lv.5 Master Visual Upgrades)
  // ===========================================================================
  function createSGR00Tank(mode = 'siege', masterFlags = 0) {
    const root = new THREE.Group();
    root.name = 'SGR00_ModularTank_Root';
    const mMob = (masterFlags & 1) !== 0;
    const mBlast = (masterFlags & 2) !== 0;
    const mMg = (masterFlags & 4) !== 0;
    const mMelee = (masterFlags & 8) !== 0;
    const mSup = (masterFlags & 16) !== 0;
    const mSum = (masterFlags & 32) !== 0;
    const mDeb = (masterFlags & 64) !== 0;

    const flames = [];
    const spinners = [];

    // Ground Contact Shadow Disc
    const shadow = addMesh(
      root,
      new THREE.CircleGeometry(2.35, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false }),
      0, 0.03, 0, -Math.PI / 2
    );

    // 1. Sloped Armored Main Hull + Reactive Armor Bricks (ERA)
    const hullMat = mDeb ? MATS.steelDark : MATS.steel;
    addMesh(root, createSlopedHullGeo(1.78, 3.25, 0.76), hullMat, 0, 0.24, 0);
    // Upper armored glacis deck & engine louver
    addMesh(root, new THREE.BoxGeometry(1.42, 0.16, 1.95), MATS.steelLight, 0, 1.02, -0.18);
    for (let i = 0; i < 4; i++) {
      addMesh(root, new THREE.BoxGeometry(0.96, 0.06, 0.12), MATS.rubber, 0, 1.11, -0.58 - i * 0.20);
    }
    // Front ERA reactive armor blocks + Twin Cyan Optical Visors
    for (const sx of [-0.52, 0, 0.52]) {
      addMesh(root, new THREE.BoxGeometry(0.42, 0.14, 0.34), MATS.steelDark, sx, 0.84, 1.18, 0.42);
    }
    for (const sx of [-0.58, 0.58]) {
      addMesh(root, new THREE.BoxGeometry(0.28, 0.09, 0.12), mDeb ? MATS.acidGlow : MATS.cyanGlow, sx, 0.82, 1.46, 0.25);
    }

    // 2. Heavy Left & Right Track Pods + 6 Road Wheels + Alien Cyan Side Conduits
    const wheelGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.46, 14);
    const hubGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.50, 10);
    for (const sx of [-1.18, 1.18]) {
      // Sloped armored skirt
      addMesh(root, new THREE.BoxGeometry(0.56, 0.44, 3.48), MATS.steel, sx, 0.68, 0);
      addMesh(root, new THREE.BoxGeometry(0.60, 0.12, 3.20), MATS.steelDark, sx, 0.90, 0);
      // Track belt housing
      addMesh(root, new THREE.BoxGeometry(0.46, 0.34, 3.32), MATS.rubber, sx, 0.34, 0);
      // 6 Road Wheels + Hubcaps
      for (let wi = 0; wi < 6; wi++) {
        const wz = -1.25 + wi * 0.50;
        addMesh(root, wheelGeo, MATS.rubber, sx, 0.26, wz, 0, 0, Math.PI / 2);
        addMesh(root, hubGeo, MATS.steelLight, sx, 0.26, wz, 0, 0, Math.PI / 2);
      }
      // Glowing Alien Cyan Power Conduit along skirt flank
      const sideOut = sx > 0 ? sx + 0.29 : sx - 0.29;
      addMesh(root, new THREE.CylinderGeometry(0.045, 0.045, 2.35, 10), mDeb ? MATS.acidGlow : MATS.cyanGlow, sideOut, 0.68, 0.05, Math.PI / 2);
    }

    // 3. Front 7-Spike Curved Ramming Dozer Blade + Hydraulic Struts
    const bladeGroup = new THREE.Group();
    bladeGroup.position.set(0, 0.36, 1.88);
    root.add(bladeGroup);
    addMesh(bladeGroup, new THREE.BoxGeometry(2.86, 0.50, 0.18), MATS.steelLight, 0, 0.04, 0, -0.34);
    addMesh(bladeGroup, new THREE.BoxGeometry(2.74, 0.14, 0.24), MATS.steelDark, 0, 0.26, -0.06, -0.34);
    for (const sx of [-0.82, 0.82]) {
      addMesh(bladeGroup, new THREE.CylinderGeometry(0.08, 0.08, 0.58, 10), MATS.steelDark, sx, 0.12, -0.26, Math.PI / 2);
    }
    const spikeGeo = new THREE.ConeGeometry(0.11, 0.48, 4);
    for (let i = 0; i < 7; i++) {
      const px = -1.14 + i * 0.38;
      addMesh(bladeGroup, spikeGeo, MATS.steelLight, px, -0.06, 0.24, Math.PI / 2 - 0.22);
    }

    // 4. Twin Rear Jet Afterburner Thrusters + Animated Plasma Cones
    for (const sx of [-0.52, 0.52]) {
      addMesh(root, new THREE.CylinderGeometry(0.26, 0.30, 0.54, 16), MATS.steelDark, sx, 0.68, -1.74, Math.PI / 2);
      addMesh(root, new THREE.TorusGeometry(0.23, 0.04, 8, 16), MATS.steelLight, sx, 0.68, -2.00);
      const fl = addMesh(root, new THREE.ConeGeometry(0.19, mMob ? 1.15 : 0.55, 12), MATS.flameGlow, sx, 0.68, mMob ? -2.52 : -2.24, -Math.PI / 2);
      flames.push(fl);
    }

    // 5. Independent 360-Degree Octagonal Beveled Turret
    const turret = new THREE.Group();
    turret.name = 'Turret_Pivot';
    turret.position.set(0, 1.12, -0.05);
    root.add(turret);

    // Octagonal chamfered turret body (layered tapered cylinders for beveled armor feel)
    const turMat = mSum ? MATS.goldTrim : MATS.steel;
    addMesh(turret, new THREE.CylinderGeometry(0.92, 1.08, 0.46, 8), turMat, 0, 0.26, 0, 0, Math.PI / 8);
    addMesh(turret, new THREE.CylinderGeometry(0.76, 0.92, 0.16, 8), MATS.steelLight, 0, 0.56, 0, 0, Math.PI / 8);
    // Rear turret bustle rack
    addMesh(turret, new THREE.BoxGeometry(1.18, 0.34, 0.52), MATS.steelDark, 0, 0.30, -0.88);
    // Commander's cupola hatch + periscope
    addMesh(turret, new THREE.CylinderGeometry(0.32, 0.36, 0.16, 14), MATS.steelDark, 0.24, 0.68, -0.18);
    addMesh(turret, new THREE.BoxGeometry(0.22, 0.08, 0.14), MATS.cyanGlow, 0.24, 0.74, 0.04);
    // Twin Side Alien Cyan Conduits on Turret Cheeks
    for (const sx of [-0.96, 0.96]) {
      for (const dy of [0.22, 0.38]) {
        addMesh(turret, new THREE.CylinderGeometry(0.055, 0.055, 0.95, 10), MATS.cyanGlow, sx, dy, 0.02, Math.PI / 2);
      }
      addMesh(turret, new THREE.BoxGeometry(0.14, 0.30, 0.18), MATS.steelDark, sx, 0.30, 0.30);
      addMesh(turret, new THREE.BoxGeometry(0.14, 0.30, 0.18), MATS.steelDark, sx, 0.30, -0.26);
    }

    // 6. Modular Weapon Socket (5 Distinct High-Detail Variants)
    const weapon = new THREE.Group();
    weapon.position.set(0, 0.30, 0.78);
    turret.add(weapon);

    if (mode === 'cannon') {
      const xs = mBlast ? [-0.24, 0.24] : [0];
      xs.forEach(sx => {
        addMesh(weapon, new THREE.BoxGeometry(0.32, 0.32, 0.56), MATS.steelDark, sx, 0, 0.18);
        addMesh(weapon, new THREE.CylinderGeometry(0.10, 0.13, 1.95, 16), MATS.steelLight, sx, 0, 1.15, Math.PI / 2);
        // Bore evacuator bulge
        addMesh(weapon, new THREE.CylinderGeometry(0.16, 0.16, 0.42, 16), MATS.steelDark, sx, 0, 1.05, Math.PI / 2);
        // Glowing plasma accelerator collar
        addMesh(weapon, new THREE.TorusGeometry(0.13, 0.03, 8, 16), mBlast ? MATS.goldCore : MATS.cyanGlow, sx, 0, 1.52);
        // Slotted muzzle brake
        addMesh(weapon, new THREE.CylinderGeometry(0.17, 0.15, 0.36, 12), mBlast ? MATS.goldTrim : MATS.steelDark, sx, 0, 2.18, Math.PI / 2);
      });
    } else if (mode === 'siege') {
      // Heavy Dual Siege Rail-Cannon (Hero Match!)
      addMesh(weapon, new THREE.BoxGeometry(0.92, 0.44, 0.62), MATS.steelDark, 0, 0, 0.15);
      for (const sx of [-0.28, 0.28]) {
        addMesh(weapon, new THREE.BoxGeometry(0.30, 0.30, 0.72), MATS.steel, sx, 0, 0.45);
        addMesh(weapon, new THREE.CylinderGeometry(0.11, 0.135, 2.05, 16), MATS.steelLight, sx, 0, 1.38, Math.PI / 2);
        addMesh(weapon, new THREE.TorusGeometry(0.145, 0.035, 8, 16), MATS.cyanGlow, sx, 0, 1.05);
        addMesh(weapon, new THREE.TorusGeometry(0.135, 0.03, 8, 16), MATS.cyanGlow, sx, 0, 1.65);
        addMesh(weapon, new THREE.CylinderGeometry(0.18, 0.15, 0.42, 12), mBlast ? MATS.goldTrim : MATS.steelDark, sx, 0, 2.45, Math.PI / 2);
      }
    } else if (mode === 'gatling') {
      // Vulcan Twin 6-Barrel Rotary Gatling Pods
      for (const sx of [-1.14, 1.14]) {
        const pod = new THREE.Group();
        pod.position.set(sx, 0, -0.45);
        weapon.add(pod);
        addMesh(pod, new THREE.BoxGeometry(0.46, 0.50, 0.92), MATS.steelDark, 0, 0, 0);
        addMesh(pod, new THREE.BoxGeometry(0.24, 0.24, 0.55), MATS.cyanGlow, 0, 0.28, -0.10);
        const rotCluster = new THREE.Group();
        rotCluster.position.set(0, 0, 0.98);
        pod.add(rotCluster);
        for (let b = 0; b < 6; b++) {
          const ba = (b / 6) * Math.PI * 2;
          addMesh(rotCluster, new THREE.CylinderGeometry(0.038, 0.038, 1.48, 8), mMg ? MATS.goldTrim : MATS.steelLight, Math.cos(ba) * 0.12, Math.sin(ba) * 0.12, 0, Math.PI / 2);
        }
        addMesh(rotCluster, new THREE.CylinderGeometry(0.17, 0.17, 0.08, 14), MATS.steelDark, 0, 0, 0.48, Math.PI / 2);
        addMesh(rotCluster, new THREE.CylinderGeometry(0.17, 0.17, 0.08, 14), MATS.steelDark, 0, 0, -0.25, Math.PI / 2);
        spinners.push(rotCluster);
      }
    } else if (mode === 'blade') {
      // Durandal Plasma Blade-Cannon Greatsword
      addMesh(weapon, new THREE.BoxGeometry(0.48, 0.40, 0.92), MATS.steelDark, 0, 0, 0.25);
      // Armored Crossguard
      addMesh(weapon, new THREE.BoxGeometry(1.18, 0.22, 0.28), MATS.steelLight, 0, 0, 0.78);
      addMesh(weapon, new THREE.BoxGeometry(0.84, 0.14, 0.16), mMelee ? MATS.goldCore : MATS.cyanGlow, 0, 0, 0.88);
      // Tapered Forged Spine + Glowing Plasma Edge
      const bLen = mMelee ? 3.45 : 2.95;
      addMesh(weapon, new THREE.BoxGeometry(0.16, 0.20, bLen * 0.86), MATS.steelLight, 0, 0, 0.88 + bLen * 0.43);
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
      addMesh(weapon, bGeo, mMelee ? MATS.goldCore : MATS.cyanGlow, 0, 0, 0.86);
    } else if (mode === 'command') {
      // Aegis Armored Radar Cupola & Parabolic Dish
      addMesh(weapon, new THREE.BoxGeometry(0.68, 0.44, 0.68), MATS.steelDark, -0.18, 0.46, -0.72);
      // Parabolic Radar Dish via LatheGeometry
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
      addMesh(dishGroup, dishGeo, MATS.steelLight, 0, 0, 0);
      addMesh(dishGroup, new THREE.CylinderGeometry(0.04, 0.04, 0.45, 8), MATS.steelDark, 0, 0.24, 0);
      addMesh(dishGroup, new THREE.OctahedronGeometry(0.12, 0), MATS.cyanGlow, 0, 0.48, 0);
      // Holographic scan ring
      const scanRing = addMesh(turret, new THREE.TorusGeometry(1.48, 0.035, 8, 28), MATS.cyanGlow, 0, 0.62, 0, Math.PI / 2);
      spinners.push(scanRing);
    }

    // Extra Lv.5 Master visual sockets when unlocked on another chassis
    if (mMg && mode !== 'gatling') {
      for (const sx of [-1.05, 1.05]) {
        addMesh(turret, new THREE.CylinderGeometry(0.08, 0.08, 1.25, 8), MATS.goldTrim, sx, 0.34, 0.72, Math.PI / 2);
      }
    }
    if (mSup && mode !== 'command') {
      addMesh(turret, new THREE.TorusGeometry(0.55, 0.03, 6, 18), MATS.cyanGlow, 0, 0.92, -0.25, Math.PI / 2);
    }

    root.userData = { turret, flames, spinners, shadow };
    return root;
  }

  // ===========================================================================
  // 2. Empire Regular Armored Tank (Stages 1~5)
  // ===========================================================================
  function createEmpireTank() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.75, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    addMesh(root, createSlopedHullGeo(1.42, 2.45, 0.62), MATS.empSteel, 0, 0.20, 0);
    for (const sx of [-0.90, 0.90]) {
      addMesh(root, new THREE.BoxGeometry(0.40, 0.42, 2.58), MATS.rubber, sx, 0.34, 0);
      addMesh(root, new THREE.BoxGeometry(0.44, 0.18, 2.52), MATS.empSteel, sx, 0.56, 0);
    }
    addMesh(root, new THREE.BoxGeometry(1.46, 0.14, 0.34), MATS.empRed, 0, 0.78, 0.84, 0.35);
    const turret = new THREE.Group();
    turret.position.set(0, 0.84, -0.05);
    root.add(turret);
    addMesh(turret, new THREE.CylinderGeometry(0.68, 0.80, 0.38, 8), MATS.empSteel, 0, 0.20, 0, 0, Math.PI / 8);
    addMesh(turret, new THREE.CylinderGeometry(0.08, 0.10, 1.58, 12), MATS.steelLight, 0, 0.22, 1.05, Math.PI / 2);
    addMesh(turret, new THREE.BoxGeometry(0.22, 0.10, 0.12), MATS.empRed, 0, 0.38, 0.58);
    root.userData = { turret };
    return root;
  }

  // ===========================================================================
  // 3. Xeno Prism Hover Drone (Stages 6~10 Regular Enemy)
  // ===========================================================================
  function createPrismDrone() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(1.35, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 1.55, 0);
    root.add(body);
    addMesh(body, new THREE.ConeGeometry(0.95, 1.35, 4), MATS.xenoPlat, 0, 0.68, 0);
    addMesh(body, new THREE.ConeGeometry(0.95, 1.15, 4), MATS.xenoObs, 0, -0.58, 0, Math.PI);
    const ring = addMesh(body, new THREE.TorusGeometry(1.22, 0.075, 10, 24), MATS.cyanGlow, 0, 0, 0, Math.PI / 2);
    addMesh(body, new THREE.OctahedronGeometry(0.32, 0), MATS.cyanGlow, 0, 0, 0.86);
    root.userData = { body, ring1: ring, bob: true };
    return root;
  }

  // ===========================================================================
  // 4. Boss 01: Empire Eisenhardt Nemesis (Quad-Track Fortress + Seed Core)
  // ===========================================================================
  function createNemesisBoss() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(3.85, 28), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    // Massive Sloped Citadel Hull
    addMesh(root, createSlopedHullGeo(3.25, 5.10, 1.05), MATS.empSteel, 0, 0.36, 0);
    addMesh(root, new THREE.BoxGeometry(2.60, 0.56, 3.65), MATS.empSteel, 0, 1.48, -0.15);
    addMesh(root, new THREE.BoxGeometry(2.68, 0.20, 0.52), MATS.empRed, 0, 1.52, 1.48);
    // Massive Front Siege Plow
    addMesh(root, new THREE.BoxGeometry(4.15, 0.76, 0.42), MATS.steelLight, 0, 0.56, 2.75, -0.35);
    for (let i = 0; i < 5; i++) {
      addMesh(root, new THREE.ConeGeometry(0.18, 0.68, 4), MATS.steelLight, -1.6 + i * 0.8, 0.38, 3.05, Math.PI / 2 - 0.2);
    }
    // 4 Quad-Track Pods + Road Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.68, 12);
    for (const [sx, sz] of [[-2.02, 1.48], [2.02, 1.48], [-2.02, -1.48], [2.02, -1.48]]) {
      addMesh(root, new THREE.BoxGeometry(0.82, 0.66, 2.02), MATS.empSteel, sx, 0.72, sz);
      addMesh(root, new THREE.BoxGeometry(0.70, 0.52, 1.88), MATS.rubber, sx, 0.38, sz);
      for (const wz of [-0.55, 0, 0.55]) {
        addMesh(root, wheelGeo, MATS.steelDark, sx, 0.32, sz + wz, 0, 0, Math.PI / 2);
      }
    }
    // Exposed Alien Seed Core in Rear Containment Cradle
    const core = addMesh(root, new THREE.OctahedronGeometry(0.68, 0), MATS.cyanGlow, 0, 1.98, -1.42);
    addMesh(root, new THREE.TorusGeometry(0.84, 0.06, 8, 20), MATS.steelLight, 0, 1.88, -1.42, Math.PI / 2);
    // 4 Corner Crimson Sub-Turrets
    for (const [sx, sz] of [[-1.12, 1.40], [1.12, 1.40], [-1.12, -0.88], [1.12, -0.88]]) {
      addMesh(root, new THREE.CylinderGeometry(0.36, 0.42, 0.34, 8), MATS.empRed, sx, 1.90, sz);
      addMesh(root, new THREE.CylinderGeometry(0.06, 0.06, 0.88, 8), MATS.steelLight, sx, 1.94, sz + 0.48, Math.PI / 2);
    }
    // Main Citadel Turret + Twin Heavy Rail-Siege Cannons
    const turret = new THREE.Group();
    turret.position.set(0, 1.78, 0.22);
    root.add(turret);
    addMesh(turret, new THREE.CylinderGeometry(1.22, 1.42, 0.68, 8), MATS.empSteel, 0, 0.34, 0, 0, Math.PI / 8);
    addMesh(turret, new THREE.CylinderGeometry(0.95, 1.22, 0.18, 8), MATS.steelLight, 0, 0.76, 0, 0, Math.PI / 8);
    for (const sx of [-0.38, 0.38]) {
      addMesh(turret, new THREE.CylinderGeometry(0.14, 0.17, 3.25, 16), MATS.steelLight, sx, 0.36, 2.05, Math.PI / 2);
      for (const cz of [1.15, 1.85, 2.55]) {
        addMesh(turret, new THREE.TorusGeometry(0.20, 0.045, 8, 16), MATS.cyanGlow, sx, 0.36, cz);
      }
      addMesh(turret, new THREE.CylinderGeometry(0.23, 0.19, 0.46, 12), MATS.empRed, sx, 0.36, 3.68, Math.PI / 2);
    }
    root.userData = { turret, spinCore: core };
    return root;
  }

  // ===========================================================================
  // 5. Boss 03: Xeno Graviton Sentinel (Floating Obelisk + Halo + 4 Wing Blades)
  // ===========================================================================
  function createSentinelBoss() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(2.85, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.40, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 2.25, 0);
    root.add(body);
    // Obsidian & Platinum Hexagonal Spire
    addMesh(body, new THREE.ConeGeometry(0.92, 2.45, 6), MATS.xenoObs, 0, 1.25, 0);
    addMesh(body, new THREE.ConeGeometry(0.92, 1.45, 6), MATS.xenoPlat, 0, -0.75, 0, Math.PI);
    addMesh(body, new THREE.OctahedronGeometry(0.58, 0), MATS.cyanGlow, 0, 0.15, 0);
    // Anti-Gravity Cyan Halo
    const ring1 = addMesh(body, new THREE.TorusGeometry(2.05, 0.11, 12, 36), MATS.cyanGlow, 0, 0.10, 0, Math.PI / 2 + 0.22);
    // 4 Orbiting Swept-Wing Platinum Blades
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
      const w = addMesh(wingGroup, wGeo, MATS.xenoPlat, Math.cos(a) * 1.75, 0.15, Math.sin(a) * 1.75, 0, -a);
      addMesh(w, new THREE.BoxGeometry(0.08, 1.65, 0.18), MATS.cyanGlow, 0.22, 0.1, 0);
    }
    root.userData = { body, ring1, ring2: wingGroup, bob: true };
    return root;
  }

  // ===========================================================================
  // 6. Final Boss: Archon Prime (Golden Singularity + Dual Interlocking Gyros)
  // ===========================================================================
  function createArchonBoss(withPylons = false) {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(3.65, 28), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 2.55, 0);
    root.add(body);
    // Radiant Golden Octahedral Singularity Core
    const core = addMesh(body, new THREE.OctahedronGeometry(1.32, 0), MATS.goldCore, 0, 0, 0);
    addMesh(core, new THREE.OctahedronGeometry(1.48, 0), new THREE.MeshBasicMaterial({ color: 0xfef08a, wireframe: true, transparent: true, opacity: 0.45 }));
    // Inner Platinum + Cyan Gyro Ring
    const ring1 = new THREE.Group();
    body.add(ring1);
    addMesh(ring1, new THREE.TorusGeometry(2.22, 0.15, 14, 42), MATS.xenoPlat, 0, 0, 0, 0.55);
    addMesh(ring1, new THREE.TorusGeometry(2.02, 0.065, 10, 42), MATS.cyanGlow, 0, 0, 0, 0.55);
    // Outer Obsidian + Gold Gyro Ring
    const ring2 = new THREE.Group();
    body.add(ring2);
    addMesh(ring2, new THREE.TorusGeometry(3.02, 0.20, 14, 48), MATS.xenoObs, 0, 0, 0, -0.45, 0, 0.35);
    addMesh(ring2, new THREE.TorusGeometry(3.22, 0.06, 10, 48), MATS.goldCore, 0, 0, 0, -0.45, 0, 0.35);

    // Optional 4 Orbiting Prism Laser Pylons (used in 3D Viewer; in-game pylons are destructible units)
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

  // ===========================================================================
  // 7. Destructible Orbiting Prism Pylon
  // ===========================================================================
  function createPrismPylon() {
    const root = new THREE.Group();
    addMesh(root, new THREE.CircleGeometry(0.95, 14), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2);
    const body = new THREE.Group();
    body.position.set(0, 1.45, 0);
    root.add(body);
    addMesh(body, new THREE.ConeGeometry(0.55, 1.30, 4), MATS.xenoPlat, 0, 0.65, 0);
    addMesh(body, new THREE.ConeGeometry(0.55, 1.45, 4), MATS.cyanGlow, 0, -0.72, 0, Math.PI);
    const ring1 = addMesh(body, new THREE.TorusGeometry(0.86, 0.065, 8, 20), MATS.violetGlow, 0, 0, 0, Math.PI / 2 + 0.25);
    root.userData = { body, ring1, bob: true };
    return root;
  }

  function animateModel(obj, dt, time, hullAng, turAng, opts = {}) {
    const ud = obj.userData || {};
    // Convert 2D game angle (0 = +X, +PI/2 = +Z) to Three.js rotation.y where +Z is forward: rotY = PI/2 - ang
    if (hullAng !== undefined && !ud.bob) {
      obj.rotation.y = Math.PI / 2 - hullAng;
    }
    if (ud.turret && turAng !== undefined) {
      const baseY = ud.bob ? 0 : obj.rotation.y;
      ud.turret.rotation.y = (Math.PI / 2 - turAng) - baseY;
    }
    if (ud.flames) {
      const pulse = (opts.dashActive ? 1.85 : 1.0) * (0.88 + Math.sin(time * 28) * 0.22);
      ud.flames.forEach(fl => { fl.scale.set(1, pulse, 1); });
    }
    if (ud.spinners) {
      ud.spinners.forEach(sp => { sp.rotation.z += dt * 12; });
    }
    if (ud.spinCore) {
      ud.spinCore.rotation.y += dt * 1.6;
      ud.spinCore.rotation.x += dt * 0.7;
    }
    if (ud.ring1) {
      ud.ring1.rotation.z += dt * 1.9;
      ud.ring1.rotation.y += dt * 1.1;
    }
    if (ud.ring2) {
      ud.ring2.rotation.y -= dt * 1.35;
      ud.ring2.rotation.x += dt * 0.55;
    }
    if (ud.pylonOrbit) {
      ud.pylonOrbit.rotation.y -= dt * 0.85;
    }
    if (ud.body && ud.bob) {
      ud.body.position.y = (ud.baseY || (ud.baseY = ud.body.position.y)) + Math.sin(time * 2.8 + (opts.seed || 0)) * 0.24;
    }
  }

  // ===========================================================================
  // 8. High-Quality Transparent WebGL 3D Overlay Renderer for Playable Game
  //    Exact 1:1 Pixel Alignment with the 980x620 2D Arena Canvas!
  // ===========================================================================
  class GameRenderer {
    constructor(canvas, width, height) {
      this.W = width;
      this.H = height;
      this.pitch = 0.96; // ~55 deg top-down tactical angle
      this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
      this.renderer.setSize(width, height, false);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.22;
      this.renderer.outputEncoding = THREE.sRGBEncoding;

      this.scene = new THREE.Scene();
      const sinP = Math.sin(this.pitch), cosP = Math.cos(this.pitch);
      this.camera = new THREE.OrthographicCamera(
        -width / 2, width / 2,
        (height / 2) * sinP, -(height / 2) * sinP,
        1, 2200
      );
      this.camera.position.set(0, 800 * sinP, 800 * cosP);
      this.camera.lookAt(0, 0, 0);

      // Studio-grade 3-Point Battlefield Lighting
      this.hemi = new THREE.HemisphereLight(0xbfe7ff, 0x1e293b, 0.95);
      this.scene.add(this.hemi);

      this.keyLight = new THREE.DirectionalLight(0xfff4e0, 1.55);
      this.keyLight.position.set(240, 480, 260);
      this.scene.add(this.keyLight);

      this.rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
      this.rimLight.position.set(-280, 260, -240);
      this.scene.add(this.rimLight);

      this.playerGlow = new THREE.PointLight(0x22d3ee, 1.3, 180);
      this.scene.add(this.playerGlow);

      this.playerMesh = null;
      this.playerKey = '';
      this.entityMap = new Map();
      this._nextId = 1;
    }

    clear() {
      if (this.playerMesh) { this.scene.remove(this.playerMesh); this.playerMesh = null; this.playerKey = ''; }
      for (const obj of this.entityMap.values()) this.scene.remove(obj);
      this.entityMap.clear();
      this.renderer.clear();
    }

    syncAndRender(G, dt, time, masterFlags, alienStage) {
      if (!G) { this.clear(); return; }
      this.rimLight.color.setHex(alienStage ? 0xc084fc : 0x38bdf8);

      // 1. Sync Player SGR-00 3D Tank
      const pKey = `${G.ch.mode}_${masterFlags}`;
      if (this.playerKey !== pKey) {
        if (this.playerMesh) this.scene.remove(this.playerMesh);
        this.playerMesh = createSGR00Tank(G.ch.mode, masterFlags);
        this.playerMesh.scale.setScalar(11.2);
        this.scene.add(this.playerMesh);
        this.playerKey = pKey;
      }
      const px = G.x - this.W / 2;
      const pz = G.y - this.H / 2;
      this.playerMesh.position.set(px, 0, pz);
      this.playerGlow.position.set(px, 28, pz);
      const tur = G.ch.mode === 'blade' ? G.bladeAng : (G.ch.mode === 'command' ? G.radarAng : G.turAng);
      animateModel(this.playerMesh, dt, time, G.ang, tur, { dashActive: G.dashActive > 0 });

      // 2. Sync Enemies, Mid/Elite/Final Bosses & Destructible Pylons
      const seen = new Set();
      for (let i = 0; i < G.enemies.length; i++) {
        const e = G.enemies[i];
        if (!e._gid) e._gid = this._nextId++;
        seen.add(e._gid);

        let obj = this.entityMap.get(e._gid);
        if (!obj) {
          const mt = e.model || 'empire';
          if (mt === 'prism') obj = createPrismDrone();
          else if (mt === 'nemesis') obj = createNemesisBoss();
          else if (mt === 'sentinel') obj = createSentinelBoss();
          else if (mt === 'archon') obj = createArchonBoss(false);
          else if (mt === 'pylon') obj = createPrismPylon();
          else obj = createEmpireTank();
          obj.scale.setScalar((e.scale || 7) * 1.12);
          this.scene.add(obj);
          this.entityMap.set(e._gid, obj);
        }
        obj.position.set(e.x - this.W / 2, 0, e.y - this.H / 2);
        animateModel(obj, dt, time, e.ang || 0, e.turAng || 0, { seed: e._gid });
      }

      // Remove destroyed entities
      for (const [id, obj] of this.entityMap.entries()) {
        if (!seen.has(id)) {
          this.scene.remove(obj);
          this.entityMap.delete(id);
        }
      }

      this.renderer.render(this.scene, this.camera);
    }
  }

  // Export OBJ helper for Studio Viewers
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
    createEmpireTank,
    createPrismDrone,
    createNemesisBoss,
    createSentinelBoss,
    createArchonBoss,
    createPrismPylon,
    animateModel,
    exportGroupToOBJ,
    GameRenderer
  };
})();
