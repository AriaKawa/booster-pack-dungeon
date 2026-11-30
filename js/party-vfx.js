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
  const life={attack:6,skill:10,hit:13,block:7,heal:9,status:5,summon:9,death:11,phase:14};
  const limit=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
  const lerp=(a,b,f)=>a+(b-a)*f;
  const mode=(from)=>from?.role==='Ranger'?'arrow':from?.role==='Mage'||from?.role==='Support'?'arc':'melee';
  function reachTime(from,skill) {
    if(mode(from)==='melee') return skill?2.2:1.8;
    return skill?3.7:3.2;
  }
  const impactDelay=(event,from)=>from&&['strike','skill'].includes(event.kind)?reachTime(from,event.kind==='skill'):0;
  const def=(from)=>from&&(from.side==='enemy'?A.ENEMIES:A.HEROES)[from.id];
  const dot=(d,color,x,y,size=1)=>{d.fillStyle=color;d.fillRect(Math.round(x),Math.round(y),size,size);};
  function line(d,color,ax,ay,bx,by,thick=1) {
    const steps=Math.ceil(Math.max(Math.abs(bx-ax),Math.abs(by-ay)));
    for(let i=0;i<=steps;i++) dot(d,color,lerp(ax,bx,i/(steps||1)),lerp(ay,by,i/(steps||1)),thick);
  }
  function stamp(d,name,x,y,w,h,opacity=1,angle=0) {
    if(opacity<=.01)return;
    d.save();
    d.globalAlpha=limit(opacity);
    d.translate(Math.round(x),Math.round(y));d.rotate(angle);
    A.media.effect(d,name,-Math.round(w/2),-Math.round(h/2),Math.round(w),Math.round(h));
    d.restore();
  }
  function ring(d,x,y,rad,color,alpha,turn=0,count=24,spark=1) {
    if(alpha<=0) return;
    d.save();d.globalAlpha=limit(alpha);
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
    d.save();d.globalAlpha=fade*.85;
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
    const skill=unit.side==='enemy'?signedEnemy[unit.id]:signatures[data.role][data.index];
    return {basic:basics[unit.role],skill,color:data.color,rare:data.rarity||0,
      style:mode(unit),group:data.steps.some(([op])=>AREA.has(op)),
      self:data.steps.every(([op])=>CENTER.has(op)||['cleanse','fury','haste','taunt','thorns','healSelf'].includes(op)),
      angle:((data.index||0)%5-2)*.16,
    };
  }
  function attack(d,e,age,from,to,reduced) {
    if(!from || !to)return;
    const p=getProfile(from),skill=e.type==='skill',name=skill?p.skill:p.basic;
    const color=colors[name]||p.color;
    const self=skill&&p.self;
    const near=p.style==='melee',reach=reachTime(from,skill);
    const ax=from.cx,ay=from.cy-7,bx=self?ax:to.cx,by=self?ay:to.cy-7;
    const a=Math.atan2(by-ay,bx-ax)+p.angle;
    const travel=limit((age-.4)/(reach-.4));
    const lift=(t)=>p.style==='arc'?Math.sin(t*Math.PI)*(skill?13:8):0;
    const ix=lerp(ax,bx,travel),iy=lerp(ay,by,travel)-lift(travel);
    const power=skill?1.24+p.rare*.11:1;
    const wave=skill&&p.group;
    if(age<2) {
      const glow=(1-age/2);
      const type=self?name:skill?'rune':name;
      stamp(d,type,ax,ay,(12+age*9)*power,(10+age*6)*power,(skill?.85:.5)*glow,p.angle);
      ring(d,ax,from.cy+6,7+age*7,p.color,glow*.8,p.angle,skill?18:12,1);
    }
    if(self) {
      if(age>=1 && age<7) {
        const progress=limit((age-1)/6),size=(28+progress*25)*power;
        stamp(d,name,ax,ay-1,size,size*.76,(1-progress)*.8,p.angle);
        ring(d,ax,from.cy,10+progress*37,p.color,(1-progress)*.92,p.angle+progress,24,2);
        if(!reduced) sparks(d,ax,ay,31,p.color,progress,13,.8);
      }
      return;
    }
    if(age>=.55 && travel<1) {
      const size=(near?29:16)*power;
      if(p.style==='arrow' || !near) {
        const previous=Math.max(0,travel-.23);
        d.save();d.globalAlpha=.68;
        line(d,p.color,lerp(ax,bx,previous),lerp(ay,by,previous)-lift(previous),ix,iy,skill?3:2);
        const core=Math.min(travel,previous+.04);
        line(d,'#fff0ce',lerp(ax,bx,core),lerp(ay,by,core)-lift(core),ix,iy);
        d.restore();
      }
      stamp(d,name,ix,iy,size*(p.style==='arrow'?1.48:1),size,.96,a);
    }
    const after=age-reach;
    if(after>=0 && after<5.4) {
      const decay=1-after/5.4;
      const size=(skill?38:27)*power+(wave?after*6:after*2);
      stamp(d,name,bx,by,size,size,decay*(reduced?.63:.95),a+after*.11);
      if(skill) {
        stamp(d,'impact',bx,by,17+after*5,16+after*4,decay*.52,-a);
        ring(d,bx,to.cy,10+after*(wave?9:5),color,decay*.78,after*.26,24,2);
        if(wave) ring(d,bx,to.cy,14+after*4,p.color,decay*.62,-after*.16,18,1);
      }
      if(!reduced)sparks(d,bx,by,skill?size*.83:23,p.color,after/5.4,skill?14:8);
    }
  }
  function pointEffect(d,e,age,from,to,reduced) {
    if(!to)return;
    const x=to.cx,y=to.cy-7;
    const time=age-(['hit','death'].includes(e.type)?impactDelay(e,from):0);
    if(time<0)return;
    const kind={
      hit:e.blocked&&!e.n?'guard':['poison','burn','bleed','hazard','thorns'].includes(e.kind)?({burn:'fire',poison:'poison',bleed:'burst',hazard:'fire',thorns:'guard'})[e.kind]:'impact',
      block:'guard',heal:'heal',status:statusTexture[e.status]||'rune',summon:'summon',death:'burst',phase:'rune',
    }[e.type];
    if(!kind)return;
    const decay=1-limit(time/(e.type==='phase'?12:6.8)),color=colors[kind];
    const size=(e.type==='phase'?59:e.type==='death'?39:e.type==='hit'&&e.n>=55?34:e.type==='status'?18:25)*(reduced?.82:1);
    if(decay>0) {
      stamp(d,kind,x,y,size+time*2.1,size+time*2.1,decay*(e.type==='status'?.61:.95),time*.14);
      if(e.type==='block'||e.type==='heal'||e.type==='phase'||e.type==='summon')
        ring(d,x,y+7,9+time*4.5,color,decay*.8,time*.23,24,2);
      if(!reduced && ['hit','death','phase','heal'].includes(e.type))
        sparks(d,x,y,e.type==='phase'?63:35,color,time/7,e.type==='phase'?23:10,1.2);
    }
    if(e.n||e.blocked) {
      const label=e.type==='hit'?(e.n?'-'+e.n:'Guard'):e.type==='heal'?'+'+e.n:e.type==='block'?'+'+e.n:'';
      if(!label)return;
      const ch=e.type==='hit'&&e.n>=55?10:8,shift=e.type==='block'?-10:e.type==='heal'?7:0;
      const tint=e.type==='hit'?(e.n?'#ffbc98':'#a7def2'):kind==='heal'?'#d9f0ad':'#b4e1ef';
      d.save();d.globalAlpha=limit(1-(time-5)/5);
      d.font='bold '+ch+'px monospace';d.textAlign='center';
      d.fillStyle='#19232e';d.fillText(label,Math.round(x+shift+1),Math.round(y-14-time*2+1));
      d.fillStyle=tint;d.fillText(label,Math.round(x+shift),Math.round(y-14-time*2));
      d.restore();
    }
  }

  A.vfx={
    active(record) { return record.age<(life[record.event.type]||0); },
    profile:getProfile, impactDelay,
    pose(unit,fx,reduced) {
      const result={x:0,y:0,lit:0,face:null};
      for(const item of fx){
        const e=item.event,a=item.age;
        if(e.from===unit.uid && item.to && (e.type==='attack'||e.type==='skill') && a<4) {
          const target=item.to, dx=target.cx-unit.cx,dy=target.cy-unit.cy;
          const d=Math.max(1,Math.hypot(dx,dy));
          const kick=reduced?0:(a<.6?-1.8:Math.sin(limit((a-.6)/3.4)*Math.PI)*(mode(unit)==='melee'?8:2.7));
          result.x+=dx/d*kick;result.y+=dy/d*kick;result.face=dx<0?'left':dx>0?'right':result.face;
        }
        if(e.to===unit.uid&&e.type==='hit'&&e.n>0) {
          const moment=a-impactDelay(e,item.from);
          if(moment>=0&&moment<2.05) {
            result.x+=reduced?0:Math.sin(moment*6.4)*2;
            result.lit=Math.max(result.lit,(1-moment/2.05)*(reduced?.26:.68));
          }
        }
      }
      return result;
    },
    draw(d,records,reduced) {
      for(const item of records) {
        const e=item.event,a=item.age;
        if(e.type==='attack'||e.type==='skill')attack(d,e,a,item.from,item.to,reduced);
        else pointEffect(d,e,a,item.from,item.to||item.from,reduced);
      }
    }
  };
})(globalThis.ArenaParty);
