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

  const sweep=(freq,end,duration,vol,delay=0,q=.9)=>
    noise(duration,{filter:'bandpass',freq,end,vol,delay,q});
  const drop=(freq,end,duration,vol,type='sine',delay=0)=>
    tone(freq,duration,{end,vol,type,delay});
  const launches={
    blade(g) {
      sweep(1150,3650,.109,.31*g);
      drop(880,470,.058,.075*g,'triangle',.016);
    },
    knife(g) {
      sweep(3400,6260,.048,.28*g,0,1.5);
      drop(1350,850,.033,.065*g,'triangle');
    },
    axe(g) {
      sweep(620,1980,.128,.32*g);
      drop(262,84,.095,.12*g,'triangle',.016);
    },
    spear(g) {
      sweep(1090,4600,.07,.29*g,0,2.35);
      drop(530,370,.053,.082*g,'triangle');
    },
    fist(g) {
      sweep(1120,450,.071,.22*g);
      drop(179,86,.063,.11*g);
    },
    heavy(g) {
      drop(153,51,.132,.20*g,'triangle');
      sweep(560,1440,.105,.24*g,.012,.7);
    },
    stone(g) {
      sweep(1100,240,.14,.31*g,0,.55);
      sweep(2820,900,.046,.16*g,.055);
      drop(96,51,.143,.15*g,'triangle');
    },
    shield(g) {
      drop(465,310,.083,.105*g,'triangle');
      drop(1160,820,.051,.071*g,'triangle',.008);
      sweep(2100,1250,.049,.21*g);
    },
    bow(g) {
      // A plucked string rings through several harmonics under a light fletching hiss.
      drop(494,310,.084,.17*g,'triangle');
      drop(988,573,.033,.085*g,'sine');
      drop(1466,964,.021,.037*g,'sine');
      sweep(2400,4970,.111,.12*g,.011,1.2);
    },
    crossbow(g) {
      // The latch clicks first. The shorter, lower snap is the bolt leaving the rail.
      sweep(3030,1450,.022,.36*g,0,.8);
      drop(233,108,.062,.18*g,'triangle',.012);
      sweep(1350,2700,.058,.24*g,.019,1.35);
    },
    throw(g) {
      sweep(750,2300,.06,.19*g);
      sweep(2100,740,.074,.17*g,.055);
    },
    claw(g) {
      sweep(2100,1040,.044,.26*g);
      sweep(2900,1320,.064,.23*g,.024,1.55);
    },
    bite(g) {
      drop(201,102,.083,.15*g,'triangle');
      sweep(740,1650,.044,.26*g,.023);
    },
    chain(g) {
      sweep(1180,3580,.115,.21*g);
      [0,.025,.053].forEach((delay,i)=>drop(1320+i*290,810,.033,.073*g,'triangle',delay));
    },
    saw(g) {
      drop(117,349,.124,.10*g,'sawtooth');
      sweep(1820,3890,.118,.24*g,0,2);
    },
    ooze(g) {
      drop(163,264,.096,.16*g);
      drop(271,143,.067,.094*g,'sine',.045);
      sweep(1350,390,.09,.20*g,0,2.4);
    },
    slime(g) {
      drop(118,203,.119,.19*g,'triangle');
      drop(265,130,.091,.12*g,'sine',.054);
      sweep(1160,475,.132,.24*g,0,2.4);
    },
    droplet(g) {
      drop(472,216,.057,.17*g);
      sweep(1630,800,.043,.19*g,0,2);
    },
    charm(g) {
      drop(382,595,.09,.12*g);
      bell(897,.126,.025,.103*g);
    },
    holy(g) {
      bell(783.99,.13,0,.123*g);
      bell(1174.66,.128,.039,.094*g);
      sweep(1880,3650,.079,.123*g,.011,1.7);
    },
    thorn(g) {
      sweep(1840,4400,.063,.23*g,0,2);
      drop(527,260,.045,.088*g,'triangle');
    },
    nature(g) {
      sweep(3360,970,.104,.24*g,0,.7);
      drop(392,578,.077,.11*g);
    },
    fire(g) {
      // Low ignition, fast air sweep and uneven crackles.
      drop(119,61,.15,.19*g,'triangle');
      sweep(520,2880,.16,.37*g,0,.65);
      for(const delay of [.02,.043,.079]) sweep(4550,2200,.025,.14*g,delay,.85);
    },
    ice(g) {
      sweep(5800,3300,.11,.23*g,0,2.7);
      bell(1174.66,.15,.006,.106*g);
      bell(1760,.126,.036,.08*g);
      bell(2637,.083,.061,.058*g);
    },
    lightning(g) {
      drop(738,145,.102,.089*g,'sawtooth');
      sweep(5240,1140,.063,.32*g,0,.75);
      sweep(3090,5010,.027,.24*g,.04,1.3);
    },
    venom(g) {
      sweep(1960,520,.147,.30*g,0,1.4);
      drop(195,328,.076,.13*g);
      drop(298,148,.071,.098*g,'sine',.047);
    },
    arcane(g) {
      drop(314,647,.12,.13*g);
      drop(498,904,.094,.10*g,'sine',.025);
      sweep(1150,2420,.092,.15*g,.011,2.1);
    },
    blast(g) {
      drop(168,46,.17,.20*g,'triangle');
      sweep(1880,485,.145,.36*g,0,.65);
      sweep(3900,1550,.043,.16*g,.024);
    },
    restoration(g) {
      bell(659.25,.15,0,.115*g);
      bell(880,.144,.039,.095*g);
      bell(1108.73,.126,.072,.079*g);
    },
    ward(g) {
      drop(392,301,.137,.13*g,'triangle');
      bell(587.33,.148,.027,.10*g);
      sweep(1300,2280,.09,.19*g,0,1.2);
    },
    conjure(g) {
      drop(222,108,.16,.12*g,'triangle');
      bell(415,.13,.055,.093*g);
      bell(622,.13,.095,.073*g);
    },
  };
  const impacts={
    cut(g) {
      sweep(2950,1140,.056,.29*g);
      drop(245,120,.059,.11*g,'triangle');
    },
    crush(g) {
      drop(118,48,.099,.21*g);
      sweep(1030,390,.067,.30*g,0,.7);
    },
    pierce(g) {
      sweep(2650,1490,.036,.30*g,0,1.5);
      drop(446,232,.045,.123*g,'triangle');
    },
    bolt(g) {
      drop(187,96,.076,.171*g,'triangle');
      sweep(1560,690,.058,.27*g);
    },
    grit(g) {
      sweep(1780,480,.093,.32*g,0,.65);
      drop(130,60,.078,.14*g,'triangle');
    },
    rake(g) {
      sweep(1280,660,.047,.22*g);
      sweep(2740,890,.059,.21*g,.02,1.45);
    },
    splash(g) {
      drop(296,129,.086,.15*g,'sine',.012);
      sweep(1710,930,.078,.22*g);
    },
    slime(g) {
      drop(202,83,.097,.17*g,'triangle');
      drop(328,146,.075,.12*g,'sine',.046);
      sweep(1240,630,.12,.28*g,.01,1.8);
    },
    charm(g) {
      bell(698.46,.145,0,.126*g);
      drop(418,256,.104,.14*g,'triangle');
    },
    holy(g) {
      bell(1046.5,.17,0,.15*g);
      drop(236,111,.109,.13*g);
      sweep(3850,2160,.098,.22*g,0,1.6);
    },
    metal(g) {
      drop(1430,962,.091,.112*g,'triangle');
      drop(730,473,.061,.105*g,'triangle');
      sweep(4210,1660,.054,.27*g);
    },
    fire(g) {
      drop(105,49,.106,.19*g,'triangle');
      sweep(1850,510,.116,.34*g,0,.7);
      sweep(4830,2730,.035,.14*g,.043);
    },
    ice(g) {
      sweep(5450,2430,.073,.28*g,0,2.2);
      bell(1568,.11,.014,.104*g);
      bell(2362,.077,.037,.068*g);
    },
    lightning(g) {
      drop(659,139,.053,.12*g,'sawtooth');
      sweep(5060,1500,.075,.30*g);
    },
    venom(g) {
      sweep(2640,720,.114,.29*g,0,1.6);
      drop(268,102,.088,.12*g);
    },
    arcane(g) {
      drop(781,342,.116,.132*g);
      drop(520,214,.083,.088*g,'sine',.018);
      sweep(1840,830,.073,.18*g,0,1.3);
    },
    blast(g) {
      drop(96,41,.15,.21*g,'triangle');
      sweep(1920,472,.126,.35*g,0,.65);
    },
    restoration(g) {
      bell(784,.119,0,.092*g);
      bell(1046.5,.115,.035,.076*g);
    },
    ward(g) {
      drop(523,349,.095,.105*g);
      sweep(2100,1050,.068,.21*g,0,1.5);
    },
    conjure(g) {
      drop(370,146,.1,.11*g,'triangle');
      bell(554,.1,.028,.075*g);
    },
  };
  const details={
    fire:()=>sweep(3300,1600,.049,.12),
    ice:()=>bell(1396,.084,0,.049),
    lightning:()=>drop(922,291,.041,.048,'sawtooth'),
    venom:()=>drop(238,128,.064,.057),
    bleed() {
      sweep(1100,420,.049,.12);
      drop(205,112,.038,.036);
    },
    arcane:()=>drop(580,853,.054,.047),
    affliction:()=>drop(279,183,.073,.065),
    haste:()=>drop(493,879,.045,.053),
    fury:()=>drop(178,287,.074,.056,'triangle'),
    taunt:()=>drop(211,119,.07,.071,'triangle'),
    thorns:()=>sweep(2800,1550,.044,.091),
    metal:()=>drop(672,467,.07,.051,'triangle'),
  };

  const bossResonance={
    fire:[600,2550,'triangle','fire'],ice:[2700,5100,'sine','ice'],
    venom:[1150,540,'sine','venom'],arcane:[1450,2700,'sine','arcane'],
    crush:[440,1380,'triangle','crush'],nature:[760,420,'triangle','grit'],
    spectral:[3600,1250,'sine','rake'],charm:[820,1950,'sine','charm'],
    holy:[1930,3610,'sine','holy'],slime:[1140,520,'triangle','slime'],
  };
  const summonTimbres={
    bones(g) {
      for(const delay of [0,.032,.067]) sweep(2690,1080,.048,.28*g,delay,1.75);
    },
    charm(g) {
      bell(523,.135,0,.12*g);
      bell(740,.142,.05,.105*g);
      sweep(1190,2120,.102,.17*g,0,1.8);
    },
    holy(g) {
      bell(659.25,.159,0,.135*g);
      bell(987.77,.172,.054,.12*g);
      bell(1318.5,.146,.095,.079*g);
    },
    slime(g) {
      drop(219,376,.071,.155*g);
      drop(326,155,.096,.139*g,'sine',.043);
      sweep(1500,605,.117,.22*g);
    },
    armor(g) {
      sweep(3440,1120,.084,.19*g);
      drop(797,510,.13,.13*g,'triangle',.032);
    },
    fire(g) {
      sweep(590,2500,.15,.25*g,0,1.05);
      sweep(3690,1800,.043,.17*g,.075);
    },
    spores(g) {
      sweep(1560,660,.154,.25*g,0,1.35);
      drop(288,205,.094,.13*g,'sine',.042);
    },
  };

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
    combatRelease({ family, strong }) {
      launches[family](strong ? 1.0 : .74);
    },
    combatImpact({ family, strong, party }) {
      impacts[family](strong ? 1.06 : .79);
      if (party && !['ward','metal','restoration'].includes(family)) drop(126,60,.068,.10);
      if (strong) drop(2150,980,.041,.065,'triangle');
    },
    combatDetail(family) {
      details[family]();
    },
    bossWindup({ family, pitch, pattern, phase }) {
      const [low,high,type]=bossResonance[family];
      const power=phase===2?1.17:1;
      drop(107,72,.21,.14*power,'triangle');
      drop(pitch,pitch*(phase===2?1.62:1.37),.24,.142*power,type,.024);
      sweep(low,high,.24,.23*power,.045,1.24);
      if(pattern==='marks'||pattern==='cross') {
        bell(pitch*2,.12,.084,.093*power);
        bell(pitch*2.5,.105,.143,.08*power);
      } else if(pattern==='rings'||pattern==='nova') {
        drop(pitch*.75,pitch*1.3,.17,.105*power,type,.116);
      } else {
        sweep(low*1.5,high*1.7,.108,.12*power,.114,1.6);
      }
    },
    bossImpact({ family, pitch, pattern, phase }) {
      const [low,high,type,impact]=bossResonance[family];
      const power=phase===2?1.22:1;
      impacts[impact](power);
      drop(104,45,.16,.18*power,'triangle');
      drop(pitch*1.56,pitch*.77,.183,.145*power,type,.019);
      if(pattern==='marks') {
        for(const delay of [.04,.095,.15]) sweep(high,low,.06,.16*power,delay,1.45);
      } else if(pattern==='rings'||pattern==='nova') {
        sweep(high,low,.21,.24*power,.07,.73);
      } else if(pattern==='beam'||pattern==='cross'||pattern==='fan') {
        sweep(low,high,.143,.25*power,.019,1.15);
        if(pattern==='cross') sweep(high,low,.10,.18*power,.077,1.25);
      }
    },
    bossPhase({ family, pitch }) {
      const [low,high,type]=bossResonance[family];
      drop(127,52,.43,.23,'triangle');
      sweep(low,high,.31,.24,.06,1.27);
      arp([pitch*.75,pitch,pitch*1.48],.087,{delay:.055,type,dur:.235,vol:.145});
    },
    bossSummon(family) {
      summonTimbres[family](1);
    },
    bossSplit({ stage }) {
      const pitch=stage===1?162:283;
      const power=stage===1?1:.8;
      impacts.slime(.97*power);
      drop(pitch,pitch*.6,.12,.19*power,'triangle');
      for(const delay of [.048,.086,.135]) {
        drop(pitch*2.35,pitch*1.12,.083,.137*power,'sine',delay);
      }
    },
    chestHit(hit) {
      const high=hit===1?1790:2430,body=hit===1?172:148;
      sweep(high,high*.53,.065+hit*.012,.16+hit*.06,0,1.45);
      drop(body,body*.44,.081+hit*.017,.13+hit*.045,'triangle');
      drop(560+hit*190,384+hit*67,.087,.07+hit*.027,'triangle',.024);
    },
    chestBreak() {
      // A close splitting crack, the weight of the box, then the loose latch.
      sweep(5630,2300,.055,.44,0,1.1);
      drop(153,47,.182,.37,'triangle');
      sweep(1760,480,.135,.32,.015,.76);
      sweep(3900,1870,.059,.25,.044,1.3);
      drop(1315,699,.092,.18,'triangle',.059);
      drop(853,460,.094,.12,'triangle',.102);
    },
    chestOpen() {
      sweep(1120,3380,.152,.24,0,1.1);
      drop(262,147,.132,.245,'triangle',.031);
      drop(990,558,.085,.12,'triangle',.048);
      bell(523.25,.19,.055,.14);
      bell(659.25,.226,.12,.132);
      bell(783.99,.27,.185,.127);
      bell(1046.5,.32,.25,.108);
      for(const [pitch,delay] of [[2240,.105],[2790,.174],[2490,.229]]) {
        bell(pitch,.086,delay,.071);
      }
    },
    chestReward(tier=0) {
      const interval=[1,1.06,1.14,1.23][tier];
      bell(392*interval,.22,0,.13);
      bell(587.33*interval,.27,.07,.13);
      bell(783.99*interval,.31,.14,.113);
    },
    bossFall({ family, pitch }) {
      const [low,high,type]=bossResonance[family];
      drop(112,43,.37,.212,'triangle');
      sweep(high,low*.68,.27,.22,0,.82);
      drop(pitch,pitch*.46,.32,.145,type,.058);
    },
    minionFall(family) {
      const [noisePitch,body]={bones:[2580,410],charm:[1600,498],holy:[2340,659],slime:[1110,219],
        armor:[3050,565],fire:[1870,158],spores:[1440,243]}[family];
      sweep(noisePitch,noisePitch*.49,.075,.17,0,1.35);
      drop(body,body*.53,.104,.09,'triangle',.013);
    },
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
    bossIntro(voice) {
      tone(73, 0.45, { type: 'sawtooth', end: 62, vol: 0.20 });
      if(voice) {
        const {family,pitch}=voice;
        const [low,high,type]=bossResonance[family];
        arp([pitch*.68,pitch,pitch*1.5],.105,{type,vol:.15,dur:.25});
        sweep(low,high,.32,.17,.08,.88);
      } else arp([146,196,293],.13,{vol:.19,dur:.22});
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
