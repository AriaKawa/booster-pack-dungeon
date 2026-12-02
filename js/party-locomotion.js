// Deterministic sprite heading, gait and distance-driven cycle sampling.
(function (A) {
  const ROWS=[[0,false],[1,false],[2,false],[1,true],[0,true],[4,true],[3,false],[4,false]];
  const CYCLE=8;
  const cell=64, ground=52;

  // Eight headings with hysteresis: a unit keeps its facing until the direction is clearly past the
  // halfway line to the next one, so sprites do not flicker when moving near a diagonal boundary.
  const STEP=Math.PI/4, KEEP=STEP/2+.17;
  function heading(dx,dy,previous) {
    if(Math.hypot(dx,dy)<.006) return previous;
    const angle=Math.atan2(dy,dx);
    if(previous!=null) {
      const diff=Math.abs(((angle-previous*STEP)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI);
      if(diff<KEEP) return previous;
    }
    return (Math.round(angle/STEP)+8)%8;
  }

  function gait(speed) { return speed>=.29?'run':'walk'; }

  function advance(distance,mode) {
    if(mode==='walk') return distance/.60;
    if(mode==='run') return distance/1.02;
    return 0;
  }

  function sample(now,next,fraction,aimFacing) {
    const moving=next!==now && next.gait!=='idle';
    const heading=aimFacing??((moving||(next!==now && fraction>=.3))?next.heading:now.heading);
    const [view,mirror]=ROWS[heading];
    let column=0;
    if(moving) {
      const travel=next.travelHeading??heading;
      const gap=Math.abs(heading-travel);
      const backstep=Math.min(gap,CYCLE-gap)>=3;
      const stride=now.stride+(next.stride-now.stride)*fraction;
      const phase=Math.floor(stride*CYCLE)%CYCLE;
      const step=backstep?CYCLE-1-phase:phase;
      column=next.gait==='dash'?10:1+step+(next.gait==='run'&&!backstep?CYCLE:0);
    }
    return {view,mirror,column};
  }

  A.locomotion={heading,gait,advance,sample,cell,ground};
})(globalThis.ArenaParty ||= {});
