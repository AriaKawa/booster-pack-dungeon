(function(A) {
  const packPool=A.PACKS.pathfinders.pool;
  const starterOrder=[...packPool,...Object.keys(A.HEROES).filter(id=>!packPool.includes(id))];
  A.STARTER_PACKS={
    starterRecruit:{id:'starterRecruit',name:'Starter Pack',kind:'hero',color:'#72aa89',light:'#d3ebba',
      caption:'Choose one of three Common heroes to join this expedition.',art:A.PACKS.pathfinders.art},
    starterGear:{id:'starterGear',name:'Starter Equipment Pack',kind:'gear',color:'#7997ca',light:'#d3dfff',
      caption:'Three Common items. Choose one for your starter.',art:'assets/packs/starter-gear-foil.png'},
  };
  A.canStartWith=(p,id)=>Object.hasOwn(A.HEROES,id)&&p.heroes[id]===true;
  A.starterRoster=p=>starterOrder.filter(id=>A.canStartWith(p,id));
  A.starterPool=p=>packPool.filter(id=>!A.canStartWith(p,id));
  A.selectedStarter=p=>A.canStartWith(p,p.starterHero)?p.starterHero:A.starterRoster(p)[0];
  A.chooseStarter=(p,id,{nextRun=false}={})=>{
    if((p.run&&!nextRun)||!A.canStartWith(p,id)) return false;
    p.starterHero=id;
    if(p.draft?.hero&&p.draft.hero!==id) {
      Object.assign(p.draft,{hero:null,gear:null,opened:false});
      for(const key of ['heroes','recruitOffers','recruit']) delete p.draft[key];
    }
    return true;
  };
  const commonGear=Object.values(A.GEAR).filter(item=>item.rarity===0);
  const bowRoles=['Mage','Ranger','Support'];
  A.canFitGear=(hero,item)=>!!(A.HEROES[hero]&&A.GEAR[item])&&(A.GEAR[item].icon!=='bow'||bowRoles.includes(A.HEROES[hero].role));
  const validOffers=(ids,catalog)=>Array.isArray(ids)&&ids.length===3&&new Set(ids).size===3&&ids.every(id=>catalog[id]?.rarity===0);
  A.validDraft=(p,draft)=>{
    if(!draft||!A.unlocked(p,draft.difficulty)||!Number.isInteger(draft.seed)) return null;
    // Previously opened gear packs can still finish their original draft.
    const legacyOffer=validOffers(draft.heroes,A.HEROES)&&draft.heroes.includes(draft.hero);
    const hero=(A.canStartWith(p,draft.hero)||legacyOffer)?draft.hero:null;
    if(hero&&(!validOffers(draft.gear,A.GEAR)||!draft.gear.every(id=>A.canFitGear(hero,id)))) return null;
    const clean={difficulty:draft.difficulty,seed:draft.seed,hero,gear:hero?[...draft.gear]:null,opened:!!hero&&draft.opened===true};
    if(hero&&legacyOffer&&!A.canStartWith(p,hero)) clean.heroes=[...draft.heroes];
    if(hero&&draft.recruitOffers!=null) {
      if(!validOffers(draft.recruitOffers,A.HEROES)||draft.recruitOffers.includes(hero)) return null;
      if(draft.recruit!=null&&!draft.recruitOffers.includes(draft.recruit)) return null;
      clean.recruitOffers=[...draft.recruitOffers];
      clean.recruit=draft.recruit??null;
    }
    return clean;
  };
  A.beginDraft=(p,difficulty,seed=Math.floor(Math.random()*2**32))=>{
    if(p.run||p.reveal||p.draft||!A.unlocked(p,difficulty)) return false;
    p.draft={difficulty,seed,hero:null,gear:null,opened:false};
    return true;
  };
  A.draftPack=draft=>!draft?.hero?null:
    A.STARTER_PACKS[draft.recruitOffers&&!draft.recruit?'starterRecruit':'starterGear'];
  A.openDraft=(p,pack)=>{
    if(p.run||p.reveal||p.draft?.opened||!pack||A.draftPack(p.draft)?.id!==pack) return false;
    p.draft.opened=true;
    return true;
  };
  function finishDraft(p,recruit,item,loadout=item) {
    const {difficulty,seed,hero}=p.draft;
    if(!A.start(p,difficulty,seed,{hero,recruit,item,loadout})) return false;
    p.draft=null;
    return true;
  }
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
      const recruitOffers=A.shuffle(packPool.filter(hero=>hero!==id),A.rng(draft.seed^0x35c7df4b)).slice(0,3);
      Object.assign(draft,{hero:id,gear,recruitOffers,recruit:null,opened:false});
      return true;
    }
    if(!draft.opened) return false;
    if(A.draftPack(draft).kind==='hero') {
      if(!draft.recruitOffers.includes(id)) return false;
      const loadout=A.equipped(p,draft.hero);
      if(loadout&&p.gear[loadout]) return finishDraft(p,id,null,loadout);
      Object.assign(draft,{recruit:id,opened:false});
      return true;
    }
    return draft.gear.includes(id)&&finishDraft(p,draft.recruit,id);
  };

  A.validStarter=(p,starter)=>{
    if(!starter||(!A.canStartWith(p,starter.hero)&&A.HEROES[starter.hero]?.rarity!==0)) return null;
    const {hero,recruit,item}=starter;
    if(recruit!=null&&(recruit===hero||A.HEROES[recruit]?.rarity!==0)) return null;
    if(item!==null&&(A.GEAR[item]?.rarity!==0||!A.canFitGear(hero,item))) return null;
    const home=[...new Set(Array.isArray(starter.home)?starter.home:[])].filter(id=>p.heroes[id]).slice(0,4);
    if(home.length!==4) return null;
    const loadout=(starter.loadout===item||p.gear[starter.loadout])&&A.canFitGear(hero,starter.loadout)?starter.loadout:null;
    const recruitGear=p.gear[starter.recruitGear]&&starter.recruitGear!==loadout&&A.canFitGear(recruit,starter.recruitGear)?starter.recruitGear:null;
    return {hero,item,home,loadout,...(recruit?{recruit,recruitGear}:{})};
  };
  A.isRunStarter=(starter,id)=>!!id&&(starter?.hero===id||starter?.recruit===id);
  A.hasHero=(p,id)=>p.heroes[id]===true||A.isRunStarter(p.run?.starter,id);
  A.bench=(p)=>Object.keys(A.HEROES).filter(id=>A.hasHero(p,id)&&!p.party.includes(id));
  A.canUseGear=(p,hero,id)=>!!id&&(p.gear[id]===true||(p.run?.starter?.hero===hero&&p.run?.starter?.item===id));
  A.canAddHero=p=>!!p.run?.starter&&p.party.length<4;
})(globalThis.ArenaParty);
