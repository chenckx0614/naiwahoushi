import * as THREE from 'three';
import {
  createWallMaterial,
  createPillarMaterial,
  createFloorMaterial,
  createCeilingMaterial,
  createHazardTexture,
  createPaperTexture,
  createVentTexture,
  createCautionTexture,
} from './textures.js';

export function createFluorescentFixture(CELL) {
  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3f3e32, roughness: 0.55, metalness: 0.45 });
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.8 * CELL, 0.06, 0.28 * CELL), frameMat);
  group.add(housing);

  const panelMat = new THREE.MeshBasicMaterial({ color: 0xe8dfa5 });
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.72 * CELL, 0.018, 0.2 * CELL), panelMat);
  panel.position.y = -0.028;
  group.add(panel);

  // Subtle recessed metallic divider bars across the diffuser
  for (const offset of [-0.22 * CELL, 0, 0.22 * CELL]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.022, 0.22 * CELL), frameMat);
    bar.position.set(offset, -0.032, 0);
    group.add(bar);
  }
  return { group, panel };
}

/* Build a collectible glowing glass milk bottle prop */
export function createMilkPickup(softGlowTex) {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf7f5e8,
    emissive: 0x3b3826,
    emissiveIntensity: 0.45,
    roughness: 0.18,
    metalness: 0.08,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xb83228, roughness: 0.4, metalness: 0.2 });
  const labelMat = new THREE.MeshStandardMaterial({ color: 0x2b5e4a, roughness: 0.7 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.26, 12), bodyMat);
  body.position.y = 0.26;
  group.add(body);

  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.085, 0.08, 12), bodyMat);
  shoulder.position.y = 0.43;
  group.add(shoulder);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.06, 12), bodyMat);
  neck.position.y = 0.49;
  group.add(neck);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.032, 12), capMat);
  cap.position.y = 0.535;
  group.add(cap);

  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.089, 0.092, 0.09, 12, 1, true), labelMat);
  label.position.y = 0.25;
  group.add(label);

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.75),
    new THREE.MeshBasicMaterial({
      map: softGlowTex,
      color: 0xfff5cc,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.025;
  group.add(glow);

  return group;
}

/* Collectible flashlight battery pack with subtle amber LED */
export function createBatteryPickup(softGlowTex) {
  const group = new THREE.Group();
  const cellMat = new THREE.MeshStandardMaterial({ color: 0x222620, roughness: 0.45, metalness: 0.65 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xd9a134, emissive: 0x4a3108, emissiveIntensity: 0.5, roughness: 0.4, metalness: 0.4 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0xc8c6b8, roughness: 0.25, metalness: 0.85 });

  for (const ox of [-0.048, 0.048]) {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.14, 10), cellMat);
    body.position.set(ox, 0.18, 0);
    group.add(body);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.048, 10), bandMat);
    band.position.set(ox, 0.21, 0);
    group.add(band);

    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.018, 8), tipMat);
    tip.position.set(ox, 0.258, 0);
    group.add(tip);
  }

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.62),
    new THREE.MeshBasicMaterial({
      map: softGlowTex,
      color: 0xffc857,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.025;
  group.add(glow);
  return group;
}

/* Industrial metal hiding locker mounted against a corridor wall */
export function createHidingLocker() {
  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3b443e, roughness: 0.56, metalness: 0.62 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x161916, roughness: 0.7, metalness: 0.4 });
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xd9c26b });

  // Main tall cabinet body
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.84, 2.15, 0.62), metalMat);
  cabinet.position.set(0, 1.075, 0);
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  group.add(cabinet);

  // Recessed front door panel + horizontal ventilation louvers
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.74, 2.02, 0.04), darkMat);
  doorFrame.position.set(0, 1.07, 0.305);
  group.add(doorFrame);

  const doorFace = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.98, 0.03), metalMat);
  doorFace.position.set(0, 1.07, 0.32);
  group.add(doorFace);

  for (let i = 0; i < 6; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.024, 0.035), darkMat);
    slat.position.set(0, 1.55 + i * 0.052, 0.33);
    group.add(slat);
  }

  // Metal handle + subtle reflective marker strip so players spot lockers in flashlight sweep
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.06), darkMat);
  handle.position.set(0.26, 1.06, 0.35);
  group.add(handle);

  const tag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.02), stripeMat);
  tag.position.set(0, 1.94, 0.335);
  group.add(tag);

  return group;
}

