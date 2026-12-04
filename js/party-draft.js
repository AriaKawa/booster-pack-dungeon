(function(A) {
  A.STARTER_PACKS={
    starter:{id:'starter',name:'Starter Pack',kind:'hero',color:'#72aa89',light:'#d3ebba',caption:'Three Common heroes. Choose one to start the expedition.',art:'assets/packs/starter-foil.png'},
    starterGear:{id:'starterGear',name:'Starter Equipment Pack',kind:'gear',color:'#7997ca',light:'#d3dfff',caption:'Three Common items. Choose one for your starter.',art:'assets/packs/starter-gear-foil.png'},
  };
  const commonHeroes=Object.values(A.HEROES).filter(hero=>hero.rarity===0);
  const commonGear=Object.values(A.GEAR).filter(item=>item.rarity===0);
  const bowRoles=['Mage','Ranger','Support'];
  A.canFitGear=(hero,item)=>!!(A.HEROES[hero]&&A.GEAR[item])&&(A.GEAR[item].icon!=='bow'||bowRoles.includes(A.HEROES[hero].role));
  const validOffers=(ids,catalog)=>Array.isArray(ids)&&ids.length===3&&new Set(ids).size===3&&ids.every(id=>catalog[id]?.rarity===0);
  A.validDraft=(p,draft)=>{
    if(!draft||!A.unlocked(p,draft.difficulty)||!Number.isInteger(draft.seed)||!validOffers(draft.heroes,A.HEROES)) return null;
    const hero=draft.heroes.includes(draft.hero)?draft.hero:null;
    if(hero&&(!validOffers(draft.gear,A.GEAR)||!draft.gear.every(id=>A.canFitGear(hero,id)))) return null;
    return {difficulty:draft.difficulty,seed:draft.seed,heroes:[...draft.heroes],hero,
      gear:hero?[...draft.gear]:null,opened:draft.opened===true};
  };
  A.beginDraft=(p,difficulty,seed=Math.floor(Math.random()*2**32))=>{
    if(p.run||p.reveal||p.draft||!A.unlocked(p,difficulty)) return false;
    const rng=A.rng(seed^0xc5da04f7);
    const roles=A.shuffle(Object.keys(A.ROLES),rng).slice(0,3);
    const heroes=roles.map(role=>A.select(commonHeroes.filter(hero=>hero.role===role),rng).id);
    p.draft={difficulty,seed,heroes,hero:null,gear:null,opened:false};
    return true;
  };
  A.draftPack=p=>A.STARTER_PACKS[p.draft?.hero?'starterGear':'starter'];
  A.openDraft=(p,pack)=>{
    if(!p.draft||p.draft.opened||A.draftPack(p).id!==pack) return false;
    p.draft.opened=true;
    return true;
  };
  A.pickDraft=(p,id)=>{
    const draft=p.draft;
    if(!draft?.opened||p.run) return false;
    if(!draft.hero) {
      if(!draft.heroes.includes(id)) return false;
      const rng=A.rng(draft.seed^0x8b5c512b);
      const gear=A.SLOTS.map(slot=>{
        const choices=commonGear.filter(item=>item.slot===slot&&A.canFitGear(id,item.id));
        const spare=choices.filter(item=>!A.equipOwner(p,item.id));
        return A.select(spare.length?spare:choices,rng).id;
      });
      Object.assign(draft,{hero:id,gear,opened:false});
      return true;
    }
    if(!draft.gear.includes(id)||!A.start(p,draft.difficulty,draft.seed,{hero:draft.hero,item:id})) return false;
    p.draft=null;
    return true;
  };

  A.validStarter=(p,starter)=>{
    if(!starter||A.HEROES[starter.hero]?.rarity!==0||A.GEAR[starter.item]?.rarity!==0||!A.canFitGear(starter.hero,starter.item)) return null;
    const home=[...new Set(Array.isArray(starter.home)?starter.home:[])].filter(id=>p.heroes[id]).slice(0,4);
    if(home.length!==4) return null;
    const loadout=starter.loadout===starter.item||p.gear[starter.loadout]?starter.loadout:null;
    return {hero:starter.hero,item:starter.item,home,loadout:A.canFitGear(starter.hero,loadout)?loadout:null};
  };
  A.hasHero=(p,id)=>p.heroes[id]===true||!!id&&p.run?.starter?.hero===id;
  A.bench=(p)=>Object.keys(A.HEROES).filter(id=>A.hasHero(p,id)&&!p.party.includes(id));
  A.canUseGear=(p,hero,id)=>p.gear[id]===true||(p.run?.starter?.hero===hero&&p.run?.starter?.item===id);
  A.canAddHero=p=>!!p.run?.starter&&p.party.length<4;
})(globalThis.ArenaParty);
