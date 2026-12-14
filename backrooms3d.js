import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import naidanGlb from './.build/naidan.glb';
import naishuGlb from './.build/naishu.glb';
import { findShotTarget, MILK_RANGE } from './shot-target.js';
import { hearNoise, stunEnemy, stepEnemy } from './enemy-ai.js';
import { createGameAudio } from './game-audio.js';
import { walkDistances } from './walk-distance.js';
import { DIFFICULTIES, getDifficulty } from './difficulty.js';
import { createSoftGlowTexture, createAnomalyMaterial } from './src/textures.js';
import {
  buildLevelArchitecture,
  buildIndustrialExit,
  buildMenuShowcase,
  createMilkPickup,
  createBatteryPickup,
  createHidingLocker,
} from './src/level-builder.js';
import { createViewmodel, createDustSystem, createMilkSplashSystem } from './src/viewmodel.js';

const screen = document.getElementById('backrooms-screen');
const canvas = document.getElementById('br-cv');
const mask = document.getElementById('br-mask');
const scareOverlay = document.getElementById('br-scare');
const crosshair = document.getElementById('br-crosshair');
const sonarWave = document.getElementById('br-sonar-wave');
const flashlightButton = document.getElementById('br-flashlight');
const crouchButton = document.getElementById('br-crouch');
const sonarButton = document.getElementById('br-sonar-btn');
const crouchTouchBtn = document.getElementById('br-crouch-touch');
const interactTouchBtn = document.getElementById('br-e-touch');
const sonarTouchBtn = document.getElementById('br-q-touch');
const crankTouchBtn = document.getElementById('br-r-touch');

const N = 25;
const CELL = 2.15;
const STAND_EYE = 1.20;
const CROUCH_EYE = 0.74;
const PLAYER_RADIUS = 0.22;
const GOAL = 3;
const MAX_MILK = 18;
const RESCUE_DURATION = 1.65;

const ui = {
  hp: document.getElementById('br-hp'),
  hpBar: document.getElementById('br-hp-bar'),
  batt: document.getElementById('br-batt'),
  battBar: document.getElementById('br-batt-bar'),
  battWrap: document.getElementById('br-batt-wrap'),
  milk: document.getElementById('br-milk'),
  milkPips: document.getElementById('br-milk-pips'),
  stamina: document.getElementById('br-stamina'),
  staminaBar: document.getElementById('br-stamina-bar'),
  staminaWrap: document.getElementById('br-stamina-wrap'),
  rescuedDots: document.getElementById('br-rescued-dots'),
  objective: document.getElementById('br-objective'),
  clock: document.getElementById('br-clock'),
  diffBadge: document.getElementById('br-diff-badge'),
  micBars: document.getElementById('br-mic-bars'),
  interact: document.getElementById('br-interact'),
  interactText: document.getElementById('br-interact-text'),
  interactFill: document.getElementById('br-interact-fill'),
  toast: document.getElementById('br-toast'),
  kicker: document.getElementById('br-mask-kicker'),
  title: document.getElementById('br-mask-title'),
  message: document.getElementById('br-msg'),
  stats: document.getElementById('br-mask-stats'),
  start: document.getElementById('br-start-btn'),
  tip: document.getElementById('br-tip'),
  load: document.getElementById('br-load'),
  loadFill: document.getElementById('br-load-fill'),
  loadPct: document.getElementById('br-load-pct'),
};

const copy = {
  zh: {
    back: '返回档案',
    diffEasy: '低危区域', diffNormal: '标准档案', diffHard: '极危封锁',
    findIdle: '寻找 3 只失踪奶鼠 · 按 Q 声呐扫描',
    exitIdle: '奶鼠已救齐 · 按 Q 扫描绿色出口',
    sonarResult: '{target}：{dir} · 约 {dist}m',
    targetMouse: '最近奶鼠', targetExit: '绿色出口',
    introKicker: 'TAPE 001 // READY TO PLAY',
    introTitle: 'LEVEL 0 · 准备接入',
    intro: '按 Q 声呐扫描会暴露位置，按住 E 解救奶鼠会引来奶蛋，遇险可按 E 躲进铁皮柜；注意手电电量（按住 R 可应急手摇充电）。',
    introButton: '开始录制 / 进入走廊',
    retry: '重新接入录像',
    resume: '继续录制',
    winKicker: 'SIGNAL RECOVERED // ESCAPED',
    win: '成功撤离',
    winMsg: '你带着全部 3 只奶鼠逃离了 Level 0。录像带已归档。',
    secretKicker: 'ANOMALY BREACH // NO-CLIP',
    secretWinTitle: '空间裂隙逃生',
    secretWin: '你穿过了闪烁的异常墙体，跌入了另一层未知空间……但至少摆脱了奶蛋。',
    loseKicker: 'FATAL ERROR // TAPE CORRUPTED',
    lose: '信号中断',
    loseMsg: '黑化奶蛋截断了你的信号。整理呼吸，再试一次。',
    pauseKicker: 'TAPE PAUSED // STANDBY',
    pause: '录像暂停',
    pauseMsg: '黑暗里好像有什么东西正在经过。',
    tip: 'WASD 移动 · C 潜行 · Q 声呐 · E 互动/躲柜/救鼠 · R 摇充手电 · F 手电 · 点击泼奶',
    mobileTip: '左摇杆移动 · 右侧滑屏 · 用按键交互/声呐/充电/潜行/泼奶',
    save: '奶鼠已安全救出（{n} / 3）· 补充牛奶',
    milkPickup: '拾取遗落鲜奶 · 牛奶 +{n}',
    battPickup: '拾取备用电池 · 电量 +{n}%',
    battEmpty: '手电电量耗尽！按住 R 手摇应急充电（注意声响）',
    crankingHint: '正在手摇充电… 声响可能引来奶蛋',
    hit: '命中奶蛋 · 暂时击退',
    spotted: '警告：黑暗中的奶蛋锁定了你！',
    locked: '出口已锁定 · 需先救齐 3 只奶鼠',
    loading: '正在同步角色模型与空间音频…',
    modelError: '角色模型加载失败，请刷新页面重试。',
    blocked: '视线被墙体遮挡，牛奶未命中',
    empty: '奶瓶已空！寻找走廊里的补给鲜奶',
    webglError: '无法初始化 WebGL 3D 场景，请检查浏览器硬件加速设置。',
    flashOn: 'F · 手电开', flashOff: 'F · 手电关',
    crouchOn: 'C · 潜行中', crouchOff: 'C · 站立',
    sonarReady: 'Q · 声呐扫描', sonarCd: 'Q · 充能中',
    finalRun: '出口闸门正在升起！奶蛋正全速合围，墙体空间出现裂隙！',
    powerOut: '警告：走廊供电正在逐排切断！',
    powerBack: '应急电路已重连',
    mouseCry: '{direction}传来微弱的奶鼠呼救声',
    falseCry: '{direction}传来诡异重复的鼠叫，紧接着是抓墙声…',
    wallChanged: '这面墙刚才……是这样的吗？',
    noclip: 'E · 穿过空间裂隙',
    hidePrompt: 'E · 躲进铁皮柜',
    exitLockerPrompt: 'E · 推门离开铁皮柜（保持安静）',
    rescuePrompt: '按住 E · 安抚并救出奶鼠（会发出声响）',
    lockerSafe: '已躲入铁皮柜 · 透过缝隙观察外面动静',
    lockerCaught: '糟糕！奶蛋亲眼看见你钻进了柜子！',
    secretNear: '空间监测异常：附近墙体正在闪烁',
    sonarPinged: '声呐脉冲已发出 · 小心声响引来奶蛋',
  },
  en: {
    back: 'ARCHIVE',
    diffEasy: 'LOW THREAT', diffNormal: 'STANDARD', diffHard: 'CRITICAL',
    findIdle: 'FIND 3 MICE · PRESS Q FOR SONAR',
    exitIdle: 'EXIT OPEN · PRESS Q TO LOCATE',
    sonarResult: '{target}: {dir} · ~{dist}m',
    targetMouse: 'NEAREST MOUSE', targetExit: 'GREEN EXIT',
    introKicker: 'TAPE 001 // READY',
    introTitle: 'LEVEL 0 · STANDBY',
    intro: 'Press Q to ping sonar (makes noise), hold E to rescue mice, hide in lockers (E), and watch flashlight battery (hold R to hand-crank).',
    introButton: 'START RECORDING',
    retry: 'REPLAY TAPE',
    resume: 'RESUME TAPE',
    winKicker: 'SIGNAL RECOVERED // ESCAPED',
    win: 'ESCAPED LEVEL 0',
    winMsg: 'All three mice recovered. Tape safely archived.',
    secretKicker: 'ANOMALY BREACH // NO-CLIP',
    secretWinTitle: 'REALITY BREACH',
    secretWin: 'You slipped through the flickering wall into another layer… away from the egg.',
    loseKicker: 'FATAL ERROR // SIGNAL LOST',
    lose: 'SIGNAL LOST',
    loseMsg: 'The dark egg caught up to you. Try again.',
    pauseKicker: 'TAPE PAUSED // STANDBY',
    pause: 'TAPE PAUSED',
    pauseMsg: 'Something is still walking in the dark.',
    tip: 'WASD move · C crouch · Q sonar · E interact/hide/rescue · R crank light · F light · Click milk',
    mobileTip: 'Left stick move · swipe look · use buttons to hide, ping sonar & crank light',
    save: 'MOUSE RESCUED ({n} / 3) · MILK REFILLED',
    milkPickup: 'FOUND SPARE MILK · +{n}',
    battPickup: 'BATTERY PACK · +{n}%',
    battEmpty: 'FLASHLIGHT DEAD! Hold R to hand-crank (noisy)',
    crankingHint: 'CRANKING LIGHT… NOISE MAY ATTRACT THE EGG',
    hit: 'EGG REPELLED',
    spotted: 'WARNING: SPOTTED IN THE DARK!',
    locked: 'EXIT LOCKED · RESCUE ALL 3 MICE FIRST',
    loading: 'LOADING 3D ASSETS & SPATIAL AUDIO…',
    modelError: 'Failed to load character models. Please refresh.',
    blocked: 'BLOCKED BY WALL',
    empty: 'BOTTLE EMPTY · FIND SPARE MILK',
    webglError: 'WebGL failed to initialize.',
    flashOn: 'F · LIGHT ON', flashOff: 'F · LIGHT OFF',
    crouchOn: 'C · CROUCHING', crouchOff: 'C · STANDING',
    sonarReady: 'Q · SONAR', sonarCd: 'Q · CHARGING',
    finalRun: 'EXIT OPENING! THEY ARE CONVERGING. A WALL IS FLICKERING.',
    powerOut: 'BREAKER TRIP · LIGHTS DYING DOWN THE HALL!',
    powerBack: 'POWER RESTORED',
    mouseCry: 'A mouse cries {direction}.',
    falseCry: 'A repeating cry echoes {direction}, followed by scratching…',
    wallChanged: 'Was that wall always like this?',
    noclip: 'E · ENTER BREACH',
    hidePrompt: 'E · HIDE IN LOCKER',
    exitLockerPrompt: 'E · EXIT LOCKER (STAY QUIET)',
    rescuePrompt: 'HOLD E · RESCUE MOUSE (MAKES NOISE)',
    lockerSafe: 'HIDING IN LOCKER · WATCH THROUGH THE SLITS',
    lockerCaught: 'IT SAW YOU CLIMB INTO THE LOCKER!',
    secretNear: 'SPATIAL ANOMALY DETECTED NEARBY',
    sonarPinged: 'SONAR PULSE SENT · STAY ALERT',
  },
};

