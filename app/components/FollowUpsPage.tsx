"use client";
import {useState} from "react";
import {getPeople} from "../actions/auth";
import {createFollowUp,listFollowUps,tickFollowUp} from "../actions/crm";
import {Status,useAct,useDb} from "./useDb";
import {Msg,inp} from "./useLS";
const todayStr=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
export default function FollowUpsPage(){
 const {data:rows,loading,error,reload}=useDb(listFollowUps,[]);const {data:people}=useDb(getPeople,[] as {id:string;name:string}[]);const [msg,setMsg]=useState("");const act=useAct(reload,setMsg);const T=todayStr();const [n,setN]=useState({what:"",kind:"CALL",forMemberId:"",due:T});
 const grp=[["Overdue",(f:typeof rows[0])=>!f.done&&f.dueDate<T],["Today",(f:typeof rows[0])=>!f.done&&f.dueDate===T],["Upcoming",(f:typeof rows[0])=>!f.done&&f.dueDate>T],["Done",(f:typeof rows[0])=>f.done]] as const;
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">Follow-ups</h1><p className="text-sm text-slate-500">Calls, visits, meetings, tasks. Ticked by the person it is for, a manager or an admin.</p></div><Msg m={msg}/><Status loading={loading} error={error}/>
  <div className="card grid gap-2 sm:grid-cols-5"><input value={n.what} onChange={e=>setN({...n,what:e.target.value})} placeholder="What" className={inp}/><select value={n.kind} onChange={e=>setN({...n,kind:e.target.value})} className={inp}>{["CALL","VISIT","MEETING","TASK"].map(k=><option key={k} value={k}>{k[0]+k.slice(1).toLowerCase()}</option>)}</select><select value={n.forMemberId} onChange={e=>setN({...n,forMemberId:e.target.value})} className={inp}><option value="">For…</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><input type="date" value={n.due} onChange={e=>setN({...n,due:e.target.value})} className={inp}/>
   <button className="btn" onClick={async()=>{if(await act(createFollowUp({what:n.what,kind:n.kind,forMemberId:n.forMemberId,dueDate:n.due}),"Follow-up added"))setN({...n,what:""})}}>Add</button></div>
  {grp.map(([t,fn])=>{const c=rows.filter(fn);return <div key={t} className="space-y-1"><div className={`text-sm font-medium ${t==="Overdue"?"text-red-600":""}`}>{t} · {c.length}</div>{c.map(f=><label key={f.id} className="card flex items-center gap-3 !py-2 text-sm"><input type="checkbox" checked={f.done} disabled={!f.canTick} onChange={()=>act(tickFollowUp({id:f.id,done:!f.done}))}/><span className="flex-1">{f.kind.toLowerCase()}: {f.what}</span><span className="text-xs text-slate-500">{f.forName} · {f.dueDate}</span></label>)}</div>})}</div>}
