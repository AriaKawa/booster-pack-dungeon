// The two sides of the cut are clipped directly from the original 48×72 wrapper.
(function (G) {
  const BPD = G.BPD;
  const width = 48, height = 72, seam = 9;
  const teeth = [0, -1, 1, 0, -1, 1, -1, 1, 0, -1, 1, 0, -1, 1];
  const PAD_X = 22, PAD_Y = 19; // canvas is (width + 2*PAD_X) x (height + 2*PAD_Y)
  const seamY = (x) => seam + teeth[Math.max(0, Math.min(teeth.length - 1, Math.round(x / width * (teeth.length - 1))))];
  function trace(ctx, top, left=0, right=width) {
    const edge=top?0:height;
    ctx.beginPath();
    ctx.moveTo(left,edge);
    ctx.lineTo(left,seamY(left));
    for(let x=Math.floor(left)+1;x<right;x++) ctx.lineTo(x,seamY(x));
    ctx.lineTo(right,seamY(right));
    ctx.lineTo(right,edge);
    ctx.closePath();
  }

  BPD.attachPackTear = function (button, pack, onOpen, onDeal, cinematic=false) {
    const sfx = BPD.sfx;
    const canvas = button.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const art = new Image();
    const reduced = G.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let gesture = null, progress = 0, direction = 1, frame = 0;
    let running = false, ignoreClick = false;
    function clipped(top,left,right) {
      trace(ctx,top,left,right);
      ctx.clip();
      ctx.drawImage(art,0,0,width,height);
    }
    function paint(amount, release = 0) {
      if(!art.naturalWidth) return;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.save();
      ctx.translate(PAD_X,PAD_Y);
      ctx.imageSmoothingEnabled=false;
      if(amount===0) {
        ctx.drawImage(art,0,0,width,height);
      } else {
        const from=direction>0?0:width;
        const tip=from+direction*amount*width;
        ctx.save();
        ctx.translate(-5*direction*release,38*release*release);
        ctx.rotate(-direction*release*.17);
        ctx.globalAlpha=1-Math.max(0,(release-.6)/.4);
        clipped(false);
        ctx.restore();

        if(amount<1) {
          ctx.save();
          clipped(true,direction>0?tip:0,direction>0?width:tip);
          ctx.restore();
        }

        ctx.save();
        const throwDistance=cinematic?44:30;
        const ripY=seamY(tip);
        ctx.translate(tip+throwDistance*direction*release,ripY-1.6*amount-26*release);
        ctx.rotate(direction*(amount*.25+release*(cinematic?1.7:.94)));
        ctx.translate(-tip,-ripY);
        ctx.globalAlpha=1-release;
        clipped(true,Math.min(from,tip),Math.max(from,tip));
        ctx.restore();
      }
      ctx.restore();
    }
    function render(amount, release) {
      progress=amount;
      paint(amount,release);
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
    function advanceRip(amount, rip) {
      render(amount, 0);
      if (amount >= .985 || amount - rip.spark < .15) return;
      rip.spark = amount;
      sfx.play('foilPull', amount);
    }
    function snap() {
      if (!onOpen()) return;
      button.classList.add('snapped');
      button.disabled = true;
      button.setAttribute('aria-label', 'Pack torn open');
      sfx.play('tear');
      if (cinematic) {
        sfx.play('sealBurst');
        onDeal();
      }
      animate(cinematic ? 630 : 390, (t) => render(1, t), () => {
        if(!cinematic) onDeal();
      });
    }
    function startClick() {
      if (running) return;
      running = true;
      button.classList.add('working');
      sfx.unlock();
      sfx.play('sealWindup');
      const rip = { spark: 0 };
      animate(cinematic ? 385 : 275, (t) => advanceRip(t * t * (3 - 2 * t), rip), snap);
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
      advanceRip(amount, g);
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
    art.src = pack.art || BPD.art.packURL(pack.id);
  };
})(window);
