"use client";
import {useState} from "react";
import {companiesOverview,createCompanyAction} from "../actions/auth";
import {Status,useAct,useDb} from "./useDb";
import {Msg,inp} from "./useLS";
export default function CompaniesPage({company,onSwitch}:{company:string;onSwitch:(id:string)=>void}){
 const {data:rows,loading,error,reload}=useDb(companiesOverview,[] as {id:string;name:string;prefix:string;code:string;people:number;openDeals:number;openLeads:number}[]);const [n,setN]=useState({name:"",prefix:""});const [msg,setMsg]=useState("");const act=useAct(reload,setMsg);
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">Companies</h1><p className="text-sm text-slate-500">Superadmin only. Companies are fully separate: own staff, records, settings and numbering. People join with the company code.</p></div><Msg m={msg}/><Status loading={loading} error={error}/>
  <div className="grid gap-3 md:grid-cols-2">{rows.map(c=><div key={c.id} className="card space-y-2"><div className="flex items-center justify-between"><div className="font-medium">{c.name}</div><button className="btn2" disabled={company===c.id} onClick={()=>onSwitch(c.id)}>{company===c.id?"Open":"Switch"}</button></div>
   <div className="grid grid-cols-3 text-sm"><div><div className="text-xs text-slate-500">People</div>{c.people}</div><div><div className="text-xs text-slate-500">Open deals</div>{c.openDeals}</div><div><div className="text-xs text-slate-500">Open leads</div>{c.openLeads}</div></div><div className="text-xs text-slate-500">Prefix {c.prefix} · join code <b>{c.code}</b></div></div>)}</div>
  <div className="card grid gap-2 sm:grid-cols-3"><input value={n.name} onChange={e=>setN({...n,name:e.target.value})} placeholder="Company name" className={inp}/><input value={n.prefix} onChange={e=>setN({...n,prefix:e.target.value})} placeholder="Document prefix e.g. EBK" className={inp}/><button className="btn" onClick={async()=>{if(await act(createCompanyAction(n),`${n.name} added with default leave types. Numbers start at ${n.prefix.toUpperCase()}/…/001.`))setN({name:"",prefix:""})}}>Add a company</button></div></div>}
