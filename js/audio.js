// Booster Pack Dungeon — procedural Web Audio effects and shared audio output.
(function (G) {
  const BPD = (G.BPD = G.BPD || {});
  let ctx = null, output = null, effects = null, whiteNoise = null, resuming = false;
  let muted = false;
  const voices = new Set();

  const sfx = (BPD.sfx = {
    get muted() { return muted; },
    set muted(value) {
      muted = !!value;
      if (output) output.gain.setValueAtTime(muted ? 0 : 0.5, ctx.currentTime);
      if (muted) voices.forEach((source) => source.stop());
    },
    ctx: () => ctx,
    out: () => output,
  });

  sfx.unlock = () => {
    if (muted) return false;
    const Audio = G.AudioContext || G.webkitAudioContext;
    if (!Audio) return false;
    try {
      if (!ctx) {
        ctx = new Audio();
        output = ctx.createGain();
        output.gain.value = 0.5;
        output.connect(ctx.destination);
        effects = ctx.createDynamicsCompressor();
        effects.threshold.value = -13;
        effects.ratio.value = 4;
        effects.attack.value = 0.003;
        effects.release.value = 0.12;
        effects.connect(output);
      }
      if (ctx.state !== 'running' && !resuming) {
        resuming = true;
        ctx.resume().catch(() => {}).finally(() => { resuming = false; });
      }
      return true;
    } catch (_) {
      return false;
    }
  };

  function start(source, at, until, offset) {
    voices.add(source);
    source.onended = () => {
      voices.delete(source);
      source.disconnect();
    };
    if (offset === undefined) source.start(at);
    else source.start(at, offset);
    source.stop(until);
  }

  function envelope(at, duration, volume) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + Math.min(0.006, duration / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    gain.connect(effects);
    return gain;
  }

  function tone(freq, duration, { delay = 0, type = 'triangle', end = freq, vol = 0.17 } = {}) {
    const at = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, at);
    if (end !== freq) oscillator.frequency.exponentialRampToValueAtTime(end, at + duration);
    oscillator.connect(envelope(at, duration, vol));
    start(oscillator, at, at + duration + 0.01);
  }

  function noise(duration, { delay = 0, filter = 'lowpass', freq = 1200, end = freq, vol = 0.2, q = 1, offset = 0 } = {}) {
    const at = ctx.currentTime + delay;
    if (!whiteNoise) {
      whiteNoise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = whiteNoise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = whiteNoise;
    const band = ctx.createBiquadFilter();
    band.type = filter;
    band.Q.value = q;
    band.frequency.setValueAtTime(freq, at);
    if (end !== freq) band.frequency.exponentialRampToValueAtTime(end, at + duration);
    source.connect(band);
    band.connect(envelope(at, duration, vol));
    start(source, at, at + duration, offset);
  }

  function arp(notes, step, { dur = 0.12, delay = 0, ...voice } = {}) {
    notes.forEach((n, i) => tone(n, dur, { ...voice, delay: delay + i * step }));
  }

  function bell(freq, duration, delay, vol) {
    tone(freq, duration, { delay, vol, type: 'sine' });
    tone(freq * 2.01, duration * 0.58, { delay, vol: vol * 0.32, type: 'sine' });
  }

  const SOUNDS = {
    // Upgrade tree: a soft tick on hover, a rising chime with sparkle on learning, a dull thud when locked.
    treeHover: () => tone(1180, 0.03, { end: 1320, vol: 0.05, type: 'sine' }),
    treeLearn() {
      arp([523, 659, 784, 1046], 0.05, { vol: 0.12, dur: 0.16, type: 'triangle' });
      tone(262, 0.22, { type: 'sine', vol: 0.12 });
      noise(0.18, { filter: 'highpass', freq: 6800, delay: 0.16, vol: 0.12 });
    },
    treeLocked() {
      tone(118, 0.09, { end: 86, vol: 0.14, type: 'square' });
      noise(0.05, { filter: 'lowpass', freq: 500, vol: 0.18 });
    },
    click() {
      tone(570, 0.042, { end: 390, vol: 0.12 });
      noise(0.026, { freq: 2700, filter: 'bandpass', vol: 0.14 });
    },
    menuOpen: () => arp([440, 660], 0.036, { vol: 0.105, dur: 0.085 }),
    back: () => arp([590, 370], 0.029, { vol: 0.10, dur: 0.08 }),
    toggleOn: () => arp([490, 735], 0.04, { vol: 0.13, dur: 0.11 }),
    toggleOff: () => arp([640, 425], 0.036, { vol: 0.105, dur: 0.09 }),
    deny: () => arp([152, 113], 0.068, { vol: 0.15, dur: 0.12, type: 'square' }),
    aim: () => tone(390, 0.075, { end: 590, vol: 0.11 }),
    card() {
      noise(0.087, { freq: 2900, filter: 'bandpass', vol: 0.27 });
      tone(440, 0.081, { end: 625, vol: 0.09 });
    },
    draw: () => noise(0.062, { freq: 3700, filter: 'bandpass', vol: 0.20 }),
    shuffle() {
      for (let i = 0; i < 5; i++) noise(0.053, { delay: i * 0.035, freq: 1650 + i * 300, filter: 'bandpass', vol: 0.23 });
    },
    packPick() {
      noise(0.085, { filter: 'bandpass', freq: 2500, vol: 0.34 });
      tone(534, 0.10, { end: 685, vol: 0.12 });
    },
    cardHover(tier) {
      const pitch = [420, 446, 472, 500][tier] || 420;
      noise(0.041, { filter: 'bandpass', freq: 3400, end: 2250, vol: 0.16, q: 0.8, offset: 0.43 });
      tone(pitch, 0.047, { end: pitch * 1.26, vol: 0.082, delay: 0.005, type: 'sine' });
    },
    cardSelect(tier) {
      const pitch = [392, 415.3, 440, 466.16][tier] || 392;
      noise(0.062, { filter: 'bandpass', freq: 2300, end: 920, vol: 0.21, q: 0.65, offset: 0.38 });
      tone(156, 0.072, { end: 71, vol: 0.15, type: 'sine' });
      bell(pitch, 0.13, 0.026, 0.13);
      bell(pitch * 1.5, 0.19, 0.079, 0.12);
      if (tier >= 2) bell(pitch * 2, 0.27, 0.13, 0.1);
    },
    foilPull(progress = 0.5) {
      const bite = 2300 + 1900 * progress;
      noise(0.064, { filter: 'bandpass', freq: bite, end: bite * 0.62, vol: 0.22, q: 0.75, offset: 0.54 * progress });
      noise(0.036, { filter: 'highpass', freq: 4300, end: 6500, vol: 0.12, delay: 0.019, offset: 0.11 });
    },
    foilReset: () => noise(0.085, { filter: 'bandpass', freq: 3400, end: 1650, vol: 0.28 }),
    tear() {
      noise(0.082, { filter: 'bandpass', freq: 1630, end: 2840, vol: 0.37, q: 0.76, offset: 0.33 });
      noise(0.115, { filter: 'highpass', freq: 4200, end: 7100, vol: 0.31, delay: 0.022, offset: 0.15 });
      noise(0.088, { filter: 'bandpass', freq: 2350, end: 1120, vol: 0.46, q: 0.8, delay: 0.078, offset: 0.49 });
      noise(0.025, { filter: 'highpass', freq: 2900, vol: 0.31, delay: 0.112, offset: 0.57 });
      tone(166, 0.095, { end: 61, delay: 0.105, vol: 0.16, type: 'sine' });
      noise(0.18, { filter: 'bandpass', freq: 1320, end: 470, vol: 0.12, q: 0.6, delay: 0.132, offset: 0.21 });
    },
    sealWindup() {
      noise(0.14, { filter: 'bandpass', freq: 1300, end: 2200, vol: 0.16, q: 0.7, offset: 0.42 });
      noise(0.078, { filter: 'highpass', freq: 3800, end: 5500, vol: 0.12, delay: 0.058, offset: 0.62 });
    },
    sealBurst() {
      bell(440, 0.21, 0.17, 0.078);
      bell(659.25, 0.32, 0.225, 0.075);
      noise(0.14, { filter: 'highpass', freq: 5200, end: 8300, vol: 0.075, delay: 0.193, offset: 0.46 });
    },
    packOpen() {
      noise(0.09, { filter: 'bandpass', freq: 1970, end: 3000, vol: 0.17, offset: 0.29 });
      bell(392, 0.14, 0.024, 0.1);
      bell(523.25, 0.18, 0.081, 0.1);
      bell(783.99, 0.23, 0.137, 0.092);
    },
    packCharge() {
      tone(117,.41,{end:205,type:'sine',vol:.13});
      tone(330,.27,{end:554,type:'sine',vol:.075,delay:.09});
    },
    deal() {
      noise(0.045, { filter: 'bandpass', freq: 1900, vol: 0.29 });
      tone(255, 0.037, { end: 171, vol: 0.09 });
    },
    flip() {
      noise(0.072, { filter: 'highpass', freq: 2850, vol: 0.19 });
      tone(780, 0.043, { end: 490, vol: 0.12 });
    },
    common: () => tone(523, 0.11, { vol: 0.12, delay: 0.035 }),
    rare: () => arp([523, 784, 1046], 0.052, { vol: 0.12, dur: 0.15, delay: 0.035 }),
    epic() {
      arp([440, 523, 659, 880, 1319], 0.066, { vol: 0.145, dur: 0.19, delay: 0.035 });
      tone(220, 0.28, { type: 'sine', vol: 0.17, delay: 0.09 });
    },
    legendary() {
      arp([392, 523, 659, 784, 1046, 1568], 0.073, { vol: 0.157, dur: 0.26, delay: 0.04 });
      arp([196, 262, 392], 0.14, { type: 'sine', vol: 0.17, dur: 0.4 });
      noise(0.32, { filter: 'highpass', freq: 6900, delay: 0.3, vol: 0.13 });
    },
    combatSwing() {
      noise(.052, { filter: 'bandpass', freq: 1740, end: 2700, vol: .088 });
      tone(322, .042, { end: 200, type: 'sine', vol: .038 });
    },
    combatBow() {
      tone(397, .054, { end: 206, type: 'triangle', vol: .078 });
      noise(.068, { filter: 'bandpass', freq: 2260, end: 3360, vol: .054 });
    },
    combatBolt() {
      noise(.037, { filter: 'bandpass', freq: 2310, end: 1410, vol: .12 });
      tone(238, .043, { end: 141, type: 'triangle', vol: .085 });
    },
    combatCast() {
      tone(522, .064, { end: 690, type: 'sine', vol: .076 });
      tone(1043, .052, { end: 830, type: 'sine', delay: .019, vol: .035 });
    },
    combatHit() {
      noise(.038, { filter: 'lowpass', freq: 1280, end: 840, vol: .11 });
      tone(213, .049, { end: 111, type: 'sine', vol: .075 });
    },
    combatHurt() {
      noise(.055, { filter: 'lowpass', freq: 740, end: 410, vol: .09 });
      tone(138, .075, { end: 67, type: 'sine', vol: .115 });
    },
    combatGuard() {
      noise(.037, { filter: 'bandpass', freq: 2890, end: 1380, vol: .094 });
      tone(629, .045, { end: 382, type: 'triangle', vol: .059 });
    },
    combatHeal: () => arp([587,784], .035, { dur:.075, type:'sine', vol:.059 }),
    combatStatus: () => tone(360,.047,{end:303,type:'sine',vol:.04}),
    strike() {
      noise(0.1, { filter: 'bandpass', freq: 1700, end: 3900, vol: 0.37 });
      tone(330, 0.085, { end: 155, vol: 0.12 });
    },
    crossbow() {
      noise(.055, { filter: 'bandpass', freq: 2600, end: 1200, vol: .34 });
      tone(220, .07, { end: 108, type: 'triangle', vol: .14 });
    },
    bowRelease() {
      tone(315, 0.07, { end: 130, type: 'triangle', vol: 0.15 });
      noise(0.11, { filter: 'bandpass', freq: 1350, end: 3900, vol: 0.24 });
    },
    fireCast() {
      noise(0.13, { filter: 'bandpass', freq: 540, end: 2500, vol: 0.40 });
      tone(149, 0.14, { end: 330, vol: 0.18, type: 'sawtooth' });
    },
    venomCast() {
      noise(0.11, { filter: 'bandpass', freq: 1350, end: 800, vol: 0.29 });
      arp([208, 263, 196], 0.036, { type: 'sine', dur: 0.09, vol: 0.18 });
    },
    enemyStrike() {
      noise(0.135, { filter: 'bandpass', freq: 760, end: 1900, vol: 0.32 });
      tone(105, 0.13, { end: 175, vol: 0.13, type: 'sawtooth' });
    },
    enemyCast: () => arp([195, 156, 224], 0.04, { vol: 0.13, dur: 0.1 }),
    hit() {
      noise(0.09, { freq: 1650, vol: 0.49 });
      tone(182, 0.109, { end: 72, vol: 0.31 });
    },
    bighit() {
      noise(0.215, { freq: 980, end: 350, vol: 0.59 });
      tone(118, 0.21, { end: 38, vol: 0.36 });
    },
    hurt() {
      noise(0.12, { freq: 910, vol: 0.43 });
      tone(242, 0.18, { end: 74, vol: 0.28, type: 'sawtooth' });
    },
    death() {
      noise(0.21, { freq: 1600, end: 260, vol: 0.31 });
      arp([246, 185, 123], 0.055, { dur: 0.145, vol: 0.15 });
    },
    block: () => arp([370, 740], 0.032, { vol: 0.13, dur: 0.115 }),
    blocked() {
      noise(0.065, { freq: 4500, filter: 'highpass', vol: 0.30 });
      tone(980, 0.09, { end: 490, vol: 0.16 });
    },
    thorns() {
      noise(0.052, { freq: 3300, filter: 'bandpass', vol: 0.29 });
      tone(295, 0.095, { end: 171, type: 'square', vol: 0.12 });
    },
    poison: () => arp([260, 307, 187], 0.042, { vol: 0.16, type: 'sine', dur: 0.12 }),
    power: () => arp([196, 294, 440, 587], 0.055, { vol: 0.145, dur: 0.20 }),
    buff: () => arp([392, 523, 659], 0.05, { vol: 0.12, dur: 0.13 }),
    debuff: () => arp([400, 300, 220], 0.051, { vol: 0.12, type: 'sawtooth', dur: 0.1 }),
    heal: () => arp([523, 659, 784, 1046], 0.058, { vol: 0.13, type: 'sine', dur: 0.19 }),
    coin: () => arp([784, 1175, 1568], 0.04, { vol: 0.115, dur: 0.13 }),
    shards: () => arp([880, 1140, 1460], 0.042, { vol: 0.105, dur: 0.10, type: 'sine' }),
    xpTick: () => tone(650, 0.024, { vol: 0.075 }),
    step: () => noise(0.038, { freq: 480 + Math.random() * 230, vol: 0.245 }),
    door() {
      noise(0.23, { freq: 580, end: 180, vol: 0.32 });
      tone(91, 0.245, { end: 52, vol: 0.20 });
    },
    battleStart: () => arp([294, 392, 587], 0.049, { vol: 0.123, dur: 0.14 }),
    eliteIntro: () => arp([220, 261, 294, 440], 0.069, { vol: 0.16, dur: 0.17 }),
    bossIntro() {
      tone(73, 0.45, { type: 'sawtooth', end: 62, vol: 0.20 });
      arp([146, 196, 293], 0.13, { vol: 0.19, dur: 0.22 });
    },
    camp: () => arp([330, 392, 495], 0.075, { vol: 0.135, dur: 0.19 }),
    mystery: () => arp([294, 415, 369], 0.074, { vol: 0.14, dur: 0.16, type: 'sine' }),
    levelup: () => arp([523, 659, 784, 1046, 1319], 0.086, { vol: 0.16, dur: 0.22 }),
    roomClear() {
      tone(128, 0.18, { end: 57, vol: 0.18, type: 'sine' });
      arp([392, 493.88, 587.33], 0.054, { delay: 0.025, vol: 0.12, dur: 0.16 });
      tone(196, 0.36, { delay: 0.13, type: 'sine', vol: 0.15 });
      bell(783.99, 0.42, 0.17, 0.15);
      bell(987.77, 0.34, 0.19, 0.065);
    },
    victory() {
      tone(118, 0.28, { end: 45, vol: 0.23, type: 'sine' });
      noise(0.21, { filter: 'bandpass', freq: 1160, end: 400, vol: 0.16, q: 0.65, offset: 0.31 });
      arp([293.66, 392, 493.88, 587.33], 0.089, { delay: 0.04, vol: 0.16, dur: 0.22 });
      arp([146.83, 196, 293.66], 0.089, { delay: 0.04, type: 'sine', vol: 0.11, dur: 0.25 });
      for (const note of [98, 146.83, 196, 246.94]) {
        tone(note, 0.85, { delay: 0.4, type: 'sine', vol: 0.115 });
      }
      bell(783.99, 0.82, 0.4, 0.19);
      bell(987.77, 0.56, 0.47, 0.095);
      bell(1174.66, 0.6, 0.57, 0.082);
    },
    defeat: () => arp([392, 349, 311, 196], 0.175, { vol: 0.16, dur: 0.34 }),
    turn: () => arp([392, 587], 0.055, { vol: 0.125, dur: 0.115 }),
    enemyturn: () => arp([277, 185], 0.071, { vol: 0.145, dur: 0.14 }),
    phase() {
      tone(133, 0.45, { end: 51, vol: 0.22, type: 'sawtooth' });
      noise(0.47, { freq: 530, end: 190, vol: 0.26 });
    },
    summon: () => arp([200, 150, 260], 0.066, { vol: 0.15, type: 'sawtooth', dur: 0.12 }),
  };

  sfx.play = (name, variant) => {
    if (!effects || muted || !Object.hasOwn(SOUNDS, name)) return;
    SOUNDS[name](variant);
  };
})(typeof window !== 'undefined' ? window : globalThis);
