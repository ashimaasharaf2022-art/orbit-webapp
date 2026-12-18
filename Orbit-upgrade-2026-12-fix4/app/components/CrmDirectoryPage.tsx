"use client";
import {useMemo,useState} from "react";
import {Plus} from "lucide-react";
import {getPeople} from "../actions/auth";
import {createContact,createInstitution,deleteContact,deleteInstitution,institutionDetail,listContacts,listInstitutions,updateContact,updateInstitution} from "../actions/crm";
import {Status,useAct,useDb} from "./useDb";
import {Msg} from "./useLS";
import {Badge,Empty,Field,Modal,ModalForm,PageHeader,StatCard,field,fmtDate,fmtDateTime,human,inr,type Row} from "./ui";

type Org=Row<typeof listInstitutions>;
type Person=Row<typeof listContacts>;
const KINDS=["School","College","Company","Group","Other"];
const STATUSES=["NEW","IN_PROGRESS","ACTIVE","INACTIVE"];

export default function CrmDirectoryPage({mode,role}:{mode:"orgs"|"contacts";role:string;company?:string}){
 const admin=role==="owner"||role==="admin";const orgs=useDb(listInstitutions,[]);const cts=useDb(listContacts,[]);const {data:people}=useDb(getPeople,[] as {id:string;name:string}[]);
 const [msg,setMsg]=useState("");const act=useAct(async()=>{await orgs.reload();await cts.reload()},setMsg);const [q,setQ]=useState("");const [st,setSt]=useState("ALL");
 const [orgDlg,setOrgDlg]=useState<{org?:Org}|null>(null);const [ctDlg,setCtDlg]=useState<{c?:Person}|null>(null);const [detail,setDetail]=useState<string|null>(null);
 const orgRows=useMemo(()=>orgs.data.filter(o=>`${o.name} ${o.city} ${o.kind} ${o.ownerName} ${o.email} ${o.phone}`.toLowerCase().includes(q.toLowerCase())&&(st==="ALL"||o.status===st)),[orgs.data,q,st]);
 const contactRows=useMemo(()=>cts.data.filter(c=>`${c.name} ${c.title} ${c.phone} ${c.email} ${c.institution}`.toLowerCase().includes(q.toLowerCase())),[cts.data,q]);

 if(mode==="orgs")return <main className="space-y-5">
  <PageHeader title="Institutions" subtitle="Schools, colleges and companies you sell to. Open an account to see its contacts, leads, deals and activity in one place." actions={<button className="btn inline-flex items-center gap-1" onClick={()=>setOrgDlg({})}><Plus size={15}/>New institution</button>}/>
  <Msg m={msg}/><Status loading={orgs.loading} error={orgs.error}/>
  <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">{STATUSES.map(s=><StatCard key={s} label={human(s)} value={orgs.data.filter(o=>o.status===s).length} onClick={()=>setSt(st===s?"ALL":s)} active={st===s}/>)}</section>
  <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Directory <span className="text-sm font-normal text-slate-500">({orgRows.length})</span></h2><input aria-label="Search institutions" value={q} onChange={e=>setQ(e.target.value)} placeholder="Search name, city, owner…" className={`${field} min-w-56 sm:w-72`}/></div>
  {!orgs.loading&&!orgRows.length?<Empty title={orgs.data.length?"No institutions match":"No institutions yet"} hint={orgs.data.length?"Try another search or status.":"Add one, or convert a lead to create it automatically."}/>:
  <div className="grid gap-3 md:grid-cols-2">{orgRows.map(o=><article key={o.id} className="card space-y-2">
   <div className="flex flex-wrap items-start justify-between gap-2"><button type="button" className="min-w-0 text-left" onClick={()=>setDetail(o.id)}><div className="font-semibold hover:text-[#1F6CB4]">{o.name}</div><div className="mt-0.5 text-xs text-slate-500">{o.kind} · {o.city||"City not added"} · Owner {o.ownerName||"unassigned"}</div></button><Badge>{o.status}</Badge></div>
   <div className="flex flex-wrap gap-x-4 text-xs text-slate-500"><span>{o.contacts} contact(s)</span><span>{o.leads} lead(s)</span><span>{o.deals} deal(s) · {inr(o.dealValue)}</span>{o.wonValue>0&&<span className="text-emerald-700">Won {inr(o.wonValue)}</span>}</div>
   <div className="flex flex-wrap gap-2"><button className="btn2" onClick={()=>setDetail(o.id)}>Open</button>{o.canEdit&&<button className="btn2" onClick={()=>setOrgDlg({org:o})}>Edit</button>}{admin&&<button className="btn2 !text-red-700" onClick={()=>{if(confirm(`Delete ${o.name}? Institutions linked to deals or programmes cannot be deleted.`))act(deleteInstitution({id:o.id}),"Institution deleted")}}>Delete</button>}</div>
  </article>)}</div>}
  {orgDlg&&<OrgForm org={orgDlg.org} admin={admin} people={people} onClose={()=>setOrgDlg(null)} save={async v=>{const r=orgDlg.org?await act(updateInstitution({id:orgDlg.org.id,...v}),"Institution updated"):await act(createInstitution(v),"Institution added");if(r)setOrgDlg(null)}}/>}
  {detail&&<OrgDetail id={detail} onClose={()=>setDetail(null)}/>}
 </main>;

 return <main className="space-y-5">
  <PageHeader title="Contacts" subtitle="People at your institutions. Email and phone numbers are checked so the same person is not added twice." actions={<button className="btn inline-flex items-center gap-1" onClick={()=>setCtDlg({})}><Plus size={15}/>New contact</button>}/>
  <Msg m={msg}/><Status loading={cts.loading} error={cts.error}/>
  <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Contact directory <span className="text-sm font-normal text-slate-500">({contactRows.length})</span></h2><input aria-label="Search contacts" value={q} onChange={e=>setQ(e.target.value)} placeholder="Search name, institution, email…" className={`${field} min-w-56 sm:w-72`}/></div>
  {!cts.loading&&!contactRows.length?<Empty title={cts.data.length?"No contacts match":"No contacts yet"} hint={cts.data.length?"Try another search.":"Add a contact, or convert a lead to create one automatically."}/>:
  <section className="card overflow-x-auto !p-0"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-[#0f1d22]"><tr>{["Name","Institution","Phone","Email",""].map(h=><th key={h} className="whitespace-nowrap px-4 py-3">{h}</th>)}</tr></thead>
   <tbody>{contactRows.map(c=><tr key={c.id} className="border-t align-top dark:border-[#1e3238]"><td className="px-4 py-3"><div className="font-medium">{c.name}</div><div className="text-xs text-slate-500">{c.title||"—"}</div></td><td className="px-4 py-3">{c.institution||<span className="text-slate-400">Not linked</span>}</td><td className="px-4 py-3">{c.phone?<a className="hover:text-[#1F6CB4]" href={`tel:${c.phone}`}>{c.phone}</a>:"—"}</td><td className="px-4 py-3">{c.email?<a className="hover:text-[#1F6CB4]" href={`mailto:${c.email}`}>{c.email}</a>:"—"}</td>
    <td className="whitespace-nowrap px-4 py-3 text-right">{c.canEdit&&<button className="btn2" onClick={()=>setCtDlg({c})}>Edit</button>} {admin&&<button className="btn2 !text-red-700" onClick={()=>{if(confirm(`Delete contact ${c.name}?`))act(deleteContact({id:c.id}),"Contact deleted")}}>Delete</button>}</td></tr>)}</tbody></table></section>}
  {ctDlg&&<ContactForm c={ctDlg.c} orgs={orgs.data} onClose={()=>setCtDlg(null)} save={async v=>{const r=ctDlg.c?await act(updateContact({id:ctDlg.c.id,...v}),"Contact updated"):await act(createContact(v),"Contact added");if(r)setCtDlg(null)}}/>}
 </main>}

function OrgForm({org,admin,people,onClose,save}:{org?:Org;admin:boolean;people:{id:string;name:string}[];onClose:()=>void;save:(v:Record<string,string>)=>Promise<void>}){
 const [v,setV]=useState({name:org?.name??"",kind:org?.kind??"School",status:org?.status??"ACTIVE",city:org?.city??"",address:org?.address??"",phone:org?.phone??"",email:org?.email??"",website:org?.website??"",notes:org?.notes??"",ownerId:org?.ownerId??""});
 const set=(k:keyof typeof v)=>(e:{target:{value:string}})=>setV({...v,[k]:e.target.value});
 return <Modal open wide title={org?"Edit institution":"New institution"} onClose={onClose}><ModalForm submitLabel={org?"Save changes":"Add institution"} onCancel={onClose} onSubmit={()=>{const rest:Partial<typeof v>={...v};delete rest.ownerId;return save((admin?v:rest) as Record<string,string>)}}>
  <div className="grid gap-3 sm:grid-cols-2">
   <Field label="Name" required><input required maxLength={150} value={v.name} onChange={set("name")} className={field}/></Field>
   <Field label="Type"><select value={v.kind} onChange={set("kind")} className={field}>{[...new Set([...KINDS,v.kind])].map(k=><option key={k}>{k}</option>)}</select></Field>
   <Field label="Status"><select value={v.status} onChange={set("status")} className={field}>{STATUSES.map(s=><option key={s} value={s}>{human(s)}</option>)}</select></Field>
   {admin?<Field label="Account owner"><select value={v.ownerId} onChange={set("ownerId")} className={field}><option value="">{org?"Unassigned":"Me"}</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>:<div/>}
   <Field label="City"><input maxLength={80} value={v.city} onChange={set("city")} className={field}/></Field>
   <Field label="Phone"><input type="tel" maxLength={30} value={v.phone} onChange={set("phone")} className={field}/></Field>
   <Field label="Email"><input type="email" maxLength={120} value={v.email} onChange={set("email")} className={field}/></Field>
   <Field label="Website"><input maxLength={200} value={v.website} onChange={set("website")} className={field}/></Field>
   <Field label="Address" className="sm:col-span-2"><input maxLength={300} value={v.address} onChange={set("address")} className={field}/></Field>
   <Field label="Notes" className="sm:col-span-2"><textarea rows={3} maxLength={2000} value={v.notes} onChange={set("notes")} className={field}/></Field>
  </div></ModalForm></Modal>}

function ContactForm({c,orgs,onClose,save}:{c?:Person;orgs:Org[];onClose:()=>void;save:(v:Record<string,string>)=>Promise<void>}){
 const [v,setV]=useState({name:c?.name??"",institutionId:c?.institutionId??"",title:c?.title??"",phone:c?.phone??"",email:c?.email??"",notes:c?.notes??""});
 const set=(k:keyof typeof v)=>(e:{target:{value:string}})=>setV({...v,[k]:e.target.value});
 return <Modal open title={c?"Edit contact":"New contact"} onClose={onClose}><ModalForm submitLabel={c?"Save changes":"Add contact"} onCancel={onClose} onSubmit={()=>save(v)}>
  <Field label="Full name" required><input required maxLength={120} value={v.name} onChange={set("name")} className={field}/></Field>
  <Field label="Institution"><select value={v.institutionId} onChange={set("institutionId")} className={field}><option value="">Not linked</option>{orgs.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></Field>
  <div className="grid gap-3 sm:grid-cols-2"><Field label="Job title / role"><input maxLength={80} value={v.title} onChange={set("title")} className={field}/></Field><Field label="Phone"><input type="tel" maxLength={30} value={v.phone} onChange={set("phone")} className={field}/></Field></div>
  <Field label="Email"><input type="email" maxLength={120} value={v.email} onChange={set("email")} className={field}/></Field>
  <Field label="Notes"><textarea rows={2} maxLength={2000} value={v.notes} onChange={set("notes")} className={field}/></Field>
 </ModalForm></Modal>}

function OrgDetail({id,onClose}:{id:string;onClose:()=>void}){
 const {data:o,loading,error}=useDb(()=>institutionDetail({id}),null as null|Extract<Awaited<ReturnType<typeof institutionDetail>>,{ok:true}>["data"],[id]);
 const sec="mb-2 mt-4 font-semibold";
 return <Modal open wide title={o?.name??"Institution"} subtitle={o?`${o.kind} · ${human(o.status)} · Owner ${o.ownerName||"unassigned"}`:undefined} onClose={onClose}>
  <Status loading={loading} error={error}/>
  {o&&<div className="text-sm">
   <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">{[["City",o.city],["Address",o.address],["Phone",o.phone],["Email",o.email],["Website",o.website]].filter(([,v])=>v).map(([k,v])=><div key={k}><dt className="text-xs text-slate-500">{k}</dt><dd>{v}</dd></div>)}</dl>
   {o.notes&&<p className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 dark:bg-[#0f1d22]">{o.notes}</p>}
   <h3 className={sec}>Contacts ({o.contacts.length})</h3>{o.contacts.length?<ul className="space-y-1">{o.contacts.map(k=><li key={k.id}><b>{k.name}</b>{k.title&&` · ${k.title}`}{k.phone&&` · ${k.phone}`}{k.email&&` · ${k.email}`}</li>)}</ul>:<p className="text-slate-500">No contacts.</p>}
   <h3 className={sec}>Deals ({o.deals.length})</h3>{o.deals.length?<ul className="space-y-1">{o.deals.map(d=><li key={d.id} className="flex flex-wrap items-center gap-2"><b>{d.name}</b><Badge>{d.stage}</Badge><span>{inr(d.value)}</span><span className="text-slate-500">{d.ownerName}</span></li>)}</ul>:<p className="text-slate-500">No deals.</p>}
   <h3 className={sec}>Leads ({o.leads.length})</h3>{o.leads.length?<ul className="space-y-1">{o.leads.map(l=><li key={l.id} className="flex items-center gap-2">{l.contactName}<Badge>{l.status}</Badge><span className="text-slate-500">{fmtDate(l.createdAt)}</span></li>)}</ul>:<p className="text-slate-500">No linked leads.</p>}
   <h3 className={sec}>Open follow-ups</h3>{o.followUps.length?<ul className="space-y-1">{o.followUps.map(f=><li key={f.id}>{fmtDate(f.dueDate)} · {f.what} · {f.forName}</li>)}</ul>:<p className="text-slate-500">None.</p>}
   <h3 className={sec}>Recent activity</h3>{o.activities.length?<ol className="space-y-2">{o.activities.map(a=><li key={a.id} className="rounded-xl border p-2 dark:border-[#1e3238]"><Badge tone="brand">{a.kind}</Badge> <b>{a.summary}</b> <span className="text-xs text-slate-500">{fmtDateTime(a.occurredAt)} · {a.byName}</span>{a.outcome&&<div className="mt-1">{a.outcome}</div>}</li>)}</ol>:<p className="text-slate-500">No activity logged.</p>}
  </div>}
 </Modal>}
