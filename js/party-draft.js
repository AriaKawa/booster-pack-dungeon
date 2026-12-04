(function(A) {
  A.STARTER_PACKS={
    starterGear:{id:'starterGear',name:'Starter Equipment Pack',kind:'gear',color:'#7997ca',light:'#d3dfff',caption:'Three Common items. Choose one for your starter.',art:'assets/packs/starter-gear-foil.png'},
  };
  const packPool=A.PACKS.pathfinders.pool;
  const starterOrder=[...packPool,...Object.keys(A.HEROES).filter(id=>!packPool.includes(id))];
  A.canStartWith=(p,id)=>Object.hasOwn(A.HEROES,id)&&p.heroes[id]===true;
  A.starterRoster=p=>starterOrder.filter(id=>A.canStartWith(p,id));
  A.starterPool=p=>packPool.filter(id=>!A.canStartWith(p,id));
  A.selectedStarter=p=>A.canStartWith(p,p.starterHero)?p.starterHero:A.starterRoster(p)[0];
  A.chooseStarter=(p,id)=>{
    if(p.run||!A.canStartWith(p,id)) return false;
    p.starterHero=id;
    if(p.draft?.hero&&p.draft.hero!==id) {
      Object.assign(p.draft,{hero:null,gear:null,opened:false});
      delete p.draft.heroes;
    }
    return true;
  };
  A.startEquippedStarter=p=>{
    if(!p.draft||p.draft.hero||p.run||p.reveal) return false;
    const hero=A.selectedStarter(p),loadout=A.equipped(p,hero);
    if(!loadout||!p.gear[loadout]||!A.start(p,p.draft.difficulty,p.draft.seed,{hero,item:null,loadout})) return false;
    p.draft=null;
    return true;
  };
  const commonGear=Object.values(A.GEAR).filter(item=>item.rarity===0);
  const bowRoles=['Mage','Ranger','Support'];
  A.canFitGear=(hero,item)=>!!(A.HEROES[hero]&&A.GEAR[item])&&(A.GEAR[item].icon!=='bow'||bowRoles.includes(A.HEROES[hero].role));
  const validOffers=(ids,catalog)=>Array.isArray(ids)&&ids.length===3&&new Set(ids).size===3&&ids.every(id=>catalog[id]?.rarity===0);
  A.validDraft=(p,draft)=>{
    if(!draft||!A.unlocked(p,draft.difficulty)||!Number.isInteger(draft.seed)) return null;
    // A hero already chosen in an older random draft can finish their free equipment pick.
    const legacyOffer=validOffers(draft.heroes,A.HEROES)&&draft.heroes.includes(draft.hero);
    const hero=(A.canStartWith(p,draft.hero)||legacyOffer)?draft.hero:null;
    if(hero&&(!validOffers(draft.gear,A.GEAR)||!draft.gear.every(id=>A.canFitGear(hero,id)))) return null;
    const clean={difficulty:draft.difficulty,seed:draft.seed,hero,gear:hero?[...draft.gear]:null,opened:!!hero&&draft.opened===true};
    if(hero&&legacyOffer&&!A.canStartWith(p,hero)) clean.heroes=[...draft.heroes];
    return clean;
  };
  A.beginDraft=(p,difficulty,seed=Math.floor(Math.random()*2**32))=>{
    if(p.run||p.reveal||p.draft||!A.unlocked(p,difficulty)) return false;
    p.draft={difficulty,seed,hero:null,gear:null,opened:false};
    return true;
  };
  A.openDraft=(p,pack)=>{
    if(!p.draft?.hero||p.draft.opened||A.STARTER_PACKS.starterGear.id!==pack) return false;
    p.draft.opened=true;
    return true;
  };
  A.pickDraft=(p,id)=>{
    const draft=p.draft;
    if(!draft||p.run||p.reveal) return false;
    if(!draft.hero) {
      if(!A.chooseStarter(p,id)) return false;
      const rng=A.rng(draft.seed^0x8b5c512b);
      const gear=A.SLOTS.map(slot=>{
        const choices=commonGear.filter(item=>item.slot===slot&&A.canFitGear(id,item.id));
        const spare=choices.filter(item=>!A.equipOwner(p,item.id));
        return A.select(spare.length?spare:choices,rng).id;
      });
      Object.assign(draft,{hero:id,gear,opened:false});
      return true;
    }
    if(!draft.opened||!draft.gear.includes(id)||!A.start(p,draft.difficulty,draft.seed,{hero:draft.hero,item:id})) return false;
    p.draft=null;
    return true;
  };

  A.validStarter=(p,starter)=>{
    if(!starter||(!A.canStartWith(p,starter.hero)&&A.HEROES[starter.hero]?.rarity!==0)) return null;
    const freeItem=starter.item;
    if(freeItem!==null&&(A.GEAR[freeItem]?.rarity!==0||!A.canFitGear(starter.hero,freeItem))) return null;
    const home=[...new Set(Array.isArray(starter.home)?starter.home:[])].filter(id=>p.heroes[id]).slice(0,4);
    if(home.length!==4) return null;
    const loadout=starter.loadout===starter.item||p.gear[starter.loadout]?starter.loadout:null;
    return {hero:starter.hero,item:starter.item,home,loadout:A.canFitGear(starter.hero,loadout)?loadout:null};
  };
  A.hasHero=(p,id)=>p.heroes[id]===true||!!id&&p.run?.starter?.hero===id;
  A.bench=(p)=>Object.keys(A.HEROES).filter(id=>A.hasHero(p,id)&&!p.party.includes(id));
  A.canUseGear=(p,hero,id)=>!!id&&(p.gear[id]===true||(p.run?.starter?.hero===hero&&p.run?.starter?.item===id));
  A.canAddHero=p=>!!p.run?.starter&&p.party.length<4;
})(globalThis.ArenaParty);
