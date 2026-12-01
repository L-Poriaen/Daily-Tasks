import test from 'node:test';
import assert from 'node:assert/strict';
import {toggleFailed,isFailed,toggleDone,isDone,toggleSubtask,subtaskDone,validateTask} from '../core.js';
const task=extra=>({id:'t',title:'test',notes:'',category:'生活',quadrant:2,dates:['2026-12-01'],dateMode:'single',time:'10:00',endTime:'',repeat:'none',repeatUntil:'',reminder:null,subtasks:[{text:'one',done:false},{text:'two',done:true}],completions:{},...extra});
test('failure and completion are mutually exclusive and repeat per occurrence',()=>{
 const t=task({repeat:'daily'});toggleDone(t,'2026-12-01');toggleFailed(t,'2026-12-01');assert.equal(isDone(t,'2026-12-01'),false);assert.equal(isFailed(t,'2026-12-01'),true);assert.equal(isFailed(t,'2026-12-02'),false);toggleDone(t,'2026-12-01');assert.equal(isFailed(t,'2026-12-01'),false);assert.equal(isDone(t,'2026-12-01'),true);
});
test('subtasks are independent on recurring dates and stay global for range tasks',()=>{
 const t=task({repeat:'daily'});toggleSubtask(t,'2026-12-01',0);assert.equal(subtaskDone(t,'2026-12-01',0),true);assert.equal(subtaskDone(t,'2026-12-02',0),false);assert.equal(subtaskDone(t,'2026-12-01',1),true);toggleSubtask(t,'2026-12-01',0);assert.equal(subtaskDone(t,'2026-12-01',0),false);
 const r=task({dateMode:'range',dates:['2026-12-01','2026-12-03']});toggleSubtask(r,'2026-12-02',0);assert.equal(subtaskDone(r,'2026-12-03',0),true);assert.equal(r.subtasks[0].done,true);
});
test('new state fields round trip through backup validation and reject malformed states',()=>{
 const t=task();toggleFailed(t,'2026-12-01');toggleSubtask(t,'2026-12-01',0);assert.equal(validateTask(JSON.parse(JSON.stringify(t))),true);assert.equal(validateTask({...t,failures:{all:'yes'}}),false);assert.equal(validateTask({...t,subtaskCompletions:{all:[true,'no']}}),false);
});
