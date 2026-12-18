 "use client";

import { useMemo, useRef, useState } from "react";
import {
  createExpense,
  decideExpense,
  markExpensePaid,
  myExpenses,
  teamExpenses,
} from "../actions/work";
import { Status, useAct, useDb } from "./useDb";
import { Msg, inp } from "./useLS";
import { downloadSheet, sheetDate } from "./exportSheet";
import { downloadPdf, pdfMoney } from "./pdfExport";

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

type E = {
  id: string;
  own?: boolean;
  name: string;
  category: string;
  amount: number;
  approvedAmount: number | null;
  note: string;
  receiptName: string;
  status: string;
  date?: string;
};

const statusClass = (status: string) =>
  status === "REJECTED"
    ? "bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/40 dark:text-red-300 dark:ring-red-900"
    : status === "PENDING"
      ? "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-900"
      : status === "PAID"
        ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-900"
        : "bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:ring-blue-900";

const categories = ["TRAVEL", "FOOD", "STAY", "KITS", "OTHER"];

export default function ExpensesPage({
  mode,
  role = "",
}: {
  mode: "mine" | "team";
  role?: string;
  company?: string;
  user?: string;
}) {
  const normalizedRole = role.trim().toLowerCase().replace(/[\s_-]/g, "");
  const isOwner = normalizedRole === "owner" || normalizedRole === "superadmin";
  const isManager = normalizedRole === "manager" || normalizedRole === "admin";
  const { data: rows, loading, error, reload } = useDb<E[]>(
    mode === "team" || isOwner ? teamExpenses : myExpenses,
    [],
  );
  const [msg, setMsg] = useState("");
  const act = useAct(reload, setMsg);
  const [form, setForm] = useState({
    category: "TRAVEL",
    amount: "",
    note: "",
    receipt: "",
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [low, setLow] = useState<Record<string, string>>({});
  const fileInput = useRef<HTMLInputElement>(null);

  const downloadCsv = (row: E) => {
    downloadSheet(`expense-${row.id}`, [{ name: "Expense claim", rows: [
      ["Name", "Category", "Amount (₹)", "Approved (₹)", "Status", "Description", "Receipt", "Date"],
      [row.name, row.category, Number(row.amount), row.approvedAmount == null ? "" : Number(row.approvedAmount), row.status, row.note, row.receiptName, sheetDate(row.date ?? "")],
    ] }]);
  };

  const downloadPdfClaim = (row: E) => {
    downloadPdf(`expense-${row.id}`, { title: "Expense claim", subtitle: row.name, blocks: [
      { type: "kv", rows: [["Claimed by", row.name], ["Date", sheetDate(row.date ?? "")], ["Category", row.category], ["Status", row.status], ["Receipt", row.receiptName || "—"], ["Approved amount", row.approvedAmount == null ? "—" : pdfMoney(row.approvedAmount)]] },
      { type: "heading", text: "Description" }, { type: "text", text: row.note || "—" },
      { type: "total", label: "Amount claimed", value: pdfMoney(row.amount) },
    ], footerNote: "Orbit · Expenses" });
  };

  const chooseFile = (file?: File) => {
    if (!file) {
      setSelectedFile(null);
      setForm((current) => ({ ...current, receipt: "" }));
      return;
    }
    const allowed =
      file.type.startsWith("image/") || file.type === "application/pdf";
    if (!allowed) {
      setMsg("Please select an image or PDF receipt.");
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setMsg("Receipt must be 8 MB or smaller.");
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    setMsg("");
    setSelectedFile(file);
    setForm((current) => ({ ...current, receipt: file.name }));
  };

  const submitClaim = async () => {
    if (!form.amount || Number(form.amount) <= 0) {
      setMsg("Enter a valid expense amount.");
      return;
    }
    if (!form.receipt) {
      setMsg("Please select a receipt before submitting.");
      return;
    }

    const success = await act(
      createExpense({
        category: form.category,
        amount: form.amount,
        note: form.note,
        receiptName: form.receipt,
      }),
      isManager ? "Claim sent to the Owner for approval." : "Claim sent to your manager for approval.",
    );
    if (success) {
      setForm({ category: "TRAVEL", amount: "", note: "", receipt: "" });
      setSelectedFile(null);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const visibleRows = useMemo(
    () => mode === "team" && !isOwner ? rows.filter((row) => !row.own) : rows,
    [mode, isOwner, rows],
  );
  const pendingCount = visibleRows.filter((row) => row.status === "PENDING").length;
  const approvedOrPaidTotal = visibleRows
    .filter((row) => row.status === "APPROVED" || row.status === "PAID")
    .reduce((total, row) => total + (row.approvedAmount ?? row.amount), 0);

  if (isOwner && mode === "mine") {
    return (
      <div className="rounded-2xl border border-blue-200 bg-blue-50 p-6 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
        <h1 className="text-lg font-semibold">Personal expenses are unavailable</h1>
        <p className="mt-1">Owner accounts use Team Expenses to review Manager claims. Owners do not submit personal expense claims.</p>
      </div>
    );
  }

  if (mode === "team") {
    return (
      <div className="space-y-5">
        <header className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600 dark:text-blue-400">
              Finance
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Team expenses
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
              Review team claims, approve eligible amounts, and track payments.
            </p>
          </div>

        </header>

        <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
          isOwner
            ? "border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200"
            : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"
        }`}>
          <span className="mt-0.5" aria-hidden="true">ⓘ</span>
          <p>
            {isOwner ? (
              <>
                <strong>Owner approval:</strong> Only Manager claims are shown here
                for your approval. Owners do not submit personal expense claims.
              </>
            ) : (
              <>
                <strong>Approval routing:</strong> You can review employee claims here. Your own Manager claims are
                sent to the Owner and are not shown in your approval queue.
              </>
            )}
          </p>
        </div>

        <Msg m={msg} />
        <Status loading={loading} error={error} />

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Awaiting review</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">{pendingCount}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Approved / paid value</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">{inr(approvedOrPaidTotal)}</p>
          </div>
        </div>

        <div className="space-y-3">
          {visibleRows.map((row) => {
            const ownClaim = Boolean(row.own);
            return (
              <article
                key={row.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600 sm:p-5"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold text-slate-900 dark:text-white">
                        {row.name}{ownClaim ? " (You)" : ""}
                      </h2>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${statusClass(row.status)}`}>
                        {row.status.toLowerCase()}
                      </span>
                      {ownClaim && (
                        <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700 dark:bg-violet-950/50 dark:text-violet-300">
                          Owner review
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
                      <span className="font-medium">{row.category.toLowerCase()}</span>
                      <span className="text-slate-300">·</span>
                      <span>Claimed {inr(row.amount)}</span>
                      {row.approvedAmount !== null && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="font-medium text-emerald-700 dark:text-emerald-400">
                            Approved {inr(row.approvedAmount)}
                          </span>
                        </>
                      )}
                    </div>
                    {row.note && (
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{row.note}</p>
                    )}
                    <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                      Receipt: {row.receiptName || "Not provided"}
                    </p>
                    {ownClaim && row.status === "PENDING" && (
                      <p className="mt-2 text-xs font-medium text-violet-700 dark:text-violet-300">
                        This claim is waiting for the Owner. It cannot be approved from your own account.
                      </p>
                    )}
                  </div>

                  <div className="flex w-full flex-col gap-2 border-t border-slate-100 pt-3 dark:border-slate-800 lg:w-auto lg:min-w-[280px] lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                    <button
                      type="button"
                      onClick={() => downloadCsv(row)}
                      className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      ↓ Excel
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadPdfClaim(row)}
                      className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      ↓ PDF
                    </button>
                    {row.status === "PENDING" && !ownClaim && (
                      <>
                        <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          Approved amount (optional)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max={row.amount}
                          step="0.01"
                          value={low[row.id] ?? ""}
                          onChange={(event) => setLow((current) => ({ ...current, [row.id]: event.target.value }))}
                          placeholder={`Full amount · ${inr(row.amount)}`}
                          className={`${inp} w-full`}
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className="btn min-h-10 flex-1"
                            onClick={() => act(
                              decideExpense({ id: row.id, decision: "APPROVED", approvedAmount: low[row.id] }),
                              `${row.name}: expense approved`,
                            )}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="btn2 min-h-10 flex-1"
                            onClick={() => act(
                              decideExpense({ id: row.id, decision: "REJECTED" }),
                              `${row.name}: expense rejected`,
                            )}
                          >
                            Reject
                          </button>
                        </div>
                      </>
                    )}
                    {row.status === "APPROVED" && (
                      <button
                        type="button"
                        className="btn2 min-h-10 w-full"
                        onClick={() => act(markExpensePaid({ id: row.id }), "Marked as paid")}
                      >
                        Mark as paid
                      </button>
                    )}
                    {row.status !== "PENDING" && row.status !== "APPROVED" && (
                      <p className="text-xs text-slate-400">No action required</p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
          {!loading && visibleRows.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="font-semibold text-slate-800 dark:text-white">No expense claims to review</p>
              <p className="mt-1 text-sm text-slate-500">New employee claims will appear here when submitted.</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
          Finance
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
          Expenses
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-500">
          Submit work-related expenses with a receipt. Approved claims are paid
          with your next salary or separately.
        </p>
      </div>

      <Msg m={msg} />
      <Status loading={loading} error={error} />

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-5">
        <div className="mb-4">
          <h2 className="font-semibold text-slate-900 dark:text-white">
            Submit an expense claim
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Complete the details below and attach an image or PDF receipt (up
            to 8 MB).
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Expense category
            </span>
            <select
              value={form.category}
              onChange={(event) =>
                setForm({ ...form, category: event.target.value })
              }
              className={`${inp} w-full`}
            >
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category[0] + category.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Amount (₹)
            </span>
            <input
              type="number"
              min="1"
              step="0.01"
              value={form.amount}
              onChange={(event) =>
                setForm({ ...form, amount: event.target.value })
              }
              placeholder="e.g. 750"
              className={`${inp} w-full`}
            />
          </label>

          <label className="block md:col-span-2">
            <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Description
            </span>
            <input
              value={form.note}
              onChange={(event) =>
                setForm({ ...form, note: event.target.value })
              }
              placeholder="What was this expense for?"
              className={`${inp} w-full`}
            />
          </label>
        </div>

        <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 dark:border-slate-600 dark:bg-slate-800/60">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                Receipt attachment <span className="text-red-500">*</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                PDF or image · Maximum 8 MB
              </p>
              {selectedFile && (
                <p className="mt-2 truncate text-sm text-emerald-700 dark:text-emerald-400">
                  ✓ {selectedFile.name} ·{" "}
                  {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <input
                ref={fileInput}
                type="file"
                accept="image/*,.pdf,application/pdf"
                className="hidden"
                onChange={(event) => chooseFile(event.target.files?.[0])}
              />
              <button
                type="button"
                className="btn2 !px-4 !py-2 !text-sm"
                onClick={() => fileInput.current?.click()}
              >
                {selectedFile ? "Change receipt" : "＋ Choose file"}
              </button>
              {selectedFile && (
                <button
                  type="button"
                  className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40"
                  onClick={() => {
                    chooseFile(undefined);
                    if (fileInput.current) fileInput.current.value = "";
                  }}
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            className="btn !px-6 !py-2.5"
            disabled={!form.amount || !form.receipt}
            onClick={submitClaim}
          >
            Submit expense claim
          </button>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-700">
          <h2 className="font-semibold text-slate-900 dark:text-white">
            My expense claims
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Track the status of claims you have submitted.
          </p>
        </div>

        {rows.length ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/70">
                  <tr>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Amount</th>
                    <th className="px-4 py-3 font-medium">Description</th>
                    <th className="px-4 py-3 font-medium">Receipt</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr
                      key={row.id}
                      className="border-t border-slate-100 dark:border-slate-800"
                    >
                      <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">
                        {row.category.toLowerCase()}
                      </td>
                      <td className="px-4 py-3">{inr(row.amount)}</td>
                      <td className="px-4 py-3 text-slate-500">
                        {row.note || "—"}
                      </td>
                      <td className="max-w-48 truncate px-4 py-3 text-slate-500">
                        {row.receiptName || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${statusClass(row.status)}`}
                        >
                          {row.status.toLowerCase()}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
              {rows.map((row) => (
                <div key={row.id} className="space-y-2 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium text-slate-900 dark:text-white">
                      {row.category.toLowerCase()}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${statusClass(row.status)}`}
                    >
                      {row.status.toLowerCase()}
                    </span>
                  </div>
                  <p className="text-lg font-semibold">{inr(row.amount)}</p>
                  <p className="text-sm text-slate-500">
                    {row.note || "No description"}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    Receipt: {row.receiptName || "—"}
                  </p>
                </div>
              ))}
            </div>
          </>
        ) : (
          !loading && (
            <div className="p-8 text-center text-sm text-slate-500">
              You have not submitted any expense claims yet.
            </div>
          )
        )}
      </section>
    </div>
  );
}
