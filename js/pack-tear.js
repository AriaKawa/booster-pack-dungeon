// Foil-seal tear for the pack-opening screen: paints the wrapper and the ripping seam on the native
// pixel grid. Merged from the live repo's "rebuild the foil reveal" commit, sized for the 48x72 packs.
(function (G) {
  const BPD = G.BPD;
  const width = 48, height = 72, seam = 9;
  const teeth = [0, -1, 1, 0, -1, 1, -1, 1, 0, -1, 1, 0, -1, 1];
  const PAD_X = 22, PAD_Y = 19; // canvas is (width + 2*PAD_X) x (height + 2*PAD_Y)
  const seamY = (x) => seam + teeth[Math.max(0, Math.min(teeth.length - 1, Math.round(x / width * (teeth.length - 1))))];
  function trace(ctx, top) {
    ctx.beginPath();
    ctx.moveTo(0, top ? 0 : height);
    ctx.lineTo(0, seamY(0));
    for (let x = 1; x <= width; x++) ctx.lineTo(x, seamY(x));
    ctx.lineTo(width, top ? 0 : height);
    ctx.closePath();
  }

  BPD.attachPackTear = function (button, pack, onOpen, onDeal, cinematic=false) {
    const UI = BPD.UI, sfx = BPD.sfx;
    const canvas = button.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const art = new Image();
    const reduced = G.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let gesture = null, progress = 0, direction = 1, frame = 0;
    let running = false, ignoreClick = false;
    const px = (color, x, y, w, h) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    };
    function paint(amount, release = 0) {
      if (!art.naturalWidth) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.translate(PAD_X, PAD_Y);
      ctx.imageSmoothingEnabled = false;
      const start = direction > 0 ? 0 : width, tip = start + direction * amount * width;
      const left = Math.min(start, tip), right = Math.max(start, tip);
      const body = () => ctx.drawImage(art, 0, 0, width, height);
      if (!amount) {
        body();
      } else {
        ctx.save();
        ctx.translate(-5 * direction * release, 38 * release * release);
        ctx.rotate(-direction * release * .17);
        ctx.globalAlpha = 1 - Math.max(0, (release - .6) / .4);
        trace(ctx, false);
        ctx.clip();
        body();
        ctx.restore();

        if (amount < 1) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(direction > 0 ? tip : 0, 0, width * (1 - amount), height);
          ctx.clip();
          trace(ctx, true);
          ctx.clip();
          body();
          ctx.restore();
        }
        ctx.save();
        if (!release) {
          ctx.beginPath();
          ctx.rect(left, -20, right - left, height + 20);
          ctx.clip();
        }
        const throwDistance = cinematic ? 44 : 30;
        ctx.translate(tip + throwDistance * direction * release, seam - 26 * release);
        ctx.rotate(direction * (amount * .21 + release * (cinematic ? 1.7 : .94)));
        ctx.translate(-tip, -seam);
        ctx.globalAlpha = 1 - release;
        trace(ctx, true);
        ctx.clip();
        body();
        ctx.restore();
        if (release < .45) {
          ctx.globalAlpha = 1 - release / .45;
          for (let x = Math.max(2, Math.floor(left)); x < Math.min(width - 2, Math.ceil(right)); x++) {
            px(x % 3 === 0 ? '#fff8d3' : pack.light, x, seamY(x), 1, 1);
          }
          if (cinematic) {
            ctx.globalCompositeOperation = 'screen';
            for (let x = Math.max(0, Math.floor(left)); x < Math.min(width, Math.ceil(right)); x++) {
              px(x % 3 === 0 ? '#ffffffa8' : pack.light + '70', x, seamY(x) - 2, 1, 5);
            }
            ctx.globalCompositeOperation = 'source-over';
          }
          px('#fff5c4', tip - 2, seamY(tip) - 2, 4, 4);
          px('#fffdf1', tip - 4, seamY(tip) - 1, 8, 2);
          ctx.globalAlpha = 1;
        }
      }
      if (amount < 1) {
        const first = direction > 0 ? Math.ceil(tip) + 1 : 4;
        const last = direction > 0 ? width - 4 : Math.floor(tip) - 2;
        for (let x = first; x < last; x += 4) px('#fffabb9c', x, seam, 2, 1);
      }
      ctx.restore();
    }
    function render(amount, release) {
      progress = amount;
      button.style.setProperty('--split', Math.round(amount * 100) + '%');
      paint(amount, release);
    }
    function animate(ms, update, done) {
      cancelAnimationFrame(frame);
      const start = performance.now();
      function tick(now) {
        if (!button.isConnected) return;
        const ratio = Math.min(1, (now - start) / (reduced ? 1 : ms));
        update(ratio);
        if (ratio < 1) frame = requestAnimationFrame(tick);
        else done();
      }
      frame = requestAnimationFrame(tick);
    }
    function snap() {
      if (!onOpen()) return;
      button.classList.add('snapped');
      button.disabled = true;
      button.setAttribute('aria-label', 'Pack torn open');
      sfx.play('tear');
      const r = UI.rectInStage(button);
      const edge = direction > 0 ? .76 : .24;
      const colors = ['#fff6c3', pack.light, pack.color, '#fcfafa'];
      if (cinematic) sfx.play('sealBurst');
      UI.burst(r.x + r.w * edge, r.y + r.h * .25, colors, 44, { speed: 6, size: 4, spread: 225 });
      UI.burst(r.x + r.w * .5, r.y + r.h * .28, colors, 20, { speed: 3, size: 3, spread: 160 });
      animate(cinematic ? 650 : 390, (t) => render(1, t), onDeal);
    }
    function startClick() {
      if (running) return;
      running = true;
      button.classList.add('working');
      sfx.unlock();
      sfx.play(cinematic ? 'sealWindup' : 'foilPull');
      animate(cinematic ? 385 : 275, (t) => render(t * t * (3 - 2 * t), 0), snap);
    }
    function point(e) {
      const box = button.getBoundingClientRect();
      return [(e.clientX - box.left) / box.width * canvas.width - PAD_X, (e.clientY - box.top) / box.height * canvas.height - PAD_Y];
    }
    button.addEventListener('pointerdown', (e) => {
      if (running || e.button !== 0 || !e.isPrimary) return;
      cancelAnimationFrame(frame);
      sfx.unlock();
      const [x, y] = point(e);
      direction = x < width / 2 ? 1 : -1;
      ignoreClick = false;
      gesture = { id: e.pointerId, x, y, moved: false, canRip: y > -4 && y < seam + 22, spark: 0 };
      button.classList.add('working');
      button.setPointerCapture(e.pointerId);
    });
    button.addEventListener('pointermove', (e) => {
      const g = gesture;
      if (!g || g.id !== e.pointerId || running) return;
      const [x, y] = point(e);
      g.moved ||= Math.hypot(x - g.x, y - g.y) > 3;
      if (!g.canRip) return;
      const edge = direction > 0 ? width - 2 : 2;
      const distance = Math.max(18, (edge - g.x) * direction);
      const amount = Math.max(0, Math.min(1, (x - g.x) * direction / distance));
      render(amount, 0);
      if (amount - g.spark > .15) {
        g.spark = amount;
        const r = UI.rectInStage(button);
        if (amount < .985) sfx.play('foilPull');
        UI.burst(r.x + r.w * (PAD_X + (direction > 0 ? amount : 1 - amount) * width) / canvas.width,
          r.y + r.h * .24, [pack.light, '#fff5cb'], 4, { speed: 2, size: 3 });
      }
      if (amount >= .985) {
        gesture = null;
        running = true;
        ignoreClick = true;
        snap();
      }
    });
    function release(e) {
      const g = gesture;
      if (!g || g.id !== e.pointerId) return;
      gesture = null;
      ignoreClick = g.moved || e.type !== 'pointerup';
      const amount = progress;
      if (amount > .03 && e.type === 'pointerup') sfx.play('foilReset');
      animate(135, (t) => render(amount * (1 - t), 0), () => button.classList.remove('working'));
    }
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('click', (event) => {
      if (ignoreClick && event.detail) return;
      startClick();
    });
    art.onload = () => render(progress, 0);
    art.src = BPD.art.packURL(pack.id);
  };
})(window);
