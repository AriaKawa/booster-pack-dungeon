// Continuous collision and any-angle navigation, in units of one floor tile.
(function (A) {
  const WALL_PAD=.29;
  const BODY_GAP=.66;
  const EPS=1e-6;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const point=(x,y)=>({x,y});
  const towards=(a,b,length)=>{
    const span=distance(a,b);
    if(span<EPS) return a;
    return point(a.x+(b.x-a.x)*length/span,a.y+(b.y-a.y)*length/span);
  };
  function box([x,y],pad) {
    return {left:x-.5-pad,right:x+.5+pad,top:y-.5-pad,bottom:y+.5+pad};
  }

  // Intersect a closed segment against the two axis slabs of a rectangle.
  function crosses(a,b,rect) {
    let start=0,end=1;
    const dx=b.x-a.x,dy=b.y-a.y;
    if(Math.abs(dx)<EPS) {
      if(a.x<rect.left||a.x>rect.right) return false;
    } else {
      const left=(rect.left-a.x)/dx,right=(rect.right-a.x)/dx;
      start=Math.max(start,Math.min(left,right));
      end=Math.min(end,Math.max(left,right));
      if(start>end) return false;
    }
    if(Math.abs(dy)<EPS) return a.y>=rect.top&&a.y<=rect.bottom;
    const top=(rect.top-a.y)/dy,bottom=(rect.bottom-a.y)/dy;
    return Math.max(start,Math.min(top,bottom))<=Math.min(end,Math.max(top,bottom));
  }
  function pointSegment(p,a,b) {
    const dx=b.x-a.x,dy=b.y-a.y,square=dx*dx+dy*dy;
    const t=square>EPS?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/square)):0;
    return Math.hypot(p.x-a.x-dx*t,p.y-a.y-dy*t);
  }
  function diskEdge(p,radius,angle) {
    return point(p.x+radius*Math.cos(angle),p.y+radius*Math.sin(angle));
  }
  const inside=(p,board)=>p.x>=.5+WALL_PAD && p.x<=board.width-1.5-WALL_PAD &&
    p.y>=.5+WALL_PAD && p.y<=board.height-1.5-WALL_PAD;
  const clearFloor=(a,b,board)=>inside(b,board) && !board.solid.some(rect=>crosses(a,b,rect));
  const clear=(a,b,board,bodies)=>clearFloor(a,b,board) && bodies.every(body=>pointSegment(body,a,b)>=BODY_GAP-EPS);
  const sight=(a,b,board)=>!board.opaque.some(rect=>crosses(a,b,rect));
  const hazardous=(a,b,board)=>board.hot.some(rect=>!crosses(a,a,rect) && crosses(a,b,rect));
  const spotFree=(p,board,bodies)=>clear(p,p,board,bodies);
  const corners=(x,y,side)=>[point(x-side,y-side),point(x+side,y-side),point(x+side,y+side),point(x-side,y+side)];

  function makeBoard(width,height,walls,hazards) {
    const board={width,height,solid:walls.map(p=>box(p,WALL_PAD)),opaque:walls.map(p=>box(p,0)),hot:hazards.map(p=>box(p,0))};
    board.corners=walls.flatMap(([x,y])=>corners(x,y,.5+WALL_PAD+.055)).filter(p=>spotFree(p,board,[]));
    return board;
  }

  function route(unit,target,aim,board,bodies) {
    const radius=Math.max(BODY_GAP+.045,unit.range*.9);
    const angle=Math.atan2(unit.y-target.y,unit.x-target.x);
    const candidates=Array.from({length:12},(_,i)=>diskEdge(target,radius,angle+i*Math.PI/6));
    const goals=[aim,...candidates].filter(p=>spotFree(p,board,bodies) && sight(p,target,board));
    const detours=bodies.filter(p=>distance(p,unit)<4 || distance(p,target)<3)
      .flatMap(p=>corners(p.x,p.y,BODY_GAP+.055));
    const nodes=[unit,...goals,...[...board.corners,...detours].filter(p=>spotFree(p,board,bodies))];
    const cost=nodes.map((_,i)=>i===0?0:Infinity),first=[],done=new Uint8Array(nodes.length);
    const distances=nodes.map(p=>Math.max(0,distance(p,target)-radius));
    let nearest=0,best=distances[0];
    for(let visited=0;visited<nodes.length;visited++) {
      let next=-1, low=Infinity;
      for(let i=0;i<nodes.length;i++) {
        if(done[i]||cost[i]===Infinity) continue;
        const score=cost[i]+distances[i];
        if(score<low){low=score;next=i;}
      }
      if(next<0) break;
      if(next>0 && next<=goals.length) return first[next];
      const p=nodes[next],gap=distances[next];
      if(next>0 && gap<best-EPS){nearest=next;best=gap;}
      done[next]=1;
      for(let i=1;i<nodes.length;i++) {
        if(done[i]) continue;
        const q=nodes[i], length=distance(p,q);
        if(length<EPS || cost[next]+length>=cost[i] || !clear(p,q,board,bodies)) continue;
        const effort=cost[next]+length+(hazardous(p,q,board)?1.75:0);
        if(effort>=cost[i]) continue;
        cost[i]=effort;
        first[i]=next===0?q:first[next];
      }
    }
    return first[nearest];
  }

  function step(unit,dest,speed,board,bodies) {
    const span=distance(unit,dest);
    if(span<EPS) return null;
    const next=towards(unit,dest,Math.min(speed,span));
    return clear(unit,next,board,bodies)?next:null;
  }

  function approach(unit,target,speed,board,bodies) {
    const span=distance(unit,target);
    const stopping=Math.max(BODY_GAP+.045,unit.range*.9);
    const aim=towards(target,unit,Math.min(span,stopping));
    // A fresh detour is followed for a few steps before the direct line is reconsidered, so units
    // do not zig-zag between the two as bodies around them shift.
    if(unit.path?.target===target.uid && unit.path.ttl>0 && distance(unit,unit.path.point)>EPS &&
      clear(unit,unit.path.point,board,bodies)) {
      unit.path.ttl--;
      return step(unit,unit.path.point,speed,board,bodies);
    }
    if(distance(unit,aim)>EPS && spotFree(aim,board,bodies) && sight(aim,target,board) &&
      clear(unit,aim,board,bodies) && !hazardous(unit,aim,board)) {
      unit.path=null;
      return step(unit,aim,speed,board,bodies);
    }
    if(unit.path?.target===target.uid && distance(unit,unit.path.point)>EPS &&
      clear(unit,unit.path.point,board,bodies)) return step(unit,unit.path.point,speed,board,bodies);
    const waypoint=route(unit,target,aim,board,bodies);
    unit.path=waypoint?{target:target.uid,point:waypoint,ttl:5}:null;
    return waypoint?step(unit,waypoint,speed,board,bodies):null;
  }

  // Back away from a threat while keeping the target in range. With a previous step, turns that continue
  // that motion are tried first, so a cornered unit slides one way instead of flipping side to side.
  function retreat(unit,threat,target,speed,board,bodies,prefer=null) {
    const angle=Math.atan2(unit.y-threat.y,unit.x-threat.x);
    let turns=[0,.58,-.58,1.15,-1.15,1.55,-1.55];
    if(prefer && Math.hypot(prefer.x,prefer.y)>1e-6) {
      const heading=Math.atan2(prefer.y,prefer.x);
      const off=turn=>Math.abs(((angle+turn-heading)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI);
      turns=[...turns].sort((a,b)=>off(a)-off(b));
    }
    for(const turn of turns) {
      const p=diskEdge(unit,speed,angle+turn);
      if(distance(p,threat)>distance(unit,threat) && distance(p,target)<=unit.range &&
        sight(p,target,board) && clear(unit,p,board,bodies) && !hazardous(unit,p,board)) return p;
    }
    return null;
  }

  function displace(unit,other,length,toward,board,bodies) {
    const span=distance(unit,other);
    if(span<EPS) return unit;
    const lengthLimit=toward?Math.max(0,Math.min(length,span-(BODY_GAP+.045))):length;
    let lower=0,upper=lengthLimit;
    const at=d=>towards(unit,other,d*(toward?1:-1));
    if(clear(unit,at(upper),board,bodies)) return at(upper);
    for(let i=0;i<12;i++) {
      const mid=(lower+upper)/2;
      if(clear(unit,at(mid),board,bodies)) lower=mid;
      else upper=mid;
    }
    return at(lower);
  }

  function spawnNear(host,board,bodies,previous) {
    const offsets=[0,1,-1,2,-2,3,-3,4];
    const angle=host.side==='party'?0:Math.PI;
    const neighbors=offsets.map(n=>diskEdge(host,.85,angle+n*Math.PI/4));
    return [...neighbors,previous].find(p=>p && spotFree(p,board,bodies));
  }

  A.movement={distance,sight,spotFree,clear,makeBoard,approach,retreat,displace,spawnNear};
})(globalThis.ArenaParty ||= {});
