// Personal skill trees. Technique upgrades modify the same steps used in combat and inspection.
(function (A) {
  const thresholds=[0,60,170,330,540,800,1110,1470];
  // Character: [signature perk, affected step, field, increment, personal passive, effect, amount].
  const specialties={
    flint:['Wide Shieldwall','shieldTeam','reach',1,'Pavise Drill','opening',24],
    briar:['Bramble Tangle','thorns','time',12,'Hardwood Bark','guard',2],
    moth:['Longwick Lantern','slow','time',12,'Dustwing Ward','opening',20],
    rook:['After the Bell','stun','time',4,'Ashplate Temper','power',5],
    tide:['Deepwater Drag','pull','reach',1,'Saltwater Plate','hp',24],
    granite:['Courier’s Burden','guardWeak','power',20,'Layered Stone','guard',3],
    copper:['Halo Procession','shieldTeam','reach',1,'Copper Hymn','period',1],
    cairn:['Memorial Stones','summon','power',26,'Namekeeper','opening',28],
    salt:['Salt Circle','cleanse','reach',1,'Sea Glass','heal',12],
    meridian:['Hourglass Armor','shield','power',30,'Old Gold','guard',3],
    wren:['Twin Edges','hit','power',19,'Cinder Edge','burn'],
    boar:['Barbed Hook','bleed','power',3,'Boarhide','hp',24],
    yarrow:['Dust Devil','blast','reach',1,'Bare Knuckles','power',7],
    sable:['Pinned in the Door','stun','time',5,'Silent Steps','move',1],
    fen:['Second Helping','healSelf','power',19,'Blood Apron','leech'],
    bell:['Hollow Toll','fury','time',14,'Gravesilver','opening',26],
    kestrel:['Open Measure','haste','time',13,'Quickstep','period',1],
    ox:['Fracture Line','blast','reach',1,'Crystal Carapace','guard',2],
    ink:['Strike the Name','execute','threshold',8,'Wet Ink','move',1],
    hush:['Final Silence','execute','threshold',8,'Afterimage','echo'],
    reed:['Snaring Fletching','slow','time',11,'Sapwood Bow','frost'],
    kite:['Rootbound Lane','push','reach',1,'Bracken Shoes','move',1],
    pike:['Scatter Charge','blast','reach',1,'Brass Cartridges','echo'],
    mink:['Wounded Quarry','mark','time',14,'Lantern Sight','range',.75],
    catkin:['Feather Storm','blast','reach',1,'Surefoot','move',1],
    osprey:['Deep Barbs','bleed','power',3,'Cairn Perch','power',7],
    shell:['Turtle Formation','guardWeak','power',17,'Hardened Shell','guard',2],
    glass:['Perfect Sightline','line','power',23,'Tidal Bearings','range',.85],
    winter:['Long Winter','slow','time',14,'Ice-Tipped Arrows','frost'],
    sundial:['Stolen Second','stun','time',5,'Gold Escapement','period',1],
    cinder:['Banked Coals','burn','time',13,'Embercraft','burn'],
    drizzle:['Rime Bloom','blast','reach',1,'Ice Familiar','frost'],
    morrow:['Dying Light','weak','time',14,'Grave Wick','venom'],
    nacre:['Prismatic Trace','line','power',17,'Mirror Lining','opening',23],
    fungal:['Spore Colony','poisonCloud','time',13,'Mycelium','venom'],
    volt:['Spare Conductor','chain','count',1,'Copper Coil','echo'],
    vellum:['Margin Ward','guardWeak','power',18,'Ironbinding','guard',2],
    orbit:['Outer Orbit','pull','reach',1,'Star Map','range',.7],
    ember:['Kiln Heat','burnCloud','power',3,'Red Clay','hp',24],
    astral:['One More Star','chain','count',1,'Night Index','echo'],
    moss:['Clean Bandage','cleanse','reach',1,'Moss Salve','heal',13],
    clove:['One More at the Table','healTeam','reach',1,'Cookpot Stew','renew'],
    purl:['Wick Keeper','guardWeak','power',19,'Lantern Guard','opening',23],
    juniper:['The Long Refrain','hasteTeam','time',13,'Tailwind','move',1],
    bottle:['Double Distillation','heal','power',21,'Glass Lining','guard',2],
    vesper:['Deep Resonance','cleanse','reach',1,'Quiet Hymnal','skill',8],
    penny:['Rallying Verse','furyTeam','time',13,'Cinder Hymn','burn'],
    rill:['Spring Flood','healTeam','reach',1,'Reed Tonic','renew'],
    echo:['Second Body','summon','power',24,'Shepherd’s Call','opening',23],
    aurora:['First Light','revive','power',26,'Dawn’s Favor','heal',15],
  };
  const doctrine={
    Tank:[['Braced Stance',{hp:20}],['Hold the Line',{guard:3,opening:14}]],
    Fighter:[['Weapon Drills',{power:5}],['Close Quarters',{period:1,hp:14}]],
    Ranger:[['Measured Draw',{range:.65}],['Running Shot',{power:6,period:1}]],
    Mage:[['Focused Channel',{skill:6}],['Stored Charge',{skill:8,hp:12}]],
    Support:[['Field Practice',{heal:10}],['Stay Standing',{hp:18,heal:7}]],
  };
  const statLabel={hp:'max HP',power:'attack',range:'range',period:'attack speed',move:'move speed',guard:'Guard',heal:'healing',skill:'skill power'};
  const bonusText=stats=>Object.entries(stats).map(([key,n])=>key==='opening'?'Start with '+n+' Shield': '+'+n+' '+statLabel[key]).join(' · ');
  function techniqueText(hero,op,field,n) {
    if(field==='time') return ({slow:'Slow',weak:'Weak',stun:'Stun',thorns:'Thorns',fury:'Fury',furyTeam:'Party Fury',haste:'Haste',hasteTeam:'Party Haste',mark:'Mark',burn:'Burn',bleed:'Bleed',poisonCloud:'Poison'})[op]+' lasts '+(n/10).toFixed(1)+'s longer.';
    if(field==='count') return 'Lightning chains to one more target.';
    if(field==='threshold') return 'Double damage below '+(hero.steps.find(step=>step[0]===op)[2]+n)+'% enemy HP.';
    if(field==='reach') return ({
      shieldTeam:'Party Shield radius',healTeam:'Party heal radius',blast:'Blast radius',
      cleanse:'Cleanse radius',pull:'Pull distance',push:'Push distance',
    })[op]+' increases by '+n+' pace.';
    return 'Adds '+n+' '+({
      hit:'skill damage',line:'damage to pierced enemies',summon:'echo HP',revive:'HP on revival',
      heal:'healing',healSelf:'self-healing',shield:'Shield',guardWeak:'Shield to the target',
      bleed:'damage per second to Bleed',burnCloud:'damage per second to Burn',
    })[op]+'.';
  }
  const node=(id,name,level,needs,text,bonus)=>({id,name,level,needs,text,...bonus});
  A.TREES=Object.fromEntries(Object.values(A.HEROES).map(hero=>{
    const [technique,op,field,n,passive,key,value]=specialties[hero.id];
    const [basic,advanced]=doctrine[hero.role];
    const personal=value==null?{trigger:key}:{stats:{[key]:value}};
    return [hero.id,[
      node('focus','Honed Technique',2,[],'Signature effect amounts rise by 12%.',{potency:12}),
      node('technique',technique,3,['focus'],techniqueText(hero,op,field,n),{edit:[op,field,n]}),
      node('tempo','Second Breath',5,['technique'],'Signature cooldown is 1.2s shorter.',{cooldown:12}),
      node('training',basic[0],2,[],bonusText(basic[1]),{stats:basic[1]}),
      node('personal',passive,3,['training'],value==null?A.TRIGGERS[key]:bonusText(personal.stats),personal),
      node('mastery',advanced[0],5,['personal'],bonusText(advanced[1]),{stats:advanced[1]}),
      node('capstone',hero.skill+' Mastery',7,['technique','personal'],
        'Adds 12% of the base signature effect. Start each fight with 16 Shield.',{potency:12,stats:{opening:16}}),
    ]];
  }));

  A.heroXPMax=thresholds.at(-1);
  A.heroXPAt=level=>thresholds[level-1];
  A.heroLevel=xp=>thresholds.filter(required=>xp>=required).length||1;
  A.heroProgress=(p,id)=>{
    const record=p.heroGrowth[id]||{xp:0,talents:[]};
    const level=A.heroLevel(record.xp);
    return {...record,level,points:level-1-record.talents.length,
      start:thresholds[level-1],next:thresholds[level]};
  };
  A.validTalents=(id,xp,stored)=>{
    const learned=[],level=A.heroLevel(xp);
    if(!Array.isArray(stored)) return learned;
    for(const perk of A.TREES[id]||[]) {
      if(learned.length>=level-1) break;
      if(level>=perk.level && stored.includes(perk.id) && perk.needs.every(req=>learned.includes(req))) learned.push(perk.id);
    }
    return learned;
  };
  A.talentBonuses=(id,selected=[])=>(A.TREES[id]||[]).filter(perk=>selected.includes(perk.id));
  const magnitude=new Set(['hit','blast','line','chain','execute','heal','healSelf','healTeam','shield',
    'shieldTeam','guardWeak','summon','revive','poison','poisonCloud','burn','burnCloud','bleed','fury','furyTeam','thorns']);
  A.skillBuild=(def,selected=[])=>{
    const bonuses=A.talentBonuses(def.id,selected);
    if(!bonuses.length) return {steps:def.steps,charge:def.charge};
    const potency=bonuses.reduce((sum,n)=>sum+(n.potency||0),0);
    const cooldown=bonuses.reduce((sum,n)=>sum+(n.cooldown||0),0);
    const steps=def.steps.map(step=>{
      const [op]=step;
      const result=[...step];
      if(magnitude.has(op)) result[1]=Math.round(result[1]*(1+potency/100));
      for(const perk of bonuses) {
        if(perk.edit?.[0]!==op) continue;
        const [,field,n]=perk.edit;
        result[field==='power'?1:2]+=n;
      }
      return result;
    });
    return {steps,charge:Math.max(20,def.charge-cooldown)};
  };
})(globalThis.ArenaParty ||= {});
