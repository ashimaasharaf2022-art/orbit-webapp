"use client";
import {useState} from "react";
import {useLS,Msg,inp} from "./useLS";
type Role="owner"|"admin"|"hr"|"employee";
type R={id:number;company:string;who:string;date:string;in:string;out:string};
type C={id:number;company:string;who:string;date:string;out:string;status:"Pending"|"Approved"|"Rejected"};
const TODAY="2026-11-05";
const SR:R[]=[{id:1,company:"ebg",who:"Vishnu Krishnan",date:"2026-11-03",in:"09:00",out:"18:10"},{id:2,company:"ebg",who:"Vishnu Krishnan",date:"2026-11-04",in:"09:05",out:"17:00"},{id:3,company:"ebg",who:"Rahul Varghese",date:"2026-11-04",in:"09:00",out:""},{id:4,company:"ebg",who:"Arjun Nair",date:"2026-11-04",in:"09:00",out:"18:00"}];
const hrs=(a:string,b:string)=>{const[h1,m1]=a.split(":").map(Number),[h2,m2]=b.split(":").map(Number);return(h2*60+m2-h1*60-m1)/60};
// 9 h working day. OD = 30+ extra minutes. Less than full day = ID. Missing punch-out = Mis-punch.
const status=(r:R)=>!r.out?(r.date<TODAY?"Mis-punch":"Checked in"):hrs(r.in,r.out)>=9.5?"OD":hrs(r.in,r.out)>=9?"Present":"ID";
export default function AttendancePage({mode,company,user}:{mode:"my"|"register";role:Role;company:string;user:string}){
 const [rs,setRs]=useLS<R[]>("orbit-att",SR);const [cs,setCs]=useLS<C[]>("orbit-att-fix",[]);const [msg,setMsg]=useState("");const [fix,setFix]=useState<Record<number,string>>({});
 const now=()=>new Date().toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"});
 const list=rs.filter(r=>r.company===company),mine=list.filter(r=>r.who===user),today=mine.find(r=>r.date===TODAY);
 if(mode==="my")return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">My attendance</h1><p className="text-sm text-slate-500">Working day 9 h. OD after 30 extra minutes. Less than a full day is ID. Missing punch-out is Mis-punch until a fix is approved.</p></div><Msg m={msg}/>
  <div className="card flex items-center gap-3"><div className="flex-1"><div className="text-xs text-slate-500">Today</div><div className="font-medium">{today?`In ${today.in}${today.out?` · Out ${today.out}`:""}`:"Not checked in"}</div></div>
   <button className="btn" disabled={!!today} onClick={()=>setRs([...rs,{id:Date.now(),company,who:user,date:TODAY,in:now(),out:""}])}>Check in</button><button className="btn2" disabled={!today||!!today.out} onClick={()=>setRs(rs.map(r=>r.id===today!.id?{...r,out:now()}:r))}>Check out</button></div>
  <div className="card p-0"><table className="w-full text-sm"><tbody>{mine.map(r=>{const s=status(r),pend=cs.find(c=>c.who===user&&c.date===r.date&&c.status==="Pending");return <tr key={r.id} className="border-t first:border-0 dark:border-[#1e3238]"><td className="p-3">{r.date}</td><td>{r.in}–{r.out||"?"}</td><td><span className="rounded-full bg-[#EAF3FB] px-2 text-xs text-[#225FAD]">{s}</span></td>
   <td className="p-2">{s==="Mis-punch"&&(pend?<span className="text-xs text-slate-500">Fix waiting for manager</span>:<span className="flex gap-1"><input type="time" value={fix[r.id]??""} onChange={e=>setFix({...fix,[r.id]:e.target.value})} className={inp}/><button className="btn2" onClick={()=>{if(!fix[r.id])return;setCs([...cs,{id:Date.now(),company,who:user,date:r.date,out:fix[r.id],status:"Pending"}]);setMsg("Fix request sent to your manager.")}}>Ask to fix</button></span>)}</td></tr>})}{!mine.length&&<tr><td className="p-3 text-slate-500">No records.</td></tr>}</tbody></table></div></div>;
 const dec=(c:C,s:"Approved"|"Rejected")=>{if(c.who===user)return setMsg("Blocked: nobody approves their own attendance fix.");setCs(cs.map(x=>x.id===c.id?{...x,status:s}:x));if(s==="Approved")setRs(rs.map(r=>r.who===c.who&&r.date===c.date?{...r,out:c.out}:r));setMsg(`${c.who}: ${s}`)};
 return <div className="space-y-3"><h1 className="text-2xl font-semibold">Attendance register</h1><Msg m={msg}/>
  {cs.filter(c=>c.company===company&&c.status==="Pending").map(c=><div key={c.id} className="card flex items-center justify-between"><div className="text-sm">{c.who} asks to set punch-out {c.out} on {c.date}</div><div className="flex gap-2"><button className="btn" disabled={c.who===user} onClick={()=>dec(c,"Approved")}>Approve</button><button className="btn2" disabled={c.who===user} onClick={()=>dec(c,"Rejected")}>Reject</button></div></div>)}
  <div className="card p-0"><table className="w-full text-sm"><tbody>{list.map(r=><tr key={r.id} className="border-t first:border-0 dark:border-[#1e3238]"><td className="p-3">{r.who}</td><td>{r.date}</td><td>{r.in}–{r.out||"?"}</td><td>{status(r)}</td></tr>)}</tbody></table></div></div>}
