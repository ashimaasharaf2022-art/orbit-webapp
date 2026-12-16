"use client";
import {useState} from "react";
import {Plus} from "lucide-react";
import {getPeople} from "../actions/auth";
import {createFollowUp,deleteFollowUp,listDeals,listFollowUps,rescheduleFollowUp,tickFollowUp} from "../actions/crm";
import {Status,useAct,useDb} from "./useDb";
import {Msg} from "./useLS";
import {Badge,Empty,Field,Modal,ModalForm,PageHeader,StatCard,field,fmtDate,human,localToday} from "./ui";

const groups=["Overdue","Today","Upcoming","Done"] as const;
const bucketOf=(f:{done:boolean;dueDate:string},today:string)=>f.done?"Done":f.dueDate<today?"Overdue":f.dueDate===today?"Today":"Upcoming";
const tone:Record<string,string>={Overdue:"bad",Today:"warn",Upcoming:"info",Done:"good"};

export default function FollowUpsPage(){
 const {data:rows,loading,error,reload}=useDb(listFollowUps,[]);const {data:people}=useDb(getPeople,[] as {id:string;name:string;isMe?:boolean}[]);
 const [msg,setMsg]=useState("");const act=useAct(reload,setMsg);const today=localToday();
 const [filter,setFilter]=useState("OPEN");const [query,setQuery]=useState("");const [mine,setMine]=useState(false);const [open,setOpen]=useState(false);
 const me=people.find(p=>p.isMe)?.id;
 const bucket=(f:{done:boolean;dueDate:string})=>bucketOf(f,today);
 const visible=rows.filter(f=>(filter==="ALL"||(filter==="OPEN"?!f.done:bucketOf(f,today)===filter))&&(!mine||f.forId===me)&&(!query.trim()||`${f.what} ${f.forName} ${f.kind} ${f.related}`.toLowerCase().includes(query.trim().toLowerCase())))
  .sort((a,b)=>Number(a.done)-Number(b.done)||a.dueDate.localeCompare(b.dueDate)||["HIGH","MEDIUM","LOW"].indexOf(a.priority)-["HIGH","MEDIUM","LOW"].indexOf(b.priority));
 return <main className="space-y-5">
  <PageHeader title="Follow-ups" subtitle="Calls, visits, meetings and tasks with a due date. The assignee is notified in the Inbox; the assignee, a manager or an admin can complete them." actions={<button className="btn inline-flex items-center gap-1" onClick={()=>setOpen(true)}><Plus size={15}/>New follow-up</button>}/>
  <Msg m={msg}/><Status loading={loading} error={error}/>
  <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">{groups.map(g=><StatCard key={g} label={g} value={rows.filter(f=>bucket(f)===g).length} tone={g==="Overdue"&&rows.some(f=>bucket(f)==="Overdue")?"bad":"default"} onClick={()=>setFilter(filter===g?"OPEN":g)} active={filter===g}/>)}</section>
  <section className="flex flex-wrap gap-2"><input aria-label="Search follow-ups" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search task, assignee, account…" className={`${field} min-w-52 flex-1 sm:w-auto`}/>
   <select aria-label="Show" value={filter} onChange={e=>setFilter(e.target.value)} className={`${field} w-auto`}><option value="OPEN">Open follow-ups</option><option value="ALL">All follow-ups</option>{groups.map(g=><option key={g} value={g}>{g}</option>)}</select>
   <button type="button" onClick={()=>setMine(!mine)} className={`rounded-xl border px-3 py-2 text-sm ${mine?"border-[#1F6CB4] bg-[#EAF3FB] text-[#225FAD]":"border-[#D8E5F1] bg-white dark:border-[#1e3238] dark:bg-[#132126]"}`}>{mine?"Assigned to me":"Only mine"}</button></section>
  {!loading&&!visible.length?<Empty title="No follow-ups in this view" hint="Scheduling a follow-up on a lead also creates one here."/>:
  <ul className="space-y-2">{visible.map(f=>{const g=bucket(f);return <li key={f.id} className="card flex flex-wrap items-center gap-3">
   <input aria-label={`Mark ${f.what} ${f.done?"not done":"done"}`} type="checkbox" className="h-4 w-4" checked={f.done} disabled={!f.canTick} onChange={()=>act(tickFollowUp({id:f.id,done:!f.done}),f.done?"Follow-up reopened":"Follow-up completed")}/>
   <div className="min-w-0 flex-1"><div className={`font-medium ${f.done?"text-slate-400 line-through":""}`}>{f.what}</div>
    <div className="mt-1 text-xs text-slate-500">{human(f.kind)} · {f.forName} · Due {fmtDate(f.dueDate)}{f.related&&` · ${f.related}`}{f.byName&&f.byName!==f.forName&&` · set by ${f.byName}`}</div>{f.notes&&<div className="mt-1 text-xs text-slate-600 dark:text-slate-300">{f.notes}</div>}</div>
   <Badge>{f.priority}</Badge><Badge tone={tone[g]}>{g}</Badge>
   {!f.done&&(f.canTick||f.canEdit)&&<input aria-label="Reschedule" type="date" min={today} value={f.dueDate} onChange={e=>e.target.value&&act(rescheduleFollowUp({id:f.id,dueDate:e.target.value}),"Follow-up rescheduled")} className={`${field} w-auto !py-1 text-xs`}/>}
   {f.canEdit&&<button className="btn2 !text-red-700" onClick={()=>{if(confirm(`Delete follow-up “${f.what}”?`))act(deleteFollowUp({id:f.id}),"Follow-up deleted")}}>Delete</button>}
  </li>})}</ul>}
  {open&&<NewFollowUp people={people} me={me} onClose={()=>setOpen(false)} save={async v=>{if(await act(createFollowUp(v),"Follow-up scheduled"))setOpen(false)}}/>}
 </main>}

