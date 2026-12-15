import * as THREE from 'three';
import { createSoftGlowTexture } from './textures.js';

/* First-person 3D handheld rig: left-hand metal flashlight + right-hand glass milk bottle */
export function createViewmodel(camera) {
  const root = new THREE.Group();
  camera.add(root);

  // --- Left hand: Vintage heavy metal flashlight ---
  const torchGroup = new THREE.Group();
  torchGroup.position.set(-0.27, -0.23, -0.36);
  torchGroup.rotation.set(0.06, 0.14, 0.05);

  const gunmetal = new THREE.MeshStandardMaterial({ color: 0x262825, roughness: 0.42, metalness: 0.78 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x141513, roughness: 0.9, metalness: 0.1 });
  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x4b483b, roughness: 0.35, metalness: 0.82 });
  const switchMat = new THREE.MeshStandardMaterial({ color: 0xb8352a, roughness: 0.5, metalness: 0.15 });
  const lensMat = new THREE.MeshBasicMaterial({ color: 0xfff2c2 });

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.24, 14), gunmetal);
  barrel.rotation.x = Math.PI / 2;
  torchGroup.add(barrel);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.025, 0.11, 14), gripMat);
  grip.rotation.x = Math.PI / 2;
  grip.position.z = 0.03;
  torchGroup.add(grip);

  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.025, 0.06, 14), bezelMat);
  head.rotation.x = Math.PI / 2;
  head.position.z = -0.14;
  torchGroup.add(head);

  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.033, 14), lensMat);
  lens.position.z = -0.171;
  lens.rotation.y = Math.PI;
  torchGroup.add(lens);

  const button = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.01, 0.022), switchMat);
  button.position.set(0, 0.025, -0.05);
  torchGroup.add(button);

  root.add(torchGroup);

  // --- Right hand: Glass milk bottle with dynamic milk fill level ---
  const bottleGroup = new THREE.Group();
  bottleGroup.position.set(0.27, -0.25, -0.38);
  bottleGroup.rotation.set(0.12, -0.18, 0.08);

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xdff2ec,
    transparent: true,
    opacity: 0.34,
    roughness: 0.1,
    metalness: 0.15,
    depthWrite: false,
  });
  const milkMat = new THREE.MeshStandardMaterial({
    color: 0xfffdf2,
    emissive: 0x3b382a,
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xb63329, roughness: 0.42, metalness: 0.18 });
  const labelMat = new THREE.MeshStandardMaterial({ color: 0x265845, roughness: 0.72 });

  const glassBody = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.15, 14), glassMat);
  bottleGroup.add(glassBody);

  const glassShoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.044, 0.046, 14), glassMat);
  glassShoulder.position.y = 0.098;
  bottleGroup.add(glassShoulder);

  const glassNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.035, 12), glassMat);
  glassNeck.position.y = 0.138;
  bottleGroup.add(glassNeck);

  const milkFill = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.043, 0.135, 14), milkMat);
  milkFill.position.y = -0.005;
  bottleGroup.add(milkFill);

  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.048, 0.052, 14, 1, true), labelMat);
  label.position.y = -0.004;
  bottleGroup.add(label);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 12), capMat);
  cap.position.y = 0.162;
  bottleGroup.add(cap);

  root.add(bottleGroup);

  let swayX = 0, swayY = 0;
  let throwAnim = 0;
  let clickAnim = 0;
  let sprintBlend = 0;
  let crouchBlend = 0;

  return {
    root,
    setVisible(visible) {
      root.visible = visible;
    },
    addLookSway(dx, dy) {
      swayX = Math.max(-0.045, Math.min(0.045, swayX - dx * 0.00018));
      swayY = Math.max(-0.035, Math.min(0.035, swayY + dy * 0.00018));
    },
    triggerThrow() {
      throwAnim = 1;
    },
    triggerTorchClick() {
      clickAnim = 1;
    },
    update(dt, elapsed, { moving, sprinting, crouching, flashlightOn, cranking = false, battery = 100, milk, maxMilk = 16 }) {
      const decay = Math.min(1, dt * 10);
      swayX += (0 - swayX) * decay;
      swayY += (0 - swayY) * decay;
      throwAnim = Math.max(0, throwAnim - dt * 3.4);
      clickAnim = Math.max(0, clickAnim - dt * 6.5);
      sprintBlend += ((sprinting ? 1 : 0) - sprintBlend) * Math.min(1, dt * 8);
      crouchBlend += ((crouching ? 1 : 0) - crouchBlend) * Math.min(1, dt * 8);

      const walkFreq = sprinting ? 13 : 8.5;
      const bobX = moving ? Math.cos(elapsed * walkFreq * 0.5) * (sprinting ? 0.022 : 0.01) : Math.sin(elapsed * 1.1) * 0.002;
      const bobY = moving ? Math.abs(Math.sin(elapsed * walkFreq * 0.5)) * (sprinting ? -0.024 : -0.012) : Math.sin(elapsed * 1.7) * 0.003;

      // Flashlight motion + switch press recoil + hand-crank recharge shake
      const clickKick = Math.sin(clickAnim * Math.PI) * 0.014;
      const crankX = cranking ? Math.sin(elapsed * 32) * 0.032 : 0;
      const crankY = cranking ? Math.cos(elapsed * 32) * 0.035 + 0.045 : 0;
      torchGroup.position.set(
        -0.27 + swayX + bobX + crouchBlend * 0.02 + crankX,
        -0.23 + swayY + bobY - sprintBlend * 0.045 - clickKick + crankY,
        -0.36 + sprintBlend * 0.04 + clickKick * 0.6
      );
      torchGroup.rotation.set(
        0.06 - sprintBlend * 0.24 - clickKick * 1.4 + (cranking ? Math.sin(elapsed * 32) * 0.22 : 0),
        0.14 + swayX * 1.8 + sprintBlend * 0.2 + (cranking ? 0.28 : 0),
        0.05 + bobX * 2.2 + (cranking ? Math.cos(elapsed * 32) * 0.35 : 0)
      );
      lensMat.color.setHex(flashlightOn && battery > 0 ? (battery < 20 ? 0xc49c48 : 0xfff4c6) : 0x22221b);

      // Milk bottle motion + dynamic liquid fill + snappy throw arc
      const throwArc = Math.sin(throwAnim * Math.PI);
      const fillRatio = Math.max(0, Math.min(1, milk / Math.max(1, maxMilk)));
      milkFill.visible = milk > 0;
      if (milk > 0) {
        const sy = Math.max(0.14, fillRatio);
        milkFill.scale.y = sy;
        milkFill.position.y = -0.072 + 0.0675 * sy;
      }

      bottleGroup.position.set(
        0.27 + swayX - bobX * 0.8 - throwArc * 0.09,
        -0.25 + swayY + bobY - sprintBlend * 0.05 + throwArc * 0.09,
        -0.38 + sprintBlend * 0.04 - throwArc * 0.14
      );
      bottleGroup.rotation.set(
        0.12 - sprintBlend * 0.22 - throwArc * 1.05,
        -0.18 + swayX * 1.8 - throwArc * 0.25,
        0.08 - bobX * 2.2 + throwArc * 0.35
      );
    },
  };
}

