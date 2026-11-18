"use client";
import {useState} from "react";
import {getPeople} from "../actions/auth";
import {carryOver,createPlanTask,planTasks,planYear,savePlanMonth,setRecoveryPlan,updatePlanActual} from "../actions/work";
import {Status,useAct,useDb} from "./useDb";
import {Msg,inp} from "./useLS";

const C:Record<string,string>={GREEN:"bg-green-100 text-green-800",AMBER:"bg-amber-100 text-amber-800",RED:"bg-red-100 text-red-800"};
const MON=["January","February","March","April","May","June","July","August","September","October","November","December"];
const todayStr=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const progressOf=(actual:number)=>Math.max(0,Math.min(100,Math.round(Number(actual)||0)));

type T={id:string;canUpdate:boolean;area:string;title:string;ownerName:string;deadline:string;target:number;actual:number;unit:string;recoveryPlan:string;rag:string};

export default function PlanPage({mode,role}:{mode:"month"|"year";role:string;company?:string;user?:string}){
  const admin=role==="owner"||role==="admin";
  const now=new Date();
  const [ym,setYm]=useState({y:now.getFullYear(),m:now.getMonth()+1});
  const [msg,setMsg]=useState("");
  const tasks=useDb(()=>planTasks({year:ym.y,month:ym.m}),{year:ym.y,month:ym.m,tasks:[] as T[]},[ym.y,ym.m]);
  const year=useDb(planYear,[] as {id:string;year:number;month:number;focus:string;status:string}[]);
  const {data:people}=useDb(getPeople,[] as {id:string;name:string}[]);
  const act=useAct(async()=>{await tasks.reload();await year.reload()},setMsg);
  const [n,setN]=useState({title:"",ownerId:"",deadline:todayStr()});
  const [yn,setYn]=useState({year:String(now.getFullYear()),month:"1",focus:"",status:"UPCOMING"});
  const [rec,setRec]=useState<Record<string,string>>({});
  const [actualDrafts,setActualDrafts]=useState<Record<string,string>>({});
  const [savingId,setSavingId]=useState("");

  if(mode==="year")return <div className="space-y-3">
    <div><h1 className="text-2xl font-semibold">Annual plan</h1><p className="text-sm text-slate-500">One card per month: focus and status.</p></div>
    <Msg m={msg}/><Status loading={year.loading} error={year.error}/>
    {admin&&<div className="card grid gap-2 sm:grid-cols-5">
      <input type="number" min="2000" max="2100" value={yn.year} onChange={e=>setYn({...yn,year:e.target.value})} className={inp}/>
      <select value={yn.month} onChange={e=>setYn({...yn,month:e.target.value})} className={inp}>{MON.map((m,i)=><option key={m} value={i+1}>{m}</option>)}</select>
      <input value={yn.focus} onChange={e=>setYn({...yn,focus:e.target.value})} placeholder="Focus" className={inp}/>
      <select value={yn.status} onChange={e=>setYn({...yn,status:e.target.value})} className={inp}><option value="DONE">Done</option><option value="THIS_MONTH">This month</option><option value="UPCOMING">Upcoming</option></select>
      <button className="btn" onClick={()=>act(savePlanMonth({year:yn.year,month:yn.month,focus:yn.focus,status:yn.status}),"Saved")}>Save month</button>
    </div>}
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{year.data.map(x=><div key={x.id} className={`card ${x.status==="THIS_MONTH"?"!border-[#1F6CB4]":""}`}>
      <div className="flex justify-between"><b>{MON[x.month-1]} {x.year}</b><span className="text-xs text-slate-500">{x.status.replace("_"," ").toLowerCase()}</span></div>
      <div className="text-sm text-slate-500">{x.focus}</div>
    </div>)}</div>
  </div>;

  return <div className="space-y-3">
    <div className="flex items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold">Monthly work plan · {MON[ym.m-1]} {ym.y}</h1>
        <p className="text-sm text-slate-500">Owners update every Friday by 6 pm. Saturday review: Green 90%+, Amber 70–89% or one missed deadline, Red below 70% or overdue. Red needs a written recovery plan.</p>
        <p className="mt-1 text-xs text-slate-500">Each task has a maximum progress of 100%. Update the completed percentage as work progresses.</p>
      </div>
      <div className="flex gap-1">
        <button className="btn2" aria-label="Previous month" onClick={()=>setYm(ym.m===1?{y:ym.y-1,m:12}:{y:ym.y,m:ym.m-1})}>←</button>
        <button className="btn2" aria-label="Next month" onClick={()=>setYm(ym.m===12?{y:ym.y+1,m:1}:{y:ym.y,m:ym.m+1})}>→</button>
      </div>
    </div>
    <Msg m={msg}/>
    <Status loading={tasks.loading} error={tasks.error}/>

    {admin&&<div className="card space-y-2">
      <div className="font-medium">Add a plan task</div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <input value={n.title} onChange={e=>setN({...n,title:e.target.value})} placeholder="Task name" className={`${inp} lg:col-span-2`}/>
        <select value={n.ownerId} onChange={e=>setN({...n,ownerId:e.target.value})} className={inp}>
          <option value="">Select owner</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <input type="date" value={n.deadline} onChange={e=>setN({...n,deadline:e.target.value})} className={inp}/>
        <button className="btn" disabled={!n.title.trim()||!n.ownerId||!n.deadline} onClick={async()=>{
          const result=await act(createPlanTask({title:n.title,ownerId:n.ownerId,deadline:n.deadline,target:100,unit:"%"}),"Task added");
          if(result)setN({...n,title:""});
        }}>Add task</button>
      </div>
      <p className="text-xs text-slate-500">Every task starts at 0% and has a target of 100%. Progress is entered in whole percentages.</p>
    </div>}

    {tasks.data.tasks.map(t=>{
      const currentPercent=progressOf(t.actual);
      const today=todayStr();
      const isOverdue=Boolean(t.deadline&&t.deadline<today&&currentPercent<100);
      const status=isOverdue||currentPercent<70?"RED":currentPercent<90?"AMBER":"GREEN";
      const draft=actualDrafts[t.id]??String(currentPercent);
      const changed=Number(draft)!==currentPercent;
      return <div key={t.id} className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><div className="text-xs text-slate-500">{t.area} · {t.ownerName} · due {t.deadline}</div><div className="font-medium">{t.title}</div></div>
          <span className={`rounded-full px-2 py-0.5 text-xs ${C[status]}`}>{status.toLowerCase()}</span>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-slate-500">Completion</span>
            <span className="font-semibold">{currentPercent}% <span className="font-normal text-slate-500">of 100%</span></span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700">
            <div className="h-2 rounded-full bg-[#1F6CB4]" style={{width:currentPercent+"%"}}/>
          </div>
          {t.canUpdate&&<div className="flex flex-wrap items-center gap-2">
            <label htmlFor={`actual-${t.id}`} className="text-sm">Completed percentage</label>
            <select id={`actual-${t.id}`} value={draft}
              onChange={e=>setActualDrafts({...actualDrafts,[t.id]:e.target.value})}
              className={`${inp} w-32`}>
              {Array.from({length:11},(_,i)=>i*10).map(v=><option key={v} value={String(v)}>{v}%</option>)}
            </select>
            <button className="btn" disabled={!changed||savingId===t.id}
              onClick={async()=>{
                const pct=Number(draft);
                if(!Number.isInteger(pct)||pct<0||pct>100||pct%10!==0){setMsg("Choose a percentage in steps of 10, from 0% to 100%.");return;}
                setSavingId(t.id);
                const result=await act(updatePlanActual({id:t.id,actual:String(pct)}),"Progress saved");
                if(result)setActualDrafts(current=>{const next={...current};delete next[t.id];return next;});
                setSavingId("");
              }}>{savingId===t.id?"Saving...":"Save"}</button>
            <button type="button" className="btn2" disabled={!changed||savingId===t.id}
              onClick={()=>setActualDrafts(current=>{const next={...current};delete next[t.id];return next;})}>Cancel</button>
          </div>}
          {!t.canUpdate&&<p className="text-xs text-slate-500">Only the task owner or an administrator can update progress.</p>}
        </div>
        {status==="RED"&&<div className="flex flex-wrap gap-2">
          <input value={rec[t.id]??t.recoveryPlan} onChange={e=>setRec({...rec,[t.id]:e.target.value})} placeholder="Recovery plan (needed for Red, within 48 hours)" className={`${inp} min-w-0 flex-1`}/>
          <button className="btn2" disabled={!t.canUpdate} onClick={()=>act(setRecoveryPlan({id:t.id,text:rec[t.id]??t.recoveryPlan}),"Recovery plan saved")}>Save recovery plan</button>
        </div>}
      </div>;
    })}

    {!tasks.loading&&!tasks.data.tasks.length&&<div className="card text-sm text-slate-500">No tasks this month.</div>}
    {admin&&<button className="btn2" onClick={async()=>{const r=await act(carryOver({year:ym.y,month:ym.m}));if(r)setMsg(`${r.carried} unfinished task(s) carried into next month.`)}}>Carry over open tasks</button>}
  </div>;
}
