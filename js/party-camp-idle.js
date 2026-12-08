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
    flint: [[153,128,36,32,4,-4,4900,.35]], // Helmet plume
    briar: [[172,94,26,25,3,-3,5300,.3]], // Leaf tips on the hood
    moth: [[231,101,53,22,3,-3,4850,.65], [104,313,34,21,4,-3,5350,.15]], // Antennae and trailing wing cloak
    rook: [[87,278,29,35,4,-3,5250,.4]], // Frayed edge of the cape
    tide: [[170,114,38,29,4,-3,5100,.7], [82,301,28,32,4,-4,4700,.2]], // Plume and cape ends
    granite: [[120,235,24,26,2,-2,5600,.5]], // Loose strap on the pack
    copper: [[183,369,16,27,3,-1,5350,.55]], // Hanging ivory tabard
    cairn: [[194,239,12,15,2,-1,4700,.65], [230,280,14,22,3,-1,5400,.18]], // Two hanging rune tags
    salt: [[173,126,34,25,4,-3,5100,.3], [185,366,17,25,3,-2,5700,.7]], // Hair ends and tattered sash
    meridian: [[236,310,19,24,2,-2,5500,.35]], // End of the gilded tabard
    wren: [[172,173,24,23,3,-1,4900,.22], [338,308,26,19,4,-3,5250,.8]], // Fringe and loose cloak corner
    boar: [[238,101,30,35,3,-2,5050,.4], [104,189,24,22,2,-2,5450,.65]], // Mane and fur collar tips
    yarrow: [[245,109,29,23,2,-2,4950,.7], [240,348,14,31,3,-2,4650,.22]], // Hair and hanging red sash
    sable: [[178,113,28,29,4,-3,4750,.25], [322,303,28,22,4,-3,5200,.78]], // Ponytail and cloak tip
    fen: [[136,134,26,18,3,-2,5550,.48], [126,180,22,19,3,-2,5000,.75]], // Loose hood ties and sleeve hem
    bell: [[245,153,23,22,3,-2,5200,.3], [224,380,21,26,4,-3,5500,.74]], // Pale fringe and long cloth strips
    kestrel: [[150,119,38,34,5,-3,4680,.46]], // Swept ponytail
    ox: [[232,205,41,35,1,2,5800,.28]], // Quiet breathing under the breastplate
    ink: [[184,125,27,29,3,-3,5050,.35], [115,287,29,19,4,-3,5350,.74]], // Hair tie and cloak hem
    hush: [[154,134,43,40,5,-3,5500,.5], [102,285,30,33,4,-4,4850,.27]], // Windblown hair and cape
    reed: [[170,93,17,32,2,-3,4800,.35], [127,293,23,18,3,-3,5350,.7]], // Hood feather and edge of the cape
    kite: [[199,94,27,18,3,-3,4600,.7], [108,308,25,17,3,-2,5550,.45]], // Pale feather and trailing cloak
    pike: [[112,295,25,33,4,-3,5100,.45]], // Free end of the travel cloak
    osprey: [[145,205,24,28,3,-2,4950,.36], [141,349,25,26,4,-2,5540,.72]], // Pale shoulder feathers and a cape tail
    shell: [[183,189,25,24,2,-2,5400,.68]], // Scarf folds beneath the shell hood
    glass: [[181,103,29,30,3,-3,5200,.36], [119,346,25,27,4,-3,4750,.71]], // Flexible fins and the end of the cape
    winter: [[132,97,35,34,3,-2,5050,.18], [306,321,28,25,4,-3,4970,.7]], // Hare ear tips and fine cloak edging
    sundial: [[172,153,17,25,2,-2,5200,.42], [219,339,21,28,4,-2,4750,.7]], // Hat tassels and a hanging banner corner
    cinder: [[198,111,24,19,3,-2,5150,.46], [120,342,25,26,4,-3,5400,.7]], // Loose hood and coat tail
    drizzle: [[138,125,24,25,3,-3,4850,.28], [104,203,32,23,4,-4,5250,.54]], // Hat tip and flowing scarves
    nacre: [[188,159,22,23,3,-1,5150,.55], [211,357,25,19,3,-3,5500,.3]], // Loose fringe and hem of her wraps
    fungal: [[179,108,19,20,2,-2,5430,.64], [148,214,19,21,3,-2,4650,.27]], // The little mushroom on the cap and loose shoulder moss
    volt: [[201,114,34,28,4,-2,4950,.56], [86,327,28,27,5,-4,4750,.22]], // Tousled hair and gold cloak
    vellum: [[141,134,30,19,3,-3,5400,.25], [303,304,27,23,4,-4,5000,.73]], // Pointed hat brim and layered hem
    orbit: [[247,116,19,22,3,-2,5000,.61], [270,349,22,26,3,-2,5330,.24]], // Hood tip and loose robe panel
    ember: [[237,124,23,21,3,-2,5100,.53], [149,353,24,19,4,-3,4730,.21]], // Hood tip and orange robe edge
    astral: [[221,220,20,28,3,-2,5400,.18], [221,367,34,23,4,-2,5020,.68]], // Braid and pale robe panels
    moss: [[145,154,23,22,3,-3,5350,.63], [121,307,24,16,3,-2,4900,.29]], // Sprig on the satchel and cape tip
    clove: [[201,156,19,23,3,-2,5150,.15], [269,196,22,25,4,-3,4800,.74]], // Loose hair and the end of the scarf
    purl: [[171,112,21,22,2,-2,5320,.66], [151,311,23,18,3,-3,4750,.27]], // Hood trim and warm cloak hem
    juniper: [[125,156,33,19,4,-3,5000,.72], [95,208,36,19,5,-3,4650,.45], [99,273,28,23,4,-4,5100,.83]], // Three long scarf ribbons
    bottle: [[145,160,24,24,3,-3,5150,.66], [101,321,25,28,4,-3,4810,.23]], // Hood tail and long cloak
    penny: [[158,80,29,26,4,-3,4800,.27], [113,308,27,21,4,-3,5350,.6]], // Hat feather and cloak corner
    rill: [[222,174,19,22,3,-2,5050,.62], [190,351,22,24,3,-3,5320,.28]], // Bangs and robe tip
    echo: [[169,125,23,21,2,-3,5100,.36], [312,316,25,22,4,-3,4800,.62]], // Loose hood fur and wool cape
    aurora: [[160,222,27,31,4,-2,5000,.24], [152,359,21,21,3,-3,5460,.69]], // Flowing hair and an ivory hem
    dolly: [[143,232,29,30,4,-3,4860,.72], [247,309,31,17,3,-3,5230,.23]], // Yarn hair and small skirt frill
    ratking: [[95,292,33,18,5,-3,4750,.35], [149,352,26,28,4,-4,5320,.63]], // Tail tip and cloak tatters
    necro: [[158,159,25,22,3,-2,5560,.4], [87,366,24,26,4,-3,4830,.7]], // Hood fold and hanging cloak
    druid: [[98,136,22,24,3,-3,5360,.6], [192,292,32,24,4,-3,4800,.24]], // Bud at the top of the staff and loose leaf tips
    goblinking: [[83,323,30,27,4,-4,5100,.43]], // Long fur-lined end of the cape
  };

  function breezePatch(context, portrait, area) {
    const [cx, cy, rx, ry, dx, dy, period, phase] = area;
    const left = cx - rx, top = cy - ry;
    const image = context.createImageData(2 * rx + 1, 2 * ry + 1);
    const { width, height } = image;
    const weights = new Float32Array(width * height);
    for(let y = 0; y < height; y++) {
      const start = ((top + y) * portrait.width + left) * 4;
      image.data.set(portrait.data.subarray(start, start + width * 4), y * width * 4);
      for(let x = 0; x < width; x++) {
        const edge = Math.max(0, 1 - ((x-rx)/rx)**2 - ((y-ry)/ry)**2);
        weights[y * width + x] = edge * edge;
      }
    }
    const source = image.data.slice();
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

  function bindPortraitHit(button, {data:pixels,width,height}, signal) {
    const hitsHero = event => {
      const box = button.getBoundingClientRect();
      const x = Math.floor((event.clientX - box.left) * width / box.width);
      const y = Math.floor((event.clientY - box.top) * height / box.height);
      const padding = event.pointerType === 'touch' ? 12 : 4;
      for(let row = Math.max(0, y-padding); row <= Math.min(height-1, y+padding); row += 2) {
        for(let col = Math.max(0, x-padding); col <= Math.min(width-1, x+padding); col += 2) {
          if(pixels[(row*width+col)*4+3] >= 160) return true;
        }
      }
      return false;
    };
    button.addEventListener('pointermove', e => button.toggleAttribute('data-hero-hover', hitsHero(e)),{signal});
    button.addEventListener('pointerleave', () => button.removeAttribute('data-hero-hover'),{signal});
    button.addEventListener('click', e => {
      if(e.detail && !hitsHero(e)) e.stopPropagation();
    },{signal});
    button.setAttribute('data-hero-ready', '');
  }

  // Reopening camp usually uses the same portrait. Reuse its pixel readback
  // for hit testing and the little breeze patches, with a small bound on memory.
  const recentPortraits=new Map();
  function portraitPixels(context,image) {
    const url=image.currentSrc||image.src;
    const pixels=recentPortraits.get(url)||context.getImageData(0,0,image.naturalWidth,image.naturalHeight);
    recentPortraits.delete(url);recentPortraits.set(url,pixels);
    if(recentPortraits.size>3) recentPortraits.delete(recentPortraits.keys().next().value);
    return pixels;
  }
  A.mountCampIdle = (image, picker, overlays) => {
    const pose = poses[image.dataset.campHero];
    if(!pose) return;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const listeners=new AbortController();
    let canvas, timer, disposed = false, updates;
    function sync() {
      clearInterval(timer);
      if(!canvas) return;
      const active = !disposed && !media.matches && !document.hidden && !overlays.some(overlay=>overlay.open);
      canvas.hidden = !active;
      image.toggleAttribute('data-idle-active', active);
      if(active) {
        const start = performance.now();
        for(const update of updates) update(0);
        timer = setInterval(() => {
          const elapsed = performance.now() - start;
          for(const update of updates) update(elapsed);
        }, 125);
      }
    }
    image.decode().then(() => {
      if(disposed) return;
      const layer = document.createElement('canvas');
      layer.className = 'camp-occupant camp-idle-layer';
      layer.width = image.naturalWidth;
      layer.height = image.naturalHeight;
      layer.hidden = true;
      const context = layer.getContext('2d');
      if(!context) return;
      context.drawImage(image, 0, 0);
      const portrait = portraitPixels(context,image);
      bindPortraitHit(picker,portrait,listeners.signal);
      updates = pose.map(area => breezePatch(context, portrait, area));
      canvas = layer;
      image.after(canvas);
      sync();
    }, () => {});
    media.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    const overlayState=new MutationObserver(sync);
    for(const overlay of overlays) overlayState.observe(overlay,{attributes:true,attributeFilter:['open']});
    return () => {
      disposed = true;
      listeners.abort();
      sync();
      canvas?.remove();
      media.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      overlayState.disconnect();
    };
  };
})(globalThis.ArenaParty ||= {});