const text = key => copy[document.documentElement.lang.startsWith('en') ? 'en' : 'zh'][key];

let renderer, scene, camera, world, wallRayTargets = [], grid, exit;
let exitLight, exitMaterial, exitSignMaterial, exitDoor, exitIndicators = [], exitEdges = [], exitOpening = false;
let torch, baseLight, viewmodel = null, menuShowcase = null, menuRaf = 0;
let friends = [], enemies = [], milkPickups = [], batteryPickups = [], lockers = [];
let fluorescents = [], anomalies = [], secretWall = null;
let dustSystem = null, milkSplash = null, softGlowTex = null;
let scareModel = null, scareTime = 0, scareCooldown = 0;
let phantom = null;
let raf = 0;

const gameAudio = createGameAudio();
let open = false, running = false, phase = 'lobby', hadPointerLock = false, lockAttempted = false;
let hp = 100, milk = 12, battery = 100, stamina = 100, sprintExhausted = false, rescued = 0, elapsed = 0;
let shotFlash = 0, damageFlash = 0, camShake = 0, camRoll = 0, currentEye = STAND_EYE;
let crouching = false, flashlightOn = true, micLevel = 0, fear = 0;
let hidingLocker = null, lockerEntrySeen = false, lockerYawOffset = 0, lockerBangTimer = 0;
let rescueTarget = null, rescueProgress = 0, rescueCryClock = 0;
let sonarCooldown = 0, sonarReveal = 0, sonarLabel = '';
let crankClock = 0, interactTouchHeld = false, crankTouchHeld = false;
let powerClock = 24, blackout = 0, blackoutElapsed = 0, wasBlackout = false;
let mouseCryClock = 0, flickerCueCooldown = 0, hallucinationClock = 14;
let yaw = 0, pitch = 0, px = 1, pz = 1, joyX = 0, joyY = 0, sprintTouch = false;
let lastTime = 0, stepClock = 0, toastTimer = 0, doorNoticeCooldown = 0, spottedNoticeCooldown = 0;
let threatSoundClock = 0, aimCheckClock = 0, rng = Math.random;
let audioPrefs = { music: true, sfx: true };
let difficultyKey = 'normal', difficulty = DIFFICULTIES.normal;
let lastObjective = '', objectiveCache = null;
let assetPromise, models, entryId = 0, modelProgress = 0;
const modelProgressListeners = new Set();
const keys = Object.create(null);

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}
function pick(a) { return a[Math.floor(rng() * a.length)]; }
function inside(x, z) { return x >= 0 && z >= 0 && x < N && z < N; }
function floorAt(x, z) { return inside(x, z) && grid[z][x] === 0; }
function cellAt(x, z) { return floorAt(Math.floor(x + 0.5), Math.floor(z + 0.5)); }
function clearAt(x, z) {
  const r = PLAYER_RADIUS / CELL;
  return cellAt(x - r, z - r) && cellAt(x + r, z - r) && cellAt(x - r, z + r) && cellAt(x + r, z + r) &&
    (!exit || (rescued === GOAL && exitDoor?.position.y > 1.8) || Math.hypot(x - exit.x, z - exit.z) > 0.49);
}
function distance(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
function lineClear(x1, z1, x2, z2) {
  const n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) * 9);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (!cellAt(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t)) return false;
  }
  return true;
}
function neighbors(c, z) {
  return [[c + 1, z], [c - 1, z], [c, z + 1], [c, z - 1]].filter(([x, y]) => floorAt(x, y));
}
function distances(sx, sz) { return walkDistances(grid, sx, sz); }

function route(sx, sz, tx, tz) {
  if (sx === tx && sz === tz) return [];
  const prev = Array.from({ length: N }, () => Array(N).fill(null));
  const q = [[sx, sz]]; prev[sz][sx] = [sx, sz];
  for (let i = 0; i < q.length; i++) {
    const [x, z] = q[i];
    if (x === tx && z === tz) break;
    for (const [nx, nz] of neighbors(x, z)) {
      if (!prev[nz][nx]) { prev[nz][nx] = [x, z]; q.push([nx, nz]); }
    }
  }
  if (!prev[tz]?.[tx]) return [];
  const out = []; let x = tx, z = tz;
  while (x !== sx || z !== sz) { out.push({ x, z }); [x, z] = prev[z][x]; }
  return out.reverse();
}

function spatialPan(tx, tz) {
  const dx = tx - px, dz = tz - pz;
  const len = Math.hypot(dx, dz);
  if (len < 0.01) return 0;
  const rightDot = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / len;
  return Math.max(-0.94, Math.min(0.94, rightDot));
}

function relativeDirectionLabel(tx, tz) {
  const dx = tx - px, dz = tz - pz;
  const right = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const forward = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
  const en = document.documentElement.lang.startsWith('en');
  if (Math.abs(right) > Math.abs(forward)) {
    return right > 0 ? (en ? 'to your right' : '右侧') : (en ? 'to your left' : '左侧');
  }
  return forward > 0 ? (en ? 'ahead' : '前方') : (en ? 'behind you' : '身后');
}

function generateMap() {
  grid = Array.from({ length: N }, () => Array(N).fill(1));
  const stack = [[1, 1]]; grid[1][1] = 0;
  while (stack.length) {
    const [x, z] = stack[stack.length - 1];
    const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([dx, dz]) => {
      const nx = x + dx, nz = z + dz;
      return nx > 0 && nz > 0 && nx < N - 1 && nz < N - 1 && grid[nz][nx];
    });
    if (!dirs.length) { stack.pop(); continue; }
    const [dx, dz] = pick(dirs);
    grid[z + dz / 2][x + dx / 2] = 0;
    grid[z + dz][x + dx] = 0;
    stack.push([x + dx, z + dz]);
  }
  for (let z = 2; z < N - 2; z++) {
    for (let x = 2; x < N - 2; x++) {
      if (grid[z][x] && rng() < 0.2) {
        if ((floorAt(x - 1, z) && floorAt(x + 1, z)) || (floorAt(x, z - 1) && floorAt(x, z + 1))) {
          grid[z][x] = 0;
        }
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const cx = 4 + Math.floor(rng() * (N - 8));
    const cz = 4 + Math.floor(rng() * (N - 8));
    for (let z = cz - 2; z <= cz + 2; z++) {
      for (let x = cx - 2; x <= cx + 2; x++) {
        if (x > 1 && z > 1 && x < N - 2 && z < N - 2) grid[z][x] = 0;
      }
    }
    if (cx > 2 && cz > 2 && cx < N - 3 && cz < N - 3 && !(cx === 1 && cz === 1)) {
      grid[cz][cx] = 1;
    }
  }
  for (let i = 0; i < 4; i++) {
    const cx = 3 + 2 * Math.floor(rng() * ((N - 5) / 2));
    const cz = 3 + 2 * Math.floor(rng() * ((N - 5) / 2));
    for (let z = cz - 1; z <= cz + 1; z++) {
      for (let x = cx - 1; x <= cx + 1; x++) grid[z][x] = 0;
    }
  }

  const d = distances(1, 1), candidates = [];
  for (let z = 1; z < N - 1; z++) {
    for (let x = 1; x < N - 1; x++) {
      if (grid[z][x] === 0 && d[z][x] >= 0) candidates.push({ x, z, d: d[z][x] });
    }
  }
  candidates.sort((a, b) => b.d - a.d);
  exit = candidates.find(c => c.d >= 8 && neighbors(c.x, c.z).length === 1) || candidates[0];

  const selected = [];
  for (const c of candidates) {
    if (c.d < 8 || distance(c, exit) < 3 || selected.some(f => distance(c, f) < 4)) continue;
    selected.push(c);
    if (selected.length === GOAL) break;
  }
  if (selected.length < GOAL) {
    for (const c of candidates) {
      if (!selected.some(f => f.x === c.x && f.z === c.z) && distance(c, exit) > 2) {
        selected.push(c);
        if (selected.length === GOAL) break;
      }
    }
  }

  const enemySpots = [];
  for (const c of candidates) {
    if (c.d > 5 && distance(c, { x: 1, z: 1 }) > 5 && distance(c, exit) > 2 && selected.every(f => distance(c, f) > 2)) {
      if (enemySpots.every(e => distance(e, c) > 5)) enemySpots.push(c);
      if (enemySpots.length === difficulty.enemies) break;
    }
  }
  if (enemySpots.length < difficulty.enemies) {
    for (const c of candidates) {
      if (c.d < 5 || distance(c, exit) < 2 || selected.some(f => distance(c, f) < 2) ||
        enemySpots.some(e => distance(e, c) < 3)) continue;
      enemySpots.push(c);
      if (enemySpots.length === difficulty.enemies) break;
    }
  }

  const milkSpots = [];
  for (const c of candidates) {
    if (c.d >= 5 && distance(c, exit) > 2 &&
      selected.every(f => distance(c, f) > 2.5) &&
      milkSpots.every(m => distance(m, c) > 5)) {
      milkSpots.push(c);
      if (milkSpots.length === 3) break;
    }
  }

  const batterySpots = [];
  for (const c of candidates) {
    if (c.d >= 4 && distance(c, exit) > 2 &&
      selected.every(f => distance(c, f) > 2) &&
      milkSpots.every(m => distance(m, c) > 3) &&
      batterySpots.every(b => distance(b, c) > 5)) {
      batterySpots.push(c);
      if (batterySpots.length === 4) break;
    }
  }

  const wallSide = c => [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dz]) => !floorAt(c.x + dx, c.z + dz));
  const secret = candidates.find(c => c.d >= 8 && distance(c, exit) > 5 &&
    selected.every(f => distance(c, f) > 2) && wallSide(c));

  const lockerSpots = [];
  for (const c of candidates) {
    const side = wallSide(c);
    if (!side || c.d < 3 || distance(c, exit) < 3) continue;
    if (secret && distance(c, secret) < 3) continue;
    if (selected.some(f => distance(c, f) < 2.2)) continue;
    if (lockerSpots.every(l => distance(l, c) > 5)) {
      lockerSpots.push({ ...c, side });
      if (lockerSpots.length === 6) break;
    }
  }

  const anomalySpots = candidates.filter(c => c.d > 4 && distance(c, exit) > 2 &&
    (!secret || distance(c, secret) > 3) &&
    lockerSpots.every(l => distance(c, l) > 2.5) &&
    selected.every(f => distance(c, f) > 2) && wallSide(c));
  const spaced = [];
  for (const c of anomalySpots) {
    if (spaced.every(s => distance(s, c) > 4)) spaced.push(c);
    if (spaced.length === 3) break;
  }

  return {
    selected,
    enemySpots,
    milkSpots,
    batterySpots,
    lockerSpots,
    secret: secret ? { ...secret, side: wallSide(secret) } : null,
    anomalySpots: spaced.map(c => ({ ...c, side: wallSide(c) })),
  };
}

