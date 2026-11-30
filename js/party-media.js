// Pixel atlas loading and indexing. Atlas cells are packed by tools/compile-arena-art.py.
(function (A) {
  const url='assets/arena/';
  const sheets={
    Tank:[5,56,58], Fighter:[5,56,58], Ranger:[5,56,58], Mage:[5,56,58], Support:[5,56,58],
    enemies:[3,58,58], gear:[10,36,36], packs:[2,48,72],
    ui:[4,26,26], hud:[4,26,26], effects:[4,48,48],
  };
  const motionSheets=['Tank','Fighter','Ranger','Mage','Support','enemies'];
  const images={},urls=new Map();
  const indices=(names)=>Object.fromEntries(names.split(' ').map((name,i)=>[name,i]));
  const icons=indices('shield blade bow spell cross hammer mail coat mantle ring lantern idol compass chest crown flame');
  const hud=indices('gold shard sound muted pack cards cache skirmish elite camp shrine boss tonic barrier speed heart');
  const effects=indices('slash arrow fire lightning guard heal poison impact frost summon burst rune');
  const enemies=Object.keys(A.ENEMIES);
  const packs=Object.keys(A.PACKS);

  let animationLoad=null, animationsReady=false;
  const loadSheet=([name,file])=>new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>{images[name]=image;resolve();};
    image.onerror=()=>reject(new Error('Could not load '+name+' art.'));
    image.src=url+file;
  });

  A.media={
    load() {
      return Promise.all(Object.keys(sheets).map(name=>loadSheet([name,name.toLowerCase()+'.png'])));
    },
    animationsReady:()=>animationsReady,
    loadAnimations() {
      if(!animationLoad) {
        const requests=motionSheets.map(name=>[name+'Motion',name.toLowerCase()+'-motion.webp?v=open-arena1']);
        requests.push(['court','painted-court.webp'],['pillar','painted-pillar.webp'],['fissure','painted-fissure.webp']);
        animationLoad=Promise.all(requests.map(loadSheet)).then(()=>{animationsReady=true;}).catch(error=>{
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
    effect(context,name,x,y,width,height) { this.draw(context,'effects',effects[name]??effects.impact,x,y,width,height); },
    hasEffect(name) { return Object.hasOwn(effects,name); },
    locomote(context,id,enemy,motion,x,y,width,height) {
      const def=enemy?A.ENEMIES[id]:A.HEROES[id];
      if(!def) return;
      const name=enemy?'enemies':def.role,index=enemy?enemies.indexOf(id):def.index;
      const cell=A.locomotion.cell;
      context.drawImage(images[name+'Motion'],motion.column*cell,(index*5+motion.view)*cell,cell,cell,x,y,width,height);
    },
    url(sheet,index) {
      const key=sheet+':'+index;
      if(urls.has(key)) return urls.get(key);
      const [,w,h]=sheets[sheet],canvas=document.createElement('canvas');
      canvas.width=w;canvas.height=h;
      this.draw(canvas.getContext('2d'),sheet,index,0,0,w,h);
      const src=canvas.toDataURL();
      urls.set(key,src);
      return src;
    },
    iconURL(name) { return Object.hasOwn(hud,name)?this.url('hud',hud[name]):this.url('ui',icons[name]??icons.spell); },
    heroURL(id,enemy) {
      const def=enemy?A.ENEMIES[id]:A.HEROES[id];
      return this.url(enemy?'enemies':def.role,enemy?enemies.indexOf(id):def.index);
    },
    gearURL(id) {
      const [base,affix]=id.slice(1).split('_').map(Number);
      return this.url('gear',base*10+affix);
    },
    packURL(id) { return this.url('packs',packs.indexOf(id)); },
  };
})(globalThis.ArenaParty);
