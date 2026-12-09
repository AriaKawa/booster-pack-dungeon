// The final room uses authored formations and two signature moves per boss.
(function(A) {
  const move=(name,pattern,size,damage,element,detail,extra={})=>({name,pattern,size,damage,element,detail,...extra});
  const bosses={
    'jelly-sovereign':{
      phase:'Divide the Crown',adds:['lime-slime','glass-ooze'],
      moves:[
        move('Royal Spill','marks',1.75,70,'venom','Two pools erupt under the party.',{status:['poison',5,35],marks:2}),
        move('The Floor Is Jelly','rings',3.9,88,'venom','A wide wave rolls out, leaving the space beside the Sovereign safe.',{status:['slow',0,25],inner:1.25}),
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
  const colors={fire:'#ff9b64',ice:'#abe6f4',venom:'#b8de83',arcane:'#dfb4fa',crush:'#ffcf82'};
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

  A.bosses={catalog:bosses,colors,areas,depth};
})(globalThis.ArenaParty);
