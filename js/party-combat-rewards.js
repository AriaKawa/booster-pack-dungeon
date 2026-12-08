// Three-card packs earned from combat and the stat cards used during an expedition.
(function(A) {
  const card=(name,rarity,icon,stats)=>({name,rarity,icon,stats});
  A.BOOST_CARDS={
    heart:card('Deep Reserves',0,'heart',{hp:10}),
    edge:card('Keen Edge',0,'blade',{power:4}),
    shield:card('Reinforced Guard',0,'shield',{guard:2}),
    reach:card('Long Reach',0,'bow',{range:.45}),
    pace:card('Quickstep',0,'speed',{moveRate:14}),
    tempo:card('Steady Tempo',0,'hammer',{attackRate:12}),
    focus:card('Keen Eye',0,'compass',{crit:12}),
    vital:card('Vital Strike',1,'blade',{crit:8,critPower:25}),
    ritual:card('Quick Study',0,'cards',{abilityRate:16}),
    skill:card('Spellcraft',0,'spell',{skill:5}),
    mend:card('Field Medicine',0,'cross',{heal:5}),
    ward:card('First Ward',0,'barrier',{opening:30}),
    glass:card('Glass Cannon',2,'flame',{power:10,hp:-12}),
    fortress:card('Walking Fortress',2,'mail',{guard:6,opening:38,moveRate:-16}),
    runner:card('Fleetfoot',1,'speed',{moveRate:35,guard:-2,hp:-6}),
    frenzy:card('Frenzy',2,'hammer',{attackRate:35,power:-3}),
    marksman:card('Marksman',1,'bow',{range:1,moveRate:-16}),
    overcast:card('Overchannel',2,'spell',{abilityRate:38,hp:-11}),
    surgeon:card('Combat Medic',1,'cross',{heal:12,power:-5}),
    reckless:card('Reckless Aim',2,'compass',{crit:25,critPower:20,hp:-9}),
    ember:card('Ember Pact',1,'flame',{skill:12,attackRate:-14}),
    bastion:card('Last Bastion',2,'barrier',{hp:22,opening:40,moveRate:-22}),
  };
  A.BOOST_LABELS={
    hp:'Max HP',power:'Attack',range:'Range',moveRate:'Move speed',attackRate:'Attack speed',
    crit:'Crit chance',critPower:'Crit damage',abilityRate:'Ability haste',skill:'Skill power',
    heal:'Healing',guard:'Guard',opening:'Starting shield',
  };
  const rates=new Set(['moveRate','attackRate','abilityRate']);
  const crits=new Set(['crit','critPower']);
  A.boostAmount=(key,n)=>({
    sign:n>=0?'+':'−',
    amount:key==='hp'?Math.abs(n*A.VITALITY):Math.abs(n),
    unit:rates.has(key)||crits.has(key)?'%':'',
    label:A.BOOST_LABELS[key],
  });
  A.COMBAT_PACKS={
    boost:{id:'combatBoost',name:'Stat Boost Pack',kind:'boost',art:'assets/packs/stat-boost-foil.png',color:'#b091e7',light:'#e8d6ff',
      caption:'Choose one of three boosts for this expedition.'},
    gear:{id:'combatGear',name:'Equipment Pack',kind:'gear',art:'assets/packs/starter-gear-foil.png',color:'#7997ca',light:'#d3dfff',
      caption:'Choose one of three items for your collection.'},
  };
  const isCard=id=>typeof id==='string'&&Object.hasOwn(A.BOOST_CARDS,id);
  const isGear=id=>typeof id==='string'&&Object.hasOwn(A.GEAR,id);
  const picks=Object.keys(A.BOOST_CARDS);
  const plain=picks.filter(id=>Object.values(A.BOOST_CARDS[id].stats).every(n=>n>=0));
  const risky=picks.filter(id=>!plain.includes(id));
  const gearByTier=A.RARITIES.map((_,tier)=>Object.values(A.GEAR).filter(item=>item.rarity===tier).map(item=>item.id));
  A.rollCombatPack=(room,won,losses=0)=>{
    const random=A.rng(room.seed^0x4f64ea9d^Math.imul(losses,0x1a674267));
    const boost=won&&room.type!=='boss'&&(room.floor===0||random()<.7);
    let pulls;
    if(boost) {
      pulls=A.shuffle(plain,random).slice(0,3);
      if(random()<.72) pulls[2]=A.select(risky,random);
      pulls=A.shuffle(pulls,random);
    } else {
      const premium=room.type==='boss'||room.type==='elite';
      const tiers=won?[random()<.55?0:1,1,random()<(premium ? .36 : .15)?2:0]:[0,0,0];
      if(won&&room.type==='boss'&&random()<.12) tiers[2]=3;
      pulls=[];
      for(const tier of tiers) pulls.push(A.select(gearByTier[tier].filter(id=>!pulls.includes(id)),random));
      pulls=A.shuffle(pulls,random);
    }
    return {room:room.id,kind:boost?'boost':'gear',pulls,chooseOne:true,chosen:null,opened:false,viewed:false};
  };
  A.validCombatPack=(pack,room)=>{
    if(!pack||!room||pack.room!==room.id||!['battle','elite','boss'].includes(room.type)||
      !['boost','gear'].includes(pack.kind)||!Array.isArray(pack.pulls)||pack.pulls.length!==3||
      new Set(pack.pulls).size!==3||!pack.pulls.every(pack.kind==='boost'?isCard:isGear)) return null;
    const opened=pack.opened===true;
    const duplicates=opened&&pack.kind==='gear'&&Array.isArray(pack.duplicates)?
      [...new Set(pack.duplicates.filter(id=>pack.pulls.includes(id)))]:[];
    // An already-opened legacy pack paid all three cards before it was saved.
    const chooseOne=!opened||pack.chooseOne===true;
    const chosen=chooseOne&&opened&&pack.pulls.includes(pack.chosen)?pack.chosen:null;
    return {room:room.id,kind:pack.kind,pulls:[...pack.pulls],chooseOne,chosen,opened,
      viewed:opened&&(!chooseOne||chosen!==null)&&pack.viewed===true,duplicates};
  };
  A.validRunBoosts=(value,ids)=>{
    const remaining=cards=>Array.isArray(cards)?cards.filter(isCard).slice(0,24):[];
    const applied=Object.fromEntries(ids.map(id=>[id,remaining(value?.applied?.[id])]).filter(([,cards])=>cards.length));
    return {stash:remaining(value?.stash),applied};
  };
  A.boostStats=(run,hero,extra={})=>{
    const total={...extra};
    for(const id of run?.boosts?.applied?.[hero]||[]) {
      for(const [key,value] of Object.entries(A.BOOST_CARDS[id].stats)) total[key]=(total[key]||0)+value;
    }
    return total;
  };
})(globalThis.ArenaParty ||= {});
