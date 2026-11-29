"use client";
import {useState} from "react";
import {getPeople} from "../actions/auth";
import {listRecognition,thank,toggleSpotlight} from "../actions/overview";
import {Status,useAct,useDb} from "./useDb";
import {Msg,inp} from "./useLS";
type CompanyValue = "Teamwork" | "Ownership" | "Learning" | "Care";

export default function RecognitionPage(){
 const {data,loading,error,reload}=useDb(listRecognition,{values:[] as CompanyValue[],canSpotlight:false,items:[] as {id:string;fromName:string;toName:string;value:string;message:string;spotlight:boolean;badge:string;date:string}[]});
 const {data:people}=useDb(getPeople,[] as {id:string;name:string}[]);const [msg,setMsg]=useState("");const act=useAct(reload,setMsg);const [f,setF]=useState({toId:"",value:"",message:""});
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">Recognition</h1><p className="text-sm text-slate-500">Thank a colleague with a company value. No points, prizes or money.</p></div><Msg m={msg}/><Status loading={loading} error={error}/>
  <div className="card grid gap-2 sm:grid-cols-4"><select value={f.toId} onChange={e=>setF({...f,toId:e.target.value})} className={inp}><option value="">Thank…</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><select value={f.value||data.values[0]||""} onChange={e=>setF({...f,value:e.target.value})} className={inp}>{data.values.map(v=><option key={v}>{v}</option>)}</select><input value={f.message} onChange={e=>setF({...f,message:e.target.value})} placeholder="Short message" className={inp}/>
   <button className="btn" onClick={async()=>{if(await act(thank({toId:f.toId,value:f.value||data.values[0],message:f.message}),"Thank-you sent."))setF({toId:"",value:"",message:""})}}>Thank someone</button></div>
  {data.items.map(r=><div key={r.id} className={`card flex items-center justify-between gap-2 ${r.spotlight?"!border-[#1F6CB4]":""}`}><div><div className="text-sm font-medium">{r.spotlight&&"★ "}{r.toName} · {r.value}</div><div className="text-sm text-slate-500">“{r.message}”</div><div className="text-xs text-slate-400">From {r.fromName} · {r.date}{r.badge&&` · badge: ${r.badge}`}</div></div>
   {data.canSpotlight&&<button className="btn2" onClick={()=>act(toggleSpotlight({id:r.id}))}>{r.spotlight?"Remove spotlight":"Spotlight 30 days"}</button>}</div>)}</div>}
