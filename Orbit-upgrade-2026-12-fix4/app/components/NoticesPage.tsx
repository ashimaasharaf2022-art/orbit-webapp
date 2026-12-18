"use client";
import {useState} from "react";
import {ackNotice,listNotices,pinNotice,postNotice} from "../actions/overview";
import {Status,useAct,useDb} from "./useDb";
import {Msg,inp} from "./useLS";
export default function NoticesPage({role}:{role:string;company?:string;user?:string}){
 const {data:list,loading,error,reload}=useDb(listNotices,[]);const [msg,setMsg]=useState("");const act=useAct(reload,setMsg);const [f,setF]=useState({title:"",body:"",ack:false});const post=role!=="employee";
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">Notice board</h1><p className="text-sm text-slate-500">{post?"You can post, pin and see who has read.":"Read and acknowledge notices."}</p></div><Msg m={msg}/><Status loading={loading} error={error}/>
  {post&&<div className="card grid gap-2 sm:grid-cols-4"><input value={f.title} onChange={e=>setF({...f,title:e.target.value})} placeholder="Title" className={inp}/><input value={f.body} onChange={e=>setF({...f,body:e.target.value})} placeholder="Message" className={inp}/><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.ack} onChange={e=>setF({...f,ack:e.target.checked})}/>Ask to acknowledge</label>
   <button className="btn" onClick={async()=>{if(await act(postNotice({title:f.title,body:f.body,requiresAck:f.ack}),"Posted."))setF({title:"",body:"",ack:false})}}>Post</button></div>}
  {list.map(n=><div key={n.id} className="card space-y-1"><div className="flex items-center justify-between"><div className="font-medium">{n.pinned&&<span className="mr-1 rounded bg-[#EAF3FB] px-1 text-[10px] text-[#225FAD]">PINNED</span>}{n.title}</div>{post&&<button className="btn2" onClick={()=>act(pinNotice({id:n.id}))}>{n.pinned?"Unpin":"Pin"}</button>}</div>
   <div className="text-sm text-slate-500">{n.body}</div><div className="text-xs text-slate-400">By {n.byName}</div>
   {n.requiresAck&&(n.acked?<div className="text-xs text-green-700">You acknowledged this.</div>:<button className="btn" onClick={()=>act(ackNotice({id:n.id}))}>Acknowledge</button>)}
   {post&&n.requiresAck&&<div className="text-xs text-slate-500">Read by {n.ackCount}: {n.ackNames.join(", ")||"nobody yet"}</div>}</div>)}
  {!loading&&!list.length&&<div className="card text-sm text-slate-500">No notices.</div>}</div>}