async function parseModel(url, onProgress) {
  const gltf = await new GLTFLoader().loadAsync(url, event => {
    if (event.total) onProgress(Math.min(0.95, event.loaded / event.total));
  });
  const template = gltf.scene;
  template.rotation.x = Math.PI / 2;
  template.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(template);
  const size = bounds.getSize(new THREE.Vector3());
  if (!Number.isFinite(size.y) || size.y <= 0) throw new Error('invalid character bounds');
  const scale = 0.92 / size.y;
  template.scale.multiplyScalar(scale);
  template.position.set(
    -(bounds.min.x + bounds.max.x) * 0.5 * scale,
    -bounds.min.y * scale,
    -(bounds.min.z + bounds.max.z) * 0.5 * scale
  );
  template.traverse(o => {
    if (o.isMesh) {
      o.userData.sharedAsset = true;
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return template;
}

function loadModels(onProgress) {
  if (onProgress) {
    onProgress(modelProgress);
    if (modelProgress < 1) modelProgressListeners.add(onProgress);
  }
  if (!assetPromise) {
    const values = [0, 0];
    const report = (index, value) => {
      values[index] = value;
      modelProgress = (values[0] + values[1]) / 2;
      modelProgressListeners.forEach(listener => listener(modelProgress));
      if (modelProgress === 1) modelProgressListeners.clear();
    };
    assetPromise = Promise.all([
      parseModel(naidanGlb, value => report(0, value)).then(result => { report(0, 1); return result; }),
      parseModel(naishuGlb, value => report(1, value)).then(result => { report(1, 1); return result; }),
    ]).then(([egg, mouse]) => { models = { egg, mouse }; return models; })
      .catch(err => { assetPromise = null; modelProgress = 0; modelProgressListeners.clear(); throw err; });
  }
  return assetPromise;
}

function character(kind) {
  const group = new THREE.Group();
  group.add(models[kind].clone(true));
  if (!softGlowTex) softGlowTex = createSoftGlowTexture('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)');
  const glowMat = new THREE.MeshBasicMaterial({
    map: softGlowTex,
    color: kind === 'egg' ? 0x8ad9ff : 0x58f0aa,
    transparent: true,
    opacity: kind === 'egg' ? 0 : 0.45, // Egg stays completely hidden in darkness unless stunned!
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.02;
  group.add(glow);

  if (kind === 'mouse') {
    const wisp = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0x9bffd2, transparent: true, opacity: 0.78 })
    );
    wisp.position.set(0, 1.0, 0);
    group.add(wisp);
  }
  return group;
}

function clearPhantom() {
  if (phantom) {
    world?.remove(phantom.mesh);
    phantom = null;
  }
}

function clearWorld() {
  if (!world) return;
  clearPhantom();
  scene.remove(world);
  const geometries = new Set(), materials = new Set();
  world.traverse(o => {
    if (o.userData.sharedAsset) return;
    if (o.geometry) geometries.add(o.geometry);
    if (o.material) materials.add(o.material);
  });
  geometries.forEach(g => g.dispose());
  materials.forEach(m => {
    if (m.map && m.map !== softGlowTex) m.map.dispose();
    if (m.normalMap) m.normalMap.dispose();
    if (m.bumpMap) m.bumpMap.dispose();
    if (m.roughnessMap) m.roughnessMap.dispose();
    m.dispose();
  });
  world = null;
  wallRayTargets = [];
  exitDoor = null;
  exitOpening = false;
  exitIndicators = [];
  exitEdges = [];
  fluorescents = [];
  anomalies = [];
  milkPickups = [];
  batteryPickups = [];
  lockers = [];
  hidingLocker = null;
  rescueTarget = null;
  rescueProgress = 0;
  secretWall = null;
  dustSystem = null;
  milkSplash = null;
}

function updateExit() {
  exitIndicators.forEach((material, i) => material.color.setHex(i < rescued ? 0x52ffbc : 0x5c4829));
  if (rescued !== GOAL) return;
  exitMaterial.color.setHex(0x1b6851);
  exitMaterial.emissive.setHex(0x28ebaa);
  exitMaterial.emissiveIntensity = 0.85;
  exitSignMaterial.color.setHex(0x88ffce);
  exitEdges.forEach(material => material.color.setHex(0x4effc2));
  exitLight.color.setHex(0x3affc2);
  exitLight.intensity = 6.2;
  exitOpening = true;
  screen.classList.add('finale');
  notice(text('finalRun'));
  enemies.forEach(e => {
    if (e.state === 'stunned') return;
    e.state = 'investigate';
    e.lastKnown = { x: exit.x, z: exit.z };
    e.memory = 30;
    e.think = 0;
    e.path = [];
  });
  gameAudio.play('rescue', 0.45, 1.25);
}

function buildWorld() {
  clearWorld();
  const data = generateMap();
  objectiveCache = null;
  world = new THREE.Group();
  scene.add(world);

  const arch = buildLevelArchitecture(world, grid, N, CELL, rng, exit);
  wallRayTargets = arch.wallRayTargets;
  fluorescents = arch.fluorescents.map(f => ({ ...f, offDelay: 0, tripped: false }));

  const fromStart = distances(1, 1);
  const approach = neighbors(exit.x, exit.z).sort((a, b) => fromStart[a[1]][a[0]] - fromStart[b[1]][b[0]])[0];
  const exitRig = buildIndustrialExit(world, exit, approach, CELL, GOAL);
  exitDoor = exitRig.exitDoor;
  exitMaterial = exitRig.exitMaterial;
  exitSignMaterial = exitRig.exitSignMaterial;
  exitEdges = exitRig.exitEdges;
  exitIndicators = exitRig.exitIndicators;
  exitLight = exitRig.exitLight;

  function wallPanel(spot, material, width = 1.4, height = 1.95) {
    const [dx, dz] = spot.side;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.position.set((spot.x + dx * 0.5) * CELL - dx * 0.032, 1.24, (spot.z + dz * 0.5) * CELL - dz * 0.032);
    mesh.rotation.y = Math.atan2(-dx, -dz);
    world.add(mesh);
    return mesh;
  }

  anomalies = data.anomalySpots.map((spot, idx) => {
    const material = createAnomalyMaterial(idx);
    const mesh = wallPanel(spot, material, 1.48, 1.96);
    mesh.visible = false;
    return { ...spot, mesh, seen: false, changed: false, announced: false };
  });

  if (data.secret) {
    const material = new THREE.MeshBasicMaterial({ color: 0x7affd0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const mesh = wallPanel(data.secret, material, 1.38, 2.25);
    mesh.visible = false;
    const light = new THREE.PointLight(0x52ffc0, 0, 4.5, 2);
    light.position.copy(mesh.position);
    light.position.y = 1.28;
    world.add(light);
    secretWall = { ...data.secret, mesh, light, material, xWorld: mesh.position.x, zWorld: mesh.position.z };
  }

  // Hiding lockers placed flush against corridor walls facing open space
  lockers = data.lockerSpots.map(spot => {
    const [dx, dz] = spot.side;
    const mesh = createHidingLocker();
    const xWorld = (spot.x + dx * 0.5) * CELL - dx * 0.34;
    const zWorld = (spot.z + dz * 0.5) * CELL - dz * 0.34;
    mesh.position.set(xWorld, 0, zWorld);
    const faceAngle = Math.atan2(-dx, -dz);
    mesh.rotation.y = faceAngle;
    world.add(mesh);
    return {
      x: spot.x, z: spot.z, side: spot.side, mesh,
      xWorld, zWorld,
      // Camera yaw looks outward from locker (-dx, -dz) -> THREE camera forward is -Z
      lookYaw: Math.atan2(dx, dz),
      outX: spot.x - dx * 0.12,
      outZ: spot.z - dz * 0.12,
    };
  });

  if (!softGlowTex) softGlowTex = createSoftGlowTexture('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)');

  milkPickups = data.milkSpots.map((p, i) => {
    const mesh = createMilkPickup(softGlowTex);
    mesh.position.set(p.x * CELL, 0, p.z * CELL);
    world.add(mesh);
    return { x: p.x, z: p.z, mesh, phase: i * 1.9 };
  });

  batteryPickups = data.batterySpots.map((p, i) => {
    const mesh = createBatteryPickup(softGlowTex);
    mesh.position.set(p.x * CELL, 0, p.z * CELL);
    world.add(mesh);
    return { x: p.x, z: p.z, mesh, phase: i * 2.4 };
  });

  friends = data.selected.map((p, i) => {
    const mesh = character('mouse');
    mesh.position.set(p.x * CELL, 0, p.z * CELL);
    world.add(mesh);
    return { x: p.x, z: p.z, mesh, phase: i * 2.1 };
  });

  enemies = data.enemySpots.map((p, i) => {
    const mesh = character('egg');
    mesh.scale.setScalar(1.25);
    mesh.position.set(p.x * CELL, 0, p.z * CELL);
    world.add(mesh);
    const eyeMaterial = new THREE.MeshBasicMaterial({ color: 0xff2218 });
    const eyeHaloMat = new THREE.MeshBasicMaterial({
      map: softGlowTex,
      color: 0xff2016,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), eyeMaterial);
      eye.position.set(side * 0.14, 0.62, 0.33);
      mesh.add(eye);
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), eyeHaloMat);
      halo.position.set(side * 0.14, 0.62, 0.375);
      mesh.add(halo);
    }
    return {
      x: p.x, z: p.z, mesh,
      kind: ['listener', 'watcher', 'warden', 'listener'][i],
      path: [], think: i * 0.22, attack: 0, phase: i * 1.8, state: 'patrol',
      faceX: 0, faceZ: 1, stun: 0, wait: i * 0.5, memory: 0, searchTime: 0, lastKnown: null,
      stepDist: 0, prevX: p.x, prevZ: p.z,
    };
  });

  dustSystem = createDustSystem(world, 150);
  milkSplash = createMilkSplashSystem(world);

  px = 1; pz = 1; camRoll = 0; camShake = 0; crouching = false; currentEye = STAND_EYE;
  hidingLocker = null; lockerEntrySeen = false; lockerYawOffset = 0; lockerBangTimer = 0;
  rescueTarget = null; rescueProgress = 0; fear = 0;
  sonarCooldown = 0; sonarReveal = 0; sonarLabel = '';
  const first = neighbors(1, 1)[0];
  yaw = first ? Math.atan2(-(first[0] - 1), -(first[1] - 1)) : 0;
  pitch = 0;
  camera.position.set(px * CELL, currentEye, pz * CELL);
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  scene.fog = new THREE.FogExp2(0x111009, 0.088);
}

function initRenderer() {
  if (renderer) return true;
  try {
    const touch = matchMedia('(pointer:coarse)').matches;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !touch, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111009);
    baseLight = new THREE.HemisphereLight(0xa89d6c, 0x090a06, 0.30);
    scene.add(baseLight);

    camera = new THREE.PerspectiveCamera(76, 1, 0.04, 55);
    torch = new THREE.SpotLight(0xfff1c6, 28, 15.5, 0.54, 0.68, 1.5);
    torch.position.set(-0.22, -0.18, -0.2);
    torch.target.position.set(0, -0.05, -1);
    torch.castShadow = true;
    const shadowSize = touch ? 512 : 1024;
    torch.shadow.mapSize.set(shadowSize, shadowSize);
    torch.shadow.camera.near = 0.25;
    torch.shadow.camera.far = 16;
    torch.shadow.bias = -0.0009;
    camera.add(torch, torch.target);

    viewmodel = createViewmodel(camera);
    viewmodel.setVisible(false);
    scene.add(camera);
    resize();
    return true;
  } catch (err) {
    console.error('[backrooms3d] WebGL initialization failed', err);
    if (ui.message) ui.message.textContent = text('webglError');
    return false;
  }
}

