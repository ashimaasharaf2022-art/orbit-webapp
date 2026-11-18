"use client";
import {useEffect,useState} from "react";
import {getPeople} from "../actions/auth";
import {createGroup,listConversations,listMessages,openDirect,sendMessage} from "../actions/teamwork";
import {Status,useAct,useDb} from "./useDb";
import {inp} from "./useLS";
type Msg={id:string;fromName:string;body:string;mine:boolean};
export default function MessagesPage(){
 const cv=useDb(listConversations,[] as {id:string;kind:string;title:string;last:string;memberCount:number}[]);const {data:people}=useDb(getPeople,[] as {id:string;name:string}[]);
 const [sel,setSel]=useState<string|null>(null);const [msgs,setMsgs]=useState<Msg[]>([]);const [err,setErr]=useState("");const [t,setT]=useState("");const [to,setTo]=useState("");const [gname,setGname]=useState("");const [gm,setGm]=useState<string[]>([]);
 const load=async(id:string)=>{const r=await listMessages({conversationId:id});if(r.ok){setMsgs(r.data);setErr("")}else setErr(r.error)};
 useEffect(()=>{if(!sel)return;load(sel);const i=setInterval(()=>{if(!document.hidden)load(sel)},5000);return()=>clearInterval(i)},[sel]);
 const act=useAct(cv.reload,setErr);
 const send=async()=>{if(!sel||!t.trim())return;const r=await sendMessage({conversationId:sel,body:t});if(!r.ok){setErr(r.error);return}setT("");load(sel);cv.reload()};
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">Messages</h1><p className="text-sm text-slate-500">Only people in a conversation can read it. Admins and the owner cannot.</p></div><Status loading={cv.loading} error={cv.error||err}/>
  <div className="grid gap-3 md:grid-cols-[280px_1fr]"><div className="card space-y-2"><div className="flex gap-1"><select value={to} onChange={e=>setTo(e.target.value)} className={`${inp} min-w-0 flex-1`}><option value="">New chat with…</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><button className="btn2" onClick={async()=>{if(!to)return;const r=await act(openDirect({withId:to}));if(r){setSel(r.id);setTo("")}}}>Go</button></div>
   <details className="text-xs"><summary className="cursor-pointer text-slate-500">New group</summary><div className="mt-1 space-y-1"><input value={gname} onChange={e=>setGname(e.target.value)} placeholder="Group name" className={`${inp} w-full`}/><div className="flex flex-wrap gap-2">{people.map(p=><label key={p.id} className="flex items-center gap-1"><input type="checkbox" checked={gm.includes(p.id)} onChange={()=>setGm(gm.includes(p.id)?gm.filter(x=>x!==p.id):[...gm,p.id])}/>{p.name}</label>)}</div><button className="btn2" onClick={async()=>{const r=await act(createGroup({name:gname,memberIds:gm}));if(r){setSel(r.id);setGname("");setGm([])}}}>Create group</button></div></details>
   {cv.data.map(r=><button key={r.id} onClick={()=>setSel(r.id)} className={`block w-full rounded-lg px-2 py-1.5 text-left text-sm ${sel===r.id?"bg-[#EAF3FB] text-[#225FAD]":"hover:bg-slate-100 dark:hover:bg-slate-700"}`}>{r.title}<div className="truncate text-xs text-slate-500">{r.last}</div></button>)}{!cv.loading&&!cv.data.length&&<div className="text-sm text-slate-500">No conversations.</div>}</div>
  <div className="card flex min-h-[320px] flex-col">{sel?<><div className="flex-1 space-y-2">{msgs.map(m=><div key={m.id} className={`max-w-[75%] rounded-2xl px-3 py-1.5 text-sm ${m.mine?"ml-auto bg-[#1F6CB4] text-white":"bg-slate-100 dark:bg-slate-700"}`}><div className="text-[10px] opacity-70">{m.fromName}</div>{m.body}</div>)}</div>
   <div className="mt-3 flex gap-2"><input value={t} onChange={e=>setT(e.target.value)} onKeyDown={e=>e.key==="Enter"&&send()} placeholder="Message" className={`${inp} flex-1`}/><button className="btn" onClick={send}>Send</button></div></>:<div className="m-auto text-sm text-slate-500">Pick a conversation.</div>}</div></div></div>}
