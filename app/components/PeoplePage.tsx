"use client";
import {useEffect,useState} from "react";
import {STAFF,Staff,gross,inr} from "./staffData";
type Role="owner"|"admin"|"hr"|"employee";
export default function PeoplePage({role,company,user}:{role:Role;company:string;user:string}){
 const [extra,setExtra]=useState<Staff[]>([]);const [sel,setSel]=useState<string|null>(null);const [q,setQ]=useState("");const [msg,setMsg]=useState("");const [n,setN]=useState({name:"",dept:"",title:""});
 useEffect(()=>{try{const x=localStorage.getItem("orbit-people");if(x)setExtra(JSON.parse(x))}catch{}},[]);
 const save=(a:Staff[])=>{setExtra(a);localStorage.setItem("orbit-people",JSON.stringify(a))};
 const admin=role==="owner"||role==="admin";
 const list=[...STAFF,...extra].filter(s=>s.company===company&&(s.name+s.dept+s.title).toLowerCase().includes(q.toLowerCase()));const p=list.find(s=>s.id===sel);
 const salaryOk=(s:Staff)=>admin||s.name===user; // salary private: admins and the employee only
 const add=()=>{if(!n.name)return;save([...extra,{id:`${company.toUpperCase()}${String(900+extra.length)}`,company,name:n.name,dept:n.dept||"—",title:n.title||"—",manager:"—",joined:"2026-11-05",basic:0,hra:0,special:0,pan:"—",bank:"—"}]);setN({name:"",dept:"",title:""});setMsg("Employee record created. Create a login in Admin > Users.")};
 const inp="rounded-full border px-3 py-1.5 text-sm dark:bg-[#132126]";
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">People</h1><p className="text-sm text-slate-500">Employee records. {role==="hr"?"HR sees ID, PAN, education and resume. No salary.":"Admins see salary and every document."}</p></div>
  {msg&&<div className="card !bg-[#EAF3FB] text-sm text-[#225FAD]">{msg}</div>}
  <div className="card grid gap-2 sm:grid-cols-5"><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search" className={inp}/><input value={n.name} onChange={e=>setN({...n,name:e.target.value})} placeholder="New name" className={inp}/><input value={n.dept} onChange={e=>setN({...n,dept:e.target.value})} placeholder="Department" className={inp}/><input value={n.title} onChange={e=>setN({...n,title:e.target.value})} placeholder="Designation" className={inp}/><button className="btn" onClick={add}>Add employee</button></div>
  <div className="grid gap-3 lg:grid-cols-[1.2fr_1fr]"><div className="card p-0"><table className="w-full text-sm"><thead><tr className="text-left text-xs text-slate-500"><th className="p-3">Code</th><th>Name</th><th>Department</th><th>Reports to</th></tr></thead><tbody>
   {list.map(s=><tr key={s.id} onClick={()=>setSel(s.id)} className={`cursor-pointer border-t dark:border-[#1e3238] ${sel===s.id?"bg-[#EAF3FB] dark:bg-[#173F70]":""}`}><td className="p-3">{s.id}</td><td>{s.name}</td><td>{s.dept}</td><td>{s.manager}</td></tr>)}</tbody></table></div>
  {p?<div className="card space-y-2 text-sm"><h2 className="text-lg font-semibold">{p.name}</h2><div className="text-slate-500">{p.title} · joined {p.joined}</div><div>PAN {p.pan}</div>
   <div><b>Documents:</b> {admin?"ID, PAN, education, resume, offer letter, bank":"ID, PAN, education, resume"}</div>
   {salaryOk(p)?<div className="rounded-xl bg-[#F4F8F8] p-3 dark:bg-[#0C1517]"><div className="font-medium">Salary structure</div>Basic {inr(p.basic)} · HRA {inr(p.hra)} · Special {inr(p.special)}<div className="font-semibold">Gross {inr(gross(p))} / month</div></div>:<div className="rounded-xl bg-amber-50 p-3 text-amber-900">Salary is private. Only admins and the employee can see it.</div>}
   {p.name==="Anjali Menon"&&role!=="owner"&&<div className="text-xs text-slate-500">Owner login is locked for admins.</div>}</div>:<div className="card text-sm text-slate-500">Pick an employee.</div>}</div></div>}
