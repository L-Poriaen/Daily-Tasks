import {installTaskGestures,installPlanSwipe} from './task-gestures.js';
import {statsPeriod, shiftStatsPeriod, previousStatsPeriod, summarizeTasks, lastSettledDay, nextSettlement} from './stats.js';
import {statsCards} from './stats-view.js';
import { createRingtonePlayer } from './ringtone.js';
import { APP_VERSION, SOUND_DEFAULTS, DEFAULT_UPDATE_REPOSITORY, fetchAvailableUpdates, fetchHistoricalApks, loadRingtone, storeRingtone } from './preferences.js';
import { QUADRANTS, compareListTasks, pad, dateKey, parseDate, validDate, addDays, daysBetween, weekStart, monthDays, shiftMonth, lunarLabel, occurs, isDone, isFailed, toggleFailed, subtaskDone, toggleSubtask, toggleDone, isOverdue, minutes, timeLabel, dateLabel, repeatLabel, validateTask, layoutEvents, viewDates, viewDateLabel, validReminder, reminderLabel, reminderTrigger, reminderDates } from './core.js';

const nativeAndroid=window.DailyTasksAndroid||null;
const $ = s => document.querySelector(s);
const app = $('#app'), modalRoot = $('#modal-root');
let today = dateKey();
const STORAGE = 'personal-planner-v1';
const clone = x => JSON.parse(JSON.stringify(x));
const esc = x => String(x ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const q = n => QUADRANTS.find(x=>x.id===+n) || QUADRANTS[1];
const qStyle = n => `--q:${q(n).color};--pale:${q(n).pale}`;
const icons = {
  plan:'<path d="M5 3h12l3 3v15H5zM8 8h6M8 12h8M8 16h5"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5M17 3v5M3 11h18M8 15h1M14 15h1M8 18h1"/>',
  quadrant:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  gear:'<path d="m9 3 .5-1h5l.5 3 2 1 2.5-1 2 4-2 2v2l2 2-2 4-2.5-1-2 1-.5 3h-5L9 20l-2-1-2.5 1-2-4 2-2v-2l-2-2 2-4L7 7l2-1z"/><circle cx="12" cy="12" r="3"/>',
  settings:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="#fff0b6"/><circle cx="16" cy="12" r="2" fill="#f4bec9"/><circle cx="10" cy="18" r="2" fill="#cfe6b5"/>',
  plus:'<path d="M12 4v16M4 12h16"/>', close:'<path d="m6 6 12 12M6 18 18 6"/>', check:'<path d="m4 12 5 5L20 6"/>',
  left:'<path d="m15 5-7 7 7 7"/>', right:'<path d="m9 5 7 7-7 7"/>',
  clock:'<circle cx="12" cy="13" r="8" fill="#ffe2dc"/><path d="M12 8v5l3 2M5 3 2 6M19 3l3 3M7 21l-1 1M17 21l1 1"/>',
  bell:'<circle cx="12" cy="13" r="8"/><path d="M12 8v5H8M5 3 2 6M19 3l3 3M6 20l-1 2M18 20l1 2"/>',
  repeat:'<path d="M20 4v6h-6M20 10a8 8 0 1 0 0 7"/>',
  send:'<path d="m2 10 20-8-8 20-3-9zM11 13 22 2" fill="#ffe4a5"/>',
  search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
  month:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  week:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M7 15h10"/>',
  three:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18"/>',
  day:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 16h18"/>',
  leaf:'<path d="M20 3C7 1 0 12 8 18s14-5 12-15ZM4 22 17 8"/>',
  alert:'<path d="m12 3 10 18H2z" fill="#ffe4a5"/><path d="M12 9v5M12 17v1"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>',
  star:'<path d="m12 2 3 6 7 1-5 5 1 8-6-4-6 4 1-8-5-5 7-1z" fill="#f7d581"/>',
  bolt:'<path d="m13 2-9 12h7l-1 8 10-13h-7z" fill="#ffcfbf"/>',
  cup:'<path d="M4 8h12v10H4zM16 9h2a3 3 0 0 1 0 6h-2M3 21h15M7 2v3M12 2v3" fill="#edf0da"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.plan}</svg>`;
const iconBtn = (name,action,label,extra='') => `<button class="icon-btn" data-action="${action}" aria-label="${label}" title="${label}" ${extra}>${icon(name)}</button>`;
const viewNames={month:'月视图',week:'周视图',three:'3日视图',day:'日视图'};
const weekdays=['周日','周一','周二','周三','周四','周五','周六'];
const reminderModes=[['none','不提醒'],['before-hour','提前（自定义）小时'],['before-minute','提前（自定义）分钟'],['before-one','提前一分钟'],['ontime','准时'],['after-one','延后一分钟'],['after-minute','延后（自定义）分钟'],['after-hour','延后（自定义）小时']];
let reminderMode='none', reminderAmount=1, timeMode='point';
function initTimeOptions(){
  timeMode=timeDraft.endTime?'range':'point';
  const n=timeDraft.reminder;
  if(n===null)reminderMode='none';else if(n===0)reminderMode='ontime';else if(Math.abs(n)===1)reminderMode=n>0?'before-one':'after-one';
  else {const hours=timeDraft.reminderUnit==='hour'||!timeDraft.reminderUnit&&Math.abs(n)%60===0;reminderMode=(n>0?'before-':'after-')+(hours?'hour':'minute');reminderAmount=Math.abs(n)/(hours?60:1);}
}
function categories(){return [...new Set(['生活','学习','工作',...(Array.isArray(db.settings.categories)?db.settings.categories.filter(c=>typeof c==='string'&&c.trim()&&c.length<=40):[]),...db.tasks.map(t=>t.category)])];}
function categorySheet(){return sheet('选择分类',`<div class="category-chips">${categories().map(c=>`<button class="${draft.category===c?'chosen':''}" data-action="category-select" data-category="${esc(c)}" aria-pressed="${draft.category===c}">${esc(c)}</button>`).join('')}</div><div class="category-create"><input id="new-category" maxlength="40" placeholder="输入新标签名称" aria-label="新分类名称"><button class="secondary" data-action="category-add">添加标签</button></div>`,'',true);}
function timeOptions(){return `<div class="form-row"><span>时间类型</span><div class="segmented"><button data-action="time-mode" data-mode="point" class="${timeMode==='point'?'active':''}" aria-pressed="${timeMode==='point'}">时间点</button><button data-action="time-mode" data-mode="range" class="${timeMode==='range'?'active':''}" aria-pressed="${timeMode==='range'}">时间段</button></div></div><div class="form-row"><span>${timeMode==='point'?'时间点':'起止时间'}</span><div class="time-fields"><input id="start-time" type="time" value="${timeDraft.time}" aria-label="${timeMode==='point'?'时间点':'开始时间'}">${timeMode==='range'?`<span>至</span><input id="end-time" type="time" value="${timeDraft.endTime}" aria-label="结束时间">`:''}</div></div>`;}
function reminderOptions(){const custom=reminderMode.endsWith('-hour')||reminderMode.endsWith('-minute');return `<div class="form-row reminder-row"><span>${icon('bell')}提醒</span><div class="reminder-fields"><select id="reminder" aria-label="提醒方式">${reminderModes.map(([v,name])=>`<option value="${v}" ${reminderMode===v?'selected':''}>${name}</option>`).join('')}</select>${custom?`<label class="reminder-amount"><input id="reminder-amount" type="number" min="1" max="${reminderMode.endsWith('-hour')?8760:525600}" step="1" value="${reminderAmount}" aria-label="自定义提醒数值"><span>${reminderMode.endsWith('-hour')?'小时':'分钟'}</span></label>`:''}</div></div>`;}

let storageError='',firstLaunch=false;
function newTask(date='') { return {id:crypto.randomUUID(),title:'',notes:'',category:'生活',quadrant:2,dates:date?[date]:[],dateMode:'single',time:'',endTime:'',repeat:'none',repeatUntil:'',interval:1,repeatUnit:'day',weekdays:[1],reminder:null,subtasks:[],completions:{}}; }
function samples(){
  return [{...newTask(today),title:'示例',notes:'可以加备注1145141919810',category:'个人',pinned:true,subtasks:[{text:'可以添加子计划，点右边可收起',done:false},{text:'长按可置顶/失败/删除',done:false},{text:'点击可编辑',done:false},{text:'点左边的框框可完成',done:false},{text:'右上方可设置排序方式等',done:false}]}];
}
let db={version:1,tasks:samples(),trash:[],settings:{...SOUND_DEFAULTS,categories:['生活','学习','工作'],theme:'light',showDone:true,layout:'list',showTimeline:false,sortMode:'early',notifications:false,workCalendar:{years:[],holidays:[],workdays:[]}},reminded:{}};
try { const raw=localStorage.getItem(STORAGE); firstLaunch=raw===null; if(raw){const loaded=JSON.parse(raw); if(loaded.version!==1 || !Array.isArray(loaded.tasks) || !loaded.tasks.every(validateTask))throw new Error('invalid');db={...db,...loaded,settings:{...db.settings,...loaded.settings,updateRepository:loaded.settings?.updateRepository||SOUND_DEFAULTS.updateRepository},reminded:loaded.reminded||{}};} }
catch { storageError='本地数据读取失败。当前显示示例内容；请先导出备份，确认后再导入有效数据。'; }
if(db.settings.layout==='timeline'){db.settings.layout='list';db.settings.showTimeline=true;}
db.settings.showTimeline=Boolean(db.settings.showTimeline);
db.settings.volume=Math.max(0,Math.min(200,Number(db.settings.volume)||0));
db.settings.updateRepository=DEFAULT_UPDATE_REPOSITORY;
db.settings.theme=db.settings.theme==='dark'?'dark':'light';
db.trash=normalizeTrash(db.trash);
function normalizeTrash(entries){
  const ids=new Set();
  return (Array.isArray(entries)?entries:[]).filter(e=>e&&validateTask(e.task)&&Number.isFinite(e.deletedAt)&&!ids.has(e.task.id)&&ids.add(e.task.id)).sort((a,b)=>b.deletedAt-a.deletedAt).slice(0,10);
}
function applyTheme(){
  const dark=db.settings.theme==='dark';document.documentElement.dataset.theme=dark?'dark':'light';
  document.querySelector('meta[name="theme-color"]').content=dark?'#191d24':'#fffff0';
  nativeAndroid?.setTheme?.(dark);
}
applyTheme();
const statsState={mode:'day',anchor:lastSettledDay(),start:lastSettledDay(),end:lastSettledDay()};
const expandedDoneGroups=new Set();
const collapsedSubtasks=new Set(), expandedCalendarWeeks=new Set(), expandedAllDays=new Set(), expandedEvents=new Set();
const state={settingsSection:'',page:'plan',selected:today,view:'month',filter:'',scope:'all',listScope:'date',search:'',searchOpen:false};
let draft=null, timeDraft=null, pickerMonth=today, dateAnchor=null, stack=[], toastTimer, persistenceBlocked=Boolean(storageError);
function toast(message){undoAction=null;$('#toast').textContent=message;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),4300);}
function persist(){
  if(persistenceBlocked){toast('为保护原数据，已暂停保存。请在“我的”中导出并修复备份。');return false;}
  try{localStorage.setItem(STORAGE,JSON.stringify(db));scheduleNativeReminders();return true;}
  catch{storageError='存储空间不足或浏览器禁止保存。请立即导出备份，刷新后未保存的修改可能丢失。';toast(storageError);return false;}
}
function nav(){return [{id:'plan',name:'事项',image:'plan'},{id:'calendar',name:'日历',image:'calendar'},{id:'profile',name:'统计',image:'stats'},{id:'settings',name:'设置',icon:'gear'}].map(n=>`<button data-action="navigate" data-page="${n.id}" class="${state.page===n.id?'active':''}">${n.image?`<img src="assets/${n.image}.png" alt="">`:icon(n.icon)}<span>${n.name}</span></button>`).join('');}
function baseFilter(task){return (!state.filter||task.category===state.filter) && (!state.search||task.title.toLowerCase().includes(state.search.toLowerCase())||task.notes.toLowerCase().includes(state.search.toLowerCase()));}
function visibleOn(key){return db.tasks.filter(t=>baseFilter(t)&&occurs(t,key,db.settings)&&(db.settings.showDone||!isDone(t,key)));}
function timelineEnabled(){return state.page==='plan'&&state.listScope==='date'&&db.settings.layout==='list'&&db.settings.showTimeline;}
function completionOrder(a,b,key){return Number(isDone(a,taskRef(a,key)))-Number(isDone(b,taskRef(b,key)));}
function sorting(a,b,key){return completionOrder(a,b,key) || Number(Boolean(a.time))-Number(Boolean(b.time)) || (a.time||'00:00').localeCompare(b.time||'00:00') || a.quadrant-b.quadrant;}
function currentList(){return db.tasks.filter(t=>baseFilter(t)&&(state.listScope==='undated'?!t.dates.length:!!t.dates.length&&(state.listScope==='all'||occurs(t,state.selected,db.settings))) && (db.settings.showDone||!isDone(t,taskRef(t,state.selected)))).sort((a,b)=>completionOrder(a,b,state.selected)||(db.settings.layout==='list'?(timelineEnabled()?Number(Boolean(b.pinned))-Number(Boolean(a.pinned))||sorting(a,b,state.selected):compareListTasks(a,b,db.settings.sortMode||'priority')):sorting(a,b,state.selected)));}
function taskRef(t,key){return occurs(t,key,db.settings)?key:t.dates[0]||today;}
function card(t,key,hideAllDay=false){
  const done=isDone(t,key),failed=isFailed(t,key),completed=t.subtasks.filter((_,i)=>subtaskDone(t,key,i)).length,collapseKey=t.id+':'+key,collapsed=collapsedSubtasks.has(collapseKey);
  const displayDate=t.repeat!=='none'||t.dateMode==='multiple'?dateLabel({...t,dates:[key],dateMode:'single'}):dateLabel(t);
  return `<article class="task-card ${done?'done':''} ${failed?'failed':''}" data-task-id="${esc(t.id)}" data-task-date="${key}" style="${qStyle(t.quadrant)}" tabindex="0" aria-label="${esc(t.title)}，长按操作">
    <button class="task-check" data-action="toggle" data-id="${esc(t.id)}" data-date="${key}" aria-label="${done?'取消完成':'完成'}：${esc(t.title)}" aria-pressed="${done}">${done?icon('check'):failed?icon('close'):''}</button>
    <div class="task-content"><button class="task-body" data-action="edit" data-id="${esc(t.id)}" data-date="${key}"><div class="task-title">${state.page==='plan'&&db.settings.layout==='list'&&t.pinned?'<small class="pin-label">置顶</small>':''}${esc(t.title)}${failed?'<small class="failed-label">失败</small>':''}</div>${t.notes?`<div class="task-notes">${esc(t.notes)}</div>`:''}<div class="task-meta"><span>${state.listScope==='date'&&state.page==='plan'&&t.dateMode!=='range'?'':displayDate+' '}${!t.dates.length||hideAllDay&&!t.time?'':timeLabel(t)}</span>${t.reminder!==null?icon('bell'):''}${t.repeat!=='none'?icon('repeat'):''}<span class="category-tag">${esc(t.category)}</span></div></button>${t.subtasks.length?`<div class="subtasks-heading"><span>${completed}/${t.subtasks.length}</span><button data-action="collapse-subtasks" data-id="${esc(t.id)}" data-date="${key}" aria-label="${collapsed?'展开':'收起'}子事项" aria-expanded="${!collapsed}"><span>${collapsed?'展开':'收起'}</span><i class="fold-arrow ${collapsed?'':'expanded'}"></i></button></div>${collapsed?'':`<div class="inline-subtasks">${t.subtasks.map((st,i)=>`<button class="inline-subtask ${subtaskDone(t,key,i)?'done':''}" data-action="toggle-subtask" data-id="${esc(t.id)}" data-date="${key}" data-index="${i}" aria-pressed="${subtaskDone(t,key,i)}" aria-label="${subtaskDone(t,key,i)?'取消完成':'完成'}子事项：${esc(st.text)}"><span class="subtask-check">${subtaskDone(t,key,i)?icon('check'):''}</span><span>${esc(st.text)}</span></button>`).join('')}</div>`}`:''}</div>
  </article>`;
}
function cards(tasks,key,timeline=false,group=''){
  if(!tasks.length)return `<div class="empty">${icon('leaf')}这里还留着一点空白<br>点右下角的 ＋，记下一件想做的事</div>`;
  const ordered=[...tasks].sort((a,b)=>completionOrder(a,b,key)||(timeline?Number(Boolean(b.pinned))-Number(Boolean(a.pinned))||Number(Boolean(a.time))-Number(Boolean(b.time)):0));
  const renderCards=list=>{
    let shownAllDay=false;
    return `<div class="tasks ${timeline?'timeline-list':''}">${list.map(t=>{const d=taskRef(t,key);if(!timeline)return card(t,d);const label=t.time||(shownAllDay?'':'全天');if(!t.time)shownAllDay=true;return `<div class="task-row ${!t.time?'all-day-task':''}"><div class="time-rail" style="${qStyle(t.quadrant)}">${label}</div>${card(t,d,true)}</div>`;}).join('')}</div>`;
  };
  const done=ordered.filter(t=>isDone(t,taskRef(t,key))),active=ordered.filter(t=>!isDone(t,taskRef(t,key)));
  const groupKey=[state.page,state.listScope,state.view,state.filter,key,group].join(':');
  const expanded=expandedDoneGroups.has(groupKey);
  return `${active.length?renderCards(active):''}${done.length?`<section class="completed-group"><div class="completed-heading"><span>已完成 <small>${done.length} 项</small></span><button data-action="toggle-done-group" data-group="${esc(groupKey)}" aria-label="${expanded?'收起':'展开'}已完成计划" aria-expanded="${expanded}"><span>${expanded?'收起':'展开'}</span><i class="fold-arrow ${expanded?'expanded':''}"></i></button></div>${expanded?renderCards(done):''}</section>`:''}`;
}
function dateCell(key,selected=state.selected,action='select-date',outside=false){
  const tasks=visibleOn(key), colors=[...new Set(tasks.map(t=>q(t.quadrant).color))].slice(0,4);
  return `<button class="date-cell ${key===selected?'selected':''} ${key===today?'today':''} ${outside?'outside':''}" data-action="${action}" data-date="${key}" aria-label="${key} ${weekdays[parseDate(key).getDay()]}" aria-pressed="${key===selected}"><b>${+key.slice(8)}</b><small>${lunarLabel(key)}</small><span class="markers">${colors.map(c=>`<i style="background:${c}"></i>`).join('')}</span></button>`;
}
function toolbar(){
  const label=viewDateLabel(state.selected,state.page==='calendar'?state.view:'month');
  return `<div class="date-toolbar"><div class="date-heading"><button data-action="jump-date" aria-label="选择日期">${label}</button>${iconBtn('left','previous','上一段日期')}${iconBtn('right','next','下一段日期')}</div><div class="calendar-top-info"><button class="today-btn" data-action="today">今天</button><button class="category-btn" data-action="categories">${esc(state.filter||'全部分类')} ▸</button></div></div>`;
}
function render(){
  const header=state.page==='plan'?`<div class="heading-tabs"><button class="${state.listScope!=='undated'?'active':''}" data-action="plan-all">日程</button><button data-action="show-undated" class="${state.listScope==='undated'?'active':''}">闲散待办 <small>${db.tasks.filter(t=>!t.dates.length&&!isDone(t,today)).length||''}</small></button></div>`:`<h1>${state.page==='calendar'?viewNames[state.view]:state.page==='quadrants'?'重要的事，有序去做':state.page==='profile'?'统计':({sound:'提醒与声音',data:'我的数据',display:'显示偏好',updates:'检查更新'})[state.settingsSection]||'设置'}</h1>`;
  const previousScroller=$('.time-scroll'),previousScroll=previousScroller?.scrollTop,calendarKey=state.selected+':'+state.view;
  app.innerHTML=`<div class="shell"><aside class="sidebar"><div><div class="brand serif">${icon('calendar')}Daily Tasks</div><p>日程与待办，都放在这里。</p></div><nav class="side-nav" aria-label="主导航">${nav()}</nav></aside><main class="main page-${state.page}"><header class="app-header ${['settings','profile'].includes(state.page)?'settings-header':''}">${state.page==='settings'&&state.settingsSection?iconBtn('left','settings-back','返回设置'):''}${header}<div class="header-actions">${iconBtn('search','search','搜索事项')}<button class="icon-btn" data-action="menu" aria-label="更多选项"><span class="dots"><i></i><i></i><i></i></span></button></div></header>${storageError?`<div class="storage-error">${esc(storageError)}</div>`:''}${state.searchOpen?`<input class="search" id="search-input" value="${esc(state.search)}" placeholder="搜索标题或备注…" aria-label="搜索事项">`:''}${state.page==='plan'?renderPlan():state.page==='calendar'?renderCalendar():state.page==='profile'?renderProfile():state.settingsSection?renderSettingsSection():renderSettings()}</main><nav class="bottom-nav" aria-label="底部导航">${nav()}</nav>${!['settings','profile'].includes(state.page)?`<button class="fab" data-action="add" aria-label="新增事项">${icon('plus')}</button>`:''}</div>`;
  if(state.page==='calendar'&&state.view!=='month'){
    const scroller=$('.time-scroll'); if(scroller)scroller.scrollTop=previousScroller&&render.lastCalendarKey===calendarKey?previousScroll:8*60;
  }
  render.lastCalendarKey=calendarKey;
  requestAnimationFrame(markCalendarOverflow);
}
function renderPlan(){
  const start=weekStart(state.selected), list=currentList();
  return `${state.listScope==='undated'?'':toolbar()+`<div class="weekdays">${['周一','周二','周三','周四','周五','周六','周日'].map(x=>`<span>${x}</span>`).join('')}</div><div class="week-strip">${Array.from({length:7},(_,i)=>dateCell(addDays(start,i))).join('')}</div>`}<div class="list-controls">${state.listScope==='undated'?'<span class="idle-description">尚未安排日期的事项</span>':`<div class="segmented"><button data-action="list-scope" data-scope="date" class="${state.listScope==='date'?'active':''}">当日</button><button data-action="list-scope" data-scope="all" class="${state.listScope==='all'?'active':''}">全部日程</button></div>`}<div class="segmented"><button data-action="layout" data-layout="list" class="${db.settings.layout==='list'?'active':''}">清单</button><button data-action="layout" data-layout="quadrants" class="${db.settings.layout==='quadrants'?'active':''}">四象限</button></div></div><p class="list-subheading">${state.listScope==='undated'?'闲散待办':state.listScope==='all'?'全部日程':`${+state.selected.slice(5,7)}月${+state.selected.slice(8)}日 · ${weekdays[parseDate(state.selected).getDay()]}`} · ${list.length} 件</p>${db.settings.layout==='quadrants'?renderPlanQuadrants(list):cards(list,state.selected,timelineEnabled())}`;
}
function renderCalendar(){
  return `<div class="view-switch">${Object.entries(viewNames).map(([id,name])=>`<button data-action="view" data-view="${id}" class="${state.view===id?'active':''}">${icon(id)}${name}</button>`).join('')}</div>${toolbar()}<div class="note-strip">${icon('leaf')}<span>${state.view==='month'?'看看这个月，把重要的日子记下来。':'给每件事留一点时间，也给自己留一点余地。'}<br><small>日历与事项同步 · 颜色对应重要紧急四象限</small></span></div>${state.view==='month'?renderMonth():renderTimeCalendar()+renderPeriodList()}<p class="footer-note">没有具体时间的事项位于「事项 → 闲散待办」；设置日期后也会显示在日历中。</p>`;
}
function renderMonth(){
  const days=monthDays(state.selected), weeks=[];
  const weekHeight=`max(var(--calendar-min-row,102px), calc((100dvh - var(--calendar-chrome,240px)) / ${days.length/7}))`;
  for(let i=0;i<days.length;i+=7){
    const row=days.slice(i,i+7),expanded=expandedCalendarWeeks.has(row[0]),limit=expanded?Math.max(3,db.tasks.length*7):3, lanes=Array.from({length:limit},()=>Array(7).fill(false)), events=[];
    const candidates=db.tasks.filter(t=>baseFilter(t)&&row.some(k=>occurs(t,k,db.settings)&&(db.settings.showDone||!isDone(t,k))));
    candidates.sort((a,b)=>Number(b.dateMode==='range')-Number(a.dateMode==='range')||a.quadrant-b.quadrant);
    const overflow=Array(7).fill(0);
    for(const t of candidates){
      const indices=row.flatMap((k,j)=>occurs(t,k,db.settings)&&(db.settings.showDone||!isDone(t,k))?[j]:[]);
      let segments=[];
      for(const j of indices){if(t.dateMode==='range'&&segments.length&&segments.at(-1).at(-1)===j-1)segments.at(-1).push(j);else segments.push([j]);}
      for(const seg of segments){const lane=lanes.findIndex(l=>seg.every(j=>!l[j]));if(lane<0){seg.forEach(j=>overflow[j]++);continue;}seg.forEach(j=>lanes[lane][j]=true);events.push(`<button class="month-event ${isDone(t,row[seg[0]])?'done':''}" style="${qStyle(t.quadrant)};grid-column:${seg[0]+1}/span ${seg.length};grid-row:${lane+1}" data-action="edit" data-id="${esc(t.id)}" data-date="${row[seg[0]]}" title="${esc(t.title)}">${esc(t.title)}</button>`);}
    }
    const used=Math.max(0,...lanes.map((l,n)=>l.some(Boolean)?n+1:0));
    const toggleRow=expanded?used+1:4;
    const contentHeight=42+(used+(expanded||overflow.some(Boolean)?1:0))*20;
    row.forEach((key,j)=>{if(overflow[j]||expanded&&j===0)events.push(`<button class="month-overflow" style="grid-column:${j+1};grid-row:${toggleRow}" data-action="expand-week" data-week="${row[0]}" aria-expanded="${expanded}">${expanded?'收起 ▴':'展开 '+overflow[j]+' ▾'}</button>`);});
    weeks.push(`<div class="month-week" style="--week-height:max(${weekHeight}, ${contentHeight}px)"><div class="month-dates">${row.map(k=>`<button class="month-day ${k===today?'today':''} ${k===state.selected?'selected':''} ${k.slice(0,7)!==state.selected.slice(0,7)?'outside':''}" data-action="select-date" data-date="${k}" aria-label="${k}"><b>${+k.slice(8)}</b><small>${lunarLabel(k)}</small></button>`).join('')}</div><div class="month-events">${events.join('')}</div></div>`);
  }
  return `<div class="calendar-month"><div class="weekdays">${['一','二','三','四','五','六','日'].map(x=>`<span>周${x}</span>`).join('')}</div>${weeks.join('')}</div><section class="calendar-detail"><h3>${+state.selected.slice(5,7)}月${+state.selected.slice(8)}日的安排</h3>${cards(visibleOn(state.selected).sort((a,b)=>sorting(a,b,state.selected)),state.selected)}</section>`;
}
function renderTimeCalendar(){
  const days=viewDates(state.selected,state.view), count=days.length;
  return `<div class="time-calendar" style="--days:${count}"><div class="time-heading"><span></span>${days.map(k=>`<button class="${k===today?'today':''}" data-action="select-date" data-date="${k}"><span>${weekdays[parseDate(k).getDay()]}</span><b>${pad(+k.slice(8))}</b><small>${lunarLabel(k)}</small></button>`).join('')}</div><div class="all-day"><span>全天</span>${days.map(k=>{const tasks=visibleOn(k).filter(t=>!t.time),expanded=expandedAllDays.has(k);return `<div class="all-day-column">${(expanded?tasks:tasks.slice(0,2)).map(t=>`<button style="${qStyle(t.quadrant)}" data-action="edit" data-id="${esc(t.id)}" data-date="${k}">${isDone(t,k)?'✓ ':''}${esc(t.title)}</button>`).join('')}${tasks.length>2?`<button class="calendar-fold" data-action="expand-allday" data-date="${k}" aria-expanded="${expanded}">${expanded?'收起 ▴':'展开 '+(tasks.length-2)+' ▾'}</button>`:''}</div>`;}).join('')}</div><div class="time-scroll"><div class="time-body"><div class="time-labels">${Array.from({length:24},(_,i)=>`<span style="top:${i*60}px">${pad(i)}:00</span>`).join('')}</div>${days.map(k=>`<div class="time-column">${Array.from({length:48},(_,i)=>`<button class="slot" style="top:${i*30}px" data-action="add-at" data-date="${k}" data-time="${pad(Math.floor(i/2))}:${i%2?'30':'00'}" aria-label="在 ${k} ${pad(Math.floor(i/2))}:${i%2?'30':'00'} 新增事项"></button>`).join('')}${layoutEvents(visibleOn(k).filter(t=>t.time),32).map(({task:t,start,finish,lane,columns})=>{const expanded=expandedEvents.has(t.id+':'+k);return `<div class="time-event ${!t.endTime?'point-event':''} ${isDone(t,k)?'done':''} ${expanded?'event-expanded':''}" style="${qStyle(t.quadrant)};top:${start}px;height:${t.endTime?Math.max(28,finish-start):32}px;left:calc(${lane/columns*100}% + 1px);width:calc(${100/columns}% - 2px)"><button class="event-content" data-action="edit" data-id="${esc(t.id)}" data-date="${k}" title="${esc(t.title)} ${timeLabel(t)}"><small>${t.time}</small><span>${isDone(t,k)?'✓ ':''}${esc(t.title)}</span>${expanded&&t.notes?`<span class="event-notes">${esc(t.notes)}</span>`:''}</button><button class="event-fold" data-action="expand-event" data-id="${esc(t.id)}" data-date="${k}" aria-expanded="${expanded}" aria-label="${expanded?'收起':'展开'}：${esc(t.title)}">${expanded?'收起 ▴':'展开 ▾'}</button></div>`;}).join('')}${k===today?`<div class="now-line" style="top:${new Date().getHours()*60+new Date().getMinutes()}px"></div>`:''}</div>`).join('')}</div></div></div><p class="time-legend">点击空白时间段即可新增事项；点击色块可修改安排。</p>`;
}
function renderPeriodList(){
  const days=viewDates(state.selected,state.view);
  const groups=days.map(key=>({key,tasks:visibleOn(key).sort((a,b)=>sorting(a,b,key))}));
  const total=groups.reduce((sum,g)=>sum+g.tasks.length,0);
  return `<section class="calendar-detail period-list" aria-label="当前时间段事项清单"><div class="period-list-heading"><h3>${days.length===1?'当日事项':'时段内全部事项'}</h3><small>${total} 条安排</small></div>${total?groups.filter(g=>g.tasks.length).map(({key,tasks})=>`<section class="agenda-day" data-date="${key}"><h4>${+key.slice(5,7)}月${+key.slice(8)}日 · ${weekdays[parseDate(key).getDay()]}<small>${tasks.length} 件</small></h4>${cards(tasks,key)}</section>`).join(''):'<div class="empty-mini">这段时间还没有安排事项</div>'}</section>`;
}
function renderPlanQuadrants(list){
  return `<div class="quadrant-grid integrated-quadrants">${QUADRANTS.map(p=>{const tasks=list.filter(t=>t.quadrant===p.id);return `<section class="quadrant-panel" style="${qStyle(p.id)}"><header><h3>${p.name}</h3><span class="badge-count">${tasks.length}</span></header>${tasks.length?cards(tasks,state.selected,false,'quadrant-'+p.id):'<div class="empty-mini">暂无事项</div>'}<button class="icon-btn" data-action="add-quadrant" data-quadrant="${p.id}" aria-label="新增${p.name}事项">${icon('plus')}</button></section>`;}).join('')}</div>`;
}
function renderProfile(){
  const period=statsPeriod(statsState.mode,statsState.anchor,statsState);
  const previous=previousStatsPeriod(statsState.mode,period),now=Date.now();
  const current=summarizeTasks(db.tasks,period,db.settings,now,statsState.mode),old=summarizeTasks(db.tasks,previous,db.settings,now,statsState.mode);
  const label=({day:'前一日',week:'上周',month:'上月',custom:'上一时段'})[statsState.mode];
  return `<div class="statistics"><div class="stats-period-switch" aria-label="统计周期">${[['day','日'],['week','周'],['month','月'],['custom','自定义']].map(([mode,name])=>`<button data-action="stats-mode" data-mode="${mode}" class="${statsState.mode===mode?'active':''}" aria-pressed="${statsState.mode===mode}">${name}</button>`).join('')}</div>${statsState.mode==='custom'?`<div class="stats-custom"><label>开始日期<input type="date" id="stats-start" value="${statsState.start}" aria-label="统计开始日期"></label><span>至</span><label>结束日期<input type="date" id="stats-end" value="${statsState.end}" aria-label="统计结束日期"></label></div>`:''}<div class="stats-date-range">${iconBtn('left','stats-previous','上一统计周期')}<strong>${period.start===period.end?period.start.replaceAll('-','.'):period.start.slice(0,4)===period.end.slice(0,4)?period.start.replaceAll('-','.')+' - '+period.end.slice(5).replace('-','.'):period.start.replaceAll('-','.')+' - '+period.end.replaceAll('-','.')}</strong>${iconBtn('right','stats-next','下一统计周期')}</div>${statsCards(current,old,label)}</div>`;
}
function moveStats(amount){
  const period=statsPeriod(statsState.mode,statsState.anchor,statsState);
  if(statsState.mode==='custom'){const n=(daysBetween(period.end,period.start)+1)*amount;statsState.start=addDays(period.start,n);statsState.end=addDays(period.end,n);}
  else statsState.anchor=shiftStatsPeriod(statsState.mode,statsState.anchor,period,amount);
  render();
}
function renderSettings(){
  const row=(name,section,detail='')=>`<button class="settings-menu-row" data-action="settings-section" data-section="${section}"><span>${name}</span><small>${esc(detail)}</small>${icon('right')}</button>`;
  return `<div class="settings-menu"><section class="settings-group">${row('提醒与声音','sound')}${row('我的数据','data')}${row('显示偏好','display')}</section><section class="settings-group">${row('检查更新','updates','v'+APP_VERSION)}</section></div>`;
}
function renderSettingsSection(){
  const section=state.settingsSection;
  if(section==='sound')return `<div class="settings-stack"><section class="settings-card sound-settings"><label class="setting-toggle"><span>开启提醒</span><input id="reminders-enabled" type="checkbox" ${db.settings.remindersEnabled?'checked':''}></label><label class="setting-toggle"><span>播放铃声</span><input id="sound-enabled" type="checkbox" ${db.settings.soundEnabled?'checked':''}></label><div class="sound-file-row"><span class="serif">提醒铃声</span><small id="ringtone-name">${esc(ringtoneName())}</small></div><div class="sound-buttons"><button class="secondary" data-action="choose-ringtone">选择本地铃声</button><button class="secondary" data-action="preview-ringtone">试听</button><button class="secondary" data-action="stop-ringtone">停止</button><button class="secondary" data-action="reset-ringtone">恢复默认</button></div><input class="backup-input" id="ringtone-input" type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac"><label class="volume-setting" for="ringtone-volume"><span>铃声音量</span><output id="volume-output">${db.settings.volume}%</output></label><input id="ringtone-volume" class="volume-slider" type="range" min="0" max="200" step="1" value="${db.settings.volume}" aria-label="铃声音量"><label class="setting-toggle"><span>振动提示</span><input id="vibration-enabled" type="checkbox" ${db.settings.vibration?'checked':''}></label><button class="secondary" data-action="test-vibration">测试振动</button><p class="form-hint">音量支持 0–200%，100% 以上增强铃声音量，实际响度仍受手机闹钟音量影响。默认铃声为 冰冰冰.mp3。铃声不足 30 秒时循环到 30 秒，超过 30 秒则完整播放；振动保持同样时长，可随时点按「停止提醒」关闭。自选铃声${nativeAndroid?'保存在本机应用中。选择本地铃声会打开系统闹钟铃声选择器。':'保存在当前浏览器中。'}${nativeAndroid?'允许通知及精确闹钟后，系统会独立在后台和锁屏时触发提醒。小米系统还需允许自启动并将省电策略设为无限制。':'网页需保持打开，声音和振动受设备与浏览器支持情况影响。'}</p><button class="secondary" data-action="notifications">${db.settings.notifications?'通知设置':'开启通知 / 系统设置'}</button>${nativeAndroid?`${nativeReminderStatus()}<div class="sound-buttons"><button class="secondary" data-action="test-background-reminder">15 秒后测试后台 / 锁屏停止</button><button class="secondary" data-action="android-exact">允许精确提醒</button><button class="secondary" data-action="android-power">解除后台省电限制</button><button class="secondary" data-action="android-lockscreen">锁屏闹钟显示设置</button><button class="secondary" data-action="android-battery">小米自启动与省电设置</button></div><p class="form-hint">当前提醒精度：${nativeAndroid.alarmStatus()==='exact'?'精确':'近似（请允许精确提醒）'}。后台预先安排未来 180 天内最多 500 条提醒，打开应用时刷新。</p>`:''}</section></div>`;
  if(section==='data')return `<section class="settings-card"><h3>我的数据</h3><p>事项和设置保存在当前浏览器。更换设备或清理数据前，请先导出备份。本地铃声文件需要在新设备上重新选择。</p><button class="primary" data-action="export">导出备份</button><button class="secondary" data-action="import">导入备份</button><input type="file" class="backup-input" id="backup-input" accept="application/json,.json"></section>`;
  if(section==='display')return `<section class="settings-card"><h3>显示偏好</h3><label class="setting-toggle"><span>显示已完成事项</span><input type="checkbox" id="show-done" ${db.settings.showDone?'checked':''}></label><p>粉：重要且紧急 · 黄：重要不紧急<br>蓝：紧急不重要 · 绿：不重要不紧急</p></section>`;
  return `<section class="settings-card update-settings"><div class="installed-version"><span>当前版本</span><strong>v${APP_VERSION}</strong></div><label for="update-repository" class="repo-label">GitHub 更新仓库</label><p class="repo-star-note">GitHub开源项目，喜欢的话可以去点个star谢谢</p><input id="update-repository" class="repository-input" value="${esc(DEFAULT_UPDATE_REPOSITORY)}" readonly aria-readonly="true" aria-label="GitHub 更新仓库"><div class="sound-buttons"><button class="primary" data-action="check-update" ${updateState.loading?'disabled':''}>${updateState.loading?'正在检查…':'检查更新'}</button><button class="secondary" data-action="older-versions" ${historyState.loading?'disabled':''}>${historyState.loading?'正在加载…':'返回旧版'}</button></div><p class="form-hint">列出官方 GitHub 仓库中所有高于当前版本的可用版本，每个版本提供 APK 下载；列表获取失败时尝试备用地址。下载 APK 后按系统提示覆盖安装。</p><div id="update-result" aria-live="polite">${renderUpdateResult()}</div>${renderHistory()}</section>`;
}
function renderUpdateResult(){
  if(updateState.loading)return '<p class="notice">正在连接 GitHub…</p>';
  if(updateState.error)return `<p class="notice">${esc(updateState.error)}</p>`;
  const result=updateState.result;if(!result)return '';
  const releases=result.releases;
  return `<div class="notice"><strong>${releases.length?'发现 '+releases.length+' 个可更新版本':'暂无可更新版本'}</strong><p>当前 v${APP_VERSION} · 按版本从新到旧排列</p><p class="tiny">检查时间：${esc(new Date(result.checkedAt).toLocaleString())}</p>${result.partial?'<p>完整版本列表暂时无法获取，以下为已获取的可更新版本，请稍后重试以查看全部。</p>':''}${releases.map(r=>`<section class="available-version"><h3>${esc(r.version)}</h3><div class="release-downloads">${r.assets.map(a=>`<a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">下载 ${esc(a.name)}${a.size?'（'+(a.size/1048576).toFixed(1)+' MB）':''}</a>`).join('')}</div>${r.notes?`<div class="release-notes">${esc(r.notes)}</div>`:''}</section>`).join('')}</div>`;
}
const ringtonePlayer=createRingtonePlayer();
let ringtoneBlob=null;
const updateState={loading:false,result:null,error:''};
const historyState={visible:false,loading:false,releases:[],error:''};
const ringtoneReady=loadRingtone().then(blob=>{ringtoneBlob=blob;}).catch(()=>{});
let activeWebReminder=null, reminderBannerTimer;
window.dailyTasksRefreshReminderStatus=()=>{if(state.page==='settings'&&state.settingsSection==='sound')render();};
function nativeReminderStatus(){try{if(!nativeAndroid?.reminderStatus)return '';const status=JSON.parse(nativeAndroid.reminderStatus());return `<p class="notice">后台提醒检查：通知${status.notifications&&status.channel?'已允许':'未允许或通道已关闭'} · 精确提醒${nativeAndroid.alarmStatus()==='exact'?'已允许':'未允许'} · 后台省电${status.battery?'已解除限制':'受系统限制'}<br>已登记 ${Number(status.count)||0} 条系统提醒。${!status.notifications||!status.channel?'<br><strong>通知未允许时不响铃，避免后台无法关闭。请点「开启通知 / 系统设置」允许通知，并开启锁屏显示和悬浮通知。</strong>':''}${status.fullScreen===false?'<br>锁屏闹钟全屏显示尚未允许，可在下方开启。':''}${status.error?'<br>'+esc(status.error):''}</p>`;}catch{return '';}}
function testVibration(){if(nativeAndroid?.testVibration){const result=nativeAndroid.testVibration();toast(result==='ok'?'已发送安卓振动测试。若仍无振动，请检查系统振动、勿扰模式及应用通知中的振动开关。':result==='unsupported'?'设备未检测到振动器。':'系统未能启动振动，请检查应用通知与系统振动设置。');return;}if(!navigator.vibrate||!navigator.vibrate([400,180,400]))toast('当前设备或浏览器不支持振动。');else toast('已发送振动测试。');}
function stopRingtonePreview(){ringtonePlayer.stop();nativeAndroid?.stopRingtonePreview?.();}
function ringtoneName(){try{if(nativeAndroid?.ringtoneInfo)return JSON.parse(nativeAndroid.ringtoneInfo()).name;}catch{}return ringtoneBlob?db.settings.ringtoneName:'默认铃声 · 冰冰冰.mp3';}
window.dailyTasksRingtoneSelected=()=>{stopRingtonePreview();db.settings.ringtoneName=ringtoneName();persist();render();toast('已保存闹钟铃声。');};
let webVibrationTimer;
function repeatWebVibration(duration){clearTimeout(webVibrationTimer);const until=Date.now()+duration;function tick(){if(Date.now()>=until){navigator.vibrate?.(0);return;}navigator.vibrate?.([450,200,450]);webVibrationTimer=setTimeout(tick,Math.min(2300,until-Date.now()));}tick();}
function stopRingtone(){clearTimeout(webVibrationTimer);stopRingtonePreview();if(nativeAndroid?.stopReminder)nativeAndroid.stopReminder();activeWebReminder=null;renderReminderBanner();if(navigator.vibrate)navigator.vibrate(0);}
function renderReminderBanner(){
  let active=activeWebReminder;
  if(nativeAndroid?.activeReminder)try{const native=JSON.parse(nativeAndroid.activeReminder());if(native?.until>Date.now())active=native;}catch{}
  if(active?.until<=Date.now())active=null;
  let banner=document.getElementById('active-reminder');
  if(!active){banner?.remove();return;}
  if(!banner){banner=document.createElement('div');banner.id='active-reminder';banner.setAttribute('role','alert');document.body.append(banner);}
  banner.innerHTML=`<div><strong>事项提醒</strong><span>${esc(active.title)}</span></div><button data-action="stop-ringtone">停止提醒</button>`;
}
function showWebReminder(title,duration=30000){activeWebReminder={title,until:Date.now()+duration};renderReminderBanner();clearTimeout(reminderBannerTimer);reminderBannerTimer=setTimeout(()=>{activeWebReminder=null;renderReminderBanner();},duration);}

