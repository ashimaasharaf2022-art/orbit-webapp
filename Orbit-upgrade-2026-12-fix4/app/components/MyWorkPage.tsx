"use client";
import {useState} from "react";
import {Check,Clock,ListTodo} from "lucide-react";
import {logWork,myWork,setProgress} from "../actions/work";
import {Status,useAct,useDb} from "./useDb";
import {Msg} from "./useLS";
import Time12Input from "./Time12Input";
import {Badge,Empty,Field,FilePicker,PageHeader,StatCard,field,fmtDate} from "./ui";

const mins=(a:string)=>{const [h,m]=a.split(":").map(Number);return h*60+m};
const todayStr=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
type ProjectStage="CREATE"|"ASSIGN"|"PLAN"|"EXECUTE"|"REVIEW"|"APPROVAL"|"HANDOVER"|"COMPLETE";
const STAGE_LABELS:Record<ProjectStage,string>={CREATE:"Create",ASSIGN:"Assign",PLAN:"Plan",EXECUTE:"Execute",REVIEW:"Review",APPROVAL:"Approval",HANDOVER:"Handover",COMPLETE:"Complete"};
const cleanTaskTitle=(title:string)=>title.replace(/^\[+\s*STAGE:[A-Z]+\s*\]+\s*/i,"").trim();
/** Fixed lunch break 1:00–2:00 PM; only the overlap with the work period is deducted. */
const lunchOverlap=(start:string,end:string)=>{const s=mins(start),e=mins(end);if(e<=s)return 0;return Math.max(0,Math.min(e,14*60)-Math.max(s,13*60))};
const STEPS=[0,25,50,75,100];

