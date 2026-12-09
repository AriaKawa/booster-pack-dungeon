// Enemy atlas columns. Locomotion columns 0–18 use the same clock as the hero sheets.
(function (A) {
  const clips = {
    "attack":19,"skill":23,"hurt":27,"defeat":30,"phase":33,"columns":36
  };
  const classic=["crawler","guardian","bonebow","emberling","warden","hound","knight","queen","stag"];
  const guarding=new Set(['shield','shieldTeam','guardWeak','heal','healTeam','healSelf','haste','hasteTeam',
    'cleanse','taunt','thorns','fury','furyTeam','summon','revive']);
  const ids=[...classic,...A.MONSTER_FAMILIES.flatMap(f=>f.members.map(m=>m.id)),...Object.keys(A.bosses.custom)];
  const art=Object.fromEntries(ids.map((id,portrait)=>{
    const enemy=A.ENEMIES[id];
    return [id,{family:enemy.family||'classic',row:enemy.family?enemy.index:portrait,portrait}];
  }));
  function sequence(unit,type) {
    const id=unit?.look?.enemy?unit.look.id:unit?.side==='enemy'?unit.id:null;
    if(!art[id]||(type!=='attack'&&type!=='skill')) return null;
    const enemy=A.ENEMIES[id],skill=type==='skill';
    // An echo inherits its owner's sprite, but may have a different combat role.
    const role=unit.role||enemy.role;
    const guard=skill&&enemy.steps.every(([op])=>guarding.has(op));
    const kind=guard?'guard':role==='Ranger'&&['bow','crossbow','turret'].includes(enemy.look)?
      (enemy.look==='bow'?'bow':'bolt'):role==='Ranger'&&id==='bonebow'?'bow':
      ['Mage','Support','Ranger'].includes(role)?'cast':'contact';
    const release={contact:2.25,guard:2.65,cast:2.6,bow:3.35,bolt:2.05}[kind]+(skill?.45:0);
    const flight={contact:.16,guard:.1,cast:2.1,bow:2.25,bolt:1.6}[kind];
    return {column:clips[type],kind,release,arrival:release+flight};
  }
  A.enemyMotion={clips,art,ids,sequence};
})(globalThis.ArenaParty);