async function playRingtone(preview=false){
  try{
    if(preview&&nativeAndroid?.previewRingtone){ringtonePlayer.stop();nativeAndroid.previewRingtone(db.settings.volume);}
    else{await ringtoneReady;const duration=await ringtonePlayer.play(ringtoneBlob,db.settings.volume);if(!preview&&activeWebReminder){showWebReminder(activeWebReminder.title,duration);if(db.settings.vibration)repeatWebVibration(duration);}}
    if(preview)toast('正在试听：短铃声循环至 30 秒，长铃声完整播放，可随时停止。');
  }catch{toast('铃声未能播放，请先点击“试听”，或选择浏览器支持的音频文件。');}
}
async function selectRingtone(file){
  try{if(file.size>20*1024*1024)throw Error('铃声文件请控制在 20 MB 以内。');if(!file.type.startsWith('audio/')&&!/\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(file.name))throw Error('请选择音频文件。');
    const url=URL.createObjectURL(file),probe=new Audio();try{await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('无法读取音频。')),6000);probe.onloadedmetadata=()=>{clearTimeout(timer);resolve();};probe.onerror=()=>{clearTimeout(timer);reject(Error('浏览器无法播放该音频格式。'));};probe.src=url;});}finally{probe.removeAttribute('src');probe.load();URL.revokeObjectURL(url);}
    await storeRingtone(file);if(nativeAndroid){const encoded=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(file);});if(!nativeAndroid.saveRingtone(encoded))throw Error('安卓铃声保存失败，请重新选择。');}stopRingtone();ringtoneBlob=file;db.settings.ringtoneName=file.name;persist();render();toast('已保存本地铃声。');
  }catch(e){toast(e.message);}
}
function renderHistory(){
  if(!historyState.visible)return '';
  return `<section class="version-history" aria-label="历史版本"><div class="history-header"><h3>返回旧版</h3>${iconBtn('close','close-history','收起旧版列表')}</div><p class="notice">谨慎操作：旧版可能缺少修复或无法读取新版数据，请先到「设置 → 我的数据」导出备份。安卓通常不允许直接覆盖安装更低版本；卸载会删除本机数据和铃声，请确认备份后再自行决定。旧版仅提供下载链接，仅包含 v1.0.0 及以后的正式版本。</p>${historyState.loading?'<p>正在获取历史版本…</p>':historyState.error?`<p class="notice">${esc(historyState.error)}</p>`:historyState.releases.length?historyState.releases.map(r=>`<div class="history-version"><strong>${esc(r.version)}</strong>${r.assets.map(a=>`<a data-history-apk="true" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">下载 ${esc(a.name)}${a.size?'（'+(a.size/1048576).toFixed(1)+' MB）':''}</a>`).join('')}</div>`).join(''):'<p class="form-hint">暂无可返回的正式版本（仅提供 v1.0.0 及以后、低于当前版本的 APK）。</p>'}</section>`;
}
async function showHistoricalVersions(){
  if(historyState.loading)return;
  historyState.visible=true;historyState.loading=true;historyState.error='';render();
  try{historyState.releases=await fetchHistoricalApks(DEFAULT_UPDATE_REPOSITORY);}catch(error){historyState.error=error.message||'无法获取历史版本，请稍后重试。';}finally{historyState.loading=false;render();}
}
async function checkUpdate(){
  if(updateState.loading)return;
  updateState.loading=true;updateState.error='';render();
  try{updateState.result=await fetchAvailableUpdates(DEFAULT_UPDATE_REPOSITORY);}catch(e){updateState.error=e.message||'无法连接 GitHub，请检查网络。';}finally{updateState.loading=false;render();}
}


