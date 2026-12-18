"use client";
import {useMemo,useState} from "react";
import {Plus} from "lucide-react";
import {getPeople} from "../actions/auth";
import {convertLead,createLead,deleteLead,listActivities,listLeads,markLeadLost,recordLeadContact,recordQuotation,reopenLead,scheduleLeadFollowUp,setLeadQualification,updateLead} from "../actions/crm";
import {Status,useAct,useDb} from "./useDb";
import {Msg} from "./useLS";
import {Badge,Empty,Field,Modal,ModalForm,PageHeader,StatCard,field,fmtDate,fmtDateTime,human,inr,localToday,type Row} from "./ui";

type Lead=Row<typeof listLeads>;
const TYPES=["College","School","Company","Group","Individual"];
const SOURCES=["Website","Referral","Campaign","Cold call","Event","Onsite visit","Social media","Other"];
const ROLES=["HOD","Principal","Director","Teacher","Student","Individual","Other"];
const STATUSES=["NEW","CONTACTED","QUALIFIED","UNQUALIFIED","QUOTATION_GIVEN","CONVERTED","LOST"];
const METHODS=[["CALL","Phone call"],["VISIT","On-site visit"],["MEETING","Meeting / video call"],["EMAIL","Email"],["WHATSAPP","WhatsApp"]] as const;
const OPEN=new Set(["NEW","CONTACTED","QUALIFIED","QUOTATION_GIVEN"]);
const blank={contactName:"",institutionName:"",source:"Website",leadType:"College",contactRole:"",phone:"",email:"",interestedServices:"",notes:"",nextFollowUp:"",ownerId:""};
type Dialog={kind:"form";lead?:Lead}|{kind:"contact"|"follow"|"quote"|"lost"|"detail";lead:Lead}|null;

