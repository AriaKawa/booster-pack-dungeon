// Booster Pack Dungeon — persistent profile, packs, collection, crafting, deck rules, saving.
(function (G) {
  const BPD = (G.BPD = G.BPD || {});
  const CFG = BPD.CONFIG;

  // ---- RNG -------------------------------------------------------------------
  // Serializable PRNG: state lives in an object ({seed}) so it can be saved with the run.
  BPD.rngNext = function (holder) {
    let t = (holder.seed = (holder.seed + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  BPD.makeRng = function (seed) {
    const h = { seed: seed >>> 0 };
    return () => BPD.rngNext(h);
  };
  BPD.randSeed = () => (Math.random() * 4294967296) >>> 0;
  BPD.pick = (arr, r) => arr[Math.floor(r() * arr.length)];
  BPD.randInt = (lo, hi, r) => lo + Math.floor(r() * (hi - lo + 1));
  BPD.shuffle = function (arr, r) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  // ---- Levels ----------------------------------------------------------------
  BPD.xpForLevel = (level) => 50 + 30 * (level - 1); // XP needed to go from `level` to `level+1`
  BPD.levelInfo = function (totalXp) {
    let level = 1, rest = totalXp;
    while (rest >= BPD.xpForLevel(level)) { rest -= BPD.xpForLevel(level); level++; }
    return { level, into: rest, need: BPD.xpForLevel(level) };
  };

  // ---- Profile ---------------------------------------------------------------
  BPD.SAVE_KEY = 'booster-pack-dungeon-save-v1';

  BPD.newProfile = function () {
    const collection = {};
    for (const id of BPD.CARD_ORDER) collection[id] = 0;
    for (const id of BPD.STARTER_DECK) collection[id] = Math.min(CFG.maxCopies, collection[id] + 1);
    return {
      v: 1,
      gold: 0,
      xp: 0,
      shards: 0,
      collection,
      deck: BPD.STARTER_DECK.slice(),
      packs: { bulwark: CFG.freePacks, blight: 0, ember: 0 },
      pity: 0,
      bossWins: [0, 0, 0],
      settings: { muted: false, quickReveal: false },
      guideSeen: false,
      seenTips: {},
      newCards: {},
      stats: { runs: 0, wins: 0, packsOpened: 0, encounters: 0, legendaries: 0 },
      lastDifficulty: 0,
      run: null,
      created: Date.now(),
    };
  };

  // Fill in missing fields and drop anything invalid so old/corrupt saves still load.
  BPD.sanitizeProfile = function (raw) {
    const base = BPD.newProfile();
    if (!raw || typeof raw !== 'object') return base;
    const p = Object.assign(base, raw);
    const num = (x, d = 0) => (Number.isFinite(x) && x >= 0 ? Math.floor(x) : d);
    p.gold = num(p.gold); p.xp = num(p.xp); p.shards = num(p.shards); p.pity = num(p.pity);
    const col = {};
    for (const id of BPD.CARD_ORDER) col[id] = Math.min(CFG.maxCopies, num(raw.collection && raw.collection[id]));
    p.collection = col;
    const packs = {};
    for (const id of BPD.PACK_ORDER) packs[id] = num(raw.packs && raw.packs[id]);
    p.packs = packs;
    p.deck = Array.isArray(raw.deck) ? raw.deck.filter((id) => BPD.CARDS[id]) : base.deck;
    p.settings = Object.assign({ muted: false, quickReveal: false }, raw.settings || {});
    p.stats = Object.assign(base.stats, raw.stats || {});
    p.seenTips = Object.assign({}, raw.seenTips || {});
    p.newCards = Object.assign({}, raw.newCards || {});
    p.bossWins = [0, 1, 2].map((i) => num(raw.bossWins && raw.bossWins[i]));
    if (p.run && (typeof p.run !== 'object' || !p.run.map || !p.run.hero)) p.run = null;
    return p;
  };

  BPD.storage = {
    get(key) { try { return G.localStorage ? G.localStorage.getItem(key) : null; } catch (e) { return null; } },
    set(key, val) { try { if (G.localStorage) G.localStorage.setItem(key, val); return true; } catch (e) { return false; } },
    remove(key) { try { if (G.localStorage) G.localStorage.removeItem(key); } catch (e) { /* ignore */ } },
  };

  BPD.saveProfile = function (p) {
    p.savedAt = Date.now();
    return BPD.storage.set(BPD.SAVE_KEY, JSON.stringify(p));
  };
  BPD.loadProfile = function () {
    const txt = BPD.storage.get(BPD.SAVE_KEY);
    if (!txt) return null;
    try { return BPD.sanitizeProfile(JSON.parse(txt)); } catch (e) { return null; }
  };
  BPD.deleteSave = () => BPD.storage.remove(BPD.SAVE_KEY);

  BPD.level = (p) => BPD.levelInfo(p.xp).level;
  BPD.isPackUnlocked = (p, packId) => BPD.level(p) >= BPD.PACKS[packId].unlockLevel;
  BPD.isDifficultyUnlocked = function (p, d) {
    if (d === 0) return true;
    return BPD.level(p) >= BPD.DIFFICULTIES[d].unlockLevel || (p.bossWins[d - 1] || 0) > 0;
  };
  BPD.ownedCount = (p, id) => p.collection[id] || 0;
  BPD.ownedDistinct = (p) => BPD.CARD_ORDER.filter((id) => p.collection[id] > 0).length;

  // Grant gold/xp; returns level-ups and unlock messages.
  BPD.grant = function (p, gold, xp) {
    const before = BPD.level(p);
    const xpBefore = p.xp;
    p.gold += Math.max(0, Math.round(gold));
    p.xp += Math.max(0, Math.round(xp));
    const after = BPD.level(p);
    const unlocks = [], rewards = [];
    let bonusGold = 0;
    for (let L = before + 1; L <= after; L++) {
      bonusGold += CFG.levelUpGold;
      for (const id of BPD.PACK_ORDER) if (BPD.PACKS[id].unlockLevel === L) unlocks.push(BPD.PACKS[id].name + ' unlocked');
      for (const d of BPD.DIFFICULTIES) if (d.id > 0 && d.unlockLevel === L && !(p.bossWins[d.id - 1] > 0)) unlocks.push(d.name + ' difficulty unlocked');
      const rw = BPD.levelReward ? BPD.levelReward(L) : null;
      if (rw) {
        if (rw.pack) { p.packs[rw.pack] = (p.packs[rw.pack] || 0) + 1; rewards.push({ pack: rw.pack }); }
        if (rw.shards) { p.shards += rw.shards; rewards.push({ shards: rw.shards }); }
      }
    }
    p.gold += bonusGold;
    return { levelBefore: before, levelAfter: after, unlocks, rewards, bonusGold, xpBefore, xpAfter: p.xp };
  };

  // ---- Packs -----------------------------------------------------------------
  BPD.packPool = (packId, rarity) => BPD.CARD_ORDER.filter((id) => BPD.CARDS[id].set === packId && (!rarity || BPD.CARDS[id].rarity === rarity));

  function rollFrom(odds, r) {
    let x = r(), last = null;
    for (const k of BPD.RARITIES) {
      if (odds[k] == null) continue;
      last = k;
      if (x < odds[k]) return k;
      x -= odds[k];
    }
    return last;
  }

  BPD.buyPack = function (p, packId) {
    if (!BPD.isPackUnlocked(p, packId)) return { ok: false, reason: 'Locked until level ' + BPD.PACKS[packId].unlockLevel };
    if (p.gold < CFG.packCost) return { ok: false, reason: 'Not enough gold' };
    p.gold -= CFG.packCost;
    p.packs[packId] = (p.packs[packId] || 0) + 1;
    return { ok: true };
  };

  // Opens one pack. Returns the five pulls in reveal order (best card last).
  BPD.openPack = function (p, packId, r) {
    r = r || Math.random;
    if (!(p.packs[packId] > 0)) return null;
    p.packs[packId]--;
    const pityActive = p.pity >= CFG.pityThreshold - 1;
    const rarities = [];
    for (let i = 0; i < 4; i++) rarities.push(rollFrom(CFG.slotOdds, r));
    rarities.push(rollFrom(pityActive ? CFG.pityOdds : CFG.guaranteedOdds, r));
    const inPack = {};
    const pulls = rarities.map((rarity) => {
      let pool = BPD.packPool(packId, rarity);
      const fresh = pool.filter((id) => !inPack[id]);
      if (fresh.length) pool = fresh;
      const weights = pool.map((id) => ((p.collection[id] || 0) + (inPack[id] || 0) < CFG.maxCopies ? 3 : 1));
      let x = r() * weights.reduce((a, b) => a + b, 0), id = pool[pool.length - 1];
      for (let i = 0; i < pool.length; i++) { x -= weights[i]; if (x < 0) { id = pool[i]; break; } }
      inPack[id] = (inPack[id] || 0) + 1;
      return { id, rarity };
    });
    pulls.sort((a, b) => BPD.RARITY_INFO[a.rarity].rank - BPD.RARITY_INFO[b.rarity].rank);
    let shardsGained = 0;
    for (const pull of pulls) {
      const have = p.collection[pull.id] || 0;
      pull.isNew = have === 0;
      if (pull.isNew) { p.newCards = p.newCards || {}; p.newCards[pull.id] = 1; }
      if (have < CFG.maxCopies) {
        p.collection[pull.id] = have + 1;
        pull.copy = have + 1;
        pull.shards = 0;
      } else {
        pull.shards = CFG.shardsPerDupe[pull.rarity];
        pull.copy = have;
        shardsGained += pull.shards;
      }
      if (pull.rarity === 'legendary') p.stats.legendaries++;
    }
    p.shards += shardsGained;
    const hasEpic = pulls.some((x) => BPD.RARITY_INFO[x.rarity].rank >= 2);
    p.pity = hasEpic ? 0 : p.pity + 1;
    p.stats.packsOpened++;
    return { packId, pulls, shardsGained, pityActive, pityAfter: p.pity };
  };

  // ---- Crafting --------------------------------------------------------------
  BPD.craftCheck = function (p, id) {
    const def = BPD.CARDS[id];
    if (!def) return { ok: false, reason: 'Unknown card' };
    if (!BPD.isPackUnlocked(p, def.set)) return { ok: false, reason: BPD.PACKS[def.set].name + ' is locked (level ' + BPD.PACKS[def.set].unlockLevel + ')' };
    if (BPD.ownedCount(p, id) >= CFG.maxCopies) return { ok: false, reason: 'You already own 2 copies' };
    const cost = CFG.craftCost[def.rarity];
    if (p.shards < cost) return { ok: false, reason: 'Needs ' + cost + ' shards', cost };
    return { ok: true, cost };
  };
  BPD.craft = function (p, id) {
    const chk = BPD.craftCheck(p, id);
    if (!chk.ok) return chk;
    p.shards -= chk.cost;
    p.collection[id] = BPD.ownedCount(p, id) + 1;
    return chk;
  };

  // ---- Deck rules ------------------------------------------------------------
  BPD.countDeck = function (deck) {
    const m = {};
    for (const id of deck) m[id] = (m[id] || 0) + 1;
    return m;
  };
  BPD.validateDeck = function (p, deck) {
    deck = deck || p.deck;
    const errors = [];
    if (deck.length !== CFG.deckSize) errors.push('Deck needs exactly ' + CFG.deckSize + ' cards (has ' + deck.length + ').');
    const counts = BPD.countDeck(deck);
    for (const id in counts) {
      const def = BPD.CARDS[id];
      if (!def) { errors.push('Unknown card in deck.'); continue; }
      if (counts[id] > CFG.maxCopies) errors.push('Max ' + CFG.maxCopies + ' copies of ' + def.name + '.');
      if (counts[id] > BPD.ownedCount(p, id)) errors.push('You only own ' + BPD.ownedCount(p, id) + ' ' + def.name + '.');
    }
    return { ok: errors.length === 0, errors };
  };
  BPD.canAddToDeck = function (p, deck, id) {
    if (deck.length >= CFG.deckSize) return { ok: false, reason: 'Deck is full (12). Remove a card first.' };
    const n = BPD.countDeck(deck)[id] || 0;
    if (n >= CFG.maxCopies) return { ok: false, reason: 'Max 2 copies per card.' };
    if (n >= BPD.ownedCount(p, id)) return { ok: false, reason: BPD.ownedCount(p, id) ? 'You only own ' + BPD.ownedCount(p, id) + '.' : "You don't own this card yet." };
    return { ok: true };
  };
})(typeof window !== 'undefined' ? window : globalThis);
