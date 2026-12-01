const assert = require('node:assert/strict');
for (const file of ['data', 'talents', 'core', 'movement', 'locomotion', 'battle']) require('../js/party-' + file + '.js');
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

test('each pack grants exactly one Rare+ reward and awards it once', () => {
  for (const [id,pack] of Object.entries(A.PACKS)) for (let seed=0;seed<70;seed++) {
    const p=A.newProfile();
    p.packs[id]=2;
    const owned=pack.kind==='hero'?p.heroes:p.gear;
    const count=Object.keys(owned).length;
    const found=A.open(p,id,A.rng(seed));
    assert.equal(p.packs[id],1);
    assert.equal(p.packed,1);
    assert.equal(found.pulls.length,1);
    const reward=found.pulls[0];
    assert(reward.rarity>=1 && pack.pool.includes(reward.id));
    assert.equal(Object.keys(owned).length,count+Number(reward.newItem));
    assert.equal(p.shards,reward.shards);
    assert.equal(A.open(p,id,A.rng(seed)),null);
  }
});

test('each eighth unlucky pack guarantees Epic+ and duplicates award shards once', () => {
  const p=A.newProfile();
  p.packs.vanguard=8;
  p.pity.gear=6;
  for (let count=1;count<=7;count++) {
    const found=A.open(p,'vanguard',()=>0);
    assert.equal(found.pulls[0].rarity,1);
    assert.equal(found.pity,false);
    assert.equal(p.pity.hero,count);
    p.reveal=null;
  }
  const high=A.open(p,'vanguard',()=>.999999);
  assert.equal(high.pity,true);
  assert.equal(high.pulls[0].rarity,3);
  assert.equal(p.pity.hero,0);
  assert.equal(p.pity.gear,6);
  p.reveal=null;
  for (const id of Object.keys(A.GEAR)) p.gear[id]=true;
  const before=p.shards;
  const {pulls:[duplicate]}=A.open(p,'armory',A.rng(1));
  assert.equal(duplicate.newItem,false);
  assert.equal(p.shards-before,A.RARITIES[duplicate.rarity].shards);
});

