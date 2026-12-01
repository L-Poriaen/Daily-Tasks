import test from 'node:test';
import assert from 'node:assert/strict';
import {statsPeriod, previousStatsPeriod, summarizeTasks} from '../stats.js';
const task=extra=>({dates:['2026-12-01'],dateMode:'single',repeat:'none',time:'',endTime:'',quadrant:2,completions:{},...extra});
const now=new Date(2026,11,1,12).getTime();
test('statistics periods handle year boundaries and leap months',()=>{
 assert.deepEqual(statsPeriod('week','2027-01-01'),{start:'2026-12-28',end:'2027-01-03'});
 assert.deepEqual(previousStatsPeriod('month',statsPeriod('month','2028-03-20')),{start:'2028-02-01',end:'2028-02-29'});
});
test('range counts once at its deadline; multi and recurring occurrences count independently',()=>{
 const tasks=[task({dateMode:'range',dates:['2026-11-30','2026-12-03'],completions:{all:true}}),task({repeat:'daily',repeatUntil:'2026-12-03',completions:{'2026-12-01':true}}),task({dateMode:'multiple',dates:['2026-12-01','2026-12-03'],completions:{'2026-12-03':true}}),task({dates:[],completions:{all:true}})];
 const s=summarizeTasks(tasks,{start:'2026-12-01',end:'2026-12-03'},{},now);
 assert.equal(s.total,6);assert.equal(s.done,3);assert.equal(s.rate,50);assert.deepEqual(s.quadrants,[0,3,0,0]);
 assert.equal(s.series[0].total,2);assert.equal(s.series[2].total,3);
});
test('overdue uses point or end time, date-only end-of-day, and ignores completed tasks',()=>{
 const tasks=[task({time:'11:00'}),task({time:'11:00',endTime:'13:00'}),task({time:'11:00',completions:{all:true}}),task({}),task({dates:['2026-11-30']})];
 const s=summarizeTasks(tasks,statsPeriod('week','2026-12-01'),{},now);
 assert.equal(s.total,5);assert.equal(s.overdue,2);assert.equal(s.done,1);assert.equal(s.overdueRate,40);
});
test('empty periods remain zero and yearly chart aggregates real month totals',()=>{
 const empty=summarizeTasks([],statsPeriod('week','2026-12-01'),{},now);
 assert.equal(empty.rate,0);assert.equal(empty.series.length,7);
 const s=summarizeTasks([task({completions:{all:true}})],statsPeriod('year','2026-12-01'),{},now,'year');
 assert.equal(s.series.length,12);assert.equal(s.series[11].rate,100);assert.equal(s.series[0].rate,0);
});
