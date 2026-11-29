"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import HRWorkflowCenter from "./HRWorkflowCenter";

type HRModule = "employees" | "attendance" | "recruitment" | "onboarding" | "training" | "assets" | "reviews" | "exits" | "letters";
type Row = { id: string; title: string; status: string; department?: string | null; startDate?: string | null; endDate?: string | null; details?: Record<string, unknown> | null; createdAt: string; employeeId?: string | null; employeeRecord?: { id: string; employeeCode: string; name: string; email: string } | null };
type HrEmployee = { id: string; employeeCode: string; name: string; email: string; department?: string; hasLogin?: boolean };
const MODULES: { key: HRModule; label: string; hint: string; fields: string[]; employeeVisible: boolean }[] = [
  { key: "employees", label: "People / Employees", hint: "Employee directory. An Orbit login is optional.", fields: ["Job title", "Email", "Phone", "Employment type", "Reporting manager"], employeeVisible: false },
  { key: "attendance", label: "Attendance", hint: "Attendance entries and daily status", fields: ["Attendance status", "Check-in", "Check-out", "Work location", "Notes"], employeeVisible: true },
  { key: "recruitment", label: "Recruitment", hint: "Job openings, candidates and recruitment pipeline", fields: ["Candidate name", "Position", "Email", "Phone", "Source", "Interview date", "Recruitment stage"], employeeVisible: false },
  { key: "onboarding", label: "Onboarding", hint: "Joining plans, tasks and document checklist", fields: ["Assigned buddy", "Documents", "Checklist", "Notes"], employeeVisible: false },
  { key: "training", label: "Training", hint: "Training programmes and employee progress", fields: ["Programme", "Trainer", "Mode", "Duration", "Completion"], employeeVisible: true },
  { key: "assets", label: "Assets", hint: "Assets allocated to employees and return status", fields: ["Asset type", "Asset tag", "Serial number", "Condition", "Return notes"], employeeVisible: true },
  { key: "reviews", label: "Performance Reviews", hint: "Review periods, ratings and feedback", fields: ["Review period", "Reviewer", "Rating", "Strengths", "Improvement areas", "Goals", "Feedback"], employeeVisible: true },
  { key: "exits", label: "Exit Management", hint: "Resignation, handover and clearance tracking", fields: ["Exit type", "Notice date", "Last working day", "Clearance", "Remarks"], employeeVisible: false },
  { key: "letters", label: "HR Letters", hint: "Employee letters and document tracking", fields: ["Letter type", "Reference number", "Issued date", "Recipient email", "Notes"], employeeVisible: true },
];
const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#1F6CB4] dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100";
const blankDetails = (fields: string[]) => Object.fromEntries(fields.map(f => [f, ""]));
export default function HRManagementPage({ role = "employee" }: { role?: string }) {
  const isEmployee = role === "employee";
  const visible = MODULES.filter(m => !isEmployee || m.employeeVisible);
  const [active, setActive] = useState<HRModule>(visible[0].key);
  const module = useMemo(() => MODULES.find(m => m.key === active)!, [active]);
  const [rows, setRows] = useState<Row[]>([]); const [loading, setLoading] = useState(false); const [error, setError] = useState(""); const [message, setMessage] = useState("");
  const [employees, setEmployees] = useState<HrEmployee[]>([]); const [editingId, setEditingId] = useState("");
  const [title, setTitle] = useState(""); const [status, setStatus] = useState("Active"); const [department, setDepartment] = useState(""); const [employeeId, setEmployeeId] = useState(""); const [startDate, setStartDate] = useState(""); const [endDate, setEndDate] = useState(""); const [details, setDetails] = useState<Record<string,string>>({}); const [createLogin, setCreateLogin] = useState(false);
  const canEdit = ["owner", "admin", "hr"].includes(role);
  const statusOptions = active === "onboarding" ? ["Not started", "In progress", "Completed", "On hold"] : active === "attendance" ? ["Present", "Absent", "Late", "Half Day", "On Leave"] : active === "recruitment" ? ["Open", "Applied", "Screening", "Interview", "Selected", "Rejected", "Closed"] : ["Active", "Pending", "In Progress", "Completed", "On Hold", "Cancelled", "Closed", "Draft", "Issued", "Returned"];
  const usesDedicatedWorkflow = !["employees", "exits"].includes(active);
  const load = useCallback(async () => {
    if (!["employees", "exits"].includes(active)) { setRows([]); setLoading(false); return; }
    setLoading(true); setError("");
    try { const res = await fetch(`/api/hr-records?module=${active}`, { cache: "no-store" }); const json = await res.json(); if (!res.ok || !json.ok) throw new Error(json.error || "Unable to load records"); setRows(json.data || []); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to load records"); }
    finally { setLoading(false); }
  }, [active]);
  const loadEmployees = useCallback(async () => { if (isEmployee) return; try { const res = await fetch("/api/hr/people", { cache: "no-store" }); const payload = await res.json(); if (!res.ok) throw new Error(payload.error || "Unable to load employees"); setEmployees(Array.isArray(payload) ? payload : payload.data || []); } catch (e) { setError(e instanceof Error ? e.message : "Unable to load employees"); } }, [isEmployee]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void loadEmployees(); }, [loadEmployees]);
  const reset = () => { setEditingId(""); setTitle(""); setStatus(active === "onboarding" ? "Not started" : "Active"); setDepartment(""); setEmployeeId(""); setStartDate(""); setEndDate(""); setDetails(blankDetails(module.fields)); setCreateLogin(false); };
  const edit = (row: Row) => { setEditingId(row.id); setTitle(row.title); setStatus(row.status); setDepartment(row.department || ""); setEmployeeId(row.employeeId || ""); setStartDate(row.startDate ? row.startDate.slice(0,10) : ""); setEndDate(row.endDate ? row.endDate.slice(0,10) : ""); setDetails({ ...blankDetails(module.fields), ...Object.fromEntries(Object.entries(row.details || {}).map(([k,v])=>[k,String(v ?? "")])) }); setCreateLogin(false); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const save = async () => {
    if (!title.trim()) { setError("Enter a name or title first."); return; }
    if (active === "employees" && (!details.Email?.trim() || !department.trim() || !startDate)) { setError("Employee email, department and joining date are required."); return; }
    if (active !== "employees" && employeeId === "" && ["onboarding","attendance","training","assets","reviews","letters"].includes(active)) { setError("Select the related employee record."); return; }
    setError(""); setMessage("");
    try {
      const payload = { module: active, id: editingId || undefined, title, status, department, employeeId: employeeId || null, startDate: startDate || null, endDate: endDate || null, details, createLogin };
      const res = await fetch("/api/hr-records", { method: editingId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = await res.json(); if (!res.ok || !json.ok) throw new Error(json.error || "Save failed");
      const temp = json.data?.temporaryPassword; setMessage(temp ? `Employee saved. Temporary login password (share securely): ${temp}` : editingId ? "Record updated successfully." : "Record saved successfully."); reset(); await load(); await loadEmployees();
    } catch (e) { setError(e instanceof Error ? e.message : "Save failed"); }
  };
  const remove = async (id: string) => { if (!window.confirm("Delete this record? This cannot be undone.")) return; try { const res = await fetch(`/api/hr-records?module=${active}&id=${encodeURIComponent(id)}`, { method: "DELETE" }); const json = await res.json(); if (!res.ok || !json.ok) throw new Error(json.error || "Delete failed"); setMessage("Record deleted."); await load(); } catch (e) { setError(e instanceof Error ? e.message : "Delete failed"); } };
  return <div className="space-y-4">
    <div><div className="text-2xl font-semibold">HR Management</div><p className="mt-1 text-sm text-slate-500">Employee lifecycle, attendance, recruitment and people operations. Records are stored in the active company's PostgreSQL database.</p></div>
    <div className="flex flex-wrap gap-2">{visible.map(m => <button key={m.key} onClick={() => { setActive(m.key); setMessage(""); setError(""); reset(); }} className={`rounded-full border px-3 py-2 text-sm ${active === m.key ? "border-[#1F6CB4] bg-[#1F6CB4] text-white" : "border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"}`}>{m.label}</button>)}</div>
    <div className="flex items-center justify-between"><div><h2 className="text-xl font-semibold">{module.label}</h2><p className="text-sm text-slate-500">{module.hint}</p></div><button onClick={() => { void load(); void loadEmployees(); }} className="rounded-lg border px-3 py-2 text-sm">Refresh</button></div>
    {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}{message && <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">{message}</div>}
    {!usesDedicatedWorkflow && canEdit && <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900"><div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">{editingId ? "Edit" : "Add"} {module.label.toLowerCase()} record</h3>{editingId && <button className="text-sm text-slate-500 underline" onClick={reset}>Cancel edit</button>}</div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <label className="text-xs text-slate-500">Name / title<input className={input} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Enter name or title" /></label>
      <label className="text-xs text-slate-500">Status<select className={input} value={status} onChange={e=>setStatus(e.target.value)}>{statusOptions.map(s=><option key={s}>{s}</option>)}</select></label>
      {active !== "recruitment" && active !== "letters" && <label className="text-xs text-slate-500">Department<input className={input} value={department} onChange={e=>setDepartment(e.target.value)} placeholder="Department (optional)" /></label>}
      {active !== "employees" && <label className="text-xs text-slate-500">Related employee<select className={input} value={employeeId} onChange={e=>{const id=e.target.value;setEmployeeId(id);const selected=employees.find(x=>x.id===id);if(selected&&active==="onboarding"&&!title.trim())setTitle(selected.name);if(selected&&!department) setDepartment(selected.department||"");}}><option value="">{["recruitment","exits"].includes(active)?"No employee link":"Select an employee"}</option>{employees.map(e=><option key={e.id} value={e.id}>{e.name} — {e.employeeCode}{!e.hasLogin ? " (no login)" : ""}</option>)}</select><span className="mt-1 block text-[11px] text-slate-400">Uses the HR employee profile; an Orbit login is not required.</span></label>}
      <label className="text-xs text-slate-500">{active === "employees" ? "Joining date" : "Start date"}<input type="date" className={input} value={startDate} onChange={e=>setStartDate(e.target.value)} /></label>
      {active !== "employees" && <label className="text-xs text-slate-500">End / due date<input type="date" className={input} value={endDate} onChange={e=>setEndDate(e.target.value)} /></label>}
      {module.fields.map(f=><label key={f} className="text-xs text-slate-500">{f}<input className={input} value={details[f] || ""} onChange={e=>setDetails(d=>({...d,[f]:e.target.value}))} placeholder={f} /></label>)}
      {active === "employees" && !editingId && <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200"><input type="checkbox" checked={createLogin} onChange={e=>setCreateLogin(e.target.checked)} /> Create Orbit login account (optional)</label>}
    </div><div className="mt-3 flex justify-end"><button onClick={()=>void save()} className="rounded-lg bg-[#1F6CB4] px-4 py-2 text-sm font-medium text-white">{editingId ? "Update record" : "Save record"}</button></div></section>}
    {!usesDedicatedWorkflow && <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"><div className="border-b p-3 text-sm font-medium">{module.label} records <span className="ml-1 text-slate-400">({rows.length})</span></div>{loading ? <div className="p-5 text-sm text-slate-500">Loading…</div> : !rows.length ? <div className="p-5 text-sm text-slate-500">No records yet.</div> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800"><tr><th className="p-3">Name / title</th><th className="p-3">Employee</th><th className="p-3">Department</th><th className="p-3">Date</th><th className="p-3">Status</th><th className="p-3">Details</th>{canEdit&&<th className="p-3">Actions</th>}</tr></thead><tbody>{rows.map(r=><tr key={r.id} className="border-t border-slate-100 dark:border-slate-800"><td className="p-3 font-medium">{r.title}</td><td className="p-3">{r.employeeRecord ? `${r.employeeRecord.name} (${r.employeeRecord.employeeCode})` : "—"}</td><td className="p-3">{r.department || "—"}</td><td className="p-3">{r.startDate ? new Date(r.startDate).toLocaleDateString() : "—"}{r.endDate ? ` – ${new Date(r.endDate).toLocaleDateString()}` : ""}</td><td className="p-3"><span className="rounded-full bg-blue-50 px-2 py-1 text-xs text-blue-700">{r.status}</span></td><td className="max-w-xs p-3 text-xs text-slate-500">{r.details ? Object.entries(r.details).filter(([,v])=>v).map(([k,v])=>`${k}: ${String(v)}`).join(" · ") : "—"}</td>{canEdit&&<td className="whitespace-nowrap p-3"><button onClick={()=>edit(r)} className="mr-3 text-xs text-blue-600">Edit</button><button onClick={()=>void remove(r.id)} className="text-xs text-red-600">Delete</button></td>}</tr>)}</tbody></table></div>}</section>}
    {!usesDedicatedWorkflow && <p className="text-xs text-slate-400">All HR records are stored in PostgreSQL and scoped to the active company. My Leave and Leave Approvals use their existing workflows and are not changed by this module.</p>}
    {usesDedicatedWorkflow && <HRWorkflowCenter role={role} activeModule={active as "attendance" | "recruitment" | "onboarding" | "training" | "assets" | "reviews" | "letters"} embedded /> }
  </div>;
}
