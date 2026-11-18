"use client";
import {useEffect,useState} from "react";
type Role="owner"|"admin"|"hr"|"employee";
type Item={id:number;company:string;name:string;qty:number;low:number};
type Req={id:number;company:string;who:string;item:string;qty:number;project:string;status:"Pending"|"Approved"|"Issued"|"Rejected"};
const SI:Item[]=[{id:1,company:"ebg",name:"Servo motor SG90",qty:8,low:20},{id:2,company:"ebg",name:"Arduino Uno kit",qty:34,low:10},{id:3,company:"ebg",name:"ESP32 board",qty:22,low:10},{id:4,company:"ebk",name:"Mini robot kit",qty:12,low:5}];
const SR:Req[]=[{id:1,company:"ebg",who:"Vishnu Krishnan",item:"Arduino Uno kit",qty:6,project:"Maple Leaf lab",status:"Pending"},{id:2,company:"ebg",who:"Arjun Nair",item:"ESP32 board",qty:4,project:"Periyar IoT",status:"Pending"}];
export default function StockPage({mode,role,company,user}:{mode:"stock"|"requests";role:Role;company:string;user:string}){
 const [items,setItems]=useState<Item[]>(SI);const [reqs,setReqs]=useState<Req[]>(SR);const [ready,setReady]=useState(false);const [msg,setMsg]=useState("");const [f,setF]=useState({item:"",qty:"",project:""});
 useEffect(()=>{try{const a=localStorage.getItem("orbit-stock"),b=localStorage.getItem("orbit-stockreq");if(a)setItems(JSON.parse(a));if(b)setReqs(JSON.parse(b))}catch{}setReady(true)},[]);
 useEffect(()=>{if(ready){localStorage.setItem("orbit-stock",JSON.stringify(items));localStorage.setItem("orbit-stockreq",JSON.stringify(reqs))}},[items,reqs,ready]);
 const admin=role==="owner"||role==="admin",its=items.filter(i=>i.company===company),rq=reqs.filter(r=>r.company===company);
 const inp="rounded-full border px-3 py-1.5 text-sm dark:bg-[#132126]";
 const adj=(i:Item,d:number)=>{if(!admin)return setMsg("Only admins change stock.");setItems(items.map(x=>x.id===i.id?{...x,qty:Math.max(0,x.qty+d)}:x))};
 const setSt=(r:Req,s:Req["status"])=>{if(s==="Approved"&&r.who===user)return setMsg("Blocked: nobody approves their own request.");
  if(s==="Issued"){const it=its.find(x=>x.name===r.item);if(!it||it.qty<r.qty)return setMsg("Not enough stock to issue.");setItems(items.map(x=>x.id===it.id?{...x,qty:x.qty-r.qty}:x))}
  setReqs(reqs.map(x=>x.id===r.id?{...x,status:s}:x));setMsg(`${r.item}: ${s}`)};
 if(mode==="stock")return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">Stock</h1><p className="text-sm text-slate-500">Everyone can view. Only admins change stock.</p></div>{msg&&<div className="card !bg-[#EAF3FB] text-sm text-[#225FAD]">{msg}</div>}
  <div className="card p-0"><table className="w-full text-sm"><tbody>{its.map(i=><tr key={i.id} className="border-t first:border-0 dark:border-[#1e3238]"><td className="p-3">{i.name}</td><td className={i.qty<i.low?"font-semibold text-[#EA6B25]":""}>{i.qty} pcs{i.qty<i.low&&" · low"}</td><td className="space-x-1 p-2">{admin&&<><button className="btn2" onClick={()=>adj(i,-1)}>−1</button><button className="btn2" onClick={()=>adj(i,1)}>+1</button><button className="btn2" onClick={()=>adj(i,10)}>+10</button></>}</td></tr>)}</tbody></table></div></div>;
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">Stock requests</h1><p className="text-sm text-slate-500">Anyone requests. Manager or admin approves. Admin issues.</p></div>{msg&&<div className="card !bg-[#EAF3FB] text-sm text-[#225FAD]">{msg}</div>}
  <div className="card grid gap-2 sm:grid-cols-4"><select value={f.item} onChange={e=>setF({...f,item:e.target.value})} className={inp}><option value="">Item</option>{its.map(i=><option key={i.id}>{i.name}</option>)}</select><input type="number" value={f.qty} onChange={e=>setF({...f,qty:e.target.value})} placeholder="Qty" className={inp}/><input value={f.project} onChange={e=>setF({...f,project:e.target.value})} placeholder="Project" className={inp}/>
   <button className="btn" onClick={()=>{if(!f.item||!Number(f.qty))return;setReqs([...reqs,{id:Date.now(),company,who:user,item:f.item,qty:Number(f.qty),project:f.project,status:"Pending"}]);setF({item:"",qty:"",project:""})}}>Request</button></div>
  {rq.filter(r=>admin||r.who===user).map(r=><div key={r.id} className="card flex flex-wrap items-center justify-between gap-2"><div><div className="font-medium">{r.item} × {r.qty}</div><div className="text-xs text-slate-500">{r.who}{r.who===user&&" (you)"} · {r.project||"no project"} · {r.status}</div></div>
   {admin&&<div className="flex gap-2">{r.status==="Pending"&&<><button className="btn" disabled={r.who===user} onClick={()=>setSt(r,"Approved")}>Approve</button><button className="btn2" onClick={()=>setSt(r,"Rejected")}>Reject</button></>}{r.status==="Approved"&&<button className="btn" onClick={()=>setSt(r,"Issued")}>Issue</button>}</div>}</div>)}</div>}
