"use client";
import {useState} from "react";
import {checklistTeamStatus,createChecklist,listChecklists,tickItem,untickItem} from "../actions/work";
import {Status,useAct,useDb} from "./useDb";
import {Msg,inp} from "./useLS";
import {FilePicker} from "./ui";
export default function ChecklistsPage({role}:{role:string;company?:string;user?:string}){
 const admin=role==="owner"||role==="admin";const {data,loading,error,reload}=useDb(listChecklists,[] as {id:string;title:string;frequency:string;photoRequired:boolean;dueToday:boolean;items:{id:string;text:string;done:boolean;note:string;photoName:string}[]}[]);
 const team=useDb(()=>admin?checklistTeamStatus():Promise.resolve({ok:true as const,data:[] as {name:string;ticks:number}[]}),[] as {name:string;ticks:number}[],[admin]);
 const [msg,setMsg]=useState("");const act=useAct(async()=>{await reload();await team.reload()},setMsg);const [note,setNote]=useState<Record<string,string>>({});const [n,setN]=useState({title:"",items:"",photo:false});
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">Checklists</h1><p className="text-sm text-slate-500">Tick with a note or photo. Daily ones skip weekly offs, holidays and leave.</p></div><Msg m={msg}/><Status loading={loading} error={error}/>
  {admin&&<div className="card grid gap-2 sm:grid-cols-4"><input value={n.title} onChange={e=>setN({...n,title:e.target.value})} placeholder="New checklist" className={inp}/><input value={n.items} onChange={e=>setN({...n,items:e.target.value})} placeholder="Items, separated by ;" className={inp}/><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={n.photo} onChange={e=>setN({...n,photo:e.target.checked})}/>Photo required</label>
   <button className="btn" onClick={async()=>{if(await act(createChecklist({title:n.title,items:n.items.split(";").map(x=>x.trim()).filter(Boolean),photoRequired:n.photo}),"Checklist created."))setN({title:"",items:"",photo:false})}}>Create</button></div>}
  {data.map(c=><div key={c.id} className="card space-y-1"><div className="flex justify-between"><b>{c.title}</b><span className="text-xs text-slate-500">{c.frequency.replace("_"," ").toLowerCase()}{c.photoRequired&&" · photo required"}{!c.dueToday&&" · not due today"}</span></div>
   {c.items.map(it=><div key={it.id} className="flex flex-wrap items-center gap-2 text-sm"><input type="checkbox" checked={it.done} disabled={!c.dueToday||(c.photoRequired&&!it.done)} onChange={()=>it.done?act(untickItem({itemId:it.id})):act(tickItem({itemId:it.id,note:note[it.id]}))}/><span className="flex-1">{it.text}</span>
    {!it.done&&c.dueToday&&<><input value={note[it.id]??""} onChange={e=>setNote({...note,[it.id]:e.target.value})} placeholder="Note" className={`${inp} w-32`}/>{c.photoRequired&&<FilePicker accept="image/*" label="Upload photo" fileName="Photo needed to tick" onPick={f=>act(tickItem({itemId:it.id,note:note[it.id],photoName:f[0].name}))}/>}</>}{it.done&&<span className="text-xs text-green-700">{it.note||"done"} {it.photoName&&`· ${it.photoName}`}</span>}</div>)}</div>)}
  {admin&&team.data.length>0&&<div className="card text-sm"><b>Team today:</b> {team.data.map(t=>`${t.name} ${t.ticks}`).join(" · ")}</div>}</div>}