/* Interactive heavy industrial fire door placed inside a corridor frame */
export function createFireDoor(CELL) {
  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b382c, roughness: 0.6, metalness: 0.55 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x5c372d, roughness: 0.62, metalness: 0.45 });
  const barMat = new THREE.MeshStandardMaterial({ color: 0xb8ad86, roughness: 0.35, metalness: 0.78 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x16221e, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.65 });

  // Outer door surround frame bridging the corridor cell width
  const sideW = Math.max(0.16, (CELL - 1.18) * 0.5);
  for (const dir of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(sideW, 2.95, 0.24), frameMat);
    pillar.position.set(dir * (0.59 + sideW * 0.5), 1.475, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);
  }
  const header = new THREE.Mesh(new THREE.BoxGeometry(CELL, 0.58, 0.24), frameMat);
  header.position.set(0, 2.71, 0);
  header.castShadow = true;
  group.add(header);

  // Hinged swinging steel door leaf (hinge on left side x = -0.58)
  const pivot = new THREE.Group();
  pivot.position.set(-0.58, 0, 0);
  group.add(pivot);

  const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.16, 2.4, 0.08), doorMat);
  leaf.position.set(0.58, 1.2, 0);
  leaf.castShadow = true;
  leaf.receiveShadow = true;
  pivot.add(leaf);

  // Narrow wired-glass viewport window + panic push bars on both sides
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.52, 0.095), glassMat);
  win.position.set(0.76, 1.56, 0);
  pivot.add(win);

  for (const zSide of [-0.065, 0.065]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.065, 0.04), barMat);
    bar.position.set(0.58, 1.05, zSide);
    pivot.add(bar);
  }

  return { group, pivot, doorMat };
}

/* Wall-mounted emergency electrical breaker box (uses emissive halo instead of extra PointLight) */
export function createBreakerBox(softGlowTex) {
  const group = new THREE.Group();
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x3b423b, roughness: 0.58, metalness: 0.62 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x161814, roughness: 0.7 });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xc93b2e, roughness: 0.45, metalness: 0.35 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.74, 0.16), boxMat);
  body.receiveShadow = true;
  group.add(body);

  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.03), darkMat);
  panel.position.set(0, -0.02, 0.08);
  group.add(panel);

  const lampMat = new THREE.MeshBasicMaterial({ color: 0x4bffb0 });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), lampMat);
  lamp.position.set(-0.14, 0.25, 0.095);
  group.add(lamp);

  const haloMat = new THREE.MeshBasicMaterial({
    map: softGlowTex,
    color: 0x4bffb0,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), haloMat);
  halo.position.set(-0.14, 0.25, 0.145);
  group.add(halo);

  // Pullable lever pivot
  const lever = new THREE.Group();
  lever.position.set(0.14, 0.06, 0.09);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 8), darkMat);
  arm.position.set(0, 0.1, 0.04);
  arm.rotation.x = 0.3;
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.045), handleMat);
  grip.position.set(0, 0.21, 0.08);
  lever.add(arm, grip);
  group.add(lever);

  return { group, lever, lampMat, haloMat };
}

