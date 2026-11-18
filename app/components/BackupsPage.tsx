"use client";
import {useState} from "react";
export default function BackupsPage({first}:{first:boolean}){
 const [list,setList]=useState([["05 Nov 2026, 5:00 PM","2.4 MB"],["04 Nov 2026, 5:00 PM","2.3 MB"],["03 Nov 2026, 5:00 PM","2.3 MB"]]);
 if(!first)return <div className="card"><h2 className="text-lg font-semibold">Backups</h2><p className="text-sm text-slate-500">Backups are kept in the first company only. One backup covers every company in the group.</p></div>;
 return <div className="space-y-3"><div className="flex items-end justify-between"><div><h1 className="text-2xl font-semibold">Backups</h1><p className="text-sm text-slate-500">Daily at 5 PM. Keeps 30 daily and 12 monthly. Backups are not encrypted. Restore not yet rehearsed.</p></div>
  <button className="btn" onClick={()=>setList([["05 Nov 2026, "+new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"}),"2.4 MB"],...list])}>Back up now</button></div>
  <div className="card p-0"><table className="w-full text-sm"><tbody>{list.map(([a,b],i)=><tr key={i} className="border-t first:border-0 dark:border-[#1e3238]"><td className="p-3">{a}</td><td>{b}</td></tr>)}</tbody></table></div></div>}