function pushSheet(type){stack.push({type});drawSheet();}
function closeSheet(){stack.pop();drawSheet();}
function closeAll(){stack=[];draft=null;timeDraft=null;drawSheet();}
function sheet(title,body,actions='',small=false){return `<div class="overlay" data-action="overlay-close"><section class="sheet ${small?'small-sheet':''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheet-handle"></div><div class="sheet-header"><h2>${title}</h2>${actions||iconBtn('close','sheet-close','关闭')}</div>${body}</section></div>`;}
function drawSheet(){
  const top=stack.at(-1); document.body.style.overflow=top?'hidden':'';
  if(!top){modalRoot.innerHTML='';return;}
  if(top.type==='editor')modalRoot.innerHTML=editorSheet();
  if(top.type==='priority')modalRoot.innerHTML=sheet('选择优先级',`<div class="priority-options">${QUADRANTS.map(p=>`<button class="${draft.quadrant===p.id?'chosen':''}" style="${qStyle(p.id)}" data-action="priority-select" data-quadrant="${p.id}">${icon(['bolt','star','clock','cup'][p.id-1])}<span>${draft.quadrant===p.id?'☑':'□'} ${p.name}</span></button>`).join('')}</div>`);
  if(top.type==='category-choice')modalRoot.innerHTML=categorySheet();
  if(top.type==='date')modalRoot.innerHTML=dateSheet();
  if(top.type==='repeat')modalRoot.innerHTML=repeatSheet();
  if(top.type==='categories')modalRoot.innerHTML=sheet('选择分类',`<div class="menu-list">${['',...categories()].map(c=>`<button class="${state.filter===c?'active':''}" data-action="filter-select" data-category="${esc(c)}">${c?esc(c):'全部分类'}</button>`).join('')}</div>`,'',true);
  if(top.type==='sort')modalRoot.innerHTML=sheet('排序方式',`<div class="menu-list">${[['priority','按优先级'],['early','从早到晚'],['late','从晚到早']].map(([mode,label])=>`<button data-action="sort-select" data-sort="${mode}" class="${(db.settings.sortMode||'priority')===mode?'active':''}">${label}${(db.settings.sortMode||'priority')===mode?icon('check'):''}</button>`).join('')}</div>`,'',true);
  if(top.type==='menu')modalRoot.innerHTML=sheet('事项选项',`<div class="menu-list">${state.page==='plan'&&db.settings.layout==='list'&&!timelineEnabled()?`<button data-action="sort-options">${icon('plan')}排序方式</button>`:''}${state.page==='plan'&&state.listScope==='date'&&db.settings.layout==='list'?`<button data-action="toggle-timeline" aria-pressed="${db.settings.showTimeline}">${icon('clock')}清单显示时间轴 <span class="menu-switch ${db.settings.showTimeline?'on':''}">${db.settings.showTimeline?'开':'关'}</span></button>`:''}<button data-action="toggle-theme" aria-pressed="${db.settings.theme==='dark'}">${icon('day')}深色模式 <span class="menu-switch ${db.settings.theme==='dark'?'on':''}">${db.settings.theme==='dark'?'开':'关'}</span></button><button data-action="trash">${icon('trash')}垃圾箱 <small>${db.trash.length}/10</small></button><button data-action="overdue">${icon('alert')}逾期事项 <small>${db.tasks.filter(t=>isOverdue(t,today)).length}</small></button><button data-action="toggle-show-done">${icon('check')}${db.settings.showDone?'隐藏':'显示'}已完成事项</button><button data-action="navigate-sheet-settings">${icon('settings')}数据备份与设置</button></div>`,'',true);
  if(top.type==='trash')modalRoot.innerHTML=sheet('垃圾箱',`<p class="form-hint">保留最近删除的 10 条计划，较早的记录会自动移出。恢复会保留日期、重复规则、子计划和完成记录。</p><div class="trash-list">${db.trash.length?db.trash.map(e=>`<article class="trash-item"><div><h3>${esc(e.task.title)}</h3><p>${esc(dateLabel(e.task))} · ${esc(e.task.category)}</p><small>删除于 ${esc(new Date(e.deletedAt).toLocaleString())}</small></div><button class="secondary" data-action="trash-restore" data-id="${esc(e.task.id)}" aria-label="恢复：${esc(e.task.title)}">恢复</button></article>`).join(''):'<p class="empty-mini">垃圾箱是空的</p>'}</div>`,'',true);
  if(top.type==='overdue')modalRoot.innerHTML=sheet('逾期事项',cards(db.tasks.filter(t=>isOverdue(t,today)),state.selected));
  if(top.type==='delete')modalRoot.innerHTML=sheet('删除这件事？',`<p class="form-hint">将删除“${esc(draft.title)}”及其全部日期和重复记录。删除后会放入垃圾箱，可恢复最近删除的 10 条计划。</p><div class="form-actions"><button class="secondary" data-action="sheet-close">保留</button><button class="primary danger" data-action="confirm-delete">删除全部记录</button></div>`,'',true);
  if(top.type==='jump')modalRoot.innerHTML=sheet('跳转到日期',`<input type="date" class="month-jump" id="jump-input" value="${state.selected}"><div class="form-actions"><button class="secondary" data-action="sheet-close">取消</button><button class="primary" data-action="jump-confirm">前往</button></div>`,'',true);
  if(top.type==='import-confirm')modalRoot.innerHTML=sheet('导入备份',`<p class="form-hint">备份中有 ${top.data.tasks.length} 件事项。合并会保留当前事项，相同标识的事项保留当前版本；替换会用备份完整覆盖当前数据。</p><div class="form-actions"><button class="secondary" data-action="import-merge" ${persistenceBlocked?'disabled':''}>合并导入</button><button class="primary" data-action="import-replace">完整替换</button></div>`,'',true);
  if(top.type==='calendar-help')modalRoot.innerHTML=sheet('导入法定工作日日历',`<p class="form-hint">文件使用 JSON 格式。years 是有完整节假日资料的年份，holidays 填需要休息的平日，workdays 填需要上班的周末。请核对这些数据与当年官方安排一致。</p><pre class="notice">${esc(JSON.stringify({years:[2026],holidays:['2026-01-01'],workdays:['2026-01-04']},null,2))}</pre><p class="form-hint">上面仅展示格式，不是完整年度日历。</p><button class="primary" data-action="choose-work-calendar">选择日历文件</button>`);
}
function editorSheet(){
  const existing=db.tasks.some(t=>t.id===draft.id);
  return sheet(existing?'编辑计划':'我计划做…',`<input id="task-title" class="title-input" placeholder="我计划做…" maxlength="200" value="${esc(draft.title)}" aria-label="事项标题"><textarea id="task-notes" class="notes-input" placeholder="添加备注信息" maxlength="10000" aria-label="备注">${esc(draft.notes)}</textarea><div class="subtask-composer"><textarea id="task-subtasks" class="subtasks-input" placeholder="添加子计划" aria-label="子计划">${esc(pendingSubtask)}</textarea><button class="secondary" data-action="add-subtask">添加</button></div>${draft.subtasks.length?`<div class="checklist editor-subtasks">${draft.subtasks.map((s,i)=>`<div class="editor-subtask"><input type="checkbox" data-subtask="${i}" aria-label="完成子计划 ${i+1}" ${s.done?'checked':''}><textarea class="subtask-text" data-subtask-text="${i}" aria-label="子计划 ${i+1}">${esc(s.text)}</textarea><button class="icon-btn danger" data-action="remove-subtask" data-index="${i}" aria-label="删除子计划 ${i+1}">${icon('close')}</button></div>`).join('')}</div>`:''}<div class="form-row"><span>${icon('calendar')}日期与时间</span><button class="value" data-action="open-date">${esc(dateLabel(draft))}${draft.time?' '+timeLabel(draft):''}${icon('right')}</button></div><div class="form-row"><span>${icon('quadrant')}重要紧急</span><button class="value" data-action="open-priority"><i style="background:${q(draft.quadrant).color};width:9px;height:9px;border-radius:50%"></i>${q(draft.quadrant).name}${icon('right')}</button></div><div class="form-row"><span>${icon('plan')}分类</span><div class="category-field"><select id="task-category" aria-label="选择事项分类">${categories().map(c=>`<option value="${esc(c)}" ${draft.category===c?'selected':''}>${esc(c)}</option>`).join('')}</select><button class="icon-btn" data-action="open-category" aria-label="管理分类标签">${icon('plus')}</button></div></div><div class="form-row"><span>${icon('repeat')}重复</span><button class="value" data-action="open-date">${repeatLabel(draft)}${icon('right')}</button></div><div class="form-row"><span>${icon('bell')}提醒</span><button class="value" data-action="open-date">${reminderLabel(draft)}${icon('right')}</button></div><div class="form-hint">不设日期也可以保存。添加日期后，同步出现在日历和时间视图里。</div><div class="form-actions">${existing?`<button class="icon-btn danger" data-action="delete" aria-label="删除事项">${icon('trash')}</button>`:'<span></span>'}<button class="primary" data-action="save-task">保存计划 ${icon('send')}</button></div>`);
}
function syncEditor(){
  if(!$('#task-title'))return;
  draft.title=$('#task-title').value;draft.notes=$('#task-notes').value;draft.category=$('#task-category').value;
  pendingSubtask=$('#task-subtasks').value;
  document.querySelectorAll('[data-subtask-text]').forEach(el=>{draft.subtasks[+el.dataset.subtaskText].text=el.value;});
}
let pendingSubtask='';
function appendSubtask(){
  const text=pendingSubtask.trim();if(!text)return false;
  draft.subtasks.push({text,done:false});
  for(const entry of Object.values(draft.subtaskCompletions||{}))entry.push(false);
  pendingSubtask='';return true;
}
function openEditor(task=null,date=state.selected,time=''){
  pendingSubtask='';
  draft=task?clone(task):newTask(state.page==='plan'&&state.listScope==='undated'?'':date);
  if(!task && time)draft.time=time;
  pushSheet('editor');setTimeout(()=>$('#task-title')?.focus(),80);
}
function openDate(){syncEditor();timeDraft=clone(draft);pickerMonth=timeDraft.dates[0]||state.selected;dateAnchor=null;initTimeOptions();pushSheet('date');}
function dateSheet(){
  const keys=monthDays(pickerMonth), ds=[...timeDraft.dates].sort();
  return sheet('日期与时间',`<div class="picker-month">${iconBtn('left','picker-prev','上个月')}<b>${pickerMonth.slice(0,4)}年${+pickerMonth.slice(5,7)}月</b>${iconBtn('right','picker-next','下个月')}</div><div class="date-mode">${[['single','单天'],['range','跨天'],['multiple','多选']].map(([id,name])=>`<button data-action="date-mode" data-mode="${id}" class="${timeDraft.dateMode===id?'active':''}">${name}</button>`).join('')}</div><div class="weekdays">${['一','二','三','四','五','六','日'].map(d=>`<span>${d}</span>`).join('')}</div><div class="picker-grid">${keys.map(k=>`<button class="date-cell ${ds.includes(k)?'selected':''} ${timeDraft.dateMode==='range'&&ds.length===2&&k>ds[0]&&k<ds[1]?'in-range':''} ${k.slice(0,7)!==pickerMonth.slice(0,7)?'outside':''}" data-action="picker-day" data-date="${k}" aria-label="选择 ${k}" aria-pressed="${ds.includes(k)}"><b>${+k.slice(8)}</b><small>${lunarLabel(k)}</small></button>`).join('')}</div><p class="date-total">${timeDraft.dateMode==='range'?'先选开始日期，再选结束日期，可跨月选择。':timeDraft.dateMode==='multiple'?'点选多个日期，再点一次可取消。':'只选日期也可以，不必设置具体时间。'}<br>${esc(dateLabel(timeDraft))}</p><div class="form-row"><span>${icon('clock')}时间</span><label><input type="checkbox" id="has-time" ${timeDraft.time?'checked':''}>设置具体时间</label></div>${timeDraft.time?timeOptions():''}${reminderOptions()}<div class="form-row"><span>${icon('repeat')}重复</span><button class="value" data-action="open-repeat">${repeatLabel(timeDraft)}${icon('right')}</button></div>${timeDraft.repeat!=='none'?`<div class="form-row"><span>重复结束日期</span><input id="repeat-until" type="date" value="${timeDraft.repeatUntil||''}" aria-label="重复结束日期"></div>`:''}<p class="form-hint">提醒需要日期和具体时间。跨天事项显示为每天的全天事项，设置时间后则在所覆盖日期的相同时段显示。</p>`, `<button class="text-btn clear-date" data-action="clear-dates">清除</button><button class="text-btn" data-action="apply-date">完成</button>`);
}
function syncTime(){
  if($('#start-time')){timeDraft.time=$('#start-time').value;timeDraft.endTime=timeMode==='range'?$('#end-time')?.value||'':'';}
  if($('#reminder-amount'))reminderAmount=+$('#reminder-amount').value;
  if($('#reminder')){
    reminderMode=$('#reminder').value;
    const before=reminderMode.startsWith('before'), hours=reminderMode.endsWith('-hour');
    timeDraft.reminder=reminderMode==='none'?null:reminderMode==='ontime'?0:(before?1:-1)*(reminderMode.endsWith('-one')?1:reminderAmount*(hours?60:1));
    timeDraft.reminderUnit=hours?'hour':'minute';
  }
  if($('#repeat-until'))timeDraft.repeatUntil=$('#repeat-until').value;
}
function repeatSheet(){
  const options=[['none','不重复'],['daily','每天'],['weekly',`每周（${weekdays[parseDate(timeDraft.dates[0]||state.selected).getDay()]}）`],['monthly',`每月（${+(timeDraft.dates[0]||state.selected).slice(8)}号）`],['yearly','每年'],['lunar','农历每年'],['workdays','法定工作日'],['ebbinghaus','艾宾浩斯记忆'],['custom','自定义重复']];
  return sheet('设置重复',`<div class="repeat-options">${options.map(([id,name])=>`<button class="${timeDraft.repeat===id?'chosen':''}" data-action="repeat-select" data-repeat="${id}">${icon(timeDraft.repeat===id?'check':'repeat')}${name}</button>`).join('')}</div>${timeDraft.repeat==='custom'?`<div class="custom-options"><div class="form-row"><span>每隔</span><input type="number" id="repeat-interval" min="1" max="365" value="${timeDraft.interval}" aria-label="重复间隔"><select id="repeat-unit" aria-label="重复单位">${[['day','天'],['week','周'],['month','个月']].map(([v,n])=>`<option value="${v}" ${timeDraft.repeatUnit===v?'selected':''}>${n}</option>`).join('')}</select></div>${timeDraft.repeatUnit==='week'?`<div class="weekday-options">${[1,2,3,4,5,6,0].map(n=>`<button class="${timeDraft.weekdays.includes(n)?'chosen':''}" data-action="repeat-weekday" data-weekday="${n}">${weekdays[n]}</button>`).join('')}</div>`:''}<button class="primary" data-action="repeat-apply">完成</button></div>`:''}<p class="form-hint">每月和每年的重复只在日期存在时发生。记忆计划按当天及之后第 1、2、4、7、15、30 天安排。跨天或多选日期需改成单天后再设置重复。</p>`);
}
function saveTask(){
  syncEditor();appendSubtask();draft.title=draft.title.trim();
  if(!draft.title){toast('先给这件事起个名字吧。');$('#task-title').focus();return;}
  if(!validateTask(draft)){toast('请检查日期、时间和重复设置。');return;}
  const existing=db.tasks.findIndex(t=>t.id===draft.id);if(existing>=0)db.tasks[existing]=clone(draft);else db.tasks.push(clone(draft));
  if(state.page==='plan'){if(!draft.dates.length)state.listScope='undated';else {if(state.listScope==='undated')state.listScope='date';state.selected=draft.dates[0]||state.selected;}}
  persist();if(draft.reminder!==null)nativeAndroid?.prepareReminderNotifications?.();closeAll();render();toast(existing>=0?'计划已更新，各视图同步生效。':'已记下这件事。');
}

