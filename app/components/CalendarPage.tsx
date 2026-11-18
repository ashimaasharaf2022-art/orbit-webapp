"use client";
import {useState} from "react";
import {getCalendar} from "../actions/overview";
import {Status,useDb} from "./useDb";
const KIND:Record<string,string>={Holidays:"bg-green-500",Meetings:"bg-purple-500",Sessions:"bg-blue-500",Leave:"bg-slate-500",Deadlines:"bg-red-500"};
export default function CalendarPage(){
 const [off,setOff]=useState<string[]>([]);const [m,setM]=useState(0);
 const base=new Date();base.setDate(1);base.setMonth(base.getMonth()+m);const y=base.getFullYear(),mo=base.getMonth(),days=new Date(y,mo+1,0).getDate(),pad=base.getDay();
 const {data,loading,error}=useDb(()=>getCalendar({year:y,month:mo+1}),{year:y,month:mo+1,events:[] as {date:string;kind:string;text:string}[]},[y,mo]);
 const iso=(d:number)=>`${y}-${String(mo+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`,today=new Date().toISOString().slice(0,10);const shown=data.events.filter(e=>!off.includes(e.kind));
 return <div className="space-y-3"><div className="flex items-center justify-between"><h1 className="text-2xl font-semibold">{base.toLocaleString("en-IN",{month:"long",year:"numeric"})}</h1><div className="flex gap-1"><button className="btn2" onClick={()=>setM(m-1)}>←</button><button className="btn2" onClick={()=>setM(0)}>Today</button><button className="btn2" onClick={()=>setM(m+1)}>→</button></div></div><Status loading={loading} error={error}/>
  <div className="flex flex-wrap gap-1">{Object.keys(KIND).map(k=><button key={k} onClick={()=>setOff(off.includes(k)?off.filter(x=>x!==k):[...off,k])} className={`flex items-center gap-1 rounded-full border px-3 py-1 text-xs ${off.includes(k)?"opacity-40":""}`}><span className={`h-2 w-2 rounded-full ${KIND[k]}`}/>{k}</button>)}</div>
  <div className="grid grid-cols-7 gap-1 text-xs">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=><div key={d} className="px-1 text-slate-500">{d}</div>)}{Array(pad).fill(0).map((_,i)=><div key={"p"+i}/>)}
   {Array.from({length:days},(_,i)=>iso(i+1)).map(d=><div key={d} className={`card min-h-20 !p-1.5 ${d===today?"!border-[#1F6CB4]":""}`}><div className="font-medium">{Number(d.slice(8))}</div>{shown.filter(e=>e.date===d).map((e,i)=><div key={i} className="flex items-start gap-1"><span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${KIND[e.kind]}`}/><span className="leading-tight">{e.text}</span></div>)}</div>)}</div></div>}
