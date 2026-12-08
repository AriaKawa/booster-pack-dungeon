// Pixel atlas loading and indexing. Atlas cells are packed by tools/compile-arena-art.py.
(function (A) {
  const url='assets/arena/';
  const sheets={
    Tank:[5,56,58], Fighter:[5,56,58], Ranger:[5,56,58], Mage:[5,56,58], Support:[5,56,58],
    Legends:[3,56,58], enemies:[3,58,58], gear:[10,36,36], packs:[2,48,72],
    ui:[4,26,26], hud:[4,26,26], effects:[4,48,48],
  };
  const motionSheets=['Tank','Fighter','Ranger','Mage','Support','Legends','enemies'];
  const actorRevision='soft-outlines1',motionRevision='compact-run1';
  const images={},urls=new Map();
  const indices=(names)=>Object.fromEntries(names.split(' ').map((name,i)=>[name,i]));
  const icons=indices('shield blade bow spell cross hammer mail coat mantle ring lantern idol compass chest crown flame');
  const hud=indices('gold shard sound muted pack cards cache skirmish elite camp shrine boss tonic barrier speed heart');
  const effects=indices('slash arrow fire lightning guard heal poison impact frost summon burst rune');
  const combatEffects=indices('bolt ember ice lightning arcane mend ward venom');
  const covers=[...new Set(A.ARENAS.flatMap(room=>room.cover.map(([, ,art])=>art)))];
  const enemies=Object.keys(A.ENEMIES).filter(id=>!A.ENEMIES[id].family);
  const monsterCell=A.locomotion.cell;
  const enemyLoads=new Map();
  let encounterAtlases=new Set();
  const requiredEnemyAtlases=ids=>new Set(['classic', ...ids.map(id=>A.enemyMotion.art[id].family)]);
  const enemySheet=family=>'monster-'+family;
  const packs=['vanguard','arcana','wilds','armory'];

  let animationLoad=null, animationsReady=false, bowTips=null;
  const bowColumns=17, bowRows=45;
  const actionTips={};
  const gaitColumn=motion=>Math.min(A.choreo.gaits-1,Math.ceil(Math.min(16,motion.column)/2));
  function readGripSheet(image,columns,rows) {
    const canvas=document.createElement('canvas');
    canvas.width=columns;canvas.height=rows;
    const context=canvas.getContext('2d');
    const top=rows*A.locomotion.cell;
    context.drawImage(image,0,top,columns,rows,0,0,columns,rows);
    return context.getImageData(0,0,columns,rows).data;
  }
  const loadSheet=([name,file])=>new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>{images[name]=image;resolve();};
    image.onerror=()=>reject(new Error('Could not load '+name+' art.'));
    image.src=url+file;
  });

  A.media={
    load(progress) {
      const requests=Object.keys(sheets).map(name=>{
        const revision=motionSheets.includes(name)||name==='gear'?'?v='+actorRevision:'';
        return [name,name.toLowerCase()+'.png'+revision];
      });
      requests.push(['monsterPortraits','enemy-motion/portraits.webp?v=painted3']);
      let loaded=0;
      progress?.(loaded,requests.length);
      return Promise.all(requests.map(request=>loadSheet(request).then(()=>{
        loaded++;
        progress?.(loaded,requests.length);
      })));
    },
    animationsReady:()=>animationsReady,
    enemyArtReady(ids) {
      return [...requiredEnemyAtlases(ids)].every(family=>images[enemySheet(family)]);
    },
    loadEnemyArt(ids) {
      encounterAtlases=requiredEnemyAtlases(ids);
      for(const key of Object.keys(images)) {
        if(key.startsWith('monster-')&&!encounterAtlases.has(key.slice(8))) delete images[key];
      }
      const requests=[...encounterAtlases].map(family=>{
        const sheet=enemySheet(family);
        if(images[sheet]) return;
        if(!enemyLoads.has(family)) {
          const promise=loadSheet([sheet,'enemy-motion/'+family+'.webp?v='+(['bones','classic'].includes(family)?'gen1':'painted3')]).finally(()=>{
            enemyLoads.delete(family);
            if(!encounterAtlases.has(family)) delete images[sheet];
          });
          enemyLoads.set(family,promise);
        }
        return enemyLoads.get(family);
      });
      return Promise.all(requests);
    },
    loadAnimations() {
      if(!animationLoad) {
        const requests=motionSheets.filter(name=>name!=='enemies').map(name=>[name+'Motion',name.toLowerCase()+'-motion.webp?v='+motionRevision]);
        const actionSheets=Object.entries(A.choreo.sheets);
        for(const [name,sheet] of actionSheets) requests.push([name+'Action',sheet.file+'?v='+motionRevision]);
        requests.push(['crossbowCarry','crossbow-carry.webp?v='+motionRevision]);
        requests.push(['bowMotion','bow-motion.webp?v='+motionRevision],['combatEffects','combat-effects.png?v='+actorRevision]);
        for(const {id} of A.ARENAS) requests.push([id,'rooms/'+id+'.webp?v=painted1']);
        requests.push(['covers','rooms/cover.webp?v=painted1']);
        animationLoad=Promise.all(requests.map(loadSheet)).then(()=>{
          bowTips=readGripSheet(images.bowMotion,bowColumns,bowRows);
          for(const [name,sheet] of actionSheets)
            actionTips[name]=readGripSheet(images[name+'Action'],A.choreo.gaits,sheet.rows);
          animationsReady=true;
        }).catch(error=>{
          animationLoad=null;
          throw error;
        });
      }
      return animationLoad;
    },
    draw(context,sheet,index,x,y,width,height) {
      const [cols,w,h]=sheets[sheet];
      context.drawImage(images[sheet],(index%cols)*w,Math.floor(index/cols)*h,w,h,x,y,width,height);
    },
    terrain(context,name,x,y,width,height) { context.drawImage(images[name],x,y,width,height); },
    cover(context,name,x,y) {
      const index=covers.indexOf(name);
      context.drawImage(images.covers,index*38,0,38,34,x-19,y-20,38,34);
    },
    effect(context,name,x,y,width,height) { this.draw(context,'effects',effects[name]??effects.impact,x,y,width,height); },
    hasEffect(name) { return Object.hasOwn(effects,name); },
    combatEffect(context,name,x,y,width,height) {
      context.drawImage(images.combatEffects,combatEffects[name]*16,0,16,12,x,y,width,height);
    },
    // A sprite is an enemy id, a hero id, or a creature look {id, sheet, cell} from A.CREATURES.
    place(id,enemy) {
      if(enemy) return A.ENEMIES[id]?['enemies',enemies.indexOf(id)]:null;
      const def=A.HEROES[id]||Object.values(A.CREATURES).map(c=>c.look).find(look=>look.id===id&&look.sheet);
      if(!def) return null;
      return def.sheet?[def.sheet,def.cell]:[def.role,def.index];
    },
    monster(context,id,motion,column,x,y,width,height) {
      const {family,row}=A.enemyMotion.art[id];
      const atlas=images[enemySheet(family)],sourceY=(row*5+motion.view)*monsterCell;
      context.drawImage(atlas,column*monsterCell,sourceY,monsterCell,monsterCell,x,y,width,height);
      const clips=A.enemyMotion.clips;
      // Blend footwork into backpedalling bow and crossbow shots. Other attack cels keep
      // their full silhouette, including lowered weapons, shields and robes.
      const enemy=A.ENEMIES[id];
      const legs=id==='bonebow'||(enemy.role==='Ranger'&&['bow','crossbow'].includes(enemy.look)&&
        ['goblins','bones','fungi'].includes(family));
      if(legs && motion.column>0 && motion.column<=16 && column>=clips.attack && column<clips.hurt) {
        const seam=43,left=15,right=45;
        const sx=x+width*left/monsterCell,sy=y+height*seam/monsterCell;
        const w=width*(right-left)/monsterCell,h=height*(monsterCell-seam)/monsterCell;
        context.clearRect(sx,sy,w,h);
        context.drawImage(atlas,motion.column*monsterCell+left,sourceY+seam,right-left,monsterCell-seam,sx,sy,w,h);
      }
    },
    monsterTip(id,view,column) {
      const {family,row}=A.enemyMotion.art[id],atlas=images[enemySheet(family)];
      const key='tip-'+family;
      if(!images[key]) {
        const canvas=document.createElement('canvas');
        canvas.width=atlas.width;
        canvas.height=1;
        const context=canvas.getContext('2d');
        context.drawImage(atlas,0,atlas.height-1,atlas.width,1,0,0,atlas.width,1);
        images[key]=context.getImageData(0,0,atlas.width,1).data;
      }
      const i=((row*5+view)*A.enemyMotion.clips.columns+column)*4;
      return {x:images[key][i],y:images[key][i+1]};
    },
    locomote(context,id,enemy,motion,x,y,width,height,pose=null) {
      if(enemy&&A.enemyMotion.art[id]) {
        this.monster(context,id,motion,pose??motion.column,x,y,width,height);
        return;
      }
      const spot=this.place(id,enemy);
      if(!spot) return;
      const [name,index]=spot;
      const cell=A.locomotion.cell;
      const crossbow=id==='pike'?0:id==='shell'?1:null;
      const reskin=crossbow!=null&&images.crossbowCarry;
      const atlas=reskin?images.crossbowCarry:images[name+'Motion'];
      const row=reskin?crossbow:index;
      context.drawImage(atlas,motion.column*cell,(row*5+motion.view)*cell,cell,cell,x,y,width,height);
    },
    actionPose(context,clip,motion,phase,x,y,size) {
      const cell=A.locomotion.cell, gaits=A.choreo.gaits;
      context.drawImage(images[clip.sheet+'Action'],(phase*gaits+gaitColumn(motion))*cell,
        (clip.row*5+motion.view)*cell,cell,cell,x,y,size,size);
    },
    actionTip(clip,motion) {
      const i=((clip.row*5+motion.view)*A.choreo.gaits+gaitColumn(motion))*4;
      const tip=actionTips[clip.sheet];
      return {x:tip[i],y:tip[i+1]};
    },
    bowPose(context, row, motion, phase, x, y, size) {
      const cell=A.locomotion.cell;
      context.drawImage(images.bowMotion,(phase*bowColumns+Math.min(bowColumns-1,motion.column))*cell,
        (row*5+motion.view)*cell,cell,cell,x,y,size,size);
    },
    bowTip(row,motion) {
      const i=((row*5+motion.view)*bowColumns+Math.min(bowColumns-1,motion.column))*4;
      return {x:bowTips[i],y:bowTips[i+1]};
    },
    url(sheet,index) {
      const key=sheet+':'+index;
      if(urls.has(key)) return urls.get(key);
      // Cells are enlarged by a whole number with hard pixels; the browser then fits that smoothly to any
      // display size, so portraits and icons stay crisp at uneven sizes instead of dropping or doubling pixels.
      const [,w,h]=sheets[sheet],canvas=document.createElement('canvas');
      const up=Math.min(8,Math.max(4,Math.ceil(3*(window.devicePixelRatio||1))));
      canvas.width=w*up;canvas.height=h*up;
      const context=canvas.getContext('2d');
      context.imageSmoothingEnabled=false;
      this.draw(context,sheet,index,0,0,w*up,h*up);
      const src=canvas.toDataURL();
      urls.set(key,src);
      return src;
    },
    atlasCell(sheet,index) {
      const [columns,,cellHeight]=sheets[sheet], image=images[sheet];
      return {src:image.src,columns,rows:image.naturalHeight/cellHeight,column:index%columns,row:Math.floor(index/columns)};
    },
    heroCell(id) { return this.atlasCell(...this.place(id,false)); },
    classicEnemyCell(id) { return this.atlasCell(...this.place(id,true)); },
    iconCell(name) { return Object.hasOwn(hud,name)?this.atlasCell('hud',hud[name]):this.atlasCell('ui',icons[name]??icons.spell); },
    iconURL(name) { return Object.hasOwn(hud,name)?this.url('hud',hud[name]):this.url('ui',icons[name]??icons.spell); },
    heroURL(id,enemy) {
      const def=enemy?A.ENEMIES[id]:null;
      if(def?.family||(enemy&&id==='bonebow')) {
        const key='monster:'+id;
        if(urls.has(key)) return urls.get(key);
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=monsterCell*3;
        const context=canvas.getContext('2d');
        context.imageSmoothingEnabled=false;
        const index=A.enemyMotion.art[id].portrait;
        context.drawImage(images.monsterPortraits,(index%11)*monsterCell,Math.floor(index/11)*monsterCell,
          monsterCell,monsterCell,0,0,canvas.width,canvas.height);
        const src=canvas.toDataURL();
        urls.set(key,src);
        return src;
      }
      const [sheet,index]=this.place(id,enemy);
      return this.url(sheet,index);
    },
    gearURL(id) {
      const [base,affix]=id.slice(1).split('_').map(Number);
      return this.url('gear',base*10+affix);
    },
    gearAtlas() {
      const [columns,,height]=sheets.gear;
      return {src:images.gear.src,columns,rows:images.gear.naturalHeight/height};
    },
    packURL(id) { return (A.PACKS[id]||A.STARTER_PACKS[id])?.art||this.url('packs',packs.indexOf(id)); },
  };
})(globalThis.ArenaParty);
