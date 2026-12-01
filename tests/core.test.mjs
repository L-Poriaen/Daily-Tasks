import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, monthDays, weekStart, occurs, toggleDone, isDone, layoutEvents, validateTask } from '../core.js';
const task = extra => ({id:'test',title:'复习',notes:'',category:'学习',quadrant:2,dates:['2026-11-30'],dateMode:'single',time:'',endTime:'',repeat:'none',repeatUntil:'',interval:1,repeatUnit:'day',weekdays:[1],reminder:null,subtasks:[],completions:{},...extra});
test('日期跨月、闰年与周一开头的月网格',()=>{
  assert.equal(addDays('2026-11-30',1),'2026-12-01');
  assert.equal(addDays('2028-02-28',1),'2028-02-29');
  assert.equal(weekStart('2026-12-06'),'2026-11-30');
  const days=monthDays('2026-11-30');assert.equal(days.length,42);assert.equal(days[0],'2026-10-26');assert.equal(days.at(-1),'2026-12-06');
});
test('跨天连续覆盖，多选只覆盖所选日期，无日期不占用日历',()=>{
  const range=task({dateMode:'range',dates:['2026-11-30','2026-12-06']});
  assert.equal(occurs(range,'2026-12-03'),true);assert.equal(occurs(range,'2026-12-07'),false);
  const multiple=task({dateMode:'multiple',dates:['2026-11-30','2026-12-02']});
  assert.equal(occurs(multiple,'2026-12-01'),false);assert.equal(occurs(multiple,'2026-12-02'),true);assert.equal(occurs(task({dates:[]}),'2026-11-30'),false);
});
test('每日重复和多选日期逐次完成，跨天事项整体完成',()=>{
  const repeat=task({repeat:'daily'});toggleDone(repeat,'2026-11-30');assert.equal(isDone(repeat,'2026-11-30'),true);assert.equal(isDone(repeat,'2026-12-01'),false);
  const multi=task({dateMode:'multiple',dates:['2026-11-30','2026-12-02']});toggleDone(multi,'2026-11-30');assert.equal(isDone(multi,'2026-12-02'),false);
  const range=task({dateMode:'range',dates:['2026-11-30','2026-12-06']});toggleDone(range,'2026-12-01');assert.equal(isDone(range,'2026-12-03'),true);
});
test('重复边界：开始前、结束后、无对应月底日期时不发生',()=>{
  const daily=task({repeat:'daily',repeatUntil:'2026-12-02'});assert.equal(occurs(daily,'2026-11-29'),false);assert.equal(occurs(daily,'2026-12-02'),true);assert.equal(occurs(daily,'2026-12-03'),false);
  const monthly=task({dates:['2026-01-31'],repeat:'monthly'});assert.equal(occurs(monthly,'2026-02-28'),false);assert.equal(occurs(monthly,'2026-03-31'),true);
  const annual=task({dates:['2024-02-29'],repeat:'yearly'});assert.equal(occurs(annual,'2025-02-28'),false);assert.equal(occurs(annual,'2028-02-29'),true);
});
test('法定工作日使用已导入的调休，缺少年度资料时不假定工作日',()=>{
  const t=task({repeat:'workdays',dates:['2026-01-01']});
  const settings={workCalendar:{years:[2026],holidays:['2026-01-01'],workdays:['2026-01-04']}};
  assert.equal(occurs(t,'2026-01-01',settings),false);assert.equal(occurs(t,'2026-01-04',settings),true);assert.equal(occurs(t,'2026-01-03',settings),false);assert.equal(occurs(t,'2027-01-04',settings),false);
});
test('自定义每周、每隔三天与记忆计划',()=>{
  const t=task({repeat:'custom',interval:2,repeatUnit:'week',weekdays:[1,3]});assert.equal(occurs(t,'2026-12-02'),true);assert.equal(occurs(t,'2026-12-07'),false);assert.equal(occurs(t,'2026-12-14'),true);
  assert.equal(occurs(task({repeat:'custom',interval:3}),'2026-12-03'),true);assert.equal(occurs(task({repeat:'custom',interval:3}),'2026-12-02'),false);
  assert.equal(occurs(task({repeat:'ebbinghaus'}),'2026-12-04'),true);assert.equal(occurs(task({repeat:'ebbinghaus'}),'2026-12-03'),false);
});
test('农历每年使用相同农历月日',()=>{
  const t=task({dates:['2026-02-17'],repeat:'lunar'});assert.equal(occurs(t,'2027-02-06'),true);assert.equal(occurs(t,'2027-02-17'),false);
});
test('冲突时间块分列，相邻不重叠的时间块恢复全宽',()=>{
  const result=layoutEvents([task({id:'a',time:'09:00',endTime:'10:00'}),task({id:'b',time:'09:30',endTime:'10:30'}),task({id:'c',time:'10:30',endTime:'11:00'})]);
  assert.equal(result[0].columns,2);assert.equal(result[1].lane,1);assert.equal(result[2].columns,1);
});
test('导入和保存校验拒绝无效时间、日期与依赖缺失',()=>{
  assert.equal(validateTask(task()),true);assert.equal(validateTask(task({dates:['2026-02-30']})),false);
  assert.equal(validateTask(task({time:'25:00'})),false);assert.equal(validateTask(task({time:'10:00',endTime:'09:00'})),false);
  assert.equal(validateTask(task({reminder:5})),false);assert.equal(validateTask(task({repeat:'daily',dates:[]})),false);
  assert.equal(validateTask(task({repeat:'custom',interval:0})),false);assert.equal(validateTask(task({time:'09:00',reminder:5})),true);
});