let undoAction=null;
function deleteTask(task){
  if(!db.tasks.some(t=>t.id===task.id))return;
  db.trash=normalizeTrash([{task:clone(task),deletedAt:Date.now()},...db.trash.filter(e=>e.task.id!==task.id)]);
  db.tasks=db.tasks.filter(t=>t.id!==task.id);persist();closeAll();render();
  toast('已移入垃圾箱，点此撤销。');undoAction={type:'delete',id:task.id};
}
function restoreTask(id){
  const entry=db.trash.find(e=>e.task.id===id);if(!entry)return false;
  if(db.tasks.some(t=>t.id===id)){toast('存在相同标识的计划，请先检查现有计划。');return false;}
  db.tasks.push(clone(entry.task));db.trash=db.trash.filter(e=>e.task.id!==id);persist();render();return true;
}
function undoFailure(id,date){
  const t=db.tasks.find(t=>t.id===id);if(!t||!isFailed(t,date))return;
  toggleFailed(t,date);persist();render();toast('已撤销失败，计划恢复为未完成。');
}
const actions={
  'stats-mode':b=>{statsState.mode=b.dataset.mode;render();},
  'toggle-done-group':b=>{const key=b.dataset.group;if(expandedDoneGroups.has(key))expandedDoneGroups.delete(key);else expandedDoneGroups.add(key);render();},
  'stats-previous':()=>moveStats(-1),
  'stats-next':()=>moveStats(1),
  'navigate':b=>{stopRingtonePreview();state.page=b.dataset.page;state.settingsSection='';state.search='';state.searchOpen=false;render();},
  'plan-all':()=>{state.listScope='date';render();},
  'show-undated':()=>{state.listScope='undated';render();},
  'list-scope':b=>{state.listScope=b.dataset.scope;render();},
  'layout':b=>{db.settings.layout=b.dataset.layout;persist();render();},
  'toggle-timeline':()=>{if(state.listScope!=='date')return;db.settings.showTimeline=!db.settings.showTimeline;persist();closeAll();render();},
  'collapse-subtasks':b=>{const key=b.dataset.id+':'+b.dataset.date;if(collapsedSubtasks.has(key))collapsedSubtasks.delete(key);else collapsedSubtasks.add(key);render();},
  'toggle-subtask':b=>{const t=db.tasks.find(t=>t.id===b.dataset.id);if(t){toggleSubtask(t,b.dataset.date,+b.dataset.index);persist();render();}},
  'expand-week':b=>{const key=b.dataset.week;if(expandedCalendarWeeks.has(key))expandedCalendarWeeks.delete(key);else expandedCalendarWeeks.add(key);render();},
  'expand-allday':b=>{const key=b.dataset.date;if(expandedAllDays.has(key))expandedAllDays.delete(key);else expandedAllDays.add(key);render();},
  'expand-event':b=>{const key=b.dataset.id+':'+b.dataset.date;if(expandedEvents.has(key))expandedEvents.delete(key);else expandedEvents.add(key);render();},
  'view':b=>{state.view=b.dataset.view;render();},
  'select-date':b=>{state.selected=b.dataset.date;if(state.page==='plan')state.listScope='date';render();},
  'today':()=>{state.selected=dateKey();render();},
  'previous':()=>moveDate(-1),'next':()=>moveDate(1),
  'add':()=>openEditor(),
  'add-at':b=>openEditor(null,b.dataset.date,b.dataset.time),
  'add-quadrant':b=>{openEditor(null,state.listScope==='undated'?'':state.selected);draft.quadrant=+b.dataset.quadrant;drawSheet();},
  'edit':b=>{const t=db.tasks.find(t=>t.id===b.dataset.id);if(t){stack=[];openEditor(t,b.dataset.date);}},
  'toggle':b=>{const t=db.tasks.find(t=>t.id===b.dataset.id);if(t){toggleDone(t,b.dataset.date);expandedDoneGroups.clear();persist();render();}},
  'search':()=>{state.searchOpen=!state.searchOpen;if(!state.searchOpen)state.search='';render();$('#search-input')?.focus();},
  'categories':()=>pushSheet('categories'),
  'filter-select':b=>{state.filter=b.dataset.category;closeSheet();render();},
  'menu':()=>pushSheet('menu'),
  'toggle-theme':()=>{db.settings.theme=db.settings.theme==='dark'?'light':'dark';applyTheme();persist();drawSheet();},
  'trash':()=>{stack=[];pushSheet('trash');},
  'trash-restore':b=>{if(restoreTask(b.dataset.id)){drawSheet();toast('已恢复计划。');}},
  'overdue':()=>{stack=[];pushSheet('overdue');},
  'toggle-show-done':()=>{db.settings.showDone=!db.settings.showDone;persist();closeAll();render();},
  'open-settings':()=>{state.page='settings';state.settingsSection='';render();},
  'settings-section':b=>{state.settingsSection=b.dataset.section;render();},
  'settings-back':()=>{stopRingtone();state.settingsSection='';render();},
  'choose-ringtone':()=>{stopRingtonePreview();if(nativeAndroid?.chooseAlarmRingtone)nativeAndroid.chooseAlarmRingtone();else $('#ringtone-input').click();},
  'preview-ringtone':()=>playRingtone(true),
  'stop-ringtone':()=>stopRingtone(),
  'reset-ringtone':async()=>{try{await storeRingtone(null);if(nativeAndroid&&nativeAndroid.resetRingtone()===false)throw Error('无法恢复默认铃声');stopRingtone();ringtoneBlob=null;db.settings.ringtoneName='默认铃声';persist();render();toast('已恢复默认铃声。');}catch{toast('未能移除本地铃声，请重试。');}},
  'test-vibration':()=>testVibration(),
  'check-update':()=>checkUpdate(),
  'older-versions':()=>showHistoricalVersions(),
  'close-history':()=>{historyState.visible=false;render();},
  'sort-options':()=>pushSheet('sort'),
  'sort-select':b=>{if(state.page!=='plan'||db.settings.layout!=='list'||timelineEnabled())return;db.settings.sortMode=b.dataset.sort;persist();closeAll();render();},
  'navigate-sheet-settings':()=>{state.page='settings';state.settingsSection='';closeAll();render();},
  'sheet-close':()=>{if(stack.length===1){closeAll();}else closeSheet();},
  'overlay-close':b=>{},
  'add-subtask':()=>{syncEditor();if(!appendSubtask()){toast('请先输入子计划。');return;}drawSheet();$('#task-subtasks')?.focus();},
  'remove-subtask':b=>{syncEditor();const index=+b.dataset.index;draft.subtasks.splice(index,1);for(const entry of Object.values(draft.subtaskCompletions||{}))entry.splice(index,1);drawSheet();},
  'open-category':()=>{syncEditor();pushSheet('category-choice');},
  'category-select':b=>{draft.category=b.dataset.category;closeSheet();},
  'category-add':()=>{const input=$('#new-category'),name=input.value.trim();if(!name){toast('请输入分类名称。');return;}if(!categories().includes(name)){db.settings.categories=[...categories(),name];persist();}draft.category=name;closeSheet();toast('已选择分类：'+name);},
  'time-mode':b=>{syncTime();timeMode=b.dataset.mode;if(timeMode==='point')timeDraft.endTime='';else if(!timeDraft.endTime){const n=minutes(timeDraft.time)+60;timeDraft.endTime=n<1440?`${pad(Math.floor(n/60))}:${pad(n%60)}`:'';}drawSheet();},
  'open-priority':()=>{syncEditor();pushSheet('priority');},
  'priority-select':b=>{draft.quadrant=+b.dataset.quadrant;closeSheet();},
  'open-date':()=>openDate(),
  'picker-prev':()=>{syncTime();pickerMonth=shiftMonth(pickerMonth,-1);drawSheet();},
  'picker-next':()=>{syncTime();pickerMonth=shiftMonth(pickerMonth,1);drawSheet();},
  'date-mode':b=>{
    syncTime();const mode=b.dataset.mode;if(mode!=='single'&&timeDraft.repeat!=='none'){toast('请先将重复设为“不重复”，再选择跨天或多选。');return;}
    timeDraft.dateMode=mode;timeDraft.dates=mode==='range'?[]:timeDraft.dates.slice(0,1);dateAnchor=null;drawSheet();
  },
  'picker-day':b=>{
    syncTime();const k=b.dataset.date;
    if(timeDraft.dateMode==='single')timeDraft.dates=[k];
    else if(timeDraft.dateMode==='multiple')timeDraft.dates=timeDraft.dates.includes(k)?timeDraft.dates.filter(x=>x!==k):[...timeDraft.dates,k].sort();
    else if(!dateAnchor){dateAnchor=k;timeDraft.dates=[k];}else{timeDraft.dates=[dateAnchor,k].sort();dateAnchor=null;}
    drawSheet();
  },
  'clear-dates':()=>{syncTime();timeDraft.dates=[];timeDraft.time='';timeDraft.endTime='';timeDraft.reminder=null;timeDraft.repeat='none';timeDraft.repeatUntil='';dateAnchor=null;initTimeOptions();drawSheet();},
  'clear-end':()=>{syncTime();timeDraft.endTime='';drawSheet();},
  'apply-date':()=>{
    syncTime();if(timeDraft.dateMode==='range'&&timeDraft.dates.length===1)timeDraft.dates=[timeDraft.dates[0],timeDraft.dates[0]];
    if(timeDraft.time&&!timeDraft.dates.length){toast('设置具体时间前，请先选择日期。');return;}
    if(timeDraft.time&&timeMode==='range'&&!timeDraft.endTime){toast('请选择结束时间，或切换为时间点。');return;}
    if(!validReminder(timeDraft.reminder)||reminderMode.includes('-hour')&&(!Number.isInteger(reminderAmount)||reminderAmount<1)||reminderMode.includes('-minute')&&(!Number.isInteger(reminderAmount)||reminderAmount<1)){toast('提醒数值需为正整数，最多设置一年。');return;}
    if(timeDraft.endTime&&(!timeDraft.time||timeDraft.endTime<=timeDraft.time)){toast('结束时间需晚于开始时间。跨夜安排可拆成两天。');return;}
    if(timeDraft.reminder!==null&&(!timeDraft.time||!timeDraft.dates.length)){toast('提醒需要先设置日期和具体时间。');return;}
    if(timeDraft.repeatUntil&&timeDraft.repeatUntil<timeDraft.dates[0]){toast('重复结束日期不能早于开始日期。');return;}
    if(timeDraft.dateMode==='range'&&daysBetween(timeDraft.dates.at(-1),timeDraft.dates[0])>366){toast('一个跨天计划最多覆盖 367 天，可拆成多个计划。');return;}
    Object.assign(draft,timeDraft);timeDraft=null;closeSheet();
  },
  'open-repeat':()=>{syncTime();pushSheet('repeat');},
  'repeat-select':b=>{
    const rule=b.dataset.repeat;
    if(rule!=='none'&&(timeDraft.dateMode!=='single'||timeDraft.dates.length!==1)){toast('请先选择一个单天日期，再设置重复。');return;}
    if(rule==='workdays'&&!db.settings.workCalendar?.years?.includes(parseDate(timeDraft.dates[0]).getFullYear())){toast('请先在“我的”中导入该年的法定工作日日历。');return;}
    timeDraft.repeat=rule;if(rule!=='custom')closeSheet();else drawSheet();
  },
  'repeat-weekday':b=>{syncCustom();const n=+b.dataset.weekday;timeDraft.weekdays=timeDraft.weekdays.includes(n)?timeDraft.weekdays.filter(x=>x!==n):[...timeDraft.weekdays,n];drawSheet();},
  'repeat-apply':()=>{syncCustom();if(!Number.isInteger(timeDraft.interval)||timeDraft.interval<1||timeDraft.interval>365){toast('间隔需为 1–365 之间的整数。');return;}if(timeDraft.repeatUnit==='week'&&!timeDraft.weekdays.length){toast('请至少选择一周中的一天。');return;}closeSheet();},
  'save-task':()=>saveTask(),
  'delete':()=>{syncEditor();pushSheet('delete');},
  'confirm-delete':()=>deleteTask(draft),
  'jump-date':()=>pushSheet('jump'),
  'jump-confirm':()=>{const key=$('#jump-input').value;if(validDate(key)){state.selected=key;closeSheet();render();}else toast('请选择有效日期。');},
  'export':()=>exportBackup(),
  'import':()=>$('#backup-input').click(),
  'import-merge':()=>applyImport(false),'import-replace':()=>applyImport(true),
  'test-background-reminder':()=>nativeAndroid?.testReminderNotification?.(),
  'android-lockscreen':()=>nativeAndroid?.requestAlarmDisplay?.(),
  'android-power':()=>nativeAndroid?.requestBackgroundPower?.(),
  'android-exact':()=>nativeAndroid?.requestExactAlarms(),
  'android-battery':()=>nativeAndroid?.batterySettings(),
  'notifications':()=>enableNotifications(),
  'work-calendar-help':()=>pushSheet('calendar-help'),
  'choose-work-calendar':()=>{closeSheet();$('#work-calendar-input').click();},
};
function syncCustom(){if($('#repeat-interval')){timeDraft.interval=+$('#repeat-interval').value;timeDraft.repeatUnit=$('#repeat-unit').value;}}
function moveDate(n){state.selected=state.page==='calendar'&&state.view==='month'?shiftMonth(state.selected,n):addDays(state.selected,n*(state.page==='calendar'?(state.view==='week'?7:state.view==='three'?3:1):7));render();}
document.addEventListener('click',e=>{
  const link=e.target.closest('a[href]');if(nativeAndroid&&link&&link.href.startsWith('https://github.com/')){if(link.dataset.historyApk){if(nativeAndroid.openHistoricalApk){e.preventDefault();nativeAndroid.openHistoricalApk(link.href);}return;}e.preventDefault();const asset=updateState.result?.releases.flatMap(r=>r.assets).find(a=>a.url===link.href);if(asset&&/\.apk$/i.test(new URL(asset.url).pathname)&&typeof nativeAndroid.downloadUpdate==='function')nativeAndroid.downloadUpdate(asset.url,asset.size,asset.sha256||'');else nativeAndroid.openUrl(link.href);return;}
  const b=e.target.closest('[data-action]');if(!b)return;
  if(b.dataset.action==='overlay-close'){if(e.target===b){if(stack.length===1)closeAll();else closeSheet();}return;}
  try{actions[b.dataset.action]?.(b);}catch(error){console.error(error);toast('操作未完成，请检查输入后重试。');}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&stack.length){if(stack.length===1)closeAll();else closeSheet();}if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&stack.at(-1)?.type==='editor')saveTask();});
