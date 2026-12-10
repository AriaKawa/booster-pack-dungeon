const assert = require('node:assert/strict');
for (const file of ['data', 'camp', 'draft', 'monsters', 'bosses', 'arenas', 'talents', 'combat-rewards', 'relics', 'core', 'movement', 'locomotion', 'battle', 'choreo', 'enemy-motion', 'vfx', 'combat-audio']) require('../js/party-' + file + '.js');
const A = globalThis.ArenaParty;

function test(label, fn) {
  fn();
  console.log('ok - ' + label);
}

function openAndPickFirst(profile,id,random) {
  assert(A.open(profile,id,random));
  return A.pickPackReward(profile,0);
}

function enterShop(profile,seed=1) {
  if(!profile.run) assert(A.start(profile,0,seed));
  const run=profile.run;
  run.floor=run.rooms.flat().find(room=>room.type==='shop').floor;
  const room=A.available(run).find(node=>node.type==='shop');
  assert(room&&A.enter(profile,room.id));
  return room;
}

const finalBosses=Object.keys(A.bosses.catalog).filter(id=>!A.bosses.gatekeepers.includes(id));

function giveLegacyRoutes(run) {
  run.routeVersion=2;
  run.rooms=run.rooms.map((row,floor)=>[0,1,2].map(lane=>{
    const {next,...room}=row[lane]||row[0];
    return {...room,lane,id:floor+'-'+lane,...(floor===7?{bossId:finalBosses[lane]}:{})};
  }));
  run.lane=-1;
}

test('twenty hero abilities charge Mana or Energy from damage and spend it on cast', () => {
  const charged=Object.values(A.HEROES).filter(hero=>hero.resource);
  assert.equal(charged.length,20);
  for(const hero of charged) {
    const definition=A.kitText(hero).ability;
    assert.deepEqual(definition.resource,hero.resource);
    if(hero.role==='Mage') assert.equal(hero.resource.type,'Mana');
  }
  assert.equal(charged.filter(hero=>hero.resource.type==='Energy').length,10);
  const p=A.newProfile();
  assert(A.assignParty(p,3,'cinder'));
  const r=startBattle(2,0,p).run;
  const replay=A.simulate(r);
  assert.equal(replay.frames[0].units[0].resource,undefined);
  assert.equal(replay.frames[0].units[2].resource.type,'Energy');
  assert.equal(replay.frames[0].units[3].resource.type,'Mana');
  for(const uid of ['p2','p3']) {
    let gainsFromDealing=false,casts=false;
    for(let i=1;i<replay.frames.length;i++) {
      const before=replay.frames[i-1].units.find(unit=>unit.uid===uid).resource;
      const {units,events}=replay.frames[i];
      const after=units.find(unit=>unit.uid===uid).resource;
      const castsThisTick=events.some(event=>event.type==='skill'&&event.from===uid);
      if(castsThisTick) {
        casts=true;
        assert.equal(before.value,before.cost,uid);
        assert(after.value<after.cost,uid);
      } else if(events.some(event=>event.type==='hit'&&event.n>0&&event.from===uid)&&before.value<before.cost) {
        assert(after.value>before.value,uid);
        gainsFromDealing=true;
      }
      assert(after.value>=0&&after.value<=after.cost,uid);
    }
    assert(gainsFromDealing&&casts,uid);
  }
  const wounded=replay.frames.some((frame,i)=>i>0&&frame.events.some(e=>e.type==='hit'&&e.to==='p1'&&e.n>0)&&
    !frame.events.some(e=>e.type==='attack'&&e.from==='p1'||e.type==='skill'&&e.from==='p1')&&
    frame.units[1].resource.value>replay.frames[i-1].units[1].resource.value);
  assert(wounded,'taking damage without attacking also charges Energy');
  const legacy={...r};
  delete legacy.resourceCasting;
  assert(A.simulate(legacy).frames[0].units.every(unit=>!unit.resource));
});

test('arena art preserves the six saved routes, covers, and hazard cells', () => {
  const expected = [
    ['lantern-gate', [], []],
    ['cistern-walk', [[8,4]], [[8,7]]],
    ['ossuary-vault', [[10,3],[7,6]], []],
    ['ember-foundry', [[9,5]], [[7,4]]],
    ['rootbound-crypt', [[6,3],[10,7]], [[8,5]]],
    ['moon-reliquary', [[8,7]], []],
  ];
  assert.equal(A.ARENAS.length, expected.length);
  for (const [layout, [id, cover, hazards]] of expected.entries()) {
    const board=A.board(layout);
    assert.equal(board.id,id);
    assert.deepEqual(board.cover.map(([x,y])=>[x,y]),cover);
    assert.deepEqual([...board.walls].sort(),cover.map(([x,y])=>y*A.W+x).sort());
    assert.deepEqual([...board.hazards],hazards.map(([x,y])=>y*A.W+x));
  }
});

test('100 monster types appear in expeditions, with ten elites and ten phase-changing bosses', () => {
  const all=A.MONSTER_FAMILIES.flatMap(family=>family.members);
  assert.equal(all.length,100);
  assert.equal(A.MONSTER_FAMILIES.length,10);
  assert.equal(new Set(all.map(enemy=>enemy.name)).size,100);
  assert.equal(new Set(all.map(enemy=>enemy.skill)).size,100);
  for (const family of A.MONSTER_FAMILIES) {
    assert.equal(family.members.filter(enemy=>enemy.rank==='elite').length,1);
    assert.equal(family.members.filter(enemy=>enemy.boss).length,1);
  }
  const encounters=new Map();
  for(let seed=1;seed<=600&&encounters.size<all.length;seed++) {
    for(const room of A.route(seed).flat()) {
      if(!['battle','elite','boss'].includes(room.type)) continue;
      const run={selected:room,difficulty:0,mode:'prepare',bestiary:1,bossRevision:room.bossId?2:0};
      const units=A.encounter(run);
      if(!room.bossId) assert.equal(new Set(units.map(unit=>unit.id)).size,units.length);
      assert(units.every(unit=>A.deployPoint(unit.spot,'enemy')));
      assert(units.filter(unit=>A.ENEMIES[unit.id].role==='Support').length<=1);
      for(const unit of units) if(A.ENEMIES[unit.id].family&&!encounters.has(unit.id))
        encounters.set(unit.id,{seed,room});
    }
  }
  assert.equal(encounters.size,all.length);
  for(const enemy of all) {
    assert(A.skillText(enemy.steps).length>12);
    if(enemy.boss) assert(A.skillText(enemy.boss).length>12);
    const {seed,room}=encounters.get(enemy.id);
    const p=A.newProfile();
    assert(A.start(p,0,seed));
    p.run.floor=room.floor;
    assert(A.enter(p,room.id)&&A.begin(p));
    const result=A.simulate(p.run);
    assert(result.frames[0].units.some(unit=>unit.id===enemy.id),enemy.id);
    assert(result.frames.every(frame=>frame.units.every(unit=>Number.isFinite(unit.hp))),enemy.id);
    if(enemy.boss) assert(result.frames.some(frame=>frame.events.some(event=>event.type==='phase')),enemy.id);
  }
});

test('all authored boss fights have a timed signature, second phase and specified formation', () => {
  const seeds=new Map();
  for(let seed=1;seed<=200&&seeds.size<Object.keys(A.bosses.catalog).length;seed++) {
    for(const room of A.route(seed).flat()) if(room.bossId&&!seeds.has(room.bossId)) seeds.set(room.bossId,{seed,room});
  }
  const found=new Set();
  for(const {seed,room} of seeds.values()) {
    const p=A.newProfile();
    assert(A.start(p,0,seed));
    const run=p.run;
    run.floor=room.floor;
    assert(A.enter(p,room.id));
    const [leader,...adds]=A.encounter(run);
    const boss=A.bosses.catalog[leader.id];
    found.add(leader.id);
    assert.deepEqual(adds.map(unit=>unit.id),boss.start||[],leader.id);
    assert(adds.every(unit=>unit.minion&&unit.size<leader.size),leader.id);
    assert(A.begin(p));
    const record=A.simulate(run);
    let warning=null,phase=false,second=false;
    for(const frame of record.frames) {
      assert(frame.units.filter(unit=>unit.minion&&unit.hp>0).length<=(boss.split?4:2),leader.id);
      for(const event of frame.events) {
        if(event.type==='phase'&&event.from===leader.uid) {
          assert.equal(event.title,boss.phase);
          phase=true;
        }
        if(event.type==='summon') {
          const minion=frame.units.find(u=>u.uid===event.to);
          assert(minion.minion&&(minion.splitStage ? boss.split.some(s=>s.id===minion.id) :
            phase&&boss.adds.includes(minion.id)),leader.id);
        }
        if(event.type==='bossTell') {
          assert(event.areas.length>0&&event.ticks>=14,leader.id);
          assert.equal(event.name,boss.moves[phase?1:0].name);
          warning={event,tick:frame.tick};
        }
        if(event.type==='bossStrike') {
          assert(warning,leader.id);
          assert.equal(frame.tick,warning.tick+warning.event.ticks,leader.id);
          assert.deepEqual(event.areas,warning.event.areas,leader.id);
          second ||= phase;
        }
      }
    }
    assert(phase&&(second||record.won),leader.id+' did not enter its second phase');
    if(record.won) assert(record.frames.at(-1).units.every(u=>!u.minion||u.hp===0),leader.id);
  }
  assert.deepEqual([...found].sort(),Object.keys(A.bosses.catalog).sort());
});

test('boss attack areas preserve their safe gaps and original aim', () => {
  const host={x:4,y:4},target={x:10,y:4};
  const [cone]=A.bosses.areas(A.bosses.catalog['cinder-wyrm'].moves[0],host,target,[target]);
  assert(A.bosses.depth(cone,target)>0);
  assert(A.bosses.depth(cone,{x:3,y:4})<0);
  const [ring]=A.bosses.areas(A.bosses.catalog['winter-lich'].moves[0],host,target,[target]);
  assert(A.bosses.depth(ring,host)<0);
  assert(A.bosses.depth(ring,{x:7,y:4})>0);
  assert(A.bosses.depth(ring,{x:14,y:4})<0);
  const points=[{x:10,y:4},{x:9,y:5},{x:13,y:9}];
  const marks=A.bosses.areas(A.bosses.catalog.queen.moves[1],host,points[0],points);
  points[0].x=11;
  assert.equal(marks[0].x,10);
  assert.equal(marks.length,3);
});

test('every boss has an audible event route and reinforcements keep their cue during a phase change', () => {
  const {bossVoice,cues,due}=A.combatAudio;
  const cueFor=(event,from,to)=>cues({event,start:12,impact:0},from,to);
  const pitches=new Set();
  for(const [id,kit] of Object.entries(A.bosses.catalog)) {
    const boss={id,side:'enemy',role:A.ENEMIES[id].role,boss:true,bossPhase:1};
    pitches.add(bossVoice(boss).pitch);
    for(const [index,move] of kit.moves.entries()) {
      boss.bossPhase=index+1;
      const [windup]=cueFor({type:'bossTell',name:move.name,element:move.element},boss);
      const [impact]=cueFor({type:'bossStrike',name:move.name,element:move.element},boss);
      assert.deepEqual([windup.name,impact.name],['bossWindup','bossImpact'],id);
      assert.equal(windup.variant.pattern,move.pattern,id);
      assert.equal(impact.variant.phase,index+1,id);
    }
    const [phase]=cueFor({type:'phase'},boss);
    assert.equal(phase.name,'bossPhase',id);
    assert.equal(cueFor({type:'death'},null,boss)[0].name,'bossFall',id);
    for(const id of kit.adds||[]) {
      const add={id,minion:true};
      const sounds=cueFor({type:'summon'},boss,add);
      const played=[];
      due([phase,...sounds],12,(name)=>played.push(name));
      assert.deepEqual(played,['bossPhase','bossSummon'],id);
    }
  }
  assert.equal(pitches.size,Object.keys(A.bosses.catalog).length);
  assert.equal(cueFor({type:'bossSplit',stage:1})[0].variant.stage,1);
  assert.equal(cueFor({type:'bossSplit',stage:2})[0].variant.stage,2);
  assert.deepEqual(cueFor({type:'summon'},null,{id:'slime-bud',minion:true,splitStage:2}),[]);
});

test('boss replay and formation survive reload on their saved encounter version', () => {
  for(const legacy of [false,true]) {
    const p=A.newProfile();
    assert(A.start(p,0,44));
    p.run.floor=7;
    if(legacy) giveLegacyRoutes(p.run);
    const room=p.run.rooms[7][legacy?1:0];
    if(legacy) {
      p.run.rooms[7]=[room];
      delete p.run.routeVersion;
      delete room.bossId;
    }
    assert(A.enter(p,room.id)&&A.begin(p));
    if(legacy) delete p.run.bossRevision;
    const match=A.simulate(p.run);
    const expected=legacy?3:1+(A.bosses.catalog[room.bossId].start?.length||0);
    assert.equal(match.frames[0].units.filter(u=>u.side==='enemy').length,expected);
    const db=new Map(),storage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
    assert(A.save(p,storage));
    const saved=A.load(storage);
    assert.deepEqual(A.simulate(saved.run),match);
  }
});

