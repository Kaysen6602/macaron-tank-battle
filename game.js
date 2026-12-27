/* 马卡龙坦克大战 — Main Game Engine, Canvas Renderer & Multi-Touch Controller */
(function (global) {
  'use strict';

  var TILE = global.TILE;
  var DIFFICULTIES = global.MACARON_DIFFICULTIES;
  var LEVELS = global.MACARON_LEVELS;
  var AudioFX = global.MacaronAudio;

  var LOGICAL_SIZE = 416;
  var GRID_SIZE = 26;
  var CELL = 16; // 26 * 16 = 416
  var TANK_SIZE = 28; // hitbox centered inside 32x32 sprite
  var HALF_TANK = TANK_SIZE / 2;
  var BULLET_SIZE = 8;
  var HALF_BULLET = BULLET_SIZE / 2;

  var STORAGE_HIGH = 'macaron_tank_high_score';
  var STORAGE_UNLOCK = 'macaron_tank_max_unlocked';
  var STORAGE_DIFF = 'macaron_tank_difficulty';
  var STORAGE_FREE = 'macaron_tank_unlock_all';
  var STORAGE_LIVES = 'macaron_tank_initial_lives';
  var STORAGE_CONTROL = 'macaron_tank_control_mode';

  var DIRS = {
    up: { dx: 0, dy: -1, angle: 0 },
    down: { dx: 0, dy: 1, angle: Math.PI },
    left: { dx: -1, dy: 0, angle: -Math.PI / 2 },
    right: { dx: 1, dy: 0, angle: Math.PI / 2 }
  };
  var DIR_KEYS = ['up', 'down', 'left', 'right'];

  var ENEMY_SPECS = {
    basic: {
      label: '香草号',
      hp: 1,
      speed: 66,
      bulletSpeed: 205,
      score: 100,
      baseFire: 2.0,
      hull: '#fff1c1',
      trim: '#e6c88a',
      turret: '#f4a261',
      badge: '🧁'
    },
    fast: {
      label: '蓝莓号',
      hp: 1,
      speed: 104,
      bulletSpeed: 225,
      score: 200,
      baseFire: 1.75,
      hull: '#8ecae6',
      trim: '#4ea8de',
      turret: '#e0f7ff',
      badge: '🫐'
    },
    power: {
      label: '蜜桃号',
      hp: 1,
      speed: 78,
      bulletSpeed: 310,
      score: 300,
      baseFire: 1.35,
      hull: '#ff9f68',
      trim: '#f46b45',
      turret: '#fff0d9',
      badge: '🍑'
    },
    armor: {
      label: '开心果',
      hp: 3,
      speed: 60,
      bulletSpeed: 235,
      score: 400,
      baseFire: 1.6,
      hull: '#b8e986',
      trim: '#76c853',
      turret: '#fff7d6',
      badge: '🛡'
    }
  };

  var POWERUP_SPECS = {
    star: { label: '⭐ 火力升级', color: '#ffd166', icon: '★' },
    helmet: { label: '🛡 无敌护盾 10秒', color: '#8ecae6', icon: '🛡' },
    clock: { label: '⏱ 冰冻敌人 8秒', color: '#b8f2e6', icon: '❄' },
    shovel: { label: '🧱 钢墙护家 15秒', color: '#dcd3ff', icon: '🧱' },
    bomb: { label: '💣 糖果炸弹清屏!', color: '#ff8fab', icon: '💣' },
    life: { label: '❤ 生命 +1', color: '#ff5d8f', icon: '♥' }
  };
  var POWERUP_TYPES = ['star', 'helmet', 'clock', 'shovel', 'bomb', 'life'];

  var SPAWN_POINTS = [
    { x: 16, y: 16 },
    { x: 208, y: 16 },
    { x: 400, y: 16 }
  ];
  var PLAYER_SPAWN = { x: 144, y: 400 };
  var BASE_RING = [
    { x: 11, y: 23 }, { x: 12, y: 23 }, { x: 13, y: 23 }, { x: 14, y: 23 },
    { x: 11, y: 24 }, { x: 11, y: 25 }, { x: 14, y: 24 }, { x: 14, y: 25 }
  ];

  // Persistent preferences
  var highScore = readInt(STORAGE_HIGH, 0);
  var maxUnlocked = Math.max(1, readInt(STORAGE_UNLOCK, 1));
  var unlockAll = readStr(STORAGE_FREE, '0') === '1';
  var selectedDiff = readStr(STORAGE_DIFF, 'normal');
  if (!DIFFICULTIES[selectedDiff]) selectedDiff = 'normal';
  var initialLives = clampLives(readInt(STORAGE_LIVES, 3));
  var controlMode = readStr(STORAGE_CONTROL, 'joystick');
  if (controlMode !== 'joystick' && controlMode !== 'dpad') controlMode = 'joystick';
  var deferredInstallPrompt = null;

  function clampLives(val) {
    var n = parseInt(val, 10);
    if (isNaN(n)) return 3;
    return Math.max(1, Math.min(99, n));
  }

  function readStr(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v == null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }
  function readInt(key, fallback) {
    var n = parseInt(readStr(key, String(fallback)), 10);
    return isNaN(n) ? fallback : n;
  }
  function writeStr(key, val) {
    try {
      localStorage.setItem(key, String(val));
    } catch (e) {
      // ignore
    }
  }

  // DOM references
  var dom = {};
  var canvas = null;
  var ctx = null;

  // Game state
  var state = {
    status: 'title', // title | intro | playing | paused | clearing | victory | gameover
    stage: 1,
    difficulty: selectedDiff,
    score: 0,
    lives: initialLives,
    playerTier: 0,
    grid: [],
    waveQueue: [],
    activeSpawns: [],
    enemies: [],
    bullets: [],
    powerups: [],
    explosions: [],
    popups: [],
    player: null,
    baseAlive: true,
    spawnTimer: 0,
    spawnIdx: 0,
    freezeTimer: 0,
    shovelTimer: 0,
    introTimer: 0,
    clearDelay: 0,
    playerRespawnTimer: 0,
    kills: { basic: 0, fast: 0, power: 0, armor: 0 },
    gameOverReason: '',
    nextButtonReadyAt: 0,
    toastTimer: 0,
    time: 0,
    hitFlash: 0,
    newBest: false
  };

  // Input state
  var keysHeld = {};
  var dirStack = [];
  var touchDir = null;
  var dpadTouchId = null;
  var dpadPointerId = null;
  var fireTouchId = null;
  var firePointerId = null;
  var fireHeld = false;
  var fireQueued = false;

  var lastFrameTime = 0;
  var rafId = null;

  function cacheDom() {
    var ids = [
      'gameCanvas',
      'hud-stage', 'hud-diff', 'hud-enemies', 'hud-lives', 'hud-stars', 'hud-score',
      'btn-mute', 'btn-pause', 'toast-banner',
      'screen-title', 'title-high-score', 'diff-selector', 'diff-desc',
      'btn-start', 'btn-open-stages', 'btn-open-ios',
      'screen-intro', 'intro-stage-num', 'intro-stage-name',
      'screen-victory', 'victory-confetti', 'victory-subtitle',
      'victory-tally', 'victory-bonus', 'victory-total-score',
      'btn-next-stage', 'btn-victory-home',
      'screen-pause', 'btn-resume', 'btn-restart', 'btn-pause-stages', 'btn-pause-home',
      'screen-gameover', 'gameover-reason', 'gameover-score',
      'gameover-highscore', 'gameover-newbest', 'btn-retry', 'btn-gameover-home',
      'modal-stages', 'stages-grid', 'toggle-unlock-all', 'btn-close-stages',
      'modal-ios', 'btn-close-ios',
      'btn-lives-dec', 'btn-lives-inc', 'lives-value', 'lives-presets',
      'tab-install-ios', 'tab-install-android', 'panel-install-ios',
      'panel-install-android', 'btn-android-install',
      'dpad', 'dpad-up', 'dpad-down', 'dpad-left', 'dpad-right',
      'joystick-knob', 'joystick-glow', 'btn-fire',
      'btn-control-mode', 'pause-mode-joystick', 'pause-mode-dpad'
    ];
    for (var i = 0; i < ids.length; i++) {
      dom[ids[i]] = document.getElementById(ids[i]);
    }
    canvas = dom['gameCanvas'];
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
  }

  function showOverlay(id) {
    var overlays = ['screen-title', 'screen-intro', 'screen-victory', 'screen-pause', 'screen-gameover'];
    for (var i = 0; i < overlays.length; i++) {
      var el = dom[overlays[i]];
      if (!el) continue;
      if (overlays[i] === id) el.classList.add('active');
      else el.classList.remove('active');
    }
  }

  function showToast(text) {
    if (!dom['toast-banner']) return;
    dom['toast-banner'].textContent = text;
    dom['toast-banner'].classList.add('show');
    state.toastTimer = 2.0;
  }

  function updateMuteButton() {
    if (!dom['btn-mute']) return;
    var muted = AudioFX.isMuted();
    dom['btn-mute'].textContent = muted ? '🔇' : '🔊';
    dom['btn-mute'].setAttribute('aria-label', muted ? '开启声音' : '静音');
  }

  function updateDifficultyUI() {
    var btns = dom['diff-selector'].querySelectorAll('[data-diff]');
    for (var i = 0; i < btns.length; i++) {
      var key = btns[i].getAttribute('data-diff');
      if (key === state.difficulty) btns[i].classList.add('selected');
      else btns[i].classList.remove('selected');
    }
    var diff = DIFFICULTIES[state.difficulty];
    if (dom['diff-desc']) {
      dom['diff-desc'].textContent = diff.badge + ' ' + diff.desc;
    }
    if (dom['hud-diff']) {
      dom['hud-diff'].textContent = diff.label;
      dom['hud-diff'].setAttribute('data-diff', diff.key);
    }
  }

  function updateHud() {
    if (dom['hud-stage']) dom['hud-stage'].textContent = '第' + state.stage + '关';
    if (dom['hud-diff']) {
      var d = DIFFICULTIES[state.difficulty];
      dom['hud-diff'].textContent = d.label;
      dom['hud-diff'].setAttribute('data-diff', d.key);
    }
    var remaining = state.waveQueue.length + state.activeSpawns.length + state.enemies.length;
    if (dom['hud-enemies']) dom['hud-enemies'].textContent = String(remaining);
    if (dom['hud-lives']) dom['hud-lives'].textContent = '×' + Math.max(0, state.lives);
    if (dom['hud-stars']) {
      var s = '';
      for (var i = 0; i < Math.min(3, state.playerTier); i++) s += '★';
      dom['hud-stars'].textContent = s || '·';
    }
    if (dom['hud-score']) dom['hud-score'].textContent = String(state.score);
    if (dom['title-high-score']) dom['title-high-score'].textContent = String(highScore);
  }

  function renderStageModal() {
    var grid = dom['stages-grid'];
    if (!grid) return;
    grid.innerHTML = '';
    if (dom['toggle-unlock-all']) dom['toggle-unlock-all'].checked = unlockAll;

    for (var i = 0; i < LEVELS.length; i++) {
      var lvl = LEVELS[i];
      var unlocked = unlockAll || lvl.id <= maxUnlocked;
      var cleared = lvl.id < maxUnlocked;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'stage-tile' + (unlocked ? '' : ' locked') + (cleared ? ' cleared' : '');
      btn.disabled = !unlocked;
      btn.setAttribute('data-stage', String(lvl.id));
      btn.innerHTML =
        '<span class="stage-num">' + lvl.id + '</span>' +
        '<span class="stage-name">' + (unlocked ? lvl.name : '🔒 未解锁') + '</span>' +
        (cleared ? '<span class="stage-star">★</span>' : '');
      if (unlocked) {
        (function (stageNum) {
          btn.addEventListener('click', function () {
            AudioFX.unlock();
            AudioFX.click();
            dom['modal-stages'].classList.remove('active');
            startNewRun(stageNum);
          });
        })(lvl.id);
      }
      grid.appendChild(btn);
    }
  }

  function setDifficulty(diffKey) {
    if (!DIFFICULTIES[diffKey]) return;
    state.difficulty = diffKey;
    selectedDiff = diffKey;
    writeStr(STORAGE_DIFF, diffKey);
    updateDifficultyUI();
  }

  function updateLivesUI() {
    if (dom['lives-value']) dom['lives-value'].textContent = String(initialLives);
    if (dom['btn-lives-dec']) dom['btn-lives-dec'].disabled = initialLives <= 1;
    if (dom['btn-lives-inc']) dom['btn-lives-inc'].disabled = initialLives >= 99;
    if (dom['lives-presets']) {
      var btns = dom['lives-presets'].querySelectorAll('[data-lives]');
      for (var i = 0; i < btns.length; i++) {
        var val = parseInt(btns[i].getAttribute('data-lives'), 10);
        if (val === initialLives) btns[i].classList.add('selected');
        else btns[i].classList.remove('selected');
      }
    }
  }

  function setInitialLives(val) {
    initialLives = clampLives(val);
    writeStr(STORAGE_LIVES, initialLives);
    updateLivesUI();
    if (state.status === 'title') {
      state.lives = initialLives;
      updateHud();
    }
  }

  function updateControlModeUI() {
    var isDpad = controlMode === 'dpad';
    if (dom['dpad']) {
      dom['dpad'].classList.toggle('mode-joystick', !isDpad);
      dom['dpad'].classList.toggle('mode-dpad', isDpad);
      dom['dpad'].setAttribute('aria-label', isDpad ? '传统十字方向键' : '圆形滑动摇杆');
    }
    if (dom['btn-control-mode']) {
      dom['btn-control-mode'].textContent = isDpad ? '✚ 按键 · 切摇杆' : '🕹 摇杆 · 切按键';
    }
    if (dom['pause-mode-joystick']) dom['pause-mode-joystick'].classList.toggle('active', !isDpad);
    if (dom['pause-mode-dpad']) dom['pause-mode-dpad'].classList.toggle('active', isDpad);
  }

  function setControlMode(mode, silent) {
    if (mode !== 'joystick' && mode !== 'dpad') return;
    controlMode = mode;
    writeStr(STORAGE_CONTROL, controlMode);
    resetJoystick();
    updateControlModeUI();
    if (!silent) {
      showToast(controlMode === 'dpad' ? '已切换：传统按键模式' : '已切换：圆形摇杆模式');
    }
  }

  function setInstallTab(platform) {
    var isAndroid = platform === 'android';
    if (dom['tab-install-ios']) {
      dom['tab-install-ios'].classList.toggle('active', !isAndroid);
      dom['tab-install-ios'].setAttribute('aria-selected', isAndroid ? 'false' : 'true');
    }
    if (dom['tab-install-android']) {
      dom['tab-install-android'].classList.toggle('active', isAndroid);
      dom['tab-install-android'].setAttribute('aria-selected', isAndroid ? 'true' : 'false');
    }
    if (dom['panel-install-ios']) dom['panel-install-ios'].classList.toggle('active', !isAndroid);
    if (dom['panel-install-android']) dom['panel-install-android'].classList.toggle('active', isAndroid);
  }

  function startNewRun(stageNum) {
    state.score = 0;
    state.lives = initialLives;
    state.playerTier = 0;
    state.newBest = false;
    startStage(stageNum || 1);
  }

  function startStage(stageNum) {
    var num = Math.max(1, Math.floor(stageNum));
    var diff = DIFFICULTIES[state.difficulty];
    var meta = global.getStageMeta(num);

    state.stage = num;
    state.grid = global.buildStageGrid(num);
    state.waveQueue = global.buildWaveQueue(num, state.difficulty);
    state.activeSpawns = [];
    state.enemies = [];
    state.bullets = [];
    state.powerups = [];
    state.explosions = [];
    state.popups = [];
    state.baseAlive = true;
    state.spawnTimer = 0.25;
    state.spawnIdx = 0;
    state.freezeTimer = 0;
    state.shovelTimer = 0;
    state.clearDelay = 0;
    state.playerRespawnTimer = 0;
    state.kills = { basic: 0, fast: 0, power: 0, armor: 0 };
    state.gameOverReason = '';
    state.hitFlash = 0;
    clearActiveInputs();

    spawnPlayer(3.0);

    state.status = 'intro';
    state.introTimer = 1.25;
    if (dom['intro-stage-num']) dom['intro-stage-num'].textContent = '第 ' + num + ' 关';
    if (dom['intro-stage-name']) dom['intro-stage-name'].textContent = meta.name;
    showOverlay('screen-intro');
    updateHud();
    AudioFX.stageStart();
  }

  function spawnPlayer(shieldSec) {
    state.player = {
      x: PLAYER_SPAWN.x,
      y: PLAYER_SPAWN.y,
      dir: 'up',
      vx: 0,
      vy: 0,
      speed: 96,
      shieldTimer: shieldSec != null ? shieldSec : 3.0,
      fireCooldown: 0,
      treadFrame: 0,
      recoil: 0,
      moving: false
    };
  }

  function clearActiveInputs() {
    touchDir = null;
    dirStack = [];
    keysHeld = {};
    fireHeld = false;
    fireQueued = false;
    dpadTouchId = null;
    dpadPointerId = null;
    fireTouchId = null;
    firePointerId = null;
    resetJoystick();
    if (dom['btn-fire']) dom['btn-fire'].classList.remove('pressed');
  }

  function returnToTitle() {
    clearActiveInputs();
    state.status = 'title';
    updateDifficultyUI();
    updateHud();
    showOverlay('screen-title');
  }

  function togglePause() {
    if (state.status === 'playing') {
      state.status = 'paused';
      clearActiveInputs();
      showOverlay('screen-pause');
    } else if (state.status === 'paused') {
      state.status = 'playing';
      showOverlay(null);
    }
  }

  function addScore(points, x, y, showText) {
    var diff = DIFFICULTIES[state.difficulty];
    var gained = Math.round(points * diff.scoreMul);
    state.score += gained;
    if (state.score > highScore) {
      highScore = state.score;
      state.newBest = true;
      writeStr(STORAGE_HIGH, highScore);
    }
    if (showText !== false && x != null && y != null) {
      state.popups.push({
        x: x,
        y: y,
        text: '+' + gained,
        life: 0.9,
        maxLife: 0.9,
        color: '#fff3b0'
      });
    }
    updateHud();
  }

  function rectsOverlap(ax, ay, ah, bx, by, bh) {
    return (
      Math.abs(ax - bx) < ah + bh &&
      Math.abs(ay - by) < ah + bh
    );
  }

  function isSolidForTank(cellType) {
    return (
      cellType === TILE.BRICK ||
      cellType === TILE.STEEL ||
      cellType === TILE.WATER ||
      cellType === TILE.BASE
    );
  }

  function isTankBlockedAt(cx, cy, ignoreEntity) {
    var minX = cx - HALF_TANK;
    var maxX = cx + HALF_TANK - 0.01;
    var minY = cy - HALF_TANK;
    var maxY = cy + HALF_TANK - 0.01;

    if (minX < 0 || minY < 0 || maxX >= LOGICAL_SIZE || maxY >= LOGICAL_SIZE) {
      return true;
    }

    var gx0 = Math.floor(minX / CELL);
    var gx1 = Math.floor(maxX / CELL);
    var gy0 = Math.floor(minY / CELL);
    var gy1 = Math.floor(maxY / CELL);

    for (var gy = gy0; gy <= gy1; gy++) {
      for (var gx = gx0; gx <= gx1; gx++) {
        if (isSolidForTank(state.grid[gy][gx])) {
          return true;
        }
      }
    }

    // Tank vs tank collision
    if (state.player && ignoreEntity !== state.player) {
      if (rectsOverlap(cx, cy, HALF_TANK - 1, state.player.x, state.player.y, HALF_TANK - 1)) {
        return true;
      }
    }
    for (var i = 0; i < state.enemies.length; i++) {
      var e = state.enemies[i];
      if (e === ignoreEntity) continue;
      if (rectsOverlap(cx, cy, HALF_TANK - 1, e.x, e.y, HALF_TANK - 1)) {
        return true;
      }
    }

    return false;
  }

  function isOnIce(cx, cy) {
    var gx = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(cx / CELL)));
    var gy = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(cy / CELL)));
    return state.grid[gy][gx] === TILE.ICE;
  }

  function moveTankWithCornerAssist(tank, dirKey, dist, allowAssist) {
    var d = DIRS[dirKey];
    var nx = tank.x + d.dx * dist;
    var ny = tank.y + d.dy * dist;

    if (!isTankBlockedAt(nx, ny, tank)) {
      tank.x = nx;
      tank.y = ny;
      return true;
    }

    // Smooth corner-assist sliding for narrow 32px alleys on mobile D-pad
    if (allowAssist) {
      var maxNudge = 9;
      if (d.dx !== 0) {
        var nearestY = Math.round(tank.y / CELL) * CELL;
        var diffY = nearestY - tank.y;
        if (Math.abs(diffY) > 0.25 && Math.abs(diffY) <= maxNudge) {
          var testY = tank.y + diffY;
          if (!isTankBlockedAt(nx, testY, tank)) {
            var stepY = Math.sign(diffY) * Math.min(Math.abs(diffY), dist * 1.45);
            tank.y += stepY;
            return false;
          }
        }
      } else if (d.dy !== 0) {
        var nearestX = Math.round(tank.x / CELL) * CELL;
        var diffX = nearestX - tank.x;
        if (Math.abs(diffX) > 0.25 && Math.abs(diffX) <= maxNudge) {
          var testX = tank.x + diffX;
          if (!isTankBlockedAt(testX, ny, tank)) {
            var stepX = Math.sign(diffX) * Math.min(Math.abs(diffX), dist * 1.45);
            tank.x += stepX;
            return false;
          }
        }
      }
    }

    return false;
  }

  function countBulletsFor(ownerType, ownerRef) {
    var count = 0;
    for (var i = 0; i < state.bullets.length; i++) {
      var b = state.bullets[i];
      if (ownerType === 'player' && b.fromPlayer) count++;
      else if (ownerType === 'enemy' && b.owner === ownerRef) count++;
    }
    return count;
  }

  function playerFire() {
    var p = state.player;
    if (!p || p.fireCooldown > 0) return;

    var maxBullets = state.playerTier >= 2 ? 2 : 1;
    if (countBulletsFor('player', p) >= maxBullets) return;

    var d = DIRS[p.dir];
    var speed = state.playerTier >= 3 ? 350 : (state.playerTier >= 1 ? 330 : 250);
    var power = state.playerTier >= 3 ? 2 : 1;

    state.bullets.push({
      x: p.x + d.dx * (HALF_TANK + 2),
      y: p.y + d.dy * (HALF_TANK + 2),
      dx: d.dx,
      dy: d.dy,
      speed: speed,
      power: power,
      fromPlayer: true,
      owner: p
    });

    p.fireCooldown = state.playerTier >= 2 ? 0.19 : 0.24;
    p.recoil = 0.11;
    AudioFX.shoot();
  }

  function enemyFire(e) {
    if (countBulletsFor('enemy', e) >= 1) return;
    var spec = ENEMY_SPECS[e.type];
    var d = DIRS[e.dir];
    state.bullets.push({
      x: e.x + d.dx * (HALF_TANK + 2),
      y: e.y + d.dy * (HALF_TANK + 2),
      dx: d.dx,
      dy: d.dy,
      speed: spec.bulletSpeed,
      power: 1,
      fromPlayer: false,
      owner: e
    });
    e.recoil = 0.1;
  }

  function spawnExplosion(x, y, size, colorSet) {
    state.explosions.push({
      x: x,
      y: y,
      radius: size === 'big' ? 28 : (size === 'tiny' ? 9 : 17),
      life: 0,
      duration: size === 'big' ? 0.48 : (size === 'tiny' ? 0.18 : 0.30),
      colors: colorSet || ['#fff3b0', '#ff8fab', '#ff5d8f']
    });
  }

  function spawnPowerup() {
    var type = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
    // Choose a random spot not on Base HQ
    var x = 48;
    var y = 48;
    for (var attempt = 0; attempt < 24; attempt++) {
      var gx = 2 + Math.floor(Math.random() * (GRID_SIZE - 4));
      var gy = 2 + Math.floor(Math.random() * (GRID_SIZE - 5));
      var tile = state.grid[gy][gx];
      if (tile === TILE.WATER || tile === TILE.BASE) continue;
      if (gx >= 10 && gx <= 15 && gy >= 22) continue;
      x = gx * CELL + 8;
      y = gy * CELL + 8;
      break;
    }

    state.powerups.push({
      type: type,
      x: x,
      y: y,
      life: 12.5,
      bob: Math.random() * Math.PI * 2
    });
  }

  function setBaseRingTile(tileType) {
    for (var i = 0; i < BASE_RING.length; i++) {
      var pt = BASE_RING[i];
      state.grid[pt.y][pt.x] = tileType;
    }
  }

  function applyPowerup(type) {
    var spec = POWERUP_SPECS[type];
    AudioFX.powerup();
    showToast(spec.label);
    addScore(100, state.player ? state.player.x : 208, state.player ? state.player.y - 16 : 208, false);

    if (type === 'star') {
      state.playerTier = Math.min(3, state.playerTier + 1);
      if (state.playerTier === 3) showToast('⭐ 满级！炮弹可击碎钢墙');
    } else if (type === 'helmet') {
      if (state.player) state.player.shieldTimer = 10.0;
    } else if (type === 'clock') {
      state.freezeTimer = 8.0;
    } else if (type === 'shovel') {
      state.shovelTimer = 15.0;
      setBaseRingTile(TILE.STEEL);
    } else if (type === 'life') {
      state.lives += 1;
    } else if (type === 'bomb') {
      state.hitFlash = 0.25;
      AudioFX.explodeEnemy();
      for (var i = state.enemies.length - 1; i >= 0; i--) {
        var e = state.enemies[i];
        var eSpec = ENEMY_SPECS[e.type];
        state.kills[e.type] = (state.kills[e.type] || 0) + 1;
        spawnExplosion(e.x, e.y, 'big', ['#fff3b0', '#b8f2e6', '#ff8fab']);
        addScore(eSpec.score, e.x, e.y, true);
        if (e.isBonus) spawnPowerup();
      }
      state.enemies = [];
    }
    updateHud();
  }

  function tryQueueEnemySpawn() {
    var diff = DIFFICULTIES[state.difficulty];
    if (state.waveQueue.length === 0) return;
    if (state.enemies.length + state.activeSpawns.length >= diff.maxActiveEnemies) return;

    var pt = SPAWN_POINTS[state.spawnIdx % SPAWN_POINTS.length];
    state.spawnIdx++;

    // Avoid stacking on top of an existing tank
    var blocked = false;
    if (state.player && rectsOverlap(pt.x, pt.y, HALF_TANK, state.player.x, state.player.y, HALF_TANK)) {
      blocked = true;
    }
    for (var i = 0; i < state.enemies.length; i++) {
      if (rectsOverlap(pt.x, pt.y, HALF_TANK, state.enemies[i].x, state.enemies[i].y, HALF_TANK)) {
        blocked = true;
        break;
      }
    }
    for (var j = 0; j < state.activeSpawns.length; j++) {
      if (rectsOverlap(pt.x, pt.y, HALF_TANK, state.activeSpawns[j].x, state.activeSpawns[j].y, HALF_TANK)) {
        blocked = true;
        break;
      }
    }
    if (blocked) {
      state.spawnTimer = 0.5;
      return;
    }

    var next = state.waveQueue.shift();
    state.activeSpawns.push({
      x: pt.x,
      y: pt.y,
      type: next.type,
      isBonus: next.isBonus,
      timer: 0.9
    });
    state.spawnTimer = diff.spawnInterval;
    updateHud();
  }

  function materializeEnemy(sp) {
    var spec = ENEMY_SPECS[sp.type];
    var diff = DIFFICULTIES[state.difficulty];
    state.enemies.push({
      x: sp.x,
      y: sp.y,
      type: sp.type,
      dir: 'down',
      hp: spec.hp,
      maxHp: spec.hp,
      speed: spec.speed * diff.enemySpeedMul,
      isBonus: sp.isBonus,
      bonusDropped: false,
      fireTimer: (0.6 + Math.random() * spec.baseFire) * diff.enemyFireIntervalMul,
      turnTimer: 1.0 + Math.random() * 2.2,
      treadFrame: 0,
      recoil: 0
    });
  }

  function pickEnemyDirection(e, blocked) {
    var diff = DIFFICULTIES[state.difficulty];
    var choices = DIR_KEYS.slice();

    // Bias toward Base HQ or Player based on smartAimChance
    if (Math.random() < diff.smartAimChance) {
      var target = (state.player && Math.random() < 0.45) ? state.player : { x: 208, y: 400 };
      var dx = target.x - e.x;
      var dy = target.y - e.y;
      var preferred = [];
      if (Math.abs(dx) > Math.abs(dy)) {
        preferred.push(dx > 0 ? 'right' : 'left');
        preferred.push(dy > 0 ? 'down' : 'up');
      } else {
        preferred.push(dy > 0 ? 'down' : 'up');
        preferred.push(dx > 0 ? 'right' : 'left');
      }
      var picked = preferred[0];
      if (blocked && picked === e.dir) picked = preferred[1];
      e.dir = picked;
      return;
    }

    if (blocked) {
      choices = choices.filter(function (k) { return k !== e.dir; });
    }
    e.dir = choices[Math.floor(Math.random() * choices.length)];
  }

  function getActiveMoveDir() {
    if (touchDir) return touchDir;
    if (dirStack.length > 0) return dirStack[dirStack.length - 1];
    return null;
  }

  function updatePlayer(dt) {
    if (!state.player) {
      if (state.playerRespawnTimer > 0) {
        state.playerRespawnTimer -= dt;
        if (state.playerRespawnTimer <= 0 && state.lives > 0 && state.baseAlive) {
          spawnPlayer(3.0);
        }
      }
      return;
    }

    var p = state.player;
    if (p.shieldTimer > 0) p.shieldTimer = Math.max(0, p.shieldTimer - dt);
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt);

    var moveDir = getActiveMoveDir();
    var onIce = isOnIce(p.x, p.y);

    if (moveDir) {
      p.dir = moveDir;
      p.moving = true;
      var d = DIRS[moveDir];
      p.vx = d.dx * p.speed;
      p.vy = d.dy * p.speed;
      moveTankWithCornerAssist(p, moveDir, p.speed * dt, true);
      p.treadFrame += dt * 10;
    } else if (onIce && (Math.abs(p.vx) > 6 || Math.abs(p.vy) > 6)) {
      p.moving = true;
      var drag = Math.pow(0.08, dt);
      p.vx *= drag;
      p.vy *= drag;
      if (Math.abs(p.vx) > Math.abs(p.vy)) {
        moveTankWithCornerAssist(p, p.vx > 0 ? 'right' : 'left', Math.abs(p.vx) * dt, false);
      } else {
        moveTankWithCornerAssist(p, p.vy > 0 ? 'down' : 'up', Math.abs(p.vy) * dt, false);
      }
    } else {
      p.moving = false;
      p.vx = 0;
      p.vy = 0;
    }

    if (fireHeld || fireQueued) {
      fireQueued = false;
      playerFire();
    }

    // Power-up pickups
    for (var i = state.powerups.length - 1; i >= 0; i--) {
      var pu = state.powerups[i];
      if (rectsOverlap(p.x, p.y, HALF_TANK, pu.x, pu.y, 12)) {
        state.powerups.splice(i, 1);
        applyPowerup(pu.type);
      }
    }
  }

  function updateEnemies(dt) {
    var diff = DIFFICULTIES[state.difficulty];
    var frozen = state.freezeTimer > 0;

    for (var i = 0; i < state.enemies.length; i++) {
      var e = state.enemies[i];
      if (e.recoil > 0) e.recoil = Math.max(0, e.recoil - dt);
      if (frozen) continue;

      var moved = moveTankWithCornerAssist(e, e.dir, e.speed * dt, true);
      if (moved) {
        e.treadFrame += dt * 8;
      }

      e.turnTimer -= dt;
      if (!moved) {
        e.turnTimer = 0.25 + Math.random() * 0.5;
        pickEnemyDirection(e, true);
      } else if (e.turnTimer <= 0) {
        e.turnTimer = 1.2 + Math.random() * 2.4;
        pickEnemyDirection(e, false);
      }

      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        var spec = ENEMY_SPECS[e.type];
        e.fireTimer = (0.7 + Math.random() * spec.baseFire) * diff.enemyFireIntervalMul;
        enemyFire(e);
      }
    }
  }

  function destroyPairedBrickCells(gx, gy, bullet, targetTile) {
    var hitAny = false;
    var cells = [{ x: gx, y: gy }];

    // Pair perpendicular cell so shots cleanly carve a 32px tank lane
    if (bullet.dy !== 0) {
      var pairX = (bullet.x - gx * CELL < 8) ? gx - 1 : gx + 1;
      if (pairX >= 0 && pairX < GRID_SIZE) cells.push({ x: pairX, y: gy });
    } else {
      var pairY = (bullet.y - gy * CELL < 8) ? gy - 1 : gy + 1;
      if (pairY >= 0 && pairY < GRID_SIZE) cells.push({ x: gx, y: pairY });
    }

    for (var i = 0; i < cells.length; i++) {
      var cx = cells[i].x;
      var cy = cells[i].y;
      if (cx >= 0 && cx < GRID_SIZE && cy >= 0 && cy < GRID_SIZE) {
        if (state.grid[cy][cx] === targetTile) {
          state.grid[cy][cx] = TILE.EMPTY;
          hitAny = true;
        }
      }
    }
    return hitAny;
  }

  function triggerVibration(kind) {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        if (kind === 'win') navigator.vibrate([70, 45, 70, 45, 160]);
        else if (kind === 'lose') navigator.vibrate([180, 65, 240]);
        else if (kind === 'hit') navigator.vibrate(25);
      }
    } catch (e) {
      // ignore vibration API errors
    }

    if (kind !== 'win' && kind !== 'lose') return;
    try {
      var shell = document.querySelector ? document.querySelector('.console-shell') : null;
      if (!shell || !shell.classList) return;
      var cls = kind === 'win' ? 'shake-win' : 'shake-lose';
      shell.classList.remove('shake-win');
      shell.classList.remove('shake-lose');
      void shell.offsetWidth;
      shell.classList.add(cls);
      setTimeout(function () {
        if (shell && shell.classList) shell.classList.remove(cls);
      }, 680);
    } catch (e) {
      // ignore
    }
  }

  function triggerGameOver(reason) {
    if (state.status === 'gameover') return;
    state.gameOverReason = reason;
    state.status = 'gameover';
    clearActiveInputs();
    AudioFX.gameOver();
    triggerVibration('lose');

    if (dom['gameover-reason']) dom['gameover-reason'].textContent = reason;
    if (dom['gameover-score']) dom['gameover-score'].textContent = String(state.score);
    if (dom['gameover-highscore']) dom['gameover-highscore'].textContent = String(highScore);
    if (dom['gameover-newbest']) {
      dom['gameover-newbest'].style.display = state.newBest ? 'inline-flex' : 'none';
    }
    showOverlay('screen-gameover');
  }

  function updateBullets(dt) {
    for (var i = state.bullets.length - 1; i >= 0; i--) {
      var b = state.bullets[i];
      if (!b) continue;
      b.x += b.dx * b.speed * dt;
      b.y += b.dy * b.speed * dt;

      // Arena bounds
      if (b.x < 2 || b.y < 2 || b.x > LOGICAL_SIZE - 2 || b.y > LOGICAL_SIZE - 2) {
        spawnExplosion(Math.max(4, Math.min(LOGICAL_SIZE - 4, b.x)), Math.max(4, Math.min(LOGICAL_SIZE - 4, b.y)), 'tiny', ['#fff9f5', '#ffd166']);
        state.bullets.splice(i, 1);
        continue;
      }

      // Check tile collisions along bullet bounding box
      var minGx = Math.max(0, Math.floor((b.x - HALF_BULLET) / CELL));
      var maxGx = Math.min(GRID_SIZE - 1, Math.floor((b.x + HALF_BULLET - 0.01) / CELL));
      var minGy = Math.max(0, Math.floor((b.y - HALF_BULLET) / CELL));
      var maxGy = Math.min(GRID_SIZE - 1, Math.floor((b.y + HALF_BULLET - 0.01) / CELL));

      var removeBullet = false;
      var playedBrick = false;
      var playedSteel = false;

      for (var gy = minGy; gy <= maxGy; gy++) {
        for (var gx = minGx; gx <= maxGx; gx++) {
          var tile = state.grid[gy][gx];
          if (tile === TILE.BRICK) {
            destroyPairedBrickCells(gx, gy, b, TILE.BRICK);
            removeBullet = true;
            if (!playedBrick) {
              AudioFX.hitBrick();
              playedBrick = true;
            }
          } else if (tile === TILE.STEEL) {
            removeBullet = true;
            if (b.power >= 2) {
              destroyPairedBrickCells(gx, gy, b, TILE.STEEL);
              if (!playedBrick) {
                AudioFX.hitBrick();
                playedBrick = true;
              }
            } else if (!playedSteel && b.fromPlayer) {
              AudioFX.hitSteel();
              playedSteel = true;
            }
          } else if (tile === TILE.BASE) {
            removeBullet = true;
            if (!b.fromPlayer && state.baseAlive) {
              state.baseAlive = false;
              spawnExplosion(208, 400, 'big', ['#fff3b0', '#ff5d8f', '#ff8fab']);
              AudioFX.explodePlayer();
              triggerGameOver('基地被摧毁');
            }
          }
        }
      }

      if (removeBullet) {
        spawnExplosion(b.x, b.y, 'tiny', playedSteel ? ['#e0f7ff', '#ffffff'] : ['#fff3b0', '#ffb3c6']);
        state.bullets.splice(i, 1);
        continue;
      }

      // Bullet vs bullet cancellation
      var cancelled = false;
      for (var j = i - 1; j >= 0; j--) {
        var o = state.bullets[j];
        if (b.fromPlayer !== o.fromPlayer && rectsOverlap(b.x, b.y, HALF_BULLET, o.x, o.y, HALF_BULLET)) {
          spawnExplosion((b.x + o.x) / 2, (b.y + o.y) / 2, 'tiny', ['#ffffff', '#ffd166']);
          state.bullets.splice(i, 1);
          state.bullets.splice(j, 1);
          i--;
          cancelled = true;
          break;
        }
      }
      if (cancelled) continue;

      // Player bullet hits enemy
      if (b.fromPlayer) {
        var hitEnemy = false;
        for (var ei = state.enemies.length - 1; ei >= 0; ei--) {
          var e = state.enemies[ei];
          if (rectsOverlap(b.x, b.y, HALF_BULLET, e.x, e.y, HALF_TANK)) {
            hitEnemy = true;
            state.bullets.splice(i, 1);
            if (e.isBonus && !e.bonusDropped) {
              e.bonusDropped = true;
              spawnPowerup();
            }
            e.hp -= 1;
            if (e.hp <= 0) {
              var spec = ENEMY_SPECS[e.type];
              state.kills[e.type] = (state.kills[e.type] || 0) + 1;
              spawnExplosion(e.x, e.y, 'big', [spec.hull, '#fff3b0', '#ff8fab']);
              AudioFX.explodeEnemy();
              addScore(spec.score, e.x, e.y, true);
              state.enemies.splice(ei, 1);
              updateHud();
            } else {
              spawnExplosion(b.x, b.y, 'tiny', ['#fff9f5', '#ffd166']);
              AudioFX.hitSteel();
            }
            break;
          }
        }
        if (hitEnemy) continue;
      } else if (state.player) {
        // Enemy bullet hits player
        var p = state.player;
        if (rectsOverlap(b.x, b.y, HALF_BULLET, p.x, p.y, HALF_TANK - 1)) {
          state.bullets.splice(i, 1);
          if (p.shieldTimer > 0) {
            spawnExplosion(b.x, b.y, 'tiny', ['#8ecae6', '#ffffff']);
            AudioFX.hitSteel();
          } else {
            spawnExplosion(p.x, p.y, 'big', ['#ff8fab', '#fff3b0', '#ff5d8f']);
            AudioFX.explodePlayer();
            state.hitFlash = 0.25;
            state.player = null;
            state.lives -= 1;
            state.playerTier = Math.max(0, state.playerTier - 1);
            updateHud();
            if (state.lives <= 0) {
              triggerGameOver('生命耗尽');
            } else {
              state.playerRespawnTimer = 1.05;
            }
          }
          continue;
        }
      }
    }
  }

  function spawnConfettiBurst() {
    var container = dom['victory-confetti'];
    if (!container) return;
    container.innerHTML = '';
    var colors = ['#ff6b9d', '#ffd166', '#b8f2e6', '#dcd3ff', '#ff9f68', '#8ecae6', '#fff3b0'];
    for (var i = 0; i < 42; i++) {
      var piece = document.createElement('span');
      piece.className = 'confetti-piece';
      piece.style.left = (Math.random() * 100) + '%';
      piece.style.background = colors[i % colors.length];
      piece.style.animationDelay = (Math.random() * 0.8) + 's';
      piece.style.animationDuration = (1.8 + Math.random() * 1.4) + 's';
      piece.style.transform = 'rotate(' + Math.floor(Math.random() * 360) + 'deg)';
      container.appendChild(piece);
    }
  }

  function openVictoryScreen() {
    state.status = 'victory';
    clearActiveInputs();
    AudioFX.victoryFanfare();
    triggerVibration('win');

    var bonus = state.stage * 200;
    addScore(bonus, null, null, false);

    // Progress unlock
    if (state.stage >= maxUnlocked && state.stage < LEVELS.length) {
      maxUnlocked = state.stage + 1;
      writeStr(STORAGE_UNLOCK, maxUnlocked);
    } else if (state.stage === LEVELS.length) {
      maxUnlocked = LEVELS.length;
      writeStr(STORAGE_UNLOCK, maxUnlocked);
    }

    var isFinal = state.stage === LEVELS.length;
    if (dom['victory-subtitle']) {
      dom['victory-subtitle'].textContent = isFinal
        ? '太棒了！全部 20 关通关！'
        : '第 ' + state.stage + ' 关 · ' + global.getStageMeta(state.stage).name + ' 通关！';
    }

    if (dom['victory-tally']) {
      var rows = [
        { key: 'basic', spec: ENEMY_SPECS.basic },
        { key: 'fast', spec: ENEMY_SPECS.fast },
        { key: 'power', spec: ENEMY_SPECS.power },
        { key: 'armor', spec: ENEMY_SPECS.armor }
      ];
      var html = '';
      var diffMul = DIFFICULTIES[state.difficulty].scoreMul;
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var cnt = state.kills[r.key] || 0;
        var pts = Math.round(cnt * r.spec.score * diffMul);
        html +=
          '<div class="tally-row">' +
          '<span class="tally-badge" style="background:' + r.spec.hull + '">' + r.spec.badge + '</span>' +
          '<span class="tally-name">' + r.spec.label + '</span>' +
          '<span class="tally-count">×' + cnt + '</span>' +
          '<span class="tally-pts">' + pts + '</span>' +
          '</div>';
      }
      dom['victory-tally'].innerHTML = html;
    }

    if (dom['victory-bonus']) {
      dom['victory-bonus'].textContent = '+' + Math.round(bonus * DIFFICULTIES[state.difficulty].scoreMul);
    }
    if (dom['victory-total-score']) {
      dom['victory-total-score'].textContent = String(state.score);
    }
    if (dom['btn-next-stage']) {
      dom['btn-next-stage'].textContent = isFinal ? '挑战无尽模式 →' : '下一关 →';
      dom['btn-next-stage'].disabled = true;
    }
    state.nextButtonReadyAt = Date.now() + 400;
    setTimeout(function () {
      if (dom['btn-next-stage'] && state.status === 'victory') {
        dom['btn-next-stage'].disabled = false;
      }
    }, 420);

    spawnConfettiBurst();
    showOverlay('screen-victory');
    updateHud();
  }

  function update(dt) {
    state.time += dt;

    if (state.toastTimer > 0) {
      state.toastTimer -= dt;
      if (state.toastTimer <= 0 && dom['toast-banner']) {
        dom['toast-banner'].classList.remove('show');
      }
    }

    if (state.hitFlash > 0) state.hitFlash = Math.max(0, state.hitFlash - dt);

    if (state.status === 'intro') {
      state.introTimer -= dt;
      if (state.introTimer <= 0) {
        state.status = 'playing';
        showOverlay(null);
      }
      return;
    }

    if (state.status !== 'playing' && state.status !== 'clearing') return;

    // Power-up timers
    if (state.freezeTimer > 0) state.freezeTimer = Math.max(0, state.freezeTimer - dt);
    if (state.shovelTimer > 0) {
      state.shovelTimer -= dt;
      if (state.shovelTimer <= 0) {
        setBaseRingTile(TILE.BRICK);
      } else if (state.shovelTimer <= 3.0) {
        var blinkSteel = Math.floor(state.shovelTimer * 6) % 2 === 0;
        setBaseRingTile(blinkSteel ? TILE.STEEL : TILE.BRICK);
      }
    }

    for (var pi = state.powerups.length - 1; pi >= 0; pi--) {
      state.powerups[pi].life -= dt;
      state.powerups[pi].bob += dt * 4.5;
      if (state.powerups[pi].life <= 0) state.powerups.splice(pi, 1);
    }

    // Active spawn twinkles
    for (var si = state.activeSpawns.length - 1; si >= 0; si--) {
      state.activeSpawns[si].timer -= dt;
      if (state.activeSpawns[si].timer <= 0) {
        materializeEnemy(state.activeSpawns[si]);
        state.activeSpawns.splice(si, 1);
      }
    }

    // Queue next enemy spawn
    if (state.status === 'playing') {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        tryQueueEnemySpawn();
      }
    }

    updatePlayer(dt);
    updateEnemies(dt);
    updateBullets(dt);

    // Explosions
    for (var exi = state.explosions.length - 1; exi >= 0; exi--) {
      state.explosions[exi].life += dt;
      if (state.explosions[exi].life >= state.explosions[exi].duration) {
        state.explosions.splice(exi, 1);
      }
    }

    // Floating popups
    for (var ppi = state.popups.length - 1; ppi >= 0; ppi--) {
      var pp = state.popups[ppi];
      pp.life -= dt;
      pp.y -= 24 * dt;
      if (pp.life <= 0) state.popups.splice(ppi, 1);
    }

    // Victory detection
    if (state.status === 'playing' &&
        state.baseAlive &&
        state.waveQueue.length === 0 &&
        state.activeSpawns.length === 0 &&
        state.enemies.length === 0) {
      state.status = 'clearing';
      state.clearDelay = 0.55;
    } else if (state.status === 'clearing') {
      state.clearDelay -= dt;
      if (state.clearDelay <= 0) {
        openVictoryScreen();
      }
    }
  }

  /* ======================== RENDERER ======================== */
  function drawBrick(gx, gy) {
    var x = gx * CELL;
    var y = gy * CELL;
    // Macaron biscuit brick base
    ctx.fillStyle = '#d98a6c';
    ctx.fillRect(x, y, CELL, CELL);
    // Cream mortar lines
    ctx.fillStyle = '#fbe3d2';
    ctx.fillRect(x, y + 7, CELL, 2);
    ctx.fillRect(x + 7, y, 2, 8);
    ctx.fillRect(x + 15, y + 8, 1, 8);
    ctx.fillRect(x, y + 15, CELL, 1);
    // Highlight crust
    ctx.fillStyle = '#f2b195';
    ctx.fillRect(x + 1, y + 1, 5, 2);
    ctx.fillRect(x + 10, y + 1, 5, 2);
    ctx.fillRect(x + 2, y + 10, 10, 2);
  }

  function drawSteel(gx, gy) {
    var x = gx * CELL;
    var y = gy * CELL;
    ctx.fillStyle = '#c9d6e8';
    ctx.fillRect(x, y, CELL, CELL);
    ctx.fillStyle = '#eef4ff';
    ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
    ctx.fillStyle = '#9db0c9';
    ctx.fillRect(x + 3, y + 3, CELL - 6, CELL - 6);
    ctx.fillStyle = '#dfe8f5';
    ctx.fillRect(x + 4, y + 4, CELL - 8, CELL - 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 5, y + 5, 3, 2);
  }

  function drawWater(gx, gy) {
    var x = gx * CELL;
    var y = gy * CELL;
    var wave = Math.floor(state.time * 2.5 + gx * 0.4 + gy * 0.2) % 2;
    ctx.fillStyle = '#6ec6e8';
    ctx.fillRect(x, y, CELL, CELL);
    ctx.fillStyle = '#9ce0f7';
    ctx.fillRect(x + (wave ? 2 : 5), y + 3, 7, 2);
    ctx.fillRect(x + (wave ? 7 : 2), y + 10, 6, 2);
  }

  function drawIce(gx, gy) {
    var x = gx * CELL;
    var y = gy * CELL;
    ctx.fillStyle = '#fce4ec';
    ctx.fillRect(x, y, CELL, CELL);
    ctx.fillStyle = '#f8bbd0';
    ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 3, y + 3, 5, 2);
    ctx.fillRect(x + 10, y + 11, 3, 2);
  }

  function drawBush(gx, gy) {
    var x = gx * CELL;
    var y = gy * CELL;
    ctx.fillStyle = 'rgba(116, 198, 157, 0.90)';
    ctx.fillRect(x, y, CELL, CELL);
    ctx.fillStyle = 'rgba(184, 242, 230, 0.85)';
    ctx.fillRect(x + 2, y + 2, 5, 5);
    ctx.fillRect(x + 9, y + 8, 5, 5);
    ctx.fillStyle = 'rgba(64, 145, 108, 0.85)';
    ctx.fillRect(x + 10, y + 2, 4, 4);
    ctx.fillRect(x + 2, y + 10, 4, 4);
  }

  function drawBaseHQ() {
    var x = 12 * CELL;
    var y = 24 * CELL;
    ctx.save();
    if (state.baseAlive) {
      // Soft halo
      ctx.fillStyle = 'rgba(255, 214, 231, 0.16)';
      ctx.fillRect(x - 2, y - 2, 36, 36);
      // Macaron castle emblem
      ctx.fillStyle = '#5e4352';
      ctx.beginPath();
      ctx.arc(x + 16, y + 16, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff8fab';
      ctx.beginPath();
      ctx.arc(x + 16, y + 12, 11, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#fff9f5';
      ctx.fillRect(x + 5, y + 13, 22, 6);
      ctx.fillStyle = '#b8f2e6';
      ctx.beginPath();
      ctx.arc(x + 16, y + 19, 11, 0, Math.PI);
      ctx.fill();
      // Heart / Crown on top
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(x + 10, y + 12);
      ctx.lineTo(x + 12, y + 5);
      ctx.lineTo(x + 16, y + 9);
      ctx.lineTo(x + 20, y + 5);
      ctx.lineTo(x + 22, y + 12);
      ctx.closePath();
      ctx.fill();
    } else {
      // Ruined macaron crumbs
      ctx.fillStyle = '#3b2d36';
      ctx.fillRect(x, y, 32, 32);
      ctx.fillStyle = '#d98a6c';
      ctx.fillRect(x + 4, y + 18, 7, 6);
      ctx.fillRect(x + 19, y + 14, 8, 8);
      ctx.fillStyle = '#ff8fab';
      ctx.fillRect(x + 11, y + 22, 6, 5);
      ctx.fillStyle = '#9aa0a6';
      ctx.fillRect(x + 7, y + 8, 5, 5);
      ctx.fillRect(x + 18, y + 6, 6, 4);
    }
    ctx.restore();
  }

  function drawTank(x, y, dirKey, hullColor, trimColor, turretColor, treadPhase, recoil, shieldTimer, tier, isBonus, hp, maxHp, isPlayer) {
    var angle = DIRS[dirKey].angle;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));

    if (isBonus && Math.floor(state.time * 10) % 2 === 0) {
      hullColor = '#ff5d8f';
      trimColor = '#fff3b0';
    }

    ctx.save();
    ctx.rotate(angle);

    // Treads
    var treadOff = Math.floor(treadPhase) % 2 === 0 ? 0 : 2;
    ctx.fillStyle = '#4a3540';
    ctx.fillRect(-15, -14, 6, 28);
    ctx.fillRect(9, -14, 6, 28);
    ctx.fillStyle = '#7c5d6e';
    for (var ty = -13 + treadOff; ty < 13; ty += 5) {
      ctx.fillRect(-14, ty, 4, 2);
      ctx.fillRect(10, ty, 4, 2);
    }

    // Hull
    ctx.fillStyle = trimColor;
    ctx.fillRect(-10, -12, 20, 24);
    ctx.fillStyle = hullColor;
    ctx.fillRect(-9, -11, 18, 22);

    // Cute cream stripe on hull
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(-9, 3, 18, 3);

    // Cannon barrel with recoil
    var rec = recoil > 0 ? 3 : 0;
    ctx.fillStyle = '#4a3540';
    ctx.fillRect(-3, -17 + rec, 6, 13);
    ctx.fillStyle = turretColor;
    ctx.fillRect(-2, -16 + rec, 4, 11);

    // Turret dome
    ctx.fillStyle = '#4a3540';
    ctx.beginPath();
    ctx.arc(0, 1, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = turretColor;
    ctx.beginPath();
    ctx.arc(0, 1, 6, 0, Math.PI * 2);
    ctx.fill();
    // Gloss dot
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-3, -2, 2, 2);

    // Player tier crown dots
    if (tier && tier > 0) {
      ctx.fillStyle = tier >= 3 ? '#ff5d8f' : '#fff3b0';
      for (var t = 0; t < tier; t++) {
        ctx.fillRect(-6 + t * 5, 7, 3, 3);
      }
    }

    ctx.restore();

    // Cute Macaron baby dragon driving the player tank (stays upright while tank rotates)
    if (isPlayer) {
      var lookX = DIRS[dirKey].dx * 1.1;
      var lookY = DIRS[dirKey].dy * 0.9;
      var wingFlap = Math.sin(state.time * 10) * 1.2;

      // Mint wings peeking out from turret sides
      ctx.fillStyle = '#b8f2e6';
      ctx.strokeStyle = '#4a3540';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-6, 1);
      ctx.quadraticCurveTo(-13, -3 + wingFlap, -12, 3 + wingFlap);
      ctx.quadraticCurveTo(-9, 5 + wingFlap * 0.5, -6, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(6, 1);
      ctx.quadraticCurveTo(13, -3 + wingFlap, 12, 3 + wingFlap);
      ctx.quadraticCurveTo(9, 5 + wingFlap * 0.5, 6, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cream-white hatch rim
      ctx.fillStyle = '#fff9f5';
      ctx.strokeStyle = '#4a3540';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 1, 7.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Lemon-gold horns
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(-4, -4);
      ctx.lineTo(-6.8, -9.5);
      ctx.lineTo(-1.5, -5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(4, -4);
      ctx.lineTo(6.8, -9.5);
      ctx.lineTo(1.5, -5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Chubby strawberry-pink dragon head
      ctx.fillStyle = '#ff8fab';
      ctx.beginPath();
      ctx.arc(0, -0.5, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tiny golden crown at max tier (tier >= 3)
      if (tier >= 3) {
        ctx.fillStyle = '#ffe169';
        ctx.beginPath();
        ctx.moveTo(-3.6, -5.6);
        ctx.lineTo(-2.6, -9.4);
        ctx.lineTo(0, -6.8);
        ctx.lineTo(2.6, -9.4);
        ctx.lineTo(3.6, -5.6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Rosy cheeks
      ctx.fillStyle = 'rgba(255, 93, 143, 0.72)';
      ctx.beginPath();
      ctx.ellipse(-3.6 + lookX * 0.5, 1.3 + lookY * 0.4, 1.4, 0.9, 0, 0, Math.PI * 2);
      ctx.ellipse(3.6 + lookX * 0.5, 1.3 + lookY * 0.4, 1.4, 0.9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sparkly eyes following driving direction
      ctx.fillStyle = '#3a2a33';
      ctx.beginPath();
      ctx.arc(-2.2 + lookX, -0.8 + lookY, 1.25, 0, Math.PI * 2);
      ctx.arc(2.2 + lookX, -0.8 + lookY, 1.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-2.55 + lookX, -1.2 + lookY, 0.48, 0, Math.PI * 2);
      ctx.arc(1.85 + lookX, -1.2 + lookY, 0.48, 0, Math.PI * 2);
      ctx.fill();

      // Tiny happy smile
      ctx.strokeStyle = '#3a2a33';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.arc(lookX * 0.65, 1.15 + lookY * 0.5, 1.5, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }

    // Armor HP bar (only if multi-HP enemy damaged)
    if (maxHp && maxHp > 1) {
      var barW = 24;
      ctx.fillStyle = 'rgba(22,24,36,0.75)';
      ctx.fillRect(-12, -19, barW, 4);
      ctx.fillStyle = hp === 3 ? '#b8e986' : (hp === 2 ? '#ffd166' : '#ff5d8f');
      ctx.fillRect(-11, -18, Math.round((barW - 2) * (hp / maxHp)), 2);
    }

    // Shield halo
    if (shieldTimer && shieldTimer > 0) {
      var pulse = 18 + Math.sin(state.time * 16) * 1.5;
      ctx.strokeStyle = Math.floor(state.time * 12) % 2 === 0 ? '#b8f2e6' : '#fff3b0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawSpawnTwinkle(sp) {
    var phase = Math.sin(state.time * 22);
    var r = 6 + Math.abs(phase) * 11;
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(-r, -2, r * 2, 4);
    ctx.fillRect(-2, -r, 4, r * 2);
    ctx.fillStyle = '#ff8fab';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPowerup(pu) {
    if (pu.life < 3.0 && Math.floor(state.time * 10) % 2 === 0) return;
    var spec = POWERUP_SPECS[pu.type];
    var y = pu.y + Math.sin(pu.bob) * 2;
    ctx.save();
    ctx.translate(Math.round(pu.x), Math.round(y));
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-13, -13, 26, 26, 7);
    ctx.fill();
    ctx.fillStyle = spec.color;
    ctx.beginPath();
    ctx.roundRect(-11, -11, 22, 22, 5);
    ctx.fill();
    ctx.font = 'bold 14px system-ui, Apple Color Emoji, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#3a2a33';
    ctx.fillText(spec.icon, 0, 1);
    ctx.restore();
  }

  function render() {
    // Layer 1: Dark arcade background + subtle grid dots
    ctx.fillStyle = '#161824';
    ctx.fillRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);
    ctx.fillStyle = 'rgba(255, 214, 231, 0.05)';
    for (var dy = 16; dy < LOGICAL_SIZE; dy += 32) {
      for (var dx = 16; dx < LOGICAL_SIZE; dx += 32) {
        ctx.fillRect(dx - 1, dy - 1, 2, 2);
      }
    }

    // Terrain below tanks
    for (var gy = 0; gy < GRID_SIZE; gy++) {
      for (var gx = 0; gx < GRID_SIZE; gx++) {
        var t = state.grid[gy][gx];
        if (t === TILE.BRICK) drawBrick(gx, gy);
        else if (t === TILE.STEEL) drawSteel(gx, gy);
        else if (t === TILE.WATER) drawWater(gx, gy);
        else if (t === TILE.ICE) drawIce(gx, gy);
      }
    }

    drawBaseHQ();

    // Layer 2: Spawns, Tanks, Bullets, Power-ups
    for (var si = 0; si < state.activeSpawns.length; si++) {
      drawSpawnTwinkle(state.activeSpawns[si]);
    }

    if (state.player) {
      var p = state.player;
      drawTank(
        p.x, p.y, p.dir,
        '#ff8fab', '#e0537a', '#ffd166',
        p.treadFrame, p.recoil, p.shieldTimer, state.playerTier, false, 1, 1, true
      );
    }

    for (var ei = 0; ei < state.enemies.length; ei++) {
      var e = state.enemies[ei];
      var spec = ENEMY_SPECS[e.type];
      var hull = spec.hull;
      if (e.type === 'armor') {
        hull = e.hp === 3 ? '#b8e986' : (e.hp === 2 ? '#ffd166' : '#ff9eb5');
      }
      drawTank(
        e.x, e.y, e.dir,
        hull, spec.trim, spec.turret,
        e.treadFrame, e.recoil, 0, 0, e.isBonus, e.hp, e.maxHp, false
      );
    }

    // Freeze tint overlay on enemies indicator
    if (state.freezeTimer > 0) {
      ctx.fillStyle = 'rgba(184, 242, 230, 0.10)';
      ctx.fillRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);
    }

    for (var bi = 0; bi < state.bullets.length; bi++) {
      var b = state.bullets[bi];
      ctx.fillStyle = b.fromPlayer ? (b.power >= 2 ? '#ff5d8f' : '#fff3b0') : '#ff9f68';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.power >= 2 ? 4.5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x - 1, b.y - 1, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layer 3: Matcha bushes on top for stealth
    for (var by = 0; by < GRID_SIZE; by++) {
      for (var bx = 0; bx < GRID_SIZE; bx++) {
        if (state.grid[by][bx] === TILE.BUSH) {
          drawBush(bx, by);
        }
      }
    }

    // Power-ups visible above bushes
    for (var pi = 0; pi < state.powerups.length; pi++) {
      drawPowerup(state.powerups[pi]);
    }

    // Layer 4: Explosions & score popups
    for (var exi = 0; exi < state.explosions.length; exi++) {
      var ex = state.explosions[exi];
      var prog = ex.life / ex.duration;
      var rad = ex.radius * (0.35 + prog * 0.9);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - prog);
      ctx.fillStyle = ex.colors[2] || '#ff5d8f';
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ex.colors[1] || '#ff8fab';
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, rad * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ex.colors[0] || '#fff3b0';
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, rad * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (var ppi = 0; ppi < state.popups.length; ppi++) {
      var pp = state.popups[ppi];
      ctx.save();
      ctx.globalAlpha = Math.max(0, pp.life / pp.maxLife);
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#3a2a33';
      ctx.fillText(pp.text, pp.x + 1, pp.y + 1);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    }

    if (state.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, ' + (state.hitFlash * 1.6) + ')';
      ctx.fillRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);
    }
  }

  function loop(now) {
    if (!lastFrameTime) lastFrameTime = now;
    var dt = Math.min((now - lastFrameTime) / 1000, 0.05);
    lastFrameTime = now;
    update(dt);
    render();
    rafId = global.requestAnimationFrame(loop);
  }

  /* ======================== CONTROLS ======================== */
  function updateDpadHighlight(dir) {
    var map = {
      up: dom['dpad-up'],
      down: dom['dpad-down'],
      left: dom['dpad-left'],
      right: dom['dpad-right']
    };
    for (var k = 0; k < DIR_KEYS.length; k++) {
      var key = DIR_KEYS[k];
      if (!map[key]) continue;
      if (key === dir) map[key].classList.add('active');
      else map[key].classList.remove('active');
    }
  }

  function setJoystickVisual(kx, ky, dir, dragging) {
    var knob = dom['joystick-knob'];
    var glow = dom['joystick-glow'];
    if (knob) {
      if (dragging) knob.classList.add('dragging');
      else knob.classList.remove('dragging');
      knob.style.transform = 'translate3d(' + kx.toFixed(1) + 'px, ' + ky.toFixed(1) + 'px, 0)';
    }
    if (glow) {
      if (dir) {
        var deg = dir === 'up' ? 0 : (dir === 'right' ? 90 : (dir === 'down' ? 180 : 270));
        glow.style.opacity = '1';
        glow.style.transform = 'rotate(' + deg + 'deg)';
      } else {
        glow.style.opacity = '0';
      }
    }
    updateDpadHighlight(dir);
  }

  function resetJoystick() {
    touchDir = null;
    setJoystickVisual(0, 0, null, false);
  }

  function updateJoystickFromPoint(clientX, clientY) {
    var pad = dom['dpad'];
    if (!pad) return null;
    var rect = pad.getBoundingClientRect();
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height / 2;
    var dx = clientX - cx;
    var dy = clientY - cy;
    var dist = Math.hypot(dx, dy);
    var maxR = rect.width * 0.30;

    var scale = dist > maxR && dist > 0 ? maxR / dist : 1;
    var kx = dx * scale;
    var ky = dy * scale;

    var deadzone = controlMode === 'dpad' ? 8 : 10;
    var nextDir = null;
    if (dist >= deadzone) {
      var ax = Math.abs(dx);
      var ay = Math.abs(dy);
      if (controlMode === 'dpad') {
        nextDir = ax >= ay ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      } else if (touchDir === 'left' || touchDir === 'right') {
        // Slight hysteresis prevents flickering when circling smoothly across 45° corners
        nextDir = ay > ax * 1.15 ? (dy > 0 ? 'down' : 'up') : (dx > 0 ? 'right' : 'left');
      } else if (touchDir === 'up' || touchDir === 'down') {
        nextDir = ax > ay * 1.15 ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      } else {
        nextDir = ax >= ay ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      }
    }

    touchDir = nextDir;
    if (controlMode === 'joystick') {
      var knob = dom['joystick-knob'];
      var glow = dom['joystick-glow'];
      if (knob) {
        knob.classList.add('dragging');
        knob.style.transform = 'translate3d(' + kx.toFixed(1) + 'px, ' + ky.toFixed(1) + 'px, 0)';
      }
      if (glow) {
        if (dist >= deadzone) {
          var angleDeg = (Math.atan2(dy, dx) * 180 / Math.PI) + 90;
          glow.style.opacity = '1';
          glow.style.transform = 'rotate(' + angleDeg.toFixed(1) + 'deg)';
        } else {
          glow.style.opacity = '0';
        }
      }
    }
    updateDpadHighlight(touchDir);
    return touchDir;
  }

  function nudgeJoystickForKey(dir) {
    if (controlMode !== 'joystick') {
      updateDpadHighlight(dir);
      return;
    }
    if (!dir) {
      setJoystickVisual(0, 0, null, false);
      return;
    }
    var r = 24;
    var kx = dir === 'right' ? r : (dir === 'left' ? -r : 0);
    var ky = dir === 'down' ? r : (dir === 'up' ? -r : 0);
    setJoystickVisual(kx, ky, dir, false);
  }

  function bindControls() {
    var dpad = dom['dpad'];
    var fireBtn = dom['btn-fire'];

    // Unlock audio on any first interaction
    var unlockOnce = function () { AudioFX.unlock(); };
    document.addEventListener('touchstart', unlockOnce, { passive: true });
    document.addEventListener('pointerdown', unlockOnce, { passive: true });
    document.addEventListener('keydown', unlockOnce, { passive: true });

    // Multi-touch Circular Sliding Joystick (Touch Events for iOS Safari precision)
    if (dpad) {
      dpad.addEventListener('touchstart', function (e) {
        e.preventDefault();
        AudioFX.unlock();
        if (dpadTouchId !== null) return;
        var t = e.changedTouches[0];
        dpadTouchId = t.identifier;
        updateJoystickFromPoint(t.clientX, t.clientY);
      }, { passive: false });

      dpad.addEventListener('touchmove', function (e) {
        e.preventDefault();
        if (dpadTouchId === null) return;
        for (var i = 0; i < e.changedTouches.length; i++) {
          var t = e.changedTouches[i];
          if (t.identifier === dpadTouchId) {
            updateJoystickFromPoint(t.clientX, t.clientY);
            break;
          }
        }
      }, { passive: false });

      var endDpadTouch = function (e) {
        for (var i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === dpadTouchId) {
            dpadTouchId = null;
            resetJoystick();
            break;
          }
        }
      };
      dpad.addEventListener('touchend', endDpadTouch, { passive: false });
      dpad.addEventListener('touchcancel', endDpadTouch, { passive: false });

      // Pointer fallback for desktop mouse testing
      dpad.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'touch') return;
        e.preventDefault();
        dpadPointerId = e.pointerId;
        if (dpad.setPointerCapture) dpad.setPointerCapture(e.pointerId);
        updateJoystickFromPoint(e.clientX, e.clientY);
      });
      dpad.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch' || dpadPointerId !== e.pointerId) return;
        updateJoystickFromPoint(e.clientX, e.clientY);
      });
      var endDpadPointer = function (e) {
        if (e.pointerType === 'touch' || dpadPointerId !== e.pointerId) return;
        dpadPointerId = null;
        resetJoystick();
      };
      dpad.addEventListener('pointerup', endDpadPointer);
      dpad.addEventListener('pointercancel', endDpadPointer);
    }

    // Multi-touch Fire button (supports hold-to-auto-fire)
    if (fireBtn) {
      fireBtn.addEventListener('touchstart', function (e) {
        e.preventDefault();
        AudioFX.unlock();
        if (fireTouchId !== null) return;
        fireTouchId = e.changedTouches[0].identifier;
        fireHeld = true;
        fireQueued = true;
        fireBtn.classList.add('pressed');
      }, { passive: false });

      var endFireTouch = function (e) {
        e.preventDefault();
        for (var i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === fireTouchId) {
            fireTouchId = null;
            fireHeld = false;
            fireBtn.classList.remove('pressed');
            break;
          }
        }
      };
      fireBtn.addEventListener('touchend', endFireTouch, { passive: false });
      fireBtn.addEventListener('touchcancel', endFireTouch, { passive: false });

      fireBtn.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'touch') return;
        e.preventDefault();
        firePointerId = e.pointerId;
        fireHeld = true;
        fireQueued = true;
        fireBtn.classList.add('pressed');
      });
      var endFirePointer = function (e) {
        if (e.pointerType === 'touch' || firePointerId !== e.pointerId) return;
        firePointerId = null;
        fireHeld = false;
        fireBtn.classList.remove('pressed');
      };
      fireBtn.addEventListener('pointerup', endFirePointer);
      fireBtn.addEventListener('pointercancel', endFirePointer);
      fireBtn.addEventListener('pointerleave', endFirePointer);
    }

    // Keyboard controls for desktop
    var keyMap = {
      ArrowUp: 'up', KeyW: 'up',
      ArrowDown: 'down', KeyS: 'down',
      ArrowLeft: 'left', KeyA: 'left',
      ArrowRight: 'right', KeyD: 'right'
    };

    document.addEventListener('keydown', function (e) {
      if (keyMap[e.code]) {
        e.preventDefault();
        var dir = keyMap[e.code];
        if (!keysHeld[dir]) {
          keysHeld[dir] = true;
          dirStack.push(dir);
          nudgeJoystickForKey(dir);
        }
      } else if (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'KeyZ') {
        if (state.status === 'playing') {
          e.preventDefault();
          fireHeld = true;
          fireQueued = true;
          if (fireBtn) fireBtn.classList.add('pressed');
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (dom['modal-stages'].classList.contains('active')) {
          dom['modal-stages'].classList.remove('active');
        } else if (dom['modal-ios'].classList.contains('active')) {
          dom['modal-ios'].classList.remove('active');
        } else {
          togglePause();
        }
      } else if (e.code === 'Enter') {
        if (state.status === 'title') {
          startNewRun(1);
        } else if (state.status === 'victory' && Date.now() >= state.nextButtonReadyAt) {
          startStage(state.stage + 1);
        }
      }
    });

    document.addEventListener('keyup', function (e) {
      if (keyMap[e.code]) {
        var dir = keyMap[e.code];
        delete keysHeld[dir];
        dirStack = dirStack.filter(function (d) { return d !== dir; });
        nudgeJoystickForKey(getActiveMoveDir());
      } else if (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'KeyZ') {
        fireHeld = false;
        if (fireBtn) fireBtn.classList.remove('pressed');
      }
    });

    // Prevent pinch zoom gesture inside iOS Safari
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  }

  function bindUI() {
    // Difficulty buttons
    var diffBtns = dom['diff-selector'].querySelectorAll('[data-diff]');
    for (var i = 0; i < diffBtns.length; i++) {
      diffBtns[i].addEventListener('click', function () {
        AudioFX.unlock();
        AudioFX.click();
        setDifficulty(this.getAttribute('data-diff'));
      });
    }

    dom['btn-start'].addEventListener('click', function () {
      AudioFX.unlock();
      AudioFX.click();
      startNewRun(1);
    });

    dom['btn-open-stages'].addEventListener('click', function () {
      AudioFX.unlock();
      AudioFX.click();
      renderStageModal();
      dom['modal-stages'].classList.add('active');
    });

    dom['btn-close-stages'].addEventListener('click', function () {
      AudioFX.click();
      dom['modal-stages'].classList.remove('active');
    });

    dom['toggle-unlock-all'].addEventListener('change', function () {
      unlockAll = !!this.checked;
      writeStr(STORAGE_FREE, unlockAll ? '1' : '0');
      renderStageModal();
    });

    dom['btn-lives-dec'].addEventListener('click', function () {
      AudioFX.unlock();
      AudioFX.click();
      setInitialLives(initialLives - 1);
    });

    dom['btn-lives-inc'].addEventListener('click', function () {
      AudioFX.unlock();
      AudioFX.click();
      setInitialLives(initialLives + 1);
    });

    if (dom['lives-presets']) {
      var presetBtns = dom['lives-presets'].querySelectorAll('[data-lives]');
      for (var pi = 0; pi < presetBtns.length; pi++) {
        presetBtns[pi].addEventListener('click', function () {
          AudioFX.unlock();
          AudioFX.click();
          setInitialLives(parseInt(this.getAttribute('data-lives'), 10));
        });
      }
    }

    dom['btn-open-ios'].addEventListener('click', function () {
      AudioFX.unlock();
      AudioFX.click();
      var ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
      setInstallTab(/Android/i.test(ua) ? 'android' : 'ios');
      dom['modal-ios'].classList.add('active');
    });

    dom['tab-install-ios'].addEventListener('click', function () {
      AudioFX.click();
      setInstallTab('ios');
    });

    dom['tab-install-android'].addEventListener('click', function () {
      AudioFX.click();
      setInstallTab('android');
    });

    if (dom['btn-android-install']) {
      dom['btn-android-install'].addEventListener('click', function () {
        AudioFX.click();
        if (!deferredInstallPrompt) return;
        var promptEvt = deferredInstallPrompt;
        deferredInstallPrompt = null;
        dom['btn-android-install'].style.display = 'none';
        try {
          promptEvt.prompt();
        } catch (e) {
          // ignore
        }
      });
    }

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (dom['btn-android-install']) {
        dom['btn-android-install'].style.display = 'block';
      }
    });

    window.addEventListener('appinstalled', function () {
      deferredInstallPrompt = null;
      if (dom['btn-android-install']) {
        dom['btn-android-install'].style.display = 'none';
      }
    });

    dom['btn-close-ios'].addEventListener('click', function () {
      AudioFX.click();
      dom['modal-ios'].classList.remove('active');
    });

    dom['btn-mute'].addEventListener('click', function () {
      AudioFX.toggleMute();
      updateMuteButton();
    });

    dom['btn-pause'].addEventListener('click', function () {
      AudioFX.click();
      togglePause();
    });

    dom['btn-resume'].addEventListener('click', function () {
      AudioFX.click();
      togglePause();
    });

    dom['btn-restart'].addEventListener('click', function () {
      AudioFX.click();
      startStage(state.stage);
    });

    dom['btn-pause-stages'].addEventListener('click', function () {
      AudioFX.click();
      renderStageModal();
      dom['modal-stages'].classList.add('active');
    });

    dom['btn-pause-home'].addEventListener('click', function () {
      AudioFX.click();
      returnToTitle();
    });

    dom['btn-next-stage'].addEventListener('click', function () {
      if (Date.now() < state.nextButtonReadyAt) return;
      AudioFX.unlock();
      AudioFX.click();
      startStage(state.stage + 1);
    });

    dom['btn-victory-home'].addEventListener('click', function () {
      AudioFX.click();
      returnToTitle();
    });

    dom['btn-retry'].addEventListener('click', function () {
      AudioFX.unlock();
      AudioFX.click();
      if (state.lives <= 0) state.lives = initialLives;
      state.newBest = false;
      startStage(state.stage);
    });

    dom['btn-gameover-home'].addEventListener('click', function () {
      AudioFX.click();
      returnToTitle();
    });

    if (dom['btn-control-mode']) {
      dom['btn-control-mode'].addEventListener('click', function () {
        AudioFX.unlock();
        AudioFX.click();
        setControlMode(controlMode === 'joystick' ? 'dpad' : 'joystick', false);
      });
    }
    if (dom['pause-mode-joystick']) {
      dom['pause-mode-joystick'].addEventListener('click', function () {
        AudioFX.click();
        setControlMode('joystick', false);
      });
    }
    if (dom['pause-mode-dpad']) {
      dom['pause-mode-dpad'].addEventListener('click', function () {
        AudioFX.click();
        setControlMode('dpad', false);
      });
    }
  }

  function registerSW() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    }
  }

  function init() {
    cacheDom();
    // Hide the iPhone "Add to Home Screen" guide button when already running as a standalone App
    var isStandalone = (window.navigator && window.navigator.standalone === true) ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    if (isStandalone) {
      document.documentElement.classList.add('is-standalone');
      var shell = document.querySelector('.console-shell');
      if (shell && window.screen && window.screen.height >= 812 && Math.abs(window.screen.height - window.innerHeight) <= 4) {
        var padTop = parseFloat(window.getComputedStyle(shell).paddingTop) || 0;
        if (padTop < 36) {
          shell.style.paddingTop = '58px';
        }
      }
      if (dom['btn-open-ios']) {
        dom['btn-open-ios'].style.display = 'none';
        if (dom['btn-open-stages']) {
          dom['btn-open-stages'].style.gridColumn = '1 / -1';
        }
      }
    }
    updateMuteButton();
    updateDifficultyUI();
    updateLivesUI();
    updateControlModeUI();
    updateHud();
    bindControls();
    bindUI();
    state.grid = global.buildStageGrid(1);
    showOverlay('screen-title');
    render();
    rafId = global.requestAnimationFrame(loop);
    registerSW();
  }

  // Public API
  global.MacaronGame = {
    startStage: function (stageNum) {
      AudioFX.unlock();
      startStage(stageNum);
    },
    startNewRun: function (stageNum) {
      AudioFX.unlock();
      startNewRun(stageNum);
    },
    setDifficulty: setDifficulty,
    setInitialLives: setInitialLives,
    setControlMode: setControlMode,
    getState: function () {
      return {
        status: state.status,
        stage: state.stage,
        difficulty: state.difficulty,
        score: state.score,
        highScore: highScore,
        lives: state.lives,
        initialLives: initialLives,
        controlMode: controlMode,
        playerTier: state.playerTier,
        enemiesRemaining: state.waveQueue.length + state.activeSpawns.length + state.enemies.length,
        baseAlive: state.baseAlive,
        maxUnlocked: maxUnlocked
      };
    },
    debugTriggerStageClear: function () {
      state.waveQueue = [];
      state.activeSpawns = [];
      state.enemies = [];
      state.status = 'playing';
      state.baseAlive = true;
      openVictoryScreen();
    },
    debugTriggerGameOver: function (reason) {
      state.status = 'playing';
      triggerGameOver(reason || '生命耗尽');
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