document.addEventListener('input',e=>{
  if(e.target.id==='ringtone-volume'){db.settings.volume=+e.target.value;$('#volume-output').textContent=db.settings.volume+'%';ringtonePlayer.setVolume(db.settings.volume);nativeAndroid?.setRingtoneVolume?.(db.settings.volume);persist();}
  if(e.target.id==='search-input'){const pos=e.target.selectionStart;state.search=e.target.value;render();const input=$('#search-input');input.focus();input.setSelectionRange(pos,pos);}
});
document.addEventListener('change',async e=>{
  const el=e.target;
  if(el.id==='quadrant-scope'){state.scope=el.value;render();}
  if(el.id==='ringtone-input'&&el.files[0])await selectRingtone(el.files[0]);
  if(el.id==='reminders-enabled'){db.settings.remindersEnabled=el.checked;persist();if(el.checked){if(nativeAndroid)nativeAndroid.prepareReminderNotifications?.();else if('Notification' in window&&Notification.permission==='default')enableNotifications();}else stopRingtone();}
  if(el.id==='sound-enabled'){db.settings.soundEnabled=el.checked;persist();if(!el.checked)stopRingtone();}
  if(el.id==='vibration-enabled'){db.settings.vibration=el.checked;persist();if(el.checked)testVibration();}
  if(el.id==='show-done'){db.settings.showDone=el.checked;persist();render();}
  if(el.dataset.subtask!==undefined){syncEditor();draft.subtasks[+el.dataset.subtask].done=el.checked;delete draft.subtaskCompletions;}
  if(el.id==='has-time'){syncTime();if(el.checked){timeDraft.time='09:00';timeMode='point';}else{timeDraft.time='';timeDraft.endTime='';timeDraft.reminder=null;reminderMode='none';}drawSheet();}
  if(el.id==='reminder'){if($('#reminder-amount'))reminderAmount=+$('#reminder-amount').value;reminderMode=el.value;if(!Number.isInteger(reminderAmount)||reminderAmount<1)reminderAmount=1;syncTime();drawSheet();}
  if(el.id==='repeat-unit'){syncCustom();drawSheet();}
  if(el.id==='backup-input'&&el.files[0])await readBackup(el.files[0]);
  if(el.id==='work-calendar-input'&&el.files[0])await readWorkCalendar(el.files[0]);
});
$('#toast').addEventListener('click',()=>{if(!undoAction||!$('#toast').classList.contains('show'))return;const action=undoAction;undoAction=null;if(action.type==='delete'){if(restoreTask(action.id))toast('已恢复计划。');}else undoFailure(action.id,action.date);});
function download(name,text){if(nativeAndroid){nativeAndroid.saveBackup(name,text);return;}const blob=new Blob([text],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
function exportBackup(){download(`Daily Tasks-备份-${dateKey()}.json`,JSON.stringify({...db,exportedAt:new Date().toISOString()},null,2));toast('备份已导出。');}
async function readBackup(file){
  try{if(file.size>10*1024*1024)throw Error('备份超过 10 MB');const data=JSON.parse(await file.text());if(data.version!==1||!Array.isArray(data.tasks)||data.tasks.length>10000||!data.tasks.every(validateTask)||new Set(data.tasks.map(t=>t.id)).size!==data.tasks.length)throw Error('备份格式或事项内容不正确');pushSheet('import-confirm');stack.at(-1).data=data;drawSheet();}catch(e){toast('无法导入：'+e.message);}
  if($('#backup-input'))$('#backup-input').value='';
}
function applyImport(replace){
  const data=stack.at(-1).data;if(!data)return;
  if(replace){download(`Daily Tasks-导入前备份-${Date.now()}.json`,JSON.stringify(db,null,2));db.tasks=data.tasks;db.trash=normalizeTrash(data.trash);db.reminded={};
    if(['light','dark'].includes(data.settings?.theme))db.settings.theme=data.settings.theme;
    for(const key of ['remindersEnabled','soundEnabled','vibration'])if(typeof data.settings?.[key]==='boolean')db.settings[key]=data.settings[key];
    if(Number.isInteger(data.settings?.volume)&&data.settings.volume>=0&&data.settings.volume<=200)db.settings.volume=data.settings.volume;
    db.settings.updateRepository=DEFAULT_UPDATE_REPOSITORY;
    if(['priority','early','late'].includes(data.settings?.sortMode))db.settings.sortMode=data.settings.sortMode;
    if(typeof data.settings?.showDone==='boolean')db.settings.showDone=data.settings.showDone;
    if(['list','quadrants','timeline'].includes(data.settings?.layout)){db.settings.layout=data.settings.layout==='timeline'?'list':data.settings.layout;db.settings.showTimeline=data.settings.layout==='timeline'||Boolean(data.settings.showTimeline);}
    if(Array.isArray(data.settings?.categories))db.settings.categories=[...new Set(['生活','学习','工作',...data.settings.categories.filter(c=>typeof c==='string'&&c.trim()&&c.length<=40)])];
    const calendar=data.settings?.workCalendar;
    if(calendar&&Array.isArray(calendar.years)&&calendar.years.every(y=>Number.isInteger(y)&&y>=1900&&y<=2200)&&Array.isArray(calendar.holidays)&&Array.isArray(calendar.workdays)&&[...calendar.holidays,...calendar.workdays].every(k=>validDate(k)&&calendar.years.includes(parseDate(k).getFullYear()))&&!calendar.holidays.some(k=>calendar.workdays.includes(k)))db.settings.workCalendar=calendar;
  }
  else{const ids=new Set(db.tasks.map(t=>t.id));db.tasks.push(...data.tasks.filter(t=>!ids.has(t.id)));if(Array.isArray(data.settings?.categories))db.settings.categories=[...new Set([...categories(),...data.settings.categories.filter(c=>typeof c==='string'&&c.trim()&&c.length<=40)])];}
  persistenceBlocked=false;storageError='';applyTheme();persist();closeAll();render();toast('导入完成。');
}
async function readWorkCalendar(file){
  try{if(file.size>1024*1024)throw Error('文件过大');const c=JSON.parse(await file.text());if(!Array.isArray(c.years)||!c.years.length||c.years.some(y=>!Number.isInteger(y)||y<1900||y>2200)||!Array.isArray(c.holidays)||!Array.isArray(c.workdays)||![...c.holidays,...c.workdays].every(k=>validDate(k)&&c.years.includes(parseDate(k).getFullYear()))||c.holidays.some(k=>c.workdays.includes(k)))throw Error('日历格式不正确');db.settings.workCalendar=c;persist();render();toast('已导入年度工作日日历。');}catch(e){toast('无法导入：'+e.message);}
}
async function enableNotifications(){
  if(nativeAndroid){nativeAndroid.requestNotifications();db.settings.notifications=true;persist();return;}
  if(!('Notification' in window)){toast('当前浏览器不支持系统通知；页面内提醒仍可用。');return;}
  try{const permission=await Notification.requestPermission();db.settings.notifications=permission==='granted';persist();render();toast(permission==='granted'?'已开启浏览器通知。页面需保持打开。':'未获通知权限，仍可使用页面内提醒。');}catch{toast('无法启用系统通知，页面内提醒仍可用。');}
}
function checkReminders(){
  if(nativeAndroid||!db.settings.remindersEnabled)return;
  const now=Date.now();
  for(const t of db.tasks){if(t.reminder===null||!t.time)continue;
    for(const day of reminderDates(t.reminder,now)){if(!occurs(t,day,db.settings)||isDone(t,day)||isFailed(t,day))continue;const trigger=reminderTrigger(t,day),id=`${t.id}:${day}:${t.time}:${t.reminder}`;
      if(trigger<=now&&now-trigger<90000&&!db.reminded[id]){db.reminded[id]=true;persist();showWebReminder(t.title);toast(`提醒：${t.title} · ${day} ${t.time}`);if(db.settings.soundEnabled)playRingtone();if(db.settings.vibration&&navigator.vibrate)repeatWebVibration(30000);if(db.settings.notifications&&'Notification' in window&&Notification.permission==='granted')try{new Notification('Daily Tasks',{body:t.title+' · '+t.time,tag:id});}catch{}}
    }
  }
}
let nativeScheduleTimer;
function scheduleNativeReminders(){
  if(!nativeAndroid)return;
  clearTimeout(nativeScheduleTimer);
  {
    const now=Date.now(),alarms=[],start=dateKey(new Date(now-366*86400000));
    if(db.settings.remindersEnabled){
      for(const task of db.tasks){
        if(task.reminder===null||!task.time)continue;
        const center=dateKey(new Date(now+task.reminder*60000));
        for(let i=-1;i<=180;i++){
          const key=addDays(center,i);if(!occurs(task,key,db.settings)||isDone(task,key)||isFailed(task,key))continue;
          const at=reminderTrigger(task,key);if(at>now&&at<=now+180*86400000)alarms.push({at,title:task.title});
        }
      }
    }
    alarms.sort((a,b)=>a.at-b.at);
    nativeAndroid.syncReminders(JSON.stringify({alarms:alarms.slice(0,500),sound:db.settings.soundEnabled,volume:db.settings.volume,vibration:db.settings.vibration}));
  }
}
window.dailyTasksFlushReminders=scheduleNativeReminders;
document.addEventListener('visibilitychange',()=>{if(document.hidden)scheduleNativeReminders();});
window.dailyTasksBack=()=>{
  if(stack.length){if(stack.length===1)closeAll();else closeSheet();return true;}
  if(state.page==='settings'&&state.settingsSection){stopRingtone();state.settingsSection='';render();return true;}
  if(state.page!=='plan'){state.page='plan';state.settingsSection='';render();return true;}
  return false;
};
window.addEventListener('focus',scheduleNativeReminders);
if(firstLaunch)persist();
scheduleNativeReminders();
render();setInterval(checkReminders,15000);checkReminders();

document.addEventListener('change',e=>{
  if(!['stats-start','stats-end'].includes(e.target.id))return;
  const start=$('#stats-start').value,end=$('#stats-end').value;
  if(!validDate(start)||!validDate(end)||end<start||daysBetween(end,start)>365){toast('请选择先后顺序正确、最多 366 天的统计区间。');e.target.value=e.target.id==='stats-start'?statsState.start:statsState.end;return;}
  statsState.start=start;statsState.end=end;render();
});
setInterval(renderReminderBanner,500);
window.addEventListener('focus',renderReminderBanner);
renderReminderBanner();

function markCalendarOverflow(){
  document.querySelectorAll('.time-event').forEach(el=>{const content=el.querySelector('.event-content');if(!content)return;const overflow=el.classList.contains('event-expanded')||content.scrollHeight>content.clientHeight+1||content.scrollWidth>content.clientWidth+1;el.classList.toggle('has-overflow',overflow);});
}
document.fonts.ready.then(markCalendarOverflow);window.addEventListener('resize',markCalendarOverflow);

let gestureTask=null;
function closeTaskActions(){document.getElementById('task-actions')?.remove();document.body.classList.remove('task-dragging');gestureTask=null;}
function openTaskActions(task,x,y){
  closeTaskActions();const t=db.tasks.find(t=>t.id===task.id);if(!t)return;gestureTask=task;
  const menu=document.createElement('div');menu.id='task-actions';menu.className='task-action-overlay';menu.setAttribute('role','dialog');menu.setAttribute('aria-modal','true');menu.setAttribute('aria-label','事项长按操作');
  const canPin=state.page==='plan'&&db.settings.layout==='list',menuWidth=canPin?280:198;
  const gap=36,height=150;
  const top=y>=height+gap+12?y-height-gap:Math.min(innerHeight-height-12,y+gap),left=Math.max(12,Math.min(innerWidth-menuWidth-12,x-menuWidth/2));
  menu.innerHTML=`<button class="task-action-backdrop" data-action="dismiss-task-actions" aria-label="取消事项操作"></button><div class="task-drag-options ${canPin?'has-pin':''}" style="top:${top}px;left:${left}px">${canPin?`<button data-drag-choice="pin" data-action="gesture-pin" aria-label="${t.pinned?'取消置顶':'置顶'}"><span class="gesture-pin">${icon('star')}</span><strong>${t.pinned?'取消置顶':'置顶'}</strong></button>`:''}<button data-drag-choice="fail" data-action="gesture-fail" aria-label="${isFailed(t,task.date)?'撤销失败':'标记失败'}"><span class="gesture-circle">${icon('close')}</span><strong>${isFailed(t,task.date)?'撤销失败':'失败'}</strong></button><button data-drag-choice="delete" data-action="gesture-delete" aria-label="删除事项"><span class="gesture-bin">${icon('trash')}</span><strong>删除</strong></button><p>拖动到操作后松手，或点按选择</p></div>`;
  document.body.append(menu);document.body.classList.add('task-dragging');
  if(nativeAndroid?.hapticFeedback)nativeAndroid.hapticFeedback();else navigator.vibrate?.(35);
}
function chooseTaskAction(task,choice){
  const t=db.tasks.find(t=>t.id===task.id);if(!t)return;
  if(choice==='pin'&&state.page==='plan'&&db.settings.layout==='list'){t.pinned=!t.pinned;persist();render();toast(t.pinned?'已置顶。':'已取消置顶。');}
  if(choice==='fail'){toggleFailed(t,task.date);persist();render();toast(isFailed(t,task.date)?'已标记失败，点此撤销。':'已撤销失败标记。');if(isFailed(t,task.date))undoAction={type:'failure',id:t.id,date:task.date};}
  if(choice==='delete')deleteTask(t);
}
actions['dismiss-task-actions']=closeTaskActions;
actions['gesture-pin']=()=>{const task=gestureTask;closeTaskActions();if(task)chooseTaskAction(task,'pin');};
actions['gesture-fail']=()=>{const task=gestureTask;closeTaskActions();if(task)chooseTaskAction(task,'fail');};
actions['gesture-delete']=()=>{const task=gestureTask;closeTaskActions();if(task)chooseTaskAction(task,'delete');};
installTaskGestures({open:openTaskActions,close:closeTaskActions,choose:chooseTaskAction});
let scheduleScope='date';
installPlanSwipe({enabled:()=>state.page==='plan'&&!stack.length&&!gestureTask,
  switchPage:direction=>{
    if(direction==='left'&&state.listScope!=='undated'){scheduleScope=state.listScope;state.listScope='undated';render();}
    else if(direction==='right'&&state.listScope==='undated'){state.listScope=scheduleScope;render();}
  }});
let settlementTimer,lastSettlement=lastSettledDay();
function refreshSettlement(){
  const settled=lastSettledDay(),changed=settled!==lastSettlement;today=dateKey();
  if(changed&&statsState.mode==='day'&&statsState.anchor===lastSettlement)statsState.anchor=settled;
  lastSettlement=settled;
  if(state.page==='profile')render();
  clearTimeout(settlementTimer);settlementTimer=setTimeout(refreshSettlement,Math.max(1,nextSettlement()-Date.now()+50));
}
refreshSettlement();
window.addEventListener('focus',refreshSettlement);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshSettlement();});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeTaskActions();});
const standardBack=window.dailyTasksBack;window.dailyTasksBack=()=>{if(gestureTask){closeTaskActions();return true;}return standardBack();};