export default function LeadsPage({role}:{role:string;company?:string;user?:string}){
 const {data:rows,loading,error,reload}=useDb(listLeads,[]);const {data:people}=useDb(getPeople,[] as {id:string;name:string}[]);
 const [msg,setMsg]=useState("");const act=useAct(reload,setMsg);const admin=role==="owner"||role==="admin";
 const [q,setQ]=useState("");const [status,setStatus]=useState("OPEN");const [type,setType]=useState("ALL");const [owner,setOwner]=useState("ALL");const [overdueOnly,setOverdue]=useState(false);
 const [dlg,setDlg]=useState<Dialog>(null);const close=()=>setDlg(null);
 const list=useMemo(()=>{const s=q.trim().toLowerCase();return rows.filter(l=>(!s||`${l.contactName} ${l.institutionName} ${l.ownerName} ${l.source} ${l.phone} ${l.email} ${l.interestedServices}`.toLowerCase().includes(s))
  &&(status==="ALL"||(status==="OPEN"?OPEN.has(l.status):l.status===status))&&(type==="ALL"||l.leadType===type)&&(owner==="ALL"||(owner==="NONE"?!l.ownerId:l.ownerId===owner))&&(!overdueOnly||l.followUpOverdue))},[rows,q,status,type,owner,overdueOnly]);
 const k={open:rows.filter(l=>OPEN.has(l.status)).length,quoted:rows.filter(l=>l.status==="QUOTATION_GIVEN").length,converted:rows.filter(l=>l.status==="CONVERTED").length,overdue:rows.filter(l=>l.followUpOverdue).length};
 const rate=rows.length?Math.round(k.converted*100/rows.length):0;
 return <main className="space-y-5">
  <PageHeader title="Leads" subtitle="Capture prospects, log every contact, qualify them, record quotations and convert the ones that say yes. Everyone can view; the lead owner, a manager or an admin can change a lead." actions={<button className="btn inline-flex items-center gap-1" onClick={()=>setDlg({kind:"form"})}><Plus size={15}/>New lead</button>}/>
  <Msg m={msg}/><Status loading={loading} error={error}/>
  <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
   <StatCard label="Open leads" value={k.open} onClick={()=>{setStatus("OPEN");setOverdue(false)}} active={status==="OPEN"&&!overdueOnly}/>
   <StatCard label="Quotation given" value={k.quoted} tone="warn" onClick={()=>{setStatus("QUOTATION_GIVEN");setOverdue(false)}} active={status==="QUOTATION_GIVEN"}/>
   <StatCard label="Converted" value={k.converted} tone="good" onClick={()=>{setStatus("CONVERTED");setOverdue(false)}} active={status==="CONVERTED"}/>
   <StatCard label="Follow-up overdue" value={k.overdue} tone={k.overdue?"bad":"default"} onClick={()=>{setStatus("ALL");setOverdue(!overdueOnly)}} active={overdueOnly}/>
   <StatCard label="Conversion rate" value={`${rate}%`} hint={`${rows.length} leads in total`}/>
  </section>
  <section className="flex flex-wrap gap-2">
   <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search name, contact, phone, services…" aria-label="Search leads" className={`${field} min-w-56 flex-1 sm:w-auto`}/>
   <select aria-label="Status" value={status} onChange={e=>setStatus(e.target.value)} className={`${field} w-auto`}><option value="OPEN">Open leads</option><option value="ALL">All statuses</option>{STATUSES.map(s=><option key={s} value={s}>{human(s)}</option>)}</select>
   <select aria-label="Type" value={type} onChange={e=>setType(e.target.value)} className={`${field} w-auto`}><option value="ALL">All types</option>{TYPES.map(t=><option key={t}>{t}</option>)}</select>
   <select aria-label="Owner" value={owner} onChange={e=>setOwner(e.target.value)} className={`${field} w-auto`}><option value="ALL">All owners</option><option value="NONE">Unassigned</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
  </section>
  <section className="space-y-3"><h2 className="font-semibold">Lead register <span className="text-sm font-normal text-slate-500">({list.length})</span></h2>
   {!loading&&!list.length?<Empty title={rows.length?"No leads match these filters":"No leads yet"} hint={rows.length?"Clear a filter or search for something else.":"Add your first prospect to start the pipeline."} action={!rows.length?<button className="btn" onClick={()=>setDlg({kind:"form"})}>Add a lead</button>:undefined}/>:
   list.map(l=>{const open=OPEN.has(l.status);return <article key={l.id} className="card space-y-3">
    <div className="flex flex-wrap items-start justify-between gap-3"><button type="button" className="min-w-0 text-left" onClick={()=>setDlg({kind:"detail",lead:l})}>
     <div className="flex flex-wrap items-center gap-2"><span className="font-semibold hover:text-[#1F6CB4]">{l.institutionName}</span><Badge>{l.status}</Badge><Badge tone="muted">{l.leadType}</Badge>{!l.canEdit&&<Badge tone="muted">View only</Badge>}</div>
     <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">{l.contactName}{l.contactRole&&` · ${l.contactRole}`}{l.phone&&` · ${l.phone}`}{l.email&&` · ${l.email}`}</div>
     <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-slate-500"><span>Owner: {l.ownerName||"Unassigned"}</span><span>Source: {l.source}</span><span>Added {fmtDate(l.createdAt)}</span>{l.nextFollowUp&&<span className={l.followUpOverdue?"font-medium text-red-700":""}>Next follow-up {fmtDate(l.nextFollowUp)}{l.followUpOverdue&&" (overdue)"}</span>}{l.deal&&<span>Deal: {l.deal.name} · {inr(l.deal.value)} · {human(l.deal.stage)}</span>}</div>
     {l.interestedServices&&<div className="mt-1 text-xs text-slate-500">Interested in: {l.interestedServices}</div>}
     {l.lostReason&&!open&&<div className="mt-1 text-xs text-red-700">Reason: {l.lostReason}</div>}
    </button></div>
    {l.canEdit&&<div className="flex flex-wrap gap-2 border-t pt-3 dark:border-[#1e3238]">
     {open&&<button className="btn2" onClick={()=>setDlg({kind:"contact",lead:l})}>Record contact</button>}
     {open&&<button className="btn2" onClick={()=>setDlg({kind:"follow",lead:l})}>{l.nextFollowUp?"Reschedule follow-up":"Schedule follow-up"}</button>}
     {["NEW","CONTACTED","UNQUALIFIED"].includes(l.status)&&<button className="btn2" onClick={()=>act(setLeadQualification({id:l.id,qualified:true}),"Lead qualified")}>Qualify</button>}
     {["NEW","CONTACTED","QUALIFIED"].includes(l.status)&&<button className="btn2" onClick={()=>{const r=prompt("Why is this lead not a fit? (optional)");if(r!==null)act(setLeadQualification({id:l.id,qualified:false,reason:r}),"Lead disqualified")}}>Disqualify</button>}
     {open&&<button className="btn2" onClick={()=>setDlg({kind:"quote",lead:l})}>{l.status==="QUOTATION_GIVEN"?"Update quotation":"Record quotation"}</button>}
     {open&&<button className="btn2 !bg-[#1F6CB4] !text-white" onClick={()=>{if(confirm(l.deal?`Mark the quotation for ${l.institutionName} as accepted? The deal will be marked Won.`:`Convert ${l.institutionName}? An institution, contact and a new Prospect deal will be created.`))act(convertLead({id:l.id}),`${l.institutionName} converted.`)}}>Convert</button>}
     {open&&<button className="btn2" onClick={()=>setDlg({kind:"lost",lead:l})}>Mark lost</button>}
     {["LOST","UNQUALIFIED"].includes(l.status)&&<button className="btn2" onClick={()=>act(reopenLead({id:l.id}),"Lead reopened")}>Reopen</button>}
     <button className="btn2" onClick={()=>setDlg({kind:"form",lead:l})}>Edit</button>
     {admin&&<button className="btn2 !text-red-700" onClick={()=>{if(confirm(`Delete the lead for ${l.institutionName}? This cannot be undone.`))act(deleteLead({id:l.id}),"Lead deleted")}}>Delete</button>}
    </div>}
   </article>})}
  </section>

  {dlg?.kind==="form"&&<LeadForm lead={dlg.lead} admin={admin} people={people} onClose={close} save={async v=>{const r=dlg.lead?await act(updateLead({id:dlg.lead.id,...v}),"Lead updated"):await act(createLead(v),"Lead added");if(r)close()}}/>}
  {dlg?.kind==="contact"&&<ContactResult lead={dlg.lead} onClose={close} save={async(kind,successful,note)=>{const r=await act(recordLeadContact({id:dlg.lead.id,kind,successful,note}),successful?"Contact recorded":"Recorded as unsuccessful. Schedule another follow-up.");if(r){close();if(!successful)setDlg({kind:"follow",lead:dlg.lead})}}}/>}
  {dlg?.kind==="follow"&&<FollowForm lead={dlg.lead} onClose={close} save={async v=>{if(await act(scheduleLeadFollowUp({id:dlg.lead.id,...v}),"Follow-up scheduled"))close()}}/>}
  {dlg?.kind==="quote"&&<QuoteForm lead={dlg.lead} onClose={close} save={async v=>{if(await act(recordQuotation({id:dlg.lead.id,...v}),"Quotation saved. The linked deal is in the Proposal stage."))close()}}/>}
  {dlg?.kind==="lost"&&<LostForm lead={dlg.lead} onClose={close} save={async reason=>{if(await act(markLeadLost({id:dlg.lead.id,reason}),"Lead marked lost"))close()}}/>}
  {dlg?.kind==="detail"&&<LeadDetail lead={dlg.lead} onClose={close}/>}
 </main>}

