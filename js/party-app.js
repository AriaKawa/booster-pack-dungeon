// Screens and input for Booster Pack Dungeon's party campaign.
(function (A, B) {
  const p=A.load(), root=document.getElementById('game'), dialog=document.getElementById('dialog');
  const campDialog=document.getElementById('camp-starter-dialog');
  let campDialogTrigger=null;
  let campOverlayRequest=0;
  const campDialogModes=['camp-upgrades','camp-packs','camp-armory','unit-upgrades'];
  const campOverlayImages=new Map();
  const campFrameURL='assets/open-trail/camp-starter-frame.webp';
  const campPacksURL='assets/ui/packs-tent.webp';
  const gearSilhouettesURL='assets/arena/gear-silhouettes.webp';
  const campUpgradesURL='assets/ui/camp-tree-dusk.webp';
  const difficultyBackdropURL='assets/ui/management-chapel.webp';
  const routeInkSymbolsURL='assets/ui/route-ink-symbols.webp';
  const routeArtURLs=['assets/ui/route-table-scroll.webp','assets/ui/map-icons.png',routeInkSymbolsURL];
  const difficultyOpponents=['guardian','knight','stag'];
  const state={screen:'hub',role:'All',owned:true,slot:0,partyPick:null,addSlot:false,gearHero:p.run?p.party[0]:A.selectedStarter(p),skillHero:p.party[0],gearSlot:'All',gearOwned:true,
    family:A.MONSTER_FAMILIES[0].id,pack:null,packReturn:'packs',selected:p.party[0],battle:null,scroll:0};
  const sfx=B.sfx;
  let screenVersion=0,arenaObserver=null,cancelLoadoutDrag=null,cancelCampIdle=null;
  const syncCampVisibility=()=>{
    root.toggleAttribute('data-camp-hidden',document.hidden);
    if(state.battle){state.battle.last=0;state.battle.wake?.();}
  };
  document.addEventListener('visibilitychange',syncCampVisibility);
  syncCampVisibility();
  const tip=document.createElement('div');
  tip.id='party-tooltip';tip.setAttribute('role','tooltip');tip.hidden=true;
  document.body.append(tip);
  let tipTarget=null;
  const html=(value)=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon=(shape,cls='icon')=>`<img class="${cls}" src="${A.iconURL(shape)}" alt="">`;
  const atlasThumb=({src,columns,rows,column,row},cls)=>`<span class="${cls}" aria-hidden="true" style="background-image:url('${html(src)}');background-size:${columns*100}% ${rows*100}%;background-position:${column*100/Math.max(1,columns-1)}% ${row*100/Math.max(1,rows-1)}%"></span>`;
  const roleIcon=(role)=>icon(A.ROLES[role].mark);
  const sprite=(id,enemy=false,cls='sprite')=>`<img class="${cls}" src="${A.heroURL(id,enemy)}" alt="">`;
  const attr=(value)=>html(value);
  const totals=(item)=>Object.keys(item).length;
  const rarity=(n)=>`style="--rarity:${A.RARITIES[n].color}"`;
  const currency=(name,value,cls)=>`<span class="${cls}" title="${name}">${icon(name==='Gold'?'gold':'shard','icon inline-icon')} <b>${value}</b></span>`;
  const permanentPacks=Object.values(A.PACKS).filter(pack=>pack.starter);
  const cue=(name,variant)=>sfx.play(name,variant);
  const save=()=>A.save(p);
  const button=(action,label,extra='',opts='')=>`<button type="button" class="button ${extra}" data-act="${action}" ${opts}>${label}</button>`;
  const heading=(title,sub)=>`<header class="page-heading"><h1>${title}</h1>${sub?`<p>${sub}</p>`:''}</header>`;
  const badge=(text,cls='')=>`<span class="tag ${cls}">${text}</span>`;
  const med=(glyph)=>`<span class="medallion">${icon(glyph)}</span>`;
  const flash=(msg,bad=false)=>{
    const host=document.getElementById('notices'), node=document.createElement('div');
    node.className='notice'+(bad?' bad':'');node.textContent=msg;host.replaceChildren(node);
    setTimeout(()=>node.remove(),2300);
  };
  function music() {
    if(!sfx.ctx()) return;
    const tracks={hub:'title',difficulty:'title',packs:'hub',merchant:'hub',party:'hub',opening:'hub',starterDraft:'hub',combatReward:'dungeon',roster:'hub',gear:'hub',talents:'hub',relics:'hub',
      map:'dungeon',prepare:'dungeon',event:'dungeon',dungeonShop:'hub',reward:'dungeon',loss:'dungeon',retry:'dungeon',battle:p.run?.selected?.type==='boss'?'boss':'battle',end:p.run?.won?'hub':null};
    B.music.play(p.settings.music && !p.settings.muted ? tracks[state.screen]||null : null);
  }
  function awake(event) { if(event.isTrusted && sfx.unlock()) music(); }
  document.addEventListener('pointerdown',awake,true);
  document.addEventListener('click',awake,true);
  document.addEventListener('keydown',event=>{
    if(!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && (event.key.length===1 || event.key==='Enter')) awake(event);
    if(event.key.toLowerCase()==='m' && !event.ctrlKey && !event.metaKey && event.target.tagName!=='SELECT') { event.preventDefault(); changeSound(); }
  },true);

  B.makeRng=A.rng;
  B.art={packURL:A.packURL};
  B.UI={state:{P:p,screen:'hub'},rectInStage:el=> {
    const r=el.getBoundingClientRect();
    return {x:r.left,y:r.top,w:r.width,h:r.height};
  }, burst(x,y,colors,count,{spread=100,size=4,speed=3}={}){
    if(matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const host=document.getElementById('particles');
    const fragment=document.createDocumentFragment(),dots=[];
    for(let i=0;i<Math.min(28,count);i++){
      const el=document.createElement('i'),angle=Math.random()*Math.PI*2;
      const length=spread*(.24+Math.random()*.76),duration=350+speed*52+Math.random()*160;
      el.style.cssText=`left:${x}px;top:${y}px;--color:${colors[i%colors.length]};`+
        `--dx:${Math.cos(angle)*length}px;--dy:${Math.sin(angle)*length*.74}px;--time:${duration}ms;--size:${1+Math.floor(Math.random()*size)}px`;
      dots.push(el);fragment.append(el);
    }
    host.append(fragment);
    setTimeout(()=>dots.forEach(el=>el.remove()),850);
  }};
  sfx.muted=p.settings.muted;

  const partyPoints=()=>p.party.reduce((n,id)=>n+A.heroProgress(p,id).points,0);
  const soundLabel=(asText=false)=>asText?(p.settings.muted?'Sound off':'Sound on'):
    icon(p.settings.muted?'muted':'sound','icon inline-icon');
  function livesBadge(extra='') {
    if(!p.run) return '';
    const left=A.lives(p.run),label=left+' of '+A.MAX_LIVES+' lives remaining';
    return `<span class="run-lives ${extra}" role="img" aria-label="${label}" title="${label}">${
      Array.from({length:A.MAX_LIVES},(_,i)=>icon('heart','icon life-heart'+(i>=left?' spent':''))).join('')}</span>`;
  }
  function top(title,back='hub',withParty=false) {
    const level=A.level(p), map=state.screen==='map';
    return `<header class="top">
      ${back===null?'':back==='expedition'?button('delve','‹ Expedition','small'):button('go','‹ Camp','small','data-to="hub"')}${title?'<strong>'+html(title)+'</strong>':''}
      ${withParty?button('go','Party'+(partyPoints()?'<i class="skill-notice">'+partyPoints()+'</i>':''),'small party-jump','data-to="party" aria-label="Manage party"'):''}
      <div class="currencies">${livesBadge()}<span title="Player level">Lv <b>${level}</b></span>${currency('Gold',p.gold,'gold')}${currency('Shards',p.shards,'shards')}</div>
      ${button('sound',soundLabel(map),'small audio',`${map?'data-sound-text ':''}aria-label="${p.settings.muted?'Enable sound':'Mute sound'}" title="Mute (M)"`)}
    </header>`;
  }
  const acquired=(kind,id)=>!!p.acquired[kind][id];
  const tipAttrs=(name,description='',fresh=false)=>{
    const detail=fresh?'New this round'+(description?' · '+description:''):description;
    return 'aria-label="'+attr(name)+'" data-tip="'+attr(name)+'" data-explain="'+attr(detail)+'"'+(fresh?' data-acquired="true"':'');
  };
  const symbol=(action,glyph,name,description='',extra='',attrs='')=>
    button(action,icon(glyph),'manage-icon '+extra,tipAttrs(name,description)+' '+attrs);
  const managementTabs={roster:'collection',gear:'collection',bestiary:'collection',packs:'packs',party:'party',talents:'upgrade',
    relics:'relics'};
  const currentTab=name=>Object.hasOwn(managementTabs,name)?managementTabs[name]:null;
  const packShopRoute=name=>name==='merchant'||(name==='dungeonShop'&&!!A.shopStock(p))||!!currentTab(name);
  function partyStrip() {
    return '<div class="manage-party" aria-label="Active party">'+p.party.map((id,i)=>{
      const hero=A.HEROES[id],g=A.heroProgress(p,id),member=p.run?.party[i];
      const cap=member?A.runMaxHP(p.run,member):0;
      const label=hero.role+' · Level '+g.level+(member?' · '+member.hp+'/'+cap+' HP':'')+
        (g.points?' · '+g.points+' skill '+(g.points===1?'point':'points'):'');
      const selected=state.skillHero===id;
      const portrait=sprite(id)+(g.points?'<i class="manage-skill-pip" aria-hidden="true"></i>':'');
      return button('pickManagementHero',portrait,'manage-icon manage-hero '+(selected?'current':''),
        tipAttrs(hero.name,label,acquired('hero',id))+' data-id="'+id+'" data-i="'+i+'" aria-pressed="'+selected+'"');
    }).join('')+'</div>';
  }
  function pointsBadge() {
    const id=state.skillHero,hero=A.HEROES[id],g=A.heroProgress(p,id);
    const detail=g.next?'Level '+g.level+' · '+g.xp+'/'+g.next+' XP':'Level '+g.level+' · max';
    return `<button type="button" class="points-badge ${g.points?'ready':''}" data-act="skillHero" data-id="${id}" ${tipAttrs(hero.name,detail)}>
      ${sprite(id,false,'points-sprite')}<span><b>${g.points}</b><small>${g.points===1?'upgrade point':'upgrade points'}</small></span></button>`;
  }
  // Collection tabs swap the shop for the party, shown large so a recruit can be dropped into a slot.
  function partyColumn(section) {
    const starterArmory=section==='gear'&&!p.run;
    const starter=starterArmory?A.selectedStarter(p):null;
    const ids=starterArmory?[state.gearHero].filter(id=>id!==starter):p.party;
    const help=section==='bestiary'||starterArmory?'':'<p>Pick a slot, then a recruit.</p>';
    const heading=starterArmory?'':'<div class="party-column-head"><h2>Party</h2>'+help+'</div>';
    return heading+'<div class="party-column">'+
      (starterArmory?starterSlot(starter):'')+ids.map(id=>{
      const i=p.party.indexOf(id);
      const hero=A.HEROES[id],g=A.heroProgress(p,id);
      const selected=section==='gear'?state.gearHero===id:state.slot===i;
      return `<button type="button" class="party-slot ${selected?'current':''}" data-act="pickManagementHero" data-id="${id}" data-i="${i}" aria-pressed="${selected}" ${rarity(hero.rarity)}>
        ${sprite(id,false,'party-slot-sprite')}<span><b>${html(hero.name)}</b><small>${hero.role} · Lv ${g.level}</small>
        ${g.points?`<em class="party-slot-points">${plural(g.points,'point')}</em>`:''}</span></button>`;
    }).join('')+'</div>';
  }
  const partyBackdrops=['chapel','forge','cistern','archive'];
  function managementScene() {
    const run=p.run;
    // The final reward retains the boss floor's backdrop after the floor counter advances.
    const floor=run?Math.min(run.floor,run.rooms.length-1):null;
    return floor===null?'dungeon':partyBackdrops[floor%partyBackdrops.length];
  }
  const managementBackdrop=()=>` backdrop-${managementScene()}`;
  const campArmoryURL=()=>`assets/ui/management-${managementScene()}.webp`;
  function manageScreen(section,body) {
    const nav=[['party','Party'],['roster','Collection'],['relics','Relics'],['packs','Packs']];
    const view=currentTab(section);
    const activeTab=section==='talents'?'party':view;
    const tabs=nav.map(([screen,label])=>{
      const on=currentTab(screen)===activeTab;
      return `<button type="button" class="manage-tab ${currentTab(screen)}" id="manage-tab-${screen}" data-act="go" data-to="${screen}" role="tab" aria-controls="manage-view" aria-selected="${on}" tabindex="${on?'0':'-1'}"${on?' aria-current="page"':''}>${label}</button>`;
    }).join('');
    const go=p.run?.mode==='prepare'?'Deployment':p.run||p.draft?'Continue':section==='party'?'New Run':'Delve';
    const fromBattle=state.skillReturn==='prepare'&&p.run?.mode==='prepare';
    const back=section==='talents'
      ? button('go',fromBattle?'‹ Battle setup':'‹ Party','small manage-back',`data-to="${fromBattle?'prepare':'party'}"`)
      : p.run?.mode==='map'
        ? button('go','‹ Route','small manage-back','data-to="map"')
        : button(p.run?'delve':'go',p.run?'‹ Expedition':'‹ Camp','small manage-back',p.run?'':'data-to="hub"');
    const collection=view==='collection',partyControls=section==='talents';
    const tabId=activeTab==='collection'?'roster':activeTab;
    set('<header class="manage-header">'+back+'<nav class="manage-tabs" role="tablist" aria-label="Party management">'+tabs+'</nav>'+
      '<div class="manage-header-tools">'+(section==='party'?partyDetailSwitch():'')+
      button('options','<span aria-hidden="true">⚙</span>','manage-icon manage-options',tipAttrs('Options','Display, gameplay, and audio settings.'))+'</div></header>'+
      '<div class="manage-shell'+(collection?' with-party-column':'')+'">'+
      (collection?'<aside class="pack-shop as-party" aria-label="Party">'+partyColumn(section)+'</aside>':'')+
      '<section class="manage-frame '+view+'" id="manage-view" role="tabpanel" aria-labelledby="manage-tab-'+tabId+'">'+
      (partyControls?'<div class="manage-status">'+pointsBadge()+'</div>':'')+
      '<div class="manage-content '+section+'-content">'+body+'</div></section></div><footer class="manage-footer">'+
      (partyControls?partyStrip():'')+button('partyAdvance',go,'primary manage-advance')+'</footer>','management-page party-management'+managementBackdrop());
  }
  function collectionTools(section) {
    const pages=[['roster','cards','Heroes'],['gear','blade','Gear'],['bestiary','skirmish','Bestiary']];
    return '<nav class="collection-switch" aria-label="Collection views">'+pages.map(([page,mark,name])=>
      button('go',icon(mark)+name,'collection-view'+(page===section?' current':''),'data-to="'+page+'"'+(page===section?' aria-current="page"':''))).join('')+'</nav>';
  }
  function set(htmlText,cls='') {
    cancelCampIdle?.();cancelCampIdle=null;
    cancelLoadoutDrag?.();
    arenaObserver?.disconnect();arenaObserver=null;
    state.prepDrag?.dispose();state.prepDrag=null;state.previewDraw=null;
    hideTip();
    root.className=cls;
    root.innerHTML=htmlText;
  }
  function show(name,options) {
    const request=++campOverlayRequest;
    if(['difficulty','party','starterDraft'].includes(name)) routeArtURLs.forEach(prepareCampArt);
    const pending=pendingCampArt(name==='difficulty'?[difficultyBackdropURL]:name==='map'?routeArtURLs:name==='dungeonShop'?[campPacksURL]:[]);
    if(pending.length) {
      Promise.all(pending.map(asset=>asset.loaded)).then(()=>{
        if(request===campOverlayRequest) showScreen(name,options);
      });
      return;
    }
    showScreen(name,options);
  }
  function showScreen(name,{drawRouteClear=false}={}) {
    if(dialog.open) dialog.close();
    if(campDialog.open) campDialog.close();
    document.getElementById('notices').replaceChildren();
    state.battle=null;
    if(name!=='roster') state.addSlot=false;
    if(name==='party') state.partyPick=null;
    state.screen=name;
    B.UI.state.screen=name;
    const version=++screenVersion;
    const render=record=>{
      if(drawRouteClear&&name==='map') map(true);
      else screens[name](record);
      window.scrollTo(0,0);music();
    };
    if(name==='hub') A.media.retainMonsters([]);
    if(name==='map') {
      prepareCampArt(campPacksURL);
      A.media.retainMonsters([]);
      const run=p.run;
      A.media.warmParty(run).catch(()=>{});
      const warm=()=>{
        if(version!==screenVersion||p.run!==run||run.mode!=='map') return;
        for(const room of A.available(run).filter(room=>['battle','elite','boss'].includes(room.type))) {
          const requests=A.media.battleRequests({...run,selected:room,bossRevision:room.bossId?2:room.type==='boss'?1:run.bossRevision},'prepare');
          A.media.loadRequests(requests).catch(()=>{});
        }
      };
      if('requestIdleCallback' in window) requestIdleCallback(warm,{timeout:900});
      else setTimeout(warm,120);
    }
    const arena=name==='prepare'||name==='battle'||(name==='reward'&&p.run?.recent?.battlefield);
    const sceneArt=arena?A.media.battleRequests(p.run,name):name==='bestiary'?[A.media.monsterPortraits]:[];
    const requests=name==='hub'?sceneArt:[...A.media.menuRequests,...sceneArt];
    const record=name==='battle'?state.launchRecord:null;
    state.launchRecord=null;
    if(!A.media.ready(requests)||(name==='battle'&&!record)) {
      set('<div class="asset-error"><p>Loading…</p></div>');
      Promise.all([A.media.loadRequests(requests),name==='battle'?(record||simulateAsync(p.run)):null]).then(([, result])=>{
        if(version===screenVersion) render(result);
      }).catch(error=>{
        if(version===screenVersion) artError(error);
      });
      return;
    }
    render(record);
  }
  function artError(error) {
    console.error(error);
    set('<div class="asset-error"><h1>Art could not load</h1>'+
      button('go','Return to Camp','primary','data-to="hub"')+'</div>');
  }
  function modal(title,body,{slate=false,boost=false}={}) {
    ++campOverlayRequest;
    hideTip();
    dialog.classList.remove('settings-menu');
    dialog.classList.toggle('new-run-confirmation',slate);
    dialog.classList.toggle('boost-dialog',boost);
    dialog.setAttribute('aria-labelledby','game-dialog-title');
    dialog.innerHTML=`<div class="dialog-head"><h2 id="game-dialog-title">${title}</h2>${button('close','×','small close','aria-label="Close"')}</div>${body}`;
    if(!dialog.open) dialog.showModal();
  }
  const settingsTabs={general:'General',graphics:'Graphics',gameplay:'Gameplay',audio:'Audio'};
  let settingsTab='graphics';

  function changeSound() {
    p.settings.muted=!p.settings.muted;
    sfx.muted=p.settings.muted;
    if(!sfx.muted){sfx.unlock();cue('toggleOn');}
    save();music();
    document.querySelectorAll('[data-act=sound]').forEach(el=>{
      el.innerHTML=soundLabel(el.hasAttribute('data-sound-text'));
      el.setAttribute('aria-label',p.settings.muted?'Enable sound':'Mute sound');
    });
    const preference=dialog.querySelector('[data-pref="audio"]');
    if(preference) preference.checked=!p.settings.muted;
  }

  function applyDisplay() {
    const {brightness,contrast,crt}=p.settings;
    root.style.filter=brightness===100&&contrast===100?'':`brightness(${brightness/100}) contrast(${contrast/100})`;
    document.body.classList.toggle('crt-enabled',crt);
  }

  function displaySlider(key,label) {
    const [min,max]=A.DISPLAY_RANGE[key],value=p.settings[key];
    return `<div class="setting-slider">
      <label for="setting-${key}">${label}</label><output for="setting-${key}">${value}%</output>
      <input id="setting-${key}" data-pref="${key}" type="range" min="${min}" max="${max}" value="${value}"
        aria-valuetext="${value}%" style="--filled:${100*(value-min)/(max-min)}%">
    </div>`;
  }
  function settingSwitch(key,label,checked,details='',disabled=false) {
    return `<label class="setting-switch"><input type="checkbox" data-pref="${key}" aria-label="${label}" ${checked?'checked':''} ${disabled?'disabled':''}
      ${details?`aria-describedby="setting-help-${key}"`: ''}>
      <span>${label}${details?`<small id="setting-help-${key}">${details}</small>`:''}</span></label>`;
  }
  function selectSettingsTab(key,focus=false) {
    settingsTab=key;
    for(const tab of dialog.querySelectorAll('[role="tab"]')) {
      const active=tab.dataset.id===key;
      tab.setAttribute('aria-selected',active);
      tab.tabIndex=active?0:-1;
      dialog.querySelector('#settings-panel-'+tab.dataset.id).hidden=!active;
      if(active&&focus) tab.focus({preventScroll:true});
    }
  }
  function options() {
    ++campOverlayRequest;
    hideTip();
    const panels={
      general:`<dl class="settings-keys">
        <div><dt>Pause or resume battle</dt><dd><kbd>Space</kbd></dd></div>
        <div><dt>Mute or unmute</dt><dd><kbd>M</kbd></dd></div>
        <div><dt>Close settings</dt><dd><kbd>Esc</kbd></dd></div></dl>
        ${button('help','How to play','settings-plate settings-guide')}`,
      graphics:`${displaySlider('brightness','Brightness')}${displaySlider('contrast','Contrast')}
        <div class="settings-switches">${settingSwitch('fullscreen','Fullscreen',!!document.fullscreenElement,
          document.fullscreenEnabled?'':'Unavailable in this browser.',!document.fullscreenEnabled)}
        ${settingSwitch('crt','CRT scanlines',p.settings.crt)}</div>
        <p class="settings-message" role="status"></p>`,
      gameplay:`<fieldset class="settings-speed"><legend>Battle speed</legend><div>
        ${[1,2,4].map(speed=>`<label><input data-pref="speed" type="radio" name="setting-speed" value="${speed}" ${speed===p.settings.speed?'checked':''}>
          <span class="settings-plate">${speed}×</span></label>`).join('')}</div></fieldset>
        ${settingSwitch('quick','Quick pack reveal',p.settings.quick,'Skip the foil tear and flip.') }`,
      audio:`<div class="settings-switches">${settingSwitch('audio','Game audio',!p.settings.muted,'Music and sound effects.')}
        ${settingSwitch('music','Music',p.settings.music,'Background soundtrack.')}</div>`,
    };
    const tabs=Object.entries(settingsTabs);
    dialog.classList.remove('new-run-confirmation');
    dialog.classList.remove('boost-dialog');
    dialog.classList.add('settings-menu');
    dialog.setAttribute('aria-labelledby','settings-title');
    dialog.innerHTML=`<div class="settings-shell">
      <h2 id="settings-title">Settings</h2>
      <nav class="settings-tabs" role="tablist" aria-label="Settings categories">
        ${tabs.map(([key,label])=>button('settingsTab',label,'settings-tab settings-plate',
          `id="settings-tab-${key}" data-id="${key}" role="tab" aria-controls="settings-panel-${key}"`)).join('')}
      </nav>
      ${tabs.map(([key])=>`<section id="settings-panel-${key}" class="settings-panel" role="tabpanel"
        aria-labelledby="settings-tab-${key}" hidden>${panels[key]}</section>`).join('')}
      <footer class="settings-footer">${button('close','Back','settings-plate settings-back')}</footer>
    </div>`;
    selectSettingsTab(settingsTab);
    if(!dialog.open) dialog.showModal();
    selectSettingsTab(settingsTab,true);
  }
  function previewDisplay(el) {
    const key=el.dataset.pref,value=A.displayValue(key,Number(el.value));
    p.settings[key]=value;
    el.setAttribute('aria-valuetext',value+'%');
    el.style.setProperty('--filled',100*(value-el.min)/(el.max-el.min)+'%');
    el.parentElement.querySelector('output').value=value+'%';
    applyDisplay();
  }
  function syncFullscreen() {
    const control=dialog.querySelector('[data-pref="fullscreen"]');
    if(control) control.checked=!!document.fullscreenElement;
  }
  async function changeFullscreen(enable) {
    try {
      if(enable&&!document.fullscreenElement) await document.documentElement.requestFullscreen();
      if(!enable&&document.fullscreenElement) await document.exitFullscreen();
    } catch (_) {
      const status=dialog.querySelector('.settings-message');
      if(status) status.textContent='The browser could not change fullscreen.';
    } finally {
      syncFullscreen();
    }
  }
  document.addEventListener('fullscreenchange',syncFullscreen);
  applyDisplay();
  function help() {
    modal('How to play',`<div class="guide">
      <p><b>Recruit.</b> Click the seated hero at camp to choose an unlocked starter. Equip them in the Armory, or choose a Common item from the free Starter Equipment Pack. Win Starter Recruit Packs from expedition bosses to unlock more starting heroes. Buy themed packs and supplies at Pack Shop rooms on the dungeon map. You can add recruited allies at deployment. Use Upgrades to unlock more recruit packs and separate packs for Weapons, Armor and Charms. Each pack shows three cards. Choose one to keep. Standard recruit and equipment packs include a Rare-or-better option. Common recruits and equipment can be crafted with shards.</p>
      <p><b>Build a party.</b> Bring four heroes. Tanks guard space, Fighters brawl, Rangers shoot from range, Mages damage groups, and Supports keep allies standing. Use Party between fights to swap heroes, equip gear, open packs, or spend upgrade points. Heroes earn XP from cleared rooms. Each hero has an Ability, a Passive, or both, and a personal tree: stats and passives on one branch, ability changes on the other, and a choice of two capstones. Each hero can equip one item. Two heroes of one role, or four different roles, unlock a team synergy. Equip a relic to buff the whole party. Bosses and some elites drop new relics. Rarer heroes have more HP and attack.</p>
      <p><b>Plan the fight.</b> Choose a room and place your heroes anywhere in the deployment zone. They move and fight automatically. Backliners can retreat while firing. Pillars block shots and glowing fissures deal damage. You have three lives. A loss costs one life, marks the room on your map, and advances the route. You can retry the final boss while you still have lives. The third loss ends the expedition.</p>
      <p><b>Bring something home.</b> Bank rewards from every cleared room. Every two cleared rooms and each boss win earn a Camp Point. Spend them between expeditions. Cleared fights restore some HP; campfires restore more. The boss drops bonus packs. Duplicate recruits grant XP to that hero. Duplicates also award shards you can spend to craft a hero or item or to study.</p>
      <p class="quiet">Controls · click a hero then a spot in the deployment zone · <kbd>Space</kbd> pauses combat · <kbd>M</kbd> mutes</p>
    </div>`);
  }
  function prepareCampArt(url) {
    if(!campOverlayImages.has(url)) {
      const image=new Image(), asset={image,ready:false};
      image.src=url;
      asset.loaded=image.decode().then(()=>{asset.ready=true;},()=>{campOverlayImages.delete(url);});
      campOverlayImages.set(url,asset);
    }
    return campOverlayImages.get(url);
  }
  const pendingCampArt=urls=>urls.map(prepareCampArt).filter(asset=>!asset.ready);
  function warmCampScreens() {
    A.media.loadRequests(A.media.menuRequests).catch(()=>{});
    for(const url of [campFrameURL,campPacksURL,campArmoryURL(),gearSilhouettesURL,campUpgradesURL,difficultyBackdropURL,
      'assets/arena/settings-bronze.webp','assets/arena/settings-button.webp',...permanentPacks.map(pack=>A.packURL(pack.id))]) {
      prepareCampArt(url);
    }
    if(p.run||p.draft) {
      prepareCampArt('assets/ui/new-run-slate.webp');
      routeArtURLs.forEach(prepareCampArt);
    }
  }
  const campPortraitURL=id=>`assets/open-trail/camp-starters/${id}.webp?v=camp-smooth1`;
  function mountCampPortrait(picker,image) {
    cancelCampIdle?.();
    cancelCampIdle=A.mountCampIdle(image,picker,[campDialog,dialog]);
  }
  function updateCampPortrait(id) {
    const picker=root.querySelector('.camp-hero-picker');
    if(!picker||picker.querySelector('img').dataset.campHero===id) return;
    const portrait=new Image(500,500);
    portrait.className='camp-occupant';portrait.alt='';portrait.draggable=false;
    portrait.decoding='async';portrait.dataset.campHero=id;portrait.src=campPortraitURL(id);
    portrait.decode().then(()=>{
      if(!picker.isConnected||A.selectedStarter(p)!==id) return;
      picker.setAttribute('aria-label',`Choose starting character · ${A.HEROES[id].name}`);
      picker.replaceChildren(portrait);
      mountCampPortrait(picker,portrait);
    },()=>{});
  }
  function hub() {
    const resumable=!!(p.run||p.draft),starter=A.selectedStarter(p);
    const item=(act,name,medal,count)=>`<button type="button" class="hub-shortcut" data-act="${act}" aria-label="${name}" aria-haspopup="dialog" aria-controls="${campDialog.id}" aria-expanded="false">${med(medal)}<span>${name}</span>${count===undefined?'':`<b class="bubble"${count?'':' hidden'}>${count}</b>`}</button>`;
    set(`<div class="clearing"><div class="clearing-art">
      <button type="button" class="camp-hero-picker" data-act="campStarter" aria-haspopup="dialog" aria-controls="camp-starter-dialog" aria-expanded="false" aria-label="Choose starting character · ${attr(A.HEROES[starter].name)}">
        <img class="camp-occupant" data-camp-hero="${starter}" src="${campPortraitURL(starter)}"
          width="500" height="500" alt="" decoding="async" draggable="false">
      </button>
      <i class="camp-fire" aria-hidden="true"><span class="camp-fire-frames"></span></i></div></div><div class="hub-stats"><span>Lv <b>${A.level(p)}</b></span>${currency('Gold',p.gold,'gold')}${currency('Shards',p.shards,'shards')}</div>
      <img class="wordmark" src="assets/open-trail/wordmark.png" width="316" height="100" alt="Booster Pack Dungeon">
      <div class="hub-actions">
        <div class="hub-run-actions">
          ${resumable?button('delve','Continue','primary'):''}
          ${button('newRun','New Run',resumable?'secondary':'primary')}
        </div>
        <div class="row">${button('options','Options','small')}${button('help','How to Play','small')}</div>
      </div>
      <nav class="hub-shortcuts" aria-label="Camp shortcuts">${item('campPacks','Packs','pack',permanentPackCount())}${item('campArmory','Armory','shield')}
        ${item('campUpgrades','Upgrades','crown',A.campPoints(p))}
      </nav>`,'hub');
    const picker=root.querySelector('.camp-hero-picker');
    mountCampPortrait(picker,picker.querySelector('img'));
    warmCampScreens();
  }
  function showCampMenu(trigger,open) {
    const art=A.media.menuRequests;
    if(A.media.ready(art)){open(trigger);return;}
    const request=++campOverlayRequest;
    trigger.setAttribute('aria-busy','true');
    A.media.loadRequests(art).then(()=>{
      trigger.removeAttribute('aria-busy');
      if(request===campOverlayRequest&&trigger.isConnected&&!dialog.open) open(trigger);
    },error=>{
      trigger.removeAttribute('aria-busy');
      if(request===campOverlayRequest) flash(error.message,true);
    });
  }
  async function showCampOverlay(trigger,title,backdrops=[],instant=false) {
    const request=++campOverlayRequest;
    const frame=prepareCampArt(campFrameURL);
    const pending=pendingCampArt([campFrameURL,...backdrops]);
    if(!instant&&pending.length) {
      trigger.setAttribute('aria-busy','true');
      await Promise.all(pending.map(asset=>asset.loaded));
      trigger.removeAttribute('aria-busy');
    }
    if(request!==campOverlayRequest||!trigger.isConnected||dialog.open) return;
    campDialogTrigger=trigger;
    campDialog.setAttribute('aria-labelledby',title);
    campDialog.toggleAttribute('data-frame-ready',frame.ready);
    campDialog.showModal();
    trigger.setAttribute('aria-expanded','true');
    if(!frame.ready) frame.loaded.then(()=>{
      if(request===campOverlayRequest&&campDialog.open) campDialog.toggleAttribute('data-frame-ready',frame.ready);
    });
  }
  function campOverlayMode(mode) {
    hideTip();
    campDialog.classList.remove(...campDialogModes);
    if(mode) campDialog.classList.add(mode);
  }
  function openCampStarter(trigger) {
    campOverlayMode();
    const selected=A.selectedStarter(p), available=A.starterRoster(p);
    const ids=[...available,...Object.keys(A.HEROES).filter(id=>!A.canStartWith(p,id))];
    const portraits=ids.map((id,index)=>{
      const hero=A.HEROES[id],locked=index>=available.length;
      return `<button type="button" class="camp-starter-unit" data-act="pickCampStarter" data-id="${id}"
        aria-pressed="${id===selected}" ${locked?'aria-disabled="true"':'data-party-hero="'+id+'"'} ${tipAttrs(hero.name,locked?'Locked':hero.role)}>
        ${atlasThumb(A.media.heroCell(id),'sprite camp-atlas-thumb')}
      </button>`;
    }).join('');
    campDialog.innerHTML=`<header class="camp-starter-header">
      <h2 id="camp-starter-title">Choose Starter</h2>
      <div class="camp-starter-tools">${partyDetailSwitch()}
        <button type="button" class="camp-starter-close" data-act="closeCampOverlay" aria-label="Close character picker" autofocus>×</button>
      </div></header>
      <div class="camp-starter-grid" role="group" aria-label="Starter characters">${portraits}</div>`;
    showCampOverlay(trigger,'camp-starter-title',[],true);
  }
  function campTreeMarkup() {
    const points=plural(A.campPoints(p),'Point');
    const nodeCard=id=>{
      const node=A.CAMP_NODES[id],why=A.campBlock(p,id),learned=why==='learned',focus=node.focus;
      const active=learned && !!focus && p.campFocus===focus;
      const canSwitch=learned && !!focus && !p.run;
      const price=plural(node.cost,'point');
      const unmet=A.campRequirement(p,id);
      const detail=why==='requires'?'Requires '+A.CAMP_NODES[unmet].name:
        learned?active?'Active focus':canSwitch?'Set focus':focus?'Switch focus between expeditions':node.pack?'Unlocked':'Learned':
        why==='points'?price+' needed':why==='expedition'?'Between expeditions':price;
      const description=node.text||'Doubles the draw weight of '+focus+' recruits within their rarity.';
      const tone=active?'active':learned?'learned':why?'locked':'available';
      const attrs=tipAttrs(node.name,description)+' data-foot="'+attr(detail)+'" data-tone="'+tone+'" data-id="'+id+'"'+
        (learned&&focus?' aria-pressed="'+active+'"':'')+
        (why&&!canSwitch?' aria-disabled="true"':'');
      const art=node.pack?'<img src="'+A.packURL(node.pack)+'" alt="">':icon(node.icon);
      const control=button(canSwitch?'focusCamp':'learnCamp',art,'camp-node '+tone,attrs);
      return '<div class="camp-rank'+(unmet?'':' path-ready')+'">'+control+'</div>';
    };
    const tracks=A.CAMP_TRACKS.map(({name,hue,nodes})=>
      '<section class="camp-track camp-'+hue+'"><h2>'+name+'</h2><div class="camp-ranks">'+nodes.map(nodeCard).join('')+'</div></section>'
    ).join('');
    const ranks=Math.max(...A.CAMP_TRACKS.map(track=>track.nodes.length));
    const pointHelp='Unlock each column from top to bottom. Earn a point every two rooms cleared and a bonus point for each boss win.';
    return `<div class="camp-board" style="--ranks:${ranks}">${tracks}</div>
      <footer class="camp-tree-footer">
        <span class="camp-points" tabindex="0" ${tipAttrs(points,pointHelp)}>${points}</span>
      </footer>`;
  }
  function openCampUpgrades(trigger) {
    campOverlayMode('camp-upgrades');
    campDialog.innerHTML=`<div class="camp-upgrades-surface">
      <header class="camp-upgrades-header"><h2 id="camp-upgrades-title">Upgrades</h2>
        <button type="button" class="camp-starter-close" data-act="closeCampOverlay" aria-label="Close upgrades" autofocus>×</button>
      </header>
      <section class="camp-tree" aria-label="Camp progression">${campTreeMarkup()}</section></div>`;
    showCampOverlay(trigger,'camp-upgrades-title',[campUpgradesURL]);
  }
  function updateCampNode(el,focus=false) {
    const id=el.dataset.id,node=A.CAMP_NODES[id];
    const changed=focus?A.setCampFocus(p,p.campFocus===node.focus?null:node.focus):A.learnCamp(p,id);
    if(!changed) return;
    const restore=el.matches(':focus-visible');
    const tree=el.closest('.camp-tree');
    cue('treeLearn');save();hideTip();
    tree.innerHTML=campTreeMarkup();
    const count=root.querySelector('[data-act="campUpgrades"].hub-shortcut .bubble');
    if(count) {
      const points=A.campPoints(p);
      count.textContent=points;
      count.hidden=!points;
    }
    if(restore) tree.querySelector('.camp-node[data-id="'+id+'"]')?.focus({preventScroll:true});
  }
  function difficulty() {
    const options=A.DIFFICULTY.map((d,i)=>{
      const locked=!A.unlocked(p,i);
      const strength=i?'Enemies +'+Math.round((d.mult-1)*100)+'%':'Base enemy strength';
      const requirement=locked?`<span class="difficulty-locked"><i class="difficulty-lock" aria-hidden="true"></i>
        <span><span class="sr-only">Locked. </span>Beat ${A.DIFFICULTY[i-1].name} or reach Lv ${d.level}</span></span>`:'';
      return `<button type="button" class="difficulty${locked?' locked':''}" data-act="start" data-depth="${i}" data-i="${i}"
        aria-labelledby="difficulty-name-${i}" aria-describedby="difficulty-info-${i}" ${locked?'disabled':''}>
        <span class="difficulty-emblem">${atlasThumb(A.media.classicEnemyCell(difficultyOpponents[i]),'sprite camp-atlas-thumb')}</span>
        <span class="difficulty-name" id="difficulty-name-${i}">${d.name}</span>
        <span class="difficulty-info" id="difficulty-info-${i}">
          <span>${strength}</span>
          <span class="difficulty-reward">${icon('gold','icon inline-icon')} ${d.reward}× rewards</span>${requirement}
        </span></button>`;
    }).join('');
    set(`${top('Expedition')}${heading('Choose difficulty','Eight rooms. Rewards from cleared rooms are kept.')}
      <div class="difficulty-grid">${options}</div>`,'camp-page');
  }
  function packStashTile(pack,permanent=false) {
    const {id}=pack,stock=p.packs[id],pending=p.reveal?.pack===id;
    const title=(pending?'Continue opening ':'Open ')+packTitle(pack);
    const attrs=tipAttrs(title,pack.caption,acquired('pack',id))+' data-id="'+id+'" '+
      (!A.canManage(p)||(!stock&&!pending)||p.reveal&&!pending?'aria-disabled="true"':'');
    const art='<img class="foil" src="'+A.packURL(id)+'" alt="">';
    if(permanent) {
      const label=pending?'Continue opening':'Open pack';
      const cover=stock||pending?button('open',art+'<span class="merchant-open-label">'+label+'</span>','merchant-seal',attrs):
        '<div class="merchant-seal">'+art+'</div>';
      return `<article class="merchant-offer" data-pack="${id}">${cover}<h2>${pack.name}</h2>
        <p>${stock?plural(stock,'unopened pack'):'Earn Starter Recruit Packs by defeating expedition bosses.'}</p></article>`;
    }
    const label=pack.starter?'Starter Recruit':pack.tier?A.PACK_TIERS[pack.tier]:'';
    const foil=art+(label?'<span class="stash-pack-label">'+label+'</span>':'')+
      (stock?'<span class="pack-stock" aria-hidden="true">'+stock+'</span>':'');
    return '<article class="manage-booster'+(label?' labeled-booster':'')+'" '+packPalette(pack)+'>'+
      button('open',foil,'manage-icon manage-foil',attrs)+'</article>';
  }
  function packStash() {
    const packs=Object.values(A.PACKS).filter(pack=>p.packs[pack.id]||p.reveal?.pack===pack.id);
    return '<div class="pack-shop-header"><h2>Pack stash</h2>'+
      symbol('odds','idol','Pack odds','Recruit pity '+p.pity.hero+'/7 · Equipment pity '+p.pity.gear+'/7.')+'</div>'+
      (packs.length?'<div class="manage-booster-grid">'+packs.map(pack=>packStashTile(pack)).join('')+'</div>':
        '<p>Buy packs at a Pack Shop during an expedition.</p>')+
      (p.reveal?'<div class="manage-pack-tools">'+symbol('resumePack','cards','Continue pack reveal')+'</div>':'');
  }
  const plural=(n,word)=>n+' '+word+(n===1?'':'s');
  // Stats as they will apply in battle, including synergies when the hero is in the party.
  function heroStats(id) {
    const hero=A.HEROES[id],g=A.heroProgress(p,id);
    const extras=A.campBonus(p.run?.camp||p.camp,hero,p.party.includes(id)?A.synergyStats(p.party,hero.role):{},p.run?.campRevision);
    return A.stats(hero,[A.equipped(p,id)].filter(Boolean),g.talents,A.activeRelics(p.run,p.relic),A.boostStats(p.run,id,extras));
  }
  function synergyStrip(ids) {
    const active=A.activeSynergies(ids);
    const list=Object.entries(A.SYNERGIES).filter(([key])=>active.includes(key));
    if(!list.length) return '';
    return '<div class="synergies compact dialog-synergies" aria-label="Team synergies">'+list.map(([,s])=>{
      return '<span class="synergy on" tabindex="0" '+tipAttrs(s.name,s.need+' · '+s.text)+'>'+
        icon(s.icon)+'<b>'+s.name+'</b></span>';
    }).join('')+'</div>';
  }
  function starterSlot(id) {
    const hero=A.HEROES[id],item=A.GEAR[A.equipped(p,id)];
    return `<div class="starter-slot" data-id="${id}" aria-label="Starter slot, ${attr(hero.name)}">
      <span class="starter-slot-label">Starter</span>
      ${sprite(id,false,'starter-slot-portrait')}
      <b>${html(hero.name)}</b>
      <div class="starter-slot-loadout">${gearSocket(id,'starter-gear-socket')}<small>${item?html(item.name):'Empty gear slot'}</small></div>
    </div>`;
  }
  const abilityCost=(ability,stats)=>{
    const rate=A.statRate(stats?.abilityRate||0);
    return ability.resource?Math.max(1,Math.round(ability.resource.cost/rate))+' '+ability.resource.type:
      (Math.round(ability.cooldown/rate)/10).toFixed(1)+'s cooldown';
  };
  function partyDetailSwitch() {
    return `<button type="button" class="party-detail-switch" role="switch" aria-checked="${p.settings.partyDetailed}" data-act="partyDetailed">
      Detailed<span class="party-detail-track" aria-hidden="true"></span></button>`;
  }
  function partyHeroTip(hero) {
    const rarity=A.RARITIES[hero.rarity].name;
    if(!A.canStartWith(p,hero.id)) return tipAttrs('Undiscovered',hero.role+' · '+rarity);
    return tipAttrs(hero.name,hero.role+' · '+rarity)+' data-party-hero="'+hero.id+'"';
  }
  function detailedPartyTip(id) {
    const hero=A.HEROES[id];
    const {level,talents}=A.heroProgress(p,id);
    const stats=heroStats(id);
    const member=p.run?.party.find(hero=>hero.id===id);
    const health=member?member.hp+'/'+A.runMaxHP(p.run,member):stats.hp;
    const lines=hero.role+' · '+A.RARITIES[hero.rarity].name+' · Lv '+level+'\n'+health+' HP · '+stats.power+' ATK · '+Number(stats.range.toFixed(2))+' range';
    const tempo=(10/stats.move).toFixed(2)+' move/s · '+(10/stats.period).toFixed(2)+' attacks/s · '+stats.crit+'% crit';
    return '<span class="party-tip-stats">'+html(lines+'\n'+tempo)+'</span>'+kitBlock(hero,talents,'party-tip-kit',stats);
  }
  function starterParty() {
    const selected=A.selectedStarter(p),hero=A.HEROES[selected];
    const slot=`<div class="starter-slot" data-id="${selected}">
      <span class="tavern-shadow" aria-hidden="true"></span>
      ${button('hero',sprite(selected,false,'tavern-starter-sprite'),'tavern-starter-portrait',
        `data-id="${selected}" ${partyHeroTip(hero)}`)}
      <b>${html(hero.name)}</b></div>`;
    const locked=Array.from({length:3},(_,index)=>
      `<div class="starter-locked" aria-label="Slot ${index+2}, locked until the expedition">
        <span class="tavern-shadow" aria-hidden="true"></span><i class="difficulty-lock" aria-hidden="true"></i></div>`).join('');
    const portraits=Object.values(A.HEROES).map(recruit=>{
      const owned=A.canStartWith(p,recruit.id);
      const classes='starter-roster-hero'+(recruit.id===selected?' current':'')+(owned?'':' locked');
      return button('selectStarter',sprite(recruit.id),classes,
        `data-id="${recruit.id}" aria-pressed="${recruit.id===selected}" ${owned?'':'aria-disabled="true"'} ${partyHeroTip(recruit)}`);
    }).join('');
    set(`<header class="tavern-party-header">${button('go','‹ Back','tavern-back','data-to="hub"')}${partyDetailSwitch()}</header>
      <div class="starter-setup">
        <section class="tavern-party-lineup"><h1>${p.run?'Next Run Starter':'Party'}</h1>
          <div class="starter-lineup" role="group" aria-label="Starting party slots">${slot+locked}</div>
        </section>
        <section class="starter-roster" aria-label="Hero collection">${portraits}</section>
      </div>`,'tavern-party');
  }
  function party() {
    if(!p.run){starterParty();return;}
    const slots=p.party.map((id,i)=>{
      const hero=A.HEROES[id],selected=id===state.partyPick;
      const actions=selected?`<div class="party-actions" role="group" aria-label="Actions for ${attr(hero.name)}">
        ${button('hero','Details','party-action',`data-id="${id}"`)}
        ${button('skillHero','Upgrade','party-action',`data-id="${id}"`)}</div>`:'';
      return `<div class="party-member"><button type="button" class="hero-slot${selected?' current':''}" data-act="pickManagementHero" data-id="${id}" data-i="${i}" aria-pressed="${selected}" ${partyHeroTip(hero)}>
        <span class="hero-slot-stage">${sprite(id,false,'hero-slot-sprite')}</span><b>${html(hero.name)}</b></button>${actions}</div>`;
    }).join('');
    const add=A.canAddHero(p)?button('addSlot','<span aria-hidden="true">+</span>','manage-icon add-hero',tipAttrs('Add hero')):'';
    manageScreen('party','<div class="party-board"><div class="hero-slots">'+slots+'</div>'+add+boostButton()+'</div>');
  }
  const shop=()=>manageScreen('packs','<section class="pack-shop pack-market" aria-label="Pack stash">'+packStash()+'</section>');
  const permanentPackCount=()=>permanentPacks.reduce((count,pack)=>count+p.packs[pack.id],0);
  function merchantStock() {
    const pending=p.reveal&&!A.PACKS[p.reveal.pack]?.starter?
      '<p class="merchant-pending">Finish your open pack in Party before opening another.</p>':'';
    return '<div class="merchant-offers">'+permanentPacks.map(pack=>packStashTile(pack,true)).join('')+'</div>'+pending;
  }
  function campShopHeader(id,title) {
    return `<header class="camp-shop-header"><h2 id="${id}">${title}</h2>
      <button type="button" class="camp-starter-close" data-act="closeCampOverlay" aria-label="Close ${title.toLowerCase()}" autofocus>×</button></header>`;
  }
  function openCampPacks(trigger) {
    campOverlayMode('camp-packs');
    campDialog.innerHTML=`<div class="camp-shop-surface">
      ${campShopHeader('camp-packs-title','Packs')}
      <section class="merchant-stock" aria-label="Permanent unlock packs">${merchantStock()}</section></div>`;
    showCampOverlay(trigger,'camp-packs-title',[campPacksURL,...permanentPacks.map(pack=>A.packURL(pack.id))]);
    prepareCampArt('assets/ui/pack-vault.webp');
  }
  function merchant() {
    show('hub');
    openCampPacks(root.querySelector('[data-act="campPacks"]'));
  }
  const inCampPacks=()=>campDialog.open&&campDialog.classList.contains('camp-packs');
  function odds() {
    const roles=Object.keys(A.ROLES);
    const inShop=state.screen==='dungeonShop'&&A.shopStock(p);
    const tierNumbers=[0,1,2];
    const percent=value=>Math.round(value*1000)/10+'%';
    const rows=Object.values(A.PACKS).filter(pack=>pack.kind==='hero'&&!pack.starter&&
      (!inShop||Object.hasOwn(inShop.packs,pack.id))&&(A.packUnlocked(p,pack.id)||p.packs[pack.id])).map(pack=>{
      const chances=A.recruitOdds(p,pack.id);
      return '<tr><th>'+html(pack.name)+'</th>'+roles.map(role=>'<td>'+(chances[role]?percent(chances[role]):'—')+'</td>').join('')+'</tr>';
    }).join('');
    const slots=['Featured','Second','Third','Featured with pity'];
    const tiers=tierNumbers.map(tier=>{
      const tables=[...A.packOdds(tier),A.packOdds(tier,true)[0]];
      return `<h3>${A.PACK_TIERS[tier]}</h3><table><thead><tr><th>Card</th>${A.RARITIES.map(r=>`<th style="color:${r.color}">${r.name}</th>`).join('')}</tr></thead>
        <tbody>${tables.map((table,i)=>`<tr><th>${slots[i]}</th>${table.map(chance=>`<td>${percent(chance)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    }).join('');
    const stockOdds=inShop?A.packLootOdds(p.run.selected.floor):null;
    modal('Pack odds',`${stockOdds?`<p>Each shop slot · ${stockOdds.map((chance,tier)=>A.PACK_TIERS[tier]+' '+percent(chance)).join(' · ')}</p>`:''}
    <p>Choose one of three cards. Recruit and equipment packs track pity separately. Seven packs without an Epic or Legendary option guarantee one on the eighth.</p>
    ${tiers}
    <p>Recruit pity ${p.pity.hero}/7 · Equipment pity ${p.pity.gear}/7</p>
    <h3>Featured recruit by role</h3><p>Featured odds reflect your collection, pity and Camp focus. ${p.campFocus?'Active focus · '+html(p.campFocus):'No active focus.'}</p>
    <div class="pack-role-odds"><table><thead><tr><th>Pack</th>${roles.map(role=>'<th>'+role+'</th>').join('')}</tr></thead><tbody>${rows}</tbody></table></div>
    <h3>Duplicates</h3><table><thead><tr><th>Rarity</th><th>Shards</th><th>Recruit XP</th></tr></thead>
      <tbody>${A.RARITIES.map((r,i)=>`<tr><th style="color:${r.color}">${r.name}</th><td>${r.shards}</td><td>${A.DUPLICATE_RECRUIT_XP[i]}</td></tr>`).join('')}</tbody></table>`);
  }
  const reducePackMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const packTitle=pack=>pack.starter?pack.name:pack.name+' Pack';
  const packPalette=pack=>`style="--pack-light:${pack.light};--pack-color:${pack.color}"`;
  function opening(source=null) {
    const pending=p.reveal, pack=A.PACKS[pending?.pack||state.pack];
    if(!pack){show('packs');return;}
    if(pending) {
      state.packReturn=packShopRoute(pending.returnTo)&&
        (pending.returnTo!=='merchant'||pack.starter)?pending.returnTo:'packs';
      revealPage(pack,pending,source);
      return;
    }
    sealedPack(pack,packTitle(pack),'Open pack',
      button('go',state.packReturn==='dungeonShop'?'Back to shop':'Back to packs','small return-packs','data-to="'+state.packReturn+'"'),'quickOpen',
      ()=>openReward(pack),tear=>opening(tear));
  }
  function sealedPack(pack,label,title,back,quick,open,deal) {
    set(`${top(label,p.run?'expedition':'hub')}
      <section class="seal-stage" ${packPalette(pack)}>
        <header class="seal-copy"><h1>${html(title)}</h1><p>${html(pack.caption)}</p></header>
        <div class="seal-display">
          <button type="button" class="tear-pack" id="tear" aria-label="Tear open ${attr(label)}" aria-describedby="tear-help">
            <canvas width="92" height="110" aria-hidden="true"></canvas>
          </button>
        </div>
        <footer class="seal-footer"><p id="tear-help">Drag across the top or click the pack to open.</p><div class="row">
          ${back}${button(quick,'Quick reveal','small seal-quick')}
        </div></footer>
      </section>`,'opening');
    const tear=document.getElementById('tear');
    B.attachPackTear(tear,pack,open,()=>{if(tear.isConnected) deal(tear);},true);
  }
  function revealDraft(pack) {
    if(!A.openDraft(p,pack.id)) return false;
    save();
    return true;
  }
  function starterDraft(source=null) {
    const draft=p.draft;
    if(!draft){runScreen();return;}
    if(!draft.hero){runScreen();return;}
    const pack=A.draftPack(draft),recruiting=pack.kind==='hero';
    if(!draft.opened) {
      sealedPack(pack,pack.name,pack.name,button('go','Back to camp','small','data-to="hub"'),'quickDraft',
        ()=>revealDraft(pack),tear=>starterDraft(tear));
      return;
    }
    const previous=packAnimationSource(source);
    const cards=(recruiting?draft.recruitOffers:draft.gear).map(id=>{
      const item=recruiting?A.HEROES[id]:A.GEAR[id];
      const {ability,passive}=recruiting?A.kitText(item):{};
      const kit=ability||passive;
      const detail=recruiting?(kit?kit.name+' · '+kit.text:'Joins this expedition.'):gearText(item);
      return `<button type="button" class="pull draft-option ${previous?'':'shown'}" ${rarity(item.rarity)} data-tier="${item.rarity}" data-act="chooseDraft" data-id="${id}"
        ${tipAttrs('Choose '+rewardLabel(item),A.RARITIES[item.rarity].name+' · '+detail)} ${previous?'disabled':''}>${rewardFaces(item,pack.kind,!previous)}</button>`;
    }).join('');
    const cardTitle=recruiting?'Choose your second hero':'Choose equipment for '+html(A.HEROES[draft.hero].name);
    const scene=`<section class="reveal-stage draft-reveal ${previous?'pack-arriving':''}" ${packPalette(pack)}>
      <div class="reveal-light" aria-hidden="true"></div>
      ${heading(cardTitle)}
      <div class="pull-row">${cards}</div>
    </section>`;
    const wrapper=mountReveal(scene,top(pack.name),previous,source);
    dealThreeCards(root.querySelector('.draft-reveal'),wrapper,previous,()=>p.draft===draft,enablePackChoices);
  }
  function dealThreeCards(stage,wrapper,previous,valid,ready) {
    const title=stage.querySelector('h1');
    title.tabIndex=-1;
    if(!previous){ready(stage);title.focus({preventScroll:true});return;}
    const flips=[...stage.querySelectorAll('.pull')].map((card,i)=>{
      const animation=liftCard(card,wrapper,55+i*125);
      return animation.finished.then(async()=>{
        animation.cancel();
        if(!stage.isConnected||!valid()) return;
        cue('deal');
        await chargeCard(card,Number(card.dataset.tier),i===0);
        if(!stage.isConnected||!valid()) return;
        card.classList.add('shown','turning');
        cue('flip');
        setTimeout(()=>{
          if(!card.isConnected) return;
          const tier=Number(card.dataset.tier),{name,color}=A.RARITIES[tier];
          cue(name.toLowerCase());
          if(tier<2) return;
          if(tier>Number(stage.dataset.tier||0)) {
            stage.dataset.tier=tier;
            stage.style.setProperty('--reward-light',color);
            stage.classList.add('struck');
          }
          const r=B.UI.rectInStage(card);
          B.UI.burst(r.x+r.w/2,r.y+r.h/2,[color,'#e2d9f5'],10+tier*6,{size:3,speed:3,spread:110+tier*30});
        },285);
        await finishCardFlip(card);
      },()=>{});
    });
    Promise.all(flips).then(()=>{
      previous.remove();
      if(!stage.isConnected||!valid()) return;
      stage.classList.remove('pack-arriving');
      ready(stage);
      title.focus({preventScroll:true});
    });
  }

  async function finishCardFlip(card) {
    const face=card.querySelector('.pull-front');
    await Promise.allSettled(face.getAnimations().map(flip=>flip.finished));
    if(!card.isConnected) return;
    card.classList.remove('turning');
    face.setAttribute('aria-hidden','false');
    if(card.matches('[data-tip]:is(:hover,:focus-visible)')) showTip(card);
  }

  function boostLines(card) {
    return Object.entries(card.stats).map(([stat,n])=>{
      const {sign,amount,unit,label}=A.boostAmount(stat,n);
      return '<span class="boost-mod '+(n<0?'penalty':'gain')+'">'+sign+amount+unit+' '+label+'</span>';
    }).join('');
  }
  function boostButton() {
    const count=p.run?.boosts?.stash.length||0;
    return count?button('boosts',icon('speed','icon inline-icon')+' Boosts ('+count+')','small boost-button'):'';
  }
  function boostModal(index=0) {
    const run=p.run,stash=run?.boosts?.stash;
    if(!stash||['battle','end'].includes(run.mode)) return;
    if(!stash.length){
      modal('Stat boosts','<p>All boosts assigned.</p>'+button('close','Done','primary'),{boost:true});
      dialog.querySelector('.primary')?.focus({preventScroll:true});return;
    }
    const selected=Math.min(index,stash.length-1);
    const picks=stash.map((id,i)=>{
      const card=A.BOOST_CARDS[id];
      return button('boostPick',icon(card.icon)+'<span><b>'+html(card.name)+'</b>'+boostLines(card)+'</span>',
        'boost-choice',`data-i="${i}" aria-pressed="${i===selected}" ${rarity(card.rarity)}`);
    }).join('');
    const card=A.BOOST_CARDS[stash[selected]];
    const heroes=run.party.map(({id})=>{
      const hero=A.HEROES[id],applied=run.boosts.applied[id]?.length||0;
      return button('boostApply',sprite(id)+'<span><b>'+html(hero.name)+'</b><small>'+hero.role+(applied?' · '+plural(applied,'boost'):'')+'</small></span>',
        'boost-target',`data-i="${selected}" data-id="${id}" aria-label="Apply ${attr(card.name)} to ${attr(hero.name)}"`);
    }).join('');
    modal('Stat boosts',`<div class="boost-workbench">
      <div class="boost-choices" role="group" aria-label="Unassigned boosts">${picks}</div>
      <section><h3>Apply ${html(card.name)}</h3><div class="boost-targets">${heroes}</div></section>
      <p>Boosts last this expedition. Crit applies to basic attacks.</p></div>`,{boost:true});
    dialog.querySelector('.boost-choice[aria-pressed=true]')?.focus({preventScroll:true});
  }
  function combatReward(source=null) {
    const pending=A.combatPack(p);
    if(!pending){runScreen();return;}
    const pack=A.COMBAT_PACKS[pending.kind];
    if(!pending.opened) {
      sealedPack(pack,pack.name,pack.name,button('combatRewardBack','Back to rewards','small'),'quickCombatReward',
        openCombatReward,tear=>combatReward(tear));
      return;
    }
    const choosing=pending.chooseOne&&pending.chosen===null;
    const previous=choosing&&packAnimationSource(source);
    const boosts=pending.kind==='boost';
    const cards=(pending.chosen?[pending.chosen]:pending.pulls).map(id=>{
      const item=boosts?A.BOOST_CARDS[id]:A.GEAR[id],duplicate=pending.duplicates.includes(id);
      const art=boosts?icon(item.icon,'reveal-art combat-boost-art'):itemArt(id,'gear');
      const details=boosts?boostLines(item):`<span>${html(item.slot)}</span>${choosing?'':`<span>${duplicate?'+'+A.RARITIES[item.rarity].shards+' shards':'Added to Armory'}</span>`}`;
      const detail=tipAttrs(item.name,boosts?A.RARITIES[item.rarity].name:
        gearText(item)+(choosing&&p.gear[id]?' · Duplicate · +'+A.RARITIES[item.rarity].shards+' shards':''));
      const faces=`<span class="pull-back" aria-hidden="true"></span><span class="pull-front" aria-hidden="${!!previous}">
        ${art}<span class="pull-caption"><b>${html(item.name)}</b><span class="pull-role combat-card-effects">${details}</span></span>
      </span>`;
      return packCard(item.rarity,faces,detail,previous,choosing?'chooseCombatReward':'',
        `data-id="${id}"`,'combat-reward-card');
    }).join('');
    const assign=!choosing&&boosts&&p.run.boosts.stash.length?button('boosts','Assign boosts','primary'):'';
    const footer=choosing?'':assign+button('finishCombatReward','Continue',assign?'':'primary');
    const title=choosing?(boosts?'Choose one stat boost':'Choose one item'):(boosts?'Stat Boosts':'Equipment');
    const scene=`<section class="reveal-stage draft-reveal combat-reveals ${pending.chosen?'single':''} ${previous?'pack-arriving':''}" ${packPalette(pack)}>
      <div class="reveal-light" aria-hidden="true"></div>
      ${heading(title)}
      <div class="pull-row">${cards}</div>
      <div class="row reveal-actions combat-reveal-actions">${footer}</div>
    </section>`;
    const wrapper=mountReveal(scene,top(pack.name),previous,source);
    dealThreeCards(root.querySelector('.combat-reveals'),wrapper,previous,()=>A.combatPack(p)===pending,enablePackChoices);
  }
  function openCombatReward() {
    if(!A.openCombatPack(p)) return false;
    save();
    return true;
  }
  function nextRoom() {
    if(p.run?.mode!=='reward'||A.relicPending(p)) return;
    if(p.run.recent?.chest&&!p.run.recent.chest.viewed){show('reward');return;}
    const pack=A.combatPack(p);
    if(pack&&!pack.viewed){show('combatReward');return;}
    p.run.mode='map';save();show('map',{drawRouteClear:true});
  }
  function continueAfterLoss() {
    if(A.continueAfterLoss(p)){save();show('map',{drawRouteClear:true});}
  }
  function combatPackButton() {
    const pack=A.combatPack(p);
    return pack&&!pack.viewed?button('combatPack',pack.opened?(pack.chooseOne&&pack.chosen===null?'Choose reward':'View rewards'):'Open '+A.COMBAT_PACKS[pack.kind].name,'primary clear-continue'):'';
  }

  function openReward(pack) {
    if(!pack||!A.open(p,pack.id)) return false;
    p.reveal.returnTo=state.packReturn;
    save();
    return true;
  }
  function openPack(id,quick=false) {
    if(!A.canManage(p)) return;
    const fromTent=inCampPacks();
    if(fromTent&&!A.PACKS[p.reveal?.pack||id]?.starter) return;
    if(fromTent||packShopRoute(state.screen)) {
      state.packReturn=fromTent?'merchant':state.screen;
      if(p.reveal) {
        p.reveal.returnTo=state.packReturn;
        save();
      }
    }
    if(p.reveal){show('opening');return;}
    if(!p.packs[id])return;
    state.pack=id;
    cue('packPick');
    if(quick || p.settings.quick) {
      if(!openReward(A.PACKS[id])) return;
      cue('packOpen');show('opening');
    } else show('opening');
  }
  function itemArt(id,kind,cls='reveal-art') {
    if(kind==='hero') return sprite(id,false,cls);
    return `<img class="${cls}" src="${A.gearURL(id)}" alt="">`;
  }
  const packDone=pending=>!pending.chooseOne||pending.chosen!==null;
  const packAnimationSource=source=>source&&!reducePackMotion.matches&&typeof source.animate==='function'?source.closest('.seal-stage'):null;
  function packCard(tier,faces,detail,previous,action,attrs='',extra='') {
    const cls=`pull ${action?'draft-option':''} ${previous?'':'shown'} ${extra}`;
    const common=`class="${cls}" ${rarity(tier)} data-tier="${tier}" ${detail} ${attrs}`;
    return action?`<button type="button" data-act="${action}" ${common} ${previous?'disabled':''}>${faces}</button>`:
      `<article ${common} tabindex="0">${faces}</article>`;
  }
  function enablePackChoices(stage) {
    for(const card of stage.querySelectorAll('.draft-option')) card.disabled=false;
  }
  const rewardLabel=item=>item.name+' · '+(item.role||item.slot);
  function rewardFaces(item,kind,shown) {
    return `<span class="pull-back" aria-hidden="true"></span>
      <span class="pull-front" aria-hidden="${!shown}">
        ${itemArt(item.id,kind)}<span class="pull-caption${item.name.length>=22?' compact-caption':''}"><b>${html(item.name)}</b>
        <span class="pull-role">${html(item.role||item.slot)}</span></span>
      </span>`;
  }
  function liftCard(card,wrapper,delay=55) {
    const target=card.getBoundingClientRect();
    const scale=Math.min(.62,wrapper.width*48/92*.56/target.width);
    const dx=wrapper.left+wrapper.width/2-target.left-target.width/2;
    const lip=wrapper.top+wrapper.height*28/110;
    const dy=lip+target.height*scale*.48-target.top-target.height/2;
    const rise=Math.min(52,target.height*.13);
    const keyframes=Array.from({length:21},(_,i)=>{
      const t=i/20,ease=t*t*(3-2*t);
      const x=dx*(1-ease),y=dy*(1-ease)-rise*Math.sin(Math.PI*ease);
      const size=scale+(1-scale)*ease,turn=-6*(1-ease);
      return {transform:`translate(${x}px,${y}px) rotate(${turn}deg) scale(${size})`};
    });
    return card.animate(keyframes,{duration:900,delay,easing:'linear',fill:'both'});
  }
  function mountReveal(scene,header,previous,source) {
    if(!previous) {
      set(header+scene,'opening reveals');
      return null;
    }
    const wrapper=source.getBoundingClientRect(),box=previous.getBoundingClientRect(),game=root.getBoundingClientRect();
    hideTip();previous.inert=true;previous.classList.add('seal-exit');
    Object.assign(previous.style,{top:`${box.top-game.top}px`,left:`${box.left-game.left}px`,
      width:`${box.width}px`,height:`${box.height}px`});
    root.classList.add('reveals');
    previous.insertAdjacentHTML('afterend',scene);
    return wrapper;
  }
  function revealPage(pack,pending,source) {
    const hero=pending.kind==='hero',catalog=hero?A.HEROES:A.GEAR,owned=hero?p.heroes:p.gear;
    const choosing=!packDone(pending),chosen=pending.pulls[pending.chosen];
    const previous=choosing&&packAnimationSource(source);
    const pulls=chosen?[chosen]:pending.pulls;
    const cards=pulls.map((pull,i)=>{
      const item=catalog[pull.id],grade=A.RARITIES[pull.rarity];
      const {ability,passive}=hero?A.kitText(item):{};
      const kit=ability||passive;
      const effect=hero?(kit?kit.name+' · '+kit.text:''):gearText(item);
      const status=choosing?(owned[item.id]?'Duplicate':pack.starter?'Unlock as a starter':'New'):'';
      return packCard(pull.rarity,rewardFaces(item,pending.kind,!previous),
        tipAttrs(item.name,[item.role||item.slot,grade.name,status,effect].filter(Boolean).join(' · ')),
        previous,choosing?'choosePackReward':'',`data-i="${i}"`);
    }).join('');
    const gains=chosen?[chosen.shards?'+'+chosen.shards+' shards':'',chosen.heroXP?'+'+chosen.heroXP+' XP':''].filter(Boolean).join(' · '):'';
    const fromTent=state.packReturn==='merchant';
    const back=state.packReturn==='dungeonShop'?'shop':fromTent||state.packReturn==='packs'?'packs':state.packReturn==='gear'?'equipment':currentTab(state.packReturn);
    const actions=choosing?'':button('donePack','Back to '+back,'primary')+
      (p.packs[pack.id]?button('another','Open another','',`data-id="${pack.id}"`):'')+
      (fromTent?'':button('finds',hero?'View recruits':'View armory'));
    const title=choosing?(pack.starter?'Choose one starter':hero?'Choose one recruit':'Choose one item'):
      pack.starter&&chosen?.newItem?'Starter unlocked':'Pack reward';
    const scene=`<section class="reveal-stage draft-reveal ${pulls.length===1?'single':''} ${previous?'pack-arriving':''}" ${packPalette(pack)}>
      <div class="reveal-light" aria-hidden="true"></div>
      ${heading(title,gains)}
      <div class="pull-row">${cards}</div>
      <div class="row reveal-actions">${actions}</div>
    </section>`;
    const wrapper=mountReveal(scene,top(packTitle(pack),p.run?'expedition':'hub'),previous,source);
    dealThreeCards(root.querySelector('.reveal-stage'),wrapper,previous,()=>p.reveal===pending,enablePackChoices);
  }
  function chargeCard(card,tier,withSound=true) {
    const duration=[430,690,980,1310][tier];
    card.style.setProperty('--charge-time',duration+'ms');
    card.classList.add('charging');
    if(withSound) cue('packCharge');
    return new Promise(resolve=>setTimeout(()=>{
      card.classList.remove('charging');
      resolve();
    },duration));
  }
  function closePack(to) {
    if(!p.reveal || !packDone(p.reveal)) return;
    p.reveal=null;save();
    if(to==='opening') openPack(state.pack);
    else show(to);
  }

  function gearSocket(id,extra='',preview=false) {
    const item=A.GEAR[A.equipped(p,id)],name=item?item.name:'Empty equipment slot';
    const art=item?itemArt(item.id,'gear','socket-art'):icon('ring','socket-art');
    const attrs=tipAttrs(name,item?gearText(item)+(preview?'':' · One item per unit.'):'Choose one weapon, armor piece, or charm.',acquired('gear',item?.id));
    if(preview) return '<span class="manage-icon tree-equipment" tabindex="0" '+attrs+'>'+art+'</span>';
    return button('loadoutSlot',art,'manage-icon gear-slot single-slot '+extra,attrs+
      ' data-id="All" data-hero="'+id+'"');
  }
  function roster(keep=false) {
    const position=keep?root.querySelector('.inventory')?.scrollTop||0:0;
    const filters=['All',...Object.keys(A.ROLES)].map(role=>
      symbol('role',role==='All'?'cards':A.ROLES[role].mark,role==='All'?'All roles':role,'',
        state.role===role?'current':'','data-id="'+role+'"')).join('');
    const list=Object.values(A.HEROES).filter(h=>state.role==='All'||h.role===state.role);
    const owned=Object.keys(p.heroes).length;
    const cards=list.map(h=>{
      const has=A.hasHero(p,h.id),inParty=p.party.includes(h.id);
      return button('hero',sprite(h.id),'collection-tile '+(has?'owned':'unowned')+(inParty?' in-party':''),
        tipAttrs(has?h.name:'Undiscovered '+h.role,has?h.role+' · Level '+A.heroProgress(p,h.id).level+(inParty?' · In party':''):A.RARITIES[h.rarity].name+' · Find in packs or recruit with shards',acquired('hero',h.id))+
        ' '+rarity(h.rarity)+' data-id="'+h.id+'"');
    }).join('');
    manageScreen('roster',`<div class="collection-board"><div class="manage-filters">${collectionTools('roster')}<span class="filter-divider"></span>${filters}<span class="collection-count">${owned} / ${Object.keys(A.HEROES).length} recruited</span></div>
      <div class="inventory"><div class="collection-grid">${cards||'<p>No recruits match this filter.</p>'}</div></div></div>`);
    root.querySelector('.inventory').scrollTop=position;
  }
  function bestiary() {
    const bosses=Object.keys(A.bosses.catalog).map(id=>({...A.ENEMIES[id],id,tier:'Boss',rank:'boss'}));
    const groups=[...A.MONSTER_FAMILIES,{id:'boss-roster',name:'Bosses',members:bosses}];
    const family=groups.find(group=>group.id===state.family);
    const families=groups.map(group=>button('monsterFamily',html(group.name),
      'bestiary-family'+(group===family?' current':''),'data-id="'+group.id+'" aria-pressed="'+(group===family)+'"')).join('');
    const cards=family.members.map(def=>button('monster',
      sprite(def.id,true)+'<b>'+html(def.name)+'</b>','collection-tile monster-tile '+def.rank,
      'data-id="'+def.id+'" '+tipAttrs(def.name,def.tier+' · '+(A.bosses.catalog[def.id]?.moves[0].name||def.skill)))).join('');
    manageScreen('bestiary',`<div class="collection-board bestiary-board">
      <div class="manage-filters">${collectionTools('bestiary')}<span class="collection-count">${family.id==='boss-roster'?bosses.length+' bosses':'100 monsters'}</span></div>
      <nav class="bestiary-families" aria-label="Monster families">${families}</nav>
      <div class="inventory"><div class="collection-grid bestiary-grid">${cards}</div></div></div>`);
  }
  function detailsHero(id) {
    const h=A.HEROES[id],owned=A.hasHero(p,id),cost=A.RARITIES[h.rarity].craft;
    const growth=A.heroProgress(p,id);
    const stats=heroStats(id);
    const study=owned&&growth.xp<A.heroXPMax?button('study','Study +'+A.STUDY.xp+' XP '+icon('shard','icon inline-icon')+A.STUDY.cost,'',
      `data-id="${id}" ${p.shards<A.STUDY.cost||!A.canManage(p)?'disabled':''}`):'';

    const equipment=A.GEAR[A.equipped(p,id)];
    const adding=state.addSlot&&A.canAddHero(p);
    const swapNote=p.run&&!p.party.includes(id)?'<p class="quiet">'+
      (Object.hasOwn(p.run.reserve||{},id)?'This hero returns with their saved expedition HP.':adding?'This hero joins at full HP.':'This hero enters with the outgoing hero’s current health percentage.')+'</p>':'';
    const inParty=p.party.includes(id),member=p.run?.party.find(hero=>hero.id===id);
    const routeHP=member?'<p><b>'+member.hp+'/'+A.runMaxHP(p.run,member)+'</b> HP this expedition</p>':'';
    const statsDetail=[['Move speed',(10/stats.move).toFixed(2)+' paces/s'],['Attack speed',(10/stats.period).toFixed(2)+'/s'],
      ['Crit chance',stats.crit+'%'],['Crit damage',stats.critPower+'%'],['Guard',stats.guard],['Starting shield',stats.opening],
      ['Skill power',stats.skill],['Healing',stats.heal],['Ability haste',stats.abilityRate+'%']];
    const boons=inParty&&p.run?[
      p.run.ward?'Shrine ward: '+p.run.ward+' starting Shield':'',
      p.run.trained?'Camp training: +'+p.run.trained*A.ROOM_EFFECTS.train+' attack':'',
    ].filter(Boolean).join(' · '):'';
    const choose=!p.run&&state.screen==='party'?'':inParty&&state.screen==='party'
      ? button('go','Swap hero','primary','data-to="roster" '+(!A.canManage(p)?'disabled':''))
      : button('assign',adding?'Add to party':'Assign to slot '+(state.slot+1),'primary',
      `data-id="${id}" ${!A.canManage(p)||(adding&&p.party.includes(id))?'disabled':''}`);
    modal(html(h.name),`<div class="inspect" ${rarity(h.rarity)}>
      ${sprite(id)}<div><div class="row">${badge(h.role)}${badge(A.RARITIES[h.rarity].name,'rarity')}</div>
      <p>Level ${growth.level}${growth.next?' · '+growth.xp+'/'+growth.next+' XP':''}</p>
      <p><b>${stats.hp}</b> HP · <b>${stats.power}</b> attack · <b>${+stats.range.toFixed(2)}</b> range</p>${routeHP}</div></div>
      ${kitBlock(h,growth.talents,'dialog-kit',stats)}
      <details class="unit-combat-stats"><summary>Combat stats</summary><dl>${statsDetail.map(([label,value])=>
        `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl></details>
      ${owned?`<div class="gear-strip">${badge(equipment?.name||'Empty equipment slot')}</div>
        <label class="stance-label">Tactics <select data-plan="${id}" ${!A.canManage(p)?'disabled':''}>${Object.entries(A.PLANS).map(([k,plan])=>`<option value="${k}" ${(p.plans[id]||'hold')===k?'selected':''}>${plan.name}</option>`).join('')}</select></label>
        <p class="quiet">${A.PLANS[p.plans[id]||'hold'].desc}</p>${swapNote}${boons?'<p class="quiet">'+boons+'</p>':''}${inParty?synergyStrip(p.party):''}<div class="row">${choose}${button('equipHero','Manage gear','',`data-id="${id}"`)}${button('skillHero','Upgrades','',`data-id="${id}"`)}${study}</div>`:
        button('craftHero','Recruit '+icon('shard','icon inline-icon')+cost,'primary',`data-id="${id}" ${p.shards<cost||!A.canManage(p)?'disabled':''}`)}`);
  }

  const statName={hp:'HP',power:'attack',range:'range',period:'attack speed',move:'move speed',guard:'Guard',heal:'healing',skill:'skill power'};
  const gearText=(item)=>Object.entries(item.stats).map(([k,value])=>(value>0?'+':'')+value+' '+statName[k]).join(' · ');
  const gearFilters=[['All','cards'],['Weapon','blade'],['Armor','mail'],['Charm','ring']];
  const armoryHero=()=>p.run?(p.party.includes(p.run.starter?.hero)?p.run.starter.hero:p.party[0]):A.selectedStarter(p);
  function armoryItems(filter) {
    const hero=armoryHero(),equipped=A.equipped(p,hero),{columns,rows}=A.media.gearAtlas();
    const found=[], locked=[];
    const items=Object.values(A.GEAR).filter(item=>filter==='All'||item.slot===filter);
    for(const item of items) {
      const owned=A.canUseGear(p,hero,item.id);
      const selected=item.id===equipped;
      const fits=A.canFitGear(hero,item.id);
      const name=owned?item.name:`Undiscovered ${item.slot.toLowerCase()}`;
      const detail=owned?[gearText(item),item.trigger&&A.TRIGGERS[item.trigger],selected?'Equipped':!fits?'Fits Rangers, Mages and Supports':null].filter(Boolean).join(' · '):
        `${A.RARITIES[item.rarity].name} · Find in Armory packs or forge with shards`;
      const [row,column]=item.id.slice(1).split('_').map(Number);
      const art=`<span class="camp-armory-icon" aria-hidden="true" style="background-position:${column*100/(columns-1)}% ${row*100/(rows-1)}%"></span>`;
      const available=owned&&fits&&A.canManage(p);
      (owned?found:locked).push(button('equipCampItem',art,`camp-armory-item${owned?'':' unowned'}`,
        `data-id="${item.id}" aria-pressed="${selected}" ${available?'':'aria-disabled="true"'} ${tipAttrs(name,detail)}`));
    }
    return found.join('')+locked.join('');
  }
  function openCampArmory(trigger) {
    campOverlayMode('camp-armory');
    const filters=gearFilters.map(([key,glyph])=>button('filterCampArmory',atlasThumb(A.media.iconCell(glyph),'camp-atlas-thumb')+(key==='Weapon'?'Weapons':key),
      'camp-armory-filter',`data-id="${key}" aria-pressed="${key==='All'}"`)).join('');
    const {src,columns,rows}=A.media.gearAtlas();
    campDialog.innerHTML=`<div class="camp-shop-surface${managementBackdrop()}">
      ${campShopHeader('camp-armory-title','Armory')}
      <div class="camp-armory-filters" role="group" aria-label="Equipment categories">${filters}</div>
      <div class="camp-armory-grid" role="group" aria-label="Equipment"
        style="--armory-art:url('${attr(src)}');--armory-scale:${columns*100}% ${rows*100}%">${armoryItems('All')}</div></div>`;
    showCampOverlay(trigger,'camp-armory-title',[campArmoryURL(),gearSilhouettesURL]);
  }
  function filterCampArmory(control) {
    hideTip();
    control.parentElement.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed','false');
    control.setAttribute('aria-pressed','true');
    const grid=campDialog.querySelector('.camp-armory-grid');
    grid.innerHTML=armoryItems(control.dataset.id);
    grid.scrollTop=0;
  }
  function equipCampItem(control) {
    if(control.getAttribute('aria-pressed')==='true') return;
    if(!A.equip(p,armoryHero(),control.dataset.id)){cue('deny');return;}
    cue('block');save();
    const previous=control.parentElement.querySelector('[aria-pressed="true"]');
    if(previous) {
      previous.setAttribute('aria-pressed','false');
      previous.dataset.explain=previous.dataset.explain.replace(/ · Equipped$/,'');
    }
    control.setAttribute('aria-pressed','true');
    control.dataset.explain+=' · Equipped';
    if(tipTarget===control){hideTip();showTip(control);}
  }
  function gear(keep=false) {
    const scroll=keep?root.querySelector('.inventory')?.scrollTop||0:0;
    if(!A.hasHero(p,state.gearHero)) state.gearHero=p.run?p.party[0]:A.selectedStarter(p);
    const list=Object.values(A.GEAR).filter(g=>state.gearSlot==='All'||g.slot===state.gearSlot);
    const owned=Object.keys(p.gear).length;
    const tiles=list.map(item=>{
      const has=A.canUseGear(p,state.gearHero,item.id),owner=A.equipOwner(p,item.id);
      return button('item',itemArt(item.id,'gear','gear-icon'),'collection-tile gear-tile '+(has?'owned':'unowned')+(owner?' in-party':''),
        tipAttrs(has?item.name:'Undiscovered '+item.slot.toLowerCase(),has?item.slot+' · '+gearText(item)+(owner?' · On '+A.HEROES[owner].name:''):A.RARITIES[item.rarity].name+' · Find in Armory packs or forge with shards',acquired('gear',item.id))+
        ' '+rarity(item.rarity)+' data-id="'+item.id+'"');
    }).join('');
    const filters=gearFilters.map(([key,glyph])=>
      symbol('gearFilter',glyph,key,'',state.gearSlot===key?'current':'','data-id="'+key+'"')).join('');
    manageScreen('gear',`<div class="collection-board"><div class="manage-filters">${collectionTools('gear')}<span class="filter-divider"></span>${filters}<span class="collection-count">Equipping ${html(A.HEROES[state.gearHero].name)} · ${owned} / ${Object.keys(A.GEAR).length} found</span></div>
      <div class="inventory"><div class="collection-grid gear-grid">${tiles||'<p>No equipment matches this filter.</p>'}</div></div></div>`);
    root.querySelector('.inventory').scrollTop=scroll;
  }
  function detailsGear(id) {
    const g=A.GEAR[id],cost=A.RARITIES[g.rarity].craft,owner=A.equipOwner(p,id),hero=A.HEROES[state.gearHero];
    const before=A.GEAR[A.equipped(p,hero.id)];
    const blocked=g.icon==='bow'&&!['Mage','Ranger','Support'].includes(hero.role);
    modal(html(g.name),`<div class="inspect" ${rarity(g.rarity)}>
      ${itemArt(id,'gear','gear-icon')}<div><div class="row">${badge(g.slot)}${badge(A.RARITIES[g.rarity].name,'rarity')}</div>
      <p>${gearText(g)}</p></div></div>
      ${g.trigger?`<p>${A.TRIGGERS[g.trigger]}</p>`:''}
      ${before&&before.id!==id?`<p class="quiet">Replaces ${html(before.name)} · ${gearText(before)}</p>`:''}
      ${owner?`<p>Equipped by ${html(A.HEROES[owner].name)}.</p>`:''}
      ${blocked?'<p class="quiet">Longbows fit Rangers, Mages and Supports.</p>':''}
      ${A.canUseGear(p,hero.id,id)?button(owner===hero.id?'unequip':'equip',owner===hero.id?'Unequip':owner?'Move to '+html(hero.name):'Equip on '+html(hero.name),'primary',`data-id="${id}" ${!A.canManage(p)||blocked?'disabled':''}`):
        button('craftGear','Forge '+icon('shard','icon inline-icon')+cost,'primary',`data-id="${id}" ${p.shards<cost||!A.canManage(p)?'disabled':''}`)}`);
  }


  // Tree board coordinates on a 1000x360 grid: ability branch left, body branch right, capstone choice on top.
  const pointsLayout={innate:[500,250],a1:[350,250],a1x:[200,250],a2:[350,140],b1:[650,250],b2:[800,250],b3:[800,140],b4:[650,140],
    c1:[420,45],c2:[580,45]};
  const treeLinks=[['M500 250H350','a1'],['M500 250V296H200V250','a1x'],['M350 250V140','a2'],['M200 250V196H350V140','a2'],
    ['M500 250H650','b1'],['M650 250H800','b2'],['M800 250V140','b3'],['M800 140H650','b4'],
    ['M350 140V45H420','c1'],['M650 140V45H580','c2'],['M500 250V315','']];
  function kitBlock(hero,talents,cls='kit',stats) {
    const {ability,passive}=A.kitText(hero,talents);
    return (ability?`<div class="${cls}-part"><h3>${html(ability.name)} <small>${abilityCost(ability,stats)}</small></h3>
      <p>${html(ability.text)}${ability.resource?' Charges when dealing or taking HP damage.':''}</p></div>`:'')+
      (passive?`<div class="${cls}-part"><h3>${html(passive.name)} <small>Passive</small></h3><p>${html(passive.text)}</p></div>`:'');
  }
  function heroUpgradeTree(hero,g,preview=false) {
    const nodes=A.TREES[hero.id];
    const at=id=>nodes.find(node=>node.id===id);
    const iconFor=node=>treeIcon(hero,node);
    const locate=id=>'style="--x:'+pointsLayout[id][0]/10+'%;--y:'+pointsLayout[id][1]/3.6+'%"';
    const block=node=>A.perkBlock(hero.id,node,g.talents,g.level,g.points);
    const ready=node=>A.canManage(p)&&!block(node);
    const card=node=>{
      const why=block(node),learned=why==='learned';
      const needs=node.needs.flatMap(req=>req.split('|').some(id=>g.talents.includes(id))?[]:[req.split('|').map(id=>at(id)?.name).filter(Boolean).join(' or ')]);
      const status=learned?'Learned':why==='other'?'Locked by your other choice':why==='level'?'Level '+node.level:
        why==='needs'?'Requires '+needs.join(' + '):!A.canManage(p)?'Between battles':why==='points'?'Need 1 upgrade point':'Learn for 1 point';
      const tone=learned?'learned':why==='other'?'excluded':ready(node)?'available':'locked';
      return symbol('learn',iconFor(node),node.name,node.text+(node.group?' Choose one of two.':''),'talent-node '+tone,
        locate(node.id)+' data-id="'+node.id+'" data-hero="'+hero.id+'" data-foot="'+attr(status)+'" data-tone="'+tone+'" '+(!ready(node)||learned?'aria-disabled="true"':''));
    };
    // The a1x branch and its link into a2 only exist for heroes with a first-pick choice.
    const lines=treeLinks.filter(([d,id])=>!id||(at(id)&&(!d.startsWith('M200')||at('a1x'))))
      .map(([d,id])=>{
        const state=g.talents.includes(id)?'lit':id&&ready(at(id))?'ready':'';
        return (state?'<path d="'+d+'" class="glow '+state+'"/>':'')+'<path d="'+d+'" class="'+state+'"/>';
      }).join('')+
      '<path d="M420 45H580" class="choice'+(g.talents.some(id=>at(id)?.group==='capstone')?' lit':'')+'"/>';
    const {ability,passive}=A.kitText(hero,g.talents);
    const kit=[ability,passive].filter(Boolean);
    const sourceAttrs=locate('innate')+' '+tipAttrs(hero.name,preview?kit.map(part=>part.name+' · '+part.text).join(' · '):
      'Level '+g.level+' · '+kit.map(part=>part.name).join(' · '),acquired('hero',hero.id));
    const portrait=sprite(hero.id);
    const source=preview?'<span class="manage-icon talent-node innate" tabindex="0" '+sourceAttrs+'>'+portrait+'</span>':
      button('hero',portrait,'manage-icon talent-node innate',sourceAttrs+' data-id="'+hero.id+'"');
    const labels='<span class="tree-label" style="--x:'+(at('a1x')?27.5:35)+'%;--y:86%">Ability</span><span class="tree-label" style="--x:72.5%;--y:86%">Body</span>'+
      '<span class="tree-label" style="--x:50%;--y:3%">Choose one</span>';
    return '<div class="upgrade-board" role="group" aria-label="Upgrade tree"><svg class="upgrade-links" viewBox="0 0 1000 360" preserveAspectRatio="none" aria-hidden="true">'+
      lines+'</svg>'+labels+source+nodes.map(card).join('')+gearSocket(hero.id,'tree-equipment',preview)+'</div>';
  }
  function talents() {
    if(!A.hasHero(p,state.skillHero)) state.skillHero=p.party[0];
    const hero=A.HEROES[state.skillHero],g=A.heroProgress(p,hero.id);
    manageScreen('talents','<aside class="kit-summary" aria-label="Current kit">'+kitBlock(hero,g.talents)+'</aside>'+heroUpgradeTree(hero,g));
  }

  // Relic cards keep their team-wide effect visible.
  function relics() {
    const active=A.RELICS[p.relic];
    const found=p.run?.foundRelics||[];
    const owned=Object.keys(A.RELICS).filter(id=>p.relics[id]).length;
    const cards=Object.entries(A.RELICS).sort(([a],[b])=>Number(!!p.relics[b])-Number(!!p.relics[a])).map(([id,r])=>{
      const has=p.relics[id],equipped=p.relic===id,onRun=found.includes(id);
      const state=equipped?'Keepsake':onRun?'Active this run':has?'Collected':'Undiscovered';
      return `<button type="button" class="relic-card ${equipped||onRun?'current':has?'':'locked'}" ${rarity(r.rarity)} data-act="relicInspect" data-id="${id}">
        ${icon(r.icon,'relic-card-icon')}<span><b>${html(r.name)}</b><small>${html(r.text)}</small><em>${A.RARITIES[r.rarity].name} · ${state}</em></span></button>`;
    }).join('');
    manageScreen('relics',`<div class="card-board">
      <header class="card-board-head">${icon(active?.icon||'idol','card-board-icon')}<div><h2>${active?html(active.name):'Relics'}</h2>
        <p>Equip one keepsake. Relics found during an expedition activate and stack for that run.</p></div><span class="card-board-count">${owned} / ${Object.keys(A.RELICS).length} found</span></header>
      <div class="relic-cards">${cards}</div></div>`);
  }
  function detailsRelic(id) {
    const item=A.RELICS[id];
    if(!item) return;
    const equipped=p.relic===id,found=p.run?.foundRelics?.includes(id);
    const action=p.relics[id]&&A.canManage(p)?button('setRelic',equipped?'Remove keepsake':'Equip as keepsake','primary',
      'data-id="'+(equipped?'none':id)+'"'):'';
    modal(html(item.name),`<div class="inspect">${icon(item.icon,'relic-card-icon')}<div>
      <p class="chest-rarity" ${rarity(item.rarity)}>${A.RARITIES[item.rarity].name} relic</p><p>${html(item.text)}</p>
      ${found?'<p>Active for this expedition.</p>':''}${action}</div></div>`);
  }
  function hideTip() {
    if(tipTarget) tipTarget.removeAttribute('aria-describedby');
    tipTarget=null;tip.hidden=true;
  }
  function showTip(target) {
    if(!target||tipTarget===target||document.body.classList.contains('loadout-dragging')) return;
    const card=target.closest('.pull');
    if(card&&!card.matches('.shown:not(.turning)')) return;
    hideTip();tipTarget=target;
    const tipHost=campDialog.contains(target)?campDialog:document.body;
    if(tip.parentElement!==tipHost) tipHost.append(tip);
    const detailed=p.settings.partyDetailed&&target.dataset.partyHero;
    tip.innerHTML='<strong>'+html(target.dataset.tip)+'</strong>'+
      (detailed?detailedPartyTip(detailed):
        (target.dataset.explain?'<span>'+html(target.dataset.explain)+'</span>':'')+
        (target.dataset.foot?'<em>'+html(target.dataset.foot)+'</em>':''));
    tip.classList.toggle('party-tip-detailed',!!detailed);
    tip.dataset.tone=target.dataset.tone||'';
    target.setAttribute('aria-describedby','party-tooltip');tip.hidden=false;
    tip.style.left='8px';tip.style.top='8px';
    const b=target.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
    const clampX=x=>Math.max(8,Math.min(innerWidth-w-8,x));
    const clampY=y=>Math.max(8,Math.min(innerHeight-h-8,y));
    let x=clampX(b.left+(b.width-w)/2),y=clampY(b.top>=h+18?b.top-h-9:b.bottom+9);
    if(target.matches('.draft-option')&&b.bottom+h+20<=innerHeight) y=b.bottom+12;
    if(target.matches('.tavern-starter-portrait')) {
      x=clampX(b.left-w>=17?b.left-w-9:b.right+9);
      y=clampY(b.top+3);
    }
    if(target.matches('.talent-node,.tree-equipment,.points-badge,.camp-node')){
      const scope=tipHost===campDialog?campDialog:root;
      const neighbors=[...scope.querySelectorAll('.talent-node,.tree-equipment,.points-badge,.camp-node')]
        .map(el=>el.getBoundingClientRect());
      const space=12,right=b.right+space,left=b.left-w-space,above=b.top-h-space,below=b.bottom+space;
      const options=[[right,above],[left,above],[right,b.top],[left,b.top],[right,below],[left,below],[x,above],[x,below]];
      let best=Infinity;
      for(const [rawX,rawY] of options) {
        const nextX=clampX(rawX),nextY=clampY(rawY);
        const area=rect=>Math.max(0,Math.min(nextX+w,rect.right)-Math.max(nextX,rect.left))*
          Math.max(0,Math.min(nextY+h,rect.bottom)-Math.max(nextY,rect.top));
        const score=area(b)*8+neighbors.reduce((sum,rect)=>sum+area(rect),0)+
          Math.abs(nextX-rawX)+Math.abs(nextY-rawY);
        if(score<best){best=score;x=nextX;y=nextY;}
      }
    }
    tip.style.left=x+'px';tip.style.top=y+'px';
  }

  function runScreen() {
    const r=p.run;
    if(!r){
      if(p.reveal) show('opening');
      else if(p.draft?.hero) show('starterDraft');
      else if(p.draft) confirmStarter();
      else show('difficulty');
      return;
    }
    const pack=A.combatPack(p);
    show(pack?.opened&&!pack.viewed?'combatReward':r.mode==='map'?'party':A.shopStock(p)?'dungeonShop':r.mode);
  }
  // Map icon cells in assets/ui/map-icons.png (4 x 2).
  const MAP_ICONS={battle:0,elite:1,treasure:2,camp:3,event:4,boss:5,entrance:7};
  // Reading order of the hand-inked atlas, six cells per row.
  const routeInkSymbols=[
    'hollowheart','jelly-sovereign','veil-knight','velvet-temptress-boss','dawn-seraph','muck-warlord',
    'ossuary-regent','winter-lich','gloam-manticore','caldera-atlas','ashen-duchess','spore-monarch',
    'clockwork-titan','cinder-wyrm','queen','stag','shop',
  ];
  const routeInkTime={line:1000,scribble:680,hold:380};
  const routeScribbles=[
    'M5 15 Q23 11 48 12 Q54 13 48 16 L8 23 Q2 25 9 26 L49 26 Q54 26 48 29 L8 37 Q4 39 9 39 L50 36 Q54 35 48 39 L17 46',
    'M8 12 L48 17 Q52 18 47 19 L5 22 Q2 23 8 24 L49 30 Q54 31 48 32 L8 36 Q5 38 10 39 L44 43',
    'M6 15 Q20 11 47 10 Q51 10 47 13 L10 24 Q5 26 12 25 L50 25 Q55 25 48 28 L6 37 Q4 38 10 40 L48 39 Q51 39 46 41 L23 46',
    'M6 11 Q27 11 49 16 Q53 17 47 19 L8 22 Q3 23 8 24 L46 25 Q52 25 49 28 L7 35 Q3 36 9 37 L49 38 L31 45',
  ];
  const mapIcon=(name,cls='map-icon')=>{
    const ink=routeInkSymbols.indexOf(name);
    if(ink>=0) return atlasThumb({src:routeInkSymbolsURL,columns:6,rows:3,column:ink%6,row:Math.floor(ink/6)},cls+' map-ink');
    const i=MAP_ICONS[name]??MAP_ICONS.boss;
    return `<i class="${cls}" style="background-position:${(i%4)/3*100}% ${Math.floor(i/4)*100}%" aria-hidden="true"></i>`;
  };
  function defeatMark(fresh=false,legend=false) {
    return `<span class="route-defeat-mark${fresh?' fresh':''}${legend?' defeat-legend':''}" aria-hidden="true">
      ${icon('heart','defeat-half left')}${icon('heart','defeat-half right')}</span>`;
  }
  // Coordinates are percentages of the writing area, left to right across the scroll.
  function roomSpot(room,layer,shift) {
    const random=A.rng(room.seed^0x2f6b);
    const lane=layer.length===1?50:18+room.lane*32;
    const jitter=room.type==='boss'?0:1;
    return [15+room.floor*11.4+shift+(random()-.5)*2.4*jitter,lane+(random()-.5)*9*jitter];
  }
  function routeInk([x,y],[endX,endY],bend,seed) {
    const dx=endX-x,dy=endY-y,widthScale=3,length=Math.hypot(dx*widthScale,dy);
    const nx=-dy/(length*widthScale),ny=dx*widthScale/length;
    const random=A.rng(seed^0x51a927f3),lean=(random()-.5)*1.8;
    const points=[[x,y]];
    for(let step=1;step<=5;step++) {
      const t=(step+(random()-.5)*.48)/6;
      const offset=(lean+(random()-.5)*2.25)*Math.sin(Math.PI*t);
      points.push([x+dx*t+nx*offset,y+dy*t+ny*offset+2*bend*t*(1-t)]);
    }
    points.push([endX,endY]);
    const pair=point=>point.map(value=>value.toFixed(2)).join(' ');
    let path='M'+pair(points[0]);
    for(let i=0;i<points.length-1;i++) {
      const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(points.length-1,i+2)];
      const control1=b.map((value,axis)=>value+(c[axis]-a[axis])/7);
      const control2=c.map((value,axis)=>value-(d[axis]-b[axis])/7);
      path+=' C'+pair(control1)+' '+pair(control2)+' '+pair(c);
    }
    return path;
  }
  function vitals(party,selected,editable) {
    return party.map(h=>{
      const hero=A.HEROES[h.id], cap=A.runMaxHP(p.run,h);
      const fresh=acquired('hero',h.id),marker=fresh?' data-acquired="true"':'';
      const card=`${sprite(h.id)}<span class="member-body"><b class="member-name">${html(hero.name)}</b>
        ${fresh?'<span class="sr-only">New this round</span>':''}<i class="vital"><i class="vital-fill" style="width:${Math.max(0,h.hp/cap*100)}%"></i><small class="vital-text">${h.hp}/${cap}</small></i></span>`;
      return editable?`<button type="button" class="battle-member ${selected===h.id?'selected':''}"${marker} data-act="deployHero" data-id="${h.id}" aria-pressed="${selected===h.id}">${card}</button>`:
        `<div class="battle-member"${marker}>${card}</div>`;
    }).join('');
  }
  function map(drawClear=false) {
    const r=p.run, reachable=new Set(A.available(r).map(n=>n.id)), spots=new Map();
    const spacing=A.rng(r.seed^0x2278f17c);
    r.rooms.forEach((layer,floor)=>{
      const shift=r.routeVersion===3&&floor>0&&floor<r.rooms.length-1?(spacing()-.5)*4:0;
      layer.forEach(room=>spots.set(room.id,roomSpot(room,layer,shift)));
    });
    const here=r.visits.at(-1), start=[3.8,50],losses=new Set(r.losses);
    const fresh=drawClear&&!reduced.matches&&spots.has(here)?here:null;
    const visitedFrom=new Map(r.visits.map((id,i)=>[id,r.visits[i-1]??null]));
    const paths=[],trail=[];
    const addLink=(from,to,seed)=>{
      const a=from?spots.get(from.id):start,b=spots.get(to.id);
      const bend=(((seed>>>0)%7)-3)*.75;
      if(visitedFrom.get(to.id)===(from?.id??null)) {
        const d=routeInk(a,b,bend,seed), tip=to.id===fresh;
        trail.push(`<path d="${d}" class="ink-pressure${tip?' fresh-pressure':''}"/><path d="${d}" class="walked${tip?' fresh-ink':''}"/>`);
        return;
      }
      const open=(from?.id??undefined)===here&&reachable.has(to.id);
      const state=open?'next':(from?from.floor<r.floor:!!here)?'faded':'';
      const [x1,y1]=a,[x2,y2]=b;
      paths.push(`<path d="M${x1} ${y1}Q${(x1+x2)/2} ${(y1+y2)/2+bend} ${x2} ${y2}" class="${state}"/>`);
    };
    for(const room of r.rooms[0]) addLink(null,room,room.seed);
    r.rooms.slice(0,-1).forEach((layer,i)=>layer.forEach(room=>{
      const targets=A.routeTargets(r,room);
      // Preserve ink from routes completed before adjacent lanes became required.
      for(const next of r.rooms[i+1]) {
        if(!targets.includes(next)&&visitedFrom.get(next.id)===room.id) targets.push(next);
      }
      for(const next of targets) addLink(room,next,room.seed^next.seed);
    }));
    const nodes=r.rooms.flat().map(room=>{
      const [x,y]=spots.get(room.id),ok=reachable.has(room.id),done=visitedFrom.has(room.id);
      const bossId=room.bossId||(room.type==='boss'?A.encounter({...r,selected:room,bossRevision:1})[0].id:null);
      const name=bossId?A.ENEMIES[bossId].name:A.ROOMS[room.type].name;
      const glyph=mapIcon(bossId||room.type);
      const lost=losses.has(room.id),newMark=room.id===fresh;
      const state=ok?'reachable':lost?'lost':done?'visited':room.floor<r.floor?'skipped':room.floor===r.floor?'off-route':'ahead';
      const mark=lost?defeatMark(newMark):done?`<svg class="route-scribble${room.id===fresh?' fresh':''}" viewBox="0 0 56 56" aria-hidden="true">
        <path pathLength="1" d="${routeScribbles[(room.seed>>>0)%routeScribbles.length]}"/></svg>`:'';
      return `<button class="route-node ${room.type} ${state}${bossId?' named-boss':''}" data-act="room" data-id="${room.id}"${bossId?` data-boss="${bossId}"`:''} style="--x:${x}%;--y:${y}%" ${ok&&!fresh?'':'disabled'}
        ${tipAttrs(lost?name+' · Defeat':name,'Room '+(room.floor+1)+(ok?' · Reachable':lost?' · Life lost':done?' · Cleared':state==='off-route'?' · No path from your last room':''))}>${glyph}${mark}
        ${ok||bossId?`<span class="route-label">${html(name)}</span>`:''}</button>`;
    }).join('');
    const entrance=`<span class="route-entrance" style="--x:${start[0]}%;--y:${start[1]}%">${mapIcon('entrance','map-seal')}</span>`;
    const legend=['battle','elite','treasure','camp','event','shop','boss'].filter(type=>type!=='shop'||r.rooms.some(layer=>layer.some(room=>room.type==='shop'))).map(type=>`<li>${mapIcon(type,'legend-icon')}<span>${A.ROOMS[type].name}</span></li>`).join('');
    const relicCount=A.activeRelics(r).length;
    const boons=[relicCount&&plural(relicCount,'active relic'),r.ward&&'Ward +'+r.ward+' Shield',r.trained&&'Trained +'+r.trained*A.ROOM_EFFECTS.train+' attack'].filter(Boolean);
    const floor='Floor '+Math.min(r.rooms.length,r.floor+1)+' of '+r.rooms.length;
    set(`${top(floor,'hub',true)}<div class="route-screen">
      <div class="route-viewport"><section class="route-table" aria-label="Dungeon Route"><div class="route-sheet">
        <div class="route-plot"${fresh?` data-drawing aria-busy="true" style="--ink-draw:${routeInkTime.line}ms;--ink-mark:${routeInkTime.scribble}ms"`:''}>
          <svg class="route-paths" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${paths.join('')+trail.join('')}</svg>
          ${entrance}${nodes}
        </div>
        <ul class="route-key" aria-label="Map legend">${legend}${losses.size?'<li>'+defeatMark(false,true)+'<span>Defeat</span></li>':''}</ul>
      </div></section></div>
      <footer class="route-status">
        <details class="route-status-menu">
          <summary class="button small route-status-toggle">Expedition</summary>
          <div class="route-status-panel">
            <div class="route-party" role="group" aria-label="Party health">${vitals(r.party)}</div>
            ${boons.length?`<p class="route-boons">${boons.map(html).join(' · ')}</p>`:''}
            ${button('go','Relics','small','data-to="relics"')}
            ${button('abandon','End expedition','danger small route-abandon')}
          </div>
        </details>
      </footer>
    </div>`,'dungeon-page route-page');
    const status=root.querySelector('.route-status-menu');
    status.addEventListener('toggle',()=>cue(status.open?'click':'back'));
    status.addEventListener('keydown',event=>{
      if(event.key!=='Escape'||!status.open) return;
      status.open=false;
      status.querySelector('summary').focus();
    });
    const viewport=root.querySelector('.route-viewport');
    const plot=viewport.querySelector('.route-plot');
    const next=fresh?plot.querySelector('.route-scribble.fresh,.route-defeat-mark.fresh')?.closest('button'):plot.querySelector('.route-node.reachable');
    if(next&&viewport.scrollWidth>viewport.clientWidth) {
      const room=next.getBoundingClientRect(),frame=viewport.getBoundingClientRect();
      viewport.scrollLeft=room.left-frame.left+(room.width-frame.width)/2;
    }
    if(fresh) setTimeout(()=>{
      if(!plot.isConnected) return;
      plot.removeAttribute('data-drawing');
      plot.removeAttribute('aria-busy');
      for(const node of plot.querySelectorAll('.route-node.reachable')) node.disabled=false;
      for(const ink of plot.querySelectorAll('.fresh-ink,.fresh-pressure,.route-scribble.fresh,.route-defeat-mark.fresh'))
        ink.classList.remove('fresh-ink','fresh-pressure','fresh');
    },routeInkTime.line+routeInkTime.scribble+routeInkTime.hold);
  }

  function saveFormation(run) {
    for(const member of run.party) p.formation[member.id]=member.spot;
    save();
  }
  // ---------- Pre-battle loadout: party on the left, the arena in the middle, enemies on the right ----------
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function treeIcon(hero,node) {
    return node.group==='capstone'?'crown':node.id[0]==='a'?A.ROLES[hero.role].mark:
      node.hook||node.trigger||node.pedit||node.pfreq||node.pn?'lantern':'mail';
  }
  // Positions over the canvas, in percent of the arena, for a tile coordinate plus a world-pixel offset.
  const stageX=(x,y,inset,offset=0)=>inset+(1-2*inset)*((A.projectArenaX(x,y)+.5+offset/A.ARENA_SIZE.unit)/A.W);
  const stageAt=(x,y,inset,dy=0,dx=0)=>'left:'+stageX(x,y,inset,dx)*100+'%;top:'+(y+.5+dy/A.ARENA_SIZE.unit)/A.H*100+'%';
  const deployOutline=(side,inset)=>{
    const {left,right,top,bottom}=A.deploymentZone(side);
    const corners=[[left,top],[right,top],[right,bottom],[left,bottom]];
    const points=corners.map(([x,y])=>`${stageX(x,y,inset)*A.W},${y+.5+8/A.ARENA_SIZE.unit}`).join(' ');
    return `<polygon class="${side}" points="${points}" vector-effect="non-scaling-stroke"/>`;
  };
  // Invisible hit areas over the units drawn on the canvas: drag your heroes, click enemies for details.
  function stageOverlay(units,inset) {
    let enemyIndex=0;
    return units.map(u=>{
      const z='z-index:'+(10+Math.round(u.y*10));
      if(u.side==='enemy') {
        const def=A.ENEMIES[u.id],i=enemyIndex++;
        return `<button type="button" class="stage-unit enemy ${u.boss?'boss':''}" data-act="enemy" data-i="${i}" style="${stageAt(u.x,u.y,inset,-12)};${z}"
          ${tipAttrs(def.name,def.role+' · '+u.hp+'/'+u.max+' HP · Click for details')}></button>`;
      }
      const hero=A.HEROES[u.id],selected=state.selected===u.id;
      return `<button type="button" class="stage-unit party ${selected?'selected':''}" data-act="deployHero" data-id="${u.id}" aria-pressed="${selected}"
        style="${stageAt(u.x,u.y,inset,-12)};${z}" ${tipAttrs(hero.name,hero.role+' · '+u.hp+'/'+u.max+' HP · Drag to move')}></button>`+
        (root.classList.contains('launching')?'':prepGearClip(u,z,inset));
    }).join('');
  }
  function prepGearClip(unit,z,inset) {
    const id=unit.id,hero=A.HEROES[id],item=A.GEAR[A.equipped(p,id)];
    const detail=item?item.name+' · '+gearText(item):'Empty equipment slot';
    return button('prepFocus',item?itemArt(item.id,'gear','prep-slot-art'):icon('blade','prep-slot-empty'),
      'prep-slot stage-gear '+(item?'filled':'empty'),
      `data-id="${id}" style="${stageAt(unit.x,unit.y,inset,5,10)};${z}" aria-controls="prep-loadout"
        aria-expanded="${state.prepGearHero===id}" ${tipAttrs('Gear for '+hero.name,detail)}`);
  }
  function prepPartyCard(member) {
    const id=member.id,hero=A.HEROES[id],g=A.heroProgress(p,id);
    const cap=A.runMaxHP(p.run,member);
    const selected=state.selected===id;
    return `<article class="prep-card party ${selected?'selected':''}" ${rarity(hero.rarity)}>
      <button type="button" class="prep-card-main" data-act="prepSelect" data-id="${id}" aria-pressed="${selected}"
        ${tipAttrs(hero.name,hero.role+' · '+A.RARITIES[hero.rarity].name+' · Level '+g.level+(g.next?' · '+g.xp+'/'+g.next+' XP':''))}>
        ${sprite(id,false,'prep-card-sprite')}<span class="prep-card-text"><b>${html(hero.name)}</b><small>${hero.role} · Lv ${g.level}</small>
        <i class="vital"><i class="vital-fill" style="width:${Math.max(0,member.hp/cap*100)}%"></i><small class="vital-text">${member.hp}/${cap}</small></i></span></button>
      ${g.points?button('prepUpgradeHero','<i aria-hidden="true"></i>','prep-upgrade-star',
        `data-id="${id}" aria-haspopup="dialog" aria-expanded="false" aria-controls="${campDialog.id}"
          ${tipAttrs('Upgrades for '+hero.name,plural(g.points,'upgrade point')+' available')}`):''}
      </article>`;
  }
  function prepEnemyCards(units) {
    const metas=A.encounter(p.run);
    return units.filter(u=>u.side==='enemy').map((u,i)=>{
      const def=A.ENEMIES[u.id],s=A.stats(def),k=metas[i]?.scale||1;
      const skill=metas[i]?.bossKit?.moves[0].name||def.skill;
      return `<button type="button" class="prep-card enemy ${def.boss?'boss':''}" data-act="enemy" data-i="${i}" ${tipAttrs(def.name,html(skill)+' · Click for details')}>
        ${sprite(u.id,true,'prep-card-sprite')}<span class="prep-card-text"><b>${html(def.name)}</b><small>${def.boss?'Boss · ':u.minion?'Minion · ':def.rank==='elite'?'Elite · ':''}${def.role} · ${Math.max(1,Math.round(s.power*k))} ATK</small>
        <i class="vital enemy"><i class="vital-fill" style="width:${Math.max(0,u.hp/u.max*100)}%"></i><small class="vital-text">${u.hp}/${u.max}</small></i></span></button>`;
    }).join('');
  }
  function prepTile(act,id,art,cls,tip,attrs='') {
    return `<button type="button" class="prep-tile ${cls}" data-act="${act}" data-id="${id}" ${tip} ${attrs}>${art}</button>`;
  }
  const prepGearOwner=id=>p.run?.party.find(member=>A.equipped(p,member.id)===id)?.id;
  function prepGearItems(id) {
    const mine=A.equipped(p,id);
    const owned=Object.keys(A.GEAR).filter(item=>A.canUseGear(p,id,item)).sort((a,b)=>(b===mine)-(a===mine)||A.GEAR[b].rarity-A.GEAR[a].rarity);
    if(!owned.length) return '<p class="prep-empty">No equipment yet.</p>';
    return owned.map(item=>{
      const def=A.GEAR[item],owner=prepGearOwner(item),blocked=!A.canFitGear(id,item);
      const worn=owner?'Equipped to '+A.HEROES[owner].name:'Unequipped in this party';
      const action=blocked?'Longbows fit Rangers, Mages and Supports':item===mine?'Click to remove':
        (owner?'Click to move to ':'Click to equip on ')+A.HEROES[id].name;
      const art=itemArt(item,'gear','prep-gear-art')+(owner?sprite(owner,false,'prep-owner'):'');
      const label='<span><b>'+html(def.name)+'</b><small>'+html(owner===id?'Equipped':owner?'On '+A.HEROES[owner].name:def.slot)+'</small></span>';
      return prepTile('prepEquip',item,art+label,'gear-tile'+(item===mine?' current':'')+(blocked?' blocked':''),
        tipAttrs(def.name,def.slot+' · '+gearText(def)+' · '+worn+' · '+action,acquired('gear',item)),
        rarity(def.rarity)+' aria-pressed="'+(item===mine)+'"'+(blocked?' aria-disabled="true"':''));
    }).join('');
  }
  function prepUpgradeContent(hero) {
    const g=A.heroProgress(p,hero.id);
    const xp=g.next?g.xp+'/'+g.next+' XP':'Max level';
    return '<p class="unit-upgrades-status">Lv '+g.level+' · '+xp+' · '+plural(g.points,'upgrade point')+'</p>'+
      heroUpgradeTree(hero,g,true)+
      '<footer class="unit-upgrades-actions">'+button('prepStudy','Study +'+A.STUDY.xp+' XP '+icon('shard','icon inline-icon')+A.STUDY.cost,
        'small','data-hero="'+hero.id+'" '+(p.shards<A.STUDY.cost||!g.next?'disabled':''))+'</footer>';
  }
  function openPrepUpgrades(trigger) {
    const id=trigger.dataset.id;
    if(!p.run?.party.some(member=>member.id===id)) return;
    if(state.selected!==id) {
      state.selected=id;
      state.previewDraw?.();
      trigger=root.querySelector('[data-act="prepUpgradeHero"][data-id="'+id+'"]');
      if(!trigger) return;
    }
    const hero=A.HEROES[id];
    campOverlayMode('unit-upgrades');
    campDialog.innerHTML='<header class="unit-upgrades-header"><h2 id="unit-upgrades-title">'+html(hero.name)+'</h2>'+
      '<button type="button" class="camp-starter-close" data-act="closeCampOverlay" aria-label="Close upgrades" autofocus>×</button></header>'+
      '<div class="unit-upgrades-content">'+prepUpgradeContent(hero)+'</div>';
    showCampOverlay(trigger,'unit-upgrades-title',[],true);
  }
  function refreshPrepUpgradeDialog(hero) {
    hideTip();
    const content=campDialog.querySelector('.unit-upgrades-content');
    content.innerHTML=prepUpgradeContent(A.HEROES[hero]);
    return content;
  }
  function positionPrepGear() {
    const panel=root.querySelector('.prep-gear-panel');
    const clip=root.querySelector('.stage-gear[data-id="'+state.prepGearHero+'"]');
    if(!panel||panel.hidden||!clip) return;
    const game=root.getBoundingClientRect(),anchor=clip.getBoundingClientRect();
    const left=Math.max(8,game.left+8),right=Math.min(innerWidth,game.right)-8;
    const top=Math.max(8,game.top+8),bottom=Math.min(innerHeight,game.bottom)-8;
    const width=panel.offsetWidth,height=panel.offsetHeight;
    const x=anchor.right+width+8<=right?anchor.right+8:anchor.left-width-8;
    panel.style.left=Math.max(left,Math.min(x,right-width))-game.left+'px';
    panel.style.top=Math.max(top,Math.min(anchor.top-height*.3,bottom-height))-game.top+'px';
  }
  function closePrepGear(restore=false) {
    const id=state.prepGearHero;
    if(!id) return;
    state.prepGearHero=null;
    const panel=root.querySelector('.prep-gear-panel');
    if(panel) panel.hidden=true;
    const clip=root.querySelector('.stage-gear[data-id="'+id+'"]');
    clip?.setAttribute('aria-expanded','false');
    if(restore) clip?.focus({preventScroll:true});
    else hideTip();
  }
  function prepare() {
    const r=p.run,room=r.selected,board=A.board(room.layout);
    if(!A.media.ready(A.media.battleRequests(r,'prepare'))){show('prepare');return;}
    if(!r.party.some(member=>member.id===state.selected)) state.selected=r.party[0].id;
    state.prepGearHero=null;
    const units=A.preview(r);
    set(`${top(board.name+' · '+A.ROOMS[room.type].name,null,true)}
      <div class="prep-board">
        <aside class="prep-side party" aria-label="Your party">
          <header class="prep-side-head"><h2>Your Party</h2>${boostButton()}</header>
          <div class="prep-cards">${r.party.map(prepPartyCard).join('')}</div>
        </aside>
        <section class="prep-stage" aria-label="${attr(board.name)} arena">
          <canvas class="arena deployment" id="arena" tabindex="0" aria-label="Arena. Drag heroes or use arrow keys to move the selected hero."
            width="${A.ARENA_SIZE.width}" height="${A.ARENA_SIZE.height}"></canvas>
          <svg class="prep-zone" viewBox="0 0 ${A.W} ${A.H}" preserveAspectRatio="none" aria-hidden="true"></svg>
          <div class="prep-overlay">${stageOverlay(units)}</div>
        </section>
        <aside class="prep-side enemy" aria-label="Enemies">
          <header class="prep-side-head"><h2>Enemies</h2></header>
          <div class="prep-cards">${prepEnemyCards(units)}</div>
        </aside>
        ${button('fight','Battle','primary prep-battle')}
      </div>
      <aside class="prep-gear-panel" id="prep-loadout" hidden></aside>`,'dungeon-page battle-page prep-page');
    const canvas=document.getElementById('arena'),stage=root.querySelector('.prep-stage'),overlay=root.querySelector('.prep-overlay'),zone=root.querySelector('.prep-zone');
    let zoneInset;
    const draw=(hidden=null)=>{
      const now=A.preview(r).filter(unit=>unit.side!=='party'||unit.id!==hidden);
      const selected=root.classList.contains('launching')?null:state.selected;
      A.drawArena(canvas,board,{units:now},null,0,[],{selected,freshHeroes:p.acquired.hero});
      const inset=A.arenaInset(canvas);
      if(zoneInset!==inset){
        zoneInset=inset;zone.innerHTML=deployOutline('party',inset)+deployOutline('enemy',inset);
      }
      overlay.innerHTML=stageOverlay(now,inset);
      positionPrepGear();
    };
    draw();
    // The arena renders at its on-screen size, so redraw it whenever that changes.
    arenaObserver=new ResizeObserver(()=>{if(canvas.isConnected){A.resizeArena(canvas);draw();}});
    arenaObserver.observe(canvas);
    const toTile=e=>{
      const box=canvas.getBoundingClientRect();
      const inset=A.arenaInset(canvas);
      const x=((e.clientX-box.left)/box.width-inset)/(1-2*inset)*A.W-.5;
      const y=(e.clientY-box.top)/box.height*A.H-.5;
      return [A.unprojectArenaX(x,y),y];
    };
    const deployEvents=new AbortController(),options={signal:deployEvents.signal};
    canvas.addEventListener('click',e=>{
      closePrepGear();
      if(A.runDeploy(r,state.selected,...toTile(e))) {cue('aim');saveFormation(r);draw();}
    },options);
    state.prepDrag={stage,draw,toTile,dispose:()=>deployEvents.abort()};
    canvas.addEventListener('keydown',e=>{
      const step={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
      if(!step) return;
      e.preventDefault();
      const hero=r.party.find(h=>h.id===state.selected);
      if(hero&&A.runDeploy(r,state.selected,hero.spot[0]+step[0]*.25,hero.spot[1]+step[1]*.25)){cue('aim');saveFormation(r);draw();}
    },options);
    state.previewDraw=()=>{draw();refreshPrep();};
    const battleArt=A.media.battleRequests(r,'battle');
    A.media.retainMonsters(battleArt);
    A.media.loadRequests(battleArt).catch(()=>{});
    battleWorker();
  }
  function refreshPrep() {
    const panel=root.querySelector('.prep-gear-panel'),cards=root.querySelector('.prep-side.party .prep-cards');
    if(!panel||!p.run) return;
    hideTip();
    cards.innerHTML=p.run.party.map(prepPartyCard).join('');
    const id=state.prepGearHero;
    panel.hidden=!id;
    if(!id) return;
    const hero=A.HEROES[id],scroll=panel.querySelector('.prep-gear-list');
    const keep=panel.dataset.hero===id?scroll?.scrollTop||0:0;
    panel.dataset.hero=id;
    panel.setAttribute('aria-label','Gear for '+hero.name);
    panel.innerHTML='<header><b>'+html(hero.name)+'</b>'+button('prepCloseGear','×','prep-gear-close','aria-label="Close gear"')+'</header>'+
      '<div class="prep-gear-list">'+prepGearItems(id)+'</div>';
    panel.querySelector('.prep-gear-list').scrollTop=keep;
    positionPrepGear();
  }
  function loadoutSource(el) {
    if(!A.canManage(p)||el.disabled) return null;
    const {act,id,hero}=el.dataset;
    let kind,key,owner;
    if(act==='item'||act==='prepEquip') {kind='gear';key=id;owner=state.screen==='gear'?state.gearHero:state.prepGearHero||state.selected;}
    if(act==='loadoutSlot'||act==='prepFocus') {kind='gear';owner=hero||id;key=A.equipped(p,owner);}
    if(act==='selectStarter'&&!A.canStartWith(p,id)) return null;
    if(['selectStarter','prepSelect','deployHero','pickManagementHero'].includes(act)||(act==='hero'&&el.matches('.collection-tile'))) {
      kind='hero';key=id;
    }
    if(act==='relicInspect') {kind='relic';key=id;}
    if(!key) return null;
    if(kind==='gear'&&A.canUseGear(p,owner,key)) return {kind,id:key,owner:state.screen==='prepare'?prepGearOwner(key):A.equipOwner(p,key),art:A.gearURL(key)};
    if(kind==='hero'&&A.hasHero(p,key)) return {kind,id:key,art:A.heroURL(key),fromArena:act==='deployHero'};
    if(kind==='relic'&&p.relics[key]) return {kind,id:key,art:A.iconURL(A.RELICS[key].icon)};
    return null;
  }
  function loadoutTarget(payload,hit,event) {
    if(!hit||!root.contains(hit)) return null;
    const starter=hit.closest('.starter-slot');
    if(starter&&payload.kind==='hero'&&root.classList.contains('tavern-party')) {
      return A.canStartWith(p,payload.id)&&starter.dataset.id!==payload.id?
        {element:starter,starter:true}:null;
    }
    const slot=hit.closest('.starter-slot,.party-slot,.hero-slot[data-i],.manage-hero,.prep-card.party,.stage-unit.party,.stage-gear,.gear-slot[data-hero]');
    const hero=slot?.dataset.hero||slot?.dataset.id||slot?.querySelector('.prep-card-main')?.dataset.id;
    if(payload.kind==='gear') {
      if(hero&&hero!==payload.owner&&A.canUseGear(p,hero,payload.id)&&A.canFitGear(hero,payload.id)) {
        return {element:slot,hero};
      }
      const tray=hit.closest('.prep-gear-list,.gear-grid');
      if(tray&&payload.owner&&A.equipped(p,payload.owner)===payload.id&&!hit.closest('.gear-tile')) return {element:tray,remove:true};
    }
    if(payload.kind==='relic') {
      const pedestal=hit.closest('.relics-content .card-board-head')||slot;
      if(pedestal&&p.relic!==payload.id) return {element:pedestal};
    }
    if(payload.kind==='hero') {
      const arena=hit.closest('.prep-stage'),deploy=state.prepDrag;
      if(arena&&deploy&&A.deployPoint(deploy.toTile(event))) return {element:arena,arena:true};
      if(hero&&hero!==payload.id) return {element:slot,slot:p.party.indexOf(hero)};
      const add=hit.closest('.add-hero,.party-column');
      if(add&&A.canAddHero(p)&&!p.party.includes(payload.id)) return {element:add,slot:p.party.length};
    }
    return null;
  }
  function dropLoadout(payload,target,event) {
    const {kind,id}=payload;
    let changed;
    if(target.starter) {
      changed=A.chooseStarter(p,id);
      if(changed&&!p.run) state.gearHero=id;
    } else if(kind==='gear') {
      changed=target.remove?A.unequip(p,payload.owner,id):A.equip(p,target.hero,id);
      if(changed&&target.hero) state.gearHero=state.selected=target.hero;
    } else if(kind==='relic') changed=A.equipRelic(p,id);
    else {
      const r=p.run;
      const deploy=target.arena&&state.prepDrag;
      const existing=p.party.indexOf(id);
      if(deploy) {
        if(existing<0) {
          const slot=A.canAddHero(p)?p.party.length:p.party.indexOf(state.selected);
          changed=A.assignParty(p,slot,id);
        }
        changed=A.runDeploy(r,id,...deploy.toTile(event))||changed;
        if(changed) saveFormation(r);
      } else changed=A.assignParty(p,target.slot,id);
      if(changed) {
        state.slot=p.party.indexOf(id);
        if(state.screen==='party') state.partyPick=id;
        state.gearHero=state.skillHero=state.selected=id;
      }
    }
    if(!changed) return false;
    cue(kind==='gear'?'block':kind==='relic'?'buff':'aim');
    save();
    if(state.screen==='prepare') state.previewDraw?.();
    else refreshManagement();
    return true;
  }
  cancelLoadoutDrag=A.bindLoadoutDrag(root,loadoutSource,loadoutTarget,dropLoadout,
    payload=>{
      hideTip();
      if(payload.kind==='hero'&&state.prepDrag) {
        closePrepGear();
        state.prepDrag.stage.classList.add('dragging');
        if(payload.fromArena) state.prepDrag.draw(payload.id);
      }
    },
    changed=>{
      if(!state.prepDrag) return;
      state.prepDrag.stage.classList.remove('dragging');
      if(!changed) state.prepDrag.draw();
    });
  const lookup=(u)=>(u?.side==='enemy'?A.ENEMIES:A.HEROES)[u?.id];
  let worker,workerFailed=false,jobId=0;
  const simulations=new Map();
  function battleWorker() {
    if(worker||workerFailed||typeof Worker!=='function') return worker;
    try {
      worker=new Worker('js/party-sim-worker.js?v=branching-route2');
      const stop=()=>{
        workerFailed=true;
        worker?.terminate();worker=null;
        for(const {reject} of simulations.values()) reject();
        simulations.clear();
      };
      worker.addEventListener('error',event=>{event.preventDefault();stop();});
      worker.addEventListener('messageerror',stop);
      worker.addEventListener('message',({data})=>{
        const job=simulations.get(data.id);
        if(!job) return;
        simulations.delete(data.id);
        if(data.record) job.resolve(data.record);
        else job.reject();
      });
    } catch {
      workerFailed=true;
    }
    return worker;
  }
  function simulateAsync(run) {
    const engine=battleWorker();
    if(!engine) return Promise.resolve().then(()=>A.simulate(run));
    return new Promise((resolve,reject)=>{
      const id=++jobId;
      simulations.set(id,{resolve,reject});
      try { engine.postMessage({id,run}); }
      catch(error){simulations.delete(id);reject(error);}
    }).catch(()=>A.simulate(run));
  }

  const countdownStep=700;
  function fightCountdown(count,ready) {
    if(reduced.matches){ready();return;}
    const start=performance.now();
    let last=0;
    function frame(now) {
      if(!count.isConnected) return;
      const next=3-Math.floor((now-start)/countdownStep);
      if(next<=0){ready();return;}
      if(next!==last) {
        last=next;
        count.textContent=next;count.classList.remove('show');
        void count.offsetWidth;
        count.classList.add('show');cue('aim');
      }
      requestAnimationFrame(frame);
    }
    frame(start);
  }
  function launchFight() {
    const stage=root.querySelector('.prep-stage'),run=p.run;
    if(root.classList.contains('launching')) return;
    if(!stage){if(A.begin(p)){save();runScreen();}return;}
    const canvas=stage.querySelector('canvas'),draft={run:{...run}};
    if(!A.begin(draft)) return;
    const version=screenVersion;
    const battle=Promise.all([A.media.loadRequests(A.media.battleRequests(draft.run,'battle')),simulateAsync(draft.run)])
      .then(([, record])=>({record}),error=>({error}));
    const begin=async()=>{
      const {record,error}=await battle;
      if(!stage.isConnected||p.run!==run||version!==screenVersion) return;
      if(error){artError(error);return;}
      if(!A.begin(p)) return;
      state.launchCanvas=canvas;state.launchRecord=record;
      save();runScreen();
    };
    closePrepGear();
    root.classList.add('launching');
    if(reduced.matches){begin();return;}
    stage.scrollIntoView({block:'center',inline:'nearest'});
    const probe=document.createElement('div');
    probe.className='fight-stage launch-probe';
    probe.innerHTML='<div class="fight-arena"></div>';
    document.body.append(probe);
    const from=stage.getBoundingClientRect(),to=probe.firstElementChild.getBoundingClientRect();
    probe.remove();
    canvas.blur();
    state.prepDrag?.draw();
    const count=document.createElement('div');
    count.className='fight-count';count.setAttribute('aria-live','polite');
    stage.append(count);
    stage.style.transformOrigin='0 0';
    const zoom=stage.animate([{transform:'none'},
      {transform:`translate(${to.left-from.left}px,${to.top-from.top}px) scale(${to.width/from.width},${to.height/from.height})`}
    ],{duration:countdownStep*3,easing:'cubic-bezier(.42,0,.34,1)',fill:'forwards'});
    fightCountdown(count,()=>{zoom.finish();begin();});
  }
  const fightStage=controls=>`<div class="fight-stage"><div class="fight-arena" id="fight-arena">
    <canvas class="arena" id="arena" aria-label="Top-down dungeon arena" width="${A.ARENA_SIZE.width}" height="${A.ARENA_SIZE.height}"></canvas>
    ${controls}</div></div>`;
  function fightView(record) {
    const r=p.run,room=r.selected,frames=record.frames;
    const launchCanvas=state.launchCanvas;state.launchCanvas=null;
    const replay={record,position:0,tick:0,last:0,painted:null,paused:false,hold:!launchCanvas,finished:false,effects:[],audio:[],log:[]};
    state.battle=replay;
    const boss=frames[0].units.find(u=>u.bossPhase);
    const bossName=boss?A.ENEMIES[boss.id].name:'';
    const bossHud=boss?`<div class="boss-hud" data-phase="1">
      <strong>${html(bossName)}</strong><progress class="boss-hp" max="${boss.max}" value="${boss.hp}" aria-label="${html(bossName)} health"></progress>
      <span class="boss-cast" hidden><b></b><i></i></span></div>`:'';
    set(fightStage(`${livesBadge('fight-lives')}<div class="fight-count" id="fight-count" aria-live="polite"></div>
      ${bossHud}
      ${button('battleStats',icon('idol')+'<span>Stats</span>','fight-stats-toggle','aria-expanded="false" aria-controls="fight-stats"')}
      <aside class="fight-stats" id="fight-stats" hidden aria-label="Battle stats">
        <table><thead><tr><th>Hero</th><th>DPS</th><th>Heal + Shield</th><th>Tanked</th></tr></thead><tbody id="fight-stats-rows"></tbody></table>
        <footer class="fight-controls"><span id="battle-clock">0.0s</span>
          ${button('pause','Pause','small','id="pause"')}${[1,2,4].map(s=>button('speed',s+'×',s===p.settings.speed?'small active':'small',`data-i="${s}" aria-pressed="${s===p.settings.speed}"`)).join('')}
          ${button('skip','Skip','small skip')}</footer>
      </aside>`),'dungeon-page battle-page fight-page');
    let canvas=document.getElementById('arena');
    if(launchCanvas) {
      launchCanvas.className=canvas.className;
      launchCanvas.setAttribute('aria-label',canvas.getAttribute('aria-label'));
      launchCanvas.removeAttribute('tabindex');
      canvas.replaceWith(launchCanvas);
      A.resizeArena(launchCanvas);
      canvas=launchCanvas;
    }
    const board=A.board(room.layout);
    const lastTick=frames.length-1, tailTicks=12;
    const bossPanel=root.querySelector('.boss-hud'),bossHealth=bossPanel?.querySelector('.boss-hp');
    const bossCast=bossPanel?.querySelector('.boss-cast'),bossMove=bossCast?.querySelector('b');
    let warning=null;
    function updateBoss(position,current) {
      if(!boss) return;
      const live=current.units.find(u=>u.uid===boss.uid);
      const slime=live.hp<=0&&boss.id==='jelly-sovereign'?current.units.filter(u=>u.hp>0&&u.splitStage):[];
      if(slime.length) {
        bossHealth.max=slime.reduce((all,u)=>all+u.max,0);
        bossHealth.value=slime.reduce((all,u)=>all+u.hp,0);
        const halves=slime.filter(u=>u.splitStage===1).length,buds=slime.length-halves;
        const parts=[halves?(halves===1?'1 Half':halves+' Halves'):'',buds?(buds===1?'1 Mini Slime':buds+' Mini Slimes'):''];
        bossMove.textContent=parts.filter(Boolean).join(' · ');
        bossCast.hidden=false;
        bossCast.style.setProperty('--cast-color','#bede88');
        bossCast.style.setProperty('--cast-fill',0);
      } else {
        bossHealth.value=live.hp;
        const shown=warning&&live.hp>0&&position<warning.end;
        bossCast.hidden=!shown;
        if(shown) bossCast.style.setProperty('--cast-fill',Math.max(0,(position-warning.at)/(warning.end-warning.at)));
      }
      bossPanel.dataset.phase=live.bossPhase;
    }
    const clock=document.getElementById('battle-clock'),statsPanel=document.getElementById('fight-stats'),statsRows=document.getElementById('fight-stats-rows');
    // Only count the events that arrived since the last stats refresh.
    const tally=A.battleReporter(record,r);
    replay.refreshStats=()=>{
      if(statsPanel.hidden) return;
      const tick=Math.min(lastTick,replay.tick),seconds=Math.max(1,tick*A.TICK);
      const rows=tally(tick);
      const top=key=>Math.max(1,...rows.map(row=>row[key]));
      const cell=(n,key,extra='')=>`<td><span class="fight-bar ${key}" style="--w:${n/top(key)*100}%"></span><b>${extra||n}</b></td>`;
      statsRows.innerHTML=rows.map(row=>{
        const resource=frames[tick].units.find(unit=>!unit.echo&&unit.side==='party'&&unit.id===row.id)?.resource;
        const meter=resource?`<small class="battle-resource" data-type="${resource.type}">${resource.value}/${resource.cost} ${resource.type}</small>`:'';
        return `<tr class="${row.fell?'fell':''}"><th>${sprite(row.id)}<span>${html(A.HEROES[row.id].name)}${meter}</span></th>
          ${cell(row.dealt,'dealt',Math.round(row.dealt/seconds)+'<small>'+row.dealt+'</small>')}${cell(row.support,'support')}${cell(row.taken,'taken')}</tr>`;
      }).join('');
      clock.textContent=(tick*A.TICK).toFixed(1)+'s';
    };
    function hud() {
      if(replay.tick-(replay.statsTick??-99)>=3){replay.statsTick=replay.tick;replay.refreshStats();}
    }
    const actionReady=new Map();
    const frameAt=tick=>frames[tick];
    function notifications(start,end) {
      for(let i=start;i<=end;i++) for(const item of A.vfx.effectsAt(frames[i],i,actionReady)) {
        const {event:e}=item;
        const units=frames[i].units,u=units.find(v=>v.uid===e.from),v=units.find(a=>a.uid===e.to);
        replay.effects.push(item);
        replay.audio.push(...A.combatAudio.cues(item,u,v));
        if(e.type==='skill') {
          replay.log.unshift(lookup(u)?.name+' · '+e.name);
        } else if(e.type==='bossTell') {
          warning={at:i,end:i+e.ticks};
          bossMove.textContent=e.name;
          bossCast.style.setProperty('--cast-color',A.bosses.colors[e.element]);
          replay.log.unshift(lookup(u)?.name+' · '+e.name);
        } else if(e.type==='phase') {
          replay.log.unshift(e.name+' · '+(e.title||'Second phase'));
          if(boss&&e.from===boss.uid&&e.title) {
            warning={at:i,end:i+13};
            bossMove.textContent=e.title;
            bossCast.style.setProperty('--cast-color','#f2bfaa');
          }
        } else if(e.type==='summon') {
          const kind=e.label||(v?.look?A.creatureName(v.id,1):'echo');
          replay.log.unshift(kind[0].toUpperCase()+kind.slice(1)+' joins the arena');
        } else if(e.type==='passive') {
          if(e.on!=='attack' && e.name) replay.log.unshift(lookup(u)?.name+' · '+e.name);
        } else if(e.type==='death') {
          const fallen=v?.look?A.creatureName(v.id,1):v?.echo?'echo':null;
          replay.log.unshift(fallen?'A '+fallen+' falls':lookup(v)?.name+' falls');
        }
      }
      replay.log.splice(10);
    }
    function end() {
      if(replay.finished || state.battle!==replay) return;
      replay.finished=true;
      if(!A.finish(p,room.id,record)) return;
      save();
      cue(record.won?(room.type==='boss'?'victory':'roomClear'):'defeat');
      if(p.run.mode==='reward'&&p.run.recent.battlefield) {
        state.battle=null;
        state.screen=B.UI.state.screen=p.run.mode;
        clearedArena(true);
        music();
      } else runScreen();
    }
    replay.finish=end;
    let nextFrame=0,nextPaint=0;
    const paintInterval=1000/60;
    replay.wake=()=>{
      if(!nextFrame&&!document.hidden&&state.battle===replay&&!replay.finished)
        nextFrame=requestAnimationFrame(replay.draw);
    };
    replay.draw=(now)=>{
      nextFrame=0;
      if(state.battle!==replay || replay.finished) return;
      if(!replay.paused&&!replay.hold&&replay.painted!==null&&now+1<nextPaint){replay.wake();return;}
      nextPaint=Math.max(nextPaint+paintInterval,now+paintInterval*.5);
      const delta=replay.last?Math.min(70,now-replay.last):0;
      replay.last=now;
      if(!replay.paused && !replay.hold && !document.hidden) replay.position=Math.min(lastTick+tailTicks,replay.position+delta/1000/A.TICK*p.settings.speed);
      const tick=Math.min(lastTick,Math.floor(replay.position));
      if(tick!==replay.tick) {
        notifications(replay.tick+1,tick);
        replay.tick=tick;
      }
      if(replay.audio.length && !replay.paused && !document.hidden)
        replay.audio=A.combatAudio.due(replay.audio,replay.position,cue);
      if(replay.position!==replay.painted) {
        updateBoss(replay.position,frames[tick]);
        replay.effects=replay.effects.filter(f=>replay.position-f.start<22).slice(-72);
        for(const effect of replay.effects) effect.age=replay.position-effect.start;
        A.drawArena(canvas,board,frames[tick],frames[tick+1],replay.position-tick,
          replay.effects,{
            freshHeroes:p.acquired.hero,prevFrame:frames[tick-1],afterFrame:frames[tick+2],ownedHeroes:p.heroes,
            idleTick:replay.position,frameAt,
          });
        if(replay.hudTick!==tick){hud(frames[tick]);replay.hudTick=tick;}
        replay.painted=replay.position;
      }
      if(replay.position>=lastTick+tailTicks) {end();return;}
      if(!replay.paused&&!replay.hold) replay.wake();
      else replay.last=0;
    };
    arenaObserver=new ResizeObserver(()=>{A.resizeArena(canvas);replay.painted=null;replay.wake();});
    arenaObserver.observe(canvas);
    hud(frames[0]);
    const count=document.getElementById('fight-count');
    const go=()=>{
      count.textContent='';count.className='fight-count';replay.hold=false;replay.last=0;
      if(boss) cue('bossIntro',A.combatAudio.bossVoice(boss));
      else cue(room.type==='boss'?'bossIntro':room.type==='elite'?'eliteIntro':'battleStart');
      replay.wake();
    };
    if(launchCanvas) go();
    else fightCountdown(count,go);
    replay.wake();
  }

  // Illustrated scenes for room and result screens, cells of assets/ui/scenes.webp (3 x 2).
  const SCENES={camp:0,shrine:1,cache:2,cleared:3,victory:4,defeat:5};
  const scene=name=>{
    const i=SCENES[name];
    return `<div class="scene" style="background-position:${(i%3)/2*100}% ${Math.floor(i/3)*100}%" aria-hidden="true"></div>`;
  };
  function supportRoom() {
    const room=p.run.selected, t=room.type;
    if(t==='treasure'){treasureRoom();return;}
    if(t==='shop'){expeditionShop();return;}
    const e=A.ROOM_EFFECTS,pct=n=>Math.round(n*100)+'%';
    const effects=A.relicEffects(p.run),heal=key=>A.relicTotal(effects,key);
    const messages={
      camp:['Campfire','camp',
        [['heal','Rest','Recover up to '+pct(e.rest+heal('rest'))+' max HP.'],['train','Train','+'+e.train+' attack for this run.'+
          (heal('trainHeal')?' Recover up to '+pct(heal('trainHeal'))+' max HP.':'')]]],
      event:['Strange shrine','shrine',
        [['offer','Accept the ward','+'+(e.ward+heal('shrineWard'))+' Shield at the start of every remaining battle. Lose '+pct(e.wardCost)+' max HP now.'],
          ['leave','Gather herbs','Recover up to '+pct(e.herbs+heal('herbs'))+' max HP now.']]],
    };
    const [name,picture,choices]=messages[t];
    set(`${top('Room '+(room.floor+1),'hub',true)}<div class="panel result" data-room="${t}">
      ${scene({camp:'camp',event:'shrine',treasure:'cache'}[t])}<h1>${name}</h1>
      <div class="choice-list">${choices.map(([id,label,detail])=>`<button class="choice" data-act="utility" data-id="${id}"><b>${label}</b><span>${detail}</span></button>`).join('')}</div>
      </div>`,'dungeon-page result-page');
  }

  const shopCoin=price=>icon('gold','icon inline-icon')+' '+price;
  function shopPackTile(pack,quantity) {
    const {id}=pack,price=A.packPrice(p,id),stock=p.packs[id];
    const name=packTitle(pack),buyName=quantity?'Buy '+name+' for '+price+' gold':name+' sold out';
    const opening=p.reveal?.pack===id;
    return `<article class="dungeon-shop-pack" data-pack="${id}" data-quality="${pack.tier||0}" ${packPalette(pack)}>
      <img class="dungeon-shop-foil" src="${A.packURL(id)}" alt="">
      <h3>${html(name)}</h3>
      ${button('buy',quantity?shopCoin(price):'Sold out','shop-price',tipAttrs(buyName,pack.caption+' · '+(pack.tier===2?'Epic or better guaranteed':'Rare or better guaranteed'))+
        ' data-id="'+id+'" '+(!quantity||p.gold<price?'aria-disabled="true"':''))}
      ${quantity>1?`<small class="shop-pack-quantity">${quantity} left</small>`:''}
      ${stock||opening?button('open',opening?'Continue opening':'Open ('+stock+')','shop-open',
        'data-id="'+id+'" '+(p.reveal&&!opening?'disabled':'')):''}
    </article>`;
  }
  function shopLootTile(kind,name,stock) {
    const id=stock.offers[kind];
    if(!id) return `<article class="dungeon-shop-loot sold"><span class="shop-type">${name}</span><p>Sold out</p></article>`;
    const item=(kind==='gear'?A.GEAR:kind==='boost'?A.BOOST_CARDS:A.RELICS)[id];
    const price=A.shopPrice(kind,id),sold=stock.sold.includes(kind)||(kind==='relic'&&A.activeRelics(p.run).includes(id));
    const art=kind==='gear'?itemArt(id,'gear','shop-loot-art'):icon(item.icon,'shop-loot-art');
    const shards=kind==='gear'&&p.gear[id]&&A.RARITIES[item.rarity].shards;
    const details=kind==='gear'?html(gearText(item))+(item.trigger?'<span>'+html(A.TRIGGERS[item.trigger])+'</span>':'')+
      (shards?'<span>Duplicate · +'+shards+' shards</span>':''):
      kind==='boost'?boostLines(item):'';
    const tooltip=kind==='relic'?` data-tip="${attr(item.name)}" data-explain="${attr(item.text)}"`:'';
    const purchase=sold?item.name+' sold out':'Buy '+item.name+' for '+price+' gold';
    return `<article class="dungeon-shop-loot${sold?' sold':''}" ${rarity(item.rarity)}${tooltip}>
      <span class="shop-type">${A.RARITIES[item.rarity].name} · ${name}</span>${art}
      <h3>${html(item.name)}</h3>${details?`<div class="shop-item-effect">${details}</div>`:''}
      ${button('buyShopOffer',sold?'Sold out':shopCoin(price),'shop-price',
        `data-kind="${kind}" data-id="${id}" aria-label="${attr(purchase)}"${tooltip} ${sold||p.gold<price?'aria-disabled="true"':''}`)}
    </article>`;
  }
  function expeditionShop(control) {
    const stock=A.shopStock(p);
    if(!stock){runScreen();return;}
    const restore=control?.matches?.(':focus-visible');
    const items=[['gear','Equipment'],['boost','Stat Boost'],['relic','Relic']];
    const packs=Object.entries(stock.packs).map(([id,quantity])=>shopPackTile(A.PACKS[id],quantity)).join('');
    set(`${top('Pack Shop','hub',true)}
      <div class="dungeon-shop-stock">
        <section aria-label="Booster packs" class="dungeon-shop-packs">${packs}</section>
        <section aria-label="Special stock" class="dungeon-shop-specials">${items.map(([kind,name])=>shopLootTile(kind,name,stock)).join('')}</section>
        <footer class="dungeon-shop-controls">
          ${button('rerollShop',stock.rerolled?'Reroll used':'Reroll '+shopCoin(A.SHOP_REROLL_COST),'shop-reroll',
            tipAttrs('Reroll shop stock','Once per visit. Refresh packs, equipment, stat boost, and relic.')+
            ' '+(stock.rerolled||p.gold<A.SHOP_REROLL_COST?'aria-disabled="true"':''))}
          ${button('odds','Odds','shop-odds')}
          ${button('leaveShop','Leave Shop','primary shop-leave')}
        </footer>
      </div>`,'dungeon-page dungeon-shop');
    if(restore) {
      const {act,id,kind}=control.dataset;
      root.querySelector(`[data-act="${act}"]${kind?'[data-kind="'+kind+'"]':id?'[data-id="'+id+'"]':''}`)?.focus({preventScroll:true});
    }
  }
  function chestRewards(chest,opening=false) {
    const loot=(id,item,kind,glyph,detail)=>`<button type="button" class="chest-drop" data-act="pickChestReward"
        data-id="${id}" data-tier="${item.rarity}" ${rarity(item.rarity)} ${opening?'disabled':''}>
      <span class="chest-rarity">${A.RARITIES[item.rarity].name} · ${kind}</span>
      ${glyph}<strong>${html(item.name)}</strong><span class="chest-effect">${detail}</span></button>`;
    const item=A.GEAR[chest.gear],relic=A.RELICS[chest.relic],boost=A.BOOST_CARDS[chest.boost];
    const shards=chest.chooseOne?(p.gear[item.id]?A.RARITIES[item.rarity].shards:0):chest.shards;
    const cards=[
      loot('gear',item,item.slot,itemArt(item.id,'gear','chest-reward-icon'),html(gearText(item))+
        (item.trigger?'<span>'+html(A.TRIGGERS[item.trigger])+'</span>':'')+
        (shards?'<span>Duplicate · +'+shards+' shards</span>':'')),
      loot('relic',relic,'Relic',icon(relic.icon,'chest-reward-icon'),html(relic.text)),
    ];
    if(boost) cards.push(loot('boost',boost,'Stat Boost',icon(boost.icon,'chest-reward-icon'),boostLines(boost)));
    return `<div class="chest-rewards" role="group" aria-label="Choose a reward" ${opening?'inert aria-hidden="true"':''}>${cards.join('')}</div>`;
  }
  const CHEST_HITS=3;
  const chestHitLabel=hits=>hits?`Strike chest · ${plural(CHEST_HITS-hits,'hit')} left`:'Strike chest · 3 hits to open';
  function treasureRoom() {
    const r=p.run,chest=r.mode==='reward'?r.recent?.chest:null;
    const bonusOdds=Math.round(Math.min(.95,A.CHEST_BOOST_ODDS+A.relicTotal(A.relicEffects(r),'boostChance'))*100);
    const odds=A.CHEST_RARITY_ODDS.map((value,i)=>A.RARITIES[i].name+' '+value+'%').join(' · ');
    const art=`<span class="chest-frame" aria-hidden="true"><span class="chest-sprites${chest?' chest-is-open':''}">
      <img class="chest-closed" src="assets/ui/treasure-chest-front-closed.webp" alt="">
      <img class="chest-open" src="assets/ui/treasure-chest-front-open.webp" alt="">
      ${chest?'':'<i class="chest-sheen"></i><i class="chest-glint"></i><i class="chest-crack"></i><i class="chest-flash"></i>'}
      </span>${chest?'':'<span class="chest-sparks"></span>'}</span>`;
    const content=chest?`<div class="chest-art">${art}</div>${chestRewards(chest)}`:
      `<button type="button" class="chest-launch" data-act="openChest" data-hits="0" aria-label="${chestHitLabel(0)}"
        aria-description="${attr('Base rarity odds · '+odds+' · '+bonusOdds+'% Stat Boost')}">${art}</button>`;
    set(`${top('Treasure Room','hub',true)}
      <section class="chest-stage ${chest?'looted':'sealed'}" aria-label="Treasure chest">${content}</section>`,
      'opening treasure-opening');
  }
  function shakeChest(launch,hits) {
    const sprite=launch.querySelector('.chest-sprites');
    sprite.getAnimations().forEach(animation=>animation.cancel());
    const strike=hits*2;
    const direction=hits===2?1:-1;
    sprite.animate([
      {transform:`translate(${strike*direction}px,${hits+1}px) rotate(${(hits+1)*direction}deg) scale(1.045,.95)`},
      {transform:`translate(${-strike*direction*.65}px,-${hits*2}px) rotate(${-hits*direction}deg) scale(.975,1.04)`,offset:.3},
      {transform:`translate(${direction*1.5}px,1px) rotate(${direction}deg)`,offset:.62},
      {transform:'none'},
    ],{duration:160+hits*31,easing:'ease-out'});
    const tray=launch.querySelector('.chest-sparks');
    if(tray.childElementCount>32) tray.replaceChildren();
    const count=4+hits*3;
    for(let index=0;index<count;index++) {
      const spark=document.createElement('i');
      const angle=Math.PI+(index+.5)*Math.PI/count;
      const reach=18+hits*11+(index%3)*8;
      const x=Math.round(Math.cos(angle)*reach);
      const y=Math.round(Math.sin(angle)*reach);
      const size=3+(index%3===0?hits:0);
      spark.style.setProperty('--spark-size',size+'px');
      tray.append(spark);
      const flight=spark.animate([
        {opacity:1,transform:`translate(${x*.16}px,${y*.16}px) rotate(12deg)`},
        {opacity:1,transform:`translate(${x*.73}px,${y}px) rotate(60deg)`,offset:.35},
        {opacity:0,transform:`translate(${x}px,${y+21+hits*5}px) rotate(125deg)`},
      ],{duration:230+hits*52+index%3*35,easing:'ease-out'});
      flight.onfinish=()=>spark.remove();
    }
  }
  async function strikeChest(launch) {
    const run=p.run;
    if(run?.mode!=='event'||run.selected?.type!=='treasure') return;
    const hits=Number(launch.dataset.hits)+1,breaking=hits===CHEST_HITS;
    const animate=!p.settings.quick&&!reducePackMotion.matches;
    launch.dataset.hits=hits;
    launch.setAttribute('aria-label',breaking?'Chest opening':chestHitLabel(hits));
    cue(breaking?'chestBreak':'chestHit',hits);
    if(animate) shakeChest(launch,hits);
    if(!breaking||!A.utility(p,'open')) return;
    launch.setAttribute('aria-disabled','true');
    save();
    const stage=launch.closest('.chest-stage'),frame=launch.querySelector('.chest-frame');
    const opened=frame.querySelector('.chest-open'),chest=run.recent.chest;
    const decoded=opened.decode().then(()=>true,()=>false);
    const anticipation=new Promise(resolve=>window.setTimeout(resolve,animate?270:110));
    const [hasOpenArt]=await Promise.all([decoded,anticipation]);
    if(!launch.isConnected||p.run!==run) return;

    const from=frame.getBoundingClientRect();
    if(hasOpenArt) frame.querySelector('.chest-sprites').classList.add('chest-is-open');
    launch.tabIndex=-1;
    launch.setAttribute('aria-label','Opened treasure chest');
    stage.classList.replace('sealed','looted');
    stage.classList.toggle('chest-opening',animate);
    launch.insertAdjacentHTML('afterend',chestRewards(chest,animate));
    cue('chestOpen');
    if(animate) {
      const to=frame.getBoundingClientRect();
      launch.animate([{transform:`translate(${from.x-to.x}px,${from.y-to.y}px)`},{transform:'none'}],
        {duration:490,easing:'cubic-bezier(.27,.02,.22,1)'});
      await new Promise(resolve=>window.setTimeout(resolve,840));
      if(!launch.isConnected||p.run!==run) return;
      const rewards=stage.querySelector('.chest-rewards');
      rewards.inert=false;
      rewards.removeAttribute('aria-hidden');
      rewards.querySelectorAll('.chest-drop').forEach(card=>{card.disabled=false;});
    }
    if(document.activeElement===launch) stage.querySelector('.chest-drop')?.focus({preventScroll:true});
    cue('chestReward',Math.max(A.GEAR[chest.gear].rarity,A.RELICS[chest.relic].rarity,A.BOOST_CARDS[chest.boost]?.rarity||0));
  }
  const SCALED=new Set(['hit','blast','line','chain','execute','heal','healSelf','healTeam','shield','shieldTeam','guardWeak','summon','revive','poisonCloud','burnCloud']);
  function detailsEnemy(i) {
    const r=p.run,meta=r?.selected&&A.encounter(r)[i];
    if(meta) inspectMonster(meta.id,meta.scale,meta.bossKit,meta.healthScale);
  }
  function inspectMonster(id,k=1,boss=null,healthScale=1) {
    const def=A.ENEMIES[id],s=A.stats(def),n=x=>Math.max(1,Math.round(x*k));
    const scaled=steps=>steps.map(([op,amount,extra])=>[op,SCALED.has(op)?n(amount):amount,extra]);
    modal(html(def.name),`<div class="inspect">${sprite(id,true)}<div><div class="row">${badge(def.role)}${def.tier||def.boss?badge(def.tier||'Boss','rarity'):''}</div>
      <p><b>${n(s.hp*healthScale)}</b> HP · <b>${n(s.power)}</b> attack · <b>${s.range}</b> range</p></div></div>
      ${boss?boss.moves.map((move,i)=>`<h3>${html(move.name)}${i?'<small> · Half health</small>':''}</h3><p>${html(move.detail)}</p>`).join('')+
        (boss.adds?`<p><b>${html(boss.phase)}</b> · Summons ${html([...new Set(boss.adds.map(id=>A.ENEMIES[id].name))].join(' and '))}.</p>`:'')+
        (boss.split?'<p>Defeat the giant to split it into two halves. Each half divides into two identical Mini Slimes. Clear all four to win.</p>':''):
        `<h3>${html(def.skill)} <small>${(def.charge/10).toFixed(1)}s cooldown</small></h3><p>${A.skillText(scaled(def.steps))}</p>
        ${def.boss?`<h3>At half health</h3><p>${A.skillText(scaled(def.boss))}</p>`:''}`}`);
  }
  function battleReport(rows) {
    if(!Array.isArray(rows)||!rows.length) return '';
    const score=row=>row.dealt+row.support, best=rows.reduce((a,b)=>score(b)>score(a)?b:a);
    return `<table class="battle-report"><thead><tr><th>Hero</th><th>Damage</th><th>Heal + Shield</th><th>Taken</th></tr></thead><tbody>${
      rows.map(row=>`<tr class="${row===best?'mvp':''}"><th>${sprite(row.id)}<span>${html(A.HEROES[row.id]?.name)}${row===best?' <em>MVP</em>':''}${row.fell?' <em class="down">Fell</em>':''}</span></th><td>${row.dealt}</td><td>${row.support}</td><td>${row.taken}</td></tr>`).join('')
    }</tbody></table>`;
  }
  function relicChoice(r) {
    const options=r.recent?.relicOptions;
    if(!options?.length) return '';
    return `<h2 class="relic-offer-title">Choose a relic</h2><div class="choice-list relic-offer">${options.map(id=>{
      const relic=A.RELICS[id];
      return `<button class="choice" data-act="pickRelic" data-id="${id}">${icon(relic.icon)}<b>${html(relic.name)}</b><span>${html(relic.text)}</span></button>`;
    }).join('')}</div>`;
  }
  function clearLoot(recent) {
    const premium=recent.packs.map(id=>A.PACKS[id]).filter(pack=>pack?.tier);
    return `<p class="clear-loot">${icon('gold','icon inline-icon')}<b>+${recent.gold} gold</b><span>+${recent.xp} XP</span>
      ${recent.packs.length?'<span>'+html(premium.length?premium.map(packTitle).join(' · '):'+'+plural(recent.packs.length,'pack'))+'</span>':''}
      ${recent.campPoints?'<span>+'+plural(recent.campPoints,'Camp Point')+'</span>':''}</p>`;
  }
  function clearedArena(keepCanvas=false) {
    const r=p.run,recent=r.recent,pending=A.relicPending(p);
    if(!keepCanvas) set(fightStage(''),'dungeon-page battle-page fight-page cleared-fight');
    else {
      root.classList.add('cleared-fight');
      root.querySelector('.fight-stats-toggle')?.remove();
      root.querySelector('.fight-stats')?.remove();
      root.querySelector('.fight-count')?.remove();
      root.querySelector('.fight-lives')?.remove();
    }
    const arena=root.querySelector('.fight-arena'),canvas=arena.querySelector('canvas');
    arena.querySelector('.clear-overlay')?.remove();
    const relic=A.RELICS[recent.relic];
    arena.insertAdjacentHTML('beforeend',`<section class="clear-overlay" aria-labelledby="clear-title">
      <div class="clear-panel"><h1 id="clear-title">Room cleared</h1>${clearLoot(recent)}
      ${relic?`<p class="clear-relic">${html(relic.name)} acquired</p>`:''}
      ${combatPackButton()||(pending?relicChoice(r):button('nextRoom','Continue','primary clear-continue'))}
      </div></section>`);
    const field=recent.battlefield,board=A.board(field.layout);
    const draw=()=>A.drawArena(canvas,board,field,null,0,[],{ownedHeroes:p.heroes});
    arenaObserver?.disconnect();
    arenaObserver=new ResizeObserver(()=>{A.resizeArena(canvas);draw();});
    arenaObserver.observe(canvas);
    draw();
    arena.querySelector('.clear-overlay button')?.focus({preventScroll:true});
  }
  function reward() {
    const r=p.run, recent=r.recent,relic=A.RELICS[recent.relic],pending=A.relicPending(p);
    if(recent.chest){treasureRoom();return;}
    if(recent.battlefield){clearedArena();return;}
    set(`${top('Cleared · '+r.floor+'/8','hub',true)}<div class="panel result${r.report||pending?' detailed':''}${pending?' choosing':''}">
      ${scene('cleared')}<h1>Room cleared</h1><p>${html(recent.description)}</p>
      <div class="row gains">${badge(icon('gold','icon inline-icon')+'+'+recent.gold+' gold','gold')}${badge('+'+recent.xp+' player XP')}${badge('+'+recent.xp+' hero XP each')}${recent.campPoints?badge('+'+plural(recent.campPoints,'Camp Point'),'gold'):''}${recent.level?badge('Level '+A.level(p),'gold'):''}</div>
      ${recent.packs.length?`<p>${recent.packs.map(id=>packTitle(A.PACKS[id])).join(' · ')} added to your stash.</p>`:''}
      ${relic?'<div class="row gains">'+icon(relic.icon)+badge(html(relic.name),'gold')+'</div>':''}
      ${recent.heroLevels?.length?'<p class="hero-levels">'+recent.heroLevels.map(id=>html(A.HEROES[id].name)).join(' · ')+' leveled up.</p>':''}
      ${battleReport(r.report)}${combatPackButton()?'':relicChoice(r)}
      <div class="row">${combatPackButton()||(pending?'':button('nextRoom','Continue','primary'))}</div></div>`,'dungeon-page result-page clear-summary');
  }
  function endView() {
    const r=p.run,retrying=r.mode==='retry',movingOn=r.mode==='loss',lifeLost=retrying||movingOn;
    const found=(r.relicDrops||[]).map(id=>A.RELICS[id]).filter(Boolean);
    const bossPacks=r.won?(r.recent?.packs||[]).filter(id=>Object.hasOwn(A.PACKS,id)).map(id=>packTitle(A.PACKS[id])).join(' · '):'';
    const pack=combatPackButton();
    const actions=movingOn?button('continueAfterLoss','Continue to map','primary'):retrying?button('retryRoom','Retry boss','primary'):button('collect','Return to camp','primary',A.relicPending(p)?'disabled':'')+
      button('collectPacks','Open packs','',A.relicPending(p)?'disabled':'');
    set(`${top(lifeLost?'Battle report':'Expedition report')}<div class="panel result ${r.won?'victory':'defeat'}${r.report?' detailed':''}">
      ${scene(r.won?'victory':'defeat')}
      <h1>${lifeLost?'Life lost':r.won?'Dungeon cleared':'Party defeated'}</h1>
      <p>${lifeLost?(A.lives(r)===1?'1 life remaining.':A.lives(r)+' lives remaining.')+(movingOn?' The next floor is open.':' Retry the boss with your pre-fight health.'): r.won?(bossPacks?html(bossPacks)+' added to your stash.':'Boss rewards added to your stash.'):'No lives remaining. Rewards from cleared rooms are kept.'}</p>
      ${found.length?'<div class="row gains">'+found.map(relic=>badge(icon(relic.icon,'icon inline-icon')+html(relic.name),'gold')).join('')+'</div>':''}
      <div class="row gains">${badge(r.floor+' / 8 rooms')}${badge(icon('gold','icon inline-icon')+'+'+r.gold+' gold','gold')}${badge('+'+r.xp+' XP')}${badge(plural(r.packs,'pack'))}${r.campPoints?badge('+'+plural(r.campPoints,'Camp Point'),'gold'):''}</div>
      ${battleReport(r.report)}${pack?'':relicChoice(r)}
      <div class="row">${pack||actions}</div>
      </div>`,'dungeon-page result-page');
  }

  function startOver() {
    A.endRun(p);p.draft=null;resetPartySelection();save();
    show(p.reveal?'opening':'difficulty');
  }
  function resetPartySelection() {
    state.slot=0;state.addSlot=false;state.partyPick=null;state.prepGearHero=null;
    state.skillHero=state.selected=p.party[0];
    state.gearHero=p.run?p.party[0]:A.selectedStarter(p);
  }
  function afterStarterChoice() {
    save();
    if(p.draft){show('starterDraft');return;}
    resetPartySelection();
    show('map');
  }
  function confirmStarter() {
    const accepted=A.pickDraft(p,A.selectedStarter(p));
    if(accepted){cue('packPick');afterStarterChoice();}
    else cue('deny');
  }
  const screens={hub,difficulty,packs:shop,merchant,party,opening,starterDraft,combatReward,roster,gear,bestiary,talents,relics,map,prepare,battle:fightView,event:supportRoom,dungeonShop:expeditionShop,reward,loss:endView,retry:endView,end:endView};
  function refreshManagement() {
    const name=state.screen;
    if(name==='roster'||name==='gear') screens[name](true);
    else if(currentTab(name)) screens[name]();
  }
  const customSound=new Set(['learn','learnCamp','focusCamp','quickDraft','chooseDraft','sound','open','quickOpen','quickCombatReward','choosePackReward','chooseCombatReward','buy','craftHero','craftGear','fight','utility','openChest','pickChestReward','skip','start','confirmAbandon','another','equipCampItem']);
  const commands={
    partyDetailed:el=>{
      p.settings.partyDetailed=!p.settings.partyDetailed;
      el.setAttribute('aria-checked',String(p.settings.partyDetailed));
      hideTip();save();
    },
    quickDraft:()=>{
      const pack=A.draftPack(p.draft);
      if(pack&&revealDraft(pack)){cue('packOpen');show('starterDraft');}
    },
    chooseDraft:el=>{
      if(!A.pickDraft(p,el.dataset.id)){cue('deny');return;}
      cue('cardSelect',Number(el.dataset.tier));afterStarterChoice();
    },
    selectStarter:el=>{
      const id=el.dataset.id,restore=el.matches(':focus-visible');
      if(!A.chooseStarter(p,id))return;
      const scroll=window.scrollY;
      if(!p.run) state.gearHero=id;
      save();starterParty();
      window.scrollTo(0,scroll);
      if(restore) root.querySelector('.starter-roster-hero.current')?.focus({preventScroll:true});
    },
    addSlot:()=>{if(A.canAddHero(p)){state.addSlot=true;show('roster');}},
    learnCamp:el=>updateCampNode(el),
    focusCamp:el=>updateCampNode(el,true),
    campStarter:el=>showCampMenu(el,openCampStarter),
    campUpgrades:el=>showCampMenu(el,openCampUpgrades),
    campPacks:el=>showCampMenu(el,openCampPacks),
    campArmory:el=>showCampMenu(el,openCampArmory),
    filterCampArmory,
    equipCampItem,
    closeCampOverlay:()=>campDialog.close(),
    pickCampStarter:el=>{
      const id=el.dataset.id;
      if(!A.chooseStarter(p,id,{nextRun:true})) return;
      if(!p.run) state.gearHero=id;
      save();
      campDialog.close();
      updateCampPortrait(id);
    },
    go:el=>{
      const restore=el.classList.contains('manage-tab')&&el.matches(':focus-visible');
      if(el.dataset.to==='gear'&&!p.run){state.gearHero=A.selectedStarter(p);state.gearSlot='All';}
      show(el.dataset.to);
      if(restore) root.querySelector('.manage-tab[aria-current="page"]')?.focus({preventScroll:true});
    },
    options, help, odds, close:()=>dialog.close(), sound:changeSound,
    settingsTab:el=>selectSettingsTab(el.dataset.id,true),
    delve:runScreen,
    newRun:()=>{
      if(!p.run&&!p.draft){startOver();return;}
      if(A.relicPending(p)){runScreen();return;}
      modal('Start a new run?',`<p>The current expedition will end.<br>Banked rewards stay in your collection.</p>
        <div class="new-run-actions">${button('close','Keep playing','small','autofocus')}${button('confirmNewRun','New Run','danger')}</div>`,{slate:true});
    },
    confirmNewRun:startOver,
    enemy:el=>detailsEnemy(Number(el.dataset.i)),
    monster:el=>inspectMonster(el.dataset.id,1,A.bosses.catalog[el.dataset.id]),
    monsterFamily:el=>{
      state.family=el.dataset.id;
      bestiary();
      root.querySelector('.bestiary-family.current')?.focus({preventScroll:true});
    },
    pickRelic:el=>{
      if(!A.chooseRelic(p,el.dataset.id)){cue('deny');return;}
      cue('buff');save();
      if(root.classList.contains('cleared-fight')) clearedArena(true);
      else show(p.run.mode==='end'?'end':'reward');
    },
    study:el=>{
      if(A.study(p,el.dataset.id)){cue('shards');save();refreshManagement();detailsHero(el.dataset.id);flash('Studied +'+A.STUDY.xp+' XP');}
      else cue('deny');
    },
    partyAdvance:()=>{
      if(A.relicPending(p)){runScreen();return;}
      if(p.run?.mode==='prepare'){show('prepare');return;}
      if(p.run?.mode==='reward'){commands.nextRoom();return;}
      if(p.run?.mode==='map'){show('map');return;}
      runScreen();
    },
    pickManagementHero:el=>{
      const id=el.dataset.id,restore=el.matches(':focus-visible');
      state.slot=Number(el.dataset.i);state.skillHero=id;state.gearHero=id;
      if(state.screen==='party') state.partyPick=id;
      refreshManagement();
      if(restore) root.querySelector('[data-act="pickManagementHero"][data-id="'+id+'"]')?.focus({preventScroll:true});
    },
    relicInspect:el=>detailsRelic(el.dataset.id),
    setRelic:el=>{
      if(A.equipRelic(p,el.dataset.id==='none'?null:el.dataset.id)){
        cue('buff');save();dialog.close();relics();
      } else cue('deny');
    },
    start:el=>{
      if(A.beginDraft(p,Number(el.dataset.i))) {
        confirmStarter();
      }else{cue('deny');flash('This expedition is locked.',true);}
    },
    buy:el=>{if(A.buy(p,el.dataset.id)){cue('coin');save();expeditionShop(el);}else cue('deny');},
    buyShopOffer:el=>{
      if(!A.buyShopOffer(p,el.dataset.kind,el.dataset.id)){cue('deny');return;}
      cue('coin');save();expeditionShop(el);
    },
    rerollShop:el=>{
      if(!A.rerollShop(p)){cue('deny');return;}
      cue('packPick');save();expeditionShop(el);
    },
    leaveShop:()=>{
      if(A.utility(p,'leave')) nextRoom();
    },
    open:el=>openPack(el.dataset.id),
    resumePack:()=>{if(p.reveal) openPack(p.reveal.pack);},
    quickOpen:()=>{if(p.reveal)return;openPack(state.pack,true);},
    choosePackReward:el=>{
      if(!A.pickPackReward(p,Number(el.dataset.i))){cue('deny');return;}
      cue('cardSelect',Number(el.dataset.tier));save();opening();
    },
    donePack:()=>closePack(state.packReturn),
    another:el=>{state.pack=el.dataset.id;closePack('opening');},
    finds:()=>closePack(p.reveal?.kind==='hero'?'roster':'gear'),
    role:el=>{state.role=el.dataset.id;roster();},
    owned:()=>{state.owned=!state.owned;roster();},
    hero:el=>detailsHero(el.dataset.id),
    assign:el=>{
      const id=el.dataset.id;
      const slot=state.addSlot&&A.canAddHero(p)?p.party.length:state.slot;
      if(!A.assignParty(p,slot,id)) return;
      state.slot=slot;state.addSlot=false;
      state.gearHero=state.skillHero=id;
      save();dialog.close();refreshManagement();flash('Assigned '+A.HEROES[id].name);
    },
    equipHero:el=>{state.gearHero=el.dataset.id;state.gearSlot='All';show('gear');},
    skillHero:el=>{
      if(state.screen==='prepare'&&!p.party.includes(el.dataset.id)) return;
      state.skillReturn=state.screen==='prepare'?'prepare':null;
      state.skillHero=el.dataset.id;
      const slot=p.party.indexOf(state.skillHero);
      if(slot>=0) state.slot=slot;
      show('talents');
    },
    loadoutSlot:el=>{state.gearHero=el.dataset.hero;state.gearSlot=el.dataset.id;show('gear');},
    learn:el=>{
      if(A.learn(p,el.dataset.hero,el.dataset.id)) {
        const restore=el.matches(':focus-visible');
        const inOverlay=campDialog.contains(el);
        cue('treeLearn');save();
        if(!inOverlay) talents();
        const scope=inOverlay?refreshPrepUpgradeDialog(el.dataset.hero):root;
        const node=scope.querySelector('[data-act="learn"][data-id="'+el.dataset.id+'"]');
        if(node) {
          node.classList.add('just-learned');
          const r=B.UI.rectInStage(node);
          B.UI.burst(r.x+r.w/2,r.y+r.h/2,['#ffe49a','#e88b3c','#fff6d8','#b9d45a'],24,{spread:120,size:3,speed:3});
        }
        if(restore) node?.focus({preventScroll:true});
      } else cue('treeLocked');
    },
    gearFilter:el=>{state.gearSlot=el.dataset.id;gear();},
    gearOwned:()=>{state.gearOwned=!state.gearOwned;gear();},
    item:el=>detailsGear(el.dataset.id),
    equip:el=>{
      if(A.equip(p,state.gearHero,el.dataset.id)){cue('block');save();dialog.close();gear(true);}
      else cue('deny');
    },
    unequip:el=>{
      if(A.unequip(p,state.gearHero,el.dataset.id)){save();dialog.close();gear(true);}
      else cue('deny');
    },
    craftHero:el=>{if(A.craft(p,el.dataset.id,'hero')){cue('shards');save();dialog.close();roster(true);}else cue('deny');},
    craftGear:el=>{if(A.craft(p,el.dataset.id,'gear')){cue('shards');save();dialog.close();gear(true);}else cue('deny');},
    room:el=>{
      if(A.enter(p,el.dataset.id)) {
        const type=p.run.selected.type;
        cue(type==='camp'?'camp':type==='event'?'mystery':'door');save();runScreen();
      }
    },
    deployHero:el=>{
      state.selected=el.dataset.id;
      state.previewDraw?.();
      document.getElementById('arena').focus();
    },
    prepSelect:el=>{state.selected=el.dataset.id;cue('click');state.previewDraw?.();},
    prepUpgradeHero:openPrepUpgrades,
    prepFocus:el=>{
      const id=el.dataset.id,restore=el.matches(':focus-visible');
      if(state.prepGearHero===id){closePrepGear(restore);return;}
      state.selected=state.prepGearHero=id;
      state.previewDraw?.();
      if(restore) root.querySelector('.prep-gear-close')?.focus({preventScroll:true});
    },
    prepCloseGear:()=>closePrepGear(true),
    prepEquip:el=>{
      const id=el.dataset.id,hero=state.prepGearHero;
      if(!hero) return;
      const on=A.equipped(p,hero)===id;
      if(on?A.unequip(p,hero,id):A.equip(p,hero,id)){
        const restore=el.matches(':focus-visible');
        cue(on?'click':'block');save();state.previewDraw?.();
        if(restore) root.querySelector('[data-act="prepEquip"][data-id="'+id+'"]')?.focus({preventScroll:true});
      } else cue('deny');
    },
    prepStudy:el=>{
      const id=el.dataset.hero;
      if(!p.run?.party.some(member=>member.id===id)||!A.study(p,id)){cue('deny');return;}
      const restore=el.matches(':focus-visible');
      cue('shards');save();
      const content=refreshPrepUpgradeDialog(id);
      if(restore) (content.querySelector('[data-act="prepStudy"]:enabled')||campDialog.querySelector('.camp-starter-close'))?.focus({preventScroll:true});
    },
    fight:launchFight,
    battleStats:()=>{
      const panel=document.getElementById('fight-stats'),toggle=root.querySelector('.fight-stats-toggle');
      if(!panel) return;
      panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden));toggle.classList.toggle('current',!panel.hidden);
      cue('click');state.battle?.refreshStats?.();
    },
    pause:()=>{
      const replay=state.battle;
      if(!replay || replay.finished) return;
      replay.paused=!replay.paused;
      document.getElementById('pause').textContent=replay.paused?'Resume':'Pause';
      if(!replay.paused){replay.last=0;replay.wake();}
    },
    speed:el=>{
      const speed=Number(el.dataset.i);
      if(![1,2,4].includes(speed)) return;
      p.settings.speed=speed;save();
      root.querySelectorAll('[data-act=speed]').forEach(node=>{
        node.classList.toggle('active',node===el);node.setAttribute('aria-pressed',String(node===el));
      });
    },
    skip:()=>state.battle?.finish(),
    utility:el=>{
      const choice=el.dataset.id;
      if(A.utility(p,choice)){cue(choice==='heal'?'heal':choice==='open'?'coin':'buff');save();runScreen();}
    },
    openChest:strikeChest,
    pickChestReward:el=>{
      if(!A.pickChestReward(p,el.dataset.id)) return;
      cue('cardSelect',Number(el.dataset.tier));
      nextRoom();
    },
    nextRoom,
    combatPack:()=>{
      if(p.settings.quick&&openCombatReward()) cue('packOpen');
      show('combatReward');
    },
    quickCombatReward:()=>{if(openCombatReward()){cue('packOpen');show('combatReward');}},
    combatRewardBack:()=>runScreen(),
    chooseCombatReward:el=>{
      if(!A.pickCombatReward(p,el.dataset.id)){cue('deny');return;}
      cue('cardSelect',Number(el.dataset.tier));save();combatReward();
    },
    finishCombatReward:()=>{
      const pack=A.combatPack(p);
      if(!pack?.opened||(pack.chooseOne&&pack.chosen===null)) return;
      pack.viewed=true;save();
      if(p.run.mode==='loss') continueAfterLoss();
      else if(p.run.mode==='reward'&&!A.relicPending(p)) nextRoom();
      else runScreen();
    },
    boosts:()=>boostModal(),
    boostPick:el=>boostModal(Number(el.dataset.i)),
    boostApply:el=>{
      const index=Number(el.dataset.i);
      if(!A.applyBoost(p,index,el.dataset.id)) return;
      cue('buff');save();
      const count=p.run.boosts.stash.length;
      const boost=root.querySelector('.boost-button');
      if(boost) {
        if(count) boost.innerHTML=icon('speed','icon inline-icon')+' Boosts ('+count+')';
        else boost.remove();
      }
      if(!count) root.querySelector('.combat-reveal-actions [data-act=boosts]')?.remove();
      if(state.screen==='prepare') state.previewDraw?.();
      boostModal(index);
    },
    continueAfterLoss,
    retryRoom:()=>{if(A.retryRoom(p)){save();runScreen();}},
    collect:()=>{if(p.run?.mode==='end'&&!A.relicPending(p)){A.endRun(p);resetPartySelection();save();show('hub');}},
    collectPacks:()=>{if(p.run?.mode==='end'&&!A.relicPending(p)){A.endRun(p);resetPartySelection();save();show('packs');}},
    abandon:()=>modal('End this expedition?',`<p>Your banked rewards stay in your collection. The expedition closes.</p>${button('confirmAbandon','End expedition','danger')}`),
    confirmAbandon:()=>{A.endRun(p);resetPartySelection();cue('back');save();show('hub');},
  };
  function dispatch(event) {
    if(state.screen==='prepare'&&state.prepGearHero&&!event.target.closest('.prep-gear-panel,.stage-gear')) closePrepGear();
    const el=event.target.closest('[data-act]');
    const act=el?.dataset.act;
    if(!act || !Object.hasOwn(commands,act) || el.disabled || el.getAttribute('aria-disabled')==='true'||root.classList.contains('launching')) return;
    if(!customSound.has(act)) cue(act==='go'||act==='close'||act==='closeCampOverlay'?'back':'click');
    commands[act](el);
  }
  root.addEventListener('click',dispatch);dialog.addEventListener('click',dispatch);
  campDialog.addEventListener('click',dispatch);
  campDialog.addEventListener('cancel',()=>cue('back'));
  campDialog.addEventListener('close',()=>{
    if(campDialog.open) return;
    hideTip();
    if(tip.parentElement===campDialog) document.body.append(tip);
    const trigger=campDialogTrigger;
    trigger?.setAttribute('aria-expanded','false');
    campDialogTrigger=null;
    if(trigger?.dataset.act==='prepUpgradeHero'&&state.screen==='prepare'&&root.contains(trigger)) {
      state.previewDraw?.();
      const id='[data-id="'+trigger.dataset.id+'"]';
      (root.querySelector('.prep-upgrade-star'+id)||root.querySelector('.prep-card-main'+id))?.focus({preventScroll:true});
    }
  });
  dialog.addEventListener('dragstart',event=>event.preventDefault());
  let treeTick=0,cardHoverTime=-Infinity;
  function cardHover(target,from) {
    const card=target.closest('.draft-option.shown:not(.turning):enabled,.chest-drop:enabled');
    const now=performance.now();
    if(!card||card.contains(from)||now-cardHoverTime<80) return;
    cardHoverTime=now;
    cue('cardHover',Number(card.dataset.tier));
  }
  function pointerTip(event) {
    if(event.pointerType!=='touch') cardHover(event.target,event.relatedTarget);
    const target=event.target.closest('[data-tip]');
    if(target && target!==tipTarget && target.classList.contains('talent-node') && performance.now()-treeTick>70) {
      treeTick=performance.now();cue('treeHover');
    }
    showTip(target);
  }
  for(const host of [root,campDialog]) {
    host.addEventListener('pointerover',pointerTip);
    host.addEventListener('focusin',event=>{
      if(event.target.matches(':focus-visible')) cardHover(event.target,event.relatedTarget);
      showTip(event.target.closest('[data-tip]'));
    });
    host.addEventListener('pointerout',event=>{
      if(tipTarget&&!tipTarget.contains(event.relatedTarget)&&!tipTarget.matches(':focus-visible')) hideTip();
    });
    host.addEventListener('focusout',event=>{if(event.target===tipTarget) hideTip();});
  }
  addEventListener('resize',hideTip);
  addEventListener('scroll',event=>{
    hideTip();
    if(state.screen==='prepare'&&state.prepGearHero&&!event.target.closest?.('.prep-gear-panel')) positionPrepGear();
  },{capture:true,passive:true});
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape') return;
    hideTip();
    if(state.screen==='prepare'&&!dialog.open&&!campDialog.open) closePrepGear(true);
  });
  function change(event) {
    const el=event.target;
    if(el.dataset.plan && A.setPlan(p,el.dataset.plan,el.value)) {
      const restore=el.matches(':focus-visible');
      cue('click');save();refreshManagement();detailsHero(el.dataset.plan);
      if(restore) dialog.querySelector('[data-plan]')?.focus({preventScroll:true});
    }
    const key=el.dataset.pref;
    if(!key) return;
    if(key==='audio') {changeSound();return;}
    if(key==='fullscreen') {
      cue('click');
      const status=dialog.querySelector('.settings-message');
      if(status) status.textContent='';
      changeFullscreen(el.checked);
      return;
    }
    if(key==='speed') {
      if(!el.checked || ![1,2,4].includes(Number(el.value))) return;
      p.settings.speed=Number(el.value);
    } else if(Object.hasOwn(A.DISPLAY_RANGE,key)) {
      previewDisplay(el);
    } else if(['quick','crt','music'].includes(key)) {
      p.settings[key]=el.checked;
      if(key==='crt') applyDisplay();
      if(key==='music') {B.music.enabled=el.checked;music();}
    } else return;
    cue(key==='music'?(el.checked?'toggleOn':'toggleOff'):'click');
    save();
  }
  root.addEventListener('change',change);dialog.addEventListener('change',change);
  dialog.addEventListener('input',event=>{
    if(Object.hasOwn(A.DISPLAY_RANGE,event.target.dataset.pref)) previewDisplay(event.target);
  });
  dialog.addEventListener('keydown',event=>{
    const tab=event.target.closest('[role="tab"]');
    const keys=Object.keys(settingsTabs);
    if(!tab || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    event.preventDefault();
    const at=keys.indexOf(tab.dataset.id);
    const next=event.key==='Home'?0:event.key==='End'?keys.length-1:
      (at+(event.key==='ArrowRight'?1:-1)+keys.length)%keys.length;
    cue('click');selectSettingsTab(keys[next],true);
  });
  document.addEventListener('keydown',event=>{
    const tab=event.target.closest('.manage-tab');
    if(tab&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) {
      event.preventDefault();
      const tabs=[...tab.parentElement.querySelectorAll('.manage-tab')];
      const index=tabs.indexOf(tab);
      const next={ArrowLeft:(index+tabs.length-1)%tabs.length,ArrowRight:(index+1)%tabs.length,Home:0,End:tabs.length-1};
      tabs[next[event.key]].click();
      root.querySelector('.manage-tab[aria-selected="true"]')?.focus({preventScroll:true});
    }
    if(event.code==='Space' && state.battle && !dialog.open && !event.target.closest('button,select,input')) {
      event.preventDefault();
      if(!event.repeat){cue('click');commands.pause();}
    }
  });
  dialog.addEventListener('cancel',()=>cue('back'));
  A.app={profile:p,state,show,save,runScreen};

  const startScreen=p.reveal?'opening':p.draft?.hero?'starterDraft':'hub';
  const bar=document.getElementById('startup-progress');
  A.media.load((loaded,total)=>{
    bar.max=total;
    bar.value=loaded;
  },startScreen==='hub').then(()=>{
    show(startScreen);
  }).catch(error=>{
    console.error(error);
    root.innerHTML='<div class="asset-error"><h1>Art could not load</h1><p>Reload the game to try again.</p></div>';
  });
})(globalThis.ArenaParty,globalThis.BPD);