test('new recruits, forged gear and bought packs stay marked until the encounter resolves', () => {
  const p=A.newProfile();
  assert.deepEqual(p.acquired,{hero:{},gear:{},pack:{}});
  p.gold=300;p.shards=800;
  assert(A.buy(p,'vanguard'));
  assert(A.buy(p,'vanguard'));
  assert(!A.buy(p,'missing'));
  assert.equal(p.acquired.pack.vanguard,2);
  const [recruit]=A.open(p,'vanguard',()=>0).pulls;
  assert.equal(p.acquired.hero[recruit.id],true);
  assert.equal(p.acquired.pack.vanguard,1);
  p.reveal=null;
  assert(A.craft(p,'g0_1','gear'));
  assert.equal(p.acquired.gear.g0_1,true);
  for(const id of Object.keys(A.GEAR)) p.gear[id]=true;
  const [duplicate]=A.open(p,'armory',()=>0).pulls;
  assert.equal(duplicate.newItem,false);
  assert(!p.acquired.gear[duplicate.id]);
  p.reveal=null;
  assert(A.assignParty(p,1,recruit.id));
  assert(A.start(p,0,1));
  assert(A.enter(p,A.available(p.run)[0].id));
  assert(A.begin(p));
  const db=new Map(),driver={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  A.save(p,driver);
  const loaded=A.load(driver);
  assert.deepEqual(loaded.acquired,p.acquired);
  assert(!A.finish(loaded,'wrong',{won:false}));
  assert.equal(loaded.acquired.hero[recruit.id],true);
  for(const won of [true,false]) {
    const current=A.load(driver);
    const hp=Object.fromEntries(current.run.party.map(member=>[member.id,member.hp]));
    assert(A.finish(current,current.run.selected.id,{won,hp}));
    assert.deepEqual(current.acquired,{hero:{},gear:{},pack:{}});
    assert(current.heroes[recruit.id] && current.gear.g0_1);
  }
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

test('save round-trip preserves a reveal, old five-reward reveals, and the original game save', () => {
  const old='booster-pack-dungeon-save-v1';
  const db=new Map([[old,JSON.stringify({gold:300,settings:{music:false,muted:true}})]]);
  const driver={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  const p=A.load(driver);
  assert.equal(p.settings.music,false);
  assert.equal(p.settings.muted,true);
  const v=A.open(p,'arcana',A.rng(8));
  v.returnTo='talents';
  assert(A.save(p,driver));
  const q=A.load(driver);
  assert.deepEqual(q.reveal,v);
  assert.equal(q.gold,p.gold);
  q.reveal.pulls=A.PACKS.arcana.pool.slice(0,5).map(id=>({id,newItem:true,rarity:A.HEROES[id].rarity,shards:0}));
  q.reveal.revealed=[0,2];
  assert(A.save(q,driver));
  const preserved=A.load(driver);
  assert.deepEqual(preserved.reveal,q.reveal);
  assert.equal(preserved.packed,1);
  assert.equal(JSON.parse(db.get(old)).gold,300);
});

function startBattle(seed,difficulty=0,p=A.newProfile()) {
  if(difficulty) p.xp=A.xpAt(A.DIFFICULTY[difficulty].level);
  assert(A.start(p,difficulty,seed));
  assert(A.enter(p,A.available(p.run)[0].id));
  assert(A.begin(p));
  return p;
}
test('navigation travels off-axis, avoids obstacles and remains deterministic', () => {
  const M=A.movement, board=M.makeBoard(A.W,A.H,[[8,5]],[[5,7]]);
  const at=(x,y)=>({x,y});
  const archer={...at(2,2),range:3}, far={...at(11.2,4.7),uid:'target'};
  const free=M.approach(archer,far,.3,board,[far]);
  assert(free && free.x>archer.x && free.y>archer.y);
  assert(Math.abs((free.y-archer.y)/(free.x-archer.x)-2.7/9.2)<1e-5);
  const swordsman={...at(5,5),range:1}, foe={...at(11,5),uid:'foe'};
  assert(!M.sight(swordsman,foe,board));
  assert(M.sight(at(5,4.4),at(11,4.4),board));
  assert(!M.clear(at(5,4.4),at(11,4.4),board,[]));
  const end=M.displace(swordsman,foe,5,true,board,[foe]);
  assert(end.x>7 && end.x<7.22);
  const blocker=at(6,5);
  const stopped=M.displace(swordsman,foe,5,true,board,[blocker,foe]);
  assert(stopped.x<5.35);
  for(let i=0;i<34 && M.distance(swordsman,foe)>1;i++) {
    const next=M.approach(swordsman,foe,.32,board,[foe]);
    assert(next && M.clear(swordsman,next,board,[foe]));
    Object.assign(swordsman,next);
  }
  assert(M.distance(swordsman,foe)<=1);
  const p=startBattle(1),record=A.simulate(p.run);
  assert.deepEqual(record,A.simulate(p.run));
  const layouts=new Set();
  let diagonals=0;
  for(let seed=1;seed<=30 && layouts.size<6;seed++) {
    const run=startBattle(seed).run;
    if(layouts.has(run.selected.layout)) continue;
    layouts.add(run.selected.layout);
    const terrain=A.board(run.selected.layout), replay=A.simulate(run);
    assert(replay.frames.some(f=>f.events.some(e=>e.type==='attack')));
    for(const [i,{units}] of replay.frames.entries()) {
      const living=units.filter(u=>u.hp>0);
      for(const u of living) {
        assert(M.spotFree(u,terrain,living.filter(v=>v!==u)));
        const last=replay.frames[i-1]?.units.find(v=>v.uid===u.uid);
        if(last && Math.abs(last.x-u.x)>.01 && Math.abs(last.y-u.y)>.01) diagonals++;
      }
    }
  }
  assert.equal(layouts.size,6);
  assert(diagonals>100);
});

test('walking and running use separate distance-driven poses and eight headings', () => {
  const L=A.locomotion;
  const directions=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
  const results=new Set();
  for(const [i,[dx,dy]] of directions.entries()) {
    assert.equal(L.heading(dx,dy,0),i);
    const now={heading:0,stride:0,gait:'idle'};
    const next={heading:i,stride:1,gait:'walk'};
    const walk=L.sample(now,next,.2), run=L.sample(now,{...next,gait:'run'},.2);
    results.add(walk.view+':'+walk.mirror);
    assert(walk.column>=1 && walk.column<=8);
    assert.equal(run.column,walk.column+8);
    assert.equal(L.sample(now,now,0).column,0);
  }
  assert.equal(results.size,8);
  const {frames}=A.simulate(startBattle(1).run);
  const found=new Set();
  for(const [i,frame] of frames.entries()) for(const u of frame.units) {
    if(!['walk','run'].includes(u.gait)) continue;
    const previous=frames[i-1].units.find(v=>v.uid===u.uid);
    assert(u.stride>previous.stride);
    assert.equal(u.travelHeading,L.heading(u.x-previous.x,u.y-previous.y,previous.heading));
    found.add(u.gait);
  }
  assert.deepEqual([...found].sort(),['run','walk']);
});

test('ranged units shoot at the resolved target while backing away', () => {
  const L=A.locomotion;
  const profile=A.newProfile();
  profile.party=['reed','glass','mink','moss'];
  const {frames}=A.simulate(startBattle(1,0,profile).run);
  let backingShots=0, directedSkills=0;
  for(const [i,frame] of frames.entries()) for(const event of frame.events) {
    if(!['attack','skill'].includes(event.type) || event.facing==null) continue;
    const [x,y]=event.origin,[tx,ty]=event.aim;
    assert.equal(event.facing,L.heading(tx-x,ty-y,event.facing));
    const shooter=frame.units.find(u=>u.uid===event.from);
    const gap=shooter.travelHeading==null?0:Math.abs(event.facing-shooter.travelHeading);
    if(event.type==='attack' && shooter.side==='party' && shooter.role==='Ranger' &&
        shooter.gait==='walk' && Math.min(gap,8-gap)>=3) {
      const before=frames[i-1].units.find(u=>u.uid===shooter.uid);
      const retreatDistance=Math.hypot(shooter.x-tx,shooter.y-ty);
      assert(retreatDistance>Math.hypot(before.x-tx,before.y-ty));
      const pose=L.sample(before,shooter,.6,event.facing);
      const front=L.sample(before,before,.6,event.facing);
      assert.equal(pose.view,front.view);
      assert.equal(pose.mirror,front.mirror);
      assert(pose.column>=1 && pose.column<=8);
      backingShots++;
    }
    if(event.type==='skill' && shooter.id==='mink') {
      assert(frame.events.some(e=>e.type==='hit' && e.kind==='skill' && e.from===event.from && e.to===event.to));
      directedSkills++;
    }
  }
  assert(backingShots>0);
  assert(directedSkills>0);
  assert.equal(A.board(0).walls.size,0);
  assert(Array.from({length:6},(_,i)=>A.board(i)).every(board=>board.walls.size<=2 && board.hazards.size<=1));
});

test('default deployment is centered and legacy saves preserve manual and live positions', () => {
  const p=A.newProfile();
  assert(A.start(p,0,4));
  const points=p.run.party.map(u=>u.spot),zone=A.DEPLOY_ZONE;
  const average=axis=>points.reduce((sum,point)=>sum+point[axis],0)/points.length;
  assert.equal(average(0),(zone.left+zone.right)/2);
  assert.equal(average(1),(zone.top+zone.bottom)/2);
  assert(points.every(A.deployPoint));
  assert(Math.max(...points.map(point=>point[0]))<zone.right-.75);
  const old=[[2,3],[3,5],[1,7],[1,3]];
  p.run.party.forEach((u,i)=>u.spot=old[i]);
  const db=new Map(),driver={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  A.save(p,driver);
  assert.deepEqual(A.load(driver).run.party.map(u=>u.spot),points);
  assert(A.enter(p,A.available(p.run)[0].id));
  p.formation.flint=old[0];
  A.save(p,driver);
  assert.deepEqual(A.load(driver).run.party.map(u=>u.spot),old);
  delete p.formation.flint;
  assert(A.begin(p));
  A.save(p,driver);
  assert.deepEqual(A.load(driver).run.party.map(u=>u.spot),old);
});

test('free deployment is saved and existing integer positions stay valid', () => {
  const p=A.newProfile();
  p.formation.flint=[4,3];
  A.start(p,0,4);
  A.enter(p,A.available(p.run)[0].id);
  const tank=p.run.party[0], fighter=p.run.party[1];
  assert.deepEqual(tank.spot,[4,3]);
  assert(!A.runDeploy(p.run,tank.id,4.21,3));
  assert(A.runDeploy(p.run,tank.id,3.28,4.2));
  assert(!A.runDeploy(p.run,tank.id,3.2,5.5));
  const prior=tank.spot, other=fighter.spot;
  assert(A.runDeploy(p.run,tank.id,...other));
  assert.deepEqual(tank.spot,other);
  assert.deepEqual(fighter.spot,prior);
  p.formation[fighter.id]=fighter.spot;
  const db=new Map(),driver={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  A.save(p,driver);
  const reloaded=A.load(driver);
  assert.deepEqual(reloaded.run.party.map(u=>u.spot),p.run.party.map(u=>u.spot));
  assert.deepEqual(reloaded.formation[fighter.id],prior);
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

test('every hero tree gives its own technique and passive, with level and branch prerequisites', () => {
  const techniques=new Set(),passives=new Set();
  for(const hero of Object.values(A.HEROES)) {
    const tree=A.TREES[hero.id],p=A.newProfile();
    p.heroes[hero.id]=true;
    assert.equal(tree.length,7);
    assert(tree.every(perk=>perk.text && !perk.text.includes('undefined')));
    const technique=tree.find(perk=>perk.id==='technique');
    techniques.add(technique.name);
    passives.add(tree.find(perk=>perk.id==='personal').name);
    const [op,field,increment]=technique.edit;
    const changed=A.skillBuild(hero,['technique']).steps.find(step=>step[0]===op);
    const before=hero.steps.find(step=>step[0]===op),column=field==='power'?1:2;
    assert.equal(changed[column],before[column]+increment);
    assert(!A.learn(p,hero.id,'training'));
    p.heroGrowth[hero.id]={xp:25,talents:[]};
    assert(A.learn(p,hero.id,'focus'));
    assert(!A.learn(p,hero.id,'training'));
    assert(!A.learn(p,hero.id,'focus'));
    assert.equal(A.heroProgress(p,hero.id).points,0);
    p.heroGrowth[hero.id].xp=490;
    assert(!A.learn(p,hero.id,'capstone'));
    for(const id of ['technique','tempo','training','personal','mastery','capstone']) assert(A.learn(p,hero.id,id));
    assert.equal(A.heroProgress(p,hero.id).points,0);
    assert.equal(A.skillBuild(hero,A.heroProgress(p,hero.id).talents).charge,hero.charge-12);
  }
  assert.equal(techniques.size,50);
  assert.equal(passives.size,50);
});

test('floor management carries gear and talents into combat without healing or resetting the run', () => {
  const p=startBattle(1),r=p.run;
  const flint=r.party[0], gear=A.GEAR.g0_0;
  assert(!A.equip(p,'flint',gear.id));
  assert(!A.buy(p,'armory'));
  assert(!A.open(p,'armory'));
  assert(!A.assignParty(p,0,'cinder'));
  const result=A.simulate(r);
  assert(A.finish(p,r.selected.id,result));
  assert.equal(r.mode,'reward');
  assert.equal(r.recent.heroLevels.length,4);
  assert.equal(A.heroProgress(p,'flint').level,2);
  assert.equal(A.heroProgress(p,'moss').xp,30);
  assert.equal(A.heroProgress(p,'cinder').xp,0);
  const hp=flint.hp;
  const gearOwner=A.equipOwner(p,gear.id);
  assert(A.equip(p,'flint',gear.id));
  assert(flint.gear.includes(gear.id));
  assert(!r.party.find(h=>h.id===gearOwner).gear.includes(gear.id));
  const afterSwap=Math.min(hp,A.stats(A.HEROES.flint,flint.gear).hp);
  assert.equal(flint.hp,afterSwap);
  assert(A.learn(p,'flint','training'));
  assert(flint.talents.includes('training'));
  assert.equal(flint.hp,afterSwap);
  const cap=A.stats(A.HEROES.flint,flint.gear,flint.talents).hp;
  flint.hp=Math.floor(cap/2);
  const hurt=flint.hp;
  assert(A.assignParty(p,0,'cinder'));
  assert.deepEqual(r.party[0].spot,flint.spot);
  assert(r.party[0].hp<=A.stats(A.HEROES.cinder,r.party[0].gear).hp/2);
  assert.equal(r.reserve.flint,hurt);
  assert(A.assignParty(p,0,'flint'));
  assert.equal(r.party[0].hp,hurt);
  assert(A.setPlan(p,'flint','break'));
  assert.equal(r.party[0].plan,'break');
  assert(A.open(p,'armory',A.rng(77)));
  const db=new Map(),driver={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  A.save(p,driver);
  const loaded=A.load(driver);
  assert.deepEqual(loaded.heroGrowth,p.heroGrowth);
  assert.deepEqual(loaded.reveal,p.reveal);
  assert.deepEqual(loaded.run.party,r.party);
  assert.deepEqual(loaded.run.reserve,r.reserve);
  loaded.run.mode='map';
  const next=A.available(loaded.run).find(room=>room.type==='battle');
  assert(A.enter(loaded,next.id));
  assert(A.begin(loaded));
  const queued=A.simulate(loaded.run).frames[0].units.find(u=>u.id==='flint');
  assert.equal(queued.max,cap);
  assert.equal(queued.hp,hurt);
  assert.equal(loaded.run.floor,1);
});

test('legacy loadouts keep one equipped item and retain replaced gear in inventory', () => {
  const p=A.newProfile();
  p.equips.flint={Charm:'g9_0',Armor:'g5_0',Weapon:'g0_0'};
  p.equips.wren={};
  p.equips.moss={};
  const db=new Map(),driver={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  A.save(p,driver);
  const migrated=A.load(driver);
  assert.deepEqual(migrated.equips.flint,{Weapon:'g0_0'});
  assert(migrated.gear.g5_0 && migrated.gear.g9_0);
  assert(A.equip(migrated,'flint','g5_0'));
  assert.deepEqual(migrated.equips.flint,{Armor:'g5_0'});
  assert(migrated.gear.g0_0);
  assert(A.unequip(migrated,'flint','g5_0'));
  assert.equal(A.equipped(migrated,'flint'),undefined);
});

test('one relic affects every hero, survives a reload, and new ones drop after elites', () => {
  const p=A.newProfile();
  assert(p.relics.wayfarer);
  assert(!A.equipRelic(p,'hearth'));
  assert(!A.equipRelic(p,'constructor'));
  assert(A.equipRelic(p,'wayfarer'));
  assert(A.start(p,0,7));
  assert.equal(p.run.relic,'wayfarer');
  for(const h of p.run.party) assert.equal(h.hp,A.stats(A.HEROES[h.id],h.gear,h.talents).hp+16);
  p.relics.hearth=true;
  assert(A.equipRelic(p,'hearth'));
  assert.equal(p.run.relic,'hearth');
  for(const h of p.run.party) assert.equal(h.hp,A.stats(A.HEROES[h.id],h.gear,h.talents).hp);
  p.run.floor=3;
  const room=A.available(p.run)[0];
  assert.equal(room.type,'elite');
  assert(A.enter(p,room.id));
  assert(A.begin(p));
  assert(!A.equipRelic(p,null));
  const simulation=A.simulate(p.run),units=simulation.frames[0].units;
  assert(units.filter(u=>u.side==='party').every(u=>u.shield===22));
  assert(units.filter(u=>u.side==='enemy').every(u=>u.shield===0));
  const won={won:true,hp:Object.fromEntries(p.run.party.map(h=>[h.id,h.hp]))};
  assert(A.finish(p,room.id,won));
  assert(!A.finish(p,room.id,won));
  const drop=p.run.recent.relic;
  assert(drop && drop!=='wayfarer' && drop!=='hearth' && p.relics[drop]);
  assert.deepEqual(p.run.relicDrops,[drop]);
  const loaded=A.load({getItem:()=>JSON.stringify(p)});
  assert.equal(loaded.relic,'hearth');
  assert.equal(loaded.run.relic,'hearth');
  assert.deepEqual(loaded.relics,p.relics);
  assert.deepEqual(loaded.run.relicDrops,[drop]);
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