/* Iconic Backrooms Almond Water bottle pickup (heals HP, clears fear, grants adrenaline sprint) */
export function createAlmondWaterPickup(softGlowTex) {
  const group = new THREE.Group();
  const bottleMat = new THREE.MeshStandardMaterial({
    color: 0xa8e6ff,
    emissive: 0x164a5c,
    emissiveIntensity: 0.55,
    roughness: 0.16,
    metalness: 0.12,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.3, metalness: 0.7 });
  const labelMat = new THREE.MeshStandardMaterial({ color: 0xe8e1c5, roughness: 0.7 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.22, 12), bottleMat);
  body.position.y = 0.24;
  group.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.064, 0.08, 12), bottleMat);
  neck.position.y = 0.39;
  group.add(neck);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 10), capMat);
  cap.position.y = 0.445;
  group.add(cap);
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.071, 0.073, 0.085, 12, 1, true), labelMat);
  label.position.y = 0.23;
  group.add(label);

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.7),
    new THREE.MeshBasicMaterial({
      map: softGlowTex,
      color: 0x6ae2ff,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.025;
  group.add(glow);
  return group;
}

/* Throwable chemical glowstick mesh (uses shared pre-allocated PointLight pool to avoid shader stalls!) */
export function createGlowstickMesh(colorHex = 0x52ffbb, softGlowTex = null) {
  const group = new THREE.Group();
  const tubeMat = new THREE.MeshBasicMaterial({ color: colorHex });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x161816, roughness: 0.6 });

  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.24, 8), tubeMat);
  tube.rotation.z = Math.PI / 2;
  group.add(tube);

  for (const x of [-0.125, 0.125]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.025, 8), capMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.x = x;
    group.add(cap);
  }

  if (softGlowTex) {
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({
        map: softGlowTex,
        color: colorHex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.015;
    group.add(glow);
  }
  return { group };
}

/* Collectible survivor archive dossier/cassette note on the carpet */
export function createArchiveNotePickup(softGlowTex) {
  const group = new THREE.Group();
  const folderMat = new THREE.MeshStandardMaterial({
    color: 0xd9c88c,
    emissive: 0x3b3114,
    emissiveIntensity: 0.5,
    roughness: 0.85,
  });
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0x22231e, roughness: 0.5, metalness: 0.3 });

  const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.018, 0.36), folderMat);
  sheet.position.y = 0.03;
  sheet.rotation.y = 0.25;
  group.add(sheet);

  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.026, 0.09), tapeMat);
  tape.position.set(0.04, 0.052, -0.02);
  tape.rotation.y = -0.3;
  group.add(tape);

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.72),
    new THREE.MeshBasicMaterial({
      map: softGlowTex,
      color: 0xffe082,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.018;
  group.add(glow);
  return group;
}

/* Industrial reinforced Level 0 exit door with hazard threshold, glowing EXIT box, and 3 rescue lamps */
export function buildIndustrialExit(world, exit, approach, CELL, GOAL) {
  const portal = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x625a41, metalness: 0.65, roughness: 0.45 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x22231c, metalness: 0.72, roughness: 0.42 });

  for (const x of [-0.62, 0.62]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.62, 0.24), frameMat);
    post.position.set(x, 1.31, 0);
    post.castShadow = true;
    post.receiveShadow = true;
    portal.add(post);
  }
  const header = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 0.26), frameMat);
  header.position.set(0, 2.58, 0);
  header.castShadow = true;
  portal.add(header);

  const hazardTex = createHazardTexture();
  const threshold = new THREE.Mesh(
    new THREE.BoxGeometry(1.38, 0.055, 0.42),
    new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.65, metalness: 0.2 })
  );
  threshold.position.set(0, 0.028, 0.08);
  threshold.receiveShadow = true;
  portal.add(threshold);

  // Dark glowing void behind the door
  const voidPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.12, 2.46),
    new THREE.MeshBasicMaterial({ color: 0x061b13, side: THREE.DoubleSide })
  );
  voidPlane.position.set(0, 1.24, -0.1);
  portal.add(voidPlane);

  const exitEdges = [];
  for (const x of [-0.53, 0.53]) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x3a4435 });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 2.38, 0.028), mat);
    strip.position.set(x, 1.24, 0.125);
    portal.add(strip);
    exitEdges.push(mat);
  }

  // Sliding heavy steel shutter door
  const exitDoor = new THREE.Group();
  portal.add(exitDoor);

  const exitMaterial = new THREE.MeshStandardMaterial({
    color: 0x262920,
    emissive: 0x16170d,
    emissiveIntensity: 0.22,
    metalness: 0.45,
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  const panel = new THREE.Mesh(new THREE.BoxGeometry(1.08, 2.44, 0.07), exitMaterial);
  panel.position.set(0, 1.24, 0.02);
  panel.castShadow = true;
  panel.receiveShadow = true;
  exitDoor.add(panel);

  // Industrial reinforcement ribs on door
  for (const y of [0.45, 1.22, 1.95]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.06, 0.095), darkMetal);
    rib.position.set(0, y, 0.03);
    exitDoor.add(rib);
  }
  const pushBar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.065, 0.09), frameMat);
  pushBar.position.set(0, 1.04, 0.09);
  exitDoor.add(pushBar);

  // Illuminated vintage EXIT lightbox mounted above header
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 256;
  signCanvas.height = 88;
  const g = signCanvas.getContext('2d');
  g.fillStyle = '#0e130c';
  g.fillRect(0, 0, 256, 88);
  g.strokeStyle = '#9b8d59';
  g.lineWidth = 4;
  g.strokeRect(5, 5, 246, 78);
  g.fillStyle = '#fff5cf';
  g.font = '900 54px Consolas, monospace';
  g.textAlign = 'center';
  g.fillText('EXIT', 128, 63);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const exitSignMaterial = new THREE.MeshBasicMaterial({ map: signTex, color: 0xbba86e, side: THREE.DoubleSide });

  const signBox = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.34, 0.14), darkMetal);
  signBox.position.set(0, 2.74, 0.12);
  portal.add(signBox);
  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.28), exitSignMaterial);
  signFace.position.set(0, 2.74, 0.195);
  portal.add(signFace);

  // Three rescue indicator lamps mounted on the header
  const exitIndicators = [];
  for (let i = 0; i < GOAL; i++) {
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 10), darkMetal);
    socket.rotation.x = Math.PI / 2;
    socket.position.set((i - 1) * 0.26, 2.55, 0.13);
    portal.add(socket);

    const lampMat = new THREE.MeshBasicMaterial({ color: 0x5c4829 });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), lampMat);
    lamp.position.set((i - 1) * 0.26, 2.55, 0.16);
    portal.add(lamp);
    exitIndicators.push(lampMat);
  }

  if (approach) {
    portal.rotation.y = Math.atan2(approach[0] - exit.x, approach[1] - exit.z);
    portal.position.set((exit.x - (approach[0] - exit.x) * 0.12) * CELL, 0, (exit.z - (approach[1] - exit.z) * 0.12) * CELL);
  } else {
    portal.position.set(exit.x * CELL, 0, exit.z * CELL);
  }
  portal.scale.x = 1.18;
  world.add(portal);

  const exitLight = new THREE.PointLight(0xd9a855, 2.8, 5.5, 1.8);
  exitLight.position.set(exit.x * CELL, 2.1, exit.z * CELL);
  world.add(exitLight);

  return { portal, exitDoor, exitMaterial, exitSignMaterial, exitEdges, exitIndicators, exitLight, voidPlane };
}

