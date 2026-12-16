"use client";
import {useState} from "react";
import {Bar,BarChart,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from "recharts";
import {getPeople} from "../actions/auth";
import {crmReport} from "../actions/crm";
import {Status,useDb} from "./useDb";
import {Empty,Field,PageHeader,StatCard,field,human,inr} from "./ui";

type Report=Extract<Awaited<ReturnType<typeof crmReport>>,{ok:true}>["data"];
const BLUE="#1F6CB4";

/** CRM reports from the mobile app (pipeline, conversion, sources, salesperson performance). Admins see the company; others see their own numbers. */
export default function CrmReportsPage({role}:{role:string}){
 const admin=role==="owner"||role==="admin";
 const [f,setF]=useState({from:"",to:"",ownerId:""});
 const {data:r,loading,error}=useDb(()=>crmReport(f),null as Report|null,[f.from,f.to,f.ownerId]);
 const {data:people}=useDb(getPeople,[] as {id:string;name:string}[]);
 const t=r?.totals;
 return <main className="space-y-5">
  <PageHeader title="CRM reports" subtitle={admin?"Company-wide sales performance. Pick a salesperson to see one person's numbers.":"Your own sales performance: the leads, deals, activities and follow-ups you own."}/>
  <section className="card grid gap-3 sm:grid-cols-4">
   <Field label="Created from"><input type="date" value={f.from} onChange={e=>setF({...f,from:e.target.value})} className={field}/></Field>
   <Field label="Created to"><input type="date" value={f.to} onChange={e=>setF({...f,to:e.target.value})} className={field}/></Field>
   {admin&&<Field label="Salesperson"><select value={f.ownerId} onChange={e=>setF({...f,ownerId:e.target.value})} className={field}><option value="">Everyone</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
   <div className="flex items-end"><button type="button" className="btn2" onClick={()=>setF({from:"",to:"",ownerId:""})}>Reset filters</button></div>
  </section>
  <Status loading={loading} error={error}/>
  {t&&r&&<>
   <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
    <StatCard label="Leads" value={t.leads} hint={`${t.convertedLeads} converted · ${t.conversionRate}%`}/>
    <StatCard label="Open pipeline" value={inr(t.openValue)} hint={`${t.openDeals} open deals`}/>
    <StatCard label="Won" value={inr(t.wonValue)} tone="good" hint={`${t.wonDeals} deals · avg ${inr(t.avgWonDeal)}`}/>
    <StatCard label="Win rate" value={`${t.winRate}%`} hint={`${t.lostDeals} lost · ${inr(t.lostValue)}`}/>
    <StatCard label="Activities logged" value={t.activities}/>
    <StatCard label="Open follow-ups" value={t.openFollowUps}/>
    <StatCard label="Overdue follow-ups" value={t.overdueFollowUps} tone={t.overdueFollowUps?"bad":"default"}/>
    <StatCard label="Leads lost / disqualified" value={(r.leadStatus.find(x=>x.name==="LOST")?.value??0)+(r.leadStatus.find(x=>x.name==="UNQUALIFIED")?.value??0)}/>
   </section>
   <section className="grid gap-3 lg:grid-cols-2">
    <Chart title="Pipeline value by stage" data={r.pipeline.map(p=>({name:human(p.stage),value:p.value,count:p.count}))} money/>
    <Chart title="Leads by status" data={r.leadStatus.map(s=>({name:human(s.name),value:s.value}))}/>
    <Chart title="Won value by month" data={r.wonByMonth.map(m=>({name:m.month,value:m.value}))} money empty="No deals won in this period."/>
    <Chart title="Lead sources" data={r.leadSources} empty="No leads in this period."/>
   </section>
   {admin&&!f.ownerId&&<section className="card overflow-x-auto !p-0"><h2 className="px-4 pt-4 font-semibold">Salesperson performance</h2>
    {r.bySalesperson.length?<table className="mt-2 w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-[#0f1d22]"><tr>{["Salesperson","Leads","Converted","Open deals","Won deals","Won value","Activities","Overdue follow-ups"].map(h=><th key={h} className="whitespace-nowrap px-4 py-3">{h}</th>)}</tr></thead>
     <tbody>{r.bySalesperson.map(s=><tr key={s.id} className="border-t dark:border-[#1e3238]"><td className="px-4 py-3 font-medium">{s.name}</td><td className="px-4 py-3">{s.leads}</td><td className="px-4 py-3">{s.converted}</td><td className="px-4 py-3">{s.openDeals}</td><td className="px-4 py-3">{s.wonDeals}</td><td className="px-4 py-3">{inr(s.wonValue)}</td><td className="px-4 py-3">{s.activities}</td><td className={`px-4 py-3 ${s.overdue?"font-medium text-red-700":""}`}>{s.overdue}</td></tr>)}</tbody></table>:<p className="p-4 text-sm text-slate-500">No CRM activity yet.</p>}</section>}
  </>}
 </main>}

function Chart({title,data,money,empty}:{title:string;data:{name:string;value:number}[];money?:boolean;empty?:string}){
 const any=data.some(d=>d.value>0);
 return <div className="card"><h2 className="mb-3 font-semibold">{title}</h2>{any?<div className="h-60"><ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{left:4,right:8,top:4,bottom:4}}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#D8E5F1"/><XAxis dataKey="name" tick={{fontSize:11}} interval={0} angle={data.length>5?-20:0} textAnchor={data.length>5?"end":"middle"} height={data.length>5?50:30}/><YAxis tick={{fontSize:11}} width={money?70:36} tickFormatter={v=>money?inr(Number(v)):String(v)} allowDecimals={false}/><Tooltip formatter={(v)=>money?inr(Number(v)):String(v)}/><Bar dataKey="value" fill={BLUE} radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></div>:<Empty title={empty??"Nothing to show yet."}/>}</div>}
