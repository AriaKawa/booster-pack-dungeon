// Booster Pack Dungeon — tiny WebAudio synth for sound effects (no audio files).
(function (G) {
  const BPD = (G.BPD = G.BPD || {});
  let ctx = null, master = null;
  const sfx = (BPD.sfx = { muted: false });

  function ac() {
    if (!ctx) {
      const AC = G.AudioContext || G.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, opts) {
    if (sfx.muted) return;
    const a = ac(); if (!a) return;
    opts = opts || {};
    const t0 = a.currentTime + (opts.delay || 0);
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = opts.type || 'square';
    o.frequency.setValueAtTime(freq, t0);
    if (opts.slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * opts.slide), t0 + dur);
    const vol = opts.vol == null ? 0.25 : opts.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, opts) {
    if (sfx.muted) return;
    const a = ac(); if (!a) return;
    opts = opts || {};
    const t0 = a.currentTime + (opts.delay || 0);
    const len = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource();
    src.buffer = buf;
    const f = a.createBiquadFilter();
    f.type = opts.filter || 'lowpass';
    f.frequency.value = opts.freq || 1200;
    const g = a.createGain();
    g.gain.value = opts.vol == null ? 0.3 : opts.vol;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  }
  const arp = (notes, step, opts) => notes.forEach((n, i) => tone(n, (opts && opts.dur) || 0.12, Object.assign({}, opts, { delay: i * step })));

  const SOUNDS = {
    click: () => tone(660, 0.05, { vol: 0.12 }),
    hover: () => tone(880, 0.025, { vol: 0.04 }),
    deny: () => { tone(160, 0.12, { vol: 0.15, type: 'sawtooth' }); tone(120, 0.14, { vol: 0.12, type: 'sawtooth', delay: 0.06 }); },
    card: () => { noise(0.08, { freq: 3000, filter: 'highpass', vol: 0.18 }); tone(520, 0.06, { vol: 0.08, slide: 1.5 }); },
    draw: () => noise(0.05, { freq: 4000, filter: 'highpass', vol: 0.08 }),
    hit: () => { noise(0.12, { freq: 900, vol: 0.4 }); tone(140, 0.12, { vol: 0.2, slide: 0.5 }); },
    bighit: () => { noise(0.25, { freq: 600, vol: 0.5 }); tone(90, 0.3, { vol: 0.3, slide: 0.4, type: 'sawtooth' }); },
    hurt: () => { noise(0.15, { freq: 700, vol: 0.4 }); tone(220, 0.18, { vol: 0.18, slide: 0.4, type: 'sawtooth' }); },
    block: () => { tone(300, 0.08, { vol: 0.15, type: 'triangle' }); tone(600, 0.1, { vol: 0.1, type: 'triangle', delay: 0.03 }); },
    blocked: () => { noise(0.06, { freq: 5000, filter: 'highpass', vol: 0.25 }); tone(1200, 0.08, { vol: 0.08, type: 'triangle' }); },
    poison: () => { tone(300, 0.15, { vol: 0.12, type: 'sine', slide: 0.6 }); tone(240, 0.15, { vol: 0.1, type: 'sine', slide: 0.6, delay: 0.07 }); },
    buff: () => arp([392, 523, 659], 0.05, { vol: 0.1, type: 'triangle', dur: 0.1 }),
    debuff: () => arp([400, 300, 220], 0.06, { vol: 0.1, type: 'sawtooth', dur: 0.1 }),
    heal: () => arp([523, 659, 784, 1046], 0.05, { vol: 0.08, type: 'sine', dur: 0.15 }),
    coin: () => { tone(988, 0.06, { vol: 0.1 }); tone(1319, 0.15, { vol: 0.1, delay: 0.06 }); },
    step: () => noise(0.03, { freq: 500, vol: 0.12 }),
    door: () => { noise(0.3, { freq: 300, vol: 0.25 }); tone(70, 0.3, { vol: 0.15, type: 'sawtooth' }); },
    tear: () => { noise(0.35, { freq: 2500, filter: 'bandpass', vol: 0.5 }); },
    flip: () => { noise(0.05, { freq: 3500, filter: 'highpass', vol: 0.15 }); tone(700, 0.05, { vol: 0.06 }); },
    common: () => tone(523, 0.12, { vol: 0.1, type: 'triangle' }),
    rare: () => arp([523, 784], 0.07, { vol: 0.12, type: 'triangle', dur: 0.18 }),
    epic: () => { arp([523, 659, 784, 1046], 0.06, { vol: 0.13, type: 'square', dur: 0.2 }); noise(0.4, { freq: 6000, filter: 'highpass', vol: 0.12, delay: 0.2 }); },
    legendary: () => { arp([392, 523, 659, 784, 1046, 1319], 0.07, { vol: 0.14, type: 'square', dur: 0.3 }); arp([196, 262, 330], 0.14, { vol: 0.12, type: 'triangle', dur: 0.5 }); noise(0.8, { freq: 7000, filter: 'highpass', vol: 0.15, delay: 0.4 }); },
    levelup: () => arp([523, 659, 784, 1046, 784, 1046], 0.08, { vol: 0.12, type: 'square', dur: 0.14 }),
    victory: () => arp([523, 523, 784, 659, 1046], 0.12, { vol: 0.14, type: 'square', dur: 0.2 }),
    defeat: () => arp([392, 349, 311, 262], 0.2, { vol: 0.14, type: 'triangle', dur: 0.35 }),
    turn: () => tone(440, 0.08, { vol: 0.08, type: 'triangle' }),
    enemyturn: () => tone(220, 0.1, { vol: 0.08, type: 'triangle' }),
    phase: () => { tone(110, 0.6, { vol: 0.2, type: 'sawtooth', slide: 0.5 }); noise(0.6, { freq: 400, vol: 0.3 }); },
    shuffle: () => { for (let i = 0; i < 5; i++) noise(0.03, { freq: 3000, filter: 'highpass', vol: 0.1, delay: i * 0.03 }); },
    summon: () => arp([200, 150, 260], 0.07, { vol: 0.12, type: 'sawtooth', dur: 0.12 }),
  };

  sfx.play = (name) => { try { if (!sfx.muted && SOUNDS[name]) SOUNDS[name](); } catch (e) { /* audio is optional */ } };
  sfx.unlock = () => { if (!sfx.muted) ac(); };
  sfx.ctx = () => ac();
  sfx.out = () => { ac(); return master; };
})(typeof window !== 'undefined' ? window : globalThis);
