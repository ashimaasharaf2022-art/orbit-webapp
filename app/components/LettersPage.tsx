"use client";
import {useState} from "react";
import {useLS,Msg,inp} from "./useLS";
import {STAFF} from "./staffData";
type Role="owner"|"admin"|"hr"|"employee";
type Lt={id:number;company:string;no:string;kind:string;who:string;by:string;status:"Issued"|"Cancelled";why?:string};
const KINDS=["Offer","Appointment","Confirmation","Salary revision","Experience","Employment","Salary certificate","No objection certificate","Warning","Show cause notice","Internship","Training","Relieving","ID card","Annual salary statement"];
const PAY=["Offer","Appointment","Salary revision","Salary certificate","Annual salary statement"]; // letters that show pay: admin-only
const PFX:Record<string,string>={ebg:"EBG",ebk:"EBK"};
export default function LettersPage({role,company,user}:{role:Role;company:string;user:string}){
 const [rows,setRows]=useLS<Lt[]>("orbit-letters",[]);const [msg,setMsg]=useState("");const people=STAFF.filter(s=>s.company===company);const [f,setF]=useState({who:people[0]?.name??"",kind:"Experience"});
 const admin=role==="owner"||role==="admin",list=rows.filter(r=>r.company===company);
 const issue=(who:string,kind:string)=>{if(PAY.includes(kind)&&!admin)return setMsg("Letters that show pay are admin-only.");
  const seq=rows.filter(r=>r.company===company&&r.kind!=="ID card").length+1;const no=kind==="ID card"?"ID card":`${PFX[company]??company.toUpperCase()}/HR/26-27/${String(seq).padStart(4,"0")}`;
  setRows([{id:Date.now(),company,no,kind,who,by:user,status:"Issued"},...rows]);setMsg(`${kind} letter issued: ${no}`)};
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">HR letters</h1><p className="text-sm text-slate-500">15 kinds, one number series per company, restarts each April. Pay letters are admin-only. Wording is not checked by a lawyer.</p></div><Msg m={msg}/>
  <div className="card grid gap-2 sm:grid-cols-3"><select value={f.who} onChange={e=>setF({...f,who:e.target.value})} className={inp}>{people.map(p=><option key={p.id}>{p.name}</option>)}</select>
   <select value={f.kind} onChange={e=>setF({...f,kind:e.target.value})} className={inp}>{KINDS.map(k=><option key={k} disabled={PAY.includes(k)&&!admin}>{k}{PAY.includes(k)&&!admin?" (admin only)":""}</option>)}</select><button className="btn" onClick={()=>issue(f.who,f.kind)}>Issue letter</button></div>
  <div className="card p-0 overflow-x-auto"><table className="w-full text-sm"><tbody>{list.map(l=><tr key={l.id} className="border-t first:border-0 dark:border-[#1e3238]"><td className="p-3 font-mono text-xs">{l.no}</td><td>{l.kind}</td><td>{l.who}</td><td className="text-xs text-slate-500">by {l.by}</td><td><span className={`rounded-full px-2 text-xs ${l.status==="Issued"?"bg-green-100 text-green-800":"bg-red-100 text-red-800"}`}>{l.status}</span></td>
   <td className="space-x-1 p-2">{l.status==="Issued"&&<><button className="btn2" onClick={()=>{const w=prompt("Reason to cancel?");if(w)setRows(rows.map(x=>x.id===l.id?{...x,status:"Cancelled",why:w}:x))}}>Cancel</button><button className="btn2" onClick={()=>{setRows(rows.map(x=>x.id===l.id?{...x,status:"Cancelled",why:"Reissued"}:x));issue(l.who,l.kind)}}>Reissue</button></>}</td></tr>)}{!list.length&&<tr><td className="p-3 text-slate-500">No letters yet.</td></tr>}</tbody></table></div></div>}
