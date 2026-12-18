"use client";
import {useState} from "react";
import {useLS,Msg,inp} from "./useLS";
type Role="owner"|"admin"|"hr"|"employee";
type Mode="onboarding"|"training"|"exits"|"reviews"|"assets"|"holidays"|"departments"|"leave-types";
type Row={id:number;company:string;a:string;b:string;status:string;val:number};
const CFG:Record<Mode,{t:string;d:string;cols:[string,string];st:string[];seed:[string,string,string][]}>={
 onboarding:{t:"Onboarding",d:"Joining checklist and documents (PDF or image up to 5 MB). Only an admin marks a document Verified.",cols:["Person","Task"],st:["Pending","Done","Verified"],seed:[["Mehedi Rahman","Upload Aadhaar","Pending"],["Mehedi Rahman","Upload PAN","Done"]]},
 training:{t:"Training",d:"Modules assigned with progress.",cols:["Module","Person"],st:["Assigned","In progress","Completed"],seed:[["Robotics SOP v2","Vishnu Krishnan","In progress"],["Safety basics","Rahul Varghese","Assigned"]]},
 exits:{t:"Exits",d:"Resignation comes through Approvals. 30-day notice, leaving checklist, handover, exit interview, final settlement on the last payslip, relieving letter through Letters.",cols:["Person","Last day"],st:["Notice","Handover","Exit interview","Settled","Relieved"],seed:[]},
 reviews:{t:"Performance reviews",d:"Yearly or half-yearly cycles. Goals, self review, manager rating 1 to 5, sign-off.",cols:["Person","Cycle"],st:["Self review","Manager rating","Signed off"],seed:[["Vishnu Krishnan","2026 H2","Self review"],["Rahul Varghese","2026 H2","Self review"]]},
 assets:{t:"Assets",d:"Equipment register per person.",cols:["Item","Assigned to"],st:["Issued","Returned"],seed:[["Laptop #12","Arjun Nair","Issued"],["ID card","Vishnu Krishnan","Issued"]]},
 holidays:{t:"Holidays",d:"Kerala government list. Moon-dependent dates are tentative until confirmed. Not counted as leave days.",cols:["Holiday","Date"],st:["Confirmed","Tentative"],seed:[["Deepavali","2026-11-08","Tentative"],["Christmas","2026-12-25","Confirmed"],["Republic Day","2027-01-26","Confirmed"]]},
 departments:{t:"Departments",d:"Company departments and heads.",cols:["Department","Head"],st:["Active"],seed:[["Management","Anjali Menon","Active"],["Delivery","Arjun Nair","Active"],["Sales","Rahul Varghese","Active"],["HR and Accounts","Fathima Rahman","Active"]]},
 "leave-types":{t:"Leave types",d:"15 casual + 3 sick days a year, plus unpaid LOP. No earned leave. Weekly offs and holidays are not counted.",cols:["Leave type","Days per year"],st:["Active","Off"],seed:[["Casual","15","Active"],["Sick","3","Active"],["Loss of pay (LOP)","Unlimited","Active"]]}};
export default function HrListsPage({mode,role,company}:{mode:Mode;role:Role;company:string;user?:string}){
 const c=CFG[mode];const [rows,setRows]=useLS<Row[]>("orbit-hrl-"+mode,c.seed.map((s,i)=>({id:i+1,company:"ebg",a:s[0],b:s[1],status:s[2],val:0})));const [msg,setMsg]=useState("");const [n,setN]=useState({a:"",b:""});
 const manage=role!=="employee",admin=role==="owner"||role==="admin",l=rows.filter(r=>r.company===company);
 const set=(r:Row,st:string)=>{if(!manage)return setMsg("View only.");if(mode==="onboarding"&&st==="Verified"&&!admin)return setMsg("Only an admin verifies documents.");setRows(rows.map(x=>x.id===r.id?{...x,status:st}:x))};
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">{c.t}</h1><p className="text-sm text-slate-500">{c.d}{!manage&&" You can view this page."}</p></div><Msg m={msg}/>
  {manage&&<div className="card grid gap-2 sm:grid-cols-3"><input value={n.a} onChange={e=>setN({...n,a:e.target.value})} placeholder={c.cols[0]} className={inp}/><input value={n.b} onChange={e=>setN({...n,b:e.target.value})} placeholder={c.cols[1]} className={inp}/><button className="btn" onClick={()=>{if(!n.a)return;setRows([...rows,{id:Date.now(),company,a:n.a,b:n.b,status:c.st[0],val:0}]);setN({a:"",b:""})}}>Add</button></div>}
  {l.map(r=><div key={r.id} className="card flex flex-wrap items-center justify-between gap-2"><div><div className="font-medium">{r.a}</div><div className="text-xs text-slate-500">{c.cols[1]}: {r.b}</div></div>
   <div className="flex items-center gap-2">{mode==="reviews"&&<select disabled={!manage} value={r.val} onChange={e=>setRows(rows.map(x=>x.id===r.id?{...x,val:Number(e.target.value)}:x))} className={inp}><option value={0}>Rating</option>{[1,2,3,4,5].map(v=><option key={v}>{v}</option>)}</select>}
    <select disabled={!manage} value={r.status} onChange={e=>set(r,e.target.value)} className={inp}>{c.st.map(s=><option key={s}>{s}</option>)}</select>
    {manage&&<button className="btn2" onClick={()=>{if(confirm("Remove?"))setRows(rows.filter(x=>x.id!==r.id))}}>Remove</button>}</div></div>)}{!l.length&&<div className="card text-sm text-slate-500">Nothing here yet.</div>}</div>}
