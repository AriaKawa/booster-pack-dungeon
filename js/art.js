// Booster Pack Dungeon — original pixel art: palette, sprites, icons, card art, packs, scenery.
(function (G) {
  const BPD = (G.BPD = G.BPD || {});

  const PAL = {
    k: '#140f1e', d: '#2b2338', D: '#4a3d57', g: '#786f82', G: '#b3abbb', w: '#f2ecdf',
    r: '#8c2633', R: '#d64541', o: '#e87d3e', y: '#f5c447', Y: '#fff3b0',
    b: '#5a3626', B: '#9a6339', t: '#d9a066', s: '#f4cfa4',
    n: '#1e3b2c', e: '#3c8048', E: '#86c95b', l: '#c4e86a',
    c: '#263f73', C: '#4c80c9', a: '#a2d8ec', p: '#452a66', P: '#8c52c4', m: '#e07ad6', S: '#d8c79c',
  };
  BPD.PAL = PAL;

  // ---- Sprite sheets (rows of palette characters; '.' = transparent) ----------
  const HERO_TOP = [
    '................',
    '......kkkkk.....',
    '.....kCCCCCk....',
    '....kCCCCCCCk...',
    '....kCCkssssk...',
    '....kCCkskssk...',
    '....kCCCkssk....',
    '...kcCCCCkk.....',
    '..kcCCCCCCCk....',
    '..kcCCyCCCkkkkkk',
    '..kcCCCCCCsyGGGw',
    '..kccCCCCCkkkkkk',
    '...kcbbbbbk.....',
  ];
  const SPR = {
    hero: [
      HERO_TOP.concat(['...kcBkkkBk.....', '...kBBk.kBBk....', '...kkk..kkkk....']),
      HERO_TOP.concat(['...kcBk.kBk.....', '..kBBk...kBk....', '..kkk....kkk....']),
    ],
    rat: [[
      '..kk............',
      '.kGgk..kkkkk....',
      '.kggkkkgggggkk..',
      'kRgggggggggggGk.',
      'kgggggggggggggk.',
      '.kwkgggggggggk.m',
      '..k.kgkkkkkgkkm.',
      '....kk....kk.mm.',
    ]],
    slime: [[
      '......kkkk......',
      '....kkEEEEkk....',
      '...kEElEEEEEk...',
      '..kEElEEEEEEEk..',
      '..kEkkEEkkEEEk..',
      '.kEEkwEEkwEEEEk.',
      '.keEEEEEEEEEEek.',
      '.keeEEEEEEEEeek.',
      '..kkeeeeeeeeekk.',
      '....kkkkkkkkk...',
    ]],
    skeleton: [[
      '....kkkkkk......',
      '...kSSSSSSk.....',
      '..kSkkSkkSSk....',
      '..kSkkSkkSSk....',
      '...kSSSSSSk.....',
      '....kSkSkSk.....',
      'kk..kkkSSkk.....',
      'kGk.kSkSkSk.kk..',
      'kGk.kSkSkSkkggk.',
      '.kGkSSkSSSkgDDgk',
      '.kyykkSkkkkgDDgk',
      '..kk.kSSSk.kggk.',
      '.....kSkSk..kk..',
      '....kSk.kSk.....',
      '....kk...kk.....',
    ]],
    shaman: [[
      '....kkkkkkk.....',
      '..kkRRwRRRRkk...',
      '.kRRRRRRwRRRRk..',
      '.kRwRRRRRRRwRk..',
      'kRRRRRRwRRRRRRk.',
      'kkkkkkkkkkkkkkk.',
      '..kttttttttk.kYk',
      '..ktkktkkttk..k.',
      '..kttttttttk..k.',
      '...kePeeePk...k.',
      '..keeePeeeek..k.',
      '..keeeeeeeekkkk.',
      '..keeeeeeeek..k.',
      '...kkeeeekk...k.',
      '....kk..kk....k.',
    ]],
    imp: [[
      '...k.......k....',
      '..kyk.....kyk...',
      '..kRk.kkk.kRk...',
      '...kRkRRRkRk....',
      '...kRRRRRRRk....',
      '..kRYkRRYkRRk...',
      '..kRRRRRRRRRk...',
      '..kRkwkwkRRRk...',
      '...kRRRRRRRk....',
      '..kokRRRRRkok...',
      '.kok.kRRRk.kok..',
      '.....kRkRk..k.ok',
      '....kRk.kRk..kok',
      '....kk...kk...k.',
    ]],
    knight: [[
      '.....kkkkkk.....',
      '....kgGGGGgk....',
      '....kgGGGGgk....',
      '....kkRRkkgk....',
      '....kgggggDk....',
      '...kkkDDDDkkk...',
      '..kgGkDggDkGgk..',
      '..kgDkDDDDkDgk..',
      'kk.kkDDrDDDkk...',
      'kGk.kDDrrDDk....',
      '.kGkkDDDDDDk....',
      '..kGyDkkkkDk....',
      '...yykDk.kDk....',
      '....kDDk.kDDk...',
      '....kkkk.kkkk...',
    ]],
    king: [[
      '......k..k..k..k........',
      '......kykkykkykk........',
      '......kyyyyyyyyk........',
      '......kyRyyRyyyk........',
      '.....kSSSSSSSSSSk.......',
      '....kSSkkSSkkSSSk.......',
      '....kSSkmSSkmSSSk.......',
      '....kSSSSSkSSSSSk.......',
      '.....kSkSkSkSSSk........',
      '......kkkkkkkkk.........',
      '....kkPPPPPPPPPkk.......',
      '...kPPPpPPPPPpPPPk......',
      '..kPPPPpyyyyyPPPPPk.....',
      '..kPkPPpPPPPPpPPkPk.....',
      '.kSkkPPpPPPPPpPPkkSk....',
      '.kSk.kPpPPPPPpPk.kSk....',
      '..k..kPpPPPPPpPk..k.....',
      '.....kPPPPPPPPPPk.......',
      '....kPPPPPPPPPPPPk......',
      '....kpPPPPPPPPPPpk......',
      '...kppPPPPPPPPPPppk.....',
      '...kkkkkkkkkkkkkkkk.....',
    ]],
    spider: [[
      '........kkkkkkkk........',
      '......kkPPPPPPPPkk......',
      '.....kPPPmmPPmmPPPk.....',
      '.....kPPmPPPPPPmPPk.....',
      '.....kPPPPmmmmPPPPk.....',
      '......kpPPPPPPPPpk......',
      '.......kkppppppkk.......',
      '..kkk...kDDDDDDk...kkk..',
      '.kDDDk.kDEDDDDEDk.kDDDk.',
      'kDk.kDkDDEEDDEEDDkDk.kDk',
      'kk...kDDDDDDDDDDDDk...kk',
      '.....kDkwkDDDDkwkDk.....',
      '...kkDkkwk.DD.kwkkDkk...',
      '..kDDk..kk.kk.kk..kDDk..',
      '.kDk..............kDk...',
      '.kk................kk...',
    ]],
    chest: [[
      '..kkkkkkkkkkkk..',
      '.kBBBBBBBBBBBBk.',
      'kBbbbbbbbbbbbbBk',
      'kkkkkkkkkkkkkkkk',
      'kBBBBBkyykBBBBBk',
      'kBbbbbkYykbbbbBk',
      'kBbbbbbkkbbbbbBk',
      'kBbbbbbbbbbbbbBk',
      'kkkkkkkkkkkkkkkk',
    ]],
    chest_open: [[
      '.kkkkkkkkkkkkkk.',
      'kBbbbbbbbbbbbbBk',
      'kkkkkkkkkkkkkkkk',
      'kYyYyYwYyYyYyYyk',
      'kBBBBBkyykBBBBBk',
      'kBbbbbkkkkbbbbBk',
      'kBbbbbbbbbbbbbBk',
      'kkkkkkkkkkkkkkkk',
    ]],
    fire: [
      ['......k.........', '.....kok........', '.....koyk.k.....', '....koyyokok....', '...koyYYyok.....', '..koyYwwYyok....', '..koyYwwYyok....', '...koyYYyok.....', '.kbBkkkkkkkBbk..', 'kbBBbbbbbbbBBbk.', '.kkkkkkkkkkkkk..'],
      ['........k.......', '.......kok......', '...k..kyok......', '..kok.koyyok....', '...koyyYYyok....', '..koyYwwYyok....', '..koyYwwYYyok...', '...koyYYyok.....', '.kbBkkkkkkkBbk..', 'kbBBbbbbbbbBBbk.', '.kkkkkkkkkkkkk..'],
    ],
    well: [[
      '..kkkkkkkkkkkk..',
      '..kb........bk..',
      '..kb........bk..',
      '.kkkkkkkkkkkkkk.',
      'kgGgGgGgGgGgGgGk',
      'kGgkkkkkkkkkkgGk',
      'kgGkaCaCaCaCkGgk',
      'kGgGgGgGgGgGgGgk',
      'kkkkkkkkkkkkkkkk',
    ]],
    shrine: [[
      '......kkkk......',
      '.....kPmmPk.....',
      '......kPPk......',
      '..k.kkgGGgkk.k..',
      '.kek.kgGGgk.kek.',
      '..kekgGggGgkek..',
      '...kegGggGgek...',
      '....kgGggGgk....',
      '...kgGgggGGgk...',
      '..kkkkkkkkkkkk..',
    ]],
    door: [[
      '...kkkkkkkkkk...',
      '..kbBBBBBBBBbk..',
      '.kbBbBBbbBBbBbk.',
      '.kbBbBBbbBBbBbk.',
      '.kbBbBBbbBBbyBk.',
      '.kbBbBBbbBBbBbk.',
      '.kbBbBBbbBBbBbk.',
      '.kkkkkkkkkkkkkk.',
    ]],
  };

  const ICON = {
    sword: ['...........kkk..', '..........kwwk..', '.........kwGk...', '........kwGk....', '.......kwGk.....', '......kwGk......', '..k..kwGk.......', '..kykwGk........', '...kyGk.........', '...kyyk.........', '..kbkkyk........', '.kbk..kyk.......', 'kbk....k........', 'kk..............'],
    shield: ['..kkkkkkkkkkkk..', '..kaGGGGGGGGak..', '..kGCCCyyCCCGk..', '..kGCCCyyCCCGk..', '..kGCyyyyyyCGk..', '..kGCyyyyyyCGk..', '..kGCCCyyCCCGk..', '..kGCCCyyCCCGk..', '...kGCCyyCCGk...', '...kGCCCCCCGk...', '....kGCCCCGk....', '.....kGCCGk.....', '......kGGk......', '.......kk.......'],
    thorns: ['.......kk.......', '.......kGk......', '..kk...kek...kk.', '..kGk.keeek.kGk.', '...kekeEEEekek..', '....keEEEEEek...', '.kkkeEEnnEEekkk.', 'kGeeEEnnnnEEeeGk', '.kkkeEEnnEEekkk.', '....keEEEEEek...', '...kekeEEEekek..', '..kGk.keeek.kGk.', '..kk...kek...kk.', '.......kGk......', '.......kk.......'],
    spark: ['.......k........', '......kYk.......', '......kYk.......', '.....kyYyk......', '....kyyYyyk.....', '..kkyyYYYyykk...', 'kkYYYYYwYYYYYkk.', '..kkyyYYYyykk...', '....kyyYyyk.....', '.....kyYyk......', '......kYk.......', '......kYk.......', '.......k........'],
    tower: ['..kkk.kkkk.kkk..', '..kGk.kGGk.kGk..', '..kGkkkGGkkkGk..', '..kGGGGGGGGGGk..', '...kgGGGGGGgk...', '...kgGGkkGGgk...', '...kgGkYYkGgk...', '...kgGkYYkGgk...', '...kgGGkkGGgk...', '...kgGGGGGGgk...', '...kgGgGGgGgk...', '..kggGGkkGGggk..', '..kgGGkddkGGgk..', '..kkkkkkkkkkkk..'],
    sun: ['.o.....o.....o..', '..o....y....o...', '...o.kkykk.o....', '....kyyyyyk.....', '...kyYYYYYyk....', '...kyYwwYYyk....', 'oyyyyYwYYYyyyyo.', '...kyYYYYYyk....', '...kyYYYYYyk....', '....kyyyyyk.....', '...o.kkykk.o....', '..o....y....o...', '.o.....o.....o..'],
    dart: ['.............kk.', '............kwk.', '...........kwk..', '..........kGk...', '.........kGk....', '........kGk.....', '.......kgk......', '..kk..kgk.......', '.keekkbk........', '.kEekbk.........', '..kkbbkk........', '...kbkEek.......', '..kbk.kEek......', '.kbk...kk.......', '.kk.............'],
    drop: ['.......k........', '......klk.......', '......klk.......', '.....klllk......', '.....kllEk......', '....klllEEk.....', '....kwlllEk.....', '...kwllllEEk....', '...klllllEEk....', '...klllllEek....', '...kllllEEek....', '....kllEEek.....', '.....kkkkk......'],
    vine: ['......kk........', '.....keek.......', '....keEek.......', '....keEk...kk...', '....kek...keek..', '....kek..keEEk..', '....keekkeEek...', '.....keeeeek....', '......keek......', '......kek.......', '.....kek........', '....kek..kk.....', '...keekkkeek....', '..keeeeeeeeek...', '..kkkkkkkkkkk...'],
    cloud: ['.....kkkk.......', '...kkEEEEkkkk...', '..kEEllllEEEEk..', '.kEElllllllEEEk.', 'kEElllllllllEEEk', 'kEllllllllllllEk', 'keElllllllllEEek', '.keeEEEEEEEEeek.', '..kkkkkkkkkkkk..'],
    heart: ['..kkk...kkk..', '.kRRRk.kRRRk.', 'kRwRRRkRRRRRk', 'kRwRRRRRRRRRk', 'kRRRRRRRRRRRk', '.kRRRRRRRRRk.', '..kRRRRRRRk..', '...kRRRRRk...', '....kRRRk....', '.....kRk.....', '......k......'],
    mushroom: ['.....kkkkkk.....', '...kkPPmPPPkk...', '..kPPPPPPmPPPk..', '.kPmPPPPPPPPmPk.', '.kPPPPmPPPPPPPk.', '.kkkkkkkkkkkkkk.', '.....kssssk.....', '.....kskksk.....', '.....kssssk.....', '....ksssssk.....', '....kssssssk....', '....kkkkkkkk....'],
    vial: ['......kkkk......', '......kbbk......', '......kGGk......', '......kaGk......', '.....kaaaGk.....', '....kaaaaaGk....', '...kllllllllk...', '...klwllllllk...', '...klwlllllEk...', '...kllllllEEk...', '....kllllEEk....', '.....kkkkkk.....'],
    skull: ['.....kkkkkk.....', '....kSSSSSSk....', '...kSwSSSSSSk...', '...kSkkSSkkSk...', '...kSkkSSkkSk...', '...kSSSkkSSSk...', '....kSSSSSSk....', '....kkSkSkSk....', '.....kkkkkk.....'],
    flame: ['.......k........', '......kok.......', '......kok..k....', '.....kooookok...', '..k..kooyook....', '.kok.koyyyok....', '.koookoyYyook...', '..koooyyYYyok...', '..kooyyYYYyok...', '..koyyYYwYyyk...', '..koyYYwwYYyk...', '...koyYYYYyk....', '....kkyyyyk.....', '......kkkk......'],
    bolt: ['........kkkk....', '.......kyyk.....', '......kyyk......', '.....kyyk.......', '....kyyyykkk....', '...kYYYYYYYk....', '....kkkyyyk.....', '......kyyk......', '.....kyyk.......', '....kyyk........', '....kyk.........', '....kk..........'],
    bomb: ['..........k.y...', '.........k.yYy..', '........kbk.y...', '.......kbk......', '.....kkkkkk.....', '....kDDDDDDk....', '...kDGDDDDDDk...', '..kDGDDDDDDDDk..', '..kDDDDDDDDDDk..', '..kDDDDDDDDDDk..', '..kDDDDDDDDDDk..', '...kDDDDDDDDk...', '....kDDDDDDk....', '.....kkkkkk.....'],
    star: ['.......k........', '......kYk.......', '......kYk.......', '.k...kYwYk...k..', '..kk.kYwYk.kk...', '..kYkkYwYkkYk...', '...kYYYwYYYk....', 'kkkYwwwwwwwYkkk.', '...kYYYwYYYk....', '..kYkkYwYkkYk...', '..kk.kYwYk.kk...', '.k...kYwYk...k..', '......kYk.......', '......kYk.......', '.......k........'],
    coin: ['..kkkk..', '.kyyyyk.', 'kyYyyyyk', 'kyYykyyk', 'kyYykyyk', 'kyyyyyyk', '.kyyyyk.', '..kkkk..'],
    gem: ['..kkkk..', '.kmawak.', 'kmaaaamk', 'kPmaamPk', '.kPmmPk.', '..kPPk..', '...kk...'],
    xp: ['...kk...', '..kCCk..', '.kCaaCk.', 'kCawwaCk', 'kCaaaaCk', '.kCaaCk.', '..kCCk..', '...kk...'],
    energy: ['....kk..', '...kyk..', '..kyyk..', '.kyYyykk', 'kkyyYYyk', '..kyyk..', '..kyk...', '..kk....'],
  };

  // Small 8x8 status/intent icons.
  const SMALL = {
    shield: ['.kkkkkk.', 'kaCCCCak', 'kCCyyCCk', 'kCyyyyCk', 'kCCyyCCk', '.kCCCCk.', '..kCCk..', '...kk...'],
    drop: ['...kk...', '..kllk..', '..kllk..', '.kllllk.', 'kwllllEk', 'klllllEk', '.klllEk.', '..kkkk..'],
    thorns: ['...k....', 'k.kek.k.', '.keEek..', 'kEEnEEek', '.keEek..', 'k.kek.k.', '...k....', '........'],
    up: ['...kk...', '..kRRk..', '.kRRRRk.', 'kRRRRRRk', 'kkkRRkkk', '..kRRk..', '..kRRk..', '..kkkk..'],
    down: ['..kkkk..', '..kggk..', '..kggk..', 'kkkggkkk', 'kggggggk', '.kggggk.', '..kggk..', '...kk...'],
    crack: ['.kkkkkk.', 'kooykook', 'kookyook', 'koooykok', 'kookyook', '.kooyok.', '..kook..', '...kk...'],
    spark: ['...kk...', '..kYYk..', '.kkYYkk.', 'kYYwwYYk', '.kkYYkk.', '..kYYk..', '...kk...', '........'],
    tower: ['kkkkkkkk', 'kGkGGkGk', 'kGGGGGGk', '.kGyyGk.', '.kGyyGk.', '.kGGGGk.', '.kGGGGk.', '.kkkkkk.'],
    mushroom: ['..kkkk..', '.kPmPPk.', 'kPPPPmPk', 'kkkkkkkk', '..kssk..', '..kssk..', '.kssssk.', '.kkkkkk.'],
    vine: ['...kk...', '..kEek..', '...kek..', '..kek...', '.kek.kk.', '.keekEk.', '..keek..', '...kk...'],
    heart: ['.kk.kk..', 'kRRkRRk.', 'kRRRRRk.', '.kRRRk..', '..kRk...', '...k....'],
    plus: ['..kkkk..', '..kGGk..', 'kkkGGkkk', 'kGGGGGGk', 'kGGGGGGk', 'kkkGGkkk', '..kGGk..', '..kkkk..'],
    sword: ['.....kkk', '....kwGk', '...kwGk.', 'k.kwGk..', 'kkwGk...', '.kyk....', 'kykk....', 'kk......'],
    skull: ['.kkkkkk.', 'kSSSSSSk', 'kSkkSkkS', 'kSkkSkkS', 'kSSSkSSk', '.kSkSkk.', '.kkkkkk.'],
    star: ['...k....', '..kYk...', 'kkYwYkk.', '.kYYYk..', '.kYkYk..', '.kk.kk..'],
  };

  // ---- Rendering helpers -----------------------------------------------------
  function trim(rows) {
    let top = 0, bot = rows.length - 1, left = Infinity, right = -1;
    while (top <= bot && !/[^.]/.test(rows[top])) top++;
    while (bot >= top && !/[^.]/.test(rows[bot])) bot--;
    for (let y = top; y <= bot; y++) {
      const r = rows[y];
      for (let x = 0; x < r.length; x++) if (r[x] !== '.') { left = Math.min(left, x); right = Math.max(right, x); }
    }
    if (right < 0) return ['.'];
    return rows.slice(top, bot + 1).map((r) => r.padEnd(right + 1, '.').slice(left, right + 1));
  }
  function drawRows(ctx, rows, ox, oy, scale, pal, flip) {
    scale = scale || 1; pal = pal || PAL;
    const w = Math.max(...rows.map((r) => r.length));
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = pal[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        const dx = flip ? w - 1 - x : x;
        ctx.fillRect(ox + dx * scale, oy + y * scale, scale, scale);
      }
    }
  }
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  // Auto-shading: light from the top-left. Pixels touching the outline/edge above or left get a
  // highlight, pixels touching it below or right get a shadow, which gives flat sprites some volume.
  function shadeRows(ctx, rows, scale, flip) {
    const h = rows.length, w = Math.max(...rows.map((r) => r.length));
    const at = (x, y) => (y < 0 || y >= h || x < 0 || x >= w ? '.' : rows[y][x] || '.');
    const edge = (c) => c === '.' || c === 'k';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = at(x, y);
      if (edge(c) || c === 'w' || c === 'Y') continue;
      const lit = edge(at(x, y - 1)) || edge(at(x - 1, y));
      const dark = edge(at(x, y + 1)) || edge(at(x + 1, y));
      const dx = flip ? w - 1 - x : x;
      if (dark && !lit) { ctx.fillStyle = 'rgba(10,6,20,0.30)'; ctx.fillRect(dx * scale, y * scale, scale, scale); }
      else if (lit && !dark) { ctx.fillStyle = 'rgba(255,250,235,0.20)'; ctx.fillRect(dx * scale, y * scale, scale, scale); }
      // A soft inner shade on the lower half of big bodies.
      else if (!lit && !dark && edge(at(x, y + 2)) && scale >= 2) { ctx.fillStyle = 'rgba(10,6,20,0.14)'; ctx.fillRect(dx * scale, y * scale, scale, scale); }
    }
  }
  function rowsCanvas(rows, scale, pal, flip, shade) {
    const t = trim(rows);
    const w = Math.max(...t.map((r) => r.length));
    const c = makeCanvas(w * scale, t.length * scale);
    const ctx = c.getContext('2d');
    drawRows(ctx, t, 0, 0, scale, pal, flip);
    if (shade) shadeRows(ctx, t, scale, flip);
    return c;
  }
  const grayPal = {};
  for (const k in PAL) {
    const v = parseInt(PAL[k].slice(1), 16);
    const l = Math.round(((v >> 16) & 255) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11);
    const q = Math.round(l * 0.7 + 20);
    grayPal[k] = 'rgb(' + q + ',' + q + ',' + (q + 6) + ')';
  }
  const whitePal = {};
  for (const k in PAL) whitePal[k] = '#ffffff';

  const cache = {};
  function cached(key, fn) { return cache[key] || (cache[key] = fn()); }

  const art = (BPD.art = {});
  art.PAL = PAL;
  art.trim = trim;
  art.drawRows = drawRows;
  art.SPR = SPR;
  art.ICON = ICON;
  art.SMALL = SMALL;

  art.spriteRows = (name, frame) => trim(SPR[name][(frame || 0) % SPR[name].length]);
  art.spriteSize = (name) => { const t = art.spriteRows(name, 0); return { w: Math.max(...t.map((r) => r.length)), h: t.length }; };
  art.spriteURL = (name, scale, frame, opts) => {
    opts = opts || {};
    return cached(['spr', name, scale, frame || 0, opts.flip ? 1 : 0, opts.gray ? 1 : 0, opts.white ? 1 : 0].join(':'), () =>
      rowsCanvas(SPR[name][(frame || 0) % SPR[name].length], scale, opts.white ? whitePal : opts.gray ? grayPal : PAL, opts.flip, !opts.white && !opts.flat).toDataURL());
  };
  art.iconURL = (name, scale, gray) => cached(['ico', name, scale, gray ? 1 : 0].join(':'), () =>
    rowsCanvas(ICON[name] || SMALL[name], scale, gray ? grayPal : PAL, false, true).toDataURL());
  art.smallURL = (name, scale) => cached(['sm', name, scale].join(':'), () => rowsCanvas(SMALL[name] || ICON[name], scale).toDataURL());

  // Centers an icon in a box on a context.
  function drawIconAt(ctx, name, x, y, scale, pal) {
    const rows = trim(ICON[name]);
    // Drop shadow, body, then shading.
    ctx.save(); ctx.globalAlpha = 0.45; drawRows(ctx, rows, x + 1, y + 1, scale || 1, Object.fromEntries(Object.keys(PAL).map((k) => [k, '#000000']))); ctx.restore();
    drawRows(ctx, rows, x, y, scale || 1, pal);
    ctx.save(); ctx.translate(x, y); shadeRows(ctx, rows, scale || 1, false); ctx.restore();
  }

  // ---- Card art (36x22 logical) -------------------------------------------------
  const SET_BG = {
    bulwark: { top: '#1d2a4d', bot: '#3a5f9e', accent: '#6f9fd8', dot: '#a2d8ec' },
    blight: { top: '#14261c', bot: '#2f5a32', accent: '#6fa84a', dot: '#c4e86a' },
    ember: { top: '#3a1220', bot: '#9a3a2a', accent: '#e87d3e', dot: '#f5c447' },
  };
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  art.cardArtURL = (id, gray) => cached('card:' + id + (gray ? ':g' : ''), () => {
    const def = BPD.CARDS[id];
    const W = 36, H = 22;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const bg = SET_BG[def.set];
    const r = BPD.makeRng(hashStr(id));
    // Dithered vertical gradient
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = y / (H - 1);
      const thr = ((x + y * 2) % 4) / 4;
      ctx.fillStyle = t > thr * 0.9 + 0.05 ? bg.bot : bg.top;
      if (t < 0.25) ctx.fillStyle = bg.top;
      if (t > 0.85) ctx.fillStyle = bg.bot;
      ctx.fillRect(x, y, 1, 1);
    }
    // Set pattern
    ctx.fillStyle = bg.accent;
    if (def.set === 'bulwark') {
      ctx.globalAlpha = 0.35;
      for (let y = 15; y < H; y += 3) { ctx.fillRect(0, y, W, 1); for (let x = (y % 6 === 0 ? 0 : 3); x < W; x += 6) ctx.fillRect(x, y, 1, 3); }
      ctx.globalAlpha = 1;
    } else if (def.set === 'blight') {
      for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 2 ? bg.accent : bg.dot; ctx.globalAlpha = 0.5; const x = Math.floor(r() * W), y = Math.floor(r() * H); ctx.fillRect(x, y, 1, 1); if (r() < 0.4) { ctx.fillRect(x + 1, y, 1, 1); ctx.fillRect(x, y + 1, 1, 1); ctx.fillRect(x + 1, y + 1, 1, 1); } }
      ctx.globalAlpha = 1;
    } else {
      for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 3 ? bg.accent : bg.dot; ctx.globalAlpha = 0.6; ctx.fillRect(Math.floor(r() * W), Math.floor(r() * H), 1, 1); }
      ctx.globalAlpha = 1;
    }
    // Effects behind icons
    const fx = def.art.fx;
    if (fx === 'glow' || fx === 'rays') {
      ctx.fillStyle = bg.dot;
      ctx.globalAlpha = 0.18;
      for (let rad = 11; rad > 3; rad -= 3) { ctx.beginPath(); ctx.arc(18, 11, rad, 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    if (fx === 'rays') {
      ctx.fillStyle = '#fff3b0';
      ctx.globalAlpha = 0.22;
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(18, 11);
        ctx.lineTo(18 + Math.cos(ang - 0.18) * 30, 11 + Math.sin(ang - 0.18) * 30);
        ctx.lineTo(18 + Math.cos(ang + 0.18) * 30, 11 + Math.sin(ang + 0.18) * 30);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // Icons: [name, x, y] in a 36x22 box (icons are up to 16x16)
    for (const [name, x, y] of def.art.icons) drawIconAt(ctx, name, x, y, 1);
    if (gray) {
      const img = ctx.getImageData(0, 0, W, H);
      for (let i = 0; i < img.data.length; i += 4) {
        const l = img.data[i] * 0.3 + img.data[i + 1] * 0.59 + img.data[i + 2] * 0.11;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = l * 0.55;
      }
      ctx.putImageData(img, 0, 0);
    }
    return c.toDataURL();
  });

  // ---- Booster pack art (48x68 logical) --------------------------------------
  art.packURL = (packId, opts) => {
    opts = opts || {};
    return cached('pack:' + packId + ':' + (opts.locked ? 1 : 0) + ':' + (opts.half || ''), () => {
      const P = BPD.PACKS[packId];
      const W = 48, H = 68;
      const c = makeCanvas(W, H);
      const ctx = c.getContext('2d');
      const crimp = (y, up) => { for (let x = 0; x < W; x++) { const h = x % 4 < 2 ? 1 : 2; ctx.fillRect(x, up ? y - h + 1 : y, 1, h); } };
      // Body
      ctx.fillStyle = PAL.k;
      ctx.fillRect(1, 3, W - 2, H - 6);
      for (let y = 4; y < H - 4; y++) {
        const t = (y - 4) / (H - 8);
        ctx.fillStyle = t < 0.5 ? (((y + 0) % 2) && t > 0.42 ? P.color : P.dark) : (((y % 2) && t < 0.58) ? P.dark : P.color);
        ctx.fillRect(2, y, W - 4, 1);
      }
      ctx.fillStyle = P.dark; ctx.fillRect(2, 4, W - 4, 6);
      // Foil shine stripes
      ctx.save();
      ctx.beginPath(); ctx.rect(2, 4, W - 4, H - 8); ctx.clip();
      ctx.fillStyle = '#ffffff';
      for (const [x0, wdt, al] of [[6, 6, 0.18], [16, 2, 0.14], [30, 4, 0.12]]) {
        ctx.globalAlpha = al;
        ctx.beginPath(); ctx.moveTo(x0, H); ctx.lineTo(x0 + wdt, H); ctx.lineTo(x0 + wdt + 34, 0); ctx.lineTo(x0 + 34, 0); ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
      // Crimped edges
      ctx.fillStyle = P.light; crimp(1, false); crimp(H - 2, true);
      ctx.fillStyle = PAL.k; ctx.fillRect(0, 3, W, 1); ctx.fillRect(0, H - 4, W, 1);
      // Tear strip hint
      ctx.fillStyle = P.light; ctx.globalAlpha = 0.6;
      for (let x = 3; x < W - 3; x += 3) ctx.fillRect(x, 8, 2, 1);
      ctx.globalAlpha = 1;
      // Emblem medallion
      ctx.fillStyle = PAL.k; ctx.beginPath(); ctx.arc(24, 28, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = P.light; ctx.beginPath(); ctx.arc(24, 28, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = P.dark; ctx.beginPath(); ctx.arc(24, 28, 10, 0, Math.PI * 2); ctx.fill();
      const rows = trim(ICON[P.emblem]);
      const iw = Math.max(...rows.map((x) => x.length));
      drawRows(ctx, rows, 24 - Math.floor(iw / 2), 28 - Math.floor(rows.length / 2), 1);
      // Label band
      ctx.fillStyle = PAL.k; ctx.fillRect(2, 45, W - 4, 13);
      ctx.fillStyle = P.dark; ctx.fillRect(3, 46, W - 6, 11);
      // "5 CARDS" pips
      ctx.fillStyle = P.light;
      for (let i = 0; i < 5; i++) ctx.fillRect(14 + i * 4, 60, 2, 2);
      if (opts.half) {
        // Torn-off top: clear a jagged band above the tear line.
        ctx.globalCompositeOperation = 'destination-out';
        for (let x = 0; x < W; x++) ctx.fillRect(x, 0, 1, 9 + ((x * 7) % 3));
        ctx.globalCompositeOperation = 'source-over';
      }
      if (opts.locked) {
        const img = ctx.getImageData(0, 0, W, H);
        for (let i = 0; i < img.data.length; i += 4) {
          const l = img.data[i] * 0.3 + img.data[i + 1] * 0.59 + img.data[i + 2] * 0.11;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = l * 0.6;
        }
        ctx.putImageData(img, 0, 0);
      }
      return c.toDataURL();
    });
  };
  // ---- 5x7 pixel font for headings, banners and numbers -----------------------
  const FONT = {
    A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
    E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
    I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
    M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
    Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
    U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
    Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
    0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [31, 2, 4, 2, 1, 17, 14],
    4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8],
    8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12],
    '!': [4, 4, 4, 4, 4, 0, 4], '?': [14, 17, 1, 2, 4, 0, 4], '.': [0, 0, 0, 0, 0, 0, 4], ':': [0, 4, 0, 0, 0, 4, 0],
    '-': [0, 0, 0, 31, 0, 0, 0], "'": [4, 4, 8, 0, 0, 0, 0], '/': [1, 1, 2, 4, 8, 16, 16], '+': [0, 4, 4, 31, 4, 4, 0],
    ',': [0, 0, 0, 0, 0, 4, 8], '%': [24, 25, 2, 4, 8, 19, 3], ' ': [0, 0, 0, 0, 0, 0, 0],
  };
  // Renders text with a 1px dark outline and drop shadow. Returns a data URL.
  art.textURL = (str, color, scale, shadow) => cached(['txt', str, color, scale, shadow || ''].join(':'), () => {
    str = String(str).toUpperCase();
    scale = scale || 3;
    const cw = 6, W = str.length * cw + 3, H = 7 + 4;
    const c = makeCanvas(W * scale, H * scale);
    const ctx = c.getContext('2d');
    const plot = (col, dx, dy) => {
      ctx.fillStyle = col;
      for (let i = 0; i < str.length; i++) {
        const gl = FONT[str[i]] || FONT['?'];
        for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (gl[y] & (16 >> x)) ctx.fillRect((1 + i * cw + x + dx) * scale, (1 + y + dy) * scale, scale, scale);
      }
    };
    plot(shadow || '#000000', 1, 2);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) plot(PAL.k, dx, dy);
    plot(color || PAL.Y, 0, 0);
    // Light top highlight row for a bevelled look.
    return c.toDataURL();
  });

  // Wall torch (two flame frames).
  const TORCH_BASE = ['.kkkkk.', '.kBbBk.', '..kbk..', '..kbk..', '..kbk..', '..kkk..'];
  SPR.torch = [
    ['...k...', '..kok..', '.koyok.', '.kyYyk.', '.kyYyk.', '..kyk..'].concat(TORCH_BASE),
    ['..k....', '.kok...', '.koyk..', '.koYyk.', '.kyYyk.', '..kyk..'].concat(TORCH_BASE),
    ['....k..', '...kok.', '..kyok.', '.kyYok.', '.kyYyk.', '..kyk..'].concat(TORCH_BASE),
  ];

  // '?' marker used for mystery rooms.
  SPR.mystery = [[
    '.kkkkk.',
    'kyyyyyk',
    'kykkkyk',
    'kk.kkyk',
    '..kyyk.',
    '..kyk..',
    '..kkk..',
    '..kyk..',
    '..kkk..',
  ]];
  SPR.bones = [[
    '..k.....k...',
    '.kSk...kSk..',
    '..kSk.kSk...',
    '...kSkSk....',
    '....kSk.....',
    '...kSkSk....',
    '..kSk.kSk...',
    '.kSk...kSk..',
    '..k.....k...',
  ]];

  // ---- Scenery --------------------------------------------------------------
  // Brick wall + flagstone floor backdrop (logical 320x180).
  art.dungeonBgURL = (variant) => cached('bg:' + variant, () => {
    const W = 320, H = 180;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const r = BPD.makeRng(77 + (variant || 0) * 13);
    const floorY = 118;
    const tint = [['#231c2e', '#2e2540', '#3a3050'], ['#1d2420', '#27332b', '#33453a'], ['#2b1a1c', '#3a2326', '#4a2e30']][variant || 0];
    ctx.fillStyle = PAL.k; ctx.fillRect(0, 0, W, H);
    // Wall bricks
    for (let y = 0; y < floorY; y += 8) {
      const off = (y / 8) % 2 ? 8 : 0;
      for (let x = -off; x < W; x += 16) {
        ctx.fillStyle = tint[Math.floor(r() * 3)];
        ctx.fillRect(x + 1, y + 1, 15, 7);
        ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(x + 1, y + 1, 15, 1);
        if (r() < 0.12) { ctx.fillStyle = '#3c8048'; ctx.globalAlpha = 0.5; ctx.fillRect(x + 2 + Math.floor(r() * 10), y + 6, 3, 2); ctx.globalAlpha = 1; }
      }
    }
    // Arched alcoves
    for (const ax of [40, 280]) {
      ctx.fillStyle = PAL.k;
      ctx.fillRect(ax - 14, 30, 28, 60);
      ctx.beginPath(); ctx.arc(ax, 30, 14, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#17111f';
      ctx.fillRect(ax - 12, 32, 24, 58);
      ctx.beginPath(); ctx.arc(ax, 32, 12, Math.PI, 0); ctx.fill();
    }
    // Banners
    for (const [bx, col] of [[110, '#8c2633'], [210, '#263f73']]) {
      ctx.fillStyle = PAL.k; ctx.fillRect(bx - 1, 8, 22, 50);
      ctx.fillStyle = col; ctx.fillRect(bx, 9, 20, 44);
      ctx.fillStyle = PAL.y; ctx.fillRect(bx, 9, 20, 2);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(bx, 53); ctx.lineTo(bx + 10, 60); ctx.lineTo(bx + 20, 53); ctx.fill();
      drawRows(ctx, trim(SMALL[col === '#8c2633' ? 'skull' : 'shield']), bx + 6, 24, 1);
    }
    // Floor
    ctx.fillStyle = '#1b1524'; ctx.fillRect(0, floorY, W, H - floorY);
    for (let y = floorY; y < H; y += 10) {
      const off = ((y - floorY) / 10) % 2 ? 10 : 0;
      for (let x = -off; x < W; x += 20) {
        ctx.fillStyle = ['#2a2236', '#30283d', '#262031'][Math.floor(r() * 3)];
        ctx.fillRect(x + 1, y + 1, 19, 9);
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, floorY, W, 4);
    // Vignette
    const grd = ctx.createRadialGradient(W / 2, H * 0.55, 40, W / 2, H * 0.55, 210);
    grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
    return c.toDataURL();
  });

  // Hub: night camp outside the dungeon gate.
  art.hubBgURL = () => cached('hub', () => {
    const W = 320, H = 180;
    const c = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const r = BPD.makeRng(4242);
    for (let y = 0; y < H; y++) { ctx.fillStyle = y < 40 ? '#120c22' : y < 80 ? '#1c1433' : '#271b44'; ctx.fillRect(0, y, W, 1); }
    for (let i = 0; i < 60; i++) { ctx.fillStyle = r() < 0.3 ? '#fff3b0' : '#b3abbb'; ctx.fillRect(Math.floor(r() * W), Math.floor(r() * 90), 1, 1); }
    // Moon
    ctx.fillStyle = '#f2ecdf'; ctx.beginPath(); ctx.arc(262, 30, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d8c79c'; ctx.fillRect(256, 26, 3, 3); ctx.fillRect(265, 33, 4, 3);
    // Mountains
    ctx.fillStyle = '#2b2240';
    ctx.beginPath(); ctx.moveTo(0, 120);
    for (let x = 0; x <= W; x += 20) ctx.lineTo(x, 80 + Math.sin(x * 0.03) * 14 + (x % 40 ? 8 : -6));
    ctx.lineTo(W, 120); ctx.fill();
    // Dungeon gate (mountain face)
    ctx.fillStyle = '#3a3050'; ctx.fillRect(200, 70, 90, 60);
    ctx.fillStyle = PAL.k; ctx.fillRect(226, 88, 38, 42); ctx.beginPath(); ctx.arc(245, 88, 19, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#0a0710'; ctx.fillRect(229, 91, 32, 39); ctx.beginPath(); ctx.arc(245, 91, 16, Math.PI, 0); ctx.fill();
    for (let y = 72; y < 130; y += 8) for (let x = 200 + ((y / 8) % 2 ? 6 : 0); x < 290; x += 12) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, y, 1, 8); ctx.fillRect(x, y, 12, 1); }
    ctx.fillStyle = PAL.R; ctx.fillRect(243, 100, 1, 1); ctx.fillRect(247, 100, 1, 1);
    // Ground
    ctx.fillStyle = '#1e3b2c'; ctx.fillRect(0, 125, W, 55);
    for (let i = 0; i < 160; i++) { ctx.fillStyle = r() < 0.5 ? '#3c8048' : '#2a5236'; ctx.fillRect(Math.floor(r() * W), 125 + Math.floor(r() * 55), 1, 2); }
    // Path to gate
    ctx.fillStyle = '#5a4a3a';
    ctx.beginPath(); ctx.moveTo(150, 180); ctx.lineTo(205, 180); ctx.lineTo(258, 130); ctx.lineTo(232, 130); ctx.fill();
    // Tent
    ctx.fillStyle = PAL.k; ctx.beginPath(); ctx.moveTo(20, 150); ctx.lineTo(60, 100); ctx.lineTo(100, 150); ctx.fill();
    ctx.fillStyle = '#8c2633'; ctx.beginPath(); ctx.moveTo(23, 149); ctx.lineTo(60, 103); ctx.lineTo(97, 149); ctx.fill();
    ctx.fillStyle = '#d64541'; ctx.beginPath(); ctx.moveTo(60, 103); ctx.lineTo(97, 149); ctx.lineTo(74, 149); ctx.fill();
    ctx.fillStyle = PAL.k; ctx.beginPath(); ctx.moveTo(52, 149); ctx.lineTo(60, 128); ctx.lineTo(68, 149); ctx.fill();
    ctx.fillStyle = PAL.y; ctx.fillRect(59, 96, 2, 8); ctx.fillRect(61, 96, 6, 4);
    // Crates and a pack stall
    for (const [x, y] of [[112, 140], [124, 140], [118, 130]]) {
      ctx.fillStyle = PAL.k; ctx.fillRect(x, y, 12, 10); ctx.fillStyle = PAL.B; ctx.fillRect(x + 1, y + 1, 10, 8); ctx.fillStyle = PAL.b; ctx.fillRect(x + 1, y + 4, 10, 1); ctx.fillRect(x + 5, y + 1, 1, 8);
    }
    return c.toDataURL();
  });

  // Room tiles for the dungeon map.
  art.drawRoom = (ctx, x, y, w, h, opts) => {
    opts = opts || {};
    ctx.fillStyle = PAL.k; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = opts.wall || '#3a3050'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = PAL.k; ctx.fillRect(x, y, w, h);
    const tile = opts.floor || ['#2a2236', '#30283d'];
    for (let ty = 0; ty < h; ty += 4) for (let tx = 0; tx < w; tx += 4) {
      ctx.fillStyle = tile[((tx + ty) / 4) % 2];
      ctx.fillRect(x + tx, y + ty, Math.min(3, w - tx), Math.min(3, h - ty));
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x, y, w, 2);
  };

  // ---- Generated pixel-art assets (js/artdata.js) -----------------------------
  // Pixel art made with an image model and forced onto a true pixel grid by tools/pixelize.py.
  // When an asset exists it replaces the hand-coded fallback above; callers do not change.
  const LOADED = {};
  // Character sprites are drawn at 2x the detail of the fallback sprites, so caller scales halve.
  const SPRITE_FILE = { hero: 'spr_hero', rat: 'spr_rat', slime: 'spr_slime', skeleton: 'spr_skeleton', shaman: 'spr_shaman', imp: 'spr_imp', knight: 'spr_knight', king: 'spr_king', spider: 'spr_spider',
    chest: 'prop_chest', chest_open: 'prop_chest_open', fire: 'prop_fire', well: 'prop_well', shrine: 'prop_shrine', mystery: 'prop_mystery', bones: 'prop_bones', satchel: 'prop_satchel', mushrooms: 'prop_mushrooms' };
  const UNIT = 2;
  art.loadAssets = () => Promise.all(Object.entries(BPD.ART_DATA || {}).map(([k, v]) => new Promise((res) => {
    const im = new Image();
    im.onload = () => { LOADED[k] = im; res(); };
    im.onerror = () => res();
    im.src = v.src;
  })));
  art.hasImg = (k) => !!LOADED[k];
  art.img = (k) => LOADED[k] || null;
  // Returns a data URL of a loaded asset scaled with nearest-neighbour (and optionally flipped/greyed/whitened).
  art.assetURL = (key, scale, opts) => {
    opts = opts || {};
    const im = LOADED[key];
    if (!im) return '';
    scale = scale || 1;
    return cached(['asset', key, scale, opts.flip ? 1 : 0, opts.gray ? 1 : 0, opts.white ? 1 : 0].join(':'), () => {
      const w = Math.max(1, Math.round(im.width * scale)), h = Math.max(1, Math.round(im.height * scale));
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      if (opts.flip) { ctx.translate(w, 0); ctx.scale(-1, 1); }
      ctx.drawImage(im, 0, 0, w, h);
      if (opts.gray || opts.white) {
        const d = ctx.getImageData(0, 0, w, h);
        for (let i = 0; i < d.data.length; i += 4) {
          if (opts.white) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; continue; }
          const l = d.data[i] * 0.3 + d.data[i + 1] * 0.59 + d.data[i + 2] * 0.11;
          d.data[i] = d.data[i + 1] = d.data[i + 2] = l * 0.55;
        }
        ctx.putImageData(d, 0, 0);
      }
      return c.toDataURL();
    });
  };
  const baseSpriteURL = art.spriteURL, baseSpriteSize = art.spriteSize, basePackURL = art.packURL;
  art.spriteURL = (name, scale, frame, opts) => {
    const key = SPRITE_FILE[name];
    if (key && LOADED[key]) {
      let s = (scale || 1) / UNIT;
      if (s >= 1) s = Math.round(s);
      return art.assetURL(key, s, opts);
    }
    return baseSpriteURL(SPR[name] ? name : 'chest', scale, frame, opts);
  };
  art.spriteSize = (name) => {
    const key = SPRITE_FILE[name];
    if (key && LOADED[key]) return { w: LOADED[key].width / UNIT, h: LOADED[key].height / UNIT };
    return baseSpriteSize(name);
  };
  art.packURL = (packId, opts) => {
    const key = 'pack_' + packId;
    if (LOADED[key]) return art.assetURL(key, 1, { gray: opts && opts.locked });
    return basePackURL(packId, opts);
  };
  art.cardArtURL0 = art.cardArtURL;
  art.cardArtURL = (id, gray) => (LOADED['card_' + id] ? art.assetURL('card_' + id, 1, { gray }) : art.cardArtURL0(id, gray));
})(typeof window !== 'undefined' ? window : globalThis);
