// Arena layer. Combat positions and line of sight come from party-battle.js.
(function (A) {
  const TILE=26;
  const cache=new Map();
  const facing=new WeakMap();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const tints=['#6c8b9a','#649d8f','#8f7bb9','#7f9d70','#b47c6b','#729ec0'];

  A.iconURL=(name)=>A.media.iconURL(name);
  A.heroURL=(id,enemy=false)=>A.media.heroURL(id,enemy);
  A.gearURL=(id)=>A.media.gearURL(id);
  A.packURL=(id)=>A.media.packURL(id);

  function rect(d,color,x,y,w,h) {
    d.fillStyle=color;d.fillRect(Math.round(x),Math.round(y),w,h);
  }
  function background(board,prepare) {
    const cacheKey=board.layout+'-'+prepare;
    if(cache.has(cacheKey))return cache.get(cacheKey);
    const canvas=document.createElement('canvas');
    canvas.width=A.W*TILE;canvas.height=A.H*TILE;
    const d=canvas.getContext('2d'), tint=tints[board.layout];
    const random=A.rng(541+board.layout);
    d.imageSmoothingEnabled=false;
    for(let y=0;y<A.H;y++) for(let x=0;x<A.W;x++) {
      const key=A.tileKey(x,y),px=x*TILE,py=y*TILE;
      const border=x===0||y===0||x===A.W-1||y===A.H-1;
      const door=(x===0||x===A.W-1)&&y===5;
      const hazard=board.hazards.has(key);
      const wall=board.walls.has(key);
      const choice=random();
      const ground=choice>.88?'cracked':choice>.69?'moss':'stone';
      A.media.tile(d,border?(door?'door':'wall'):hazard?'grate':ground,px,py,TILE,TILE);
      if(!hazard) {
        d.save();
        d.globalAlpha=border?.13:.095;
        rect(d,tint,px,py,TILE,TILE);
        d.restore();
      }
      if(wall) {
        rect(d,'#111e2ab8',px+2,py+14,TILE-4,11);
        A.media.tile(d,'pillar',px,py,TILE,TILE);
      }
    }
    if(prepare) {
      const {left,right,top,bottom}=A.DEPLOY_ZONE;
      const x=(left+.5)*TILE,y=(top+.5)*TILE,w=(right-left)*TILE,h=(bottom-top)*TILE;
      rect(d,'#86b7a346',x,y,w,h);
      d.strokeStyle='#a5cbbc';d.lineWidth=1;
      d.strokeRect(Math.floor(x)+.5,Math.floor(y)+.5,Math.round(w),Math.round(h));
    }
    for(const [x,y] of [[0,2],[0,8],[16,2],[16,8]]) {
      const cx=x*TILE+TILE/2,cy=y*TILE+TILE/2;
      const light=d.createRadialGradient(cx,cy,1,cx,cy,30);
      light.addColorStop(0,'#f6b37c63');light.addColorStop(1,'#f6b37c00');
      d.fillStyle=light;d.fillRect(cx-30,cy-30,60,60);
      A.media.tile(d,'torch',cx-TILE/2,cy-TILE/2,TILE,TILE);
    }
    cache.set(cacheKey,canvas);
    return canvas;
  }

  function unitSprite(d,u,position,pose,dy=0,fade=1) {
    const scale=u.boss?42:u.echo?26:32;
    const x=u.cx+pose.x, y=u.cy+pose.y;
    d.save();
    d.globalAlpha=fade;
    d.translate(Math.round(x),Math.round(y));
    if(position!==u.nativeFacing) d.scale(-1,1);
    if(pose.lit) d.filter='brightness('+(1+pose.lit*.86)+')';
    if(u.echo) d.filter='hue-rotate(42deg) saturate(.69) brightness(1.04)';
    A.media.unit(d,u.id,u.side==='enemy',-Math.round(scale/2),Math.round(9-scale+dy),scale,scale);
    d.restore();
  }

  A.drawArena=(canvas,board,now,next,fraction,effects,prepare=false,selected=null)=>{
    const d=canvas.getContext('2d');
    d.imageSmoothingEnabled=false;
    d.drawImage(background(board,prepare),0,0);
    if(!facing.has(canvas)) facing.set(canvas,new Map());
    const directions=facing.get(canvas);
    const sample=now.units.map(u=>{
      const dest=(u.hp>0&&next?.units.find(v=>v.uid===u.uid))||u;
      const walk=u.x!==dest.x||u.y!==dest.y;
      const cx=(u.x+(dest.x-u.x)*fraction+.5)*TILE, cy=(u.y+(dest.y-u.y)*fraction+.5)*TILE;
      const nativeFacing=u.side==='enemy'?'left':'right';
      if(Math.abs(dest.x-u.x)>.018) directions.set(u.uid,dest.x>u.x?'right':'left');
      return {...u,cx,cy,walk,nativeFacing};
    }).sort((a,b)=>a.cy-b.cy);
    const keyed=new Map(sample.map(u=>[u.uid,u]));
    const fx=effects.filter(A.vfx.active).map(item=>({...item,from:keyed.get(item.event.from),to:keyed.get(item.event.to)}));
    for(const u of sample) {
      const x=u.cx,y=u.cy;
      if(u.hp<=0) {
        const death=fx.find(item=>item.event.type==='death'&&item.event.to===u.uid);
        if(death) {
          const time=Math.max(0,death.age-A.vfx.impactDelay(death.event,death.from));
          if(time<5) unitSprite(d,u,directions.get(u.uid)||u.nativeFacing,{x:0,y:0,lit:0},time*.7,1-time/5);
        }
        continue;
      }
      const pose=A.vfx.pose(u,fx,reduced.matches);
      const foot=u.side==='party'?'#a7c7ab':'#dc9e87';
      rect(d,'#172630b8',x-10,y+7,20,6);
      rect(d,foot,x-8,y+9,4,1);rect(d,foot,x+4,y+9,4,1);
      if(selected===u.id&&u.side==='party') {
        rect(d,'#f5d99a',x-11,y+11,22,2);rect(d,'#f5d99a',x-11,y+7,2,5);rect(d,'#f5d99a',x+9,y+7,2,5);
      }
      if(pose.face) directions.set(u.uid,pose.face);
      const stride=(now.tick||0)+fraction;
      const bob=(u.walk&&!reduced.matches)?-Math.abs(Math.sin(stride*.67))*1.35:0;
      unitSprite(d,u,directions.get(u.uid)||u.nativeFacing,pose,bob);
      const bar=y-(u.boss?36:25), max=u.boss?25:20;
      rect(d,'#101e2b',x-max/2-1,bar,max+2,5);
      rect(d,u.side==='party'?'#b5d295':'#ea927c',x-max/2,bar+1,Math.max(1,Math.floor(max*u.hp/u.max)),3);
      if(u.shield>0)rect(d,'#a2d8e3',x-max/2,bar+5,Math.min(max,Math.ceil(max*u.shield/u.max)),2);
      if(u.status.length)rect(d,'#dac3e7',x-max/2,bar+8,Math.min(u.status.length,7)*2,1);
    }
    A.vfx.draw(d,fx,reduced.matches);
  };
  A.ARENA_SIZE={width:A.W*TILE,height:A.H*TILE,tile:TILE};
})(globalThis.ArenaParty ||= {});
