import test from 'node:test';
import assert from 'node:assert/strict';
import {statsPeriod, previousStatsPeriod, summarizeTasks,lastSettledDay,nextSettlement,shiftStatsPeriod} from '../stats.js';
const task=extra=>({dates:['2026-12-01'],dateMode:'single',repeat:'none',time:'',endTime:'',quadrant:2,completions:{},...extra});
const now=new Date(2026,11,1,12).getTime();
test('statistics periods handle year boundaries and leap months',()=>{
 assert.deepEqual(statsPeriod('week','2027-01-01'),{start:'2026-12-28',end:'2027-01-03'});
 assert.deepEqual(previousStatsPeriod('month',statsPeriod('month','2028-03-20')),{start:'2028-02-01',end:'2028-02-29'});
});
test('range counts once at its deadline; multi and recurring occurrences count independently',()=>{
 const tasks=[task({dateMode:'range',dates:['2026-11-30','2026-12-03'],completions:{all:true}}),task({repeat:'daily',repeatUntil:'2026-12-03',completions:{'2026-12-01':true}}),task({dateMode:'multiple',dates:['2026-12-01','2026-12-03'],completions:{'2026-12-03':true}}),task({dates:[],completions:{all:true}})];
 const s=summarizeTasks(tasks,{start:'2026-12-01',end:'2026-12-03'},{},new Date(2026,11,4,1).getTime());
 assert.equal(s.total,6);assert.equal(s.done,3);assert.equal(s.rate,50);assert.deepEqual(s.quadrants,[0,3,0,0]);
 assert.equal(s.series[0].total,2);assert.equal(s.series[2].total,3);
});
test('only settled dates count; incomplete settled tasks count as overdue',()=>{
 const tasks=[task({time:'11:00'}),task({time:'11:00',endTime:'13:00'}),task({time:'11:00',completions:{all:true}}),task({}),task({dates:['2026-11-30']})];
 const s=summarizeTasks(tasks,statsPeriod('week','2026-12-01'),{},now);
 assert.equal(s.total,1);assert.equal(s.overdue,1);assert.equal(s.done,0);assert.equal(s.overdueRate,100);
 const settled=summarizeTasks(tasks,statsPeriod('week','2026-12-01'),{},new Date(2026,11,2,1).getTime());
 assert.equal(settled.total,5);assert.equal(settled.overdue,4);assert.equal(settled.done,1);assert.equal(settled.overdueRate,80);
});
test('empty periods remain zero and yearly chart aggregates real month totals',()=>{
 const empty=summarizeTasks([],statsPeriod('week','2026-12-01'),{},now);
 assert.equal(empty.rate,0);assert.equal(empty.series.length,7);
 const s=summarizeTasks([task({completions:{all:true}})],statsPeriod('year','2026-12-01'),{},new Date(2027,0,1,1).getTime(),'year');
 assert.equal(s.series.length,12);assert.equal(s.series[11].rate,100);assert.equal(s.series[0].rate,0);
});

test('settlement happens exactly at local 01:00 including month and year boundaries',()=>{
 const before=new Date(2027,0,1,0,59,59,999).getTime(),at=new Date(2027,0,1,1).getTime();
 assert.equal(lastSettledDay(before),'2026-12-30');assert.equal(lastSettledDay(at),'2026-12-31');
 assert.equal(nextSettlement(before),at);assert.equal(nextSettlement(at),new Date(2027,0,2,1).getTime());
 assert.equal(lastSettledDay(new Date(2028,2,1,1).getTime()),'2028-02-29');
 const t=task({dates:['2026-12-31'],completions:{all:true}}),period=statsPeriod('day','2026-12-31');
 assert.deepEqual(period,{start:'2026-12-31',end:'2026-12-31'});
 assert.equal(shiftStatsPeriod('day',period.start,period,1),'2027-01-01');
 assert.deepEqual(previousStatsPeriod('day',period),{start:'2026-12-30',end:'2026-12-30'});
 const pending=summarizeTasks([t],period,{},before,'day');assert.equal(pending.total,0);assert.equal(pending.pendingDays,1);assert.equal(pending.series[0].settled,false);
 assert.equal(summarizeTasks([t],period,{},at,'day').done,1);
 t.completions.all=false;assert.equal(summarizeTasks([t],period,{},at,'day').overdue,1);
});
