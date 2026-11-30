// Low-resolution sprites, foil wrappers and the arena renderer.
(function (A) {
  const INK='#192034',BONE='#f1dfbb',GOLD='#d4a16a';
  const SIZE=26;
  const cache=new Map();
  const image=(w,h)=>{
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    return {canvas,d:canvas.getContext('2d')};
  };
  const rect=(d,c,x,y,w,h)=>{d.fillStyle=c;d.fillRect(Math.round(x),Math.round(y),w,h);};
  const poly=(d,c,pts)=>{
    d.beginPath();
    pts.forEach(([x,y],i)=>i?d.lineTo(x,y):d.moveTo(x,y));
    d.closePath();d.fillStyle=c;d.fill();
  };
  function ink(d,color,pattern,x=0,y=0) {
    for(let row=0;row<pattern.length;row++) {
      for(let col=0;col<pattern[row].length;col++) if (pattern[row][col]==='#') rect(d,color,x+col,y+row,1,1);
    }
  }
  const masks={
    shield:['.#####.','#######','#######','#######','.#####.','..###..','...#...'],
    blade:['.....##','....##.','...##..','..##...','####...','###....','.#.....'],
    bow:['...##..','..#..#.','...#..#','...####','...#..#','..#..#.','...##..'],
    spell:['...#...','..###..','.#####.','###.###','.#####.','..###..','...#...'],
    cross:['..###..','..###..','#######','#######','#######','..###..','..###..'],
    hammer:['.#####.','#######','#######','...#...','...#...','...#...','...#...'],
    mail:['##...##','#######','#######','.#####.','.#####.','.#####.','.#####.'],
    coat:['..###..','.#####.','#######','#######','.#####.','.##.##.','##...##'],
    mantle:['.#####.','#######','##...##','#######','.#####.','..###..','...#...'],
    ring:['..###..','.#...#.','#.....#','#.....#','#.....#','.#...#.','..###..'],
    lantern:['..###..','...#...','.#####.','.##.##.','.##.##.','.#####.','..###..'],
    idol:['..###..','.#####.','.#####.','..###..','.#####.','#######','#######'],
    compass:['..###..','.#...#.','#..#..#','#.##..#','#.#...#','.#...#.','..###..'],
    chest:['.#####.','#######','#######','###.###','#######','#######','.#####.'],
    crown:['#..#..#','##.#.##','#######','.#####.','.#####.','.#####.','.......'],
    flame:['..#.#..','..###..','.#####.','###.###','###.###','#######','.#####.'],
  };
  function emblem(d,kind,color,x,y,base=1) {
    const mask=masks[kind]||masks.spell;
    const map=mask.map(row=>[...row].map(c=>c.repeat(base)).join('')).flatMap(row=>Array(base).fill(row));
    ink(d,color,map,x,y);
  }
  A.iconURL=(shape,color=BONE)=>{
    const key='icon-'+shape+color;
    if(!cache.has(key)) {
      const {canvas,d}=image(18,18);
      emblem(d,shape,INK,3,3,2);emblem(d,shape,color,2,2,2);
      cache.set(key,canvas.toDataURL());
    }
    return cache.get(key);
  };

  function fighterWeapon(d,index,color) {
    const weapon=index%10;
    if (weapon===2) {
      rect(d,INK,16,12,8,5);rect(d,GOLD,17,13,6,3);
      for(let i=0;i<3;i++) rect(d,BONE,17+2*i,13,1,1);
      return;
    }
    if (weapon===3 || weapon===7) {
      poly(d,INK,[[12,20],[19,7],[20,4],[23,4],[25,8],[23,11],[21,11],[15,22]]);
      poly(d,weapon===7?color:BONE,[[20,5],[23,5],[24,7],[23,9],[20,9]]);
      rect(d,GOLD,18,12,2,3);rect(d,BONE,21,5,2,1);
      return;
    }
    if (weapon===1 || weapon===4 || weapon===5) {
      poly(d,INK,[[15,20],[18,10],[17,7],[20,5],[24,6],[25,11],[21,13],[18,21]]);
      poly(d,BONE,weapon===1?[[19,7],[22,6],[24,7],[24,10],[22,10],[22,8],[20,9]]:
        [[19,7],[22,6],[24,7],[24,10],[22,12],[19,11]]);
      rect(d,GOLD,18,12,2,4);rect(d,color,20,8,2,1);
      return;
    }
    if (weapon===6 || weapon===8 || weapon===9) {
      poly(d,INK,[[15,15],[22,11],[25,10],[24,15],[18,18],[16,19]]);
      poly(d,BONE,[[17,15],[22,12],[24,11],[23,14],[18,16]]);
      rect(d,GOLD,16,15,2,3);
      if(weapon===9){
        poly(d,INK,[[2,20],[4,15],[7,14],[7,17],[5,21],[3,23]]);
        poly(d,BONE,[[3,20],[5,16],[6,16],[5,20],[3,22]]);
      }
      return;
    }
    poly(d,INK,[[17,15],[21,8],[24,7],[24,10],[20,16],[21,18],[20,19],[16,16]]);
    poly(d,BONE,[[18,15],[22,9],[23,8],[23,10],[20,15]]);rect(d,GOLD,17,15,4,1);
  }

  function hero(d,def) {
    const color=def.color, index=def.index||0, skin=['#e1ac86','#a87a6a','#e4ba94','#bf8a77','#855e59'][index%5];
    const cloth=['#48617c','#65536a','#536d63','#6b514e','#40546f'][index%5];
    const roles=def.role, tall=roles==='Mage'||roles==='Support';
    rect(d,INK,5,19,5,4);rect(d,INK,13,19,5,4);
    rect(d,cloth,6,17,4,5);rect(d,cloth,13,17,4,5);
    rect(d,color,6,21,3,1);rect(d,color,14,21,3,1);
    const cape=tall||index%4===2;
    poly(d,INK,cape?[[8,10],[16,10],[19,21],[4,21]]:[[8,9],[15,9],[19,18],[4,18]]);
    poly(d,cloth,cape?[[9,11],[15,11],[17,20],[6,20]]:[[8,11],[15,11],[17,17],[6,17]]);
    poly(d,color,[[8,12],[14,11],[15,15],[9,17],[7,16]]);
    rect(d,INK,8,16,7,2);rect(d,GOLD,11,16,2,2);
    rect(d,skin,16,13,3,3);rect(d,skin,5,13,3,3);
    rect(d,INK,8,4,9,9);rect(d,skin,9,6,7,5);
    rect(d,'#f9cba2',12,7,3,1);rect(d,INK,14,8,2,1);rect(d,'#976761',15,10,1,1);
    if(roles==='Tank') {
      poly(d,INK,[[7,9],[7,4],[9,2],[15,2],[17,5],[17,9],[14,8],[10,8]]);
      poly(d,color,[[8,5],[10,3],[15,3],[16,5],[16,7],[8,7]]);
      rect(d,INK,10,6,6,1);rect(d,BONE,10,4,4,1);
      if(index%3===0) {
        poly(d,INK,[[1,11],[7,10],[10,12],[9,18],[6,21],[2,19]]);
        poly(d,color,[[2,12],[7,11],[9,13],[8,18],[6,20],[3,18]]);
        rect(d,BONE,5,13,2,4);rect(d,BONE,3,15,5,1);
      } else if(index%3===1) {
        poly(d,INK,[[2,11],[7,10],[10,13],[10,17],[7,20],[3,20],[1,17],[1,14]]);
        poly(d,color,[[3,12],[7,11],[9,14],[9,17],[7,19],[3,19],[2,16],[2,14]]);
        poly(d,BONE,[[5,12],[7,15],[5,18],[3,15]]);
        rect(d,INK,5,14,1,2);
      } else {
        rect(d,INK,1,10,8,13);rect(d,color,2,11,6,11);
        rect(d,BONE,3,12,1,8);rect(d,GOLD,6,12,1,8);rect(d,INK,2,17,6,1);
      }
    } else if(roles==='Mage') {
      poly(d,INK,[[6,7],[9,3],[11,0],[15,3],[18,7]]);
      if(index%3===0) poly(d,color,[[8,6],[11,2],[13,3],[15,6]]);
      else if(index%3===1) poly(d,color,[[8,7],[10,4],[15,4],[17,7]]);
      else {
        poly(d,color,[[8,7],[9,2],[11,3],[13,1],[15,3],[17,7]]);
        rect(d,BONE,10,5,5,1);
      }
      rect(d,cloth,8,6,9,2);rect(d,GOLD,12,6,2,2);
      rect(d,INK,19,5,3,16);rect(d,GOLD,20,7,1,13);
      poly(d,color,[[20,2],[23,5],[20,8],[17,5]]);rect(d,BONE,19,4,2,2);
    } else if(roles==='Ranger') {
      poly(d,INK,[[6,8],[6,5],[10,2],[16,3],[19,7],[16,9],[14,7]]);
      poly(d,color,[[7,6],[10,3],[15,4],[17,6],[13,7],[7,7]]);
      if(index%3===1) {rect(d,BONE,6,6,11,1);rect(d,color,6,10,5,2);}
      if(index%3===2) {rect(d,INK,15,1,3,4);rect(d,GOLD,16,1,1,3);rect(d,BONE,17,3,1,2);}
      poly(d,INK,[[18,8],[21,10],[23,14],[21,19],[18,21],[18,19],[21,15],[20,12],[18,10]]);
      rect(d,GOLD,20,11,1,7);rect(d,BONE,18,13,4,1);
    } else if(roles==='Support') {
      poly(d,INK,[[7,8],[8,4],[10,2],[15,2],[18,8],[16,11],[14,7],[9,8]]);
      poly(d,color,[[8,7],[10,3],[15,3],[17,7],[13,6]]);
      rect(d,INK,19,7,3,14);rect(d,GOLD,20,9,1,11);
      rect(d,INK,17,5,7,5);rect(d,color,18,6,5,3);rect(d,BONE,20,6,1,3);
      if(index%3===1) {
        rect(d,INK,17,11,6,5);rect(d,color,18,12,4,3);rect(d,BONE,18,12,1,3);
      } else if(index%3===2) {
        rect(d,INK,16,11,7,6);rect(d,'#c69567',18,12,4,4);rect(d,BONE,19,12,1,4);
      }
    } else {
      poly(d,INK,[[7,9],[7,5],[10,3],[15,2],[18,4],[17,7],[14,7],[12,5],[10,8]]);
      poly(d,color,[[8,6],[10,4],[15,3],[17,4],[15,6],[11,6],[8,8]]);
      rect(d,color,4,8,5,2);rect(d,color,3,10,4,1);
      fighterWeapon(d,index,color);
    }
    if(index%5===1) { rect(d,INK,7,1,2,5);rect(d,color,7,1,1,3); }
    if(index%5===2) { rect(d,BONE,9,5,1,1);rect(d,cloth,6,8,2,4); }
    if(index%5===3) { rect(d,INK,14,0,3,4);rect(d,color,14,0,2,3); }
    if(index%5===4) { rect(d,BONE,8,10,3,1);rect(d,color,6,18,5,1); }
    if(index>=7) { rect(d,BONE,11,12,2,2);rect(d,GOLD,12,11,1,4); }
  }

  function enemy(d,id,def){
    const color=def.color, dog=['hound','crawler'].includes(id);
    if(dog) {
      poly(d,INK,[[0,13],[3,8],[7,6],[14,8],[17,5],[21,3],[23,8],[24,12],[21,15],[17,16],[16,22],[13,22],[13,17],[8,17],[8,22],[4,22],[4,16]]);
      poly(d,color,[[2,13],[5,9],[8,8],[14,10],[17,8],[20,6],[22,9],[23,12],[19,14],[15,14],[14,20],[13,16],[7,16],[6,20],[5,15]]);
      rect(d,'#fed184',20,9,2,1);rect(d,'#c9a595',7,9,6,1);rect(d,INK,19,12,4,1);
      return;
    }
    hero(d,{...def,index:id==='queen'?8:id==='stag'?9:7});
    if(id==='bonebow'||id==='guardian'||def.boss) {
      rect(d,INK,9,7,8,6);rect(d,'#d9c8aa',10,7,6,4);
      rect(d,INK,10,8,2,2);rect(d,INK,14,8,2,2);rect(d,'#b69d8a',12,10,2,2);
    } else { rect(d,'#f4dc82',12,8,1,1);rect(d,'#f4dc82',15,8,1,1); }
    if(id==='stag'){rect(d,'#cfc49b',6,2,2,4);rect(d,'#cfc49b',17,1,2,5);rect(d,'#cfc49b',4,1,3,2);rect(d,'#cfc49b',18,0,3,2);}
    if(id==='queen') emblem(d,'crown',GOLD,9,0);
  }

  function sprite(id,isEnemy=false,echo=false) {
    const key=[id,isEnemy,echo].join('-');
    if(!cache.has(key)){
      const {canvas,d}=image(25,24);
      const def=(isEnemy?A.ENEMIES:A.HEROES)[id];
      if(echo) {
        poly(d,INK,[[5,18],[5,10],[10,4],[16,4],[20,9],[20,17],[16,20],[12,19],[9,21]]);
        poly(d,'#67799a',[[6,17],[7,10],[11,5],[15,5],[19,9],[18,17],[15,18],[12,17],[9,19]]);
        rect(d,'#b0d7d2',12,10,2,2);rect(d,'#b0d7d2',16,10,2,2);
      } else if(isEnemy) enemy(d,id,def);
      else hero(d,def);
      cache.set(key,canvas);
    }
    return cache.get(key);
  }
  A.heroURL=(id,isEnemy=false)=>{
    const key='portrait-'+id+'-'+isEnemy;
    if(!cache.has(key)) cache.set(key,sprite(id,isEnemy).toDataURL());
    return cache.get(key);
  };
  A.gearURL=(id)=>{
    const key='gear-'+id, g=A.GEAR[id], mark=Number(id.split('_')[1]);
    if(!cache.has(key)){
      const {canvas,d}=image(22,22), color=A.RARITIES[g.rarity].color;
      emblem(d,g.icon,INK,5,5,2);emblem(d,g.icon,color,4,4,2);
      const icon=['shield','flame','bow','cross','spell','blade','spell','compass','crown','lantern'][mark];
      emblem(d,icon,'#1a2d39',15,15);emblem(d,icon,['#c2b8a4','#e6a071','#bad795','#a6ced4','#a5caa1','#d29aac','#caa0df','#a2ceed','#edd397','#d6a4db'][mark],14,14);
      cache.set(key,canvas.toDataURL());
    }
    return cache.get(key);
  };
  A.packURL=(id)=>{
    const key='pack-'+id, pack=A.PACKS[id];
    if(!cache.has(key)){
      const {canvas,d}=image(48,72);
      rect(d,INK,3,2,42,69);rect(d,'#253641',5,4,38,65);
      rect(d,pack.color,6,6,36,61);rect(d,'#2d414d',8,9,32,54);
      rect(d,'#526473',10,10,2,52);rect(d,'#162837',37,10,3,52);
      poly(d,pack.color,[[8,23],[24,11],[40,23],[40,44],[24,55],[8,44]]);
      poly(d,'#253b50',[[11,24],[24,15],[37,24],[37,42],[24,51],[11,42]]);
      emblem(d,pack.shape,pack.light,14,23,3);
      rect(d,pack.light,7,7,34,2);rect(d,pack.light,7,63,34,2);
      rect(d,pack.color,12,56,24,1);rect(d,pack.light,14,58,20,1);
      for(let x=5;x<44;x+=4){
        rect(d,pack.light,x,3,2,3);rect(d,pack.light,x,66,2,3);
        d.clearRect(x,0,2,2);d.clearRect(x,70,2,2);
      }
      d.clearRect(3,2,2,2);d.clearRect(43,2,2,2);
      cache.set(key,canvas.toDataURL());
    }
    return cache.get(key);
  };

  const skins=[
    ['#263747','#30414e','#364a58','#3e5960'],['#28394a','#294551','#365462','#536666'],
    ['#34354a','#3d4257','#484b63','#625269'],['#253a42','#29474d','#3d554f','#697463'],
    ['#383745','#3f4754','#525765','#6d6162'],['#263948','#2e4956','#415763','#596a6a'],
  ];
  function tileCenter(pos){return [pos.x*SIZE+SIZE/2,pos.y*SIZE+SIZE/2];}
  function floor(board,prepare) {
    const cacheKey='floor-'+board.layout+'-'+prepare;
    if(cache.has(cacheKey)) return cache.get(cacheKey);
    const {canvas,d}=image(A.W*SIZE,A.H*SIZE),palette=skins[board.layout];
    const rand=A.rng(541+board.layout);
    for(let y=0;y<A.H;y++) for(let x=0;x<A.W;x++){
      const at=A.tileKey(x,y),px=x*SIZE,py=y*SIZE,wall=board.walls.has(at);
      if(x===0||y===0||x===A.W-1||y===A.H-1) {
        rect(d,'#151f2d',px,py,SIZE,SIZE);rect(d,palette[2],px+2,py+3,SIZE-4,SIZE-7);
        rect(d,palette[3],px+3,py+3,SIZE-6,2);rect(d,'#253444',px+3,py+SIZE-8,SIZE-6,3);
        rect(d,palette[1],px+2,py+12,SIZE-4,1);
        rect(d,'#212f3d',px+((y+x)%2?9:17),py+5,1,7);
        rect(d,'#212f3d',px+((y+x)%2?17:9),py+14,1,5);
        if((x*13+y*9)%7===2)rect(d,'#556d5b',px+3,py+14,5,2);
      } else {
        rect(d,'#24313e',px,py,SIZE,SIZE);
        rect(d,palette[(x*7+y*13)%3],px+1,py+1,SIZE-1,SIZE-1);
        if(rand()>.48) {
          const u=4+Math.floor(rand()*11),v=4+Math.floor(rand()*13);
          rect(d,palette[3],px+u,py+v,4,1);rect(d,palette[0],px+u+3,py+v+1,3,1);
        }
        if(wall) {
          rect(d,'#1c2d38',px+2,py+7,23,18);rect(d,'#131e2d',px+1,py+12,23,11);
          rect(d,palette[3],px+2,py+1,21,14);rect(d,palette[2],px+4,py+4,18,9);
          rect(d,'#83908b',px+3,py+2,18,1);rect(d,palette[0],px+13,py+12,7,2);
        } else if(board.hazards.has(at)) {
          rect(d,'#504247',px+2,py+2,SIZE-3,SIZE-3);
          for(let i=0;i<3;i++) {
            rect(d,'#856251',px+4+i*6,py+5+i%2*3,2,14);
            rect(d,'#d3926b',px+5+i*6,py+7+i%2*3,1,10);
          }
        } else if(prepare&&x<=4) {
          rect(d,'#7c9a8f',px+2,py+2,SIZE-3,1);rect(d,'#7c9a8f',px+2,py+2,1,SIZE-3);
          rect(d,'#617e79',px+2,py+SIZE-2,SIZE-3,1);rect(d,'#617e79',px+SIZE-2,py+2,1,SIZE-3);
        }
      }
    }
    for(const [x,y] of [[0,2],[0,8],[16,2],[16,8]]) {
      const [cx,cy]=tileCenter({x,y});
      rect(d,'#332b32',cx-4,cy,8,7);
      rect(d,'#b47554',cx-3,cy-1,6,4);rect(d,'#e1a877',cx-2,cy-4,4,5);
      rect(d,'#fbdea3',cx-1,cy-5,2,5);
    }
    cache.set(cacheKey,canvas);
    return canvas;
  }

  const flashColor={heal:'#b4d485',block:'#9bcad8',status:'#d4b7dd',hit:'#e28e73',attack:'#eed3a4',skill:'#ead1ed',phase:'#ecb78a'};
  A.drawArena=(canvas,board,now,next,fraction,effects,prepare=false,selected=null)=>{
    const d=canvas.getContext('2d');
    d.imageSmoothingEnabled=false;
    d.drawImage(floor(board,prepare),0,0);
    const sample=now.units.filter(u=>u.hp>0).map(u=>{
      const dest=next?.units.find(v=>v.uid===u.uid)||u;
      const [x,y]=tileCenter({x:u.x+(dest.x-u.x)*fraction,y:u.y+(dest.y-u.y)*fraction});
      return {...u,cx:x,cy:y};
    }).sort((a,b)=>a.cy-b.cy);
    for(const u of sample) {
      const x=u.cx,y=u.cy;
      rect(d,u.side==='party'?'#94bbaa':'#cb8b76',x-9,y+7,18,5);
      rect(d,'#1b2d3b',x-8,y+7,16,4);
      if(selected===u.id&&u.side==='party') { rect(d,'#f1d7a5',x-10,y+9,20,1);rect(d,'#f1d7a5',x-10,y+6,20,1); }
      const bmp=sprite(u.id,u.side==='enemy',u.echo);
      const big=u.boss?31:23;
      d.drawImage(bmp,Math.round(x-big/2),Math.round(y-big+9),big,big);
      rect(d,'#131f2d',x-10,y-19,20,4);
      rect(d,u.side==='party'?'#b4cc9d':'#d88f76',x-9,y-18,Math.max(1,Math.floor(18*u.hp/u.max)),2);
      if(u.shield>0) rect(d,'#9ac9db',x-9,y-15,Math.min(18,Math.ceil(18*u.shield/u.max)),1);
      if(u.status.length) rect(d,'#d7c0d2',x-10,y-12,Math.min(u.status.length,6)*2,1);
    }
    for(const fx of effects) {
      const {event:e,age}=fx;
      const from=sample.find(u=>u.uid===e.from),to=sample.find(u=>u.uid===e.to) || now.units.find(u=>u.uid===e.to);
      if(!to) continue;
      const [x,y]=to.cx==null?tileCenter(to):[to.cx,to.cy];
      const color=flashColor[e.type]||BONE;
      if((e.type==='attack'||e.type==='skill')&&from&&age<3){
        const point=Math.min(1,(age+1)/3);
        for(let i=0;i<4;i++) rect(d,color,from.cx+(x-from.cx)*point-i*2,from.cy-4+(y-from.cy)*point,2,2);
      }
      if(e.type==='hit'||e.type==='heal'||e.type==='block') {
        if(age<4) for(let i=0;i<6;i++) rect(d,color,x+Math.cos(i)*age*3,y-4+Math.sin(i)*age*3,2,2);
        if(e.n||e.blocked) {
          const text=e.type==='hit'?(e.n?'-'+e.n:'Guard'):'+'+e.n;
          d.font='bold 8px monospace';d.textAlign='center';d.fillStyle=INK;d.fillText(text,x+1,y-20-age+1);
          d.fillStyle=color;d.fillText(text,x,y-20-age);
        }
      }
    }
  };
  A.ARENA_SIZE={width:A.W*SIZE,height:A.H*SIZE,tile:SIZE};
})(globalThis.ArenaParty ||= {});
