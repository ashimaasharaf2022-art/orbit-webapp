"use client";
import {useEffect,useState} from "react";
import {loginAction,registerAction,setupStatusAction} from "../actions/auth";
export default function AuthScreen({onDone}:{onDone:()=>void}){
 const [setup,setSetup]=useState<boolean|null>(null);const [tab,setTab]=useState<"login"|"create"|"join">("login");const [f,setF]=useState({name:"",email:"",password:"",companyName:"",prefix:"",companyCode:""});const [msg,setMsg]=useState("");const [busy,setBusy]=useState(false);
 useEffect(()=>{setupStatusAction().then(r=>{const need=r.ok&&r.data.needsSetup;setSetup(need);if(need)setTab("create")}).catch(()=>setSetup(false))},[]);
 const inp="w-full rounded-full border px-4 py-2 text-sm";const set=(k:string,v:string)=>setF({...f,[k]:v});
 const submit=async()=>{setBusy(true);setMsg("");try{
  if(tab==="login"){const r=await loginAction({email:f.email,password:f.password});if(!r.ok)setMsg(r.error);else onDone()}
  else{const r=await registerAction({name:f.name,email:f.email,password:f.password,mode:tab,companyName:f.companyName,prefix:f.prefix,companyCode:f.companyCode});
   if(!r.ok)setMsg(r.error);else if(r.data.status==="pending"){setMsg("Account created. A company admin must approve you before you can sign in.");setTab("login")}else{const l=await loginAction({email:f.email,password:f.password});if(!l.ok)setMsg(l.error);else onDone()}}}
  catch{setMsg("Could not reach the server.")}setBusy(false)};
 if(setup===null)return <main className="flex min-h-screen items-center justify-center bg-[#225FAD] text-white">Loading…</main>;
 const tabs: ReadonlyArray<readonly ["create" | "login" | "join", string]> = setup
  ? [["create", "First-time setup"]]
  : [["login", "Sign in"], ["join", "Join company"]];
 return <main className="flex min-h-screen items-center justify-center bg-[#225FAD] p-4"><div className="card w-full max-w-sm space-y-3">
  <h1 className="text-2xl font-semibold text-[#225FAD] dark:text-white">Orbit <span className="text-[#EA6B25]">✦</span></h1>
  <div className="flex gap-1 text-xs">{tabs.map(([k,l])=><button key={k} onClick={()=>{setTab(k);setMsg("")}} className={`flex-1 rounded-full px-2 py-1.5 ${tab===k?"bg-[#1F6CB4] text-white":"bg-slate-100 dark:bg-slate-700"}`}>{l}</button>)}</div>
  <p className="text-xs text-slate-500">{tab==="create"?"Nobody has signed up yet. The first account becomes the owner of Orbit. The owner adds more companies later and decides who is Admin, HR or Employee.":tab==="join"?"For staff. Ask your admin for the company code. An admin must approve you before you can sign in.":"Sign in with your email and password."}</p>
  {tab!=="login"&&<input value={f.name} onChange={e=>set("name",e.target.value)} placeholder="Your full name" className={inp}/>}
  <input value={f.email} onChange={e=>set("email",e.target.value)} placeholder="Email" className={inp}/>
  <input type="password" value={f.password} onChange={e=>set("password",e.target.value)} onKeyDown={e=>e.key==="Enter"&&submit()} placeholder="Password (8+ characters)" className={inp}/>
  {tab==="create"&&<><input value={f.companyName} onChange={e=>set("companyName",e.target.value)} placeholder="Company name" className={inp}/><input value={f.prefix} onChange={e=>set("prefix",e.target.value)} placeholder="Document prefix, 2–6 letters e.g. EBG" className={inp}/></>}
  {tab==="join"&&<input value={f.companyCode} onChange={e=>set("companyCode",e.target.value)} placeholder="Company code" className={inp}/>}
  {msg&&<div className="rounded-xl bg-amber-50 p-2 text-sm text-amber-900">{msg}</div>}
  <button className="btn w-full" disabled={busy} onClick={submit}>{busy?"Please wait…":tab==="login"?"Sign in":tab==="create"?"Create company and owner account":"Request to join"}</button></div></main>}
