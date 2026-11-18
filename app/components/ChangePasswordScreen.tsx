"use client";
import {useState} from "react";
import {changePasswordAction} from "../actions/auth";
/** Shown when a person signs in with a temporary password. They cannot use Orbit until they choose their own. */
export default function ChangePasswordScreen({onDone,onSignOut}:{onDone:()=>void;onSignOut:()=>void}){
 const [f,setF]=useState({current:"",next:"",again:""});const [msg,setMsg]=useState("");const [busy,setBusy]=useState(false);const inp="w-full rounded-full border px-4 py-2 text-sm";
 const save=async()=>{if(f.next!==f.again){setMsg("The two new passwords do not match.");return}setBusy(true);const r=await changePasswordAction({current:f.current,next:f.next});setBusy(false);if(!r.ok)setMsg(r.error);else onDone()};
 return <main className="flex min-h-screen items-center justify-center bg-[#225FAD] p-4"><div className="card w-full max-w-sm space-y-3"><h1 className="text-xl font-semibold text-[#225FAD] dark:text-white">Choose your own password</h1><p className="text-sm text-slate-500">You signed in with a temporary password. Set a new one to continue.</p>
  <input type="password" value={f.current} onChange={e=>setF({...f,current:e.target.value})} placeholder="Temporary password" className={inp}/><input type="password" value={f.next} onChange={e=>setF({...f,next:e.target.value})} placeholder="New password (8+ characters)" className={inp}/><input type="password" value={f.again} onChange={e=>setF({...f,again:e.target.value})} onKeyDown={e=>e.key==="Enter"&&save()} placeholder="Repeat new password" className={inp}/>
  {msg&&<div className="rounded-xl bg-amber-50 p-2 text-sm text-amber-900">{msg}</div>}<button className="btn w-full" disabled={busy} onClick={save}>{busy?"Please wait…":"Save and continue"}</button><button className="w-full text-xs text-slate-500 underline" onClick={onSignOut}>Sign out</button></div></main>}
