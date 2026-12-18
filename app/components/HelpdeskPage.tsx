"use client";
import {useState} from "react";
import {Plus,Search} from "lucide-react";
import {assignTicket,commentTicket,createTicket,listTickets,setTicketStatus} from "../actions/work";
import {Status,useAct,useDb} from "./useDb";
import {Msg} from "./useLS";
import {Badge,Empty,Field,Modal,ModalForm,PageHeader,StatCard,field,fmtDateTime,type Row} from "./ui";

type Ticket=Row<typeof listTickets>;
const CATEGORIES:[string,string][]=[
 ["Equipment","Laptop, phone, kit or tools"],["Repair","Something is broken"],["Letters","Experience, salary or NOC letter"],
 ["Payslip query","A question about your pay"],["Accounts","Reimbursements and payments"],["Supplies","Stationery and consumables"],["Travel","Tickets, stay or travel advance"],
];
const STATUS:Record<string,{label:string;tone:string}>={OPEN:{label:"Waiting",tone:"warn"},IN_PROGRESS:{label:"Being handled",tone:"info"},DONE:{label:"Resolved",tone:"good"}};

/** Helpdesk: staff raise requests; Owner/Admin work the queue. Same rules as before, simpler screens. */
export default function HelpdeskPage({role}:{role:string;company?:string;user?:string}){
 const admin=role==="owner"||role==="admin";
 const {data:rows,loading,error,reload}=useDb(listTickets,[]);
 const [msg,setMsg]=useState("");const act=useAct(reload,setMsg);
 const [filter,setFilter]=useState<"ALL"|"OPEN"|"IN_PROGRESS"|"DONE">("ALL");const [q,setQ]=useState("");
 const [creating,setCreating]=useState(false);const [openId,setOpenId]=useState<string|null>(null);
 const count=(s:string)=>rows.filter(t=>t.status===s).length;
 const list=rows.filter(t=>(filter==="ALL"||t.status===filter)&&`${t.category} ${t.description} ${t.requesterName} ${t.assigneeName}`.toLowerCase().includes(q.trim().toLowerCase()));
 const current=rows.find(t=>t.id===openId);
 return <main className="space-y-5">
  <PageHeader title="Helpdesk" subtitle={admin?"Requests from staff. Open one to reply, take it on, or mark it resolved.":"Need something from the office? Raise a request and follow it here until it is resolved."} actions={<button className="btn inline-flex items-center gap-1" onClick={()=>setCreating(true)}><Plus size={15}/>New request</button>}/>
  <Msg m={msg}/><Status loading={loading} error={error}/>
  <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
   <StatCard label={admin?"All requests":"My requests"} value={rows.length} onClick={()=>setFilter("ALL")} active={filter==="ALL"}/>
   <StatCard label="Waiting" value={count("OPEN")} tone={count("OPEN")?"warn":"default"} onClick={()=>setFilter("OPEN")} active={filter==="OPEN"}/>
   <StatCard label="Being handled" value={count("IN_PROGRESS")} onClick={()=>setFilter("IN_PROGRESS")} active={filter==="IN_PROGRESS"}/>
   <StatCard label="Resolved" value={count("DONE")} tone="good" onClick={()=>setFilter("DONE")} active={filter==="DONE"}/>
  </section>
  {rows.length>0&&<label className="relative block max-w-md"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input aria-label="Search requests" value={q} onChange={e=>setQ(e.target.value)} placeholder="Search requests…" className={`${field} pl-9`}/></label>}
  {!loading&&!list.length?<Empty title={rows.length?"Nothing in this view":"No requests yet"} hint={rows.length?"Pick another status above or clear the search.":"Click “New request” to ask the office for help."} action={!rows.length?<button className="btn" onClick={()=>setCreating(true)}>New request</button>:undefined}/>:
  <ul className="space-y-2">{list.map(t=>{const st=STATUS[t.status]??STATUS.OPEN;const last=t.comments[t.comments.length-1];return <li key={t.id}>
   <button type="button" onClick={()=>setOpenId(t.id)} className="card flex w-full flex-col gap-2 text-left transition hover:border-[#1F6CB4] sm:flex-row sm:items-center sm:justify-between">
    <div className="min-w-0">
     <div className="flex flex-wrap items-center gap-2"><span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t.category}</span>{t.priority==="HIGH"&&<Badge tone="bad">Urgent</Badge>}</div>
     <div className="mt-1 truncate font-medium">{t.description}</div>
     <div className="mt-1 text-xs text-slate-500">{admin?`${t.requesterName} · `:""}{fmtDateTime(t.createdAt)}{last?` · Last reply from ${last.by}`:""}{admin&&` · ${t.assigneeName?`Handled by ${t.assigneeName}`:"Not taken yet"}`}</div>
    </div>
    <div className="flex shrink-0 items-center gap-2">{t.comments.length>0&&<span className="text-xs text-slate-500">{t.comments.length} repl{t.comments.length===1?"y":"ies"}</span>}<Badge tone={st.tone}>{st.label}</Badge></div>
   </button></li>})}</ul>}

  {creating&&<NewRequest onClose={()=>setCreating(false)} save={async v=>{if(await act(createTicket(v),"Request sent. You will see replies here."))setCreating(false)}}/>}
  {current&&<TicketDetail t={current} admin={admin} onClose={()=>setOpenId(null)} act={act}/>}
 </main>}

