import { Solar } from './assets/vendor/lunar.mjs';
export const QUADRANTS = [
  { id: 1, name: '重要且紧急', short: '立即去做', color: '#ec8794', pale: '#fbe4e7' },
  { id: 2, name: '重要不紧急', short: '认真安排', color: '#e6c86b', pale: '#fff4c8' },
  { id: 3, name: '紧急不重要', short: '高效处理', color: '#82bdd5', pale: '#e0f2f8' },
  { id: 4, name: '不重要不紧急', short: '留些余地', color: '#a7c67b', pale: '#edf4dc' },
];
export const pad = n => String(n).padStart(2, '0');
export function dateKey(date = new Date()) { return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`; }
export function parseDate(key) { const [y,m,d] = key.split('-').map(Number); return new Date(y,m-1,d,12); }
export function validDate(key) { return typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key) && dateKey(parseDate(key)) === key; }
export function addDays(key, days) { const d = parseDate(key); d.setDate(d.getDate()+days); return dateKey(d); }
export function daysBetween(a,b) { return Math.round((Date.UTC(...a.split('-').map((n,i)=>i===1?+n-1:+n))-Date.UTC(...b.split('-').map((n,i)=>i===1?+n-1:+n)))/86400000); }
export function weekStart(key) { return addDays(key, -((parseDate(key).getDay()+6)%7)); }
export function monthDays(key) {
  const d = parseDate(key); d.setDate(1); const first = dateKey(d); const start = weekStart(first);
  const length = new Date(d.getFullYear(), d.getMonth()+1, 0).getDate();
  const count = Math.ceil((((d.getDay()+6)%7)+length)/7)*7;
  return Array.from({length:count},(_,i)=>addDays(start,i));
}
export function shiftMonth(key, amount) { const d = parseDate(key); d.setDate(1); d.setMonth(d.getMonth()+amount); return dateKey(d); }
export function viewDates(key, view) {
  const count=view==='week'?7:view==='three'?3:1;
  const start=view==='week'?weekStart(key):key;
  return Array.from({length:count},(_,i)=>addDays(start,i));
}
export function viewDateLabel(key, view) {
  const full=k=>k.replaceAll('-','.');
  if(view==='month')return full(key).slice(0,7);
  const dates=viewDates(key,view), start=dates[0], end=dates.at(-1);
  if(start===end)return full(start);
  const finish=start.slice(0,7)===end.slice(0,7)?end.slice(8):start.slice(0,4)===end.slice(0,4)?full(end).slice(5):full(end);
  return `${full(start)}-${finish}`;
}
const lunarCache = new Map();
export function lunarParts(key) {
  if (!lunarCache.has(key)) { const [y,m,d]=key.split('-').map(Number); const lunar=Solar.fromYmd(y,m,d).getLunar(); lunarCache.set(key,{month:lunar.getMonth(),day:lunar.getDay(),monthName:lunar.getMonthInChinese()+'月',dayName:lunar.getDayInChinese()}); }
  return lunarCache.get(key);
}
export function lunarLabel(key) {
  const p=lunarParts(key), d=+p.day;
  if (d===1) return p.monthName;
  const n=['','一','二','三','四','五','六','七','八','九','十'];
  return d<=10?'初'+n[d]:d<20?'十'+n[d-10]:d===20?'二十':d<30?'廿'+n[d-20]:'三十';
}
export function baseDates(task) {
  return [...new Set(task.dates || [])].sort();
}
export function taskSpan(task) {
  const dates = baseDates(task); return task.dateMode==='range' && dates.length>1 ? daysBetween(dates.at(-1), dates[0]) : 0;
}
export function anchorOccurs(task, key, settings={}) {
  const dates=baseDates(task); if (!dates.length) return false;
  const anchor=dates[0], diff=daysBetween(key,anchor), rule=task.repeat || 'none';
  if (rule==='none') return task.dateMode==='range' ? key>=anchor && key<=dates.at(-1) : dates.includes(key);
  if (diff<0 || task.repeatUntil && key>task.repeatUntil) return false;
  const a=parseDate(anchor), d=parseDate(key), interval=Math.max(1,+task.interval||1);
  if(rule==='daily') return true;
  if(rule==='weekly') return d.getDay()===a.getDay();
  if(rule==='monthly') return d.getDate()===a.getDate();
  if(rule==='yearly') return d.getDate()===a.getDate() && d.getMonth()===a.getMonth();
  if(rule==='lunar') { const x=lunarParts(anchor), y=lunarParts(key); return x.month===y.month && x.day===y.day; }
  if(rule==='workdays') {
    const calendar=settings.workCalendar || {};
    if(!calendar.years?.includes(d.getFullYear())) return false;
    if(calendar.workdays?.includes(key)) return true;
    if(calendar.holidays?.includes(key)) return false;
    return d.getDay()!==0 && d.getDay()!==6;
  }
  if(rule==='ebbinghaus') return [0,1,2,4,7,15,30].includes(diff);
  if(rule==='custom') {
    if(task.repeatUnit==='week') return Math.floor(diff/7)%interval===0 && (task.weekdays||[a.getDay()]).includes(d.getDay());
    if(task.repeatUnit==='month') return ((d.getFullYear()-a.getFullYear())*12+d.getMonth()-a.getMonth())%interval===0 && d.getDate()===a.getDate();
    return diff%interval===0;
  }
  return false;
}
export function occurs(task,key,settings={}) { return anchorOccurs(task,key,settings); }
export function completionKey(task,key) { return task.repeat && task.repeat!=='none' || task.dateMode==='multiple' ? key : 'all'; }
export function isDone(task,key) { return Boolean(task.completions?.[completionKey(task,key)]); }
export function isFailed(task,key) { return Boolean(task.failures?.[completionKey(task,key)]); }
export function toggleDone(task,key) { const k=completionKey(task,key); task.completions ||= {}; task.completions[k]=!task.completions[k]; if(task.completions[k]&&task.failures)delete task.failures[k]; }
export function toggleFailed(task,key) { const k=completionKey(task,key);task.failures ||= {};task.failures[k]=!task.failures[k];if(task.failures[k]){task.completions ||= {};task.completions[k]=false;} }
export function subtaskDone(task,key,index){const entry=task.subtaskCompletions?.[completionKey(task,key)];return entry?Boolean(entry[index]):Boolean(task.subtasks[index]?.done);}
export function toggleSubtask(task,key,index){if(!task.subtasks[index])return;const k=completionKey(task,key);task.subtaskCompletions ||= {};task.subtaskCompletions[k] ||= task.subtasks.map(s=>s.done);task.subtaskCompletions[k][index]=!subtaskDone(task,key,index);if(k==='all')task.subtasks[index].done=task.subtaskCompletions[k][index];}
export function isOverdue(task,today) { const dates=baseDates(task); return (task.repeat||'none')==='none' && dates.length>0 && (task.dateMode==='multiple'?dates.some(k=>k<today&&!isDone(task,k)):dates.at(-1)<today&&!isDone(task,dates.at(-1))); }
export function minutes(time) { const [h,m]=time.split(':').map(Number); return h*60+m; }
export function timeLabel(task) { return task.time ? task.time+(task.endTime?'–'+task.endTime:'') : '全天'; }
export function validReminder(offset) { return offset===null || Number.isInteger(offset)&&Math.abs(offset)<=525600; }
export function reminderLabel(task) {
  const offset=task.reminder;
  if(offset===null)return '不提醒';
  if(offset===0)return '准时提醒';
  const amount=Math.abs(offset), hours=task.reminderUnit==='hour' || !task.reminderUnit&&amount>=60&&amount%60===0;
  return `${offset>0?'提前':'延后'} ${hours?amount/60:amount} ${hours?'小时':'分钟'}`;
}
export function reminderTrigger(task,key) {
  if(task.reminder===null||!task.time)return null;
  const d=parseDate(key),[h,m]=task.time.split(':').map(Number);d.setHours(h,m,0,0);
  return d.getTime()-task.reminder*60000;
}
export function reminderDates(offset,now=Date.now()) {
  const center=dateKey(new Date(now+offset*60000));
  return [addDays(center,-1),center,addDays(center,1)];
}
export function dateLabel(task) {
  const ds=baseDates(task); if(!ds.length) return '未安排日期';
  const short=k=>`${+k.slice(5,7)}月${+k.slice(8)}日`;
  return task.dateMode==='range' && ds.length>1?`${short(ds[0])} – ${short(ds.at(-1))}`:ds.length>1?`${short(ds[0])} 等 ${ds.length} 天`:short(ds[0]);
}
export function repeatLabel(task) {
  return ({none:'不重复',daily:'每天',weekly:'每周',monthly:'每月',yearly:'每年',lunar:'农历每年',workdays:'法定工作日',ebbinghaus:'艾宾浩斯记忆',custom:`每 ${task.interval||1} ${({day:'天',week:'周',month:'个月'})[task.repeatUnit||'day']}`})[task.repeat||'none'];
}
export function validateTask(task) {
  if(!task || typeof task!=='object' || typeof task.id!=='string' || !task.id || typeof task.title!=='string' || !task.title.trim() || task.title.length>200) return false;
  if(!Array.isArray(task.dates) || task.dates.length>366 || !task.dates.every(validDate)) return false;
  if(!['single','range','multiple'].includes(task.dateMode) || ![1,2,3,4].includes(task.quadrant)) return false;
  if(!['none','daily','weekly','monthly','yearly','lunar','workdays','ebbinghaus','custom'].includes(task.repeat)) return false;
  if(task.repeat!=='none' && (task.dates.length!==1 || task.dateMode!=='single')) return false;
  if(task.repeatUntil && (!validDate(task.repeatUntil)||task.repeatUntil<task.dates[0])) return false;
  if(task.dateMode==='single' && task.dates.length>1 || task.dateMode==='range' && task.dates.length!==0 && task.dates.length!==2) return false;
  const timePattern=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if(task.time && !timePattern.test(task.time) || task.endTime && (!task.time || !timePattern.test(task.endTime) || task.endTime<=task.time)) return false;
  if(task.time && !task.dates.length) return false;
  if(!validReminder(task.reminder)) return false;
  if(task.reminderUnit!==undefined && !['minute','hour'].includes(task.reminderUnit)) return false;
  if(task.reminder!==null && (!task.time || !task.dates.length)) return false;
  if(task.repeat==='custom' && (!Number.isInteger(task.interval) || task.interval<1 || task.interval>365 || !['day','week','month'].includes(task.repeatUnit) || !Array.isArray(task.weekdays) || !task.weekdays.length || task.weekdays.some(n=>!Number.isInteger(n)||n<0||n>6))) return false;
  if(typeof task.notes!=='string' || task.notes.length>10000 || typeof task.category!=='string' || task.category.length>40) return false;
  if(task.pinned!==undefined&&typeof task.pinned!=='boolean')return false;
  if(!Array.isArray(task.subtasks) || task.subtasks.some(x=>typeof x.text!=='string'||typeof x.done!=='boolean')) return false;
  if(!task.completions || typeof task.completions!=='object' || Array.isArray(task.completions) || Object.values(task.completions).some(x=>typeof x!=='boolean')) return false;
  if(task.failures!==undefined&&(!task.failures||typeof task.failures!=='object'||Array.isArray(task.failures)||Object.values(task.failures).some(x=>typeof x!=='boolean')))return false;
  if(task.subtaskCompletions!==undefined&&(!task.subtaskCompletions||typeof task.subtaskCompletions!=='object'||Array.isArray(task.subtaskCompletions)||Object.values(task.subtaskCompletions).some(x=>!Array.isArray(x)||x.some(v=>typeof v!=='boolean'))))return false;
  return true;
}
export function layoutEvents(tasks,minimumHeight=1) {
  const ordered=[...tasks].sort((a,b)=>minutes(a.time)-minutes(b.time));
  const output=[]; let cluster=[], end=-1;
  function flush() {
    const lanes=[];
    for(const task of cluster) {
      const start=minutes(task.time), finish=Math.max(task.endTime?minutes(task.endTime):start+1,start+minimumHeight);
      let lane=lanes.findIndex(x=>x<=start); if(lane<0)lane=lanes.length; lanes[lane]=finish;
      output.push({task,start,finish,lane,cluster});
    }
    const count=lanes.length; for(const item of output)if(item.cluster===cluster)item.columns=count;
  }
  for(const task of ordered){ const start=minutes(task.time), finish=Math.max(task.endTime?minutes(task.endTime):start+1,start+minimumHeight); if(start>=end && cluster.length){flush();cluster=[];end=-1;}cluster.push(task);end=Math.max(end,finish); }
  if(cluster.length)flush(); return output;
}

export function compareListTasks(a,b,mode='priority'){
  const pinned=Number(Boolean(b.pinned))-Number(Boolean(a.pinned));if(pinned)return pinned;
  if(mode==='priority'){const rank={1:0,3:1,2:2,4:3};return rank[a.quadrant]-rank[b.quadrant]||(a.dates[0]||'9999').localeCompare(b.dates[0]||'9999')||(a.time||'').localeCompare(b.time||'');}
  const value=t=>(t.dates[0]||'9999-12-31')+'T'+(t.time||'00:00');
  return (mode==='late'?-1:1)*value(a).localeCompare(value(b));
}
