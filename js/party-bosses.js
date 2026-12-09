// The final room uses authored formations and two signature moves per boss.
(function(A) {
  const move=(name,pattern,size,damage,element,detail,extra={})=>({name,pattern,size,damage,element,detail,...extra});
  const jellyMoves=[
    move('Royal Spill','marks',1.75,70,'venom','Two pools erupt under the party.',{status:['poison',5,35],marks:2}),
    move('The Floor Is Jelly','rings',3.9,88,'venom','A wide wave rolls out, leaving the space beside the Sovereign safe.',{status:['slow',0,25],inner:1.25}),
  ];
  const bosses={
    'jelly-sovereign':{
      phase:'Overflow',size:76,healthScale:.91,moves:jellyMoves,
      split:[{id:'slime-half',name:'Slime Half',size:47,scale:.69},{id:'slime-bud',name:'Mini Slime',size:29,scale:.50}],
      legacy:{phase:'Divide the Crown',adds:['lime-slime','glass-ooze'],moves:jellyMoves},
    },
    hollowheart:{
      phase:'Roots Beneath',size:77,
      moves:[
        move('The Strangling Wood','fan',9,95,'nature','A fan of roots pins anyone caught in front of the ancient tree.',{spread:.55,status:['stun',0,10]}),
        move('Rootbreak','cross',1.35,103,'nature','Two root walls burst through the tree and slow heroes in their path.',{anchor:true,status:['slow',0,35],push:1}),
      ],
    },
    'veil-knight':{
      phase:'Beyond the Veil',size:69,
      moves:[
        move('Grave Passage','beam',1.25,92,'spectral','The Ghost Knight lunges down a spectral sword lane.',{dash:7,status:['mark',0,26]}),
        move('The Last Vigil','rings',6.8,110,'spectral','A ring of blades cuts outward. The ground beside the knight is safe.',{inner:1.75,status:['bleed',6,31]}),
      ],
    },
    'velvet-temptress-boss':{
      phase:'Sovereign of Want',start:['charmed-soldier','charmed-soldier'],adds:['charmed-soldier','charmed-soldier'],
      moves:[
        move('Velvet Hex','marks',1.72,82,'charm','Velvet seals burst under marked heroes and leave them weakened.',{status:['weak',0,31]}),
        move('Siren’s Command','fan',13.5,102,'charm','A sweeping charm hits the party and gives her soldiers fresh shields and fury.',{spread:.58,status:['mark',0,28],rally:[38,7]}),
      ],
    },
    'dawn-seraph':{
      phase:'The Final Hymn',start:['valkyrie-knight','valkyrie-knight'],adds:['valkyrie-knight'],
      size:74,
      moves:[
        move('Sunlance','beam',1.24,94,'holy','A spear of sunlight pierces the marked lane.',{status:['mark',0,26]}),
        move('Heavenfall','marks',2.02,109,'holy','Three pillars of light descend. Surviving Valkyries gain shields and fury.',{rally:[44,6],push:1.05}),
      ],
    },
    'muck-warlord':{
      phase:'War Drums',start:['hobgoblin-banner'],adds:['gutter-goblin'],
      moves:[
        move('Muckhammer','circle',2.55,91,'crush','A hammer blow knocks back anyone near the impact.',{push:1.15}),
        move('Break Their Line','fan',8.5,105,'crush','A broad sweep knocks the front line aside.',{push:1.4,spread:.52}),
      ],
    },
    'ossuary-regent':{
      phase:'Raise the Court',start:['crypt-spearman'],adds:['bone-duelist','bonebow'],
      moves:[
        move('Bone Procession','beam',1.05,80,'arcane','A lane of bone spikes follows the initial aim.'),
        move('Ossuary Cross','cross',.85,101,'arcane','Two perpendicular lines of spikes meet at the marked hero.',{status:['mark',0,29]}),
      ],
    },
    'winter-lich':{
      phase:'The Killing Cold',
      moves:[
        move('Whiteout','rings',6.4,92,'ice','An expanding frost ring leaves a safe circle at the Lich’s feet.',{inner:2,status:['slow',0,34]}),
        move('Hoarfrost Sentence','marks',1.85,105,'ice','Up to three ice spires erupt at marked positions.',{status:['stun',0,9]}),
      ],
    },
    'gloam-manticore':{
      phase:'Uncaged',
      moves:[
        move('Barbed Volley','fan',12,81,'venom','A narrow cone of spines targets the farthest hero.',{target:'far',spread:.33,status:['poison',5,30]}),
        move('Thorn Comet','beam',1.25,105,'venom','The Manticore lines up a long charge at the farthest hero.',{target:'far',dash:6,status:['bleed',6,30]}),
      ],
    },
    'caldera-atlas':{
      phase:'Molten Core',
      moves:[
        move('Caldera Rupture','nova',3.7,102,'fire','The ground erupts around the Atlas.',{status:['burn',6,34]}),
        move('Fault Lines','cross',1.12,113,'fire','Two lava fissures cross through the Atlas.',{anchor:true,status:['burn',7,31]}),
      ],
    },
    'ashen-duchess':{
      phase:'Light the Court',start:['candle-fiend','soot-imp'],adds:['candle-fiend'],
      moves:[
        move('Cinder Waltz','marks',1.6,83,'fire','Three embers fall where the party was standing.',{status:['burn',5,29]}),
        move('Ash Ballroom','rings',6,103,'fire','A ring of flame surrounds the Duchess, leaving her immediate court safe.',{inner:2.2,status:['burn',6,31]}),
      ],
    },
    'spore-monarch':{
      phase:'Release the Spores',start:['spore-puffer'],adds:['button-cap','spore-puffer'],
      moves:[
        move('Monarch Bloom','fan',9,82,'venom','Spore breath clouds a wide area in front of the Monarch.',{spread:.62,status:['poison',5,38]}),
        move('Fungal Network','marks',2.05,93,'venom','Three blooms erupt and the Monarch draws health from anyone hit.',{leech:.55,status:['poison',6,33]}),
      ],
    },
    'clockwork-titan':{
      phase:'Overclock',
      moves:[
        move('Piston Drop','circle',2.85,105,'crush','A piston strikes the chosen point and stuns anyone still there.',{status:['stun',0,10]}),
        move('Gear Guillotine','cross',1.15,115,'crush','Two cutting lanes sweep through the marked point.',{push:1.1}),
      ],
    },
    'cinder-wyrm':{
      phase:'Open the Furnace',
      moves:[
        move('Cinder Breath','fan',12,99,'fire','A cone of flame scorches heroes caught in front of the Wyrm.',{spread:.43,status:['burn',6,36]}),
        move('Furnace Breath','fan',16,120,'fire','A wider, longer cone blasts toward the farthest hero.',{target:'far',spread:.68,status:['burn',8,36],push:.7}),
      ],
    },
    queen:{
      phase:'Crown of Embers',start:['emberling'],adds:['wick-wisp','emberling'],
      moves:[
        move('Cinder Procession','beam',1.22,87,'fire','A ribbon of fire follows a marked lane.',{status:['burn',6,33]}),
        move('Ashfall','marks',2.12,105,'fire','Three firestorms erupt beneath marked heroes.',{status:['burn',8,38]}),
      ],
    },
    stag:{
      phase:'The Wild Hunt',
      moves:[
        move('Royal Antlers','beam',1.2,98,'crush','The Stag charges the marked lane and throws heroes aside.',{dash:6,push:1.6}),
        move('Stampede','fan',9.8,110,'crush','A wide antler sweep drives the party back.',{spread:.64,push:1.9}),
      ],
    },
  };
  const colors={fire:'#ff9b64',ice:'#abe6f4',venom:'#b8de83',arcane:'#dfb4fa',crush:'#ffcf82',
    nature:'#9fdb79',spectral:'#9feadc',charm:'#fa9ac1',holy:'#ffdf9c'};
  const custom={
    hollowheart:['Hollowheart Ancient','Tank',357,25,'bark','guard'],
    'veil-knight':['Ghost Knight','Fighter',335,28,'rapier','rune'],
    'velvet-temptress-boss':['Vespera the Succubus','Mage',298,24,'rose','rune'],
    'dawn-seraph':['Aurelia the Dawn Seraph','Mage',312,25,'spear','rune'],
    'charmed-soldier':['Charmed Soldier','Fighter',77,18,'rapier','slash'],
    'valkyrie-knight':['Valkyrie Knight','Tank',95,16,'spear','guard'],
    'slime-half':['Slime Half','Fighter',69,19,'drop','poison'],
    'slime-bud':['Mini Slime','Fighter',57,16,'drop','poison'],
  };
  for(const [id,[name,role,hp,power,look,effect]] of Object.entries(custom)) {
    const boss=bosses[id],guard=id==='valkyrie-knight';
    A.ENEMIES[id]={id,name,role,hp,power,look,effect,color:colors[effect]||'#d9d9c2',
      custom:true,charge:guard?57:0,skill:boss?.moves[0].name||(guard?'Aegis Thrust':''),
      steps:guard?[['guardWeak',22],['hit',21]]:[],
      tier:boss?'Boss':'Minion',rank:boss?'boss':'minion',...(boss?{boss:[]}:{}),
    };
  }
  const circle=(unit,r,inner=0)=>({kind:'circle',x:unit.x,y:unit.y,r,inner});
  const beam=(unit,a,half,lo=0,hi=20)=>({kind:'beam',x:unit.x,y:unit.y,a,half,lo,hi});
  function areas(move,unit,target,foes) {
    const a=Math.atan2(target.y-unit.y,target.x-unit.x);
    switch(move.pattern) {
      case 'circle': return [circle(target,move.size)];
      case 'nova': case 'rings': return [circle(unit,move.size,move.inner)];
      case 'beam': return [beam(unit,a,move.size,-.4,move.dash?move.dash+1.2:20)];
      case 'fan': return [{kind:'fan',x:unit.x,y:unit.y,a,r:move.size,half:move.spread}];
      case 'cross': {
        const center=move.anchor?unit:target;
        return [beam(center,a,move.size,-20),beam(center,a+Math.PI/2,move.size,-20)];
      }
      case 'marks': {
        const marked=[target];
        for(const foe of foes) {
          if(marked.length>=(move.marks||3)) break;
          if(marked.every(other=>Math.hypot(foe.x-other.x,foe.y-other.y)>1.15)) marked.push(foe);
        }
        return marked.map(foe=>circle(foe,move.size));
      }
    }
  }
  // Positive depth means inside the damaged floor region. The same shape data is drawn in the replay.
  function depth(shape,unit) {
    const x=unit.x-shape.x,y=unit.y-shape.y,range=Math.hypot(x,y);
    if(shape.kind==='circle') return shape.inner?Math.min(range-shape.inner,shape.r-range):shape.r-range;
    const along=x*Math.cos(shape.a)+y*Math.sin(shape.a), across=-x*Math.sin(shape.a)+y*Math.cos(shape.a);
    if(shape.kind==='beam') return Math.min(along-shape.lo,shape.hi-along,shape.half-Math.abs(across));
    return Math.min(shape.r-range,along*Math.sin(shape.half)-Math.abs(across)*Math.cos(shape.half));
  }

  const portrait=id=>'assets/arena/boss-icons/'+id+'.webp';
  A.bosses={catalog:bosses,custom,gatekeepers:['hollowheart','jelly-sovereign','veil-knight'],colors,areas,depth,portrait};
})(globalThis.ArenaParty);
