"use client";
import {useState} from "react";
import {adminResetPasswordAction,getMembers,setMemberRole,transferOwnershipAction} from "../actions/auth";
import {Status,useAct,useDb} from "./useDb";
import {Msg} from "./useLS";
const ROLE_OPTS=[["admin","Admin / Manager"],["hr","HR"],["employee","Employee"]];
export default function UsersPage({role,joinCode}:{role:string;company?:string;user?:string;joinCode?:string}){
 const {data:rows,loading,error,reload}=useDb(getMembers,[] as {id:string;name:string;email:string;role:string;status:string;isMe:boolean}[]);const [msg,setMsg]=useState("");const act=useAct(reload,setMsg);const owner=role==="owner";
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">Users</h1><p className="text-sm text-slate-500">Owner (also the superadmin), then Admin / Manager, HR, Employee. One role per person. Every change is written to the Activity log.</p></div>
  {joinCode&&<div className="card text-sm">Staff join with this company code: <b className="rounded bg-[#EAF3FB] px-2 py-0.5 text-[#225FAD]">{joinCode}</b>. They stay <b>pending</b> until you press Approve.</div>}<Msg m={msg}/><Status loading={loading} error={error}/>
  <div className="card overflow-x-auto p-0"><table className="w-full text-sm"><tbody>{rows.map(u=><tr key={u.id} className="border-t first:border-0 dark:border-[#1e3238]"><td className="p-3">{u.name}{u.isMe&&" (you)"}{u.role==="owner"&&<span className="ml-1 rounded bg-[#EA6B25]/30 px-1 text-[10px]">OWNER</span>}<div className="text-xs text-slate-500">{u.email} · {u.status}</div></td>
   <td>{u.role==="owner"?<span className="text-xs">Owner</span>:<select disabled={u.isMe} value={u.role} onChange={e=>act(setMemberRole({memberId:u.id,role:e.target.value}),`${u.name} is now ${ROLE_OPTS.find(r=>r[0]===e.target.value)?.[1]}`)} className="rounded-full border px-2 py-1 text-xs disabled:opacity-40 dark:bg-[#132126]">{ROLE_OPTS.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>}</td>
   <td className="space-x-1 p-2">{u.status==="pending"&&<button className="btn" onClick={()=>act(setMemberRole({memberId:u.id,status:"active"}),`${u.name} approved`)}>Approve</button>}
    {u.role!=="owner"&&!u.isMe&&u.status==="active"&&<><button className="btn2" onClick={()=>act(setMemberRole({memberId:u.id,status:"disabled"}))}>Disable</button><button className="btn2" onClick={async()=>{if(!confirm(`Reset the password for ${u.name}? They must choose a new one at next sign-in.`))return;const r=await act(adminResetPasswordAction({memberId:u.id}));if(r)setMsg(`Temporary password for ${r.name}: ${r.tempPassword}  (shown once. Give it to them privately.)`)}}>Reset password</button></>}
    {u.status==="disabled"&&<button className="btn2" onClick={()=>act(setMemberRole({memberId:u.id,status:"active"}))}>Enable</button>}
    {owner&&u.role!=="owner"&&u.status==="active"&&<button className="btn2" onClick={()=>{if(confirm(`Make ${u.name} the owner? You will become an Admin and ${u.name} becomes the owner and superadmin.`))act(transferOwnershipAction({memberId:u.id}),`${u.name} is the owner now. Sign in again to refresh.`)}}>Make owner</button>}</td></tr>)}</tbody></table></div></div>}
