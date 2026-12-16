"use client";
import {useMemo,useState} from "react";
import {Plus} from "lucide-react";
import {getPeople} from "../actions/auth";
import {createDeal,dealDetail,deleteDeal,listContacts,listDeals,moveDeal,updateDeal} from "../actions/crm";
import {Status,useAct,useDb} from "./useDb";
import {Msg} from "./useLS";
import {Badge,Empty,Field,Modal,ModalForm,PageHeader,StatCard,field,fmtDate,fmtDateTime,human,inr,type Row} from "./ui";

type Deal=Row<typeof listDeals>;
const STAGES=["PROSPECT","DEMO","PROPOSAL","NEGOTIATION","WON","LOST"] as const;
type Dialog={kind:"new"}|{kind:"edit"|"lost"|"detail";deal:Deal}|null;

export default function DealsPage({role}:{role:string;company?:string;user?:string}){
 const {data:rows,loading,error,reload}=useDb(listDeals,[]);const {data:people}=useDb(getPeople,[] as {id:string;name:string}[]);
 const [msg,setMsg]=useState("");const act=useAct(reload,setMsg);const admin=role==="owner"||role==="admin";
 const [mineOnly,setMine]=useState(false);const [query,setQuery]=useState("");const [stageFilter,setStageFilter]=useState("OPEN");const [view,setView]=useState<"board"|"list">("board");
 const [dlg,setDlg]=useState<Dialog>(null);const close=()=>setDlg(null);
 const list=useMemo(()=>rows.filter(d=>(!mineOnly||d.canEdit)&&(!query.trim()||`${d.name} ${d.institution} ${d.ownerName} ${d.contactName}`.toLowerCase().includes(query.trim().toLowerCase()))&&(stageFilter==="ALL"||(stageFilter==="OPEN"?!["WON","LOST"].includes(d.stage):d.stage===stageFilter))),[rows,mineOnly,query,stageFilter]);
 const sum=(f:(d:Deal)=>boolean)=>rows.filter(f).reduce((a,d)=>a+d.value,0);
 const won=rows.filter(d=>d.stage==="WON").length,lost=rows.filter(d=>d.stage==="LOST").length;
 const move=async(d:Deal,next:string)=>{if(next==="LOST"){setDlg({kind:"lost",deal:d});return}await act(moveDeal({id:d.id,stage:next}),next==="WON"?`${d.name} marked won.`:"Deal stage updated")};
 const shown=stageFilter==="OPEN"?STAGES.filter(s=>s!=="WON"&&s!=="LOST"):stageFilter==="ALL"?STAGES:STAGES.filter(s=>s===stageFilter);
 const card=(d:Deal)=><article key={d.id} className="card space-y-2 !p-3">
  <button type="button" className="block text-left" onClick={()=>setDlg({kind:"detail",deal:d})}><div className="font-semibold hover:text-[#1F6CB4]">{d.name}</div><div className="text-sm text-slate-500">{d.institution}{d.contactName&&` · ${d.contactName}`}</div></button>
  <div className="text-lg font-semibold">{inr(d.value)}</div>
  <div className="text-xs text-slate-500">Owner: {d.ownerName||"Unassigned"}{d.expectedClose&&` · Close by ${fmtDate(d.expectedClose)}`}</div>
  {d.stage==="LOST"&&d.lostReason&&<div className="text-xs text-red-700">Lost: {d.lostReason}</div>}
  <div className="flex gap-2"><select aria-label={`Stage of ${d.name}`} disabled={!d.canEdit} value={d.stage} onChange={e=>move(d,e.target.value)} className={`${field} min-w-0 flex-1 !py-1.5 text-xs`}>{STAGES.map(x=><option key={x} value={x}>{human(x)}</option>)}</select>
   {d.canEdit&&<button className="btn2" onClick={()=>setDlg({kind:"edit",deal:d})}>Edit</button>}
   {admin&&<button className="btn2 !text-red-700" onClick={()=>{if(confirm(`Delete deal “${d.name}”? This cannot be undone.`))act(deleteDeal({id:d.id}),"Deal deleted")}}>Delete</button>}</div>
  {!d.canEdit&&<p className="text-xs text-amber-700">View only — you are not the owner.</p>}
 </article>;
 return <main className="space-y-5">
  <PageHeader title="Deal pipeline" subtitle="Track opportunities from prospect to won or lost. Every stage change is recorded for reporting." actions={<button className="btn inline-flex items-center gap-1" onClick={()=>setDlg({kind:"new"})}><Plus size={15}/>New deal</button>}/>
  <Msg m={msg}/><Status loading={loading} error={error}/>
  <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
   <StatCard label="Open pipeline" value={inr(sum(d=>!["WON","LOST"].includes(d.stage)))} hint={`${rows.filter(d=>!["WON","LOST"].includes(d.stage)).length} open deals`}/>
   <StatCard label="Won" value={inr(sum(d=>d.stage==="WON"))} tone="good" hint={`${won} deals`}/>
   <StatCard label="Lost" value={inr(sum(d=>d.stage==="LOST"))} tone="bad" hint={`${lost} deals`}/>
   <StatCard label="Win rate" value={won+lost?`${Math.round(won*100/(won+lost))}%`:"—"} hint="Won ÷ closed deals"/>
  </section>
  <section className="flex flex-wrap gap-2">
   <input aria-label="Search deals" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search deals, institutions, owners…" className={`${field} min-w-56 flex-1 sm:w-auto`}/>
   <select aria-label="Stage" value={stageFilter} onChange={e=>setStageFilter(e.target.value)} className={`${field} w-auto`}><option value="OPEN">Open deals</option><option value="ALL">All stages</option>{STAGES.map(s=><option key={s} value={s}>{human(s)}</option>)}</select>
   <button type="button" onClick={()=>setMine(!mineOnly)} className={`rounded-xl border px-3 py-2 text-sm ${mineOnly?"border-[#1F6CB4] bg-[#EAF3FB] text-[#225FAD]":"border-[#D8E5F1] bg-white dark:border-[#1e3238] dark:bg-[#132126]"}`}>{mineOnly?"Showing deals I can edit":"Only deals I can edit"}</button>
   <div className="flex overflow-hidden rounded-xl border border-[#D8E5F1] text-sm dark:border-[#1e3238]">{(["board","list"] as const).map(v=><button key={v} type="button" onClick={()=>setView(v)} className={`px-3 py-2 ${view===v?"bg-[#1F6CB4] text-white":"bg-white dark:bg-[#132126]"}`}>{v==="board"?"Board":"List"}</button>)}</div>
  </section>
  {!loading&&!rows.length?<Empty title="No deals yet" hint="Create a deal, or record a quotation on a lead to open one automatically." action={<button className="btn" onClick={()=>setDlg({kind:"new"})}>Create a deal</button>}/>:
  view==="board"?<section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{shown.map(s=>{const c=list.filter(d=>d.stage===s);return <div key={s} className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 dark:border-[#1e3238] dark:bg-[#0f1d22]"><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">{human(s)}</h2><span className="text-xs text-slate-500">{c.length} · {inr(c.reduce((a,d)=>a+d.value,0))}</span></div><div className="space-y-2">{c.map(card)}{!c.length&&<div className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-xs text-slate-400 dark:border-slate-600">No deals in this stage</div>}</div></div>})}</section>:
  <section className="card overflow-x-auto !p-0"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-[#0f1d22]"><tr>{["Deal","Institution","Owner","Stage","Value","Expected close"].map(h=><th key={h} className="whitespace-nowrap px-4 py-3">{h}</th>)}</tr></thead><tbody>{list.map(d=><tr key={d.id} className="cursor-pointer border-t hover:bg-slate-50 dark:border-[#1e3238] dark:hover:bg-[#0f1d22]" onClick={()=>setDlg({kind:"detail",deal:d})}><td className="px-4 py-3 font-medium">{d.name}</td><td className="px-4 py-3">{d.institution}</td><td className="px-4 py-3">{d.ownerName||"—"}</td><td className="px-4 py-3"><Badge>{d.stage}</Badge></td><td className="px-4 py-3">{inr(d.value)}</td><td className="px-4 py-3">{fmtDate(d.expectedClose)}</td></tr>)}{!list.length&&<tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No deals match these filters.</td></tr>}</tbody></table></section>}

  {dlg?.kind==="new"&&<NewDeal onClose={close} save={async v=>{if(await act(createDeal(v),"Deal added"))close()}}/>}
  {dlg?.kind==="edit"&&<EditDeal deal={dlg.deal} admin={admin} people={people} onClose={close} save={async v=>{if(await act(updateDeal({id:dlg.deal.id,...v}),"Deal updated"))close()}}/>}
  {dlg?.kind==="lost"&&<LostDeal deal={dlg.deal} onClose={close} save={async reason=>{if(await act(moveDeal({id:dlg.deal.id,stage:"LOST",lostReason:reason}),"Deal marked lost"))close()}}/>}
  {dlg?.kind==="detail"&&<DealDetail id={dlg.deal.id} onClose={close}/>}
 </main>}

function NewDeal({onClose,save}:{onClose:()=>void;save:(v:{name:string;institutionName:string;value:string;expectedClose:string})=>Promise<void>}){
 const [v,setV]=useState({name:"",institutionName:"",value:"",expectedClose:""});
 return <Modal open title="New deal" subtitle="You become the owner. A new institution is created if the name is not in the directory." onClose={onClose}><ModalForm submitLabel="Add deal" onCancel={onClose} onSubmit={()=>save(v)}>
  <Field label="Deal name" required><input required maxLength={150} value={v.name} onChange={e=>setV({...v,name:e.target.value})} className={field}/></Field>
  <Field label="Institution / company" required><input required maxLength={150} value={v.institutionName} onChange={e=>setV({...v,institutionName:e.target.value})} className={field}/></Field>
  <div className="grid gap-3 sm:grid-cols-2"><Field label="Estimated value (₹)"><input type="number" min="0" step="0.01" value={v.value} onChange={e=>setV({...v,value:e.target.value})} className={field}/></Field><Field label="Expected close"><input type="date" value={v.expectedClose} onChange={e=>setV({...v,expectedClose:e.target.value})} className={field}/></Field></div>
 </ModalForm></Modal>}

function EditDeal({deal,admin,people,onClose,save}:{deal:Deal;admin:boolean;people:{id:string;name:string}[];onClose:()=>void;save:(v:Record<string,string>)=>Promise<void>}){
 const {data:contacts}=useDb(listContacts,[]);
 const [v,setV]=useState({name:deal.name,value:String(deal.value),expectedClose:deal.expectedClose,contactId:deal.contactId,notes:deal.notes,ownerId:deal.ownerId??""});
 const options=contacts.filter(k=>k.institutionId===deal.institutionId||k.id===v.contactId);
 return <Modal open title="Edit deal" subtitle={deal.institution} onClose={onClose}><ModalForm submitLabel="Save changes" onCancel={onClose} onSubmit={()=>{const rest:Partial<typeof v>={...v};delete rest.ownerId;return save((admin?v:rest) as Record<string,string>)}}>
  <Field label="Deal name" required><input required maxLength={150} value={v.name} onChange={e=>setV({...v,name:e.target.value})} className={field}/></Field>
  <div className="grid gap-3 sm:grid-cols-2"><Field label="Value (₹)"><input type="number" min="0" step="0.01" value={v.value} onChange={e=>setV({...v,value:e.target.value})} className={field}/></Field><Field label="Expected close"><input type="date" value={v.expectedClose} onChange={e=>setV({...v,expectedClose:e.target.value})} className={field}/></Field>
   <Field label="Primary contact"><select value={v.contactId} onChange={e=>setV({...v,contactId:e.target.value})} className={field}><option value="">—</option>{options.map(k=><option key={k.id} value={k.id}>{k.name}</option>)}</select></Field>
   {admin&&<Field label="Owner"><select value={v.ownerId} onChange={e=>setV({...v,ownerId:e.target.value})} className={field}><option value="">Unassigned</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}</div>
  <Field label="Notes"><textarea rows={3} maxLength={2000} value={v.notes} onChange={e=>setV({...v,notes:e.target.value})} className={field}/></Field>
 </ModalForm></Modal>}

function LostDeal({deal,onClose,save}:{deal:Deal;onClose:()=>void;save:(r:string)=>Promise<void>}){
 const [r,setR]=useState("");
 return <Modal open title="Mark deal as lost" subtitle={deal.name} onClose={onClose}><ModalForm danger submitLabel="Mark lost" onCancel={onClose} onSubmit={()=>save(r)}>
  <Field label="Reason" hint="Used in CRM reports to understand why deals are lost."><input maxLength={300} value={r} onChange={e=>setR(e.target.value)} className={field}/></Field>
 </ModalForm></Modal>}

function DealDetail({id,onClose}:{id:string;onClose:()=>void}){
 const {data:d,loading,error}=useDb(()=>dealDetail({id}),null as null|Extract<Awaited<ReturnType<typeof dealDetail>>,{ok:true}>["data"],[id]);
 return <Modal open wide title={d?.name??"Deal"} subtitle={d?`${d.institution} · ${inr(d.value)} · Owner ${d.ownerName||"unassigned"}`:undefined} onClose={onClose}>
  <Status loading={loading} error={error}/>
  {d&&<div className="space-y-4 text-sm">
   <div className="flex flex-wrap gap-2"><Badge>{d.stage}</Badge>{d.expectedClose&&<Badge tone="muted">Close by {fmtDate(d.expectedClose)}</Badge>}{d.contactName&&<Badge tone="muted">Contact: {d.contactName}</Badge>}</div>
   {d.lostReason&&<p className="text-red-700">Lost reason: {d.lostReason}</p>}{d.notes&&<p className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3 dark:bg-[#0f1d22]">{d.notes}</p>}
   <div><h3 className="mb-2 font-semibold">Stage history</h3>{d.history.length?<ol className="space-y-1">{d.history.map((h,i)=><li key={i} className="flex flex-wrap gap-2"><span className="text-slate-500">{fmtDateTime(h.at)}</span><span>{h.from?`${human(h.from)} → `:"Created in "}<b>{human(h.to)}</b></span>{h.byName&&<span className="text-slate-500">by {h.byName}</span>}</li>)}</ol>:<p className="text-slate-500">No stage changes recorded yet (history starts from this upgrade).</p>}</div>
   <div><h3 className="mb-2 font-semibold">Activities</h3>{d.activities.length?<ol className="space-y-2">{d.activities.map(a=><li key={a.id} className="rounded-xl border p-3 dark:border-[#1e3238]"><Badge tone="brand">{a.kind}</Badge> <b>{a.summary}</b> <span className="text-xs text-slate-500">{fmtDateTime(a.occurredAt)} · {a.byName}</span>{a.outcome&&<div className="mt-1">{a.outcome}</div>}</li>)}</ol>:<p className="text-slate-500">No activities logged. Use CRM → Activities to log calls and meetings.</p>}</div>
   <div><h3 className="mb-2 font-semibold">Follow-ups</h3>{d.followUps.length?<ul className="space-y-1">{d.followUps.map(f=><li key={f.id} className={f.done?"text-slate-400 line-through":""}>{fmtDate(f.dueDate)} · {f.what} · {f.forName}</li>)}</ul>:<p className="text-slate-500">None scheduled.</p>}</div>
  </div>}
 </Modal>}
