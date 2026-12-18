"use client";
import {dailyPulse} from "../actions/work";
import {Status,useDb} from "./useDb";
// Daily pulse = what needs a decision TODAY across the projects and people YOU can see (decided on the server).
export default function DailyPulsePage({go}:{role?:string;company?:string;user?:string;go:(k:string)=>void}){
 const {data,loading,error}=useDb(dailyPulse,{scope:"",items:[] as {tag:string;text:string;sub?:string;go:string}[],workload:[] as {name:string;open:number;late:number}[]});
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">Daily pulse</h1><p className="text-sm text-slate-500">Needs a decision or action today. Scope: {data.scope}</p></div><Status loading={loading} error={error}/>
  {data.items.map((i,n)=><div key={n} className="card flex flex-wrap items-center justify-between gap-2"><div><span className={`mr-2 rounded-full px-2 py-0.5 text-xs ${i.tag==="Overdue"?"bg-red-100 text-red-800":i.tag==="Decide"?"bg-amber-100 text-amber-800":"bg-[#EAF3FB] text-[#225FAD]"}`}>{i.tag}</span><span className="font-medium">{i.text}</span>{i.sub&&<div className="text-xs text-slate-500">{i.sub}</div>}</div><button className="btn2" onClick={()=>go(i.go)}>Open</button></div>)}
  {!loading&&!data.items.length&&<div className="card text-sm text-slate-500">Nothing needs you today.</div>}
  {data.workload.length>0&&<div className="card p-0"><div className="p-3 text-sm font-medium">Team workload</div><table className="w-full text-sm"><tbody>{data.workload.map(l=><tr key={l.name} className="border-t dark:border-[#1e3238]"><td className="p-3">{l.name}</td><td>{l.open} open</td><td className={l.late?"text-red-600":""}>{l.late} overdue</td></tr>)}</tbody></table></div>}</div>}