function LeadForm({lead,admin,people,onClose,save}:{lead?:Lead;admin:boolean;people:{id:string;name:string}[];onClose:()=>void;save:(v:typeof blank)=>Promise<void>}){
 const [v,setV]=useState(lead?{contactName:lead.contactName,institutionName:lead.institutionName,source:lead.source,leadType:lead.leadType,contactRole:lead.contactRole,phone:lead.phone,email:lead.email,interestedServices:lead.interestedServices,notes:lead.notes,nextFollowUp:lead.nextFollowUp,ownerId:lead.ownerId??""}:blank);
 const set=(k:keyof typeof blank)=>(e:{target:{value:string}})=>setV({...v,[k]:e.target.value});
 return <Modal open wide title={lead?"Edit lead":"New lead"} subtitle={lead?undefined:"You become the owner unless an admin assigns someone else."} onClose={onClose}>
  <ModalForm submitLabel={lead?"Save changes":"Add lead"} onCancel={onClose} onSubmit={()=>{const {ownerId,nextFollowUp,...rest}=v;return save({...rest,nextFollowUp,ownerId:admin?ownerId:(lead?.ownerId??"")} as typeof blank)}}>
   <div className="grid gap-3 sm:grid-cols-2">
    <Field label="Lead name (organisation or person)" required><input required maxLength={150} value={v.institutionName} onChange={set("institutionName")} className={field}/></Field>
    <Field label="Type" required><select value={v.leadType} onChange={set("leadType")} className={field}>{TYPES.map(t=><option key={t}>{t}</option>)}</select></Field>
    <Field label="Contact person" required><input required maxLength={120} value={v.contactName} onChange={set("contactName")} className={field}/></Field>
    <Field label="Contact role"><select value={v.contactRole} onChange={set("contactRole")} className={field}><option value="">—</option>{ROLES.map(t=><option key={t}>{t}</option>)}</select></Field>
    <Field label="Phone"><input type="tel" maxLength={30} value={v.phone} onChange={set("phone")} className={field}/></Field>
    <Field label="Email"><input type="email" maxLength={120} value={v.email} onChange={set("email")} className={field}/></Field>
    <Field label="Source"><select value={v.source} onChange={set("source")} className={field}>{[...new Set([...SOURCES,v.source])].map(t=><option key={t}>{t}</option>)}</select></Field>
    {admin?<Field label="Owner (salesperson)"><select value={v.ownerId} onChange={set("ownerId")} className={field}><option value="">{lead?"Unassigned":"Me"}</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>:<div/>}
    <Field label="Interested services" hint="e.g. Robotics lab, Teacher training, Workshops" className="sm:col-span-2"><input maxLength={500} value={v.interestedServices} onChange={set("interestedServices")} className={field}/></Field>
    {!lead&&<Field label="First follow-up date" hint="Optional. Use “Schedule follow-up” later to assign a task."><input type="date" value={v.nextFollowUp} onChange={set("nextFollowUp")} className={field}/></Field>}
    <Field label="Notes" className="sm:col-span-2"><textarea rows={3} maxLength={2000} value={v.notes} onChange={set("notes")} className={field}/></Field>
   </div></ModalForm></Modal>}

