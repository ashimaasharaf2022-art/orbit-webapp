"use client";
import {useState} from "react";
import {changePasswordAction,endSessionAction,mySessionsAction} from "../actions/auth";
import {Status,useAct,useDb} from "./useDb";
import {Msg,inp} from "./useLS";
export default function AccountPage({name,email,roleTitle,companyName,dark,setDark}:{name:string;email:string;roleTitle:string;companyName:string;dark:boolean;setDark:(d:boolean)=>void}){
 const dev=useDb(mySessionsAction,[] as {id:string;device:string;lastSeen:string;current:boolean}[]);const [msg,setMsg]=useState("");const act=useAct(dev.reload,setMsg);const [f,setF]=useState({current:"",next:"",again:""});
 const save=async()=>{if(f.next!==f.again){setMsg("The two new passwords do not match.");return}const r=await act(changePasswordAction({current:f.current,next:f.next}),"Password changed. Your other devices were signed out.");if(r)setF({current:"",next:"",again:""})};
 return <div className="space-y-3"><h1 className="text-2xl font-semibold">My account</h1><Msg m={msg}/>
  <div className="card text-sm"><b>{name}</b> · {email}<div className="text-slate-500">{roleTitle} · {companyName}</div></div>
  <div className="card space-y-2"><div className="font-medium">Change password</div><div className="grid gap-2 sm:grid-cols-4"><input type="password" value={f.current} onChange={e=>setF({...f,current:e.target.value})} placeholder="Current password" className={inp}/><input type="password" value={f.next} onChange={e=>setF({...f,next:e.target.value})} placeholder="New password" className={inp}/><input type="password" value={f.again} onChange={e=>setF({...f,again:e.target.value})} placeholder="Repeat new" className={inp}/><button className="btn" onClick={save}>Save</button></div></div>
  <div className="card flex items-center gap-2"><span className="font-medium">Appearance</span><button className={dark?"btn2":"btn"} onClick={()=>setDark(false)}>Light</button><button className={dark?"btn":"btn2"} onClick={()=>setDark(true)}>Dark</button></div>
  <div className="card space-y-1"><div className="font-medium">Signed-in devices</div><Status loading={dev.loading} error={dev.error}/>{dev.data.map(d=><div key={d.id} className="flex items-center justify-between text-sm"><span>{d.current?"This device · ":""}{d.device.slice(0,70)} <span className="text-xs text-slate-400">last seen {new Date(d.lastSeen).toLocaleString("en-IN")}</span></span>{!d.current&&<button className="btn2" onClick={()=>act(endSessionAction({id:d.id}),"Device signed out")}>End session</button>}</div>)}</div></div>}
