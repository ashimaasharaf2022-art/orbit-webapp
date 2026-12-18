"use client";
import {useState} from "react";
import {getPeople} from "../actions/auth";
import {listInstitutions} from "../actions/crm";
import {deliveryReport} from "../actions/ops";
import {Status,useDb} from "./useDb";
import {formatTime12} from "./Time12Input";
import {Badge,Empty,Field,PageHeader,StatCard,field,fmtDate,fmtDateTime,human,type Data} from "./ui";
import {downloadSheet,sheetDate,sheetDateTime} from "./exportSheet";
import {downloadPdf} from "./pdfExport";

type Report=Data<typeof deliveryReport>;
type Session=Report["sessions"][number];
const pad=(n:number)=>String(n).padStart(2,"0");
const monthRange=(d=new Date())=>{const y=d.getFullYear(),m=d.getMonth();return {from:`${y}-${pad(m+1)}-01`,to:`${y}-${pad(m+1)}-${pad(new Date(y,m+1,0).getDate())}`}};
const STATUS_LABEL:Record<string,string>={SCHEDULED:"Scheduled",HELD:"Held",CANCELLED:"Cancelled",MISSED:"Missed"};
const statusTone=(s:Session)=>s.notLogged?"bad":s.status==="HELD"?"good":s.status==="CANCELLED"?"warn":s.status==="MISSED"?"bad":"info";
const statusText=(s:Session)=>s.notLogged?"Not logged":STATUS_LABEL[s.status]??human(s.status);

