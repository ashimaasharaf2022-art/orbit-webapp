"use client";
import {auditLogAction} from "../actions/auth";
import {Status,useDb} from "./useDb";
const LABEL:Record<string,string>={"auth.signin":"Signed in","role.change":"Role changed","member.status":"Account status changed","owner.handover":"Ownership handed over","password.change":"Password changed","password.reset":"Password reset (temporary)","project.delete":"Project deleted","institution.delete":"Institution deleted","contact.delete":"Contact deleted","lead.delete":"Lead deleted","deal.delete":"Deal deleted"};
export default function ActivityLogPage(){
 const {data,loading,error}=useDb(auditLogAction,[] as {id:string;at:string;who:string;action:string;entity:string;detail:string}[]);
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">Activity log</h1><p className="text-sm text-slate-500">Sign-ins, role changes, password resets, deletes and ownership changes in this company. Owner and admin only.</p></div><Status loading={loading} error={error}/>
  <div className="card overflow-x-auto p-0"><table className="w-full text-sm"><tbody>{data.map(a=><tr key={a.id} className="border-t first:border-0 dark:border-[#1e3238]"><td className="p-3 text-xs text-slate-500">{new Date(a.at).toLocaleString("en-IN")}</td><td>{a.who}</td><td>{LABEL[a.action]??a.action}</td><td className="text-slate-500">{a.detail&&a.detail.slice(0,60)}</td></tr>)}{!loading&&!data.length&&<tr><td className="p-3 text-slate-500">Nothing recorded yet.</td></tr>}</tbody></table></div></div>}
