// Original hero and equipment catalog for the party dungeon.
(function (A) {
  A.ROLES = {
    Tank:    { mark: 'shield', color: '#81a9d6', hp: 210, power: 19, reach: 1, period: 11, move: 4, focus: 'near' },
    Fighter: { mark: 'blade',  color: '#dc9a77', hp: 158, power: 28, reach: 1, period: 9,  move: 3, focus: 'near' },
    Ranger:  { mark: 'bow',    color: '#9aba7d', hp: 114, power: 27, reach: 5, period: 10, move: 4, focus: 'exposed' },
    Mage:    { mark: 'spell',  color: '#ac9acc', hp: 109, power: 31, reach: 4, period: 12, move: 4, focus: 'cluster' },
    Support: { mark: 'cross',  color: '#e0c38e', hp: 131, power: 16, reach: 3, period: 11, move: 4, focus: 'near' },
  };
  A.RARITIES = [
    { name: 'Common', color: '#c3d2ca', shards: 5, craft: 30 },
    { name: 'Rare', color: '#83c0ef', shards: 15, craft: 80 },
    { name: 'Epic', color: '#cf9ce7', shards: 40, craft: 180 },
    { name: 'Legendary', color: '#f6cb78', shards: 95, craft: 400 },
  ];
  // Balance knobs. VITALITY multiplies every unit's final max HP so fights last long enough for skills to matter.
  A.VITALITY = 3;
  A.RARITY_STATS = .12;
  // Skill effects are [verb, amount, radius/duration if used]. The engine and inspect text use the same data.
  const roster = {
    Tank: [
      ['flint','Flint Gateward',0,'#85a9ce','Shieldwall',55,[['shieldTeam',34,2],['taunt',0,22]]],
      ['briar','Briar Bastion',0,'#899d68','Bramble Rampart',53,[['shield',53],['thorns',7,37]]],
      ['moth','Moth Sentinel',0,'#c89db3','Lantern Screen',52,[['guardWeak',60],['slow',0,26]]],
      ['rook','Rook Ashplate',1,'#a78b77','Bellbreaker',51,[['blast',24,1],['stun',0,10],['taunt',0,20]]],
      ['tide','Tidekeeper Ossa',1,'#80c4bf','Undertow Anchor',60,[['pull',0,2],['shield',75],['weak',0,35]]],
      ['granite','Granite Courier',1,'#b4aba2','Take the Weight',54,[['guardWeak',56],['healSelf',40],['cleanse',0,2]]],
      ['copper','Copper Nun',1,'#c28471','Copper Halo',56,[['shieldTeam',29,3],['fury',6,33]]],
      ['cairn','Cairn of Names',2,'#9c91b3','Raise the Cairn',62,[['summon',68],['shieldTeam',24,2]]],
      ['salt','Saltbound Etta',2,'#adb7c8','Quiet Quarantine',58,[['cleanse',0,4],['shieldTeam',38,4],['weak',0,28]]],
      ['meridian','Meridian Colossus',3,'#edd192','Stand Beyond Time',67,[['shield',85],['taunt',0,30],['thorns',10,44]]]
    ],
    Fighter: [
      ['wren','Wren Cinderfoot',0,'#e48469','Crosscut',44,[['dash',0],['hit',51]]],
      ['boar','Boarhook Mae',0,'#cbb17a','Hook and Hew',47,[['pull',0,1],['hit',45],['bleed',5,24]]],
      ['yarrow','Yarrow Knuckles',0,'#af956c','Pocket Sand',43,[['blast',24,1],['weak',0,27]]],
      ['sable','Sable Doorjack',1,'#987aa3','Iron Lunge',47,[['dash',0],['hit',58],['stun',0,8]]],
      ['fen','Fen Butcher',1,'#ac6e79','Red Harvest',52,[['blast',38,1],['bleed',7,34],['healSelf',18]]],
      ['bell','Bell of Mourning',1,'#b5aca2','Grave Vow',56,[['shield',49],['fury',13,38],['hit',22]]],
      ['kestrel','Kestrel Dancer',1,'#d9a181','Step Through',46,[['dash',0],['blast',44,1],['haste',0,25]]],
      ['ox','Ox Under Glass',2,'#9bb4b5','Shatter Stance',57,[['blast',61,2],['slow',0,31]]],
      ['ink','Inkhand Riven',2,'#9b80c1','Final Signature',58,[['weakTarget',0],['dash',0],['execute',76,30]]],
      ['hush','Hush, the Last Blade',3,'#f0c77c','Blade Without a Name',56,[['weakTarget',0],['dash',0],['execute',96,38],['shield',30]]]
    ],
    Ranger: [
      ['reed','Reed Dawnsight',0,'#a1bd79','Pinning Arrow',49,[['hit',43],['slow',0,30]]],
      ['kite','Kite of Bracken',0,'#9bab86','Clear the Lane',46,[['line',39],['push',0,2]]],
      ['pike','Pike Brassbow',0,'#c1ad75','Splinter Shot',50,[['blast',33,1],['mark',0,25]]],
      ['mink','Mink Lantern-Eye',1,'#b29ccb','Gapfinder',46,[['weakTarget',0],['hit',57],['mark',0,29]]],
      ['catkin','Catkin Arrowhand',1,'#bd9873','Rain of Fletching',55,[['blast',49,2],['slow',0,17]]],
      ['osprey','Osprey of Cairns',1,'#99b9d1','Barbed Circuit',49,[['line',52],['bleed',5,29]]],
      ['shell','Shellback Nera',1,'#8bbcad','Bolt and Buckle',53,[['hit',56],['guardWeak',36]]],
      ['glass','Glassfin Cato',2,'#a7c7b8','Horizon Needle',57,[['farTarget',0],['line',71],['mark',0,30]]],
      ['winter','Winter Hare',2,'#c8d0db','Whiteout Volley',59,[['blast',49,2],['slow',0,39],['weak',0,29]]],
      ['sundial','Sundial Archer',3,'#ead380','Thirteenth Hour',58,[['line',79],['stun',0,12],['haste',0,38]]]
    ],
    Mage: [
      ['cinder','Cinder Vale',0,'#e59c70','Coalburst',54,[['blast',43,1],['burn',5,25]]],
      ['drizzle','Drizzle Mair',0,'#84b3ce','Rime Step',48,[['blast',29,1],['slow',0,33]]],
      ['morrow','Morrow Wick',0,'#a999c9','Faltering Flame',49,[['hit',48],['weak',0,29]]],
      ['nacre','Nacre Voss',1,'#afb8d2','Mirror Crack',55,[['line',51],['mark',0,31]]],
      ['fungal','Fungal Adept Dusk',1,'#a8aa72','Spore Ring',58,[['blast',29,2],['poisonCloud',7,38]]],
      ['volt','Volt of the Vault',1,'#d1b678','Forked Lightning',52,[['chain',59,3]]],
      ['vellum','Vellum Witch',1,'#a38eb0','Illegible Ward',58,[['blast',40,1],['stun',0,12],['guardWeak',27]]],
      ['orbit','Orbit Reader',2,'#8aaac6','Falling Orbit',62,[['pull',0,2],['blast',69,2]]],
      ['ember','Ember Oracle',2,'#d68d78','Kiln Scripture',61,[['blast',61,2],['burnCloud',8,35]]],
      ['astral','Astral Archivist',3,'#ddc3f0','Index the Unmade',64,[['chain',92,5],['mark',0,40],['stun',0,14]]]
    ],
    Support: [
      ['moss','Moss Brightwick',0,'#b4c688','Field Dressing',42,[['heal',66],['cleanse',0,1]]],
      ['clove','Clove Hearthhand',0,'#d5a183','Ember Supper',47,[['healTeam',38,3]]],
      ['purl','Purl Lanternbearer',0,'#e1c795','Keep the Wick',48,[['guardWeak',60],['heal',22]]],
      ['juniper','Juniper Vell',1,'#8ec3b4','Wind at Your Back',49,[['hasteTeam',0,38],['heal',34]]],
      ['bottle','Bottle Saint',1,'#a8b5ca','Blue Draught',55,[['heal',75],['shieldTeam',23,2]]],
      ['vesper','Vesper Bell',1,'#c9b0d1','Low Vesper',52,[['cleanse',0,4],['healTeam',44,4]]],
      ['penny','Penny Ashsinger',1,'#ca9f75','Marching Song',52,[['furyTeam',8,39],['heal',35]]],
      ['rill','Rill of the Reeds',2,'#9dcbc0','Banks of Mercy',57,[['healTeam',55,5],['guardWeak',58]]],
      ['echo','Echo Shepherd',2,'#b8a3bb','Second Voice',62,[['summon',56],['furyTeam',9,42],['heal',49]]],
      ['aurora','Aurora, Dawnkeeper',3,'#f0cf82','Light After Night',67,[['revive',58],['healTeam',52,5],['cleanse',0,5]]]
    ],
  };
  // Non-human Legendaries drawn on their own sheet. Columns after steps: art cell on the Legends sheet.
  const legends = [
    ['gravesteel','Gravesteel, the Living Sword','Tank',3,'#b9c4d8','Turn the Blade',48,[['stance',0]]],
    ['dolly','Dolly','Mage',3,'#e7b6c8','Pins and Needles',55,[['hit',52],['weak',0,35],['mark',0,35]]],
    ['ratking','The Rat King','Ranger',3,'#a89a7c','Plague Call',58,[['raise',2,'rat'],['poisonCloud',5,30]]],
    ['necro','Ossric the Necromancer','Mage',3,'#a7d3a0','Raise Dead',60,[['raise',2,'skeleton']]],
    ['druid','Thistlemoss, Plant Spirit','Support',3,'#9fd07c','Overgrowth',55,[['healTeam',40,4],['entangle',2,12]]],
    ['goblinking','The Goblin King','Tank',3,'#b4c46a','Royal Decree',58,[['raise',2,'goblin'],['taunt',0,25],['furyTeam',6,30]]],
  ];
  const makeHero=(role,[id,name,rarity,color,skill,charge,steps],index,extra={})=>{
    // Each rarity tier above Common adds a share of base HP and attack.
    const grade=1+A.RARITY_STATS*rarity;
    return [id,{id,name,role,rarity,color,skill,charge,steps,index,hp:Math.round((A.ROLES[role].hp + (index % 4 - 1) * 6)*grade),
      power:Math.round((A.ROLES[role].power + (index % 3 - 1) * 2)*grade),...extra}];
  };
  A.HEROES = Object.fromEntries([
    ...Object.entries(roster).flatMap(([role, list]) => list.map((entry, index) => makeHero(role,entry,index))),
    ...legends.map(([id,name,role,...rest],cell)=>makeHero(role,[id,name,...rest],10+cell,{sheet:'Legends',cell})),
  ]);
  // Passives. Heroes marked only have no Ability: their passive is the whole kit.
  // Hooks: attack (every nth attack), every (ticks), start, kill, low (once below a share of HP),
  // allyDeath, foeDeath, cast (after the ability) and undying (return once with a share of HP).
  A.PASSIVES = {
    briar:{name:'Bramble Hide',only:true,hooks:[{on:'start',steps:[['thorns',12,600]]},{on:'every',every:40,steps:[['nova',20,1.5]]}]},
    granite:{name:'Bedrock',only:true,hooks:[{on:'low',at:.5,steps:[['shield',160],['cleanse',0,1],['taunt',0,30]]},{on:'every',every:50,steps:[['guardWeak',35]]}]},
    yarrow:{name:'Haymaker',only:true,hooks:[{on:'attack',n:3,steps:[['hit',34],['stun',0,6]]}]},
    fen:{name:'Bloodthirst',only:true,trigger:'leech',hooks:[{on:'kill',steps:[['healSelf',50],['fury',8,30]]}]},
    osprey:{name:'Barbed Shafts',only:true,hooks:[{on:'attack',n:1,steps:[['bleed',4,25]]}]},
    shell:{name:'Shell Up',only:true,hooks:[{on:'low',at:.55,steps:[['shield',140],['thorns',8,60]]},{on:'attack',n:3,steps:[['guardWeak',25]]}]},
    fungal:{name:'Spore Cloud',only:true,hooks:[{on:'every',every:30,steps:[['poisonCloud',6,30]]}]},
    volt:{name:'Static Charge',only:true,hooks:[{on:'attack',n:3,steps:[['chain',34,3]]}]},
    clove:{name:'Hearth',only:true,hooks:[{on:'every',every:40,steps:[['healTeam',18,3]]}]},
    penny:{name:'Marching Song',only:true,hooks:[{on:'every',every:60,steps:[['furyTeam',7,35]]}]},
    meridian:{name:'Timeless',hooks:[{on:'every',every:60,steps:[['shield',40]]}]},
    hush:{name:'Unseen',hooks:[{on:'kill',steps:[['ready',0]]}]},
    sundial:{name:'Clockwork',hooks:[{on:'attack',n:4,steps:[['hit',30]]}]},
    astral:{name:'Constellation',hooks:[{on:'cast',steps:[['haste',0,30]]}]},
    aurora:{name:'First Light',hooks:[{on:'start',steps:[['shieldTeam',30,9]]}]},
    gravesteel:{name:'Two Forms',hooks:[]},
    dolly:{name:'Stitched Together',hooks:[{on:'undying',hp:.5,steps:[]}]},
    ratking:{name:'Swarm',hooks:[{on:'every',every:50,steps:[['raise',1,'rat']]}]},
    necro:{name:'Grave Harvest',hooks:[{on:'foeDeath',steps:[['raise',1,'']]}]},
    druid:{name:'Photosynthesis',hooks:[{on:'every',every:35,steps:[['heal',22]]}]},
    goblinking:{name:'Tribute',gold:.25,hooks:[{on:'foeDeath',steps:[['shield',25]]}]},
  };
  for (const [id,passive] of Object.entries(A.PASSIVES)) {
    const hero=A.HEROES[id];
    hero.passive=passive;
    if(passive.only) { hero.steps=[]; hero.charge=null; hero.skill=null; }
  }
  Object.assign(A.HEROES.gravesteel,{
    stances:{guard:{guard:6},edge:{power:14,period:2}},
    stanceSteps:{guard:[['shield',60],['taunt',0,25]],edge:[['blast',50,1]]},
  });
  A.STANCE_NAMES={guard:'Guard Form',edge:'Edge Form'};
  // The name shown for a hero's kit: the Ability, or the Passive for passive-only heroes.
  A.kitName=hero=>hero.skill||hero.passive?.name||'';
  // Creatures raised by heroes. HP is before the global vitality multiplier; power is a share of the owner's attack.
  A.CREATURES={
    rat:{name:['rat','rats'],role:'Fighter',hp:26,power:.28,cap:4,look:{id:'rat',sheet:'Legends',cell:6}},
    goblin:{name:['goblin','goblins'],role:'Fighter',hp:55,power:.45,cap:2,look:{id:'goblin',sheet:'Legends',cell:7}},
    sapling:{name:['sapling','saplings'],role:'Support',hp:45,power:.2,cap:2,steps:[['heal',18]],charge:40,look:{id:'sapling',sheet:'Legends',cell:8}},
    skeleton:{name:['skeleton warrior','skeleton warriors'],role:'Fighter',hp:50,power:.45,cap:4,look:{id:'crawler',enemy:true}},
    archer:{name:['bone archer','bone archers'],role:'Ranger',hp:38,power:.45,cap:4,look:{id:'bonebow',enemy:true}},
    colossus:{name:['bone colossus','bone colossi'],role:'Tank',hp:200,power:.8,cap:1,size:46,look:{id:'knight',enemy:true}},
  };
  A.creatureName=(kind,n)=>kind&&A.CREATURES[kind]?A.CREATURES[kind].name[n===1?0:1]:(n===1?'raised ally':'raised allies');
  // A fixed sample of four active kits per role gains damage-charged abilities.
  const abilityCosts={
    Energy:{tide:46,goblinking:54,ox:46,ink:48,kestrel:43,wren:39,catkin:45,mink:37,winter:49,reed:39},
    Mana:{copper:42,cairn:45,orbit:50,necro:54,nacre:43,cinder:40,juniper:42,aurora:56,druid:47,rill:43},
  };
  for(const [type,costs] of Object.entries(abilityCosts)) {
    for(const [id,cost] of Object.entries(costs)) A.HEROES[id].resource={type,cost};
  }
  A.STARTERS = ['flint','wren','reed','moss','cinder'];
  A.SLOTS = ['Weapon','Armor','Charm'];
  const bases = [
    ['Shortsword','Weapon','blade',{power:8}], ['Longbow','Weapon','bow',{power:5,range:1}],
    ['Runestaff','Weapon','spell',{power:4,skill:10}], ['Warhammer','Weapon','hammer',{power:12,period:-1}],
    ['Mail','Armor','mail',{hp:27,guard:2}], ['Plate','Armor','shield',{hp:48,guard:3,move:-1}],
    ['Waycoat','Armor','coat',{hp:19,move:1}], ['Mantle','Armor','mantle',{hp:23,skill:4}],
    ['Ring','Charm','ring',{period:1}], ['Lantern','Charm','lantern',{heal:12}],
    ['Idol','Charm','idol',{skill:10}], ['Compass','Charm','compass',{move:1,period:1}],
  ];
  const marks = [
    ['Iron',0,{hp:8,guard:1},''], ['Ember',0,{power:3},'burn'],
    ['Reed',0,{move:1},''], ['Wellspring',1,{heal:11},'renew'],
    ['Venomglass',1,{skill:4},'venom'], ['Duskthorn',1,{hp:14},'thorn'],
    ['Starforged',2,{power:5,skill:6},'echo'], ['Frostbound',2,{guard:2},'frost'],
    ['Oathgold',3,{hp:22,power:4},'oath'], ['Moonwake',3,{skill:11,period:1},'leech'],
  ];
  A.GEAR = Object.fromEntries(bases.flatMap(([name,slot,icon,base], b) => marks.map(([label,rarity,bonus,trigger], m) => {
    const stats={...base};
    for (const [key,value] of Object.entries(bonus)) stats[key]=(stats[key]||0)+value;
    const id='g'+b+'_'+m;
    return [id,{id,name:label+' '+name,slot,icon,rarity,stats,trigger}];
  })));
  A.TRIGGERS = {
    burn:'Every third attack inflicts Burn.', renew:'Recover 14 HP every 5 seconds.',
    venom:'Every third attack inflicts Poison.', thorn:'Reflect 4 damage from adjacent attackers.',
    echo:'Every third attack deals 12 extra damage.', frost:'Every third attack Slows its target.',
    oath:'Start combat with 36 Shield.', leech:'Heal for 20% of basic attack damage.',
  };
  const byRole = roles=>Object.keys(A.HEROES).filter(k=>roles.includes(A.HEROES[k].role));
  const bySlot = slot=>Object.keys(A.GEAR).filter(id=>A.GEAR[id].slot===slot);
  A.PACKS = {
    vanguard:{id:'vanguard',name:'Vanguard',kind:'hero',color:'#d48e70',light:'#f0c3a2',shape:'blade',price:70,caption:'Tanks and fighters',pool:byRole(['Tank','Fighter'])},
    pathfinders:{id:'pathfinders',name:'Starter Recruit Pack',kind:'hero',starter:true,color:'#72aa89',light:'#d3ebba',price:55,
      caption:'Unlock one Common hero as a permanent starter',art:'assets/packs/starter-foil.png',
      pool:[...A.STARTERS,...Object.values(A.HEROES).filter(hero=>hero.rarity===0&&!A.STARTERS.includes(hero.id)).map(hero=>hero.id)]},
    arcana:{id:'arcana',name:'Arcana',kind:'hero',color:'#a897ce',light:'#dbcaed',shape:'spell',price:70,caption:'Mages and supports',pool:byRole(['Mage','Support'])},
    wilds:{id:'wilds',name:'Wilds',kind:'hero',color:'#9bba7a',light:'#cfdda2',shape:'bow',price:70,caption:'Rangers, supports and fighters',pool:byRole(['Ranger','Support','Fighter'])},
    armory:{id:'armory',name:'Armory',kind:'gear',color:'#8eb9cf',light:'#c5dfe5',shape:'shield',price:80,caption:'Weapons, armor and charms',pool:Object.keys(A.GEAR)},
  };
  Object.assign(A.PACKS,{
    weapons:{id:'weapons',name:'Weapons',kind:'gear',color:'#de797b',light:'#ffd7ac',shape:'blade',price:80,
      caption:'Swords, bows, staves and hammers',pool:bySlot('Weapon'),art:'assets/packs/weapons-foil.png'},
    armor:{id:'armor',name:'Armor',kind:'gear',color:'#78b9cb',light:'#c9f9ff',shape:'mail',price:80,
      caption:'Mail, plate, coats and mantles',pool:bySlot('Armor'),art:'assets/packs/armor-foil.png'},
    charms:{id:'charms',name:'Charms',kind:'gear',color:'#b77ace',light:'#ffccfe',shape:'ring',price:80,
      caption:'Rings, lanterns, idols and compasses',pool:bySlot('Charm'),art:'assets/packs/charms-foil.png'},
  });
  A.PACK_TIERS=['Standard','Rare','Super Rare'];
  A.packVariant=(theme,tier)=>tier===0?theme:theme+(tier===1?'-rare':'-super-rare');
  for(const theme of Object.values(A.PACKS).filter(pack=>!pack.starter)) {
    for(const tier of [1,2]) {
      const id=A.packVariant(theme.id,tier);
      A.PACKS[id]={...theme,id,tier,theme:theme.id,name:A.PACK_TIERS[tier]+' '+theme.name,
        light:tier===1?'#a9dcf5':'#dfbdff',price:theme.price+(tier===1?45:95)};
    }
  }
  A.RELICS={
    hearth:{name:'Hearthstone',icon:'flame',stats:{opening:22},text:'Every hero starts each battle with 22 Shield.'},
    prism:{name:'Flintglass Prism',icon:'shard',stats:{skill:6},text:'Every hero gains 6 skill power.'},
    warden:{name:'Warden’s Seal',icon:'barrier',stats:{guard:2},text:'Every hero gains 2 Guard.'},
    bell:{name:'Marching Bell',icon:'hammer',stats:{power:5},text:'Every hero gains 5 attack.'},
    moss:{name:'Mossbound Idol',icon:'idol',stats:{heal:10,hp:8},text:'Every hero gains 8 maximum HP and 10 healing power.'},
    hourglass:{name:'Brass Hourglass',icon:'speed',stats:{period:1},text:'Every hero attacks faster.'},
    boots:{name:'Pathfinder Boots',icon:'coat',stats:{move:1},text:'Every hero moves faster.'},
    vial:{name:'Sap Vial',icon:'tonic',stats:{},trigger:'renew',text:'Every hero recovers 14 HP every 5 seconds.'},
    heart:{name:'Ember Heart',icon:'heart',stats:{},trigger:'burn',text:'Every hero inflicts Burn with every third attack.'},
  };
  // Team synergies. A role pair empowers that role (or the whole party); four different roles empower everyone.
  A.SYNERGIES={
    company:{name:'Full Company',icon:'cards',need:'Four different roles',stats:{power:3,skill:4},text:'Every hero gains 3 attack and 4 skill power.'},
    Tank:{name:'Shield Wall',icon:'shield',need:'Two Tanks',stats:{opening:80},text:'Every hero starts each battle with 80 Shield.'},
    Fighter:{name:'Bloodlust',icon:'blade',need:'Two Fighters',roles:['Fighter'],stats:{power:7,period:1},text:'Fighters gain 7 attack and attack faster.'},
    Ranger:{name:'Crossfire',icon:'bow',need:'Two Rangers',roles:['Ranger'],stats:{range:.8,power:4},text:'Rangers gain 0.8 range and 4 attack.'},
    Mage:{name:'Resonance',icon:'spell',need:'Two Mages',roles:['Mage'],stats:{skill:12},text:'Mages gain 12 skill power.'},
    Support:{name:'Sanctuary',icon:'cross',need:'Two Supports',stats:{guard:2},text:'Every hero gains 2 Guard.'},
  };
  // Shards can train any owned hero, so benched recruits can catch up.
  A.STUDY={cost:40,xp:120};
  // A difficulty opens after a boss win on the one below it, or at the listed player level.
  A.DIFFICULTY = [
    {name:'Delver',mult:1.05,reward:1,level:1},
    {name:'Veteran',mult:1.45,reward:1.5,level:6},
    {name:'Nightmare',mult:2.15,reward:2,level:12},
  ];
  A.FLOOR_GROWTH = .06;
  A.ENEMIES = {
    crawler:{name:'Crypt Crawler',role:'Fighter',hp:73,power:15,color:'#ae9880',skill:'Raking Claw',charge:54,steps:[['hit',23],['bleed',3,22]]},
    guardian:{name:'Graven Guard',role:'Tank',hp:116,power:14,color:'#8097aa',skill:'Stand Firm',charge:57,steps:[['shield',32],['taunt',0,18]]},
    bonebow:{name:'Bonebow',role:'Ranger',hp:63,power:17,color:'#bbb39f',skill:'Bone Splinter',charge:59,steps:[['hit',22],['slow',0,20]]},
    emberling:{name:'Emberling',role:'Mage',hp:65,power:16,color:'#b57788',skill:'Ash Cloud',charge:65,steps:[['blast',23,1],['burnCloud',3,27]]},
    warden:{name:'Mire Warden',role:'Support',hp:67,power:10,color:'#849867',skill:'Mire Mend',charge:58,steps:[['heal',37],['poison',3,23]]},
    hound:{name:'Hollow Hound',role:'Fighter',hp:91,power:19,color:'#8d7e92',skill:'Pounce',charge:53,steps:[['dash',0],['hit',30]]},
    knight:{name:'Crypt Marshal',role:'Tank',hp:192,power:23,color:'#a87070',skill:'Marching Doom',charge:57,steps:[['blast',32,2],['taunt',0,26],['shield',30]]},
    queen:{name:'The Crown of Ash',role:'Mage',hp:310,power:26,color:'#df9986',skill:'Cinder Procession',charge:65,steps:[['blast',41,2],['burnCloud',6,35]],boss:[['summon',72],['fury',8,100],['blast',27,2]]},
    stag:{name:'The Antler King',role:'Tank',hp:365,power:28,color:'#b7b987',skill:'Royal Antlers',charge:60,steps:[['taunt',0,27],['blast',34,2],['shield',32]],boss:[['summon',67],['thorns',8,120],['shield',68]]},
  };
})(globalThis.ArenaParty ||= {});
