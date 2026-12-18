"use client";
import {useState} from "react";
import {pendingApprovals} from "../actions/work";
import {Status,useDb} from "./useDb";
export default function ApprovalsPage({role,go}:{role:string;company?:string;user?:string;go:(k:string)=>void}){
 const {data:items,loading,error}=useDb(pendingApprovals,[]);const kinds=["All",...new Set(items.map(i=>i.kind))];const [kind,setKind]=useState("All");const shown=items.filter(i=>kind==="All"||i.kind===kind);
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">Approvals</h1><p className="text-sm text-slate-500">One inbox for everything waiting for a decision. {role==="hr"?"HR sees leave only. ":""}Open an item to decide. The rule that nobody approves their own request is enforced by the server.</p></div><Status loading={loading} error={error}/>
  <div className="flex gap-1 overflow-x-auto">{kinds.map(k=><button key={k} onClick={()=>setKind(k)} className={`whitespace-nowrap rounded-full px-3 py-1 text-xs ${kind===k?"bg-[#1F6CB4] text-white":"bg-white dark:bg-[#132126]"}`}>{k}</button>)}</div>
  {shown.map((i,n)=><div key={n} className="card flex flex-wrap items-center justify-between gap-2"><div><div className="text-xs text-slate-500">{i.kind}</div><div className="font-medium">{i.title}</div><div className="text-xs text-slate-500">From {i.fromName}{i.own&&" (you). Someone else must decide."}</div></div><button className="btn" onClick={()=>go(i.go)}>Open</button></div>)}
  {!loading&&!shown.length&&<div className="card text-sm text-slate-500">Nothing waiting.</div>}</div>}
