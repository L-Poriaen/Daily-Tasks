import test from 'node:test';
import assert from 'node:assert/strict';
import {compareListTasks,validateTask} from '../core.js';
import {ringtoneDuration} from '../ringtone.js';
const task=(quadrant,time,pinned=false)=>({quadrant,time,pinned,dates:['2026-12-01']});
test('list priority order is urgent-important, urgent, important, neither; pin always first',()=>{
 const tasks=[task(4,'08:00'),task(2,'09:00'),task(3,'10:00'),task(1,'11:00')];assert.deepEqual(tasks.sort(compareListTasks).map(t=>t.quadrant),[1,3,2,4]);
 tasks[3].pinned=true;assert.equal(tasks.sort(compareListTasks)[0].quadrant,4);
});
test('list time order supports both directions and dates',()=>{
 const tasks=[task(1,'18:00'),task(3,'08:00'),task(4,'')];assert.deepEqual([...tasks].sort((a,b)=>compareListTasks(a,b,'early')).map(t=>t.time),['','08:00','18:00']);assert.deepEqual([...tasks].sort((a,b)=>compareListTasks(a,b,'late')).map(t=>t.time),['18:00','08:00','']);
});
test('audio durations loop short sounds for 30 seconds and play long sounds to completion',()=>{
 for(const value of [0,1,29.9,30,NaN,Infinity])assert.equal(ringtoneDuration(value),30000);
 assert.equal(ringtoneDuration(75.25),75250);
});