function startLobbyShowcase() {
  if (!initRenderer()) return;
  stopLobbyShowcase();
  clearWorld();
  viewmodel.setVisible(false);
  torch.intensity = 10;
  baseLight.intensity = 0.28;
  scene.fog = new THREE.FogExp2(0x111009, 0.088);
  menuShowcase = buildMenuShowcase(scene);
  const startTs = performance.now();
  function loop(now) {
    if (open || !menuShowcase) { menuRaf = 0; return; }
    if (!document.hidden) {
      const t = (now - startTs) / 1000;
      menuShowcase.update(t, camera);
      renderer.render(scene, camera);
    }
    menuRaf = requestAnimationFrame(loop);
  }
  menuRaf = requestAnimationFrame(loop);
}

function stopLobbyShowcase() {
  if (menuRaf) { cancelAnimationFrame(menuRaf); menuRaf = 0; }
  if (menuShowcase) { menuShowcase.dispose(); menuShowcase = null; }
}

function resize() {
  if (!renderer) return;
  const w = Math.max(1, canvas.clientWidth);
  const h = Math.max(1, canvas.clientHeight);
  const touch = matchMedia('(pointer:coarse)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, touch ? 1.15 : 1.5));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function formatTimecode(sec) {
  const mins = String(Math.floor(sec / 60)).padStart(2, '0');
  const secs = String(Math.floor(sec % 60)).padStart(2, '0');
  const frames = String(Math.floor((sec % 1) * 30)).padStart(2, '0');
  return `${mins}:${secs}:${frames}`;
}

function renderMilkPips() {
  if (!ui.milkPips) return;
  const count = Math.min(10, Math.ceil((milk / Math.max(1, difficulty.startingMilk)) * 10));
  const bars = ui.milkPips.children;
  for (let i = 0; i < bars.length; i++) bars[i].classList.toggle('filled', i < count && milk > 0);
}

function renderMicBars() {
  if (!ui.micBars) return;
  const bars = ui.micBars.children;
  const active = Math.min(bars.length, Math.round(micLevel * bars.length));
  for (let i = 0; i < bars.length; i++) bars[i].classList.toggle('on', i < active);
}

function hud() {
  const hpVal = Math.max(0, Math.ceil(hp));
  ui.hp.textContent = hpVal;
  if (ui.hpBar) ui.hpBar.style.width = `${hpVal}%`;
  screen.classList.toggle('low-hp', hpVal <= 35);

  const battVal = Math.max(0, Math.ceil(battery));
  if (ui.batt) ui.batt.textContent = `${battVal}%`;
  if (ui.battBar) ui.battBar.style.width = `${battVal}%`;
  if (ui.battWrap) ui.battWrap.classList.toggle('low', battery < 25);

  ui.milk.textContent = milk;
  renderMilkPips();

  const stamVal = Math.ceil(stamina);
  ui.stamina.textContent = stamVal;
  if (ui.staminaBar) ui.staminaBar.style.width = `${stamVal}%`;
  ui.staminaWrap.classList.toggle('low', stamina < 25);

  if (ui.rescuedDots) {
    const dots = ui.rescuedDots.children;
    for (let i = 0; i < dots.length; i++) dots[i].classList.toggle('saved', i < rescued);
  }
  if (ui.diffBadge) {
    ui.diffBadge.textContent = text(difficultyKey === 'easy' ? 'diffEasy' : difficultyKey === 'hard' ? 'diffHard' : 'diffNormal');
  }
  objective();
  ui.clock.textContent = formatTimecode(elapsed);
}

function objective() {
  const label = sonarReveal > 0 && sonarLabel
    ? sonarLabel
    : text(rescued === GOAL ? 'exitIdle' : 'findIdle');
  if (label !== lastObjective) {
    ui.objective.textContent = label;
    lastObjective = label;
  }
  if (sonarButton) {
    sonarButton.classList.toggle('off', sonarCooldown > 0);
    sonarButton.textContent = sonarCooldown > 0
      ? `${text('sonarCd')} (${Math.ceil(sonarCooldown)}s)`
      : text('sonarReady');
  }
}

function notice(message) {
  ui.toast.textContent = message;
  ui.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove('show'), 2600);
}

function syncControlsUI() {
  flashlightButton.classList.toggle('off', !flashlightOn || battery <= 0);
  flashlightButton.setAttribute('aria-pressed', String(flashlightOn && battery > 0));
  flashlightButton.textContent = text(flashlightOn && battery > 0 ? 'flashOn' : 'flashOff');

  if (crouchButton) {
    crouchButton.classList.toggle('active', crouching);
    crouchButton.setAttribute('aria-pressed', String(crouching));
    crouchButton.textContent = text(crouching ? 'crouchOn' : 'crouchOff');
  }
  if (crouchTouchBtn) crouchTouchBtn.classList.toggle('active', crouching);
  screen.classList.toggle('crouching', crouching);
  screen.classList.toggle('in-locker', Boolean(hidingLocker));
}

function syncMask(secret = false) {
  document.getElementById('br-back-label').textContent = text('back');
  if (ui.kicker) {
    ui.kicker.textContent = text(
      phase === 'intro' ? 'introKicker' :
      phase === 'win' ? (secret ? 'secretKicker' : 'winKicker') :
      phase === 'lose' ? 'loseKicker' : 'pauseKicker'
    );
  }
  ui.title.textContent = phase === 'intro'
    ? text('introTitle')
    : phase === 'win'
      ? (secret ? text('secretWinTitle') : text('win'))
      : text(phase === 'lose' ? 'lose' : 'pause');
  ui.message.textContent = phase === 'win' && secret
    ? text('secretWin')
    : text(phase === 'intro' ? 'intro' : phase === 'win' ? 'winMsg' : phase === 'lose' ? 'loseMsg' : 'pauseMsg');
  ui.start.innerHTML = `${text(phase === 'intro' ? 'introButton' : phase === 'paused' ? 'resume' : 'retry')} <span>→</span>`;
  ui.tip.textContent = text(matchMedia('(pointer:coarse)').matches ? 'mobileTip' : 'tip');

  if (ui.stats) {
    if (phase === 'win' || phase === 'lose') {
      ui.stats.classList.remove('hide');
      ui.stats.innerHTML = `<span><b>${formatTimecode(elapsed)}</b> 用时</span><span><b>${rescued} / ${GOAL}</b> 奶鼠</span><span><b>${text(difficultyKey === 'easy' ? 'diffEasy' : difficultyKey === 'hard' ? 'diffHard' : 'diffNormal')}</b> 难度</span>`;
    } else {
      ui.stats.classList.add('hide');
    }
  }
  hud();
}

function showMask(newPhase, secret = false) {
  phase = newPhase;
  mask.classList.remove('hide');
  screen.classList.remove('playing', 'glitching', 'in-locker');
  if (ui.interact) ui.interact.classList.remove('show');
  ui.load.classList.add('hide');
  syncMask(secret);
}

function emitNoise(x, z, radius) {
  enemies.forEach(enemy => hearNoise(enemy, x, z, radius / CELL, difficulty.hearing));
}

function lockPointer() {
  if (!canvas.requestPointerLock) return;
  try {
    const result = canvas.requestPointerLock();
    if (result && typeof result.catch === 'function') result.catch(() => {});
  } catch {}
}

/* Active sonar pulse: trades noise for exact target bearing & walk distance */
function triggerSonar() {
  if (!running || sonarCooldown > 0) return;
  sonarCooldown = 3.4;
  sonarReveal = 6.5;
  micLevel = Math.max(micLevel, 0.85);
  gameAudio.cue('sonar');
  emitNoise(px, pz, 8.5);
  if (sonarWave) {
    sonarWave.classList.remove('ping');
    void sonarWave.offsetWidth;
    sonarWave.classList.add('ping');
  }
  const targets = rescued === GOAL ? [exit] : friends;
  const sx = Math.round(px), sz = Math.round(pz);
  objectiveCache = { x: sx, z: sz, steps: distances(sx, sz) };
  let bestTarget = null, bestSteps = Infinity;
  for (const t of targets) {
    const st = objectiveCache.steps[t.z]?.[t.x] ?? Infinity;
    if (st < bestSteps) { bestSteps = st; bestTarget = t; }
  }
  if (bestTarget && Number.isFinite(bestSteps)) {
    const dir = relativeDirectionLabel(bestTarget.x, bestTarget.z);
    const dist = Math.ceil(bestSteps * CELL);
    const targetName = text(rescued === GOAL ? 'targetExit' : 'targetMouse');
    sonarLabel = text('sonarResult')
      .replace('{target}', targetName)
      .replace('{dir}', dir)
      .replace('{dist}', String(dist));
    notice(`${sonarLabel} · ${text('sonarPinged')}`);
  }
  objective();
}

function findNearestLocker() {
  let best = null, bestDist = 1.65;
  for (const l of lockers) {
    const d = Math.hypot(l.xWorld - px * CELL, l.zWorld - pz * CELL);
    if (d < bestDist) { bestDist = d; best = l; }
  }
  return best;
}

function findNearestFriend() {
  let best = null, bestDist = 1.55;
  for (const f of friends) {
    const d = Math.hypot(f.x - px, f.z - pz) * CELL;
    if (d < bestDist) { bestDist = d; best = f; }
  }
  return best;
}

function enterLocker(locker) {
  hidingLocker = locker;
  lockerYawOffset = 0;
  lockerBangTimer = 0;
  crouching = false;
  flashlightOn = false;
  // Fair rule: did a chasing/alert enemy witness you climbing in from close range?
  lockerEntrySeen = enemies.some(e =>
    (e.state === 'chase' || e.state === 'alert') &&
    Math.hypot(e.x - px, e.z - pz) * CELL < 4.4 &&
    lineClear(e.x, e.z, px, pz)
  );
  viewmodel.setVisible(false);
  gameAudio.cue('lockerClose');
  syncControlsUI();
  if (lockerEntrySeen) {
    lockerBangTimer = 1.15;
    notice(text('lockerCaught'));
  } else {
    notice(text('lockerSafe'));
  }
}

function exitLocker(forced = false) {
  if (!hidingLocker) return;
  const l = hidingLocker;
  hidingLocker = null;
  lockerEntrySeen = false;
  px = l.outX;
  pz = l.outZ;
  yaw = l.lookYaw;
  pitch = 0;
  viewmodel.setVisible(true);
  gameAudio.cue(forced ? 'lockerBang' : 'lockerOpen');
  syncControlsUI();
}