function NewFollowUp({people,me,onClose,save}:{people:{id:string;name:string}[];me?:string;onClose:()=>void;save:(v:{what:string;kind:string;forMemberId:string;dueDate:string;priority:string;notes:string;dealId:string})=>Promise<void>}){
 const {data:deals}=useDb(listDeals,[]);
 const [v,setV]=useState({what:"",kind:"CALL",forMemberId:me??"",dueDate:localToday(),priority:"MEDIUM",notes:"",dealId:""});
 return <Modal open title="New follow-up" onClose={onClose}><ModalForm submitLabel="Schedule" onCancel={onClose} onSubmit={()=>save(v)}>
  <Field label="What needs to happen" required><input required maxLength={200} value={v.what} onChange={e=>setV({...v,what:e.target.value})} className={field}/></Field>
  <div className="grid gap-3 sm:grid-cols-2">
   <Field label="Assign to" required><select required value={v.forMemberId} onChange={e=>setV({...v,forMemberId:e.target.value})} className={field}><option value="">Choose a person</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
   <Field label="Due date" required><input type="date" required min={localToday()} value={v.dueDate} onChange={e=>setV({...v,dueDate:e.target.value})} className={field}/></Field>
   <Field label="Type"><select value={v.kind} onChange={e=>setV({...v,kind:e.target.value})} className={field}>{["CALL","VISIT","MEETING","TASK"].map(k=><option key={k} value={k}>{human(k)}</option>)}</select></Field>
   <Field label="Priority"><select value={v.priority} onChange={e=>setV({...v,priority:e.target.value})} className={field}>{["HIGH","MEDIUM","LOW"].map(k=><option key={k} value={k}>{human(k)}</option>)}</select></Field>
  </div>
  <Field label="Related deal"><select value={v.dealId} onChange={e=>setV({...v,dealId:e.target.value})} className={field}><option value="">None</option>{deals.filter(d=>!["WON","LOST"].includes(d.stage)).map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
  <Field label="Notes"><textarea rows={2} maxLength={1000} value={v.notes} onChange={e=>setV({...v,notes:e.target.value})} className={field}/></Field>
 </ModalForm></Modal>}