/** My work: my tasks in the current project stage, and my daily work log (which fills the timesheet). */
export default function MyWorkPage({go}:{role?:string;company?:string;user?:string;go:(k:string)=>void}){
 const {data,loading,error,reload}=useDb(myWork,{
  tasks:[] as {id:string;projectId:string;projectName:string;title:string;dueDate:string;progress:number;updateRequested:boolean;late:boolean;stage:ProjectStage;projectStage:ProjectStage}[],
  logs:[] as {id:string;date:string;hours:number;note:string;fileName:string|null}[],me:""});
 const [msg,setMsg]=useState("");const act=useAct(reload,setMsg);
 const [f,setF]=useState({date:todayStr(),start:"09:00",end:"18:00",note:"",file:""});const [busy,setBusy]=useState(false);
 const lunch=lunchOverlap(f.start,f.end);const total=Math.max(0,mins(f.end)-mins(f.start)-lunch);const hours=Math.round(total/6)/10;
 // Only tasks in each project's current stage can be worked on (the server enforces the same rule).
 const active=data.tasks.filter(t=>t.stage===t.projectStage);
 const groups=[...active.reduce((m,t)=>{const g=m.get(t.projectId)??{projectId:t.projectId,projectName:t.projectName,projectStage:t.projectStage,tasks:[] as typeof active};g.tasks.push(t);m.set(t.projectId,g);return m},new Map<string,{projectId:string;projectName:string;projectStage:ProjectStage;tasks:typeof active}>()).values()];
 const todo=active.filter(t=>t.progress<100);
 const weekStart=(()=>{const d=new Date();d.setDate(d.getDate()-((d.getDay()+6)%7));return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)})();
 const weekHours=Math.round(data.logs.filter(l=>l.date>=weekStart).reduce((a,l)=>a+Number(l.hours),0)*10)/10;
 const submit=async()=>{if(busy)return;setBusy(true);try{const r=await act(logWork({date:f.date,start:f.start,end:f.end,lunch:String(lunch),note:f.note,fileName:f.file}));if(r){setMsg(`Logged ${r.hours} h. It is added to your weekly timesheet.`);setF({...f,note:"",file:""})}}finally{setBusy(false)}};

 return <main className="space-y-5">
  <PageHeader title="My work" subtitle="Your tasks and your daily work log. Update a task when you make progress, and log your hours at the end of each day."/>
  <Msg m={msg}/><Status loading={loading} error={error}/>
  <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
   <StatCard label="Tasks to do" value={todo.length}/>
   <StatCard label="Overdue" value={todo.filter(t=>t.late).length} tone={todo.some(t=>t.late)?"bad":"default"}/>
   <StatCard label="Update requested" value={todo.filter(t=>t.updateRequested).length} tone={todo.some(t=>t.updateRequested)?"warn":"default"}/>
   <StatCard label="Hours this week" value={`${weekHours} h`} tone="good"/>
  </section>

  <section className="space-y-3">
   <h2 className="flex items-center gap-2 font-semibold"><ListTodo size={18} className="text-[#1F6CB4]"/>My tasks</h2>
   {!loading&&!groups.length?<Empty title="No tasks for you right now" hint="Tasks appear here when a project you are on reaches the stage they belong to."/>:
   groups.map(g=>{const done=g.tasks.filter(t=>t.progress>=100).length;return <div key={g.projectId} className="card !p-0 overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8E5F1] bg-slate-50 px-4 py-3 dark:border-[#1e3238] dark:bg-[#0f1d22]">
     <div className="min-w-0"><div className="truncate font-semibold">{g.projectName}</div><div className="text-xs text-slate-500">Stage now: <b className="text-[#1F6CB4]">{STAGE_LABELS[g.projectStage]??g.projectStage}</b> · {done} of {g.tasks.length} done</div></div>
     <button type="button" className="btn2" onClick={()=>go("projects")}>Open project</button>
    </div>
    <ul className="divide-y divide-[#D8E5F1] dark:divide-[#1e3238]">{g.tasks.map(t=>{const finished=t.progress>=100;return <li key={t.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
     <div className="min-w-0 flex-1">
      <div className={`font-medium ${finished?"text-slate-500 line-through":""}`}>{cleanTaskTitle(t.title)}</div>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">{t.dueDate?<span className={t.late&&!finished?"font-medium text-red-600":"text-slate-500"}>{t.late&&!finished?"Overdue · was due ":"Due "}{fmtDate(t.dueDate)}</span>:<span className="text-slate-400">No due date</span>}{t.updateRequested&&!finished&&<Badge tone="warn">Manager asked for an update</Badge>}</div>
      <div className="mt-2 h-2 w-full max-w-xs overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700"><div className={`h-full rounded-full ${finished?"bg-emerald-500":"bg-[#1F6CB4]"}`} style={{width:`${t.progress}%`}}/></div>
     </div>
     {finished?<Badge tone="good">Done</Badge>:<div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-xs text-slate-500">Progress
       <select aria-label={`Progress for ${cleanTaskTitle(t.title)}`} value={t.progress} onChange={e=>act(setProgress({taskId:t.id,progress:Number(e.target.value)}),"Progress updated.")} className={`${field} w-24 !py-1.5`}>
        {[...new Set([...STEPS,t.progress])].sort((a,b)=>a-b).filter(p=>p<100).map(p=><option key={p} value={p}>{p}%</option>)}
       </select></label>
      <button className="btn inline-flex items-center gap-1" onClick={()=>act(setProgress({taskId:t.id,progress:100}),"Task marked done.")}><Check size={14}/>Mark done</button>
     </div>}
    </li>})}</ul>
   </div>})}
  </section>

  <section className="card space-y-4">
   <div><h2 className="flex items-center gap-2 font-semibold"><Clock size={18} className="text-[#1F6CB4]"/>Log today&apos;s work</h2><p className="text-sm text-slate-500">Enter when you started and finished. The 1:00–2:00 PM lunch break is taken off automatically.</p></div>
   <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
    <Field label="Date" required><input type="date" value={f.date} onChange={e=>setF({...f,date:e.target.value})} className={field}/></Field>
    <div className="text-sm"><span className="mb-1 block font-medium text-slate-700 dark:text-slate-200">Started at</span><Time12Input value={f.start} onChange={start=>setF({...f,start})}/></div>
    <div className="text-sm"><span className="mb-1 block font-medium text-slate-700 dark:text-slate-200">Finished at</span><Time12Input value={f.end} onChange={end=>setF({...f,end})}/></div>
    <div className="rounded-xl bg-emerald-50 p-3 text-sm dark:bg-emerald-900/20"><div className="text-xs text-slate-500">Hours worked</div><div className="text-xl font-semibold text-emerald-700 dark:text-emerald-400">{hours>0?hours:0} h</div><div className="text-xs text-slate-500">{lunch?`${lunch} min lunch deducted`:"No lunch overlap"}</div></div>
   </div>
   <Field label="What did you work on?" required><textarea rows={3} maxLength={500} value={f.note} onChange={e=>setF({...f,note:e.target.value})} placeholder="e.g. Conducted robotics class at St Mary's, prepared kits for tomorrow" className={field}/></Field>
   <div className="flex flex-wrap items-center justify-between gap-3">
    <FilePicker label="Attach file (optional)" fileName={f.file} onPick={files=>setF({...f,file:files[0]?.name??""})}/>
    <button className="btn" disabled={busy||!f.note.trim()||hours<=0} onClick={submit}>{busy?"Saving…":"Add to my log"}</button>
   </div>
   {hours<=0&&<p className="text-xs text-amber-700">The finish time must be after the start time.</p>}
  </section>

  <section className="card !p-0 overflow-hidden">
   <h2 className="px-4 pt-4 font-semibold">Recent log entries</h2>
   {data.logs.length?<table className="mt-2 w-full text-sm"><thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-[#0f1d22]"><tr><th className="px-4 py-3">Date</th><th className="px-4 py-3 text-right">Hours</th><th className="px-4 py-3">Work done</th></tr></thead>
    <tbody>{data.logs.slice(0,8).map(e=><tr key={e.id} className="border-t dark:border-[#1e3238]"><td className="whitespace-nowrap px-4 py-3 font-medium">{fmtDate(e.date)}</td><td className="px-4 py-3 text-right font-semibold tabular-nums">{e.hours} h</td><td className="px-4 py-3 text-slate-600 dark:text-slate-300">{e.note}{e.fileName&&<span className="ml-2 text-xs text-slate-400">📎 {e.fileName}</span>}</td></tr>)}</tbody></table>
   :<p className="p-4 text-sm text-slate-500">Nothing logged yet.</p>}
  </section>
 </main>}