test('random routes branch without crossing and converge at one mandatory boss per boss floor', () => {
  const schedules=new Set(),links=new Set(),bosses=new Set(),gatekeepers=new Set();
  const earlyShops=new Set(),eliteFloors=new Set();
  for(let seed=1;seed<=200;seed++) {
    const rooms=A.route(seed),run={rooms,routeVersion:6};
    assert.deepEqual(rooms,A.route(seed));
    assert(rooms[0].length===2&&rooms[0].every(room=>room.type==='battle'));
    assert(rooms[7].length===1&&rooms[7][0].type==='boss');
    bosses.add(rooms[7][0].bossId);
    const elite=rooms.findIndex(layer=>layer.some(room=>room.type==='elite'&&room.bossId));
    eliteFloors.add(elite);
    assert.equal(rooms[elite].length,1);
    gatekeepers.add(rooms[elite][0].bossId);
    assert.deepEqual(rooms.filter(layer=>layer.some(room=>room.bossId)),[rooms[elite],rooms[7]]);
    const junction=rooms[7-elite];
    assert(junction.length===1&&junction[0].type==='treasure');
    const shops=rooms.flat().filter(room=>room.type==='shop');
    assert.equal(shops.length,2);
    assert([1,2].includes(shops[0].floor)&&shops[1].floor===5);
    earlyShops.add(shops[0].floor);
    assert(rooms[5].some(room=>room.type==='camp'));
    assert(rooms.flat().some(room=>room.type==='event'));
    assert(rooms.flat().some(room=>room.next.length===2));
    for(const floor of [elite,7]) for(const previous of rooms[floor-1]) {
      assert.deepEqual(A.routeTargets(run,previous),rooms[floor]);
      assert.deepEqual(A.available({...run,floor,lane:previous.lane}),rooms[floor]);
    }
    for(const layer of rooms) {
      assert.deepEqual(layer.map(room=>room.lane),{1:[2],2:[1,3],3:[0,2,4]}[layer.length]);
    }
    let reachable=A.routeStarts(run);
    assert.deepEqual(reachable,rooms[0]);
    for(let floor=1;floor<8;floor++) {
      reachable=[...new Set(reachable.flatMap(room=>A.routeTargets(run,room)))];
      assert.equal(reachable.length,rooms[floor].length);
      let lowest=-1;
      for(const room of rooms[floor-1]) {
        assert(room.next.length>=1&&room.next.length<=2);
        assert(room.next.every(lane=>lane>=lowest&&Math.abs(lane-room.lane)<4));
        lowest=Math.max(...room.next);
      }
    }
    schedules.add(JSON.stringify(rooms.map(layer=>layer.map(room=>room.type))));
    links.add(JSON.stringify(rooms.map(layer=>layer.map(room=>room.next))));
  }
  assert(schedules.size>80&&links.size>65);
  assert.deepEqual(bosses,new Set(finalBosses));
  assert.deepEqual(gatekeepers,new Set(A.bosses.gatekeepers));
  assert.deepEqual(eliteFloors,new Set([3,4]));
  assert.deepEqual(earlyShops,new Set([1,2]));

  const p=A.newProfile();
  assert(A.start(p,0,44));
  const origin=p.run.rooms[0].find(room=>room.next.length<p.run.rooms[1].length);
  p.run.floor=1;p.run.lane=origin.lane;
  p.run.visits.push(origin.id);
  const [allowed]=A.available(p.run),blocked=p.run.rooms[1].find(room=>!origin.next.includes(room.lane));
  assert(!A.enter(p,blocked.id));
  const reload=profile=>A.load({getItem:()=>JSON.stringify(profile)});
  const q=reload(p);
  assert.deepEqual(q.run.rooms,p.run.rooms);
  assert.deepEqual(A.available(q.run),A.available(p.run));
  assert(A.enter(q,allowed.id));

  const wideSave=structuredClone(p);
  const oldRooms=wideSave.run.rooms;
  oldRooms[7]=[0,2,4].map((lane,i)=>({...oldRooms[7][0],lane,id:'7-'+lane,bossId:finalBosses[i]}));
  const penultimate=oldRooms[6];
  for(const [i,room] of penultimate.entries()) room.next=penultimate.length===3?[[0],[2],[4]][i]:[[0,2],[4]][i];
  wideSave.run.routeVersion=4;
  const oldOrigin=oldRooms[0].at(-1);
  oldOrigin.next=wideSave.run.rooms[1].map(room=>room.lane);
  wideSave.run.rooms[0][0].next=[oldOrigin.next[0]];
  wideSave.run.lane=oldOrigin.lane;
  wideSave.run.visits=[oldOrigin.id];
  const restoredWide=reload(wideSave);
  assert.deepEqual(restoredWide.run.rooms,wideSave.run.rooms);
  assert.equal(A.available(restoredWide.run).length,2);
  restoredWide.run.floor=7;
  restoredWide.run.lane=penultimate[0].lane;
  const [picked]=A.available(restoredWide.run);
  assert.equal(A.available(restoredWide.run).length,1);
  const other=oldRooms[7].find(room=>room.id!==picked.id);
  assert(!A.enter(restoredWide,other.id));
  assert(A.enter(restoredWide,picked.id));
  restoredWide.run.selected=other;
  const inProgress=reload(restoredWide);
  assert.equal(inProgress.run.selected.id,other.id);
  assert.deepEqual(A.routeLayer(inProgress.run,7),[other]);

  const legacy=structuredClone(p);
  giveLegacyRoutes(legacy.run);
  legacy.run.lane=0;
  legacy.run.visits=['0-0'];
  assert.equal(reload(legacy).run.routeVersion,2);
  assert.equal(A.available(reload(legacy).run).length,2);
  legacy.run.mode='prepare';
  legacy.run.selected=legacy.run.rooms[1].find(room=>room.type==='battle');
  assert.equal(reload(legacy).run.selected.id,legacy.run.selected.id);

  p.run.floor=7;p.run.lane=p.run.rooms[6].at(-1).lane;
  const finale=p.run.rooms[7][0];
  assert(A.enter(p,finale.id));
  assert.equal(A.encounter(p.run)[0].id,finale.bossId);
  assert.deepEqual(reload(p).run.rooms,p.run.rooms);
});

test('the Mega Slime splits into two halves and four identical combatants before victory', () => {
  const p=A.newProfile();
  assert(A.start(p,0,1));
  const r=p.run;
  const boss=r.rooms.flat().find(room=>room.bossId==='jelly-sovereign');
  r.floor=boss.floor;
  assert(A.enter(p,boss.id)&&A.begin(p));
  const record=A.simulate(r);
  assert(record.won);
  const parts=new Map();
  for(const frame of record.frames) for(const u of frame.units) if(u.splitStage) parts.set(u.uid,u);
  const halves=[...parts.values()].filter(u=>u.splitStage===1);
  const minis=[...parts.values()].filter(u=>u.splitStage===2);
  assert.equal(halves.length,2);
  assert.equal(minis.length,4);
  assert(minis.every(u=>u.size===minis[0].size&&u.max===minis[0].max&&!u.echo&&u.hp===0));
  assert(record.frames.some(frame=>frame.units.find(u=>u.boss)?.hp===0&&frame.units.some(u=>u.splitStage&&u.hp>0)));
});

test('enemies have separate attack and skill cels with release, recoil, and boss phase timing', () => {
  const {ids,clips,sequence}=A.enemyMotion;
  assert.equal(ids.length,109+Object.keys(A.bosses.custom).length);
  assert.equal(new Set(ids).size,ids.length);
  assert.equal(clips.columns,36);
  for(const id of ids){
    const def=A.ENEMIES[id],enemy={id,uid:'e0',side:'enemy',role:def.role,cx:50,cy:30};
    for(const type of ['attack','skill']){
      const target={uid:'p0',side:'party',id:'flint',role:'Tank',cx:10,cy:30};
      const event={from:enemy.uid,to:target.uid,type,facing:4};
      const hit={from:enemy.uid,to:target.uid,type:'hit',n:8,kind:type==='skill'?'skill':'strike'};
      const [action,impact]=A.vfx.effectsAt({units:[enemy,target],events:[event,hit]},1,new Map());
      const clip=sequence(enemy,type);
      assert.equal(action.enemyAction.column,clips[type]);
      assert(action.release>0&&impact.impact>action.release, id);
      assert(impact.delayedHit);
      for(const [stage,age] of [0,clip.release*.6,clip.release+.15,clip.release+1.25].entries()) {
        const pose=A.vfx.pose(enemy,[{...action,age,from:enemy,to:target}],false,true);
        assert.equal(pose.monster,clips[type]+stage,id);
      }
    }
    for(const [stage,age] of [.2,1.1,2.4].entries()){
      const hurt={event:{type:'hit',kind:'strike',n:10,to:enemy.uid},age};
      assert.equal(A.vfx.pose(enemy,[hurt],false,true).cel,stage,id);
      assert.equal(A.vfx.pose(enemy,[hurt],true,true).cel,null,id);
    }
    if(def.boss) for(const [stage,age] of [.2,2.4,4.7].entries()){
      const phase={event:{type:'phase',from:enemy.uid},age};
      assert.equal(A.vfx.pose(enemy,[phase],false,true).monster,clips.phase+stage,id);
    }
  }
  assert.equal(sequence({id:'bonebow',side:'enemy',role:'Ranger'},'attack').kind,'bow');
  assert.equal(sequence({id:'copper-turret',side:'enemy',role:'Ranger'},'attack').kind,'bolt');
});

test('56 heroes each have an Ability, a Passive or both, and 120 distinct items', () => {
  const heroes=Object.values(A.HEROES), gear=Object.values(A.GEAR);
  assert.equal(heroes.length,56);
  assert.equal(gear.length,120);
  assert.equal(new Set(heroes.map(A.kitName)).size,56);
  assert.equal(new Set(gear.map(g=>g.name)).size,120);
  const passiveOnly=heroes.filter(h=>!h.steps.length);
  assert.equal(passiveOnly.length,10);
  for (const h of heroes) {
    const {ability,passive}=A.kitText(h);
    assert(ability||passive, h.id);
    if(ability) assert(ability.text.length>12 && ability.cooldown>0, h.id);
    if(passive) assert(passive.text.length>12, h.id);
    assert(!JSON.stringify([ability,passive]).match(/undefined|NaN/), h.id);
    assert(A.xpAt(1)===0 && A.stats(h).period>0);
  }
  const legends=['gravesteel','dolly','ratking','necro','druid','goblinking'];
  assert(legends.every(id=>A.HEROES[id].rarity===3 && A.HEROES[id].passive && A.HEROES[id].sheet==='Legends'));
});

