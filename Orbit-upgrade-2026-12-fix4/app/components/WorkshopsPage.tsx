"use client";
import {useState} from "react";
import {Minus,Plus,Search} from "lucide-react";
import {addParticipant,createWorkshop,listWorkshops,setAttendance,takeFee} from "../actions/ops";
import {Status,useAct,useDb} from "./useDb";
import {Msg} from "./useLS";
import {Badge,Empty,Field,Modal,ModalForm,PageHeader,StatCard,field,human,inr} from "./ui";

type W={id:string;name:string;kind:string;host:string;days:number;fee:number;feePayer:string;participants:{id:string;name:string;feePaid:boolean;receiptNo:string;attendedDays:number;attendancePct:number}[]};
const KINDS=[["WORKSHOP","Workshop"],["INTERNSHIP","Internship"],["TEACHER_TRAINING","Teacher training"],["BOOTCAMP","Bootcamp"]] as const;
const PAYERS:Record<string,string>={PARTICIPANT:"Participant pays",HOST:"Host pays",FREE:"Free"};
const kindLabel=(k:string)=>KINDS.find(x=>x[0]===k)?.[1]??human(k);

/** Workshops, internships, trainings and bootcamps: programmes, participants, attendance and fee receipts. */
export default function WorkshopsPage({role}:{role:string;company?:string;user?:string}){
 const admin=role==="owner"||role==="admin";
 const {data:ws,loading,error,reload}=useDb<W[]>(listWorkshops,[]);
 const [msg,setMsg]=useState("");const act=useAct(reload,setMsg);
 const [sel,setSel]=useState<string|null>(null);const [kind,setKind]=useState("ALL");const [q,setQ]=useState("");
 const [creating,setCreating]=useState(false);const [nm,setNm]=useState("");
 const list=ws.filter(x=>(kind==="ALL"||x.kind===kind)&&(!q.trim()||`${x.name} ${x.host}`.toLowerCase().includes(q.trim().toLowerCase())));
 const w=ws.find(x=>x.id===sel)??list[0];
 const all=ws.flatMap(x=>x.participants.map(p=>({...p,w:x})));
 const feesDue=all.filter(p=>p.w.feePayer==="PARTICIPANT"&&!p.feePaid);
 const collected=all.filter(p=>p.feePaid).reduce((a,p)=>a+p.w.fee,0);

 return <main className="space-y-5">
  <PageHeader title="Workshops and internships" subtitle="Run workshops, internships, teacher trainings and bootcamps: add participants, record attendance and issue fee receipts. Fees include 18% GST." actions={admin&&<button className="btn inline-flex items-center gap-1" onClick={()=>setCreating(true)}><Plus size={15}/>New programme</button>}/>
  <Msg m={msg}/><Status loading={loading} error={error}/>
  <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
   <StatCard label="Programmes" value={ws.length}/>
   <StatCard label="Participants" value={all.length}/>
   <StatCard label="Fees collected" value={inr(collected)} tone="good"/>
   <StatCard label="Fees due" value={feesDue.length} tone={feesDue.length?"warn":"default"} hint={feesDue.length?inr(feesDue.reduce((a,p)=>a+p.w.fee,0)):"Nothing pending"}/>
  </section>

  {!loading&&!ws.length?<Empty title="No programmes yet" hint="Create a workshop or internship, then add its participants." action={admin?<button className="btn" onClick={()=>setCreating(true)}>Create the first one</button>:undefined}/>:
  <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
   <aside className="space-y-3">
    <div className="card space-y-2">
     <label className="relative block"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input aria-label="Search programmes" value={q} onChange={e=>setQ(e.target.value)} placeholder="Search programme or venue…" className={`${field} pl-9`}/></label>
     <select aria-label="Type" value={kind} onChange={e=>setKind(e.target.value)} className={field}><option value="ALL">All types</option>{KINDS.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>
    </div>
    <ul className="space-y-2">{list.map(x=>{const on=w?.id===x.id;return <li key={x.id}><button type="button" onClick={()=>setSel(x.id)} className={`card w-full text-left transition ${on?"!border-[#1F6CB4] ring-2 ring-[#1F6CB4]/15":"hover:border-[#1F6CB4]"}`}>
     <div className="flex items-start justify-between gap-2"><span className="font-semibold">{x.name}</span><Badge tone="brand">{kindLabel(x.kind)}</Badge></div>
     <div className="mt-1 text-xs text-slate-500">{x.host||"Venue not set"} · {x.days} day{x.days>1?"s":""} · {x.participants.length} participant{x.participants.length===1?"":"s"}</div>
    </button></li>})}{!list.length&&<li className="card text-center text-sm text-slate-500">No programmes match.</li>}</ul>
   </aside>

   {w&&<section className="space-y-3">
    <div className="card">
     <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-lg font-semibold">{w.name}</h2><p className="text-sm text-slate-500">{kindLabel(w.kind)} · {w.host||"Venue not set"}</p></div><Badge tone="brand">{kindLabel(w.kind)}</Badge></div>
     <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
      {[["Duration",`${w.days} day${w.days>1?"s":""}`],["Fee",w.feePayer==="FREE"?"Free":`${inr(w.fee)} (incl. GST)`],["Paid by",PAYERS[w.feePayer]??human(w.feePayer)],["Participants",String(w.participants.length)]].map(([k,v])=><div key={k} className="rounded-xl bg-slate-50 p-3 dark:bg-[#0f1d22]"><dt className="text-xs text-slate-500">{k}</dt><dd className="mt-0.5 font-semibold">{v}</dd></div>)}
     </dl>
    </div>

    {admin&&<form className="card flex flex-col gap-2 sm:flex-row sm:items-end" onSubmit={async e=>{e.preventDefault();if(await act(addParticipant({workshopId:w.id,name:nm}),"Participant added"))setNm("")}}>
     <Field label="Add participant" className="flex-1"><input required maxLength={120} value={nm} onChange={e=>setNm(e.target.value)} placeholder="Full name of the student or teacher" className={field}/></Field>
     <button className="btn h-10 whitespace-nowrap" disabled={!nm.trim()}>Add participant</button>
    </form>}

    <div className="card overflow-x-auto !p-0">
     <table className="w-full min-w-[720px] text-left text-sm">
      <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-[#0f1d22]"><tr>{["Participant","Days attended","Attendance","Fee","Receipt",""].map(h=><th key={h} className="whitespace-nowrap px-4 py-3">{h}</th>)}</tr></thead>
      <tbody>{w.participants.map(p=><tr key={p.id} className="border-t dark:border-[#1e3238]">
       <td className="px-4 py-3 font-medium">{p.name}</td>
       <td className="px-4 py-3"><div className="inline-flex items-center overflow-hidden rounded-xl border border-[#D8E5F1] dark:border-[#1e3238]">
        <button type="button" aria-label={`One day less for ${p.name}`} disabled={!admin||p.attendedDays<=0} onClick={()=>act(setAttendance({participantId:p.id,days:p.attendedDays-1}))} className="px-2.5 py-1.5 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-700"><Minus size={14}/></button>
        <select aria-label={`Days attended by ${p.name}`} value={p.attendedDays} onChange={e=>act(setAttendance({participantId:p.id,days:e.target.value}),"Attendance updated")} className="border-x border-[#D8E5F1] bg-white px-2 py-1.5 text-center dark:border-[#1e3238] dark:bg-[#132126]">{Array.from({length:w.days+1},(_,d)=><option key={d} value={d} disabled={!admin&&d<p.attendedDays}>{d}</option>)}</select>
        <button type="button" aria-label={`One more day for ${p.name}`} disabled={p.attendedDays>=w.days} onClick={()=>act(setAttendance({participantId:p.id,days:p.attendedDays+1}))} className="px-2.5 py-1.5 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-700"><Plus size={14}/></button>
       </div><span className="ml-2 text-xs text-slate-500">of {w.days}</span></td>
       <td className="px-4 py-3"><div className="flex items-center gap-2"><div className="h-2 w-20 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700"><div className="h-full rounded-full bg-[#1F6CB4]" style={{width:`${p.attendancePct}%`}}/></div><span className="text-xs">{p.attendancePct}%</span></div></td>
       <td className="px-4 py-3">{p.feePaid?<Badge tone="good">Paid</Badge>:w.feePayer==="PARTICIPANT"?<Badge tone="warn">Due {inr(w.fee)}</Badge>:<Badge tone="muted">{w.feePayer==="HOST"?"Host pays":"Free"}</Badge>}</td>
       <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{p.receiptNo||"—"}</td>
       <td className="px-4 py-3 text-right">{admin&&w.feePayer==="PARTICIPANT"&&!p.feePaid&&<button className="btn2" onClick={async()=>{if(!confirm(`Record ${inr(w.fee)} received from ${p.name} and issue a receipt?`))return;const r=await act(takeFee({participantId:p.id}));if(r)setMsg(`Receipt ${r.receiptNo} issued. GST included in the fee: ₹${r.gstInsideFee}.`)}}>Record fee</button>}</td>
      </tr>)}
      {!w.participants.length&&<tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No participants yet.{admin&&" Add the first one above."}</td></tr>}</tbody>
     </table>
    </div>
   </section>}
  </div>}

  {creating&&<NewProgramme onClose={()=>setCreating(false)} save={async v=>{const r=await act(createWorkshop(v),"Programme created");if(r){setSel(r.id);setCreating(false)}}}/>}
 </main>}

function NewProgramme({onClose,save}:{onClose:()=>void;save:(v:{name:string;kind:string;host:string;days:string;fee:string;feePayer:string})=>Promise<void>}){
 const [v,setV]=useState({name:"",kind:"WORKSHOP",host:"",days:"1",fee:"",feePayer:"PARTICIPANT"});
 const set=(k:keyof typeof v)=>(e:{target:{value:string}})=>setV({...v,[k]:e.target.value});
 return <Modal open wide title="New workshop or internship" subtitle="Participants are added after it is created." onClose={onClose}>
  <ModalForm submitLabel="Create programme" onCancel={onClose} onSubmit={()=>save({...v,fee:v.feePayer==="FREE"?"0":v.fee||"0"})}>
   <div className="grid gap-3 sm:grid-cols-2">
    <Field label="Programme title" required hint="e.g. Robotics Summer Camp 2026" className="sm:col-span-2"><input required maxLength={150} value={v.name} onChange={set("name")} className={field}/></Field>
    <Field label="Type" required><select value={v.kind} onChange={set("kind")} className={field}>{KINDS.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></Field>
    <Field label="Host or venue" hint="School, college or office where it runs"><input maxLength={150} value={v.host} onChange={set("host")} className={field}/></Field>
    <Field label="Number of days" required><input type="number" required min={1} max={365} value={v.days} onChange={set("days")} className={field}/></Field>
    <Field label="Who pays the fee?" required><select value={v.feePayer} onChange={set("feePayer")} className={field}>{Object.entries(PAYERS).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></Field>
    {v.feePayer!=="FREE"&&<Field label="Fee per participant (₹, GST inclusive)" required><input type="number" required min={0} step="0.01" value={v.fee} onChange={set("fee")} placeholder="e.g. 2000" className={field}/></Field>}
   </div>
  </ModalForm></Modal>}
