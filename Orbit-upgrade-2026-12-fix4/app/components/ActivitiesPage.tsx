"use client";
import {useMemo,useState} from "react";
const inLastWeek=(iso:string)=>new Date(iso).getTime()>=Date.now()-7*864e5;
import {Plus} from "lucide-react";
import {deleteActivity,listActivities,listContacts,listDeals,listInstitutions,listLeads,logActivity} from "../actions/crm";
import {Status,useAct,useDb} from "./useDb";
import {Msg} from "./useLS";
import Time12Input from "./Time12Input";
import {Badge,Empty,Field,Modal,ModalForm,PageHeader,StatCard,field,fmtDateTime,human} from "./ui";

const KINDS=["CALL","MEETING","EMAIL","VISIT","WHATSAPP","NOTE"];
const nowLocal=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,16)};

/** CRM activity log (calls, meetings, emails, visits, notes) — taken from the CRM mobile app's Activities screen. */
export default function ActivitiesPage(){
 const [mine,setMine]=useState(false);
 const {data:rows,loading,error,reload}=useDb(()=>listActivities({mine}),[],[mine]);
 const [msg,setMsg]=useState("");const act=useAct(reload,setMsg);const [kind,setKind]=useState("ALL");const [q,setQ]=useState("");const [open,setOpen]=useState(false);
 const list=useMemo(()=>rows.filter(a=>(kind==="ALL"||a.kind===kind)&&(!q.trim()||`${a.summary} ${a.outcome} ${a.related} ${a.byName}`.toLowerCase().includes(q.trim().toLowerCase()))),[rows,kind,q]);
 return <main className="space-y-5">
  <PageHeader title="Activities" subtitle="Log every call, meeting, email and visit against a lead, deal, institution or contact. The log feeds account history and CRM reports." actions={<button className="btn inline-flex items-center gap-1" onClick={()=>setOpen(true)}><Plus size={15}/>Log activity</button>}/>
  <Msg m={msg}/><Status loading={loading} error={error}/>
  <section className="grid grid-cols-2 gap-3 lg:grid-cols-4"><StatCard label="Logged (shown)" value={rows.length}/><StatCard label="Last 7 days" value={rows.filter(a=>inLastWeek(a.occurredAt)).length}/><StatCard label="Calls" value={rows.filter(a=>a.kind==="CALL").length}/><StatCard label="Meetings & visits" value={rows.filter(a=>a.kind==="MEETING"||a.kind==="VISIT").length}/></section>
  <section className="flex flex-wrap gap-2"><input aria-label="Search activities" value={q} onChange={e=>setQ(e.target.value)} placeholder="Search summary, outcome, account…" className={`${field} min-w-56 flex-1 sm:w-auto`}/>
   <select aria-label="Type" value={kind} onChange={e=>setKind(e.target.value)} className={`${field} w-auto`}><option value="ALL">All types</option>{KINDS.map(k=><option key={k} value={k}>{human(k)}</option>)}</select>
   <button type="button" onClick={()=>setMine(!mine)} className={`rounded-xl border px-3 py-2 text-sm ${mine?"border-[#1F6CB4] bg-[#EAF3FB] text-[#225FAD]":"border-[#D8E5F1] bg-white dark:border-[#1e3238] dark:bg-[#132126]"}`}>{mine?"Showing only mine":"Only mine"}</button></section>
  {!loading&&!list.length?<Empty title={rows.length?"Nothing matches":"No activities yet"} hint="Contact results recorded on leads also appear here."/>:
  <ol className="space-y-2">{list.map(a=><li key={a.id} className="card flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Badge tone="brand">{a.kind}</Badge><span className="font-medium">{a.summary}</span>{a.related&&<span className="text-sm text-slate-500">· {a.related}</span>}</div>{a.outcome&&<p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{a.outcome}</p>}<div className="mt-1 text-xs text-slate-500">{fmtDateTime(a.occurredAt)} · {a.byName||"Former member"}</div></div>
   {a.canEdit&&<button className="btn2 !text-red-700" onClick={()=>{if(confirm("Delete this activity?"))act(deleteActivity({id:a.id}),"Activity deleted")}}>Delete</button>}</li>)}</ol>}
  {open&&<LogForm onClose={()=>setOpen(false)} save={async v=>{if(await act(logActivity(v),"Activity logged"))setOpen(false)}}/>}
 </main>}

function LogForm({onClose,save}:{onClose:()=>void;save:(v:{kind:string;summary:string}&Record<string,string>)=>Promise<void>}){
 const leads=useDb(listLeads,[]),deals=useDb(listDeals,[]),orgs=useDb(listInstitutions,[]),cts=useDb(listContacts,[]);
 const [v,setV]=useState({kind:"CALL",summary:"",outcome:"",day:nowLocal().slice(0,10),time:nowLocal().slice(11,16),link:"",contactId:""});
 const [type,id]=v.link.split(":");
 return <Modal open wide title="Log activity" subtitle="Link it to the record it was about so it shows in that account's history." onClose={onClose}>
  <ModalForm submitLabel="Save" onCancel={onClose} onSubmit={()=>save({kind:v.kind,summary:v.summary,outcome:v.outcome,occurredAt:new Date(`${v.day}T${v.time}`).toISOString(),contactId:v.contactId,...(type?{[`${type}Id`]:id}:{})})}>
   <div className="grid gap-3 sm:grid-cols-2">
    <Field label="Type" required><select value={v.kind} onChange={e=>setV({...v,kind:e.target.value})} className={field}>{KINDS.map(k=><option key={k} value={k}>{human(k)}</option>)}</select></Field>
    <Field label="Date" required><input type="date" required max={nowLocal().slice(0,10)} value={v.day} onChange={e=>setV({...v,day:e.target.value})} className={field}/></Field>
    <div className="text-sm"><span className="mb-1 block font-medium text-slate-700 dark:text-slate-200">Time<span className="ml-0.5 text-red-600">*</span></span><Time12Input value={v.time} onChange={time=>setV({...v,time})}/></div>
    <Field label="Summary" required className="sm:col-span-2"><input required maxLength={300} value={v.summary} onChange={e=>setV({...v,summary:e.target.value})} placeholder="e.g. Demo call with the principal" className={field}/></Field>
    <Field label="Related to"><select value={v.link} onChange={e=>setV({...v,link:e.target.value})} className={field}><option value="">Nothing specific</option>
     <optgroup label="Deals">{deals.data.map(d=><option key={d.id} value={`deal:${d.id}`}>{d.name}</option>)}</optgroup>
     <optgroup label="Leads">{leads.data.filter(l=>!["CONVERTED","LOST"].includes(l.status)).map(l=><option key={l.id} value={`lead:${l.id}`}>{l.institutionName} ({l.contactName})</option>)}</optgroup>
     <optgroup label="Institutions">{orgs.data.map(o=><option key={o.id} value={`institution:${o.id}`}>{o.name}</option>)}</optgroup></select></Field>
    <Field label="Contact"><select value={v.contactId} onChange={e=>setV({...v,contactId:e.target.value})} className={field}><option value="">—</option>{cts.data.map(k=><option key={k.id} value={k.id}>{k.name}{k.institution&&` (${k.institution})`}</option>)}</select></Field>
    <Field label="Outcome / notes" className="sm:col-span-2"><textarea rows={3} maxLength={1000} value={v.outcome} onChange={e=>setV({...v,outcome:e.target.value})} className={field}/></Field>
   </div></ModalForm></Modal>}
