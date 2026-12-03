import test from 'node:test';
import assert from 'node:assert/strict';
import {installTaskGestures,installPlanSwipe} from '../task-gestures.js';

test('long press release at origin cannot select an action; deliberate drag can',()=>{
  const saved={document:globalThis.document,setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout};
  const events={},choices=[],opened=[];let timer,hit='delete';
  const card={dataset:{taskId:'t',taskDate:'2026-12-01'},setPointerCapture(){}};
  globalThis.document={addEventListener(name,fn){events[name]=fn;},querySelectorAll(){return [];},elementFromPoint(){return {closest(){return hit?{dataset:{dragChoice:hit}}:null;}};}};
  globalThis.setTimeout=fn=>{timer=fn;return 1;};globalThis.clearTimeout=()=>{};
  const target={closest(selector){return selector==='.task-card'?card:null;}};
  const pointer=(x,y)=>({target,button:0,pointerId:1,clientX:x,clientY:y,preventDefault(){}});
  try{
    installTaskGestures({open:(...args)=>opened.push(args),choose:(task,choice)=>choices.push(choice),close(){}});
    events.pointerdown(pointer(100,300));timer();events.pointerup(pointer(100,300));
    assert.equal(opened.length,1);assert.deepEqual(choices,[]);
    events.pointerdown(pointer(100,300));timer();events.pointermove(pointer(105,303));events.pointerup(pointer(105,303));
    assert.deepEqual(choices,[]);
    events.pointerdown(pointer(100,300));timer();events.pointermove(pointer(100,200));events.pointerup(pointer(100,200));
    assert.deepEqual(choices,['delete']);
    hit='fail';events.pointerdown(pointer(100,300));timer();events.pointercancel();events.pointerup(pointer(100,200));
    assert.deepEqual(choices,['delete']);
  }finally{Object.assign(globalThis,saved);}
});

test('page swipe handles Android pointers on task controls and slower swipes, preserving scroll and long press',()=>{
 const saved={document:globalThis.document,now:Date.now},events={},swipes=[];let time=0,enabled=true;
 const target={closest:s=>s==='.page-plan'?{}:null};
 const pointer=(x,y,el=target)=>({target:el,pointerType:'touch',pointerId:1,isPrimary:true,clientX:x,clientY:y,cancelable:true,preventDefault(){},stopImmediatePropagation(){}});
 try{
  globalThis.document={addEventListener:(name,fn)=>{events[name]=fn;}};Date.now=()=>time;
  installPlanSwipe({enabled:()=>enabled,switchPage:d=>swipes.push(d)});
  events.pointerdown(pointer(240,200));time=100;events.pointermove(pointer(120,205));events.pointerup(pointer(100,205));assert.deepEqual(swipes,['left']);
  time=200;events.pointerdown(pointer(100,200));time=300;events.pointermove(pointer(240,204));time=950;events.pointerup(pointer(240,204));assert.deepEqual(swipes,['left','right']);
  events.pointerdown(pointer(100,200));events.pointermove(pointer(110,250));events.pointerup(pointer(250,260));assert.equal(swipes.length,2);
  events.pointerdown(pointer(100,200));time=1500;events.pointermove(pointer(250,200));events.pointerup(pointer(250,200));assert.equal(swipes.length,2);
  events.pointerdown(pointer(100,200,{closest:s=>s==='input,textarea,select'?{}:s==='.page-plan'?{}:null}));events.pointermove(pointer(250,200));events.pointerup(pointer(250,200));assert.equal(swipes.length,2);
  events.pointerdown(pointer(100,200));enabled=false;events.pointerup(pointer(250,200));assert.equal(swipes.length,2);enabled=true;
  const checkbox={closest:s=>s==='.page-plan'||s==='.task-check'?{}:null};
  events.pointerdown(pointer(240,200,checkbox));time=1600;events.pointermove(pointer(150,202,checkbox));events.pointerup(pointer(140,202,checkbox));assert.deepEqual(swipes,['left','right','left']);
  events.pointerdown(pointer(100,200));events.pointerup(pointer(100,200));assert.equal(swipes.length,3);
  events.pointerdown(pointer(240,200));events.pointermove(pointer(150,200));events.pointercancel();events.pointerup(pointer(100,200));assert.equal(swipes.length,3);
  events.pointerdown(pointer(240,200));events.pointerdown({...pointer(240,200),isPrimary:false,pointerId:2});events.pointermove(pointer(150,200));events.pointerup(pointer(100,200));assert.equal(swipes.length,3);
  let suppressed=false;events.click({preventDefault(){suppressed=true;},stopImmediatePropagation(){}});assert.equal(suppressed,true);
 }finally{globalThis.document=saved.document;Date.now=saved.now;}
});

test('horizontal movement cancels task long press before page switch and consumes the task click',()=>{
 const saved={document:globalThis.document,setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout,now:Date.now};
 const listeners={},timers=new Map();let time=1000,next=0,opened=false,switched=false;
 const card={dataset:{taskId:'t',taskDate:'2026-12-03'}};
 const target={closest:s=>s==='.page-plan'?{}:s==='.task-card'?card:null};
 const event=(x,y)=>({target,button:0,pointerType:'touch',pointerId:1,isPrimary:true,clientX:x,clientY:y,cancelable:true,preventDefault(){},stopImmediatePropagation(){}});
 const emit=(name,e)=>{for(const fn of listeners[name]||[])fn(e);};
 try{
  globalThis.document={addEventListener(name,fn){(listeners[name]??=[]).push(fn);},querySelectorAll(){return [];}};
  globalThis.setTimeout=fn=>{timers.set(++next,fn);return next;};globalThis.clearTimeout=id=>timers.delete(id);Date.now=()=>time;
  installTaskGestures({open(){opened=true;},choose(){throw Error('unexpected task action');},close(){}});
  installPlanSwipe({enabled:()=>!opened,switchPage(){switched=true;}});
  emit('pointerdown',event(250,300));assert.equal(timers.size,1);
  time+=100;emit('pointermove',event(200,302));assert.equal(timers.size,0);
  time+=450;emit('pointermove',event(110,303));emit('pointerup',event(100,303));
  assert.equal(switched,true);assert.equal(opened,false);
  let prevented=false;emit('click',{preventDefault(){prevented=true;},stopImmediatePropagation(){}});assert.equal(prevented,true);
 }finally{Object.assign(globalThis,{document:saved.document,setTimeout:saved.setTimeout,clearTimeout:saved.clearTimeout});Date.now=saved.now;}
});
