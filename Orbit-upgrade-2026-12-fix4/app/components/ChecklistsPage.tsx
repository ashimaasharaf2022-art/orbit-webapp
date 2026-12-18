"use client";
import {useState} from "react";
import {Camera,Check,Plus,RotateCcw} from "lucide-react";
import {checklistTeamStatus,createChecklist,listChecklists,tickItem,untickItem} from "../actions/work";
import {Status,useAct,useDb} from "./useDb";
import {Msg} from "./useLS";
import {Badge,Empty,Field,FilePicker,Modal,ModalForm,PageHeader,StatCard,field,human} from "./ui";

type C={id:string;title:string;frequency:string;photoRequired:boolean;dueToday:boolean;items:{id:string;text:string;done:boolean;note:string;photoName:string}[]};

/** Daily/weekly checklists. Same rules as before: tick with an optional note; photo checklists need a photo. */
export default function ChecklistsPage({role}:{role:string;company?:string;user?:string}){
 const admin=role==="owner"||role==="admin";
 const {data,loading,error,reload}=useDb(listChecklists,[] as C[]);
 const team=useDb(()=>admin?checklistTeamStatus():Promise.resolve({ok:true as const,data:[] as {name:string;ticks:number}[]}),[] as {name:string;ticks:number}[],[admin]);
 const [msg,setMsg]=useState("");const act=useAct(async()=>{await reload();await team.reload()},setMsg);
 const [note,setNote]=useState<Record<string,string>>({});const [creating,setCreating]=useState(false);
 const due=data.filter(c=>c.dueToday);const allItems=due.flatMap(c=>c.items);const doneItems=allItems.filter(i=>i.done).length;
 return <main className="space-y-5">
  <PageHeader title="Checklists" subtitle="Your routine tasks for today. Tick each item when it is done; add a note if something needs attention. Days off, holidays and leave are skipped." actions={admin&&<button className="btn inline-flex items-center gap-1" onClick={()=>setCreating(true)}><Plus size={15}/>New checklist</button>}/>
  <Msg m={msg}/><Status loading={loading} error={error}/>
  <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
   <StatCard label="Due today" value={due.length} hint={`${data.length} checklist${data.length===1?"":"s"} in total`}/>
   <StatCard label="Items done today" value={`${doneItems} / ${allItems.length}`} tone={allItems.length&&doneItems===allItems.length?"good":"default"}/>
   <StatCard label="Still to do" value={allItems.length-doneItems} tone={allItems.length-doneItems?"warn":"good"}/>
  </section>
  {!loading&&!data.length?<Empty title="No checklists yet" hint={admin?"Create one, for example “Lab opening checks”.":"Your manager has not set up any checklists for you."}/>:
  <div className="grid gap-4 xl:grid-cols-2">{data.map(c=>{const done=c.items.filter(i=>i.done).length,pct=c.items.length?Math.round(done*100/c.items.length):0;return <section key={c.id} className="card space-y-3">
   <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-semibold">{c.title}</h2><div className="mt-1 flex flex-wrap gap-1"><Badge tone="muted">{human(c.frequency)}</Badge>{c.photoRequired&&<Badge tone="info">Photo needed</Badge>}{!c.dueToday&&<Badge tone="muted">Not due today</Badge>}</div></div>
    <div className="text-right"><div className="text-lg font-semibold">{done}/{c.items.length}</div><div className="mt-1 h-2 w-28 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700"><div className={`h-full rounded-full ${pct===100?"bg-emerald-500":"bg-[#1F6CB4]"}`} style={{width:`${pct}%`}}/></div></div></div>
   <ul className="divide-y rounded-xl border border-[#D8E5F1] dark:divide-[#1e3238] dark:border-[#1e3238]">{c.items.map(it=><li key={it.id} className={`flex flex-col gap-2 p-3 sm:flex-row sm:items-center ${it.done?"bg-emerald-50/60 dark:bg-emerald-900/10":""}`}>
    <div className="flex min-w-0 flex-1 items-start gap-2"><span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${it.done?"border-emerald-500 bg-emerald-500 text-white":"border-slate-300"}`}>{it.done&&<Check size={13}/>}</span>
     <div className="min-w-0"><div className={it.done?"text-slate-500 line-through":"font-medium"}>{it.text}</div>{it.done&&(it.note||it.photoName)&&<div className="text-xs text-emerald-700">{it.note}{it.note&&it.photoName?" · ":""}{it.photoName&&<span className="inline-flex items-center gap-1"><Camera size={12}/>{it.photoName}</span>}</div>}</div></div>
    {c.dueToday&&(it.done?<button className="btn2 inline-flex items-center gap-1 self-start sm:self-auto" onClick={()=>act(untickItem({itemId:it.id}),"Item marked not done.")}><RotateCcw size={13}/>Undo</button>:
     <div className="flex flex-wrap items-center gap-2"><input aria-label={`Note for ${it.text}`} value={note[it.id]??""} onChange={e=>setNote({...note,[it.id]:e.target.value})} placeholder="Note (optional)" className={`${field} w-40 !py-1.5`}/>
      {c.photoRequired?<FilePicker accept="image/*" label="Add photo & tick" fileName="" onPick={f=>act(tickItem({itemId:it.id,note:note[it.id],photoName:f[0].name}),"Done.")}/>:<button className="btn inline-flex items-center gap-1" onClick={()=>act(tickItem({itemId:it.id,note:note[it.id]}),"Done.")}><Check size={14}/>Mark done</button>}</div>)}
   </li>)}</ul>
  </section>})}</div>}
  {admin&&team.data.length>0&&<section className="card"><h2 className="mb-2 font-semibold">Team progress today</h2><div className="flex flex-wrap gap-2">{team.data.map(t=><span key={t.name} className="rounded-full bg-slate-100 px-3 py-1 text-sm dark:bg-slate-700">{t.name} · <b>{t.ticks}</b> ticked</span>)}</div></section>}
  {creating&&<NewChecklist onClose={()=>setCreating(false)} save={async v=>{if(await act(createChecklist(v),"Checklist created."))setCreating(false)}}/>}
 </main>}

function NewChecklist({onClose,save}:{onClose:()=>void;save:(v:{title:string;items:string[];photoRequired:boolean})=>Promise<void>}){
 const [title,setTitle]=useState("");const [items,setItems]=useState("");const [photo,setPhoto]=useState(false);
 const list=items.split(/\n|;/).map(x=>x.trim()).filter(Boolean);
 return <Modal open title="New checklist" onClose={onClose}><ModalForm submitLabel="Create checklist" onCancel={onClose} onSubmit={()=>save({title,items:list,photoRequired:photo})}>
  <Field label="Checklist name" required hint="e.g. Lab opening checks"><input required maxLength={150} value={title} onChange={e=>setTitle(e.target.value)} className={field}/></Field>
  <Field label="Items" required hint={`One item per line. ${list.length} item${list.length===1?"":"s"}.`}><textarea required rows={6} value={items} onChange={e=>setItems(e.target.value)} placeholder={"Switch on the lab power\nCheck robot kits are charged\nLock the cupboard"} className={field}/></Field>
  <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={photo} onChange={e=>setPhoto(e.target.checked)}/>A photo is needed to tick each item</label>
 </ModalForm></Modal>}
