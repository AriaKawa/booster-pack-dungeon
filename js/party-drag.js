(function(A) {
  A.bindLoadoutDrag=(root,sourceFor,targetFor,onDrop,onStart,onEnd)=>{
    let drag=null,swallowUntil=0;
    function targetAt(event) {
      return targetFor(drag.payload,document.elementFromPoint(event.clientX,event.clientY),event);
    }
    function finish(event,accept) {
      if(!drag||event&&event.pointerId!==drag.pointer) return;
      const current=drag,target=accept&&current.ghost?targetAt(event):null;
      drag=null;
      if(!current.ghost) return;
      swallowUntil=performance.now()+320;
      current.ghost.remove();
      current.target?.classList.remove('loadout-drop-ready');
      current.source.classList.remove('loadout-drag-source');
      document.body.classList.remove('loadout-dragging');
      const changed=target&&onDrop(current.payload,target,event);
      onEnd(changed);
    }
    root.addEventListener('dragstart',event=>event.preventDefault());
    root.addEventListener('click',event=>{
      if(event.detail&&performance.now()<swallowUntil) {
        event.preventDefault();
        event.stopImmediatePropagation();
        swallowUntil=0;
      }
    },true);
    root.addEventListener('pointerdown',event=>{
      if(event.button!==0||!event.isPrimary) return;
      swallowUntil=0;
      const source=event.target.closest('[data-act]');
      const payload=source&&sourceFor(source);
      if(payload) drag={source,payload,pointer:event.pointerId,x:event.clientX,y:event.clientY,target:null,ghost:null};
    });
    root.addEventListener('pointermove',event=>{
      if(!drag||drag.pointer!==event.pointerId) return;
      if(!drag.ghost) {
        if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<5) return;
        if(!drag.source.isConnected){drag=null;return;}
        root.setPointerCapture(event.pointerId);
        const ghost=document.createElement('img');
        ghost.className='loadout-drag-ghost';
        ghost.src=drag.payload.art;ghost.alt='';ghost.draggable=false;
        ghost.setAttribute('aria-hidden','true');
        ghost.dataset.kind=drag.payload.kind;
        document.body.append(ghost);
        drag.ghost=ghost;
        drag.source.classList.add('loadout-drag-source');
        document.body.classList.add('loadout-dragging');
        onStart(drag.payload);
      }
      event.preventDefault();
      drag.ghost.style.left=event.clientX+'px';
      drag.ghost.style.top=event.clientY+'px';
      const target=targetAt(event)?.element;
      if(target===drag.target) return;
      drag.target?.classList.remove('loadout-drop-ready');
      target?.classList.add('loadout-drop-ready');
      drag.target=target;
    });
    window.addEventListener('pointerup',event=>finish(event,true));
    window.addEventListener('pointercancel',event=>finish(event,false));
    window.addEventListener('blur',()=>finish(null,false));
    root.addEventListener('lostpointercapture',event=>{if(event.target===root) finish(event,false);});
    document.addEventListener('keydown',event=>{if(event.key==='Escape') finish(null,false);});
    return ()=>finish(null,false);
  };
})(globalThis.ArenaParty);
