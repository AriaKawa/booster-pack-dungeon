// Booster Pack Dungeon — UI framework and out-of-dungeon screens (title, hub, shop, pack opening, collection).
(function (G) {
  const BPD = G.BPD;
  const art = BPD.art, sfx = BPD.sfx, CFG = BPD.CONFIG;
  const UI = (BPD.UI = {});

  // ---- Basics ----------------------------------------------------------------
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  UI.$ = $; UI.$$ = $$; UI.esc = esc;

  // Full-screen scene: a generated 192x128 background at exactly 7x, or the fallback image.
  UI.bgHTML = (key, top, fallback, style) => (art.hasImg(key)
    ? `<img class="bg scene" src="${art.assetURL(key, 1)}" style="left:-32px;top:${top}px;width:1344px;height:896px;${style || ''}" alt="">`
    : `<img class="bg" src="${fallback}" style="${style || ''}" alt="">`);
  UI.pix = (str, color, scale, cls) => `<img class="pix ${cls || ''}" src="${art.textURL(str, color || '#fff3b0', scale || 3)}" alt="${esc(str)}" draggable="false">`;
  UI.icon = (name, scale, cls) => `<img class="${cls || ''}" src="${art.iconURL(name, scale || 2)}" draggable="false" alt="">`;
  UI.small = (name, scale) => `<img src="${art.smallURL(name, scale || 3)}" draggable="false" alt="">`;
  const pix = UI.pix;

  UI.state = { screen: null, P: null };
  UI.save = () => { BPD.saveProfile(UI.state.P); };

  // Stage scaling to fit the window.
  UI.scale = 1;
  function fit() {
    const st = $('#stage');
    const s = Math.min(G.innerWidth / 1280, G.innerHeight / 720);
    UI.scale = s;
    st.style.transform = `translate(-50%, -50%) scale(${s})`;
    st.style.transformOrigin = '50% 50%';
    st.style.left = '50%'; st.style.top = '50%';
    st.style.marginLeft = '0'; st.style.marginTop = '0';
  }
  UI.fit = fit;
  // Client coordinates -> stage coordinates.
  UI.toStage = (cx, cy) => {
    const r = $('#stage').getBoundingClientRect();
    return { x: (cx - r.left) / UI.scale, y: (cy - r.top) / UI.scale };
  };
  UI.rectInStage = (el) => {
    const r = el.getBoundingClientRect();
    const s = $('#stage').getBoundingClientRect();
    return { x: (r.left - s.left) / UI.scale, y: (r.top - s.top) / UI.scale, w: r.width / UI.scale, h: r.height / UI.scale };
  };

  // Delegated click actions: elements with data-act call handlers[act](arg, el, event).
  UI.bind = (root, handlers) => {
    $$('[data-act]', root).forEach((el) => {
      el.addEventListener('click', (e) => {
        const fn = handlers[el.dataset.act];
        if (!fn) return;
        if (el.disabled || el.classList.contains('disabled')) { sfx.play('deny'); if (el.dataset.why) UI.toast(el.dataset.why, 'bad'); return; }
        e.stopPropagation();
        if (!el.dataset.silent) sfx.play('click');
        fn(el.dataset.arg, el, e);
      });
    });
  };

  UI.show = (name, ...args) => {
    const changed = UI.state.screen !== name;
    // Leaving the collection marks newly pulled cards as seen.
    if (changed && UI.state.screen === 'collection' && UI.state.P.newCards && Object.keys(UI.state.P.newCards).length) { UI.state.P.newCards = {}; UI.save(); }
    UI.closeModal(true);
    UI.hideTip();
    if (changed) {
      const f = $('#fade');
      if (f) { f.style.transition = 'none'; f.style.opacity = '1'; requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transition = 'opacity 260ms ease-out'; f.style.opacity = '0'; })); }
    }
    if (UI.state.cleanup) { try { UI.state.cleanup(); } catch (e) { /* ignore */ } UI.state.cleanup = null; }
    UI.state.screen = name;
    $('#floaters').innerHTML = '';
    UI.screens[name](...args);
    if (BPD.music && UI.state.screen === name) BPD.music.forScreen(name);
  };
  UI.screens = {};
  UI.render = (html, handlers, cls) => {
    const sc = $('#screen');
    sc.className = cls || '';
    sc.innerHTML = html;
    UI.bind(sc, handlers || {});
    return sc;
  };

  // ---- Toasts, modals, tooltips, flashes, particles --------------------------
  UI.toast = (msg, kind, ms) => {
    const t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.innerHTML = msg;
    $('#toasts').appendChild(t);
    while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, ms || 2200);
  };

  UI.modal = (html, handlers, opts) => {
    opts = opts || {};
    UI.closeModal(true);
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `<div class="modal panel ${opts.cls || ''}" style="${opts.width ? 'width:' + opts.width + 'px' : ''}">${html}</div>`;
    $('#modal-root').appendChild(back);
    UI.bind(back, handlers || {});
    if (opts.dismiss) back.addEventListener('click', (e) => { if (e.target === back) UI.closeModal(); });
    UI.state.modalOpen = true;
    return back;
  };
  UI.closeModal = () => { $('#modal-root').innerHTML = ''; UI.state.modalOpen = false; };
  UI.confirm = (title, text, yes, onYes) => {
    UI.modal(`<h2><span class="ribbon">${pix(title, '#fff3b0', 3)}</span></h2><p style="text-align:center;max-width:480px">${text}</p>
      <div class="actions"><button class="btn red" data-act="yes">${esc(yes)}</button><button class="btn" data-act="no">Cancel</button></div>`,
    { yes: () => { UI.closeModal(); onYes(); }, no: () => UI.closeModal() }, { dismiss: true });
  };

  // Tooltips: any element with data-tip (HTML).
  let tipEl = null;
  function placeTip(e) {
    const tip = $('#tip');
    const p = UI.toStage(e.clientX, e.clientY);
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let x = p.x + 18, y = p.y + 18;
    if (x + w > 1270) x = p.x - w - 14;
    if (y + h > 710) y = p.y - h - 14;
    tip.style.left = Math.max(6, x) + 'px';
    tip.style.top = Math.max(6, y) + 'px';
  }
  document.addEventListener('mouseover', (e) => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (t === tipEl) return;
    tipEl = t;
    const tip = $('#tip');
    if (!t || UI.state.dragging) { tip.style.display = 'none'; return; }
    tip.innerHTML = t.dataset.tip;
    tip.style.display = 'block';
    placeTip(e);
  });
  document.addEventListener('mousemove', (e) => { if (tipEl && $('#tip').style.display === 'block') placeTip(e); });
  document.addEventListener('pointerdown', () => { const t = $('#tip'); if (t) t.style.display = 'none'; tipEl = null; });
  UI.hideTip = () => { tipEl = null; const t = $('#tip'); if (t) t.style.display = 'none'; };

  UI.flash = (color, ms) => {
    const f = $('#flash');
    f.style.transition = 'none'; f.style.background = color; f.style.opacity = '0.75';
    requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transition = `opacity ${ms || 500}ms ease-out`; f.style.opacity = '0'; }));
  };
  UI.shake = (big) => {
    const s = $('#screen');
    s.classList.remove('shake', 'shake-big');
    void s.offsetWidth;
    s.classList.add(big ? 'shake-big' : 'shake');
  };

  // Particles on a canvas overlay (stage coordinates).
  const parts = [];
  let fxRunning = false;
  UI.burst = (x, y, colors, n, opts) => {
    opts = opts || {};
    colors = Array.isArray(colors) ? colors : [colors];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (opts.speed || 4) * (0.4 + Math.random());
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opts.up || 1.5), life: 1, decay: 0.012 + Math.random() * 0.02 * (opts.fast ? 2 : 1),
        size: (opts.size || 4) * (Math.random() < 0.3 ? 2 : 1), color: colors[Math.floor(Math.random() * colors.length)], grav: opts.grav == null ? 0.12 : opts.grav });
    }
    if (!fxRunning) { fxRunning = true; requestAnimationFrame(tickFx); }
  };
  // A pixel slash streak across a target (attack impact).
  UI.slash = (x, y, color, big) => {
    const ang = -0.75 + (Math.random() - 0.5) * 0.5;
    parts.push({ kind: 'slash', x, y, ang, len: big ? 150 : 110, life: 1, decay: 0.07, color: color || '#ffffff', size: big ? 14 : 10 });
    if (big) parts.push({ kind: 'slash', x, y, ang: ang + 1.4, len: 120, life: 1, decay: 0.08, color: color || '#ffffff', size: 10 });
    if (!fxRunning) { fxRunning = true; requestAnimationFrame(tickFx); }
  };
  // Expanding pixel ring (block, buffs).
  UI.ring = (x, y, color) => {
    parts.push({ kind: 'ring', x, y, life: 1, decay: 0.05, color, r: 10 });
    if (!fxRunning) { fxRunning = true; requestAnimationFrame(tickFx); }
  };
  function tickFx() {
    const cv = $('#fx');
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 1280, 720);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      if (p.kind === 'slash') {
        p.life -= p.decay;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        const grow = Math.min(1, (1 - p.life) * 4);
        const half = (p.len * grow) / 2;
        ctx.save(); ctx.translate(Math.round(p.x), Math.round(p.y)); ctx.rotate(p.ang);
        ctx.globalAlpha = Math.min(1, p.life * 1.6);
        ctx.fillStyle = '#140f1e'; ctx.fillRect(-half - 3, -p.size * p.life / 2 - 3, half * 2 + 6, p.size * p.life + 6);
        ctx.fillStyle = p.color; ctx.fillRect(-half, -p.size * p.life / 2, half * 2, p.size * p.life);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(-half * 0.7, -1, half * 1.4, 3);
        ctx.restore();
        continue;
      }
      if (p.kind === 'ring') {
        p.life -= p.decay; p.r += 4;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        ctx.globalAlpha = p.life; ctx.fillStyle = p.color;
        const n = 20;
        for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; ctx.fillRect(Math.round(p.x + Math.cos(a) * p.r) - 3, Math.round(p.y + Math.sin(a) * p.r * 0.6) - 3, 6, 6); }
        continue;
      }
      p.x += p.vx; p.y += p.vy; p.vy += p.grav; p.vx *= 0.985; p.life -= p.decay;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, p.life * 1.5);
      ctx.fillStyle = p.color;
      const s = Math.round(p.size);
      ctx.fillRect(Math.round(p.x / 2) * 2, Math.round(p.y / 2) * 2, s, s);
    }
    ctx.globalAlpha = 1;
    if (parts.length) requestAnimationFrame(tickFx); else fxRunning = false;
  }

  // Floating text (pixel font) at stage coordinates.
  UI.floater = (x, y, text, color, scale) => {
    const d = document.createElement('div');
    d.className = 'floater';
    d.style.left = x + 'px'; d.style.top = y + 'px';
    d.innerHTML = pix(text, color, scale || 4);
    $('#floaters').appendChild(d);
    setTimeout(() => d.remove(), 1050);
  };
  UI.banner = (text, color, sub) => {
    const b = document.createElement('div');
    b.className = 'banner';
    b.innerHTML = `<div>${pix(text, color || '#fff3b0', 5)}${sub ? '<div style="text-align:center;margin-top:6px;font-size:18px;color:#b3abbb">' + esc(sub) + '</div>' : ''}</div>`;
    $('#floaters').appendChild(b);
    setTimeout(() => b.remove(), 1350);
  };

  // Ambient scenery: flickering wall torches with light pools, drifting dust, and a vignette.
  UI.ambient = (root, torches, dust) => {
    const frag = document.createElement('div');
    frag.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:1';
    let h = '<div class="vignette"></div>';
    torches.forEach(([x, y], i) => {
      h += `<div class="torch-glow" style="left:${x}px;top:${y + 10}px;animation-delay:${i * 0.7}s"></div>`;
      h += `<img class="torch" data-torch="${i}" style="left:${x - 17}px;top:${y - 30}px" src="${art.spriteURL('torch', 5, i % 3)}" alt="">`;
    });
    for (let i = 0; i < (dust || 0); i++) {
      h += `<div class="dust" style="left:${Math.random() * 1280}px;top:${120 + Math.random() * 420}px;animation-delay:${-Math.random() * 9}s;animation-duration:${7 + Math.random() * 6}s"></div>`;
    }
    frag.innerHTML = h;
    root.appendChild(frag);
    let f = 0;
    const iv = setInterval(() => {
      if (!frag.isConnected) { clearInterval(iv); return; }
      f++;
      frag.querySelectorAll('.torch').forEach((im, i) => { im.src = art.spriteURL('torch', 5, (f + i) % 3); });
    }, 140);
    return frag;
  };

  // ---- Card rendering ---------------------------------------------------------
  const KW_RE = /\b(Block|Poison|Thorns|Weak|Vulnerable|Strength|Charge|Fade|Power|ALL)\b/g;
  UI.plainText = (text) => String(text).replace(/[{}]/g, '');
  // Card text with keywords coloured. With `live` ({p: player, t: target|null}) the attack numbers
  // marked {N} are recalculated with Strength, Charge, Weak and the target's Vulnerable.
  UI.fmtText = (text, def, live) => {
    const charge = live ? (live.p.statuses.charge || 0) * ((def && def.chargeMult) || 1) : 0;
    const val = (n) => {
      if (!live) return `<b>${n}</b>`;
      const base = n + (def && def.bonus ? def.bonus(live.p) : 0);
      const v = BPD.calcAttack(live.p, live.t, base, charge);
      return `<b class="${v > n ? 'up' : v < n ? 'down' : ''}">${v}</b>`;
    };
    let h = String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
      .replace(KW_RE, (m) => `<span class="k k-${m.toLowerCase()}">${m}</span>`)
      .replace(/\{(\d+)\}|(\d+)/g, (m, tok, num) => (tok ? val(Number(tok)) : `<b>${num}</b>`));
    if (live && def && def.live) {
      const base = def.live(live.p, live.t);
      if (base != null) h += ` <span class="live">(now <b class="up">${BPD.calcAttack(live.p, live.t, base, charge)}</b>)</span>`;
    }
    return h;
  };
  const TYPE_NAME = { attack: 'Attack', skill: 'Skill', power: 'Power' };
  UI.cardTip = (id) => {
    const d = BPD.CARDS[id];
    let h = `<b>${esc(d.name)}</b> <span class="c-${d.rarity}">(${BPD.RARITY_INFO[d.rarity].name} ${TYPE_NAME[d.type]})</span><br>${esc(UI.plainText(d.text))}`;
    h += `<span class="kw">Cost: <b>${d.cost}</b> energy · ${d.target === 'enemy' ? 'Targets one enemy' : d.target === 'all' ? 'Hits all enemies' : 'Affects you'} · ${BPD.PACKS[d.set].name}</span>`;
    for (const k of d.keys || []) { const kw = BPD.KEYWORDS[k]; if (kw) h += `<span class="kw"><b>${kw.name}:</b> ${esc(kw.text)}</span>`; }
    return h;
  };
  UI.cardHTML = (id, o) => {
    o = o || {};
    const d = BPD.CARDS[id];
    return `<div class="card r-${d.rarity} s-${d.set} ${o.cls || ''}" data-card="${id}" ${o.attrs || ''} ${o.noTip ? '' : `data-tip="${esc(UI.cardTip(id))}"`}>
      <div class="c-cost">${d.cost}</div>
      <div class="c-name">${esc(d.name)}</div>
      <div class="c-art"><img src="${art.cardArtURL(id, o.gray)}" draggable="false" alt=""></div>
      <div class="c-type">${TYPE_NAME[d.type]} · ${BPD.RARITY_INFO[d.rarity].name}</div>
      <div class="c-text"><div>${UI.fmtText(d.text, d, o.live)}</div></div>
      ${o.badge || ''}
    </div>`;
  };

  // ---- Shared top bar ----------------------------------------------------------
  UI.topBar = (title, opts) => {
    opts = opts || {};
    const P = UI.state.P;
    const L = BPD.levelInfo(P.xp);
    return `<div class="topbar">
      ${opts.back ? `<button class="btn small" data-act="${opts.backAct || 'back'}">◀ ${esc(opts.back)}</button>` : ''}
      <div class="title">${pix(title, '#fff3b0', 3)}</div>
      <div class="stat" data-tip="<b>Level ${L.level}</b><br>${L.into} / ${L.need} XP to level ${L.level + 1}.<br>Blight Pack unlocks at level 3, Ember Pack at level 5.">
        <span class="lvl">Lv ${L.level}</span><div class="xpbar"><i style="width:${Math.round((100 * L.into) / L.need)}%"></i></div></div>
      <div class="stat gold-t" data-tip="<b>Gold</b><br>Earned in the dungeon. Spend it on booster packs (100 each).">${UI.icon('coin', 3)} ${P.gold}</div>
      <div class="stat shard-t" data-tip="<b>Shards</b><br>Your 3rd+ copy of a card becomes shards. Spend them to craft cards in the Collection.">${UI.icon('gem', 3)} ${P.shards}</div>
      ${UI.musicBtn()}
      <button class="btn icon-btn" data-act="mute" data-tip="Toggle all sound (M)">${P.settings.muted ? '🔇' : '🔊'}</button>
      <button class="btn icon-btn" data-act="help" data-tip="How to play">?</button>
    </div>`;
  };
  UI.musicBtn = () => `<button class="btn icon-btn ${UI.state.P.settings.music === false ? 'off' : ''}" data-act="music" data-tip="Toggle music">♪</button>`;
  UI.toggleMusic = () => {
    const P = UI.state.P;
    P.settings.music = P.settings.music === false;
    BPD.music.setEnabled(P.settings.music);
    UI.save();
    $$('[data-act="music"]').forEach((b) => b.classList.toggle('off', !P.settings.music));
  };
  UI.topHandlers = (extra) => Object.assign({
    mute: () => UI.toggleMute(),
    music: () => UI.toggleMusic(),
    help: () => UI.showGuide(0),
    back: () => UI.show('hub'),
  }, extra || {});
  UI.toggleMute = () => {
    const P = UI.state.P;
    P.settings.muted = !P.settings.muted;
    sfx.muted = P.settings.muted;
    UI.save();
    $$('[data-act="mute"]').forEach((b) => (b.textContent = P.settings.muted ? '🔇' : '🔊'));
    if (!P.settings.muted) { sfx.play('click'); if (BPD.music.wanted && P.settings.music !== false) BPD.music.setEnabled(true); }
  };

  // ---- Title scene ---------------------------------------------------------------
  // The scene was painted with its characters; tools/scene_actors.py cut each character back out
  // (grid position x, y on the 192x128 scene) so it can idle in place over the clean base.
  const SCENE_ACTORS = [
    { key: 'title_hero', x: 2, y: 70, anim: 'idle-breathe' },
    { key: 'title_fire', x: 34, y: 70, anim: 'idle-flame' },
    { key: 'title_imp', x: 130, y: 48, anim: 'idle-hover' },
    { key: 'title_skel', x: 129, y: 67, anim: 'idle-breathe', delay: 0.5 },
    { key: 'title_rat', x: 124, y: 104, anim: 'idle-sniff', delay: 0.9 },
  ];
  const SCENE_TOP = -176, SCENE_LEFT = -32, SCENE_S = 7;
  UI.sceneHTML = (style) => {
    if (!art.hasImg('title_base')) return UI.bgHTML('bg_title', SCENE_TOP, art.hubBgURL(), style);
    const layers = SCENE_ACTORS.filter((a) => art.hasImg(a.key)).map((a) => {
      const im = art.img(a.key);
      return `<img class="scene-actor ${a.anim}" style="left:${SCENE_LEFT + a.x * SCENE_S}px;top:${SCENE_TOP + a.y * SCENE_S}px;width:${im.width * SCENE_S}px;height:${im.height * SCENE_S}px;animation-delay:${a.delay || 0}s" src="${art.assetURL(a.key, 1)}" alt="">`;
    }).join('');
    return `<div class="scene" style="${style || ''}">
      <img class="bg scene" src="${art.assetURL('title_base', 1)}" style="left:${SCENE_LEFT}px;top:${SCENE_TOP}px;width:1344px;height:896px" alt="">
      ${layers}
      <div class="fire-glow" style="left:${SCENE_LEFT + 50 * SCENE_S}px;top:${SCENE_TOP + 96 * SCENE_S}px"></div>
      ${Array.from({ length: 12 }, (_, i) => `<i class="ember" style="left:${SCENE_LEFT + (42 + (i * 5) % 16) * SCENE_S}px;top:${SCENE_TOP + 84 * SCENE_S}px;animation-delay:${-(i * 0.41) % 3}s;animation-duration:${2.4 + (i % 4) * 0.5}s"></i>`).join('')}
      <div class="vignette"></div>
    </div>`;
  };

  // ---- Main screen (title + hub in one) ----------------------------------------
  // One illustrated scene with animated characters, a centre menu and a bottom icon row.
  const menuIcon = (k, s) => (art.hasImg(k) ? `<img src="${art.assetURL(k, s || 2)}" alt="">` : '');
  UI.screens.title = () => UI.show('hub');
  UI.screens.hub = () => {
    const P = UI.state.P;
    const L = BPD.levelInfo(P.xp);
    const unopened = BPD.PACK_ORDER.reduce((n, id) => n + (P.packs[id] || 0), 0);
    const newCards = Object.keys(P.newCards || {}).length;
    UI.render(`<div class="screen main-screen">
      ${UI.sceneHTML("filter:brightness(0.84) saturate(0.95)")}
      <div class="logo">${pix('BOOSTER PACK', '#f3dfe8', 6)}${pix('DUNGEON', '#f3dfe8', 10)}</div>
      <div class="stats-strip">
        <span class="lvl" data-tip="${L.into} / ${L.need} XP to level ${L.level + 1}<br>Next reward: ${esc(UI.levelRewardText(L.level + 1))}">Lv ${L.level}</span><div class="xpbar"><i style="width:${Math.round((100 * L.into) / L.need)}%"></i></div>
        <span class="gold-t" data-tip="Gold: buys packs">${UI.icon('coin', 2)} ${P.gold}</span>
        <span class="shard-t" data-tip="Shards: craft cards">${UI.icon('gem', 2)} ${P.shards}</span>
      </div>
      <div class="main-menu">
        <button class="mm-item" data-act="play">${menuIcon('mi_play', 2)}<span>${P.run ? 'CONTINUE' : 'PLAY'}</span></button>
        <button class="mm-item" data-act="options">${menuIcon('mi_gear', 2)}<span>OPTIONS</span></button>
        <button class="mm-item" data-act="help">${menuIcon('mi_help', 2)}<span>HOW TO PLAY</span></button>
      </div>
      <div class="bottom-nav">
        <button class="bn-item" data-act="shop">${menuIcon('mi_pack', 3)}<span>PACKS</span>${unopened ? `<b class="bn-badge">${unopened}</b>` : ''}</button>
        <button class="bn-item" data-act="collection">${menuIcon('mi_book', 3)}<span>COLLECTION</span>${newCards ? `<b class="bn-badge">${newCards}</b>` : ''}</button>
        <button class="bn-item" data-act="rewards">${menuIcon('mi_chest', 3)}<span>REWARDS</span></button>
      </div>
      <div class="version">v1.4</div>
    </div>`, {
      play: () => { sfx.unlock(); if (P.run) BPD.Play.resume(); else UI.show('difficulty'); },
      options: () => UI.showOptions(),
      help: () => UI.showGuide(0),
      shop: () => UI.show('shop'),
      collection: () => UI.show('collection'),
      rewards: () => UI.showRewards(),
    });
    if (!P.guideSeen) setTimeout(() => UI.showGuide(0, true), 400);
  };

  UI.showOptions = () => {
    const P = UI.state.P;
    const row = (act, label, on) => `<button class="opt-row" data-act="${act}"><span>${label}</span><b class="${on ? 'on' : ''}">${on ? 'ON' : 'OFF'}</b></button>`;
    UI.modal(`<h2>${pix('OPTIONS', '#f3dfe8', 4)}</h2>
      <div class="col" style="width:420px;margin:0 auto">
        ${row('music', 'Music', P.settings.music !== false && !P.settings.muted)}
        ${row('mute', 'Sound', !P.settings.muted)}
        ${row('quick', 'Quick pack reveal', !!P.settings.quickReveal)}
        <button class="btn red" data-act="reset" style="margin-top:10px">Reset save</button>
      </div>
      <div class="actions"><button class="btn" data-act="close">Close</button></div>`, {
      music: () => { if (P.settings.muted) UI.toggleMute(); UI.toggleMusic(); UI.showOptions(); },
      mute: () => { UI.toggleMute(); UI.showOptions(); },
      quick: () => { P.settings.quickReveal = !P.settings.quickReveal; UI.save(); UI.showOptions(); },
      reset: () => UI.confirm('RESET SAVE?', 'Deletes your collection, gold, level and current run. Cannot be undone.', 'Erase everything', () => {
        BPD.deleteSave(); UI.state.P = BPD.newProfile(); UI.save(); UI.toast('Save erased', 'good'); UI.show('hub');
      }),
      close: () => { UI.closeModal(); UI.show('hub'); },
    }, { dismiss: true });
  };

  // Level reward track.
  UI.showRewards = () => {
    const P = UI.state.P;
    const L = BPD.level(P);
    const rows = [];
    for (let lv = 2; lv <= Math.max(12, L + 3); lv++) {
      const got = lv <= L;
      rows.push(`<div class="track-row ${got ? 'got' : ''} ${lv === L + 1 ? 'next' : ''}"><b>Lv ${lv}</b><span>${esc(UI.levelRewardText(lv))}</span><i>${got ? '✓' : ''}</i></div>`);
    }
    UI.modal(`<h2>${pix('LEVEL REWARDS', '#f3dfe8', 4)}</h2>
      <div class="track">${rows.join('')}</div>
      <div class="actions"><button class="btn" data-act="close">Close</button></div>`, { close: () => UI.closeModal() }, { dismiss: true, width: 560 });
    const nx = $('.track-row.next');
    if (nx) nx.scrollIntoView({ block: 'center' });
  };

  // ---- Difficulty select ----------------------------------------------------------
  UI.screens.difficulty = () => {
    const P = UI.state.P;
    const dv = BPD.validateDeck(P);
    const face = ['skeleton', 'knight', 'king'], faceScale = [11, 11, 8];
    const opts = BPD.DIFFICULTIES.map((d) => {
      const ok = BPD.isDifficultyUnlocked(P, d.id);
      return `<button class="diff-pick ${ok ? '' : 'locked'}" data-act="${ok ? 'go' : 'locked'}" data-arg="${d.id}" data-tip="${esc(ok ? (d.id ? '×' + d.reward + ' gold and XP' : 'Standard rewards') : d.unlock)}">
        <div class="portrait"><img class="who" src="${art.spriteURL(face[d.id], faceScale[d.id], 0, { gray: !ok })}" alt="">${ok ? '' : `<img class="lock" src="${art.assetURL('mi_lock', 3)}" alt="">`}${P.bossWins[d.id] ? '<b class="tick">✓</b>' : ''}</div>
        <div class="dname">${pix(d.name.toUpperCase(), ok ? '#f3dfe8' : '#7d6d88', 5)}</div>
      </button>`;
    }).join('');
    UI.render(`<div class="screen main-screen dim">
      ${UI.sceneHTML('filter:brightness(0.32) saturate(0.6)')}
      <button class="back-btn" data-act="back" data-tip="Back">${menuIcon('mi_back', 2) || '◀'}</button>
      <div class="diff-title">${pix('DIFFICULTY', '#f3dfe8', 6)}</div>
      <div class="diff-row">${opts}</div>
      ${dv.ok ? '' : `<div class="diff-warn">${esc(dv.errors[0])} <button class="btn small" data-act="collection">Fix deck</button></div>`}
    </div>`, {
      back: () => UI.show('hub'),
      collection: () => UI.show('collection'),
      locked: (d) => UI.toast(BPD.DIFFICULTIES[d].unlock, 'bad'),
      go: (d) => {
        if (!dv.ok) { sfx.play('deny'); UI.toast(dv.errors[0], 'bad'); return; }
        P.lastDifficulty = Number(d); UI.save();
        BPD.Play.startRun(Number(d));
      },
    });
  };

  // ---- First-run guide / help ---------------------------------------------------
  const GUIDE = [
    { t: 'HOW TO PLAY', img: () => `<img src="${art.spriteURL('hero', 8)}" alt="">`, body: `<ul>
      <li>Run the dungeon to earn <b class="gold-t">gold</b>, <b class="xp-t">XP</b> and packs. You keep them if you lose.</li>
      <li>Spend gold on <b>booster packs</b>. Build a 12-card deck from what you pull.</li>
      <li>Every level gives a reward. Level 3 unlocks the <b>Blight Pack</b>, level 5 the <b>Ember Pack</b>.</li></ul>` },
    { t: 'PACKS', img: () => `<img src="${art.packURL('bulwark')}" style="width:96px;height:144px" alt="">`, body: `<ul>
      <li>5 cards per pack, at least 1 <b class="c-rare">Rare</b> or better.</li>
      <li>Drag across the top of a pack, or click it.</li>
      <li>You keep 2 copies of each card. Extra copies become <b class="shard-t">shards</b> for crafting.</li>
      <li><b class="c-epic">Pity:</b> 7 packs in a row without an Epic means the 8th has one.</li></ul>` },
    { t: 'COMBAT', img: () => `<img src="${art.iconURL('sword', 5)}" alt="">`, body: `<ul>
      <li><b>3 energy</b> and <b>5 cards</b> each turn. The gem on a card is its cost.</li>
      <li>Click a card to play it. Targeted cards: click an enemy, or drag the card onto it.</li>
      <li>The icon above an enemy is its next move. <b>Block</b> absorbs attack damage.</li>
      <li>Keys: <b>1-9</b> cards, <b>E</b> end turn, <b>Esc</b> cancel.</li></ul>` },
    { t: 'KEYWORDS', img: () => '', body: () => `<div class="kw-table">${['block', 'poison', 'thorns', 'weak', 'vulnerable', 'strength', 'charge', 'fade'].map((k) => `${UI.small(BPD.KEYWORDS[k].icon, 4)}<div><b>${BPD.KEYWORDS[k].name}:</b> ${esc(BPD.KEYWORDS[k].text)}</div>`).join('')}</div>` },
  ];
  UI.showGuide = (i, first) => {
    const g = GUIDE[i];
    const body = typeof g.body === 'function' ? g.body() : g.body;
    UI.modal(`<div class="guide-page"><h2><span class="ribbon">${pix(g.t, '#fff3b0', 3)}</span></h2>
      <div class="pg">${g.img() ? `<div style="flex:none;width:120px;text-align:center">${g.img()}</div>` : ''}<div style="flex:1">${body}</div></div>
      <div class="dots">${GUIDE.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="actions">${i > 0 ? '<button class="btn" data-act="prev">◀ Back</button>' : ''}
        ${i < GUIDE.length - 1 ? '<button class="btn gold" data-act="next">Next ▶</button>' : '<button class="btn gold" data-act="done">' + (first ? 'Start' : 'Close') + '</button>'}
        ${i < GUIDE.length - 1 ? '<button class="btn small" data-act="done">Skip</button>' : ''}</div></div>`, {
      prev: () => UI.showGuide(i - 1, first),
      next: () => UI.showGuide(i + 1, first),
      done: () => { UI.closeModal(); if (!UI.state.P.guideSeen) { UI.state.P.guideSeen = true; UI.save(); } },
    }, { width: 720 });
  };

  // ---- Pack shop ----------------------------------------------------------------
  UI.screens.shop = () => {
    const P = UI.state.P;
    const L = BPD.level(P);
    const cols = BPD.PACK_ORDER.map((id) => {
      const pk = BPD.PACKS[id];
      const ok = BPD.isPackUnlocked(P, id);
      const n = P.packs[id] || 0;
      const owned = BPD.packPool(id).filter((c) => P.collection[c] > 0).length;
      return `<div class="pack-col panel ${ok ? '' : 'locked'}">
        <div class="pack-wrap">
          <img class="pack-img" src="${art.packURL(id, { locked: !ok })}" ${ok && n ? `data-act="open" data-arg="${id}" data-silent="1"` : ''} alt="${esc(pk.name)}">
          <div class="pack-label">${pix(pk.name.replace(' Pack', ''), ok ? pk.light : '#9a9aa6', 2)}</div>
          ${ok ? '' : `<div class="lock-badge">${pix('LOCKED', '#f2ecdf', 3)}<div class="pill">Reach level ${pk.unlockLevel} (you: ${L})</div></div>`}
        </div>
        <div style="font-weight:bold;color:${pk.light}">${esc(pk.tagline)}</div>
        <div class="hint">${owned} / ${BPD.packPool(id).length} cards discovered</div>
        <div class="owned">Unopened: <span style="color:#fff3b0">${n}</span></div>
        <div class="row">
          <button class="btn gold" data-act="buy" data-arg="${id}" ${ok ? (P.gold >= CFG.packCost ? '' : `disabled data-why="Need ${CFG.packCost} gold."`) : `disabled data-why="Unlocks at level ${pk.unlockLevel}."`}>${UI.icon('coin', 2)} Buy ${CFG.packCost}</button>
          <button class="btn green" data-act="open" data-arg="${id}" ${n ? '' : 'disabled data-why="Buy a pack first."'}>Open${n > 1 ? ' (' + n + ')' : ''}</button>
          <button class="btn small" data-act="odds" data-arg="${id}">Odds</button>
        </div>
      </div>`;
    }).join('');
    const pityBar = Array.from({ length: CFG.pityThreshold }, (_, i) => `<i class="${i < P.pity ? 'on' : ''} ${i === CFG.pityThreshold - 1 ? 'last' : ''}"></i>`).join('');
    UI.render(`<div class="screen shop">
      ${UI.sceneHTML('filter:brightness(0.3) saturate(0.6)')}
      ${UI.topBar('PACK SHOP', { back: 'Back' })}
      <div class="packs">${cols}</div>
      <div class="pity panel">
        <b class="c-epic">Epic pity counter: ${P.pity} / ${CFG.pityThreshold - 1}</b>
        <div class="pity-bar">${pityBar}</div>
        <div class="hint">${P.pity >= CFG.pityThreshold - 1 ? '<b style="color:#e07ad6">Next pack: guaranteed Epic or better</b>' : `Guaranteed Epic or better within ${CFG.pityThreshold - P.pity} packs`}</div>
      </div>
    </div>`, UI.topHandlers({
      buy: (id) => {
        const r = BPD.buyPack(P, id);
        if (!r.ok) { UI.toast(r.reason, 'bad'); return; }
        sfx.play('coin'); UI.save(); UI.toast('Bought a ' + BPD.PACKS[id].name + '!', 'gold'); UI.show('shop');
      },
      open: (id) => { sfx.play('click'); UI.show('opening', id); },
      odds: (id) => UI.showOdds(id),
    }));
  };

  UI.showOdds = (id) => {
    const pct = (x) => (x * 100).toFixed(x < 0.02 ? 1 : 0) + '%';
    const so = CFG.slotOdds, go = CFG.guaranteedOdds, po = CFG.pityOdds;
    // Chance a pack has at least one of a rarity tier or better.
    const epicSlot = so.epic + so.legendary, epicG = go.epic + go.legendary;
    const pEpic = 1 - Math.pow(1 - epicSlot, 4) * (1 - epicG);
    const pLeg = 1 - Math.pow(1 - so.legendary, 4) * (1 - go.legendary);
    const pool = BPD.RARITIES.map((r) => `<div><b class="c-${r}">${BPD.RARITY_INFO[r].name}:</b> ${BPD.packPool(id, r).map((c) => esc(BPD.CARDS[c].name)).join(', ')}</div>`).join('');
    UI.modal(`<h2>${pix(BPD.PACKS[id].name.toUpperCase() + ' ODDS', '#fff3b0', 3)}</h2>
      <table class="odds"><tr><th>Rarity</th><th>Slots 1-4 (each)</th><th>Slot 5 (Rare+)</th><th>Pity pack slot 5</th></tr>
      ${BPD.RARITIES.map((r) => `<tr><td class="c-${r}"><b>${BPD.RARITY_INFO[r].name}</b></td><td>${pct(so[r] || 0)}</td><td>${go[r] ? pct(go[r]) : '-'}</td><td>${po[r] ? pct(po[r]) : '-'}</td></tr>`).join('')}</table>
      <p style="text-align:center">Per pack: <b class="c-epic">${pct(pEpic)}</b> chance of an Epic or better, <b class="c-legendary">${pct(pLeg)}</b> chance of a Legendary.</p>
      <p class="hint" style="text-align:center">Within a rarity, cards you own fewer than 2 of are 3× as likely, and a pack never repeats a card when it can avoid it.</p>
      <p class="hint" style="text-align:center">Duplicates beyond 2 copies become shards: ${BPD.RARITIES.map((r) => `<span class="c-${r}">${BPD.RARITY_INFO[r].name} ${CFG.shardsPerDupe[r]}</span>`).join(' · ')}</p>
      <div style="font-size:17px;line-height:1.7;margin-top:10px">${pool}</div>
      <div class="actions"><button class="btn" data-act="close">Close</button></div>`, { close: () => UI.closeModal() }, { dismiss: true, width: 680 });
  };

  // ---- Pack opening ---------------------------------------------------------------
  UI.screens.opening = (packId) => {
    const P = UI.state.P;
    if (!(P.packs[packId] > 0)) { UI.show('shop'); return; }
    const pk = BPD.PACKS[packId];
    const quick = P.settings.quickReveal;
    UI.render(`<div class="screen opening" style="--pack-light:${pk.light};--pack-glow:${pk.color}76">
      <div class="rays"></div>
      ${UI.topBar('OPENING ' + pk.name.toUpperCase(), { back: 'Shop', backAct: 'toshop' })}
      <div id="openArea"></div>
      <div class="open-controls" id="openCtl"></div>
    </div>`, UI.topHandlers({ toshop: () => UI.show('shop') }));
    const area = $('#openArea');
    let result = null, dealt = false;
    const revealed = [false, false, false, false, false];

    function controls() {
      const done = result && revealed.every(Boolean);
      const left = P.packs[packId] || 0;
      const ctl = $('#openCtl');
      ctl.innerHTML = `
        <div class="check" data-act="quick"><i>${P.settings.quickReveal ? '✓' : ''}</i> Quick reveal</div>
        ${dealt && !done ? '<button class="btn gold" data-act="all">Reveal all</button>' : ''}
        ${done && left ? `<button class="btn gold big" data-act="again">Open another (${left})</button>` : ''}
        ${done ? '<button class="btn big" data-act="toshop">Back to shop</button><button class="btn" data-act="col">Collection</button>' : ''}
        ${done && result.shardsGained ? `<span class="pill" style="color:#e07ad6">+${result.shardsGained} shards from duplicates</span>` : ''}`;
      UI.bind(ctl, {
        quick: () => { P.settings.quickReveal = !P.settings.quickReveal; UI.save(); controls(); if (P.settings.quickReveal && dealt) revealAll(true); },
        all: () => revealAll(P.settings.quickReveal),
        again: () => UI.show('opening', packId),
        toshop: () => UI.show('shop'),
        col: () => UI.show('collection'),
      });
    }

    function sealed() {
      // Foil-seal tear (BPD.attachPackTear in js/pack-tear.js): drag from either side or click.
      area.innerHTML = `<div class="halftone" style="--hc:${pk.light};left:330px;top:0;width:620px;height:620px;opacity:0.45"></div>
        <button type="button" class="tear-pack" id="tp" aria-label="Tear open ${esc(pk.name)}">
          <canvas width="92" height="110" aria-hidden="true"></canvas>
          <span class="seam-tab" aria-hidden="true">›</span><span class="seam-tab" aria-hidden="true">‹</span>
        </button>
        <div class="open-hint seal-copy"><strong>DRAG OR CLICK TO OPEN</strong></div>`;
      BPD.attachPackTear($('#tp'), pk, open, dealCards);
    }

    function open() {
      if (result || !area.isConnected) return false;
      result = BPD.openPack(P, packId);
      if (!result) { UI.show('shop'); return false; }
      UI.save();
      return true;
    }

    function dealCards() {
      if (!area.isConnected || dealt) return;
      dealt = true;
      area.innerHTML = `<div class="reveal-row">${result.pulls.map((pl, i) => `
        <div class="flip h-${pl.rarity}" data-i="${i}" style="--launch-x:${(2 - i) * 175}px;--launch-roll:${(i - 2) * 12}deg;animation-delay:${i * 0.065}s">
          <div class="flip-inner">
            <div class="face back"><img src="${art.iconURL(pk.emblem, 6)}" alt=""></div>
            <div class="face front">${UI.cardHTML(pl.id)}</div>
          </div>
          <div class="pull-label">${pullLabel(pl)}</div>
        </div>`).join('')}</div>
        <div class="open-hint" style="top:600px">${pix('CLICK CARDS TO REVEAL', '#f2ecdf', 2)}</div>`;
      $$('.flip', area).forEach((el) => el.addEventListener('click', () => reveal(Number(el.dataset.i))));
      for (let i = 0; i < 5; i++) setTimeout(() => sfx.play('flip'), i * 90);
      controls();
      if (P.settings.quickReveal) setTimeout(() => revealAll(true), 400);
    }

    function pullLabel(pl) {
      const rn = `<span class="rarity-name c-${pl.rarity}">${BPD.RARITY_INFO[pl.rarity].name}</span>`;
      if (pl.shards) return `${rn}<br><span class="dupe">Duplicate → +${pl.shards} shards</span>`;
      if (pl.isNew) return `${rn}<br><span class="new">★ NEW! ★</span>`;
      return `${rn}<br><span class="muted">Copy ${pl.copy}/2</span>`;
    }

    function reveal(i, quiet) {
      if (!area.isConnected || !dealt || revealed[i]) return;
      revealed[i] = true;
      const pl = result.pulls[i];
      const el = $(`.flip[data-i="${i}"]`, area);
      el.classList.add('flipped');
      const r = UI.rectInStage(el);
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      const col = BPD.RARITY_INFO[pl.rarity].color;
      if (!quiet || pl.rarity === 'epic' || pl.rarity === 'legendary') {
        sfx.play(pl.rarity);
        if (pl.rarity === 'common') UI.burst(cx, cy, ['#b3abbb', '#f2ecdf'], 10, { speed: 3 });
        if (pl.rarity === 'rare') UI.burst(cx, cy, [col, '#a2d8ec', '#f2ecdf'], 26, { speed: 4 });
      }
      if (pl.rarity !== 'common') {
        const ht = document.createElement('div');
        ht.className = 'halftone';
        ht.style.cssText = `--hc:${col};left:-120px;top:-90px;width:420px;height:420px;z-index:-1;opacity:${pl.rarity === 'rare' ? 0.5 : 0.85}`;
        el.appendChild(ht);
      }
      if (pl.rarity === 'epic' || pl.rarity === 'legendary') {
        const rays = document.createElement('div');
        rays.className = 'burst-rays';
        rays.style.setProperty('--rc', pl.rarity === 'epic' ? '#b166e877' : '#f5c44799');
        el.appendChild(rays);
      }
      if (pl.rarity === 'epic') {
        UI.flash('#b166e8', 500);
        UI.burst(cx, cy, [col, '#e07ad6', '#f2ecdf'], 60, { speed: 6 });
        setTimeout(() => UI.banner('EPIC!', '#d9a0ff'), 200);
      }
      if (pl.rarity === 'legendary') {
        UI.flash('#fff3b0', 900);
        UI.shake(true);
        UI.burst(cx, cy, [col, '#fff3b0', '#ffffff', '#e87d3e'], 120, { speed: 9, size: 5 });
        setTimeout(() => UI.burst(cx, cy, ['#fff3b0', col], 60, { speed: 5 }), 300);
        setTimeout(() => UI.banner('LEGENDARY!', '#f5c447', BPD.CARDS[pl.id].name), 250);
      }
      if (revealed.every(Boolean)) {
        const hint = $('.open-hint', area);
        if (hint) hint.remove();
        setTimeout(controls, 350);
      }
    }

    function revealAll(quiet) {
      result.pulls.forEach((_, i) => setTimeout(() => reveal(i, quiet), quiet ? i * 40 : i * 260));
    }

    controls();
    if (quick) { if (open()) dealCards(); } else sealed();
  };

  // ---- Collection & deck editor --------------------------------------------------
  UI.screens.collection = (filters) => {
    const P = UI.state.P;
    filters = filters || UI.state.colFilters || { set: 'all', rarity: 'all', owned: false };
    UI.state.colFilters = filters;
    const deck = P.deck;
    const dcount = BPD.countDeck(deck);
    const dv = BPD.validateDeck(P);
    const ids = BPD.CARD_ORDER.filter((id) => {
      const d = BPD.CARDS[id];
      if (filters.set !== 'all' && d.set !== filters.set) return false;
      if (filters.rarity !== 'all' && d.rarity !== filters.rarity) return false;
      if (filters.owned && !P.collection[id]) return false;
      return true;
    });
    const cells = ids.map((id) => {
      const d = BPD.CARDS[id];
      const own = P.collection[id] || 0;
      const inDeck = dcount[id] || 0;
      const chk = BPD.craftCheck(P, id);
      const unlocked = BPD.isPackUnlocked(P, d.set);
      const cost = CFG.craftCost[d.rarity];
      let under = `<div class="owned-pips" data-tip="Owned ${own} / 2"><i class="${own >= 1 ? 'on' : ''}"></i><i class="${own >= 2 ? 'on' : ''}"></i></div>`;
      if (own < 2) {
        under += unlocked
          ? `<button class="btn small purple" data-act="craft" data-arg="${id}" ${chk.ok ? '' : `disabled data-why="${esc(chk.reason)}"`} data-tip="Craft 1 copy for ${cost} shards (you have ${P.shards})">Craft ${cost}◆</button>`
          : `<span class="pill" data-tip="Crafting needs the ${BPD.PACKS[d.set].name} unlocked (level ${BPD.PACKS[d.set].unlockLevel}).">🔒 Lv ${BPD.PACKS[d.set].unlockLevel}</span>`;
      } else under += '<span class="hint">Max copies</span>';
      return `<div class="cell">
        ${UI.cardHTML(id, { cls: own ? '' : 'unowned', attrs: `data-act="add" data-arg="${id}" data-silent="1"`, gray: !own, badge: P.newCards && P.newCards[id] ? '<div class="new-tag">NEW</div>' : '' })}
        ${inDeck ? `<div class="indeck" data-tip="In your deck">×${inDeck} in deck</div>` : ''}
        <div class="under">${under}</div>
      </div>`;
    }).join('') || '<div class="hint">No cards match these filters.</div>';

    const tab = (kind, val, label) => `<div class="tab ${filters[kind] === val ? 'on' : ''}" data-act="filter" data-arg="${kind}:${val}">${label}</div>`;
    const entries = Object.keys(dcount).sort((a, b) => BPD.CARDS[a].cost - BPD.CARDS[b].cost || BPD.CARDS[a].name.localeCompare(BPD.CARDS[b].name)).map((id) => {
      const d = BPD.CARDS[id];
      return `<div class="deck-entry" style="--sc:${BPD.PACKS[d.set].color}" data-act="remove" data-arg="${id}" data-tip="${esc(UI.cardTip(id))}<span class='kw'>Click to remove one copy.</span>">
        <div class="cost">${d.cost}</div><div class="nm c-${d.rarity}">${esc(d.name)}</div><div class="x">×${dcount[id]}</div><div class="minus">−</div></div>`;
    }).join('');
    const empties = Math.max(0, CFG.deckSize - deck.length);
    const types = { attack: 0, skill: 0, power: 0 };
    let costSum = 0;
    for (const id of deck) { types[BPD.CARDS[id].type]++; costSum += BPD.CARDS[id].cost; }
    UI.render(`<div class="screen collection">
      ${UI.sceneHTML('filter:brightness(0.24) saturate(0.5)')}
      ${UI.topBar('COLLECTION', { back: 'Back' })}
      <div class="filters">
        ${tab('set', 'all', 'All sets')}${BPD.PACK_ORDER.map((id) => tab('set', id, BPD.PACKS[id].name.replace(' Pack', ''))).join('')}
        <span style="width:6px"></span>
        ${tab('rarity', 'all', 'Any rarity')}${BPD.RARITIES.map((r) => tab('rarity', r, `<span class="c-${r}">${BPD.RARITY_INFO[r].name}</span>`)).join('')}
        <span style="width:6px"></span>
        <div class="check" data-act="owned"><i>${filters.owned ? '✓' : ''}</i> Owned only</div>
      </div>
      <div class="grid-wrap"><div class="grid">${cells}</div></div>
      <div class="deck-panel panel">
        <div class="row" style="justify-content:space-between">${pix('DECK ' + deck.length + '/' + CFG.deckSize, deck.length === CFG.deckSize ? '#86c95b' : '#ff8a80', 3)}
          <span class="hint">avg cost ${deck.length ? (costSum / deck.length).toFixed(1) : 0}</span></div>
        <div class="hint" style="margin-top:4px">${types.attack} attacks · ${types.skill} skills · ${types.power} powers</div>
        <div class="deck-list">${entries}${Array.from({ length: empties }, () => '<div class="slot-empty">Empty slot</div>').join('')}</div>
        <div class="errors">${dv.ok ? '<span class="deck-ok">✓ Deck ready</span>' : esc(dv.errors.join(' '))}</div>
        <div class="hint" style="margin:6px 0">Click a card to add · click an entry to remove · max 2 copies</div>
        <div class="row"><button class="btn small" data-act="starter" data-tip="Replace your deck with the starter deck (uses cards you own).">Starter deck</button>
          <button class="btn small red" data-act="clear">Clear</button>
          <button class="btn small" data-act="dupes" data-tip="How duplicates and crafting work">Shards?</button></div>
      </div>
    </div>`, UI.topHandlers({
      filter: (arg) => { const [k, v] = arg.split(':'); filters[k] = v; UI.show('collection', filters); },
      owned: () => { filters.owned = !filters.owned; UI.show('collection', filters); },
      add: (id) => {
        const c = BPD.canAddToDeck(P, P.deck, id);
        if (!c.ok) { sfx.play('deny'); UI.toast(c.reason, 'bad'); return; }
        P.deck.push(id); sfx.play('card'); UI.save(); keepScroll(() => UI.show('collection', filters));
      },
      remove: (id) => { const i = P.deck.indexOf(id); if (i >= 0) P.deck.splice(i, 1); UI.save(); keepScroll(() => UI.show('collection', filters)); },
      craft: (id) => {
        const r = BPD.craft(P, id);
        if (!r.ok) { UI.toast(r.reason, 'bad'); return; }
        UI.save(); sfx.play(BPD.CARDS[id].rarity);
        UI.toast(`Crafted <b>${esc(BPD.CARDS[id].name)}</b> for ${r.cost} shards!`, 'good');
        keepScroll(() => UI.show('collection', filters));
        const el = $(`.card[data-card="${id}"]`);
        if (el) { const rr = UI.rectInStage(el); UI.burst(rr.x + rr.w / 2, rr.y + rr.h / 2, [BPD.RARITY_INFO[BPD.CARDS[id].rarity].color, '#e07ad6', '#fff'], 40, { speed: 5 }); }
      },
      starter: () => {
        const nd = [];
        for (const id of BPD.STARTER_DECK) if ((BPD.countDeck(nd)[id] || 0) < P.collection[id]) nd.push(id);
        P.deck = nd; UI.save(); UI.show('collection', filters);
      },
      clear: () => { P.deck = []; UI.save(); UI.show('collection', filters); },
      dupes: () => UI.modal(`<h2>${pix('SHARDS & CRAFTING', '#e07ad6', 3)}</h2>
        <p>Copies beyond 2 become shards:</p>
        <table class="odds"><tr><th>Rarity</th><th>Shards per duplicate</th><th>Craft cost</th></tr>${BPD.RARITIES.map((r) => `<tr><td class="c-${r}"><b>${BPD.RARITY_INFO[r].name}</b></td><td>+${CFG.shardsPerDupe[r]}</td><td>${CFG.craftCost[r]}</td></tr>`).join('')}</table>
        <p>Craft cards from unlocked packs.</p>
        <div class="actions"><button class="btn" data-act="close">Got it</button></div>`, { close: () => UI.closeModal() }, { dismiss: true, width: 560 }),
    }));
  };
  function keepScroll(fn) {
    const g = $('.grid-wrap'); const dl = $('.deck-list');
    const s1 = g ? g.scrollTop : 0, s2 = dl ? dl.scrollTop : 0;
    fn();
    const g2 = $('.grid-wrap'); const dl2 = $('.deck-list');
    if (g2) g2.scrollTop = s1; if (dl2) dl2.scrollTop = s2;
  }

  // Level-up / unlock summary used by reward modals.
  // One level reward as a chip: a pack picture or a shard count.
  UI.rewardChip = (rw) => rw.pack
    ? `<span class="chip"><img src="${art.packURL(rw.pack)}" style="width:24px;height:36px" alt="">${esc(BPD.PACKS[rw.pack].name)}</span>`
    : `<span class="chip shard-t">${UI.icon('gem', 3)} ${rw.shards} shards</span>`;
  UI.levelRewardText = (L) => {
    const parts = [];
    const rw = BPD.levelReward(L);
    if (rw && rw.pack) parts.push('free ' + BPD.PACKS[rw.pack].name);
    if (rw && rw.shards) parts.push(rw.shards + ' shards');
    for (const id of BPD.PACK_ORDER) if (BPD.PACKS[id].unlockLevel === L) parts.push(BPD.PACKS[id].name.replace(' Pack', '') + ' in shop');
    for (const d of BPD.DIFFICULTIES) if (d.id > 0 && d.unlockLevel === L) parts.push(d.name + ' mode');
    return parts.join(' · ');
  };
  // Level-up block, revealed by UI.animateRewards once the XP bar fills.
  UI.levelHTML = (lv) => {
    if (!lv || lv.levelAfter <= lv.levelBefore) return '';
    return `<div class="lvl-reveal">
      <div class="unlock-msg">${pix('LEVEL ' + lv.levelAfter, '#a2d8ec', 4)}</div>
      <div class="chips">${(lv.rewards || []).map(UI.rewardChip).join('')}<span class="chip gold-t">${UI.icon('coin', 3)} ${lv.bonusGold}</span></div>
      ${lv.unlocks.map((u) => `<div class="unlock-msg">★ ${esc(u)}</div>`).join('')}</div>`;
  };
  // Gold/XP line with numbers that count up and an XP bar that fills.
  UI.rewardHTML = (rew) => {
    if (!rew) return '';
    const lv = rew.level || {};
    const from = lv.xpBefore != null ? lv.xpBefore : null;
    return `<div class="reward-line">${rew.gold ? `<span class="gold-t">${UI.icon('coin', 3)} +<span data-count="${rew.gold}">0</span></span>` : ''}${rew.xp ? `<span class="xp-t">${UI.icon('xp', 3)} +<span data-count="${rew.xp}">0</span> XP</span>` : ''}</div>
      ${from != null ? `<div class="xp-track" data-from="${from}" data-to="${lv.xpAfter}"><span class="lv"></span><div class="xpbar big"><i></i></div><span class="nx"></span></div>` : ''}
      ${rew.pack ? `<div class="loot">${pix('PACK DROP', '#f5c447', 3)}<img class="loot-pack" src="${art.packURL(rew.pack)}" alt=""><b>${esc(BPD.PACKS[rew.pack].name)}</b></div>` : ''}
      ${UI.levelHTML(lv)}`;
  };
  UI.animateRewards = (root) => {
    if (!root) return;
    $$('[data-count]', root).forEach((el) => {
      const to = Number(el.dataset.count), t0 = performance.now();
      let ticks = 0;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / 700);
        el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
        if (++ticks % 5 === 0 && k < 1) sfx.play('hover');
        if (k < 1 && el.isConnected) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    const track = $('.xp-track', root);
    const reveal = $('.lvl-reveal', root);
    if (!track) { if (reveal) reveal.classList.add('on'); return; }
    const a = BPD.levelInfo(Number(track.dataset.from)), b = BPD.levelInfo(Number(track.dataset.to));
    const bar = $('i', track), lvEl = $('.lv', track), nx = $('.nx', track);
    const set = (info, pct) => { lvEl.textContent = 'Lv ' + info.level; bar.style.width = pct + '%'; nx.textContent = info.into + ' / ' + info.need; };
    set(a, (100 * a.into) / a.need);
    bar.style.transition = 'none';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      bar.style.transition = 'width 0.7s ease-out';
      if (b.level === a.level) { set(b, (100 * b.into) / b.need); return; }
      bar.style.width = '100%';
      setTimeout(() => {
        if (!track.isConnected) return;
        sfx.play('levelup');
        track.classList.add('flash');
        const r = UI.rectInStage(track);
        UI.burst(r.x + r.w / 2, r.y + 10, ['#a2d8ec', '#4c80c9', '#fff3b0'], 60, { speed: 6 });
        bar.style.transition = 'none';
        set(b, 0);
        requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.transition = 'width 0.5s ease-out'; set(b, (100 * b.into) / b.need); }));
        if (reveal) reveal.classList.add('on');
      }, 750);
    }));
  };
})(typeof window !== 'undefined' ? window : globalThis);
