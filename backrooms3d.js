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
  createFireDoor,
  createBreakerBox,
  createAlmondWaterPickup,
  createGlowstickMesh,
  createArchiveNotePickup,
} from './src/level-builder.js';
import { createViewmodel, createDustSystem, createMilkSplashSystem } from './src/viewmodel.js';

const screen = document.getElementById('backrooms-screen');
const canvas = document.getElementById('br-cv');
const mask = document.getElementById('br-mask');
const scareOverlay = document.getElementById('br-scare');
const crosshair = document.getElementById('br-crosshair');
const sonarWave = document.getElementById('br-sonar-wave');
const vignetteEl = document.querySelector('.br-vignette');
const scanlinesEl = document.querySelector('.br-scanlines');
const flashlightButton = document.getElementById('br-flashlight');
const crouchButton = document.getElementById('br-crouch');
const sonarButton = document.getElementById('br-sonar-btn');
const glowstickButton = document.getElementById('br-glow-btn');
const almondButton = document.getElementById('br-almond-btn');
const crouchTouchBtn = document.getElementById('br-crouch-touch');
const interactTouchBtn = document.getElementById('br-e-touch');
const breathTouchBtn = document.getElementById('br-breath-touch');
const sonarTouchBtn = document.getElementById('br-q-touch');
const crankTouchBtn = document.getElementById('br-r-touch');
const glowTouchBtn = document.getElementById('br-g-touch');
const almondTouchBtn = document.getElementById('br-h-touch');

const N = 25;
const CELL = 2.15;
const STAND_EYE = 1.20;
const CROUCH_EYE = 0.74;
const PLAYER_RADIUS = 0.22;
const GOAL = 3;
const MAX_MILK = 18;
const MAX_GLOWSTICKS = 6;
const MAX_ALMOND = 3;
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
  breathHud: document.getElementById('br-breath-hud'),
  breathText: document.getElementById('br-breath-text'),
  breathFill: document.getElementById('br-breath-fill'),
  exposureFill: document.getElementById('br-exposure-fill'),
  notePopup: document.getElementById('br-note-popup'),
  noteTitle: document.getElementById('br-note-title'),
  noteBody: document.getElementById('br-note-body'),
  toast: document.getElementById('br-toast'),
  kicker: document.getElementById('br-mask-kicker'),
  title: document.getElementById('br-mask-title'),
  message: document.getElementById('br-msg'),
  grade: document.getElementById('br-mask-grade'),
  stats: document.getElementById('br-mask-stats'),
  start: document.getElementById('br-start-btn'),
  tip: document.getElementById('br-tip'),
  load: document.getElementById('br-load'),
  loadFill: document.getElementById('br-load-fill'),
  loadPct: document.getElementById('br-load-pct'),
};

const ARCHIVE_NOTES = [
  {
    zhTitle: '档案碎片 #01 // 白眼异常体',
    zhBody: '不要背对白眼睛的那个家伙！手电照着它时它会诡异僵直，发出骨节响声……倒退着拉开距离，或者直接泼牛奶震退它。',
    enTitle: 'FILE #01 // WHITE-EYED WATCHER',
    enBody: 'Never turn your back on the white-eyed one. Staring at it in the light freezes it in place—back away slowly or splash it with milk.',
  },
  {
    zhTitle: '档案碎片 #02 // 柜内生存守则',
    zhBody: '铁皮柜能躲避追杀，但当奶蛋贴近百叶缝隙窥视时，死死按住【空格】屏住呼吸！逃跑时也可以反手按 E 甩上走廊防火门拖住它。',
    enTitle: 'FILE #02 // LOCKER & DOORS',
    enBody: 'When it peers through the locker slits, HOLD SPACE to hold your breath! You can also slam corridor fire doors (E) behind you to stall it.',
  },
  {
    zhTitle: '档案碎片 #03 // 物资与电路',
    zhBody: '按 G 扔荧光棒既能在路口做路标，落地声也能把巡逻的奶蛋引开。恐惧耳鸣或受伤时按 H 喝杏仁水。大停电时找红灯配电箱拉闸恢复供电！',
    enTitle: 'FILE #03 // SUPPLIES & POWER',
    enBody: 'Throw glowsticks (G) to mark turns or lure patrols. Drink Almond Water (H) to heal & clear fear. Pull red breaker boxes during blackouts!',
  },
];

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
    intro: 'Q 声呐 · E 躲柜/甩门/拉闸/按住救鼠 · 柜内遇险按住空格屏息 · G 扔荧光棒 · H 喝杏仁水 · R 手摇手电。留意白眼奶蛋——别轻易背对它！',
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
    pauseMsg: '黑暗里有什么东西正在盯着这卷录像。',
    tip: 'WASD 移动 · C 潜行 · Q 声呐 · E 互动/甩门/躲柜 · G 荧光棒 · H 杏仁水 · R 充手电',
    mobileTip: '左摇杆移动 · 右侧滑屏 · 利用下方快捷按键交互、屏息、投荧光棒与饮用杏仁水',
    save: '奶鼠已安全救出（{n} / 3）· 补充牛奶与荧光棒',
    milkPickup: '拾取遗落鲜奶 · 牛奶 +{n}',
    battPickup: '拾取备用电池 · 电量 +{n}%',
    almondPickup: '拾取杏仁水（按 H 饮用）· 当前 {n} 瓶',
    almondUsed: '饮用杏仁水 · 生命 +35 · 恐惧消散 · 肾上腺素冲刺 10s',
    almondEmpty: '没有杏仁水了！留意走廊里泛青光的玻璃瓶',
    glowEmpty: '荧光棒已用完（救出奶鼠可补充）',
    glowThrown: '已抛出化学荧光棒 · 标记路径并吸引附近动静',
    battEmpty: '手电电量耗尽！按住 R 手摇应急充电（注意声响）',
    hit: '命中奶蛋 · 暂时击退',
    spotted: '警告：黑暗中的奶蛋锁定了你！',
    watcherFrozen: '白眼奶蛋在你注视下僵直了……倒退着离开，别背对它！',
    locked: '出口已锁定 · 需先救齐 3 只奶鼠',
    loading: '正在同步角色模型与空间音频…',
    modelError: '角色模型加载失败，请刷新页面重试。',
    blocked: '视线被墙体遮挡，牛奶未命中',
    empty: '奶瓶已空！寻找走廊里的补给鲜奶',
    webglError: '无法初始化 WebGL 3D 场景，请检查浏览器硬件加速设置。',
    flashOn: 'F · 手电开', flashOff: 'F · 手电关',
    crouchOn: 'C · 潜行中', crouchOff: 'C · 站立',
    sonarReady: 'Q · 声呐', sonarCd: 'Q · 充能',
    glowLabel: 'G · 荧光棒', almondLabel: 'H · 杏仁水',
    finalRun: '出口闸门正在升起！全图奶蛋正全速合围，墙体空间出现裂隙！',
    powerOut: '区域跳闸大停电！可寻找红灯配电箱拉闸恢复供电',
    powerBack: '应急电路已恢复供电',
    breakerPulled: '总闸已合上！灯光恢复，但巨响惊动了走廊里的东西！',
    doorSlammed: '已反手甩上防火铁门！',
    doorBroken: '警告：防火铁门被奶蛋撞碎了！',
    mouseCry: '{direction}传来微弱的奶鼠歌声',
    falseCry: '{direction}传来诡异重复的歌声，紧接着是抓墙声…',
    wallChanged: '这面墙刚才……是这样的吗？',
    noclip: 'E · 穿过空间裂隙',
    hidePrompt: 'E · 躲进铁皮柜',
    exitLockerPrompt: 'E · 推门离开铁皮柜',
    rescuePrompt: '按住 E · 安抚并救出奶鼠（会发出声响）',
    breakerPrompt: 'E · 拉下应急配电总闸（恢复供电）',
    notePrompt: 'E · 拾取前任探索者档案笔记',
    doorClosePrompt: 'E · 反手关闭防火铁门',
    doorOpenPrompt: 'E · 推开防火铁门',
    lockerSafe: '已躲入铁皮柜 · 门外有动静时按住【空格】屏息',
    lockerCaught: '糟糕！奶蛋亲眼看见你钻进了柜子！',
    breathDanger: '奶蛋就在门外！按住【空格】屏住呼吸！',
    breathHolding: '屏住呼吸中……注意肺部氧气！',
    breathEscaped: '险些暴露……门外的脚步声逐渐远去了',
    breathFailed: '呼吸声暴露了你的位置！',
    secretNear: '空间监测异常：附近墙体正在闪烁',
    sonarPinged: '声呐脉冲已发出 · 小心引怪',
    noteFound: '已收集档案笔记（{n} / 3）',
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
    intro: 'Q sonar · E hide/slam doors/breaker/hold to rescue · Hold SPACE in lockers to hold breath · G glowstick · H almond water · R crank light.',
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
    pauseMsg: 'Something is watching from the dark.',
    tip: 'WASD move · C crouch · Q sonar · E interact/doors/lockers · G glowstick · H almond water · R crank',
    mobileTip: 'Left stick move · swipe look · use quick buttons to interact, hold breath, throw glowsticks & heal',
    save: 'MOUSE RESCUED ({n} / 3) · MILK & GLOWSTICK GAINED',
    milkPickup: 'SPARE MILK · +{n}',
    battPickup: 'BATTERY PACK · +{n}%',
    almondPickup: 'ALMOND WATER (Press H) · {n} held',
    almondUsed: 'ALMOND WATER · +35 HP · FEAR CLEARED · ADRENALINE 10s',
    almondEmpty: 'No Almond Water left!',
    glowEmpty: 'No glowsticks left!',
    glowThrown: 'GLOWSTICK THROWN · MARKS PATH & LURES PATROLS',
    battEmpty: 'FLASHLIGHT DEAD! Hold R to crank (noisy)',
    hit: 'EGG REPELLED',
    spotted: 'WARNING: SPOTTED IN THE DARK!',
    watcherFrozen: 'THE WHITE-EYED ONE FROZE UNDER YOUR GAZE… BACK AWAY!',
    locked: 'EXIT LOCKED · RESCUE ALL 3 MICE FIRST',
    loading: 'LOADING 3D ASSETS & SPATIAL AUDIO…',
    modelError: 'Failed to load character models.',
    blocked: 'BLOCKED BY WALL',
    empty: 'BOTTLE EMPTY · FIND SPARE MILK',
    webglError: 'WebGL failed to initialize.',
    flashOn: 'F · LIGHT ON', flashOff: 'F · LIGHT OFF',
    crouchOn: 'C · CROUCHING', crouchOff: 'C · STANDING',
    sonarReady: 'Q · SONAR', sonarCd: 'Q · CD',
    glowLabel: 'G · GLOW', almondLabel: 'H · ALMOND',
    finalRun: 'EXIT OPENING! THEY ARE CONVERGING. A WALL IS FLICKERING.',
    powerOut: 'MAJOR BLACKOUT! Pull a red breaker box to restore power',
    powerBack: 'EMERGENCY POWER RESTORED',
    breakerPulled: 'BREAKER PULLED! Lights back on — the noise echoed far!',
    doorSlammed: 'FIRE DOOR SLAMMED SHUT!',
    doorBroken: 'THE EGG BROKE THROUGH A FIRE DOOR!',
    mouseCry: 'Faint mouse singing echoes {direction}.',
    falseCry: 'A distorted song repeats {direction}, followed by scratching…',
    wallChanged: 'Was that wall always like this?',
    noclip: 'E · ENTER BREACH',
    hidePrompt: 'E · HIDE IN LOCKER',
    exitLockerPrompt: 'E · EXIT LOCKER',
    rescuePrompt: 'HOLD E · RESCUE MOUSE (MAKES NOISE)',
    breakerPrompt: 'E · PULL EMERGENCY BREAKER',
    notePrompt: 'E · READ SURVIVOR ARCHIVE FILE',
    doorClosePrompt: 'E · SLAM FIRE DOOR SHUT',
    doorOpenPrompt: 'E · OPEN FIRE DOOR',
    lockerSafe: 'IN LOCKER · HOLD SPACE TO HOLD BREATH IF IT APPROACHES',
    lockerCaught: 'IT SAW YOU CLIMB INTO THE LOCKER!',
    breathDanger: 'IT IS OUTSIDE! HOLD SPACE TO HOLD BREATH!',
    breathHolding: 'HOLDING BREATH… WATCH OXYGEN!',
    breathEscaped: 'Close call… the footsteps moved away.',
    breathFailed: 'Your breathing gave you away!',
    secretNear: 'SPATIAL ANOMALY DETECTED NEARBY',
    sonarPinged: 'SONAR PULSE SENT · STAY ALERT',
    noteFound: 'ARCHIVE NOTE COLLECTED ({n} / 3)',
  },
};

