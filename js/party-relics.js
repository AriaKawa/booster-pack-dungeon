// Relics found on an expedition stack with the one keepsake chosen from camp.
(function (A) {
  const effect=(name,rarity,icon,text,...effects)=>({name,rarity,icon,text,effects});
  const stats=(name,rarity,icon,text,stats,roles)=>({name,rarity,icon,text,stats,roles});
  Object.assign(A.RELICS,{
    coalfang:effect('Coalfang Core',1,'flame','Every hero deals 7 extra fire damage on basic attacks.',['element',7,'fire',1]),
    hoarfang:effect('Hoarfang',1,'shard','Every third basic attack deals 12 extra frost damage and Slows for 2 seconds.',['element',12,'frost',3]),
    stormseed:effect('Stormseed Cage',2,'spell','Every third basic attack deals 16 extra lightning damage and briefly Stuns.',['element',16,'storm',3]),
    murk:effect('Murkstone Lens',1,'tonic','Every third basic attack deals 9 extra venom damage and applies 3 Poison for 3 seconds.',['element',9,'venom',3]),
    gravelight:effect('Gravelight Needle',2,'blade','Basic attacks deal 5 extra radiant damage. Each hero’s first attack deals 15 more.',['element',5,'radiant',1],['attack',15,0]),
    oath:effect('First Drawn Blade',0,'blade','Each hero’s first basic attack deals 14 extra damage.',['attack',14,0]),
    anvil:effect('Sixbeat Anvil',1,'hammer','Every sixth basic attack deals 24 extra damage.',['attack',24,6]),
    redcord:effect('Red Thread Loop',2,'heart','Every hero heals for 16% of basic attack damage dealt.',['drain',.16]),
    tangle:effect('Briar Knuckle',0,'barrier','Every hero reflects 5 damage to melee attackers.',['reflect',5]),
    quarry:effect('Quarry Weight',1,'hammer','Every hero deals 8 extra basic attack damage in Elite and boss fights.',['eliteAttack',8]),
    needle:effect('Copper Needlewheel',2,'compass','Every 5 seconds, each hero shocks the closest enemy within 4 paces for 11 lightning damage.',['pulse',11,'storm',50]),
    drum:effect('Sunrise Drum',0,'speed','At the start of battle, every hero gains Haste for 2.5 seconds.',['openingStatus','party','haste',0,25]),
    redsun:effect('Red Sun Pennant',1,'flame','At the start of battle, every hero gains 9 Fury for 4 seconds.',['openingStatus','party','fury',9,40]),
    chalk:effect('Witch’s Chalk',0,'spell','All enemies start battle Marked for 4 seconds.',['openingStatus','enemy','mark',0,40]),
    locket:effect('Ashen Locket',1,'idol','All enemies start battle Weakened for 5 seconds.',['openingStatus','enemy','weak',0,50]),
    fogglass:effect('Dawnfog Glass',1,'tonic','All enemies start battle Slowed for 3 seconds.',['openingStatus','enemy','slow',0,30]),
    spark:effect('Caged Spark',1,'flame','Heroes start with 25% Mana or Energy. Other heroes charge their first ability 25% faster.',['charge',.25]),
    ampoule:effect('Bloom Ampoule',0,'tonic','Every hero heals 16 HP at the start of battle.',['openingHeal',16]),
    skirt:effect('Layered Lamella',1,'mail','The first damaging hit each hero takes is reduced by up to 18 damage.',['firstGuard',18]),
    shell:effect('Molt Shell',1,'shield','Every 4 seconds, heroes without Shield gain 20 Shield.',['reform',20,40]),
    lantern:effect('Last Watch Lantern',1,'heart','Once per battle, each hero gains 38 Shield the first time they fall below half HP.',['lowShield',38]),
    marrow:effect('Marrow Knot',2,'cross','Once per battle, each hero heals 35 HP the first time they fall below half HP.',['lowHeal',35]),
    coalbell:effect('Cinder Chime',2,'flame','Once per battle, each hero gains 12 Fury for 4 seconds the first time they fall below half HP.',['lowFury',12,40]),
    beacon:effect('Twin Beacon',3,'cross','Once per fight, revive the first fallen hero with 30% HP.',['revive',.30]),
    skullbead:effect('Carrion Bead',0,'cross','Heroes heal 12 HP when they defeat an enemy.',['killHeal',12]),
    drumheart:effect('War-Heart Drum',2,'hammer','When a hero defeats an enemy, all heroes gain Haste for 2 seconds.',['killHaste',20]),
    sparkwhistle:effect('Huntsman’s Whistle',1,'compass','When a hero defeats an enemy, gain 8 Mana or Energy. Timed abilities recharge 0.8 seconds sooner.',['killCharge',8]),
    silkbanner:effect('Silk Victory Banner',1,'cross','After winning a fight, each surviving hero recovers 24 more HP.',['afterBattle',24]),
    widdershins:effect('Widdershins Charm',2,'idol','Elite and boss enemies start with 12% less max HP.',['eliteHealth',.12]),
    levy:effect('Copper Levy',0,'gold','Earn 8 extra Gold from every cleared room.',['roomGold',8]),
    guild:effect('Bounty Medallion',1,'gold','Earn 30 extra Gold from Elite and boss victories.',['eliteGold',30]),
    pillow:effect('Trail Quilt',0,'flame','Resting at a campfire restores an extra 18% of max HP.',['rest',.18]),
    whet:effect('Camp Wheel',0,'hammer','Training at a campfire also restores 15% of max HP.',['trainHeal',.15]),
    herbs:effect('Shrine Herbarium',0,'tonic','Gathering herbs at a shrine restores an extra 18% of max HP.',['herbs',.18]),
    altar:effect('Votive Crown',1,'shard','Taking a shrine ward grants 25 additional Shield in future battles.',['shrineWard',25]),
    mothpin:effect('Gilded Moth',1,'chest','Upgrade the rarity of chest equipment 30% of the time.',['gearLuck',.30]),
    lookingglass:effect('Clearwater Lens',1,'compass','Chests are 20 percentage points more likely to contain a Stat Boost.',['boostChance',.20]),
    singedsigil:stats('Singed Sigil',1,'spell','Mages gain 12 skill power and 15% ability haste.',{skill:12,abilityRate:15},['Mage']),
    bulwark:stats('Oathbound Plate',1,'shield','Tanks gain 4 Guard and 24 starting Shield.',{guard:4,opening:24},['Tank']),
    fletching:stats('Ivory Fletching',1,'bow','Rangers gain 1 range and 10% critical chance.',{range:1,crit:10},['Ranger']),
    atlas:stats('Pilgrim Chart',1,'speed','Fighters gain 12% move speed and 14% attack speed.',{moveRate:12,attackRate:14},['Fighter']),
    whitecord:stats('White Cord',1,'cross','Supports gain 13 healing power and 15% ability haste.',{heal:13,abilityRate:15},['Support']),
    glassmask:stats('Glass Falcon Mask',2,'bow','Every hero gains 18% critical chance and 20% critical damage, but loses 24 max HP.',{crit:18,critPower:20,hp:-8}),
    blackstone:stats('Blackstone Mantle',2,'mail','Every hero gains 54 max HP and 3 Guard, but moves 14% slower.',{hp:18,guard:3,moveRate:-14}),
    redcrown:stats('Flare Diadem',3,'crown','Every hero gains 24% attack speed and 25% ability haste, but loses 2 Guard.',{attackRate:24,abilityRate:25,guard:-2}),
  });
  const oldTiers={hearth:0,prism:0,warden:0,bell:0,moss:1,hourglass:1,boots:0,vial:1,heart:1};
  for(const [id,rarity] of Object.entries(oldTiers)) A.RELICS[id].rarity=rarity;
  A.RELICS.moss.text='Every hero gains 24 max HP and 10 healing power.';

  A.activeRelics=(run,keepsake=run?.relic)=>[...new Set([keepsake,...(run?.foundRelics||[])])]
    .filter(id=>typeof id==='string'&&Object.hasOwn(A.RELICS,id));
  A.relicEffects=run=>{
    const effects=Object.create(null);
    for(const id of A.activeRelics(run)) for(const [kind,...args] of A.RELICS[id].effects||[]) {
      (effects[kind]??=[]).push(args);
    }
    return effects;
  };
  A.relicTotal=(effects,kind)=>(effects[kind]||[]).reduce((sum,[value])=>sum+value,0);
  A.CHEST_BOOST_ODDS=.28;
  A.CHEST_RARITY_ODDS=[57,30,11,2];
  A.rollChest=(run,gearOwned,relicsOwned)=>{
    const random=A.rng(run.selected.seed^0x63bf204b),effects=A.relicEffects(run);
    const tier=()=>{
      const r=random()*100;
      let bound=0;
      return A.CHEST_RARITY_ODDS.findIndex(percent=>r<(bound+=percent));
    };
    const roll=(pool,rarity,owned)=>{
      const matching=pool.filter(([,item])=>item.rarity===rarity);
      const fresh=matching.filter(([id])=>!owned[id]);
      return A.select(fresh.length?fresh:matching.length?matching:pool,random)[0];
    };
    const lootTier=tier();
    const gearTier=Math.min(3,lootTier+(random()<A.relicTotal(effects,'gearLuck')?1:0));
    const gear=roll(Object.entries(A.GEAR),gearTier,gearOwned);
    const held=A.activeRelics(run);
    const relic=roll(Object.entries(A.RELICS).filter(([id])=>!held.includes(id)),tier(),relicsOwned);
    const boost=random()<Math.min(.95,A.CHEST_BOOST_ODDS+A.relicTotal(effects,'boostChance'))?
      A.select(Object.keys(A.BOOST_CARDS),random):null;
    return {gear,relic,boost};
  };
})(globalThis.ArenaParty);
