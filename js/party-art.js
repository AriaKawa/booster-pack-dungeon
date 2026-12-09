// Paint the arena and sample the battle replay in world coordinates.
(function (A) {
  // Units are drawn a quarter larger than a tile-and-a-half so they read clearly on the full-size arena.
  const UNIT=1;
  const TILE=26, RESOLUTION=2, WIDTH=A.W*TILE, HEIGHT=A.H*TILE;
  // Fit the world to the viewport. Sprites use the vertical scale on both axes to keep their proportions.
  const fitted=new WeakMap();
  A.resizeArena=canvas=>fitted.delete(canvas);
  function fit(canvas) {
    const dpr=window.devicePixelRatio||1,cached=fitted.get(canvas);
    if(cached?.dpr===dpr) return cached;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    const sx=width?width/WIDTH:RESOLUTION,sy=height?height/HEIGHT:sx;
    const inset=Number(getComputedStyle(canvas).getPropertyValue('--arena-field-inset'))||0;
    const ratio=sy/(sx*(1-2*inset));
    const quality=Math.min(dpr,10/Math.max(sx,sy));
    const w=Math.max(1,Math.round(WIDTH*sx*quality)),h=Math.max(1,Math.round(HEIGHT*sy*quality));
    if(canvas.width!==w||canvas.height!==h) {canvas.width=w;canvas.height=h;}
    const fit={dpr,x:w/WIDTH,y:h/HEIGHT,ratio,inset};
    fitted.set(canvas,fit);
    return fit;
  }
  A.arenaInset=canvas=>fit(canvas).inset;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');

  A.iconURL=(name)=>A.media.iconURL(name);
  A.heroURL=(id,enemy=false)=>A.media.heroURL(id,enemy);
  A.gearURL=(id)=>A.media.gearURL(id);
  A.packURL=(id)=>A.media.packURL(id);

  const centre=n=>(n+.5)*TILE;
  const horizontalScale=y=>.82+.18*Math.max(0,Math.min(1,(y+.5)/A.H));
  const mid=(A.W-1)/2;
  A.projectArenaX=(x,y)=>mid+(x-mid)*horizontalScale(y);
  A.unprojectArenaX=(x,y)=>mid+(x-mid)/horizontalScale(y);
  function shape(d,color,x,y,width,height,radius) {
    d.fillStyle=color;
    d.beginPath();d.roundRect(x,y,width,height,radius);d.fill();
  }
  function ellipse(d,color,x,y,rx,ry) {
    d.fillStyle=color;
    d.beginPath();d.ellipse(x,y,rx,ry,0,0,Math.PI*2);d.fill();
  }
  const {cell,ground}=A.locomotion;
  const hurtCels=new Map();
  const hurtShapes=[[.08,4],[.23,12],[.12,7]];
  function spriteBuffer() {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=cell;
    const context=canvas.getContext('2d');
    context.imageSmoothingEnabled=false;
    return context;
  }
  const idleSprite=spriteBuffer(),tinted=spriteBuffer();
  // Pixel art scaled by an uneven amount either blurs (smoothing on) or gets lumpy pixels (smoothing off).
  // Scale it up by a whole number with no smoothing first, then fit that to the final size: hard pixel
  // edges, every art pixel the same width.
  const crisp=document.createElement('canvas').getContext('2d');
  const sprites=new Map(),maxSpritePixels=2200000;
  let spritePixels=0;
  function paintedSprite(paint,n,key) {
    if(!key) {
      if(crisp.canvas.width<n) crisp.canvas.width=crisp.canvas.height=n;
      crisp.imageSmoothingEnabled=false;
      crisp.clearRect(0,0,n,n);
      paint(crisp,0,0,n);
      return crisp.canvas;
    }
    const id=key+':'+n,cached=sprites.get(id);
    if(cached) {
      sprites.delete(id);sprites.set(id,cached);
      return cached;
    }
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=n;
    const context=canvas.getContext('2d');
    context.imageSmoothingEnabled=false;
    paint(context,0,0,n);
    sprites.set(id,canvas);spritePixels+=n*n;
    while(spritePixels>maxSpritePixels&&sprites.size>1) {
      const [old,size]=sprites.entries().next().value;
      spritePixels-=size.width*size.height;sprites.delete(old);
    }
    return canvas;
  }
  function sharp(d,paint,x,y,size,key) {
    const m=d.getTransform();
    const upright=Math.abs(m.b)<1e-6&&Math.abs(m.c)<1e-6;
    // On screen size in device pixels. When a whole multiple of the art is close, use it exactly.
    let D=Math.abs(m.a)*size;
    const whole=Math.max(1,Math.round(D/cell))*cell;
    if(upright) D=Math.abs(D-whole)<=D*.12?whole:Math.round(D);
    const k=Math.max(1,Math.ceil(D/cell-.02)),n=cell*k;
    const sprite=paintedSprite(paint,n,key);
    if(!upright) {
      d.imageSmoothingEnabled=true;d.imageSmoothingQuality='high';
      d.drawImage(sprite,0,0,n,n,x,y,size,size);
      return;
    }
    // Keep the feet where they were and land the sprite on whole device pixels.
    const foot=ground/cell;
    const ax=m.a*(x+size/2)+m.e,ay=m.d*(y+size*foot)+m.f;
    const left=Math.round(ax-D/2),top=Math.round(ay-D*foot);
    d.save();
    d.setTransform(m.a<0?-1:1,0,0,1,m.a<0?left+D:left,top);
    d.imageSmoothingEnabled=D!==n;d.imageSmoothingQuality='high';
    d.drawImage(sprite,0,0,n,n,0,0,D,D);
    d.restore();
  }

  function hurtCel(u,index) {
    const view=u.frame.view,key=u.id+':'+view+':'+index;
    if(hurtCels.has(key)) return hurtCels.get(key);
    idleSprite.clearRect(0,0,cell,cell);
    A.media.locomote(idleSprite,u.id,false,{view,column:0},0,0,cell,cell);
    const context=spriteBuffer();
    const [dip,bend]=hurtShapes[index],solid=u.role==='Tank'?.84:1;
    const side=view===0?1:view===1||view===4?.65:0;
    // Move the upper body in pixel steps while keeping the feet on the same floor line.
    for(let y=0;y<cell;y++) {
      const rise=Math.max(0,ground-y);
      const fromY=y+rise-Math.round(rise/(1-dip*solid));
      if(fromY<0) continue;
      const offset=-Math.round(bend*side*solid*(rise/ground)**1.4);
      context.drawImage(idleSprite.canvas,0,fromY,cell,1,offset,y,cell,1);
    }
    hurtCels.set(key,context.canvas);
    return context.canvas;
  }

  function idleColumn(u,tick) {
    if(tick==null || reduced.matches || u.hp<=0) return 0;
    const phase=(tick*A.TICK+(u.x*.17+u.y*.23))%1.85;
    if(phase<.37 || phase>1.16) return 0;
    return phase<.59 || phase>.92?17:18;
  }
  const spriteScale=u=>(u.size||(u.boss?(A.ENEMIES[u.id]?.family?52:48):u.look?(u.look.enemy?33:28):u.echo?31:39))*UNIT;
  const vitalOffset=u=>(u.boss?39:29)*UNIT+2;
  function unitSprite(d,u,pose,dy=0,fade=1) {
    const scale=spriteScale(u);
    const frame=pose.freeze?{...u.frame,column:0}:u.frame;
    const enemy=u.look?!!u.look.enemy:u.side==='enemy',id=u.look?.id||u.id;
    const draw=(context,x,y,size)=>{
      if(enemy&&A.enemyMotion.art[id]&&pose.bow==null) {
        const column=pose.cel==null?pose.monster:A.enemyMotion.clips.hurt+pose.cel;
        A.media.locomote(context,id,true,frame,x,y,size,size,column);
      } else if(pose.cel!=null) context.drawImage(hurtCel(u,pose.cel),x,y,size,size);
      else if(pose.bow!=null && !pose.freeze)
        A.media.bowPose(context,A.vfx.bowRow(u),frame,pose.bow,x,y,size);
      else if(pose.action && !pose.freeze)
        A.media.actionPose(context,pose.action.clip,frame,pose.action.phase,x,y,size);
      else A.media.locomote(context,id,enemy,frame,x,y,size,size);
    };
    // Echoes are tinted copies of their owner; raised dead borrow enemy art, tinted so they read as allies.
    const shade=u.look?.enemy?'hue-rotate(150deg) saturate(.55) brightness(1.15)':
      u.echo&&!u.look&&!u.minion?'hue-rotate(42deg) saturate(.69) brightness(1.04)':'none';
    const baseline=ground/cell*scale;
    d.save();
    d.globalAlpha=fade;
    d.translate(u.cx+pose.x,u.cy+pose.y+8+dy);
    d.scale(u.pixelAspect,1);
    if(pose.lean) d.rotate(pose.lean);
    if(u.frame.mirror) d.scale(-1,1);
    if(pose.red) {
      tinted.clearRect(0,0,cell,cell);
      tinted.save();
      tinted.filter=shade;
      draw(tinted,0,0,cell);
      tinted.filter='none';
      tinted.globalCompositeOperation='source-atop';
      tinted.fillStyle='rgba(244, 55, 42, '+pose.red+')';
      tinted.fillRect(0,0,cell,cell);
      tinted.restore();
      sharp(d,(c,x,y,n)=>c.drawImage(tinted.canvas,x,y,n,n),-scale/2,-baseline,scale);
    } else {
      const action=pose.action&&!pose.freeze?pose.action:null;
      const move=action?action.clip.sheet+':'+action.clip.row+':'+action.phase:'';
      const key=[id,enemy,frame.view,frame.column,pose.cel,pose.bow,pose.monster,move].join(':');
      d.filter=shade;
      sharp(d,draw,-scale/2,-baseline,scale,key);
    }
    d.restore();
  }

  // Positions between simulation steps follow a Catmull-Rom curve through the neighbouring steps, so paths
  // bend smoothly instead of turning sharply every tenth of a second. Jumps (dashes, pulls) stay linear.
  function glide(a,b,before,after,f) {
    const linear=a+(b-a)*f;
    if(before==null||after==null) return linear;
    const t2=f*f,t3=t2*f;
    return .5*(2*a+(b-before)*f+(2*before-5*a+4*b-after)*t2+(3*a-before-3*b+after)*t3);
  }
  const hop=(p,q)=>!p||!q||Math.hypot(p.x-q.x,p.y-q.y)>.6;
  function position(u,dest,before,after,fraction) {
    if(dest===u||hop(before,u)||hop(u,dest)||hop(dest,after)) before=after=null;
    const x=glide(u.x,dest.x,before?.x,after?.x,fraction),y=glide(u.y,dest.y,before?.y,after?.y,fraction);
    return {cx:centre(A.projectArenaX(x,y)),cy:centre(y)};
  }
  const frameUnits=new WeakMap(),launchPoints=new WeakMap();
  function lookup(frame) {
    if(!frame) return null;
    if(!frameUnits.has(frame)) frameUnits.set(frame,new Map(frame.units.map(unit=>[unit.uid,unit])));
    return frameUnits.get(frame);
  }
  function shotOrigin(item,frameAt,ratio) {
    const cached=launchPoints.get(item);
    if(cached?.ratio===ratio) return cached.origin;
    const {event,start,release,windup,clip,enemyAction}=item;
    const time=start+windup+release,tick=Math.floor(time);
    const at=i=>lookup(frameAt(i))?.get(event.from);
    const u=at(tick);
    if(!u) return null;
    const next=at(tick+1)||u,fraction=time-tick;
    const world=position(u,next,at(tick-1),at(tick+2),fraction);
    const frame=A.locomotion.sample(u,next,fraction,event.facing);
    const tip=enemyAction?A.media.monsterTip(u.look?.id||u.id,frame.view,enemyAction.column+2):
      clip?A.media.actionTip(clip,frame):A.media.bowTip(A.vfx.bowRow(u),frame);
    const pixel=spriteScale(u)/cell;
    const origin={cx:world.cx+(tip.x-cell/2)*pixel*ratio*(frame.mirror?-1:1),cy:world.cy+8+(tip.y-ground)*pixel};
    launchPoints.set(item,{ratio,origin});
    return origin;
  }

  A.drawArena=(canvas,board,now,next,fraction,effects,{
    selected=null,freshHeroes=null,prevFrame=null,afterFrame=null,ownedHeroes=null,idleTick=null,frameAt=null,
  }={})=>{
    const d=canvas.getContext('2d');
    const {x,y,ratio,inset}=fit(canvas);
    d.setTransform(x,0,0,y,0,0);
    d.imageSmoothingEnabled=false;
    A.media.terrain(d,board.id,0,0,WIDTH,HEIGHT,inset);
    if(inset){d.translate(WIDTH*inset,0);d.scale(1-2*inset,1);}
    const aiming=new Map(),actors=lookup(now);
    const visibleEffects=effects.filter(A.vfx.active);
    A.vfx.bossFloor(d,visibleEffects,actors,reduced.matches);
    for(const {event,age,windup=0} of visibleEffects) {
      if(event.facing!=null && age>=windup && age-windup<A.vfx.aimDuration(event,actors.get(event.from)))
        aiming.set(event.from,event.facing);
    }

    const nextUnits=lookup(next),beforeUnits=lookup(prevFrame),afterUnits=lookup(afterFrame);
    const sample=now.units.map(u=>{
      const dest=(u.hp>0&&nextUnits?.get(u.uid))||u;
      const world=position(u,dest,beforeUnits?.get(u.uid),afterUnits?.get(u.uid),fraction);
      const frame=A.locomotion.sample(u,dest,fraction,aiming.get(u.uid));
      if(frame.column===0 && !aiming.has(u.uid)) frame.column=idleColumn(u,idleTick);
      return {...u,...world,frame,pixelAspect:ratio,barY:world.cy-vitalOffset(u)};
    }).sort((a,b)=>a.cy-b.cy);
    const keyed=new Map(sample.map(u=>[u.uid,u]));
    const pending=new Map(),unitEffects=new Map();
    const remember=(id,fx)=>{
      if(!id) return;
      if(!unitEffects.has(id)) unitEffects.set(id,[]);
      unitEffects.get(id).push(fx);
    };
    const fx=visibleEffects.map(item=>{
      const {event,release,windup,age}=item;
      const launchFrom=release&&frameAt&&age>=release+windup?shotOrigin(item,frameAt,ratio):null;
      if(event.type==='hit' && item.delayedHit && A.vfx.hitAge(item)<0) {
        const entry=pending.get(event.to)||{hp:0,shield:0};
        entry.hp+=event.n||0;
        entry.shield+=event.blocked||0;
        pending.set(event.to,entry);
      }
      const effect={...item,from:keyed.get(event.from),to:keyed.get(event.to),launchFrom};
      remember(event.from,effect);
      if(event.to!==event.from) remember(event.to,effect);
      return effect;
    });
    let coverIndex=0;
    const drawCoverThrough=y=>{
      while(coverIndex<board.cover.length && centre(board.cover[coverIndex][1])<=y){
        const [x,depth,art]=board.cover[coverIndex++];
        A.media.cover(d,art,centre(A.projectArenaX(x,depth)),centre(depth));
      }
    };
    const vitals=[];
    for(const u of sample) {
      const x=u.cx,y=u.cy;
      drawCoverThrough(y);
      const enemyId=u.look?.enemy?u.look.id:u.side==='enemy'?u.id:null;
      const enemyPose=A.enemyMotion.art[enemyId];
      const animate=!!enemyPose||(u.side==='party'&&!u.echo&&!u.look&&ownedHeroes?.[u.id]===true);
      const ownEffects=unitEffects.get(u.uid)||[];
      const pose=A.vfx.pose(u,ownEffects,reduced.matches,animate);
      const hp=Math.min(u.max,u.hp+(pending.get(u.uid)?.hp||0));
      const shield=u.shield+(pending.get(u.uid)?.shield||0);
      if(hp<=0) {
        const death=ownEffects.find(item=>item.event.type==='death'&&item.event.to===u.uid);
        if(death) {
          const time=Math.max(0,A.vfx.hitAge(death));
          if(enemyPose&&!reduced.matches&&time<6.5) {
            const monster=A.enemyMotion.clips.defeat+Math.min(2,Math.floor(time/1.8));
            unitSprite(d,u,{...pose,cel:null,monster,freeze:true},0,1-Math.max(0,time-3)/3.5);
          } else if(time<5) unitSprite(d,u,pose,time*.4,1-time/5);
        }
        continue;
      }
      const shadow=(u.boss?13:9)*UNIT;
      ellipse(d,'#251e125d',x,y+7.25,shadow,4.1*UNIT);
      ellipse(d,'#2a211362',x,y+7.8,shadow*.78,2.6*UNIT);
      if(u.side==='party' && !u.echo && freshHeroes?.[u.id]) {
        const light=d.createRadialGradient(x,y+8,1,x,y+8,20);
        light.addColorStop(0,'#70f7a9c9');light.addColorStop(.62,'#36e78573');light.addColorStop(1,'#36e78500');
        ellipse(d,light,x,y+8,20,8);
        ellipse(d,'#a4ffbaa8',x,y+10,11,1.8);
      }
      ellipse(d,u.side==='party'?'#c2d5a8a3':'#eab298a3',x,y+11.7,2,1);
      if(selected===u.id&&u.side==='party') {
        d.beginPath();d.ellipse(x,y+7.5,13*UNIT,6.5*UNIT,0,0,Math.PI*2);
        d.lineWidth=1.15;d.strokeStyle='#f5d99acc';d.stroke();
      }
      if(u.id==='charmed-soldier') ellipse(d,'#ef66ad64',x,y+9,12,4);
      if(u.id==='valkyrie-knight') ellipse(d,'#f4d48554',x,y+9,11,3.5);
      const hover=u.id==='dawn-seraph'?5+(reduced.matches?0:Math.sin((idleTick??0)*.22)*2):0;
      unitSprite(d,u,pose,-hover);
      vitals.push({u,hp,shield});
    }
    drawCoverThrough(Infinity);
    for(const {u,hp,shield} of vitals) {
      const x=u.cx,bar=u.barY,width=u.boss?27:21;
      if(!u.bossPhase) {
        shape(d,'#261e12df',x-width/2-.75,bar-.65,width+1.5,3.6,1.6);
        shape(d,u.side==='party'?'#bed3a1':'#e99c88',x-width/2,bar,Math.max(1,width*hp/u.max),2.25,1.1);
      }
      if(shield>0) shape(d,'#a2d8e3',x-width/2,bar+4,Math.min(width,width*shield/u.max),1.2,.6);
      if(u.resource) {
        shape(d,'#1a1816df',x-width/2,bar+6,width,1.75,.6);
        if(u.resource.value) shape(d,u.resource.type==='Mana'?'#9dbeef':'#e8b979',
          x-width/2,bar+6,width*u.resource.value/u.resource.cost,1.75,.6);
      }
      if(u.status.length) shape(d,'#d5b2e4ac',x-width/2,bar+(u.resource?9:6.6),Math.min(u.status.length,7)*2,1,.5);
    }
    A.vfx.draw(d,fx,reduced.matches);
  };
  A.ARENA_SIZE={width:WIDTH*RESOLUTION,height:HEIGHT*RESOLUTION,unit:TILE};
})(globalThis.ArenaParty ||= {});
