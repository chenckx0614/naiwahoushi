import * as THREE from 'three';

function makeSeeded(seed) {
  let s = seed >>> 0;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

function makeCanvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')];
}

/* Convert a grayscale height canvas into a true tangent-space RGB normal map via Sobel filter */
function heightToNormalCanvas(heightCanvas, strength = 2.4) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const [outC, outCtx] = makeCanvas(w);
  outC.height = h;
  const out = outCtx.createImageData(w, h);
  const dst = out.data;

  const sample = (x, y) => {
    const cx = (x + w) % w;
    const cy = (y + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen; ny *= invLen; nz *= invLen;

      const i = (y * w + x) * 4;
      dst[i] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  outCtx.putImageData(out, 0, 0);
  return outC;
}

function toTexture(canvas, { srgb = true, repeatX = 1, repeatY = 1 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* Classic Backrooms Level 0 damp yellow wallpaper with Sobel normal map, baked AO, seams & mold */
export function createWallMaterial() {
  const size = 512;
  const rng = makeSeeded(741907);
  const [albedoC, g] = makeCanvas(size);
  const [heightC, hg] = makeCanvas(size);
  const [roughC, rg] = makeCanvas(size);

  g.fillStyle = '#a49354';
  g.fillRect(0, 0, size, size);
  hg.fillStyle = '#808080';
  hg.fillRect(0, 0, size, size);
  rg.fillStyle = '#dcdcdc';
  rg.fillRect(0, 0, size, size);

  // Subtle vertical rib bands + iconic Level 0 chevron/arrow damask motif
  const colW = 64;
  for (let x = 0; x < size; x += colW) {
    g.fillStyle = 'rgba(72,61,28,0.16)';
    g.fillRect(x, 0, 12, size);
    g.fillStyle = 'rgba(225,210,142,0.11)';
    g.fillRect(x + 12, 0, 5, size);
    hg.fillStyle = '#989898';
    hg.fillRect(x + 12, 0, 5, size);

    for (let y = 14; y < size - 68; y += 64) {
      const cx = x + colW * 0.54;
      g.strokeStyle = 'rgba(74,62,28,0.25)';
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(cx, y);
      g.lineTo(cx + 13, y + 18);
      g.lineTo(cx, y + 36);
      g.lineTo(cx - 13, y + 18);
      g.closePath();
      g.stroke();

      g.beginPath();
      g.moveTo(cx, y + 6);
      g.lineTo(cx, y + 30);
      g.moveTo(cx - 6, y + 18);
      g.lineTo(cx + 6, y + 18);
      g.stroke();

      hg.strokeStyle = '#bcbcbc';
      hg.lineWidth = 2.5;
      hg.beginPath();
      hg.moveTo(cx, y);
      hg.lineTo(cx + 13, y + 18);
      hg.lineTo(cx, y + 36);
      hg.lineTo(cx - 13, y + 18);
      hg.closePath();
      hg.stroke();
    }
  }

  // Wallpaper seams & slight lifting edge
  for (let x = 0; x < size; x += 256) {
    g.fillStyle = 'rgba(26,22,10,0.42)';
    g.fillRect(x, 0, 3, size);
    g.fillStyle = 'rgba(228,215,152,0.14)';
    g.fillRect(x + 3, 0, 2, size);
    hg.fillStyle = '#202020';
    hg.fillRect(x, 0, 3, size);
    hg.fillStyle = '#b0b0b0';
    hg.fillRect(x + 3, 0, 2, size);
  }

  // Fine plaster/paper texture noise
  for (let i = 0; i < 18000; i++) {
    const v = Math.floor(rng() * 255);
    const x = rng() * size, y = rng() * size;
    g.fillStyle = `rgba(${v},${v},${Math.floor(v * 0.78)},0.042)`;
    g.fillRect(x, y, 2, 1);
    hg.fillStyle = `rgba(${v},${v},${v},0.09)`;
    hg.fillRect(x, y, 2, 2);
  }

  // Baked vertical ambient occlusion + rising damp/mold stain at bottom
  const topAO = g.createLinearGradient(0, 0, 0, 88);
  topAO.addColorStop(0, 'rgba(14,13,7,0.62)');
  topAO.addColorStop(1, 'rgba(14,13,7,0)');
  g.fillStyle = topAO;
  g.fillRect(0, 0, size, 88);

  const botAO = g.createLinearGradient(0, size * 0.64, 0, size);
  botAO.addColorStop(0, 'rgba(22,19,9,0)');
  botAO.addColorStop(0.55, 'rgba(26,22,11,0.38)');
  botAO.addColorStop(1, 'rgba(11,10,5,0.82)');
  g.fillStyle = botAO;
  g.fillRect(0, size * 0.64, size, size * 0.36);

  // Organic damp water patches & vertical drip streaks
  for (let i = 0; i < 20; i++) {
    const bx = rng() * size;
    const by = size * (0.52 + rng() * 0.4);
    const br = 20 + rng() * 54;
    const grad = g.createRadialGradient(bx, by, 2, bx, by, br);
    grad.addColorStop(0, 'rgba(24,22,10,0.38)');
    grad.addColorStop(1, 'rgba(24,22,10,0)');
    g.fillStyle = grad;
    g.fillRect(bx - br, by - br, br * 2, br * 2);

    const rGrad = rg.createRadialGradient(bx, by, 2, bx, by, br);
    rGrad.addColorStop(0, 'rgba(72,72,72,0.75)');
    rGrad.addColorStop(1, 'rgba(220,220,220,0)');
    rg.fillStyle = rGrad;
    rg.fillRect(bx - br, by - br, br * 2, br * 2);
  }

  // Subtle painted baseboard band integrated into wall bottom
  g.fillStyle = '#484126';
  g.fillRect(0, size - 36, size, 36);
  g.fillStyle = '#221e10';
  g.fillRect(0, size - 38, size, 3);
  hg.fillStyle = '#e0e0e0';
  hg.fillRect(0, size - 36, size, 36);
  rg.fillStyle = '#888888';
  rg.fillRect(0, size - 36, size, 36);

  const normalC = heightToNormalCanvas(heightC, 2.8);
  return new THREE.MeshStandardMaterial({
    map: toTexture(albedoC),
    normalMap: toTexture(normalC, { srgb: false }),
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: toTexture(roughC, { srgb: false }),
    roughness: 0.92,
    metalness: 0.04,
  });
}

/* Slightly darker, reinforced concrete/wallpapered pillar material (shares maps with wall for speed) */
export function createPillarMaterial(wallMat) {
  if (wallMat) {
    const mat = wallMat.clone();
    mat.color = new THREE.Color(0xd2caa2);
    mat.roughness = 0.86;
    mat.userData.sharedTextures = true;
    return mat;
  }
  const mat = createWallMaterial();
  mat.color = new THREE.Color(0xd2caa2);
  mat.roughness = 0.86;
  return mat;
}

/* Moist dirty office carpet with woven normal relief & glistening wet patches */
export function createFloorMaterial(repeat) {
  const size = 512;
  const rng = makeSeeded(208391);
  const [albedoC, g] = makeCanvas(size);
  const [heightC, hg] = makeCanvas(size);
  const [roughC, rg] = makeCanvas(size);

  g.fillStyle = '#5c5234';
  g.fillRect(0, 0, size, size);
  hg.fillStyle = '#7e7e7e';
  hg.fillRect(0, 0, size, size);
  rg.fillStyle = '#f0f0f0';
  rg.fillRect(0, 0, size, size);

  // Subtle square commercial carpet tile seams
  g.strokeStyle = 'rgba(20,18,10,0.24)';
  g.lineWidth = 2;
  hg.strokeStyle = '#383838';
  hg.lineWidth = 2;
  for (let i = 0; i < size; i += 128) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, size); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(size, i); g.stroke();
    hg.beginPath(); hg.moveTo(i, 0); hg.lineTo(i, size); hg.stroke();
    hg.beginPath(); hg.moveTo(0, i); hg.lineTo(size, i); hg.stroke();
  }

  // Carpet weave ribs
  for (let y = 0; y < size; y += 3) {
    g.fillStyle = y % 6 === 0 ? 'rgba(22,19,10,0.18)' : 'rgba(136,122,76,0.09)';
    g.fillRect(0, y, size, 1);
    hg.fillStyle = y % 6 === 0 ? '#555555' : '#aaaaaa';
    hg.fillRect(0, y, size, 1);
  }

  for (let i = 0; i < 24000; i++) {
    const v = Math.floor(rng() * 215);
    const x = rng() * size, y = rng() * size;
    g.fillStyle = `rgba(${v},${Math.floor(v * 0.9)},${Math.floor(v * 0.56)},0.065)`;
    g.fillRect(x, y, 2, 2);
    hg.fillStyle = `rgba(${v},${v},${v},0.16)`;
    hg.fillRect(x, y, 2, 2);
  }

  // Soggy wet patches (dark albedo + shiny low roughness)
  for (let i = 0; i < 16; i++) {
    const x = rng() * size, y = rng() * size, r = 26 + rng() * 72;
    const grad = g.createRadialGradient(x, y, 4, x, y, r);
    grad.addColorStop(0, 'rgba(18,16,8,0.58)');
    grad.addColorStop(0.65, 'rgba(26,23,12,0.25)');
    grad.addColorStop(1, 'rgba(26,23,12,0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);

    const rGrad = rg.createRadialGradient(x, y, 4, x, y, r);
    rGrad.addColorStop(0, 'rgba(30,30,30,0.94)');
    rGrad.addColorStop(0.6, 'rgba(110,110,110,0.55)');
    rGrad.addColorStop(1, 'rgba(240,240,240,0)');
    rg.fillStyle = rGrad;
    rg.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const normalC = heightToNormalCanvas(heightC, 2.2);
  return new THREE.MeshStandardMaterial({
    map: toTexture(albedoC, { srgb: true, repeatX: repeat, repeatY: repeat }),
    normalMap: toTexture(normalC, { srgb: false, repeatX: repeat, repeatY: repeat }),
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: toTexture(roughC, { srgb: false, repeatX: repeat, repeatY: repeat }),
    roughness: 0.96,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
}

/* Acoustic suspended ceiling tiles with recessed T-bar grid normal map & leak stains */
export function createCeilingMaterial(repeat) {
  const size = 512;
  const rng = makeSeeded(319201);
  const [albedoC, g] = makeCanvas(size);
  const [heightC, hg] = makeCanvas(size);

  g.fillStyle = '#928f78';
  g.fillRect(0, 0, size, size);
  hg.fillStyle = '#969696';
  hg.fillRect(0, 0, size, size);

  for (let i = 0; i < 15000; i++) {
    const x = rng() * size, y = rng() * size;
    const dark = rng() < 0.36;
    g.fillStyle = dark ? 'rgba(32,31,24,0.25)' : 'rgba(210,206,184,0.08)';
    g.fillRect(x, y, dark ? 2 : 1, dark ? 2 : 1);
    if (dark) {
      hg.fillStyle = '#383838';
      hg.fillRect(x, y, 2, 2);
    }
  }

  for (let i = 0; i < 8; i++) {
    const x = rng() * size, y = rng() * size, r = 24 + rng() * 58;
    const grad = g.createRadialGradient(x, y, r * 0.2, x, y, r);
    grad.addColorStop(0, 'rgba(72,64,34,0.32)');
    grad.addColorStop(0.75, 'rgba(56,48,25,0.4)');
    grad.addColorStop(1, 'rgba(56,48,25,0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // T-bar grid (2x2 acoustic tiles)
  for (let i = 0; i < size; i += 256) {
    g.fillStyle = '#474538';
    g.fillRect(i, 0, 10, size);
    g.fillRect(0, i, size, 10);
    g.fillStyle = '#bcb8a1';
    g.fillRect(i + 3, 0, 3, size);
    g.fillRect(0, i + 3, size, 3);

    hg.fillStyle = '#202020';
    hg.fillRect(i, 0, 10, size);
    hg.fillRect(0, i, size, 10);
    hg.fillStyle = '#d4d4d4';
    hg.fillRect(i + 3, 0, 3, size);
    hg.fillRect(0, i + 3, size, 3);
  }

  const normalC = heightToNormalCanvas(heightC, 2.4);
  return new THREE.MeshStandardMaterial({
    map: toTexture(albedoC, { srgb: true, repeatX: repeat, repeatY: repeat }),
    normalMap: toTexture(normalC, { srgb: false, repeatX: repeat, repeatY: repeat }),
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.94,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
}

/* Soft radial glow sprite texture */
export function createSoftGlowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const [c, g] = makeCanvas(128);
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.42, inner.replace(/[\d.]+\)$/, '0.32)'));
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* Hazard stripe texture for industrial exit threshold */
export function createHazardTexture() {
  const [c, g] = makeCanvas(256);
  g.fillStyle = '#181812';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#c8a83b';
  for (let i = -256; i < 512; i += 48) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 24, 0);
    g.lineTo(i - 104, 256);
    g.lineTo(i - 128, 256);
    g.closePath();
    g.fill();
  }
  // Scuffing grime
  const rng = makeSeeded(5512);
  for (let i = 0; i < 2400; i++) {
    g.fillStyle = `rgba(12,12,8,${rng() * 0.35})`;
    g.fillRect(rng() * 256, rng() * 256, 4, 2);
  }
  return toTexture(c, { srgb: true, repeatX: 2, repeatY: 1 });
}

/* Unsettling wall anomaly decals revealed only after looking away */
export function createAnomalyMaterial(variant) {
  const [c, g] = makeCanvas(512);
  const rng = makeSeeded(9910 + variant * 137);
  g.clearRect(0, 0, 512, 512);

  if (variant % 3 === 0) {
    // Deep claw gouges + smeared warning message
    g.fillStyle = 'rgba(12,10,6,0.52)';
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.arc(256 + (rng() - 0.5) * 190, 256 + (rng() - 0.5) * 190, 48 + rng() * 58, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(18,8,6,0.92)';
    for (let s = 0; s < 5; s++) {
      g.lineWidth = 5 + rng() * 6;
      g.beginPath();
      const sx = 115 + s * 58;
      g.moveTo(sx, 68 + rng() * 32);
      g.bezierCurveTo(sx - 24, 200, sx + 18, 315, sx - 32, 452);
      g.stroke();
    }
    g.fillStyle = 'rgba(150,24,18,0.88)';
    g.font = 'bold 46px Consolas, "Microsoft YaHei", monospace';
    g.textAlign = 'center';
    g.fillText("DON'T TURN AROUND", 256, 228);
    g.font = 'bold 38px "Microsoft YaHei", sans-serif';
    g.fillText('它 就 在 身 后', 256, 296);
  } else if (variant % 3 === 1) {
    // Impossible painted-on black door with two faint glowing red eyes peering out
    g.fillStyle = 'rgba(7,7,5,0.92)';
    g.fillRect(92, 32, 328, 474);
    g.strokeStyle = 'rgba(94,84,48,0.88)';
    g.lineWidth = 14;
    g.strokeRect(92, 32, 328, 474);
    g.fillStyle = 'rgba(186,168,104,0.52)';
    g.beginPath();
    g.arc(366, 286, 12, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,60,48,0.85)';
    g.beginPath(); g.arc(234, 192, 5.5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(278, 192, 5.5, 0, Math.PI * 2); g.fill();
  } else {
    // Creeping black mold + desperate chalk tally marks
    const grad = g.createRadialGradient(256, 256, 14, 256, 256, 238);
    grad.addColorStop(0, 'rgba(9,9,6,0.88)');
    grad.addColorStop(0.65, 'rgba(16,14,9,0.48)');
    grad.addColorStop(1, 'rgba(16,14,9,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(222,206,152,0.68)';
    g.lineWidth = 4;
    for (let group = 0; group < 4; group++) {
      const gx = 104 + group * 82;
      const gy = 166 + (group % 2) * 114;
      for (let k = 0; k < 4; k++) {
        g.beginPath(); g.moveTo(gx + k * 12, gy); g.lineTo(gx + k * 12 - 3, gy + 60); g.stroke();
      }
      g.beginPath(); g.moveTo(gx - 8, gy + 50); g.lineTo(gx + 50, gy + 12); g.stroke();
    }
    g.fillStyle = 'rgba(218,200,140,0.62)';
    g.font = '700 28px Consolas, monospace';
    g.textAlign = 'center';
    g.fillText('TAPE 001 // NO WAY OUT', 256, 424);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    roughness: 0.88,
    metalness: 0.04,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
}

/* Scattered archive paper texture */
export function createPaperTexture() {
  const [c, g] = makeCanvas(128);
  g.fillStyle = '#c8be96';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(38,34,22,0.52)';
  for (let y = 20; y < 110; y += 11) {
    g.fillRect(14, y, 64 + ((y * 19) % 34), 3);
  }
  g.fillStyle = 'rgba(135,34,26,0.52)';
  g.fillRect(14, 10, 48, 5);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* Metal air vent louver texture */
export function createVentTexture() {
  const [c, g] = makeCanvas(128);
  g.fillStyle = '#2d2c24';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#6c6855';
  g.lineWidth = 8;
  g.strokeRect(4, 4, 120, 120);
  for (let y = 16; y < 114; y += 12) {
    g.fillStyle = '#0c0c09';
    g.fillRect(12, y, 104, 6);
    g.fillStyle = '#75705c';
    g.fillRect(12, y + 6, 104, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* Wet floor caution sign texture */
export function createCautionTexture() {
  const [c, g] = makeCanvas(128);
  g.fillStyle = '#c4a42e';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#1d1b11';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(64, 22);
  g.lineTo(106, 94);
  g.lineTo(22, 94);
  g.closePath();
  g.stroke();
  g.fillStyle = '#1d1b11';
  g.font = '900 44px Consolas, monospace';
  g.textAlign = 'center';
  g.fillText('!', 64, 84);
  g.font = '700 13px Consolas, monospace';
  g.fillText('LEVEL 0', 64, 115);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