const text = key => copy[document.documentElement.lang.startsWith('en') ? 'en' : 'zh'][key];

let renderer, scene, camera, world, wallRayTargets = [], grid, exit;
let exitLight, exitMaterial, exitSignMaterial, exitDoor, exitIndicators = [], exitEdges = [], exitOpening = false;
let torch, baseLight, viewmodel = null, menuShowcase = null, menuRaf = 0;
let friends = [], enemies = [], milkPickups = [], batteryPickups = [], almondPickups = [];
let lockers = [], fireDoors = [], breakers = [], archiveNotes = [], activeGlowsticks = [];
let fluorescents = [], ceilingLightPool = [], glowLightPool = [], anomalies = [], secretWall = null;
let dustSystem = null, milkSplash = null, softGlowTex = null;
let scareModel = null, scareTime = 0, scareCooldown = 0;
let phantom = null;
let raf = 0;
let glowLightCursor = 0, domFxClock = 0, lastClockStr = '';

// Reusable scratch objects for zero-GC hot paths
const _tmpDir = new THREE.Vector3();
const _tmpUp = new THREE.Vector3(0, 1, 0);
const _tmpRight = new THREE.Vector3();
const _tmpHit = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();

const gameAudio = createGameAudio();
let open = false, running = false, phase = 'lobby', hadPointerLock = false, lockAttempted = false;
let hp = 100, milk = 12, battery = 100, stamina = 100, sprintExhausted = false, rescued = 0, elapsed = 0;
let glowsticks = 4, almondWaters = 1, adrenaline = 0;
let shotFlash = 0, damageFlash = 0, camShake = 0, camRoll = 0, currentEye = STAND_EYE;
let crouching = false, flashlightOn = true, micLevel = 0, fear = 0, tinnitusCooldown = 0;
let hidingLocker = null, lockerEntrySeen = false, lockerYawOffset = 0, lockerBangTimer = 0;
let breath = 100, lockerExposure = 0, wasHoldingBreath = false, lockerWasInDanger = false;
let rescueTarget = null, rescueProgress = 0, rescueCryClock = 0;
let sonarCooldown = 0, sonarReveal = 0, sonarLabel = '';
let crankClock = 0, interactTouchHeld = false, crankTouchHeld = false, breathTouchHeld = false;
let powerClock = 24, blackout = 0, blackoutElapsed = 0, wasBlackout = false;
let mouseCryClock = 0, flickerCueCooldown = 0, hallucinationClock = 14, notePopupTimer = 0;
let watcherWarned = false;
let stats = { notesFound: 0, closeCalls: 0, doorsSlammed: 0, hitsTaken: 0, eggsRepelled: 0 };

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
  if (!(cellAt(x - r, z - r) && cellAt(x + r, z - r) && cellAt(x - r, z + r) && cellAt(x + r, z + r))) return false;
  if (exit && !(rescued === GOAL && exitDoor?.position.y > 1.8) && Math.hypot(x - exit.x, z - exit.z) <= 0.49) return false;
  for (const d of fireDoors) {
    if (d.closed && !d.broken && Math.hypot(x - d.x, z - d.z) < 0.44) return false;
  }
  return true;
}
function distance(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
function lineClear(x1, z1, x2, z2) {
  const n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) * 9);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
    if (!cellAt(x, z)) return false;
    for (const d of fireDoors) {
      if (d.closed && !d.broken && Math.hypot(x - d.x, z - d.z) < 0.36) return false;
    }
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

  const almondSpots = [];
  for (const c of candidates) {
    if (c.d >= 6 && distance(c, exit) > 2.5 &&
      selected.every(f => distance(c, f) > 2.5) &&
      milkSpots.every(m => distance(m, c) > 3) &&
      almondSpots.every(a => distance(a, c) > 6)) {
      almondSpots.push(c);
      if (almondSpots.length === 3) break;
    }
  }

  const noteSpots = [];
  for (const c of candidates) {
    if (c.d >= 3 && c.d <= 18 && distance(c, exit) > 3 &&
      selected.every(f => distance(c, f) > 2.5) &&
      noteSpots.every(n => distance(n, c) > 5)) {
      noteSpots.push(c);
      if (noteSpots.length === 3) break;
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

  const breakerSpots = [];
  for (const c of candidates) {
    const side = wallSide(c);
    if (!side || c.d < 4 || distance(c, exit) < 3) continue;
    if (secret && distance(c, secret) < 3) continue;
    if (lockerSpots.some(l => distance(l, c) < 3)) continue;
    if (breakerSpots.every(b => distance(b, c) > 7)) {
      breakerSpots.push({ ...c, side });
      if (breakerSpots.length === 2) break;
    }
  }

  // Narrow corridor pinch-points suitable for slam-shut fire doors
  const doorSpots = [];
  for (let z = 2; z < N - 2; z++) {
    for (let x = 2; x < N - 2; x++) {
      if (!floorAt(x, z)) continue;
      if (distance({ x, z }, { x: 1, z: 1 }) < 3 || distance({ x, z }, exit) < 3) continue;
      if (selected.some(f => distance(f, { x, z }) < 2)) continue;
      if (lockerSpots.some(l => distance(l, { x, z }) < 2.2)) continue;
      const lrWalls = !floorAt(x - 1, z) && !floorAt(x + 1, z) && floorAt(x, z - 1) && floorAt(x, z + 1);
      const fbWalls = !floorAt(x, z - 1) && !floorAt(x, z + 1) && floorAt(x - 1, z) && floorAt(x + 1, z);
      if ((lrWalls || fbWalls) && doorSpots.every(ds => distance(ds, { x, z }) > 5)) {
        doorSpots.push({ x, z, rotY: fbWalls ? Math.PI / 2 : 0 });
        if (doorSpots.length === 5) break;
      }
    }
    if (doorSpots.length === 5) break;
  }

  const anomalySpots = candidates.filter(c => c.d > 4 && distance(c, exit) > 2 &&
    (!secret || distance(c, secret) > 3) &&
    lockerSpots.every(l => distance(c, l) > 2.5) &&
    breakerSpots.every(b => distance(c, b) > 2.5) &&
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
    almondSpots,
    noteSpots,
    lockerSpots,
    breakerSpots,
    doorSpots,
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
    opacity: kind === 'egg' ? 0 : 0.45,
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
    if (!m.userData?.sharedTextures) {
      if (m.map && m.map !== softGlowTex) m.map.dispose();
      if (m.normalMap) m.normalMap.dispose();
      if (m.bumpMap) m.bumpMap.dispose();
      if (m.roughnessMap) m.roughnessMap.dispose();
    }
    m.dispose();
  });
  world = null;
  wallRayTargets = [];
  exitDoor = null;
  exitOpening = false;
  exitIndicators = [];
  exitEdges = [];
  fluorescents = [];
  ceilingLightPool = [];
  glowLightPool = [];
  anomalies = [];
  milkPickups = [];
  batteryPickups = [];
  almondPickups = [];
  archiveNotes = [];
  activeGlowsticks = [];
  lockers = [];
  fireDoors = [];
  breakers = [];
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
  ceilingLightPool = arch.ceilingLightPool;

  // Pre-allocate 2 reusable glowstick PointLights so throwing glowsticks NEVER triggers WebGL shader recompile!
  glowLightPool = [];
  glowLightCursor = 0;
  for (let i = 0; i < 2; i++) {
    const gl = new THREE.PointLight(0x52ffbb, 0, 7.5, 1.6);
    gl.position.set(0, -10, 0);
    world.add(gl);
    glowLightPool.push({ light: gl, owner: null });
  }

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

  if (!softGlowTex) softGlowTex = createSoftGlowTexture('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)');

  if (data.secret) {
    const material = new THREE.MeshBasicMaterial({ color: 0x7affd0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const mesh = wallPanel(data.secret, material, 1.38, 2.25);
    mesh.visible = false;
    const haloMat = new THREE.MeshBasicMaterial({
      map: softGlowTex, color: 0x52ffc0, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const halo = wallPanel(data.secret, haloMat, 2.2, 2.5);
    halo.visible = false;
    secretWall = { ...data.secret, mesh, halo, haloMat, material, xWorld: mesh.position.x, zWorld: mesh.position.z };
  }

  // Hiding lockers
  lockers = data.lockerSpots.map(spot => {
    const [dx, dz] = spot.side;
    const mesh = createHidingLocker();
    const xWorld = (spot.x + dx * 0.5) * CELL - dx * 0.34;
    const zWorld = (spot.z + dz * 0.5) * CELL - dz * 0.34;
    mesh.position.set(xWorld, 0, zWorld);
    mesh.rotation.y = Math.atan2(-dx, -dz);
    world.add(mesh);
    return {
      x: spot.x, z: spot.z, side: spot.side, mesh,
      xWorld, zWorld,
      lookYaw: Math.atan2(dx, dz),
      outX: spot.x - dx * 0.12,
      outZ: spot.z - dz * 0.12,
    };
  });

  // Emergency electrical breaker boxes
  breakers = data.breakerSpots.map(spot => {
    const [dx, dz] = spot.side;
    const rig = createBreakerBox(softGlowTex);
    const xWorld = (spot.x + dx * 0.5) * CELL - dx * 0.1;
    const zWorld = (spot.z + dz * 0.5) * CELL - dz * 0.1;
    rig.group.position.set(xWorld, 1.35, zWorld);
    rig.group.rotation.y = Math.atan2(-dx, -dz);
    world.add(rig.group);
    return { ...spot, ...rig, xWorld, zWorld };
  });

  // Interactive slam-shut fire doors (start wide open so exploration flows cleanly)
  fireDoors = data.doorSpots.map(spot => {
    const rig = createFireDoor(CELL);
    rig.group.position.set(spot.x * CELL, 0, spot.z * CELL);
    rig.group.rotation.y = spot.rotY;
    rig.pivot.rotation.y = 1.48;
    world.add(rig.group);
    return {
      ...spot, ...rig,
      closed: false, angle: 1.48, hp: 3, bangCooldown: 0, broken: false, rattle: 0,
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

  almondPickups = data.almondSpots.map((p, i) => {
    const mesh = createAlmondWaterPickup(softGlowTex);
    mesh.position.set(p.x * CELL, 0, p.z * CELL);
    world.add(mesh);
    return { x: p.x, z: p.z, mesh, phase: i * 1.6 };
  });

  archiveNotes = data.noteSpots.map((p, i) => {
    const mesh = createArchiveNotePickup(softGlowTex);
    mesh.position.set(p.x * CELL, 0, p.z * CELL);
    world.add(mesh);
    return { x: p.x, z: p.z, mesh, noteIndex: i % ARCHIVE_NOTES.length };
  });

  friends = data.selected.map((p, i) => {
    const mesh = character('mouse');
    mesh.position.set(p.x * CELL, 0, p.z * CELL);
    world.add(mesh);
    return { x: p.x, z: p.z, mesh, phase: i * 2.1 };
  });

  enemies = data.enemySpots.map((p, i) => {
    const kind = ['listener', 'watcher', 'warden', 'listener'][i];
    const isWatcher = kind === 'watcher';
    const mesh = character('egg');
    mesh.scale.setScalar(1.25);
    mesh.position.set(p.x * CELL, 0, p.z * CELL);
    world.add(mesh);

    // Distinct visual identity: Weeping Watcher has piercing pale-white eyes; others have crimson red eyes
    const eyeHex = isWatcher ? 0xf2ffff : 0xff2218;
    const eyeMaterial = new THREE.MeshBasicMaterial({ color: eyeHex });
    const eyeHaloMat = new THREE.MeshBasicMaterial({
      map: softGlowTex,
      color: isWatcher ? 0xd8f8ff : 0xff2016,
      transparent: true,
      opacity: isWatcher ? 0.88 : 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), eyeMaterial);
      eye.position.set(side * 0.14, 0.62, 0.33);
      mesh.add(eye);
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), eyeHaloMat);
      halo.position.set(side * 0.14, 0.62, 0.375);
      mesh.add(halo);
    }
    return {
      x: p.x, z: p.z, mesh, kind,
      path: [], think: i * 0.22, attack: 0, phase: i * 1.8, state: 'patrol',
      faceX: 0, faceZ: 1, stun: 0, wait: i * 0.5, memory: 0, searchTime: 0, lastKnown: null,
      stepDist: 0, prevX: p.x, prevZ: p.z, wasFrozen: false, tiltDir: rng() < 0.5 ? 1 : -1,
    };
  });

  dustSystem = createDustSystem(world, 150);
  milkSplash = createMilkSplashSystem(world);

  px = 1; pz = 1; camRoll = 0; camShake = 0; crouching = false; currentEye = STAND_EYE;
  hidingLocker = null; lockerEntrySeen = false; lockerYawOffset = 0; lockerBangTimer = 0;
  breath = 100; lockerExposure = 0; wasHoldingBreath = false; lockerWasInDanger = false;
  rescueTarget = null; rescueProgress = 0; fear = 0; adrenaline = 0;
  sonarCooldown = 0; sonarReveal = 0; sonarLabel = ''; watcherWarned = false;
  const first = neighbors(1, 1)[0];
  yaw = first ? Math.atan2(-(first[0] - 1), -(first[1] - 1)) : 0;
  pitch = 0;
  camera.position.set(px * CELL, currentEye, pz * CELL);
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  scene.fog = new THREE.FogExp2(0x222014, 0.062);
  // Pre-compile all WebGL shaders while loading mask is visible to eliminate in-game hitches
  if (renderer) renderer.compile(scene, camera);
}

function initRenderer() {
  if (renderer) return true;
  try {
    const touch = matchMedia('(pointer:coarse)').matches;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x222014);
    baseLight = new THREE.HemisphereLight(0xd8cda0, 0x262417, 0.62);
    scene.add(baseLight);

    camera = new THREE.PerspectiveCamera(76, 1, 0.04, 48);
    torch = new THREE.SpotLight(0xfff3cc, 36, 20, 0.64, 0.72, 1.35);
    torch.position.set(-0.22, -0.18, -0.2);
    torch.target.position.set(0, -0.05, -1);
    torch.castShadow = true;
    const shadowSize = touch ? 384 : 512;
    torch.shadow.mapSize.set(shadowSize, shadowSize);
    torch.shadow.camera.near = 0.25;
    torch.shadow.camera.far = 15;
    torch.shadow.bias = -0.0012;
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
  torch.intensity = 16;
  baseLight.intensity = 0.52;
  scene.fog = new THREE.FogExp2(0x201e13, 0.068);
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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, touch ? 1.0 : 1.25));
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

  if (glowstickButton) {
    glowstickButton.classList.toggle('off', glowsticks <= 0);
    glowstickButton.textContent = `${text('glowLabel')} (${glowsticks})`;
  }
  if (almondButton) {
    almondButton.classList.toggle('off', almondWaters <= 0);
    almondButton.textContent = `${text('almondLabel')} (${almondWaters})`;
  }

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
  toastTimer = setTimeout(() => ui.toast.classList.remove('show'), 2700);
}

function showNotePopup(noteIndex) {
  const note = ARCHIVE_NOTES[noteIndex];
  if (!note || !ui.notePopup) return;
  const en = document.documentElement.lang.startsWith('en');
  ui.noteTitle.textContent = en ? note.enTitle : note.zhTitle;
  ui.noteBody.textContent = en ? note.enBody : note.zhBody;
  ui.notePopup.classList.add('show');
  clearTimeout(notePopupTimer);
  notePopupTimer = setTimeout(() => ui.notePopup.classList.remove('show'), 6500);
}

function computeGrade(win, secret) {
  if (!win) return rescued >= 2 ? 'C' : 'D';
  let score = 70;
  if (secret) score += 15;
  if (difficultyKey === 'hard') score += 12;
  else if (difficultyKey === 'easy') score -= 8;
  score += stats.notesFound * 6;
  score += stats.closeCalls * 5;
  score -= stats.hitsTaken * 10;
  if (elapsed < 160) score += 8;
  if (score >= 92) return 'S';
  if (score >= 78) return 'A';
  if (score >= 62) return 'B';
  return 'C';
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
  screen.classList.toggle('adrenaline', adrenaline > 0);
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

  if (ui.grade) {
    if (phase === 'win' || phase === 'lose') {
      const g = computeGrade(phase === 'win', secret);
      ui.grade.textContent = `RANK ${g}`;
      ui.grade.dataset.rank = g;
      ui.grade.classList.remove('hide');
    } else {
      ui.grade.classList.add('hide');
    }
  }

  if (ui.stats) {
    if (phase === 'win' || phase === 'lose') {
      ui.stats.classList.remove('hide');
      ui.stats.innerHTML =
        `<span><b>${formatTimecode(elapsed)}</b> 用时</span>` +
        `<span><b>${rescued} / ${GOAL}</b> 奶鼠</span>` +
        `<span><b>${stats.notesFound} / 3</b> 档案</span>` +
        `<span><b>${stats.closeCalls}</b> 屏息险逃</span>`;
    } else {
      ui.stats.classList.add('hide');
    }
  }
  hud();
}

function showMask(newPhase, secret = false) {
  phase = newPhase;
  mask.classList.remove('hide');
  screen.classList.remove('playing', 'glitching', 'in-locker', 'adrenaline');
  if (ui.interact) ui.interact.classList.remove('show');
  if (ui.breathHud) ui.breathHud.classList.remove('show');
  if (ui.notePopup) ui.notePopup.classList.remove('show');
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

/* Throw a chemical glowstick (G): uses pre-allocated PointLight pool (zero shader recompile stall!) */
function throwGlowstick() {
  if (!running || hidingLocker) return;
  if (glowsticks <= 0) { notice(text('glowEmpty')); return; }
  glowsticks--;
  gameAudio.cue('glowstick');
  hud();

  const colorHex = activeGlowsticks.length % 2 === 0 ? 0x52ffbb : 0xffc857;
  const { group } = createGlowstickMesh(colorHex, softGlowTex);
  camera.updateMatrixWorld(true);
  camera.getWorldDirection(_tmpDir);
  group.position.copy(camera.position).addScaledVector(_tmpDir, 0.45);
  group.position.y -= 0.14;
  group.rotation.set(rng() * 3, rng() * 3, rng() * 3);
  world.add(group);

  const vel = _tmpDir.clone().multiplyScalar(5.8);
  vel.y += 1.65;
  const stick = { group, colorHex, vel, settled: false, lured: false, lightSlot: null };

  // Bind one of the pre-allocated PointLights from glowLightPool (zero scene graph light changes!)
  if (glowLightPool.length) {
    const slot = glowLightPool[glowLightCursor];
    glowLightCursor = (glowLightCursor + 1) % glowLightPool.length;
    if (slot.owner) slot.owner.lightSlot = null;
    slot.owner = stick;
    slot.light.color.setHex(colorHex);
    slot.light.intensity = 3.2;
    slot.light.position.set(group.position.x, group.position.y + 0.18, group.position.z);
    stick.lightSlot = slot;
  }

  activeGlowsticks.push(stick);
  notice(text('glowThrown'));
}

/* Drink Backrooms Almond Water (H): heals HP, clears fear, grants 10s adrenaline rush */
function drinkAlmondWater() {
  if (!running) return;
  if (almondWaters <= 0) { notice(text('almondEmpty')); return; }
  almondWaters--;
  hp = Math.min(100, hp + 35);
  fear = 0;
  stamina = 100;
  sprintExhausted = false;
  adrenaline = 10;
  gameAudio.cue('almond');
  notice(text('almondUsed'));
  syncControlsUI();
  hud();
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

function findNearestBreaker() {
  if (blackout <= 0) return null;
  let best = null, bestDist = 1.85;
  for (const b of breakers) {
    const d = Math.hypot(b.xWorld - px * CELL, b.zWorld - pz * CELL);
    if (d < bestDist) { bestDist = d; best = b; }
  }
  return best;
}

function findNearestNote() {
  let best = null, bestDist = 1.65;
  for (const n of archiveNotes) {
    const d = Math.hypot(n.x - px, n.z - pz) * CELL;
    if (d < bestDist) { bestDist = d; best = n; }
  }
  return best;
}

function findNearestFireDoor() {
  let best = null, bestDist = 1.95;
  for (const d of fireDoors) {
    if (d.broken) continue;
    const dist = Math.hypot(d.x - px, d.z - pz) * CELL;
    if (dist < bestDist) { bestDist = dist; best = d; }
  }
  return best;
}

function enterLocker(locker) {
  hidingLocker = locker;
  lockerYawOffset = 0;
  lockerBangTimer = 0;
  breath = 100;
  lockerExposure = 0;
  wasHoldingBreath = false;
  lockerWasInDanger = false;
  crouching = false;
  flashlightOn = false;
  lockerEntrySeen = enemies.some(e =>
    (e.state === 'chase' || e.state === 'alert') &&
    Math.hypot(e.x - px, e.z - pz) * CELL < 4.4 &&
    lineClear(e.x, e.z, px, pz)
  );
  viewmodel.setVisible(false);
  gameAudio.cue('lockerClose');
  syncControlsUI();
  if (lockerEntrySeen) {
    lockerBangTimer = 1.1;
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
  lockerExposure = 0;
  if (ui.breathHud) ui.breathHud.classList.remove('show');
  px = l.outX;
  pz = l.outZ;
  yaw = l.lookYaw;
  pitch = 0;
  viewmodel.setVisible(true);
  gameAudio.cue(forced ? 'lockerBang' : 'lockerOpen');
  syncControlsUI();
}

function toggleFireDoor(door) {
  if (door.broken) return;
  door.closed = !door.closed;
  if (door.closed) {
    stats.doorsSlammed++;
    // Gently nudge player clear of door frame if standing right on threshold
    const dx = px - door.x, dz = pz - door.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.48) {
      const pushX = dist > 0.01 ? dx / dist : -Math.sin(yaw);
      const pushZ = dist > 0.01 ? dz / dist : -Math.cos(yaw);
      const nx = door.x + pushX * 0.56, nz = door.z + pushZ * 0.56;
      if (cellAt(nx, nz)) { px = nx; pz = nz; }
    }
    gameAudio.cue('doorSlam', spatialPan(door.x, door.z));
    camShake = Math.max(camShake, 0.025);
    emitNoise(door.x, door.z, 6.5);
    notice(text('doorSlammed'));
  } else {
    gameAudio.cue('doorOpen', spatialPan(door.x, door.z));
  }
}

function pullBreaker(breaker) {
  blackout = 0;
  wasBlackout = false;
  fear = Math.max(0, fear - 0.55);
  breaker.lever.rotation.x = -0.8;
  gameAudio.cue('breakerPull');
  camShake = Math.max(camShake, 0.03);
  emitNoise(breaker.x, breaker.z, 11);
  micLevel = 1;
  notice(text('breakerPulled'));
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
  const breaker = findNearestBreaker();
  if (breaker) { pullBreaker(breaker); return; }

  const note = findNearestNote();
  if (note) {
    world.remove(note.mesh);
    archiveNotes.splice(archiveNotes.indexOf(note), 1);
    stats.notesFound++;
    gameAudio.cue('note');
    showNotePopup(note.noteIndex);
    notice(text('noteFound').replace('{n}', stats.notesFound));
    return;
  }

  // If near a mouse, holding E rescues it continuously in updateInteractAndRescue
  if (findNearestFriend()) return;

  const locker = findNearestLocker();
  if (locker) { enterLocker(locker); return; }

  const door = findNearestFireDoor();
  if (door) toggleFireDoor(door);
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
    glowsticks = 4;
    almondWaters = 1;
    adrenaline = 0;
    sprintExhausted = false;
    rescued = 0;
    elapsed = 0;
    stepClock = 0;
    doorNoticeCooldown = 0;
    spottedNoticeCooldown = 0;
    threatSoundClock = 0;
    tinnitusCooldown = 0;
    powerClock = 22 + rng() * 14;
    blackout = 0;
    blackoutElapsed = 0;
    wasBlackout = false;
    mouseCryClock = 9;
    hallucinationClock = 12 + rng() * 8;
    stats = { notesFound: 0, closeCalls: 0, doorsSlammed: 0, hitsTaken: 0, eggsRepelled: 0 };
    screen.classList.remove('finale', 'adrenaline');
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
    gameAudio.triggerEggVoice(0.95, 0);
    setTimeout(() => { if (!running && phase === 'lose') gameAudio.pause(); }, 1500);
  }
}

function clearScare() {
  scareTime = 0;
  if (scareModel) {
    camera?.remove(scareModel);
    scareModel.traverse(o => {
      if (o.isMesh && o.userData.scareClonedMat && o.material) {
        if (Array.isArray(o.material)) o.material.forEach(m => m.dispose());
        else o.material.dispose();
      }
    });
    scareModel = null;
  }
  scareOverlay.classList.remove('active');
  if (running && viewmodel) viewmodel.setVisible(!hidingLocker);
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
  camShake = Math.max(camShake, 0.14);
  if (viewmodel) viewmodel.setVisible(false);
  scareModel = enemy.mesh.clone(true);
  // Render jumpscare in front of walls (depthTest: false) and keep safe scale/Z so it never clips camera near plane
  scareModel.traverse(o => {
    if (o.isMesh && o.material) {
      o.renderOrder = 999;
      o.frustumCulled = false;
      const cloneMat = m => {
        const c = m.clone();
        c.depthTest = false;
        c.depthWrite = false;
        return c;
      };
      o.material = Array.isArray(o.material) ? o.material.map(cloneMat) : cloneMat(o.material);
      o.userData.scareClonedMat = true;
    }
  });
  // Hide floor glow plane on cloned jumpscare model
  if (scareModel.children[1]) scareModel.children[1].visible = false;
  scareModel.position.set(0, -0.52, -1.28);
  scareModel.rotation.set(0, Math.PI, 0);
  scareModel.scale.setScalar(1.22);
  camera.add(scareModel);
  scareOverlay.classList.add('active');
  gameAudio.triggerEggVoice(1.05, 0);
  gameAudio.cue('jumpscare');
  damageFlash = 0.45;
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
  camera.getWorldDirection(_tmpDir);
  _raycaster.set(origin, _tmpDir);
  _raycaster.near = 0;
  _raycaster.far = MILK_RANGE;
  const wallHit = wallRayTargets.length ? _raycaster.intersectObjects(wallRayTargets, false)[0] : null;
  const wallDistance = wallHit?.distance ?? Infinity;
  const { target, blocked } = findShotTarget(origin, _tmpDir, wallDistance, enemies, CELL);
  _tmpRight.crossVectors(_tmpDir, _tmpUp).normalize();
  const hitPoint = target ? _tmpHit.set(target.x * CELL, 0.82, target.z * CELL) : (wallHit ? wallHit.point : null);
  milkSplash?.throwMilk(origin, _tmpDir, _tmpRight, hitPoint);

  if (target) {
    stunEnemy(target, difficulty.stun);
    stats.eggsRepelled++;
    target.mesh.scale.setScalar(0.8);
    const nx = target.x + _tmpDir.x * 0.45 / CELL;
    const nz = target.z + _tmpDir.z * 0.45 / CELL;
    if (clearAt(nx, target.z)) target.x = nx;
    if (clearAt(target.x, nz)) target.z = nz;
    camShake = Math.max(camShake, 0.025);
    gameAudio.interruptEggVoice();
    notice(text('hit'));
  } else if (blocked) {
    notice(text('blocked'));
  }
}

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
  } else if (findNearestBreaker()) {
    prompt = text('breakerPrompt');
  } else if (findNearestNote()) {
    prompt = text('notePrompt');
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
        if (rescueCryClock <= 0) {
          rescueCryClock = 0.65;
          gameAudio.updateMouseSong(true, 0.95, spatialPan(nearMouse.x, nearMouse.z), true);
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
            glowsticks = Math.min(MAX_GLOWSTICKS, glowsticks + 1);
            fear = Math.max(0, fear - 0.32);
            gameAudio.updateMouseSong(false, 0, 0);
            gameAudio.play('rescue', 0.48, 1 + 0.06 * rescued);
            notice(text('save').replace('{n}', rescued));
            hud();
            updateExit();
          }
          rescueTarget = null;
          rescueProgress = 0;
        }
      } else {
        rescueProgress = Math.max(0, rescueProgress - dt * 0.45);
      }
      progressRatio = Math.min(1, rescueProgress / RESCUE_DURATION);
    } else {
      rescueProgress = Math.max(0, rescueProgress - dt * 0.7);
      if (rescueProgress === 0) rescueTarget = null;
      if (findNearestLocker()) {
        prompt = text('hidePrompt');
      } else {
        const door = findNearestFireDoor();
        if (door) prompt = text(door.closed ? 'doorOpenPrompt' : 'doorClosePrompt');
      }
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

function updateGlowsticksAndDoors(dt) {
  // Update thrown glowstick physics & ground bounce
  for (const g of activeGlowsticks) {
    if (g.settled) continue;
    g.vel.y -= 9.8 * dt;
    const nx = g.group.position.x + g.vel.x * dt;
    const nz = g.group.position.z + g.vel.z * dt;
    if (cellAt(nx / CELL, g.group.position.z / CELL)) g.group.position.x = nx;
    else g.vel.x *= -0.45;
    if (cellAt(g.group.position.x / CELL, nz / CELL)) g.group.position.z = nz;
    else g.vel.z *= -0.45;
    g.group.position.y += g.vel.y * dt;
    g.group.rotation.x += dt * 7;
    g.group.rotation.z += dt * 5;
    if (g.group.position.y <= 0.025) {
      g.group.position.y = 0.025;
      g.vel.y = -g.vel.y * 0.32;
      g.vel.x *= 0.55;
      g.vel.z *= 0.55;
      if (!g.lured) {
        g.lured = true;
        emitNoise(g.group.position.x / CELL, g.group.position.z / CELL, 7.5);
      }
      if (Math.hypot(g.vel.x, g.vel.y, g.vel.z) < 0.25) {
        g.settled = true;
        g.group.rotation.x = 0;
        g.group.rotation.z = 0;
      }
    }
    if (g.lightSlot) {
      g.lightSlot.light.position.set(g.group.position.x, g.group.position.y + 0.22, g.group.position.z);
    }
  }

  // Smooth fire door swing + monster bashing rattle
  for (const d of fireDoors) {
    const targetAngle = d.broken ? 1.85 : d.closed ? 0 : 1.48;
    d.angle += (targetAngle - d.angle) * Math.min(1, dt * 11);
    d.rattle = Math.max(0, d.rattle - dt * 5);
    d.bangCooldown = Math.max(0, d.bangCooldown - dt);
    d.pivot.rotation.y = d.angle + (d.rattle > 0 ? Math.sin(elapsed * 55) * 0.09 * d.rattle : 0);
  }

  // Emergency breaker lamps flash bright crimson during blackout (emissive halo, zero PointLight cost)
  for (const b of breakers) {
    if (blackout > 0) {
      const flash = Math.sin(elapsed * 8) > 0;
      b.lampMat.color.setHex(flash ? 0xff2a20 : 0x450b08);
      b.haloMat.color.setHex(0xff2a20);
      b.haloMat.opacity = flash ? 0.9 : 0.12;
      b.lever.rotation.x += (0.35 - b.lever.rotation.x) * Math.min(1, dt * 6);
    } else {
      b.lampMat.color.setHex(0x4bffb0);
      b.haloMat.color.setHex(0x4bffb0);
      b.haloMat.opacity = 0.45;
      b.lever.rotation.x += (-0.65 - b.lever.rotation.x) * Math.min(1, dt * 6);
    }
  }
}

function updateLockerBreath(dt) {
  let nearestDist = Infinity;
  for (const e of enemies) {
    if (e.state !== 'stunned') {
      nearestDist = Math.min(nearestDist, Math.hypot(e.x - px, e.z - pz) * CELL);
    }
  }
  const monsterNearby = !lockerEntrySeen && nearestDist < 4.6;
  const monsterPeering = !lockerEntrySeen && nearestDist < 3.5;
  const holding = Boolean(keys[' '] || breathTouchHeld);

  if (holding && !wasHoldingBreath) gameAudio.cue('breathHold');
  if (!holding && wasHoldingBreath && breath < 70) gameAudio.cue('gasp');
  wasHoldingBreath = holding;

  if (monsterNearby) {
    lockerWasInDanger = true;
    if (holding) {
      breath = Math.max(0, breath - dt * 22);
      lockerExposure = Math.max(0, lockerExposure - dt * 52);
      if (breath <= 0) {
        // Ran out of air -> loud cough reveals hiding spot!
        gameAudio.cue('cough');
        lockerExposure = 100;
      }
    } else {
      breath = Math.min(100, breath + dt * 26);
      if (monsterPeering) {
        lockerExposure = Math.min(100, lockerExposure + dt * 54);
      } else {
        lockerExposure = Math.max(0, lockerExposure - dt * 22);
      }
    }
    if (lockerExposure >= 100) {
      lockerEntrySeen = true;
      lockerBangTimer = 0.55;
      notice(text('breathFailed'));
    }
  } else {
    if (lockerWasInDanger && !lockerEntrySeen) {
      lockerWasInDanger = false;
      stats.closeCalls++;
      gameAudio.cue('gasp');
      notice(text('breathEscaped'));
    }
    breath = Math.min(100, breath + dt * 32);
    lockerExposure = Math.max(0, lockerExposure - dt * 45);
  }

  if (ui.breathHud) {
    ui.breathHud.classList.toggle('show', monsterNearby || breath < 95);
    ui.breathHud.classList.toggle('danger', monsterPeering && !holding);
    if (ui.breathText) ui.breathText.textContent = text(holding ? 'breathHolding' : 'breathDanger');
    if (ui.breathFill) ui.breathFill.style.width = `${Math.round(breath)}%`;
    if (ui.exposureFill) ui.exposureFill.style.width = `${Math.round(lockerExposure)}%`;
  }
  if (breathTouchBtn) breathTouchBtn.classList.toggle('available', monsterNearby);
}

function move(dt) {
  doorNoticeCooldown = Math.max(0, doorNoticeCooldown - dt);
  sonarCooldown = Math.max(0, sonarCooldown - dt);
  sonarReveal = Math.max(0, sonarReveal - dt);
  if (adrenaline > 0) {
    adrenaline = Math.max(0, adrenaline - dt);
    if (adrenaline === 0) syncControlsUI();
  }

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
    const drainRate = difficultyKey === 'hard' ? 1.25 : difficultyKey === 'easy' ? 0.8 : 1.05;
    battery = Math.max(0, battery - dt * drainRate);
    if (battery === 0) {
      flashlightOn = false;
      gameAudio.cue('click');
      notice(text('battEmpty'));
      syncControlsUI();
    }
  }

  if (hidingLocker) {
    stamina = Math.min(100, stamina + 18 * dt);
    camShake = Math.max(0, camShake - dt * 0.24);
    const sx = camShake > 0 ? (rng() - 0.5) * camShake : 0;
    const sy = camShake > 0 ? (rng() - 0.5) * camShake : 0;
    const [dx, dz] = hidingLocker.side;
    camera.position.set(hidingLocker.xWorld - dx * 0.14 + sx, 1.32 + sy, hidingLocker.zWorld - dz * 0.14);
    camera.rotation.set(Math.max(-0.25, Math.min(0.25, pitch)), hidingLocker.lookYaw + lockerYawOffset + sx, sx * 0.6, 'YXZ');
    micLevel += ((keys[' '] || breathTouchHeld ? 0.02 : 0.12) - micLevel) * Math.min(1, dt * 6);
    renderMicBars();
    updateLockerBreath(dt);

    if (lockerEntrySeen) {
      lockerBangTimer -= dt;
      if (lockerBangTimer <= 0) {
        camShake = 0.16;
        exitLocker(true);
        hp -= difficulty.damage;
        stats.hitsTaken++;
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

  if (ui.breathHud) ui.breathHud.classList.remove('show');
  if (breathTouchBtn) breathTouchBtn.classList.remove('available');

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
  const sprinting = len > 0.03 && wantsSprint && (!sprintExhausted || adrenaline > 0) && (stamina > 0 || adrenaline > 0) && !crouching;
  const adrenalineBoost = adrenaline > 0 ? 1.16 : 1;
  const baseSpeed = (cranking ? 1.15 : sprinting ? 3.55 : crouching ? 1.34 : 2.25) * adrenalineBoost;
  const speed = baseSpeed / CELL;

  let moved = 0;
  if (len > 0.03) {
    const oldX = px, oldZ = pz;
    const dx = (-Math.sin(yaw) * forward + Math.cos(yaw) * strafe) * speed * dt;
    const dz = (-Math.cos(yaw) * forward - Math.sin(yaw) * strafe) * speed * dt;
    const clearOfFriends = (tx, tz) => friends.every(f => Math.hypot(tx - f.x, tz - f.z) * CELL >= 0.62);
    if (clearAt(px + dx, pz) && clearOfFriends(px + dx, pz)) px += dx;
    if (clearAt(px, pz + dz) && clearOfFriends(px, pz + dz)) pz += dz;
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
  if (adrenaline > 0) {
    stamina = 100;
  } else {
    stamina = Math.max(0, Math.min(100, stamina + (moving ? (sprinting ? -difficulty.staminaDrain : difficulty.staminaRecovery) : 16) * dt));
    if (stamina === 0) { sprintExhausted = true; sprintTouch = false; }
  }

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

  const stamVal = Math.ceil(stamina);
  ui.stamina.textContent = stamVal;
  if (ui.staminaBar) ui.staminaBar.style.width = `${stamVal}%`;
  ui.staminaWrap.classList.toggle('low', stamina < 25);

  const battVal = Math.max(0, Math.ceil(battery));
  if (ui.batt) ui.batt.textContent = `${battVal}%`;
  if (ui.battBar) ui.battBar.style.width = `${battVal}%`;
  if (ui.battWrap) ui.battWrap.classList.toggle('low', battery < 25);

  // Pickups: Milk, Batteries, Almond Water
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

  for (let i = almondPickups.length - 1; i >= 0; i--) {
    const a = almondPickups[i];
    a.mesh.position.y = 0.05 + Math.sin(elapsed * 2.1 + a.phase) * 0.05;
    a.mesh.rotation.y = elapsed * 0.9 + a.phase;
    if (Math.hypot(a.x - px, a.z - pz) * CELL < 0.92 && almondWaters < MAX_ALMOND) {
      world.remove(a.mesh);
      almondPickups.splice(i, 1);
      almondWaters = Math.min(MAX_ALMOND, almondWaters + 1);
      gameAudio.cue('pickup');
      notice(text('almondPickup').replace('{n}', almondWaters));
      hud();
    }
  }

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
  const closedDoors = fireDoors.filter(d => d.closed && !d.broken);
  const lightActive = flashlightOn && battery > 0 && !hidingLocker;
  const fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw);

  const playerLookingAt = enemy => {
    if (hiddenSafely || (blackout > 0 && !lightActive)) return false;
    const dx = enemy.x - px, dz = enemy.z - pz;
    const dist = Math.hypot(dx, dz);
    if (dist * CELL > 11 || dist < 0.05) return false;
    const dot = (dx * fwdX + dz * fwdZ) / dist;
    return dot > 0.72 && lineClear(px, pz, enemy.x, enemy.z);
  };

  const env = {
    px, pz,
    lineClear: hiddenSafely ? () => false : lineClear,
    playerLookingAt,
    closedDoors,
    route, neighbors, clearAt, random: rng, scale: CELL,
    sightScale: difficulty.sight, speedScale: difficulty.speed,
    blackout: blackout > 0, flashlight: lightActive, crouching,
    exitReady: rescued === GOAL, exit,
    guardPost: exit ? (() => { const p = neighbors(exit.x, exit.z)[0]; return p ? { x: p[0], z: p[1] } : exit; })() : null,
  };

  for (const e of enemies) {
    const result = stepEnemy(e, dt, env);
    const pan = spatialPan(e.x, e.z);
    const distMeters = Math.hypot(e.x - px, e.z - pz) * CELL;

    // Weeping-Watcher eerie neck-tilt freeze feedback
    if (result.frozen && !e.wasFrozen) {
      gameAudio.cue('boneCrack', pan);
      camShake = Math.max(camShake, 0.018);
      if (!watcherWarned && distMeters < 7) {
        watcherWarned = true;
        notice(text('watcherFrozen'));
      }
    }
    e.wasFrozen = Boolean(result.frozen);
    e.mesh.rotation.z += ((result.frozen ? 0.28 * e.tiltDir : 0) - e.mesh.rotation.z) * Math.min(1, dt * 16);

    // Monster bashing a closed fire door!
    if (result.bangedDoor) {
      const door = result.bangedDoor;
      if (door.bangCooldown <= 0) {
        door.bangCooldown = 0.95;
        door.hp--;
        door.rattle = 1;
        camShake = Math.max(camShake, distMeters < 8 ? 0.045 : 0.015);
        if (door.hp <= 0) {
          door.broken = true;
          door.closed = false;
          gameAudio.cue('doorBreak', spatialPan(door.x, door.z));
          notice(text('doorBroken'));
        } else {
          gameAudio.cue('doorBang', spatialPan(door.x, door.z));
        }
      }
    }

    // Spatialized heavy enemy footsteps
    const movedStep = Math.hypot(e.x - e.prevX, e.z - e.prevZ) * CELL;
    e.prevX = e.x; e.prevZ = e.z;
    e.stepDist += movedStep;
    if (e.stepDist > 1.05 && distMeters < 11) {
      e.stepDist = 0;
      const vol = Math.max(0.05, (1 - distMeters / 11) * (e.state === 'chase' ? 0.46 : 0.24));
      gameAudio.play('step', vol, 0.58 + rng() * 0.12, pan);
    }

    if (result.spotted && spottedNoticeCooldown === 0) {
      notice(text('spotted'));
      gameAudio.triggerEggVoice(0.95, pan);
      gameAudio.cue('stinger', pan);
      camShake = Math.max(camShake, 0.036);
      fear = Math.min(1, fear + 0.28);
      spottedNoticeCooldown = 2.4;
      threatSoundClock = 5;
    }

    const jitter = e.state === 'chase' && !result.frozen ? (rng() - 0.5) * 0.045 : 0;
    const bobY = result.frozen ? 0.03 : 0.03 + Math.sin(elapsed * 2 + e.phase) * 0.025;
    // Prevent enemy mesh from visually clipping inside player's camera at point-blank range
    let renderX = e.x * CELL, renderZ = e.z * CELL;
    const minKeepout = 0.72;
    if (distMeters < minKeepout && distMeters > 0.001) {
      const push = (minKeepout - distMeters) / distMeters;
      renderX += (e.x - px) * CELL * push;
      renderZ += (e.z - pz) * CELL * push;
    }
    e.mesh.position.set(renderX + jitter, bobY, renderZ + jitter);
    e.mesh.rotation.y = Math.atan2(e.faceX, e.faceZ);

    const glow = e.mesh.children[1];
    if (e.state === 'stunned') {
      glow.material.color.setHex(0x8ad9ff);
      glow.material.opacity = 0.46;
    } else if (e.state === 'chase' && !result.frozen) {
      glow.material.color.setHex(e.kind === 'watcher' ? 0xe0ffff : 0xff2018);
      glow.material.opacity = 0.2;
    } else {
      glow.material.opacity = 0;
    }

    const scale = e.mesh.scale.x + (1.25 - e.mesh.scale.x) * Math.min(1, dt * 6);
    e.mesh.scale.setScalar(scale);

    if (!hiddenSafely && !result.frozen && e.state === 'chase' && scareCooldown <= 0 &&
      distMeters < 1.75 && lineClear(e.x, e.z, px, pz)) {
      triggerScare(e);
    }

    if (!hiddenSafely && result.attacked) {
      triggerScare(e);
      hp -= difficulty.damage;
      stats.hitsTaken++;
      damageFlash = 0.45;
      camShake = Math.max(camShake, 0.1);
      gameAudio.triggerEggVoice(1.0, pan);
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
  // Cascading Domino Blackout (18–24s unless player pulls a red breaker box!)
  powerClock -= dt;
  if (powerClock <= 0 && blackout <= 0) {
    blackout = 18 + rng() * 6;
    blackoutElapsed = 0;
    powerClock = 34 + rng() * 20;
    wasBlackout = true;
    notice(text('powerOut'));
    gameAudio.cue('power');
    camShake = Math.max(camShake, 0.024);
    const maxDist = Math.max(1, ...fluorescents.map(f => Math.hypot(f.xWorld - px * CELL, f.zWorld - pz * CELL)));
    for (const f of fluorescents) {
      const dist = Math.hypot(f.xWorld - px * CELL, f.zWorld - pz * CELL);
      f.offDelay = Math.max(0, (1 - dist / maxDist) * 1.15);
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
  baseLight.intensity = blackout > 0 ? 0.09 : lightActive ? 0.62 : 0.32;
  if (scene.fog) scene.fog.density = blackout > 0 ? 0.115 : 0.062;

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
    if (Math.hypot(source.x - px, source.z - pz) * CELL < 15) {
      const pan = spatialPan(source.x, source.z);
      const direction = relativeDirectionLabel(source.x, source.z);
      notice(text(isFake ? 'falseCry' : 'mouseCry').replace('{direction}', direction));
      // True calls sing the complete song from the start; fake mimics fade out mid-way then scratch!
      gameAudio.playMouseSnippet(pan, 0.48, isFake ? 4.2 : 0);
      if (isFake) {
        const currentEntry = entryId;
        setTimeout(() => { if (open && running && entryId === currentEntry) gameAudio.cue('scratch', pan); }, 4250);
      }
    }
    mouseCryClock = 16 + rng() * 12;
  }

  // Proximity singing for nearest unrescued mouse: broad 16.5m range so songs finish cleanly without cutting off
  let nearestFriend = null, friendDist = Infinity;
  for (const f of friends) {
    const fd = Math.hypot(f.x - px, f.z - pz) * CELL;
    if (fd < friendDist) { friendDist = fd; nearestFriend = f; }
  }
  if (nearestFriend) {
    const mVol = friendDist < 16.5 ? Math.pow(Math.max(0, 1 - friendDist / 16.5), 1.3) * 0.92 : 0.0001;
    gameAudio.updateMouseSong(true, mVol, spatialPan(nearestFriend.x, nearestFriend.z));
  } else {
    gameAudio.updateMouseSong(false, 0, 0);
  }

  let nearest = Infinity, nearestEnemy = null;
  for (const enemy of enemies) {
    if (enemy.state !== 'stunned') {
      const dist = Math.hypot(enemy.x - px, enemy.z - pz) * CELL;
      if (dist < nearest) { nearest = dist; nearestEnemy = enemy; }
    }
  }
  // Spatial voice for nearest active egg (naidan-voice.mp3)
  if (nearestEnemy && (nearest < 12.5 || nearestEnemy.state === 'chase')) {
    const baseVol = Math.pow(Math.max(0, 1 - nearest / 12.5), 1.25) * 0.92;
    const eVol = nearestEnemy.state === 'chase' ? Math.max(0.45, baseVol) : baseVol;
    gameAudio.updateEggVoice(true, eVol, spatialPan(nearestEnemy.x, nearestEnemy.z));
  } else {
    gameAudio.updateEggVoice(false, 0, 0);
  }
  const threat = Math.max(0, Math.min(1, (6.8 - nearest) / 5.4));
  const inDarkness = blackout > 0 || !lightActive;
  if (adrenaline > 0) {
    fear = Math.max(0, fear - dt * 0.4);
  } else {
    fear = Math.max(0, Math.min(1, fear + ((inDarkness ? 0.048 : -0.026) + threat * 0.16) * dt));
  }
  gameAudio.setThreat(threat, blackout > 0, fear);

  // High-fear horror tinnitus ringing
  tinnitusCooldown = Math.max(0, tinnitusCooldown - dt);
  if (fear > 0.68 && tinnitusCooldown <= 0) {
    gameAudio.cue('tinnitus');
    tinnitusCooldown = 14 + rng() * 8;
  }

  // Psychological horror events
  hallucinationClock -= dt;
  if (hallucinationClock <= 0 && !hidingLocker && (fear > 0.25 || blackout > 0 || rescued >= 1)) {
    const roll = rng();
    if (roll < 0.38) {
      const earPan = rng() < 0.5 ? -0.95 : 0.95;
      gameAudio.cue('whisper', earPan);
      damageFlash = Math.max(damageFlash, 0.08);
    } else if (roll < 0.72) {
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
    hallucinationClock = Math.max(9, 21 - fear * 10) + rng() * 9;
  }

  if (phantom) {
    phantom.life -= dt;
    const dx = px - phantom.x, dz = pz - phantom.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.1) {
      phantom.x += (dx / d) * (4.8 / CELL) * dt;
      phantom.z += (dz / d) * (4.8 / CELL) * dt;
      phantom.mesh.position.set(phantom.x * CELL + (rng() - 0.5) * 0.06, 0.04, phantom.z * CELL + (rng() - 0.5) * 0.06);
      phantom.mesh.rotation.y = Math.atan2(dx, dz);
    }
    if (phantom.life <= 0 || d * CELL < 1.28) {
      gameAudio.cue('phantom', spatialPan(phantom.x, phantom.z));
      camShake = Math.max(camShake, 0.055);
      damageFlash = Math.max(damageFlash, 0.2);
      clearPhantom();
    }
  }

  const pulse = (Math.sin(elapsed * (3 + threat * 2.5)) + 1) * 0.5;
  flickerCueCooldown = Math.max(0, flickerCueCooldown - dt);
  const pxW = px * CELL, pzW = pz * CELL;

  // Update ceiling fixture panels & pick the 4 nearest fixtures to drive the 4 pooled PointLights
  const nearestFixtures = [];
  for (const fixture of fluorescents) {
    const isOut = blackout > 0 && blackoutElapsed >= fixture.offDelay;
    const dx = fixture.xWorld - pxW, dz = fixture.zWorld - pzW;
    const distSq = dx * dx + dz * dz;
    if (isOut && !fixture.tripped) {
      fixture.tripped = true;
      if (distSq < 225) gameAudio.cue('breaker', spatialPan(fixture.xWorld / CELL, fixture.zWorld / CELL));
    }
    const flicker = fixture.faulty && (Math.sin(elapsed * 16 + fixture.phase) > 0.91 ||
      Math.sin(elapsed * 31 + fixture.phase * 2) > 0.98);
    fixture.panel.material.color.setHex(
      isOut ? 0x151610 :
      flicker ? 0x26281e :
      rescued === GOAL && fixture.faulty ? 0xff9280 : 0xe8dfa5
    );
    if (flicker && !isOut && flickerCueCooldown <= 0 && distSq < 49) {
      gameAudio.cue('flicker', spatialPan(fixture.xWorld / CELL, fixture.zWorld / CELL));
      flickerCueCooldown = 2.2 + rng() * 2.4;
    }
    if (nearestFixtures.length < ceilingLightPool.length || distSq < nearestFixtures[nearestFixtures.length - 1].distSq) {
      nearestFixtures.push({ fixture, distSq, isOut, flicker });
      nearestFixtures.sort((a, b) => a.distSq - b.distSq);
      if (nearestFixtures.length > ceilingLightPool.length) nearestFixtures.pop();
    }
  }
  for (let i = 0; i < ceilingLightPool.length; i++) {
    const pl = ceilingLightPool[i];
    const item = nearestFixtures[i];
    if (!item) { pl.intensity = 0; continue; }
    const { fixture, isOut, flicker } = item;
    pl.position.set(fixture.xWorld, 2.66, fixture.zWorld);
    pl.intensity = isOut ? 0.02 : flicker ? 0.28 : (rescued === GOAL && fixture.faulty ? 4.4 : 6.4) + Math.sin(elapsed * 2 + fixture.phase) * 0.35;
    pl.color.setHex(rescued === GOAL && fixture.faulty ? 0xff705c : 0xffeaa8);
  }

  const lowBattFlicker = battery < 24 && Math.sin(elapsed * 42) > 0.78 ? 0.42 : 1;
  const battScale = battery < 12 ? 0.5 + (battery / 12) * 0.5 : 1;
  const torchFlutter = lightActive && (threat > 0.5 || powerClock < 1.5) && Math.sin(elapsed * 47) > 0.91 ? 0.62 : 1;
  torch.intensity = lightActive ? (shotFlash > 0 ? 48 : 36) * battScale * lowBattFlicker * torchFlutter : 0;
  torch.castShadow = lightActive;

  // Throttle DOM FX updates to ~15Hz so browser compositor stays smooth
  domFxClock -= dt;
  if (domFxClock <= 0) {
    domFxClock = 0.065;
    const oxygenDark = hidingLocker ? Math.max(0, (50 - breath) / 50) * 0.65 : 0;
    const red = damageFlash > 0 ? Math.min(0.82, 0.45 + damageFlash) : threat * (0.2 + 0.14 * pulse);
    const edge = red > 0 ? `rgba(88,6,6,${Math.min(0.95, 0.48 + red).toFixed(2)})` : `rgba(0,0,0,${Math.min(0.95, 0.54 + fear * 0.26 + oxygenDark).toFixed(2)})`;
    if (vignetteEl) vignetteEl.style.background = `radial-gradient(ellipse at center,transparent ${Math.max(12, Math.round(42 - fear * 16 - oxygenDark * 22))}%,rgba(0,0,0,.38) 74%,${edge} 100%)`;
    if (scanlinesEl) scanlinesEl.style.opacity = (0.5 + threat * 0.25 + fear * 0.18 + (blackout > 0 ? 0.14 : 0)).toFixed(2);
    const glitchLevel = Math.min(1, threat * 0.72 + fear * 0.4 + (damageFlash > 0 ? 0.9 : 0) + (blackout > 0 ? 0.38 : 0));
    screen.style.setProperty('--br-threat', threat.toFixed(2));
    screen.style.setProperty('--br-fear', fear.toFixed(2));
    screen.style.setProperty('--br-glitch', glitchLevel.toFixed(2));
    screen.classList.toggle('glitching', glitchLevel > 0.4);
  }

  threatSoundClock = Math.max(0, threatSoundClock - dt);

  aimCheckClock -= dt;
  if (aimCheckClock <= 0 && crosshair) {
    aimCheckClock = 0.08;
    camera.getWorldDirection(_tmpDir);
    const locked = !hidingLocker && milk > 0 && Boolean(findShotTarget(camera.position, _tmpDir, MILK_RANGE, enemies, CELL).target);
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
      fear = Math.min(1, fear + 0.38);
      notice(text('wallChanged'));
      gameAudio.cue('anomaly', spatialPan(a.x, a.z));
      camShake = Math.max(camShake, 0.028);
    }
  }
  if (!secretWall) return;
  const active = rescued === GOAL;
  secretWall.mesh.visible = active;
  secretWall.halo.visible = active;
  secretWall.material.opacity = active ? 0.14 + 0.56 * Math.pow(Math.max(0, Math.sin(elapsed * 5)), 4) : 0;
  secretWall.haloMat.opacity = active ? secretWall.material.opacity * 0.85 : 0;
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
  if (running) {
    updateGlowsticksAndDoors(dt);
    updateAnomalies();
  }

  scareCooldown = Math.max(0, scareCooldown - dt);
  if (scareTime > 0) {
    scareTime -= dt;
    if (scareModel) {
      scareModel.position.z = Math.min(-0.82, scareModel.position.z + dt * 2.8);
      scareModel.position.x = (rng() - 0.5) * 0.09;
      scareModel.position.y = -0.54 + (rng() - 0.5) * 0.08;
      scareModel.rotation.z = (rng() - 0.5) * 0.22;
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

  const tc = formatTimecode(elapsed);
  if (tc !== lastClockStr) { ui.clock.textContent = tc; lastClockStr = tc; }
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
  screen.classList.remove('playing', 'finale', 'glitching', 'low-hp', 'in-locker', 'adrenaline');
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
  friends = []; enemies = []; milkPickups = []; batteryPickups = []; almondPickups = [];
  lockers = []; fireDoors = []; breakers = []; archiveNotes = []; activeGlowsticks = []; exit = null;
  hp = 100; milk = difficulty.startingMilk; battery = 100; stamina = 100;
  glowsticks = 4; almondWaters = 1; adrenaline = 0;
  sprintExhausted = false; rescued = 0; elapsed = 0; fear = 0;
  stats = { notesFound: 0, closeCalls: 0, doorsSlammed: 0, hitsTaken: 0, eggsRepelled: 0 };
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
  screen.classList.remove('playing', 'finale', 'glitching', 'low-hp', 'crouching', 'in-locker', 'adrenaline');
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
  breathTouchHeld = false;
  startLobbyShowcase();
}

/* Input listeners */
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
  if (k === 'g' && running && !e.repeat) throwGlowstick();
  if (k === 'h' && running && !e.repeat) drinkAlmondWater();
  if (k === 'e' && running && !e.repeat) handleInteractTap();
  if ((k === ' ' || k === 'Enter') && running && !e.repeat && !hidingLocker) shoot();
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
if (glowstickButton) glowstickButton.addEventListener('pointerdown', e => { e.preventDefault(); throwGlowstick(); });
if (almondButton) almondButton.addEventListener('pointerdown', e => { e.preventDefault(); drinkAlmondWater(); });
if (crouchTouchBtn) crouchTouchBtn.addEventListener('pointerdown', e => { e.preventDefault(); toggleCrouch(); });
if (sonarTouchBtn) sonarTouchBtn.addEventListener('pointerdown', e => { e.preventDefault(); triggerSonar(); });
if (glowTouchBtn) glowTouchBtn.addEventListener('pointerdown', e => { e.preventDefault(); throwGlowstick(); });
if (almondTouchBtn) almondTouchBtn.addEventListener('pointerdown', e => { e.preventDefault(); drinkAlmondWater(); });
if (interactTouchBtn) {
  interactTouchBtn.addEventListener('pointerdown', e => { e.preventDefault(); interactTouchHeld = true; handleInteractTap(); });
  interactTouchBtn.addEventListener('pointerup', () => { interactTouchHeld = false; });
  interactTouchBtn.addEventListener('pointercancel', () => { interactTouchHeld = false; });
}
if (breathTouchBtn) {
  breathTouchBtn.addEventListener('pointerdown', e => { e.preventDefault(); breathTouchHeld = true; });
  breathTouchBtn.addEventListener('pointerup', () => { breathTouchHeld = false; });
  breathTouchBtn.addEventListener('pointercancel', () => { breathTouchHeld = false; });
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
    hp, milk, battery, glowsticks, almondWaters, adrenaline, rescued, crouching,
    hiding: Boolean(hidingLocker), breath, fear, difficulty: difficultyKey, stats,
    enemies: enemies.map(e => ({ x: e.x, z: e.z, kind: e.kind, state: e.state })),
    friends: friends.length, lockers: lockers.length, fireDoors: fireDoors.length,
    breakers: breakers.length, notes: archiveNotes.length, exit, px, pz, phase,
  }),
};
