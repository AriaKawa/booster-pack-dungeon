// Paint the arena and sample the battle replay in world coordinates.
(function (A) {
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
    A.media.terrain(d,'court',0,0,WIDTH,HEIGHT);
    for(const id of board.walls) {
      const x=centre(id%A.W), y=centre(Math.floor(id/A.W));
      ellipse(d,'#221b126f',x+1.5,y+7,15,8);
      A.media.terrain(d,'pillar',x-14,y-18,28,29);
    }
    // The painted court and pillars are teal slate; recolour it to warm torchlit stone, keeping its light and shading.
    d.save();
    d.globalCompositeOperation='color';
    d.globalAlpha=.62;
    d.fillStyle='#6f5236';d.fillRect(0,0,WIDTH,HEIGHT);
    d.restore();
    d.save();
    d.globalCompositeOperation='soft-light';
    d.globalAlpha=.3;
    d.fillStyle=tints[board.layout];d.fillRect(0,0,WIDTH,HEIGHT);
    d.restore();

    for(const id of board.hazards) {
      const x=centre(id%A.W), y=centre(Math.floor(id/A.W));
      const ember=d.createRadialGradient(x,y,1,x,y,23);
      ember.addColorStop(0,'#f9a96342');ember.addColorStop(1,'#f9a96300');
      ellipse(d,ember,x,y,23,19);
      A.media.terrain(d,'fissure',x-13.5,y-12,27,24);
    }
    if(prepare) {
      for(const side of ['party','enemy']) {
        const enemy=side==='enemy',{left,right,top,bottom}=A.deploymentZone(side);
        const x=centre(left),y=centre(top),w=(right-left)*TILE,h=(bottom-top)*TILE;
        const veil=d.createLinearGradient(enemy?x+w:x,y,enemy?x:x+w,y);
        veil.addColorStop(0,enemy?'#d78b7739':'#c6ae9837');
        veil.addColorStop(1,enemy?'#d78b7716':'#c6ae9814');
        shape(d,veil,x,y,w,h,7);
        d.strokeStyle=enemy?'#df9b829f':'#e5bb7a99';
        d.lineWidth=.95;
        d.stroke();
      }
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

  function unitSprite(d,u,pose,dy=0,fade=1) {
    const scale=u.size||(u.boss?48:u.look?(u.look.enemy?33:28):u.echo?31:39);
    const frame=pose.freeze?{...u.frame,column:0}:u.frame;
    const draw=(context,x,y,size)=>{
      if(pose.cel!=null) context.drawImage(hurtCel(u,pose.cel),x,y,size,size);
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
  A.drawArena=(canvas,board,now,next,fraction,effects,{
    prepare=false,selected=null,freshHeroes=null,prevFrame=null,afterFrame=null,ownedHeroes=null,
  }={})=>{
    const d=canvas.getContext('2d');
    SCALE=fit(canvas);
    d.setTransform(SCALE,0,0,SCALE,0,0);
    d.imageSmoothingEnabled=true;
    d.imageSmoothingQuality='high';
    d.drawImage(background(board,prepare,Math.round(SCALE*100)/100),0,0,WIDTH,HEIGHT);
    const aiming=new Map();
    for(const {event,age} of effects) {
      if(event.facing!=null && age<A.vfx.aimDuration(event)) aiming.set(event.from,event.facing);
    }

    const lookup=frame=>frame?new Map(frame.units.map(v=>[v.uid,v])):null;
    const nextUnits=lookup(next),beforeUnits=lookup(prevFrame),afterUnits=lookup(afterFrame);
    const sample=now.units.map(u=>{
      const dest=(u.hp>0&&nextUnits?.get(u.uid))||u;
      let before=beforeUnits?.get(u.uid),after=afterUnits?.get(u.uid);
      if(dest===u||hop(before,u)||hop(u,dest)||hop(dest,after)) before=after=null;
      const cx=centre(glide(u.x,dest.x,before?.x,after?.x,fraction)), cy=centre(glide(u.y,dest.y,before?.y,after?.y,fraction));
      const frame=A.locomotion.sample(u,dest,fraction,aiming.get(u.uid));
      return {...u,cx,cy,frame};
    }).sort((a,b)=>a.cy-b.cy);
    const keyed=new Map(sample.map(u=>[u.uid,u]));
    const fx=effects.filter(A.vfx.active).map(item=>({...item,from:keyed.get(item.event.from),to:keyed.get(item.event.to)}));
    for(const u of sample) {
      const x=u.cx,y=u.cy;
      const animate=u.side==='party'&&!u.echo&&ownedHeroes?.[u.id]===true;
      const pose=A.vfx.pose(u,fx,reduced.matches,animate);
      if(u.hp<=0) {
        const death=fx.find(item=>item.event.type==='death'&&item.event.to===u.uid);
        if(death) {
          const time=Math.max(0,A.vfx.hitAge(death));
          if(time<5) unitSprite(d,u,pose,time*.4,1-time/5);
        }
        continue;
      }
      const shadow=u.boss?13:9;
      ellipse(d,'#251e125d',x,y+7.25,shadow,4.1);
      ellipse(d,'#2a211362',x,y+7.8,shadow*.78,2.6);
      if(u.side==='party' && !u.echo && freshHeroes?.[u.id]) {
        const light=d.createRadialGradient(x,y+8,1,x,y+8,20);
        light.addColorStop(0,'#70f7a9c9');light.addColorStop(.62,'#36e78573');light.addColorStop(1,'#36e78500');
        ellipse(d,light,x,y+8,20,8);
        ellipse(d,'#a4ffbaa8',x,y+10,11,1.8);
      }
      ellipse(d,u.side==='party'?'#c2d5a8a3':'#eab298a3',x,y+11.7,2,1);
      if(selected===u.id&&u.side==='party') {
        d.beginPath();d.ellipse(x,y+7.5,13,6.5,0,0,Math.PI*2);
        d.lineWidth=1.15;d.strokeStyle='#f5d99acc';d.stroke();
      }
      unitSprite(d,u,pose);
      const bar=y-(u.boss?39:29),width=u.boss?25:19;
      shape(d,'#261e12df',x-width/2-.75,bar-.65,width+1.5,3.6,1.6);
      shape(d,u.side==='party'?'#bed3a1':'#e99c88',x-width/2,bar,Math.max(1,width*u.hp/u.max),2.25,1.1);
      if(u.shield>0) shape(d,'#a2d8e3',x-width/2,bar+4,Math.min(width,width*u.shield/u.max),1.2,.6);
      if(u.status.length) shape(d,'#d5b2e4ac',x-width/2,bar+6.6,Math.min(u.status.length,7)*2,1,.5);
    }
    A.vfx.draw(d,fx,reduced.matches);
  };
  A.ARENA_SIZE={width:WIDTH*RESOLUTION,height:HEIGHT*RESOLUTION,unit:TILE};
})(globalThis.ArenaParty ||= {});