test('camp unlocks gate new packs while legacy stock remains usable', () => {
  const p=A.newProfile(), db=new Map(),driver={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  assert.deepEqual(Object.entries(p.packs).filter(([,stock])=>stock),[]);
  assert.deepEqual(A.unlockedPackThemes(p).map(pack=>pack.id),['vanguard']);
  assert(A.packUnlocked(p,'vanguard-rare')&&A.packUnlocked(p,'vanguard-super-rare'));
  assert(!A.learnCamp(p,'weapons') && !A.buy(p,'weapons'));
  p.cleared=10;
  p.gold=400;
  const unlocked=['arcana','wilds','weapons','armor','charms'];
  for(const id of unlocked) {
    assert(A.learnCamp(p,id));
    assert(A.packUnlocked(p,id));
  }
  enterShop(p);
  const shelf=Object.keys(A.shopStock(p).packs);
  assert.equal(shelf.length,3);
  assert(shelf.every(id=>A.packUnlocked(p,id)&&!A.PACKS[id].starter));
  for(const id of unlocked) p.packs[id]=1;
  assert.equal(A.campPoints(p),0);
  assert(!A.learnCamp(p,'weapons'));
  for(const [pack,slot] of [['weapons','Weapon'],['armor','Armor'],['charms','Charm']]) {
    assert.equal(A.PACKS[pack].pool.length,40);
    assert(A.PACKS[pack].pool.every(id=>A.GEAR[id].slot===slot));
    const reward=openAndPickFirst(p,pack,()=>0);
    assert.equal(A.GEAR[reward.id].slot,slot);
    assert.equal(reward.heroXP,0);
    p.reveal=null;
  }
  p.packs.armory=2;
  assert(A.save(p,driver));
  const q=A.load(driver);
  assert.deepEqual(q.camp,p.camp);
  assert.equal(q.packs.armory,2);
  assert(!A.buy(q,'armory'));
  assert(A.open(q,'armory',()=>0));
  assert.equal(q.packs.armory,1);
});

test('camp training is permanent, respects role and prerequisites, and is snapshotted into combat', () => {
  const p=A.newProfile(), db=new Map(),driver={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  p.cleared=10;
  assert.equal(A.campBlock(p,'veterans'),'requires');
  assert(!A.learnCamp(p,'veterans'));
  assert(A.learnCamp(p,'drills'));
  assert(A.learnCamp(p,'hardening'));
  assert(!A.learnCamp(p,'veterans'));
  assert(A.learnCamp(p,'focusFighter'));
  assert(A.learnCamp(p,'veterans'));
  assert.equal(A.campBlock(p,'company'),'points');
  p.wins=1;
  assert(A.learnCamp(p,'company'));
  assert.equal(A.campPoints(p),0);
  const tank=A.HEROES.flint,fighter=A.HEROES.wren;
  assert.deepEqual(A.campBonus(p.camp,tank),{hp:Math.round(tank.hp*.1),guard:2,power:2,skill:3,opening:18});
  assert.deepEqual(A.campBonus(p.camp,fighter),{hp:Math.round(fighter.hp*.1),power:6,skill:3,opening:18});
  assert(A.start(p,0,81));
  p.cleared+=2;
  assert(!A.learnCamp(p,'arcana'));
  assert(!A.setCampFocus(p,null));
  assert(A.enter(p,A.available(p.run)[0].id));
  assert(A.begin(p));
  const member=p.run.party[0],base=A.stats(tank,member.gear,member.talents,p.run.relic).hp;
  assert(member.hp>base);
  assert.equal(member.hp,A.runMaxHP(p.run,member));
  assert(A.save(p,driver));
  const q=A.load(driver);
  assert.deepEqual(q.camp,p.camp);
  assert.deepEqual(q.run.camp,p.run.camp);
  assert.equal(q.run.party[0].hp,member.hp);
  assert.equal(A.simulate(q.run).frames[0].units.find(unit=>unit.id==='flint').max,member.hp);
});

test('one recruit focus changes draw odds and outcomes without changing rarity or pity', () => {
  const p=A.newProfile();
  p.cleared=8;
  assert(!A.learnCamp(p,'focusMage'));
  assert(A.learnCamp(p,'arcana'));
  assert(A.learnCamp(p,'focusMage'));
  assert.equal(p.campFocus,'Mage');
  assert(A.learnCamp(p,'hardening'));
  assert(A.learnCamp(p,'focusTank'));
  assert.equal(p.campFocus,'Tank');
  const focused=A.recruitOdds(p,'vanguard');
  assert(A.setCampFocus(p,null));
  const neutral=A.recruitOdds(p,'vanguard');
  assert(focused.Tank>neutral.Tank);
  assert(Math.abs(Object.values(focused).reduce((a,b)=>a+b,0)-1)<1e-9);
  assert(A.setCampFocus(p,'Mage'));
  assert.deepEqual(A.recruitOdds(p,'vanguard'),neutral);
  assert(!A.setCampFocus(p,'Ranger'));
  assert(A.setCampFocus(p,'Tank'));
  p.pity.hero=7;
  p.packs.vanguard=1;
  const {pulls:[reward]}=A.open(p,'vanguard',()=>0);
  assert.equal(reward.rarity,2);
  assert.equal(p.pity.hero,0);

  let tankPulls=0,controlPulls=0;
  for(let seed=0;seed<300;seed++) {
    const a=A.newProfile(),b=A.newProfile();
    a.cleared=4;
    assert(A.learnCamp(a,'hardening'));
    assert(A.learnCamp(a,'focusTank'));
    a.packs.vanguard=b.packs.vanguard=1;
    const rollA=A.open(a,'vanguard',A.rng(seed)).pulls[0],rollB=A.open(b,'vanguard',A.rng(seed)).pulls[0];
    assert.equal(rollA.rarity,rollB.rarity);
    tankPulls+=Number(A.HEROES[rollA.id].role==='Tank');
    controlPulls+=Number(A.HEROES[rollB.id].role==='Tank');
  }
  assert(tankPulls>controlPulls);
});

test('linear Camp tracks gate later ranks and apply trade and recovery upgrades', () => {
  const p=A.newProfile();
  p.cleared=14;
  assert.equal(A.campRequirement(p,'provisioner'),'wilds');
  assert(!A.learnCamp(p,'armor') && !A.learnCamp(p,'charms'));
  assert(A.learnCamp(p,'wilds'));
  assert.equal(A.campRequirement(p,'provisioner'),'focusRanger');
  assert(A.learnCamp(p,'focusRanger'));
  assert(A.learnCamp(p,'provisioner'));
  assert.equal(A.packPrice(p,'vanguard'),60);
  enterShop(p);
  assert(A.buy(p,'vanguard'));
  assert.equal(p.gold,40);
  A.endRun(p);
  assert(A.learnCamp(p,'hardening'));
  assert(A.learnCamp(p,'focusTank'));
  assert(A.learnCamp(p,'fieldMedicine'));
  assert(A.start(p,0,21));
  assert(A.enter(p,A.available(p.run)[0].id));
  assert(A.begin(p));
  const hp=Object.fromEntries(p.run.party.map(member=>[member.id,1]));
  assert(A.finish(p,p.run.selected.id,{won:true,hp}));
  for(const h of p.run.party) assert.equal(h.hp,1+Math.ceil(A.runMaxHP(p.run,h)*.26));
});

test('existing Camp purchases and in-progress combat keep their saved state across the rework', () => {
  const p=A.newProfile(),db=new Map(),driver={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  p.cleared=16;
  p.camp=['focusTank','armor','company','drills','hardening'];
  p.campFocus='Tank';
  assert(A.start(p,0,41));
  delete p.run.campRevision;
  assert(A.enter(p,A.available(p.run)[0].id));
  assert(A.begin(p));
  const member=p.run.party[0],tank=A.HEROES[member.id];
  const oldBonus=A.campBonus(p.run.camp,tank,{},1);
  const legacyHP=A.stats(tank,member.gear,member.talents,p.run.relic,oldBonus).hp;
  member.hp=legacyHP;
  assert(A.save(p,driver));
  const q=A.load(driver);
  assert.deepEqual(q.camp,p.camp);
  assert.equal(q.campFocus,'Tank');
  assert(A.packUnlocked(q,'armor'));
  assert(!A.packUnlocked(q,'weapons'));
  assert.equal(q.run.campRevision,1);
  assert.equal(A.runMaxHP(q.run,q.run.party[0]),legacyHP);
  assert.equal(A.simulate(q.run).frames[0].units.find(unit=>unit.id===member.id).max,legacyHP);
  q.run=null;
  assert.equal(A.campBlock(q,'charms'),'requires');
  assert(A.learnCamp(q,'weapons'));
  assert(A.learnCamp(q,'charms'));
});

test('cleared rooms and bosses earn Camp Points and drop unlocked packs only', () => {
  const p=A.newProfile();
  assert(A.start(p,0,10));
  for(let i=0;i<8;i++) {
    const r=p.run, room=A.available(r)[0];
    assert(A.enter(p,room.id));
    if(r.mode==='prepare') {
      assert(A.begin(p));
      const hp=Object.fromEntries(r.party.map(member=>[member.id,member.hp]));
      assert(A.finish(p,room.id,{won:true,hp}));
    } else assert(A.utility(p,{treasure:'open',event:'leave',camp:'heal',shop:'leave'}[room.type]));
    if(r.recent.chest) assert(A.pickChestReward(p,'relic'));
    assert.equal(A.campPoints(p),Math.floor((i+1)/2)+(room.type==='boss'?1:0));
    assert(r.recent.packs.every(id=>(A.PACKS[id].theme||id)==='vanguard'||room.type==='boss'&&id==='pathfinders'));
    if(r.mode==='reward') r.mode='map';
  }
  assert.equal(p.run.mode,'end');
  assert.equal(p.run.campPoints,5);
});

test('a free starter recruit and gear draft resume across reloads without unlocking the recruit', () => {
  const p=A.newProfile(),home=[...p.party],record=new Map();
  const storage={getItem:key=>record.get(key),setItem:(key,value)=>record.set(key,value)};
  const currencies=[p.gold,p.shards,p.packed,p.pity.hero,p.pity.gear];
  assert(!A.buy(p,'starterRecruit')&&!A.open(p,'starterRecruit')&&!A.openDraft(p,'starterRecruit'));
  assert(!A.beginDraft(p,2,56));
  assert(A.beginDraft(p,0,56));
  assert.deepEqual(A.starterRoster(p),A.STARTERS);
  assert(!A.beginDraft(p,0,57));
  assert(!A.pickDraft(p,A.starterPool(p)[0]));
  assert(!A.openDraft(p,'starterRecruit'));
  const hero='reed';
  assert(A.pickDraft(p,hero));
  const {recruitOffers,gear}=p.draft;
  assert.equal(new Set(recruitOffers).size,3);
  assert(recruitOffers.every(id=>id!==hero&&A.HEROES[id].rarity===0));
  const recruit=recruitOffers.find(id=>!p.heroes[id]);
  assert(recruit);
  assert(!A.openDraft(p,'starterGear'));
  assert(!A.pickDraft(p,recruit));
  assert(A.openDraft(p,'starterRecruit'));
  assert(!A.openDraft(p,'starterRecruit'));
  assert(A.save(p,storage));
  const q=A.load(storage);
  assert.deepEqual(q.draft,p.draft);
  assert(!A.pickDraft(q,hero));
  assert(A.pickDraft(q,recruit));
  assert(!q.run);
  assert.equal(q.draft.recruit,recruit);
  assert.equal(A.draftPack(q.draft).id,'starterGear');
  assert.equal(new Set(gear.map(id=>A.GEAR[id].slot)).size,3);
  assert(gear.every(id=>A.GEAR[id].rarity===0&&A.canFitGear(hero,id)));
  assert(A.openDraft(q,'starterGear'));
  assert(A.save(q,storage));
  const ready=A.load(storage),item=gear[0];
  assert(!A.pickDraft(ready,'g0_9'));
  assert(A.pickDraft(ready,item));
  assert.equal(ready.draft,null);
  assert.deepEqual(ready.party,[hero,recruit]);
  assert(ready.run.party.every(member=>A.deployPoint(member.spot)&&member.hp===A.runMaxHP(ready.run,member)));
  assert.deepEqual(ready.run.party[0].gear,[item]);
  assert(!ready.heroes[recruit]&&A.hasHero(ready,recruit));
  assert.deepEqual([ready.gold,ready.shards,ready.packed,ready.pity.hero,ready.pity.gear],currencies);
  assert(!A.pickDraft(ready,item));
  assert(!A.beginDraft(ready,0,58));
  assert(A.equip(ready,recruit,'g0_0'));
  assert.equal(A.equipOwner(ready,'g0_0'),recruit);
  assert(A.save(ready,storage));
  const active=A.load(storage);
  assert.deepEqual(active.party,[hero,recruit]);
  assert.equal(A.equipped(active,hero),item);
  assert.equal(A.equipped(active,recruit),'g0_0');
  assert.equal(A.equipOwner(active,'g0_0'),recruit);
  assert(A.assignParty(active,1,'wren'));
  assert(A.bench(active).includes(recruit));
  assert(A.save(active,storage));
  const swapped=A.load(storage);
  assert(A.bench(swapped).includes(recruit));
  assert(A.assignParty(swapped,1,recruit));
  assert.equal(A.equipped(swapped,recruit),'g0_0');
  A.endRun(swapped);
  assert.deepEqual(swapped.party,home);
  assert(!A.hasHero(swapped,recruit)&&swapped.gear.g0_0);
  assert.equal(A.equipped(swapped,'wren'),'g0_0');
  assert(A.beginDraft(swapped,0,57));
  assert(A.pickDraft(swapped,hero));
  assert.equal(A.draftPack(swapped.draft).id,'starterRecruit');
});

test('an equipped starter still opens the recruit pack and keeps existing gear', () => {
  const p=A.newProfile(),record=new Map(),storage={getItem:k=>record.get(k),setItem:(k,v)=>record.set(k,v)};
  const home=[...p.party],id='wren',item='g0_9';
  assert.equal(A.selectedStarter(p),'flint');
  assert(!A.chooseStarter(p,A.starterPool(p)[0]));
  assert(A.chooseStarter(p,id));
  p.gear[item]=true;
  assert(A.equip(p,id,item));
  assert.deepEqual(p.party,home);
  assert(A.save(p,storage));
  const saved=A.load(storage);
  assert.equal(A.selectedStarter(saved),id);
  assert.equal(A.equipped(saved,id),item);
  assert(A.beginDraft(saved,0,8));
  assert(A.pickDraft(saved,id));
  assert(!saved.run&&A.draftPack(saved.draft).id==='starterRecruit');
  assert(A.openDraft(saved,'starterRecruit'));
  const recruit=saved.draft.recruitOffers[0];
  assert(A.pickDraft(saved,recruit));
  assert.equal(saved.draft,null);
  assert.deepEqual(saved.party,[id,recruit]);
  assert.equal(saved.run.starter.item,null);
  assert.deepEqual(saved.run.party[0].gear,[item]);
  assert(!A.chooseStarter(saved,'reed'));
  assert(A.save(saved,storage));
  const active=A.load(storage);
  assert.equal(A.equipped(active,id),item);
  assert(A.unequip(active,id,item));
  assert(A.save(active,storage));
  const unarmed=A.load(storage);
  assert(unarmed.run);
  assert.deepEqual(unarmed.run.party[0].gear,[]);
  A.endRun(unarmed);
  assert.deepEqual(unarmed.party,home);
  assert.equal(A.selectedStarter(unarmed),id);
  assert.equal(A.equipped(unarmed,id),item);
});

test('a camp starter choice for the next run preserves the active expedition', () => {
  const p=A.newProfile();
  assert(A.start(p,0,19));
  const active=structuredClone(p.run),party=[...p.party];
  assert(A.chooseStarter(p,'reed',{nextRun:true}));
  assert(!A.chooseStarter(p,A.starterPool(p)[0],{nextRun:true}));
  assert.equal(A.selectedStarter(p),'reed');
  assert.deepEqual(p.run,active);
  assert.deepEqual(p.party,party);
  A.endRun(p);
  assert(A.beginDraft(p,0,20));
  assert(A.pickDraft(p,A.selectedStarter(p)));
  assert.equal(p.draft.hero,'reed');
});

test('changing the starter resets both recruit and gear choices', () => {
  const p=A.newProfile();
  assert(A.chooseStarter(p,'reed'));
  assert(A.beginDraft(p,0,8));
  assert(A.pickDraft(p,A.selectedStarter(p)));
  assert(A.openDraft(p,'starterRecruit'));
  assert(A.pickDraft(p,p.draft.recruitOffers[0]));
  assert(A.openDraft(p,'starterGear'));
  assert(A.chooseStarter(p,'cinder'));
  assert.equal(p.draft.hero,null);
  assert.equal(p.draft.recruit,undefined);
  assert.equal(p.draft.recruitOffers,undefined);
  assert.equal(p.draft.opened,false);
  assert(A.pickDraft(p,A.selectedStarter(p)));
  assert(A.openDraft(p,'starterRecruit'));
  const recruit=p.draft.recruitOffers[0];
  assert(A.pickDraft(p,recruit));
  assert(A.openDraft(p,'starterGear'));
  const gear=p.draft.gear[0];
  assert(A.pickDraft(p,gear));
  assert.equal(p.run.starter.item,gear);
  assert.deepEqual(p.run.party[0].gear,[gear]);
  assert.deepEqual(p.party,['cinder',recruit]);
});

test('owned heroes of any rarity can lead the party and starter packs prioritize new Common heroes', () => {
  const p=A.newProfile(),record=new Map(), storage={getItem:k=>record.get(k),setItem:(k,v)=>record.set(k,v)};
  const [common,first,second]=A.starterPool(p),rare='tide',pack='pathfinders';
  p.heroes[common]=p.heroes[rare]=true;
  assert(!p.starters[common]&&!p.starters[rare]);
  assert(A.chooseStarter(p,common)&&A.chooseStarter(p,rare));
  assert(!A.chooseStarter(p,first));
  p.pity.hero=7;
  p.gold=1000;
  enterShop(p);
  assert(!A.buy(p,pack));
  A.endRun(p);
  p.packs[pack]=2;
  assert(A.beginDraft(p,0,8));
  assert(A.pickDraft(p,rare));
  const pending=A.open(p,pack,()=>0);
  assert.equal(pending.pulls.length,3);
  assert(!p.starters[first]);
  assert(pending.pulls.every(card=>!p.heroes[card.id]));
  const reward=A.pickPackReward(p,0);
  assert.deepEqual(reward,{id:first,newItem:true,rarity:0,shards:0,heroXP:0});
  assert(p.starters[first]);
  assert(!A.open(p,pack,()=>0));
  assert(A.save(p,storage));
  const q=A.load(storage);
  assert.deepEqual(q.reveal,p.reveal);
  assert.equal(A.selectedStarter(q),rare);
  assert.equal(q.draft.hero,rare);
  q.reveal=null;
  const secondReward=openAndPickFirst(q,pack,()=>0);
  assert(secondReward.id===second&&secondReward.newItem&&q.heroes[second]&&q.starters[second]);
  assert(A.starterRoster(q).includes(rare));
  assert.equal(q.pity.hero,7);
  assert.equal(q.shards,0);
  q.reveal=null;
  assert(A.openDraft(q,'starterRecruit')&&A.pickDraft(q,q.draft.recruitOffers[0]));
  assert(A.openDraft(q,'starterGear')&&A.pickDraft(q,q.draft.gear[0]));
  assert(A.enter(q,A.available(q.run)[0].id));
  assert.equal(q.run.party.length,2);
  assert.equal(A.encounter(q.run).length,2);
  assert(A.begin(q));
  assert(A.save(q,storage));
  const active=A.load(storage);
  assert.equal(active.run.party[0].id,rare);
  assert(A.simulate(active.run).frames.length>1);
  assert(A.finish(active,active.run.selected.id,{won:true,hp:{[rare]:20}}));
  assert(A.heroProgress(active,rare).xp>0);
  A.endRun(active);

  // A stashed pack still opens if another reward fills the remaining pool.
  const remaining=A.starterPool(active);
  for(const hero of remaining.slice(0,-1)) active.heroes[hero]=true;
  assert.equal(A.starterPool(active).length,1);
  enterShop(active);
  assert(!A.buy(active,pack));
  active.packs[pack]=1;
  active.heroes[remaining.at(-1)]=true;
  assert.equal(A.starterPool(active).length,0);
  const duplicate=openAndPickFirst(active,pack,()=>0);
  assert.equal(duplicate.newItem,false);
  assert.equal(duplicate.heroXP,A.DUPLICATE_RECRUIT_XP[0]);
  assert(!A.buy(active,pack));
});

test('existing recruit collections and halfway-completed legacy starter drafts migrate', () => {
  const p=A.newProfile(),record=new Map(),storage={getItem:k=>record.get(k),setItem:(k,v)=>record.set(k,v)};
  const [owned,chosen,third]=A.starterPool(p);
  p.heroes[owned]=true;
  p.draft={seed:1,difficulty:0,hero:chosen,heroes:[chosen,owned,third],gear:['g0_0','g4_0','g8_0'],opened:true};
  delete p.starters;
  assert(A.save(p,storage));
  const migrated=A.load(storage);
  assert(migrated.starters[owned]);
  assert(!migrated.starters[chosen]);
  assert.equal(migrated.draft.hero,chosen);
  assert(A.save(migrated,storage));
  const resumed=A.load(storage);
  assert(A.pickDraft(resumed,'g0_0'));
  assert.equal(resumed.run.party[0].id,chosen);
  A.endRun(resumed);
  assert(!A.hasHero(resumed,chosen));
});

test('shop packs offer three distinct cards and grant only the picked option', () => {
  for(const [id,pack] of Object.entries(A.PACKS).filter(([,pack])=>!pack.starter)) for(let seed=0;seed<70;seed++) {
    const p=A.newProfile(),owned=pack.kind==='hero'?p.heroes:p.gear;
    p.packs[id]=2;
    const before={...owned};
    const draft=A.open(p,id,A.rng(seed));
    assert.equal(p.packs[id],1);
    assert.equal(p.packed,1);
    assert.equal(new Set(draft.pulls.map(card=>card.id)).size,3);
    assert(draft.pulls.every(card=>pack.pool.includes(card.id)));
    assert(draft.pulls.some(card=>card.rarity>=(pack.tier===2?2:1)));
    assert.deepEqual(owned,before);
    assert.equal(p.shards,0);
    assert.equal(A.pickPackReward(p,3),null);
    const row=seed%3,chosen=draft.pulls[row].id;
    assert.equal(A.pickPackReward(p,row).id,chosen);
    assert.deepEqual(owned,{...before,[chosen]:true});
    assert.equal(p.shards,before[chosen]?A.RARITIES[draft.pulls[row].rarity].shards:0);
    assert.equal(A.pickPackReward(p,(row+1)%3),null);
    assert.equal(A.open(p,id,A.rng(seed)),null);
  }
});

test('premium packs cost more, follow theme unlocks, and drop more often on later floors', () => {
  const qualities=['vanguard','vanguard-rare','vanguard-super-rare'];
  for(const [tier,seed] of [1,3,20].entries()) {
    const p=A.newProfile();p.gold=1000;
    enterShop(p,seed);
    assert(!A.buy(p,'pathfinders'));
    assert(!A.buy(p,'arcana-rare')&&!A.buy(p,'arcana-super-rare'));
    const id=qualities[tier],price=A.packPrice(p,id),gold=p.gold;
    if(tier) assert(price>A.packPrice(p,qualities[tier-1]));
    assert(A.buy(p,id));
    assert.equal(p.gold,gold-price);
    const saved=A.load({getItem:()=>JSON.stringify(p)});
    assert.equal(saved.packs[id],1);
    const roll=A.open(p,id,()=>0);
    assert.equal(roll.pulls[0].rarity,tier===2?2:1);
    if(tier===2) assert.equal(p.pity.hero,0);
    p.reveal=null;
  }
  assert(A.packOdds(1)[0][3]>A.packOdds(0)[0][3]);
  assert(A.packOdds(2)[0][3]>A.packOdds(1)[0][3]);
  for(let floor=2;floor<=6;floor+=2) {
    assert(A.packLootOdds(floor)[1]>A.packLootOdds(floor-2)[1]);
    assert(A.packLootOdds(floor)[2]>A.packLootOdds(floor-2)[2]);
  }
  const samples=[[],[]];
  for(let seed=1;seed<=90;seed++) for(const [i,floor] of [1,6].entries()) {
    const q=A.newProfile();
    assert(A.start(q,0,seed));
    q.xp=A.xpAt(2)-1;
    q.run.floor=floor;
    const room=A.available(q.run).find(node=>node.type==='battle');
    assert(A.enter(q,room.id)&&A.begin(q));
    const hp=Object.fromEntries(q.run.party.map(member=>[member.id,member.hp]));
    assert(A.finish(q,room.id,{won:true,hp}));
    samples[i].push(...q.run.recent.packs.map(id=>A.PACKS[id].tier||0));
  }
  const share=sample=>sample.filter(Boolean).length/sample.length;
  assert(share(samples[1])>share(samples[0])+.2);
  assert(samples[1].includes(2));
  const boss=A.newProfile();
  assert(A.start(boss,0,9));
  boss.run.floor=7;
  const final=A.available(boss.run)[0];
  assert(A.enter(boss,final.id)&&A.begin(boss));
  const hp=Object.fromEntries(boss.run.party.map(member=>[member.id,member.hp]));
  assert(A.finish(boss,final.id,{won:true,hp}));
  assert.equal(boss.packs.pathfinders,1);
  assert(boss.run.recent.packs.includes('pathfinders'));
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
  p.packs.armory=1;
  const duplicate=openAndPickFirst(p,'armory',A.rng(1));
  assert.equal(duplicate.newItem,false);
  assert.equal(p.shards-before,A.RARITIES[duplicate.rarity].shards);
});

test('duplicate recruits grant rarity-scaled XP to that hero once and cap at max level', () => {
  for (const [roll,amount] of [[0,180],[.9,300],[.999999,480]]) {
    const p=A.newProfile(), driver={setItem(_key,value){this.value=value;},getItem(){return this.value;}};
    const pack=A.PACKS.vanguard;
    for(const id of pack.pool) p.heroes[id]=true;
    p.packs.vanguard=2;
    const pull=openAndPickFirst(p,'vanguard',()=>roll);
    const growth=A.heroProgress(p,pull.id);
    assert(!pull.newItem);
    assert(!p.party.includes(pull.id));
    assert.deepEqual(Object.keys(p.heroGrowth),[pull.id]);
    assert.equal(pull.heroXP,amount);
    assert.equal(growth.xp,amount);
    assert.equal(growth.points,A.heroLevel(amount)-1);
    assert.equal(p.xp,0);
    assert.equal(p.shards,A.RARITIES[pull.rarity].shards);
    assert(A.save(p,driver));
    const q=A.load(driver);
    assert.equal(q.reveal.pulls[0].heroXP,amount);
    assert.equal(A.open(q,'vanguard',()=>roll),null);
    assert.equal(A.heroProgress(q,pull.id).xp,amount);
    assert(A.learn(q,pull.id,'b1'));
    q.reveal=null;
    q.heroGrowth[pull.id].xp=A.heroXPMax-12;
    assert.equal(openAndPickFirst(q,'vanguard',()=>roll).heroXP,12);
    assert.equal(A.heroProgress(q,pull.id).xp,A.heroXPMax);
    assert.deepEqual(A.heroProgress(q,pull.id).talents,['b1']);
  }
});

test('first-time recruits and duplicate equipment award zero recruit XP', () => {
  const p=A.newProfile();
  p.packs.vanguard=1;
  const recruit=openAndPickFirst(p,'vanguard',()=>0);
  assert(recruit.newItem);
  assert.equal(recruit.heroXP,0);
  p.reveal=null;
  for(const id of A.PACKS.armory.pool) p.gear[id]=true;
  p.packs.armory=1;
  const gear=openAndPickFirst(p,'armory',()=>0);
  assert(!gear.newItem);
  assert.equal(gear.heroXP,0);
  assert.deepEqual(p.heroGrowth,{});
});

test('new recruits, forged gear and bought packs stay marked until the encounter resolves', () => {
  const p=A.newProfile();
  assert.deepEqual(p.acquired,{hero:{},gear:{},pack:{}});
  p.gold=300;p.shards=800;
  enterShop(p);
  assert(A.buy(p,'vanguard'));
  assert(A.buy(p,'vanguard'));
  assert(!A.buy(p,'missing'));
  assert.equal(p.acquired.pack.vanguard,2);
  const recruit=openAndPickFirst(p,'vanguard',()=>0);
  assert.equal(p.acquired.hero[recruit.id],true);
  assert.equal(p.acquired.pack.vanguard,1);
  p.reveal=null;
  assert(A.craft(p,'g0_1','gear'));
  assert.equal(p.acquired.gear.g0_1,true);
  for(const id of Object.keys(A.GEAR)) p.gear[id]=true;
  p.packs.armory=1;
  const duplicate=openAndPickFirst(p,'armory',()=>0);
  assert.equal(duplicate.newItem,false);
  assert(!p.acquired.gear[duplicate.id]);
  p.reveal=null;
  A.endRun(p);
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

test('display settings default safely and persist with the existing options', () => {
  const legacy=A.newProfile({muted:true,quickReveal:true,speed:4});
  assert.deepEqual(legacy.settings,{muted:true,music:true,quick:true,partyDetailed:false,speed:4,brightness:100,contrast:100,crt:false});
  const p=A.newProfile({brightness:200,contrast:77.4,crt:true,music:false,partyDetailed:true});
  const db=new Map(),driver={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  assert(A.save(p,driver));
  const restored=A.load(driver);
  assert.deepEqual(restored.settings,{muted:false,music:false,quick:false,partyDetailed:true,speed:1,brightness:130,contrast:77,crt:true});
});

test('save round-trip preserves a reveal, old five-reward reveals, and the original game save', () => {
  const old='booster-pack-dungeon-save-v1';
  const db=new Map([[old,JSON.stringify({gold:300,settings:{music:false,muted:true}})]]);
  const driver={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  const p=A.load(driver);
  assert.equal(p.settings.music,false);
  assert.equal(p.settings.muted,true);
  p.packs.arcana=1;
  const v=A.open(p,'arcana',A.rng(8));
  v.returnTo='talents';
  assert(A.save(p,driver));
  const q=A.load(driver);
  assert.deepEqual(q.reveal,v);
  assert.equal(q.gold,p.gold);
  const picked=A.pickPackReward(q,2);
  assert(picked&&q.heroes[picked.id]);
  assert(A.save(q,driver));
  assert.equal(A.pickPackReward(A.load(driver),0),null);
  q.reveal.chooseOne=false;
  delete q.reveal.chosen;
  q.reveal.pulls=A.PACKS.arcana.pool.slice(0,5).map(id=>({id,newItem:true,rarity:A.HEROES[id].rarity,shards:0}));
  q.reveal.revealed=[0,2];
  assert(A.save(q,driver));
  const preserved=A.load(driver);
  assert.deepEqual(preserved.reveal,q.reveal);
  assert.equal(A.pickPackReward(preserved,0),null);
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
  const run=startBattle(1,0,profile).run;
  Object.assign(run.selected,{layout:2,seed:3294703884});
  const {frames}=A.simulate(run);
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

test('bow shots pull before release, retain their aim and time hits to arrow flight', () => {
  const archer={id:'reed',uid:'p0',role:'Ranger',cx:10,cy:15,x:1,y:1};
  const foe={id:'guardian',uid:'e0',role:'Tank',cx:30,cy:15,x:5,y:1};
  const shot={type:'attack',from:archer.uid,to:foe.uid,facing:0};
  const hit={type:'hit',from:archer.uid,to:foe.uid,n:12,kind:'strike'};
  const frame={units:[archer,foe],events:[shot,hit]};
  const ready=new Map();
  const [action,damage]=A.vfx.effectsAt(frame,10,ready);
  assert(action.launch>3 && damage.impact>action.launch);
  assert(A.vfx.aimDuration(shot,archer)>action.launch);
  const pose=age=>A.vfx.pose(archer,[{...action,age,to:foe}],false).bow;
  assert.deepEqual([.1,1,2,action.launch,action.launch+2].map(pose),[0,1,2,3,null]);
  assert(A.vfx.hitAge({...damage,age:action.launch})<0);
  assert.equal(A.vfx.hitAge({...damage,age:damage.impact}),0);
  const [second,secondDamage]=A.vfx.effectsAt(frame,13,ready);
  assert(second.windup>0);
  assert.equal(secondDamage.impact,damage.impact+second.windup);
  const [release]=A.combatAudio.cues(second,archer,foe);
  const [land]=A.combatAudio.cues(secondDamage,archer,foe);
  assert.equal(release.at,13+second.windup+second.launch);
  assert.equal(land.at,13+secondDamage.impact);
  assert.deepEqual([release.variant.family,land.variant.family],['bow','pierce']);
  assert.equal(A.vfx.pose(archer,[{...second,age:0,to:foe}],false).bow,null);
  for(const id of ['reed','kite','mink','catkin','osprey','glass','winter','sundial'])
    assert.notEqual(A.vfx.bowRow(A.HEROES[id]),undefined);
  assert.equal(A.vfx.bowRow({id:'archer',look:{id:'bonebow',enemy:true}}),A.vfx.bowRow({id:'bonebow'}));
  for(const id of ['pike','shell','ratking']) assert.equal(A.vfx.bowRow(A.HEROES[id]),undefined);
});

test('combat audio keeps its weapon and element families through a crowded replay', () => {
  const voice=(id,type='attack',side='party')=>{
    const def=(side==='party'?A.HEROES:A.ENEMIES)[id];
    return A.combatAudio.attackVoice({id,side,role:def.role},type);
  };
  assert.deepEqual(['flint','wren','reed','pike','cinder','drizzle','volt','fungal']
    .map(id=>voice(id).release),['blade','knife','bow','crossbow','fire','ice','lightning','venom']);
  assert.deepEqual(voice('winter','skill'),{release:'bow',impact:'ice'});
  assert.deepEqual(voice('cinder-sapper','skill','enemy'),{release:'crossbow',impact:'blast'});
  assert.equal(voice('necro','skill').release,'conjure');
  assert.equal(voice('flint','skill').release,'ward');
  const fire={name:'combatRelease',variant:{family:'fire'},at:2,group:'release',rank:1};
  const arrow={name:'combatRelease',variant:{family:'bow'},at:3,group:'release',rank:1};
  const cuts=Array.from({length:8},()=>({name:'combatImpact',variant:{family:'cut'},at:2,group:'impact',rank:2}));
  const played=[];
  const pending=A.combatAudio.due([...cuts,fire,arrow],2,(name,variant)=>played.push(variant.family));
  assert.deepEqual(played,['fire','cut']);
  assert.deepEqual(pending,[arrow]);
});

test('weapon cels cover twenty heroes and keep contact and projectile timing aligned', () => {
  const ids=['reed',...Object.keys(A.choreo.clips)];
  assert.equal(new Set(ids).size,20);
  for(const id of ids){
    const unit={id,uid:'p0',role:A.HEROES[id].role,cx:10,cy:10,x:1,y:1};
    const target={id:'guardian',uid:'e0',role:'Tank',cx:20,cy:10,x:2,y:1};
    for(const type of id==='reed'?['attack']:Object.keys(A.choreo.clips[id])){
      assert(type==='attack'||A.HEROES[id].steps.length>0);
      const ready=new Map();
      const events=[{type,from:unit.uid,to:target.uid,facing:0},
        {type:'hit',kind:type==='attack'?'strike':'skill',from:unit.uid,to:target.uid,n:10}];
      const [action,hit]=A.vfx.effectsAt({units:[unit,target],events},4,ready);
      assert(action.release>0 && hit.delayedHit && hit.impact>=action.release);
      assert(A.vfx.aimDuration(events[0],unit)>action.release);
      const pose=age=>A.vfx.pose(unit,[{...action,to:target,age}],false);
      if(id==='reed'){
        assert.equal(pose(action.release).bow,3);
      } else {
        assert.deepEqual([.1,action.release*.56,action.release,action.release+1.2]
          .map(time=>pose(time).action?.phase),[0,1,2,3],id+' '+type);
        assert.equal(pose(action.release+2.6).action,null);
      }
    }
  }
  assert.equal(A.vfx.actionClip({id:'pike'},'attack').style,'bolt');
  assert.equal(A.vfx.actionClip({id:'pike'},'attack').shortBolt,true);
  assert.equal(A.vfx.actionClip({id:'shell'},'attack').shortBolt,true);
  assert.equal(A.vfx.actionClip({id:'kite'},'attack').shortBolt,undefined);
  assert.equal(A.vfx.actionClip({id:'flint'},'attack').style,'contact');
  assert.equal(A.vfx.actionClip({id:'cinder'},'attack').style,'arc');
});

test('hit reactions follow impact timing and keep fallback motion short', () => {
  const unit={uid:'defender',role:'Fighter',cx:10,cy:3};
  const from={uid:'shooter',role:'Ranger',cx:18,cy:3};
  const event={type:'hit',kind:'strike',to:unit.uid,from:from.uid,n:12};
  const impact=A.vfx.impactDelay(event,from);
  assert.equal(impact,3.2);
  const pose=(moment,full=true,reduced=false,edit={})=>A.vfx.pose(unit,[{
    event:{...event,...edit},age:impact+moment,impact,hitVector:[-2,0],
  }],reduced,full);
  assert.equal(pose(-.1).red,0);
  assert.deepEqual([.2,1.2,2.5].map(time=>pose(time).cel),[0,1,2]);
  assert(pose(1.2).x<0 && pose(1.2).lean<0 && pose(1.2).freeze);
  assert.equal(pose(3.6).cel,null);
  const fallback=pose(.2,false);
  assert(fallback.cel===null && fallback.freeze && fallback.red>0);
  assert(Math.abs(fallback.x)<Math.abs(pose(1.2).x));
  assert.equal(pose(1.5,false).red,0);
  const reduced=pose(.2,true,true);
  assert(reduced.cel===null && reduced.red>0 && reduced.x===0 && !reduced.freeze);
  assert.equal(pose(.2,true,false,{n:0,blocked:12}).red,0);
  assert.equal(pose(.2,true,false,{kind:'poison'}).cel,null);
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

test('enemy starts fit the mirrored zone and match preview and replay', () => {
  const party=A.DEPLOY_ZONE,enemy=A.deploymentZone('enemy');
  assert.equal(enemy.left,A.W-1-party.right);
  assert.equal(enemy.right,A.W-1-party.left);
  assert.equal(enemy.top,party.top);
  assert.equal(enemy.bottom,party.bottom);
  for(let seed=0;seed<30;seed++) for(const room of A.route(seed).flat()) {
    if(!['battle','elite','boss'].includes(room.type)) continue;
    const run={selected:room,difficulty:seed%3,mode:'prepare'};
    const spots=A.encounter(run).map(unit=>unit.spot);
    assert(spots.every(spot=>A.deployPoint(spot,'enemy')&&!A.deployPoint(spot)));
    assert.equal(new Set(spots.map(spot=>spot.join(','))).size,spots.length);
    const board=A.board(room.layout);
    assert(!spots.some(([x,y])=>[board.walls,board.hazards].some(cells=>cells.has(A.tileKey(Math.round(x),Math.round(y))))));
  }
  const p=A.newProfile();
  assert(A.start(p,0,1));
  assert(A.enter(p,A.available(p.run)[0].id));
  const planned=A.preview(p.run);
  assert(!A.runDeploy(p.run,'flint',enemy.left+.4,5));
  assert(A.begin(p));
  assert.deepEqual(A.simulate(p.run).frames[0].units,planned);
  const db=new Map(),driver={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  A.save(p,driver);
  assert.deepEqual(A.preview(A.load(driver).run),planned);
  const oldBattle={...p.run,bestiary:undefined,mirroredEnemyDeployment:false,selected:{...p.run.selected,layout:5}};
  assert.deepEqual(A.encounter(oldBattle).map(unit=>unit.spot),[[12,3],[8,9],[14,6]]);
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

test('all 56 hero kits execute in the sim', () => {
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
  assert(result.won&&A.finish(p,r.selected.id,result));
  const field=p.run.recent.battlefield;
  assert.equal(field.layout,r.selected.layout);
  assert(field.units.length>0);
  const survivors=result.frames.at(-1).units.filter(u=>u.side==='party'&&!u.echo&&u.hp>0);
  assert.deepEqual(field.units.map(u=>[u.id,u.x,u.y,u.hp]),survivors.map(u=>[u.id,u.x,u.y,u.hp]));
  const gold=p.gold;
  assert(!A.finish(p,r.selected.id,result));
  assert.equal(p.gold,gold);
  assert(A.save(p,driver));
  const cleared=A.load(driver);
  assert.equal(cleared.run.mode,'reward');
  assert.deepEqual(cleared.run.recent.battlefield,field);
  assert(!A.finish(cleared,r.selected.id,result));
  assert.equal(cleared.gold,gold);
});

test('every hero has its own tree of stats, passives and ability changes, ending in a capstone choice', () => {
  const names=new Set();
  for(const hero of Object.values(A.HEROES)) {
    const tree=A.TREES[hero.id],ids=tree.map(n=>n.id);
    for(const id of ['b1','b2','b3','b4','a1','a2','c1','c2']) assert(ids.includes(id),hero.id+' '+id);
    assert(tree.every(perk=>perk.text && !/undefined|NaN/.test(perk.text)),hero.id);
    tree.forEach(perk=>names.add(perk.name));
    // Ability upgrades change the kit (or its passive for passive-only heroes).
    const before=JSON.stringify(A.kit(hero)),after=JSON.stringify(A.kit(hero,['a1']));
    assert.notEqual(before,after,hero.id+' a1 changes nothing');
    const p=A.newProfile();
    p.heroes[hero.id]=true;
    assert(!A.learn(p,hero.id,'b1'));
    p.heroGrowth[hero.id]={xp:A.heroXPAt(2),talents:[]};
    assert(A.learn(p,hero.id,'b1'));
    assert(!A.learn(p,hero.id,'a1'));
    p.heroGrowth[hero.id].xp=A.heroXPMax;
    assert(!A.learn(p,hero.id,'c1'));
    for(const id of ['a1','b2','a2','b3','b4','c2']) assert(A.learn(p,hero.id,id),hero.id+' '+id);
    assert(!A.learn(p,hero.id,'c1'),'capstones are exclusive');
    assert.equal(A.heroProgress(p,hero.id).points,0);
    assert.deepEqual(A.validTalents(hero.id,A.heroXPMax,['b1','a1','b2','a2','b3','b4','c1','c2']).filter(id=>id[0]==='c'),['c1']);
  }
  assert(names.size>=56*7);
});

test('the Necromancerâ€™s choices decide what it raises, and raised dead fight for the party', () => {
  const necro=A.HEROES.necro;
  assert.equal(A.kit(necro).raiseKind,'skeleton');
  assert.equal(A.kit(necro,['a1x']).raiseKind,'archer');
  assert.equal(A.kit(necro,['a1x','c1']).raiseKind,'colossus');
  assert.equal(A.kit(necro,['a1x']).hooks[0].steps[0][2],'archer');
  assert.deepEqual(A.validTalents('necro',A.heroXPMax,['b1','a1','a1x']),['b1','a1']);
  const p=A.newProfile();
  p.heroes.necro=true;
  assert(A.assignParty(p,2,'necro'));
  const run=startBattle(5,0,p).run,record=A.simulate(run);
  const raised=record.frames.flatMap(f=>f.units).filter(u=>u.look&&u.side==='party');
  assert(raised.length>0 && raised.every(u=>u.id==='skeleton'));
});

test('passives fire: stances switch, dolls return once, and the Goblin King raises room gold', () => {
  const run=(ids,seed=3)=>{
    const p=A.newProfile();
    ids.forEach((id,i)=>{p.heroes[id]=true;A.assignParty(p,i,id);});
    return startBattle(seed,1,p);
  };
  const sword=run(['gravesteel','wren','reed','moss']),rec=A.simulate(sword.run);
  const forms=new Set(rec.frames.map(f=>f.units.find(u=>u.id==='gravesteel').stance));
  assert(forms.has('guard') && forms.has('edge'));
  const brawler=run(['flint','yarrow','reed','moss']);
  assert(A.simulate(brawler.run).frames.flatMap(f=>f.events).some(e=>e.type==='passive'&&e.name==='Haymaker'));
  // Find fights where Dolly takes a lethal hit: she returns exactly once, at half HP.
  let returned=0;
  for(let seed=1;seed<=12;seed++) {
    const dolly=run(['dolly','wren','reed','moss'],seed);
    dolly.run.party[0].hp=1;
    const rec=A.simulate(dolly.run),events=rec.frames.flatMap(f=>f.events);
    const back=events.filter(e=>e.type==='heal'&&e.from==='p0'&&e.to==='p0'&&e.n>100);
    assert(back.length<=1);
    if(back.length) {returned++;assert.equal(back[0].n,Math.round(rec.frames[0].units[0].max*.5));}
  }
  assert(returned>0);
  const plain=startBattle(4,1),king=run(['goblinking','wren','reed','moss'],4);
  king.run.selected=plain.run.selected;
  const won={won:true,hp:{}};
  A.finish(plain,plain.run.selected.id,{...won,hp:Object.fromEntries(plain.run.party.map(h=>[h.id,h.hp]))});
  A.finish(king,king.run.selected.id,{...won,hp:Object.fromEntries(king.run.party.map(h=>[h.id,h.hp]))});
  assert(Math.abs(king.run.recent.gold-plain.run.recent.gold*1.25)<=1);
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
  assert.equal(r.recent.heroLevels.length,0);
  assert.equal(A.heroProgress(p,'flint').level,1);
  assert.equal(A.heroProgress(p,'moss').xp,30);
  assert.equal(A.heroProgress(p,'cinder').xp,0);
  p.heroGrowth.flint.xp=A.heroXPAt(2);
  const capOf=()=>A.stats(A.HEROES.flint,flint.gear,flint.talents,r.relic).hp;
  flint.hp=Math.floor(capOf()*.75);
  const hp=flint.hp, plate=flint.gear[0], before=capOf();
  const gearOwner=A.equipOwner(p,gear.id);
  assert(A.equip(p,'flint',gear.id));
  assert(flint.gear.includes(gear.id));
  assert(!r.party.find(h=>h.id===gearOwner).gear.includes(gear.id));
  const afterSwap=Math.round(hp*capOf()/before);
  assert.equal(flint.hp,afterSwap);
  // Swapping the original armor back restores the same HP: gear changes never cost HP.
  assert(A.equip(p,'flint',plate));
  assert.equal(flint.hp,hp);
  assert(A.equip(p,'flint',gear.id));
  const swapped=flint.hp, swappedCap=capOf();
  assert(A.learn(p,'flint','b1'));
  assert(flint.talents.includes('b1'));
  assert.equal(flint.hp,Math.round(swapped*capOf()/swappedCap));
  p.relics.moss=true;
  assert(A.equipRelic(p,'moss'));
  assert(A.equipRelic(p,null));
  assert(Math.abs(flint.hp-Math.round(swapped*capOf()/swappedCap))<=1);
  const cap=capOf();
  flint.hp=Math.floor(cap/2);
  const hurt=flint.hp;
  assert(A.assignParty(p,0,'cinder'));
  assert.deepEqual(r.party[0].spot,flint.spot);
  assert(r.party[0].hp<=A.stats(A.HEROES.cinder,r.party[0].gear,[],r.relic).hp/2);
  assert.equal(r.reserve.flint,hurt);
  assert(A.assignParty(p,0,'flint'));
  assert.equal(r.party[0].hp,hurt);
  assert(A.setPlan(p,'flint','break'));
  assert.equal(r.party[0].plan,'break');
  p.packs.armory=1;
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

test('old Wayfarer saves keep their expedition, wounds and other relics', () => {
  const p=A.newProfile();
  assert(A.start(p,0,53));
  p.relics={wayfarer:true,hearth:true};
  p.relic=p.run.relic='wayfarer';
  const caps=p.run.party.map(member=>A.runMaxHP(p.run,member));
  p.run.party.forEach((member,index)=>{
    member.hp=Math.round((caps[index]+16*A.VITALITY)*.5);
  });
  p.run.party[1].hp=0;
  for(const mode of ['map','battle']) {
    p.run.mode=mode;
    p.run.selected=mode==='battle'?A.available(p.run)[0]:null;
    const loaded=A.load({getItem:()=>JSON.stringify(p)});
    assert.deepEqual(loaded.relics,{hearth:true});
    assert.equal(loaded.relic,null);
    assert.equal(loaded.run.relic,null);
    assert.equal(loaded.run.mode,mode);
    assert.deepEqual(loaded.run.party.map(member=>member.hp),caps.map((hp,index)=>index===1?0:Math.round(hp*.5)));
  }
});

test('one relic affects every hero, survives a reload, and new ones drop after elites', () => {
  const p=A.newProfile(),eliteOdds=A.ELITE_RELIC;
  assert.deepEqual(p.relics,{});
  assert.equal(p.relic,null);
  assert(!A.equipRelic(p,'wayfarer'));
  assert(!A.equipRelic(p,'hearth'));
  assert(!A.equipRelic(p,'constructor'));
  p.relics.moss=true;
  assert(A.equipRelic(p,'moss'));
  assert(A.start(p,0,7));
  assert.equal(p.run.relic,'moss');
  for(const h of p.run.party) {
    assert.equal(h.hp,A.stats(A.HEROES[h.id],h.gear,h.talents,'moss').hp);
    assert(h.hp>A.stats(A.HEROES[h.id],h.gear,h.talents).hp);
  }
  p.relics.hearth=true;
  assert(A.equipRelic(p,'hearth'));
  assert.equal(p.run.relic,'hearth');
  for(const h of p.run.party) assert.equal(h.hp,A.stats(A.HEROES[h.id],h.gear,h.talents).hp);
  p.run.floor=p.run.rooms.findIndex(layer=>layer.every(room=>room.type==='elite'));
  const room=A.available(p.run)[0];
  assert(A.enter(p,room.id));
  assert(A.begin(p));
  assert(!A.equipRelic(p,null));
  const simulation=A.simulate(p.run),units=simulation.frames[0].units;
  assert(units.filter(u=>u.side==='party').every(u=>u.shield===22));
  assert(units.filter(u=>u.side==='enemy').every(u=>u.shield===0));
  const won={won:true,hp:Object.fromEntries(p.run.party.map(h=>[h.id,h.hp]))};
  A.ELITE_RELIC=1;
  assert(A.finish(p,room.id,won));
  A.ELITE_RELIC=eliteOdds;
  assert(!A.finish(p,room.id,won));
  const options=p.run.recent.relicOptions;
  assert.equal(options.length,3);
  assert(options.every(id=>!p.relics[id]));
  assert(!A.chooseRelic(p,'wayfarer'));
  const drop=options[1];
  const db=new Map(),driver={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  A.save(p,driver);
  assert.deepEqual(A.load(driver).run.recent.relicOptions,options);
  assert(A.chooseRelic(p,drop));
  assert(!A.chooseRelic(p,options[0]));
  assert(!A.relicPending(p));
  assert(drop!=='wayfarer' && drop!=='hearth' && drop!=='moss' && p.relics[drop] && !p.relics[options[0]]);
  assert.equal(p.run.recent.relic,drop);
  assert.deepEqual(p.run.relicDrops,[drop]);
  const loaded=A.load({getItem:()=>JSON.stringify(p)});
  assert.equal(loaded.relic,'hearth');
  assert.equal(loaded.run.relic,'hearth');
  assert.deepEqual(loaded.relics,p.relics);
  assert.deepEqual(loaded.run.relicDrops,[drop]);
});

test('Pack Shops appear on the route, stock unlocked packs, and persist purchases and a single paid reroll', () => {
  const p=A.newProfile(),reload=profile=>A.load({getItem:()=>JSON.stringify(profile)});
  p.gold=1250;
  assert(!A.buy(p,'vanguard')&&!A.buyShopOffer(p,'gear','g0_0')&&!A.rerollShop(p));
  for(let seed=1;seed<=25;seed++) {
    const route=A.route(seed);
    const shops=route.flat().filter(room=>room.type==='shop');
    assert.equal(shops.length,2);
    assert(route[shops[0].floor].some(room=>room.type==='battle'));
    assert(route[shops[1].floor].some(room=>room.type==='camp'));
  }
  const legacy=A.newProfile();
  assert(A.start(legacy,0,10));
  giveLegacyRoutes(legacy.run);
  for(const room of legacy.run.rooms.flat()) if(room.type==='shop') room.type='battle';
  legacy.run.floor=1;
  const midFight=A.available(legacy.run).find(room=>room.type==='battle');
  assert(A.enter(legacy,midFight.id)&&A.begin(legacy));
  const continued=reload(legacy);
  assert.equal(continued.run.selected.type,'battle');
  assert.deepEqual(continued.run.rooms[1],legacy.run.rooms[1]);
  assert(continued.run.rooms[5].some(room=>room.type==='shop'));

  const room=enterShop(p,1),initial=A.shopStock(p),startGold=p.gold;
  assert([1,2].includes(room.floor));
  assert(!A.buy(p,'arcana'));
  assert(A.buy(p,'vanguard'));
  assert.equal(p.gold,startGold-A.packPrice(p,'vanguard'));
  assert.equal(p.packs.vanguard,1);
  assert.equal(initial.packs.vanguard,2);
  assert(!A.buy(p,'vanguard-rare'));
  assert(A.buy(p,'vanguard')&&A.buy(p,'vanguard'));
  assert.equal(initial.packs.vanguard,0);
  const soldOutGold=p.gold;
  assert(!A.buy(p,'vanguard'));
  assert.equal(p.gold,soldOutGold);
  const {offers}=initial;
  const boughtGold=p.gold;
  assert(A.buyShopOffer(p,'gear',offers.gear));
  assert.equal(p.gold,boughtGold-A.shopPrice('gear',offers.gear));
  assert(p.gear[offers.gear]&&!A.buyShopOffer(p,'gear',offers.gear));
  assert(A.buyShopOffer(p,'boost',offers.boost));
  assert.deepEqual(p.run.boosts.stash,[offers.boost]);
  assert(A.buyShopOffer(p,'relic',offers.relic));
  assert(p.relics[offers.relic]&&A.activeRelics(p.run).includes(offers.relic));
  const q=reload(p);
  assert.deepEqual(A.shopStock(q),initial);
  assert.deepEqual(q.run.boosts.stash,[offers.boost]);
  assert(A.activeRelics(q.run).includes(offers.relic));
  assert(!A.buyShopOffer(q,'gear',offers.gear));
  const beforeReroll=q.gold;
  q.gold=A.SHOP_REROLL_COST-1;
  assert(!A.rerollShop(q)&&!A.buy(q,'vanguard'));
  assert.deepEqual(A.shopStock(q),initial);
  q.gold=beforeReroll;
  assert(A.rerollShop(q));
  assert.equal(q.gold,beforeReroll-A.SHOP_REROLL_COST);
  const restocked=A.shopStock(q);
  assert.equal(Object.values(restocked.packs).reduce((sum,count)=>sum+count,0),3);
  const oldShop=structuredClone(q);
  delete oldShop.run.shop.packs;
  const migrated=A.shopStock(reload(oldShop));
  assert.deepEqual(migrated,restocked);
  for(const kind of ['gear','boost','relic']) assert.notEqual(restocked.offers[kind],offers[kind]);
  assert.deepEqual(restocked.sold,[]);
  const restored=reload(q),beforeLeave=restored.gold;
  assert.deepEqual(A.shopStock(restored),restocked);
  assert(!A.rerollShop(restored)&&!A.buyShopOffer(restored,'gear',offers.gear));
  assert(A.utility(restored,'leave'));
  assert.equal(restored.gold,beforeLeave);
  assert(restored.run.visits.includes(room.id)&&restored.run.floor===room.floor+1);
  assert(!A.shopStock(restored)&&!A.buy(restored,'vanguard'));
  assert(A.open(restored,'vanguard',()=>0));
  restored.run.mode='map';
  restored.run.floor=restored.run.rooms.flat().filter(room=>room.type==='shop').at(-1).floor;restored.run.lane=-1;
  const later=A.available(restored.run).find(node=>node.type==='shop');
  assert(A.enter(restored,later.id));
  assert(A.rerollShop(restored));
});

test('random shop stock favors Standard packs and improves on later floors', () => {
  const sample=[[0,0,0],[0,0,0]];
  for(let seed=1;seed<=160;seed++) for(const i of [0,1]) {
    const p=A.newProfile();
    assert(A.start(p,0,seed));
    const shop=p.run.rooms.flat().filter(room=>room.type==='shop')[i];
    p.run.floor=shop.floor;
    assert(A.enter(p,shop.id));
    const {packs}=A.shopStock(p);
    assert.equal(Object.values(packs).reduce((sum,count)=>sum+count,0),3);
    for(const [id,count] of Object.entries(packs)) {
      assert(A.packUnlocked(p,id)&&!A.PACKS[id].starter);
      sample[i][A.PACKS[id].tier||0]+=count;
    }
  }
  for(const [standard,rare,superRare] of sample) assert(standard>rare&&rare>superRare&&superRare>0);
  assert(sample[1][1]>sample[0][1]&&sample[1][2]>sample[0][2]);
});

test('a chest offers equipment, a relic, and sometimes a boost, and pays only the selected card', () => {
  const reload=p=>A.load({getItem:()=>JSON.stringify(p)});
  function enterChest(ownGear=false) {
    const p=A.newProfile();
    if(ownGear) for(const id of Object.keys(A.GEAR)) p.gear[id]=true;
    assert(A.start(p,0,46));
    const r=p.run,room=r.rooms.flat().find(node=>node.type==='treasure');r.floor=room.floor;
    assert(A.enter(p,room.id));
    return p;
  }
  const profile=enterChest(),run=profile.run,tiers=new Set();
  let bonuses=0,bonusSeed=null,plainSeed=null;
  for(let seed=1;seed<301;seed++) {
    const chest=A.rollChest({...run,selected:{...run.selected,seed}},profile.gear,profile.relics);
    tiers.add(A.GEAR[chest.gear].rarity);
    assert(A.RELICS[chest.relic]);
    if(chest.boost) {assert(A.BOOST_CARDS[chest.boost]);bonuses++;bonusSeed??=seed;}
    else plainSeed??=seed;
  }
  assert.equal(tiers.size,4);
  assert(bonuses>45&&bonuses<130);

  for(const kind of ['gear','relic','boost']) {
    const p=enterChest(),r=p.run;r.selected.seed=bonusSeed;
    const loot=A.rollChest(r,p.gear,p.relics),gearCount=Object.keys(p.gear).length;
    assert(A.utility(p,'open'));
    assert.deepEqual(r.recent.chest,{...loot,chooseOne:true,shards:0,viewed:false});
    assert.equal(Object.keys(p.gear).length,gearCount);
    assert.deepEqual(r.foundRelics,[]);
    assert.deepEqual(r.boosts.stash,[]);
    assert.equal(p.relics[loot.relic],undefined);
    assert.equal(r.recent.packs.length,0);
    assert(!A.utility(p,'open'));

    const loaded=reload(p),lr=loaded.run;
    assert.deepEqual(lr.recent.chest,r.recent.chest);
    assert(!A.pickChestReward(loaded,'invalid'));
    assert(A.pickChestReward(loaded,kind));
    assert(lr.recent.chest.viewed);
    assert.equal(Object.keys(loaded.gear).length,gearCount+(kind==='gear'?1:0));
    assert.equal(loaded.relics[loot.relic],kind==='relic'?true:undefined);
    assert.deepEqual(A.activeRelics(lr),kind==='relic'?[loot.relic]:[]);
    assert.deepEqual(lr.boosts.stash,kind==='boost'?[loot.boost]:[]);
    const claimed=reload(loaded),state=JSON.stringify(claimed);
    assert(!A.pickChestReward(claimed,kind));
    assert(!A.pickChestReward(claimed,kind==='gear'?'relic':'gear'));
    assert.equal(JSON.stringify(claimed),state);
  }
  const duplicate=enterChest(true);duplicate.run.selected.seed=plainSeed;
  assert(A.utility(duplicate,'open'));
  assert(!A.pickChestReward(duplicate,'boost'));
  const gear=A.GEAR[duplicate.run.recent.chest.gear],before=duplicate.shards;
  assert(A.pickChestReward(duplicate,'gear'));
  assert.equal(duplicate.shards-before,A.RARITIES[gear.rarity].shards);

  const legacy=enterChest();legacy.run.selected.seed=bonusSeed;
  assert(A.utility(legacy,'open'));
  const chest=legacy.run.recent.chest;
  delete chest.chooseOne;
  legacy.gear[chest.gear]=legacy.relics[chest.relic]=true;
  legacy.run.foundRelics.push(chest.relic);
  legacy.run.boosts.stash.push(chest.boost);
  const restored=reload(legacy);
  assert.strictEqual(restored.run.recent.chest.chooseOne,false);
  assert(A.pickChestReward(restored,'boost'));
  assert.deepEqual(restored.run.boosts.stash,[chest.boost]);
  assert(!A.pickChestReward(restored,'gear'));
});

test('expedition relics stack and elemental damage follows the matching attack animation', () => {
  const p=startBattle(15),r=p.run;
  const baseline=A.preview(r);
  r.relic='hearth';
  r.foundRelics=['hearth','coalfang','hoarfang','spark','chalk'];
  assert.equal(A.activeRelics(r).filter(id=>id==='hearth').length,1);
  assert.equal(A.preview(r)[0].shield,baseline[0].shield+22);
  const record=A.simulate(r);
  const events=record.frames.flatMap(frame=>frame.events);
  assert(events.some(e=>e.type==='status'&&e.status==='mark'&&e.to.startsWith('e')));
  assert(events.some(e=>e.kind==='relic'&&e.element==='frost'&&e.n>0));
  const frame=record.frames.find(frame=>frame.events.some(e=>e.kind==='relic'&&e.element==='fire'&&e.n>0));
  const fire=frame.events.find(e=>e.kind==='relic'&&e.element==='fire'&&e.n>0);
  const effects=A.vfx.effectsAt(frame,frame.tick,new Map());
  const actual=effects.find(item=>item.event===fire);
  const physical=effects.find(item=>item.event.from===fire.from&&item.event.type==='hit'&&item.event.kind==='strike');
  assert(physical);
  assert.equal(actual.impact,physical.impact);
  assert(A.combatAudio.cues(actual,frame.units.find(u=>u.uid===fire.from),frame.units.find(u=>u.uid===fire.to))
    .some(cue=>cue.variant?.family==='fire'));
});

test('relics modify camp healing and room gold without changing the keepsake', () => {
  const p=A.newProfile();
  assert(A.start(p,0,18));
  const r=p.run;r.floor=r.rooms.findIndex(layer=>layer.some(room=>room.type==='camp'));
  const campFloor=r.floor;
  r.foundRelics=['pillow','levy'];
  assert(A.enter(p,A.available(r).find(room=>room.type==='camp').id));
  for(const hero of r.party) hero.hp=1;
  const oldGold=p.gold;
  assert(A.utility(p,'heal'));
  assert.equal(p.relic,null);
  assert.equal(p.gold-oldGold,10+campFloor*2+8);
  for(const hero of r.party) assert.equal(hero.hp,1+Math.ceil(A.runMaxHP(r,hero)*.78));
});

// Plays a whole expedition, spending skill points as they arrive and resting when the party is hurt.
function expedition(seed,difficulty,p=A.newProfile()) {
  if(difficulty) p.xp=A.xpAt(A.DIFFICULTY[difficulty].level);
  assert(A.start(p,difficulty,seed));
  const r=p.run;
  while(r.mode==='map') {
    for(const id of p.party) for(const perk of A.TREES[id]) A.learn(p,id,perk.id);
    const share=r.party.reduce((sum,h)=>sum+h.hp/A.stats(A.HEROES[h.id],h.gear,h.talents,r.relic).hp,0)/4;
    const available=A.available(r);
    const order=share<.55?['camp','treasure','event','battle']:['treasure','battle','event','camp'];
    const chosen=order.map(type=>available.find(node=>node.type===type)).find(Boolean)||available[0];
    assert(A.enter(p,chosen.id));
    if(r.mode==='event') {
      assert(A.utility(p,{camp:share<.7?'heal':'train',treasure:'open',event:share<.6?'leave':'offer',shop:'leave'}[chosen.type]));
      if(r.recent.chest) assert(A.pickChestReward(p,'relic'));
    } else {
      do {
        if(r.mode==='retry') {
          assert(A.openCombatPack(p));
          assert(A.pickCombatReward(p,A.combatPack(p).pulls[0]));
          A.combatPack(p).viewed=true;
          assert(A.retryRoom(p));
        }
        assert(A.begin(p));
        assert(A.finish(p,chosen.id,A.simulate(r)));
      } while(r.mode==='retry');
    }
    if(r.mode==='reward') r.mode='map';
    if(r.mode==='loss') {
      assert(A.openCombatPack(p));
      assert(A.pickCombatReward(p,A.combatPack(p).pulls[0]));
      A.combatPack(p).viewed=true;
      assert(A.continueAfterLoss(p));
    }
  }
  return p;
}
const maxedStarters=()=>{
  const p=A.newProfile();
  for(const id of p.party) p.heroGrowth[id]={xp:A.heroXPMax,talents:[]};
  return p;
};

test('eight-room campaign can end in victory or defeat, and harder runs pay more', () => {
  const wins0=Array.from({length:30},(_,i)=>expedition(i+1,0)).filter(p=>p.run.won);
  const veteran=Array.from({length:30},(_,i)=>expedition(i+1,1,maxedStarters())).filter(p=>p.run.won);
  const nightmare=Array.from({length:30},(_,i)=>expedition(i+1,2,maxedStarters())).filter(p=>p.run.won);
  // Delver should be clearable with the free commons; Nightmare remains harder than Veteran.
  assert(wins0.length>=15);
  const failed=expedition(41,0);
  assert.equal(failed.run.mode,'end');
  assert(!failed.run.won&&failed.wins===0&&A.lives(failed.run)===0);
  assert(veteran.length>nightmare.length);
  assert(wins0.every(p=>p.wins===1 && p.beaten===1 && p.run.floor===8 && p.run.packs>=2));
  const losing=startBattle(2);
  losing.run.party.forEach((h,i)=>{h.hp=i===0?1:0;});
  const d=A.simulate(losing.run);
  assert.equal(d.won,false);
  assert(A.finish(losing,losing.run.selected.id,d));
  assert.equal(losing.gold,100);
  console.log('wins out of 30 Â· fresh starters Delver '+wins0.length+' Â· maxed starters Veteran '+veteran.length+' Â· Nightmare '+nightmare.length);
});

test('difficulties open after beating the one below or at the listed player level', () => {
  const p=A.newProfile();
  assert(A.unlocked(p,0) && !A.unlocked(p,1) && !A.unlocked(p,2));
  assert(!A.start(p,1,1));
  p.beaten=1;
  assert(A.unlocked(p,1) && !A.unlocked(p,2));
  p.beaten=0;p.xp=A.xpAt(A.DIFFICULTY[2].level);
  assert(A.unlocked(p,2));
  const legacy=A.load({getItem:key=>key===A.SAVE?JSON.stringify({version:1,wins:2}):null});
  assert.equal(legacy.beaten,2);
  assert(A.unlocked(legacy,2));
});

test('campfires and shrines trade one benefit against another', () => {
  const setup=type=>{
    const p=A.newProfile();
    assert(A.start(p,0,3));
    p.run.party.forEach(h=>{h.hp=Math.floor(A.stats(A.HEROES[h.id],h.gear,h.talents,p.run.relic).hp/2);});
    p.run.selected={...p.run.rooms[0][0],type};
    p.run.mode='event';
    return p;
  };
  const hp=p=>p.run.party.map(h=>h.hp);
  const rest=setup('camp'),before=hp(rest);
  assert(A.utility(rest,'heal'));
  assert(hp(rest).every((n,i)=>n>before[i]));
  const train=setup('camp');
  assert(A.utility(train,'train'));
  assert.deepEqual(hp(train),before);
  assert.equal(train.run.trained,1);
  const ward=setup('event');
  assert(A.utility(ward,'offer'));
  assert(hp(ward).every((n,i)=>n<before[i] && n>=1));
  assert.equal(ward.run.ward,A.ROOM_EFFECTS.ward);
  const herbs=setup('event');
  assert(A.utility(herbs,'leave'));
  assert(hp(herbs).every((n,i)=>n>before[i]));
});

test('corrupt saved routes are dropped or reset instead of crashing the game', () => {
  const p=A.newProfile();
  assert(A.start(p,0,9));
  assert(A.enter(p,A.available(p.run)[0].id));
  const store=value=>({getItem:key=>key===A.SAVE?JSON.stringify(value):null});
  const copy=()=>JSON.parse(JSON.stringify(p));
  const noSelection=copy();noSelection.run.selected=null;
  const loaded=A.load(store(noSelection));
  assert.equal(loaded.run.mode,'map');
  assert(A.available(loaded.run).length);
  const brokenFloor=copy();brokenFloor.run.rooms[2]='x';
  assert.equal(A.load(store(brokenFloor)).run,null);
  const badLayout=copy();badLayout.run.rooms[0][0].layout=99;
  assert.equal(A.load(store(badLayout)).run,null);
  const badLink=copy();badLink.run.rooms[0][0].next=[0,8];
  assert.equal(A.load(store(badLink)).run,null);
  const reward=copy();reward.run.mode='reward';delete reward.run.recent;
  assert.equal(A.load(store(reward)).run.mode,'map');
});

test('team synergies follow party roles and reach the battle', () => {
  assert.deepEqual(A.activeSynergies(['flint','wren','reed','moss']),['company']);
  assert.deepEqual(A.activeSynergies(['flint','briar','reed','moss']).sort(),['Tank']);
  assert.deepEqual(A.activeSynergies(['wren','boar','reed','cinder']),['Fighter']);
  assert.deepEqual(A.synergyStats(['wren','boar','reed','cinder'],'Ranger'),{});
  assert.deepEqual(A.synergyStats(['wren','boar','reed','cinder'],'Fighter'),A.SYNERGIES.Fighter.stats);
  const p=A.newProfile();
  p.heroes.briar=true;
  assert(A.assignParty(p,1,'briar'));
  assert(A.start(p,0,2));
  assert(A.enter(p,A.available(p.run)[0].id));
  const units=A.preview(p.run).filter(u=>u.side==='party');
  assert(units.every(u=>u.shield>=A.SYNERGIES.Tank.stats.opening));
});

test('shards study a hero for XP, and battle reports total each hero', () => {
  const p=A.newProfile();
  assert(!A.study(p,'flint'));
  p.shards=A.STUDY.cost*2;
  assert(A.study(p,'flint'));
  assert.equal(A.heroProgress(p,'flint').xp,A.STUDY.xp);
  assert.equal(p.shards,A.STUDY.cost);
  assert(!A.study(p,'cairn'));
  p.heroGrowth.flint.xp=A.heroXPMax;
  assert(!A.study(p,'flint'));
  const battle=startBattle(3),record=A.simulate(battle.run);
  const report=A.battleReport(record,battle.run);
  assert.equal(report.length,4);
  const dealt=record.frames.flatMap(f=>f.events).filter(e=>e.type==='hit'&&e.from?.startsWith('p')&&e.to.startsWith('e')).reduce((s,e)=>s+e.n,0);
  assert.equal(report.reduce((s,r)=>s+r.dealt,0),dealt);
  assert(report.some(r=>r.support>0));
  assert(A.finish(battle,battle.run.selected.id,record));
  assert.deepEqual(battle.run.report,report);
});

test('runs saved before the HP multiplier keep their share of HP', () => {
  const p=A.newProfile();
  assert(A.start(p,0,6));
  const old=JSON.parse(JSON.stringify(p));
  delete old.run.vitality;
  old.run.party.forEach(h=>{h.hp=Math.round(h.hp/A.VITALITY/2);});
  const loaded=A.load({getItem:key=>key===A.SAVE?JSON.stringify(old):null});
  loaded.run.party.forEach((h,i)=>assert(Math.abs(h.hp-p.run.party[i].hp/2)<=A.VITALITY));
  assert.equal(loaded.run.vitality,A.VITALITY);
  const again=A.load({getItem:key=>key===A.SAVE?JSON.stringify(loaded):null});
  assert.deepEqual(again.run.party.map(h=>h.hp),loaded.run.party.map(h=>h.hp));
});

test('combat packs grant only the selected card and restore pending and legacy packs', () => {
  const p=startBattle(15);
  const room=p.run.selected;
  const outcome={won:true,hp:Object.fromEntries(p.run.party.map(h=>[h.id,h.hp]))};
  assert(A.finish(p,room.id,outcome));
  assert(!A.finish(p,room.id,outcome));
  const pack=A.combatPack(p);
  assert.equal(pack.kind,'boost');
  assert.equal(new Set(pack.pulls).size,3);
  assert(!A.pickCombatReward(p,pack.pulls[0]));
  let saved;
  const storage={getItem:()=>saved,setItem:(_,value)=>{saved=value;}};
  assert(A.openCombatPack(p));
  assert.deepEqual(p.run.boosts.stash,[]);
  assert(A.save(p,storage));
  const restored=A.load(storage);
  assert.deepEqual(A.combatPack(restored).pulls,pack.pulls);
  assert(!A.openCombatPack(restored));
  assert(!A.pickCombatReward(restored,'invalid'));
  assert(A.pickCombatReward(restored,pack.pulls[1]));
  assert(!A.pickCombatReward(restored,pack.pulls[0]));
  assert.deepEqual(restored.run.boosts.stash,[pack.pulls[1]]);
  assert(A.save(restored,storage));
  const opened=A.load(storage);
  assert.equal(A.combatPack(opened).viewed,false);
  assert(!A.openCombatPack(opened));
  assert(!A.pickCombatReward(opened,pack.pulls[2]));
  assert.deepEqual(opened.run.boosts.stash,[pack.pulls[1]]);

  const oldPack=A.combatPack(opened);
  delete oldPack.chooseOne;
  delete oldPack.chosen;
  opened.run.boosts.stash=[...pack.pulls];
  assert(A.save(opened,storage));
  const legacy=A.load(storage);
  assert.equal(A.combatPack(legacy).chooseOne,false);
  assert(!A.pickCombatReward(legacy,pack.pulls[0]));
  assert.deepEqual(legacy.run.boosts.stash,pack.pulls);

  const loss=startBattle(15);
  assert(A.finish(loss,loss.run.selected.id,{won:false}));
  const equipment=A.combatPack(loss);
  assert.equal(equipment.kind,'gear');
  assert.equal(new Set(equipment.pulls).size,3);
  const duplicate=equipment.pulls[0];
  loss.gear[duplicate]=true;
  const gear={...loss.gear},shards=loss.shards;
  assert(A.openCombatPack(loss));
  assert.equal(loss.shards,shards);
  assert.deepEqual(loss.gear,gear);
  assert(A.pickCombatReward(loss,duplicate));
  assert.deepEqual(loss.gear,gear);
  assert.deepEqual(equipment.duplicates,[duplicate]);
  assert.equal(loss.shards,shards+A.RARITIES[A.GEAR[duplicate].rarity].shards);
  assert(!A.pickCombatReward(loss,equipment.pulls[1]));
  assert(A.save(loss,storage));
  assert.deepEqual(A.combatPack(A.load(storage)).duplicates,equipment.duplicates);
  assert.equal(A.rollCombatPack({id:'7-1',type:'boss',floor:7,seed:5},true).kind,'gear');
});

test('run boosts preserve wounds and benched heroes, and alter the actual combat replay', () => {
  const p=startBattle(1),run=p.run;
  run.mode='prepare';
  const hero=run.party.find(h=>h.id==='reed');
  const ref=A.runMaxHP(run,hero);
  hero.hp=Math.floor(ref/2);
  run.boosts.stash=['glass','pace','vital','reckless','focus','ritual'];
  assert(!A.applyBoost(p,0,'nonmember'));
  for(let i=0;i<6;i++)assert(A.applyBoost(p,0,hero.id));
  assert.equal(A.runMaxHP(run,hero),ref-63);
  assert(Math.abs(hero.hp/A.runMaxHP(run,hero)-.5)<.01);
  const boosted=A.stats(A.HEROES.reed,hero.gear,hero.talents,null,A.boostStats(run,hero.id));
  const base=A.stats(A.HEROES.reed,hero.gear,hero.talents);
  assert(boosted.move<base.move&&boosted.power>base.power);
  assert.equal(boosted.crit,45);
  assert.equal(boosted.critPower,195);
  const preview=A.simulate(run);
  assert(preview.frames.some(frame=>frame.events.some(event=>event.type==='hit'&&event.critical)));
  assert(preview.frames[0].units.find(unit=>unit.id==='reed').resource.cost<A.HEROES.reed.resource.cost);
  p.heroes.ox=true;
  assert(A.assignParty(p,run.party.indexOf(hero),'ox'));
  assert.equal(A.boostStats(run,'reed').power,10);
  assert(A.assignParty(p,p.party.indexOf('ox'),'reed'));
  assert.equal(A.runMaxHP(run,run.party.find(h=>h.id==='reed')),ref-63);
  const saved={value:null,getItem(){return this.value;},setItem(_,value){this.value=value;}};
  assert(A.save(p,saved));
  assert.deepEqual(A.load(saved).run.boosts,run.boosts);
  A.endRun(p);
  assert.equal(A.boostStats(p.run,'reed').power,undefined);
  const stats=new Set(Object.values(A.BOOST_CARDS).flatMap(card=>Object.keys(card.stats)));
  assert.deepEqual(stats,new Set(Object.keys(A.BOOST_LABELS)));
});

test('losses leave marked rooms and advance the route until the third loss', () => {
  let p=startBattle(2);
  p.run.party[0].hp=42;
  const health=p.run.party.map(hero=>hero.hp),gold=p.gold,xp=p.xp;
  const storage={value:null,getItem(){return this.value;},setItem(_,value){this.value=value;}};
  const losses=[];

  for(let left=2;left>=0;left--) {
    const room=p.run.selected;
    losses.push(room.id);
    assert(A.finish(p,room.id,{won:false,hp:{}}));
    assert.equal(A.lives(p.run),left);
    assert.equal(p.run.mode,left?'loss':'end');
    assert.equal(p.run.floor,room.floor+1);
    assert.equal(p.run.lane,room.lane);
    assert.deepEqual(p.run.losses,losses);
    assert.equal(p.run.visits.at(-1),room.id);
    assert.equal(p.gold,gold);
    assert.equal(p.xp,xp);
    assert.deepEqual(p.run.party.map(hero=>hero.hp),health);
    assert(!A.finish(p,room.id,{won:false}));
    assert(!A.continueAfterLoss(p));
    assert(A.save(p,storage));
    p=A.load(storage);
    assert.equal(A.lives(p.run),left);
    assert.deepEqual(p.run.losses,losses);
    assert.equal(p.run.selected.id,room.id);
    assert(A.openCombatPack(p));
    assert(A.pickCombatReward(p,A.combatPack(p).pulls[0]));
    A.combatPack(p).viewed=true;
    if(left) {
      assert(A.continueAfterLoss(p));
      const next=A.available(p.run).find(node=>node.type==='battle');
      assert(next,'the fixture takes a battle on the next floor');
      assert.equal(next.floor,room.floor+1);
      assert(A.enter(p,next.id));
      assert(A.begin(p));
    } else assert(!A.continueAfterLoss(p));
  }
  assert.equal(p.run.packs,3);
  A.endRun(p);
  assert(A.start(p,0,15));
  assert.equal(A.lives(p.run),3);
  assert.deepEqual(p.run.losses,[]);
});

test('a saved pending retry from the previous version becomes a marked loss', () => {
  const p=startBattle(15),room=p.run.selected;
  p.run.mode='retry';p.run.lives=2;p.run.won=false;p.run.packs=1;
  p.run.recent={combatPack:A.rollCombatPack(room,false)};
  delete p.run.losses;
  const resumed=A.load({getItem:()=>JSON.stringify(p)});
  assert.equal(resumed.run.mode,'loss');
  assert.equal(resumed.run.floor,1);
  assert.equal(A.lives(resumed.run),2);
  assert.deepEqual(resumed.run.losses,[room.id]);
  assert.deepEqual(A.combatPack(resumed).pulls,p.run.recent.combatPack.pulls);
});

test('a player can retry the final boss until they run out of lives', () => {
  const p=startBattle(15),run=p.run;
  run.floor=7;
  run.selected=run.rooms[7][0];
  const boss=run.selected;
  assert(A.finish(p,boss.id,{won:false}));
  assert.equal(run.mode,'retry');
  assert.equal(run.floor,7);
  assert.equal(A.lives(run),2);
  assert(A.openCombatPack(p));
  assert(A.pickCombatReward(p,A.combatPack(p).pulls[0]));
  A.combatPack(p).viewed=true;
  assert(A.retryRoom(p));
  assert(A.begin(p));
  assert(A.finish(p,boss.id,{won:true,hp:Object.fromEntries(run.party.map(h=>[h.id,h.hp]))}));
  assert.equal(run.mode,'end');
  assert.equal(run.won,true);
  assert.equal(A.lives(run),2);
});
