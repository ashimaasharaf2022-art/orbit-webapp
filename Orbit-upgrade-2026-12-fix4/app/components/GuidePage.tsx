"use client";
import {guideDone,toggleGuide} from "../actions/overview";
import {Status,useAct,useDb} from "./useDb";
const STEPS:[string,string,string][]=[["Set up your account","Change your password","account"],["Read the notices","Acknowledge policies","notices"],["See your work","Open your tasks","work"],["Log your timesheet","Add hours for the week","timesheets"],["Check the calendar","See meetings, holidays and leave","calendar"],["Request leave","See your balance","my-leave"],["Tick your checklist","Daily checklist","checklists"],["Ask the helpdesk","Equipment, letters, repairs","helpdesk"]];
export default function GuidePage({go}:{user?:string;go:(k:string)=>void}){
 const {data:done,loading,error,reload}=useDb(guideDone,[] as string[]);const act=useAct(reload,()=>{});
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">Getting started</h1><p className="text-sm text-slate-500">Eight first steps. {done.length} of 8 done.</p></div><Status loading={loading} error={error}/>
  <div className="h-2 rounded bg-slate-200 dark:bg-slate-700"><div className="h-full rounded bg-[#1F6CB4]" style={{width:done.length*12.5+"%"}}/></div>
  {STEPS.map(([t,d,k])=><div key={t} className="card flex items-center gap-3"><input type="checkbox" checked={done.includes(t)} onChange={()=>act(toggleGuide({step:t}))}/><div className="flex-1"><div className="font-medium">{t}</div><div className="text-xs text-slate-500">{d}</div></div><button className="btn2" onClick={()=>go(k)}>Open</button></div>)}</div>}
