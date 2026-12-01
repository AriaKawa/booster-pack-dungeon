// Paint the arena and sample the battle replay in world coordinates.
(function (A) {
  const TILE=26, RESOLUTION=2, WIDTH=A.W*TILE, HEIGHT=A.H*TILE;
  const cache=new Map();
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
  function background(board,prepare) {
    const cacheKey=board.layout+'-'+prepare;
    if(cache.has(cacheKey)) return cache.get(cacheKey);
    const canvas=document.createElement('canvas');
    canvas.width=WIDTH*RESOLUTION;canvas.height=HEIGHT*RESOLUTION;
    const d=canvas.getContext('2d');
    d.scale(RESOLUTION,RESOLUTION);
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
      const {left,right,top,bottom}=A.DEPLOY_ZONE;
      const x=centre(left),y=centre(top),w=(right-left)*TILE,h=(bottom-top)*TILE;
      const veil=d.createLinearGradient(x,y,x+w,y);
      veil.addColorStop(0,'#c6ae9837');veil.addColorStop(1,'#c6ae9814');
      shape(d,veil,x,y,w,h,7);
      d.strokeStyle='#e5bb7a99';d.lineWidth=.8;d.stroke();
    }
    cache.set(cacheKey,canvas);
    return canvas;
  }

  function unitSprite(d,u,pose,dy=0,fade=1) {
    const scale=u.size||(u.boss?48:u.look?(u.look.enemy?33:28):u.echo?31:39);
    d.save();
    d.globalAlpha=fade;
    d.translate(u.cx+pose.x,u.cy+pose.y);
    if(u.frame.mirror) d.scale(-1,1);
    if(pose.lit) d.filter='brightness('+(1+pose.lit*.67)+')';
    // Echoes are tinted copies of their owner; raised dead borrow enemy art, tinted so they read as allies.
    if(u.echo&&!u.look) d.filter='hue-rotate(42deg) saturate(.69) brightness(1.04)';
    if(u.look?.enemy) d.filter='hue-rotate(150deg) saturate(.55) brightness(1.15)';
    const baseline=A.locomotion.ground/A.locomotion.cell*scale;
    A.media.locomote(d,u.look?.id||u.id,u.look?!!u.look.enemy:u.side==='enemy',u.frame,-scale/2,8-baseline+dy,scale,scale);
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
  A.drawArena=(canvas,board,now,next,fraction,effects,prepare=false,selected=null,freshHeroes=null,prevFrame=null,afterFrame=null)=>{
    const d=canvas.getContext('2d');
    d.setTransform(RESOLUTION,0,0,RESOLUTION,0,0);
    d.imageSmoothingEnabled=true;
    d.imageSmoothingQuality='low';
    d.drawImage(background(board,prepare),0,0,WIDTH,HEIGHT);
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
      if(u.hp<=0) {
        const death=fx.find(item=>item.event.type==='death'&&item.event.to===u.uid);
        if(death) {
          const time=Math.max(0,death.age-A.vfx.impactDelay(death.event,death.from));
          if(time<5) unitSprite(d,u,{x:0,y:0,lit:0},time*.4,1-time/5);
        }
        continue;
      }
      const pose=A.vfx.pose(u,fx,reduced.matches), shadow=u.boss?13:9;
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
