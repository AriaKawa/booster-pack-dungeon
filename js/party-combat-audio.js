// Match the cue to the weapon or effect shown in the replay.
(function (A) {
  const heroWeapons={
    flint:'blade',briar:'thorn',moth:'shield',rook:'heavy',tide:'heavy',granite:'stone',
    copper:'shield',cairn:'stone',salt:'shield',meridian:'heavy',
    wren:'knife',boar:'axe',yarrow:'fist',sable:'blade',fen:'axe',bell:'heavy',
    kestrel:'knife',ox:'heavy',ink:'blade',hush:'blade',gravesteel:'blade',goblinking:'heavy',
    pike:'crossbow',shell:'crossbow',ratking:'venom',
    rat:'bite',goblin:'knife',sapling:'nature',
  };
  const enemyWeapons={
    knife:'knife',hook:'axe',axe:'axe',cleaver:'axe',maul:'heavy',minotaur:'heavy',titan:'heavy',
    rapier:'blade',glaive:'spear',spear:'spear',scythe:'axe',boomerang:'throw',quills:'throw',
    bow:'bow',crossbow:'crossbow',turret:'crossbow',shield:'shield',banner:'shield',standard:'shield',
    chain:'chain',whip:'chain',saw:'saw',bell:'heavy',puppet:'fist',drum:'heavy',
    slab:'stone',clay:'stone',monolith:'stone',boulder:'ooze',button:'nature',bark:'nature',
    drop:'ooze',puddle:'ooze',hood:'ooze',cube:'ooze',frill:'ooze',maw:'ooze',drip:'ooze',
    claw:'claw',bat:'bite',rat:'bite',wolf:'bite',spider:'bite',boar:'heavy',scorpion:'claw',
    owl:'claw',bear:'claw',manticore:'claw',imp:'claw',spines:'claw',scarab:'claw',
    kobold:'knife',small:'bite',lizard:'bite',hydra:'bite',wyvern:'claw',armor:'claw',dragon:'claw',
    wrap:'fist',shelf:'nature',cordyceps:'claw',giant:'nature',
  };
  const classicWeapons={crawler:'claw',guardian:'blade',hound:'bite',knight:'axe',stag:'claw'};
  const thrown=new Set(['boomerang','quills','spines']);
  const elements={fire:'fire',frost:'ice',lightning:'lightning',poison:'venom',rune:'arcane',
    burst:'blast',impact:'stone',guard:'ward',heal:'restoration',summon:'conjure'};
  const physicalImpacts={
    blade:'cut',knife:'cut',axe:'crush',spear:'pierce',fist:'crush',heavy:'crush',stone:'grit',
    bow:'pierce',crossbow:'bolt',throw:'pierce',thorn:'pierce',claw:'rake',bite:'rake',
    chain:'rake',saw:'rake',nature:'grit',ooze:'splash',shield:'metal',
  };
  const statusSounds={burn:'fire',poison:'venom',bleed:'bleed',slow:'ice',stun:'lightning',
    mark:'arcane',weak:'affliction',haste:'haste',fury:'fury',taunt:'taunt',thorns:'thorns',stance:'metal'};
  const dealing=new Set(['hit','blast','line','chain','execute','nova','poison','poisonCloud','burn','burnCloud','bleed']);
  const healing=new Set(['heal','healTeam','healSelf','revive']);
  const defending=new Set(['shield','shieldTeam','guardWeak','stance','taunt','thorns']);
  const summoning=new Set(['summon','raise']);

  const kit=unit=>unit?.look?.enemy?A.ENEMIES[unit.look.id]:
    unit?.side==='enemy'?A.ENEMIES[unit.id]:A.HEROES[unit?.id]||A.CREATURES[unit?.id];

  function attackVoice(unit,type,clip,enemyAction) {
    if(!unit) return {release:'blade',impact:'cut'};
    const profile=A.vfx.profile(unit);
    const action=enemyAction||A.enemyMotion.sequence(unit,type);
    const heroClip=clip||(!action&&A.vfx.actionClip(unit,type));
    const def=kit(unit);
    const ops=type==='skill'?def?.steps?.map(([verb])=>verb)||[]:[];
    const has=verbs=>ops.some(verb=>verbs.has(verb));
    const effect=A.vfx.attackEffect(profile,type,heroClip);
    const element=elements[effect];
    let release;
    let impact;
    if(has(summoning)) release='conjure';
    else if(ops.length&&!has(dealing)) {
      if(effect==='guard'&&has(defending)) release='ward';
      else if(has(healing)) release='restoration';
      else if(has(defending)) release='ward';
    }
    const bow=action?.kind==='bow'||A.vfx.bowRow(unit)!=null||heroClip?.voice==='bowRelease';
    const bolt=action?.kind==='bolt'||heroClip?.shortBolt||def?.look==='crossbow'||def?.look==='turret';
    if(!release) {
      if(bolt||bow) {
        release=bolt?'crossbow':'bow';
        if(type==='skill'&&['ice','lightning','fire','venom','blast','arcane'].includes(element)) impact=element;
      } else if(thrown.has(def?.look)) {
        release='throw';
      } else if(action?.kind==='cast'||profile.style==='arc'||(!action&&heroClip?.style==='arc')) {
        release=element==='restoration'?'nature':
          ['ward','conjure'].includes(element)?'arcane':element||'arcane';
      } else {
        const weapon=enemyWeapons[def?.look]||classicWeapons[unit.look?.id||unit.id]||heroWeapons[unit.id];
        release=weapon||element||elements[def?.effect]||'blade';
        if(type==='skill'&&['ice','lightning','fire','venom','blast','arcane'].includes(element)) impact=element;
      }
    }
    return {release,impact:impact||physicalImpacts[release]||release};
  }

  function cues(item,from,to) {
    const {event:e,start,release,windup,impact,clip,enemyAction,impactAction}=item;
    const at=start+(release?windup+release:impact);
    const strong=e.critical===true;
    const cue=(name,group,rank,variant)=>({name,at,group,rank,variant});
    const texture=(family,rank=2)=>cue('combatImpact','impact',rank,{family,strong,party:to?.side==='party'});
    const detail=(family)=>cue('combatDetail','detail',0,family);
    switch(e.type) {
      case 'attack': case 'skill': {
        const {release:family}=attackVoice(from,e.type,clip,enemyAction);
        return [cue('combatRelease','release',e.type==='skill'?2:1,{family,strong:e.type==='skill'})];
      }
      case 'bossTell': return [cue('bossWindup','detail',5,e.element)];
      case 'bossSplit': return [cue('combatImpact','impact',6,{family:'splash',strong:true})];
      case 'bossStrike': {
        const family={nature:'grit',spectral:'rake',charm:'arcane',holy:'blast'}[e.element]||e.element;
        return [cue('combatImpact','impact',6,{family,strong:true,party:true})];
      }
      case 'hit': {
        const sounds=[];
        if(e.blocked) sounds.push(texture('metal',e.n?1:3));
        if(!e.n||e.kind==='boss') return sounds;
        if(e.kind==='hazard') return [texture('grit',1)];
        if(statusSounds[e.kind]) return [detail(statusSounds[e.kind])];
        const action=impactAction||{type:e.kind==='skill'?'skill':'attack'};
        sounds.push(texture(attackVoice(from,action.type,action.clip,action.enemyAction).impact,
          strong?4:to?.side==='party'?3:2));
        return sounds;
      }
      case 'block': return [texture('ward',1)];
      case 'heal': return [texture('restoration',1)];
      case 'phase': return [cue('phase','detail',4)];
      case 'death': return [cue('death','detail',2)];
      case 'summon': return [cue('summon','detail',3)];
      case 'status': return statusSounds[e.status]?[detail(statusSounds[e.status])]:[];
      default: return [];
    }
  }

  function due(queue,position,play) {
    const groups={release:new Map(),impact:new Map(),detail:new Map()};
    const pending=[];
    for(const sound of queue) {
      if(sound.at>position) {pending.push(sound);continue;}
      const group=groups[sound.group];
      const key=sound.variant?.family||sound.variant||sound.name;
      if(!group.has(key)||group.get(key).rank<sound.rank) group.set(key,sound);
    }
    const top=(group,n)=>[...groups[group].values()].sort((a,b)=>b.rank-a.rank||a.at-b.at).slice(0,n);
    const [detail]=top('detail',1);
    const selected=[...top('release',2),...top('impact',detail?.rank>=3?1:2)];
    if(detail&&selected.length<4) selected.push(detail);
    selected.sort((a,b)=>a.at-b.at).forEach(({name,variant})=>play(name,variant));
    return pending;
  }

  A.combatAudio={attackVoice,cues,due};
})(globalThis.ArenaParty);
