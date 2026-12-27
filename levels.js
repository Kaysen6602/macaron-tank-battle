/* 马卡龙坦克大战 — Difficulty Presets, 20 Handcrafted Stages & Grid Builder */
(function (global) {
  'use strict';

  var TILE = {
    EMPTY: 0,
    BRICK: 1,
    STEEL: 2,
    WATER: 3,
    BUSH: 4,
    ICE: 5,
    BASE: 6
  };

  var MACARON_DIFFICULTIES = {
    easy: {
      key: 'easy',
      label: '轻松',
      badge: '🍰',
      desc: '敌人较慢 · 道具多多 · 轻松解压',
      playerLives: 4,
      maxActiveEnemies: 3,
      enemySpeedMul: 0.78,
      enemyFireIntervalMul: 1.45,
      spawnInterval: 3.4,
      smartAimChance: 0.25,
      enemyCountScale: 0.75,
      armorBias: 0,
      scoreMul: 1.0,
      powerupEvery: 3
    },
    normal: {
      key: 'normal',
      label: '普通',
      badge: '🍬',
      desc: '经典节奏 · 均衡挑战 · 原汁原味',
      playerLives: 3,
      maxActiveEnemies: 4,
      enemySpeedMul: 1.0,
      enemyFireIntervalMul: 1.0,
      spawnInterval: 2.6,
      smartAimChance: 0.45,
      enemyCountScale: 1.0,
      armorBias: 0.05,
      scoreMul: 1.5,
      powerupEvery: 4
    },
    hard: {
      key: 'hard',
      label: '困难',
      badge: '🔥',
      desc: '敌人迅猛 · 重甲增多 · 紧张刺激',
      playerLives: 3,
      maxActiveEnemies: 5,
      enemySpeedMul: 1.18,
      enemyFireIntervalMul: 0.78,
      spawnInterval: 2.1,
      smartAimChance: 0.65,
      enemyCountScale: 1.15,
      armorBias: 0.18,
      scoreMul: 2.0,
      powerupEvery: 4
    },
    master: {
      key: 'master',
      label: '地狱',
      badge: '👑',
      desc: '极速围攻 · 火力全开 · 硬核大师',
      playerLives: 2,
      maxActiveEnemies: 6,
      enemySpeedMul: 1.32,
      enemyFireIntervalMul: 0.62,
      spawnInterval: 1.7,
      smartAimChance: 0.80,
      enemyCountScale: 1.3,
      armorBias: 0.30,
      scoreMul: 3.0,
      powerupEvery: 5
    }
  };

  /*
   * 13 x 13 handcrafted macaron-themed battlefields.
   * Each char expands to a 2x2 block in the 26x26 logical arena.
   * '.' empty, 'B' brick, 'S' steel, 'W' water, 'G' matcha bush,
   * 'I' strawberry ice, 'H' half-brick top, 'V' half-brick left.
   */
  var MACARON_LEVELS = [
    {
      id: 1,
      name: '草莓初遇',
      waves: { basic: 9, fast: 3, power: 0, armor: 0 },
      map: [
        '.............',
        '.B.B.B.B.B.B.',
        '.B.B.B.B.B.B.',
        '.B.B.BSB.B.B.',
        '.B.B.....B.B.',
        '.....B.B.....',
        'H.HH.B.B.HH.H',
        '..B..B.B..B..',
        '.B.B.B.B.B.B.',
        '.B.B.BBB.B.B.',
        '.B.B.....B.B.',
        '.....BBB.....',
        '.....B.B.....'
      ]
    },
    {
      id: 2,
      name: '薄荷小桥',
      waves: { basic: 7, fast: 4, power: 2, armor: 1 },
      map: [
        '...S.....S...',
        '.B.B.BBB.B.B.',
        '.B.B..S..B.B.',
        '.B...G.G...B.',
        'GGG.WW.WW.GGG',
        '.....W.W.....',
        '.BB..S.S..BB.',
        '.B.B.B.B.B.B.',
        '.B.B..G..B.B.',
        'S..B.B.B.B..S',
        '...B.....B...',
        '.B...BBB...B.',
        '.....B.B.....'
      ]
    },
    {
      id: 3,
      name: '奶油广场',
      waves: { basic: 6, fast: 5, power: 2, armor: 1 },
      map: [
        '.............',
        '.GGG.BBB.GGG.',
        '.GBG..S..GBG.',
        '.GGG.B.B.GGG.',
        '.....B.B.....',
        'BB.SS...SS.BB',
        'B..S..G..S..B',
        'B..B.BBB.B..B',
        'B....B.B....B',
        '.BB.B...B.BB.',
        '.B..B.B.B..B.',
        '.....BBB.....',
        '.....B.B.....'
      ]
    },
    {
      id: 4,
      name: '香芋双河',
      waves: { basic: 6, fast: 5, power: 3, armor: 1 },
      map: [
        '..B..S.S..B..',
        '.B.B.....B.B.',
        '.W.W.BBB.W.W.',
        '.W.W.B.B.W.W.',
        '.B.B.S.S.B.B.',
        'G..G.....G..G',
        'G.BB.WWW.BB.G',
        '.....B.B.....',
        '.SB..B.B..BS.',
        '.B...G.G...B.',
        '.B.B.....B.B.',
        '.....BBB.....',
        '.....B.B.....'
      ]
    },
    {
      id: 5,
      name: '抹茶迷踪',
      waves: { basic: 5, fast: 5, power: 3, armor: 2 },
      map: [
        '.G.G.G.G.G.G.',
        '.G.B.B.B.B.G.',
        '.G.B.S.S.B.G.',
        'GG.G..G..G.GG',
        '.B.G.BBB.G.B.',
        '.B.G.BGB.G.B.',
        'SS...B.B...SS',
        '.G.B.G.G.B.G.',
        '.G.B.BBB.B.G.',
        '.G...G.G...G.',
        '.B.B.B.B.B.B.',
        '.....BBB.....',
        '.....B.B.....'
      ]
    },
    {
      id: 6,
      name: '冰霜滑道',
      waves: { basic: 5, fast: 6, power: 3, armor: 2 },
      map: [
        '..I..III..I..',
        '.BI.BB.BB.IB.',
        '.II.I...I.II.',
        '.B..IS.SI..B.',
        'III..III..III',
        '.S.B.III.B.S.',
        '.B.I..G..I.B.',
        '.B.I.BBB.I.B.',
        'III..B.B..III',
        '.B.B.III.B.B.',
        '.B...I.I...B.',
        '.....BBB.....',
        '.....B.B.....'
      ]
    },
    {
      id: 7,
      name: '曲奇城堡',
      waves: { basic: 5, fast: 5, power: 4, armor: 2 },
      map: [
        '...S.....S...',
        '.BBS.BBB.SBB.',
        '.B...B.B...B.',
        '.B.S.S.S.S.B.',
        'BB.B.....B.BB',
        'S..B.BBB.B..S',
        '...B.BSB.B...',
        '.BB..B.B..BB.',
        '.B.S..B..S.B.',
        '.B.B.....B.B.',
        '.B...BBB...B.',
        '.....BBB.....',
        '.....B.B.....'
      ]
    },
    {
      id: 8,
      name: '蓝莓十字',
      waves: { basic: 4, fast: 6, power: 4, armor: 2 },
      map: [
        '..B...B...B..',
        '.BB..WWW..BB.',
        '.B..G.B.G..B.',
        '....B.S.B....',
        'WB..B.B.B..BW',
        'WW.SS.B.SS.WW',
        'WB..B.G.B..BW',
        '....B.B.B....',
        '.B..G.B.G..B.',
        '.BB..S.S..BB.',
        '..B..B.B..B..',
        '.....BBB.....',
        '.....B.B.....'
      ]
    },
    {
      id: 9,
      name: '蜜桃堡垒',
      waves: { basic: 4, fast: 5, power: 5, armor: 3 },
      map: [
        '.....SSS.....',
        '.B.B.....B.B.',
        '.B.B.BSB.B.B.',
        '.BS..B.B..SB.',
        '.....B.B.....',
        'BB.SS.G.SS.BB',
        'GG.B..B..B.GG',
        '.B.B.SSS.B.B.',
        '.B...B.B...B.',
        '.B.B.B.B.B.B.',
        'S..B.....B..S',
        '.....BBB.....',
        '.....B.B.....'
      ]
    },
    {
      id: 10,
      name: '双子甜塔',
      waves: { basic: 4, fast: 5, power: 5, armor: 4 },
      map: [
        '...B.S.S.B...',
        '.SBS.....SBS.',
        '.BBB.GGG.BBB.',
        '.S.B.GWG.B.S.',
        '.BBB.GGG.BBB.',
        '.....S.S.....',
        'BB.W.BBB.W.BB',
        'B..W.B.B.W..B',
        'B.SS..S..SS.B',
        'B..B.....B..B',
        '.B.B.B.B.B.B.',
        '.....BBB.....',
        '.....B.B.....'
      ]
    },
    {
      id: 11,
      name: '柠檬螺旋',
      waves: { basic: 4, fast: 6, power: 4, armor: 4 },
      map: [
        '.............',
        '.BBBBBBBBBBB.',
        '.B.........B.',
        '.B.SSSSSSS.B.',
        '.B.S.....S.B.',
        '.B.S.BBB.S.B.',
        '.B...BGB...B.',
        '.B.S.B.B.S.B.',
        '.B.S..I..S.B.',
        '.B...III...B.',
        '.BB..B.B..BB.',
        '.....BBB.....',
        '.....B.B.....'
      ]
    },
    {
      id: 12,
      name: '玫瑰庄园',
      waves: { basic: 3, fast: 6, power: 5, armor: 4 },
      map: [
        '.G...BBB...G.',
        'GBB.G...G.BBG',
        '.G..B.S.B..G.',
        '.S.BB.B.BB.S.',
        '....G...G....',
        'BB.WW.S.WW.BB',
        'G..B..B..B..G',
        'G..B.BBB.B..G',
        '.BB..B.B..BB.',
        '.B.S.G.G.S.B.',
        '.B...B.B...B.',
        '.....BBB.....',
        '.....B.B.....'
      ]
    },
    {
      id: 13,
      name: '海盐冰原',
      waves: { basic: 3, fast: 7, power: 5, armor: 4 },
      map: [
        '.I...III...I.',
        'II.S.III.S.II',
        '.I.B.I.I.B.I.',
        '.B.W.III.W.B.',
        'IIIW.SSS.WIII',
        '.B...III...B.',
        '.B.I.BGB.I.B.',
        'II.I.B.B.I.II',
        '.B.S.III.S.B.',
        '.B.B.I.I.B.B.',
        'II...BBB...II',
        '.....BBB.....',
        '.....B.B.....'
      ]
    },
    {
      id: 14,
      name: '白巧钢城',
      waves: { basic: 3, fast: 5, power: 6, armor: 5 },
      map: [
        '..S..B.B..S..',
        '.SB..S.S..BS.',
        '.B...B.B...B.',
        '.B.SS...SS.B.',
        'S..B..S..B..S',
        '.B.B.BBB.B.B.',
        '.B...B.B...B.',
        '.BSS.S.S.SSB.',
        '.....B.B.....',
        '.BB..B.B..BB.',
        '.B.S.....S.B.',
        '.....BBB.....',
        '.....B.B.....'
      ]
    },
    {
      id: 15,
      name: '焦糖海峡',
      waves: { basic: 3, fast: 6, power: 6, armor: 5 },
      map: [
        '.....S.S.....',
        '.B.B..G..B.B.',
        '.B.WW.B.WW.B.',
        '.S.WW.B.WW.S.',
        '.G....G....G.',
        'WW.BB.S.BB.WW',
        '.G.B..B..B.G.',
        '.B.B.WWW.B.B.',
        '.B...B.B...B.',
        '.BB.S...S.BB.',
        '..B..B.B..B..',
        '.....BBB.....',
        '.....B.B.....'
      ]
    },
    {
      id: 16,
      name: '开心果阵',
      waves: { basic: 2, fast: 6, power: 6, armor: 6 },
      map: [
        '.G.S.BBB.S.G.',
        '.G.B..S..B.G.',
        '.B.G.B.B.G.B.',
        'SS.B.GGG.B.SS',
        '.G.B.BSB.B.G.',
        '.G...G.G...G.',
        'BB.G.SSS.G.BB',
        '.B.G..B..G.B.',
        '.B.B.B.B.B.B.',
        'S..G.I.I.G..S',
        '.B...BBB...B.',
        '.....BBB.....',
        '.....B.B.....'
      ]
    },
    {
      id: 17,
      name: '钻石秘库',
      waves: { basic: 2, fast: 6, power: 7, armor: 6 },
      map: [
        '.....S.S.....',
        '....B...B....',
        '...B.SSS.B...',
        '..B.S...S.B..',
        '.B.S.BBB.S.B.',
        'B..S.BGB.S..B',
        '.B.S.BBB.S.B.',
        '..B.S...S.B..',
        '...B.S.S.B...',
        '.BB..B.B..BB.',
        '.B...I.I...B.',
        '.....BBB.....',
        '.....B.B.....'
      ]
    },
    {
      id: 18,
      name: '莓果风暴',
      waves: { basic: 2, fast: 7, power: 7, armor: 6 },
      map: [
        '..I..B.B..I..',
        '.SB.G...G.BS.',
        '.I..B.S.B..I.',
        'W.B.W.B.W.B.W',
        'W.S.B.I.B.S.W',
        '.G..G.S.G..G.',
        '.BB.B.B.B.BB.',
        '.B..I.B.I..B.',
        'SS.B..G..B.SS',
        '.B.B.B.B.B.B.',
        '..I..B.B..I..',
        '.....BBB.....',
        '.....B.B.....'
      ]
    },
    {
      id: 19,
      name: '梦幻宫殿',
      waves: { basic: 2, fast: 6, power: 7, armor: 8 },
      map: [
        '...S.B.B.S...',
        '.SB..S.S..BS.',
        '.BB.G...G.BB.',
        '.S..B.W.B..S.',
        '.B.SS.W.SS.B.',
        'G..B..B..B..G',
        'G.SS.BBB.SS.G',
        '.B...B.B...B.',
        '.B.I.S.S.I.B.',
        '.B.I..B..I.B.',
        '.S.B.B.B.B.S.',
        '.....BBB.....',
        '.....B.B.....'
      ]
    },
    {
      id: 20,
      name: '马卡龙之巅',
      waves: { basic: 2, fast: 6, power: 8, armor: 8 },
      map: [
        '..S..SSS..S..',
        '.B.B.I.I.B.B.',
        '.B.S.B.B.S.B.',
        'GG.B.WWW.B.GG',
        '.B.S.BGB.S.B.',
        '.B...S.S...B.',
        'SS.I.BBB.I.SS',
        '.G.I.BSB.I.G.',
        '.B.B.B.B.B.B.',
        '.S...G.G...S.',
        '.B.B.B.B.B.B.',
        '.....BBB.....',
        '.....B.B.....'
      ]
    }
  ];

  function createEmptyGrid() {
    var grid = [];
    for (var y = 0; y < 26; y++) {
      var row = [];
      for (var x = 0; x < 26; x++) {
        row.push(TILE.EMPTY);
      }
      grid.push(row);
    }
    return grid;
  }

  function clear2x2(grid, gx, gy) {
    for (var dy = 0; dy < 2; dy++) {
      for (var dx = 0; dx < 2; dx++) {
        grid[gy + dy][gx + dx] = TILE.EMPTY;
      }
    }
  }

  function buildStageGrid(stageNumber) {
    var idx = ((Math.max(1, Math.floor(stageNumber)) - 1) % MACARON_LEVELS.length);
    var level = MACARON_LEVELS[idx];
    var grid = createEmptyGrid();

    for (var my = 0; my < 13; my++) {
      var line = level.map[my];
      for (var mx = 0; mx < 13; mx++) {
        var ch = line.charAt(mx);
        var gx = mx * 2;
        var gy = my * 2;
        if (ch === 'B') {
          grid[gy][gx] = TILE.BRICK;
          grid[gy][gx + 1] = TILE.BRICK;
          grid[gy + 1][gx] = TILE.BRICK;
          grid[gy + 1][gx + 1] = TILE.BRICK;
        } else if (ch === 'H') {
          grid[gy][gx] = TILE.BRICK;
          grid[gy][gx + 1] = TILE.BRICK;
        } else if (ch === 'V') {
          grid[gy][gx] = TILE.BRICK;
          grid[gy + 1][gx] = TILE.BRICK;
        } else if (ch === 'S') {
          grid[gy][gx] = TILE.STEEL;
          grid[gy][gx + 1] = TILE.STEEL;
          grid[gy + 1][gx] = TILE.STEEL;
          grid[gy + 1][gx + 1] = TILE.STEEL;
        } else if (ch === 'W') {
          grid[gy][gx] = TILE.WATER;
          grid[gy][gx + 1] = TILE.WATER;
          grid[gy + 1][gx] = TILE.WATER;
          grid[gy + 1][gx + 1] = TILE.WATER;
        } else if (ch === 'G') {
          grid[gy][gx] = TILE.BUSH;
          grid[gy][gx + 1] = TILE.BUSH;
          grid[gy + 1][gx] = TILE.BUSH;
          grid[gy + 1][gx + 1] = TILE.BUSH;
        } else if (ch === 'I') {
          grid[gy][gx] = TILE.ICE;
          grid[gy][gx + 1] = TILE.ICE;
          grid[gy + 1][gx] = TILE.ICE;
          grid[gy + 1][gx + 1] = TILE.ICE;
        }
      }
    }

    // Clear enemy spawn 2x2 squares: (0..1,0..1), (12..13,0..1), (24..25,0..1)
    clear2x2(grid, 0, 0);
    clear2x2(grid, 12, 0);
    clear2x2(grid, 24, 0);

    // Clear player spawn 2x2 square: (8..9, 24..25)
    clear2x2(grid, 8, 24);

    // Place Base HQ 2x2 at (12..13, 24..25)
    grid[24][12] = TILE.BASE;
    grid[24][13] = TILE.BASE;
    grid[25][12] = TILE.BASE;
    grid[25][13] = TILE.BASE;

    // Protective brick ring around Base HQ: (11..14,23), (11,24..25), (14,24..25)
    for (var bx = 11; bx <= 14; bx++) {
      grid[23][bx] = TILE.BRICK;
    }
    grid[24][11] = TILE.BRICK;
    grid[25][11] = TILE.BRICK;
    grid[24][14] = TILE.BRICK;
    grid[25][14] = TILE.BRICK;

    return grid;
  }

  function buildWaveQueue(stageNumber, difficultyKey) {
    var idx = ((Math.max(1, Math.floor(stageNumber)) - 1) % MACARON_LEVELS.length);
    var cycle = Math.floor((Math.max(1, Math.floor(stageNumber)) - 1) / MACARON_LEVELS.length);
    var level = MACARON_LEVELS[idx];
    var diff = MACARON_DIFFICULTIES[difficultyKey] || MACARON_DIFFICULTIES.normal;

    var baseWaves = level.waves;
    var rawList = [];
    var k;
    for (k = 0; k < baseWaves.basic; k++) rawList.push('basic');
    for (k = 0; k < baseWaves.fast; k++) rawList.push('fast');
    for (k = 0; k < baseWaves.power; k++) rawList.push('power');
    for (k = 0; k < baseWaves.armor; k++) rawList.push('armor');

    // Scale enemy count by difficulty (+ slight endless bump per cycle)
    var scale = diff.enemyCountScale * (1 + cycle * 0.15);
    var targetCount = Math.max(8, Math.round(rawList.length * scale));

    var queue = [];
    for (var i = 0; i < targetCount; i++) {
      // Sample evenly from rawList first, then upgrade some based on armorBias
      var type = rawList[i % rawList.length];
      if (diff.armorBias > 0 && type === 'basic' && ((i * 37 + stageNumber * 13) % 100) / 100 < diff.armorBias) {
        type = 'armor';
      } else if (diff.armorBias > 0.15 && type === 'fast' && ((i * 53 + stageNumber * 7) % 100) / 100 < diff.armorBias * 0.6) {
        type = 'power';
      }
      queue.push({ type: type, isBonus: false });
    }

    // Deterministic-friendly shuffle so early wave isn't identical but feels balanced
    for (var j = queue.length - 1; j > 0; j--) {
      var r = Math.floor(Math.random() * (j + 1));
      var tmp = queue[j];
      queue[j] = queue[r];
      queue[r] = tmp;
    }

    // Mark bonus flashing tanks every Nth enemy
    var step = Math.max(2, diff.powerupEvery || 4);
    for (var b = step - 1; b < queue.length; b += step) {
      queue[b].isBonus = true;
    }
    if (queue.length >= 2 && !queue.some(function (q) { return q.isBonus; })) {
      queue[1].isBonus = true;
    }

    return queue;
  }

  function getStageMeta(stageNumber) {
    var num = Math.max(1, Math.floor(stageNumber));
    var idx = (num - 1) % MACARON_LEVELS.length;
    var level = MACARON_LEVELS[idx];
    var cycle = Math.floor((num - 1) / MACARON_LEVELS.length);
    return {
      id: num,
      baseId: level.id,
      name: cycle > 0 ? level.name + ' +' + cycle : level.name,
      waves: level.waves
    };
  }

  global.TILE = TILE;
  global.MACARON_DIFFICULTIES = MACARON_DIFFICULTIES;
  global.MACARON_LEVELS = MACARON_LEVELS;
  global.buildStageGrid = buildStageGrid;
  global.buildWaveQueue = buildWaveQueue;
  global.getStageMeta = getStageMeta;
})(window);
