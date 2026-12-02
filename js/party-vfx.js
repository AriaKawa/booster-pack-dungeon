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
  const hitAge=item=>item.age-(item.impact??impactDelay(item.event,item.from));

  function hurtPose(result,unit,item,reduced,animate) {
    const moment=hitAge(item);
    const full=animate&&!reduced&&['strike','skill'].includes(item.event.kind);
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
    const skill=unit.side==='enemy'?signedEnemy[unit.id]:legend[unit.id]||signatures[data.role]?.[data.index]||basics[unit.role];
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
    const unit=A.ARENA_SIZE?.unit||26;
    const at=n=>(n+.5)*unit;
    const fixed=!self&&!near&&e.origin&&e.aim;
    const ax=fixed?at(e.origin[0]):from.cx,ay=(fixed?at(e.origin[1]):from.cy)-7;
    const bx=self?ax:fixed?at(e.aim[0]):to.cx,by=self?ay:(fixed?at(e.aim[1]):to.cy)-7;
    const a=Math.atan2(by-ay,bx-ax)+(near?p.angle:0);
    const travel=limit((age-.4)/(reach-.4));
    const lift=(t)=>p.style==='arc'?Math.sin(t*Math.PI)*(skill?8:4.5):0;
    const ix=lerp(ax,bx,travel),iy=lerp(ay,by,travel)-lift(travel);
    const power=skill?1.04+p.rare*.08:1;
    const wave=skill&&p.group;
    if(age<2) {
      const glow=(1-age/2);
      const type=self?name:skill?'rune':name;
      stamp(d,type,ax,ay,(10+age*6)*power,(9+age*5)*power,(skill?.62:.34)*glow,p.angle);
      ring(d,ax,from.cy+6,6+age*5,p.color,glow*.62,p.angle,skill?13:9,1);
    }
    if(self) {
      if(age>=1 && age<7) {
        const progress=limit((age-1)/6),size=(23+progress*20)*power;
        stamp(d,name,ax,ay-1,size,size*.76,(1-progress)*.8,p.angle);
        ring(d,ax,from.cy,8+progress*27,p.color,(1-progress)*.7,p.angle+progress,18,1);
        if(!reduced) sparks(d,ax,ay,24,p.color,progress,8,.8);
      }
      return;
    }
    if(age>=.55 && travel<1) {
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
    const x=to.cx;let y=to.cy-7;
    const time=['hit','death'].includes(e.type)?hitAge(item):age;
    if(time<0)return;
    const kind={
      hit:e.blocked&&!e.n?'guard':['poison','burn','bleed','hazard','thorns'].includes(e.kind)?({burn:'fire',poison:'poison',bleed:'burst',hazard:'fire',thorns:'guard'})[e.kind]:'impact',
      block:'guard',heal:'heal',status:statusTexture[e.status]||'rune',summon:'summon',death:'burst',phase:'rune',
    }[e.type];
    if(!kind)return;
    const decay=1-limit(time/(e.type==='phase'?12:6.8)),color=colors[kind];
    const size=(e.type==='phase'?46:e.type==='death'?29:e.type==='hit'&&e.n>=55?25:e.type==='status'?14:19)*(reduced?.82:1);
    if(decay>0) {
      stamp(d,kind,x,y,size+time*1.45,size+time*1.45,decay*(e.type==='status'?.43:.71),time*.10);
      if(e.type==='block'||e.type==='heal'||e.type==='phase'||e.type==='summon')
        ring(d,x,y+7,7+time*3.2,color,decay*.59,time*.19,16,1);
      if(!reduced && ['hit','death','phase','heal'].includes(e.type))
        sparks(d,x,y,e.type==='phase'?47:25,color,time/7,e.type==='phase'?15:7,1.2);
    }
    // Numbers on the same unit stack in rows instead of overlapping; past three rows they are left out.
    if((e.n||e.blocked) && slot<3) {
      const label=e.type==='hit'?(e.n?'-'+e.n:'Guard'):e.type==='heal'?'+'+e.n:e.type==='block'?'+'+e.n:'';
      if(!label)return;
      const ch=e.type==='hit'&&e.n>=55?10:8,shift=(e.type==='block'?-10:e.type==='heal'?7:0)+(slot%2?5:slot?-5:0);
      y-=slot*9;
      const tint=e.type==='hit'?(e.n?'#ffbc98':'#a7def2'):kind==='heal'?'#d9f0ad':'#b4e1ef';
      d.save();d.globalAlpha=limit(1-(time-5)/5);
      d.font='bold '+ch+'px monospace';d.textAlign='center';
      d.fillStyle='#19232e';d.fillText(label,Math.round(x+shift+1),Math.round(y-11-time*1.66+1));
      d.fillStyle=tint;d.fillText(label,Math.round(x+shift),Math.round(y-11-time*1.66));
      d.restore();
    }
  }

  A.vfx={
    active(record) { return record.age<(life[record.event.type]||0); },
    profile:getProfile, impactDelay, hitAge,
    aimDuration:e=>e.type==='skill'?3.4:2.65,
    pose(unit,fx,reduced,animate=false) {
      const result={x:0,y:0,red:0,cel:null,freeze:false,lean:0,hurtX:0,hurtY:0,hurtPriority:-Infinity};
      for(const item of fx){
        const e=item.event,a=item.age;
        if(e.from===unit.uid && item.to && item.to!==unit && (e.type==='attack'||e.type==='skill') && a<3.4) {
          const target=item.to;
          const dx=e.aim&&e.origin?e.aim[0]-e.origin[0]:target.cx-unit.cx;
          const dy=e.aim&&e.origin?e.aim[1]-e.origin[1]:target.cy-unit.cy;
          const d=Math.max(.01,Math.hypot(dx,dy));
          const kick=reduced?0:(mode(unit)==='melee'?Math.sin(limit(a/3.4)*Math.PI)*4.1:-Math.sin(limit(a/3.4)*Math.PI)*1.2);
          result.x+=dx/d*kick;result.y+=dy/d*kick;
        }
        if(e.to===unit.uid&&e.type==='hit'&&e.n>0) hurtPose(result,unit,item,reduced,animate);
      }
      result.x+=result.hurtX;result.y+=result.hurtY;
      return result;
    },
    draw(d,records,reduced) {
      // Newest number on a unit sits lowest; older ones stack above it and the oldest drop out first.
      const rows=new Map(),slots=new Map();
      for(let i=records.length-1;i>=0;i--) {
        const e=records[i].event;
        if(!(e.n||e.blocked) || !['hit','heal','block'].includes(e.type) || records[i].age>=10) continue;
        const slot=rows.get(e.to)||0;
        rows.set(e.to,slot+1);slots.set(records[i],slot);
      }
      for(const item of records) {
        const e=item.event,a=item.age;
        if(e.type==='attack'||e.type==='skill') {attack(d,e,a,item.from,item.to,reduced);continue;}
        pointEffect(d,item,reduced,slots.get(item)||0);
      }
    }
  };
})(globalThis.ArenaParty);