function handleInteractTap() {
  if (!running) return;
  if (hidingLocker) {
    if (!lockerEntrySeen) exitLocker(false);
    return;
  }
  if (rescued === GOAL && secretWall &&
    Math.hypot(secretWall.xWorld - px * CELL, secretWall.zWorld - pz * CELL) < 1.45) {
    end(true, true);
    return;
  }
  // If near a mouse, holding E rescues it (handled continuously in frame); otherwise check locker
  if (!findNearestFriend()) {
    const locker = findNearestLocker();
    if (locker) enterLocker(locker);
  }
}

function start() {
  if (!initRenderer()) {
    ui.start.disabled = true;
    ui.message.textContent = text('webglError');
    return;
  }
  if (!world || !models) {
    ui.message.textContent = text('loading');
    return;
  }
  if (phase !== 'paused' && phase !== 'intro') {
    rng = seeded((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
    buildWorld();
    hp = 100;
    milk = difficulty.startingMilk;
    battery = 100;
    stamina = 100;
    sprintExhausted = false;
    rescued = 0;
    elapsed = 0;
    stepClock = 0;
    doorNoticeCooldown = 0;
    spottedNoticeCooldown = 0;
    threatSoundClock = 0;
    powerClock = 20 + rng() * 14;
    blackout = 0;
    blackoutElapsed = 0;
    wasBlackout = false;
    mouseCryClock = 9;
    hallucinationClock = 13 + rng() * 8;
    screen.classList.remove('finale');
    flashlightOn = true;
    crouching = false;
    syncControlsUI();
  }
  clearScare();
  viewmodel.setVisible(!hidingLocker);
  phase = 'play';
  running = true;
  screen.classList.add('playing');
  mask.classList.add('hide');
  hadPointerLock = false;
  lockAttempted = false;
  lastTime = performance.now();
  gameAudio.start();
  hud();
  if (!matchMedia('(pointer:coarse)').matches) lockPointer();
  if (!raf) raf = requestAnimationFrame(frame);
}

function pause() {
  if (!running) return;
  running = false;
  if (raf) { cancelAnimationFrame(raf); raf = 0; }
  showMask('paused');
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  gameAudio.pause();
}

function end(win, secret = false) {
  running = false;
  if (raf) { cancelAnimationFrame(raf); raf = 0; }
  clearScare();
  clearPhantom();
  hidingLocker = null;
  showMask(win ? 'win' : 'lose', secret);
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  if (win) {
    const duration = gameAudio.playEnding();
    setTimeout(() => { if (!running && phase === 'win') gameAudio.pause(); }, (duration + 0.1) * 1000);
  } else {
    gameAudio.play('growl', 0.55, 0.6);
    setTimeout(() => { if (!running && phase === 'lose') gameAudio.pause(); }, 700);
  }
}

function clearScare() {
  scareTime = 0;
  if (scareModel) { camera?.remove(scareModel); scareModel = null; }
  scareOverlay.classList.remove('active');
}

function toggleFlashlight() {
  if (!running || hidingLocker) return;
  if (!flashlightOn && battery <= 0) {
    notice(text('battEmpty'));
    gameAudio.cue('click');
    return;
  }
  flashlightOn = !flashlightOn;
  viewmodel.triggerTorchClick();
  syncControlsUI();
  gameAudio.cue('click');
}

function toggleCrouch() {
  if (!running || hidingLocker) return;
  crouching = !crouching;
  syncControlsUI();
}

function triggerScare(enemy) {
  if (scareCooldown > 0 || !running) return;
  clearScare();
  scareCooldown = 10;
  scareTime = 0.72;
  camShake = Math.max(camShake, 0.13);
  scareModel = enemy.mesh.clone(true);
  scareModel.position.set(0, -0.82, -1.25);
  scareModel.rotation.set(0, Math.PI, 0);
  scareModel.scale.setScalar(2.45);
  camera.add(scareModel);
  scareOverlay.classList.add('active');
  gameAudio.play('growl', 0.95, 0.52);
  gameAudio.cue('jumpscare');
  damageFlash = 0.42;
}

function shoot() {
  if (!running || hidingLocker) return;
  if (milk <= 0) { notice(text('empty')); return; }
  milk--;
  shotFlash = 0.14;
  camShake = Math.max(camShake, 0.018);
  micLevel = 1;
  viewmodel.triggerThrow();
  crosshair?.classList.add('recoil');
  setTimeout(() => crosshair?.classList.remove('recoil'), 160);
  gameAudio.play('splash', 0.52, 0.94 + rng() * 0.14);
  hud();
  emitNoise(px, pz, 8);

  camera.updateMatrixWorld(true);
  const origin = camera.position;
  const direction = camera.getWorldDirection(new THREE.Vector3());
  const raycaster = new THREE.Raycaster(origin, direction, 0, MILK_RANGE);
  const wallHit = wallRayTargets.length ? raycaster.intersectObjects(wallRayTargets, false)[0] : null;
  const wallDistance = wallHit?.distance ?? Infinity;
  const { target, blocked } = findShotTarget(origin, direction, wallDistance, enemies, CELL);
  const rightVec = new THREE.Vector3().crossVectors(direction, new THREE.Vector3(0, 1, 0)).normalize();
  const hitPoint = target ? new THREE.Vector3(target.x * CELL, 0.82, target.z * CELL) : (wallHit ? wallHit.point : null);
  milkSplash?.throwMilk(origin, direction, rightVec, hitPoint);

  if (target) {
    stunEnemy(target, difficulty.stun);
    target.mesh.scale.setScalar(0.8);
    const nx = target.x + direction.x * 0.45 / CELL;
    const nz = target.z + direction.z * 0.45 / CELL;
    if (clearAt(nx, target.z)) target.x = nx;
    if (clearAt(target.x, nz)) target.z = nz;
    camShake = Math.max(camShake, 0.025);
    gameAudio.play('growl', 0.3, 0.82, spatialPan(target.x, target.z));
    notice(text('hit'));
  } else if (blocked) {
    notice(text('blocked'));
  }
}

/* Spawn a terrifying non-lethal dark phantom egg that rushes the player then vanishes in static */
function spawnPhantom() {
  if (phantom || !models || hidingLocker) return;
  const dirX = -Math.sin(yaw), dirZ = -Math.cos(yaw);
  const distCells = 2.6;
  const sx = px + dirX * distCells;
  const sz = pz + dirZ * distCells;
  if (!cellAt(sx, sz) || !lineClear(px, pz, sx, sz)) return;

  const mesh = models.egg.clone(true);
  mesh.scale.setScalar(1.3);
  mesh.traverse(o => {
    if (o.isMesh && o.material) {
      o.material = new THREE.MeshBasicMaterial({ color: 0x090808, transparent: true, opacity: 0.78 });
    }
  });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff1e14 }));
    eye.position.set(side * 0.14, 0.62, 0.33);
    mesh.add(eye);
  }
  mesh.position.set(sx * CELL, 0.03, sz * CELL);
  mesh.rotation.y = Math.atan2(px - sx, pz - sz);
  world.add(mesh);
  phantom = { x: sx, z: sz, mesh, life: 0.78 };
  gameAudio.cue('stinger', 0);
}

function updateInteractAndRescue(dt) {
  let prompt = '';
  let progressRatio = 0;

  if (hidingLocker) {
    prompt = text('exitLockerPrompt');
  } else if (rescued === GOAL && secretWall &&
    Math.hypot(secretWall.xWorld - px * CELL, secretWall.zWorld - pz * CELL) < 1.45) {
    prompt = text('noclip');
  } else {
    const nearMouse = findNearestFriend();
    if (nearMouse) {
      prompt = text('rescuePrompt');
      const holdingE = Boolean(keys.e || interactTouchHeld);
      if (holdingE) {
        if (rescueTarget !== nearMouse) {
          rescueTarget = nearMouse;
          rescueProgress = 0;
        }
        rescueProgress += dt;
        rescueCryClock -= dt;
        // Mouse cries nervously during rescue, drawing nearby enemies!
        if (rescueCryClock <= 0) {
          rescueCryClock = 0.65;
          gameAudio.cue('squeak', spatialPan(nearMouse.x, nearMouse.z));
          emitNoise(nearMouse.x, nearMouse.z, 6.2);
          micLevel = Math.max(micLevel, 0.72);
        }
        if (rescueProgress >= RESCUE_DURATION) {
          const idx = friends.indexOf(nearMouse);
          if (idx !== -1) {
            world.remove(nearMouse.mesh);
            friends.splice(idx, 1);
            rescued++;
            milk = Math.min(MAX_MILK, milk + difficulty.rescueMilk);
            fear = Math.max(0, fear - 0.3);
            gameAudio.play('rescue', 0.48, 1 + 0.06 * rescued);
            notice(text('save').replace('{n}', rescued));
            hud();
            updateExit();
          }
          rescueTarget = null;
          rescueProgress = 0;
        }
      } else {
        // Decay slowly rather than instant reset for fairness
        rescueProgress = Math.max(0, rescueProgress - dt * 0.45);
      }
      progressRatio = Math.min(1, rescueProgress / RESCUE_DURATION);
    } else {
      rescueProgress = Math.max(0, rescueProgress - dt * 0.7);
      if (rescueProgress === 0) rescueTarget = null;
      const nearLocker = findNearestLocker();
      if (nearLocker) prompt = text('hidePrompt');
    }
  }

  if (ui.interact) {
    ui.interact.classList.toggle('show', Boolean(prompt));
    if (prompt && ui.interactText) ui.interactText.textContent = prompt;
    if (ui.interactFill) ui.interactFill.style.width = `${Math.round(progressRatio * 100)}%`;
  }
  if (interactTouchBtn) {
    interactTouchBtn.classList.toggle('available', Boolean(prompt));
  }
}

