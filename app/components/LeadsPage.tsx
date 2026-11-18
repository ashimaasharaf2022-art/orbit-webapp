"use client";
import {useState} from "react";
import {convertLead,createLead,deleteLead,listLeads,markLeadContacted} from "../actions/crm";
import {Status,useAct,useDb} from "./useDb";
import {Msg,inp} from "./useLS";
export default function LeadsPage({role}:{role:string;company?:string;user?:string}){
 const {data:rows,loading,error,reload}=useDb(listLeads,[]);const [msg,setMsg]=useState("");const act=useAct(reload,setMsg);const [n,setN]=useState({name:"",org:"",source:"Website"});const admin=role==="owner"||role==="admin";
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">Leads</h1><p className="text-sm text-slate-500">Everyone sees leads. Change or convert: lead owner, manager, admin. Delete: admin only.</p></div><Msg m={msg}/><Status loading={loading} error={error}/>
  <div className="card grid gap-2 sm:grid-cols-4"><input value={n.name} onChange={e=>setN({...n,name:e.target.value})} placeholder="Contact" className={inp}/><input value={n.org} onChange={e=>setN({...n,org:e.target.value})} placeholder="Institution" className={inp}/><select value={n.source} onChange={e=>setN({...n,source:e.target.value})} className={inp}>{["Website","Referral","Event","Call"].map(s=><option key={s}>{s}</option>)}</select>
   <button className="btn" onClick={async()=>{if(await act(createLead({contactName:n.name,institutionName:n.org,source:n.source}),"Lead added"))setN({name:"",org:"",source:"Website"})}}>Add lead</button></div>
  {rows.map(l=><div key={l.id} className="card flex flex-wrap items-center justify-between gap-2"><div><div className="font-medium">{l.institutionName}</div><div className="text-xs text-slate-500">{l.contactName} · {l.source} · {l.ownerName||"No owner (open)"} · {l.status.toLowerCase()}</div></div>
   <div className="flex gap-2">{l.status!=="CONVERTED"&&<button className="btn" disabled={!l.canEdit} onClick={()=>act(convertLead({id:l.id}),`Converted: institution, contact and deal created for ${l.institutionName}. See CRM > Deals.`)}>Convert</button>}{l.status==="NEW"&&<button className="btn2" disabled={!l.canEdit} onClick={()=>act(markLeadContacted({id:l.id}))}>Mark contacted</button>}{admin&&<button className="btn2" onClick={()=>{if(confirm("Delete lead?"))act(deleteLead({id:l.id}),"Deleted")}}>Delete</button>}</div></div>)}
  {!loading&&!rows.length&&<div className="card text-sm text-slate-500">No leads yet.</div>}</div>}