/* Floating atmospheric dust motes illuminated by flashlight & ceiling lamps */
export function createDustSystem(world, count = 150) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const spread = 10;
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * spread;
    positions[i * 3 + 1] = 0.15 + Math.random() * 2.65;
    positions[i * 3 + 2] = (Math.random() - 0.5) * spread;
    seeds[i] = Math.random() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    map: createSoftGlowTexture('rgba(255,244,205,0.88)', 'rgba(255,244,205,0)'),
    size: 0.085,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  world.add(points);

  return {
    update(dt, elapsed, camX, camZ, flashlightOn, blackout) {
      const arr = geo.attributes.position.array;
      const half = spread * 0.5;
      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        const s = seeds[i];
        arr[idx] += Math.sin(elapsed * 0.42 + s) * 0.075 * dt;
        arr[idx + 1] += Math.cos(elapsed * 0.33 + s * 1.7) * 0.048 * dt;
        arr[idx + 2] += Math.cos(elapsed * 0.38 + s * 0.9) * 0.075 * dt;

        if (arr[idx] - camX > half) arr[idx] -= spread;
        else if (arr[idx] - camX < -half) arr[idx] += spread;
        if (arr[idx + 2] - camZ > half) arr[idx + 2] -= spread;
        else if (arr[idx + 2] - camZ < -half) arr[idx + 2] += spread;
        if (arr[idx + 1] < 0.12) arr[idx + 1] = 2.78;
        else if (arr[idx + 1] > 2.82) arr[idx + 1] = 0.16;
      }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = blackout ? 0.07 : flashlightOn ? 0.36 : 0.17;
    },
  };
}

