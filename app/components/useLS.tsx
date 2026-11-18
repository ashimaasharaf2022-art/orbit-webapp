"use client";
import {useEffect,useState} from "react";
export function useLS<T>(k:string,seed:T):[T,(v:T)=>void]{const[v,s]=useState(seed);
 useEffect(()=>{try{const x=localStorage.getItem(k);if(x)s(JSON.parse(x))}catch{}},[k]);
 const set=(n:T)=>{s(n);try{localStorage.setItem(k,JSON.stringify(n))}catch{}};return[v,set]}
export const Msg=({m}:{m:string})=>m?<div className="card !bg-[#EAF3FB] text-sm text-[#225FAD]">{m}</div>:null;
export const inp="rounded-full border px-3 py-1.5 text-sm dark:bg-[#132126]";
export const ls=(k:string):any[]=>{try{const v=JSON.parse(localStorage.getItem(k)||"[]");return Array.isArray(v)?v:[]}catch{return[]}};
export const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
export type Pend={kind:string;title:string;from:string;go:string};
// everything waiting for a decision, read from the other screens' saved data. HR sees leave only. Employees see none.
export function pending(role:string,company:string,_user?:string):Pend[]{
 if(role==="employee")return[];const co=(k:string)=>ls(k).filter((x:any)=>x.company===company);const o:Pend[]=[];
 co("orbit-leave").filter((x:any)=>x.status==="Pending").forEach((x:any)=>o.push({kind:"Leave",title:`${x.type} ${x.from} to ${x.to}`,from:x.who,go:"leave"}));
 if(role==="hr")return o;
 co("orbit-expenses").filter((x:any)=>x.status==="Pending").forEach((x:any)=>o.push({kind:"Expense claims",title:`${x.cat} ₹${x.amount}`,from:x.who,go:"team-expenses"}));
 ls("orbit-ts-s").filter((x:any)=>x.company===company&&x.status==="Submitted").forEach((x:any)=>o.push({kind:"Timesheets",title:"Weekly timesheet",from:x.who,go:"timesheets"}));
 co("orbit-po").filter((x:any)=>x.status==="Pending").forEach((x:any)=>o.push({kind:"Purchase orders",title:`${x.item} × ${x.qty}`,from:x.by,go:"orders"}));
 co("orbit-stockreq").filter((x:any)=>x.status==="Pending").forEach((x:any)=>o.push({kind:"Inventory requests",title:`${x.item} × ${x.qty}`,from:x.who,go:"stock-requests"}));
 ls("orbit-att-fix").filter((x:any)=>x.company===company&&x.status==="Pending").forEach((x:any)=>o.push({kind:"Missed punch-outs",title:`Fix for ${x.date}`,from:x.who,go:"attendance"}));
 co("orbit-projects").filter((x:any)=>x.stage===5).forEach((x:any)=>o.push({kind:"Projects",title:`${x.name}: approval gate`,from:x.lead,go:"projects"}));
 return o}
export function inboxItems(user:string,role:string,company:string){
 const rd:string[]=ls("orbit-inbox-read"),out:{id:string;text:string;go:string}[]=[],co=(k:string)=>ls(k).filter((x:any)=>x.company===company);
 const n=pending(role,company,user).filter(i=>i.from!==user).length;if(n)out.push({id:"ap"+n,text:`${n} request(s) waiting for your decision`,go:"approvals"});
 co("orbit-notices").filter((x:any)=>x.ack&&!x.acked.includes(user)).forEach((x:any)=>out.push({id:"n"+x.id,text:`Notice to acknowledge: ${x.title}`,go:"notices"}));
 co("orbit-meetings").filter((m:any)=>m.inv.some((i:any)=>i.n===user&&i.r==="—")).forEach((m:any)=>out.push({id:"m"+m.id,text:`Meeting invite: ${m.title} on ${m.date}`,go:"meetings"}));
 co("orbit-followups").filter((f:any)=>f.forWho===user&&!f.done).forEach((f:any)=>out.push({id:"f"+f.id,text:`Follow-up for you: ${f.what} (${f.due})`,go:"follow-ups"}));
 co("orbit-leave").filter((l:any)=>l.who===user&&l.status!=="Pending").forEach((l:any)=>out.push({id:"l"+l.id+l.status,text:`Your leave from ${l.from} was ${l.status.toLowerCase()}`,go:"my-leave"}));
 co("orbit-recog").filter((r:any)=>r.to===user).forEach((r:any)=>out.push({id:"r"+r.id,text:`${r.from} thanked you for ${r.value}`,go:"recognition"}));
 return out.map(o=>({...o,read:rd.includes(o.id)}))}
// old saved projects may lack members or task fields. Fill the gaps so nothing crashes.
export const normProj=(p:any)=>({...p,members:p.members??[],tasks:(p.tasks??[]).map((t:any)=>({...t,assignee:t.assignee??"",due:t.due??"",progress:t.progress??(t.done?100:0),ask:!!t.ask}))});
export const projects=(company:string):any[]=>ls("orbit-projects").filter((p:any)=>p.company===company).map(normProj);
