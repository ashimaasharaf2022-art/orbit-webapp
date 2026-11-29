"use client";
import { useMemo, useState } from "react";
import { convertLead, createLead, deleteLead, listLeads, markLeadContacted } from "../actions/crm";
import { Status, useAct, useDb } from "./useDb";
import { Msg, inp } from "./useLS";

const SOURCES = ["Website", "Referral", "Event", "Call", "Social media", "Other"];
const pill = "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium";
export default function LeadsPage({ role }: { role: string; company?: string; user?: string }) {
  const { data: rows, loading, error, reload } = useDb(listLeads, []);
  const [msg, setMsg] = useState(""); const act = useAct(reload, setMsg);
  const [form, setForm] = useState({ name: "", org: "", source: "Website" });
  const [query, setQuery] = useState(""); const [status, setStatus] = useState("ALL");
  const admin = role === "owner" || role === "admin";
  const filtered = useMemo(() => rows.filter(l => {
    const q = query.trim().toLowerCase();
    return (!q || `${l.contactName} ${l.institutionName} ${l.ownerName} ${l.source}`.toLowerCase().includes(q)) && (status === "ALL" || l.status === status);
  }), [rows, query, status]);
  const counts = { total: rows.length, new: rows.filter(x => x.status === "NEW").length, contacted: rows.filter(x => x.status === "CONTACTED").length, converted: rows.filter(x => x.status === "CONVERTED").length };
  return <main className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-semibold">Leads</h1><p className="mt-1 text-sm text-slate-500">Capture prospects, track conversations and convert qualified leads into deals.</p></div><span className="text-xs text-slate-500">Everyone can view · Owner/Manager/Admin can edit according to record ownership · Admin/Owner can delete</span></header>
    <Msg m={msg}/><Status loading={loading} error={error}/>
    <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[["All leads",counts.total],["New",counts.new],["Contacted",counts.contacted],["Converted",counts.converted]].map(([label,value])=><div key={label} className="card"><div className="text-xs text-slate-500">{label}</div><div className="mt-1 text-2xl font-semibold">{value}</div></div>)}</section>
    <section className="card space-y-3"><div><h2 className="font-semibold">Add a lead</h2><p className="text-xs text-slate-500">The signed-in user becomes the lead owner.</p></div><form className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" onSubmit={async e=>{e.preventDefault();if(await act(createLead({contactName:form.name,institutionName:form.org,source:form.source}),"Lead added"))setForm({name:"",org:"",source:"Website"})}}><input required maxLength={120} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Contact person *" className={inp}/><input required maxLength={150} value={form.org} onChange={e=>setForm({...form,org:e.target.value})} placeholder="Institution / company *" className={inp}/><select value={form.source} onChange={e=>setForm({...form,source:e.target.value})} className={inp}>{SOURCES.map(s=><option key={s}>{s}</option>)}</select><button className="btn" type="submit">Add lead</button></form></section>
    <section className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Lead register <span className="text-sm font-normal text-slate-500">({filtered.length})</span></h2><div className="flex flex-wrap gap-2"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search contact, institution, owner…" className={`${inp} min-w-56`}/><select value={status} onChange={e=>setStatus(e.target.value)} className={inp}><option value="ALL">All statuses</option><option value="NEW">New</option><option value="CONTACTED">Contacted</option><option value="CONVERTED">Converted</option></select></div></div>
      {!loading && filtered.length===0 ? <div className="card py-10 text-center text-sm text-slate-500">{rows.length ? "No leads match your filters." : "No leads yet. Add your first prospect above."}</div> : filtered.map(l=><article key={l.id} className="card flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><div className="font-semibold">{l.institutionName}</div><div className="mt-1 text-sm text-slate-600 dark:text-slate-300">{l.contactName} <span className="text-slate-400">·</span> {l.source}</div><div className="mt-2 flex flex-wrap items-center gap-2"><span className={`${pill} ${l.status==="CONVERTED"?"bg-emerald-100 text-emerald-700":l.status==="CONTACTED"?"bg-sky-100 text-sky-700":"bg-amber-100 text-amber-700"}`}>{l.status.toLowerCase()}</span><span className="text-xs text-slate-500">Owner: {l.ownerName||"Unassigned"}</span>{!l.canEdit&&<span className={`${pill} bg-slate-100 text-slate-600`}>View only</span>}</div></div><div className="flex flex-wrap gap-2">{l.status==="NEW"&&<button className="btn2" disabled={!l.canEdit} onClick={()=>act(markLeadContacted({id:l.id}),"Marked as contacted")}>Mark contacted</button>}{l.status!=="CONVERTED"&&<button className="btn" disabled={!l.canEdit} onClick={()=>{if(confirm(`Convert ${l.institutionName} into an institution, contact and deal?`))act(convertLead({id:l.id}),`Converted ${l.institutionName}. A contact and deal were created.`)}}>Convert to deal</button>}{admin&&<button className="btn2" onClick={()=>{if(confirm(`Delete lead for ${l.institutionName}?`))act(deleteLead({id:l.id}),"Lead deleted")}}>Delete</button>}</div></article>)}
    </section>
  </main>;
}
