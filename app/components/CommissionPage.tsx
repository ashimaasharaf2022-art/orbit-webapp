"use client";

import { useEffect, useMemo, useState } from "react";
import { getPeople } from "../actions/auth";
import {
  addCommissionLine,
  approveCommission,
  commissionMonth,
  prepareCommission,
} from "../actions/crm";
import { Status, useAct, useDb } from "./useDb";
import { Msg, inp } from "./useLS";

type Person = {
  id: string;
  name: string;
  role?: string;
  isMe?: boolean;
};

type CommissionLine = {
  id: string;
  ownerName: string;
  invoiceRef: string;
  cash: number;
  base: number;
  commission: number;
};

type CommissionData = {
  year: number;
  month: number;
  status: "DRAFT" | "PREPARED" | "APPROVED" | string;
  lines: CommissionLine[];
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const inr = (n: number) =>
  "₹" +
  Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const statusStyle: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  PREPARED: "bg-blue-100 text-blue-800",
  APPROVED: "bg-green-100 text-green-800",
};

const statusLabel: Record<string, string> = {
  DRAFT: "Draft · Accepting payments",
  PREPARED: "Prepared · Awaiting approval",
  APPROVED: "Approved · Read-only",
};

export default function CommissionPage() {
  const now = new Date();
  const [period, setPeriod] = useState({
    year: now.getFullYear(),
    month: now.getMonth() + 1,
  });

  const {
    data: st,
    loading,
    error,
    reload,
  } = useDb(
    () => commissionMonth({ year: period.year, month: period.month }),
    {
      year: period.year,
      month: period.month,
      status: "DRAFT",
      lines: [] as CommissionLine[],
    } as CommissionData,
  );

  const {
    data: people,
    loading: peopleLoading,
    error: peopleError,
  } = useDb(getPeople, [] as Person[]);

  const [msg, setMsg] = useState("");
  const [n, setN] = useState({ owner: "", inv: "", cash: "" });
  const [busy, setBusy] = useState(false);
  const act = useAct(reload, setMsg);

  // Clear the form when the selected accounting period changes.
  useEffect(() => {
    setN({ owner: "", inv: "", cash: "" });
    setMsg("");
  }, [period.year, period.month]);

  const canEdit = st.status === "DRAFT" && !busy;

  const selectedOwner = useMemo(
    () => people.find((p) => p.id === n.owner),
    [people, n.owner],
  );

  const addPayment = async () => {
    if (!n.owner || !n.inv.trim() || !n.cash || Number(n.cash) <= 0) {
      setMsg(
        "Select a deal owner, enter an invoice number and enter an amount greater than zero.",
      );
      return;
    }

    setBusy(true);
    const ok = await act(
      addCommissionLine({
        year: period.year,
        month: period.month,
        dealOwnerId: n.owner,
        invoiceRef: n.inv.trim(),
        cashReceived: n.cash,
      }),
      "Payment added.",
    );

    if (ok) setN({ owner: "", inv: "", cash: "" });
    setBusy(false);
  };

  const prepare = async () => {
    if (
      !window.confirm(
        `Prepare the ${MONTHS[period.month - 1]} ${period.year} commission statement? Payments will be locked after preparation.`,
      )
    ) {
      return;
    }

    setBusy(true);
    await act(
      prepareCommission({ year: period.year, month: period.month }),
      "Statement prepared. It is ready for approval.",
    );
    setBusy(false);
  };

  const approve = async () => {
    if (
      !window.confirm(
        `Approve the ${MONTHS[period.month - 1]} ${period.year} commission statement? This will make it read-only.`,
      )
    ) {
      return;
    }

    setBusy(true);
    await act(
      approveCommission({ year: period.year, month: period.month }),
      "Statement approved.",
    );
    setBusy(false);
  };

  const changePeriod = (year: number, month: number) => {
    setPeriod({ year, month });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Sales commission</h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-500">
            Commission is 5% of the deal owner's eligible cash received, after
            GST is removed. Admin/Manager users can add payments, prepare the
            statement and approve it.
          </p>
        </div>

        <span
          className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
            statusStyle[st.status] ?? statusStyle.DRAFT
          }`}
        >
          {statusLabel[st.status] ?? st.status}
        </span>
      </div>

      <section className="card flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-sm font-semibold">Statement period</div>
          <p className="text-xs text-slate-500">
            Select the month whose commission payments you want to manage.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="space-y-1">
            <span className="block text-xs font-medium text-slate-600">Month</span>
            <select
              className={inp}
              value={period.month}
              disabled={busy}
              onChange={(e) => changePeriod(period.year, Number(e.target.value))}
            >
              {MONTHS.map((month, index) => (
                <option key={month} value={index + 1}>{month}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="block text-xs font-medium text-slate-600">Year</span>
            <select
              className={inp}
              value={period.year}
              disabled={busy}
              onChange={(e) => changePeriod(Number(e.target.value), period.month)}
            >
              {Array.from({ length: 7 }, (_, i) => now.getFullYear() - 3 + i).map((year) => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <div className="card flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold">Approval workflow</div>
          <div className="text-xs text-slate-500">
            Draft <span aria-hidden="true">→</span> Prepared{" "}
            <span aria-hidden="true">→</span> Approved
          </div>
        </div>
        <div className="text-xs text-slate-500">
          {st.status === "DRAFT"
            ? "Add payments, then prepare the statement."
            : st.status === "PREPARED"
              ? "Payments are locked. Review the figures and approve the statement."
              : "This statement is final and approved. Select another month to manage a different statement."}
        </div>
      </div>

      <Msg m={msg} />
      <Status loading={loading} error={error} />

      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Add commission payment</h2>
            <p className="text-xs text-slate-500">
              Choose an active member of the currently selected company.
            </p>
          </div>
          {!canEdit && (
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
              {st.status === "PREPARED"
                ? "Locked after preparation"
                : st.status === "APPROVED"
                  ? "Statement approved"
                  : "Please wait"}
            </span>
          )}
        </div>

        {st.status !== "DRAFT" && (
          <div
            className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
            role="status"
          >
            {st.status === "PREPARED"
              ? "This statement has been prepared. Adding or changing payments is no longer allowed. An authorised approver can review and approve it."
              : "This statement has been approved and is read-only. Select a different month above to add payments to another month's draft statement. Approved financial records are not unlocked."}
          </div>
        )}

        {peopleError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            Could not load the deal-owner list. Refresh the page and try again.
          </div>
        )}

        {!peopleLoading && !peopleError && people.length === 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            No active members were returned for the currently selected company.
            Check active company memberships and the getPeople server action.
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-600">Deal owner</span>
            <select
              value={n.owner}
              onChange={(e) => setN({ ...n, owner: e.target.value })}
              className={inp}
              disabled={!canEdit || peopleLoading || people.length === 0}
            >
              <option value="">
                {peopleLoading ? "Loading members..." : "Select deal owner"}
              </option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}{p.role ? ` · ${p.role}` : ""}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-600">Invoice number</span>
            <input
              value={n.inv}
              onChange={(e) => setN({ ...n, inv: e.target.value })}
              placeholder="Enter invoice number"
              className={inp}
              disabled={!canEdit}
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-600">Cash received</span>
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={n.cash}
              onChange={(e) => setN({ ...n, cash: e.target.value })}
              placeholder="Amount in ₹"
              className={inp}
              disabled={!canEdit}
            />
          </label>

          <div className="flex items-end">
            <button
              type="button"
              className="btn w-full"
              disabled={
                !canEdit ||
                !n.owner ||
                !n.inv.trim() ||
                !n.cash ||
                Number(n.cash) <= 0
              }
              onClick={addPayment}
            >
              {busy ? "Please wait..." : "Add payment"}
            </button>
          </div>
        </div>

        {selectedOwner && canEdit && (
          <p className="text-xs text-slate-500">
            Selected deal owner:{" "}
            <span className="font-medium text-slate-700">{selectedOwner.name}</span>
          </p>
        )}
      </section>

      <section className="card overflow-x-auto p-0">
        <div className="border-b p-3">
          <h2 className="text-sm font-semibold">Commission payments</h2>
          <p className="text-xs text-slate-500">
            {MONTHS[period.month - 1]} {period.year} · {st.lines.length} payment
            {st.lines.length === 1 ? "" : "s"} in this statement
          </p>
        </div>

        <table className="w-full min-w-[650px] text-sm">
          <thead>
            <tr className="bg-slate-50 text-left text-xs text-slate-500 dark:bg-slate-900">
              <th className="p-3">Deal owner</th>
              <th className="p-3">Invoice</th>
              <th className="p-3">Cash received</th>
              <th className="p-3">Without GST</th>
              <th className="p-3">Commission</th>
            </tr>
          </thead>
          <tbody>
            {st.lines.map((r) => (
              <tr key={r.id} className="border-t dark:border-[#1e3238]">
                <td className="p-3 font-medium">{r.ownerName}</td>
                <td className="p-3">{r.invoiceRef}</td>
                <td className="p-3">{inr(r.cash)}</td>
                <td className="p-3">{inr(r.base)}</td>
                <td className="p-3 font-semibold">{inr(r.commission)}</td>
              </tr>
            ))}
            {!st.lines.length && (
              <tr>
                <td colSpan={5} className="p-5 text-center text-slate-500">
                  No payments have been added to this statement.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn"
          disabled={st.status !== "DRAFT" || !st.lines.length || busy}
          onClick={prepare}
        >
          {busy
            ? "Please wait..."
            : st.status === "DRAFT"
              ? "Prepare statement"
              : "Statement prepared"}
        </button>

        <button
          type="button"
          className="btn"
          disabled={st.status !== "PREPARED" || busy}
          onClick={approve}
        >
          {st.status === "APPROVED" ? "Already approved" : "Approve statement"}
        </button>

        {st.status === "APPROVED" && (
          <span className="text-sm font-medium text-green-700">
            This statement is final. No further action is required.
          </span>
        )}
      </div>
    </div>
  );
}
