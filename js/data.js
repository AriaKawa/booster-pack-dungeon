// Booster Pack Dungeon — game data (cards, packs, enemies, encounters, blessings, tuning).
(function (G) {
  const BPD = (G.BPD = G.BPD || {});

  BPD.CONFIG = {
    deckSize: 12,
    maxCopies: 2,
    energyPerTurn: 3,
    handSize: 5,
    playerMaxHp: 60,
    packCost: 100,
    freePacks: 3,
    pityThreshold: 8, // the 8th consecutive pack without Epic+ guarantees one
    shardsPerDupe: { common: 5, rare: 15, epic: 40, legendary: 120 },
    craftCost: { common: 30, rare: 90, epic: 220, legendary: 520 },
    // Odds for the four normal slots, then the guaranteed Rare-or-better slot.
    slotOdds: { common: 0.69, rare: 0.25, epic: 0.05, legendary: 0.01 },
    guaranteedOdds: { rare: 0.85, epic: 0.12, legendary: 0.03 },
    pityOdds: { epic: 0.85, legendary: 0.15 },
    levelUpGold: 40,
  };

  BPD.RARITIES = ['common', 'rare', 'epic', 'legendary'];
  BPD.RARITY_INFO = {
    common: { name: 'Common', color: '#b3abbb', rank: 0 },
    rare: { name: 'Rare', color: '#4c9be0', rank: 1 },
    epic: { name: 'Epic', color: '#b166e8', rank: 2 },
    legendary: { name: 'Legendary', color: '#f5c447', rank: 3 },
  };

  BPD.PACKS = {
    bulwark: {
      id: 'bulwark', name: 'Bulwark Pack', unlockLevel: 1, emblem: 'shield',
      color: '#4c80c9', dark: '#263f73', light: '#a2d8ec',
      tagline: 'Defense & counterattacks', blurb: 'Stack Block, grow Thorns, and turn your armor into damage.',
    },
    blight: {
      id: 'blight', name: 'Blight Pack', unlockLevel: 3, emblem: 'drop',
      color: '#5fa047', dark: '#1e3b2c', light: '#c4e86a',
      tagline: 'Poison & attrition', blurb: 'Pile on Poison that ticks every turn, weaken foes, outlast them.',
    },
    ember: {
      id: 'ember', name: 'Ember Pack', unlockLevel: 5, emblem: 'flame',
      color: '#e0603e', dark: '#7a2230', light: '#f5c447',
      tagline: 'Explosive damage', blurb: 'Build Charge, crack enemies open with Vulnerable, then blow up.',
    },
  };
  BPD.PACK_ORDER = ['bulwark', 'blight', 'ember'];

  // Status / keyword help shown in tooltips everywhere.
  BPD.KEYWORDS = {
    block: { name: 'Block', icon: 'shield', text: 'Absorbs attack damage. Expires at the start of your next turn.' },
    poison: { name: 'Poison', icon: 'drop', text: 'At the start of its turn, lose HP equal to Poison (ignores Block), then Poison drops by 1.' },
    thorns: { name: 'Thorns', icon: 'thorns', text: 'Whenever an attack hits, the attacker takes this much damage. Lasts the whole fight.' },
    weak: { name: 'Weak', icon: 'down', text: 'Deals 25% less attack damage. Lasts this many turns.' },
    vulnerable: { name: 'Vulnerable', icon: 'crack', text: 'Takes 50% more attack damage. Lasts this many turns.' },
    strength: { name: 'Strength', icon: 'up', text: 'Each attack hit deals this much extra damage.' },
    charge: { name: 'Charge', icon: 'spark', text: 'Your next Attack card adds Charge to each hit, then Charge is spent.' },
    bastion: { name: 'Bastion', icon: 'tower', text: 'Your Block no longer expires between turns.' },
    thornmail: { name: 'Thornmail', icon: 'thorns', text: 'Gain this much Block at the start of each turn.' },
    rot: { name: 'Creeping Rot', icon: 'mushroom', text: 'At the start of your turn, apply this much Poison to ALL enemies.' },
    verdant: { name: 'Verdant Plague', icon: 'vine', text: 'Enemy Poison no longer decreases each turn.' },
    fade: { name: 'Fade', icon: 'star', text: 'After playing, this card leaves your deck for the rest of the fight.' },
    power: { name: 'Power', icon: 'star', text: 'A lasting effect for this fight. Powers Fade once played.' },
  };

  // ---- Cards -------------------------------------------------------------
  // play(c) receives a combat context (see combat.js). Text is shown verbatim.
  const C = [];
  const card = (o) => C.push(o);

  // BULWARK — defense & counterattacks
  card({ id: 'shield_bash', name: 'Shield Bash', set: 'bulwark', rarity: 'common', cost: 1, type: 'attack', target: 'enemy',
    text: 'Deal {6} damage. If you have Block, deal 3 more.', bonus: (p) => (p.block > 0 ? 3 : 0), keys: ['block'],
    play: (c) => c.attack(c.target, 6 + (c.p.block > 0 ? 3 : 0)), art: { bg: 'bulwark', icons: [['shield', 6, 4], ['spark', 18, 2]] } });
  card({ id: 'raise_shield', name: 'Raise Shield', set: 'bulwark', rarity: 'common', cost: 1, type: 'skill', target: 'self',
    text: 'Gain 6 Block.', keys: ['block'],
    play: (c) => c.block(6), art: { bg: 'bulwark', icons: [['shield', 10, 3]] } });
  card({ id: 'riposte', name: 'Riposte', set: 'bulwark', rarity: 'common', cost: 1, type: 'skill', target: 'self',
    text: 'Gain 4 Block. Gain 1 Thorns.', keys: ['block', 'thorns'],
    play: (c) => { c.block(4); c.self('thorns', 1); }, art: { bg: 'bulwark', icons: [['thorns', 3, 4], ['sword', 16, 3]] } });
  card({ id: 'counterstrike', name: 'Counterstrike', set: 'bulwark', rarity: 'rare', cost: 1, type: 'attack', target: 'enemy',
    text: 'Deal damage equal to your Block.', keys: ['block'], live: (p) => p.block,
    play: (c) => c.attack(c.target, c.p.block), art: { bg: 'bulwark', icons: [['shield', 4, 4], ['sword', 15, 2]] } });
  card({ id: 'hold_the_line', name: 'Hold the Line', set: 'bulwark', rarity: 'rare', cost: 2, type: 'skill', target: 'self',
    text: 'Gain 13 Block. Draw 1 card.', keys: ['block'],
    play: (c) => { c.block(13); c.draw(1); }, art: { bg: 'bulwark', icons: [['shield', 3, 5], ['shield', 17, 5], ['shield', 10, 2]] } });
  card({ id: 'iron_bastion', name: 'Iron Bastion', set: 'bulwark', rarity: 'epic', cost: 2, type: 'power', target: 'self',
    text: 'Power: Your Block no longer expires between turns. Gain 5 Block.', keys: ['bastion', 'power'],
    play: (c) => { c.self('bastion', 1); c.block(5); }, art: { bg: 'bulwark', icons: [['tower', 10, 3]], fx: 'glow' } });
  card({ id: 'thornmail', name: 'Thornmail', set: 'bulwark', rarity: 'epic', cost: 1, type: 'power', target: 'self',
    text: 'Power: Gain 3 Thorns. At the start of each turn, gain 3 Block.', keys: ['thorns', 'thornmail', 'power'],
    play: (c) => { c.self('thorns', 3); c.self('thornmail', 3); }, art: { bg: 'bulwark', icons: [['thorns', 4, 4], ['thorns', 16, 4]], fx: 'glow' } });
  card({ id: 'aegis_of_dawn', name: 'Aegis of Dawn', set: 'bulwark', rarity: 'legendary', cost: 2, type: 'attack', target: 'all',
    text: 'Gain 10 Block. Then deal damage equal to your Block to ALL enemies.', keys: ['block'], live: (p) => p.block + 10,
    play: (c) => { c.block(10); c.attackAll(c.p.block); }, art: { bg: 'bulwark', icons: [['sun', 10, 1], ['shield', 10, 5]], fx: 'rays' } });

  // BLIGHT — poison & attrition
  card({ id: 'toxic_dart', name: 'Toxic Dart', set: 'blight', rarity: 'common', cost: 1, type: 'attack', target: 'enemy',
    text: 'Deal {3} damage. Apply 3 Poison.', keys: ['poison'],
    play: (c) => { c.attack(c.target, 3); c.apply(c.target, 'poison', 3); }, art: { bg: 'blight', icons: [['dart', 6, 3], ['drop', 19, 5]] } });
  card({ id: 'mire_ward', name: 'Mire Ward', set: 'blight', rarity: 'common', cost: 1, type: 'skill', target: 'enemy',
    text: 'Gain 5 Block. Apply 2 Poison.', keys: ['block', 'poison'],
    play: (c) => { c.block(5); c.apply(c.target, 'poison', 2); }, art: { bg: 'blight', icons: [['shield', 5, 4], ['drop', 17, 4]] } });
  card({ id: 'wilt', name: 'Wilt', set: 'blight', rarity: 'common', cost: 0, type: 'skill', target: 'enemy',
    text: 'Apply 2 Weak. Draw 1 card.', keys: ['weak'],
    play: (c) => { c.apply(c.target, 'weak', 2); c.draw(1); }, art: { bg: 'blight', icons: [['vine', 10, 3]] } });
  card({ id: 'plague_cloud', name: 'Plague Cloud', set: 'blight', rarity: 'rare', cost: 2, type: 'skill', target: 'all',
    text: 'Apply 6 Poison to ALL enemies.', keys: ['poison'],
    play: (c) => c.applyAll('poison', 6), art: { bg: 'blight', icons: [['cloud', 10, 2], ['drop', 4, 8], ['drop', 17, 8]] } });
  card({ id: 'siphon_venom', name: 'Siphon Venom', set: 'blight', rarity: 'rare', cost: 1, type: 'attack', target: 'enemy',
    text: "Deal damage equal to the target's Poison. Heal 3 HP.", keys: ['poison'], live: (p, t) => (t ? t.statuses.poison || 0 : null),
    play: (c) => { c.attack(c.target, c.target ? c.target.statuses.poison || 0 : 0); c.heal(3); }, art: { bg: 'blight', icons: [['heart', 5, 4], ['drop', 17, 4]] } });
  card({ id: 'creeping_rot', name: 'Creeping Rot', set: 'blight', rarity: 'epic', cost: 1, type: 'power', target: 'self',
    text: 'Power: At the start of your turn, apply 2 Poison to ALL enemies.', keys: ['rot', 'poison', 'power'],
    play: (c) => c.self('rot', 2), art: { bg: 'blight', icons: [['mushroom', 4, 4], ['mushroom', 16, 5]], fx: 'glow' } });
  card({ id: 'catalyst', name: 'Catalyst', set: 'blight', rarity: 'epic', cost: 1, type: 'skill', target: 'enemy', fade: true,
    text: "Double the target's Poison. Fade.", keys: ['poison', 'fade'],
    play: (c) => { if (c.target) c.apply(c.target, 'poison', c.target.statuses.poison || 0); }, art: { bg: 'blight', icons: [['vial', 10, 3]], fx: 'glow' } });
  card({ id: 'verdant_plague', name: 'Verdant Plague', set: 'blight', rarity: 'legendary', cost: 2, type: 'power', target: 'all',
    text: 'Power: Enemy Poison no longer decreases. Apply 4 Poison to ALL enemies.', keys: ['verdant', 'poison', 'power'],
    play: (c) => { c.self('verdant', 1); c.applyAll('poison', 4); }, art: { bg: 'blight', icons: [['skull', 10, 2], ['vine', 2, 6], ['vine', 18, 6]], fx: 'rays' } });

  // EMBER — explosive damage
  card({ id: 'spark', name: 'Spark', set: 'ember', rarity: 'common', cost: 1, type: 'attack', target: 'enemy',
    text: 'Deal {7} damage.', keys: [],
    play: (c) => c.attack(c.target, 7), art: { bg: 'ember', icons: [['spark', 10, 3]] } });
  card({ id: 'kindle', name: 'Kindle', set: 'ember', rarity: 'common', cost: 0, type: 'skill', target: 'self',
    text: 'Gain 3 Charge.', keys: ['charge'],
    play: (c) => c.self('charge', 3), art: { bg: 'ember', icons: [['flame', 10, 4]] } });
  card({ id: 'cinder_toss', name: 'Cinder Toss', set: 'ember', rarity: 'common', cost: 1, type: 'attack', target: 'all',
    text: 'Deal {6} damage to ALL enemies.', keys: [],
    play: (c) => c.attackAll(6), art: { bg: 'ember', icons: [['flame', 3, 5], ['flame', 17, 5], ['flame', 10, 1]] } });
  card({ id: 'flashpoint', name: 'Flashpoint', set: 'ember', rarity: 'rare', cost: 1, type: 'attack', target: 'enemy',
    text: 'Deal {5} damage. Apply 2 Vulnerable.', keys: ['vulnerable'],
    play: (c) => { c.attack(c.target, 5); c.apply(c.target, 'vulnerable', 2); }, art: { bg: 'ember', icons: [['bolt', 10, 3]] } });
  card({ id: 'overheat', name: 'Overheat', set: 'ember', rarity: 'rare', cost: 0, type: 'skill', target: 'self',
    text: 'Gain 6 Charge. Draw 1 card. Lose 2 HP.', keys: ['charge'],
    play: (c) => { c.self('charge', 6); c.draw(1); c.loseHp(2); }, art: { bg: 'ember', icons: [['heart', 4, 4], ['flame', 16, 3]] } });
  card({ id: 'detonate', name: 'Detonate', set: 'ember', rarity: 'epic', cost: 2, type: 'attack', target: 'enemy',
    text: 'Deal {12} damage. Charge counts triple.', keys: ['charge'], chargeMult: 3,
    play: (c) => c.attack(c.target, 12, { chargeMult: 3 }), art: { bg: 'ember', icons: [['bomb', 10, 3]], fx: 'glow' } });
  card({ id: 'wildfire', name: 'Wildfire', set: 'ember', rarity: 'epic', cost: 2, type: 'attack', target: 'all',
    text: 'Deal {6} damage to ALL enemies twice.', keys: [],
    play: (c) => { c.attackAll(6); c.attackAll(6); }, art: { bg: 'ember', icons: [['flame', 2, 3], ['flame', 10, 2], ['flame', 18, 3]], fx: 'glow' } });
  card({ id: 'supernova', name: 'Supernova', set: 'ember', rarity: 'legendary', cost: 3, type: 'attack', target: 'all', fade: true,
    text: 'Deal {28} damage to ALL enemies. Fade.', keys: ['fade'],
    play: (c) => c.attackAll(28), art: { bg: 'ember', icons: [['star', 10, 2]], fx: 'rays' } });

  BPD.CARDS = {};
  BPD.CARD_ORDER = [];
  for (const def of C) { BPD.CARDS[def.id] = def; BPD.CARD_ORDER.push(def.id); }

  // The starter deck owns two commons from each pack, so every pack still has a common to discover.
  BPD.STARTER_DECK = ['shield_bash', 'shield_bash', 'raise_shield', 'raise_shield', 'toxic_dart', 'toxic_dart',
    'mire_ward', 'mire_ward', 'spark', 'spark', 'kindle', 'kindle'];

  // ---- Enemies -------------------------------------------------------------
  // Each move: { name, attack:[dmg,hits], block, buff:{status:n} (self), allyBuff, debuff:{status:n} (on player),
  //              heal (allies), summon:[ids], text } — executed in that order.
  BPD.ENEMIES = {
    cave_rat: {
      name: 'Cave Rat', hp: [12, 15], sprite: 'rat', scale: 6,
      desc: 'Fast and scrappy. Its gnawing leaves you Weak.',
      moves: {
        bite: { name: 'Bite', attack: [5, 1] },
        gnaw: { name: 'Gnaw', attack: [3, 1], debuff: { weak: 1 } },
      },
      ai: (e, s, r) => (e.ai.last === 'gnaw' || r() < 0.6 ? 'bite' : 'gnaw'),
    },
    bog_slime: {
      name: 'Bog Slime', hp: [20, 24], sprite: 'slime', scale: 6,
      desc: 'Spits Poison and hardens its jelly.',
      moves: {
        spit: { name: 'Acid Spit', attack: [3, 1], debuff: { poison: 3 } },
        slam: { name: 'Slam', attack: [8, 1] },
        harden: { name: 'Harden', block: 8 },
      },
      ai: (e, s, r) => { const seq = ['spit', 'slam', 'harden']; if (e.ai.step === 0) return r() < 0.5 ? 'spit' : 'slam'; const opts = seq.filter((m) => m !== e.ai.last); return opts[Math.floor(r() * opts.length)]; },
    },
    skeleton: {
      name: 'Skeleton Guard', hp: [24, 28], sprite: 'skeleton', scale: 6,
      desc: 'Steady. Alternates a heavy slash with a shield bash.',
      moves: {
        slash: { name: 'Rusty Slash', attack: [9, 1] },
        wall: { name: 'Bone Wall', attack: [4, 1], block: 8 },
      },
      ai: (e) => (e.ai.step % 2 === 0 ? 'slash' : 'wall'),
    },
    fungal_shaman: {
      name: 'Fungal Shaman', hp: [20, 23], sprite: 'shaman', scale: 6,
      desc: 'Supports allies: heals them and grants Strength.',
      moves: {
        spores: { name: 'Spore Chant', allyBuff: { strength: 2 } },
        mend: { name: 'Mending Moss', heal: 7 },
        bolt: { name: 'Spore Bolt', attack: [5, 1], debuff: { poison: 2 } },
      },
      ai: (e, s, r) => {
        const allies = s.enemies.filter((x) => !x.dead);
        const hurt = allies.some((x) => x.hp < x.maxHp * 0.6);
        if (hurt && e.ai.last !== 'mend') return 'mend';
        if (e.ai.last === 'spores' || allies.length === 1) return r() < 0.7 ? 'bolt' : 'spores';
        return r() < 0.55 ? 'spores' : 'bolt';
      },
    },
    ember_imp: {
      name: 'Ember Imp', hp: [15, 18], sprite: 'imp', scale: 6,
      desc: 'Pattern: Flurry, then Stoke, then a big Fireball. Kill it before it fires!',
      moves: {
        flurry: { name: 'Claw Flurry', attack: [2, 3] },
        stoke: { name: 'Stoke Flames', block: 4, text: 'Charging a Fireball!' },
        fireball: { name: 'Fireball', attack: [13, 1] },
      },
      ai: (e) => ['flurry', 'stoke', 'fireball'][e.ai.step % 3],
    },
    crypt_knight: {
      name: 'Crypt Knight', hp: [60, 64], sprite: 'knight', scale: 7, elite: true,
      desc: 'Elite. Fortifies, cleaves, then lands a Crushing Blow that leaves you Vulnerable.',
      moves: {
        fortify: { name: 'Fortify', block: 12, buff: { strength: 2 } },
        cleave: { name: 'Cleave', attack: [11, 1] },
        crush: { name: 'Crushing Blow', attack: [17, 1], debuff: { vulnerable: 1 } },
      },
      ai: (e) => ['cleave', 'fortify', 'crush', 'cleave'][e.ai.step % 4],
    },
    // ---- Bosses ----
    hollow_king: {
      name: 'The Hollow King', hp: [95, 95], sprite: 'king', scale: 7, boss: true,
      desc: 'Boss. Phase 1: Decree, Sweep, Execution. At half HP he raises a Skeleton Guard and fights in a frenzy.',
      phaseAt: 0.5,
      phaseText: 'RISE, MY GUARD!',
      onPhase: (e, c) => { c.enemyBlock(e, 12); c.summon(['skeleton']); },
      moves: {
        decree: { name: 'Royal Decree', block: 10, buff: { strength: 1 }, debuff: { weak: 1 } },
        sweep: { name: 'Sweeping Cleave', attack: [10, 1] },
        execute: { name: 'Execution', attack: [16, 1] },
        rend: { name: 'Soul Rend', attack: [6, 2], debuff: { weak: 1 } },
        frenzy: { name: 'Hollow Frenzy', attack: [4, 3] },
      },
      ai: (e) => e.ai.phase === 1
        ? ['sweep', 'decree', 'execute'][e.ai.step % 3]
        : ['rend', 'frenzy', 'execute'][e.ai.pstep % 3],
    },
    brood_matriarch: {
      name: 'Brood Matriarch', hp: [100, 100], sprite: 'spider', scale: 7, boss: true,
      desc: 'Boss. Lays rat swarms and sprays Poison. At half HP she molts: big Block and 2 Thorns.',
      phaseAt: 0.5,
      phaseText: 'THE MATRIARCH MOLTS!',
      onPhase: (e, c) => { c.enemyBlock(e, 15); c.enemyStatus(e, 'thorns', 2); },
      moves: {
        eggs: { name: 'Lay Eggs', summon: ['cave_rat', 'cave_rat'], block: 6 },
        spray: { name: 'Venom Spray', debuff: { poison: 3, weak: 1 } },
        fang: { name: 'Fang', attack: [12, 1] },
        frenzy: { name: 'Leg Frenzy', attack: [3, 3] },
        flood: { name: 'Venom Flood', attack: [5, 1], debuff: { poison: 4 } },
      },
      ai: (e, s) => {
        if (e.ai.phase === 1) {
          const allies = s.enemies.filter((x) => !x.dead && x !== e).length;
          const seq = ['eggs', 'fang', 'spray', 'fang'];
          let m = seq[e.ai.step % seq.length];
          if (m === 'eggs' && allies >= 2) m = 'spray';
          return m;
        }
        return ['frenzy', 'flood', 'fang'][e.ai.pstep % 3];
      },
    },
  };

  // Encounter pools. Groups are arrays of enemy ids.
  BPD.ENCOUNTERS = {
    easy: [['cave_rat', 'cave_rat'], ['bog_slime'], ['ember_imp'], ['skeleton'], ['cave_rat', 'bog_slime']],
    hard: [['bog_slime', 'cave_rat', 'cave_rat'], ['skeleton', 'cave_rat'], ['fungal_shaman', 'bog_slime'],
      ['ember_imp', 'ember_imp'], ['skeleton', 'ember_imp'], ['fungal_shaman', 'skeleton']],
    elite: [['crypt_knight'], ['fungal_shaman', 'skeleton', 'skeleton'], ['ember_imp', 'crypt_knight']],
    boss: [['hollow_king'], ['brood_matriarch']],
  };
  BPD.ELITE_NAMES = { 'crypt_knight': 'Crypt Knight', 'fungal_shaman,skeleton,skeleton': 'Bone Coven', 'ember_imp,crypt_knight': 'Burning Knight' };

  BPD.DIFFICULTIES = [
    { id: 0, name: 'Normal', hp: 1.05, dmg: 1.05, reward: 1.0, unlock: 'Always open', unlockLevel: 1 },
    { id: 1, name: 'Hard', hp: 1.25, dmg: 1.2, reward: 1.5, unlock: 'Reach level 4 or beat Normal', unlockLevel: 4 },
    { id: 2, name: 'Nightmare', hp: 1.45, dmg: 1.35, reward: 2.0, unlock: 'Reach level 6 or beat Hard', unlockLevel: 6 },
  ];

  // Base rewards per encounter type (before difficulty multiplier).
  BPD.REWARDS = {
    battle: { gold: [18, 26], xp: 20 },
    elite: { gold: [45, 55], xp: 45 },
    treasure: { gold: [30, 45], xp: 10 },
    camp: { gold: [0, 0], xp: 5 },
    event: { gold: [0, 0], xp: 10 },
    boss: { gold: [120, 120], xp: 120 },
  };

  // Temporary run-only blessings (from treasure chests and shrines).
  BPD.BLESSINGS = {
    iron_charm: { name: 'Iron Charm', icon: 'shield', text: 'Start each fight with 6 Block.' },
    ember_heart: { name: 'Ember Heart', icon: 'flame', text: 'Start each fight with 4 Charge.' },
    venom_gland: { name: 'Venom Gland', icon: 'drop', text: 'Start each fight by applying 3 Poison to ALL enemies.' },
    war_band: { name: 'War Band', icon: 'sword', text: 'Gain 1 Strength at the start of each fight.' },
    lucky_clover: { name: 'Lucky Clover', icon: 'star', text: '+30% gold from fights for the rest of this run.' },
    heartstone: { name: 'Heartstone', icon: 'heart', text: '+10 Max HP for this run and heal 10.' },
    swift_boots: { name: 'Swift Boots', icon: 'bolt', text: 'Draw 2 extra cards on the first turn of each fight.' },
  };

  BPD.EVENTS = {
    well: {
      name: 'Wishing Well', icon: 'well',
      text: 'A mossy well glimmers with old coins. A faint voice asks for an offering.',
      options: [
        { id: 'toss', label: 'Toss in 20 gold (heal 18 HP)', need: { gold: 20 } },
        { id: 'fish', label: 'Fish out coins (gain 25 gold, lose 5 HP)' },
        { id: 'leave', label: 'Walk away' },
      ],
    },
    shrine: {
      name: 'Thorned Shrine', icon: 'shrine',
      text: 'A shrine wrapped in black thorns hums with power. It wants blood.',
      options: [
        { id: 'pray', label: 'Offer blood (lose 7 HP, gain a random blessing)' },
        { id: 'leave', label: 'Leave it be' },
      ],
    },
    satchel: {
      name: 'Lost Satchel', icon: 'chest',
      text: 'A fallen delver left a satchel behind. Something rattles inside.',
      options: [
        { id: 'open', label: 'Take it (gain 30 gold and 10 XP)' },
        { id: 'bury', label: 'Bury the delver respectfully (heal 8 HP)' },
      ],
    },
    mushrooms: {
      name: 'Glowing Mushrooms', icon: 'mushroom',
      text: 'A ring of humming mushrooms. They smell... mostly edible.',
      options: [
        { id: 'eat', label: 'Eat one (50%: heal 15 HP, 50%: lose 5 HP and gain War Band)' },
        { id: 'leave', label: 'Not today' },
      ],
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
