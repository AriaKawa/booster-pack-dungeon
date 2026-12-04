(function (A) {
  A.CAMP_BRANCHES = [
    ['Training','shield',[['drills','hardening','veterans','attunement','company']]],
    ['Recruitment','cards',[['focusTank','focusFighter'],['arcana','focusMage','focusSupport'],['wilds','focusRanger']]],
    ['Equipment','hammer',[['weapons','armor','charms']]],
  ];
  A.CAMP_NODES = {
    drills:{name:'Camp Drills',icon:'heart',cost:1,text:'+8% base HP for every hero.',stats:{hpRate:.08}},
    hardening:{name:'Hold Fast',icon:'shield',cost:1,needs:['drills'],text:'Tanks gain +12% base HP and +2 Guard.',roles:['Tank'],stats:{hpRate:.12,guard:2}},
    veterans:{name:'Weapons Practice',icon:'blade',cost:1,needs:['drills'],text:'Fighters and Rangers gain +10% base attack.',roles:['Fighter','Ranger'],stats:{powerRate:.1}},
    attunement:{name:'Attunement',icon:'spell',cost:1,needs:['drills'],text:'Mages gain +6 skill power. Supports gain +8 healing.',roleStats:{Mage:{skill:6},Support:{heal:8}}},
    company:{name:'Seasoned Company',icon:'crown',cost:2,needs:['hardening','veterans','attunement'],text:'Every hero gains +5% base attack and starts combat with +12 Shield.',stats:{powerRate:.05,opening:12}},
    arcana:{name:'Arcana Packs',icon:'spell',cost:1,pack:'arcana',text:'Unlock recruit packs with Mages and Supports.'},
    wilds:{name:'Wilds Packs',icon:'bow',cost:1,pack:'wilds',text:'Unlock recruit packs with Rangers, Supports and Fighters.'},
    focusTank:{name:'Tank Focus',icon:'shield',cost:1,focus:'Tank'},
    focusFighter:{name:'Fighter Focus',icon:'blade',cost:1,focus:'Fighter'},
    focusMage:{name:'Mage Focus',icon:'spell',cost:1,focus:'Mage',needs:['arcana']},
    focusSupport:{name:'Support Focus',icon:'lantern',cost:1,focus:'Support',needs:['arcana']},
    focusRanger:{name:'Ranger Focus',icon:'bow',cost:1,focus:'Ranger',needs:['wilds']},
    weapons:{name:'Weapon Packs',icon:'blade',cost:1,pack:'weapons',text:'Unlock equipment packs with swords, bows, staves and hammers.'},
    armor:{name:'Armor Packs',icon:'mail',cost:1,pack:'armor',text:'Unlock equipment packs with mail, plate, coats and mantles.'},
    charms:{name:'Charm Packs',icon:'ring',cost:1,pack:'charms',text:'Unlock equipment packs with rings, lanterns, idols and compasses.'},
  };
  A.CAMP_FOCUS_WEIGHT=2;
  A.campPoints=p=>Math.max(0,Math.floor(p.cleared/2)+p.wins-p.camp.reduce((total,id)=>total+A.CAMP_NODES[id].cost,0));
  A.validCamp=stored=>{
    const learned=[];
    if(Array.isArray(stored)) for(const [id,node] of Object.entries(A.CAMP_NODES)) {
      if(stored.includes(id) && (!node.needs || node.needs.every(need=>learned.includes(need)))) learned.push(id);
    }
    return learned;
  };
  A.hasCampFocus=(p,role)=>p.camp.some(id=>A.CAMP_NODES[id].focus===role);
  A.campBlock=(p,id)=>{
    const node=Object.hasOwn(A.CAMP_NODES,id)?A.CAMP_NODES[id]:null;
    if(!node) return 'invalid';
    if(p.camp.includes(id)) return 'learned';
    if(p.run) return 'expedition';
    if(node.needs?.some(need=>!p.camp.includes(need))) return 'requires';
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

  A.campBonus=(camp,hero,other={})=>{
    const stats={};
    for(const id of camp||[]) {
      const node=A.CAMP_NODES[id];
      if(node.roles && !node.roles.includes(hero.role)) continue;
      for(const [key,amount] of Object.entries(node.roleStats?.[hero.role]||node.stats||{})) {
        stats[key]=(stats[key]||0)+amount;
      }
    }
    const {hpRate=0,powerRate=0,...flat}=stats, total={...other};
    if(hpRate) flat.hp=Math.round(hero.hp*hpRate);
    if(powerRate) flat.power=Math.round(hero.power*powerRate);
    for(const [key,amount] of Object.entries(flat)) total[key]=(total[key]||0)+amount;
    return total;
  };
  A.packUnlocked=(p,id)=>id==='vanguard'||(Object.hasOwn(A.PACKS,id)&&p.camp.some(node=>A.CAMP_NODES[node].pack===id));
})(globalThis.ArenaParty);
