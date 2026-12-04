// Hero kits and personal upgrade trees. A kit is an Ability (charged by damage or a cooldown), a Passive (triggered
// hooks), or both. Every hero has its own tree: a body branch of stats and passives, an ability branch
// that changes how the ability works, and a final choice between two capstones.
(function (A) {
  const thresholds=[0,60,170,330,540,800,1110,1470];
  const pct=n=>Math.round(n*100)+'%';
  const secs=t=>(t/10).toFixed(t%10?1:0)+'s';
  const ordinal=n=>n===1?'Every attack':'Every '+(['','','second','third','fourth','fifth','sixth'][n]||n+'th')+' attack';

  // ---- Text -------------------------------------------------------------------------------------
  const statLabel={hp:'max HP',power:'attack',range:'range',period:'attack speed',move:'move speed',guard:'Guard',heal:'healing',skill:'skill power'};
  const bonusText=stats=>Object.entries(stats).map(([key,n])=>key==='opening'?'Start each battle with '+n+' Shield':(n>0?'+':'')+n+' '+statLabel[key]).join(' · ')+'.';
  A.hookText=hook=>{
    if(hook.on==='undying') return 'Once per battle, when defeated, return with '+pct(hook.hp)+' HP'+(hook.steps?.length?'. Then: '+A.skillText(hook.steps):'.');
    const when={attack:ordinal(hook.n),every:'Every '+secs(hook.every),start:'At battle start',kill:'On kill',
      low:'Once below '+pct(hook.at)+' HP',allyDeath:'When an ally falls',foeDeath:'When an enemy falls',cast:'After casting'}[hook.on];
    return when+': '+A.skillText(hook.steps);
  };
  const statusName={slow:'Slow',weak:'Weak',stun:'Stun',thorns:'Thorns',fury:'Fury',furyTeam:'Party Fury',haste:'Haste',
    hasteTeam:'Party Haste',mark:'Mark',burn:'Burn',bleed:'Bleed',poison:'Poison',poisonCloud:'Poison',burnCloud:'Burn',entangle:'Root'};
  const powerLabel={hit:'skill damage',line:'damage to pierced enemies',summon:'echo HP',revive:'HP on revival',heal:'healing',
    healSelf:'self-healing',healTeam:'party healing',shield:'Shield',shieldTeam:'party Shield',guardWeak:'Shield to the target',
    bleed:'damage per second to Bleed',burn:'damage per second to Burn',poison:'damage per second to Poison',
    poisonCloud:'damage per second to Poison',burnCloud:'damage per second to Burn',blast:'blast damage',chain:'chain damage',
    execute:'execute damage',fury:'damage to Fury',furyTeam:'damage to Party Fury',thorns:'Thorns damage',nova:'pulse damage'};
  const reachLabel={shieldTeam:'Party Shield radius',healTeam:'Party heal radius',blast:'Blast radius',cleanse:'Cleanse radius',
    pull:'Pull distance',push:'Push distance',nova:'Pulse radius',entangle:'Root radius'};
  function editText(def,[op,field,n]) {
    if(field==='time') return statusName[op]+' lasts '+secs(n)+' longer.';
    if(field==='count') return op==='raise'?'Raises '+(n>0?n+' more':Math.abs(n)+' fewer')+'.':'Chains to '+n+' more '+(n===1?'target':'targets')+'.';
    if(field==='threshold') return 'Double damage below '+((def.steps.find(step=>step[0]===op)?.[2]||0)+n)+'% enemy HP.';
    if(field==='reach') return reachLabel[op]+' increases by '+n+' pace'+(n===1?'':'s')+'.';
    return 'Adds '+n+' '+powerLabel[op]+'.';
  }
  function perkText(def,node) {
    const parts=[];
    if(node.set) parts.push('Raises '+A.creatureName(node.set[2],2)+' instead.');
    if(node.edit) parts.push(editText(def,node.edit));
    if(node.add) parts.push('Ability also: '+A.skillText(node.add));
    if(node.twice) parts.push('Ability casts twice.');
    if(node.cool) parts.push(def.resource?'Reduces the '+def.resource.type+' needed to cast.':
      'Ability cooldown is '+secs(node.cool)+' shorter.');
    if(node.pedit) parts.push('Passive: '+editText(def,node.pedit));
    if(node.pfreq) parts.push('Timed passives trigger '+secs(node.pfreq)+' sooner.');
    if(node.pn) parts.push('Attack passives trigger one attack sooner.');
    if(node.stanceAdd) for(const [form,steps] of Object.entries(node.stanceAdd)) parts.push('Switching to '+A.STANCE_NAMES[form]+' also: '+A.skillText(steps));
    if(node.undyingAdd) parts.push('On returning: '+A.skillText(node.undyingAdd));
    if(node.creature) parts.push('Raised allies gain '+Object.entries(node.creature).map(([k,n])=>n+'% '+(k==='hp'?'HP':'attack')).join(' and ')+'.');
    if(node.creatureCap) parts.push('Up to '+node.creatureCap+' more raised allies at once.');
    if(node.hook) parts.push(A.hookText(node.hook));
    if(node.stats) parts.push(bonusText(node.stats));
    if(node.trigger) parts.push(A.TRIGGERS[node.trigger]);
    return parts.join(' ');
  }

  // ---- Trees ------------------------------------------------------------------------------------
  // Slots: b1-b4 body branch (L2, L4, L6, L7), a1-a2 ability branch (L3, L5), c1/c2 capstone choice (L8).
  // a1x is an alternative to a1 for heroes whose first ability upgrade is a choice.
  const SLOTS={b1:[2,[]],a1:[3,[]],a1x:[3,[]],b2:[4,['b1']],a2:[5,['a1|a1x']],b3:[6,['b2']],b4:[7,['b3']],c1:[8,['a2','b4']],c2:[8,['a2','b4']]};
  const GROUPS={a1:'first',a1x:'first',c1:'capstone',c2:'capstone'};
  A.TREE_SLOTS=SLOTS;
  const low=(at,...steps)=>({on:'low',at,steps});
  const every=(t,...steps)=>({on:'every',every:t,steps});
  const onAttack=(n,...steps)=>({on:'attack',n,steps});
  const onKill=(...steps)=>({on:'kill',steps});
  const allyDeath=(...steps)=>({on:'allyDeath',steps});
  const foeDeath=(...steps)=>({on:'foeDeath',steps});
  const start=(...steps)=>({on:'start',steps});
  A.hooks={low,every,onAttack,onKill,allyDeath,foeDeath,start};
  const trees={
    // Tanks
    flint:{b1:['Braced Stance',{stats:{hp:24,guard:1}}],a1:['Wide Shieldwall',{edit:['shieldTeam','reach',1]}],
      b2:['Hold Fast',{hook:low(.5,['shield',90],['taunt',0,30])}],a2:['Rallying Wall',{add:[['furyTeam',6,30]]}],
      b3:['Gate Plate',{stats:{hp:40,guard:2}}],b4:['Gatekeeper',{hook:allyDeath(['shieldTeam',45,3])}],
      c1:['Bastion',{edit:['shieldTeam','power',30],cool:10}],c2:['Iron Toll',{add:[['nova',40,1.5],['stun',0,8]]}]},
    briar:{b1:['Hardwood',{stats:{hp:30}}],a1:['Long Thorns',{pedit:['nova','reach',1]}],
      b2:['Regrowth',{hook:low(.4,['healSelf',90])}],a2:['Strangling Vines',{hook:onAttack(3,['slow',0,20],['bleed',5,30])}],
      b3:['Bark Plating',{stats:{hp:40,guard:2}}],b4:['Rapid Growth',{pfreq:12}],
      c1:['Thorn Fortress',{pedit:['thorns','power',10]}],c2:['Choking Garden',{hook:every(70,['pull',0,2],['stun',0,10])}]},
    moth:{b1:['Dustwing',{stats:{hp:20,move:1}}],a1:['Longwick Lantern',{edit:['slow','time',12]}],
      b2:['Lantern Glow',{hook:every(60,['guardWeak',30])}],a2:['Blinding Dust',{add:[['weak',0,26]]}],
      b3:['Silk Mail',{stats:{hp:35,guard:2}}],b4:['Drawn to Light',{hook:start(['taunt',0,40])}],
      c1:['Twin Lanterns',{twice:true}],c2:['Moonflare',{add:[['blast',40,2],['stun',0,8]]}]},
    rook:{b1:['Ashplate',{stats:{hp:24,power:3}}],a1:['After the Bell',{edit:['stun','time',5]}],
      b2:['Iron Echo',{hook:onAttack(4,['blast',20,1])}],a2:['Great Bell',{edit:['blast','reach',1]}],
      b3:['Tempered',{stats:{hp:40,guard:2}}],b4:['Toll for Them',{hook:onKill(['shield',60])}],
      c1:['Death Knell',{add:[['weak',0,30],['mark',0,30]]}],c2:['Ringing Wall',{add:[['shieldTeam',35,2]],cool:8}]},
    tide:{b1:['Saltwater Plate',{stats:{hp:30}}],a1:['Deepwater Drag',{edit:['pull','reach',1]}],
      b2:['Riptide',{hook:onAttack(3,['slow',0,20])}],a2:['Crushing Depth',{add:[['hit',45],['stun',0,8]]}],
      b3:['Barnacle Hide',{stats:{hp:40,guard:2}}],b4:['High Tide',{hook:low(.4,['shield',120])}],
      c1:['Maelstrom',{add:[['entangle',2,10]]}],c2:['Anchor Chain',{twice:true}]},
    granite:{b1:['Layered Stone',{stats:{guard:2}}],a1:['Deep Bedrock',{pedit:['shield','power',50]}],
      b2:['Courier’s Burden',{stats:{hp:40}}],a2:['Shared Weight',{pedit:['guardWeak','power',20]}],
      b3:['Granite Skin',{stats:{hp:40,guard:2}}],b4:['Steady Pace',{pfreq:12}],
      c1:['Mountain',{hook:start(['shieldTeam',50,9])}],c2:['Avalanche',{hook:onAttack(3,['blast',28,1],['slow',0,15])}]},
    copper:{b1:['Copper Hymn',{stats:{period:1}}],a1:['Halo Procession',{edit:['shieldTeam','reach',1]}],
      b2:['Patina',{hook:every(60,['healSelf',30])}],a2:['Shared Fervor',{add:[['furyTeam',5,30]]}],
      b3:['Burnished',{stats:{hp:40,guard:1}}],b4:['Vigil',{hook:allyDeath(['fury',10,60])}],
      c1:['Crown of Coins',{edit:['shieldTeam','power',30]}],c2:['Martyr’s Halo',{add:[['cleanse',0,3],['healTeam',30,3]]}]},
    cairn:{b1:['Namekeeper',{stats:{hp:30}}],a1:['Memorial Stones',{edit:['summon','power',26]}],
      b2:['Grave Moss',{hook:every(60,['healSelf',30])}],a2:['Stone Circle',{edit:['shieldTeam','reach',2]}],
      b3:['Heavy Cairn',{stats:{hp:45,guard:2}}],b4:['Remembered',{hook:allyDeath(['summon',50])}],
      c1:['Cairn Field',{edit:['summon','power',30],cool:15}],c2:['Rolling Stones',{add:[['blast',45,2],['slow',0,20]]}]},
    salt:{b1:['Sea Glass',{stats:{heal:12,hp:15}}],a1:['Salt Circle',{edit:['cleanse','reach',1]}],
      b2:['Brine',{hook:onAttack(3,['weak',0,20])}],a2:['Purifying Rime',{add:[['healTeam',25,4]]}],
      b3:['Salt Crust',{stats:{hp:40,guard:2}}],b4:['Preserve',{hook:low(.35,['shieldTeam',60,4])}],
      c1:['Quarantine Wall',{edit:['shieldTeam','power',30],cool:8}],c2:['Salted Earth',{add:[['nova',40,2],['slow',0,25]]}]},
    meridian:{b1:['Old Gold',{stats:{guard:2}}],a1:['Hourglass Armor',{edit:['shield','power',30]}],
      b2:['Second Hand',{pfreq:15}],a2:['Stopped Clock',{add:[['entangle',2,12]]}],
      b3:['Gilded Bulk',{stats:{hp:45,guard:2}}],b4:['Eternal',{hook:low(.3,['shield',150],['healSelf',60])}],
      c1:['Beyond Time',{twice:true}],c2:['Clockwork Ward',{add:[['shieldTeam',45,3]]}]},
    gravesteel:{b1:['Tempered Steel',{stats:{hp:25,guard:1}}],a1:['Wide Arc',{edit:['blast','reach',1]}],
      b2:['Haunted Edge',{hook:onAttack(3,['bleed',5,30])}],a2:['Parry',{stanceAdd:{guard:[['thorns',12,40]]}}],
      b3:['Grave Iron',{stats:{hp:40,power:4}}],b4:['Sheathe',{hook:low(.4,['shield',140],['taunt',0,30])}],
      c1:['Kingsguard',{stanceAdd:{guard:[['shieldTeam',40,2]]}}],c2:['Final Edge',{stanceAdd:{edge:[['execute',70,35]]}}]},
    goblinking:{b1:['Fat Purse',{stats:{hp:30}}],a1:['Royal Guard',{edit:['raise','count',1]}],
      b2:['Crown Jewels',{stats:{guard:2}}],a2:['War Drums',{edit:['furyTeam','power',4]}],
      b3:['Feast Hall',{stats:{hp:45}}],b4:['Sore Loser',{hook:low(.4,['raise',2,'goblin'],['shield',100])}],
      c1:['Goblin Horde',{creatureCap:2,creature:{power:30}}],c2:['Tyrant',{add:[['nova',45,1.5],['stun',0,8]]}]},
    // Fighters
    wren:{b1:['Weapon Drills',{stats:{power:4}}],a1:['Twin Edges',{edit:['hit','power',19]}],
      b2:['Cinder Edge',{trigger:'burn'}],a2:['Crossfire Cut',{add:[['bleed',6,30]]}],
      b3:['Light Feet',{stats:{hp:20,move:1}}],b4:['Momentum',{hook:onKill(['haste',0,30],['ready',0])}],
      c1:['Cinderstorm',{add:[['nova',45,1.5]]}],c2:['Double Cross',{twice:true}]},
    boar:{b1:['Boarhide',{stats:{hp:30}}],a1:['Barbed Hook',{edit:['bleed','power',3]}],
      b2:['Gore',{hook:onAttack(3,['bleed',4,25])}],a2:['Long Hook',{edit:['pull','reach',2]}],
      b3:['Tusks',{stats:{power:6,hp:15}}],b4:['Wallow',{hook:low(.4,['healSelf',90],['fury',8,40])}],
      c1:['Hog Tie',{add:[['stun',0,12]]}],c2:['Butcher’s Haul',{hook:onKill(['healSelf',70])}]},
    yarrow:{b1:['Bare Knuckles',{stats:{power:5}}],a1:['Heavy Hands',{pedit:['hit','power',16]}],
      b2:['Pocket Sand',{hook:start(['weak',0,40])}],a2:['Combo',{pn:true}],
      b3:['Iron Jaw',{stats:{hp:35,guard:1}}],b4:['Second Wind',{hook:low(.35,['healSelf',80],['haste',0,40])}],
      c1:['Knockout',{pedit:['stun','time',8]}],c2:['Brawl',{hook:onAttack(4,['nova',30,1.5])}]},
    sable:{b1:['Silent Steps',{stats:{move:1,power:2}}],a1:['Pinned in the Door',{edit:['stun','time',5]}],
      b2:['Lockpick',{hook:onAttack(3,['mark',0,25])}],a2:['Kick the Door',{add:[['push',0,2]]}],
      b3:['Plum Leathers',{stats:{hp:30,power:3}}],b4:['Slip Away',{hook:low(.4,['haste',0,40],['shield',70])}],
      c1:['Breach',{edit:['hit','power',40]}],c2:['Revolving Door',{hook:onKill(['ready',0])}]},
    fen:{b1:['Blood Apron',{stats:{hp:30}}],a1:['Gorge',{pedit:['healSelf','power',30]}],
      b2:['Cleaver',{stats:{power:5}}],a2:['Frenzy',{hook:onAttack(3,['bleed',5,30])}],
      b3:['Thick Skin',{stats:{hp:40,guard:1}}],b4:['Scent of Blood',{hook:low(.5,['fury',12,60],['haste',0,40])}],
      c1:['Second Helping',{trigger:'leech'}],c2:['Red Harvest',{hook:onKill(['nova',50,2])}]},
    bell:{b1:['Gravesilver',{stats:{opening:30}}],a1:['Hollow Toll',{edit:['fury','time',14]}],
      b2:['Mourning',{hook:allyDeath(['fury',15,60],['shield',60])}],a2:['Funeral March',{add:[['slow',0,25]]}],
      b3:['Bell Plate',{stats:{hp:35,guard:2}}],b4:['Last Rites',{hook:onKill(['shield',40])}],
      c1:['Requiem',{add:[['blast',40,2]]}],c2:['Vow Unbroken',{hook:{on:'undying',hp:.3,steps:[['fury',15,50]]}}]},
    kestrel:{b1:['Quickstep',{stats:{period:1}}],a1:['Open Measure',{edit:['haste','time',13]}],
      b2:['Flourish',{hook:onAttack(4,['hit',30])}],a2:['Wide Step',{edit:['blast','reach',1]}],
      b3:['Dancer’s Grace',{stats:{hp:25,move:1}}],b4:['Encore',{hook:onKill(['ready',0])}],
      c1:['Whirl',{edit:['blast','power',25],add:[['slow',0,20]]}],c2:['Through and Through',{twice:true}]},
    ox:{b1:['Crystal Carapace',{stats:{guard:2}}],a1:['Fracture Line',{edit:['blast','reach',1]}],
      b2:['Refraction',{hook:onAttack(3,['slow',0,15])}],a2:['Shards',{add:[['bleed',5,30]]}],
      b3:['Heavy Glass',{stats:{hp:40,power:3}}],b4:['Prism Guard',{hook:low(.4,['shield',110])}],
      c1:['Shatterpoint',{add:[['stun',0,10]]}],c2:['Glass Cannon',{edit:['blast','power',45],stats:{guard:-2}}]},
    ink:{b1:['Wet Ink',{stats:{move:1,power:2}}],a1:['Strike the Name',{edit:['execute','threshold',8]}],
      b2:['Blot',{hook:onAttack(3,['mark',0,25])}],a2:['Ink Trail',{add:[['weak',0,30]]}],
      b3:['Quill',{stats:{power:6}}],b4:['Signed',{hook:onKill(['ready',0],['haste',0,20])}],
      c1:['Final Draft',{edit:['execute','power',40]}],c2:['Erasure',{add:[['blast',40,1]]}]},
    hush:{b1:['Afterimage',{trigger:'echo'}],a1:['Final Silence',{edit:['execute','threshold',8]}],
      b2:['Shade Step',{stats:{move:1,power:3}}],a2:['Silencing Cut',{add:[['stun',0,8]]}],
      b3:['Dark Cloak',{stats:{hp:35,guard:1}}],b4:['Fade',{hook:low(.4,['shield',80],['haste',0,40])}],
      c1:['No Name',{edit:['execute','power',50]}],c2:['Last Blade',{hook:onKill(['nova',50,2])}]},
    // Rangers
    reed:{b1:['Measured Draw',{stats:{range:.5}}],a1:['Snaring Fletching',{edit:['slow','time',11]}],
      b2:['Sapwood Bow',{trigger:'frost'}],a2:['Pinning Shot',{add:[['stun',0,8]]}],
      b3:['Steady Aim',{stats:{power:5,hp:15}}],b4:['Forest Step',{hook:low(.5,['haste',0,40])}],
      c1:['Volley',{twice:true}],c2:['Barbed Arrow',{edit:['hit','power',20],add:[['bleed',6,30]]}]},
    kite:{b1:['Bracken Shoes',{stats:{move:1}}],a1:['Rootbound Lane',{edit:['push','reach',1]}],
      b2:['Tadpole Arrows',{hook:onAttack(3,['slow',0,15])}],a2:['Clear Shot',{edit:['line','power',25]}],
      b3:['Lily Pad',{stats:{hp:25,power:4}}],b4:['Leap Back',{hook:low(.5,['shield',70],['haste',0,30])}],
      c1:['Lane Breaker',{add:[['stun',0,10]]}],c2:['Swamp Lane',{add:[['poisonCloud',5,30]]}]},
    pike:{b1:['Brass Cartridges',{trigger:'echo'}],a1:['Scatter Charge',{edit:['blast','reach',1]}],
      b2:['Spotter',{hook:start(['mark',0,50])}],a2:['Shrapnel',{add:[['bleed',5,30]]}],
      b3:['Amber Helm',{stats:{hp:25,power:4}}],b4:['Reload',{hook:onKill(['ready',0])}],
      c1:['Big Charge',{edit:['blast','power',35]}],c2:['Flashbang',{add:[['stun',0,10]]}]},
    mink:{b1:['Lantern Sight',{stats:{range:.75}}],a1:['Wounded Quarry',{edit:['mark','time',14]}],
      b2:['Night Eyes',{hook:onAttack(3,['hit',22])}],a2:['Gap Shot',{edit:['hit','power',25]}],
      b3:['Owl Feathers',{stats:{hp:20,power:4}}],b4:['Silent Wings',{hook:onKill(['ready',0])}],
      c1:['Hunter’s Moon',{twice:true}],c2:['Talon',{add:[['stun',0,8],['bleed',5,30]]}]},
    catkin:{b1:['Surefoot',{stats:{move:1}}],a1:['Feather Storm',{edit:['blast','reach',1]}],
      b2:['Pounce Shot',{hook:onAttack(3,['hit',20])}],a2:['Hail of Arrows',{edit:['blast','power',25]}],
      b3:['Whiskers',{stats:{power:4,range:.4}}],b4:['Nine Lives',{hook:{on:'undying',hp:.25,steps:[]}}],
      c1:['Downpour',{cool:12}],c2:['Tangle Twine',{add:[['entangle',2,10]]}]},
    osprey:{b1:['Cairn Perch',{stats:{power:4}}],a1:['Deep Barbs',{pedit:['bleed','power',2]}],
      b2:['Keen Eye',{stats:{range:.6}}],a2:['Dive',{hook:onAttack(4,['hit',35])}],
      b3:['White Plumage',{stats:{hp:30}}],b4:['Updraft',{hook:low(.5,['haste',0,50])}],
      c1:['Barbed Circuit',{hook:onAttack(3,['chain',30,3])}],c2:['Talons',{hook:onKill(['fury',10,60])}]},
    shell:{b1:['Hardened Shell',{stats:{guard:2}}],a1:['Thick Shell',{pedit:['shield','power',50]}],
      b2:['Turtle Pace',{stats:{hp:40}}],a2:['Buckle Bolt',{hook:onAttack(4,['hit',30],['stun',0,6])}],
      b3:['Barnacles',{stats:{hp:30,guard:1}}],b4:['Tidepool',{hook:every(60,['healSelf',30])}],
      c1:['Turtle Formation',{pedit:['guardWeak','power',25]}],c2:['Snapping Bolt',{stats:{power:8}}]},
    glass:{b1:['Tidal Bearings',{stats:{range:.85}}],a1:['Perfect Sightline',{edit:['line','power',23]}],
      b2:['Fin Strike',{hook:onAttack(3,['mark',0,20])}],a2:['Riptide Needle',{add:[['slow',0,25]]}],
      b3:['Scales',{stats:{hp:25,power:4}}],b4:['Deep Dive',{hook:low(.5,['shield',70])}],
      c1:['Horizon',{cool:12}],c2:['Skewer',{edit:['line','power',20],add:[['stun',0,10]]}]},
    winter:{b1:['Ice-Tipped Arrows',{trigger:'frost'}],a1:['Long Winter',{edit:['slow','time',14]}],
      b2:['Snow Coat',{stats:{hp:30}}],a2:['Frostbite',{add:[['bleed',5,30]]}],
      b3:['Cold Eyes',{stats:{power:5}}],b4:['Snowdrift',{hook:low(.5,['shield',80],['slow',0,30])}],
      c1:['Deep Freeze',{add:[['stun',0,10]]}],c2:['Blizzard',{edit:['blast','reach',1],cool:8}]},
    sundial:{b1:['Gold Escapement',{stats:{period:1}}],a1:['Stolen Second',{edit:['stun','time',5]}],
      b2:['Gearwork',{stats:{power:5}}],a2:['Noon Glare',{add:[['mark',0,35]]}],
      b3:['Brass Body',{stats:{hp:35,guard:1}}],b4:['Rewind',{hook:low(.35,['healSelf',100],['haste',0,40])}],
      c1:['Thirteenth Chime',{twice:true}],c2:['Midnight',{hook:onKill(['ready',0])}]},
    ratking:{b1:['Crown of Tails',{stats:{hp:25}}],a1:['Bigger Litter',{edit:['raise','count',1]}],
      b2:['Gnaw',{hook:onAttack(2,['poison',4,30])}],a2:['Black Plague',{edit:['poisonCloud','power',3]}],
      b3:['Sewer Hide',{stats:{hp:35,guard:1}}],b4:['Nest',{pfreq:15}],
      c1:['Giant Rats',{creature:{hp:60,power:40}}],c2:['Endless Swarm',{creatureCap:3,pfreq:10}]},
    // Mages
    cinder:{b1:['Embercraft',{trigger:'burn'}],a1:['Banked Coals',{edit:['burn','time',13]}],
      b2:['Kindling',{stats:{skill:6}}],a2:['Flash Fire',{edit:['blast','reach',1]}],
      b3:['Coal Robe',{stats:{hp:30}}],b4:['Flare Up',{hook:onKill(['nova',35,1.5])}],
      c1:['Inferno',{add:[['burnCloud',6,30]]}],c2:['Wildfire',{cool:12}]},
    drizzle:{b1:['Ice Familiar',{trigger:'frost'}],a1:['Rime Bloom',{edit:['blast','reach',1]}],
      b2:['Cold Front',{stats:{skill:6}}],a2:['Hailstones',{edit:['blast','power',25]}],
      b3:['Frost Robe',{stats:{hp:30,guard:1}}],b4:['Ice Block',{hook:low(.4,['shield',110])}],
      c1:['Flash Freeze',{add:[['stun',0,10]]}],c2:['Sleet',{twice:true}]},
    morrow:{b1:['Grave Wick',{trigger:'venom'}],a1:['Dying Light',{edit:['weak','time',14]}],
      b2:['Wax Seal',{stats:{skill:6}}],a2:['Guttering',{add:[['mark',0,30]]}],
      b3:['Candle Robe',{stats:{hp:30}}],b4:['Last Light',{hook:allyDeath(['ready',0])}],
      c1:['Snuff',{edit:['hit','power',25],add:[['stun',0,10]]}],c2:['Wick Chain',{add:[['chain',30,3]]}]},
    nacre:{b1:['Mirror Lining',{stats:{opening:35}}],a1:['Prismatic Trace',{edit:['line','power',17]}],
      b2:['Reflection',{hook:onAttack(3,['hit',22])}],a2:['Split Beam',{add:[['chain',30,3]]}],
      b3:['Pearl Robe',{stats:{hp:30,skill:4}}],b4:['Mirror Image',{hook:low(.45,['summon',50])}],
      c1:['Shatter',{add:[['blast',40,1]]}],c2:['Hall of Mirrors',{twice:true}]},
    fungal:{b1:['Mycelium',{trigger:'venom'}],a1:['Spore Colony',{pedit:['poisonCloud','time',13]}],
      b2:['Cap',{stats:{hp:30}}],a2:['Thick Spores',{pedit:['poisonCloud','power',3]}],
      b3:['Fruiting Body',{stats:{skill:8}}],b4:['Puffball',{hook:low(.5,['poisonCloud',8,40],['shield',70])}],
      c1:['Bloom',{pfreq:8}],c2:['Rot',{hook:every(60,['weak',0,30],['slow',0,30])}]},
    volt:{b1:['Copper Coil',{stats:{period:1}}],a1:['Spare Conductor',{pedit:['chain','count',1]}],
      b2:['Insulated',{stats:{hp:30}}],a2:['Overcharge',{pedit:['chain','power',18]}],
      b3:['Live Wire',{stats:{skill:8}}],b4:['Discharge',{hook:low(.4,['nova',50,2],['stun',0,8])}],
      c1:['Supercell',{pn:true}],c2:['Thunderclap',{hook:every(80,['chain',60,4],['stun',0,6])}]},
    vellum:{b1:['Ironbinding',{stats:{guard:2}}],a1:['Margin Ward',{edit:['guardWeak','power',18]}],
      b2:['Footnote',{hook:onAttack(3,['weak',0,20])}],a2:['Run-on Sentence',{edit:['stun','time',5]}],
      b3:['Indigo Robe',{stats:{hp:30,skill:4}}],b4:['Errata',{hook:allyDeath(['shieldTeam',40,9])}],
      c1:['Illegible',{edit:['blast','reach',1],add:[['mark',0,30]]}],c2:['Bound Volume',{twice:true}]},
    orbit:{b1:['Star Map',{stats:{range:.7}}],a1:['Outer Orbit',{edit:['pull','reach',1]}],
      b2:['Satellite',{hook:every(50,['hit',30])}],a2:['Gravity Well',{add:[['slow',0,30]]}],
      b3:['Comet Robe',{stats:{hp:30,skill:5}}],b4:['Eclipse',{hook:low(.4,['shield',100])}],
      c1:['Collapse',{add:[['stun',0,10]]}],c2:['Meteor',{edit:['blast','power',45]}]},
    ember:{b1:['Red Clay',{stats:{hp:24}}],a1:['Kiln Heat',{edit:['burnCloud','power',3]}],
      b2:['Scripture',{stats:{skill:7}}],a2:['Firing',{edit:['burnCloud','time',15]}],
      b3:['Glaze',{stats:{hp:30,guard:1}}],b4:['Ashfall',{hook:onKill(['burnCloud',6,30])}],
      c1:['Kiln Burst',{cool:12}],c2:['Pyroclasm',{edit:['blast','power',30],add:[['stun',0,8]]}]},
    astral:{b1:['Night Index',{trigger:'echo'}],a1:['One More Star',{edit:['chain','count',1]}],
      b2:['Starlight',{stats:{skill:8}}],a2:['Gravity',{add:[['slow',0,30]]}],
      b3:['Archive Robe',{stats:{hp:35,guard:1}}],b4:['Nebula',{hook:low(.4,['shield',100],['cleanse',0,1])}],
      c1:['Unmade',{edit:['chain','power',45]}],c2:['Starfall',{hook:every(70,['chain',50,4])}]},
    necro:{b1:['Grave Robes',{stats:{hp:25}}],
      a1:['Skeleton Legion',{edit:['raise','count',1]}],a1x:['Bone Archers',{set:['raise',2,'archer']}],
      b2:['Soul Siphon',{hook:foeDeath(['healSelf',30])}],a2:['Bone Armor',{creature:{hp:40}}],
      b3:['Lich Bones',{stats:{hp:30,skill:8}}],b4:['Death Pact',{hook:low(.4,['raise',2,''])}],
      c1:['Bone Colossus',{set:['raise',2,'colossus'],edit:['raise','count',-1]}],c2:['Army of the Dead',{creatureCap:3,cool:12}]},
    dolly:{b1:['Button Eyes',{stats:{range:.6}}],a1:['Long Needles',{edit:['hit','power',22]}],
      b2:['Stuffing',{stats:{hp:30}}],a2:['Voodoo',{add:[['bleed',6,35]]}],
      b3:['Porcelain',{stats:{hp:30,guard:2}}],b4:['Play With Me',{hook:every(70,['pull',0,2],['weak',0,25])}],
      c1:['Cursed Return',{undyingAdd:[['nova',70,2.5],['stun',0,12]]}],c2:['Puppeteer',{twice:true}]},
    // Supports
    moss:{b1:['Moss Salve',{stats:{heal:10}}],a1:['Clean Bandage',{edit:['cleanse','reach',1]}],
      b2:['Field Kit',{hook:every(60,['heal',25])}],a2:['Splint',{add:[['guardWeak',40]]}],
      b3:['Satchel',{stats:{hp:30}}],b4:['Triage',{hook:allyDeath(['healTeam',40,9])}],
      c1:['Double Dressing',{twice:true}],c2:['Field Hospital',{add:[['healTeam',30,3]]}]},
    clove:{b1:['Cookpot Stew',{stats:{heal:8}}],a1:['One More at the Table',{pedit:['healTeam','reach',1]}],
      b2:['Apron',{stats:{hp:30}}],a2:['Second Helping',{pedit:['healTeam','power',10]}],
      b3:['Warm Bread',{stats:{heal:10,hp:20}}],b4:['Spice',{hook:every(80,['furyTeam',6,30])}],
      c1:['Feast',{pfreq:10}],c2:['Hot Coals',{hook:every(60,['burnCloud',5,30])}]},
    purl:{b1:['Lantern Guard',{stats:{opening:30}}],a1:['Wick Keeper',{edit:['guardWeak','power',19]}],
      b2:['Glow',{hook:every(60,['guardWeak',25])}],a2:['Beacon',{add:[['shieldTeam',20,2]]}],
      b3:['Brass Lantern',{stats:{hp:30,heal:6}}],b4:['Keep Burning',{hook:allyDeath(['shieldTeam',50,9])}],
      c1:['Lighthouse',{twice:true}],c2:['Flare',{add:[['blast',35,2],['weak',0,30]]}]},
    juniper:{b1:['Tailwind',{stats:{move:1}}],a1:['The Long Refrain',{edit:['hasteTeam','time',13]}],
      b2:['Breeze',{hook:every(60,['heal',25])}],a2:['Gust',{add:[['push',0,2]]}],
      b3:['Light Cloak',{stats:{hp:30}}],b4:['Second Wind',{hook:low(.4,['healTeam',35,9])}],
      c1:['Gale',{add:[['furyTeam',6,30]]}],c2:['Updraft',{cool:12}]},
    bottle:{b1:['Glass Lining',{stats:{guard:2}}],a1:['Double Distillation',{edit:['heal','power',21]}],
      b2:['Spare Vial',{hook:every(70,['heal',30])}],a2:['Cleansing Draught',{add:[['cleanse',0,2]]}],
      b3:['Blue Robe',{stats:{hp:30,heal:6}}],b4:['Elixir',{hook:allyDeath(['healTeam',35,9])}],
      c1:['Panacea',{twice:true}],c2:['Volatile Mix',{add:[['blast',40,2]]}]},
    vesper:{b1:['Quiet Hymnal',{stats:{skill:6}}],a1:['Deep Resonance',{edit:['cleanse','reach',1]}],
      b2:['Low Bell',{hook:onAttack(3,['slow',0,15])}],a2:['Toll',{add:[['weak',0,25]]}],
      b3:['Violet Robe',{stats:{hp:30,heal:6}}],b4:['Vespers',{hook:low(.4,['healTeam',35,9])}],
      c1:['Compline',{edit:['healTeam','power',30]}],c2:['Silent Bell',{add:[['entangle',2,10]]}]},
    penny:{b1:['Cinder Hymn',{trigger:'burn'}],a1:['Rallying Verse',{pedit:['furyTeam','time',13]}],
      b2:['Ash Voice',{stats:{hp:30}}],a2:['Loud Chorus',{pedit:['furyTeam','power',4]}],
      b3:['Warm Coat',{stats:{hp:25,heal:6}}],b4:['Battle Hymn',{hook:every(80,['hasteTeam',0,25])}],
      c1:['Crescendo',{pfreq:15}],c2:['Lullaby',{hook:every(90,['healTeam',30,9])}]},
    rill:{b1:['Reed Tonic',{trigger:'renew'}],a1:['Spring Flood',{edit:['healTeam','reach',1]}],
      b2:['Brook',{hook:every(60,['heal',25])}],a2:['Reed Wall',{edit:['guardWeak','power',25]}],
      b3:['River Robe',{stats:{hp:30,heal:8}}],b4:['Undertow',{hook:allyDeath(['healTeam',40,9])}],
      c1:['Delta',{cool:12}],c2:['Flash Flood',{add:[['push',0,2],['slow',0,25]]}]},
    echo:{b1:['Shepherd’s Call',{stats:{opening:30}}],a1:['Second Body',{edit:['summon','power',24]}],
      b2:['Faint Echo',{hook:every(70,['heal',25])}],a2:['Chorus',{edit:['furyTeam','power',4]}],
      b3:['Lilac Wool',{stats:{hp:30,heal:6}}],b4:['Answer',{hook:allyDeath(['summon',50])}],
      c1:['Third Voice',{cool:12}],c2:['Resonant Flock',{add:[['healTeam',30,4]]}]},
    aurora:{b1:['Dawn’s Favor',{stats:{heal:10}}],a1:['Sunrise',{edit:['revive','power',26]}],
      b2:['Halo',{stats:{hp:30}}],a2:['Daybreak',{edit:['healTeam','power',20]}],
      b3:['Gold Robe',{stats:{hp:30,guard:1}}],b4:['Morning Star',{hook:every(80,['heal',35])}],
      c1:['Eternal Dawn',{cool:12}],c2:['Solar Flare',{add:[['blast',50,2],['weak',0,30]]}]},
    druid:{b1:['Deep Roots',{stats:{hp:30}}],a1:['Wild Growth',{edit:['healTeam','reach',1]}],
      b2:['Bark Skin',{stats:{guard:2}}],a2:['Sapling',{add:[['raise',1,'sapling']]}],
      b3:['Old Growth',{stats:{hp:30,heal:10}}],b4:['Seed Pod',{hook:allyDeath(['raise',1,'sapling'])}],
      c1:['Grove',{creatureCap:2,edit:['raise','count',1]}],c2:['Strangler Fig',{edit:['entangle','time',12],add:[['poisonCloud',5,30]]}]},
  };
  const node=(hero,id,[name,mod])=>{
    const [level,needs]=SLOTS[id];
    const perk={id,name,level,needs,group:GROUPS[id]||null,...mod};
    // Text is built on first read because the step descriptions live in the battle module, loaded later.
    Object.defineProperty(perk,'text',{enumerable:true,get:()=>perkText(hero,perk)});
    return perk;
  };
  A.TREES=Object.fromEntries(Object.values(A.HEROES).map(hero=>{
    const spec=trees[hero.id];
    if(!spec) throw new Error('Missing tree for '+hero.id);
    return [hero.id,Object.keys(SLOTS).filter(id=>spec[id]).map(id=>node(hero,id,spec[id]))];
  }));

  // ---- Progress ---------------------------------------------------------------------------------
  A.heroXPMax=thresholds.at(-1);
  A.heroXPAt=level=>thresholds[level-1];
  A.heroLevel=xp=>thresholds.filter(required=>xp>=required).length||1;
  A.heroProgress=(p,id)=>{
    const record=p.heroGrowth[id]||{xp:0,talents:[]};
    const level=A.heroLevel(record.xp);
    return {...record,level,points:level-1-record.talents.length,start:thresholds[level-1],next:thresholds[level]};
  };
  const meets=(perk,learned)=>perk.needs.every(req=>req.split('|').some(id=>learned.includes(id)));
  const blocked=(tree,perk,learned)=>!!perk.group && tree.some(other=>other!==perk && other.group===perk.group && learned.includes(other.id));
  // Why a perk cannot be learned yet, or null when it can.
  A.perkBlock=(hero,perk,learned,level,points)=>{
    const tree=A.TREES[hero]||[];
    if(learned.includes(perk.id)) return 'learned';
    if(blocked(tree,perk,learned)) return 'other';
    if(level<perk.level) return 'level';
    if(!meets(perk,learned)) return 'needs';
    if(points<1) return 'points';
    return null;
  };
  A.validTalents=(id,xp,stored)=>{
    const learned=[],level=A.heroLevel(xp),tree=A.TREES[id]||[];
    if(!Array.isArray(stored)) return learned;
    for(const perk of tree) {
      if(learned.length>=level-1) break;
      if(level>=perk.level && stored.includes(perk.id) && meets(perk,learned) && !blocked(tree,perk,learned)) learned.push(perk.id);
    }
    return learned;
  };
  A.talentBonuses=(id,selected=[])=>(A.TREES[id]||[]).filter(perk=>selected.includes(perk.id));

  // ---- Kit building -----------------------------------------------------------------------------
  const fieldIndex=(op,field)=>field==='power'?1:field==='count'?(op==='raise'?1:2):field==='reach'&&op==='entangle'?1:2;
  const copySteps=steps=>(steps||[]).map(step=>[...step]);
  function editSteps(lists,[op,field,n]) {
    for(const steps of lists) for(const step of steps) if(step[0]===op) {
      const i=fieldIndex(op,field);
      step[i]=Math.max(op==='raise'&&i===1?1:0,(step[i]||0)+n);
    }
  }
  // The full combat kit for a hero (or enemy) with the given learned perks.
  A.kit=(def,selected=[])=>{
    const perks=A.talentBonuses(def.id,selected);
    const steps=copySteps(def.steps);
    const stanceSteps=def.stanceSteps?Object.fromEntries(Object.entries(def.stanceSteps).map(([k,v])=>[k,copySteps(v)])):null;
    const hooks=(def.passive?.hooks||[]).map(hook=>({...hook,steps:copySteps(hook.steps),innate:true,name:def.passive.name}));
    const abilityLists=[steps,...Object.values(stanceSteps||{})];
    let charge=def.charge,twice=false,cap=0;
    const creature={hp:0,power:0};
    for(const perk of perks) {
      if(perk.set) for(const step of steps) if(step[0]===perk.set[0]) step[perk.set[1]]=perk.set[2];
      if(perk.edit) editSteps(abilityLists,perk.edit);
      if(perk.add) steps.push(...copySteps(perk.add));
      if(perk.twice) twice=true;
      if(perk.cool && charge) charge=Math.max(20,charge-perk.cool);
      if(perk.stanceAdd) for(const [form,list] of Object.entries(perk.stanceAdd)) stanceSteps[form].push(...copySteps(list));
      if(perk.creature) for(const [k,n] of Object.entries(perk.creature)) creature[k]+=n;
      if(perk.creatureCap) cap+=perk.creatureCap;
      if(perk.hook) hooks.push({...perk.hook,steps:copySteps(perk.hook.steps),name:perk.name});
    }
    // Passive edits apply after every hook exists, so they reach hooks added by earlier perks too.
    for(const perk of perks) {
      if(perk.pedit) editSteps(hooks.map(h=>h.steps),perk.pedit);
      if(perk.pfreq) for(const hook of hooks) if(hook.on==='every') hook.every=Math.max(15,hook.every-perk.pfreq);
      if(perk.pn) for(const hook of hooks) if(hook.on==='attack') hook.n=Math.max(1,hook.n-1);
      if(perk.undyingAdd) for(const hook of hooks) if(hook.on==='undying') hook.steps=[...(hook.steps||[]),...copySteps(perk.undyingAdd)];
    }
    const raise=[...steps,...hooks.flatMap(h=>h.steps)].find(step=>step[0]==='raise'&&step[2]);
    // Steps that raise "the same kind" follow whatever the ability raises after upgrades.
    if(raise) for(const list of [steps,...hooks.map(h=>h.steps)]) for(const step of list) if(step[0]==='raise'&&!step[2]) step[2]=raise[2];
    const resource=def.resource&&steps.length?{
      type:def.resource.type,cost:Math.max(20,Math.round(def.resource.cost*charge/def.charge)),
    }:null;
    return {steps,charge,resource,stanceSteps,stances:def.stances||null,hooks,twice,raiseKind:raise?.[2]||null,creature,creatureCap:cap};
  };
  A.skillBuild=(def,selected=[])=>{
    const kit=A.kit(def,selected);
    return {steps:kit.steps,charge:kit.charge};
  };
  // Display text for a hero's Ability and Passive with the given perks.
  A.kitText=(def,selected=[])=>{
    const kit=A.kit(def,selected);
    const ability=kit.steps.length?{
      name:def.skill,cooldown:kit.charge,resource:kit.resource,
      text:A.skillText(kit.steps)+(kit.twice?' Casts twice.':''),
    }:null;
    let passive=null;
    if(def.passive) {
      const parts=[];
      if(kit.stances) parts.push(Object.entries(kit.stances).map(([form,stats])=>A.STANCE_NAMES[form]+': '+bonusText(stats)).join(' ')+
        ' Starts in '+A.STANCE_NAMES.guard+'. The ability switches form.');
      if(kit.stanceSteps) parts.push(...Object.entries(kit.stanceSteps).filter(([,steps])=>steps.length)
        .map(([form,steps])=>'Switching to '+A.STANCE_NAMES[form]+': '+A.skillText(steps)));
      parts.push(...kit.hooks.filter(h=>h.innate).map(A.hookText));
      if(def.passive.trigger) parts.push(A.TRIGGERS[def.passive.trigger]);
      if(def.passive.gold) parts.push('Rooms pay '+pct(def.passive.gold)+' more gold while this hero is in the party.');
      passive={name:def.passive.name,text:parts.join(' ')};
    }
    return {ability,passive};
  };
})(globalThis.ArenaParty ||= {});