function move(dt) {
  doorNoticeCooldown = Math.max(0, doorNoticeCooldown - dt);
  sonarCooldown = Math.max(0, sonarCooldown - dt);
  sonarReveal = Math.max(0, sonarReveal - dt);

  // Hand-crank recharge (Hold R)
  const cranking = Boolean(!hidingLocker && (keys.r || crankTouchHeld) && battery < 100);
  if (cranking) {
    battery = Math.min(100, battery + dt * 26);
    crankClock -= dt;
    if (crankClock <= 0) {
      crankClock = 0.22;
      gameAudio.cue('crank');
      emitNoise(px, pz, 5.5);
      micLevel = Math.max(micLevel, 0.74);
    }
  } else if (flashlightOn && battery > 0) {
    // Drain flashlight gently (~95s full charge on normal)
    const drainRate = difficultyKey === 'hard' ? 1.25 : difficultyKey === 'easy' ? 0.8 : 1.05;
    battery = Math.max(0, battery - dt * drainRate);
    if (battery === 0) {
      flashlightOn = false;
      gameAudio.cue('click');
      notice(text('battEmpty'));
      syncControlsUI();
    }
  }

  // If hiding inside a metal locker, lock movement and peek through louvers
  if (hidingLocker) {
    stamina = Math.min(100, stamina + 18 * dt);
    camShake = Math.max(0, camShake - dt * 0.24);
    const sx = camShake > 0 ? (rng() - 0.5) * camShake : 0;
    const sy = camShake > 0 ? (rng() - 0.5) * camShake : 0;
    const [dx, dz] = hidingLocker.side;
    camera.position.set(hidingLocker.xWorld - dx * 0.14 + sx, 1.32 + sy, hidingLocker.zWorld - dz * 0.14);
    camera.rotation.set(Math.max(-0.25, Math.min(0.25, pitch)), hidingLocker.lookYaw + lockerYawOffset + sx, sx * 0.6, 'YXZ');
    micLevel += (0.04 - micLevel) * Math.min(1, dt * 6);
    renderMicBars();

    if (lockerEntrySeen) {
      lockerBangTimer -= dt;
      if (lockerBangTimer <= 0) {
        // Monster slams locker open and hits player
        camShake = 0.14;
        exitLocker(true);
        hp -= difficulty.damage;
        damageFlash = 0.45;
        hud();
        if (hp <= 0) {
          running = false;
          const deathEntry = entryId;
          setTimeout(() => { if (open && entryId === deathEntry && phase === 'play') end(false); }, 580);
        }
      }
    }
    updateInteractAndRescue(dt);
    return;
  }

  let forward = (keys.w || keys.ArrowUp ? 1 : 0) - (keys.s || keys.ArrowDown ? 1 : 0) - joyY;
  let strafe = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) + joyX;
  if (keys.ArrowLeft) yaw += dt * 1.9;
  if (keys.ArrowRight) yaw -= dt * 1.9;
  const len = Math.hypot(forward, strafe);
  if (len > 1) { forward /= len; strafe /= len; }

  const wantsSprint = (keys.Shift || sprintTouch) && !cranking;
  if (wantsSprint && crouching && len > 0.05) {
    crouching = false;
    syncControlsUI();
  }
  if (sprintExhausted && stamina >= 35) sprintExhausted = false;
  const sprinting = len > 0.03 && wantsSprint && !sprintExhausted && stamina > 0 && !crouching;
  const baseSpeed = cranking ? 1.15 : sprinting ? 3.55 : crouching ? 1.34 : 2.25;
  const speed = baseSpeed / CELL;

  let moved = 0;
  if (len > 0.03) {
    const oldX = px, oldZ = pz;
    const dx = (-Math.sin(yaw) * forward + Math.cos(yaw) * strafe) * speed * dt;
    const dz = (-Math.cos(yaw) * forward - Math.sin(yaw) * strafe) * speed * dt;
    if (clearAt(px + dx, pz)) px += dx;
    if (clearAt(px, pz + dz)) pz += dz;
    moved = Math.hypot(px - oldX, pz - oldZ) * CELL;
    stepClock += moved;
    const stride = crouching ? 1.38 : 1.15;
    if (stepClock > stride) {
      stepClock = 0;
      const stepVol = crouching ? 0.09 : sprinting ? 0.36 : 0.25;
      gameAudio.play('step', stepVol, (crouching ? 0.78 : 0.92) + rng() * 0.16);
      const noiseRadius = sprinting ? 5.6 : crouching ? 0.65 : 1.85;
      emitNoise(px, pz, noiseRadius);
      micLevel = Math.max(micLevel, sprinting ? 0.88 : crouching ? 0.22 : 0.48);
    }
  }

  const moving = moved > 0.001;
  stamina = Math.max(0, Math.min(100, stamina + (moving ? (sprinting ? -difficulty.staminaDrain : difficulty.staminaRecovery) : 16) * dt));
  if (stamina === 0) { sprintExhausted = true; sprintTouch = false; }

  const targetEye = crouching ? CROUCH_EYE : STAND_EYE;
  currentEye += (targetEye - currentEye) * Math.min(1, dt * 11);
  const bob = moving ? Math.sin(elapsed * speed * CELL * 8.5) * (sprinting ? 0.036 : crouching ? 0.014 : 0.024) : Math.sin(elapsed * 1.7) * 0.006;
  const targetRoll = moving ? -strafe * (sprinting ? 0.03 : 0.018) : 0;
  camRoll += (targetRoll - camRoll) * Math.min(1, dt * 8);
  camShake = Math.max(0, camShake - dt * 0.24);
  const shakeX = camShake > 0 ? (rng() - 0.5) * camShake : 0;
  const shakeY = camShake > 0 ? (rng() - 0.5) * camShake : 0;

  camera.position.set(px * CELL + shakeX, currentEye + bob + shakeY, pz * CELL);
  camera.rotation.set(pitch + shakeY * 0.6, yaw + shakeX * 0.6, camRoll + shakeX * 0.8, 'YXZ');

  if (torch) {
    const sway = moving ? Math.cos(elapsed * speed * CELL * 4.25) * (sprinting ? 0.044 : 0.02) : Math.sin(elapsed * 1.15) * 0.008;
    torch.target.position.set(sway, -0.05 + bob * 0.85, -1);
  }

  viewmodel.update(dt, elapsed, {
    moving, sprinting, crouching, flashlightOn, cranking, battery, milk, maxMilk: difficulty.startingMilk,
  });

  const targetMic = cranking ? 0.68 : moving ? (sprinting ? 0.72 : crouching ? 0.16 : 0.36) : 0.08;
  micLevel += (targetMic - micLevel) * Math.min(1, dt * 5);
  renderMicBars();

  // Live HUD bar updates
  const stamVal = Math.ceil(stamina);
  ui.stamina.textContent = stamVal;
  if (ui.staminaBar) ui.staminaBar.style.width = `${stamVal}%`;
  ui.staminaWrap.classList.toggle('low', stamina < 25);

  const battVal = Math.max(0, Math.ceil(battery));
  if (ui.batt) ui.batt.textContent = `${battVal}%`;
  if (ui.battBar) ui.battBar.style.width = `${battVal}%`;
  if (ui.battWrap) ui.battWrap.classList.toggle('low', battery < 25);

  // Spare milk bottle pickups
  for (let i = milkPickups.length - 1; i >= 0; i--) {
    const p = milkPickups[i];
    p.mesh.position.y = 0.05 + Math.sin(elapsed * 2.2 + p.phase) * 0.05;
    p.mesh.rotation.y = elapsed * 0.8 + p.phase;
    if (Math.hypot(p.x - px, p.z - pz) * CELL < 0.9) {
      world.remove(p.mesh);
      milkPickups.splice(i, 1);
      const gain = Math.min(3, MAX_MILK - milk);
      milk = Math.min(MAX_MILK, milk + 3);
      gameAudio.cue('pickup');
      notice(text('milkPickup').replace('{n}', gain > 0 ? gain : 3));
      hud();
    }
  }

  // Spare flashlight battery pickups
  for (let i = batteryPickups.length - 1; i >= 0; i--) {
    const b = batteryPickups[i];
    b.mesh.position.y = 0.05 + Math.sin(elapsed * 2.5 + b.phase) * 0.04;
    b.mesh.rotation.y = elapsed * 1.0 + b.phase;
    if (Math.hypot(b.x - px, b.z - pz) * CELL < 0.9) {
      world.remove(b.mesh);
      batteryPickups.splice(i, 1);
      const gain = Math.min(45, Math.ceil(100 - battery));
      battery = Math.min(100, battery + 45);
      gameAudio.cue('pickup');
      notice(text('battPickup').replace('{n}', gain > 0 ? gain : 45));
      hud();
    }
  }

  // Animate lost mice gently
  for (const f of friends) {
    f.mesh.position.y = 0.08 + Math.sin(elapsed * 2.2 + f.phase) * 0.08;
    f.mesh.rotation.y = Math.sin(elapsed + f.phase) * 0.25;
  }

  updateInteractAndRescue(dt);

  const exitDistance = Math.hypot(exit.x - px, exit.z - pz);
  if (rescued === GOAL && exitDoor.position.y > 1.8 && exitDistance * CELL < 0.85) end(true);
  else if (rescued < GOAL && exitDistance * CELL < 1.45 && doorNoticeCooldown === 0) {
    notice(text('locked'));
    doorNoticeCooldown = 4;
  }
}

function updateEnemies(dt) {
  spottedNoticeCooldown = Math.max(0, spottedNoticeCooldown - dt);
  const hiddenSafely = Boolean(hidingLocker && !lockerEntrySeen);
  const env = {
    px, pz,
    lineClear: hiddenSafely ? () => false : lineClear,
    route, neighbors, clearAt, random: rng, scale: CELL,
    sightScale: difficulty.sight, speedScale: difficulty.speed,
    blackout: blackout > 0, flashlight: flashlightOn && battery > 0, crouching,
    exitReady: rescued === GOAL, exit,
    guardPost: exit ? (() => { const p = neighbors(exit.x, exit.z)[0]; return p ? { x: p[0], z: p[1] } : exit; })() : null,
  };

  for (const e of enemies) {
    const result = stepEnemy(e, dt, env);
    const pan = spatialPan(e.x, e.z);
    const distMeters = Math.hypot(e.x - px, e.z - pz) * CELL;

    // Spatialized heavy enemy footsteps so player hears monsters stalking in the dark
    const movedStep = Math.hypot(e.x - e.prevX, e.z - e.prevZ) * CELL;
    e.prevX = e.x; e.prevZ = e.z;
    e.stepDist += movedStep;
    if (e.stepDist > 1.05 && distMeters < 11) {
      e.stepDist = 0;
      const vol = Math.max(0.05, (1 - distMeters / 11) * (e.state === 'chase' ? 0.45 : 0.24));
      gameAudio.play('step', vol, 0.58 + rng() * 0.12, pan);
    }

    if (result.spotted && spottedNoticeCooldown === 0) {
      notice(text('spotted'));
      gameAudio.play('growl', 0.55, 0.88, pan);
      gameAudio.cue('stinger', pan);
      camShake = Math.max(camShake, 0.036);
      fear = Math.min(1, fear + 0.28);
      spottedNoticeCooldown = 2.4;
      threatSoundClock = 5;
    }

    const jitter = e.state === 'chase' ? (rng() - 0.5) * 0.045 : 0;
    e.mesh.position.set(e.x * CELL + jitter, 0.03 + Math.sin(elapsed * 2 + e.phase) * 0.025, e.z * CELL + jitter);
    e.mesh.rotation.y = Math.atan2(e.faceX, e.faceZ);

    // Keep patrolling eggs dark & eerie; only reveal subtle stun halo when hit by milk
    const glow = e.mesh.children[1];
    if (e.state === 'stunned') {
      glow.material.color.setHex(0x8ad9ff);
      glow.material.opacity = 0.46;
    } else if (e.state === 'chase') {
      glow.material.color.setHex(0xff2018);
      glow.material.opacity = 0.22;
    } else {
      glow.material.opacity = 0;
    }

    const scale = e.mesh.scale.x + (1.25 - e.mesh.scale.x) * Math.min(1, dt * 6);
    e.mesh.scale.setScalar(scale);

    if (!hiddenSafely && e.state === 'chase' && scareCooldown <= 0 &&
      distMeters < 1.75 && lineClear(e.x, e.z, px, pz)) {
      triggerScare(e);
    }

    if (!hiddenSafely && result.attacked) {
      triggerScare(e);
      hp -= difficulty.damage;
      damageFlash = 0.45;
      camShake = Math.max(camShake, 0.1);
      gameAudio.play('growl', 0.52, 0.7, pan);
      hud();
      if (hp <= 0) {
        running = false;
        const deathEntry = entryId;
        setTimeout(() => { if (open && entryId === deathEntry && phase === 'play') end(false); }, 580);
        return;
      }
    }
  }
}

