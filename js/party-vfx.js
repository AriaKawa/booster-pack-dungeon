// Attack motion, projectiles and generated hit textures. The replay remains deterministic.
(function (A) {
  const signatures={
    Tank:['guard','poison','guard','burst','frost','impact','rune','summon','frost','guard'],
    Fighter:['slash','impact','poison','lightning','burst','guard','slash','frost','rune','slash'],
    Ranger:['frost','arrow','burst','rune','arrow','slash','guard','frost','frost','lightning'],
    Mage:['fire','frost','fire','lightning','poison','lightning','rune','rune','fire','lightning'],
    Support:['heal','fire','guard','rune','heal','lightning','rune','heal','summon','heal'],
  };
  const basics={Tank:'slash',Fighter:'slash',Ranger:'arrow',Mage:'fire',Support:'rune'};
  const signedEnemy={crawler:'poison',guardian:'guard',bonebow:'arrow',emberling:'fire',warden:'poison',hound:'slash',knight:'burst',queen:'fire',stag:'rune'};
  const colors={slash:'#ffdfac',arrow:'#cee3a1',fire:'#f4a269',lightning:'#e2c9ff',guard:'#9dd4ef',
    heal:'#c9ed9a',poison:'#9dd576',impact:'#ffcd86',frost:'#a9e1ed',summon:'#cf9fe8',burst:'#f59983',rune:'#c7b3ef'};
  const statusTexture={stun:'lightning',slow:'frost',weak:'poison',mark:'rune',burn:'fire',bleed:'burst',poison:'poison',haste:'lightning',fury:'fire',thorns:'guard',taunt:'rune'};
  const AREA=new Set(['blast','chain','poisonCloud','burnCloud','healTeam','shieldTeam','furyTeam','hasteTeam']);
  const CENTER=new Set(['heal','healTeam','shield','shieldTeam','guardWeak','summon','furyTeam','hasteTeam','revive']);
  const life={attack:6,skill:10,hit:13,block:7,heal:9,status:5,summon:9,death:11,phase:14,bossStrike:10};
  const limit=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
  const lerp=(a,b,f)=>a+(b-a)*f;
  const monsterDef=unit=>unit?.side==='enemy'&&(!unit.echo||unit.minion)&&(A.ENEMIES[unit.id]?.family||A.ENEMIES[unit.id]?.custom)?A.ENEMIES[unit.id]:null;
  const mode=(from)=>{
    const kind=A.enemyMotion.sequence(from,'attack')?.kind;
    if(kind==='cast') return 'arc';
    if(from?.role==='Ranger') return 'arrow';
    return ['Mage','Support'].includes(from?.role)?'arc':'melee';
  };
  // Atlas row order also matches the bow compiler. Crossbows and the Rat King's scepter have no bow draw.
  const bowRows=new Map(['reed','kite','mink','catkin','osprey','glass','winter','sundial','bonebow'].map((id,row)=>[id,row]));
  const bowRow=unit=>bowRows.get(unit?.look?.id||unit?.id);
  const actionClip=(unit,type)=>A.choreo?.clips[unit?.id]?.[type];
  const actionPhase=(age,release)=>age<0||age>=release+2.45?null:
    age>=release+1.12?3:age>=release?2:age>=release*.43?1:0;
  const launchDelay=(from,skill)=>bowRow(from)==null?0:skill?4.35:3.9;
  const reedBow=unit=>bowRow(unit)===0;
  const bowPhase=(age,release,reed)=>age<0||age>=release+1.6?null:
    age>=release?reed&&age>=release+.85?4:3:age<.75?0:age<1.85?1:2;
  function reachTime(from,skill) {
    const type=skill?'skill':'attack';
    const enemyAction=A.enemyMotion.sequence(from,type);
    if(enemyAction) return enemyAction.arrival;
    const clip=actionClip(from,type);
    if(clip) return clip.arrival;
    const draw=launchDelay(from,skill);
    if(draw) return draw+(skill?3.25:2.95);
    if(mode(from)==='melee') return skill?2.2:1.8;
    return skill?3.7:3.2;
  }
  const carriedHit=event=>event.followAttack||['strike','skill'].includes(event.kind);
  const impactDelay=(event,from)=>from&&carriedHit(event)?reachTime(from,event.kind==='skill'):0;
  const hitAge=item=>item.age-(item.impact??impactDelay(item.event,item.from));
  // A skill can be followed by a basic attack before its string has finished settling.
  // Queue the second visual windup locally and keep its hit and sound on the same clock.
  function effectsAt(frame,start,actionReady) {
    const units=new Map(frame.units.map(u=>[u.uid,u]));
    const actions=new Map();
    return frame.events.map(event=>{
      const from=units.get(event.from),to=units.get(event.to);
      const shot=event.type==='attack'||event.type==='skill', skill=event.type==='skill';
      const enemyAction=shot?A.enemyMotion.sequence(from,event.type):null;
      const clip=shot&&!enemyAction?actionClip(from,event.type):null;
      const launch=shot&&!clip&&!enemyAction&&event.facing!=null?launchDelay(from,skill):0;
      const release=enemyAction?.release||clip?.release||launch;
      const action=actions.get(event.from);
      const impactAction=event.type==='hit'&&action?.hitKind===event.kind?action:null;
      let windup=0,impact=0,delayedHit=false;
      if(shot) {
        let arrival;
        if(release) {
          windup=Math.max(0,(actionReady.get(event.from)??start)-start);
          actionReady.set(event.from,start+windup+release+(reedBow(from)?1.6:1.3));
          arrival=windup+reachTime(from,skill);
        }
        actions.set(event.from,{type:event.type,clip,enemyAction,arrival,hitKind:skill?'skill':'strike'});
      } else if(['hit','death','heal','block'].includes(event.type)) {
        const arrival=volleyImpact(event,action);
        delayedHit=arrival!=null;
        impact=arrival??impactDelay(event,from);
      }
      const hitVector=event.type==='hit'&&from&&to?[to.x-from.x,to.y-from.y]:null;
      return {event,start,impact,hitVector,windup,launch,clip,enemyAction,release,delayedHit,impactAction};
    });
  }
  const volleyImpact=(event,action)=>carriedHit(event)||
    ['heal','block'].includes(event.type)?action?.arrival:undefined;

  function hurtPose(result,unit,item,reduced,animate) {
    const moment=hitAge(item);
    const full=animate&&!reduced&&['strike','skill','boss'].includes(item.event.kind);
    const duration=full?3.5:1.45;
    if(moment<0||moment>=duration) return;
    const priority=(full?4:0)-moment;
    if(priority<=result.hurtPriority) return;
    result.hurtPriority=priority;
    const vector=item.hitVector||(item.from?[unit.cx-item.from.cx,unit.cy-item.from.cy]:[1,0]);
    const distance=Math.hypot(...vector);
    const dx=distance>.01?vector[0]/distance:1,dy=distance>.01?vector[1]/distance:0;
    result.red=(1-limit(moment/(full?1.65:duration)))*(reduced?.28:full?.38:.69);
    result.freeze=!reduced&&(full||moment<.95);
    result.cel=full?(moment<.57?0:moment<1.9?1:2):null;
    const recovery=1-moment/duration;
    const kick=full?Math.sin(Math.PI*(moment+.35)/(duration+.35))*4.9:
      reduced?0:(Math.floor(moment*4)%2?-.65:1.35)*recovery;
    const weight=unit.role==='Tank'?.83:1;
    result.hurtX=dx*kick*weight;
    result.hurtY=dy*kick*.68*weight;
    result.lean=full?dx*kick*.027:0;
  }
  // Raised creatures are not heroes; give them a plain profile from their creature type.
  const def=(from)=>from&&((from.side==='enemy'?A.ENEMIES:A.HEROES)[from.id]||
    {role:from.role,index:0,color:'#d8e0c8',rarity:0,steps:A.CREATURES?.[from.id]?.steps||[]});
  const dot=(d,color,x,y,size=1)=>{d.fillStyle=color;d.beginPath();d.arc(x,y,size*.55,0,Math.PI*2);d.fill();};
  function line(d,color,ax,ay,bx,by,thick=1) {
    d.strokeStyle=color;d.lineWidth=thick;d.lineCap='round';
    d.beginPath();d.moveTo(ax,ay);d.lineTo(bx,by);d.stroke();
  }
  function stamp(d,name,x,y,w,h,opacity=1,angle=0) {
    if(opacity<=.01)return;
    d.save();
    d.globalAlpha=limit(opacity)*.8;
    d.translate(x,y);d.rotate(angle);
    A.media.effect(d,name,-Math.round(w/2),-Math.round(h/2),Math.round(w),Math.round(h));
    d.restore();
  }
  function ring(d,x,y,rad,color,alpha,turn=0,count=24,spark=1) {
    if(alpha<=0) return;
    d.save();d.globalAlpha=limit(alpha)*.69;
    for(let i=0;i<count;i++){
      const a=turn+i/count*6.283;
      const spread=rad*(i%3===1?.94:1);
      dot(d,color,x+Math.cos(a)*spread,y+Math.sin(a)*spread*.58,spark);
    }
    d.restore();
  }
  function sparks(d,x,y,size,color,t,count,vertical=1) {
    const fade=1-limit(t);
    if(fade<=0) return;
    d.save();d.globalAlpha=fade*.56;
    for(let i=0;i<count;i++){
      const s=.48+(i%5)*.12, a=i*2.399;
      const dx=Math.cos(a)*size*t*s,dy=Math.sin(a)*size*t*s*vertical;
      dot(d,color,x+dx,y+dy-3*t,i%3===0?2:1);
      if(i%3===0) dot(d,'#fff2d7',x+dx*.92,y+dy*.9-3*t);
    }
    d.restore();
  }
  function getProfile(unit) {
    const data=def(unit);
    // Legends and raised creatures sit outside the role tables; they use a skill texture chosen per kit.
    const legend={gravesteel:'slash',dolly:'rune',ratking:'poison',necro:'summon',druid:'heal',goblinking:'impact'};
    const monster=monsterDef(unit),style=mode(unit);
    const skill=unit.side==='enemy'?(monster?.effect||signedEnemy[unit.id]):legend[unit.id]||signatures[data.role]?.[data.index]||basics[unit.role];
    return {basic:monster&&style==='arc'?skill:basics[unit.role],skill,color:data.color,rare:data.rarity||0,
      style,group:data.steps.some(([op])=>AREA.has(op)),
      self:data.steps.every(([op])=>CENTER.has(op)||['cleanse','fury','haste','taunt','thorns','healSelf'].includes(op)),
      angle:((data.index||0)%5-2)*.16,
    };
  }
  function attackEffect(profile,type,clip) {
    if(profile.style==='arc') return clip?.effect||profile.skill||profile.basic;
    return type==='skill'?profile.skill:clip?.effect||profile.basic;
  }
  const bossTexture={fire:'fire',ice:'frost',venom:'poison',arcane:'rune',crush:'impact',
    nature:'poison',spectral:'slash',charm:'rune',holy:'guard'};
  const bossPaths=new WeakMap();
  function bossPoint(x,y) {
    const tile=A.ARENA_SIZE.unit;
    return [(A.projectArenaX(x,y)+.5)*tile,(y+.5)*tile+7];
  }
  function bossPath(d,area) {
    const {kind,x,y,a,half,r,inner,lo,hi}=area;
    const polygon=(vertices)=>{
      vertices.forEach(([dx,dy],i)=>d[i?'lineTo':'moveTo'](...bossPoint(x+dx,y+dy)));
      d.closePath();
    };
    const arc=(radius,start,end,count)=>Array.from({length:count+1},(_,i)=>{
      const theta=lerp(start,end,i/count);
      return [Math.cos(theta)*radius,Math.sin(theta)*radius];
    });
    if(kind==='circle') {
      polygon(arc(r,0,Math.PI*2,32));
      if(inner) polygon(arc(inner,0,Math.PI*2,24));
    } else if(kind==='fan') {
      polygon([[0,0],...arc(r,a-half,a+half,16)]);
    } else {
      const cos=Math.cos(a),sin=Math.sin(a);
      polygon([[lo,-half],[hi,-half],[hi,half],[lo,half]]
        .map(([along,across])=>[along*cos-across*sin,along*sin+across*cos]));
    }
  }
  function bossFloor(d,fx,actors,reduced) {
    const effects=fx.filter(({event})=>event.type==='bossStrike'||event.type==='bossTell'&&actors.get(event.from)?.hp>0);
    if(!effects.length) return;
    d.save();
    const tile=A.ARENA_SIZE.unit;
    d.beginPath();d.rect(0,0,A.W*tile,A.H*tile);d.clip();
    for(const {event,age} of effects) {
      const impact=event.type==='bossStrike',color=A.bosses.colors[event.element];
      const progress=limit(age/(impact?10:event.ticks));
      if(age<0||progress===1) continue;
      for(const area of event.areas) {
        let path=bossPaths.get(area);
        if(!path) {path=new Path2D();bossPath(path,area);bossPaths.set(area,path);}
        d.fillStyle=color;
        d.globalAlpha=impact?.52*(1-progress):.13+progress*.16;
        d.fill(path,'evenodd');
        d.globalAlpha=impact?(1-progress)*.84:.7+progress*.26;
        d.lineWidth=impact?2.3:1.15;
        d.strokeStyle=color;
        d.setLineDash(impact?[]:[3.8,2.2]);
        d.lineDashOffset=reduced?0:-age*.8;
        d.stroke(path);
      }
    }
    d.restore();
  }
  function bossBurst(d,e,age,reduced) {
    if(age<0||age>=9) return;
    const effect=bossTexture[e.element],color=A.bosses.colors[e.element];
    const progress=age/9;
    for(const area of e.areas) {
      let samples;
      if(area.inner) {
        const r=(area.inner+area.r)/2;
        samples=[[r,0],[0,r],[-r,0],[0,-r]].map(([dx,dy])=>bossPoint(area.x+dx,area.y+dy));
      } else if(area.kind==='circle') samples=[bossPoint(area.x,area.y)];
      else {
        const length=area.r||Math.min(area.hi,10);
        const marks=area.lo<0&&area.hi>=20?[-.64,-.32,.32,.64]:[.25,.52,.82];
        samples=marks.map(n=>bossPoint(area.x+Math.cos(area.a)*n*length,area.y+Math.sin(area.a)*n*length));
      }
      for(const [x,y] of samples) {
        stamp(d,effect,x,y-progress*11,25+progress*18,18+progress*13,(1-progress)*.8);
        if(!reduced) sparks(d,x,y,30,color,progress,10,.65);
      }
    }
  }
  const spellLooks={
    fire:['ember','#f49c69'], frost:['ice','#aedbe0'], lightning:['lightning','#e4c8f3'],
    rune:['arcane','#d4a7eb'], heal:['mend','#b0e9ab'], guard:['ward','#a3d7d4'],
    poison:['venom','#b6d98d'], summon:['arcane','#d0a2d6'], burst:['ember','#efa787'],
  };
  function pixel(d,x,y,color,size=1) {
    d.fillStyle=color;d.fillRect(Math.round(x-size/2),Math.round(y-size/2),size,size);
  }
  function combatSprite(d,name,x,y,w,h,a=0,front=false) {
    d.save();d.translate(Math.round(x),Math.round(y));d.rotate(a);
    d.imageSmoothingEnabled=false;
    A.media.combatEffect(d,name,front?-w*.955:-w/2,-h/2,w,h);
    d.restore();
  }
  function flyingArrow(d,x,y,a,color,power,reduced) {
    d.save();d.translate(x,y);d.rotate(a);
    if(!reduced) line(d,color,-15*power,0,-7*power,0,.85);
    line(d,'#514235',-7*power,0,0,0,2.05);
    line(d,'#f6d59a',-7*power,0,-1,0,1);
    line(d,color,-7*power,0,-5*power,1,1);
    line(d,color,-7*power,0,-5*power,-1,1);
    d.fillStyle='#fff2c7';d.beginPath();d.moveTo(1,0);
    d.lineTo(-2,-1.35);d.lineTo(-2,1.35);d.fill();
    d.restore();
  }
  function flyingBolt(d,x,y,a,power,reduced) {
    if(!reduced) {
      const tx=Math.cos(a),ty=Math.sin(a);
      d.save();d.globalAlpha=.46;
      pixel(d,x-tx*12,y-ty*12,'#bd8b5f',1);
      d.restore();
    }
    combatSprite(d,'bolt',x,y,9.8*power,7.35*power,a,true);
  }
  function glints(d,x,y,color,age,reduced,count=4) {
    const fade=1-limit(age),distance=3+12*limit(age);
    d.save();d.globalAlpha=fade*.72;
    for(let i=0;i<(reduced?2:count);i++) {
      const a=i*2.399+.4;
      const radius=distance*(.68+(i%3)*.14);
      pixel(d,x+Math.cos(a)*radius,y+Math.sin(a)*radius*.62-age*2,color,i===0?2:1);
    }
    d.restore();
  }
  function spellFlight(d,look,{age,launch,reach,from,to,travel,x,y,a,reduced,self,power,group}) {
    const [sprite,color]=look;
    if(age<launch) {
      const ready=limit((age-launch+1)/1);
      if(ready>0) {
        d.save();d.globalAlpha=ready*.8;
        pixel(d,from.x,from.y,color,2);
        if(ready>.6&&!reduced) pixel(d,from.x-3,from.y+2,color);
        d.restore();
      }
      return;
    }
    const since=age-launch;
    if(self) {
      if(since<4.7) {
        if(since<1.2)combatSprite(d,sprite,from.x,from.y,10,7.5);
        glints(d,from.x,from.y,color,since/4.7,reduced,5);
      }
      return;
    }
    if(travel<1) {
      const size=(sprite==='arcane'?12:13)*Math.min(1.12,power);
      combatSprite(d,sprite,x,y,size,size*.75,a);
      if(!reduced) {
        const tx=Math.cos(a),ty=Math.sin(a);
        d.save();d.globalAlpha=.52;
        pixel(d,x-8*tx,y-8*ty,color,2);
        d.globalAlpha=.25;pixel(d,x-12*tx,y-12*ty,color);
        d.restore();
      }
      return;
    }
    const after=age-reach;
    if(after<3.8) {
      if(after<1.1)combatSprite(d,sprite,to.x,to.y,12,9,a);
      glints(d,to.x,to.y,color,after/3.8,reduced,group?6:4);
    }
  }
  function attack(d,item,age,reduced) {
    const {event:e,from,to,launch:draw,launchFrom,clip,enemyAction,release}=item;
    if(!from || !to)return;
    const p=getProfile(from),skill=e.type==='skill';
    const name=attackEffect(p,e.type,clip);
    const color=colors[name]||p.color;
    const kind=enemyAction?.kind;
    const contact=kind==='contact'||clip?.style==='contact';
    const self=kind==='guard'||skill&&p.self;
    const near=p.style==='melee',reach=reachTime(from,skill);
    const unit=A.ARENA_SIZE?.unit||26;
    const at=n=>(n+.5)*unit;
    const fixed=!self&&!near&&e.origin&&e.aim;
    let ax=fixed?at(A.projectArenaX(e.origin[0],e.origin[1])):from.cx,ay=(fixed?at(e.origin[1]):from.cy)-7;
    if(release && !self) {
      const muzzle=launchFrom||from;
      const heading=(e.facing??from.heading??0)*Math.PI/4;
      ax=launchFrom?muzzle.cx:muzzle.cx+Math.cos(heading)*10;
      ay=launchFrom?muzzle.cy:muzzle.cy-8+Math.sin(heading)*5;
    }
    const bx=self?ax:fixed&&!release?at(A.projectArenaX(e.aim[0],e.aim[1])):to.cx,by=self?ay:(fixed&&!release?at(e.aim[1]):to.cy)-7;
    const a=Math.atan2(by-ay,bx-ax)+(near?p.angle:0);
    const launch=release||.4;
    const travel=limit((age-launch)/(reach-launch));
    const lift=(t)=>p.style==='arc'?Math.sin(t*Math.PI)*(skill?8:4.5):0;
    const ix=lerp(ax,bx,travel),iy=lerp(ay,by,travel)-lift(travel);
    const power=skill?1.04+p.rare*.08:1;
    const wave=skill&&p.group;
    if(p.style==='arc') {
      const look=spellLooks[name]||spellLooks.rune;
      spellFlight(d,look,{
        age,launch,reach,from:{x:ax,y:ay},to:{x:to.cx,y:to.cy-7},
        travel,x:ix,y:iy,a,reduced,self,power,group:wave,
      });
      return;
    }
    if(!release&&age<2) {
      const glow=(1-age/2);
      const type=self?name:skill?'rune':name;
      stamp(d,type,ax,ay,(10+age*6)*power,(9+age*5)*power,(skill?.62:.34)*glow,p.angle);
      ring(d,ax,from.cy+6,6+age*5,p.color,glow*.62,p.angle,skill?13:9,1);
    }
    if(self) {
      const start=release||1;
      if(age>=start && age<start+6) {
        const progress=limit((age-start)/6),size=(23+progress*20)*power;
        stamp(d,name,ax,ay-1,size,size*.76,(1-progress)*.8,p.angle);
        ring(d,ax,from.cy,8+progress*27,p.color,(1-progress)*.7,p.angle+progress,18,1);
        if(!reduced) sparks(d,ax,ay,24,p.color,progress,8,.8);
      }
      return;
    }
    if((draw||clip?.style==='bolt'||kind==='bow'||kind==='bolt') && age>=launch && travel<1) {
      if(clip?.shortBolt||kind==='bolt') {
        // On the north view, the character masks the bolt until it clears the hidden rail.
        if(e.facing!==6||travel>.095)flyingBolt(d,ix,iy,a,power,reduced);
      } else flyingArrow(d,ix,iy,a,skill?color:'#dbc897',power,reduced);
    } else if(!draw && !contact && age>=Math.max(.55,launch) && travel<1) {
      const size=(near?23:13)*power;
      if(p.style==='arrow' || !near) {
        const previous=Math.max(0,travel-.23);
        d.save();d.globalAlpha=.57;
        line(d,p.color,lerp(ax,bx,previous),lerp(ay,by,previous)-lift(previous),ix,iy,skill?1.6:1.1);
        const core=Math.min(travel,previous+.04);
        line(d,'#fff0ce',lerp(ax,bx,core),lerp(ay,by,core)-lift(core),ix,iy);
        d.restore();
      }
      stamp(d,name,ix,iy,size*(p.style==='arrow'?1.48:1),size,.96,a);
    }
    if(contact && age>=launch && age<launch+1.4) {
      const fade=1-(age-launch)/1.4;
      if(name==='slash') stamp(d,'slash',lerp(ax,bx,.42),lerp(ay,by,.42),21,14,.65*fade,a);
      else ring(d,ax,ay+2,4+5*(1-fade),color,fade*.65,a,9,1);
    }
    const after=age-reach;
    if(after>=0 && after<5.4) {
      const decay=1-after/5.4;
      const size=(skill?28:19)*power+(wave?after*3.5:after*1.6);
      const x=fixed?to.cx:bx,y=fixed?to.cy-7:by;
      stamp(d,name,x,y,size,size,decay*(reduced?.46:.68),a+after*.08);
      if(skill) {
        stamp(d,'impact',x,y,13+after*3,12+after*3,decay*.35,-a);
        ring(d,x,to.cy,8+after*(wave?6:3.5),color,decay*.62,after*.22,16,1.1);
        if(wave) ring(d,x,to.cy,10+after*3,p.color,decay*.42,-after*.16,12,1);
      }
      if(!reduced)sparks(d,x,y,skill?size*.72:17,p.color,after/5.4,skill?9:5);
    }
  }
  function pointEffect(d,item,reduced,slot=0) {
    const {event:e,age}=item,to=item.to||item.from;
    if(!to)return;
    const x=to.cx,y=to.cy-7;
    const time=age-(item.impact||0);
    if(time<0)return;
    const element=e.kind==='relic'?{fire:'fire',frost:'frost',storm:'lightning',venom:'poison',radiant:'heal'}[e.element]:null;
    const kind={
      hit:e.blocked&&!e.n?'guard':element||({burn:'fire',poison:'poison',bleed:'burst',hazard:'fire',thorns:'guard'})[e.kind]||'impact',
      block:'guard',heal:'heal',status:statusTexture[e.status]||'rune',summon:'summon',death:'burst',phase:'rune',
    }[e.type];
    if(!kind)return;
    const decay=1-limit(time/(e.type==='phase'?12:6.8)),color=colors[kind];
    const size=(e.type==='phase'?46:e.type==='death'?29:e.type==='hit'&&e.n>=55?25:e.type==='status'?14:19)*(reduced?.82:1);
    if(decay>0 && e.type==='hit') {
      if(e.n&&element) {
        stamp(d,element,x,y,15+time*1.5,14+time,decay*.58);
        glints(d,x,y,color,time/5,reduced,4);
      } else if(e.n && ['strike','skill'].includes(e.kind)) {
        if(mode(item.from)!=='arc') glints(d,x,y,'#f5d9a3',time/3.5,reduced,e.n>=55?5:3);
      } else if(e.blocked) {
        d.save();d.globalAlpha=decay*.68;
        combatSprite(d,'ward',x,y,11+time*.6,8.5);
        d.restore();
      } else glints(d,x,y,color,time/4.4,reduced,3);
    } else if(decay>0) {
      stamp(d,kind,x,y,size+time*1.45,size+time*1.45,decay*(e.type==='status'?.35:.58),time*.10);
      if(e.type==='block'||e.type==='heal'||e.type==='phase'||e.type==='summon')
        ring(d,x,y+7,7+time*3.2,color,decay*.59,time*.19,16,1);
      if(!reduced && ['hit','death','phase','heal'].includes(e.type))
        sparks(d,x,y,e.type==='phase'?47:25,color,time/7,e.type==='phase'?15:7,1.2);
    }
    // Numbers on the same unit stack in rows instead of overlapping; past three rows they are left out.
    if((e.n||e.blocked) && slot<3) {
      const label=e.type==='hit'?(e.n?'-'+e.n+(e.critical?'!':''):'Guard'):e.type==='heal'?'+'+e.n:e.type==='block'?'+'+e.n:'';
      if(!label)return;
      const height=e.type==='hit'&&(e.n>=55||e.critical)?10:8,shift=(e.type==='block'?-9:e.type==='heal'?7:0);
      const drift=time*1.1,rose=to.barY-5-slot*10-drift;
      const tint=e.type==='hit'?(e.n?(element?color:e.critical?'#ffe48b':'#ffbc98'):'#a7def2'):kind==='heal'?'#d9f0ad':'#b4e1ef';
      d.save();d.globalAlpha=limit(1-(time-5)/5);
      d.font='bold '+height+'px monospace';d.textAlign='center';
      const half=d.measureText(label).width/2,fieldWidth=A.W*A.ARENA_SIZE.unit;
      // Near the back wall, stack to the side so the text stays inside the arena.
      const spill=limit((height+4-rose)/8);
      const outboard=(x<fieldWidth/2?1:-1)*(18+half+slot*5);
      const nx=Math.round(limit(x+lerp(shift,outboard,spill),half+2,fieldWidth-half-2));
      const ny=Math.round(Math.max(height+2,lerp(rose,to.barY+slot*10-drift,spill)));
      d.fillStyle='#19232e';d.fillText(label,nx+1,ny+1);
      d.fillStyle=tint;d.fillText(label,nx,ny);
      d.restore();
    }
  }

  A.vfx={
    active(record) {
      if(record.event.type==='bossTell') return record.age<record.event.ticks;
      const length=life[record.event.type]||0;
      return record.age<(record.release?13+(record.windup||0):Math.max(length,record.impact?record.impact+10:0));
    },
    profile:getProfile, attackEffect, impactDelay, hitAge, bowRow, bowPhase, actionClip, actionPhase, effectsAt,bossFloor,
    aimDuration:(e,from)=> {
      if(e.type==='bossTell') return e.ticks;
      if(e.type==='bossStrike') return 3;
      if(e.type!=='skill'&&e.type!=='attack') return 0;
      const enemyAction=A.enemyMotion.sequence(from,e.type);
      if(enemyAction) return enemyAction.release+2.45;
      const clip=actionClip(from,e.type);
      if(clip) return clip.release+2.5;
      const release=launchDelay(from,e.type==='skill');
      return release?release+(reedBow(from)?1.6:1.45):e.type==='skill'?3.4:2.65;
    },
    pose(unit,fx,reduced,animate=false) {
      const result={x:0,y:0,red:0,cel:null,bow:null,action:null,monster:null,freeze:false,lean:0,hurtX:0,hurtY:0,hurtPriority:-Infinity};
      let phaseColumn=null,releasing=false;
      for(const item of fx){
        const e=item.event,a=item.age-(item.windup||0);
        const acting=e.from===unit.uid && item.to && (e.type==='attack'||e.type==='skill') && a>=0;
        if(acting && item.enemyAction) {
          const phase=actionPhase(a,item.release);
          if(phase!=null) {
            result.monster=item.enemyAction.column+(reduced?2:phase);
            releasing=phase===2&&['bow','bolt','cast'].includes(item.enemyAction.kind);
          }
        }
        if(e.type==='phase' && e.from===unit.uid && item.age>=0 && item.age<6.5 && !reduced)
          phaseColumn=A.enemyMotion.clips.phase+Math.min(2,Math.floor(item.age/2.2));
        if(e.from===unit.uid&&a>=0) {
          if(e.type==='bossTell'&&a<e.ticks) phaseColumn=A.enemyMotion.clips.skill+(a<3?0:1);
          if(e.type==='bossStrike'&&a<4) phaseColumn=A.enemyMotion.clips.skill+(a<2?2:3);
        }
        if(acting && item.clip) {
          const phase=actionPhase(a,item.release);
          if(phase!=null) {
            result.action={clip:item.clip,phase};
            if(phase===2&&['bolt','arc'].includes(item.clip.style)) releasing=true;
          }
        }
        if(acting && item.to!==unit && item.launch) {
          const phase=bowPhase(a,item.launch,reedBow(unit));
          if(phase!=null) result.bow=phase;
        }
        if(acting && item.to!==unit && !item.release && a<3.4) {
          const target=item.to;
          const dx=e.aim&&e.origin?e.aim[0]-e.origin[0]:target.cx-unit.cx;
          const dy=e.aim&&e.origin?e.aim[1]-e.origin[1]:target.cy-unit.cy;
          const d=Math.max(.01,Math.hypot(dx,dy));
          const kick=reduced?0:(mode(unit)==='melee'?Math.sin(limit(a/3.4)*Math.PI)*4.1:-Math.sin(limit(a/3.4)*Math.PI)*1.2);
          result.x+=dx/d*kick;result.y+=dy/d*kick;
        }
        if(e.to===unit.uid&&e.type==='hit'&&e.n>0) hurtPose(result,unit,item,reduced,animate);
      }
      // Keep spawned projectiles attached to their release cel, and let a boss transition read through hits.
      if(phaseColumn!=null) {
        result.monster=phaseColumn;
        result.cel=null;
        result.freeze=true;
      } else if(releasing||result.bow>=3) {
        result.cel=null;
        result.freeze=false;
      }
      result.x+=result.hurtX;result.y+=result.hurtY;
      return result;
    },
    draw(d,records,reduced) {
      // Newest number on a unit sits lowest; older ones stack above it and the oldest drop out first.
      const rows=new Map(),slots=new Map();
      for(let i=records.length-1;i>=0;i--) {
        const item=records[i],e=item.event,age=item.age-(item.impact||0);
        if(!(e.n||e.blocked) || !['hit','heal','block'].includes(e.type) || age<0 || age>=10) continue;
        const slot=rows.get(e.to)||0;
        rows.set(e.to,slot+1);slots.set(records[i],slot);
      }
      for(const item of records) {
        const e=item.event,a=item.age;
        if(e.type==='bossTell') continue;
        if(e.type==='bossStrike') {bossBurst(d,e,a,reduced);continue;}
        if(e.type==='attack'||e.type==='skill') {
          const age=a-(item.windup||0);
          if(age>=0) attack(d,item,age,reduced);
          continue;
        }
        pointEffect(d,item,reduced,slots.get(item)||0);
      }
    }
  };
})(globalThis.ArenaParty);
