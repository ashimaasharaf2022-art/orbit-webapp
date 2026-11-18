"use client";
import {useState} from "react";
import {logWork,myWork,setProgress} from "../actions/work";
import {Status,useAct,useDb} from "./useDb";
import {Msg,inp} from "./useLS";
const mins=(a:string)=>{const[h,m]=a.split(":").map(Number);return h*60+m};
const todayStr=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const to12Hour=(value:string)=>{
 const [rawHour,minute]=value.split(":");
 const hour=Number(rawHour);
 return {hour:String(hour%12||12).padStart(2,"0"),minute:minute||"00",period:hour>=12?"PM":"AM"};
};
const to24Hour=(hour:string,minute:string,period:string)=>{
 let h=Number(hour)%12;
 if(period==="PM") h+=12;
 return `${String(h).padStart(2,"0")}:${minute}`;
};
function TimeInput({label,value,onChange}:{label:string;value:string;onChange:(value:string)=>void}){
 const time=to12Hour(value);
 const selectClass=`${inp} min-w-0`;
 return <div className="min-w-0 space-y-1">
  <label className="block text-xs font-medium text-slate-500">{label}</label>
  <div className="grid grid-cols-[1fr_1fr_1fr] gap-1">
   <select aria-label={`${label} hour`} value={time.hour} onChange={e=>onChange(to24Hour(e.target.value,time.minute,time.period))} className={selectClass}>
    {Array.from({length:12},(_,i)=>String(i+1).padStart(2,"0")).map(h=><option key={h} value={h}>{h}</option>)}
   </select>
   <select aria-label={`${label} minute`} value={time.minute} onChange={e=>onChange(to24Hour(time.hour,e.target.value,time.period))} className={selectClass}>
    {Array.from({length:60},(_,i)=>String(i).padStart(2,"0")).map(m=><option key={m} value={m}>{m}</option>)}
   </select>
   <select aria-label={`${label} AM or PM`} value={time.period} onChange={e=>onChange(to24Hour(time.hour,time.minute,e.target.value))} className={selectClass}>
    <option value="AM">AM</option>
    <option value="PM">PM</option>
   </select>
  </div>
 </div>;
}
export default function MyWorkPage({go}:{role?:string;company?:string;user?:string;go:(k:string)=>void}){
 const {data,loading,error,reload}=useDb(myWork,{tasks:[] as {id:string;projectId:string;projectName:string;title:string;dueDate:string;progress:number;updateRequested:boolean;late:boolean}[],logs:[] as {id:string;date:string;hours:number;note:string}[],me:""});
 const [msg,setMsg]=useState("");const act=useAct(reload,setMsg);const [f,setF]=useState({date:todayStr(),start:"09:00",end:"18:00",lunch:"60",note:"",file:""});
 const hours=Math.round((mins(f.end)-mins(f.start)-(Number(f.lunch)||0))/6)/10;
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">My work</h1><p className="text-sm text-slate-500">Your own tasks and your own daily log. Same for every role. See others' work in Daily pulse and Projects.</p></div><Msg m={msg}/><Status loading={loading} error={error}/>
  <div className="space-y-2"><div className="text-sm font-medium">My tasks · {data.tasks.filter(t=>t.progress<100).length} open</div>
   {data.tasks.map(t=><div key={t.id} className={`card space-y-1 ${t.updateRequested?"!border-[#EA6B25]":""}`}><div className="flex flex-wrap justify-between gap-2"><div><div className="font-medium">{t.title}</div><div className="text-xs text-slate-500">{t.projectName}</div></div><div className="text-xs">{t.updateRequested&&<span className="mr-2 font-semibold text-[#EA6B25]">Update asked</span>}{t.late?<span className="text-red-600">Overdue · {t.dueDate}</span>:<span className="text-slate-500">{t.dueDate?`Due ${t.dueDate}`:"No due date"}</span>}</div></div>
    <div className="flex items-center gap-2"><input type="range" min={0} max={100} step={5} value={t.progress} onChange={e=>act(setProgress({taskId:t.id,progress:Number(e.target.value)}))} className="flex-1"/><span className="w-10 text-xs">{t.progress}%</span><button className="btn2" onClick={()=>go("projects")}>Project</button></div></div>)}
   {!loading&&!data.tasks.length&&<div className="card text-sm text-slate-500">No tasks assigned to you.</div>}</div>
  <div className="card space-y-3"><div className="font-medium">Daily work log</div>
   <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end">
    <div className="space-y-1"><label className="block text-xs font-medium text-slate-500">Date</label><input type="date" value={f.date} onChange={e=>setF({...f,date:e.target.value})} className={inp}/></div>
    <TimeInput label="Start time" value={f.start} onChange={start=>setF({...f,start})}/>
    <TimeInput label="End time" value={f.end} onChange={end=>setF({...f,end})}/>
    <div className="space-y-1"><label className="block text-xs font-medium text-slate-500">Lunch (minutes)</label><input type="number" value={f.lunch} onChange={e=>setF({...f,lunch:e.target.value})} placeholder="Lunch min" className={inp}/></div>
    <div className="self-end pb-2 text-sm font-medium">Total: {hours>0?hours:0} h</div>
   </div>
   <div className="flex flex-wrap items-center gap-2">
    <input value={f.note} onChange={e=>setF({...f,note:e.target.value})} placeholder="What was done" className={`${inp} min-w-[220px] flex-1`}/>
    <div className="flex items-center gap-2">
     <input id="work-log-file" type="file" onChange={e=>setF({...f,file:e.target.files?.[0]?.name??""})} className="sr-only"/>
     <label htmlFor="work-log-file" className="btn2 inline-flex cursor-pointer items-center justify-center px-4 py-2 text-sm">Choose file</label>
     <span className="max-w-[180px] truncate text-xs text-slate-500" title={f.file}>{f.file||"No file chosen"}</span>
    </div>
    <button className="btn" onClick={async()=>{const r=await act(logWork({date:f.date,start:f.start,end:f.end,lunch:f.lunch,note:f.note,fileName:f.file}));if(r){setMsg(`Logged ${r.hours} h. It fills your weekly timesheet.`);setF({...f,note:"",file:""});const input=document.getElementById("work-log-file") as HTMLInputElement|null;if(input)input.value=""}}}>Add to log</button>
   </div>
   <table className="w-full text-sm"><tbody>{data.logs.slice(0,8).map(e=><tr key={e.id} className="border-t dark:border-[#1e3238]"><td className="py-1">{e.date}</td><td>{e.hours} h</td><td className="text-slate-500">{e.note}</td></tr>)}</tbody></table>
  </div>
 </div>}
