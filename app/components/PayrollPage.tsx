"use client";
import {useEffect,useState} from "react";
import {STAFF,gross,inr} from "./staffData";
type Role="owner"|"admin"|"hr"|"employee";
export default function PayrollPage({mode,company,user}:{mode:"runs"|"my";role:Role;company:string;user:string}){
 const [lop,setLop]=useState<Record<string,number>>({});const [status,setStatus]=useState<Record<string,string>>({});const [msg,setMsg]=useState("");
 useEffect(()=>{try{const x=JSON.parse(localStorage.getItem("orbit-payroll")||"{}");setLop(x.lop||{});setStatus(x.status||{})}catch{}},[]);
 const save=(l:Record<string,number>,s:Record<string,string>)=>{setLop(l);setStatus(s);localStorage.setItem("orbit-payroll",JSON.stringify({lop:l,status:s}))};
 const key=company,st=status[key]??"Draft",locked=st!=="Draft";
 const staff=STAFF.filter(s=>s.company===company);
 const net=(s:typeof STAFF[0])=>gross(s)-Math.round(gross(s)/30*(lop[s.id]||0)); // LOP per day = gross / 30
 if(mode==="my"){const s=STAFF.find(x=>x.name===user&&x.company===company);
  return <div className="space-y-3"><h1 className="text-2xl font-semibold">My payslips</h1>{!s?<div className="card text-sm text-slate-500">No payslip in this company.</div>:
   <div className="card space-y-1 text-sm"><div className="font-medium">October 2026 · {s.name} ({s.id})</div><div>Basic {inr(s.basic)} · HRA {inr(s.hra)} · Special {inr(s.special)}</div><div>Loss of pay: {lop[s.id]||0} day(s)</div><div className="text-lg font-semibold">Net pay {inr(net(s))}</div><div className="text-xs text-slate-500">Own payslip only. PF, ESI, professional tax, TDS are switched off.</div></div>}</div>}
 return <div className="space-y-3"><div className="flex items-end justify-between"><div><h1 className="text-2xl font-semibold">Payroll · November 2026</h1><p className="text-sm text-slate-500">Loss of pay = gross / 30 per unpaid day. Statutory deductions (PF, ESI, PT, TDS, gratuity) are all OFF.</p></div><span className="rounded-full bg-amber-100 px-3 py-1 text-xs text-amber-800">{st}</span></div>
  {msg&&<div className="card !bg-[#EAF3FB] text-sm text-[#225FAD]">{msg}</div>}
  <div className="card p-0"><table className="w-full text-sm"><thead><tr className="text-left text-xs text-slate-500"><th className="p-3">Employee</th><th>Gross</th><th>LOP days</th><th>Net pay</th></tr></thead><tbody>
   {staff.map(s=><tr key={s.id} className="border-t dark:border-[#1e3238]"><td className="p-3">{s.name}</td><td>{inr(gross(s))}</td><td><input type="number" min={0} max={30} disabled={locked} value={lop[s.id]||0} onChange={e=>save({...lop,[s.id]:Number(e.target.value)},status)} className="w-16 rounded-full border px-2 py-0.5 dark:bg-[#132126]"/></td><td className="font-medium">{inr(net(s))}</td></tr>)}
   <tr className="border-t font-semibold dark:border-[#1e3238]"><td className="p-3">Total</td><td>{inr(staff.reduce((a,s)=>a+gross(s),0))}</td><td></td><td>{inr(staff.reduce((a,s)=>a+net(s),0))}</td></tr></tbody></table></div>
  <div className="flex gap-2"><button className="btn" disabled={st!=="Draft"} onClick={()=>{save(lop,{...status,[key]:"Finalised"});setMsg("Run finalised. Payslips ready.")}}>Finalise</button><button className="btn2" disabled={st!=="Finalised"} onClick={()=>{save(lop,{...status,[key]:"Paid"});setMsg("Marked paid.")}}>Mark paid</button></div></div>}
