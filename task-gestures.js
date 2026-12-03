// Long press stays compatible with normal scrolling and checkbox clicks.
export function installTaskGestures({open,choose,close}){
  let pending=null,active=false,ignoreClickUntil=0,selected=null,movedToChoose=false;
  function clear(){if(pending)clearTimeout(pending.timer);pending=null;}
  function selection(x,y){
    selected=document.elementFromPoint(x,y)?.closest('[data-drag-choice]')?.dataset.dragChoice||null;
    document.querySelectorAll('[data-drag-choice]').forEach(b=>b.classList.toggle('drag-selected',b.dataset.dragChoice===selected));
  }
  document.addEventListener('pointerdown',e=>{
    if(active||e.button!==0)return;
    const card=e.target.closest('.task-card');
    if(!card||e.target.closest('.task-check,.inline-subtask,.subtasks-heading'))return;
    const task={id:card.dataset.taskId,date:card.dataset.taskDate};
    pending={x:e.clientX,y:e.clientY,pointer:e.pointerId,card,task,timer:setTimeout(()=>{
      if(!pending)return;active=true;selected=null;movedToChoose=false;ignoreClickUntil=Date.now()+650;open(task,pending.x,pending.y);
      try{card.setPointerCapture(e.pointerId);}catch{}
    },480)};
  });
  document.addEventListener('pointermove',e=>{
    if(active){e.preventDefault();if(pending&&Math.hypot(e.clientX-pending.x,e.clientY-pending.y)>=24)movedToChoose=true;if(movedToChoose)selection(e.clientX,e.clientY);return;}
    if(pending&&Math.hypot(e.clientX-pending.x,e.clientY-pending.y)>9)clear();
  },{passive:false});
  document.addEventListener('pointerup',e=>{
    if(active){if(movedToChoose)selection(e.clientX,e.clientY);const task=pending?.task,choice=movedToChoose?selected:null;active=false;ignoreClickUntil=Date.now()+650;clear();selected=null;if(choice&&task){close();choose(task,choice);}return;}
    clear();
  });
  document.addEventListener('pointercancel',()=>{clear();if(active){active=false;selected=null;close();ignoreClickUntil=Date.now()+650;}});
  document.addEventListener('touchmove',e=>{if(active)e.preventDefault();},{passive:false});
  document.addEventListener('scroll',()=>{if(!active)clear();},true);
  document.addEventListener('click',e=>{if(Date.now()<ignoreClickUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
  document.addEventListener('contextmenu',e=>{const card=e.target.closest('.task-card');if(card){e.preventDefault();if(!active){open({id:card.dataset.taskId,date:card.dataset.taskDate},e.clientX,e.clientY);}}});
  document.addEventListener('keydown',e=>{const card=e.target.closest('.task-card');if(card&&(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10')){e.preventDefault();const r=card.getBoundingClientRect();open({id:card.dataset.taskId,date:card.dataset.taskDate},r.left+r.width/2,r.top+r.height/2);}});
}