function ContactResult({lead,onClose,save}:{lead:Lead;onClose:()=>void;save:(kind:string,ok:boolean,note:string)=>Promise<void>}){
 const [kind,setKind]=useState("CALL");const [ok,setOk]=useState("yes");const [note,setNote]=useState("");
 return <Modal open title="Record contact result" subtitle={`${lead.institutionName} · ${lead.contactName}`} onClose={onClose}>
  <ModalForm submitLabel="Save result" onCancel={onClose} onSubmit={()=>save(kind,ok==="yes",note)}>
   <Field label="How did you contact them?" required><select value={kind} onChange={e=>setKind(e.target.value)} className={field}>{METHODS.map(([k,t])=><option key={k} value={k}>{t}</option>)}</select></Field>
   <fieldset className="text-sm"><legend className="mb-1 font-medium">Was the contact successful?<span className="text-red-600">*</span></legend><div className="flex gap-4"><label className="flex items-center gap-2"><input type="radio" checked={ok==="yes"} onChange={()=>setOk("yes")}/>Yes, we spoke</label><label className="flex items-center gap-2"><input type="radio" checked={ok==="no"} onChange={()=>setOk("no")}/>No answer / not reached</label></div></fieldset>
   <Field label="Note"><textarea rows={3} maxLength={500} value={note} onChange={e=>setNote(e.target.value)} className={field} placeholder="What was discussed, what they need, next step…"/></Field>
  </ModalForm></Modal>}

function FollowForm({lead,onClose,save}:{lead:Lead;onClose:()=>void;save:(v:{dueDate:string;kind:string;priority:string;what:string})=>Promise<void>}){
 const [v,setV]=useState({dueDate:lead.nextFollowUp||localToday(),kind:"CALL",priority:"MEDIUM",what:""});
 return <Modal open title="Schedule follow-up" subtitle={`Assigned to ${lead.ownerName||"you"}. It appears in Follow-ups, the Inbox and the Calendar.`} onClose={onClose}>
  <ModalForm submitLabel="Schedule" onCancel={onClose} onSubmit={()=>save(v)}>
   <div className="grid gap-3 sm:grid-cols-2"><Field label="Date" required><input type="date" required min={localToday()} value={v.dueDate} onChange={e=>setV({...v,dueDate:e.target.value})} className={field}/></Field>
    <Field label="Type"><select value={v.kind} onChange={e=>setV({...v,kind:e.target.value})} className={field}>{["CALL","VISIT","MEETING","TASK"].map(x=><option key={x} value={x}>{human(x)}</option>)}</select></Field>
    <Field label="Priority"><select value={v.priority} onChange={e=>setV({...v,priority:e.target.value})} className={field}>{["HIGH","MEDIUM","LOW"].map(x=><option key={x} value={x}>{human(x)}</option>)}</select></Field>
    <Field label="Details" className="sm:col-span-2"><input maxLength={200} value={v.what} onChange={e=>setV({...v,what:e.target.value})} placeholder={`Contact ${lead.contactName} (${lead.institutionName})`} className={field}/></Field></div>
  </ModalForm></Modal>}

