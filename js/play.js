// Booster Pack Dungeon — dungeon map, combat screen, encounter modals and run results.
(function (G) {
  const BPD = G.BPD;
  const UI = BPD.UI, art = BPD.art, sfx = BPD.sfx;
  const { $, $$, esc, pix, heading } = UI;
  const Play = (BPD.Play = {});
  const P = () => UI.state.P;
  const run = () => UI.state.P.run;

  // ---- Run lifecycle -------------------------------------------------------------
  Play.startRun = (difficulty) => {
    const p = P();
    const dv = BPD.validateDeck(p);
    if (!dv.ok) { UI.toast(dv.errors[0], 'bad'); return; }
    if (!BPD.isDifficultyUnlocked(p, difficulty)) difficulty = 0;
    p.run = BPD.newRun(p, difficulty);
    p.stats.runs++;
    UI.save();
    sfx.play('door');
    UI.show('map');
  };
  Play.resume = () => {
    const r = run();
    if (!r) { UI.show('hub'); return; }
    if (r.pending && r.pending.kind === 'combat' && r.combat) UI.show('combat');
    else if (r.pending && r.pending.kind === 'victory') UI.show('runVictory');
    else if (r.pending && r.pending.kind === 'defeat') UI.show('runDefeat');
    else UI.show('map');
  };

  // Shared run HUD (top bar during a run).
  function runBar(title) {
    const r = run(), p = P();
    const h = r.hero;
    const d = BPD.DIFFICULTIES[r.difficulty];
    const bl = h.blessings.map((b) => `<div class="blessing" data-tip="<b>${esc(BPD.BLESSINGS[b].name)}</b><br>${esc(BPD.BLESSINGS[b].text)}<br><i>Lasts this run only.</i>">${UI.icon(BPD.BLESSINGS[b].icon, 2)}</div>`).join('');
    return `<div class="topbar">
      <div class="title">${heading(title, 'screen')}<span class="pill">${d.name}</span></div>
      <div class="stat hp-t" data-tip="<b>Run HP</b><br>Carries between rooms. Resets every run.">${UI.icon('heart', 2)}<div class="hpbar"><i style="width:${Math.round((100 * h.hp) / h.maxHp)}%"></i><span>${h.hp} / ${h.maxHp}</span></div></div>
      <div class="blessings">${bl}</div>
      <div class="stat gold-t" data-tip="<b>Earned this run</b><br>Already added to your saved gold and XP.">${UI.icon('coin', 3)} +${r.earned.gold}</div>
      <div class="stat xp-t" data-tip="XP earned this run">${UI.icon('xp', 3)} +${r.earned.xp}</div>
      <button class="btn small" data-act="deck" data-tip="View your deck">Deck</button>
      ${UI.musicBtn()}
      <button class="btn icon-btn" data-act="mute" data-tip="Toggle all sound (M)">${p.settings.muted ? '🔇' : '🔊'}</button>
      <button class="btn icon-btn" data-act="help" data-tip="How to play">?</button>
      <button class="btn small red" data-act="abandon" data-tip="Give up this run (earned rewards are kept)">✕</button>
    </div>`;
  }
  const runHandlers = (extra) => Object.assign({
    mute: () => UI.toggleMute(),
    music: () => UI.toggleMusic(),
    help: () => UI.showGuide(2),
    deck: () => showDeck(run().deck, 'YOUR DECK'),
    abandon: () => UI.confirm('ABANDON RUN?', 'Your gold and XP earned so far are kept. The run ends now.', 'Abandon run', () => {
      const p = P(); p.run = null; UI.save(); UI.show('hub');
    }),
  }, extra || {});

  function showDeck(ids, title) {
    const sorted = ids.slice().sort((a, b) => BPD.CARDS[a].cost - BPD.CARDS[b].cost || a.localeCompare(b));
    UI.modal(`<h2>${heading(title + ' (' + ids.length + ')')}</h2>
      <div style="display:flex;flex-wrap:wrap;gap:22px;justify-content:center;padding:14px;zoom:0.8">${sorted.map((id) => UI.cardHTML(id)).join('') || '<p class="hint">Empty</p>'}</div>
      <div class="actions"><button class="btn" data-act="close">Close</button></div>`, { close: () => UI.closeModal() }, { dismiss: true, width: 900 });
  }
  Play.showDeck = showDeck;

  // ---- Dungeon map ---------------------------------------------------------------
  const MS = 4; // map pixel scale
  const LANE_Y = [32, 75, 118];
  function nodeBox(n) {
    const cx = 26 + n.layer * 39;
    const cy = LANE_Y[n.lane];
    const w = n.type === 'boss' ? 34 : 24, h = n.type === 'boss' ? 32 : 23;
    return { cx, cy, w, h, x: cx - w / 2, y: cy - h / 2 };
  }
  const ENTRANCE = { cx: 7, cy: 75 };
  function corridorPts(a, b) {
    const ax = a.w ? a.cx + a.w / 2 + 1 : a.cx, bx = b.cx - b.w / 2 - 1;
    return [[a.cx, a.cy], [ax, a.cy], [bx, b.cy], [b.cx, b.cy]];
  }

  UI.screens.map = () => {
    const r = run();
    if (!r) { UI.show('hub'); return; }
    const layer = Math.min(BPD.MAP_LAYERS, r.cleared + 1);
    UI.render(`<div class="screen map">
      ${runBar('FLOOR ' + layer + '/' + BPD.MAP_LAYERS)}
      <canvas class="map-canvas" id="mapc" width="640" height="300"></canvas>
      <div class="floor-labels">${r.map.layers.map((l, li) => `<span class="${li === r.cleared ? 'cur' : li < r.cleared ? 'done' : ''}" style="left:${(26 + li * 39) * MS}px">${li === BPD.MAP_LAYERS - 1 ? 'BOSS' : 'F' + (li + 1)}</span>`).join('')}</div>
      <img class="map-hero" id="mhero" src="${art.spriteURL('hero', MS)}" alt="">
      <div class="map-legend">
        <span>${UI.small('sword', 3)} Battle</span><span style="color:#ff8a80">${UI.small('skull', 3)} Elite</span>
        <span>${UI.icon('coin', 3)} Treasure</span><span>${UI.icon('flame', 2)} Campfire</span>
        <span>${pix('?', '#f5c447', 3)} Mystery</span><span style="color:#f5c447">${UI.small('star', 3)} Boss</span>
        <span class="hint" style="margin-left:20px">Click a lit room to move</span>
      </div>
    </div>`, runHandlers(), '');
    const cv = $('#mapc');
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const heroEl = $('#mhero');
    const sprImg = {};
    const getImg = (key, make) => { if (!sprImg[key]) { const im = new Image(); im.src = make(); sprImg[key] = im; } return sprImg[key]; };
    const heroSize = art.spriteSize('hero');
    let hover = null, walking = false, frame = 0;
    const heroPos = { ...(r.pos ? nodeBox(BPD.mapNode(r, r.pos)) : ENTRANCE) };
    function placeHero(x, y, f) {
      heroEl.style.left = (x - heroSize.w / 2) * MS + 'px';
      heroEl.style.top = 56 + (y - heroSize.h + 4) * MS + 'px';
      heroEl.src = art.spriteURL('hero', MS, f || 0);
    }
    placeHero(heroPos.cx, heroPos.cy, 0);

    const reach = new Set();
    {
      let front = BPD.availableNodes(r);
      while (front.length) {
        const nx = [];
        for (const n of front) if (!reach.has(n.id)) { reach.add(n.id); for (const id of n.next) nx.push(BPD.mapNode(r, id)); }
        front = nx;
      }
    }
    function draw() {
      frame++;
      // Geometry is laid out on a 320x150 grid; the canvas is 2x so sprites can show at native detail.
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      const avail = walking ? [] : BPD.availableNodes(r).map((n) => n.id);
      ctx.fillStyle = '#172b38'; ctx.fillRect(0, 0, 320, 150);
      // Rock texture
      const rr = BPD.makeRng(r.seed);
      for (let i = 0; i < 260; i++) { ctx.fillStyle = rr() < 0.5 ? '#203845' : '#294551'; ctx.fillRect(Math.floor(rr() * 320), Math.floor(rr() * 150), 2 + Math.floor(rr() * 3), 2); }
      // Corridors
      // Stepped pixel corridors between room doors.
      const drawCorr = (pts, lit) => {
        const [x1, y1] = pts[1], [x2, y2] = pts[2];
        const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
        for (let pass = 0; pass < 2; pass++) {
          ctx.fillStyle = pass === 0 ? '#172b38' : (lit ? '#9c815f' : '#3d5960');
          const wd = pass === 0 ? 7 : 4;
          for (let i = 0; i <= steps; i++) {
            const x = Math.round(x1 + ((x2 - x1) * i) / steps), y = Math.round(y1 + ((y2 - y1) * i) / steps);
            ctx.fillRect(x - Math.floor(wd / 2), y - Math.floor(wd / 2), wd, wd);
          }
        }
        if (lit) { ctx.fillStyle = '#e3c18a'; for (let i = 0; i <= steps; i += 4) ctx.fillRect(Math.round(x1 + ((x2 - x1) * i) / steps), Math.round(y1 + ((y2 - y1) * i) / steps), 1, 1); }
      };
      const edges = [];
      for (const n of r.map.layers[0]) edges.push([corridorPts(ENTRANCE, nodeBox(n)), !r.pos && !walking]);
      for (const layerNodes of r.map.layers) for (const a of layerNodes) for (const id of a.next) {
        const b = BPD.mapNode(r, id);
        const travelled = r.path.includes(a.id) && r.path.includes(id);
        edges.push([corridorPts(nodeBox(a), nodeBox(b)), (r.pos === a.id && !walking) || travelled]);
      }
      edges.sort((x, y) => x[1] - y[1]);
      for (const [pts, lit] of edges) drawCorr(pts, lit);
      // Entrance stairs
      ctx.fillStyle = '#3d5960'; ctx.fillRect(0, 66, 8, 18);
      for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#324853' : '#557075'; ctx.fillRect(0, 67 + i * 4, 6 - i, 3); }
      // Rooms
      for (const layerNodes of r.map.layers) for (const n of layerNodes) {
        const b = nodeBox(n);
        const isAvail = avail.includes(n.id);
        const wall = n.type === 'boss' ? '#8c6a1e' : n.type === 'elite' ? '#7a2a33' : n.type === 'camp' ? '#7a4a2a' : n.type === 'treasure' ? '#6a5a2a' : '#3d5960';
        art.drawRoom(ctx, b.x, b.y, b.w, b.h, { wall, floor: n.type === 'boss' ? ['#3a2226', '#442a2e'] : ['#324853', '#30283d'] });
        // Contents
        const drawSpr = (name, f, flip) => {
          const im = getImg(name + ':' + (f || 0) + (flip ? 'f' : ''), () => art.spriteURL(name, 2, f, { flip }));
          if (!im.complete || !im.width) return;
          ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.drawImage(im, Math.round(b.cx * 2 - im.width / 2), Math.round((b.y + b.h - 2) * 2 - im.height));
          ctx.restore();
        };
        if (n.visited && n.id !== r.pos && (n.type === 'battle' || n.type === 'elite')) drawSpr('bones');
        else if (n.type === 'battle' || n.type === 'elite' || n.type === 'boss') {
          const def = BPD.ENEMIES[n.group[0]];
          if (!(n.visited && n.type !== 'boss')) drawSpr(def.sprite);
          if (n.group.length > 1 && !n.visited) for (let i = 0; i < n.group.length; i++) { ctx.fillStyle = '#ff8a80'; ctx.fillRect(b.x + 3 + i * 4, b.y + 3, 2, 2); }
        } else if (n.type === 'treasure') drawSpr(n.visited ? 'chest_open' : 'chest');
        else if (n.type === 'camp') drawSpr('fire', Math.floor(frame / 3) % 2);
        else if (n.type === 'event') drawSpr(n.visited ? ({ well: 'well', shrine: 'shrine', satchel: 'satchel', mushrooms: 'mushrooms' }[n.event] || 'mystery') : 'mystery');
        if (n.visited && n.id !== r.pos) { ctx.fillStyle = 'rgba(18,33,45,0.45)'; ctx.fillRect(b.x, b.y, b.w, b.h); }
        else if (!n.visited && !reach.has(n.id)) { ctx.fillStyle = 'rgba(16,28,38,0.72)'; ctx.fillRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4); }
        if (isAvail) {
          const pulse = (Math.sin(frame / 3) + 1) / 2;
          ctx.strokeStyle = hover === n.id ? '#ffffff' : `rgba(227,193,138,${0.55 + pulse * 0.45})`;
          ctx.lineWidth = hover === n.id ? 2 : 1;
          ctx.strokeRect(b.x - 3.5, b.y - 3.5, b.w + 7, b.h + 7);
        }
        if (n.type === 'boss') { ctx.fillStyle = '#f5c447'; ctx.fillRect(b.cx - 1, b.y - 6, 3, 3); }
      }
    }
    draw();
    const iv = setInterval(() => { if (!UI.state.modalOpen || true) draw(); }, 110);
    UI.state.cleanup = () => clearInterval(iv);

    const hitNode = (e) => {
      const p = UI.toStage(e.clientX, e.clientY);
      const lx = p.x / MS, ly = (p.y - 56) / MS;
      for (const n of BPD.availableNodes(r)) { const b = nodeBox(n); if (lx >= b.x - 4 && lx <= b.x + b.w + 4 && ly >= b.y - 4 && ly <= b.y + b.h + 4) return n; }
      return null;
    };
    const anyNode = (e) => {
      const p = UI.toStage(e.clientX, e.clientY);
      const lx = p.x / MS, ly = (p.y - 56) / MS;
      for (const layerNodes of r.map.layers) for (const n of layerNodes) { const b = nodeBox(n); if (lx >= b.x && lx <= b.x + b.w && ly >= b.y && ly <= b.y + b.h) return n; }
      return null;
    };
    cv.addEventListener('mousemove', (e) => {
      const n = walking ? null : hitNode(e);
      const any = n || anyNode(e);
      hover = n ? n.id : null;
      cv.style.cursor = n ? 'pointer' : 'default';
      const tip = $('#tip');
      if (any && !UI.state.modalOpen) {
        tip.innerHTML = nodeTip(any, !!n);
        tip.style.display = 'block';
        const p = UI.toStage(e.clientX, e.clientY);
        tip.style.left = Math.min(p.x + 16, 1270 - tip.offsetWidth) + 'px';
        tip.style.top = Math.min(p.y + 16, 700 - tip.offsetHeight) + 'px';
      } else tip.style.display = 'none';
    });
    cv.addEventListener('mouseleave', () => { hover = null; $('#tip').style.display = 'none'; });
    cv.addEventListener('click', (e) => {
      if (walking || UI.state.modalOpen) return;
      const n = hitNode(e);
      if (!n) return;
      sfx.unlock(); sfx.play('click');
      $('#tip').style.display = 'none';
      walkTo(n);
    });

    function walkTo(n) {
      walking = true;
      const from = r.pos ? nodeBox(BPD.mapNode(r, r.pos)) : ENTRANCE;
      const pts = corridorPts(from, nodeBox(n));
      let seg = 0, t0 = performance.now(), last = t0, stepT = 0, f = 0;
      const speed = 70; // logical px per second
      const pos = { x: pts[0][0], y: pts[0][1] };
      function tick(now) {
        const dt = Math.min(0.3, (now - last) / 1000); last = now;
        let move = speed * dt;
        while (move > 0 && seg < pts.length - 1) {
          const [tx, ty] = pts[seg + 1];
          const dx = tx - pos.x, dy = ty - pos.y, dist = Math.hypot(dx, dy);
          if (dist <= move) { pos.x = tx; pos.y = ty; move -= dist; seg++; } else { pos.x += (dx / dist) * move; pos.y += (dy / dist) * move; move = 0; }
        }
        stepT += dt;
        if (stepT > 0.16) { stepT = 0; f ^= 1; sfx.play('step'); }
        placeHero(pos.x, pos.y, f);
        if (seg < pts.length - 1) requestAnimationFrame(tick);
        else { placeHero(pos.x, pos.y, 0); arrive(n); }
      }
      requestAnimationFrame(tick);
    }

    function arrive(n) {
      const p = P();
      BPD.enterNode(p, r, n.id);
      UI.save();
      walking = false;
      handlePending();
    }

    handlePending();
  };

  function nodeTip(n, avail) {
    const info = BPD.NODE_INFO[n.type];
    let h = `<b>${info.name}</b>${n.visited ? ' <i>(visited)</i>' : ''}<br>${esc(info.text)}`;
    if (n.group && !(n.visited && n.type !== 'boss')) {
      const counts = {};
      for (const id of n.group) counts[id] = (counts[id] || 0) + 1;
      h += '<span class="kw">' + Object.keys(counts).map((id) => `<b>${esc(BPD.ENEMIES[id].name)}</b>${counts[id] > 1 ? ' ×' + counts[id] : ''}: ${esc(BPD.ENEMIES[id].desc)}`).join('<br>') + '</span>';
    }
    const rw = BPD.REWARDS[n.type];
    const mult = BPD.DIFFICULTIES[run().difficulty].reward;
    if (rw && (rw.gold[1] || rw.xp)) h += `<span class="kw">Reward: ${rw.gold[1] ? `<b>${Math.round(rw.gold[0] * mult)}-${Math.round(rw.gold[1] * mult)}</b> gold, ` : ''}<b>${Math.round(rw.xp * mult)}</b> XP${n.type === 'boss' ? ' + a bonus pack' : ''}</span>`;
    if (avail) h += '<span class="kw"><b>Click to enter.</b></span>';
    return h;
  }

  const rewardLine = (rew) => UI.rewardHTML(rew);
  // Level-up fanfare now plays when the XP bar fills (UI.animateRewards).
  function celebrateLevel() { setTimeout(() => UI.animateRewards($('#modal-root .modal') || $('#screen')), 60); }

  // Shows whatever the run is waiting on (reward, treasure, camp, event) as a modal over the map.
  function handlePending() {
    const r = run();
    if (!r || !r.pending) return;
    const pd = r.pending;
    const p = P();
    if (pd.kind === 'combat') { sfx.play('door'); setTimeout(() => UI.show('combat'), 150); return; }
    if (pd.kind === 'victory') { UI.show('runVictory'); return; }
    if (pd.kind === 'defeat') { UI.show('runDefeat'); return; }
    if (pd.kind === 'reward') {
      sfx.play('coin');
      UI.modal(`<h2>${heading(pd.nodeType === 'elite' ? 'Elite defeated' : 'Victory')}</h2>
${rewardLine(pd.reward)}
        <div class="actions"><button class="btn gold big" data-act="ok">Continue</button></div>`, {
        ok: () => { r.pending = null; UI.save(); UI.closeModal(); UI.show('map'); },
      }, { width: 520 });
      celebrateLevel();
      if (pd.reward.pack) setTimeout(() => { sfx.play('rare'); const l = $('#modal-root .loot'); if (l) { const rr = UI.rectInStage(l); UI.burst(rr.x + rr.w / 2, rr.y + rr.h / 2, ['#f5c447', '#fff3b0'], 30, { speed: 4 }); } }, 400);
    } else if (pd.kind === 'treasure') {
      sfx.play('coin');
      UI.burst(640, 260, ['#f5c447', '#fff3b0'], 40, { speed: 5 });
      const choices = pd.choices.map((b) => `<div class="choice panel" data-act="pick" data-arg="${b}">${UI.icon(BPD.BLESSINGS[b].icon, 3)}<h4>${esc(BPD.BLESSINGS[b].name)}</h4><p>${esc(BPD.BLESSINGS[b].text)}</p></div>`).join('');
      UI.modal(`<h2>${heading('Treasure!')}</h2>
        <div style="text-align:center"><img src="${art.spriteURL('chest_open', 6)}" alt=""></div>${rewardLine(pd.reward)}
        ${choices ? `<p style="text-align:center">Pick a <b>blessing</b> (this run only):</p><div class="choice-grid">${choices}</div>` : '<p style="text-align:center">No blessings left.</p>'}
        <div class="actions">${choices ? '<button class="btn small" data-act="skip">Skip</button>' : '<button class="btn gold" data-act="skip">Continue</button>'}</div>`, {
        pick: (b) => { BPD.treasureChoose(p, r, b); UI.save(); sfx.play('buff'); UI.toast('Blessing gained: ' + esc(BPD.BLESSINGS[b].name), 'good'); UI.closeModal(); UI.show('map'); },
        skip: () => { BPD.treasureChoose(p, r, null); UI.save(); UI.closeModal(); UI.show('map'); },
      }, { width: 640 });
      celebrateLevel();
    } else if (pd.kind === 'camp') {
      sfx.play('camp');
      const h = r.hero;
      const heal = Math.min(h.maxHp - h.hp, Math.round(h.maxHp * 0.35));
      UI.modal(`<h2>${heading('Campfire')}</h2>
        <div style="text-align:center"><img id="campfire" src="${art.spriteURL('fire', 7)}" alt=""></div>
        <p style="text-align:center">HP <b class="hp-t">${h.hp}/${h.maxHp}</b></p>
        <div class="choice-grid">
          <div class="choice panel" data-act="rest">${UI.icon('heart', 3)}<h4>Rest</h4><p>Heal 35% of Max HP (<b>+${heal}</b>).</p></div>
          <div class="choice panel" data-act="train">${UI.icon('sword', 3)}<h4>Train</h4><p>+8 Max HP and +8 HP for this run.</p></div>
        </div>`, {
        rest: () => campDone('rest'), train: () => campDone('train'),
      }, { width: 600 });
      const campDone = (a) => {
        const res = BPD.campAction(p, r, a);
        UI.save(); sfx.play('heal');
        UI.closeModal(); UI.show('map');
        UI.modal(`<h2>${heading('Campfire')}</h2><p style="text-align:center">${esc(res.msg)}</p>${rewardLine(res.reward)}
          <div class="actions"><button class="btn gold" data-act="ok">Continue</button></div>`, { ok: () => UI.closeModal() }, { width: 520 });
        celebrateLevel();
      };
    } else if (pd.kind === 'event') {
      sfx.play('mystery');
      const ev = BPD.EVENTS[pd.event];
      const spr = { well: 'well', shrine: 'shrine', satchel: 'satchel', mushrooms: 'mushrooms' }[pd.event];
      UI.modal(`<h2>${heading(ev.name)}</h2>
        <div style="text-align:center"><img src="${art.spriteURL(spr, 6)}" alt=""></div>
        <div class="col" style="align-items:center;margin-top:14px">${ev.options.map((o) => {
          const lacking = o.need && o.need.gold && p.gold < o.need.gold;
          return `<button class="btn ${lacking ? '' : 'blue'}" style="width:460px" data-act="opt" data-arg="${o.id}" ${lacking ? `disabled data-why="You need ${o.need.gold} gold."` : ''}>${esc(o.label)}</button>`;
        }).join('')}</div>`, {
        opt: (id) => {
          const res = BPD.eventAction(p, r, id);
          if (res.fail) { UI.toast(res.msg, 'bad'); return; }
          UI.save();
          sfx.play(res.reward && res.reward.gold ? 'coin' : 'buff');
          UI.modal(`<h2>${heading(ev.name)}</h2>${res.msg ? `<p style="text-align:center;max-width:520px;margin:10px auto">${esc(res.msg)}</p>` : ''}${rewardLine(res.reward)}
            <div class="actions"><button class="btn gold" data-act="ok">Continue</button></div>`, { ok: () => { UI.closeModal(); UI.show('map'); } }, { width: 600 });
          celebrateLevel();
        },
      }, { width: 640 });
    }
  }

  // ---- Combat ------------------------------------------------------------------
  const ENEMY_X = { 1: [900], 2: [790, 1030], 3: [720, 900, 1080], 4: [680, 830, 980, 1130] };
  const ST_ICON = { poison: 'drop', thorns: 'thorns', weak: 'down', vulnerable: 'crack', strength: 'up', charge: 'spark', bastion: 'tower', thornmail: 'shield', rot: 'mushroom', verdant: 'vine' };
  const ST_COLOR = { poison: '#c4e86a', thorns: '#86c95b', weak: '#b3abbb', vulnerable: '#e87d3e', strength: '#ff8a80', charge: '#f5c447', bastion: '#a2d8ec', thornmail: '#a2d8ec', rot: '#e07ad6', verdant: '#86c95b' };

  UI.screens.combat = () => {
    const r = run();
    if (!r || !r.combat) { UI.show('map'); return; }
    const s = r.combat;
    s.events = [];
    const node = BPD.mapNode(r, r.pos);
    const variant = node.type === 'boss' ? 2 : node.layer >= 4 ? 1 : 0;
    const p = P();
    const ui = { busy: false, sel: null, justDied: new Set(), summoned: new Set(), drag: null, targetIdx: 0, lastHand: new Set(s.hand.map((c) => c.uid)) };
    UI.state.combatUI = ui;
    const active = () => UI.state.screen === 'combat' && UI.state.combatUI === ui;
    const later = (fn, delay) => setTimeout(() => { if (active()) fn(); }, delay);

    UI.render(`<div class="screen combat">
      ${UI.bgHTML(variant === 2 && art.hasImg('bg_boss') ? 'bg_boss' : 'bg_combat', -300, art.dungeonBgURL(variant), variant === 1 && !art.hasImg('bg_boss') ? '' : '')}
      ${variant === 1 ? '<div class="bg" style="background:#1e3b2c;mix-blend-mode:color;opacity:0.35;pointer-events:none"></div>' : ''}
      ${runBar(node.type === 'boss' ? 'BOSS' : node.type === 'elite' ? 'ELITE' : 'BATTLE')}
      <div class="combat-log" id="clog"></div>
      <div class="field" id="field"></div>
      <div class="hand-zone">
        <div class="energy" id="energy"></div>
        <div class="pile draw" id="pdraw" data-act="viewdraw"></div>
        <div class="pile discard" id="pdisc" data-act="viewdisc"></div>
        <button class="btn gold big end-turn" id="endbtn" data-act="end" data-tip="End your turn (E). Unplayed cards are discarded.">End Turn</button>
        <div class="hand" id="hand"></div>
      </div>
      <div class="combat-hint" id="chint"></div>
      <svg class="arrow-svg" id="arrow" width="1280" height="720"></svg>
    </div>`, runHandlers({
      end: () => endTurn(),
      viewdraw: () => showDeck(s.draw.map((c) => c.id), 'DRAW PILE (RANDOM ORDER)'),
      viewdisc: () => showDeck(s.discard.map((c) => c.id), 'DISCARD PILE'),
    }), '');

    {
      const amb = UI.ambient($('.screen.combat'), art.hasImg('bg_combat') ? [] : [[400, 150], [880, 150]], 14);
      amb.style.zIndex = '0';
      $('.screen.combat .bg').after(amb);
    }

    function unitHTML(u, x, isHero) {
      const def = isHero ? null : BPD.ENEMIES[u.id];
      const scale = isHero ? 7 : def.scale;
      const sprite = isHero ? 'hero' : def.sprite;
      const dead = u.dead && ui.justDied.has(u.uid);
      const sts = Object.keys(u.statuses).filter((k) => u.statuses[k]).map((k) => {
        const kw = BPD.KEYWORDS[k];
        const val = u.statuses[k];
        const showN = !(k === 'bastion' || k === 'verdant');
        return `<div class="st" style="color:${ST_COLOR[k] || '#fff'}" data-tip="<b>${kw ? kw.name : k}${showN ? ' ' + val : ''}</b><br>${esc(kw ? kw.text : '')}">${UI.small(ST_ICON[k] || 'star', 3)}${showN ? val : ''}</div>`;
      }).join('');
      let intent = '';
      if (isHero) {
        let inc = 0;
        for (const e of BPD.aliveEnemies(s)) { const info = BPD.intentInfo(s, e); if (info) for (const pt of info.parts) if (pt.kind === 'attack') inc += pt.dmg * pt.hits; }
        const thru = Math.max(0, inc - u.block);
        if (!inc || s.phase !== 'player') intent = '<div class="intent none"></div>';
        else if (thru === 0) intent = `<div class="intent incoming safe" data-tip="<b>Incoming: ${inc}</b><br>Your Block covers every enemy attack this turn.">${UI.small('shield', 4)}<span style="color:#a2d8ec">${inc} BLOCKED</span></div>`;
        else intent = `<div class="intent incoming" data-tip="<b>Incoming: ${inc}</b><br>Enemies plan to deal ${inc} attack damage. After your Block you would take <b>${thru}</b>. Play Block cards or kill attackers to reduce it.">${UI.small('sword', 4)}<span style="color:#ff8a80">${inc}${u.block ? ' &rarr; ' + thru : ''}</span><small style="color:#b3abbb;font-size:14px">INCOMING</small></div>`;
      } else {
        const info = BPD.intentInfo(s, u);
        if (info && !u.dead) {
          const parts = info.parts.map((pt) => {
            if (pt.kind === 'attack') return `${UI.small('sword', 4)}<span style="color:#ff8a80">${pt.dmg}${pt.hits > 1 ? '×' + pt.hits : ''}</span>`;
            if (pt.kind === 'block') return `${UI.small('shield', 4)}<span style="color:#a2d8ec">${pt.n}</span>`;
            if (pt.kind === 'buff') return UI.small('up', 4);
            if (pt.kind === 'debuff') return UI.small('skull', 4);
            if (pt.kind === 'heal') return UI.small('heart', 4);
            if (pt.kind === 'summon') return UI.small('plus', 4);
            return '';
          }).join('');
          const desc = info.parts.map((pt) => {
            if (pt.kind === 'attack') return `Attack for <b>${pt.dmg}</b>${pt.hits > 1 ? ' × ' + pt.hits + ' hits' : ''}.`;
            if (pt.kind === 'block') return `Gain <b>${pt.n}</b> Block.`;
            if (pt.kind === 'buff') return (pt.allies ? 'All allies gain ' : 'Gains ') + Object.entries(pt.st).map(([k, n]) => `<b>${n} ${BPD.KEYWORDS[k].name}</b>`).join(', ') + '.';
            if (pt.kind === 'debuff') return 'Applies ' + Object.entries(pt.st).map(([k, n]) => `<b>${n} ${BPD.KEYWORDS[k].name}</b>`).join(', ') + ' to you.';
            if (pt.kind === 'heal') return `Heals all allies <b>${pt.n}</b> HP.`;
            if (pt.kind === 'summon') return `Summons <b>${pt.n}</b> minions.`;
            return '';
          }).join(' ');
          intent = `<div class="intent ${info.parts.some((x) => x.kind === 'attack') ? 'atk' : ''}" data-tip="<b>Intent: ${esc(info.name)}</b><br>${desc}${info.text ? '<br><i>' + esc(info.text) + '</i>' : ''}">${parts}</div>`;
        } else intent = '<div class="intent none"></div>';
      }
      const name = isHero ? 'Wren' : esc(u.name);
      const phase = !isHero && def.boss ? `<span class="phase-tag">Phase ${u.ai.phase}</span>` : '';
      const tip = isHero ? '<b>Wren</b> (you)'
        : `<b>${esc(u.name)}</b><br>${esc(def.desc)}`;
      const blk = u.block > 0 ? `<div class="blk" data-tip="<b>Block ${u.block}</b><br>${esc(BPD.KEYWORDS.block.text)}">${UI.small('shield', 3)}${u.block}</div>` : '';
      return `<div class="unit ${isHero ? 'hero' : 'enemy'} ${dead ? 'dead' : ''} ${ui.summoned.has(u.uid) ? 'summoned' : ''}" data-uid="${u.uid}" style="left:${x}px;${isHero ? '' : '--dl:' + (x % 7) / 10 + 's'}">
        ${intent}
        <img class="spr" src="${art.spriteURL(sprite, scale, 0, {})}" alt="" data-tip="${esc(tip)}">
        <div class="shadow"></div>
        <div class="bars">
          <div class="uname">${def && def.boss ? '<span class="boss-tag">★ </span>' : ''}${name} ${phase}</div>
          <div class="hpline">${blk}<div class="hpbar"><i style="width:${Math.max(0, Math.round((100 * u.hp) / u.maxHp))}%;${blk ? 'background:linear-gradient(#a2d8ec,#4c80c9)' : ''}"></i><span>${u.hp} / ${u.maxHp}</span></div></div>
          <div class="statuses">${sts}</div>
        </div>
      </div>`;
    }

    function renderField() {
      const shown = s.enemies.filter((e) => !e.dead || ui.justDied.has(e.uid));
      const xs = ENEMY_X[Math.min(4, Math.max(1, shown.length))];
      $('#field').innerHTML = `<div style="position:absolute;left:0;right:0;bottom:12px;top:0">
        ${unitHTML(s.player, 270, true)}
        ${shown.map((e, i) => unitHTML(e, xs[i] || 900, false)).join('')}</div>`;
      $$('.unit.enemy', $('#field')).forEach((el) => {
        el.addEventListener('click', () => onEnemyClick(el.dataset.uid));
        el.addEventListener('mouseenter', () => { if (ui.sel || ui.drag) el.classList.add('hovered'); if (ui.sel) { ui.hoverTarget = el.dataset.uid; updateSelText(); } });
        el.addEventListener('mouseleave', () => { el.classList.remove('hovered'); if (ui.hoverTarget === el.dataset.uid) { ui.hoverTarget = null; if (ui.sel) updateSelText(); } });
      });
      if (ui.sel) markTargets(true);
    }

    function liveTarget() {
      const alive = BPD.aliveEnemies(s);
      if (ui.hoverTarget) { const t = alive.find((e) => e.uid === ui.hoverTarget); if (t) return t; }
      return alive.length === 1 ? alive[0] : null;
    }
    function renderHand() {
      const hand = $('#hand');
      const lt = liveTarget();
      const n = s.hand.length;
      const width = 880, cw = 150;
      const spacing = n > 1 ? Math.min(162, (width - cw) / (n - 1)) : 0;
      const start = (width - (cw + spacing * (n - 1))) / 2;
      hand.innerHTML = s.hand.map((c, i) => {
        const d = BPD.CARDS[c.id];
        const can = s.phase === 'player' && d.cost <= s.player.energy;
        const mid = (n - 1) / 2;
        const rot = (i - mid) * 2.5, dy = Math.abs(i - mid) * Math.abs(i - mid) * 2.2;
        const isNew = !ui.lastHand.has(c.uid);
        return UI.cardHTML(c.id, {
          live: { p: s.player, t: d.target === 'enemy' ? lt : null },
          cls: `${can ? '' : 'cant'} ${ui.sel === c.uid ? 'sel' : ''} ${isNew ? 'drawn' : ''}`,
          attrs: `data-uid="${c.uid}" style="left:${start + i * spacing}px;transform:translateY(${dy}px) rotate(${rot}deg);z-index:${i + 1};${isNew ? 'animation-delay:' + (i * 0.05) + 's' : ''}"`,
        }).replace('<div class="c-cost">', `<div class="c-key" style="position:absolute;right:4px;bottom:2px;font-size:13px;color:#786f82">${i < 9 ? i + 1 : ''}</div><div class="c-cost">`);
      }).join('');
      ui.lastHand = new Set(s.hand.map((c) => c.uid));
      $$('.card', hand).forEach((el) => el.addEventListener('pointerdown', (e) => onCardDown(e, el.dataset.uid)));
    }

    function renderHud() {
      const en = $('#energy');
      en.className = 'energy' + (s.player.energy ? '' : ' empty');
      en.innerHTML = `${s.player.energy}/${BPD.CONFIG.energyPerTurn}<small>ENERGY</small>`;
      en.dataset.tip = '<b>Energy</b><br>Cards cost energy (the gem on each card). You get 3 energy every turn.';
      $('#pdraw').innerHTML = `<b>${s.draw.length}</b><small>DRAW</small>`;
      $('#pdraw').dataset.tip = '<b>Draw pile</b><br>Cards you will draw. When it runs out, your discard pile is shuffled back in. Click to view.';
      $('#pdisc').innerHTML = `<b>${s.discard.length}</b><small>DISCARD</small>${s.faded.length ? `<small style="color:#e07ad6">${s.faded.length} faded</small>` : ''}`;
      $('#pdisc').dataset.tip = '<b>Discard pile</b><br>Played cards and unplayed cards at end of turn go here. Powers and Fade cards are removed for this fight instead. Click to view.';
      const btn = $('#endbtn');
      btn.disabled = s.phase !== 'player' || ui.busy;
      const playable = s.hand.some((c) => BPD.CARDS[c.id].cost <= s.player.energy);
      btn.classList.toggle('green', s.phase === 'player' && !playable);
      btn.classList.toggle('gold', !(s.phase === 'player' && !playable));
      const hint = $('#chint');
      if (s.phase !== 'player') hint.textContent = 'Enemy turn...';
      else if (ui.sel) hint.textContent = 'Choose a target: click an enemy (or ←/→ then Enter) · Esc or right-click cancels';
      else if (!playable) hint.textContent = 'No playable cards: press E to end turn';
      else hint.textContent = 'Play cards, then press E to end turn';
      $('#clog').innerHTML = s.log.slice(-4).map((l) => `<div>${esc(l)}</div>`).join('');
      // Update HP in the top bar.
      const hpb = $('.topbar .hpbar');
      if (hpb) { hpb.querySelector('i').style.width = Math.round((100 * s.player.hp) / s.player.maxHp) + '%'; hpb.querySelector('span').textContent = s.player.hp + ' / ' + s.player.maxHp; }
    }

    function renderAll() { renderField(); renderHand(); renderHud(); }
    // Refresh only the selected card's numbers for the hovered target (keeps the hand from jumping).
    function updateSelText() {
      const el = $(`.hand .card[data-uid="${ui.sel}"] .c-text > div`);
      if (!el) return;
      const inst = s.hand.find((c) => c.uid === ui.sel);
      const d = BPD.CARDS[inst.id];
      el.innerHTML = UI.fmtText(d.text, d, { p: s.player, t: liveTarget() });
    }

    // Map engine events to feedback.
    function unitCenter(uid, dy) {
      const el = $(`.unit[data-uid="${uid}"] .spr`);
      if (!el) return { x: 640, y: 300 };
      const rr = UI.rectInStage(el);
      return { x: rr.x + rr.w / 2, y: rr.y + rr.h * (dy == null ? 0.4 : dy) };
    }
    function animate(evs, delayBefore = 0) {
      let lag = delayBefore;
      for (const ev of evs) {
        const delay = lag;
        const fire = (fn) => later(fn, delay);
        switch (ev.type) {
          case 'hit': {
            lag += 90;
            fire(() => {
              const c = unitCenter(ev.target);
              const el = $(`.unit[data-uid="${ev.target}"]`);
              if (ev.blocked) {
                sfx.play('blocked');
                UI.floater(c.x + 30, c.y - 20, 'BLOCK ' + ev.blocked, '#a2d8ec', 2);
              }
              if (ev.amount > 0) {
                const col = ev.kind === 'poison' ? '#c4e86a' : ev.kind === 'thorns' ? '#86c95b' : ev.target === 'player' ? '#ff6b5b' : '#ffffff';
                UI.floater(c.x, c.y, '-' + ev.amount, col, ev.amount >= 15 ? 6 : 5);
                if (ev.kind === 'attack') UI.slash(c.x, c.y + 10, ev.target === 'player' ? '#ff8a80' : '#fff3b0', ev.amount >= 12);
                UI.burst(c.x, c.y, ev.kind === 'poison' ? ['#c4e86a', '#86c95b'] : ['#d64541', '#ff8a80', '#ffffff'], Math.min(30, 6 + ev.amount), { speed: 4 });
                if (el) { const sp = el.querySelector('.spr'); sp.classList.add('flash'); setTimeout(() => sp.classList.remove('flash'), 110); el.classList.remove('jolt'); void el.offsetWidth; el.classList.add('jolt'); }
                if (ev.kind !== 'poison' && ev.kind !== 'thorns') {
                  sfx.play(ev.target === 'player' ? 'hurt' : ev.amount >= 15 ? 'bighit' : 'hit');
                }
                if (ev.target === 'player' && ev.amount >= 8) UI.shake(false);
                if (ev.amount >= 20) UI.shake(true);
              } else if (ev.blocked) UI.ring(c.x, c.y, '#a2d8ec');
            });
            break;
          }
          case 'block': fire(() => { const c = unitCenter(ev.target); UI.floater(c.x, c.y - 30, '+' + ev.amount, '#a2d8ec', 4); UI.burst(c.x, c.y, ['#a2d8ec', '#4c80c9'], 10, { speed: 2.5 }); UI.ring(c.x, c.y + 20, '#a2d8ec'); sfx.play('block'); }); break;
          case 'heal': if (ev.amount > 0) fire(() => { const c = unitCenter(ev.target); UI.floater(c.x, c.y - 30, '+' + ev.amount, '#86c95b', 4); UI.burst(c.x, c.y, ['#86c95b', '#c4e86a'], 14, { speed: 2.5, up: 2 }); sfx.play('heal'); }); break;
          case 'status': {
            if (ev.n <= 0) break;
            lag += 40;
            fire(() => {
              const c = unitCenter(ev.target, 0.1);
              const kw = BPD.KEYWORDS[ev.key];
              UI.floater(c.x, c.y - 10, '+' + ev.n + ' ' + (kw ? kw.name : ev.key), ST_COLOR[ev.key] || '#fff', 2);
              const bad = ['poison', 'weak', 'vulnerable'].includes(ev.key);
              sfx.play(bad ? (ev.key === 'poison' ? 'poison' : 'debuff') : 'buff');
            });
            break;
          }
          case 'poison': fire(() => { sfx.play('poison'); const c = unitCenter(ev.target, 0.6); UI.burst(c.x, c.y, ['#c4e86a', '#86c95b', '#3c8048'], 16, { speed: 1.5, up: 2.5, grav: -0.05 }); }); lag += 120; break;
          case 'thorns': fire(() => { sfx.play('thorns'); const c = unitCenter(ev.target, 0.1); UI.floater(c.x, c.y - 20, 'THORNS', '#86c95b', 2); }); break;
          case 'death': fire(() => { sfx.play('death'); const c = unitCenter(ev.target, 0.5); UI.burst(c.x, c.y, ['#f2ecdf', '#b3abbb', '#786f82'], 30, { speed: 5 }); }); break;
          case 'phase': fire(() => { sfx.play('phase'); UI.shake(true); UI.flash('#d6454188', 600); UI.banner(ev.text, '#ff8a80', 'Phase 2'); }); lag += 400; break;
          case 'summon': fire(() => sfx.play('summon')); break;
          case 'shuffle': fire(() => { sfx.play('shuffle'); const rr = UI.rectInStage($('#pdraw')); UI.floater(rr.x + 40, rr.y - 10, 'SHUFFLE', '#e07ad6', 2); }); break;
          case 'draw': fire(() => sfx.play('draw')); break;
          case 'play': {
            const def = BPD.CARDS[ev.card];
            fire(() => {
              const attack = { bulwark: 'strike', blight: 'venomCast', ember: 'fireCast' };
              if (def.type === 'attack') sfx.play(attack[def.set]);
              else if (def.type === 'power') sfx.play('power');
              const hero = $('.unit.hero');
              if (hero && def.type === 'attack') { hero.classList.remove('lunge-r'); void hero.offsetWidth; hero.classList.add('lunge-r'); }
              const c = unitCenter('player');
              const col = { bulwark: '#a2d8ec', blight: '#c4e86a', ember: '#f5c447' }[def.set];
              UI.burst(c.x, c.y, [col, '#ffffff'], 8, { speed: 3 });
            });
            lag += 120;
            break;
          }
          case 'act': fire(() => { sfx.play(ev.attacking ? 'enemyStrike' : 'enemyCast'); const el = $(`.unit[data-uid="${ev.target}"]`); if (el) { el.classList.remove('lunge-l'); void el.offsetWidth; el.classList.add('lunge-l'); } }); lag += 150; break;
          default: break;
        }
      }
      return lag;
    }

    function flush(delay) {
      const evs = s.events.splice(0);
      for (const ev of evs) {
        if (ev.type === 'death' && ev.target !== 'player') ui.justDied.add(ev.target);
        if (ev.type === 'summon') ui.summoned.add(ev.target);
      }
      renderAll();
      const lag = animate(evs, delay);
      if (ui.justDied.size || ui.summoned.size) later(() => {
        ui.justDied.clear(); ui.summoned.clear();
        if (!ui.busy) renderField();
      }, 800);
      return lag;
    }

    // ---- Input -----------------------------------------------------------------
    function cancelSel(quiet = false) {
      if (ui.sel && !quiet) sfx.play('back');
      ui.sel = null;
      markTargets(false);
      $('#arrow').innerHTML = '';
      renderHand(); renderHud();
    }
    function markTargets(on) {
      $$('.unit.enemy').forEach((el) => el.classList.toggle('targetable', on && !s.enemies.find((e) => e.uid === el.dataset.uid).dead));
    }
    function tryPlay(uid, targetUid) {
      if (ui.busy) return;
      const chk = BPD.canPlay(s, uid);
      if (!chk.ok) { sfx.play('deny'); UI.toast(chk.reason, 'bad', 1400); return; }
      const cardEl = $(`.hand .card[data-uid="${uid}"]`);
      const from = cardEl ? UI.rectInStage(cardEl) : null;
      const dest = targetUid && chk.def.target === 'enemy' ? unitCenter(targetUid) : chk.def.target === 'all' ? { x: 900, y: 300 } : unitCenter('player');
      const res = BPD.playCard(s, uid, targetUid);
      ui.sel = null; ui.hoverTarget = null; markTargets(false); $('#arrow').innerHTML = '';
      if (!res.ok) { sfx.play('deny'); UI.toast(res.reason, 'bad', 1400); renderAll(); return; }
      if (from) {
        sfx.play('card');
        flyCard(chk.def.id, from, dest);
      }
      const lag = flush(from ? 200 : 0);
      checkEnd(lag);
      if (!s.result) UI.save();
    }
    // Played card flies from the hand to its target, then bursts.
    function flyCard(id, from, to) {
      const g = document.createElement('div');
      g.className = 'fly-card';
      g.style.left = from.x + 'px'; g.style.top = from.y + 'px';
      g.innerHTML = UI.cardHTML(id, { noTip: true });
      $('#floaters').appendChild(g);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        g.style.transform = `translate(${to.x - from.x - 75}px, ${to.y - from.y - 105}px) scale(0.35) rotate(12deg)`;
        g.style.opacity = '0';
      }));
      const col = { bulwark: '#a2d8ec', blight: '#c4e86a', ember: '#f5c447' }[BPD.CARDS[id].set];
      setTimeout(() => { UI.burst(to.x, to.y, [col, '#ffffff'], 18, { speed: 4 }); g.remove(); }, 210);
    }
    function selectCard(uid) {
      if (ui.busy || s.phase !== 'player') return;
      const chk = BPD.canPlay(s, uid);
      if (!chk.ok) { sfx.play('deny'); UI.toast(chk.reason, 'bad', 1400); return; }
      const alive = BPD.aliveEnemies(s);
      if (BPD.needsTarget(chk.def) && alive.length > 1) {
        if (ui.sel === uid) { cancelSel(); return; }
        ui.sel = uid; ui.targetIdx = 0;
        sfx.play('aim');
        renderHand(); markTargets(true); renderHud();
      } else tryPlay(uid, alive[0] && alive[0].uid);
    }
    function onEnemyClick(uid) {
      if (!ui.sel) return;
      const e = s.enemies.find((x) => x.uid === uid);
      if (!e || e.dead) return;
      tryPlay(ui.sel, uid);
    }
    function enemyAt(pt) {
      for (const el of $$('.unit.enemy')) {
        const e = s.enemies.find((x) => x.uid === el.dataset.uid);
        if (!e || e.dead) continue;
        const rr = UI.rectInStage(el);
        if (pt.x >= rr.x - 10 && pt.x <= rr.x + rr.w + 10 && pt.y >= rr.y - 10 && pt.y <= rr.y + rr.h) return el.dataset.uid;
      }
      return null;
    }
    function onCardDown(e, uid) {
      if (e.button !== 0 || ui.busy) return;
      e.preventDefault();
      const start = UI.toStage(e.clientX, e.clientY);
      ui.drag = { uid, start, moved: false, ghost: null };
      const move = (ev) => {
        if (!ui.drag) return;
        const pt = UI.toStage(ev.clientX, ev.clientY);
        if (!ui.drag.moved && Math.hypot(pt.x - start.x, pt.y - start.y) > 12) {
          const chk = BPD.canPlay(s, uid);
          if (!chk.ok) return;
          ui.drag.moved = true;
          UI.state.dragging = true; UI.hideTip();
          if (ui.sel) cancelSel(true);
          sfx.play('aim');
          const g = document.createElement('div');
          g.className = 'drag-ghost';
          g.innerHTML = UI.cardHTML(s.hand.find((c) => c.uid === uid).id, { noTip: true });
          $('#floaters').appendChild(g);
          ui.drag.ghost = g;
          const src = $(`.hand .card[data-uid="${uid}"]`); if (src) src.style.opacity = '0.25';
          if (BPD.needsTarget(chk.def)) markTargets(true);
        }
        if (ui.drag.moved) {
          ui.drag.ghost.style.left = pt.x + 'px'; ui.drag.ghost.style.top = pt.y + 'px';
          const over = enemyAt(pt);
          $$('.unit.enemy').forEach((el) => el.classList.toggle('hovered', el.dataset.uid === over));
        }
      };
      const up = (ev) => {
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
        const d = ui.drag; ui.drag = null; UI.state.dragging = false;
        if (!d) return;
        if (!d.moved) { selectCard(uid); return; }
        if (d.ghost) d.ghost.remove();
        $$('.unit.enemy').forEach((el) => el.classList.remove('hovered'));
        const pt = UI.toStage(ev.clientX, ev.clientY);
        const def = BPD.CARDS[s.hand.find((c) => c.uid === uid).id];
        if (BPD.needsTarget(def)) {
          const t = enemyAt(pt) || (BPD.aliveEnemies(s).length === 1 && pt.y < 470 ? BPD.aliveEnemies(s)[0].uid : null);
          markTargets(false);
          if (t) tryPlay(uid, t);
          else { sfx.play('back'); renderHand(); }
        } else if (pt.y < 470) tryPlay(uid, null);
        else { sfx.play('back'); renderHand(); }
      };
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up);
    }
    // Targeting arrow from the selected card to the mouse.
    const onMove = (e) => {
      if (!ui.sel) return;
      const src = $(`.hand .card[data-uid="${ui.sel}"]`);
      if (!src) return;
      const rr = UI.rectInStage(src);
      const a = { x: rr.x + rr.w / 2, y: rr.y + 10 };
      const b = UI.toStage(e.clientX, e.clientY);
      const mx = (a.x + b.x) / 2, my = Math.min(a.y, b.y) - 120;
      $('#arrow').innerHTML = `<path d="M${a.x},${a.y} Q${mx},${my} ${b.x},${b.y}" stroke="#14101e" stroke-width="14" fill="none" stroke-linecap="round"/>
        <path d="M${a.x},${a.y} Q${mx},${my} ${b.x},${b.y}" stroke="#f5c447" stroke-width="7" fill="none" stroke-dasharray="14 8" stroke-linecap="round"/>
        <circle cx="${b.x}" cy="${b.y}" r="11" fill="#f5c447" stroke="#14101e" stroke-width="4"/>`;
    };
    const onKey = (e) => {
      if (UI.state.screen !== 'combat' || UI.state.modalOpen) return;
      if ((e.key === ' ' || e.key === 'Enter') && e.target.closest?.('button, [role=button]')) return;
      if (e.key === 'Escape') { if (ui.sel) cancelSel(); return; }
      if ((e.key === 'e' || e.key === 'E' || e.key === ' ') && !ui.sel) { e.preventDefault(); endTurn(); return; }
      const alive = BPD.aliveEnemies(s);
      if (ui.sel && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Tab')) {
        e.preventDefault();
        ui.targetIdx = (ui.targetIdx + (e.key === 'ArrowLeft' ? -1 : 1) + alive.length) % alive.length;
        if (!e.repeat) sfx.play('aim');
        $$('.unit.enemy').forEach((el) => el.classList.toggle('hovered', el.dataset.uid === alive[ui.targetIdx].uid));
        return;
      }
      if (ui.sel && e.key === 'Enter') { tryPlay(ui.sel, alive[ui.targetIdx] && alive[ui.targetIdx].uid); return; }
      const n = Number(e.key);
      if (n >= 1 && n <= 9 && s.hand[n - 1]) {
        if (ui.sel && /^[1-4]$/.test(e.key) && false) return;
        selectCard(s.hand[n - 1].uid);
      }
    };
    const onCtx = (e) => { if (ui.sel) { e.preventDefault(); cancelSel(); } };
    const onBgClick = (e) => {
      if (!ui.sel) return;
      if (e.target.closest('.unit.enemy') || e.target.closest('.hand .card')) return;
      cancelSel();
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('keydown', onKey);
    document.addEventListener('contextmenu', onCtx);
    $('#screen').addEventListener('click', onBgClick);
    UI.state.cleanup = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('contextmenu', onCtx);
      $('#screen').removeEventListener('click', onBgClick);
      UI.state.dragging = false;
    };

    // ---- Turn flow -------------------------------------------------------------
    function endTurn() {
      if (ui.busy || s.phase !== 'player') return;
      if (ui.sel) cancelSel(true);
      ui.busy = true;
      BPD.endPlayerTurn(s);
      flush();
      sfx.play('enemyturn');
      UI.banner('ENEMY TURN', '#ff8a80');
      later(stepEnemy, 900);
    }
    function stepEnemy() {
      const more = BPD.enemyStep(s);
      const lag = flush();
      if (s.result) { checkEnd(lag); return; }
      if (more) later(stepEnemy, Math.max(650, lag + 350));
      else later(() => {
        BPD.finishEnemyTurn(s);
        ui.busy = false;
        const lag2 = flush();
        if (s.result) { checkEnd(lag2); return; }
        sfx.play('turn');
        UI.banner('YOUR TURN', '#86c95b');
        UI.save();
      }, Math.max(500, lag + 250));
    }
    function checkEnd(lag) {
      if (!s.result) return;
      ui.busy = true;
      renderHud();
      const won = s.result === 'won';
      later(() => {
        const res = BPD.finishCombat(p, r);
        UI.save();
        if (won) {
          if (r.pending.kind === 'victory') UI.show('runVictory');
          else UI.show('map');
        } else UI.show('runDefeat');
        return res;
      }, (lag || 0) + (won ? 900 : 1300));
    }

    renderAll();
    if (s.turn === 1 && s.played === 0) {
      // Everyone walks onto the floor at the start of a fight.
      $$('.unit.hero').forEach((el) => el.classList.add('walk-in-l'));
      $$('.unit.enemy').forEach((el, i) => { el.classList.add('walk-in-r'); el.style.animationDelay = (i * 0.12) + 's'; });
      setTimeout(() => $$('.unit').forEach((el) => { el.classList.toggle('walk-in-l', false); el.classList.toggle('walk-in-r', false); }), 1500);
      if (node.type === 'boss') later(() => {
        UI.banner(BPD.ENEMIES[s.enemies[0].id].name.toUpperCase(), '#f5c447', 'BOSS');
        sfx.play('bossIntro');
      }, 200);
      else if (node.type === 'elite') later(() => {
        UI.banner('ELITE', '#ff8a80');
        sfx.play('eliteIntro');
      }, 200);
      else later(() => sfx.play('battleStart'), 200);
    }
    if (!p.seenTips.combat) {
      const box = document.createElement('div');
      box.className = 'tipbox panel';
      box.innerHTML = `<b>3 energy</b> per turn (yellow orb). Click a card to play it. Targeted cards: click an enemy, or drag the card onto it.<br>
        A sword above an enemy is the damage it will deal next turn. <b>Block</b> absorbs it. Press <b>E</b> to end your turn.
        <div style="text-align:right;margin-top:8px"><button class="btn small gold" id="tipok">Got it</button></div>`;
      $('#screen').appendChild(box);
      $('#tipok').onclick = (ev) => { ev.stopPropagation(); box.remove(); p.seenTips.combat = true; UI.save(); sfx.play('click'); };
    }
    UI.save();
  };

  // ---- Run end screens ------------------------------------------------------------
  UI.screens.runVictory = () => {
    const p = P(), r = run();
    if (!r) { UI.show('hub'); return; }
    sfx.play('victory');
    const pd = r.pending;
    const unlockedDiff = BPD.DIFFICULTIES[r.difficulty + 1];
    const unlockMsg = unlockedDiff && p.bossWins[r.difficulty] === 1 ? `<div class="unlock-msg">★ ${unlockedDiff.name} difficulty unlocked</div>` : '';
    const choices = BPD.PACK_ORDER.filter((id) => BPD.isPackUnlocked(p, id)).map((id) => `<div class="choice panel" data-act="pack" data-arg="${id}">
      <img src="${art.packURL(id)}" style="width:72px;height:108px" alt=""><h4>${esc(BPD.PACKS[id].name)}</h4><p>${esc(BPD.PACKS[id].tagline)}</p></div>`).join('');
    UI.render(`<div class="screen result-screen">
      ${UI.bgHTML(art.hasImg('bg_boss') ? 'bg_boss' : 'bg_combat', -150, art.dungeonBgURL(2), 'filter:brightness(0.6)')}
      <div class="center panel">
        <h2 style="margin:0">${heading('Dungeon cleared!')}</h2>
        <p><b>${BPD.DIFFICULTIES[r.difficulty].name}</b> cleared</p>
        ${pd.reward ? rewardLine(pd.reward) : ''}
        <div class="hint">Whole run: <span class="gold-t">+${r.earned.gold} gold</span> · <span class="xp-t">+${r.earned.xp} XP</span> · ${r.cleared} room${r.cleared === 1 ? '' : 's'}</div>
        ${unlockMsg}
        <p style="margin-top:16px"><b>Pick ${(pd.packs || 1) > 1 ? (pd.packs || 1) + ' bonus packs (same type)' : 'a bonus pack'}:</b></p>
        <div class="choice-grid">${choices}</div>
      </div>
    </div>`, {
      pack: (id) => {
        p.packs[id] = (p.packs[id] || 0) + (pd.packs || 1);
        r.earned.packs += pd.packs || 1;
        p.run = null;
        UI.save();
        sfx.play('coin');
        UI.modal(`<h2>${heading('Bonus pack!')}</h2><div style="text-align:center"><img src="${art.packURL(id)}" style="width:120px;height:180px" alt=""></div>
          <p style="text-align:center">A ${esc(BPD.PACKS[id].name)} was added to your shop.</p>
          <div class="actions"><button class="btn gold big" data-act="open">Open it now</button><button class="btn" data-act="camp">Main menu</button></div>`, {
          open: () => UI.show('opening', id), camp: () => UI.show('hub'),
        });
      },
    });
    UI.burst(640, 200, ['#f5c447', '#fff3b0', '#e87d3e'], 120, { speed: 8 });
    celebrateLevel();
  };

  UI.screens.runDefeat = () => {
    const p = P(), r = run();
    if (!r) { UI.show('hub'); return; }
    sfx.play('defeat');
    const L = BPD.levelInfo(p.xp);
    const floor = r.path.length;
    const earned = Object.assign({}, r.earned);
    p.run = null;
    UI.save();
    UI.render(`<div class="screen result-screen defeat">
      ${UI.bgHTML('bg_combat', -150, art.dungeonBgURL(0), 'filter:brightness(0.35) saturate(0.4)')}
      <div class="center panel">
        <h2 style="margin:0">${heading('You fell…')}</h2>
        <div style="margin:16px 0"><img src="${art.spriteURL('bones', 6)}" alt=""></div>
        <p>Defeated on floor <b>${floor}</b> of ${BPD.MAP_LAYERS}. Kept:</p>
        <div class="reward-line"><span class="gold-t">${UI.icon('coin', 3)} +${earned.gold}</span><span class="xp-t">${UI.icon('xp', 3)} +${earned.xp} XP</span></div>
        <div class="hint">Level ${L.level} · ${L.into}/${L.need} XP to next level · You have ${p.gold} gold (${Math.floor(p.gold / BPD.CONFIG.packCost)} packs' worth)</div>
        <div class="actions"><button class="btn gold big" data-act="camp">Main menu</button></div>
      </div>
    </div>`, { camp: () => UI.show('hub') });
  };
})(typeof window !== 'undefined' ? window : globalThis);
