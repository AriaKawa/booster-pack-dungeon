// Deterministic, fixed-time simulation for the top-down arena.
(function (A) {
  const W=17,H=11,TICK=.1,TIME_LIMIT=560;
  const motion=A.movement, locomotion=A.locomotion;
  const traits={
    stun:'Stun',slow:'Slow',weak:'Weak',mark:'Mark',burn:'Burn',bleed:'Bleed',poison:'Poison',
    haste:'Haste',fury:'Fury',thorns:'Thorns',taunt:'Taunt',
  };
  const hindrances=['stun','slow','weak','mark','burn','bleed','poison'];
  const key=(x,y)=>y*W+x;
  const dist=motion.distance;
  const int=(n)=>Math.max(1,Math.round(n));
  const paces=n=>n+' pace'+(n===1?'':'s');
  const seconds=(ticks)=>(ticks/10).toFixed(ticks%10?1:0)+'s';

  A.W=W;
  A.H=H;
  A.TICK=TICK;
  const boards=A.ARENAS.map((room,layout)=>({
    ...motion.makeBoard(W,H,room.cover,room.hazards),
    walls:new Set(room.cover.map(([x,y])=>key(x,y))),
    hazards:new Set(room.hazards.map(([x,y])=>key(x,y))),
    cover:room.cover.slice().sort((a,b)=>a[1]-b[1]),
    id:room.id,name:room.name,layout,
  }));
  A.board=i=>boards[i];
  A.tileKey=key;
  A.traits=traits;
  A.traitDetails={
    Stun:'Cannot move or act.',Slow:'Moves and attacks 30% slower.',
    Weak:'Deals 24% less damage.',Mark:'Takes 24% more damage.',
    Burn:'Loses HP once per second.',Bleed:'Loses HP once per second.',Poison:'Loses HP once per second.',
    Haste:'Moves and attacks faster.',Fury:'Extra attack damage.',
    Thorns:'Returns damage to attackers within melee range.',Taunt:'Nearby enemies prioritize this unit.',
  };
  const describe={
    hit:n=>'Deal '+n+' damage to one enemy',blast:(n,r)=>'Deal '+n+' damage within '+paces(r)+' of the target',
    line:n=>'Pierce enemies along the sightline for '+n+' damage',chain:(n,r)=>'Chain '+n+' damage through up to '+r+' enemies with diminishing power',
    execute:(n,r)=>'Deal '+n+' damage, doubled below '+r+'% HP',
    heal:n=>'Heal the most wounded ally for '+n+' HP',healSelf:n=>'Recover '+n+' HP',
    healTeam:(n,r)=>'Heal allies within '+paces(r)+' for '+n+' HP',
    shield:n=>'Gain '+n+' Shield',shieldTeam:(n,r)=>'Give allies within '+paces(r)+' '+n+' Shield',
    guardWeak:n=>'Give the most wounded ally '+n+' Shield',cleanse:(_,r)=>'Cleanse allies within '+paces(r),
    summon:n=>'Summon an echo with '+Math.round(n*A.VITALITY)+' HP',revive:n=>'Revive one fallen ally with '+n+' HP',
    dash:()=>'Dash next to the target',pull:(_,r)=>'Pull the target up to '+paces(r),push:(_,r)=>'Push the target up to '+paces(r),
    weakTarget:()=>'Seek the most wounded target',farTarget:()=>'Seek the farthest visible enemy',
    poisonCloud:(n,t)=>'Poison enemies within 2 paces of the target for '+n+' HP/s for '+seconds(t),
    burnCloud:(n,t)=>'Burn enemies within 2 paces of the target for '+n+' HP/s for '+seconds(t),
    hasteTeam:(_,t)=>'Haste all allies for '+seconds(t),furyTeam:(n,t)=>'Give all allies +'+n+' damage for '+seconds(t),
    fury:(n,t)=>'Gain +'+n+' damage for '+seconds(t),thorns:(n,t)=>'Reflect '+n+' damage within melee range for '+seconds(t),
    taunt:(_,t)=>'Taunt enemies within 5 paces for '+seconds(t),
    nova:(n,r)=>'Deal '+n+' damage to enemies within '+paces(r)+' of this hero',
    entangle:(r,t)=>'Root enemies within '+paces(r)+' of this hero for '+seconds(t),
    raise:(n,kind)=>'Raise '+n+' '+A.creatureName(kind,n),
    stance:()=>'Switch between Guard Form and Edge Form',ready:()=>'The ability is ready again',
  };
  for (const effect of ['slow','weak','mark','stun','haste','burn','bleed','poison']) {
    describe[effect]=(n,t)=>(effect==='haste'?'Gain ':'Apply ')+traits[effect]+(n?' ('+n+' HP/s)':'')+' for '+seconds(t);
  }
  A.skillText=(steps)=>steps.map(([type,n,r])=>describe[type](n,r)).join('. ')+'.';

  const sight=motion.sight;
  const inReach=(a,b,board,range=a.range)=>dist(a,b)<=range && sight(a,b,board);
  const has=(u,status,t)=>u.status[status]?.until>t;
  const bonus=(u,status,t)=>has(u,status,t)?u.status[status].n:0;
  const living=(units,side)=>units.filter(u=>u.hp>0 && (!side || u.side===side));
  const byWounds=(a,b)=>(a.hp/a.max-b.hp/b.max) || (a.hp-b.hp);

  function pawn(meta,def) {
    const gear=meta.gear||[],talents=meta.talents||[],stats=A.stats(def,gear,talents,meta.relic,meta.bonus);
    const kit=A.kit(def,talents);
    def={...def,...kit};
    const scale=meta.scale||1;
    const max=int(stats.hp*scale*(meta.healthScale||1)),castRate=A.statRate(stats.abilityRate);
    const unit={
      id:meta.id,uid:meta.uid,side:meta.side,role:def.role,def,plan:meta.plan||'hold',gear,
      x:meta.spot[0],y:meta.spot[1],max,hp:meta.hp??max,power:int(stats.power*scale)+(meta.trained||0)*A.ROOM_EFFECTS.train,
      range:stats.range,period:stats.period,move:stats.move,guard:stats.guard,heal:stats.heal,skill:stats.skill,scale,
      crit:stats.crit,critPower:stats.critPower,castRate,
      triggers:stats.triggers,status:{},shield:stats.opening+stats.triggers.filter(g=>g==='oath').length*36+(meta.ward||0),
      attackAt:0,path:null,gait:'idle',stride:0,travelHeading:null,heading:meta.side==='enemy'?4:0,
      castAt:def.steps.length&&def.charge?int(def.charge*.68/castRate):Infinity,
      resource:kit.resource&&meta.resourceCasting!==false?{...kit.resource,cost:int(kit.resource.cost/castRate),value:0,spentAt:-1}:null,
      attacks:0,phased:false,
      hooks:kit.hooks.map(hook=>({...hook,done:false})),stance:null,
      // AI memory: committed target, when to reconsider it, how long the unit has been unable to reach it.
      target:null,retarget:0,blocked:0,holdUntil:0,anchored:false,
    };
    if(meta.bossKit) Object.assign(unit,{bossKit:meta.bossKit,bossAt:32,size:meta.size});
    if(meta.minion) Object.assign(unit,{minion:true,echo:!meta.splitStage,size:meta.size});
    if(meta.splitStage) Object.assign(unit,{splitStage:meta.splitStage,splitPlan:meta.splitPlan,splitScale:meta.splitScale});
    if(kit.stances) setStance(unit,'guard');
    return unit;
  }
  // Swap stance bonuses in place; Guard Form is the starting form.
  function setStance(u,form) {
    const sign=(stats,k)=>Object.entries(stats||{}).forEach(([key,n])=>{
      if(key==='period') u.period=Math.max(5,u.period-n*k);
      else u[key]+=n*k;
    });
    if(u.stance) sign(u.def.stances[u.stance],-1);
    u.stance=form;
    sign(u.def.stances[form],1);
  }

  function lineup(run) {
    const ids=run.party.map(member=>member.id);
    const resourceCasting=run.mode!=='battle'||run.resourceCasting===true;
    const relic=A.activeRelics(run);
    return [
      ...run.party.map((member,i)=>pawn({...member,uid:'p'+i,side:'party',resourceCasting,relic,ward:run.ward,trained:run.trained,
        bonus:A.boostStats(run,member.id,A.campBonus(run.camp,A.HEROES[member.id],A.synergyStats(ids,A.HEROES[member.id].role),run.campRevision))},A.HEROES[member.id])),
      ...A.encounter(run).map(meta=>pawn(meta,A.ENEMIES[meta.id])),
    ];
  }
  function snapshot(units) {
    return units.map(u=>({
      id:u.id,uid:u.uid,x:u.x,y:u.y,hp:u.hp,max:u.max,side:u.side,role:u.role,shield:u.shield,boss:!!u.def.boss,
      echo:!!u.echo,look:u.look||null,size:u.size||null,stance:u.stance,heading:u.heading,travelHeading:u.travelHeading,gait:u.gait,stride:u.stride,status:Object.keys(u.status),castAt:u.castAt,charge:u.def.charge,
      ...(u.bossKit?{bossPhase:u.phased?2:1}:u.minion?{minion:true,...(u.splitStage?{splitStage:u.splitStage}:{})}:{}),
      ...(u.resource?{resource:{type:u.resource.type,value:u.resource.value,cost:u.resource.cost}}:{}),
    }));
  }
  A.preview=(run)=>snapshot(lineup(run));

  const front=['Tank','Fighter'];
  const melee=u=>u.range<=1.6;
  // Lower scores are better. Distance is the base; roles and tactics adjust it.
  function targetScore(u,e,candidates,board,mates) {
    const d=dist(u,e),open=d<=u.range&&sight(u,e,board),wounded=1-e.hp/e.max;
    const engaged=mates.filter(a=>a.target===e.uid).length;
    let score=d-(open?2:0);
    if(u.plan==='hunt') score+=-wounded*5+(open?.6:0);
    else if(u.plan==='break') score+=front.includes(e.role)?0:-3.6;
    else if(u.role==='Ranger') score+=-wounded*2.6;
    else if(u.role==='Mage') score+=-candidates.filter(o=>o!==e && dist(o,e)<=2).length*.65;
    else if(u.role==='Tank') {
      // Peel: tanks go for enemies that are reaching the backline.
      const back=mates.filter(a=>!front.includes(a.role)&&!a.echo);
      if(back.some(a=>dist(a,e)<=2.2)) score-=1.6;
    }
    // Ranged units focus a target their allies are already hitting; melee spreads out once a target is surrounded.
    if(!melee(u)) score-=Math.min(2,engaged)*.45;
    else {
      const crowd=mates.filter(a=>melee(a)&&a.target===e.uid&&dist(a,e)<1.4).length;
      if(crowd>=2) score+=(crowd-1)*.9;
    }
    if(e.uid===u.target && u.blocked>12) score+=4;
    return score;
  }
  function targetFor(u,foes,board,t,units=foes) {
    const taunt=foes.filter(e=>has(e,'taunt',t) && dist(e,u)<=5);
    const candidates=taunt.length?taunt:foes;
    const current=candidates.find(e=>e.uid===u.target);
    // Keep a committed target between reviews; a taunt or the target's death forces a new choice.
    if(current && t<u.retarget && u.blocked<=12) return current;
    const mates=units.filter(a=>a!==u&&a.hp>0&&a.side===u.side);
    let best=candidates[0],bestScore=Infinity,currentScore=Infinity;
    for(const candidate of candidates) {
      const score=targetScore(u,candidate,candidates,board,mates);
      if(candidate===current) currentScore=score;
      if(score<bestScore){best=candidate;bestScore=score;}
    }
    const keep=current&&currentScore-bestScore<1.2;
    const chosen=keep?current:best;
    if(chosen.uid!==u.target) u.blocked=0;
    u.target=chosen.uid;
    u.retarget=t+8;
    return chosen;
  }
  const friendly=new Set(['heal','healTeam','healSelf','shield','shieldTeam','guardWeak','cleanse','summon','raise','hasteTeam','furyTeam','haste','fury','taunt','thorns','revive']);
  function wantsSkill(u,target,allies,board) {
    const ops=u.def.steps.map(step=>step[0]);
    if(ops.some(op=>!friendly.has(op))) {
      const reach=u.range+(ops.includes('dash')?3:1);
      return inReach(u,target,board,reach);
    }
    if(ops.includes('revive') && allies.some(a=>a.hp===0)) return true;
    const hurt=allies.some(a=>a.hp>0&&a.hp/a.max<=.84);
    const heals=ops.some(op=>['heal','healSelf','healTeam','revive'].includes(op));
    return heals?hurt:dist(u,target)<=5;
  }

  // Per-hero totals for the post-battle report. Echo damage counts for the hero that summoned it.
  A.battleReporter=(record,run)=>{
    const owner=uid=>typeof uid==='string'&&uid.startsWith('p')?uid.split('s')[0]:null;
    const empty=()=>run.party.map((member,i)=>({id:member.id,uid:'p'+i,dealt:0,taken:0,support:0,kills:0,fell:false}));
    let rows=empty(),next=0;
    const row=uid=>rows.find(r=>r.uid===owner(uid));
    const count=e=>{
      if(e.type==='hit') {
        const from=row(e.from);if(from&&e.to?.[0]==='e') from.dealt+=e.n;
        const to=rows.find(r=>r.uid===e.to);if(to) to.taken+=e.n+(e.blocked||0);
      } else if((e.type==='heal'||e.type==='block') && e.from) {
        const from=row(e.from);if(from&&e.to?.[0]==='p') from.support+=e.n;
      } else if(e.type==='death') {
        const from=row(e.from);if(from&&e.to?.[0]==='e'&&!e.to.includes('s')) from.kills++;
        const to=rows.find(r=>r.uid===e.to);if(to) to.fell=true;
      }
    }
    return (upTo=record.frames.length-1)=>{
      if(upTo<next-1){rows=empty();next=0;}
      const last=Math.min(upTo,record.frames.length-1);
      for(;next<=last;next++) for(const event of record.frames[next].events) count(event);
      return rows.map(({uid,...rest})=>rest);
    };
  };
  A.battleReport=(record,run,upTo)=>A.battleReporter(record,run)(upTo);
  A.simulate=function (run) {
    const board=A.board(run.selected.layout),random=A.rng(run.selected.seed),units=lineup(run);
    const relics=A.relicEffects(run);
    const relicValue=kind=>A.relicTotal(relics,kind);
    const firstGuard=relicValue('firstGuard'),relicDrain=relicValue('drain');
    const killHeal=relicValue('killHeal'),killHaste=relicValue('killHaste'),killCharge=relicValue('killCharge');
    const lowShield=relicValue('lowShield'),lowHeal=relicValue('lowHeal');
    const eliteAttack=['elite','boss'].includes(run.selected.type)?relicValue('eliteAttack'):0;
    const revives=(relics.revive||[]).map(([share])=>share);
    const critRandom=A.rng(run.selected.seed^0x16920be3);
    const frames=[{tick:0,units:snapshot(units),events:[]}];
    let t=0,events=[],threat=null;
    const emit=(type,extra)=>events.push({type,...extra});
    const allies=(u)=>living(units,u.side);
    const foes=(u)=>living(units,u.side==='party'?'enemy':'party');
    function place(u,p,gait='idle') {
      if(!p) return;
      const distance=dist(u,p);
      if(distance<1e-6) return;
      if(gait!=='idle') {
        u.travelHeading=locomotion.heading(p.x-u.x,p.y-u.y,u.heading);
        u.heading=u.travelHeading;
      }
      u.stride+=locomotion.advance(distance,gait);
      u.gait=gait;
      u.lastStep={x:p.x-u.x,y:p.y-u.y};
      u.x=p.x;u.y=p.y;
    }
    const face=(u,target)=>{u.heading=locomotion.heading(target.x-u.x,target.y-u.y,u.heading);};
    const weakest=u=>allies(u).reduce((a,b)=>byWounds(b,a)<0?b:a);
    function aim(u,target) {
      if(u!==target) face(u,target);
      return {from:u.uid,to:target.uid,facing:u===target?null:u.heading,
        origin:[u.x,u.y],aim:[target.x,target.y]};
    }
    function skillTarget(u,target,steps) {
      switch(steps[0]?.[0]) {
        case 'weakTarget': return foes(u).filter(e=>inReach(u,e,board,u.range+3)).sort(byWounds)[0]||target;
        case 'farTarget': return foes(u).filter(e=>inReach(u,e,board,u.range+2)).sort((a,b)=>dist(u,b)-dist(u,a))[0]||target;
        default: return target;
      }
    }
    function skillFocus(u,target,steps) {
      if(steps.some(([op])=>!friendly.has(op))) return target;
      if(steps.some(([op])=>op==='heal'||op==='guardWeak')) return weakest(u);
      return u;
    }
    const blockers=u=>living(units).filter(v=>v!==u);
    function shield(u,n,source) {
      u.shield+=n;
      emit('block',{from:source?.uid,to:u.uid,n});
    }
    function heal(u,n,source) {
      if(u.hp<=0) return;
      const amount=Math.min(u.max-u.hp,n);
      if(amount>0) {
        u.hp+=amount;
        emit('heal',{from:source?.uid,to:u.uid,n:amount});
      }
    }
    function status(u,id,n,dur) {
      if(u.hp<=0) return;
      const old=u.status[id];
      u.status[id]={n:Math.max(n,old?.n||0),until:Math.max(t+dur,old?.until||0)};
      emit('status',{to:u.uid,status:id,n});
    }
    function chargeResource(u,damage,divisor) {
      if(u?.resource&&damage>0) u.resource.value=Math.min(u.resource.cost,u.resource.value+Math.ceil(damage/divisor));
    }
    function hit(a,b,raw,kind='strike',critical=false,accent=null) {
      if(b.hp<=0) return 0;
      const isDot=['poison','burn','bleed','hazard','thorns'].includes(kind);
      let n=int(raw*(has(b,'mark',t)?1.24:1)*(a && has(a,'weak',t)? .76:1));
      if(!isDot&&kind!=='relic') n=Math.max(1,n-b.guard);
      let blocked=isDot?0:Math.min(n,b.shield);
      b.shield-=blocked;
      if(firstGuard&&!isDot&&b.side==='party'&&!b.echo&&!b.relicGuard&&n>blocked) {
        blocked+=Math.min(firstGuard,n-blocked);
        b.relicGuard=true;
      }
      const loss=Math.min(b.hp,n-blocked);
      b.hp-=loss;
      if(a?.resource?.spentAt!==t) chargeResource(a,loss,4);
      chargeResource(b,loss,6);
      emit('hit',{from:a?.uid,to:b.uid,n:loss,blocked,kind,...(critical?{critical:true}:{}),...accent});
      if(!b.hp) {
        const undying=b.hooks?.find(h=>h.on==='undying'&&!h.done);
        if(undying) {
          undying.done=true;
          b.hp=Math.max(1,Math.round(b.max*undying.hp));b.status={};
          emit('heal',{from:b.uid,to:b.uid,n:b.hp});
          fire(b,undying,a&&a.hp>0?a:null);
          return loss;
        }
        if(b.side==='party'&&!b.echo&&revives.length) {
          b.hp=Math.max(1,Math.round(b.max*revives.shift()));
          b.status={};
          emit('heal',{from:b.uid,to:b.uid,n:b.hp});
          return loss;
        }
        emit('death',{from:a?.uid,to:b.uid,kind,...accent});
        if(b.bossKit?.split||b.splitPlan) splitSlime(b);
        if(a?.side==='party'&&!a.echo&&a.hp>0&&b.side==='enemy') {
          if(killHeal) heal(a,killHeal,a);
          if(killHaste) for(const hero of allies(a)) status(hero,'haste',0,killHaste);
          if(killCharge) {
            if(a.resource) chargeResource(a,killCharge,1);
            else a.castAt=Math.max(t+1,a.castAt-killCharge);
          }
        }
        if(a&&a.hp>0) a.hooks?.filter(h=>h.on==='kill').forEach(h=>fire(a,h,b));
        if(!b.echo) {
          for(const v of living(units,b.side)) v.hooks?.filter(h=>h.on==='allyDeath').forEach(h=>fire(v,h));
          for(const v of living(units).filter(v=>v.side!==b.side)) v.hooks?.filter(h=>h.on==='foeDeath').forEach(h=>fire(v,h,b));
        }
      }
      return loss;
    }
    function openingRelics() {
      for(const [side,id,n,duration] of relics.openingStatus||[]) {
        for(const unit of living(units,side)) status(unit,id,n,duration);
      }
      const healing=relicValue('openingHeal'),charge=Math.min(.8,relicValue('charge'));
      for(const hero of living(units,'party')) {
        if(healing) heal(hero,healing,hero);
        if(!charge) continue;
        if(hero.resource) hero.resource.value=Math.ceil(hero.resource.cost*charge);
        else if(Number.isFinite(hero.castAt)) hero.castAt=Math.ceil(hero.castAt*(1-charge));
      }
    }
    function ongoingRelics(u) {
      if(!u.relicThreshold&&u.hp<=u.max*.5&&(lowShield||lowHeal||relics.lowFury)) {
        u.relicThreshold=true;
        if(lowShield) shield(u,lowShield,u);
        if(lowHeal) heal(u,lowHeal,u);
        for(const [n,duration] of relics.lowFury||[]) status(u,'fury',n,duration);
      }
      for(const [n,interval] of relics.reform||[]) if(!u.shield&&t%interval===0) shield(u,n,u);
      for(const [n,element,interval] of relics.pulse||[]) {
        if(t%interval) continue;
        const target=foes(u).reduce((near,enemy)=>dist(u,enemy)<(near?dist(u,near):4.01)?enemy:near,null);
        if(target) hit(u,target,n,'relic',false,{element});
      }
    }
    // Run a passive hook's steps. Damage steps aim at the given target, or the unit's current target.
    function fire(u,hook,target) {
      if(u.hp<=0||!hook.steps?.length) return;
      const foesNow=foes(u);
      if(!foesNow.length) return;
      const aimAt=target||(foesNow.length?targetFor(u,foesNow,board,t,units):u);
      emit('passive',{from:u.uid,to:aimAt.uid,on:hook.on,name:hook.name});
      cast(u,aimAt,hook.steps);
    }
    function relocate(u,other,distance,toward,gait='idle') {
      if(u.hp<=0) return;
      place(u,motion.displace(u,other,distance,toward,board,blockers(u)),gait);
      u.path=null;
    }
    function summon(u,n) {
      if(units.some(v=>v.owner===u.uid && !v.kind && v.hp>0)) return;
      const spot=motion.spawnNear(u,board,blockers(null));
      if(!spot) return;
      const meta={id:u.id,uid:u.uid+'s'+t,side:u.side,spot:[spot.x,spot.y],plan:'hunt'};
      const proxy={...u.def,role:'Fighter',hp:n,power:Math.ceil(u.power*.52),steps:[],charge:9999,boss:null};
      const unit=pawn(meta,proxy);
      unit.owner=u.uid;unit.echo=true;unit.heading=u.heading;units.push(unit);
      emit('summon',{to:unit.uid});
    }
    function raise(u,count,kind) {
      const type=A.CREATURES[kind||u.def.raiseKind];
      if(!type) return;
      const id=kind||u.def.raiseKind;
      const cap=type.cap+(u.def.creatureCap||0);
      for(let i=0;i<count;i++) {
        if(units.filter(v=>v.owner===u.uid&&v.kind===id&&v.hp>0).length>=cap) return;
        const spot=motion.spawnNear(u,board,blockers(null));
        if(!spot) return;
        const boost=u.def.creature||{hp:0,power:0};
        const proxy={id,name:type.name[0],role:type.role,hp:Math.round((type.hp+u.skill*.5)*u.scale*(1+boost.hp/100)),
          power:Math.max(1,Math.round(u.power*type.power*(1+boost.power/100))),steps:type.steps||[],charge:type.charge||null,boss:null};
        const unit=pawn({id,uid:u.uid+'s'+t+'_'+i,side:u.side,spot:[spot.x,spot.y],plan:'hunt'},proxy);
        Object.assign(unit,{owner:u.uid,echo:true,kind:id,look:type.look,size:type.size||null,heading:u.heading});
        units.push(unit);
        emit('summon',{to:unit.uid});
      }
    }
    function cast(u,target,steps) {
      const amount=(n)=>int((n+u.skill)*u.scale);
      const around=(a,r,side)=>living(units,side).filter(v=>dist(v,a)<=r);
      for(const [op,n,r] of steps) {
        const side=target.side;
        switch(op) {
          case 'weakTarget': case 'farTarget': break;
          case 'hit': hit(u,target,amount(n),'skill'); break;
          case 'blast': around(target,r,side).forEach(e=>hit(u,e,amount(n),'skill')); break;
          case 'execute': hit(u,target,amount(n)*(target.hp/target.max<r/100?2:1),'skill'); break;
          case 'line': {
            const dx=target.x-u.x,dy=target.y-u.y,span=Math.hypot(dx,dy)||1;
            const onLine=foes(u).filter(e=>{
              const ex=e.x-u.x,ey=e.y-u.y;
              return ex*dx+ey*dy>0 && Math.abs(ex*dy-ey*dx)/span<.76 && inReach(u,e,board,u.range+3);
            });
            [...new Set([target,...onLine])].forEach(e=>hit(u,e,amount(n),'skill'));
            break;
          }
          case 'chain': {
            const queue=[target],rest=foes(u).filter(e=>e!==target);
            while(queue.length<r && rest.length) {
              rest.sort((a,b)=>dist(a,queue.at(-1))-dist(b,queue.at(-1)));
              if(dist(rest[0],queue.at(-1))>4) break;
              queue.push(rest.shift());
            }
            queue.forEach((e,i)=>hit(u,e,int(amount(n)*.77**i),'skill'));
            break;
          }
          case 'heal': heal(weakest(u),amount(n)+u.heal,u); break;
          case 'healSelf': heal(u,amount(n)+u.heal,u); break;
          case 'healTeam': around(u,r,u.side).forEach(a=>heal(a,amount(n)+u.heal,u)); break;
          case 'shield': shield(u,amount(n),u); break;
          case 'shieldTeam': around(u,r,u.side).forEach(a=>shield(a,amount(n),u)); break;
          case 'guardWeak': shield(weakest(u),amount(n),u); break;
          case 'cleanse': around(u,r,u.side).forEach(a=>hindrances.forEach(x=>delete a.status[x])); break;
          case 'revive': {
            const dead=units.find(a=>!a.echo && a.side===u.side && !a.hp);
            if(!dead) break;
            const pick=motion.spawnNear(u,board,blockers(dead),dead);
            if(!pick) break;
            place(dead,pick);dead.hp=Math.min(dead.max,amount(n));dead.status={};dead.shield=0;dead.path=null;
            emit('heal',{from:u.uid,to:dead.uid,n:dead.hp});
            break;
          }
          case 'dash': if(sight(u,target,board)) relocate(u,target,4,true,'dash'); break;
          case 'pull': relocate(target,u,r,true); break;
          case 'push': relocate(target,u,r,false); break;
          case 'summon': summon(u,amount(n)); break;
          case 'raise': raise(u,n,r); break;
          case 'nova': around(u,r,u.side==='party'?'enemy':'party').forEach(e=>hit(u,e,amount(n),'skill')); break;
          case 'entangle': around(u,n,u.side==='party'?'enemy':'party').forEach(e=>status(e,'stun',0,r)); break;
          case 'ready':
            if(u.resource) u.resource.value=u.resource.cost;
            else u.castAt=Math.min(u.castAt,t+1);
            break;
          case 'stance':
            setStance(u,u.stance==='guard'?'edge':'guard');
            emit('status',{to:u.uid,status:'stance',n:0});
            cast(u,target,u.def.stanceSteps[u.stance]||[]);
            break;
          case 'poisonCloud': case 'burnCloud':
            around(target,2,side).forEach(e=>status(e,op==='poisonCloud'?'poison':'burn',int(n*u.scale),r)); break;
          case 'hasteTeam': case 'furyTeam':
            allies(u).forEach(a=>status(a,op==='hasteTeam'?'haste':'fury',n,r)); break;
          case 'fury': case 'haste': case 'taunt': case 'thorns': status(u,op,n,r); break;
          default: status(target,op,n,r);
        }
      }
    }
    function basic(u,target) {
      u.attacks++;
      emit('attack',{...aim(u,target),kind:A.ROLES[u.role].mark});
      const critical=u.crit>0&&critRandom()<u.crit/100;
      const party=u.side==='party'&&!u.echo;
      const extra=party?(relics.attack||[]).reduce((n,[power,every])=>
        n+((every?u.attacks%every===0:u.attacks===1)?power:0),eliteAttack):0;
      const damage=hit(u,target,int((u.power+bonus(u,'fury',t))*(.94+.12*random())*(critical?u.critPower/100:1))+extra,'strike',critical);
      if(party) for(const [n,element,every] of relics.element||[]) {
        if(u.attacks%every||target.hp<=0) continue;
        hit(u,target,n,'relic',false,{element,followAttack:true});
        if(element==='frost') status(target,'slow',0,20);
        else if(element==='storm') status(target,'stun',0,4);
        else if(element==='venom') status(target,'poison',3,30);
      }
      const trigger=(g)=>u.triggers.filter(x=>x===g).length;
      if(u.attacks%3===0) {
        if(trigger('burn')) status(target,'burn',3*trigger('burn'),24);
        if(trigger('venom')) status(target,'poison',4*trigger('venom'),29);
        if(trigger('frost')) status(target,'slow',0,23);
        if(trigger('echo')) hit(u,target,12*trigger('echo'),'skill');
      }
      if(trigger('leech') && damage) heal(u,int(damage*.2*trigger('leech')),u);
      if(party&&relicDrain&&damage) heal(u,int(damage*relicDrain),u);
      for(const hook of u.hooks) if(hook.on==='attack' && u.attacks%hook.n===0 && target.hp>0) fire(u,hook,target);
      const thorn=bonus(target,'thorns',t)+4*target.triggers.filter(x=>x==='thorn').length+
        (target.side==='party'&&!target.echo?relicValue('reflect'):0);
      if(thorn && dist(u,target)<=1) hit(target,u,thorn,'thorns');
    }
    function keepDistance(u,target,targets,speed) {
      if(front.includes(u.role)) return;
      if(u.plan==='hold') {
        const threat=targets.reduce((best,e)=>dist(u,e)<dist(u,best)?e:best);
        const spacing=Math.max(1.8,Math.min(2.35,u.range*.47));
        if(dist(u,threat)<spacing) {
          const back=motion.retreat(u,threat,target,speed*.83,board,blockers(u),u.lastStep);
          if(back) {place(u,back,'walk');u.holdUntil=t+5;}
        }
      }
      face(u,target);
    }
    function minions(u) {
      let count=units.filter(v=>v.minion&&v.hp>0).length;
      for(const id of u.bossKit.adds||[]) {
        if(count>=2) break;
        const spot=motion.spawnNear(u,board,blockers(null));
        if(!spot) break;
        const def=A.ENEMIES[id];
        const pawnMeta={id,uid:'minion-'+t+'-'+count,side:'enemy',scale:u.scale*.51,
          spot:[spot.x,spot.y],size:31,minion:true};
        const add=pawn(pawnMeta,def);
        add.attackAt=t+8;add.castAt+=t;
        units.push(add);
        emit('summon',{from:u.uid,to:add.uid,label:def.name});
        count++;
      }
    }
    function splitSpot(u) {
      const occupied=blockers(null);
      for(let radius=.85;radius<=Math.max(W,H);radius+=.65) {
        for(let i=0;i<16;i++) {
          const angle=(i*5%16)*Math.PI/8;
          const spot={x:u.x+Math.cos(angle)*radius,y:u.y+Math.sin(angle)*radius};
          if(motion.spotFree(spot,board,occupied)) return spot;
        }
      }
      // The grid has ample room, but keep a split alive even if a future arena is densely packed.
      return {x:u.x,y:u.y};
    }
    function splitSlime(u) {
      const plan=u.splitPlan||u.bossKit.split;
      const index=u.splitStage||0,stage=plan[index];
      if(!stage) return;
      const scale=u.splitScale||u.scale;
      emit('bossSplit',{from:u.uid,to:u.uid,stage:index+1,name:stage.name});
      for(let i=0;i<2;i++) {
        const spot=splitSpot(u);
        const child=pawn({id:stage.id,uid:u.uid+'-'+i,side:'enemy',spot:[spot.x,spot.y],size:stage.size,
          scale:scale*stage.scale,minion:true,splitStage:index+1,splitPlan:plan,splitScale:scale},A.ENEMIES[stage.id]);
        child.attackAt=t+5;
        units.push(child);
        emit('summon',{from:u.uid,to:child.uid,label:stage.name});
      }
    }
    function bossAct(u,target,targets) {
      if(threat?.host===u) {
        if(t>=threat.end) {
          const {move,data}=threat;
          threat=null;
          emit('bossStrike',data);
          const power=int(move.damage*u.scale*(u.phased?1.3:1.22));
          let damage=0;
          for(const foe of targets) {
            if(!data.areas.some(area=>A.bosses.depth(area,foe)>=0)) continue;
            damage+=hit(u,foe,power,'boss');
            if(move.status) status(foe,...move.status);
            if(move.push) relocate(foe,u,move.push,false);
          }
          if(move.leech&&damage) heal(u,int(damage*move.leech),u);
          if(move.rally) {
            for(const ally of allies(u).filter(v=>v.minion)) {
              shield(ally,int(move.rally[0]*u.scale),u);
              status(ally,'fury',move.rally[1],29);
            }
          }
          if(move.dash) relocate(u,{x:data.aim[0],y:data.aim[1]},move.dash,true,'run');
          u.bossAt=t+(u.phased?26:39);
        }
        return true;
      }
      if(!u.phased&&u.hp<=u.max*.5) {
        u.phased=true;
        u.bossAt=t+16;
        emit('phase',{from:u.uid,name:u.def.name,title:u.bossKit.phase});
        minions(u);
        return true;
      }
      if(t<u.bossAt) return false;
      const move=u.bossKit.moves[u.phased?1:0];
      const marked=move.target==='far'?targets.reduce((a,b)=>dist(u,a)>dist(u,b)?a:b):target;
      const ticks=u.phased?14:17;
      const data={...aim(u,marked),name:move.name,element:move.element,ticks,
        areas:A.bosses.areas(move,u,marked,targets)};
      emit('bossTell',data);
      threat={host:u,end:t+ticks,data,move};
      return true;
    }
    function dodge(u,speed) {
      if(!threat?.host.hp||u.side!=='party'||t>=threat.end||threat.end-t>5) return false;
      const clearance=point=>-Math.max(...threat.data.areas.map(area=>A.bosses.depth(area,point)));
      if(clearance(u)>.25) return false;
      // Frontliners with protection can keep swinging instead of scattering.
      if(front.includes(u.role)&&u.shield>=threat.move.damage*threat.host.scale*.55) return false;
      const bodies=blockers(u),step=Math.min(.4,speed*1.1);
      let best=null,score=clearance(u)+.01;
      for(let k=0;k<8;k++) {
        const angle=k*Math.PI/4,dx=Math.cos(angle),dy=Math.sin(angle);
        const spot={x:u.x+dx*step,y:u.y+dy*step};
        if(!motion.clear(u,spot,board,bodies)) continue;
        const next=clearance(spot);
        if(next>score) {best=spot;score=next;}
      }
      if(!best) return false;
      place(u,best,'run');
      u.path=null;u.holdUntil=t+3;
      return true;
    }
    function act(u) {
      for(const id of Object.keys(u.status)) if(!has(u,id,t)) delete u.status[id];
      if(t%10===0) {
        for(const id of ['burn','poison','bleed']) if(has(u,id,t)) hit(null,u,bonus(u,id,t),id);
        if(t>=490) hit(null,u,Math.ceil(u.max*.12),'hazard');
      }
      if(t%7===0 && board.hazards.has(key(Math.round(u.x),Math.round(u.y)))) hit(null,u,6,'hazard');
      if(t%50===0 && u.triggers.includes('renew')) heal(u,14*u.triggers.filter(g=>g==='renew').length,u);
      if(!u.hp) return;
      if(u.side==='party'&&!u.echo) ongoingRelics(u);
      for(const hook of u.hooks) {
        if(hook.done) continue;
        if(hook.on==='start') {hook.done=true;fire(u,hook);}
        else if(hook.on==='low' && u.hp<=u.max*hook.at) {hook.done=true;fire(u,hook);}
      }
      if(!u.hp || (has(u,'stun',t)&&threat?.host!==u)) return;
      for(const hook of u.hooks) if(hook.on==='every' && t%hook.every===0) fire(u,hook);
      if(!u.hp) return;
      const targets=foes(u);
      if(!targets.length) return;
      const target=targetFor(u,targets,board,t,units);
      const interval=has(u,'slow',t)?1.3:has(u,'haste',t)?.72:1;
      const speed=1/(u.move*interval);
      if(u.bossKit&&bossAct(u,target,targets)) return;
      if(dodge(u,speed)) return;
      const canHit=inReach(u,target,board);
      if(u.def.boss && !u.bossKit && !u.phased && u.hp<=u.max*.5) {
        u.phased=true;
        face(u,target);
        emit('phase',{from:u.uid,name:u.def.name});
        cast(u,target,u.def.boss);
        return;
      }
      const ready=u.resource?u.resource.value>=u.resource.cost:t>=u.castAt;
      if(ready && !u.bossKit && u.def.steps.length && wantsSkill(u,target,units.filter(a=>a.side===u.side),board)) {
        if(u.resource) {
          u.resource.value=0;
          u.resource.spentAt=t;
        } else u.castAt=t+int(u.def.charge*interval/u.castRate);
        u.attackAt=Math.max(t+3,u.attackAt);
        const chosen=skillTarget(u,target,u.def.steps);
        if(inReach(u,chosen,board)) keepDistance(u,chosen,targets,speed);
        emit('skill',{...aim(u,skillFocus(u,chosen,u.def.steps)),name:u.def.skill});
        cast(u,chosen,u.def.steps);
        if(u.def.twice && u.hp>0) {
          const again=chosen.hp>0||chosen.side===u.side?chosen:foes(u)[0];
          if(again) cast(u,again,u.def.steps);
        }
        for(const hook of u.hooks) if(hook.on==='cast') fire(u,hook,chosen.hp>0?chosen:null);
        return;
      }
      if(canHit) {
        u.path=null;u.blocked=0;
        keepDistance(u,target,targets,speed);
        if(t>=u.attackAt) {
          u.attackAt=t+int(u.period*interval);
          basic(u,target);
        }
        return;
      }
      // Just stepped back from a threat: hold position briefly instead of walking straight back in.
      if(t<u.holdUntil) {face(u,target);return;}
      if(u.role==='Support' && !u.echo && guard(u,target,targets,speed)) return;
      const step=motion.approach(u,target,speed,board,blockers(u));
      u.blocked=step?0:u.blocked+1;
      place(u,step,locomotion.gait(speed));
    }
    // Supports stay with the party: behind the allies, away from the enemy, and only walk out when needed.
    function guard(u,target,targets,speed) {
      const mates=allies(u).filter(a=>a!==u&&!a.echo);
      if(!mates.length) return false;
      const centre=(list)=>({x:list.reduce((s,a)=>s+a.x,0)/list.length,y:list.reduce((s,a)=>s+a.y,0)/list.length});
      const ours=centre(mates),theirs=centre(targets);
      const span=Math.hypot(ours.x-theirs.x,ours.y-theirs.y)||1;
      const spot={x:ours.x+(ours.x-theirs.x)/span*1.3,y:ours.y+(ours.y-theirs.y)/span*1.3,uid:'anchor-'+u.uid,hp:1};
      // A target within a short walk of the guard spot is fair game; anything farther waits for the party.
      const reach=dist(target,spot);
      if(reach<=u.range+(u.engaged?2.2:1.2)) {u.engaged=true;u.anchored=false;return false;}
      u.engaged=false;
      const far=dist(u,spot);
      if(u.anchored ? far<1.6 : far<.9) {u.anchored=true;face(u,targets.reduce((a,e)=>dist(u,e)<dist(u,a)?e:a));return true;}
      u.anchored=false;
      const walker=Object.assign(Object.create(u),{range:.7});
      const step=motion.approach(walker,spot,speed,board,blockers(u));
      if(!step) return false;
      place(u,step,locomotion.gait(speed));
      return true;
    }
    for(t=1;t<=TIME_LIMIT;t++) {
      events=[];
      if(t===1) openingRelics();
      for(const unit of units) {unit.gait='idle';unit.travelHeading=null;}
      const alive=living(units);
      // Alternate action order to avoid a permanent side advantage on tied ticks.
      for(const unit of t%2?alive:alive.reverse()) if(unit.hp>0) act(unit);
      if(!living(units,'enemy').some(u=>!u.echo)) {
        for(const minion of living(units,'enemy').filter(u=>u.minion)) {
          minion.hp=0;
          emit('death',{to:minion.uid,kind:'bossMinion'});
        }
      }
      frames.push({tick:t,units:snapshot(units),events});
      if(!living(units,'party').some(u=>!u.echo) || !living(units,'enemy').some(u=>!u.echo)) break;
    }
    const won=living(units,'party').some(u=>!u.echo) && !living(units,'enemy').some(u=>!u.echo);
    return {frames,won,hp:Object.fromEntries(units.filter(u=>u.side==='party'&&!u.echo).map(u=>[u.id,u.hp])),
      elapsed:(frames.length-1)*TICK,timeout:t>TIME_LIMIT};
  };
})(globalThis.ArenaParty ||= {});
