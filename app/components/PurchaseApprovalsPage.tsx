"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock3, Eye, FileText, Loader2, Search, X, XCircle } from "lucide-react";

type Role = "owner" | "admin" | "hr" | "employee";
type OrderItem = { id: string; name?: string; sku?: string | null; quantity?: number; unitPrice?: number | string; totalPrice?: number | string };
type PurchaseOrder = {
  id: string;
  poNumber: string;
  orderDate?: string;
  expectedDate?: string;
  createdAt?: string;
  totalAmount: number | string;
  subtotal?: number | string;
  gstAmount?: number | string;
  status: string;
  approvalRemarks?: string | null;
  notes?: string | null;
  vendor?: { name: string } | null;
  items?: OrderItem[];
};

const money = (value: number | string | undefined) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value ?? 0));
const dateLabel = (value?: string) => value ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

export default function PurchaseApprovalsPage({ role }: { role: Role }) {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("Pending Approval");
  const [selected, setSelected] = useState<PurchaseOrder | null>(null);
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const canDecide = role === "owner" || role === "admin";

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/purchase-orders", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load purchase orders.");
      setOrders(Array.isArray(data) ? data.filter((o: PurchaseOrder) => ["Pending Approval", "Approved", "Rejected"].includes(o.status)) : []);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load purchase approvals."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const counts = useMemo(() => ({
    pending: orders.filter(o => o.status === "Pending Approval").length,
    approved: orders.filter(o => o.status === "Approved").length,
    rejected: orders.filter(o => o.status === "Rejected").length,
  }), [orders]);
  const filtered = useMemo(() => orders.filter(o => {
    const matchesTab = tab === "All" || o.status === tab;
    const haystack = `${o.poNumber} ${o.vendor?.name ?? ""} ${o.notes ?? ""}`.toLowerCase();
    return matchesTab && haystack.includes(search.toLowerCase());
  }), [orders, tab, search]);

  async function decide(status: "Approved" | "Rejected") {
    if (!selected || saving || !canDecide) return;
    if (status === "Rejected" && !remarks.trim()) { setError("Please enter a reason before rejecting this purchase order."); return; }
    setSaving(true); setError("");
    try {
      const response = await fetch(`/api/purchase-orders/${selected.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, approvalRemarks: remarks.trim() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not update approval.");
      setOrders(current => current.map(o => o.id === selected.id ? { ...o, status, approvalRemarks: remarks.trim() } : o));
      setSelected(null); setRemarks("");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update approval."); }
    finally { setSaving(false); }
  }

  return <div className="space-y-5 p-1">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-xl font-semibold text-slate-900 dark:text-white">Purchase approvals</h1><p className="mt-1 text-sm text-slate-500">Review purchase orders and record approval decisions.</p></div>
      <button onClick={() => void load()} className="rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">Refresh</button>
    </div>
    {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[{label:"Pending approval",value:counts.pending,sub:"Awaiting a decision"},{label:"Approved",value:counts.approved,sub:"Approved orders"},{label:"Rejected",value:counts.rejected,sub:"Rejected orders"},{label:"Total requests",value:orders.length,sub:"All approval records"}].map(k => <div key={k.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900"><div className="text-sm text-slate-500">{k.label}</div><div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">{k.value}</div><div className="mt-1 text-xs text-slate-400">{k.sub}</div></div>)}
    </div>
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="flex flex-col gap-3 border-b border-slate-200 p-4 dark:border-slate-700 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">{["Pending Approval","Approved","Rejected","All"].map(t => <button key={t} onClick={() => setTab(t)} className={`rounded-full px-3 py-1.5 text-sm ${tab===t?"bg-[#1F6CB4] text-white":"bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"}`}>{t}</button>)}</div>
        <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700"><Search size={16} className="text-slate-400"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search PO or vendor..." className="w-full bg-transparent text-sm outline-none lg:w-64"/></label>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800"><tr><th className="px-4 py-3">Purchase order</th><th className="px-4 py-3">Vendor</th><th className="px-4 py-3">Order date</th><th className="px-4 py-3">Items</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Action</th></tr></thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">{filtered.map(o=><tr key={o.id} className="text-slate-700 dark:text-slate-200"><td className="px-4 py-3"><div className="font-semibold text-slate-900 dark:text-white">{o.poNumber}</div><div className="text-xs text-slate-400">Due {dateLabel(o.expectedDate)}</div></td><td className="px-4 py-3">{o.vendor?.name ?? "Unknown vendor"}</td><td className="px-4 py-3">{dateLabel(o.orderDate ?? o.createdAt)}</td><td className="px-4 py-3">{o.items?.length ?? 0} items</td><td className="px-4 py-3 font-medium">{money(o.totalAmount)}</td><td className="px-4 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${o.status==="Pending Approval"?"bg-amber-50 text-amber-700":o.status==="Approved"?"bg-emerald-50 text-emerald-700":"bg-red-50 text-red-700"}`}>{o.status}</span></td><td className="px-4 py-3"><button onClick={()=>{setSelected(o);setRemarks(o.approvalRemarks??"");setError("");}} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"><Eye size={14}/> Review</button></td></tr>)}</tbody>
        </table>
        {loading && <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500"><Loader2 className="animate-spin" size={18}/> Loading purchase approvals...</div>}
        {!loading && filtered.length===0 && <div className="flex flex-col items-center gap-2 p-10 text-slate-400"><FileText size={28}/><b className="text-sm">No approval records found</b><span className="text-xs">Try another filter or search term.</span></div>}
      </div>
      <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-400 dark:border-slate-800">Showing {filtered.length} of {orders.length} approval records · Live data from Orbit</div>
    </section>
    {selected && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4" onMouseDown={()=>!saving&&setSelected(null)}><div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-slate-900" onMouseDown={e=>e.stopPropagation()}>
      <div className="flex items-start justify-between"><div><div className="text-xs font-semibold tracking-wider text-[#1F6CB4]">PURCHASE APPROVAL</div><h2 className="mt-1 text-xl font-semibold">{selected.poNumber}</h2></div><button onClick={()=>setSelected(null)} disabled={saving} className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close"><X size={18}/></button></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2"><div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><div className="text-xs text-slate-500">Vendor</div><b>{selected.vendor?.name??"Unknown vendor"}</b></div><div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><div className="text-xs text-slate-500">Order date</div><b>{dateLabel(selected.orderDate??selected.createdAt)}</b></div><div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><div className="text-xs text-slate-500">Expected delivery</div><b>{dateLabel(selected.expectedDate)}</b></div><div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><div className="text-xs text-slate-500">Order total</div><b>{money(selected.totalAmount)}</b></div></div>
      <div className="mt-5"><h3 className="mb-2 font-semibold">Order items</h3><div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700"><table className="w-full text-sm"><thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800"><tr><th className="px-3 py-2 text-left">Item</th><th className="px-3 py-2 text-left">SKU</th><th className="px-3 py-2 text-right">Qty</th><th className="px-3 py-2 text-right">Unit price</th><th className="px-3 py-2 text-right">Total</th></tr></thead><tbody className="divide-y divide-slate-100 dark:divide-slate-800">{(selected.items??[]).map(item=><tr key={item.id}><td className="px-3 py-2">{item.name??"—"}</td><td className="px-3 py-2">{item.sku??"—"}</td><td className="px-3 py-2 text-right">{item.quantity??0}</td><td className="px-3 py-2 text-right">{money(item.unitPrice)}</td><td className="px-3 py-2 text-right">{money(item.totalPrice)}</td></tr>)}</tbody></table></div></div>
      {selected.notes && <div className="mt-4 text-sm"><b>Notes:</b> {selected.notes}</div>}
      <label className="mt-5 block"><span className="mb-1 block text-sm font-medium">Approval remarks {selected.status==="Pending Approval"&&"/ rejection reason"}</span><textarea value={remarks} onChange={e=>setRemarks(e.target.value)} rows={3} disabled={!canDecide||selected.status!=="Pending Approval"||saving} placeholder="Add remarks for this decision..." className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm outline-none focus:border-[#1F6CB4] disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:disabled:bg-slate-800"/></label>
      {selected.status==="Pending Approval"&&canDecide ? <div className="mt-5 flex flex-wrap justify-end gap-2"><button onClick={()=>void decide("Rejected")} disabled={saving} className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"><XCircle size={16}/>Reject</button><button onClick={()=>void decide("Approved")} disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-[#1F6CB4] px-4 py-2 text-sm font-medium text-white hover:bg-[#185da8] disabled:opacity-50"><CheckCircle2 size={16}/>{saving?"Saving...":"Approve order"}</button></div> : <div className="mt-4 flex items-center gap-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-500 dark:bg-slate-800"><Clock3 size={16}/>{canDecide?`This order is already ${selected.status.toLowerCase()}.` : "You can review this order, but only Owner/Admin can approve or reject it."}</div>}
    </div></div>}
  </div>;
}
