// Deterministic, fixed-step tile simulation for the top-down arena.
(function (A) {
  const W=17,H=11,TICK=.1,TIME_LIMIT=560;
  const stepOptions=[[1,0],[-1,0],[0,1],[0,-1]];
  const traits={
    stun:'Stun',slow:'Slow',weak:'Weak',mark:'Mark',burn:'Burn',bleed:'Bleed',poison:'Poison',
    haste:'Haste',fury:'Fury',thorns:'Thorns',taunt:'Taunt',
  };
  const hindrances=['stun','slow','weak','mark','burn','bleed','poison'];
  const layouts=[
    [[7,3],[8,3],[9,3],[7,7],[8,7],[9,7]],
    [[6,4],[7,4],[9,6],[10,6],[8,2],[8,8]],
    [[7,2],[8,2],[6,5],[10,5],[8,8],[9,8]],
    [[8,3],[8,4],[8,6],[8,7],[6,2],[10,8]],
    [[6,3],[6,7],[8,5],[10,3],[10,7]],
    [[5,4],[5,5],[7,7],[9,3],[11,5],[11,6]],
  ];
  const hazards=[[[8,5]],[[7,6],[9,4]],[[8,5]],[[7,5],[9,5]],[[7,4],[9,6]],[[8,5],[8,6]]];
  const key=(x,y)=>y*W+x;
  const inside=(x,y)=>x>0 && x<W-1 && y>0 && y<H-1;
  const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
  const int=(n)=>Math.max(1,Math.round(n));
  const seconds=(ticks)=>(ticks/10).toFixed(ticks%10?1:0)+'s';

  A.W=W;
  A.H=H;
  A.TICK=TICK;
  A.board=(i)=>({
    walls:new Set(layouts[i].map(([x,y])=>key(x,y))),
    hazards:new Set(hazards[i].map(([x,y])=>key(x,y))),
    layout:i,
  });
  A.tileKey=key;
  A.traits=traits;
  A.traitDetails={
    Stun:'Cannot move or act.',Slow:'Moves and attacks 30% slower.',
    Weak:'Deals 24% less damage.',Mark:'Takes 24% more damage.',
    Burn:'Loses HP once per second.',Bleed:'Loses HP once per second.',Poison:'Loses HP once per second.',
    Haste:'Moves and attacks faster.',Fury:'Extra attack damage.',
    Thorns:'Returns damage to attackers in adjacent tiles.',Taunt:'Nearby enemies prioritize this unit.',
  };
  const describe={
    hit:n=>'Deal '+n+' damage to one enemy',blast:(n,r)=>'Deal '+n+' damage within '+r+' tile'+(r===1?'':'s')+' of the target',
    line:n=>'Pierce enemies along the sightline for '+n+' damage',chain:(n,r)=>'Chain '+n+' damage through up to '+r+' enemies with diminishing power',
    execute:(n,r)=>'Deal '+n+' damage, doubled below '+r+'% HP',
    heal:n=>'Heal the most wounded ally for '+n+' HP',healSelf:n=>'Recover '+n+' HP',
    healTeam:(n,r)=>'Heal allies within '+r+' tiles for '+n+' HP',
    shield:n=>'Gain '+n+' Shield',shieldTeam:(n,r)=>'Give allies within '+r+' tiles '+n+' Shield',
    guardWeak:n=>'Give the most wounded ally '+n+' Shield',cleanse:(_,r)=>'Cleanse allies within '+r+' tile'+(r===1?'':'s'),
    summon:n=>'Summon an echo with '+n+' HP',revive:n=>'Revive one fallen ally with '+n+' HP',
    dash:()=>'Dash next to the target',pull:(_,r)=>'Pull the target up to '+r+' tiles',push:(_,r)=>'Push the target up to '+r+' tiles',
    weakTarget:()=>'Seek the most wounded target',farTarget:()=>'Seek the farthest visible enemy',
    poisonCloud:(n,t)=>'Poison enemies within 2 tiles of the target for '+n+' HP/s for '+seconds(t),
    burnCloud:(n,t)=>'Burn enemies within 2 tiles of the target for '+n+' HP/s for '+seconds(t),
    hasteTeam:(_,t)=>'Haste all allies for '+seconds(t),furyTeam:(n,t)=>'Give all allies +'+n+' damage for '+seconds(t),
    fury:(n,t)=>'Gain +'+n+' damage for '+seconds(t),thorns:(n,t)=>'Reflect '+n+' adjacent damage for '+seconds(t),
    taunt:(_,t)=>'Taunt enemies within 5 tiles for '+seconds(t),
  };
  for (const effect of ['slow','weak','mark','stun','haste','burn','bleed','poison']) {
    describe[effect]=(n,t)=>(effect==='haste'?'Gain ':'Apply ')+traits[effect]+(n?' ('+n+' HP/s)':'')+' for '+seconds(t);
  }
  A.skillText=(steps)=>steps.map(([type,n,r])=>describe[type](n,r)).join('. ')+'.';

  function sight(a,b,board) {
    let x=a.x,y=a.y;
    const dx=Math.abs(b.x-x),dy=-Math.abs(b.y-y),sx=x<b.x?1:-1,sy=y<b.y?1:-1;
    let err=dx+dy;
    while(x!==b.x || y!==b.y) {
      const e2=2*err;
      if(e2>=dy){err+=dy;x+=sx;}
      if(e2<=dx){err+=dx;y+=sy;}
      if(board.walls.has(key(x,y))) return false;
    }
    return true;
  }
  const inReach=(a,b,board,range=a.range)=>dist(a,b)<=range && sight(a,b,board);
  const has=(u,status,t)=>u.status[status]?.until>t;
  const bonus=(u,status,t)=>has(u,status,t)?u.status[status].n:0;
  const living=(units,side)=>units.filter(u=>u.hp>0 && (!side || u.side===side));
  const byWounds=(a,b)=>(a.hp/a.max-b.hp/b.max) || (a.hp-b.hp);
  const tileFree=(x,y,board,used)=>inside(x,y) && !board.walls.has(key(x,y)) && !used.has(key(x,y));

  function pawn(meta,def) {
    const gear=meta.gear||[],stats=A.stats(def,gear);
    const scale=meta.scale||1;
    const max=int(stats.hp*scale);
    return {
      id:meta.id,uid:meta.uid,side:meta.side,role:def.role,def,plan:meta.plan||'hold',gear,
      x:meta.spot[0],y:meta.spot[1],max,hp:meta.hp??max,power:int(stats.power*scale)+(meta.trained||0)*5,
      range:stats.range,period:stats.period,move:stats.move,guard:stats.guard,heal:stats.heal,skill:stats.skill,scale,
      triggers:stats.triggers,status:{},shield:stats.triggers.filter(g=>g==='oath').length*36+(meta.ward||0),
      attackAt:0,moveAt:0,castAt:Math.round(def.charge*.68),attacks:0,phased:false,
    };
  }

  function lineup(run) {
    return [
      ...run.party.map((member,i)=>pawn({...member,uid:'p'+i,side:'party',ward:run.ward,trained:run.trained},A.HEROES[member.id])),
      ...A.encounter(run).map(meta=>pawn(meta,A.ENEMIES[meta.id])),
    ];
  }
  function snapshot(units) {
    return units.map(u=>({
      id:u.id,uid:u.uid,x:u.x,y:u.y,hp:u.hp,max:u.max,side:u.side,role:u.role,shield:u.shield,boss:!!u.def.boss,
      echo:!!u.echo,status:Object.keys(u.status),castAt:u.castAt,charge:u.def.charge,
    }));
  }
  A.preview=(run)=>snapshot(lineup(run));

  // Find the first step toward an unoccupied tile in attack range. When all
  // firing positions are occupied, take a shorter approach and try again.
  function pathStep(unit,target,board,used) {
    const here=key(unit.x,unit.y), seen=new Set([here]), queue=[{x:unit.x,y:unit.y,first:null}];
    let best=null,bestDist=dist(unit,target);
    for(let i=0;i<queue.length;i++) {
      const tile=queue[i];
      if(tile.first) {
        if(inReach(tile,target,board,unit.range)) return tile.first;
        const d=dist(tile,target);
        if(d<bestDist){bestDist=d;best=tile.first;}
      }
      const moves=stepOptions.map(([dx,dy])=>({x:tile.x+dx,y:tile.y+dy}));
      moves.sort((a,b)=>Number(board.hazards.has(key(a.x,a.y)))-Number(board.hazards.has(key(b.x,b.y))));
      for(const pos of moves) {
        const value=key(pos.x,pos.y);
        if(seen.has(value) || !tileFree(pos.x,pos.y,board,used)) continue;
        seen.add(value);
        queue.push({...pos,first:tile.first||pos});
      }
    }
    return best;
  }

  const front=['Tank','Fighter'];
  function targetFor(u,foes,board,t) {
    const taunt=foes.filter(e=>has(e,'taunt',t) && dist(e,u)<=5);
    const candidates=taunt.length?taunt:foes;
    const score=(e)=>{
      const d=dist(u,e),open=inReach(u,e,board),wounded=1-e.hp/e.max;
      if(u.plan==='hunt') return d-wounded*5-(open?1.4:0);
      if(u.plan==='break') return d-(front.includes(e.role)?0:3.6)-(open?1.4:0);
      if(u.role==='Ranger') return d-wounded*2.6-(open?2:0);
      if(u.role==='Mage') return d-candidates.filter(o=>o!==e && dist(o,e)<=2).length*.65-(open?2:0);
      return d-(open?2:0);
    };
    return candidates.reduce((best,e)=>score(e)<score(best)?e:best);
  }
  const friendly=new Set(['heal','healTeam','healSelf','shield','shieldTeam','guardWeak','cleanse','summon','hasteTeam','furyTeam','haste','fury','taunt','thorns','revive']);
  function wantsSkill(u,target,allies,board) {
    const ops=u.def.steps.map(step=>step[0]);
    if(ops.some(op=>!friendly.has(op))) {
      const reach=u.range+(ops.includes('dash')?3:1);
      return inReach(u,target,board,reach);
    }
    if(ops.includes('revive') && allies.some(a=>a.hp===0)) return true;
    const hurt=allies.filter(a=>a.hp>0).some(a=>a.hp/a.max<=.84);
    const heals=ops.some(op=>['heal','healSelf','healTeam','revive'].includes(op));
    return heals?hurt:dist(u,target)<=5;
  }

  A.simulate=function (run) {
    const board=A.board(run.selected.layout), random=A.rng(run.selected.seed), units=lineup(run);
    const frames=[{units:snapshot(units),events:[]}];
    let t=0,events=[];
    const emit=(type,extra)=>events.push({type,...extra});
    const allies=(u)=>living(units,u.side);
    const foes=(u)=>living(units,u.side==='party'?'enemy':'party');
    const place=(u,x,y)=>{u.x=x;u.y=y;};
    const occupied=(u)=>new Set(living(units).filter(v=>v!==u).map(v=>key(v.x,v.y)));
    function shield(u,n) {
      u.shield+=n;
      emit('block',{to:u.uid,n});
    }
    function heal(u,n) {
      if(u.hp<=0) return;
      const amount=Math.min(u.max-u.hp,n);
      if(amount>0) {
        u.hp+=amount;
        emit('heal',{to:u.uid,n:amount});
      }
    }
    function status(u,id,n,dur) {
      if(u.hp<=0) return;
      const old=u.status[id];
      u.status[id]={n:Math.max(n,old?.n||0),until:Math.max(t+dur,old?.until||0)};
      emit('status',{to:u.uid,status:id,n});
    }
    function hit(a,b,raw,kind='strike') {
      if(b.hp<=0) return 0;
      const isDot=['poison','burn','bleed','hazard','thorns'].includes(kind);
      let n=int(raw*(has(b,'mark',t)?1.24:1)*(a && has(a,'weak',t)? .76:1));
      if(!isDot) n=Math.max(1,n-b.guard);
      const blocked=isDot?0:Math.min(n,b.shield);
      b.shield-=blocked;
      const loss=Math.min(b.hp,n-blocked);
      b.hp-=loss;
      emit('hit',{from:a?.uid,to:b.uid,n:loss,blocked,kind});
      if(!b.hp) emit('death',{from:a?.uid,to:b.uid,kind});
      return loss;
    }
    const adj=(u,side)=>living(units,side).filter(v=>dist(u,v)<=2);
    function relocate(u,other,n,toward) {
      const used=occupied(u);
      for(let i=0;i<n;i++) {
        const next=stepOptions.map(([x,y])=>({x:u.x+x,y:u.y+y})).filter(pos=>tileFree(pos.x,pos.y,board,used) && (toward?dist(pos,other)<dist(u,other):dist(pos,other)>dist(u,other)));
        if(!next.length) break;
        place(u,next[0].x,next[0].y);
      }
    }
    function summon(u,n) {
      if(units.some(v=>v.owner===u.uid && v.hp>0)) return;
      const used=occupied(null);
      const spot=stepOptions.map(([dx,dy])=>[u.x+dx,u.y+dy]).find(([x,y])=>tileFree(x,y,board,used));
      if(!spot) return;
      const meta={id:u.id,uid:u.uid+'s'+t,side:u.side,spot,plan:'hunt'};
      const proxy={...u.def,role:'Fighter',hp:n,power:Math.ceil(u.power*.52),steps:[],charge:9999,boss:null};
      const unit=pawn(meta,proxy);
      unit.owner=u.uid;unit.echo=true;units.push(unit);
      emit('summon',{to:unit.uid});
    }
    function cast(u,initial,steps) {
      let target=initial;
      const amount=(n)=>int((n+u.skill)*u.scale);
      const weakest=()=>allies(u).reduce((a,b)=>byWounds(b,a)<0?b:a);
      const around=(a,r,side)=>living(units,side).filter(v=>dist(v,a)<=r);
      for(const [op,n,r] of steps) {
        const side=target.side;
        switch(op) {
          case 'weakTarget': {
            target=foes(u).filter(e=>inReach(u,e,board,u.range+3)).sort(byWounds)[0]||target;
            break;
          }
          case 'farTarget': {
            target=foes(u).filter(e=>inReach(u,e,board,u.range+2)).sort((a,b)=>dist(u,b)-dist(u,a))[0]||target;
            break;
          }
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
          case 'heal': heal(weakest(),amount(n)+u.heal); break;
          case 'healSelf': heal(u,amount(n)+u.heal); break;
          case 'healTeam': around(u,r,u.side).forEach(a=>heal(a,amount(n)+u.heal)); break;
          case 'shield': shield(u,amount(n)); break;
          case 'shieldTeam': around(u,r,u.side).forEach(a=>shield(a,amount(n))); break;
          case 'guardWeak': shield(weakest(),amount(n)); break;
          case 'cleanse': around(u,r,u.side).forEach(a=>hindrances.forEach(x=>delete a.status[x])); break;
          case 'revive': {
            const dead=units.find(a=>!a.echo && a.side===u.side && !a.hp);
            if(!dead) break;
            const taken=occupied(dead);
            const pick=[[u.x,u.y],...stepOptions.map(([x,y])=>[u.x+x,u.y+y]),[dead.x,dead.y]]
              .find(([x,y])=>tileFree(x,y,board,taken));
            if(!pick) break;
            place(dead,...pick);dead.hp=Math.min(dead.max,amount(n));dead.status={};dead.shield=0;
            emit('heal',{to:dead.uid,n:dead.hp});
            break;
          }
          case 'dash': if(sight(u,target,board)) relocate(u,target,4,true); break;
          case 'pull': relocate(target,u,r,true); break;
          case 'push': relocate(target,u,r,false); break;
          case 'summon': summon(u,amount(n)); break;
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
      emit('attack',{from:u.uid,to:target.uid,kind:A.ROLES[u.role].mark});
      const damage=hit(u,target,int((u.power+bonus(u,'fury',t))*(.94+.12*random())),'strike');
      const trigger=(g)=>u.triggers.filter(x=>x===g).length;
      if(u.attacks%3===0) {
        if(trigger('burn')) status(target,'burn',3*trigger('burn'),24);
        if(trigger('venom')) status(target,'poison',4*trigger('venom'),29);
        if(trigger('frost')) status(target,'slow',0,23);
        if(trigger('echo')) hit(u,target,12*trigger('echo'),'skill');
      }
      if(trigger('leech') && damage) heal(u,int(damage*.2*trigger('leech')));
      const thorn=bonus(target,'thorns',t)+4*target.triggers.filter(x=>x==='thorn').length;
      if(thorn && dist(u,target)<=1) hit(target,u,thorn,'thorns');
    }
    function act(u) {
      for(const id of Object.keys(u.status)) if(!has(u,id,t)) delete u.status[id];
      if(t%10===0) {
        for(const id of ['burn','poison','bleed']) if(has(u,id,t)) hit(null,u,bonus(u,id,t),id);
        if(t>=490) hit(null,u,Math.ceil(u.max*.12),'hazard');
      }
      if(t%7===0 && board.hazards.has(key(u.x,u.y))) hit(null,u,6,'hazard');
      if(t%50===0 && u.triggers.includes('renew')) heal(u,14*u.triggers.filter(g=>g==='renew').length);
      if(!u.hp || has(u,'stun',t)) return;
      const targets=foes(u);
      if(!targets.length) return;
      const target=targetFor(u,targets,board,t);
      const interval=has(u,'slow',t)?1.3:has(u,'haste',t)?.72:1;
      if(u.def.boss && !u.phased && u.hp<=u.max*.5) {
        u.phased=true;
        emit('phase',{from:u.uid,name:u.def.name});
        cast(u,target,u.def.boss);
        return;
      }
      if(t>=u.castAt && u.def.steps.length && wantsSkill(u,target,units.filter(a=>a.side===u.side),board)) {
        u.castAt=t+int(u.def.charge*interval);
        u.attackAt=Math.max(t+3,u.attackAt);
        emit('skill',{from:u.uid,to:target.uid,name:u.def.skill});
        cast(u,target,u.def.steps);
        return;
      }
      const canHit=inReach(u,target,board);
      if(canHit && t>=u.attackAt) {
        u.attackAt=t+int(u.period*interval);
        basic(u,target);
        return;
      }
      if(t<u.moveAt) return;
      const used=occupied(u);
      if(canHit) {
        if(!front.includes(u.role) && u.plan==='hold' && adj(u,target.side).length) {
          const step=stepOptions.map(([dx,dy])=>({x:u.x+dx,y:u.y+dy}))
            .find(pos=>tileFree(pos.x,pos.y,board,used) && !board.hazards.has(key(pos.x,pos.y)) &&
              dist(pos,target)>dist(u,target) && inReach(pos,target,board,u.range));
          if(step){place(u,step.x,step.y);u.moveAt=t+int(u.move*interval);}
        }
        return;
      }
      const step=pathStep(u,target,board,used);
      if(step) place(u,step.x,step.y);
      u.moveAt=t+int(u.move*interval);
    }
    for(t=1;t<=TIME_LIMIT;t++) {
      events=[];
      const alive=living(units);
      // Alternate action order to avoid a permanent side advantage on tied ticks.
      for(const unit of t%2?alive:alive.reverse()) if(unit.hp>0) act(unit);
      frames.push({units:snapshot(units),events});
      if(!living(units,'party').some(u=>!u.echo) || !living(units,'enemy').some(u=>!u.echo)) break;
    }
    const won=living(units,'party').some(u=>!u.echo) && !living(units,'enemy').some(u=>!u.echo);
    return {frames,won,hp:Object.fromEntries(units.filter(u=>u.side==='party'&&!u.echo).map(u=>[u.id,u.hp])),
      elapsed:(frames.length-1)*TICK,timeout:t>TIME_LIMIT};
  };
})(globalThis.ArenaParty ||= {});
