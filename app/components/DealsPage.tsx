"use client";
import {useState} from "react";
import {createDeal,deleteDeal,listDeals,moveDeal} from "../actions/crm";
import {Status,useAct,useDb} from "./useDb";
import {Msg,inp} from "./useLS";
const ST=["PROSPECT","DEMO","PROPOSAL","NEGOTIATION","WON","LOST"];const label=(s:string)=>s[0]+s.slice(1).toLowerCase();
const inr=(n:number)=>"₹"+n.toLocaleString("en-IN");
export default function DealsPage({role}:{role:string;company?:string;user?:string}){
 const {data:rows,loading,error,reload}=useDb(listDeals,[]);const [msg,setMsg]=useState("");const act=useAct(reload,setMsg);const [mineOnly,setMine]=useState(false);const [n,setN]=useState({name:"",org:"",value:""});const admin=role==="owner"||role==="admin";
 const list=rows;const open=list.filter(d=>!["WON","LOST"].includes(d.stage)).reduce((a,d)=>a+d.value,0);
 return <div className="space-y-3"><div className="flex flex-wrap items-end justify-between gap-2"><div><h1 className="text-2xl font-semibold">Deal pipeline</h1><p className="text-sm text-slate-500">Everyone can see deals. Move: deal owner, manager, admin. Delete: admin only.</p></div>
   <div className="flex items-center gap-2 text-sm"><span className="card !py-1.5">Open pipeline <b>{inr(open)}</b></span><button className={`rounded-full px-3 py-1.5 ${mineOnly?"bg-[#1F6CB4] text-white":"bg-white dark:bg-[#132126]"}`} onClick={()=>setMine(!mineOnly)}>Only editable by me</button></div></div><Msg m={msg}/><Status loading={loading} error={error}/>
  <div className="card grid gap-2 sm:grid-cols-4">{(["name","org","value"] as const).map(k=><input key={k} value={n[k]} onChange={e=>setN({...n,[k]:e.target.value})} placeholder={k==="org"?"Institution":k==="value"?"Value ₹":"Deal name"} className={inp}/>)}<button className="btn" onClick={async()=>{if(await act(createDeal({name:n.name,institutionName:n.org,value:n.value}),"Deal added"))setN({name:"",org:"",value:""})}}>Add deal</button></div>
  <div className="flex gap-3 overflow-x-auto pb-2">{ST.map(s=>{const c=list.filter(d=>d.stage===s&&(!mineOnly||d.canEdit));return <div key={s} className="w-64 shrink-0 space-y-2"><div className="flex justify-between text-sm font-medium"><span>{label(s)}</span><span className="text-slate-500">{c.length} · {inr(c.reduce((a,d)=>a+d.value,0))}</span></div>
   {c.map(d=><div key={d.id} className="card space-y-1 !p-3"><div className="text-sm font-medium">{d.name}</div><div className="text-xs text-slate-500">{d.institution}</div><div className="font-semibold">{inr(d.value)}</div><div className="text-xs text-slate-500">{d.ownerName||"No owner (open to all)"}</div>
    <div className="flex gap-1"><select disabled={!d.canEdit} value={d.stage} onChange={async e=>{const r=await act(moveDeal({id:d.id,stage:e.target.value}));if(r&&e.target.value==="WON")setMsg(`${d.name} won. Next: make invoice or start project.`)}} className="flex-1 rounded-full border px-2 py-1 text-xs disabled:opacity-40 dark:bg-[#132126]">{ST.map(x=><option key={x} value={x}>{label(x)}</option>)}</select>{admin&&<button className="btn2" onClick={()=>{if(confirm(`Delete deal "${d.name}"?`))act(deleteDeal({id:d.id}),"Deleted")}}>Delete</button>}</div>{!d.canEdit&&<div className="text-[11px] text-amber-700">View only</div>}</div>)}
   {!c.length&&<div className="rounded-2xl border border-dashed p-4 text-center text-xs text-slate-400 dark:border-[#1e3238]">No deals</div>}</div>})}</div></div>}
