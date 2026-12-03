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

// pan-y on the plan page keeps horizontal pointers in the app while Android
// owns vertical scrolling. A swipe can start on task text and small buttons;
// only an actual swipe consumes their click, so taps still work normally.
export function installPlanSwipe({enabled,switchPage}){
  let start=null,ignoreClickUntil=0;
  document.addEventListener('pointerdown',e=>{
    if(e.isPrimary===false){start=null;return;}
    const main=e.target.closest('.page-plan');
    if(!enabled()||!main||!['touch','pen'].includes(e.pointerType)||e.target.closest('input,textarea,select')){start=null;return;}
    start={x:e.clientX,y:e.clientY,id:e.pointerId,at:Date.now(),horizontal:false};
  },{passive:true});
  document.addEventListener('pointermove',e=>{
    if(!start||e.pointerId!==start.id)return;
    if(!enabled()||Date.now()-start.at>=1000){start=null;return;}
    const dx=e.clientX-start.x,dy=e.clientY-start.y;
    if(!start.horizontal){
      if(Math.abs(dy)>10&&Math.abs(dy)>=Math.abs(dx)){start=null;return;}
      if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.5){
        if(Date.now()-start.at>=480){start=null;return;}
        start.horizontal=true;
      }
    }
    if(start.horizontal&&e.cancelable)e.preventDefault();
  },{passive:false});
  document.addEventListener('pointerup',e=>{
    if(!start||e.pointerId!==start.id)return;
    const current=start;start=null;if(!enabled())return;
    const dx=e.clientX-current.x,dy=e.clientY-current.y;
    if(current.horizontal&&Date.now()-current.at<1000&&Math.abs(dx)>=48&&Math.abs(dx)>Math.abs(dy)*1.5){
      if(e.cancelable)e.preventDefault();ignoreClickUntil=Date.now()+600;switchPage(dx<0?'left':'right');
    }
  },{passive:false});
  document.addEventListener('pointercancel',()=>{start=null;});
  document.addEventListener('click',e=>{if(Date.now()<ignoreClickUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
}
