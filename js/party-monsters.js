// Art and gameplay share this order. Each family atlas has one five-view block per entry.
(function (A) {
  const families = [
    {"id":"oozes","name":"Oozes","enemies":[
      ["lime-slime","Lime Slime","F",67,14,47,"Sticky Lunge",[["dash",0],["hit",19],["slow",0,15]],"drop","poison"],
      ["tar-ooze","Tar Ooze","T",103,12,58,"Tar Trap",[["shield",24],["entangle",1.5,7]],"puddle","poison"],
      ["ink-jelly","Ink Jelly","M",62,15,57,"Black Ink",[["blast",16,1.25],["weak",0,22]],"hood","rune"],
      ["amber-cube","Amber Cube","T",109,13,64,"Amber Shell",[["shield",31],["thorns",4,24]],"cube","guard"],
      ["mist-jelly","Mist Jelly","S",66,10,65,"Mist Bath",[["heal",24],["cleanse",0,2]],"frill","heal"],
      ["rust-slime","Rust Slime","F",78,16,60,"Corrosive Bite",[["hit",20],["mark",0,23]],"maw","burst"],
      ["glass-ooze","Glass Ooze","R",70,16,58,"Silica Spit",[["line",18],["bleed",2,20]],"shards","frost"],
      ["pitch-jelly","Pitch Jelly","M",72,15,68,"Boiling Pitch",[["blast",14,1.4],["burnCloud",3,24]],"drip","fire"],
      ["caustic-colossus","Caustic Colossus","T",174,20,62,"Caustic Wake",[["taunt",0,20],["poisonCloud",4,24],["shield",21]],"boulder","poison"],
      ["jelly-sovereign","Jelly Sovereign","M",308,23,67,"Royal Spill",[["blast",32,1.8],["slow",0,21]],"crown","rune",[["summon",41],["poisonCloud",5,30],["shield",49]]]
    ]},
    {"id":"goblins","name":"Goblinoids","enemies":[
      ["gutter-goblin","Gutter Goblin","F",70,15,46,"Filchblade",[["weakTarget",0],["hit",20]],"knife","slash"],
      ["reedshot","Reedshot Goblin","R",63,16,55,"Pinning Shot",[["hit",18],["slow",0,21]],"bow","arrow"],
      ["tinshield","Tinshield Goblin","T",102,12,58,"Tin Wall",[["shield",27],["taunt",0,15]],"shield","guard"],
      ["goblin-spark","Goblin Sparkthrower","M",65,15,65,"Flash Pot",[["blast",15,1.45],["stun",0,6]],"bomb","fire"],
      ["goblin-drummer","Goblin Drummer","S",67,10,65,"Scrap Cadence",[["hasteTeam",0,17],["heal",15]],"drum","rune"],
      ["hedge-hob","Hedge Hob","F",81,17,55,"Hedge Hook",[["pull",0,1.25],["hit",19],["bleed",2,18]],"hook","slash"],
      ["hobgoblin-banner","Hobgoblin Bannerman","S",72,11,68,"Hold the Banner",[["shieldTeam",14,3],["furyTeam",2,20]],"banner","guard"],
      ["cinder-sapper","Cinder Sapper","R",67,16,59,"Powder Charge",[["blast",20,1.5],["burn",3,20]],"crossbow","burst"],
      ["rust-captain","Rust-Crown Captain","F",174,22,55,"Break Formation",[["dash",0],["line",28],["mark",0,23]],"axe","slash"],
      ["muck-warlord","Muck Warlord","T",366,28,58,"Muckhammer",[["blast",30,1.6],["push",0,1.3],["taunt",0,19]],"maul","impact",[["summon",59],["furyTeam",5,45],["shield",51]]]
    ]},
    {"id":"bones","name":"Skeletons","enemies":[
      ["bone-duelist","Bone Duelist","F",68,16,53,"Rib Riposte",[["shield",13],["hit",24]],"rapier","slash"],
      ["chalk-arbalest","Chalk Arbalest","R",59,17,60,"Grave Bolt",[["line",23]],"crossbow","impact"],
      ["crypt-spearman","Crypt Spearman","F",75,16,59,"Brace and Thrust",[["line",19],["push",0,1.0]],"spear","slash"],
      ["marrow-shield","Marrow Shield","T",106,12,58,"Rattlewall",[["guardWeak",23],["taunt",0,20]],"shield","guard"],
      ["ossuary-chanter","Ossuary Chanter","S",64,11,70,"Mend the Bones",[["healTeam",13,2.5],["cleanse",0,2.5]],"staff","heal"],
      ["rib-flinger","Rib Flinger","R",66,16,57,"Rib Boomerang",[["hit",23],["bleed",2,21]],"boomerang","slash"],
      ["grave-hexer","Grave Hexer","M",65,15,67,"Grave Sigil",[["mark",0,34],["blast",20,1.1]],"book","rune"],
      ["bone-glaive","Bone Glaive","F",81,16,58,"Sweep the Vault",[["nova",22,1.4],["slow",0,13]],"glaive","slash"],
      ["ivory-marshal","Ivory Marshal","T",184,21,57,"Phalanx Call",[["shieldTeam",16,3],["taunt",0,18],["blast",21,1.3]],"standard","guard"],
      ["ossuary-regent","Ossuary Regent","M",320,25,64,"Court of Bones",[["line",34],["mark",0,21]],"scepter","rune",[["summon",51],["fury",6,57],["blast",23,2]]]
    ]},
    {"id":"haunts","name":"Restless Dead","enemies":[
      ["wick-wisp","Wick Wisp","M",57,16,54,"Wickflare",[["hit",21],["burn",3,18]],"wisp","fire"],
      ["veil-ghost","Veil Ghost","M",65,14,59,"Cold Breath",[["blast",16,1.5],["slow",0,24]],"veil","frost"],
      ["mourning-shade","Mourning Shade","S",63,10,62,"Last Lament",[["guardWeak",23],["heal",20]],"mourner","heal"],
      ["rustling-mummy","Rustling Mummy","T",102,13,59,"Linen Snare",[["pull",0,1.5],["slow",0,17],["shield",18]],"wrap","guard"],
      ["lantern-wight","Lantern Wight","F",79,16,55,"Hollow Lantern",[["hit",20],["weak",0,22]],"lantern","rune"],
      ["crypt-ghoul","Crypt Ghoul","F",74,17,53,"Carrion Grasp",[["dash",0],["bleed",4,24]],"claw","poison"],
      ["drowned-chorister","Drowned Chorister","S",69,11,64,"Drowned Chorus",[["healTeam",13,3],["weak",0,16]],"fish","rune"],
      ["black-specter","Black Specter","R",65,16,58,"Phantom Nail",[["farTarget",0],["hit",24],["mark",0,16]],"scythe","rune"],
      ["bell-banshee","Bell Banshee","M",152,22,58,"Bell Cry",[["nova",22,2.5],["weak",0,24],["push",0,1.6]],"bell","rune"],
      ["winter-lich","Winter Lich","M",301,25,62,"Hoarfrost Sentence",[["chain",30,3],["slow",0,27]],"crown","frost",[["summon",54],["shield",49],["blast",28,2]]]
    ]},
    {"id":"beasts","name":"Wild Beasts","enemies":[
      ["sewer-rat","Sewer Rat","F",61,15,45,"Gnaw",[["hit",16],["poison",3,18]],"rat","poison"],
      ["cave-bat","Cave Bat","F",64,15,50,"Echo Dive",[["farTarget",0],["dash",0],["hit",21]],"bat","slash"],
      ["tunnel-spider","Tunnel Spider","R",67,15,57,"Web Spit",[["hit",14],["slow",0,27]],"spider","poison"],
      ["stone-boar","Stone Boar","T",104,14,57,"Tusk Rush",[["dash",0],["hit",20],["push",0,1.4]],"boar","impact"],
      ["thorn-porcupine","Thorn Porcupine","R",69,16,58,"Quill Volley",[["line",17],["thorns",4,26]],"quills","slash"],
      ["copper-scorpion","Copper Scorpion","F",78,16,57,"Copper Sting",[["hit",16],["poison",4,24]],"scorpion","poison"],
      ["bloodfang-wolf","Bloodfang Wolf","F",81,18,54,"Pack Bite",[["weakTarget",0],["execute",17,40]],"wolf","slash"],
      ["night-owl","Night Owl","S",65,11,64,"Sentinel Call",[["guardWeak",22],["hasteTeam",0,16]],"owl","guard"],
      ["ironhide-bear","Ironhide Bear","T",195,22,60,"Ironhide Maul",[["nova",27,1.75],["shield",35]],"bear","impact"],
      ["gloam-manticore","Gloam Manticore","R",320,26,62,"Thorn Comet",[["farTarget",0],["line",37],["poison",4,28]],"manticore","poison",[["fury",7,65],["blast",27,2.1],["haste",0,27]]]
    ]},
    {"id":"elementals","name":"Elementals","enemies":[
      ["sparklet","Sparklet","M",60,15,55,"Forked Spark",[["chain",17,2]],"zigzag","lightning"],
      ["coal-heart","Coal Heart","F",78,16,55,"Live Coal",[["hit",18],["burn",3,25]],"coal","fire"],
      ["rime-shard","Rime Shard","R",65,16,58,"Rime Needle",[["line",20],["slow",0,20]],"spire","frost"],
      ["shale-elemental","Shale Elemental","T",103,13,57,"Shale Armour",[["shield",29],["taunt",0,16]],"slab","impact"],
      ["spring-spirit","Spring Spirit","S",64,10,62,"Wellspring",[["heal",27],["cleanse",0,2.2]],"drop","heal"],
      ["magma-rover","Magma Rover","F",79,17,59,"Magma Trail",[["dash",0],["burnCloud",4,23]],"magma","fire"],
      ["dust-devil","Dust Devil","M",66,15,58,"Grit Vortex",[["pull",0,1.2],["blast",18,1.6]],"vortex","impact"],
      ["tempest-orb","Tempest Orb","M",71,16,63,"Thunder Orb",[["chain",24,3],["stun",0,5]],"orb","lightning"],
      ["glacier-heart","Glacier Heart","T",181,21,63,"Glacier Break",[["line",27],["shieldTeam",17,2.2],["slow",0,22]],"floes","frost"],
      ["caldera-atlas","Caldera Atlas","T",352,28,61,"Caldera Rupture",[["nova",33,2],["burnCloud",5,30]],"volcano","fire",[["taunt",0,26],["shield",58],["blast",31,2]]]
    ]},
    {"id":"fiends","name":"Fiends","enemies":[
      ["soot-imp","Soot Imp","F",66,15,51,"Soot Claw",[["dash",0],["hit",19],["weak",0,15]],"imp","slash"],
      ["candle-fiend","Candle Fiend","M",61,15,57,"Triple Wick",[["blast",17,1.35],["burn",3,21]],"flame","fire"],
      ["chain-devil","Chain Devil","T",108,13,60,"Chain Snare",[["pull",0,1.6],["taunt",0,20],["shield",20]],"chain","guard"],
      ["spine-imp","Spine Imp","R",63,16,55,"Barbed Dart",[["hit",19],["bleed",3,21]],"spines","slash"],
      ["velvet-tempter","Velvet Tempter","S",65,11,64,"Velvet Pact",[["furyTeam",3,21],["heal",17]],"rose","heal"],
      ["ember-minotaur","Ember Minotaur","F",84,17,57,"Ember Charge",[["dash",0],["hit",24],["stun",0,6]],"minotaur","fire"],
      ["cobalt-tormentor","Cobalt Tormentor","F",81,16,58,"Blue Lash",[["line",21],["weak",0,19]],"whip","lightning"],
      ["pit-eye","Pit Eye","M",66,16,64,"Staring Contest",[["farTarget",0],["hit",20],["stun",0,9]],"eye","rune"],
      ["brass-executioner","Brass Executioner","F",174,22,58,"Final Cut",[["weakTarget",0],["execute",30,40],["bleed",3,24]],"cleaver","slash"],
      ["ashen-duchess","Ashen Duchess","M",309,26,61,"Court of Cinders",[["chain",29,3],["burnCloud",4,27]],"duchess","fire",[["summon",52],["furyTeam",4,63],["blast",26,2]]]
    ]},
    {"id":"fungi","name":"Fungal Folk","enemies":[
      ["button-cap","Button Cap","F",67,14,53,"Cap Butt",[["hit",19],["push",0,1]],"button","impact"],
      ["spore-puffer","Spore Puffer","M",62,15,61,"Puff Cloud",[["blast",13,1.3],["poisonCloud",3,22]],"puff","poison"],
      ["shelfback","Shelfback","T",106,12,58,"Shelf Brace",[["shield",28],["guardWeak",15]],"shelf","guard"],
      ["morel-mender","Morel Mender","S",65,10,62,"Morel Poultice",[["heal",27],["haste",0,18]],"morel","heal"],
      ["stinkhorn-dart","Stinkhorn Dart","R",63,16,57,"Spore Dart",[["line",18],["weak",0,20]],"stinkhorn","poison"],
      ["cordyceps-host","Cordyceps Host","F",78,17,56,"Host Twitch",[["dash",0],["hit",20],["poison",2,22]],"cordyceps","poison"],
      ["willow-blight","Willow Blight","T",102,14,59,"Snagging Roots",[["pull",0,1.4],["thorns",4,24]],"bark","guard"],
      ["lantern-cap","Lantern Cap","S",68,11,65,"Lantern Spores",[["healTeam",14,2.5],["shieldTeam",10,2.5]],"lantern","heal"],
      ["gravecap-giant","Gravecap Giant","T",181,21,60,"Gravecap Tremor",[["nova",24,2.1],["entangle",1.8,9],["shield",25]],"giant","impact"],
      ["spore-monarch","Spore Monarch","S",312,24,66,"Monarch Bloom",[["healTeam",23,3.3],["poisonCloud",4,30]],"monarch","poison",[["summon",57],["cleanse",0,4],["nova",32,2.4]]]
    ]},
    {"id":"constructs","name":"Constructs","enemies":[
      ["clay-sentinel","Clay Sentinel","T",105,13,60,"Clay Mantle",[["shield",29],["taunt",0,15]],"clay","guard"],
      ["brass-scarab","Brass Scarab","F",70,15,51,"Beetle Blades",[["hit",20],["bleed",2,18]],"scarab","slash"],
      ["copper-turret","Copper Turret","R",62,17,61,"Copper Shot",[["line",22],["mark",0,14]],"turret","impact"],
      ["glass-mender","Glass Mender","S",65,10,62,"Glass Patch",[["guardWeak",20],["heal",23]],"lantern","heal"],
      ["spring-puppet","Spring Puppet","F",75,16,53,"Coil Step",[["dash",0],["hit",21],["haste",0,16]],"puppet","slash"],
      ["rune-monolith","Rune Monolith","M",74,15,62,"Rune Pulse",[["blast",21,1.5],["slow",0,17]],"monolith","rune"],
      ["iron-carver","Iron Carver","F",83,17,55,"Chisel Cut",[["line",22],["mark",0,20]],"saw","slash"],
      ["storm-coil","Storm Coil","M",66,16,66,"Coil Arc",[["chain",23,3],["stun",0,5]],"coil","lightning"],
      ["bell-golem","Bell Golem","T",196,21,59,"Foundry Bell",[["nova",23,2.2],["weak",0,20],["shield",28]],"bell","impact"],
      ["clockwork-titan","Clockwork Titan","T",368,28,60,"Titan Gear",[["line",35],["push",0,1.6],["taunt",0,20]],"titan","impact",[["shield",68],["haste",0,37],["nova",31,2.2]]]
    ]},
    {"id":"wyrms","name":"Drakes & Wyrms","enemies":[
      ["moss-kobold","Moss Kobold","F",69,15,48,"Needle Jab",[["dash",0],["hit",18],["bleed",2,18]],"kobold","slash"],
      ["flint-wyrmling","Flint Wyrmling","M",65,15,61,"Flint Breath",[["line",19],["burn",3,23]],"small","fire"],
      ["silt-lizard","Silt Lizard","F",76,16,54,"Silt Snap",[["hit",21],["slow",0,16]],"lizard","slash"],
      ["armoured-drake","Armoured Drake","T",107,13,60,"Crag Scales",[["shield",31],["thorns",3,25]],"armor","guard"],
      ["jade-basilisk","Jade Basilisk","R",64,16,60,"Jade Stare",[["hit",16],["stun",0,9],["mark",0,15]],"basilisk","rune"],
      ["marsh-hydralet","Marsh Hydralet","F",81,16,60,"Twin Fangs",[["nova",20,1.35],["poison",3,25]],"hydra","poison"],
      ["ice-wyvern","Ice Wyvern","R",69,16,59,"Ice Needle",[["line",22],["slow",0,24]],"wyvern","frost"],
      ["dream-serpent","Dream Serpent","S",64,11,66,"Drowsing Coil",[["guardWeak",25],["weak",0,20]],"serpent","rune"],
      ["thunder-drake","Thunder Drake","M",162,22,57,"Thunder Breath",[["chain",26,3],["stun",0,7]],"thunder","lightning"],
      ["cinder-wyrm","Cinder Wyrm","M",333,27,62,"Cinder Breath",[["line",39],["burnCloud",5,29]],"dragon","fire",[["fury",8,55],["shield",46],["blast",32,2]]]
    ]}
  ];

  const roles={F:'Fighter',T:'Tank',R:'Ranger',M:'Mage',S:'Support'};
  const effectColors={poison:'#9dd576',rune:'#c7b3ef',fire:'#f4a269',frost:'#a9e1ed',heal:'#c9ed9a',
    guard:'#9dd4ef',arrow:'#cee3a1',slash:'#ffdfac',impact:'#ffcd86',burst:'#f59983',lightning:'#e2c9ff'};
  const label={regular:'Skirmisher',veteran:'Veteran',elite:'Elite',boss:'Boss'};
  A.MONSTER_FAMILIES=families.map(({id:familyId,name,enemies})=>{
    const members=enemies.map(([id,name,role,hp,power,charge,skill,steps,look,effect,boss],index)=>{
      const rank=boss?'boss':index===8?'elite':index>=5?'veteran':'regular';
      return {id,name,role:roles[role],hp,power,charge,skill,steps,effect,rank,tier:label[rank],
        family:familyId,index,look,color:effectColors[effect],...(boss?{boss}:{})};
    });
    for(const member of members) A.ENEMIES[member.id]=member;
    return {id:familyId,name,members};
  });

  A.BESTIARY_GROWTH=.085;
  const habitats=[
    ['goblins','bones','constructs'],
    ['oozes','beasts','haunts'],
    ['bones','haunts','fiends'],
    ['elementals','constructs','fiends'],
    ['fungi','beasts','wyrms'],
    ['haunts','elementals','wyrms'],
  ];
  const frontline=enemy=>enemy.role==='Tank'||enemy.role==='Fighter';
  const index=new Map(A.MONSTER_FAMILIES.map(family=>[family.id,family.members]));
  const guests=['crawler','guardian','bonebow','emberling','warden','hound'].map(id=>({id,...A.ENEMIES[id]}));
  A.monsterLineup=(room,rng)=>{
    const habitat=habitats[room.layout];
    const roaming=rng()<.24;
    const family=roaming?A.select(A.MONSTER_FAMILIES,rng).id:
      rng()<.62?habitat[0]:A.select(habitat.slice(1),rng);
    const selection=index.get(family);
    const pool=[...selection,...habitat.filter(id=>id!==family).flatMap(id=>index.get(id))];
    // Start with a local frontliner or leader, then fill with up to one support and no duplicate types.
    const ready=enemy=>(enemy.rank==='regular'||(room.floor>=2&&enemy.rank==='veteran'));
    const types=[...pool.filter(ready),...guests];
    const leader=room.type==='boss'?(rng()<.1?A.select(['queen','stag'],rng):selection.find(enemy=>enemy.boss).id):
      room.type==='elite'?selection.find(enemy=>enemy.rank==='elite').id:
        A.select(selection.filter(enemy=>ready(enemy)&&frontline(enemy)),rng).id;
    const squad=[leader];
    const size=room.type==='boss'?3:room.type==='elite'?(room.floor>=5?3:2):room.floor<2?3:room.floor<5?4:5;
    while(squad.length<size) {
      const candidates=types.filter(enemy=>!squad.includes(enemy.id) &&
        (enemy.role!=='Support'||!squad.some(id=>A.ENEMIES[id].role==='Support')));
      const local=candidates.filter(enemy=>enemy.family===family);
      const choices=local.length&&rng()<.61?local:candidates;
      squad.push(A.select(choices,rng).id);
    }
    return squad;
  };
})(globalThis.ArenaParty);
