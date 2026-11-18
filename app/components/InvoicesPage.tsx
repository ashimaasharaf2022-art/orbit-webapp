"use client";
import {useEffect,useState} from "react";
type Role="owner"|"admin"|"hr"|"employee";
type Pay={amt:number;tds:number};
type Inv={id:number;company:string;org:string;taxable:number;kerala:boolean;status:"Draft"|"Issued"|"Cancelled";no?:string;pays:Pay[]};
const PREFIX:Record<string,string>={ebg:"EBG",ebk:"EBK"};
const inr=(n:number)=>"₹"+n.toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
export const SEED:Inv[]=[
 {id:1,company:"ebg",org:"Lakeview Vidyalaya",taxable:150000,kerala:true,status:"Issued",no:"EBG/26-27/001",pays:[{amt:100000,tds:1500}]},
 {id:2,company:"ebg",org:"Periyar College of Engineering",taxable:30000,kerala:false,status:"Issued",no:"EBG/26-27/002",pays:[]},
 {id:3,company:"ebg",org:"Riverside International School",taxable:95000,kerala:true,status:"Draft",pays:[]},
 {id:4,company:"ebk",org:"Little Stars School",taxable:48000,kerala:true,status:"Draft",pays:[]}];
const gst=(i:Inv)=>Math.round(i.taxable*18)/100,total=(i:Inv)=>i.taxable+gst(i);
const settled=(i:Inv)=>i.pays.reduce((a,p)=>a+p.amt+p.tds,0),paidCash=(i:Inv)=>i.pays.reduce((a,p)=>a+p.amt,0);
const stat=(i:Inv)=>i.status!=="Issued"?i.status:settled(i)>=total(i)?"Paid":settled(i)>0?"Part paid":"Unpaid";
export default function InvoicesPage({role,company}:{role:Role;company:string;user:string}){
 const [rows,setRows]=useState<Inv[]>(SEED);const [ready,setReady]=useState(false);const [msg,setMsg]=useState("");const [n,setN]=useState({org:"",taxable:"",kerala:true});const [pay,setPay]=useState<Record<number,{a:string;t:string}>>({});
 useEffect(()=>{try{const x=localStorage.getItem("orbit-invoices");if(x)setRows(JSON.parse(x))}catch{}setReady(true)},[]);
 useEffect(()=>{if(ready)localStorage.setItem("orbit-invoices",JSON.stringify(rows))},[rows,ready]);
 const list=rows.filter(r=>r.company===company);
 const issue=(i:Inv)=>{const seq=rows.filter(r=>r.company===company&&r.no).length+1;const no=`${PREFIX[company]??company.toUpperCase()}/26-27/${String(seq).padStart(3,"0")}`;setRows(rows.map(x=>x.id===i.id?{...x,status:"Issued",no}:x));setMsg(`Issued as ${no}`)};
 const record=(i:Inv)=>{const p=pay[i.id];const a=Number(p?.a)||0,t=Number(p?.t)||0;if(a+t<=0)return setMsg("Enter an amount or TDS.");if(settled(i)+a+t>total(i)+0.01)return setMsg("Payment is more than the balance.");
  setRows(rows.map(x=>x.id===i.id?{...x,pays:[...x.pays,{amt:a,tds:t}]}:x));setPay({...pay,[i.id]:{a:"",t:""}});setMsg("Payment recorded. TDS is kept separate.")};
 const inp="rounded-full border px-3 py-1.5 text-sm dark:bg-[#132126]";
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">Invoices</h1><p className="text-sm text-slate-500">GST 18%. Kerala: CGST + SGST half each. Other state: IGST. Number is given when issued. Cancelled keeps its number.</p></div>
  {msg&&<div className="card !bg-[#EAF3FB] text-sm text-[#225FAD]">{msg}</div>}
  <div className="card grid gap-2 sm:grid-cols-4"><input value={n.org} onChange={e=>setN({...n,org:e.target.value})} placeholder="Institution" className={inp}/><input type="number" value={n.taxable} onChange={e=>setN({...n,taxable:e.target.value})} placeholder="Amount before GST ₹" className={inp}/>
   <select value={n.kerala?"k":"o"} onChange={e=>setN({...n,kerala:e.target.value==="k"})} className={inp}><option value="k">Place of supply: Kerala</option><option value="o">Other state</option></select><button className="btn" onClick={()=>{if(!n.org||!Number(n.taxable))return;setRows([...rows,{id:Date.now(),company,org:n.org,taxable:Number(n.taxable),kerala:n.kerala,status:"Draft",pays:[]}]);setN({org:"",taxable:"",kerala:true})}}>New draft</button></div>
  {list.map(i=>{const s=stat(i);return <div key={i.id} className="card space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><div><div className="font-medium">{i.org}</div><div className="text-xs text-slate-500">{i.no??"Draft, no number yet"}</div></div>
   <span className={`rounded-full px-2 py-0.5 text-xs ${s==="Paid"?"bg-green-100 text-green-800":s==="Cancelled"?"bg-red-100 text-red-800":s==="Draft"?"bg-slate-100 text-slate-700":"bg-amber-100 text-amber-800"}`}>{s}</span></div>
   <div className="text-sm">Taxable {inr(i.taxable)} · {i.kerala?`CGST ${inr(gst(i)/2)} + SGST ${inr(gst(i)/2)}`:`IGST ${inr(gst(i))}`} · <b>Total {inr(total(i))}</b></div>
   {i.status==="Issued"&&<div className="text-sm text-slate-500">Cash received {inr(paidCash(i))} · TDS held {inr(i.pays.reduce((a,p)=>a+p.tds,0))} · <b>Balance {inr(total(i)-settled(i))}</b></div>}
   <div className="flex flex-wrap items-center gap-2">{i.status==="Draft"&&<><button className="btn" onClick={()=>issue(i)}>Issue</button><button className="btn2" onClick={()=>{if(confirm("Delete this draft?"))setRows(rows.filter(x=>x.id!==i.id))}}>Delete draft</button></>}
    {i.status==="Issued"&&<><input type="number" placeholder="Received ₹" value={pay[i.id]?.a??""} onChange={e=>setPay({...pay,[i.id]:{a:e.target.value,t:pay[i.id]?.t??""}})} className={`${inp} w-32`}/><input type="number" placeholder="TDS ₹" value={pay[i.id]?.t??""} onChange={e=>setPay({...pay,[i.id]:{a:pay[i.id]?.a??"",t:e.target.value}})} className={`${inp} w-24`}/><button className="btn" onClick={()=>record(i)}>Record payment</button>
     <button className="btn2" onClick={()=>{if(confirm("Cancel invoice? It keeps its number."))setRows(rows.map(x=>x.id===i.id?{...x,status:"Cancelled"}:x))}}>Cancel</button></>}</div></div>})}</div>}
