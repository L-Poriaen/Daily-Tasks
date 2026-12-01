import test from 'node:test';
import assert from 'node:assert/strict';
import {viewDates,viewDateLabel} from '../core.js';
test('视图日期标题对应实际时间范围，跨月跨年补全日期',()=>{
  assert.equal(viewDateLabel('2026-10-22','month'),'2026.10');
  assert.equal(viewDateLabel('2026-10-22','day'),'2026.10.22');
  assert.equal(viewDateLabel('2026-10-22','three'),'2026.10.22-24');
  assert.equal(viewDateLabel('2026-10-22','week'),'2026.10.19-25');
  assert.equal(viewDateLabel('2026-11-30','week'),'2026.11.30-12.06');
  assert.equal(viewDateLabel('2026-12-31','three'),'2026.12.31-2027.01.02');
  assert.deepEqual(viewDates('2026-12-02','week'),['2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-06']);
});
