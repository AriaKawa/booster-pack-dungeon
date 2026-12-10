// Persistence, packs, party equipment and route progression.
(function (A) {
  A.SAVE = 'booster-pack-dungeon-party-v1';
  const CLASSIC = 'booster-pack-dungeon-save-v1';
  const MAX_PARTY = 4;
  A.MAX_LIVES=3;
  A.lives=run=>Number.isInteger(run?.lives)?Math.min(A.MAX_LIVES,Math.max(0,run.lives)):
    run?.mode==='end'&&!run.won?0:A.MAX_LIVES;
  const OLD_DEPLOY = [[2,3],[3,5],[1,7],[1,3]];
  const emptyAcquisitions=()=>({hero:{},gear:{},pack:{}});
  const safeInt = (n, max=1000000) => Number.isFinite(n) ? Math.min(max, Math.max(0, Math.floor(n))) : 0;

  A.rng = function (seed) {
    return () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  A.select = (list, random) => list[Math.floor(random() * list.length)];
  A.shuffle = (list, random) => {
    const mixed=[...list];
    for(let i=mixed.length-1;i>0;i--) {
      const j=Math.floor(random()*(i+1));
      [mixed[i],mixed[j]]=[mixed[j],mixed[i]];
    }
    return mixed;
  };
  A.xpAt = (level) => Math.floor((level - 1) * (75 + 15 * (level - 1)));
  A.level = (p) => {
    let level=1;
    while (p.xp >= A.xpAt(level+1)) level++;
    return level;
  };
  A.DISPLAY_RANGE={brightness:[70,130],contrast:[75,135]};
  A.displayValue=(key,value)=>{
    const [min,max]=A.DISPLAY_RANGE[key];
    return Number.isFinite(value)?Math.max(min,Math.min(max,Math.round(value))):100;
  };
  A.newProfile = (settings={}) => ({
    version:1, gold:100, xp:0, shards:0, wins:0, beaten:0, packed:0, cleared:0,
    heroes:Object.fromEntries(A.STARTERS.map(id=>[id,true])),
    starters:Object.fromEntries(A.STARTERS.map(id=>[id,true])), starterHero:A.STARTERS[0],
    gear:{g0_0:true,g5_0:true,g9_0:true},
    equips:{wren:{Weapon:'g0_0'},flint:{Armor:'g5_0'},moss:{Charm:'g9_0'}},
    party:A.STARTERS.slice(0,MAX_PARTY), formation:{}, plans:{}, heroGrowth:{},
    packs:Object.fromEntries(Object.keys(A.PACKS).map(id=>[id,0])),
    camp:[], campFocus:null, pity:{hero:0,gear:0}, acquired:emptyAcquisitions(),
    relics:{}, relic:null,
    settings:{muted:!!settings.muted,music:settings.music!==false,quick:!!(settings.quick??settings.quickReveal),
      partyDetailed:settings.partyDetailed===true,
      speed:[1,2,4].includes(settings.speed)?settings.speed:1,
      brightness:A.displayValue('brightness',settings.brightness),contrast:A.displayValue('contrast',settings.contrast),crt:settings.crt===true},
    run:null, reveal:null, draft:null,
  });

  A.canManage=p=>p.run?.mode!=='battle';
  A.unlocked=(p,i)=>!!A.DIFFICULTY[i] && (i===0 || p.beaten>=i || A.level(p)>=A.DIFFICULTY[i].level);

  // A saved route must be the eight-floor shape A.route builds; anything else is discarded rather than crashing later.
  const validRoom=(room,floor,maxLane)=>room && typeof room==='object' && room.floor===floor && Object.hasOwn(A.ROOMS,room.type) &&
    Number.isInteger(room.lane) && room.lane>=0 && room.lane<=maxLane && room.id===floor+'-'+room.lane &&
    Number.isInteger(room.layout) && room.layout>=0 && room.layout<6 && Number.isFinite(room.seed) &&
    (room.bossId==null || ['boss','elite'].includes(room.type)&&Object.hasOwn(A.bosses.catalog,room.bossId));
  function validRoute(r) {
    if(!Array.isArray(r.rooms)||r.rooms.length!==8) return false;
    const singleBoss=r.routeVersion===6,twoExits=singleBoss||r.routeVersion===5;
    const wide=twoExits||r.routeVersion===4,modern=wide||r.routeVersion===2||r.routeVersion===3;
    const validLayers=r.rooms.every((layer,floor)=>{
      if(!Array.isArray(layer)||!layer.length||layer.length>3||!layer.every(room=>validRoom(room,floor,wide?4:2))) return false;
      if(!modern) return true;
      if(new Set(layer.map(room=>room.lane)).size!==layer.length||(!wide&&layer.length!==3)) return false;
      if(twoExits&&floor===0&&layer.length!==2) return false;
      if(singleBoss) {
        if(floor===7) return layer.length===1&&layer[0].type==='boss'&&!!layer[0].bossId;
        return layer.every(room=>room.type!=='boss'&&(!room.bossId||layer.length===1));
      }
      return floor!==7||layer.length===3&&layer.every(room=>room.bossId)&&new Set(layer.map(room=>room.bossId)).size===3;
    });
    if(!validLayers) return false;
    if(!wide&&r.routeVersion!==3) return true;
    return r.rooms.every((layer,floor)=>{
      const next=r.rooms[floor+1];
      if(!next) return layer.every(room=>Array.isArray(room.next)&&room.next.length===0);
      const connected=layer.every(room=>Array.isArray(room.next)&&room.next.length>=(wide?1:2)&&room.next.length<=(twoExits?2:3)&&
        new Set(room.next).size===room.next.length&&room.next.every(lane=>next.some(node=>node.lane===lane)))&&
        next.every(node=>layer.some(room=>room.next.includes(node.lane)));
      if(!connected||!wide) return connected;
      let rightmost=-1;
      return [...layer].sort((a,b)=>a.lane-b.lane).every(room=>{
        if(room.next.some(lane=>lane<rightmost)) return false;
        rightmost=Math.max(...room.next);
        return true;
      });
    });
  }
  // A won battle can be reopened over its arena without replaying the fight or paying rewards again.
  function clearedBattlefield(run,field) {
    const room=run.rooms[run.floor-1]?.find(node=>node.id===run.selected?.id);
    if(!room||!['battle','elite','boss'].includes(room.type)||field?.layout!==room.layout||!Array.isArray(field.units)) return null;
    const units=field.units.filter(u=>u&&run.party.some(member=>member.id===u.id)&&
      [u.x,u.y,u.hp,u.max].every(Number.isFinite)&&u.x>=0&&u.x<A.W&&u.y>=0&&u.y<A.H&&u.hp>0&&u.max>=u.hp)
      .slice(0,MAX_PARTY).map((u,i)=>({
        id:u.id,uid:'p'+i,side:'party',role:A.HEROES[u.id].role,x:u.x,y:u.y,hp:u.hp,max:u.max,shield:0,
        heading:safeInt(u.heading,7),gait:'idle',stride:0,status:[],
      }));
    return {layout:room.layout,units:[...new Map(units.map(u=>[u.id,u])).values()]};
  }
  const isCombat=room=>['battle','elite','boss'].includes(room?.type);
  function markLostRoom(run,room) {
    run.visits.push(room.id);
    (run.losses??=[]).push(room.id);
    run.lane=room.lane;
    run.floor=room.floor+1;
  }
  function settleRoom(r,p) {
    r.visits=Array.isArray(r.visits)?r.visits.filter(id=>typeof id==='string'):[];
    const combatRooms=new Set(r.rooms.flat().filter(isCombat).map(room=>room.id));
    r.losses=Array.isArray(r.losses)?[...new Set(r.losses)].filter(id=>combatRooms.has(id)&&r.visits.includes(id)):[];
    r.lane=Number.isInteger(r.lane)&&r.lane>=-1&&r.lane<=(r.routeVersion>=4?4:2)?r.lane:-1;
    for(const key of ['gold','xp','packs','ward','trained','campPoints']) r[key]=safeInt(r[key]);
    r.lives=A.lives(r);
    if(r.mode==='retry'&&!r.lives) r.mode='end';
    if(['prepare','battle','event','retry'].includes(r.mode)) {
      const room=r.rooms[r.floor]?.find(n=>n.id===r.selected?.id);
      if(!room) r.mode='map';
      r.selected=room||null;
      // Old saves may be waiting to retry a room before losses advanced the route.
      if(r.mode==='retry'&&isCombat(room)&&room.type!=='boss') {
        markLostRoom(r,room);r.mode='loss';
      }
    }
    if(r.mode==='loss'&&!r.lives) r.mode='end';
    if(r.mode==='reward' && !(r.recent && typeof r.recent==='object' && Array.isArray(r.recent.packs))) r.mode='map';
    if(r.recent && typeof r.recent==='object') {
      const options=Array.isArray(r.recent.relicOptions)?r.recent.relicOptions.filter(id=>Object.hasOwn(A.RELICS,id) && !p.relics[id]):[];
      r.recent.relicOptions=options.length?[...new Set(options)].slice(0,3):null;
      r.recent.battlefield=clearedBattlefield(r,r.recent.battlefield);
      const rewardFloor=r.floor-(r.mode==='reward'||r.won||r.losses.includes(r.selected?.id)?1:0);
      const room=r.rooms[rewardFloor]?.find(node=>node.id===r.selected?.id);
      r.recent.combatPack=['reward','loss','retry','end'].includes(r.mode)?A.validCombatPack(r.recent.combatPack,room):null;
      const chest=r.recent.chest;
      const chooseOne=chest?.chooseOne===true;
      const validChest=room?.type==='treasure'&&chest&&Object.hasOwn(A.GEAR,chest.gear)&&Object.hasOwn(A.RELICS,chest.relic);
      // Older chests paid all rewards on opening, so their cards only dismiss the reveal.
      r.recent.chest=validChest&&(chooseOne||(p.gear[chest.gear]&&p.relics[chest.relic]))?{
        gear:chest.gear,relic:chest.relic,boost:Object.hasOwn(A.BOOST_CARDS,chest.boost)?chest.boost:null,
        chooseOne,shards:safeInt(chest.shards),viewed:chest.viewed===true,
      }:null;
    }
    if(r.report && !Array.isArray(r.report)) r.report=null;
    if(r.mode==='map' && r.floor>=8) r.mode='end';
    return true;
  }
  A.load = function (storage=globalThis.localStorage) {
    try {
      const raw=JSON.parse(storage.getItem(A.SAVE)||'null');
      if (!raw || raw.version!==1) {
        let legacy;
        try { legacy=JSON.parse(storage.getItem(CLASSIC)||'null'); } catch (_) {}
        return A.newProfile(legacy?.settings);
      }
      const p=A.newProfile(raw.settings);
      for (const key of ['gold','xp','shards','wins','packed','cleared']) p[key]=safeInt(raw[key]);
      // Older saves unlocked difficulty i after i boss wins of any kind; keep those unlocks.
      p.beaten=Number.isFinite(raw.beaten)?safeInt(raw.beaten,A.DIFFICULTY.length):Math.min(A.DIFFICULTY.length,p.wins);
      p.camp=A.validCamp(raw.camp);
      p.campFocus=A.hasCampFocus(p,raw.campFocus)?raw.campFocus:null;
      for (const [key,data] of [['heroes',A.HEROES],['gear',A.GEAR],['relics',A.RELICS]]) {
        p[key]=Object.fromEntries(Object.keys(data).filter(id=>raw[key]?.[id]===true).map(id=>[id,true]));
      }
      for (const id of A.STARTERS) p.heroes[id]=true;
      // Players keep their already-recruited Common heroes as starters when upgrading older saves.
      for(const id of A.PACKS.pathfinders.pool) {
        if(p.heroes[id]&&(!raw.starters||raw.starters[id]===true)) p.starters[id]=true;
      }
      if(A.canStartWith(p,raw.starterHero)) p.starterHero=raw.starterHero;
      else if(A.canStartWith(p,raw.draft?.hero)) p.starterHero=raw.draft.hero;
      p.relic=Object.hasOwn(p.relics,raw.relic)?raw.relic:null;
      for(const id of Object.keys(A.HEROES)) {
        const growth=raw.heroGrowth?.[id];
        if(!growth) continue;
        const xp=safeInt(growth.xp,A.heroXPMax);
        p.heroGrowth[id]={xp,talents:A.validTalents(id,xp,growth.talents)};
      }
      p.party=[...new Set(Array.isArray(raw.party)?raw.party:[])].filter(id=>p.heroes[id]).slice(0,MAX_PARTY);
      p.party=[...new Set([...p.party,...A.STARTERS])].slice(0,MAX_PARTY);
      p.equips={};
      for(const id of Object.keys(p.heroes)) for (const slot of A.SLOTS) {
        const gear=raw.equips?.[id]?.[slot];
        if(A.GEAR[gear]?.slot===slot && !A.equipOwner(p,gear) && A.equip(p,id,gear)) break;
      }
      p.formation=Object.fromEntries(Object.keys(A.HEROES).filter(id=>A.deployPoint(raw.formation?.[id])).map(id=>[id,raw.formation[id]]));
      p.plans=Object.fromEntries(Object.keys(A.HEROES).filter(id=>Object.hasOwn(A.PLANS,raw.plans?.[id])).map(id=>[id,raw.plans[id]]));
      for(const [kind,owned] of [['hero',p.heroes],['gear',p.gear]]) {
        for(const id of Object.keys(owned)) if(raw.acquired?.[kind]?.[id]===true) p.acquired[kind][id]=true;
      }
      for(const id of Object.keys(A.PACKS)) {
        p.packs[id]=safeInt(raw.packs?.[id],10000);
        const acquired=safeInt(raw.acquired?.pack?.[id],p.packs[id]);
        if(acquired) p.acquired.pack[id]=acquired;
      }
      for (const type of ['hero','gear']) p.pity[type]=safeInt(raw.pity?.[type],7);
      const r=raw.run, starter=A.validStarter(p,r?.starter);
      if (r && validRoute(r) && Number.isInteger(r.floor) && r.floor>=0 && r.floor<=8 && A.DIFFICULTY[r.difficulty] &&
          ['map','prepare','battle','event','reward','loss','retry','end'].includes(r.mode) && Array.isArray(r.party) &&
          r.party.length>=(starter?1:MAX_PARTY) && r.party.length<=MAX_PARTY &&
          r.party.every(h=>A.HEROES[h?.id] && (p.heroes[h.id]||A.isRunStarter(starter,h.id)) && A.PLANS[h.plan] && Array.isArray(h.gear)) &&
          new Set(r.party.map(h=>h.id)).size===r.party.length && settleRoom(r,p)) {
        r.starter=starter;
        r.boosts=A.validRunBoosts(r.boosts,[...Object.keys(p.heroes),starter?.hero,starter?.recruit].filter(Boolean));
        const stored=Object.fromEntries(r.party.map(h=>[h.id,h.spot]));
        const legacyDefault=r.mode!=='battle' && r.mode!=='end' && !Object.keys(p.formation).length &&
          OLD_DEPLOY.every(([x,y])=>r.party.some(h=>h.spot?.[0]===x && h.spot?.[1]===y));
        const spots=A.formation(r.party.map(h=>h.id),legacyDefault?{}:stored);
        r.camp=A.validCamp(r.camp);
        r.campRevision=r.campRevision===A.CAMP_REVISION?A.CAMP_REVISION:1;
        const retiredStandard=r.relic==='wayfarer';
        r.relic=r.mode==='battle'?(Object.hasOwn(p.relics,r.relic)?r.relic:null):p.relic;
        r.relicDrops=Array.isArray(r.relicDrops)?[...new Set(r.relicDrops.filter(id=>Object.hasOwn(p.relics,id)))]:[];
        r.foundRelics=Array.isArray(r.foundRelics)?[...new Set(r.foundRelics.filter(id=>r.relicDrops.includes(id)))]:[];
        if(r.routeVersion===2&&r.mode!=='end') {
          const nextFloor=['map','reward','loss'].includes(r.mode)?r.floor:r.floor+1;
          addShopRooms(r.rooms,r.seed,nextFloor);
        }
        r.shop=r.mode==='event'&&r.selected?.type==='shop'?restoreShop(p,r):null;
        // Runs saved before the HP multiplier existed hold HP on the old scale; bring them up to it.
        const vitality=Number.isFinite(r.vitality)&&r.vitality>0?r.vitality:1;
        if(vitality!==A.VITALITY) {
          for(const h of r.party) h.hp=Math.round(safeInt(h.hp)*A.VITALITY/vitality);
          for(const id of Object.keys(r.reserve||{})) r.reserve[id]=Math.round(safeInt(r.reserve[id])*A.VITALITY/vitality);
          r.vitality=A.VITALITY;
        }
        r.party.forEach((h,i)=>{
          h.spot=spots[i];
          h.gear=A.SLOTS.map(slot=>h.gear.find(id=>A.GEAR[id]?.slot===slot && (p.gear[id]||(starter?.hero===h.id&&starter.item===id)))).filter(Boolean).slice(0,1);
          h.talents=A.validTalents(h.id,A.heroProgress(p,h.id).xp,h.talents);
          const cap=A.runMaxHP(r,h);
          // Preserve wounds when an old save loses the Standard's 16 base HP.
          h.hp=retiredStandard
            ? rescale(safeInt(h.hp),maxHP(h,null,r.camp,r.campRevision)+16*A.VITALITY,cap)
            : Math.min(safeInt(h.hp),cap);
        });
        r.reserve=Object.fromEntries([...new Set([...Object.keys(p.heroes),starter?.hero,starter?.recruit].filter(Boolean))].filter(id=>Number.isFinite(r.reserve?.[id])).map(id=>[id,safeInt(r.reserve[id])]));
        p.run=r;
        p.party=r.party.map(h=>h.id);
        syncRunBuild(p);
      }
      const rev=raw.reveal,pack=A.PACKS[rev?.pack];
      const catalog=rev?.kind==='hero' ? A.HEROES : A.GEAR;
      if(pack&&pack.kind===rev.kind&&Array.isArray(rev.pulls)&&rev.pulls.every(card=>catalog[card?.id])) {
        if(rev.chooseOne===true&&rev.pulls.length===3&&new Set(rev.pulls.map(card=>card.id)).size===3) {
          const chosen=Number.isInteger(rev.chosen)&&rev.chosen>=0&&rev.chosen<3?rev.chosen:null;
          p.reveal={...rev,chosen};
        } else if(!rev.chooseOne&&[1,5].includes(rev.pulls.length)) {
          // Legacy packs granted their contents when torn. Show the receipt without granting them again.
          p.reveal={...rev,chooseOne:false};
        }
      }
      if(!p.run) p.draft=A.validDraft(p,raw.draft);
      return p;
    } catch (_) { return A.newProfile(); }
  };
  A.save = (profile,storage=globalThis.localStorage) => {
    try { storage.setItem(A.SAVE,JSON.stringify(profile)); return true; } catch (_) { return false; }
  };

  // Each row gives the featured card, its pity replacement, then the two other cards.
  const packOdds=[
    [[0,.83,.15,.02],[0,0,.90,.10],[1,0,0,0],[.70,.30,0,0]],
    [[0,.64,.28,.08],[0,0,.78,.22],[.45,.44,.10,.01],[.33,.52,.13,.02]],
    [[0,0,.74,.26],[0,0,.58,.42],[.12,.64,.21,.03],[.08,.60,.27,.05]],
  ];
  A.packOdds=(tier=0,pity=false)=>{
    const [normal,forced,second,third]=packOdds[tier];
    return [pity?forced:normal,second,third];
  };
  const packLootOdds=[
    [.90,.09,.01],[.80,.16,.04],[.65,.26,.09],[.44,.38,.18],
  ];
  A.packLootOdds=floor=>packLootOdds[Math.min(3,Math.max(0,Math.floor(floor/2)))];
  A.DUPLICATE_RECRUIT_XP = Object.freeze([90,180,300,480]);
  function grantHeroXP(p,id,amount,growth=A.heroProgress(p,id)) {
    const xp=Math.min(A.heroXPMax,growth.xp+amount);
    p.heroGrowth[id]={xp,talents:growth.talents};
    return xp;
  }
  function rarity(table,random) {
    let roll=random();
    for(let i=0;i<table.length-1;i++) {
      roll-=table[i];
      if(roll<0) return i;
    }
    return table.length-1;
  }
  const freshChance=.7;
  const focusedWeight=(p,id)=>A.HEROES[id].role===p.campFocus?A.CAMP_FOCUS_WEIGHT:1;
  function recruitPick(p,list,random) {
    if(!p.campFocus) return A.select(list,random);
    let roll=random()*list.reduce((total,id)=>total+focusedWeight(p,id),0);
    for(const id of list) {
      roll-=focusedWeight(p,id);
      if(roll<0) return id;
    }
    return list.at(-1);
  }
  A.recruitOdds=(p,id)=>{
    const pack=A.PACKS[id], chances={};
    if(pack?.kind!=='hero') return chances;
    if(pack.starter) {
      const pool=A.starterPool(p);
      for(const id of pool) {
        const role=A.HEROES[id].role;
        chances[role]=(chances[role]||0)+1/pool.length;
      }
      return chances;
    }
    function distribute(list,probability) {
      if(!probability) return;
      const total=list.reduce((sum,key)=>sum+focusedWeight(p,key),0);
      for(const key of list) {
        const {role}=A.HEROES[key];
        chances[role]=(chances[role]||0)+probability*focusedWeight(p,key)/total;
      }
    }
    A.packOdds(pack.tier,p.pity.hero===7)[0].forEach((chance,tier)=>{
      if(!chance) return;
      const candidates=pack.pool.filter(key=>A.HEROES[key].rarity===tier);
      const fresh=candidates.filter(key=>!p.heroes[key]);
      const boost=fresh.length?freshChance:0;
      distribute(fresh,chance*boost);
      distribute(candidates,chance*(1-boost));
    });
    return chances;
  };
  A.buy = (p,id) => {
    const stock=A.shopStock(p);
    if(!stock||!A.packUnlocked(p,id)||A.PACKS[id].starter||!stock.packs[id]) return false;
    const price=A.packPrice(p,id);
    if(p.gold<price) return false;
    p.gold-=price;
    stock.packs[id]--;
    p.packs[id]++;
    p.acquired.pack[id]=(p.acquired.pack[id]||0)+1;
    return true;
  };
  function grantPackReward(p,kind,id,starter=false) {
    const owned=kind==='hero'?p.heroes:p.gear;
    const entry=(kind==='hero'?A.HEROES:A.GEAR)[id];
    const {rarity:tier}=entry,newItem=!owned[id];
    const shards=newItem||starter?0:A.RARITIES[tier].shards;
    if(starter) p.starters[id]=true;
    owned[id]=true;
    if(newItem) p.acquired[kind][id]=true;
    let heroXP=0;
    if(!newItem&&kind==='hero') {
      const growth=A.heroProgress(p,id);
      heroXP=grantHeroXP(p,id,A.DUPLICATE_RECRUIT_XP[tier],growth)-growth.xp;
    }
    p.shards+=shards;
    return {id,newItem,rarity:tier,shards,heroXP};
  }
  A.open = function (p,id,random=Math.random) {
    const pack=A.PACKS[id];
    if(!A.canManage(p)||!pack||!p.packs[id]||p.reveal) return null;
    const {kind}=pack,owned=kind==='hero'?p.heroes:p.gear,catalog=kind==='hero'?A.HEROES:A.GEAR;
    const pity=!pack.starter&&p.pity[kind]===7;
    const offers=[];
    if(pack.starter) {
      while(offers.length<3) {
        const available=pack.pool.filter(key=>!offers.includes(key));
        const fresh=available.filter(key=>!owned[key]);
        offers.push(A.select(fresh.length?fresh:available,random));
      }
    } else {
      const [featured,second,third]=A.packOdds(pack.tier,pity);
      const offer=tier=>{
        const available=pack.pool.filter(key=>!offers.includes(key));
        const matches=available.filter(key=>catalog[key].rarity===tier);
        const candidates=matches.length?matches:available;
        const fresh=candidates.filter(key=>!owned[key]);
        const pool=fresh.length&&random()<freshChance?fresh:candidates;
        offers.push(kind==='hero'?recruitPick(p,pool,random):A.select(pool,random));
      };
      offer(rarity(featured,random));
      offer(pack.tier?rarity(second,random):0);
      offer(rarity(third,random));
      p.pity[kind]=offers.some(id=>catalog[id].rarity>=2)?0:p.pity[kind]+1;
    }
    p.packs[id]--;
    if(p.acquired.pack[id]>1) p.acquired.pack[id]--;
    else delete p.acquired.pack[id];
    p.packed++;
    const pulls=offers.map(key=>({id:key,rarity:catalog[key].rarity}));
    return p.reveal={pack:id,kind,pity,pulls,chooseOne:true,chosen:null};
  };
  A.pickPackReward=(p,index)=>{
    const pack=p.reveal;
    if(!A.canManage(p)||!pack?.chooseOne||pack.chosen!==null||!Number.isInteger(index)||!pack.pulls[index]) return null;
    const reward=grantPackReward(p,pack.kind,pack.pulls[index].id,A.PACKS[pack.pack].starter);
    pack.pulls[index]=reward;
    pack.chosen=index;
    return reward;
  };
  A.craft = (p,id,kind) => {
    const [catalog,owned]=kind==='hero'?[A.HEROES,p.heroes]:[A.GEAR,p.gear];
    if(kind!=='hero' && kind!=='gear') return false;
    const item=catalog[id],cost=item && A.RARITIES[item.rarity].craft;
    if(!A.canManage(p) || !item || owned[id] || p.shards<cost) return false;
    p.shards-=cost;
    owned[id]=true;
    p.acquired[kind][id]=true;
    return true;
  };
  const savedGear=(p,hero)=>A.SLOTS.map(slot=>p.equips[hero]?.[slot]).find(Boolean);
  const runGearSlot=(starter,hero)=>!starter||!hero?null:starter.hero===hero?'loadout':starter.recruit===hero?'recruitGear':null;
  A.equip = (p,hero,id) => {
    const item=A.GEAR[id],starter=p.run?.starter;
    if(!A.canManage(p)||!A.hasHero(p,hero)||!A.canUseGear(p,hero,id)||!A.canFitGear(hero,id)) return false;
    const key=runGearSlot(starter,hero);
    if(starter?.loadout===id) starter.loadout=null;
    if(starter?.recruitGear===id) starter.recruitGear=null;
    if(key) starter[key]=id;
    else {
      const owner=Object.keys(p.equips).find(key=>savedGear(p,key)===id);
      if(owner&&owner!==hero) p.equips[owner]={};
      p.equips[hero]={[item.slot]:id};
    }
    syncRunBuild(p);
    return true;
  };
  A.equipped=(p,hero)=>{
    const starter=p.run?.starter,key=runGearSlot(starter,hero),gear=savedGear(p,hero);
    if(key) return starter[key]||undefined;
    return gear===starter?.loadout||gear===starter?.recruitGear?undefined:gear;
  };
  A.equipOwner=(p,id)=>{
    const starter=p.run?.starter;
    if(!id) return undefined;
    if(starter?.loadout===id) return starter.hero;
    if(starter?.recruitGear===id) return starter.recruit;
    return Object.keys(p.equips).find(hero=>A.equipped(p,hero)===id);
  };
  A.equipRelic=(p,id)=>{
    if(!A.canManage(p)||(id!==null && !Object.hasOwn(p.relics,id))) return false;
    p.relic=id;
    syncRunBuild(p);
    return true;
  };
  A.unequip=(p,hero,id)=>{
    const starter=p.run?.starter,key=runGearSlot(starter,hero);
    if(!A.canManage(p)||!A.GEAR[id]||A.equipped(p,hero)!==id) return false;
    if(key) starter[key]=null;
    else p.equips[hero]={};
    syncRunBuild(p);
    return true;
  };
  A.learn=(p,hero,id)=>{
    const perk=A.TREES[hero]?.find(node=>node.id===id);
    if(!perk||!A.hasHero(p,hero)||!A.canManage(p)) return false;
    const {xp,level,points,talents}=A.heroProgress(p,hero);
    if(A.perkBlock(hero,perk,talents,level,points)) return false;
    p.heroGrowth[hero]={xp,talents:A.validTalents(hero,xp,[...talents,id])};
    syncRunBuild(p);
    return true;
  };
  A.setPlan=(p,id,plan)=>{
    if(!A.canManage(p)||!A.hasHero(p,id)||!Object.hasOwn(A.PLANS,plan)) return false;
    p.plans[id]=plan;
    syncRunBuild(p);
    return true;
  };
  A.activeSynergies=ids=>{
    const roles=ids.map(id=>A.HEROES[id]?.role).filter(Boolean);
    const count=role=>roles.filter(r=>r===role).length;
    return Object.keys(A.SYNERGIES).filter(key=>key==='company'?new Set(roles).size===4 && roles.length===4:count(key)>=2);
  };
  // Merged synergy stats for one hero of the given role in a party of these hero ids.
  A.synergyStats=(ids,role)=>{
    const total={};
    for(const key of A.activeSynergies(ids)) {
      const synergy=A.SYNERGIES[key];
      if(synergy.roles && !synergy.roles.includes(role)) continue;
      for(const [stat,n] of Object.entries(synergy.stats)) total[stat]=(total[stat]||0)+n;
    }
    return total;
  };
  A.statRate=percent=>Math.max(.35,1+percent/100);
  A.stats = function (hero, gear=[],talents=[],relic=null,extra=null) {
    const role=A.ROLES[hero.role];
    const stats={hp:hero.hp,power:hero.power,range:role.reach,period:role.period,move:role.move,guard:0,heal:0,skill:0,opening:0,
      crit:0,critPower:150,moveRate:0,attackRate:0,abilityRate:0,triggers:[]};
    for(const id of gear) {
      const item=A.GEAR[id];
      if(!item) continue;
      for(const [key,n] of Object.entries(item.stats)) stats[key]+=n;
      if(item.trigger) stats.triggers.push(item.trigger);
    }
    for(const perk of A.talentBonuses(hero.id,talents)) {
      for(const [key,n] of Object.entries(perk.stats||{})) stats[key]+=n;
      if(perk.trigger) stats.triggers.push(perk.trigger);
    }
    for(const id of Array.isArray(relic)?relic:[relic]) {
      const item=A.RELICS[id];
      if(!item||item.roles&&!item.roles.includes(hero.role)) continue;
      for(const [key,n] of Object.entries(item.stats||{})) stats[key]+=n;
      if(item.trigger) stats.triggers.push(item.trigger);
    }
    if(hero.passive?.trigger) stats.triggers.push(hero.passive.trigger);
    for(const [key,n] of Object.entries(extra||{})) stats[key]+=n;
    // Speed modifiers are displayed as bonuses, while the sim stores intervals in ticks.
    stats.hp=Math.max(1,Math.round(stats.hp*A.VITALITY));
    stats.power=Math.max(1,stats.power);
    stats.range=Math.max(.8,stats.range);
    stats.opening=Math.max(0,stats.opening);
    stats.guard=Math.max(0,stats.guard);
    stats.period=Math.max(5,(role.period*2-stats.period)/A.statRate(stats.attackRate));
    stats.move=Math.max(2,(role.move*2-stats.move)/A.statRate(stats.moveRate));
    stats.crit=Math.max(0,Math.min(75,stats.crit));
    stats.critPower=Math.max(100,stats.critPower);
    return stats;
  };

  A.PLANS = {
    hold:{name:'Hold the line',desc:'Tanks draw fire. Backliners keep their distance.'},
    hunt:{name:'Hunt weak targets',desc:'Prioritize nearby wounded foes.'},
    break:{name:'Break the backline',desc:'Favor enemy mages, supports and rangers.'},
  };
  A.DEPLOY = [[3.25,4],[3.25,6],[1.75,6],[1.75,4]];
  A.DEPLOY_ZONE = {left:.8,right:4.2,top:.8,bottom:9.2};
  A.deploymentZone=side=>{
    const zone=A.DEPLOY_ZONE;
    return side==='enemy'?{...zone,left:A.W-1-zone.right,right:A.W-1-zone.left}:zone;
  };
  A.deployPoint = (point,side='party') => {
    if(!Array.isArray(point) || point.length!==2 || !point.every(Number.isFinite)) return false;
    const [x,y]=point,{left,right,top,bottom}=A.deploymentZone(side);
    return x>=left && x<=right && y>=top && y<=bottom;
  };
  const formationDistance=([x,y],[u,v])=>Math.hypot(x-u,y-v);
  A.formation = (party,custom) => {
    const used=[];
    return party.map((id,i)=>{
      const options=[custom[id],A.DEPLOY[i],...A.DEPLOY,...Array.from({length:36},(_,n)=>[1+n%4,1+Math.floor(n/4)])];
      const position=options.find(p=>A.deployPoint(p) && used.every(other=>formationDistance(other,p)>=.72));
      used.push(position);
      return position;
    });
  };

  const build=(p,id)=>({id,gear:[A.equipped(p,id)].filter(Boolean),
    talents:[...A.heroProgress(p,id).talents],plan:p.plans[id]||'hold'});
  const maxHP=(member,relic,camp,revision,run)=>{
    const hero=A.HEROES[member.id];
    return A.stats(hero,member.gear,member.talents,A.activeRelics(run,relic),A.boostStats(run,member.id,A.campBonus(camp,hero,{},revision))).hp;
  };
  A.runMaxHP=(run,member)=>maxHP(member,run.relic,run.camp,run.campRevision,run);
  A.combatPack=p=>['reward','loss','retry','end'].includes(p.run?.mode)?p.run.recent?.combatPack:null;
  A.openCombatPack=p=>{
    const pack=A.combatPack(p);
    if(!pack||pack.opened) return false;
    pack.opened=true;
    pack.chooseOne=true;
    pack.chosen=null;
    pack.duplicates=[];
    p.packed++;
    return true;
  };
  A.pickCombatReward=(p,id)=>{
    const pack=A.combatPack(p);
    if(!pack?.opened||!pack.chooseOne||pack.chosen!==null||!pack.pulls.includes(id)) return false;
    if(pack.kind==='boost') p.run.boosts.stash.push(id);
    else if(!grantPackReward(p,'gear',id).newItem) pack.duplicates.push(id);
    pack.chosen=id;
    return true;
  };
  A.applyBoost=(p,index,id)=>{
    const run=p.run,card=run?.boosts?.stash[index];
    if(!['map','prepare','reward','event','loss','retry'].includes(run?.mode)||!Number.isInteger(index)||index<0||!card) return false;
    const hero=run.party.find(member=>member.id===id);
    if(!hero) return false;
    const before=A.runMaxHP(run,hero);
    (run.boosts.applied[id]??=[]).push(card);
    run.boosts.stash.splice(index,1);
    hero.hp=rescale(hero.hp,before,A.runMaxHP(run,hero));
    return true;
  };
  // Gear, relic and talent changes keep each hero's share of HP, so swapping a build back restores it.
  const rescale=(hp,before,after)=>hp<=0?0:Math.min(after,Math.max(1,Math.round(hp*after/Math.max(1,before))));
  function syncRunBuild(p) {
    if(!p.run||!A.canManage(p)) return;
    const relic=p.run.relic;
    p.run.relic=p.relic;
    for(const member of p.run.party) {
      const before=maxHP(member,relic,p.run.camp,p.run.campRevision,p.run);
      Object.assign(member,build(p,member.id));
      member.hp=rescale(member.hp,before,A.runMaxHP(p.run,member));
    }
  }
  A.assignParty=(p,slot,id)=>{
    if(!A.canManage(p)||!A.hasHero(p,id)||!Number.isInteger(slot)||slot<0||slot>p.party.length) return false;
    const current=p.party[slot],other=p.party.indexOf(id),run=p.run;
    if(slot===p.party.length) {
      if(!A.canAddHero(p)||other>=0) return false;
      const ids=[...p.party,id],spots=Object.fromEntries(run.party.map(member=>[member.id,member.spot]));
      const incoming={...build(p,id),spot:A.formation(ids,spots).at(-1)};
      const cap=A.runMaxHP(run,incoming);
      incoming.hp=Math.min(cap,run.reserve[id]??cap);
      delete run.reserve[id];
      p.party.push(id);run.party.push(incoming);
      return true;
    }
    if(current===id) return true;
    if(other>=0) {
      [p.party[slot],p.party[other]]=[p.party[other],p.party[slot]];
      if(run) [run.party[slot],run.party[other]]=[run.party[other],run.party[slot]];
      return true;
    }
    if(run) {
      const outgoing=run.party[slot],incoming={...build(p,id),spot:outgoing.spot};
      const reserve=run.reserve??={};
      reserve[outgoing.id]=outgoing.hp;
      const cap=A.runMaxHP(run,incoming);
      const carried=outgoing.hp?Math.max(1,Math.floor(outgoing.hp/A.runMaxHP(run,outgoing)*cap)):0;
      incoming.hp=Math.min(cap,reserve[id]??carried);
      delete reserve[id];
      run.party[slot]=incoming;
    }
    p.party[slot]=id;
    return true;
  };

  A.ROOMS = {
    battle:{name:'Skirmish',icon:'blade'}, elite:{name:'Elite',icon:'shield'},
    treasure:{name:'Treasure chest',icon:'chest'}, camp:{name:'Campfire',icon:'flame'},
    event:{name:'Strange shrine',icon:'spell'}, shop:{name:'Pack Shop',icon:'gold'}, boss:{name:'Boss',icon:'crown'},
  };
  // Older maps keep their rooms and links. Only fill missing shops on untouched floors.
  function addShopRooms(floors,seed,firstOpenFloor) {
    const random=A.rng(seed^0x19e73c4a);
    for(const floor of [1,5]) {
      const layer=floors[floor];
      const room=A.select(layer.filter(node=>node.type==='battle'),random);
      if(room&&floor>=firstOpenFloor&&!layer.some(node=>node.type==='shop')) room.type='shop';
    }
  }
  function joinRouteFloors(lower,upper,random) {
    if(lower.length===1) {
      lower[0].next=upper.map(room=>room.lane);
      return;
    }
    // Give each room an ordered route first, then attach the unused middle room on a wider floor.
    const primary=lower.map((room,i)=>{
      const position=i*(upper.length-1)/(lower.length-1);
      return Number.isInteger(position)?position:random()<.5?Math.floor(position):Math.ceil(position);
    });
    lower.forEach((room,i)=>{room.next=[upper[primary[i]].lane];});
    const missing=upper.findIndex((room,i)=>!primary.includes(i));
    if(missing>=0) {
      const branch=A.select(lower,random).next;
      branch.push(upper[missing].lane);
      branch.sort((a,b)=>a-b);
    }
    for(const [i,room] of lower.entries()) {
      if(room.next.length===2||random()>=.54) continue;
      const from=lower[i-1]?.next.at(-1)??upper[0].lane;
      const to=lower[i+1]?.next[0]??upper.at(-1).lane;
      const options=upper.filter(node=>node.lane>=from&&node.lane<=to&&
        Math.abs(node.lane-room.lane)<4&&!room.next.includes(node.lane));
      if(options.length) {
        room.next.push(A.select(options,random).lane);
        room.next.sort((a,b)=>a-b);
      }
    }
  }
  A.route = seed => {
    const random=A.rng(seed^0x5b637ac1),linkRandom=A.rng(seed^0x41dac3c7);
    const shopFloor=random()<.5?1:2,eliteFloor=random()<.5?3:4;
    const gatekeeper=A.select(A.bosses.gatekeepers,random);
    const finale=A.select(Object.keys(A.bosses.catalog).filter(id=>!A.bosses.gatekeepers.includes(id)),random);
    const plans=[
      ['battle','battle'],
      ['battle',shopFloor===1?'shop':'treasure'],
      ['battle',shopFloor===2?'shop':'treasure'],
      eliteFloor===3?['elite']:['treasure'],
      eliteFloor===4?['elite']:['treasure'],
      ['camp','shop'],
      ['battle',random()<.5?'camp':'event'],
      ['boss'],
    ];
    // Widen the approach while keeping mandatory rooms and their exits easy to read.
    const shrineFloor=shopFloor===1?2:1;
    plans[shrineFloor].push('event');
    if(random()<.55) plans[shopFloor].push('battle');
    if(random()<.65) plans[6].push(A.select(['event','elite','treasure'].filter(type=>!plans[6].includes(type)),random));
    const lanesByCount={1:[2],2:[1,3],3:[0,2,4]};
    const rooms=plans.map((types,floor)=>{
      const bossId=floor===eliteFloor?gatekeeper:floor===7?finale:null;
      const lanes=lanesByCount[types.length];
      return A.shuffle(types,random).map((type,i)=>{
        const lane=lanes[i],room={id:floor+'-'+lane,floor,lane,type,
          layout:Math.floor(random()*6),seed:Math.floor(random()*2**32),next:[]};
        if(bossId) room.bossId=bossId;
        return room;
      });
    });
    for(let floor=1;floor<rooms.length;floor++) joinRouteFloors(rooms[floor-1],rooms[floor],linkRandom);

    // The final approach offers recovery, a fight, or a shrine without consecutive campfires.
    for(const room of rooms[5].filter(node=>node.type==='camp')) {
      for(const next of rooms[6]) if(next.type==='camp'&&room.next.includes(next.lane)) next.type='event';
    }
    return rooms;
  };
  A.routeLayer=(run,floor)=>{
    const layer=run.rooms[floor]||[];
    if(layer.length<2) return layer;
    const bosses=layer.filter(room=>room.type==='boss'||room.bossId);
    if(!bosses.length) return layer;
    // A restored expedition keeps the boss already entered. Untouched boss floors use the run seed.
    const entered=bosses.find(room=>room.id===run.selected?.id||run.visits?.includes(room.id));
    return [entered||A.select(bosses,A.rng(run.seed^0x6f297f57^floor))];
  };
  A.routeTargets = (run,room) => {
    const layer=A.routeLayer(run,room.floor+1);
    if(layer.length<=1) return layer;
    if(run.routeVersion>=5) return layer.filter(next=>room.next.includes(next.lane));
    const nearby=layer.filter(next=>Math.abs(next.lane-room.lane)<=1);
    const options=run.routeVersion===4?layer.filter(next=>room.next.includes(next.lane)):
      run.routeVersion===3?nearby.filter(next=>room.next.includes(next.lane)):nearby.length?nearby:layer;
    return options.length<=2?options:room.seed%2?options.slice(0,2):options.slice(-2);
  };
  A.routeStarts=run=>{
    const first=A.routeLayer(run,0);
    return first.length>2?[first[0],first.at(-1)]:first;
  };
  A.available = run => {
    const floor=A.routeLayer(run,run.floor);
    if(run.floor===0) return A.routeStarts(run);
    if(run.lane<0) return floor;
    const previous=run.rooms[run.floor-1]?.find(room=>room.lane===run.lane);
    return previous?A.routeTargets(run,previous):floor;
  };
  A.start = (p,difficulty,seed=Math.floor(Math.random()*2**32),kit=null) => {
    if(p.run||!A.unlocked(p,difficulty)||p.party.length!==MAX_PARTY) return false;
    const starter=kit?A.validStarter(p,{...kit,loadout:kit.loadout??kit.item,
      recruitGear:A.equipped(p,kit.recruit),home:p.party}):null;
    if(kit&&!starter) return false;
    const ids=starter?[starter.hero,starter.recruit].filter(Boolean):p.party,camp=[...p.camp];
    const spots=starter?(starter.recruit?[[2.5,4],[2.5,6]]:[[2.5,5]]):A.formation(ids,p.formation);
    const party=ids.map((id,i)=>{
      const member=build(p,id);
      const key=runGearSlot(starter,id);
      if(key) member.gear=[starter[key]].filter(Boolean);
      return {...member,spot:spots[i],hp:maxHP(member,p.relic,camp)};
    });
    p.party=[...ids];
    p.run={seed,difficulty,bestiary:1,vitality:A.VITALITY,rooms:A.route(seed),routeVersion:6,floor:0,lane:-1,party,starter,camp,campRevision:A.CAMP_REVISION,mode:'map',selected:null,visits:[],losses:[],reserve:{},boosts:{stash:[],applied:{}},lives:A.MAX_LIVES,relic:p.relic,relicDrops:[],foundRelics:[],gold:0,xp:0,packs:0};
    return true;
  };
  A.endRun=p=>{
    if(p.run?.starter) p.party=[...p.run.starter.home];
    p.run=null;
  };
  A.enter = (p,id) => {
    const r=p.run;
    if(!r || r.mode!=='map') return false;
    const room=A.available(r).find(node=>node.id===id);
    if(!room) return false;
    r.selected=room;
    // The encounter stays on this revision through the replay and all retries.
    if(room.bossId||room.type==='boss') r.bossRevision=room.bossId?2:1;
    r.mode=isCombat(room)?'prepare':'event';
    r.shop=room.type==='shop'?rollShop(p,r):null;
    return true;
  };
  A.runDeploy = (run,id,x,y) => {
    if(run.mode!=='prepare' || !A.deployPoint([x,y])) return false;
    const member=run.party.find(h=>h.id===id);
    const point=[x,y].map(n=>Math.round(n*100)/100);
    if(!member || formationDistance(member.spot,point)<.005) return false;
    const nearby=run.party.filter(h=>h!==member && formationDistance(h.spot,point)<.72);
    if(nearby.length>1 || (nearby.length && formationDistance(nearby[0].spot,point)>.35)) return false;
    if(nearby.length) {
      const other=nearby[0];
      [member.spot,other.spot]=[other.spot,member.spot];
    } else member.spot=point;
    return true;
  };
  // Old saves can have an active battle whose replay used these original positions.
  const oldEnemyGates=[
    [[13,3],[12,5],[14,7],[15,2],[15,8]],
    [[10,1],[14,4],[12,9],[14,7],[12,2]],
    [[12,7],[10,9],[14,4],[12,2],[15,9]],
    [[13,2],[11,9],[14,6],[11,1],[15,4]],
    [[9,1],[13,4],[11,9],[15,8],[14,2]],
    [[12,3],[8,9],[14,6],[12,1],[15,9]],
  ];
  const enemyRank={Tank:3.25,Fighter:3.35,Ranger:1.65,Mage:1.75,Support:1.85};
  // Existing expeditions keep the roster and RNG sequence they started with.
  function classicLineup(room,rng) {
    const i=room.floor;
    const all=['crawler','bonebow','guardian','emberling','warden','hound'];
    let ids;
    if(room.type==='boss') ids=[A.select(['queen','stag'],rng),'guardian',A.select(['bonebow','warden','emberling'],rng)];
    else if(room.type==='elite') ids=['knight',A.select(all,rng),...(i>=5?[A.select(all,rng)]:[])];
    else ids=Array.from({length:i<2?3:i<5?4:5},()=>A.select(i===0?all.slice(0,3):all,rng));
    return ids;
  }
  A.encounter = function (run) {
    const room=run.selected, i=room.floor, rng=A.rng(room.seed);
    const planned=run.bossRevision===2&&Object.hasOwn(A.bosses.catalog,room.bossId);
    const squad=planned?[room.bossId]:run.bestiary===1?A.monsterLineup(room,rng):classicLineup(room,rng);
    const size=run.starter?run.party.length:MAX_PARTY;
    const boss=(planned||room.type==='boss'&&run.bossRevision)?A.bosses.catalog[squad[0]]:null;
    const tactics=planned?boss:boss?.legacy||boss;
    const ids=tactics?[squad[0],...(tactics.start||[])]:squad.slice(0,Math.ceil(squad.length*size/MAX_PARTY));
    const growth=run.bestiary===1?A.BESTIARY_GROWTH:A.FLOOR_GROWTH;
    const scale=A.DIFFICULTY[run.difficulty].mult*(1+i*growth)*(size===1 ? .78 : size===2 ? .93 : 1);
    const useOldGates=run.mode==='battle'&&!run.mirroredEnemyDeployment;
    const centreY=(A.DEPLOY_ZONE.top+A.DEPLOY_ZONE.bottom)/2;
    const spacing=ids.length<=3?2.12:1.55;
    const weakened=['elite','boss'].includes(room.type)?A.relicTotal(A.relicEffects(run),'eliteHealth'):0;
    const hpFactor=1-Math.min(.6,weakened);
    const hundredths=value=>Math.round(value*100)/100;
    return ids.map((id,n)=>{
      const across=enemyRank[A.ENEMIES[id].role]+(rng()-.5)*.48;
      const lane=tactics?(n===0?0:n%2?-1:1):n-(ids.length-1)/2;
      const y=centreY+lane*spacing+(rng()-.5)*.44;
      const spot=useOldGates?oldEnemyGates[room.layout][n]:[hundredths(A.W-1-across),hundredths(y)];
      const meta={id,side:'enemy',uid:'e'+n,spot,scale,...(weakened?{healthScale:hpFactor}:{})};
      if(!tactics) return meta;
      if(n>0) return {...meta,scale:scale*.52,minion:true,size:31};
      const health=tactics.healthScale||(tactics.start||tactics.adds?1.3:1.48);
      const mid=room.type==='elite';
      return {...meta,bossKit:tactics,size:tactics.size||62,scale:scale*(mid?.72:1),
        healthScale:health*(mid?.76:1)*hpFactor};
    });
  };
  const rewardAmounts={battle:[25,30],elite:[46,46],boss:[110,100],treasure:[46,23],camp:[10,19],event:[29,24],shop:[0,0]};
  function finishRoom(p,description) {
    const r=p.run, room=r.selected, multiplier=A.DIFFICULTY[r.difficulty].reward;
    if(room.type!=='shop') p.acquired=emptyAcquisitions();
    const [baseGold,baseXp]=rewardAmounts[room.type];
    // A hero with a gold passive (the Goblin King) raises every room's payout while in the party.
    const greed=Math.max(0,...r.party.map(h=>A.HEROES[h.id]?.passive?.gold||0));
    const effects=A.relicEffects(r),elite=room.type==='elite'||room.type==='boss';
    const gold=room.type==='shop'?0:Math.round((baseGold+room.floor*2)*multiplier*(1+greed))+A.relicTotal(effects,'roomGold')+
      (elite?A.relicTotal(effects,'eliteGold'):0),xp=Math.round(baseXp*multiplier);
    const previous=A.level(p),previousCampPoints=A.campPoints(p);
    p.gold+=gold; p.xp+=xp; p.cleared++; r.gold+=gold; r.xp+=xp;
    const heroLevels=[];
    for(const member of r.party) {
      const before=A.heroProgress(p,member.id);
      const total=grantHeroXP(p,member.id,xp,before);
      if(A.heroLevel(total)>before.level) heroLevels.push(member.id);
    }
    const packs=[];
    const unlocked=A.unlockedPackThemes(p);
    const packRandom=A.rng(room.seed^0x7643af0b);
    const dropPack=id=>A.packVariant(id,rarity(A.packLootOdds(room.floor),packRandom));
    const recruits=unlocked.filter(pack=>pack.kind==='hero');
    const equipment=unlocked.filter(pack=>pack.kind==='gear');
    const bonusPack=pool=>dropPack(pool[room.seed%pool.length].id);
    const supplies=equipment.length?equipment:recruits;
    if(room.type==='elite'||(room.type==='battle'&&room.floor>=4&&packRandom()<.12+.07*(room.floor-4))) {
      packs.push(bonusPack(unlocked));
    }
    if(room.type==='boss') {
      packs.push(bonusPack(supplies),bonusPack(recruits));
      if(r.difficulty) packs.push(bonusPack(supplies));
      if(p.packs.pathfinders<A.starterPool(p).length) packs.push('pathfinders');
      p.wins++;
      p.beaten=Math.max(p.beaten,r.difficulty+1);
    }
    let relicOptions=null;
    if(room.type==='boss'||(room.type==='elite' && A.rng(room.seed^0x5bd1e995)()<A.ELITE_RELIC)) {
      const unowned=Object.keys(A.RELICS).filter(id=>!p.relics[id]);
      if(unowned.length) relicOptions=A.shuffle(unowned,A.rng(room.seed)).slice(0,3);
    }
    if(A.level(p)>previous) packs.push(dropPack(unlocked[(A.level(p)+room.seed)%unlocked.length].id));
    for(const id of packs) p.packs[id]++;
    const campPoints=A.campPoints(p)-previousCampPoints;
    r.campPoints=(r.campPoints||0)+campPoints;
    Object.assign(r,{floor:r.floor+1,lane:room.lane,recent:{description,gold,xp,packs,relic:null,relicOptions,heroLevels,campPoints,level:A.level(p)>previous},mode:room.type==='boss'?'end':'reward'});
    r.visits.push(room.id);
    r.packs+=packs.length;
    if(room.type==='boss') r.won=true;
  }
  // Room choices. Each campfire and shrine option trades something away.
  A.ROOM_EFFECTS={recover:.2,rest:.6,train:6,ward:25,wardCost:.15,herbs:.3};
  A.ELITE_RELIC=.3;
  const pct=n=>Math.round(n*100)+'%';
  const restore=(r,share)=>{
    for(const h of r.party) {
      const cap=A.runMaxHP(r,h);
      h.hp=Math.min(cap,h.hp+Math.ceil(cap*share));
    }
  };
  A.relicPending=p=>!!p.run?.recent?.relicOptions?.length;
  function awardRelic(p,id) {
    const r=p.run;
    const before=r.party.map(member=>A.runMaxHP(r,member));
    p.relics[id]=true;
    const drops=r.relicDrops??=[];
    if(!drops.includes(id)) drops.push(id);
    if(!A.activeRelics(r).includes(id)) (r.foundRelics??=[]).push(id);
    r.party.forEach((member,i)=>{member.hp=rescale(member.hp,before[i],A.runMaxHP(r,member));});
  }
  A.chooseRelic=(p,id)=>{
    const recent=p.run?.recent;
    if(!recent?.relicOptions?.includes(id) || p.relics[id]) return false;
    awardRelic(p,id);
    recent.relic=id;
    recent.relicOptions=null;
    return true;
  };
  const shopCatalog={gear:A.GEAR,boost:A.BOOST_CARDS,relic:A.RELICS};
  const shopKinds=Object.keys(shopCatalog);
  const shopPrices={gear:[39,58,78,108],boost:[32,46,64,85],relic:[65,85,110,145]};
  A.SHOP_REROLL_COST=25;
  A.shopPrice=(kind,id)=>shopPrices[kind]?.[shopCatalog[kind]?.[id]?.rarity];
  A.shopStock=p=>p.run?.mode==='event'&&p.run.selected?.type==='shop'?p.run.shop:null;
  const shopPackSlots=3;
  function rollShopPacks(p,room,rerolled) {
    const random=A.rng(room.seed^(rerolled?0x3d01b6f9:0x407ca5ed));
    const themes=A.unlockedPackThemes(p);
    const odds=A.packLootOdds(room.floor);
    const packs={};
    let available=[];
    for(let i=0;i<shopPackSlots;i++) {
      if(!available.length) available=[...themes];
      const theme=available.splice(Math.floor(random()*available.length),1)[0].id;
      const id=A.packVariant(theme,rarity(odds,random));
      packs[id]=(packs[id]||0)+1;
    }
    return packs;
  }
  function rollShop(p,run,previous=null) {
    const random=A.rng(run.selected.seed^(previous?0x1f6a3c9b:0x5e741fbc));
    const active=A.activeRelics(run);
    const offers={};
    for(const kind of shopKinds) {
      const pool=Object.keys(shopCatalog[kind]).filter(id=>id!==previous?.offers[kind]&&
        (kind!=='relic'||!active.includes(id)));
      const fresh=pool.filter(id=>kind==='gear'?!p.gear[id]:kind==='relic'?!p.relics[id]:true);
      offers[kind]=A.select(fresh.length?fresh:pool,random)||null;
    }
    return {offers,sold:[],packs:rollShopPacks(p,run.selected,!!previous),rerolled:!!previous};
  }
  function restoreShop(p,run) {
    const {shop}=run;
    if(!shop?.offers||!shopKinds.every(kind=>shop.offers[kind]===null||Object.hasOwn(shopCatalog[kind],shop.offers[kind]))) {
      return rollShop(p,run);
    }
    const offers=Object.fromEntries(shopKinds.map(kind=>[kind,shop.offers[kind]]));
    const sold=Array.isArray(shop.sold)?shopKinds.filter(kind=>offers[kind]&&shop.sold.includes(kind)):[];
    const rerolled=shop.rerolled===true;
    const entries=Object.entries(shop.packs||{});
    const valid=entries.length>0&&entries.length<=shopPackSlots&&entries.every(([id,count])=>
      A.packUnlocked(p,id)&&!A.PACKS[id].starter&&Number.isInteger(count)&&count>=0)&&
      entries.reduce((sum,[,count])=>sum+count,0)<=shopPackSlots;
    const packs=valid?Object.fromEntries(entries):rollShopPacks(p,run.selected,rerolled);
    return {offers,sold,packs,rerolled};
  }
  A.rerollShop=p=>{
    const stock=A.shopStock(p);
    if(!stock||stock.rerolled||p.gold<A.SHOP_REROLL_COST) return false;
    p.run.shop=rollShop(p,p.run,stock);
    p.gold-=A.SHOP_REROLL_COST;
    return true;
  };
  A.buyShopOffer=(p,kind,id)=>{
    const stock=A.shopStock(p);
    if(!stock||!shopKinds.includes(kind)||!id||stock.offers[kind]!==id||stock.sold.includes(kind)||
      kind==='relic'&&A.activeRelics(p.run).includes(id)) return false;
    const price=A.shopPrice(kind,id);
    if(!Number.isFinite(price)||p.gold<price) return false;
    if(kind==='gear') grantPackReward(p,'gear',id);
    else if(kind==='relic') awardRelic(p,id);
    else p.run.boosts.stash.push(id);
    p.gold-=price;
    stock.sold.push(kind);
    return true;
  };
  A.study=(p,id)=>{
    const growth=A.heroProgress(p,id);
    if(!A.canManage(p) || !A.hasHero(p,id) || growth.xp>=A.heroXPMax || p.shards<A.STUDY.cost) return false;
    p.shards-=A.STUDY.cost;
    grantHeroXP(p,id,A.STUDY.xp,growth);
    return true;
  };
  A.utility = (p,choice) => {
    const r=p.run, e=A.ROOM_EFFECTS;
    if(!r || r.mode!=='event') return false;
    const type=r.selected.type;
    const effects=A.relicEffects(r);
    let description;
    if(type==='camp' && choice==='heal') {
      const share=e.rest+A.relicTotal(effects,'rest');
      restore(r,share);
      description='Each hero recovered up to '+pct(share)+' of max HP.';
    } else if(type==='camp' && choice==='train') {
      r.trained=(r.trained||0)+1;
      description='+'+e.train+' attack for each hero for the rest of this run.';
      const heal=A.relicTotal(effects,'trainHeal');
      if(heal) {restore(r,heal);description+=' Recovered up to '+pct(heal)+' max HP.';}
    } else if(type==='shop' && choice==='leave') {
      if(!A.shopStock(p)) return false;
      r.shop=null;
      description='Visited the Pack Shop.';
    } else if(type==='treasure' && choice==='open') {
      const chest=A.rollChest(r,p.gear,p.relics);
      finishRoom(p,'Treasure found.');
      r.recent.chest={...chest,chooseOne:true,shards:0,viewed:false};
      return true;
    } else if(type==='event' && ['offer','leave'].includes(choice)) {
      if(choice==='offer') {
        const gain=e.ward+A.relicTotal(effects,'shrineWard');
        r.ward=(r.ward||0)+gain;
        for(const h of r.party) h.hp=Math.max(1,h.hp-Math.ceil(A.runMaxHP(r,h)*e.wardCost));
        description='+'+gain+' starting Shield in every remaining battle. Each hero lost '+pct(e.wardCost)+' of max HP.';
      } else {
        const share=e.herbs+A.relicTotal(effects,'herbs');
        restore(r,share);
        description='Each hero recovered up to '+pct(share)+' of max HP.';
      }
    } else return false;
    finishRoom(p,description);
    return true;
  };
  A.pickChestReward=(p,kind)=>{
    const run=p.run,chest=run?.mode==='reward'&&run.recent?.chest;
    if(!chest||chest.viewed||!['gear','relic','boost'].includes(kind)||!chest[kind]) return false;
    if(chest.chooseOne) {
      const id=chest[kind];
      if(kind==='gear') chest.shards=grantPackReward(p,'gear',id).shards;
      else if(kind==='relic') {
        awardRelic(p,id);
        run.recent.relic=id;
      } else run.boosts.stash.push(id);
    }
    chest.viewed=true;
    return true;
  };
  A.begin = (p) => {
    if(p.run?.mode!=='prepare') return false;
    p.run.mirroredEnemyDeployment=true;
    p.run.resourceCasting=true;
    p.run.mode='battle';
    return true;
  };
  A.continueAfterLoss=p=>{
    const run=p.run,pack=A.combatPack(p);
    if(run?.mode!=='loss'||!A.lives(run)||run.floor>=run.rooms.length||(pack&&!pack.viewed)) return false;
    run.mode='map';
    return true;
  };
  A.retryRoom=p=>{
    const run=p.run,pack=A.combatPack(p);
    if(run?.mode!=='retry'||!A.lives(run)||run.selected?.type!=='boss'||(pack&&!pack.viewed)) return false;
    run.mode='prepare';
    run.recent=null;run.report=null;
    return true;
  };
  A.finish = (p,roomId,result) => {
    const r=p.run;
    if(!r || r.mode!=='battle' || r.selected.id!==roomId) return false;
    r.report=result.frames?A.battleReport(result,r):null;
    const combatPack=A.rollCombatPack(r.selected,result.won,A.MAX_LIVES-A.lives(r));
    if(!result.won) {
      r.lives=Math.max(0,A.lives(r)-1);
      p.acquired=emptyAcquisitions();r.won=false;
      if(r.lives&&r.selected.type==='boss') r.mode='retry';
      else {
        markLostRoom(r,r.selected);
        r.mode=r.lives?'loss':'end';
      }
      r.recent={combatPack};r.packs++;
      return true;
    }
    const recovery=r.camp?.includes('fieldMedicine') ? .26 : A.ROOM_EFFECTS.recover;
    const bonusHealing=A.relicTotal(A.relicEffects(r),'afterBattle');
    for(const h of r.party) {
      const cap=A.runMaxHP(r,h);
      const hp=Math.max(0,result.hp[h.id]||0);
      h.hp=Math.min(cap,hp+Math.ceil(cap*recovery)+(hp?bonusHealing:0));
    }
    finishRoom(p,r.selected.type==='boss'?'You defeated the dungeon boss.':'Each hero recovered up to '+pct(recovery)+' of max HP.');
    r.recent.combatPack=combatPack;r.packs++;
    if(r.mode==='reward'&&result.frames?.length) r.recent.battlefield=clearedBattlefield(r,{
      layout:r.selected.layout,units:result.frames.at(-1).units.filter(unit=>unit.side==='party'&&!unit.echo),
    });
    return true;
  };
})(globalThis.ArenaParty ||= {});
