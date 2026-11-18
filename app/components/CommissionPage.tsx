"use client";
import {useState} from "react";
import {getPeople} from "../actions/auth";
import {addCommissionLine,approveCommission,commissionMonth,prepareCommission} from "../actions/crm";
import {Status,useAct,useDb} from "./useDb";
import {Msg,inp} from "./useLS";

const inr=(n:number)=>"₹"+n.toLocaleString("en-IN",{maximumFractionDigits:2});
const statusStyle:Record<string,string>={
  DRAFT:"bg-slate-100 text-slate-700",
  PREPARED:"bg-blue-100 text-blue-800",
  APPROVED:"bg-green-100 text-green-800"
};
const statusLabel:Record<string,string>={
  DRAFT:"Draft",
  PREPARED:"Prepared · Awaiting approval",
  APPROVED:"Approved"
};

export default function CommissionPage(){
  const {data:st,loading,error,reload}=useDb(
    ()=>commissionMonth(),
    {year:0,month:0,status:"DRAFT",lines:[] as {id:string;ownerName:string;invoiceRef:string;cash:number;base:number;commission:number}[]}
  );
  const {data:people}=useDb(getPeople,[] as {id:string;name:string}[]);
  const [msg,setMsg]=useState("");
  const act=useAct(reload,setMsg);
  const [n,setN]=useState({owner:"",inv:"",cash:""});
  const [busy,setBusy]=useState(false);

  const addPayment=async()=>{
    if(!n.owner||!n.inv.trim()||!n.cash||Number(n.cash)<=0){
      setMsg("Select a deal owner, enter an invoice number and enter an amount greater than zero.");
      return;
    }
    setBusy(true);
    const ok=await act(addCommissionLine({dealOwnerId:n.owner,invoiceRef:n.inv.trim(),cashReceived:n.cash}),"Payment added.");
    if(ok)setN({owner:"",inv:"",cash:""});
    setBusy(false);
  };

  const prepare=async()=>{
    if(!window.confirm("Prepare this commission statement? You will not be able to add more payments after preparation."))return;
    setBusy(true);
    await act(prepareCommission({year:st.year,month:st.month}),"Statement prepared. It is ready for approval by an Admin/Manager.");
    setBusy(false);
  };

  const approve=async()=>{
    if(!window.confirm("Approve this commission statement? This will mark the statement as approved."))return;
    setBusy(true);
    await act(approveCommission({year:st.year,month:st.month}),"Statement approved.");
    setBusy(false);
  };

  return <div className="space-y-3">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold">Sales commission</h1>
        <p className="text-sm text-slate-500">Commission is 5% of the deal owner's eligible cash received, after GST is removed. An Admin/Manager can add payments, prepare the statement and approve it.</p>
      </div>
      <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyle[st.status]??statusStyle.DRAFT}`}>
        {statusLabel[st.status]??st.status}
      </span>
    </div>

    <div className="card flex flex-wrap items-center justify-between gap-2">
      <div>
        <div className="text-sm font-medium">Approval workflow</div>
        <div className="text-xs text-slate-500">Draft → Prepared → Approved</div>
      </div>
      <div className="text-xs text-slate-500">
        {st.status==="DRAFT"?"Add payments, then prepare the statement.":st.status==="PREPARED"?"Review the figures, then approve the statement.":"This statement is final and approved."}
      </div>
    </div>

    <Msg m={msg}/>
    <Status loading={loading} error={error}/>

    <div className="card grid gap-2 sm:grid-cols-4">
      <select value={n.owner} onChange={e=>setN({...n,owner:e.target.value})} className={inp} disabled={st.status!=="DRAFT"||busy}>
        <option value="">Deal owner</option>
        {people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <input value={n.inv} onChange={e=>setN({...n,inv:e.target.value})} placeholder="Invoice no." className={inp} disabled={st.status!=="DRAFT"||busy}/>
      <input type="number" min="0.01" step="0.01" value={n.cash} onChange={e=>setN({...n,cash:e.target.value})} placeholder="Cash received ₹" className={inp} disabled={st.status!=="DRAFT"||busy}/>
      <button className="btn" disabled={st.status!=="DRAFT"||busy||!n.owner||!n.inv.trim()||!n.cash||Number(n.cash)<=0} onClick={addPayment}>
        {busy?"Please wait...":"Add payment"}
      </button>
    </div>

    <div className="card overflow-x-auto p-0">
      <table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-slate-500">
          <th className="p-3">Deal owner</th><th>Invoice</th><th>Cash received</th><th>Without GST</th><th>Commission</th>
        </tr></thead>
        <tbody>
          {st.lines.map(r=><tr key={r.id} className="border-t dark:border-[#1e3238]">
            <td className="p-3">{r.ownerName}</td><td>{r.invoiceRef}</td><td>{inr(r.cash)}</td><td>{inr(r.base)}</td><td className="font-medium">{inr(r.commission)}</td>
          </tr>)}
          {!st.lines.length&&<tr><td colSpan={5} className="p-4 text-slate-500">No payments have been added to this statement.</td></tr>}
        </tbody>
      </table>
    </div>

    <div className="flex flex-wrap items-center gap-2">
      <button className="btn" disabled={st.status!=="DRAFT"||!st.lines.length||busy} onClick={prepare}>
        {st.status==="DRAFT"?"Prepare statement":"Statement prepared"}
      </button>
      <button className="btn" disabled={st.status!=="PREPARED"||busy} onClick={approve}>
        {st.status==="APPROVED"?"Already approved":"Approve statement"}
      </button>
      {st.status==="APPROVED"&&<span className="text-sm text-green-700">No further action is required.</span>}
    </div>
  </div>;
}