/* Pooled milk throw droplet stream + burst splash (zero per-shot Mesh/scene allocations) */
export function createMilkSplashSystem(world) {
  const POOL_SIZE = 48;
  const geo = new THREE.SphereGeometry(0.04, 5, 4);
  const mat = new THREE.MeshBasicMaterial({ color: 0xfffef4, transparent: true, opacity: 0.94 });
  const pool = [];
  for (let i = 0; i < POOL_SIZE; i++) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    world.add(mesh);
    pool.push({ mesh, vel: new THREE.Vector3(), life: 0, maxLife: 1, scale: 1, active: false });
  }
  let cursor = 0;
  const startVec = new THREE.Vector3();

  function spawn(pos, vx, vy, vz, life, scale = 1) {
    const d = pool[cursor];
    cursor = (cursor + 1) % POOL_SIZE;
    d.mesh.position.copy(pos);
    d.mesh.scale.setScalar(scale);
    d.mesh.visible = true;
    d.vel.set(vx, vy, vz);
    d.life = life;
    d.maxLife = life;
    d.scale = scale;
    d.active = true;
  }

  return {
    throwMilk(origin, direction, rightVec, hitPoint = null) {
      startVec.copy(origin)
        .addScaledVector(rightVec, 0.24)
        .addScaledVector(direction, 0.38);
      startVec.y -= 0.17;

      for (let i = 0; i < 16; i++) {
        const speed = 7.8 + Math.random() * 4.5;
        spawn(
          startVec,
          direction.x * speed + (Math.random() - 0.5) * 0.9,
          direction.y * speed + (Math.random() - 0.3) * 0.65 + 0.5,
          direction.z * speed + (Math.random() - 0.5) * 0.9,
          0.26 + Math.random() * 0.18,
          0.65 + Math.random() * 0.85
        );
      }

      if (hitPoint) {
        for (let i = 0; i < 18; i++) {
          spawn(
            hitPoint,
            (Math.random() - 0.5) * 3.8,
            0.85 + Math.random() * 2.6,
            (Math.random() - 0.5) * 3.8,
            0.34 + Math.random() * 0.26,
            0.8 + Math.random() * 1.0
          );
        }
      }
    },
    update(dt) {
      for (let i = 0; i < POOL_SIZE; i++) {
        const d = pool[i];
        if (!d.active) continue;
        d.life -= dt;
        if (d.life <= 0 || d.mesh.position.y <= 0.02) {
          d.active = false;
          d.mesh.visible = false;
          continue;
        }
        d.vel.y -= 9.8 * dt;
        d.mesh.position.addScaledVector(d.vel, dt);
        const ratio = d.life / d.maxLife;
        d.mesh.scale.setScalar(d.scale * (0.3 + ratio * 0.7));
      }
    },
  };
}
