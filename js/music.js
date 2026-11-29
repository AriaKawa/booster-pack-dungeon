// Booster Pack Dungeon — procedural chiptune soundtrack (WebAudio, no audio files).
// Each track is a 4-bar chord loop with bass, arpeggio, drums and a seeded melody.
(function (G) {
  const BPD = G.BPD;
  const M = (BPD.music = { enabled: true, track: null });
  const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);

  const TRACKS = {
    title: { bpm: 84, prog: [[57, 60, 64], [53, 57, 60], [52, 55, 60], [55, 59, 62]], bass: [45, 41, 40, 43], arpEvery: 2, bassPat: [0, 8], hat: false, kick: [], density: 0.22, lead: 'triangle', seed: 11, vol: 0.9 },
    hub: { bpm: 96, prog: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]], bass: [48, 45, 41, 43], arpEvery: 2, bassPat: [0, 6, 8, 14], hat: 4, kick: [0, 8], density: 0.32, lead: 'square', seed: 5, vol: 0.8 },
    dungeon: { bpm: 84, prog: [[62, 65, 69], [58, 62, 65], [55, 58, 62], [57, 61, 64]], bass: [38, 34, 31, 33], arpEvery: 4, bassPat: [0, 10], hat: false, kick: [0], density: 0.18, lead: 'triangle', seed: 23, vol: 0.9 },
    battle: { bpm: 132, prog: [[57, 60, 64], [57, 60, 64], [53, 57, 60], [55, 59, 62]], bass: [45, 45, 41, 43], arpEvery: 1, bassPat: [0, 2, 4, 6, 8, 10, 12, 14], hat: 2, kick: [0, 4, 8, 12], density: 0.38, lead: 'square', seed: 3, vol: 0.75 },
    boss: { bpm: 146, prog: [[62, 65, 69], [60, 64, 67], [58, 62, 65], [57, 61, 64]], bass: [38, 36, 34, 33], arpEvery: 1, bassPat: [0, 2, 3, 6, 8, 10, 11, 14], hat: 2, kick: [0, 4, 8, 12, 14], density: 0.5, lead: 'sawtooth', seed: 9, vol: 0.7 },
  };

  let cur = null, step = 0, nextT = 0, melody = null, out = null, timer = null, noiseBuf = null;

  function genMelody(t) {
    const r = BPD.makeRng(t.seed * 7919);
    const notes = [];
    for (let bar = 0; bar < t.prog.length * 2; bar++) {
      const chord = t.prog[bar % t.prog.length];
      for (let i = 0; i < 16; i++) {
        const strong = i % 4 === 0;
        if (r() < t.density * (strong ? 1.6 : 0.7)) {
          const n = chord[Math.floor(r() * 3)] + 12 + (r() < 0.25 ? 12 : 0);
          notes.push({ n, len: strong && r() < 0.5 ? 3 : 1 });
        } else notes.push(null);
      }
    }
    return notes;
  }

  function voice(a, time, freq, dur, type, vol) {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(vol, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(g); g.connect(out);
    o.start(time); o.stop(time + dur + 0.03);
  }
  function hat(a, time, vol) {
    if (!noiseBuf) {
      noiseBuf = a.createBuffer(1, Math.floor(a.sampleRate * 0.05), a.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    }
    const src = a.createBufferSource();
    src.buffer = noiseBuf;
    const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
    const g = a.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(out);
    src.start(time);
  }
  function kick(a, time) {
    const o = a.createOscillator(), g = a.createGain();
    o.frequency.setValueAtTime(130, time);
    o.frequency.exponentialRampToValueAtTime(40, time + 0.12);
    g.gain.setValueAtTime(0.3, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.15);
    o.connect(g); g.connect(out);
    o.start(time); o.stop(time + 0.17);
  }

  function playStep(a, i, time) {
    const t = cur;
    const sixteenth = 60 / t.bpm / 4;
    const bar = Math.floor(i / 16) % t.prog.length;
    const s16 = i % 16;
    const chord = t.prog[bar];
    if (t.bassPat.includes(s16)) voice(a, time, mtof(t.bass[bar]), sixteenth * 1.8, 'triangle', 0.22 * t.vol);
    if (s16 % t.arpEvery === 0) voice(a, time, mtof(chord[(s16 / t.arpEvery) % 3] + 12), sixteenth * 0.9, 'square', 0.035 * t.vol);
    const m = melody[i % melody.length];
    if (m) voice(a, time, mtof(m.n), sixteenth * m.len * 0.95, t.lead, (t.lead === 'sawtooth' ? 0.04 : 0.06) * t.vol);
    if (t.hat && s16 % t.hat === 0) hat(a, time, s16 % 4 === 0 ? 0.05 : 0.03);
    if (t.kick.includes(s16)) kick(a, time);
  }

  function tick() {
    if (!cur || !M.enabled || BPD.sfx.muted) return;
    const a = BPD.sfx.ctx();
    if (!a || a.state !== 'running') return;
    if (document.hidden) { nextT = a.currentTime + 0.05; return; }
    if (nextT < a.currentTime) nextT = a.currentTime + 0.05;
    const sixteenth = 60 / cur.bpm / 4;
    while (nextT < a.currentTime + 0.2) { playStep(a, step, nextT); nextT += sixteenth; step++; }
  }

  M.play = (name) => {
    if (name === M.track) return;
    M.track = name;
    const a = BPD.sfx.ctx();
    if (!a) return;
    // Fade out whatever is queued on the old bus, then start a fresh bus.
    if (out) { const old = out; old.gain.setTargetAtTime(0.0001, a.currentTime, 0.15); setTimeout(() => old.disconnect(), 900); }
    out = null; cur = null;
    if (!name || !TRACKS[name]) return;
    out = a.createGain();
    out.gain.setValueAtTime(0.0001, a.currentTime);
    out.gain.setTargetAtTime(0.55, a.currentTime, 0.4);
    out.connect(BPD.sfx.out());
    cur = TRACKS[name];
    melody = genMelody(cur);
    step = 0; nextT = a.currentTime + 0.1;
    if (!timer) timer = setInterval(tick, 50);
  };
  M.setEnabled = (on) => {
    M.enabled = on;
    if (!on) { const t = M.track; M.play(null); M.wanted = t; }
    else if (M.wanted) { const t = M.wanted; M.wanted = null; M.play(t); }
  };
  // Picks the track for a screen.
  M.forScreen = (screen) => {
    let t = null;
    if (screen === 'title' || screen === 'hub' || screen === 'difficulty') t = 'title';
    else if (['shop', 'opening', 'collection', 'runVictory'].includes(screen)) t = 'hub';
    else if (screen === 'map') t = 'dungeon';
    else if (screen === 'combat') {
      const r = BPD.UI.state.P.run;
      const node = r && r.pos ? BPD.mapNode(r, r.pos) : null;
      t = node && node.type === 'boss' ? 'boss' : 'battle';
    }
    if (!M.enabled || BPD.sfx.muted) { M.wanted = t; return; }
    M.play(t);
  };
})(typeof window !== 'undefined' ? window : globalThis);