function updateAtmosphere(dt) {
  // Cascading Domino Blackout
  powerClock -= dt;
  if (powerClock <= 0 && blackout <= 0) {
    blackout = 5.5 + rng() * 3.5;
    blackoutElapsed = 0;
    powerClock = 28 + rng() * 20;
    wasBlackout = true;
    notice(text('powerOut'));
    gameAudio.cue('power');
    camShake = Math.max(camShake, 0.022);
    // Assign staggered trip delays from farthest light toward the player
    const maxDist = Math.max(1, ...fluorescents.map(f => Math.hypot(f.light.position.x - px * CELL, f.light.position.z - pz * CELL)));
    for (const f of fluorescents) {
      const dist = Math.hypot(f.light.position.x - px * CELL, f.light.position.z - pz * CELL);
      f.offDelay = Math.max(0, (1 - dist / maxDist) * 1.1);
      f.tripped = false;
    }
  }
  if (blackout > 0) {
    blackoutElapsed += dt;
    blackout = Math.max(0, blackout - dt);
  }
  if (wasBlackout && blackout <= 0) {
    wasBlackout = false;
    notice(text('powerBack'));
    gameAudio.cue('flicker');
  }

  const lightActive = flashlightOn && battery > 0 && !hidingLocker;
  baseLight.intensity = blackout > 0 ? 0.035 : lightActive ? 0.30 : 0.14;
  if (scene.fog) scene.fog.density = blackout > 0 ? 0.145 : 0.088;

  // Spatialized true/false mouse cries
  mouseCryClock -= dt;
  if (mouseCryClock <= 0 && friends.length) {
    const fake = rng() < 0.42;
    const possible = [];
    if (fake) {
      for (let z = 1; z < N - 1; z++) {
        for (let x = 1; x < N - 1; x++) {
          if (floorAt(x, z) && Math.hypot(x - px, z - pz) > 2 && Math.hypot(x - px, z - pz) < 5 &&
            friends.every(f => Math.hypot(f.x - x, f.z - z) > 3)) possible.push({ x, z });
        }
      }
    }
    const source = possible.length ? pick(possible) : pick(friends);
    const isFake = fake && possible.length > 0;
    emitNoise(source.x, source.z, 7);
    if (Math.hypot(source.x - px, source.z - pz) * CELL < 12) {
      const pan = spatialPan(source.x, source.z);
      const direction = relativeDirectionLabel(source.x, source.z);
      notice(text(isFake ? 'falseCry' : 'mouseCry').replace('{direction}', direction));
      gameAudio.cue('squeak', pan);
      if (isFake) {
        const currentEntry = entryId;
        setTimeout(() => { if (open && running && entryId === currentEntry) gameAudio.cue('squeak', pan); }, 190);
        setTimeout(() => { if (open && running && entryId === currentEntry) gameAudio.cue('scratch', pan); }, 470);
      }
    }
    mouseCryClock = 10 + rng() * 10;
  }

  // Threat & Psychological Fear Director
  let nearest = Infinity, nearestEnemy = null;
  for (const enemy of enemies) {
    if (enemy.state !== 'stunned') {
      const dist = Math.hypot(enemy.x - px, enemy.z - pz) * CELL;
      if (dist < nearest) { nearest = dist; nearestEnemy = enemy; }
    }
  }
  const threat = Math.max(0, Math.min(1, (6.5 - nearest) / 5.2));
  const inDarkness = blackout > 0 || !lightActive;
  fear = Math.max(0, Math.min(1, fear + ((inDarkness ? 0.045 : -0.025) + threat * 0.14) * dt));
  gameAudio.setThreat(threat, blackout > 0, fear);

  // Psychological horror events (whispers, phantom footsteps behind you, phantom egg rush)
  hallucinationClock -= dt;
  if (hallucinationClock <= 0 && !hidingLocker && (fear > 0.28 || blackout > 0 || rescued >= 1)) {
    const roll = rng();
    if (roll < 0.38) {
      // Close-ear raspy whisper from left or right
      const earPan = rng() < 0.5 ? -0.95 : 0.95;
      gameAudio.cue('whisper', earPan);
      damageFlash = Math.max(damageFlash, 0.08);
    } else if (roll < 0.72) {
      // Rapid phantom footsteps rushing up behind you (nobody is there when you turn!)
      const currentEntry = entryId;
      for (let k = 0; k < 3; k++) {
        setTimeout(() => {
          if (open && running && entryId === currentEntry) {
            gameAudio.play('step', 0.22 + k * 0.12, 0.75 + k * 0.08, (k - 1) * 0.25);
          }
        }, k * 210);
      }
    } else {
      spawnPhantom();
    }
    hallucinationClock = Math.max(10, 22 - fear * 10) + rng() * 10;
  }

  // Update phantom rush hallucination
  if (phantom) {
    phantom.life -= dt;
    const dx = px - phantom.x, dz = pz - phantom.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.1) {
      phantom.x += (dx / d) * (4.6 / CELL) * dt;
      phantom.z += (dz / d) * (4.6 / CELL) * dt;
      phantom.mesh.position.set(phantom.x * CELL + (rng() - 0.5) * 0.06, 0.04, phantom.z * CELL + (rng() - 0.5) * 0.06);
      phantom.mesh.rotation.y = Math.atan2(dx, dz);
    }
    if (phantom.life <= 0 || d * CELL < 1.15) {
      gameAudio.cue('phantom', spatialPan(phantom.x, phantom.z));
      camShake = Math.max(camShake, 0.05);
      damageFlash = Math.max(damageFlash, 0.18);
      clearPhantom();
    }
  }

  const pulse = (Math.sin(elapsed * (3 + threat * 2.5)) + 1) * 0.5;
  flickerCueCooldown = Math.max(0, flickerCueCooldown - dt);

  for (const fixture of fluorescents) {
    const isOut = blackout > 0 && blackoutElapsed >= fixture.offDelay;
    if (isOut && !fixture.tripped) {
      fixture.tripped = true;
      gameAudio.cue('breaker', spatialPan(fixture.light.position.x / CELL, fixture.light.position.z / CELL));
    }
    const flicker = fixture.faulty && (Math.sin(elapsed * 16 + fixture.phase) > 0.91 ||
      Math.sin(elapsed * 31 + fixture.phase * 2) > 0.98);
    fixture.light.intensity = isOut ? 0.01 : flicker ? 0.16 : (rescued === GOAL && fixture.faulty ? 3.2 : 4.7) + Math.sin(elapsed * 2 + fixture.phase) * 0.35;
    fixture.light.color.setHex(rescued === GOAL && fixture.faulty ? 0xff705c : 0xffe7a3);
    fixture.panel.material.color.setHex(
      isOut ? 0x151610 :
      flicker ? 0x26281e :
      rescued === GOAL && fixture.faulty ? 0xff9280 : 0xe8dfa5
    );
    if (flicker && !isOut && flickerCueCooldown <= 0) {
      const fDist = Math.hypot(fixture.light.position.x - px * CELL, fixture.light.position.z - pz * CELL);
      if (fDist < 7) {
        gameAudio.cue('flicker', spatialPan(fixture.light.position.x / CELL, fixture.light.position.z / CELL));
        flickerCueCooldown = 2.2 + rng() * 2.4;
      }
    }
  }

  // Flashlight beam with low-battery brownout sputter
  const lowBattFlicker = battery < 24 && Math.sin(elapsed * 42) > 0.78 ? 0.35 : 1;
  const battScale = battery < 12 ? 0.45 + (battery / 12) * 0.55 : 1;
  const torchFlutter = lightActive && (threat > 0.5 || powerClock < 1.5) && Math.sin(elapsed * 47) > 0.91 ? 0.58 : 1;
  torch.intensity = lightActive ? (shotFlash > 0 ? 40 : 28) * battScale * lowBattFlicker * torchFlutter : 0;

  const red = damageFlash > 0 ? Math.min(0.82, 0.45 + damageFlash) : threat * (0.2 + 0.14 * pulse);
  const edge = red > 0 ? `rgba(88,6,6,${0.56 + red})` : `rgba(0,0,0,${0.78 + fear * 0.16})`;
  const vig = document.querySelector('.br-vignette');
  if (vig) vig.style.background = `radial-gradient(ellipse at center,transparent ${Math.round(28 - fear * 8)}%,rgba(0,0,0,.55) 68%,${edge} 100%)`;
  const scan = document.querySelector('.br-scanlines');
  if (scan) scan.style.opacity = String(0.5 + threat * 0.25 + fear * 0.16 + (blackout > 0 ? 0.14 : 0));

  const glitchLevel = Math.min(1, threat * 0.72 + fear * 0.35 + (damageFlash > 0 ? 0.9 : 0) + (blackout > 0 ? 0.38 : 0));
  screen.style.setProperty('--br-threat', threat.toFixed(3));
  screen.style.setProperty('--br-glitch', glitchLevel.toFixed(3));
  screen.classList.toggle('glitching', glitchLevel > 0.42);

  threatSoundClock = Math.max(0, threatSoundClock - dt);
  if (threat > 0.6 && threatSoundClock === 0 && nearestEnemy) {
    gameAudio.play('growl', 0.28, 0.62, spatialPan(nearestEnemy.x, nearestEnemy.z));
    threatSoundClock = 3.6 + rng() * 2.2;
  }

  aimCheckClock -= dt;
  if (aimCheckClock <= 0 && crosshair) {
    aimCheckClock = 0.07;
    const origin = camera.position;
    const dir = camera.getWorldDirection(new THREE.Vector3());
    const locked = !hidingLocker && milk > 0 && Boolean(findShotTarget(origin, dir, MILK_RANGE, enemies, CELL).target);
    crosshair.classList.toggle('locked', locked);
  }
}

function updateAnomalies() {
  for (const a of anomalies) {
    const d = Math.hypot(a.x - px, a.z - pz);
    if (d < 1.55) a.seen = true;
    if (a.seen && !a.changed && d > 3.4) {
      const facing = (-(a.x - px) * Math.sin(yaw) - (a.z - pz) * Math.cos(yaw)) / (d || 1);
      if (facing < 0.15 || !lineClear(px, pz, a.x, a.z)) {
        a.changed = true;
        a.mesh.visible = true;
      }
    }
    const looking = (-(a.x - px) * Math.sin(yaw) - (a.z - pz) * Math.cos(yaw)) / (d || 1) > 0.25;
    if (a.changed && !a.announced && d < 1.85 && looking) {
      a.announced = true;
      fear = Math.min(1, fear + 0.35);
      notice(text('wallChanged'));
      gameAudio.cue('anomaly', spatialPan(a.x, a.z));
      camShake = Math.max(camShake, 0.025);
    }
  }
  if (!secretWall) return;
  const active = rescued === GOAL;
  secretWall.mesh.visible = active;
  secretWall.material.opacity = active ? 0.14 + 0.56 * Math.pow(Math.max(0, Math.sin(elapsed * 5)), 4) : 0;
  secretWall.light.intensity = active ? secretWall.material.opacity * 2.6 : 0;
  const secretDistance = Math.hypot(secretWall.xWorld - px * CELL, secretWall.zWorld - pz * CELL);
  if (active && secretDistance < 5.2 && !secretWall.hinted) {
    secretWall.hinted = true;
    notice(text('secretNear'));
    gameAudio.cue('anomaly', spatialPan(secretWall.xWorld / CELL, secretWall.zWorld / CELL));
  }
}