function NewRequest({onClose,save}:{onClose:()=>void;save:(v:{category:string;description:string;priority:string})=>Promise<void>}){
 const [cat,setCat]=useState("");const [text,setText]=useState("");const [urgent,setUrgent]=useState(false);
 return <Modal open wide title="New request" subtitle="Choose what it is about, then describe what you need." onClose={onClose}>
  <ModalForm submitLabel="Send request" onCancel={onClose} onSubmit={()=>cat&&text.trim()?save({category:cat,description:text.trim(),priority:urgent?"HIGH":"NORMAL"}):Promise.resolve()}>
   <fieldset><legend className="mb-2 text-sm font-medium">1. What is it about?<span className="text-red-600">*</span></legend>
    <div className="grid gap-2 sm:grid-cols-2">{CATEGORIES.map(([k,d])=><button type="button" key={k} onClick={()=>setCat(k)} aria-pressed={cat===k} className={`rounded-xl border p-3 text-left text-sm transition ${cat===k?"border-[#1F6CB4] bg-[#EAF3FB] ring-2 ring-[#1F6CB4]/15 dark:bg-[#1F6CB4]/20":"border-[#D8E5F1] hover:border-[#1F6CB4] dark:border-[#1e3238]"}`}><div className="font-medium">{k}</div><div className="text-xs text-slate-500">{d}</div></button>)}</div>
   </fieldset>
   <Field label="2. Describe what you need" required hint="Include details like model, dates or amounts so the team can act quickly."><textarea required rows={4} maxLength={1000} value={text} onChange={e=>setText(e.target.value)} className={field}/></Field>
   <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={urgent} onChange={e=>setUrgent(e.target.checked)}/>This is urgent</label>
   {!cat&&<p className="text-xs text-amber-700">Pick a category to continue.</p>}
  </ModalForm></Modal>}

function TicketDetail({t,admin,onClose,act}:{t:Ticket;admin:boolean;onClose:()=>void;act:ReturnType<typeof useAct>}){
 const [reply,setReply]=useState("");const [busy,setBusy]=useState(false);const st=STATUS[t.status]??STATUS.OPEN;
 const send=async()=>{const body=reply.trim();if(!body||busy)return;setBusy(true);try{if(await act(commentTicket({id:t.id,body}),"Reply added."))setReply("")}finally{setBusy(false)}};
 return <Modal open wide title={t.category} subtitle={`${admin?`From ${t.requesterName} · `:""}Raised ${fmtDateTime(t.createdAt)}`} onClose={onClose}>
  <div className="space-y-4 text-sm">
   <div className="flex flex-wrap items-center gap-2"><Badge tone={st.tone}>{st.label}</Badge>{t.priority==="HIGH"&&<Badge tone="bad">Urgent</Badge>}{t.assigneeName&&<Badge tone="muted">Handled by {t.assigneeName}</Badge>}</div>
   <p className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3 dark:bg-[#0f1d22]">{t.description}</p>
   {admin&&<div className="flex flex-wrap gap-2 rounded-xl border border-[#D8E5F1] p-3 dark:border-[#1e3238]">
    <span className="mr-auto self-center text-xs font-medium text-slate-500">Actions</span>
    {!t.assigneeId&&<button className="btn2" onClick={()=>act(assignTicket({id:t.id}),"You are now handling this request.")}>Take this request</button>}
    {t.status==="OPEN"&&<button className="btn" onClick={()=>act(setTicketStatus({id:t.id,status:"IN_PROGRESS"}),"Marked as being handled.")}>Start working</button>}
    {t.status==="IN_PROGRESS"&&<button className="btn" onClick={()=>act(setTicketStatus({id:t.id,status:"DONE"}),"Marked as resolved.")}>Mark resolved</button>}
    {t.status==="DONE"&&<button className="btn2" onClick={()=>act(setTicketStatus({id:t.id,status:"OPEN"}),"Request reopened.")}>Reopen</button>}
   </div>}
   <div><h3 className="mb-2 font-semibold">Conversation</h3>
    {t.comments.length?<ol className="space-y-2">{t.comments.map(c=><li key={c.id} className="rounded-xl border border-[#D8E5F1] p-3 dark:border-[#1e3238]"><div className="text-xs text-slate-500"><b className="text-slate-700 dark:text-slate-200">{c.by}</b> · {fmtDateTime(c.createdAt)}</div><p className="mt-1 whitespace-pre-wrap">{c.body}</p></li>)}</ol>:<p className="text-slate-500">No replies yet.</p>}
   </div>
   <form className="flex flex-col gap-2 sm:flex-row" onSubmit={e=>{e.preventDefault();void send()}}>
    <input aria-label="Reply" maxLength={500} value={reply} onChange={e=>setReply(e.target.value)} placeholder={admin?"Reply to the requester…":"Add more details or reply…"} className={field}/>
    <button className="btn whitespace-nowrap" disabled={!reply.trim()||busy}>{busy?"Sending…":"Send reply"}</button>
   </form>
  </div>
 </Modal>}