/** Full delivery report: every session with topic, notes and log time, plus trainer and institution summaries. */
export default function DeliveryReportPage(){
 const [f,setF]=useState({...monthRange(),trainerId:"",institutionId:"",status:""});
 const [q,setQ]=useState("");const [tab,setTab]=useState<"sessions"|"trainers"|"schools">("sessions");
 const {data:r,loading,error}=useDb(()=>deliveryReport({...f,status:f.status==='NOT_LOGGED'?'SCHEDULED':f.status}),null as Report|null,[f.from,f.to,f.trainerId,f.institutionId,f.status]);
 const {data:people}=useDb(getPeople,[] as {id:string;name:string}[]);const {data:orgs}=useDb(listInstitutions,[]);
 const shift=(months:number)=>{const d=new Date(f.from+"T00:00:00");d.setMonth(d.getMonth()+months);setF({...f,...monthRange(d)})};
 const rows=(r?.sessions??[]).filter(s=>{if(f.status==="NOT_LOGGED"&&!s.notLogged)return false;const t=q.trim().toLowerCase();return !t||`${s.institution} ${s.trainerName} ${s.topic} ${s.notes} ${s.city}`.toLowerCase().includes(t)});
 const t=r?.totals;
 const csv=()=>{if(!r)return;
  const sum=(list:Report["byTrainer"],who:string,linked:string)=>[[who,linked,"Total","Held","Cancelled","Missed","Not logged","Upcoming","Delivery %","Last held"],...list.map(x=>[x.name,x.linked.join(", "),x.total,x.held,x.cancelled,x.missed,x.notLogged,x.scheduled-x.notLogged,x.deliveryRate,sheetDate(x.lastHeld)])];
  downloadSheet(`delivery-report-${r.from}-to-${r.to}`,[
   {name:"Session log",rows:[["Date","Day","Time","Institution","City","Trainer","Programme","Status","Topic covered","Trainer notes","Logged at"],...rows.map(s=>[sheetDate(s.date),s.day,formatTime12(s.time),s.institution,s.city,s.trainerName,s.programme,statusText(s),s.topic,s.notes,sheetDateTime(s.loggedAt)])]},
   {name:"By trainer",rows:sum(r.byTrainer,"Trainer","Institutions")},
   {name:"By institution",rows:sum(r.bySchool,"Institution","Trainers")},
   {name:"Summary",rows:[["Item","Value"],["Period",`${sheetDate(r.from)} to ${sheetDate(r.to)}`],["Sessions",r.totals.total],["Held",r.totals.held],["Cancelled",r.totals.cancelled],["Missed",r.totals.missed],["Not logged",r.totals.notLogged],["Upcoming",r.totals.scheduled-r.totals.notLogged],["Delivery rate %",r.totals.deliveryRate]]}])};
 const pdf=()=>{if(!r)return;const tot=r.totals;
  downloadPdf(`delivery-report-${r.from}-to-${r.to}`,{title:"Delivery report",subtitle:`${sheetDate(r.from)} – ${sheetDate(r.to)}`,landscape:true,blocks:[
   {type:"kv",columns:2,rows:[["Sessions",tot.total],["Held",tot.held],["Cancelled",tot.cancelled],["Missed",tot.missed],["Not logged",tot.notLogged],["Delivery rate",`${tot.deliveryRate}%`]]},
   {type:"heading",text:"Session log"},
   {type:"table",columns:[{label:"Date",width:1},{label:"Time",width:0.8},{label:"Institution",width:1.6},{label:"Trainer",width:1.1},{label:"Status",width:0.9},{label:"Topic covered",width:1.6},{label:"Trainer notes",width:2}],rows:rows.map(s=>[`${sheetDate(s.date)} ${s.day}`,formatTime12(s.time),s.institution,s.trainerName,statusText(s),s.topic,s.notes])},
   {type:"heading",text:"By trainer"},
   {type:"table",columns:[{label:"Trainer",width:1.5},{label:"Total",align:"right"},{label:"Held",align:"right"},{label:"Cancelled",align:"right"},{label:"Missed",align:"right"},{label:"Not logged",align:"right"},{label:"Delivery %",align:"right"},{label:"Last held",width:1.1}],rows:r.byTrainer.map(x=>[x.name,x.total,x.held,x.cancelled,x.missed,x.notLogged,`${x.deliveryRate}%`,sheetDate(x.lastHeld)])},
   {type:"heading",text:"By institution"},
   {type:"table",columns:[{label:"Institution",width:1.5},{label:"Total",align:"right"},{label:"Held",align:"right"},{label:"Cancelled",align:"right"},{label:"Missed",align:"right"},{label:"Not logged",align:"right"},{label:"Delivery %",align:"right"},{label:"Last held",width:1.1}],rows:r.bySchool.map(x=>[x.name,x.total,x.held,x.cancelled,x.missed,x.notLogged,`${x.deliveryRate}%`,sheetDate(x.lastHeld)])}],footerNote:"Orbit · Operations"})};
 const summary=(list:Report["byTrainer"],linkLabel:string)=><section className="card overflow-x-auto !p-0"><table className="w-full min-w-[860px] text-left text-sm">
  <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-[#0f1d22]"><tr>{["Name",linkLabel,"Total","Held","Cancelled","Missed","Not logged","Upcoming","Delivery rate","Last held"].map(h=><th key={h} className="whitespace-nowrap px-4 py-3">{h}</th>)}</tr></thead>
  <tbody>{list.map(x=><tr key={x.id} className="border-t align-top dark:border-[#1e3238]"><td className="px-4 py-3 font-medium">{x.name}</td><td className="px-4 py-3 text-slate-600 dark:text-slate-300">{x.linked.join(", ")}</td><td className="px-4 py-3">{x.total}</td><td className="px-4 py-3 text-emerald-700">{x.held}</td><td className="px-4 py-3">{x.cancelled}</td><td className="px-4 py-3">{x.missed}</td><td className={`px-4 py-3 ${x.notLogged?"font-medium text-red-700":""}`}>{x.notLogged}</td><td className="px-4 py-3">{x.scheduled-x.notLogged}</td><td className="px-4 py-3 font-medium">{x.deliveryRate}%</td><td className="whitespace-nowrap px-4 py-3">{x.lastHeld?fmtDate(x.lastHeld):"—"}</td></tr>)}
   {!list.length&&<tr><td colSpan={10} className="px-4 py-8 text-center text-slate-500">No sessions in this period.</td></tr>}</tbody></table></section>;
 return <main className="space-y-5">
  <PageHeader title="Delivery reports" subtitle="Every school session in the period: when and where it ran, who taught it, what was covered and what the trainer noted." actions={<><button className="btn2" disabled={!rows.length} onClick={csv}>Excel</button><button className="btn2" disabled={!rows.length} onClick={pdf}>PDF</button></>}/>
  <section className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
   <Field label="From"><input type="date" value={f.from} max={f.to} onChange={e=>e.target.value&&setF({...f,from:e.target.value})} className={field}/></Field>
   <Field label="To"><input type="date" value={f.to} min={f.from} onChange={e=>e.target.value&&setF({...f,to:e.target.value})} className={field}/></Field>
   <Field label="Trainer"><select value={f.trainerId} onChange={e=>setF({...f,trainerId:e.target.value})} className={field}><option value="">All trainers</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
   <Field label="Institution"><select value={f.institutionId} onChange={e=>setF({...f,institutionId:e.target.value})} className={field}><option value="">All institutions</option>{orgs.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></Field>
   <Field label="Status"><select value={f.status} onChange={e=>setF({...f,status:e.target.value})} className={field}><option value="">All statuses</option><option value="HELD">Held</option><option value="CANCELLED">Cancelled</option><option value="MISSED">Missed</option><option value="SCHEDULED">Scheduled</option><option value="NOT_LOGGED">Not logged (past)</option></select></Field>
   <div className="flex items-end gap-2"><button type="button" className="btn2" onClick={()=>shift(-1)} aria-label="Previous month">‹ Month</button><button type="button" className="btn2" onClick={()=>setF({...f,...monthRange()})}>This month</button><button type="button" className="btn2" onClick={()=>shift(1)} aria-label="Next month">›</button></div>
  </section>
  <Status loading={loading} error={error}/>
  {t&&<section className="grid grid-cols-2 gap-3 lg:grid-cols-6">
   <StatCard label="Sessions" value={t.total} hint={`${fmtDate(r!.from)} – ${fmtDate(r!.to)}`}/>
   <StatCard label="Held" value={t.held} tone="good" hint={`${t.topicsCovered} with topic recorded`}/>
   <StatCard label="Cancelled" value={t.cancelled} tone={t.cancelled?"warn":"default"}/>
   <StatCard label="Missed" value={t.missed} tone={t.missed?"bad":"default"}/>
   <StatCard label="Not logged" value={t.notLogged} tone={t.notLogged?"bad":"default"} hint="Past sessions with no outcome" onClick={()=>setF({...f,status:f.status==="NOT_LOGGED"?"":"NOT_LOGGED"})} active={f.status==="NOT_LOGGED"}/>
   <StatCard label="Delivery rate" value={`${t.deliveryRate}%`} hint="Held ÷ sessions already due"/>
  </section>}
  <div className="flex flex-wrap items-center justify-between gap-2">
   <div className="flex overflow-hidden rounded-xl border border-[#D8E5F1] text-sm dark:border-[#1e3238]">{([["sessions","Session log"],["trainers","By trainer"],["schools","By institution"]] as const).map(([k,l])=><button key={k} type="button" onClick={()=>setTab(k)} className={`px-4 py-2 ${tab===k?"bg-[#1F6CB4] text-white":"bg-white dark:bg-[#132126]"}`}>{l}</button>)}</div>
   {tab==="sessions"&&<input aria-label="Search sessions" value={q} onChange={e=>setQ(e.target.value)} placeholder="Search institution, trainer, topic, notes…" className={`${field} sm:w-80`}/>}
  </div>
  {r&&tab==="sessions"&&(!rows.length?<Empty title="No sessions match" hint="Change the period or filters."/>:
   <section className="card overflow-x-auto !p-0"><table className="w-full min-w-[1000px] text-left text-sm">
    <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-[#0f1d22]"><tr>{["Date","Time","Institution","Trainer","Programme","Status","Topic covered","Trainer notes","Logged"].map(h=><th key={h} className="whitespace-nowrap px-4 py-3">{h}</th>)}</tr></thead>
    <tbody>{rows.map(s=><tr key={s.id} className="border-t align-top dark:border-[#1e3238]">
     <td className="whitespace-nowrap px-4 py-3"><div className="font-medium">{fmtDate(s.date)}</div><div className="text-xs text-slate-500">{s.day}</div></td>
     <td className="whitespace-nowrap px-4 py-3">{formatTime12(s.time)}</td>
     <td className="px-4 py-3"><div className="font-medium">{s.institution}</div>{s.city&&<div className="text-xs text-slate-500">{s.city}</div>}</td>
     <td className="px-4 py-3">{s.trainerName}</td>
     <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{s.programme}</td>
     <td className="px-4 py-3"><Badge tone={statusTone(s)}>{statusText(s)}</Badge></td>
     <td className="max-w-56 px-4 py-3">{s.topic||<span className="text-slate-400">—</span>}</td>
     <td className="max-w-72 whitespace-pre-wrap px-4 py-3 text-slate-600 dark:text-slate-300">{s.notes||<span className="text-slate-400">—</span>}</td>
     <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{s.loggedAt?fmtDateTime(s.loggedAt):"—"}</td></tr>)}</tbody></table></section>)}
  {r&&tab==="trainers"&&summary(r.byTrainer,"Institutions")}
  {r&&tab==="schools"&&summary(r.bySchool,"Trainers")}
 </main>}