function frame(t) {
  raf = 0;
  if (!running) return;
  const dt = Math.min(0.05, (t - lastTime) / 1000 || 0);
  lastTime = t;
  if (document.hidden) { raf = requestAnimationFrame(frame); return; }

  elapsed += dt;
  move(dt);
  if (running) updateAnomalies();

  scareCooldown = Math.max(0, scareCooldown - dt);
  if (scareTime > 0) {
    scareTime -= dt;
    if (scareModel) {
      scareModel.position.z = Math.min(-0.56, scareModel.position.z + dt * 5.2);
      scareModel.position.x = (rng() - 0.5) * 0.12;
      scareModel.position.y = -0.84 + (rng() - 0.5) * 0.1;
      scareModel.rotation.z = (rng() - 0.5) * 0.25;
    }
    if (scareTime <= 0) clearScare();
  }
  if (!running) return;

  if (exitOpening) exitDoor.position.y = Math.min(2.7, exitDoor.position.y + dt * 1.7);
  updateEnemies(dt);
  shotFlash = Math.max(0, shotFlash - dt);
  damageFlash = Math.max(0, damageFlash - dt);
  updateAtmosphere(dt);
  dustSystem?.update(dt, elapsed, px * CELL, pz * CELL, flashlightOn && battery > 0, blackout > 0);
  milkSplash?.update(dt);

  ui.clock.textContent = formatTimecode(elapsed);
  objective();
  renderer.render(scene, camera);
  if (running) raf = requestAnimationFrame(frame);
}

function enter(preferences) {
  const currentEntry = ++entryId;
  stopLobbyShowcase();
  difficultyKey = getDifficulty(preferences?.difficulty);
  difficulty = DIFFICULTIES[difficultyKey];
  audioPrefs = { music: preferences?.music !== false, sfx: preferences?.sfx !== false };
  gameAudio.setPreferences(audioPrefs);
  open = true;
  phase = 'intro';
  screen.classList.remove('playing', 'finale', 'glitching', 'low-hp', 'in-locker');
  flashlightOn = true;
  crouching = false;
  hidingLocker = null;
  syncControlsUI();
  ui.start.disabled = false;

  if (!initRenderer()) {
    syncMask();
    ui.message.textContent = text('webglError');
    ui.start.disabled = true;
    mask.classList.remove('hide');
    return;
  }

  clearWorld();
  friends = []; enemies = []; milkPickups = []; batteryPickups = []; lockers = []; exit = null;
  hp = 100; milk = difficulty.startingMilk; battery = 100; stamina = 100;
  sprintExhausted = false; rescued = 0; elapsed = 0; fear = 0;
  viewmodel.setVisible(false);
  syncMask();
  mask.classList.remove('hide');
  ui.message.textContent = text('loading');
  ui.start.disabled = true;
  ui.load.classList.remove('hide');

  let modelPart = 0, audioPart = 0;
  const updateLoad = () => {
    if (currentEntry !== entryId) return;
    const percent = Math.round((modelPart * 0.75 + audioPart * 0.25) * 100);
    ui.loadFill.style.width = percent + '%';
    ui.loadPct.textContent = percent + '%';
    ui.load.setAttribute('aria-valuenow', String(percent));
  };
  updateLoad();

  Promise.all([
    loadModels(value => { modelPart = value; updateLoad(); }),
    gameAudio.prepare(value => { audioPart = value; updateLoad(); }),
  ]).then(() => {
    if (!open || currentEntry !== entryId) return;
    rng = seeded((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
    buildWorld();
    viewmodel.setVisible(true);
    syncMask();
    ui.start.disabled = false;
    renderer.render(scene, camera);
    ui.load.classList.add('hide');
  }).catch(err => {
    console.error('[backrooms3d] character model load failed', err);
    if (open && currentEntry === entryId) {
      ui.load.classList.add('hide');
      ui.message.textContent = text('modelError');
      ui.start.disabled = true;
    }
  });
}

function leave() {
  entryId++;
  open = false;
  running = false;
  phase = 'lobby';
  screen.classList.remove('playing', 'finale', 'glitching', 'low-hp', 'crouching', 'in-locker');
  if (raf) { cancelAnimationFrame(raf); raf = 0; }
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  gameAudio.stop();
  clearScare();
  clearWorld();
  Object.keys(keys).forEach(k => delete keys[k]);
  joyX = joyY = 0;
  sprintTouch = false;
  interactTouchHeld = false;
  crankTouchHeld = false;
  startLobbyShowcase();
}

/* Input listeners attached once */
window.addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => {
  lastTime = performance.now();
  if (open && running && document.hidden) pause();
});
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) hadPointerLock = true;
  else if (open && running && hadPointerLock) pause();
});
window.addEventListener('keydown', e => {
  if (!open) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  keys[k] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k)) e.preventDefault();
  if (k === 'Escape' && running) pause();
  if (k === 'f' && running && !e.repeat) toggleFlashlight();
  if ((k === 'c' || k === 'Control') && running && !e.repeat) toggleCrouch();
  if (k === 'q' && running && !e.repeat) triggerSonar();
  if (k === 'e' && running && !e.repeat) handleInteractTap();
  if ((k === ' ' || k === 'Enter') && running && !e.repeat) shoot();
});
window.addEventListener('keyup', e => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  keys[k] = false;
});

function touchPoint(e) {
  if (matchMedia('(pointer:coarse) and (orientation:portrait) and (max-width:700px)').matches) {
    return { x: e.clientY, y: window.innerWidth - e.clientX };
  }
  return { x: e.clientX, y: e.clientY };
}

canvas.addEventListener('pointerdown', e => {
  if (!running) return;
  const point = touchPoint(e);
  if (e.pointerType === 'mouse') {
    if (document.pointerLockElement !== canvas && canvas.requestPointerLock && !lockAttempted) {
      lockAttempted = true;
      lockPointer();
      canvas._look = { id: e.pointerId, x: point.x, y: point.y };
      return;
    }
    shoot();
  } else if (point.x > canvas.clientWidth * 0.32) {
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    canvas._look = { id: e.pointerId, x: point.x, y: point.y };
  }
});

canvas.addEventListener('pointermove', e => {
  if (!running) return;
  if (document.pointerLockElement === canvas) {
    if (hidingLocker) {
      lockerYawOffset = Math.max(-0.46, Math.min(0.46, lockerYawOffset - e.movementX * 0.002));
      pitch = Math.max(-0.25, Math.min(0.25, pitch - e.movementY * 0.002));
    } else {
      yaw -= e.movementX * 0.0026;
      pitch = Math.max(-1.18, Math.min(1.18, pitch - e.movementY * 0.0026));
      viewmodel?.addLookSway(e.movementX, e.movementY);
    }
  } else if (canvas._look?.id === e.pointerId) {
    const point = touchPoint(e);
    const dx = point.x - canvas._look.x, dy = point.y - canvas._look.y;
    canvas._look.x = point.x; canvas._look.y = point.y;
    if (hidingLocker) {
      lockerYawOffset = Math.max(-0.46, Math.min(0.46, lockerYawOffset - dx * 0.004));
      pitch = Math.max(-0.25, Math.min(0.25, pitch - dy * 0.004));
    } else {
      yaw -= dx * 0.0055;
      pitch = Math.max(-1.18, Math.min(1.18, pitch - dy * 0.0055));
      viewmodel?.addLookSway(dx * 2, dy * 2);
    }
  }
});
canvas.addEventListener('pointerup', e => { if (canvas._look?.id === e.pointerId) canvas._look = null; });
canvas.addEventListener('pointercancel', () => { canvas._look = null; });

const joystick = document.getElementById('br-j'), knob = document.getElementById('br-jk');
let joystickId = null;
function setStick(e) {
  const r = joystick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const point = touchPoint(e), center = touchPoint({ clientX: cx, clientY: cy });
  let x = (point.x - center.x) / 50, y = (point.y - center.y) / 50;
  const len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len; }
  joyX = x; joyY = y;
  knob.style.left = (50 + x * 35) + '%';
  knob.style.top = (50 + y * 35) + '%';
}
joystick.addEventListener('pointerdown', e => { e.preventDefault(); joystickId = e.pointerId; joystick.setPointerCapture(e.pointerId); setStick(e); });
joystick.addEventListener('pointermove', e => { if (joystickId === e.pointerId) setStick(e); });
function releaseStick(e) {
  if (joystickId !== e.pointerId) return;
  joystickId = null; joyX = joyY = 0;
  knob.style.left = '50%'; knob.style.top = '50%';
}
joystick.addEventListener('pointerup', releaseStick);
joystick.addEventListener('pointercancel', releaseStick);

document.getElementById('br-fire').addEventListener('pointerdown', e => { e.preventDefault(); shoot(); });
flashlightButton.addEventListener('pointerdown', e => { e.preventDefault(); toggleFlashlight(); });
if (crouchButton) crouchButton.addEventListener('pointerdown', e => { e.preventDefault(); toggleCrouch(); });
if (sonarButton) sonarButton.addEventListener('pointerdown', e => { e.preventDefault(); triggerSonar(); });
if (crouchTouchBtn) crouchTouchBtn.addEventListener('pointerdown', e => { e.preventDefault(); toggleCrouch(); });
if (sonarTouchBtn) sonarTouchBtn.addEventListener('pointerdown', e => { e.preventDefault(); triggerSonar(); });
if (interactTouchBtn) {
  interactTouchBtn.addEventListener('pointerdown', e => { e.preventDefault(); interactTouchHeld = true; handleInteractTap(); });
  interactTouchBtn.addEventListener('pointerup', () => { interactTouchHeld = false; });
  interactTouchBtn.addEventListener('pointercancel', () => { interactTouchHeld = false; });
}
if (crankTouchBtn) {
  crankTouchBtn.addEventListener('pointerdown', e => { e.preventDefault(); crankTouchHeld = true; });
  crankTouchBtn.addEventListener('pointerup', () => { crankTouchHeld = false; });
  crankTouchBtn.addEventListener('pointercancel', () => { crankTouchHeld = false; });
}

const runButton = document.getElementById('br-run');
runButton.addEventListener('pointerdown', e => { e.preventDefault(); sprintTouch = true; runButton.setPointerCapture(e.pointerId); });
runButton.addEventListener('pointerup', () => { sprintTouch = false; });
runButton.addEventListener('pointercancel', () => { sprintTouch = false; });

ui.start.addEventListener('click', start);

window.Backrooms3D = {
  initLobby: startLobbyShowcase,
  open: enter,
  stop: leave,
  pause,
  setAudioPrefs: prefs => { audioPrefs = { ...audioPrefs, ...prefs }; gameAudio.setPreferences(audioPrefs); },
  debug: () => ({
    hp, milk, battery, rescued, crouching, hiding: Boolean(hidingLocker), fear, difficulty: difficultyKey,
    enemies: enemies.map(e => ({ x: e.x, z: e.z, state: e.state })),
    friends: friends.length, lockers: lockers.length, batteries: batteryPickups.length, exit, px, pz, phase,
  }),
};
