import test from 'node:test';
import assert from 'node:assert/strict';
import {reminderLabel,reminderTrigger,reminderDates,validReminder,layoutEvents} from '../core.js';
test('提醒支持分钟、小时、自定义提前及延后，并保留旧数值',()=>{
  for(const n of [null,0,1,-1,37,-37,120,-120,1440,-525600])assert.equal(validReminder(n),true);
  for(const n of [NaN,Infinity,1.5,'10',525601])assert.equal(validReminder(n),false);
  assert.equal(reminderLabel({reminder:-120,reminderUnit:'hour'}),'延后 2 小时');
  assert.equal(reminderLabel({reminder:60,reminderUnit:'minute'}),'提前 60 分钟');
  assert.equal(reminderLabel({reminder:0}),'准时提醒');
});
test('提前与延后跨午夜的触发时间和事项查找日期',()=>{
  const after=reminderTrigger({time:'23:30',reminder:-120},'2026-11-30');
  assert.equal(after,new Date(2026,11,1,1,30).getTime());
  assert.ok(reminderDates(-120,after).includes('2026-11-30'));
  const before=reminderTrigger({time:'00:15',reminder:180},'2026-12-01');
  assert.equal(before,new Date(2026,10,30,21,15).getTime());
  assert.ok(reminderDates(180,before).includes('2026-12-01'));
  const far=reminderTrigger({time:'12:00',reminder:60*72},'2026-12-04');
  assert.ok(reminderDates(60*72,far).includes('2026-12-04'));
});
test('时间点不会作为30分钟时间段参与冲突计算',()=>{
  const output=layoutEvents([{id:'point',time:'09:00',endTime:''},{id:'range',time:'09:10',endTime:'10:00'}]);
  assert.equal(output[0].finish-output[0].start,1);
  assert.equal(output[0].columns,1);assert.equal(output[1].columns,1);
});
