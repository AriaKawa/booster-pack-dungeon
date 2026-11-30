// Deterministic sprite heading, gait and distance-driven cycle sampling.
(function (A) {
  const ROWS=[[0,false],[1,false],[2,false],[1,true],[0,true],[4,true],[3,false],[4,false]];
  const CYCLE=8;
  const cell=64, ground=52;

  function heading(dx,dy,previous) {
    if(Math.hypot(dx,dy)<.006) return previous;
    return (Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8;
  }

  function gait(speed) { return speed>=.29?'run':'walk'; }

  function advance(distance,mode) {
    if(mode==='walk') return distance/.77;
    if(mode==='run') return distance/1.02;
    return 0;
  }

  function sample(now,next,fraction) {
    const moving=next!==now && next.gait!=='idle';
    const direction=moving || (next!==now && fraction>=.3)?next.heading:now.heading;
    const [view,mirror]=ROWS[direction];
    let column=0;
    if(moving) {
      const stride=now.stride+(next.stride-now.stride)*fraction;
      const phase=Math.floor(stride*CYCLE)%CYCLE;
      column=next.gait==='dash'?10:1+phase+(next.gait==='run'?CYCLE:0);
    }
    return {view,mirror,column};
  }

  A.locomotion={heading,gait,advance,sample,cell,ground};
})(globalThis.ArenaParty ||= {});
