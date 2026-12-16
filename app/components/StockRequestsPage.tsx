"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";

type Role = "owner" | "admin" | "hr" | "employee";
type StockItem = {
  id: string; sku: string; name: string; unit: string; quantity: number;
  category?: string | null; active?: boolean;
};
type StockRequestRow = {
  id: string; requestedById: string; requestedBy: string; department: string;
  project: string; stockItemId: string; itemName: string; sku: string;
  requestedQty: number; approvedQty: number; issuedQty: number;
  returnedQty: number; usedQty: number; lostQty: number;
  requiredDate: string | null; date: string; status: string;
  remarks: string; decisionNote?: string | null; canReconcile?: boolean;
};

const inputClass = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#1F6CB4] dark:border-slate-700 dark:bg-[#132126] dark:text-slate-100";
const btnClass = "rounded-lg bg-[#1F6CB4] px-4 py-2 text-sm font-medium text-white hover:bg-[#185da8] disabled:cursor-not-allowed disabled:opacity-50";
const secondaryClass = "rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800";

export default function StockRequestsPage({ role, user }: { role: Role; user: string }) {
  const isAdmin = role === "owner" || role === "admin";
  const [items, setItems] = useState<StockItem[]>([]);
  const [rows, setRows] = useState<StockRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [stockItemId, setStockItemId] = useState("");
  const [department, setDepartment] = useState("");
  const [project, setProject] = useState("");
  const [requestedQty, setRequestedQty] = useState("1");
  const [requiredDate, setRequiredDate] = useState("");
  const [remarks, setRemarks] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [r1, r2] = await Promise.all([
        fetch("/api/stock-requests", { cache: "no-store" }),
        fetch("/api/stock-items", { cache: "no-store" }),
      ]);
      // Read as text first: an empty or HTML error body must not crash the page.
      const parse = async (r: Response) => { const t = await r.text(); try { return t ? JSON.parse(t) : null; } catch { return null; } };
      const d1 = await parse(r1); const d2 = await parse(r2);
      if (!r1.ok) throw new Error(d1?.message || d1?.error || `Could not load stock requests (server error ${r1.status}). Check the server terminal.`);
      if (!r2.ok) throw new Error(d2?.message || d2?.error || `Could not load stock items (server error ${r2.status}). Check the server terminal.`);
      setRows(Array.isArray(d1) ? d1 : []);
      setItems(Array.isArray(d2) ? d2.filter((x: StockItem) => x.active !== false) : []);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load data."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function send(url: string, method: string, body: Record<string, unknown>) {
    setSaving(true); setError(""); setNotice("");
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "The request could not be completed.");
      setNotice(data.message || "Updated successfully.");
      await load();
      return true;
    } catch (e) { setError(e instanceof Error ? e.message : "The request could not be completed."); return false; }
    finally { setSaving(false); }
  }

  async function createRequest(e: FormEvent) {
    e.preventDefault();
    const ok = await send("/api/stock-requests", "POST", {
      stockItemId, requestedQty: Number(requestedQty), department, project,
      requiredDate: requiredDate || null, remarks,
    });
    if (ok) { setStockItemId(""); setDepartment(""); setProject(""); setRequestedQty("1"); setRequiredDate(""); setRemarks(""); }
  }

  const action = (row: StockRequestRow, body: Record<string, unknown>) =>
    send(`/api/stock-requests/${row.id}`, "PATCH", body);

  const [decisionQty, setDecisionQty] = useState<Record<string, string>>({});
  const [issueQty, setIssueQty] = useState<Record<string, string>>({});
  const [reconcile, setReconcile] = useState<Record<string, { returned: string; used: string; lost: string }>>({});

  return <section className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-semibold text-slate-800 dark:text-white">Stock Requests</h1>
        <p className="mt-1 text-sm text-slate-500">Request inventory, track approvals and record issued stock.</p></div>
      <button className={secondaryClass} onClick={() => void load()} disabled={loading || saving}>Refresh</button>
    </div>

    {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
    {notice && <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">{notice}</div>}

    <form onSubmit={createRequest} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#132126]">
      <h2 className="mb-4 text-lg font-semibold text-slate-800 dark:text-white">Create a stock request</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-sm text-slate-600 dark:text-slate-300">Stock item
          <select required className={inputClass} value={stockItemId} onChange={e => setStockItemId(e.target.value)}>
            <option value="">Select an item</option>{items.map(i => <option key={i.id} value={i.id}>{i.sku} — {i.name} (Available: {i.quantity} {i.unit})</option>)}
          </select>
        </label>
        <label className="text-sm text-slate-600 dark:text-slate-300">Department
          <input required className={inputClass} value={department} onChange={e => setDepartment(e.target.value)} placeholder="e.g. Robotics" />
        </label>
        <label className="text-sm text-slate-600 dark:text-slate-300">Project / purpose
          <input required className={inputClass} value={project} onChange={e => setProject(e.target.value)} placeholder="Project name" />
        </label>
        <label className="text-sm text-slate-600 dark:text-slate-300">Quantity
          <input required min="1" step="1" type="number" className={inputClass} value={requestedQty} onChange={e => setRequestedQty(e.target.value)} />
        </label>
        <label className="text-sm text-slate-600 dark:text-slate-300">Required date
          <input type="date" className={inputClass} value={requiredDate} onChange={e => setRequiredDate(e.target.value)} />
        </label>
        <label className="text-sm text-slate-600 dark:text-slate-300">Remarks
          <input className={inputClass} value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="Additional details (optional)" />
        </label>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3"><span className="text-xs text-slate-400">Submitted as {user}</span><button className={btnClass} disabled={saving || !items.length}>{saving ? "Submitting…" : "Submit request"}</button></div>
      {!items.length && !loading && <p className="mt-2 text-xs text-amber-600">No active stock items are available to request.</p>}
    </form>

    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-[#132126]">
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold text-slate-800 dark:text-white">Request history</h2><span className="text-xs text-slate-400">{rows.length} requests</span></div>
      {loading ? <p className="py-8 text-center text-sm text-slate-500">Loading requests…</p> : rows.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">No stock requests yet.</p> :
        <div className="space-y-3">{rows.map(row => {
          const remaining = Math.max(0, row.approvedQty - row.issuedQty);
          const accounted = row.returnedQty + row.usedQty + row.lostQty;
          const rec = reconcile[row.id] || { returned: "0", used: "0", lost: "0" };
          return <article key={row.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><div className="font-semibold text-slate-800 dark:text-white">{row.itemName} <span className="text-xs font-normal text-slate-400">({row.sku})</span></div>
                <p className="mt-1 text-sm text-slate-500">{row.department} · {row.project}</p>
                <p className="mt-1 text-xs text-slate-400">Requested by {row.requestedBy} · Qty {row.requestedQty}{row.requiredDate ? ` · Required ${new Date(row.requiredDate).toLocaleDateString()}` : ""}</p></div>
              <span className="rounded-full bg-[#EAF3FB] px-3 py-1 text-xs font-medium text-[#225FAD]">{row.status}</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-500 sm:grid-cols-4">
              <div>Approved: <b className="text-slate-700 dark:text-slate-200">{row.approvedQty}</b></div>
              <div>Issued: <b className="text-slate-700 dark:text-slate-200">{row.issuedQty}</b></div>
              <div>Returned: <b className="text-slate-700 dark:text-slate-200">{row.returnedQty}</b></div>
              <div>Used / Lost: <b className="text-slate-700 dark:text-slate-200">{row.usedQty} / {row.lostQty}</b></div>
            </div>
            {row.remarks && <p className="mt-2 text-sm text-slate-500">Remarks: {row.remarks}</p>}
            {row.decisionNote && <p className="mt-1 text-sm text-slate-500">Decision note: {row.decisionNote}</p>}

            {isAdmin && row.status === "Pending Approval" && <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-700">
              <label className="text-xs text-slate-500">Approve quantity<input type="number" min="1" max={row.requestedQty} className={`${inputClass} mt-1 w-28`} value={decisionQty[row.id] ?? String(row.requestedQty)} onChange={e => setDecisionQty(p => ({...p,[row.id]:e.target.value}))}/></label>
              <button className={btnClass} disabled={saving} onClick={() => void action(row,{action:"approve",approvedQty:Number(decisionQty[row.id] ?? row.requestedQty)})}>Approve</button>
              <button className={secondaryClass} disabled={saving} onClick={() => { const note = window.prompt("Enter the reason for rejection:"); if (note?.trim()) void action(row,{action:"reject",note}); }}>Reject</button>
            </div>}

            {isAdmin && ["Approved","Partially Issued"].includes(row.status) && remaining > 0 && <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-700">
              <label className="text-xs text-slate-500">Issue quantity<input type="number" min="1" max={remaining} className={`${inputClass} mt-1 w-28`} value={issueQty[row.id] ?? String(remaining)} onChange={e => setIssueQty(p => ({...p,[row.id]:e.target.value}))}/></label>
              <button className={btnClass} disabled={saving} onClick={() => void action(row,{action:"issue",quantity:Number(issueQty[row.id] ?? remaining)})}>Issue stock</button>
            </div>}

            {["Issued","Partially Issued"].includes(row.status) && row.canReconcile && accounted < row.issuedQty && <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-700">
              <p className="mb-2 text-xs font-medium text-slate-500">Reconcile issued quantity (total remaining: {row.issuedQty-accounted})</p>
              <div className="grid gap-2 sm:grid-cols-4">
                <label className="text-xs text-slate-500">Returned<input type="number" min="0" className={`${inputClass} mt-1`} value={rec.returned} onChange={e => setReconcile(p=>({...p,[row.id]:{...rec,returned:e.target.value}}))}/></label>
                <label className="text-xs text-slate-500">Used<input type="number" min="0" className={`${inputClass} mt-1`} value={rec.used} onChange={e => setReconcile(p=>({...p,[row.id]:{...rec,used:e.target.value}}))}/></label>
                <label className="text-xs text-slate-500">Lost<input type="number" min="0" className={`${inputClass} mt-1`} value={rec.lost} onChange={e => setReconcile(p=>({...p,[row.id]:{...rec,lost:e.target.value}}))}/></label>
                <button className={`${btnClass} self-end`} disabled={saving} onClick={() => void action(row,{action:"reconcile",returnedQty:Number(rec.returned),usedQty:Number(rec.used),lostQty:Number(rec.lost)})}>Save usage</button>
              </div>
            </div>}
          </article>;
        })}</div>}
    </div>
  </section>;
}
