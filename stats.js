import {addDays, dateKey, parseDate, daysBetween, weekStart, occurs, isDone, validDate} from './core.js';

// A calendar date enters statistics at 01:00 on the following local date.
// Derive the boundary on every calculation so reopening after a missed timer
// gives the same result as keeping the application open overnight.
export function lastSettledDay(now=Date.now()) {
  const date=new Date(now);
  return addDays(dateKey(date),date.getHours()<1?-2:-1);
}
export function nextSettlement(now=Date.now()) {
  const date=new Date(now);date.setHours(1,0,0,0);
  if(date.getTime()<=now)date.setDate(date.getDate()+1);
  return date.getTime();
}

export function statsPeriod(mode, anchor, custom={}) {
  const d=parseDate(anchor), y=d.getFullYear(), m=d.getMonth();
  if(mode==='custom'&&validDate(custom.start)&&validDate(custom.end))return {start:custom.start,end:custom.end};
  if(mode==='day')return {start:anchor,end:anchor};
  if(mode==='year')return {start:`${y}-01-01`,end:`${y}-12-31`};
  if(mode==='month')return {start:dateKey(new Date(y,m,1)),end:dateKey(new Date(y,m+1,0))};
  const start=weekStart(anchor);return {start,end:addDays(start,6)};
}
export function shiftStatsPeriod(mode, anchor, period, amount) {
  const d=parseDate(anchor);
  if(mode==='month'){d.setDate(1);d.setMonth(d.getMonth()+amount);return dateKey(d);}
  if(mode==='year'){d.setDate(1);d.setFullYear(d.getFullYear()+amount);return dateKey(d);}
  return addDays(anchor,amount*(daysBetween(period.end,period.start)+1));
}
export function previousStatsPeriod(mode, period) {
  if(mode==='month'||mode==='year')return statsPeriod(mode,shiftStatsPeriod(mode,period.start,period,-1));
  const length=daysBetween(period.end,period.start)+1;
  return {start:addDays(period.start,-length),end:addDays(period.start,-1)};
}
export function summarizeTasks(tasks, period, settings={}, now=Date.now(), mode='week') {
  const length=daysBetween(period.end,period.start)+1;
  if(length<1||length>366)return {total:0,done:0,overdue:0,rate:0,overdueRate:0,quadrants:[0,0,0,0],series:[]};
  const settledThrough=lastSettledDay(now);
  const days=Array.from({length},(_,i)=>({key:addDays(period.start,i),total:0,done:0,overdue:0,settled:addDays(period.start,i)<=settledThrough}));
  const quadrants=[0,0,0,0];let total=0,done=0,overdue=0;
  for(const task of tasks){
    if(!task.dates.length)continue;
    // A continuous range is one task, due on its final day. Recurrences and
    // multiple dates have independent completion records and count separately.
    for(const day of days){
      if(!day.settled)continue;
      const range=task.repeat==='none'&&task.dateMode==='range';
      if(range?day.key!==[...task.dates].sort().at(-1):!occurs(task,day.key,settings))continue;
      const complete=isDone(task,day.key),late=!complete;
      total++;day.total++;
      if(complete){done++;day.done++;quadrants[task.quadrant-1]++;}
      if(late){overdue++;day.overdue++;}
    }
  }
  const bins=[];
  for(let i=0;i<days.length;i++){
    const day=days[i],group=mode==='year'?day.key.slice(0,7):length>31?Math.floor(i/Math.ceil(length/12)):i;
    let bin=bins.at(-1);if(!bin||bin.group!==group){bin={group,key:day.key,label:mode==='year'?`${+day.key.slice(5,7)}月`:mode==='week'?['一','二','三','四','五','六','日'][i]:`${+day.key.slice(5,7)}.${+day.key.slice(8)}`,total:0,done:0,overdue:0,settled:false};bins.push(bin);}
    bin.settled ||= day.settled;
    for(const k of ['total','done','overdue'])bin[k]+=day[k];
  }
  const pct=(a,b)=>b?Math.round(a/b*100):0;
  return {total,done,overdue,rate:pct(done,total),overdueRate:pct(overdue,total),quadrants,settledThrough,pendingDays:days.filter(d=>!d.settled).length,series:bins.map(b=>({...b,rate:pct(b.done,b.total),overdueRate:pct(b.overdue,b.total)}))};
}