/* Build complete Level 0 architecture: walls, distinct freestanding pillars, doorway arches, vents, props, lights */
export function buildLevelArchitecture(world, grid, N, CELL, rng, exit) {
  const wallMat = createWallMaterial();
  const pillarMat = createPillarMaterial(wallMat);
  const floorMat = createFloorMaterial(N / 2.2);
  const ceilMat = createCeilingMaterial(N / 2.2);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(N * CELL, N * CELL), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(((N - 1) * CELL) / 2, 0, ((N - 1) * CELL) / 2);
  floor.receiveShadow = true;
  world.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(N * CELL, N * CELL), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(((N - 1) * CELL) / 2, 3, ((N - 1) * CELL) / 2);
  world.add(ceiling);

  const isWall = (x, z) => x < 0 || z < 0 || x >= N || z >= N || grid[z][x] === 1;
  const isFloor = (x, z) => x >= 0 && z >= 0 && x < N && z < N && grid[z][x] === 0;

  // Separate solid walls from freestanding 1x1 interior columns/pillars for true Backrooms hall architecture
  const wallCells = [];
  const exposedWallCells = [];
  const pillarCells = [];

  for (let z = 0; z < N; z++) {
    for (let x = 0; x < N; x++) {
      if (!grid[z][x]) continue;
      const nFloor = isFloor(x, z - 1);
      const sFloor = isFloor(x, z + 1);
      const wFloor = isFloor(x - 1, z);
      const eFloor = isFloor(x + 1, z);
      const floorCount = (nFloor ? 1 : 0) + (sFloor ? 1 : 0) + (wFloor ? 1 : 0) + (eFloor ? 1 : 0);

      if (x > 0 && z > 0 && x < N - 1 && z < N - 1 && floorCount === 4) {
        pillarCells.push([x, z]);
      } else {
        wallCells.push([x, z]);
        if (floorCount > 0) exposedWallCells.push([x, z]);
      }
    }
  }

  const dummy = new THREE.Object3D();

  // Main walls (receive + cast shadows for flashlight silhouettes)
  const wallMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL, 3, CELL), wallMat, Math.max(1, wallCells.length));
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  wallCells.forEach(([x, z], i) => {
    dummy.position.set(x * CELL, 1.5, z * CELL);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    wallMesh.setMatrixAt(i, dummy.matrix);
  });
  wallMesh.instanceMatrix.needsUpdate = true;
  world.add(wallMesh);

  const trimMat = new THREE.MeshStandardMaterial({ color: 0x35301c, roughness: 0.72, metalness: 0.18 });

  // Freestanding pillars with recessed plinths & capitals
  let pillarMesh = null;
  if (pillarCells.length) {
    const pW = CELL * 0.72;
    pillarMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(pW, 3, pW), pillarMat, pillarCells.length);
    pillarMesh.castShadow = true;
    pillarMesh.receiveShadow = true;
    const pBase = new THREE.InstancedMesh(new THREE.BoxGeometry(pW + 0.12, 0.2, pW + 0.12), trimMat, pillarCells.length);
    const pCap = new THREE.InstancedMesh(new THREE.BoxGeometry(pW + 0.14, 0.14, pW + 0.14), trimMat, pillarCells.length);
    pillarCells.forEach(([x, z], i) => {
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(x * CELL, 1.5, z * CELL);
      dummy.updateMatrix();
      pillarMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x * CELL, 0.1, z * CELL);
      dummy.updateMatrix();
      pBase.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x * CELL, 2.93, z * CELL);
      dummy.updateMatrix();
      pCap.setMatrixAt(i, dummy.matrix);
    });
    pillarMesh.instanceMatrix.needsUpdate = true;
    pBase.instanceMatrix.needsUpdate = true;
    pCap.instanceMatrix.needsUpdate = true;
    world.add(pillarMesh, pBase, pCap);
  }

  // Baseboards & crown molding around exposed walls
  if (exposedWallCells.length) {
    const baseboard = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL + 0.04, 0.15, CELL + 0.04), trimMat, exposedWallCells.length);
    const crown = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL + 0.035, 0.08, CELL + 0.035), trimMat, exposedWallCells.length);
    exposedWallCells.forEach(([x, z], i) => {
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(x * CELL, 0.075, z * CELL);
      dummy.updateMatrix();
      baseboard.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x * CELL, 2.96, z * CELL);
      dummy.updateMatrix();
      crown.setMatrixAt(i, dummy.matrix);
    });
    baseboard.instanceMatrix.needsUpdate = true;
    crown.instanceMatrix.needsUpdate = true;
    world.add(baseboard, crown);
  }

  // Doorway Archways (overhead header beams + slim side jambs at corridor transitions)
  const arches = [];
  for (let z = 2; z < N - 2; z++) {
    for (let x = 2; x < N - 2; x++) {
      if (!isFloor(x, z)) continue;
      if (exit && x === exit.x && z === exit.z) continue;
      const lrWalls = isWall(x - 1, z) && isWall(x + 1, z) && isFloor(x, z - 1) && isFloor(x, z + 1);
      const fbWalls = isWall(x, z - 1) && isWall(x, z + 1) && isFloor(x - 1, z) && isFloor(x + 1, z);
      if ((lrWalls || fbWalls) && rng() < 0.2 && arches.length < 18) {
        arches.push({ x, z, rotY: fbWalls ? Math.PI / 2 : 0 });
      }
    }
  }
  if (arches.length) {
    const beamMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL, 0.44, 0.24), wallMat, arches.length);
    beamMesh.castShadow = true;
    const beamTrim = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL, 0.06, 0.28), trimMat, arches.length);
    arches.forEach((a, i) => {
      dummy.rotation.set(0, a.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(a.x * CELL, 2.78, a.z * CELL);
      dummy.updateMatrix();
      beamMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(a.x * CELL, 2.55, a.z * CELL);
      dummy.updateMatrix();
      beamTrim.setMatrixAt(i, dummy.matrix);
    });
    beamMesh.instanceMatrix.needsUpdate = true;
    beamTrim.instanceMatrix.needsUpdate = true;
    world.add(beamMesh, beamTrim);
  }

  // Environmental Storytelling Props: air vents, electrical outlets, wet puddles, papers, caution signs, broken ceilings
  const outlets = [];
  const vents = [];
  const puddles = [];
  const papers = [];
  const cautionSigns = [];
  const brokenCeilings = [];

  for (let z = 1; z < N - 1; z++) {
    for (let x = 1; x < N - 1; x++) {
      if (!isFloor(x, z)) continue;
      if (exit && x === exit.x && z === exit.z) continue;

      const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => grid[z + dz][x + dx] === 1);
      if (sides.length) {
        if (rng() < 0.13 && outlets.length < 44) {
          const [dx, dz] = sides[Math.floor(rng() * sides.length)];
          outlets.push({ x, z, dx, dz });
        }
        if (rng() < 0.07 && vents.length < 18) {
          const [dx, dz] = sides[Math.floor(rng() * sides.length)];
          vents.push({ x, z, dx, dz });
        }
        if (rng() < 0.026 && cautionSigns.length < 5 && !(x === 1 && z === 1)) {
          const [dx, dz] = sides[Math.floor(rng() * sides.length)];
          cautionSigns.push({ x, z, dx, dz });
        }
      }
      if (rng() < 0.075 && puddles.length < 24) {
        puddles.push({
          x: (x + (rng() - 0.5) * 0.44) * CELL,
          z: (z + (rng() - 0.5) * 0.44) * CELL,
          sx: 0.45 + rng() * 0.7,
          sz: 0.4 + rng() * 0.6,
          rot: rng() * Math.PI,
        });
      }
      if (rng() < 0.06 && papers.length < 26) {
        papers.push({
          x: (x + (rng() - 0.5) * 0.55) * CELL,
          z: (z + (rng() - 0.5) * 0.55) * CELL,
          rot: rng() * Math.PI * 2,
        });
      }
      if (rng() < 0.032 && brokenCeilings.length < 9 && !(x === 1 && z === 1)) {
        brokenCeilings.push({ x: x * CELL, z: z * CELL });
      }
    }
  }

  if (outlets.length) {
    const outletMat = new THREE.MeshStandardMaterial({ color: 0xb2a882, roughness: 0.62, metalness: 0.15 });
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.16, 0.025), outletMat, outlets.length);
    outlets.forEach((o, i) => {
      dummy.position.set((o.x + o.dx * 0.5) * CELL - o.dx * 0.015, 0.34, (o.z + o.dz * 0.5) * CELL - o.dz * 0.015);
      dummy.rotation.set(0, Math.atan2(-o.dx, -o.dz), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    world.add(mesh);
  }

  if (vents.length) {
    const ventMat = new THREE.MeshStandardMaterial({ map: createVentTexture(), roughness: 0.55, metalness: 0.55 });
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.28, 0.03), ventMat, vents.length);
    vents.forEach((v, i) => {
      dummy.position.set((v.x + v.dx * 0.5) * CELL - v.dx * 0.018, 2.48, (v.z + v.dz * 0.5) * CELL - v.dz * 0.018);
      dummy.rotation.set(0, Math.atan2(-v.dx, -v.dz), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    world.add(mesh);
  }

  if (puddles.length) {
    const puddleMat = new THREE.MeshStandardMaterial({
      color: 0x16150c,
      roughness: 0.05,
      metalness: 0.45,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    const mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.56, 16), puddleMat, puddles.length);
    puddles.forEach((p, i) => {
      dummy.position.set(p.x, 0.006, p.z);
      dummy.rotation.set(-Math.PI / 2, 0, p.rot);
      dummy.scale.set(p.sx, p.sz, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    world.add(mesh);
  }

  if (papers.length) {
    const paperMat = new THREE.MeshStandardMaterial({ map: createPaperTexture(), roughness: 0.9, side: THREE.DoubleSide });
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.24, 0.32), paperMat, papers.length);
    papers.forEach((p, i) => {
      dummy.position.set(p.x, 0.008, p.z);
      dummy.rotation.set(-Math.PI / 2, 0, p.rot);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    world.add(mesh);
  }

  // Yellow Wet Floor A-frame caution signs tucked along walls
  if (cautionSigns.length) {
    const signMat = new THREE.MeshStandardMaterial({ map: createCautionTexture(), roughness: 0.55, metalness: 0.08 });
    for (const s of cautionSigns) {
      const signGroup = new THREE.Group();
      const boardA = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.58, 0.02), signMat);
      boardA.position.set(0, 0.28, 0.09);
      boardA.rotation.x = -0.24;
      const boardB = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.58, 0.02), signMat);
      boardB.position.set(0, 0.28, -0.09);
      boardB.rotation.x = 0.24;
      signGroup.add(boardA, boardB);
      signGroup.position.set((s.x + s.dx * 0.34) * CELL, 0, (s.z + s.dz * 0.34) * CELL);
      signGroup.rotation.y = Math.atan2(-s.dx, -s.dz) + (rng() - 0.5) * 0.5;
      world.add(signGroup);
    }
  }

  // Broken ceiling gaps with dangling wires
  if (brokenCeilings.length) {
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x040403 });
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x161614, roughness: 0.8 });
    const tileMat = new THREE.MeshStandardMaterial({ color: 0x76725e, roughness: 0.92 });
    for (const b of brokenCeilings) {
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), holeMat);
      hole.rotation.x = Math.PI / 2;
      hole.position.set(b.x, 2.986, b.z);
      world.add(hole);

      const tiltedTile = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.025, 0.72), tileMat);
      tiltedTile.position.set(b.x + 0.16, 2.86, b.z - 0.1);
      tiltedTile.rotation.set(0.26, 0.18, -0.32);
      world.add(tiltedTile);

      for (let w = 0; w < 2; w++) {
        const len = 0.55 + rng() * 0.6;
        const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, len, 5), wireMat);
        wire.position.set(b.x + (w - 0.5) * 0.24, 2.98 - len * 0.5, b.z + (rng() - 0.5) * 0.2);
        wire.rotation.set((rng() - 0.5) * 0.24, 0, (rng() - 0.5) * 0.24);
        world.add(wire);
      }
    }
  }

  // Fluorescent ceiling fixtures + a compact pool of 4 reusable PointLights that dynamically track nearest fixtures
  const fluorescents = [];
  let fixtureCount = 0;
  for (let z = 1; z < N - 1; z++) {
    for (let x = 1; x < N - 1; x++) {
      if (!grid[z][x] && (x + z * 3) % 11 === 0 && fixtureCount < 32) {
        const { group, panel } = createFluorescentFixture(CELL);
        group.position.set(x * CELL, 2.97, z * CELL);
        world.add(group);
        fluorescents.push({
          xWorld: x * CELL,
          zWorld: z * CELL,
          panel,
          phase: rng() * 10,
          faulty: fixtureCount % 4 === 0,
        });
        fixtureCount++;
      }
    }
  }
  const ceilingLightPool = [];
  for (let i = 0; i < 4; i++) {
    const light = new THREE.PointLight(0xffeaa8, 6.4, 15.5, 1.38);
    light.position.set(0, 2.66, 0);
    world.add(light);
    ceilingLightPool.push(light);
  }

  const wallRayTargets = pillarMesh ? [wallMesh, pillarMesh] : [wallMesh];
  return { wallMesh, wallRayTargets, fluorescents, ceilingLightPool };
}

