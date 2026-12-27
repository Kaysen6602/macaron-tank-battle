/* 马卡龙坦克大战 — Pure Web Audio 8-bit Chiptune Synthesizer */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'macaron_tank_muted';
  var ctx = null;
  var muted = false;

  try {
    muted = localStorage.getItem(STORAGE_KEY) === '1';
  } catch (e) {
    muted = false;
  }

  function ensureContext() {
    if (ctx) return ctx;
    try {
      var AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      return ctx;
    } catch (e) {
      return null;
    }
  }

  function unlock() {
    try {
      var c = ensureContext();
      if (!c) return;
      if (c.state === 'suspended') {
        var p = c.resume();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
      // Silent blip helps unlock iOS Safari audio hardware reliably
      var buf = c.createBuffer(1, 1, 22050);
      var src = c.createBufferSource();
      src.buffer = buf;
      src.connect(c.destination);
      src.start(0);
    } catch (e) {
      // Ignore audio unlock errors
    }
  }

  function isMuted() {
    return muted;
  }

  function setMuted(val) {
    muted = !!val;
    try {
      localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
    } catch (e) {
      // ignore
    }
  }

  function toggleMute() {
    setMuted(!muted);
    if (!muted) {
      unlock();
      click();
    }
    return muted;
  }

  function playTone(opts) {
    if (muted) return;
    try {
      var c = ensureContext();
      if (!c || c.state !== 'running') return;
      var now = c.currentTime + (opts.delay || 0);
      var dur = opts.duration || 0.1;
      var osc = c.createOscillator();
      var gain = c.createGain();
      osc.type = opts.type || 'square';
      osc.frequency.setValueAtTime(opts.freq || 440, now);
      if (opts.endFreq && opts.endFreq !== opts.freq) {
        if (opts.exp !== false) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), now + dur);
        } else {
          osc.frequency.linearRampToValueAtTime(Math.max(20, opts.endFreq), now + dur);
        }
      }
      var vol = opts.volume != null ? opts.volume : 0.1;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch (e) {
      // Ignore Web Audio scheduling errors
    }
  }

  function playNoise(duration, volume, cutoffFreq, delay) {
    if (muted) return;
    try {
      var c = ensureContext();
      if (!c || c.state !== 'running') return;
      var now = c.currentTime + (delay || 0);
      var sampleRate = c.sampleRate;
      var length = Math.max(1, Math.floor(sampleRate * duration));
      var buffer = c.createBuffer(1, length, sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      var src = c.createBufferSource();
      src.buffer = buffer;

      var filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoffFreq || 1200, now);
      filter.frequency.exponentialRampToValueAtTime(160, now + duration);

      var gain = c.createGain();
      gain.gain.setValueAtTime(volume || 0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      src.start(now);
      src.stop(now + duration + 0.02);
    } catch (e) {
      // ignore
    }
  }

  function shoot() {
    playTone({ type: 'square', freq: 720, endFreq: 210, duration: 0.085, volume: 0.075 });
  }

  function hitBrick() {
    playNoise(0.065, 0.09, 1400, 0);
    playTone({ type: 'triangle', freq: 240, endFreq: 110, duration: 0.055, volume: 0.05 });
  }

  function hitSteel() {
    playTone({ type: 'triangle', freq: 1180, endFreq: 760, duration: 0.065, volume: 0.07 });
    playTone({ type: 'sine', freq: 1760, endFreq: 1400, duration: 0.045, volume: 0.045, delay: 0.01 });
  }

  function explodeEnemy() {
    playNoise(0.24, 0.14, 900, 0);
    playTone({ type: 'sawtooth', freq: 190, endFreq: 52, duration: 0.22, volume: 0.09 });
    playTone({ type: 'sine', freq: 660, endFreq: 990, duration: 0.09, volume: 0.045, delay: 0.07 });
  }

  function explodePlayer() {
    playNoise(0.45, 0.16, 700, 0);
    playTone({ type: 'sawtooth', freq: 280, endFreq: 42, duration: 0.42, volume: 0.11 });
    playTone({ type: 'square', freq: 150, endFreq: 48, duration: 0.32, volume: 0.06, delay: 0.08 });
  }

  function powerup() {
    var notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    for (var i = 0; i < notes.length; i++) {
      playTone({
        type: 'triangle',
        freq: notes[i],
        endFreq: notes[i] * 1.04,
        duration: 0.09,
        volume: 0.085,
        delay: i * 0.055
      });
    }
  }

  function stageStart() {
    var seq = [
      { f: 392.0, d: 0.09, t: 0.0 },
      { f: 523.25, d: 0.09, t: 0.1 },
      { f: 659.25, d: 0.09, t: 0.2 },
      { f: 783.99, d: 0.14, t: 0.3 },
      { f: 1046.5, d: 0.28, t: 0.45 }
    ];
    for (var i = 0; i < seq.length; i++) {
      playTone({
        type: 'square',
        freq: seq[i].f,
        duration: seq[i].d,
        volume: 0.06,
        delay: seq[i].t
      });
      playTone({
        type: 'triangle',
        freq: seq[i].f * 0.5,
        duration: seq[i].d,
        volume: 0.045,
        delay: seq[i].t
      });
    }
  }

  function victoryFanfare() {
    var melody = [
      { f: 523.25, d: 0.10, t: 0.00 },
      { f: 659.25, d: 0.10, t: 0.11 },
      { f: 783.99, d: 0.10, t: 0.22 },
      { f: 1046.5, d: 0.22, t: 0.33 },
      { f: 783.99, d: 0.10, t: 0.56 },
      { f: 1046.5, d: 0.36, t: 0.67 },
      { f: 1318.5, d: 0.40, t: 0.78 }
    ];
    for (var i = 0; i < melody.length; i++) {
      playTone({
        type: 'square',
        freq: melody[i].f,
        duration: melody[i].d,
        volume: 0.06,
        delay: melody[i].t
      });
      playTone({
        type: 'triangle',
        freq: melody[i].f * 0.5,
        duration: melody[i].d,
        volume: 0.055,
        delay: melody[i].t
      });
    }
    // Tactile low-frequency celebration thumps (reinforces vibration feel on iPhone speakers)
    playTone({ type: 'sine', freq: 105, endFreq: 72, duration: 0.12, volume: 0.12, delay: 0.00 });
    playTone({ type: 'sine', freq: 105, endFreq: 72, duration: 0.12, volume: 0.12, delay: 0.33 });
    playTone({ type: 'sine', freq: 112, endFreq: 68, duration: 0.22, volume: 0.14, delay: 0.67 });
  }

  function gameOver() {
    var notes = [
      { f: 392.0, d: 0.18, t: 0.00 },
      { f: 349.23, d: 0.18, t: 0.20 },
      { f: 329.63, d: 0.18, t: 0.40 },
      { f: 261.63, d: 0.46, t: 0.60 }
    ];
    for (var i = 0; i < notes.length; i++) {
      playTone({
        type: 'sawtooth',
        freq: notes[i].f,
        endFreq: notes[i].f * 0.94,
        duration: notes[i].d,
        volume: 0.065,
        delay: notes[i].t
      });
    }
    // Tactile low-frequency rumble pulses synchronized with defeat screen shake
    playTone({ type: 'sine', freq: 75, endFreq: 40, duration: 0.20, volume: 0.16, delay: 0.00 });
    playTone({ type: 'sine', freq: 75, endFreq: 40, duration: 0.28, volume: 0.16, delay: 0.24 });
  }

  function click() {
    playTone({ type: 'sine', freq: 680, endFreq: 860, duration: 0.045, volume: 0.06 });
  }

  global.MacaronAudio = {
    unlock: unlock,
    isMuted: isMuted,
    setMuted: setMuted,
    toggleMute: toggleMute,
    shoot: shoot,
    hitBrick: hitBrick,
    hitSteel: hitSteel,
    explodeEnemy: explodeEnemy,
    explodePlayer: explodePlayer,
    powerup: powerup,
    stageStart: stageStart,
    victoryFanfare: victoryFanfare,
    gameOver: gameOver,
    click: click
  };
})(window);
