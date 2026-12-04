// Small, anchored deformations for the piece of hair, cloth or gear catching the camp breeze.
(function (A) {
  // Each area is [centerX, centerY, radiusX, radiusY, swayX, swayY, periodMs, phase].
  const poses = {
    vesper: [
      [224,151,25,24,3,1,4900,.15],
      [314,294,30,20,4,-4,5400,.5],
      [269,316,15,14,2,1,4400,.8],
    ],
    gravesteel: [
      [366,193,43,35,4,6,4650,.7],
    ],
    catkin: [
      [113,323,27,31,5,-4,4700,.1],
      [205,94,23,27,2,-2,6200,.85],
      [254,81,14,24,2,1,6100,.55],
    ],
    mink: [
      [154,185,22,22,3,-2,4700,.4],
      [161,113,20,18,2,-3,5200,.7],
      [328,302,35,30,5,-5,4700,.9],
    ],
    morrow: [
      [222,187,16,25,3,1,5200,.2],
      [311,303,31,21,4,-4,5550,.65],
    ],
  };

  function breezePatch(context, area) {
    const [cx, cy, rx, ry, dx, dy, period, phase] = area;
    const left = cx - rx, top = cy - ry;
    const image = context.getImageData(left, top, 2 * rx + 1, 2 * ry + 1);
    const source = image.data.slice();
    const { width, height } = image;
    const weights = new Float32Array(width * height);
    for(let y = 0; y < height; y++) {
      for(let x = 0; x < width; x++) {
        const edge = Math.max(0, 1 - ((x-rx)/rx)**2 - ((y-ry)/ry)**2);
        weights[y * width + x] = edge * edge;
      }
    }
    let lastX, lastY;
    return elapsed => {
      const wave = (Math.sin(elapsed / period * 2 * Math.PI + phase) -
        Math.sin(phase) * Math.exp(-elapsed / 850));
      const swayX = Math.round(wave * dx * 2) / 2;
      const swayY = Math.round(wave * dy * 2) / 2;
      if(swayX === lastX && swayY === lastY) return;
      lastX = swayX;
      lastY = swayY;
      for(let y = 0; y < height; y++) {
        for(let x = 0; x < width; x++) {
          const w = weights[y * width + x];
          const from = (Math.round(y - swayY * w) * width + Math.round(x - swayX * w)) * 4;
          const to = (y * width + x) * 4;
          image.data[to] = source[from];
          image.data[to + 1] = source[from + 1];
          image.data[to + 2] = source[from + 2];
          image.data[to + 3] = source[from + 3];
        }
      }
      context.putImageData(image, left, top);
    };
  }

  A.mountCampIdle = image => {
    const pose = poses[image.dataset.campHero];
    if(!pose) return;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    let canvas, raf, start, lastStep, disposed = false, updates;

    function frame(now) {
      start ??= now;
      if(now - lastStep >= 95) {
        lastStep = now;
        for(const update of updates) update(now - start);
      }
      raf = requestAnimationFrame(frame);
    }
    function sync() {
      if(raf != null) cancelAnimationFrame(raf);
      raf = null;
      if(!canvas) return;
      const active = !disposed && !media.matches && !document.hidden;
      canvas.hidden = !active;
      image.toggleAttribute('data-idle-active', active);
      if(active) {
        start = undefined;
        lastStep = -Infinity;
        for(const update of updates) update(0);
        raf = requestAnimationFrame(frame);
      }
    }
    image.decode().then(() => {
      if(disposed) return;
      const layer = document.createElement('canvas');
      layer.className = 'camp-occupant camp-idle-layer';
      layer.width = image.naturalWidth;
      layer.height = image.naturalHeight;
      layer.hidden = true;
      const context = layer.getContext('2d', {willReadFrequently:true});
      if(!context) return;
      context.drawImage(image, 0, 0);
      updates = pose.map(area => breezePatch(context, area));
      canvas = layer;
      image.after(canvas);
      sync();
    }, () => {});
    media.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      disposed = true;
      sync();
      canvas?.remove();
      media.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  };
})(globalThis.ArenaParty ||= {});
