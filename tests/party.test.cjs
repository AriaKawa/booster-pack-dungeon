const assert = require('node:assert/strict');
for (const file of ['data', 'core', 'battle']) require('../js/party-' + file + '.js');
const A = globalThis.ArenaParty;

function test(label, fn) {
  fn();
  console.log('ok - ' + label);
}

test('50 individual kits across five roles and 120 distinct items', () => {
  const heroes=Object.values(A.HEROES), gear=Object.values(A.GEAR);
  assert.equal(heroes.length,50);
  assert.equal(gear.length,120);
  assert.equal(new Set(heroes.map(h=>h.skill)).size,50);
  assert.equal(new Set(gear.map(g=>g.name)).size,120);
  for (const h of heroes) {
    assert(h.steps.length && A.skillText(h.steps).length>15);
    assert(A.xpAt(1)===0 && A.stats(h).period>0);
  }
});

test('pack pulls are distinct, guaranteed Rare+, and awarded once', () => {
  for (const id of Object.keys(A.PACKS)) for (let seed=0;seed<70;seed++) {
    const p=A.newProfile();
    const found=A.open(p,id,A.rng(seed));
    assert.equal(p.packs[id],0);
    assert.equal(found.pulls.length,5);
    assert.equal(new Set(found.pulls.map(c=>c.id)).size,5);
    assert(found.pulls.some(c=>c.rarity>=1));
    assert(A.open(p,id,A.rng(seed))===null);
  }
});

test('hero and equipment pity are independent even when a rarity runs out', () => {
  const p=A.newProfile();
  p.pity={hero:7,gear:6};
  const high=A.open(p,'vanguard',()=>.999999);
  assert.equal(high.pity,true);
  assert(high.pulls.some(c=>c.rarity>=2));
  assert.equal(p.pity.hero,0);
  assert.equal(p.pity.gear,6);
  p.reveal=null;
  for (const id of Object.keys(A.GEAR)) p.gear[id]=true;
  const dupes=A.open(p,'armory',A.rng(1));
  assert(dupes.pulls.every(c=>!c.newItem && c.shards>0));
  assert(p.shards>=dupes.pulls.reduce((a,b)=>a+b.shards,0));
});

test('equipment can move between heroes and cannot be duplicated', () => {
  const p=A.newProfile();
  assert.equal(A.equipOwner(p,'g0_0'),'wren');
  assert.equal(A.equip(p,'reed','g0_0'),true);
  assert.equal(p.equips.wren.Weapon,undefined);
  assert.equal(p.equips.reed.Weapon,'g0_0');
  assert.equal(A.equip(p,'moss','g0_1'),false);
  p.shards=800;
  assert(A.craft(p,'g0_1','gear'));
  assert(A.equip(p,'moss','g0_1'));
  assert(!A.craft(p,'g0_1','gear'));
  assert(A.stats(A.HEROES.moss,['g0_1']).triggers.includes('burn'));
});

test('save round-trip preserves an unopened reveal and the original game save', () => {
  const old='booster-pack-dungeon-save-v1';
  const db=new Map([[old,JSON.stringify({gold:300,settings:{music:false,muted:true}})]]);
  const driver={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  const p=A.load(driver);
  assert.equal(p.settings.music,false);
  assert.equal(p.settings.muted,true);
  const v=A.open(p,'arcana',A.rng(8));
  v.revealed=[0,2];
  assert(A.save(p,driver));
  const q=A.load(driver);
  assert.deepEqual(q.reveal,v);
  assert.equal(q.gold,p.gold);
  assert.equal(JSON.parse(db.get(old)).gold,300);
});

function startBattle(seed,difficulty=0,p=A.newProfile()) {
  if(difficulty) p.xp=A.xpAt(A.DIFFICULTY[difficulty].level);
  assert(A.start(p,difficulty,seed));
  assert(A.enter(p,A.available(p.run)[0].id));
  assert(A.begin(p));
  return p;
}
test('arena moves on both axes, keeps actors out of walls, and replays deterministically', () => {
  const p=startBattle(1),r=p.run,record=A.simulate(r),board=A.board(r.selected.layout);
  assert.deepEqual(record,A.simulate(r));
  assert(record.frames.some(f=>f.events.some(e=>e.type==='attack')));
  assert(record.frames.some(f=>f.units.some(u=>u.side==='party' && u.y!==record.frames[0].units.find(b=>b.uid===u.uid)?.y)));
  for(const {units} of record.frames) {
    const occupied=units.filter(u=>u.hp>0).map(u=>A.tileKey(u.x,u.y));
    assert.equal(occupied.length,new Set(occupied).size);
    assert(occupied.every(key=>!board.walls.has(key)));
  }
});

test('all 50 hero kits execute in the sim', () => {
  const ids=Object.keys(A.HEROES);
  for(let i=0;i<ids.length;i+=4) {
    const party=ids.slice(i,i+4);
    while(party.length<4) party.push(A.STARTERS[party.length]);
    const p=A.newProfile();
    p.party=party;
    for(const id of party) p.heroes[id]=true;
    const r=startBattle(i+10,0,p).run;
    const result=A.simulate(r);
    assert(result.frames.length>5);
    assert(result.frames.flatMap(f=>f.events).some(e=>e.type==='hit'));
  }
});

test('battle and route progress reload and bank each reward exactly once', () => {
  const p=startBattle(1), r=p.run, result=A.simulate(r);
  const db=new Map(),driver={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  assert(A.save(p,driver));
  const q=A.load(driver);
  assert.deepEqual(A.simulate(q.run),result);
  assert(A.finish(p,r.selected.id,result));
  const gold=p.gold;
  assert(!A.finish(p,r.selected.id,result));
  assert.equal(p.gold,gold);
});

function expedition(seed,difficulty) {
  const p=A.newProfile();
  if(difficulty) p.xp=A.xpAt(A.DIFFICULTY[difficulty].level);
  A.start(p,difficulty,seed);
  const r=p.run;
  while(r.mode==='map') {
    const available=A.available(r);
    const chosen=['camp','treasure','event','battle'].map(type=>available.find(node=>node.type===type)).find(Boolean)||available[0];
    assert(A.enter(p,chosen.id));
    if(r.mode==='event') {
      assert(A.utility(p,{camp:'heal',treasure:'open',event:'offer'}[chosen.type]));
    } else {
      assert(A.begin(p));
      assert(A.finish(p,chosen.id,A.simulate(r)));
    }
    if(r.mode==='reward') r.mode='map';
  }
  return p;
}

test('eight-room campaign can end in victory or defeat, and harder runs pay more', () => {
  const wins0=Array.from({length:30},(_,i)=>expedition(i+1,0)).filter(p=>p.run.won);
  const wins2=Array.from({length:30},(_,i)=>expedition(i+1,2)).filter(p=>p.run.won);
  assert(wins0.length>15);
  assert(wins0.length>wins2.length);
  assert(wins0.every(p=>p.wins===1 && p.run.floor===8 && p.run.packs>=2));
  const losing=startBattle(2);
  losing.run.party.forEach((h,i)=>{h.hp=i===0?1:0;});
  const d=A.simulate(losing.run);
  assert.equal(d.won,false);
  assert(A.finish(losing,losing.run.selected.id,d));
  assert.equal(losing.gold,100);
  console.log('starter party wins out of 30 · Delver '+wins0.length+' · Nightmare '+wins2.length);
});
