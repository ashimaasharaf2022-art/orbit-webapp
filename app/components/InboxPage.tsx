"use client";
import {inboxItems,markInboxRead} from "../actions/overview";
import {Status,useDb} from "./useDb";
export default function Inbox({go}:{role?:string;company?:string;user?:string;go:(k:string)=>void}){
 const {data:items,loading,error,reload}=useDb(inboxItems,[]);
 return <div className="space-y-3"><div className="flex items-end justify-between"><div><h1 className="text-2xl font-semibold">Inbox</h1><p className="text-sm text-slate-500">Things that need you: decisions, notices, meeting invites, follow-ups and thank-yous.</p></div><button className="btn2" onClick={async()=>{await markInboxRead({ids:items.map(i=>i.id)});reload()}}>Mark all read</button></div><Status loading={loading} error={error}/>
  {items.map(i=><button key={i.id} onClick={async()=>{await markInboxRead({ids:[i.id]});go(i.go)}} className="card flex w-full items-center text-left text-sm"><span className={i.read?"text-slate-500":"font-medium"}>{!i.read&&<span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#EA6B25]"/>}{i.text}</span></button>)}
  {!loading&&!items.length&&<div className="card text-sm text-slate-500">Nothing new.</div>}</div>}
