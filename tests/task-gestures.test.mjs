import test from 'node:test';
import assert from 'node:assert/strict';
import {installTaskGestures} from '../task-gestures.js';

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
