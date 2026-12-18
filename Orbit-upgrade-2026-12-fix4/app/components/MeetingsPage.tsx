"use client";
import {useState} from "react";
import {getPeople} from "../actions/auth";
import {createMeeting,listMeetings,respondMeeting,saveMeetingNotes} from "../actions/teamwork";
import {Status,useAct,useDb} from "./useDb";
import {Msg,inp} from "./useLS";
import Time12Input,{formatTime12} from "./Time12Input";
import {PeoplePicker} from "./ui";
const todayStr=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
type M={id:string;title:string;date:string;time:string;link:string;agenda:string;notes:string;organiserName:string;invitees:{id:string;name:string;response:string}[];myResponse:string|null};
export default function MeetingsPage(){
 const {data:rows,loading,error,reload}=useDb<M[]>(listMeetings,[]);const {data:people}=useDb(getPeople,[] as {id:string;name:string;role:string;isMe:boolean}[]);const [msg,setMsg]=useState("");const act=useAct(reload,setMsg);const [f,setF]=useState({title:"",date:todayStr(),time:"10:00",link:"",agenda:""});const [who,setWho]=useState<string[]>([]);
 const ics=(m:M)=>{const d=m.date.replace(/-/g,"")+"T"+m.time.replace(":","")+"00";const t=`BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nSUMMARY:${m.title}\nDTSTART:${d}\nDESCRIPTION:${m.link}\nEND:VEVENT\nEND:VCALENDAR`;const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([t],{type:"text/calendar"}));a.download=m.title+".ics";a.click()};
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">Meetings</h1><p className="text-sm text-slate-500">Orbit does not run the call. Paste a Meet, Zoom or Teams link. Pick the people to invite. They get an Inbox alert and a Calendar entry. You are the organiser, so you are not in the list.</p></div><Msg m={msg}/><Status loading={loading} error={error}/>
  <div className="card space-y-2"><div className="grid gap-2 sm:grid-cols-4"><input value={f.title} onChange={e=>setF({...f,title:e.target.value})} placeholder="Title" className={inp}/><input type="date" value={f.date} onChange={e=>setF({...f,date:e.target.value})} className={inp}/><Time12Input value={f.time} onChange={time=>setF({...f,time})}/><input value={f.link} onChange={e=>setF({...f,link:e.target.value})} placeholder="Meet / Zoom / Teams link" className={inp}/></div>
   <input value={f.agenda} onChange={e=>setF({...f,agenda:e.target.value})} placeholder="Agenda" className={`${inp} w-full`}/><PeoplePicker people={people} value={who} onChange={setWho} excludeMe showRole label="Invite people" placeholder="Search staff to invite…"/>
   <button className="btn" onClick={async()=>{if(await act(createMeeting({title:f.title,date:f.date,time:f.time,link:f.link,agenda:f.agenda,inviteeIds:who}),"Meeting set up. Invitees notified.")){setWho([]);setF({...f,title:"",agenda:""})}}}>Schedule meeting</button></div>
  {rows.map(m=><div key={m.id} className="card space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><div><div className="font-medium">{m.title}</div><div className="text-xs text-slate-500">{new Date(m.date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})} · {formatTime12(m.time)} · organiser {m.organiserName}</div></div><div className="flex gap-2">{m.link&&<a href={m.link} target="_blank" rel="noreferrer" className="btn">Join link</a>}<button className="btn2" onClick={()=>ics(m)}>.ics</button></div></div>
   <div className="whitespace-pre-line text-sm text-slate-500">{m.agenda}</div><div className="flex flex-wrap gap-2 text-xs">{m.invitees.map(i=><span key={i.id} className="rounded-full bg-slate-100 px-2 py-0.5 dark:bg-slate-700">{i.name}: {i.response.toLowerCase()}</span>)}</div>
   {m.myResponse&&<div className="flex gap-1 text-xs">Your reply:{["YES","MAYBE","NO"].map(r=><button key={r} className={m.myResponse===r?"btn":"btn2"} onClick={()=>act(respondMeeting({meetingId:m.id,response:r}))}>{r.toLowerCase()}</button>)}</div>}
   <textarea defaultValue={m.notes} onBlur={e=>{if(e.target.value!==m.notes)act(saveMeetingNotes({meetingId:m.id,notes:e.target.value}),"Notes saved")}} placeholder="Shared notes" className="w-full rounded-xl border p-2 text-sm dark:bg-[#132126]"/></div>)}
  {!loading&&!rows.length&&<div className="card text-sm text-slate-500">No meetings.</div>}</div>}
