"use client";
import {useEffect,useState} from "react";
type Role="owner"|"admin"|"hr"|"employee";
type C={id:number;company:string;name:string;job:string;stage:number;expected:number;rejected?:boolean};
const ST=["Applied","Screening","Interview","Offer","Hired"];
const JOBS=[{t:"Robotics trainer",range:"₹25,000–35,000 / month",open:1},{t:"Software developer",range:"₹30,000–45,000 / month",open:1}];
const inr=(n:number)=>"₹"+n.toLocaleString("en-IN");
const SEED:C[]=[{id:1,company:"ebg",name:"Abhijith Suresh",job:"Robotics trainer",stage:2,expected:32000},{id:2,company:"ebg",name:"Meera Das",job:"Robotics trainer",stage:1,expected:28000},{id:3,company:"ebg",name:"Jeffin Paul",job:"Software developer",stage:0,expected:40000},{id:4,company:"ebk",name:"Asha Nair",job:"Robotics trainer",stage:0,expected:26000}];
export default function RecruitmentPage({role,company}:{role:Role;company:string;user:string}){
 const [rows,setRows]=useState<C[]>(SEED);const [ready,setReady]=useState(false);const [msg,setMsg]=useState("");const [n,setN]=useState({name:"",job:JOBS[0].t,expected:""});
 useEffect(()=>{try{const x=localStorage.getItem("orbit-recruit");if(x)setRows(JSON.parse(x))}catch{}setReady(true)},[]);
 useEffect(()=>{if(ready)localStorage.setItem("orbit-recruit",JSON.stringify(rows))},[rows,ready]);
 const admin=role==="owner"||role==="admin",list=rows.filter(r=>r.company===company);
 const move=(c:C,to:number)=>{if((ST[to]==="Offer"||ST[to]==="Hired")&&!admin)return setMsg("Offers and hiring are admin-only. HR can screen and interview.");
  setRows(rows.map(x=>x.id===c.id?{...x,stage:to}:x));setMsg(ST[to]==="Hired"?`${c.name} hired. Moved into Onboarding.`:`${c.name} → ${ST[to]}`)};
 const inp="rounded-full border px-3 py-1.5 text-sm dark:bg-[#132126]";
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">Recruitment</h1><p className="text-sm text-slate-500">Recruiters see expected salary and the advertised range, never staff pay. Rejected applicants are deleted after 12 months.</p></div>
  <div className="grid gap-3 sm:grid-cols-2">{JOBS.map(j=><div key={j.t} className="card"><div className="font-medium">{j.t}</div><div className="text-xs text-slate-500">Advertised {j.range} · {j.open} open</div></div>)}</div>
  {msg&&<div className="card !bg-[#EAF3FB] text-sm text-[#225FAD]">{msg}</div>}
  <div className="card grid gap-2 sm:grid-cols-4"><input value={n.name} onChange={e=>setN({...n,name:e.target.value})} placeholder="Candidate name" className={inp}/><select value={n.job} onChange={e=>setN({...n,job:e.target.value})} className={inp}>{JOBS.map(j=><option key={j.t}>{j.t}</option>)}</select>
   <input type="number" value={n.expected} onChange={e=>setN({...n,expected:e.target.value})} placeholder="Expected salary ₹" className={inp}/><button className="btn" onClick={()=>{if(!n.name)return;setRows([...rows,{id:Date.now(),company,name:n.name,job:n.job,stage:0,expected:Number(n.expected)||0}]);setN({...n,name:"",expected:""})}}>Add candidate</button></div>
  <div className="flex gap-3 overflow-x-auto pb-2">{ST.map((s,i)=>{const c=list.filter(x=>x.stage===i&&!x.rejected);return <div key={s} className="w-60 shrink-0 space-y-2"><div className="text-sm font-medium">{s} <span className="text-slate-500">{c.length}</span>{(s==="Offer"||s==="Hired")&&<span className="ml-1 text-[10px] text-amber-700">admin only</span>}</div>
   {c.map(x=><div key={x.id} className="card space-y-1 !p-3"><div className="text-sm font-medium">{x.name}</div><div className="text-xs text-slate-500">{x.job} · expects {inr(x.expected)}</div>
    <div className="flex gap-1">{i<ST.length-1&&<button className="btn2" onClick={()=>move(x,i+1)}>→ {ST[i+1]}</button>}{i<4&&<button className="btn2" onClick={()=>{if(confirm(`Reject ${x.name}?`)){setRows(rows.map(y=>y.id===x.id?{...y,rejected:true}:y));setMsg("Rejected. Kept 12 months, then deleted.")}}}>Reject</button>}</div></div>)}</div>})}</div></div>}
