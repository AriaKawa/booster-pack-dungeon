// Paint the arena and sample the battle replay in world coordinates.
(function (A) {
  // Units are drawn a quarter larger than a tile-and-a-half so they read clearly on the full-size arena.
  const UNIT=1.25;
  const TILE=26, RESOLUTION=2, WIDTH=A.W*TILE, HEIGHT=A.H*TILE;
  const cache=new Map();
  // The arena is drawn at the pixels it actually covers on screen, display scaling included, so nothing is
  // stretched afterwards. SCALE is device pixels per world unit for the canvas being drawn.
  let SCALE=RESOLUTION;
  function fit(canvas) {
    const css=canvas.clientWidth,dpr=window.devicePixelRatio||1;
    const s=css?Math.min(10,Math.max(1,css*dpr/WIDTH)):RESOLUTION;
    const w=Math.round(WIDTH*s),h=Math.round(HEIGHT*s);
    if(canvas.width!==w||canvas.height!==h) {canvas.width=w;canvas.height=h;}
    return w/WIDTH;
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const tints=['#8a6a42','#7d6a48','#8a5f44','#866e50','#6f5a40','#8c6848'];

  A.iconURL=(name)=>A.media.iconURL(name);
  A.heroURL=(id,enemy=false)=>A.media.heroURL(id,enemy);
  A.gearURL=(id)=>A.media.gearURL(id);
  A.packURL=(id)=>A.media.packURL(id);

  const centre=n=>(n+.5)*TILE;
  function shape(d,color,x,y,width,height,radius) {
    d.fillStyle=color;
    d.beginPath();d.roundRect(x,y,width,height,radius);d.fill();
  }
  function ellipse(d,color,x,y,rx,ry) {
    d.fillStyle=color;
    d.beginPath();d.ellipse(x,y,rx,ry,0,0,Math.PI*2);d.fill();
  }
  function background(board,prepare,res) {
    const cacheKey=board.layout+'-'+prepare+'-'+res;
    if(cache.has(cacheKey)) return cache.get(cacheKey);
    if(cache.size>12) cache.clear();
    const canvas=document.createElement('canvas');
    canvas.width=Math.round(WIDTH*res);canvas.height=Math.round(HEIGHT*res);
    const d=canvas.getContext('2d');
    d.scale(canvas.width/WIDTH,canvas.height/HEIGHT);
    d.imageSmoothingQuality='high';
    A.media.terrain(d,'floor',0,0,WIDTH,HEIGHT);
    // Each room layout gets a slightly different cast of light; the floor stays a little darker than the units.
    d.save();
    d.globalCompositeOperation='multiply';
    d.globalAlpha=.32;
    d.fillStyle=tints[board.layout];d.fillRect(0,0,WIDTH,HEIGHT);
    d.restore();
    for(const id of board.hazards) {
      const x=centre(id%A.W), y=centre(Math.floor(id/A.W));
      const ember=d.createRadialGradient(x,y,1,x,y,24);
      ember.addColorStop(0,'#ffb05a55');ember.addColorStop(1,'#ffb05a00');
      ellipse(d,ember,x,y,24,18);
      A.media.terrain(d,'fissure',x-15,y-9,30,18);
    }
    // Walls alternate between a broken pillar and a rubble pile, standing on the tile's lower half.
    for(const id of board.walls) {
      const x=centre(id%A.W), y=centre(Math.floor(id/A.W)),pillar=(id*7+board.layout)%3!==0;
      ellipse(d,'#1a10086f',x+1,y+8,15,6);
      d.filter='brightness(.86) saturate(.9)';
      if(pillar) A.media.terrain(d,'pillar',x-15,y-16,30,26);
      else A.media.terrain(d,'rubble',x-16,y-8,32,20);
      d.filter='none';
    }
    cache.set(cacheKey,canvas);
    return canvas;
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
  function sharp(d,paint,x,y,size) {
    const m=d.getTransform();
    const upright=Math.abs(m.b)<1e-6&&Math.abs(m.c)<1e-6;
    // On screen size in device pixels. When a whole multiple of the art is close, use it exactly.
    let D=Math.abs(m.a)*size;
    const whole=Math.max(1,Math.round(D/cell))*cell;
    if(upright) D=Math.abs(D-whole)<=D*.12?whole:Math.round(D);
    const k=Math.max(1,Math.ceil(D/cell-.02)),n=cell*k;
    if(crisp.canvas.width<n) crisp.canvas.width=crisp.canvas.height=n;
    crisp.imageSmoothingEnabled=false;
    crisp.clearRect(0,0,n,n);
    paint(crisp,0,0,n);
    if(!upright) {
      d.imageSmoothingEnabled=true;d.imageSmoothingQuality='high';
      d.drawImage(crisp.canvas,0,0,n,n,x,y,size,size);
      return;
    }
    // Keep the feet where they were and land the sprite on whole device pixels.
    const foot=ground/cell;
    const ax=m.a*(x+size/2)+m.e,ay=m.d*(y+size*foot)+m.f;
    const left=Math.round(ax-D/2),top=Math.round(ay-D*foot);
    d.save();
    d.setTransform(m.a<0?-1:1,0,0,1,m.a<0?left+D:left,top);
    d.imageSmoothingEnabled=D!==n;d.imageSmoothingQuality='high';
    d.drawImage(crisp.canvas,0,0,n,n,0,0,D,D);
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
  const spriteScale=u=>(u.size||(u.boss?48:u.look?(u.look.enemy?33:28):u.echo?31:39))*UNIT;
  function unitSprite(d,u,pose,dy=0,fade=1) {
    const scale=spriteScale(u);
    const frame=pose.freeze?{...u.frame,column:0}:u.frame;
    const draw=(context,x,y,size)=>{
      if(pose.cel!=null) context.drawImage(hurtCel(u,pose.cel),x,y,size,size);
      else if(pose.bow!=null && !pose.freeze)
        A.media.bowPose(context,A.vfx.bowRow(u),frame,pose.bow,x,y,size);
      else if(pose.action && !pose.freeze)
        A.media.actionPose(context,pose.action.clip,frame,pose.action.phase,x,y,size);
      else A.media.locomote(context,u.look?.id||u.id,u.look?!!u.look.enemy:u.side==='enemy',frame,x,y,size,size);
    };
    // Echoes are tinted copies of their owner; raised dead borrow enemy art, tinted so they read as allies.
    const shade=u.look?.enemy?'hue-rotate(150deg) saturate(.55) brightness(1.15)':
      u.echo&&!u.look?'hue-rotate(42deg) saturate(.69) brightness(1.04)':'none';
    const baseline=ground/cell*scale;
    d.save();
    d.globalAlpha=fade;
    d.translate(u.cx+pose.x,u.cy+pose.y+8+dy);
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
      d.filter=shade;
      sharp(d,draw,-scale/2,-baseline,scale);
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
    return {cx:centre(glide(u.x,dest.x,before?.x,after?.x,fraction)),
      cy:centre(glide(u.y,dest.y,before?.y,after?.y,fraction))};
  }
  A.drawArena=(canvas,board,now,next,fraction,effects,{
    prepare=false,selected=null,freshHeroes=null,prevFrame=null,afterFrame=null,ownedHeroes=null,idleTick=null,frameAt=null,
  }={})=>{
    const d=canvas.getContext('2d');
    SCALE=fit(canvas);
    d.setTransform(SCALE,0,0,SCALE,0,0);
    d.imageSmoothingEnabled=true;
    d.imageSmoothingQuality='high';
    d.drawImage(background(board,prepare,Math.round(SCALE*100)/100),0,0,WIDTH,HEIGHT);
    const aiming=new Map(),actors=new Map(now.units.map(u=>[u.uid,u]));
    const visibleEffects=effects.filter(A.vfx.active);
    for(const {event,age,windup=0} of visibleEffects) {
      if(event.facing!=null && age>=windup && age-windup<A.vfx.aimDuration(event,actors.get(event.from)))
        aiming.set(event.from,event.facing);
    }

    const lookup=frame=>frame?new Map(frame.units.map(v=>[v.uid,v])):null;
    const nextUnits=lookup(next),beforeUnits=lookup(prevFrame),afterUnits=lookup(afterFrame);
    const sample=now.units.map(u=>{
      const dest=(u.hp>0&&nextUnits?.get(u.uid))||u;
      const world=position(u,dest,beforeUnits?.get(u.uid),afterUnits?.get(u.uid),fraction);
      const frame=A.locomotion.sample(u,dest,fraction,aiming.get(u.uid));
      if(frame.column===0 && !aiming.has(u.uid)) frame.column=idleColumn(u,idleTick);
      return {...u,...world,frame};
    }).sort((a,b)=>a.cy-b.cy);
    const keyed=new Map(sample.map(u=>[u.uid,u]));
    const pending=new Map();
    const fx=visibleEffects.map(item=>{
      const {event,start,release,windup,age,clip}=item;
      let launchFrom=null;
      if(release && frameAt && age>=release+windup) {
        const time=start+windup+release,tick=Math.floor(time);
        const at=i=>frameAt(i)?.units.find(u=>u.uid===event.from);
        const u=at(tick);
        if(u) {
          const next=at(tick+1)||u,fraction=time-tick;
          const world=position(u,next,at(tick-1),at(tick+2),fraction);
          const frame=A.locomotion.sample(u,next,fraction,event.facing);
          const tip=clip?A.media.actionTip(clip,frame):A.media.bowTip(A.vfx.bowRow(u),frame);
          const pixel=spriteScale(u)/cell;
          launchFrom={cx:world.cx+(tip.x-cell/2)*pixel*(frame.mirror?-1:1),
            cy:world.cy+8+(tip.y-ground)*pixel};
        }
      }
      if(event.type==='hit' && item.delayedHit && A.vfx.hitAge(item)<0) {
        const entry=pending.get(event.to)||{hp:0,shield:0};
        entry.hp+=event.n||0;
        entry.shield+=event.blocked||0;
        pending.set(event.to,entry);
      }
      return {...item,from:keyed.get(event.from),to:keyed.get(event.to),launchFrom};
    });
    for(const u of sample) {
      const x=u.cx,y=u.cy;
      const animate=u.side==='party'&&!u.echo&&ownedHeroes?.[u.id]===true;
      const pose=A.vfx.pose(u,fx,reduced.matches,animate);
      const hp=Math.min(u.max,u.hp+(pending.get(u.uid)?.hp||0));
      const shield=u.shield+(pending.get(u.uid)?.shield||0);
      if(hp<=0) {
        const death=fx.find(item=>item.event.type==='death'&&item.event.to===u.uid);
        if(death) {
          const time=Math.max(0,A.vfx.hitAge(death));
          if(time<5) unitSprite(d,u,pose,time*.4,1-time/5);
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
      unitSprite(d,u,pose);
      const bar=y-(u.boss?39:29)*UNIT-2,width=u.boss?27:21;
      shape(d,'#261e12df',x-width/2-.75,bar-.65,width+1.5,3.6,1.6);
      shape(d,u.side==='party'?'#bed3a1':'#e99c88',x-width/2,bar,Math.max(1,width*hp/u.max),2.25,1.1);
      if(shield>0) shape(d,'#a2d8e3',x-width/2,bar+4,Math.min(width,width*shield/u.max),1.2,.6);
      if(u.status.length) shape(d,'#d5b2e4ac',x-width/2,bar+6.6,Math.min(u.status.length,7)*2,1,.5);
    }
    A.vfx.draw(d,fx,reduced.matches);
  };
  A.ARENA_SIZE={width:WIDTH*RESOLUTION,height:HEIGHT*RESOLUTION,unit:TILE};
})(globalThis.ArenaParty ||= {});