/* Build a dedicated live 3D Backrooms Level 0 corridor showcase for the cinematic Lobby background */
export function buildMenuShowcase(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const wallMat = createWallMaterial();
  const pillarMat = createPillarMaterial(wallMat);
  const floorMat = createFloorMaterial(6);
  const ceilMat = createCeilingMaterial(6);
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x35301c, roughness: 0.72, metalness: 0.18 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 34), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -10);
  floor.receiveShadow = true;
  group.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(24, 34), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 3, -10);
  group.add(ceiling);

  // Side walls & receding partition dividers
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3, 34), wallMat);
  leftWall.position.set(-4.2, 1.5, -10);
  leftWall.receiveShadow = true;
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3, 34), wallMat);
  rightWall.position.set(4.2, 1.5, -10);
  rightWall.receiveShadow = true;
  group.add(leftWall, rightWall);

  // Partition walls creating classic liminal depth & side doorways
  const partitions = [
    [-2.4, -5.5, 3.2, 0.35],
    [2.5, -9.2, 3.0, 0.35],
    [-2.2, -13.5, 3.6, 0.35],
    [2.2, -17.5, 3.4, 0.35],
  ];
  for (const [x, z, w, d] of partitions) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), wallMat);
    p.position.set(x, 1.5, z);
    p.castShadow = true;
    p.receiveShadow = true;
    group.add(p);
  }

  // Overhead doorway beams & freestanding columns
  for (let z = -3.2; z >= -20; z -= 4.2) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.42, 0.25), wallMat);
    beam.position.set(0, 2.79, z);
    group.add(beam);

    for (const side of [-1.8, 1.8]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 3, 0.75), pillarMat);
      pillar.position.set(side, 1.5, z);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      group.add(pillar);

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.18, 0.86), trimMat);
      base.position.set(side, 0.09, z);
      group.add(base);
    }
  }

  // Wet reflection puddle in foreground + caution sign
  const puddle = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 20),
    new THREE.MeshStandardMaterial({ color: 0x15140c, roughness: 0.05, metalness: 0.45, transparent: true, opacity: 0.6 })
  );
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(0.5, 0.008, -4.6);
  group.add(puddle);

  const signMat = new THREE.MeshStandardMaterial({ map: createCautionTexture(), roughness: 0.55 });
  const signGroup = new THREE.Group();
  const sA = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.62, 0.02), signMat);
  sA.position.set(0, 0.3, 0.09); sA.rotation.x = -0.24;
  const sB = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.62, 0.02), signMat);
  sB.position.set(0, 0.3, -0.09); sB.rotation.x = 0.24;
  signGroup.add(sA, sB);
  signGroup.position.set(1.15, 0, -3.7);
  signGroup.rotation.y = -0.45;
  group.add(signGroup);

  // Receding fluorescent lamps (middle one flickers ominously)
  const lamps = [];
  for (let i = 0; i < 5; i++) {
    const z = -2.2 - i * 4.2;
    const { group: fix, panel } = createFluorescentFixture(2.0);
    fix.position.set(0, 2.97, z);
    group.add(fix);
    const light = new THREE.PointLight(0xffe49e, i === 0 ? 5.2 : 4.2, 11, 1.8);
    light.position.set(0, 2.65, z);
    group.add(light);
    lamps.push({ light, panel, faulty: i === 1 || i === 3, phase: i * 2.3 });
  }

  // Distant eerie red eyes peeking out from behind a deep pillar
  const shadowEyes = new THREE.Group();
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2820 });
  for (const sx of [-0.11, 0.11]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), eyeMat);
    e.position.set(sx, 0, 0);
    shadowEyes.add(e);
  }
  shadowEyes.position.set(-1.38, 1.08, -11.4);
  group.add(shadowEyes);

  return {
    group,
    update(elapsed, camera) {
      camera.position.set(
        Math.sin(elapsed * 0.22) * 0.38,
        1.22 + Math.sin(elapsed * 0.55) * 0.04,
        1.1 - Math.sin(elapsed * 0.14) * 0.85
      );
      camera.rotation.set(
        Math.sin(elapsed * 0.3) * 0.015,
        Math.sin(elapsed * 0.18) * 0.06,
        Math.cos(elapsed * 0.25) * 0.008,
        'YXZ'
      );
      for (const l of lamps) {
        const flick = l.faulty && (Math.sin(elapsed * 18 + l.phase) > 0.88 || Math.sin(elapsed * 37 + l.phase) > 0.96);
        l.light.intensity = flick ? 0.15 : 4.5 + Math.sin(elapsed * 2.5 + l.phase) * 0.3;
        l.panel.material.color.setHex(flick ? 0x24261c : 0xeae0a6);
      }
      // Subtle peeking eyes appear intermittently in the dark fog
      const peek = Math.sin(elapsed * 0.45);
      shadowEyes.visible = peek > 0.42;
      shadowEyes.position.x = -1.55 + Math.max(0, peek - 0.42) * 0.45;
    },
    dispose() {
      scene.remove(group);
      const geos = new Set(), mats = new Set();
      group.traverse(o => {
        if (o.geometry) geos.add(o.geometry);
        if (o.material) mats.add(o.material);
      });
      geos.forEach(g => g.dispose());
      mats.forEach(m => {
        if (m.map) m.map.dispose();
        if (m.normalMap) m.normalMap.dispose();
        if (m.roughnessMap) m.roughnessMap.dispose();
        m.dispose();
      });
    },
  };
}
