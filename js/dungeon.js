// Booster Pack Dungeon — branching dungeon generation and run bookkeeping.
(function (G) {
  const BPD = (G.BPD = G.BPD || {});
  const CFG = BPD.CONFIG;

  // Layer templates: each entry lists node types to draw from for that column.
  const LAYERS = [
    { count: [2, 2], types: ['battle'], tier: 'easy' },
    { count: [2, 3], types: ['battle', 'battle', 'event'], tier: 'easy' },
    { count: [2, 3], types: ['treasure', 'battle', 'event'], tier: 'hard', must: 'treasure' },
    { count: [2, 3], types: ['battle', 'battle', 'event'], tier: 'hard' },
    { count: [2, 2], types: ['elite'], tier: 'elite' },
    { count: [2, 2], types: ['camp'] },
    { count: [2, 3], types: ['battle', 'treasure', 'event'], tier: 'hard', must: 'battle' },
    { count: [1, 1], types: ['boss'], tier: 'boss' },
  ];
  BPD.MAP_LAYERS = LAYERS.length;

  BPD.NODE_INFO = {
    battle: { name: 'Battle', text: 'Gold and XP.' },
    elite: { name: 'Elite', text: 'Harder fight. More gold and XP, and drops a pack.' },
    treasure: { name: 'Treasure', text: 'Gold and a blessing for this run.' },
    camp: { name: 'Campfire', text: 'Heal 35%, or +8 Max HP for this run.' },
    event: { name: 'Mystery', text: 'A random event with a choice.' },
    boss: { name: 'Boss', text: 'Big gold and XP, plus bonus packs.' },
  };

  function lanesFor(n, r) {
    if (n >= 3) return [0, 1, 2];
    if (n === 1) return [1];
    return BPD.pick([[0, 1], [1, 2], [0, 2]], r);
  }

  BPD.generateMap = function (r, difficulty) {
    const layers = [];
    const usedGroups = new Set();
    const usedEvents = new Set();
    const groupFor = (tier) => {
      const pool = BPD.ENCOUNTERS[tier];
      let options = pool.filter((g) => !usedGroups.has(tier + ':' + g.join(',')));
      if (!options.length) options = pool;
      const g = BPD.pick(options, r);
      usedGroups.add(tier + ':' + g.join(','));
      return g.slice();
    };
    const eventFor = () => {
      const ids = Object.keys(BPD.EVENTS);
      let opts = ids.filter((id) => !usedEvents.has(id));
      if (!opts.length) opts = ids;
      const id = BPD.pick(opts, r);
      usedEvents.add(id);
      return id;
    };
    LAYERS.forEach((tpl, li) => {
      const n = BPD.randInt(tpl.count[0], tpl.count[1], r);
      const lanes = lanesFor(n, r);
      let types = lanes.map(() => BPD.pick(tpl.types, r));
      if (tpl.must && !types.includes(tpl.must)) types[Math.floor(r() * types.length)] = tpl.must;
      // Avoid a column of only events.
      if (types.every((t) => t === 'event') && tpl.types.includes('battle')) types[0] = 'battle';
      const nodes = lanes.map((lane, i) => {
        const type = types[i];
        const node = { id: li + '-' + lane, layer: li, lane, type, next: [], visited: false };
        if (type === 'battle') node.group = groupFor(tpl.tier);
        if (type === 'elite') node.group = groupFor('elite');
        if (type === 'boss') node.group = groupFor('boss');
        if (type === 'event') node.event = eventFor();
        return node;
      });
      layers.push(nodes);
    });
    // Connect columns: each node links to neighbours within one lane; guarantee in/out edges.
    for (let li = 0; li < layers.length - 1; li++) {
      const cur = layers[li], nxt = layers[li + 1];
      for (const a of cur) {
        a.next = nxt.filter((b) => Math.abs(b.lane - a.lane) <= 1).map((b) => b.id);
        if (!a.next.length) {
          const near = nxt.slice().sort((x, y) => Math.abs(x.lane - a.lane) - Math.abs(y.lane - a.lane))[0];
          a.next.push(near.id);
        }
      }
      for (const b of nxt) {
        if (!cur.some((a) => a.next.includes(b.id))) {
          const near = cur.slice().sort((x, y) => Math.abs(x.lane - b.lane) - Math.abs(y.lane - b.lane))[0];
          near.next.push(b.id);
        }
      }
    }
    return { layers, difficulty };
  };

  BPD.mapNode = (run, id) => {
    for (const layer of run.map.layers) for (const n of layer) if (n.id === id) return n;
    return null;
  };
  BPD.availableNodes = function (run) {
    if (!run.pos) return run.map.layers[0].slice();
    const cur = BPD.mapNode(run, run.pos);
    return cur.next.map((id) => BPD.mapNode(run, id));
  };

  BPD.newRun = function (p, difficulty, seed) {
    seed = seed == null ? BPD.randSeed() : seed;
    const rng = { seed };
    const r = () => BPD.rngNext(rng);
    const map = BPD.generateMap(r, difficulty);
    return {
      seed, rng, difficulty,
      deck: p.deck.slice(),
      hero: { hp: CFG.playerMaxHp, maxHp: CFG.playerMaxHp, blessings: [] },
      map, pos: null, path: [],
      earned: { gold: 0, xp: 0, packs: 0 },
      cleared: 0,
      combat: null,
      pending: null, // { kind:'reward'|'treasure'|'camp'|'event'|'victory'|'defeat', ... }
      startedAt: Date.now(),
    };
  };

  BPD.runRng = (run) => () => BPD.rngNext(run.rng);

  // Grants an encounter's reward to the persistent profile immediately (kept even if the run is lost).
  BPD.encounterReward = function (p, run, kind) {
    const base = BPD.REWARDS[kind];
    const d = BPD.DIFFICULTIES[run.difficulty];
    const r = BPD.runRng(run);
    let gold = BPD.randInt(base.gold[0], base.gold[1], r) * d.reward;
    if ((kind === 'battle' || kind === 'elite' || kind === 'boss') && run.hero.blessings.includes('lucky_clover')) gold *= 1.3;
    gold = Math.round(gold);
    const xp = Math.round(base.xp * d.reward);
    const lv = BPD.grant(p, gold, xp);
    run.earned.gold += gold + lv.bonusGold;
    run.earned.xp += xp;
    p.stats.encounters++;
    return { gold, xp, level: lv };
  };

  BPD.enterNode = function (p, run, id) {
    const avail = BPD.availableNodes(run);
    const node = avail.find((n) => n.id === id);
    if (!node) return null;
    node.visited = true;
    run.pos = id;
    run.path.push(id);
    const r = BPD.runRng(run);
    if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
      run.combat = BPD.startCombat({
        deck: run.deck, hero: run.hero, group: node.group, difficulty: run.difficulty,
        seed: (r() * 4294967296) >>> 0, kind: node.type,
      });
      run.pending = { kind: 'combat', node: id };
    } else if (node.type === 'treasure') {
      const owned = run.hero.blessings;
      const pool = BPD.shuffle(Object.keys(BPD.BLESSINGS).filter((b) => !owned.includes(b)), r);
      run.pending = { kind: 'treasure', node: id, choices: pool.slice(0, 2), reward: BPD.encounterReward(p, run, 'treasure') };
    } else if (node.type === 'camp') {
      run.pending = { kind: 'camp', node: id };
    } else if (node.type === 'event') {
      run.pending = { kind: 'event', node: id, event: node.event };
    }
    return node;
  };

  BPD.addBlessing = function (run, id) {
    if (!id || run.hero.blessings.includes(id)) return;
    run.hero.blessings.push(id);
    if (id === 'heartstone') { run.hero.maxHp += 10; run.hero.hp = Math.min(run.hero.maxHp, run.hero.hp + 10); }
  };

  BPD.campAction = function (p, run, action) {
    const h = run.hero;
    let msg;
    if (action === 'rest') {
      const heal = Math.min(h.maxHp - h.hp, Math.round(h.maxHp * 0.35));
      h.hp += heal;
      msg = 'Healed ' + heal + ' HP.';
    } else {
      h.maxHp += 8; h.hp += 8;
      msg = '+8 Max HP for this run.';
    }
    const rew = BPD.encounterReward(p, run, 'camp');
    run.cleared++;
    run.pending = null;
    return { msg, reward: rew };
  };

  BPD.eventAction = function (p, run, option) {
    const ev = run.pending && run.pending.event;
    const h = run.hero;
    const r = BPD.runRng(run);
    let msg = '';
    let bonusGold = 0, bonusXp = 0;
    const hurt = (n) => { h.hp = Math.max(1, h.hp - n); };
    const heal = (n) => { const x = Math.min(n, h.maxHp - h.hp); h.hp += x; return x; };
    if (ev === 'well') {
      if (option === 'toss') {
        if (p.gold < 20) return { msg: 'You do not have 20 gold.', fail: true };
        p.gold -= 20; msg = 'Healed ' + heal(18) + ' HP.';
      } else if (option === 'fish') { hurt(5); bonusGold = 25; msg = '-5 HP, +25 gold.'; }
    } else if (ev === 'shrine') {
      if (option === 'pray') {
        hurt(7);
        const pool = Object.keys(BPD.BLESSINGS).filter((b) => !h.blessings.includes(b));
        const b = pool.length ? BPD.pick(pool, r) : null;
        if (b) { BPD.addBlessing(run, b); msg = '-7 HP. ' + BPD.BLESSINGS[b].name + ': ' + BPD.BLESSINGS[b].text; }
        else msg = '-7 HP. No blessings left.';
      }
    } else if (ev === 'satchel') {
      if (option === 'open') { bonusGold = 30; bonusXp = 10; msg = '+30 gold, +10 XP.'; }
      else msg = 'Healed ' + heal(8) + ' HP.';
    } else if (ev === 'mushrooms') {
      if (option === 'eat') {
        if (r() < 0.5) msg = 'Healed ' + heal(15) + ' HP.';
        else { hurt(5); BPD.addBlessing(run, 'war_band'); msg = '-5 HP. Gained War Band: +1 Strength each fight.'; }
      }
    }
    const rew = BPD.encounterReward(p, run, 'event');
    if (bonusGold || bonusXp) {
      const lv = BPD.grant(p, bonusGold, bonusXp);
      run.earned.gold += bonusGold + lv.bonusGold; run.earned.xp += bonusXp;
      if (lv.levelAfter > rew.level.levelAfter) { rew.level.levelAfter = lv.levelAfter; rew.level.unlocks.push(...lv.unlocks); rew.level.rewards.push(...lv.rewards); rew.level.bonusGold += lv.bonusGold; }
      rew.level.xpAfter = lv.xpAfter;
      rew.gold += bonusGold; rew.xp += bonusXp;
    }
    run.cleared++;
    run.pending = null;
    return { msg, reward: rew };
  };

  // Bonus packs for beating the boss: 1 on Normal, 2 on Hard, 3 on Nightmare.
  BPD.victoryPacks = (run) => 1 + run.difficulty;

  BPD.treasureChoose = function (p, run, blessing) {
    BPD.addBlessing(run, blessing);
    run.cleared++;
    run.pending = null;
  };

  // Called when a fight ends. Returns { result, reward } and updates the run.
  BPD.finishCombat = function (p, run) {
    const s = run.combat;
    const node = BPD.mapNode(run, run.pos);
    if (s.result === 'won') {
      run.hero.hp = s.player.hp;
      const reward = BPD.encounterReward(p, run, node.type);
      run.cleared++;
      run.combat = null;
      if (node.type === 'elite') {
        const open = BPD.PACK_ORDER.filter((id) => BPD.isPackUnlocked(p, id));
        const pack = BPD.pick(open, BPD.runRng(run));
        p.packs[pack] = (p.packs[pack] || 0) + 1;
        run.earned.packs++;
        reward.pack = pack;
      }
      if (node.type === 'boss') {
        p.bossWins[run.difficulty] = (p.bossWins[run.difficulty] || 0) + 1;
        p.stats.wins++;
        run.pending = { kind: 'victory', reward, packs: BPD.victoryPacks(run) };
      } else run.pending = { kind: 'reward', reward, nodeType: node.type };
      return { result: 'won', reward };
    }
    run.hero.hp = 0;
    run.combat = null;
    run.pending = { kind: 'defeat' };
    return { result: 'lost' };
  };

  // Simple heuristic autoplayer used by tests and the balance simulator.
  BPD.autoPlayTurn = function (s) {
    let guard = 30;
    while (s.phase === 'player' && guard-- > 0) {
      const enemies = BPD.aliveEnemies(s);
      if (!enemies.length) break;
      let incoming = 0;
      for (const e of enemies) {
        const info = BPD.intentInfo(s, e);
        if (info) for (const part of info.parts) if (part.kind === 'attack') incoming += part.dmg * part.hits;
      }
      const needBlock = incoming - s.player.block;
      const target = enemies.slice().sort((a, b) => a.hp - b.hp)[0];
      let best = null, bestScore = -1;
      for (const inst of s.hand) {
        const def = BPD.CARDS[inst.id];
        if (def.cost > s.player.energy) continue;
        let score = 1;
        const t = def.text;
        if (def.type === 'power') score = 9;
        if (/Charge/.test(t) && def.type === 'skill') score = 7;
        if (/Block/.test(t) && def.type === 'skill') score = needBlock > 0 ? 6 + Math.min(needBlock, 10) / 2 : 2;
        if (def.type === 'attack') score = 4 + (enemies.length > 1 && def.target === 'all' ? 3 : 0);
        if (def.id === 'counterstrike' && s.player.block < 6) score = 0.5;
        if (def.id === 'siphon_venom' && (target.statuses.poison || 0) < 4) score = 0.5;
        if (def.id === 'catalyst' && (target.statuses.poison || 0) < 5) score = 0.5;
        if (def.id === 'overheat' && s.player.hp < 12) score = 0;
        if (def.cost === 0) score += 0.5;
        if (score > bestScore) { bestScore = score; best = inst; }
      }
      if (!best || bestScore <= 0) break;
      const res = BPD.playCard(s, best.uid, target.uid);
      if (!res.ok) break;
    }
    if (s.phase === 'player') BPD.endPlayerTurn(s);
    if (s.phase === 'enemy') BPD.runEnemyPhase(s);
  };
})(typeof window !== 'undefined' ? window : globalThis);