function QuoteForm({lead,onClose,save}:{lead:Lead;onClose:()=>void;save:(v:{value:string;expectedClose:string;dealName:string})=>Promise<void>}){
 const [v,setV]=useState({value:lead.deal?String(lead.deal.value):"",expectedClose:"",dealName:lead.deal?.name??""});
 return <Modal open title={lead.deal?"Update quotation":"Record quotation"} subtitle="Creates or updates the linked deal in the Proposal stage." onClose={onClose}>
  <ModalForm submitLabel="Save quotation" onCancel={onClose} onSubmit={()=>save(v)}>
   <Field label="Quotation value (₹)" required><input type="number" required min="0" step="0.01" value={v.value} onChange={e=>setV({...v,value:e.target.value})} className={field}/></Field>
   <Field label="Expected close date"><input type="date" value={v.expectedClose} onChange={e=>setV({...v,expectedClose:e.target.value})} className={field}/></Field>
   {!lead.deal&&<Field label="Deal name"><input maxLength={150} value={v.dealName} onChange={e=>setV({...v,dealName:e.target.value})} placeholder={`${lead.institutionName}: quotation`} className={field}/></Field>}
  </ModalForm></Modal>}

function LostForm({lead,onClose,save}:{lead:Lead;onClose:()=>void;save:(reason:string)=>Promise<void>}){
 const [r,setR]=useState("");const QUICK=["Quotation not converted","Budget not available","Chose a competitor","No response","Not interested"];
 return <Modal open title="Mark lead as lost" subtitle={lead.deal?"The linked deal will also be marked Lost.":lead.institutionName} onClose={onClose}>
  <ModalForm danger submitLabel="Mark lost" onCancel={onClose} onSubmit={()=>save(r)}>
   <Field label="Reason" required><input required maxLength={300} value={r} onChange={e=>setR(e.target.value)} className={field}/></Field>
   <div className="flex flex-wrap gap-1">{QUICK.map(x=><button type="button" key={x} className="btn2" onClick={()=>setR(x)}>{x}</button>)}</div>
  </ModalForm></Modal>}

function LeadDetail({lead,onClose}:{lead:Lead;onClose:()=>void}){
 const {data:acts,loading,error}=useDb(()=>listActivities({leadId:lead.id}),[],[lead.id]);
 return <Modal open wide title={lead.institutionName} subtitle={`${lead.leadType} · ${human(lead.status)} · Owner ${lead.ownerName||"unassigned"}`} onClose={onClose}>
  <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">{[["Contact",`${lead.contactName}${lead.contactRole?` (${lead.contactRole})`:""}`],["Phone",lead.phone],["Email",lead.email],["Source",lead.source],["Interested in",lead.interestedServices],["Next follow-up",lead.nextFollowUp?fmtDate(lead.nextFollowUp):""],["Deal",lead.deal?`${lead.deal.name} · ${inr(lead.deal.value)} · ${human(lead.deal.stage)}`:""],["Lost / disqualified reason",lead.lostReason]].filter(([,v])=>v).map(([k,v])=><div key={k}><dt className="text-xs text-slate-500">{k}</dt><dd>{v}</dd></div>)}</dl>
  {lead.notes&&<p className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm dark:bg-[#0f1d22]">{lead.notes}</p>}
  <h3 className="mt-4 mb-2 font-semibold">Contact history</h3><Status loading={loading} error={error}/>
  {!loading&&!acts.length?<p className="text-sm text-slate-500">No contact logged yet.</p>:<ol className="space-y-2">{acts.map(a=><li key={a.id} className="rounded-xl border p-3 text-sm dark:border-[#1e3238]"><div className="flex flex-wrap items-center gap-2"><Badge tone="brand">{a.kind}</Badge><span className="font-medium">{a.summary}</span><span className="text-xs text-slate-500">{fmtDateTime(a.occurredAt)} · {a.byName}</span></div>{a.outcome&&<div className="mt-1 text-slate-600 dark:text-slate-300">{a.outcome}</div>}</li>)}</ol>}
 </Modal>}
