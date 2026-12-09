(function (A) {
  A.CAMP_TRACKS = [
    {name:'Expedition',hue:'expedition',nodes:['wilds','focusRanger','provisioner']},
    {name:'Battle',hue:'battle',nodes:['drills','focusFighter','veterans','company']},
    {name:'Skill',hue:'skill',nodes:['arcana','focusMage','attunement','focusSupport']},
    {name:'Survival',hue:'survival',nodes:['hardening','focusTank','fieldMedicine']},
    {name:'Equipment',hue:'weapon',nodes:['weapons','armor','charms']},
  ];
  A.CAMP_NODES = {
    wilds:{name:'Wilds Packs',icon:'bow',cost:1,pack:'wilds',text:'Unlock recruit packs with Rangers, Supports and Fighters.'},
    focusRanger:{name:'Ranger Focus',icon:'bow',cost:1,focus:'Ranger'},
    provisioner:{name:'Trade Routes',icon:'gold',cost:1,text:'Every pack costs 10 less gold.'},
    drills:{name:'Combat Drills',icon:'skirmish',cost:1,text:'Every hero gains +2 attack.',stats:{power:2}},
    focusFighter:{name:'Fighter Focus',icon:'blade',cost:1,focus:'Fighter'},
    veterans:{name:'Weapons Practice',icon:'hammer',cost:1,text:'Fighters gain +4 attack. Rangers gain +0.65 attack range.',roleStats:{Fighter:{power:4},Ranger:{range:.65}}},
    company:{name:'Battle Formation',icon:'crown',cost:2,text:'Every hero gains +3 skill power and starts each fight with +18 Shield.',stats:{skill:3,opening:18}},
    arcana:{name:'Arcana Packs',icon:'spell',cost:1,pack:'arcana',text:'Unlock recruit packs with Mages and Supports.'},
    focusMage:{name:'Mage Focus',icon:'spell',cost:1,focus:'Mage'},
    attunement:{name:'Spellcraft',icon:'shard',cost:1,text:'Mages gain +8 skill power. Supports gain +10 healing.',roleStats:{Mage:{skill:8},Support:{heal:10}}},
    focusSupport:{name:'Support Focus',icon:'lantern',cost:1,focus:'Support'},
    hardening:{name:'Hardy Company',icon:'barrier',cost:1,text:'Every hero gains +10% base HP. Tanks also gain +2 Guard.',stats:{hpRate:.1},roleStats:{Tank:{guard:2}}},
    focusTank:{name:'Tank Focus',icon:'shield',cost:1,focus:'Tank'},
    fieldMedicine:{name:'Field Medicine',icon:'tonic',cost:2,text:'Winning a fight restores up to 26% max HP per hero.'},
    weapons:{name:'Weapon Packs',icon:'blade',cost:1,pack:'weapons',text:'Unlock equipment packs with swords, bows, staves and hammers.'},
    armor:{name:'Armor Packs',icon:'mail',cost:1,pack:'armor',text:'Unlock equipment packs with mail, plate, coats and mantles.'},
    charms:{name:'Charm Packs',icon:'ring',cost:1,pack:'charms',text:'Unlock equipment packs with rings, lanterns, idols and compasses.'},
  };
  // Replaying a fight already underway uses the stats that were in effect when its expedition began.
  const originalTraining={
    drills:{stats:{hpRate:.08}},
    hardening:{roleStats:{Tank:{hpRate:.12,guard:2}}},
    veterans:{roleStats:{Fighter:{powerRate:.1},Ranger:{powerRate:.1}}},
    attunement:{roleStats:{Mage:{skill:6},Support:{heal:8}}},
    company:{stats:{powerRate:.05,opening:12}},
  };
  const preceding=Object.fromEntries(A.CAMP_TRACKS.flatMap(({nodes})=>nodes.map((id,index)=>[id,nodes.slice(0,index)])));
  A.CAMP_REVISION=2;
  A.CAMP_FOCUS_WEIGHT=2;
  A.campPoints=p=>Math.max(0,Math.floor(p.cleared/2)+p.wins-p.camp.reduce((total,id)=>total+A.CAMP_NODES[id].cost,0));
  // Keep learned nodes from the previous tree even if their new track has an earlier purchase available.
  A.validCamp=stored=>Array.isArray(stored)?[...new Set(stored.filter(id=>Object.hasOwn(A.CAMP_NODES,id)))]:[];
  A.hasCampFocus=(p,role)=>p.camp.some(id=>A.CAMP_NODES[id].focus===role);
  A.campRequirement=(p,id)=>preceding[id].find(need=>!p.camp.includes(need));
  A.campBlock=(p,id)=>{
    const node=Object.hasOwn(A.CAMP_NODES,id)?A.CAMP_NODES[id]:null;
    if(!node) return 'invalid';
    if(p.camp.includes(id)) return 'learned';
    if(p.run) return 'expedition';
    if(A.campRequirement(p,id)) return 'requires';
    return A.campPoints(p)<node.cost?'points':null;
  };
  A.learnCamp=(p,id)=>{
    if(A.campBlock(p,id)) return false;
    p.camp.push(id);
    const {focus}=A.CAMP_NODES[id];
    if(focus) p.campFocus=focus;
    return true;
  };
  A.setCampFocus=(p,role)=>{
    if(p.run || (role!==null&&!A.hasCampFocus(p,role))) return false;
    p.campFocus=role;
    return true;
  };
  A.campBonus=(camp,hero,other={},revision=A.CAMP_REVISION)=>{
    const stats={},tree=revision===1?originalTraining:A.CAMP_NODES;
    for(const id of camp||[]) {
      const node=tree[id];
      const bonus={...node?.stats,...node?.roleStats?.[hero.role]};
      for(const [key,amount] of Object.entries(bonus)) stats[key]=(stats[key]||0)+amount;
    }
    const {hpRate=0,powerRate=0,...flat}=stats,total={...other};
    if(hpRate) flat.hp=Math.round(hero.hp*hpRate);
    if(powerRate) flat.power=Math.round(hero.power*powerRate);
    for(const [key,amount] of Object.entries(flat)) total[key]=(total[key]||0)+amount;
    return total;
  };
  A.packUnlocked=(p,id)=>{
    if(!Object.hasOwn(A.PACKS,id)) return false;
    const theme=A.PACKS[id].theme||id;
    return theme==='vanguard'||theme==='pathfinders'||p.camp.some(node=>A.CAMP_NODES[node].pack===theme);
  };
  A.unlockedPackThemes=p=>Object.values(A.PACKS).filter(pack=>!pack.starter&&!pack.tier&&A.packUnlocked(p,pack.id));
  A.packPrice=(p,id)=>A.PACKS[id].price-(p.camp.includes('provisioner')?10:0);
})(globalThis.ArenaParty);
