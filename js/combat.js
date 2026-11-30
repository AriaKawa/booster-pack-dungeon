// Booster Pack Dungeon — turn-based card combat engine. State is plain JSON so fights can be saved.
(function (G) {
  const BPD = (G.BPD = G.BPD || {});
  const CFG = BPD.CONFIG;
  const DECAYING = ['weak', 'vulnerable'];

  const rnd = (s) => BPD.rngNext(s.rng);
  const alive = (s) => s.enemies.filter((e) => !e.dead);
  const ev = (s, type, data) => s.events.push(Object.assign({ type }, data || {}));
  const find = (s, uid) => (uid === 'player' ? s.player : s.enemies.find((e) => e.uid === uid));

  function makeEnemy(s, id, mods) {
    const def = BPD.ENEMIES[id];
    const r = () => rnd(s);
    const hp = Math.round(BPD.randInt(def.hp[0], def.hp[1], r) * mods.hp * (mods.eliteHp || 1));
    const e = {
      uid: 'e' + s.nextUid++, id, name: def.name, hp, maxHp: hp, block: 0, statuses: {}, dead: false,
      ai: { step: 0, pstep: 0, last: null, phase: 1 }, intent: null,
    };
    return e;
  }

  // ---- Setup -----------------------------------------------------------------
  BPD.startCombat = function (opts) {
    // opts: { deck:[ids], hero:{hp,maxHp,blessings:[]}, group:[enemyIds], difficulty, seed, kind }
    const diff = BPD.DIFFICULTIES[opts.difficulty || 0];
    const s = {
      v: 1, kind: opts.kind || 'battle', turn: 0, phase: 'player', result: null,
      rng: { seed: opts.seed >>> 0 }, nextUid: 1, events: [], log: [],
      mods: { hp: diff.hp, dmg: diff.dmg, eliteHp: opts.kind === 'elite' && opts.group.length > 1 ? 1.15 : 1 },
      player: { uid: 'player', name: 'Wren', hp: opts.hero.hp, maxHp: opts.hero.maxHp, block: 0, energy: 0, statuses: {} },
      enemies: [], draw: [], hand: [], discard: [], faded: [], played: 0,
      blessings: (opts.hero.blessings || []).slice(),
    };
    for (const id of opts.group) s.enemies.push(makeEnemy(s, id, s.mods));
    let n = 0;
    s.draw = BPD.shuffle(opts.deck.map((id) => ({ uid: 'c' + n++, id })), () => rnd(s));
    // Blessings that fire at fight start.
    const b = s.blessings;
    if (b.includes('iron_charm')) s.player.block += 6;
    if (b.includes('ember_heart')) addStatus(s, s.player, 'charge', 4);
    if (b.includes('war_band')) addStatus(s, s.player, 'strength', 1);
    if (b.includes('venom_gland')) for (const e of alive(s)) addStatus(s, e, 'poison', 3);
    for (const e of s.enemies) chooseIntent(s, e);
    startPlayerTurn(s, true);
    return s;
  };

  // ---- Status helpers --------------------------------------------------------
  function addStatus(s, unit, key, n) {
    if (!n) return;
    unit.statuses[key] = (unit.statuses[key] || 0) + n;
    if (unit.statuses[key] <= 0) delete unit.statuses[key];
    ev(s, 'status', { target: unit.uid, key, n });
  }
  BPD.statusOf = (unit, key) => unit.statuses[key] || 0;

  // Damage of one attack hit after Strength, Weak and Vulnerable.
  BPD.calcAttack = function (attacker, defender, base, extra) {
    let d = base + (attacker.statuses.strength || 0) + (extra || 0);
    if (attacker.statuses.weak) d = Math.floor(d * 0.75);
    if (defender && defender.statuses.vulnerable) d = Math.floor(d * 1.5);
    return Math.max(0, d);
  };

  function dealDamage(s, src, target, amount, opts) {
    // Applies damage through Block. opts.direct skips block (poison, self-damage).
    if (target.dead || amount <= 0) { if (!target.dead) ev(s, 'hit', { target: target.uid, amount: 0, blocked: 0 }); return 0; }
    let blocked = 0;
    if (!opts || !opts.direct) {
      blocked = Math.min(target.block, amount);
      target.block -= blocked;
      amount -= blocked;
    }
    target.hp = Math.max(0, target.hp - amount);
    ev(s, 'hit', { target: target.uid, amount, blocked, kind: (opts && opts.kind) || 'attack' });
    if (target.hp <= 0) kill(s, target);
    else if (target !== s.player) checkPhase(s, target);
    return amount;
  }

  function kill(s, unit) {
    if (unit === s.player) {
      ev(s, 'death', { target: 'player' });
      s.phase = 'over'; s.result = 'lost';
      return;
    }
    if (unit.dead) return;
    unit.dead = true; unit.block = 0; unit.intent = null;
    ev(s, 'death', { target: unit.uid });
    s.log.push(unit.name + ' is defeated.');
    // When a boss dies its summons crumble.
    if (BPD.ENEMIES[unit.id].boss) for (const e of alive(s)) { e.dead = true; e.hp = 0; ev(s, 'death', { target: e.uid }); }
    if (alive(s).length === 0 && s.result !== 'lost') { s.phase = 'over'; s.result = 'won'; }
  }

  function checkPhase(s, e) {
    const def = BPD.ENEMIES[e.id];
    if (!def.phaseAt || e.ai.phase !== 1 || e.hp > e.maxHp * def.phaseAt) return;
    e.ai.phase = 2; e.ai.pstep = 0;
    ev(s, 'phase', { target: e.uid, text: def.phaseText });
    s.log.push(def.name + ': ' + def.phaseText);
    def.onPhase(e, enemyCtx(s, e));
    chooseIntent(s, e);
  }

  function attackHit(s, attacker, target, base, extra) {
    if (target.dead || attacker.dead) return 0;
    const dmg = BPD.calcAttack(attacker, target, base, extra);
    const dealt = dealDamage(s, attacker, target, dmg, { kind: 'attack' });
    const thorns = target.statuses.thorns || 0;
    if (thorns > 0 && !attacker.dead && !target.dead) {
      ev(s, 'thorns', { target: attacker.uid, from: target.uid, amount: thorns });
      dealDamage(s, target, attacker, thorns, { kind: 'thorns' });
    }
    return dealt;
  }

  // ---- Player turn -----------------------------------------------------------
  function drawCards(s, n) {
    let drawn = 0;
    for (let i = 0; i < n; i++) {
      if (s.hand.length >= 10) break;
      if (s.draw.length === 0) {
        if (s.discard.length === 0) break;
        s.draw = BPD.shuffle(s.discard, () => rnd(s));
        s.discard = [];
        ev(s, 'shuffle', {});
      }
      s.hand.push(s.draw.pop());
      drawn++;
    }
    if (drawn) ev(s, 'draw', { n: drawn });
    return drawn;
  }
  BPD.drawCards = drawCards;

  function startPlayerTurn(s, first) {
    const p = s.player;
    s.turn++;
    s.phase = 'player';
    s.played = 0;
    if (!p.statuses.bastion) p.block = 0;
    // Player poison
    if (p.statuses.poison) {
      const n = p.statuses.poison;
      ev(s, 'poison', { target: 'player', amount: n });
      dealDamage(s, null, p, n, { direct: true, kind: 'poison' });
      p.statuses.poison = n - 1;
      if (p.statuses.poison <= 0) delete p.statuses.poison;
      if (s.result) return;
    }
    if (p.statuses.thornmail) { p.block += p.statuses.thornmail; ev(s, 'block', { target: 'player', amount: p.statuses.thornmail }); }
    if (p.statuses.rot) for (const e of alive(s)) addStatus(s, e, 'poison', p.statuses.rot);
    p.energy = CFG.energyPerTurn;
    let n = CFG.handSize;
    if (first && s.blessings.includes('swift_boots')) n += 2;
    drawCards(s, n);
    ev(s, 'turn', { who: 'player', turn: s.turn });
  }

  BPD.cardCost = (s, inst) => BPD.CARDS[inst.id].cost;
  BPD.canPlay = function (s, uid) {
    if (s.phase !== 'player') return { ok: false, reason: 'Not your turn' };
    const inst = s.hand.find((c) => c.uid === uid);
    if (!inst) return { ok: false, reason: 'Card not in hand' };
    const cost = BPD.cardCost(s, inst);
    if (cost > s.player.energy) return { ok: false, reason: 'Not enough energy (' + cost + ' needed)' };
    return { ok: true, def: BPD.CARDS[inst.id], inst };
  };
  BPD.needsTarget = (def) => def.target === 'enemy';

  function cardCtx(s, target) {
    const p = s.player;
    let chargeUsed = false;
    const ctx = {
      s, p, target,
      enemies: () => alive(s),
      attack(t, base, o) {
        o = o || {};
        if (!t || t.dead) t = alive(s)[0];
        if (!t) return 0;
        const extra = (p.statuses.charge || 0) * (o.chargeMult || 1);
        if (extra) chargeUsed = true;
        return attackHit(s, p, t, base, extra);
      },
      attackAll(base, o) {
        o = o || {};
        const extra = (p.statuses.charge || 0) * (o.chargeMult || 1);
        if (extra) chargeUsed = true;
        let total = 0;
        for (const e of alive(s)) total += attackHit(s, p, e, base, extra);
        return total;
      },
      block(n) { p.block += n; ev(s, 'block', { target: 'player', amount: n }); },
      apply(t, key, n) { if (!t || t.dead) t = alive(s)[0]; if (t) addStatus(s, t, key, n); },
      applyAll(key, n) { for (const e of alive(s)) addStatus(s, e, key, n); },
      self(key, n) { addStatus(s, p, key, n); },
      draw(n) { drawCards(s, n); },
      heal(n) { const h = Math.min(n, p.maxHp - p.hp); p.hp += h; ev(s, 'heal', { target: 'player', amount: h }); },
      loseHp(n) { dealDamage(s, null, p, n, { direct: true, kind: 'self' }); },
      spendCharge() { if (chargeUsed && p.statuses.charge) { ev(s, 'status', { target: 'player', key: 'charge', n: -p.statuses.charge }); delete p.statuses.charge; } },
    };
    return ctx;
  }

  BPD.playCard = function (s, uid, targetUid) {
    const chk = BPD.canPlay(s, uid);
    if (!chk.ok) return chk;
    const { def, inst } = chk;
    let target = null;
    if (def.target === 'enemy') {
      target = targetUid ? find(s, targetUid) : null;
      if (!target || target.dead || target === s.player) {
        const a = alive(s);
        if (a.length === 1) target = a[0];
        else return { ok: false, reason: 'Choose a target' };
      }
    }
    s.player.energy -= BPD.cardCost(s, inst);
    s.hand = s.hand.filter((c) => c.uid !== uid);
    s.played++;
    ev(s, 'play', { card: inst.id, uid, target: target ? target.uid : null });
    s.log.push('You play ' + def.name + (target ? ' on ' + target.name : '') + '.');
    const ctx = cardCtx(s, target);
    def.play(ctx);
    if (def.type === 'attack') ctx.spendCharge();
    if (def.fade || def.type === 'power') s.faded.push(inst);
    else s.discard.push(inst);
    return { ok: true };
  };

  BPD.endPlayerTurn = function (s) {
    if (s.phase !== 'player') return false;
    const p = s.player;
    s.discard.push(...s.hand);
    s.hand = [];
    for (const k of DECAYING) if (p.statuses[k]) { p.statuses[k]--; if (p.statuses[k] <= 0) delete p.statuses[k]; }
    s.phase = 'enemy';
    s.enemyQueue = alive(s).map((e) => e.uid);
    ev(s, 'turn', { who: 'enemy' });
    return true;
  };

  // ---- Enemy turn ------------------------------------------------------------
  function enemyCtx(s, e) {
    return {
      enemyBlock(t, n) { t.block += n; ev(s, 'block', { target: t.uid, amount: n }); },
      enemyStatus(t, key, n) { addStatus(s, t, key, n); },
      summon(ids) {
        for (const id of ids) {
          if (alive(s).length >= 4) break;
          const m = makeEnemy(s, id, Object.assign({}, s.mods, { eliteHp: 0.5 }));
          m.summoned = true;
          s.enemies.push(m);
          chooseIntent(s, m);
          ev(s, 'summon', { target: m.uid });
        }
      },
    };
  }

  function chooseIntent(s, e) {
    if (e.dead) return;
    const def = BPD.ENEMIES[e.id];
    const key = def.ai(e, s, () => rnd(s));
    const m = def.moves[key];
    e.intent = { key, name: m.name };
  }

  // The attack an enemy intends this turn, with modifiers, for display.
  BPD.intentInfo = function (s, e) {
    if (!e.intent) return null;
    const m = BPD.ENEMIES[e.id].moves[e.intent.key];
    const info = { name: m.name, parts: [], text: m.text || '' };
    if (m.attack) {
      const base = Math.round(m.attack[0] * s.mods.dmg);
      info.parts.push({ kind: 'attack', dmg: BPD.calcAttack(e, s.player, base), hits: m.attack[1] });
    }
    if (m.block) info.parts.push({ kind: 'block', n: m.block });
    if (m.buff) info.parts.push({ kind: 'buff', st: m.buff });
    if (m.allyBuff) info.parts.push({ kind: 'buff', st: m.allyBuff, allies: true });
    if (m.debuff) info.parts.push({ kind: 'debuff', st: m.debuff });
    if (m.heal) info.parts.push({ kind: 'heal', n: m.heal });
    if (m.summon) info.parts.push({ kind: 'summon', n: m.summon.length });
    return info;
  };

  // Begins an enemy's action: block resets, poison ticks. Returns false if it can't act.
  function enemyStartTurn(s, e) {
    e.block = 0;
    if (e.statuses.poison) {
      const n = e.statuses.poison;
      ev(s, 'poison', { target: e.uid, amount: n });
      dealDamage(s, null, e, n, { direct: true, kind: 'poison' });
      if (!s.player.statuses.verdant) { e.statuses.poison = n - 1; if (e.statuses.poison <= 0) delete e.statuses.poison; }
    }
    return !e.dead;
  }

  function enemyAct(s, e) {
    const def = BPD.ENEMIES[e.id];
    const m = def.moves[e.intent.key];
    const p = s.player;
    const c = enemyCtx(s, e);
    ev(s, 'act', { target: e.uid, name: m.name, attacking: Boolean(m.attack) });
    s.log.push(e.name + ' uses ' + m.name + '.');
    if (m.attack) {
      const base = Math.round(m.attack[0] * s.mods.dmg);
      for (let i = 0; i < m.attack[1]; i++) { if (s.result || e.dead) break; attackHit(s, e, p, base, 0); }
    }
    if (e.dead || s.result === 'lost') return;
    if (m.block) c.enemyBlock(e, m.block);
    if (m.buff) for (const k in m.buff) addStatus(s, e, k, m.buff[k]);
    if (m.allyBuff) for (const a of alive(s)) for (const k in m.allyBuff) addStatus(s, a, k, m.allyBuff[k]);
    if (m.debuff) for (const k in m.debuff) addStatus(s, p, k, m.debuff[k]);
    if (m.heal) for (const a of alive(s)) { const h = Math.min(m.heal, a.maxHp - a.hp); if (h > 0) { a.hp += h; ev(s, 'heal', { target: a.uid, amount: h }); } }
    if (m.summon) c.summon(m.summon);
  }

  // Runs the next queued enemy's whole action. Returns true while more remain.
  BPD.enemyStep = function (s) {
    if (s.phase !== 'enemy') return false;
    while (s.enemyQueue.length) {
      const e = find(s, s.enemyQueue.shift());
      if (!e || e.dead) continue;
      if (enemyStartTurn(s, e) && !s.result) {
        enemyAct(s, e);
        if (!e.dead) {
          for (const k of DECAYING) if (e.statuses[k]) { e.statuses[k]--; if (e.statuses[k] <= 0) delete e.statuses[k]; }
          e.ai.last = e.intent.key; e.ai.step++; if (e.ai.phase === 2) e.ai.pstep++;
        }
      }
      if (s.result) { s.phase = 'over'; return false; }
      return s.enemyQueue.length > 0;
    }
    return false;
  };

  BPD.finishEnemyTurn = function (s) {
    if (s.result) { s.phase = 'over'; return; }
    for (const e of alive(s)) chooseIntent(s, e);
    startPlayerTurn(s, false);
  };

  // Convenience for tests/sim: run the whole enemy phase.
  BPD.runEnemyPhase = function (s) {
    while (BPD.enemyStep(s)) { /* step */ }
    if (s.phase === 'enemy') BPD.finishEnemyTurn(s);
  };

  BPD.aliveEnemies = alive;
  BPD.findUnit = find;
})(typeof window !== 'undefined' ? window : globalThis);
