"use client";

import { useMemo, useState } from "react";
import {
  assignTicket,
  commentTicket,
  createTicket,
  listTickets,
  setTicketStatus,
} from "../actions/work";

import { Status, useAct, useDb } from "./useDb";
import { Msg, inp } from "./useLS";

export default function HelpdeskPage({
  role,
}: {
  role: string;
  company?: string;
  user?: string;
}) {
  // Keep the existing permission boundary: only owner/admin manage the company queue.
  const admin = role === "owner" || role === "admin";
  const { data: rows, loading, error, reload } = useDb(listTickets, []);
  const [msg, setMsg] = useState("");
  const act = useAct(reload, setMsg);
  const [n, setN] = useState({ cat: "Equipment", text: "", priority: "NORMAL" });
  const [comments, setComments] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"ALL" | "OPEN" | "IN_PROGRESS" | "DONE">("ALL");

  const inputStyle =
    "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100";
  const primaryButton =
    "inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";
  const secondaryButton =
    "inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40";

  const counts = useMemo(() => ({
    all: rows.length,
    open: rows.filter((t: any) => t.status === "OPEN").length,
    progress: rows.filter((t: any) => t.status === "IN_PROGRESS").length,
    done: rows.filter((t: any) => t.status === "DONE").length,
  }), [rows]);

  const visibleRows = useMemo(() => rows.filter((t: any) => {
    const matchesFilter = filter === "ALL" || t.status === filter;
    const haystack = `${t.category} ${t.description} ${t.requesterName} ${t.assigneeName}`.toLowerCase();
    return matchesFilter && haystack.includes(query.trim().toLowerCase());
  }), [rows, filter, query]);

  const dateLabel = (value?: string) => value
    ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : "—";

  const statusMeta: Record<string, { label: string; style: string; dot: string }> = {
    OPEN: { label: "Open", style: "border-amber-200 bg-amber-50 text-amber-700", dot: "bg-amber-500" },
    IN_PROGRESS: { label: "In progress", style: "border-blue-200 bg-blue-50 text-blue-700", dot: "bg-blue-500" },
    DONE: { label: "Resolved", style: "border-emerald-200 bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  };

  const priorityMeta: Record<string, string> = {
    HIGH: "border-red-200 bg-red-50 text-red-700",
    NORMAL: "border-slate-200 bg-slate-50 text-slate-600",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">People support</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Helpdesk</h1>
          <p className="mt-1 text-sm text-slate-500">
            {admin
              ? "Review incoming staff requests, take ownership when needed, and keep requesters informed."
              : "Raise a request and follow its progress until the support team resolves it."}
          </p>
        </div>
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
          <span className="h-2 w-2 rounded-full bg-blue-500" />
          Support centre
        </div>
      </div>

      <Msg m={msg} />
      <Status loading={loading} error={error} />

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-lg text-blue-700">＋</div>
          <div>
            <h2 className="font-semibold text-slate-900">Raise a support request</h2>
            <p className="mt-1 text-xs text-slate-500">A ticket is created as Open and sent to the admin support queue.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[1fr_2fr_180px_auto]">
          <label className="block text-xs font-semibold text-slate-600">
            Category
            <select value={n.cat} onChange={(e) => setN({ ...n, cat: e.target.value })} className={`${inputStyle} mt-1.5`}>
              {["Equipment", "Repair", "Letters", "Payslip query", "Accounts", "Supplies", "Travel"].map((k) => <option key={k}>{k}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-600">
            What do you need help with?
            <input value={n.text} onChange={(e) => setN({ ...n, text: e.target.value })} placeholder="Describe the issue clearly..." maxLength={1000} className={`${inputStyle} mt-1.5`} />
          </label>
          <label className="block text-xs font-semibold text-slate-600">
            Priority
            <select value={n.priority} onChange={(e) => setN({ ...n, priority: e.target.value })} className={`${inputStyle} mt-1.5`}>
              <option value="NORMAL">Normal</option>
              <option value="HIGH">High</option>
            </select>
          </label>
          <div className="flex items-end">
            <button
              type="button"
              disabled={!n.text.trim()}
              className={`${primaryButton} w-full`}
              onClick={async () => {
                if (await act(createTicket({ category: n.cat, description: n.text.trim(), priority: n.priority }), "Your request has been submitted.")) {
                  setN({ ...n, text: "" });
                }
              }}
            >
              Submit request
            </button>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{admin ? "Support queue" : "My requests"}</h2>
            <p className="mt-1 text-xs text-slate-500">
              {admin ? "All staff requests in this company." : "Only requests submitted by your account are shown here."}
            </p>
          </div>
          <div className="w-full sm:max-w-xs">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search requests..." className={inputStyle} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { key: "ALL", label: "Total tickets", value: counts.all, tone: "text-slate-900", sub: "All requests" },
            { key: "OPEN", label: "Open", value: counts.open, tone: "text-amber-700", sub: "Awaiting action" },
            { key: "IN_PROGRESS", label: "In progress", value: counts.progress, tone: "text-blue-700", sub: "Being handled" },
            { key: "DONE", label: "Resolved", value: counts.done, tone: "text-emerald-700", sub: "Completed" },
          ].map((card) => (
            <button key={card.key} type="button" onClick={() => setFilter(card.key as typeof filter)}
              className={`rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${filter === card.key ? "border-blue-400 ring-2 ring-blue-100" : "border-slate-200"}`}>
              <p className="text-xs font-medium text-slate-500">{card.label}</p>
              <p className={`mt-1 text-2xl font-bold ${card.tone}`}>{card.value}</p>
              <p className="mt-1 text-[11px] text-slate-400">{card.sub}</p>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["ALL", "OPEN", "IN_PROGRESS", "DONE"] as const).map((s) => (
            <button key={s} type="button" onClick={() => setFilter(s)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${filter === s ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
              {s === "ALL" ? "All" : statusMeta[s].label}
            </button>
          ))}
          <span className="ml-auto text-xs text-slate-400">{visibleRows.length} shown</span>
        </div>

        <div className="space-y-3">
          {visibleRows.map((t: any) => {
            const status = statusMeta[t.status] ?? statusMeta.OPEN;
            return (
              <article key={t.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="p-4 sm:p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">{t.category}</span>
                        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${priorityMeta[t.priority] ?? priorityMeta.NORMAL}`}>{t.priority === "HIGH" ? "High priority" : "Normal priority"}</span>
                      </div>
                      <h3 className="mt-2 break-words text-base font-semibold text-slate-900">{t.description}</h3>
                      <p className="mt-2 text-xs text-slate-500">
                        {admin ? `Raised by ${t.requesterName}` : "Submitted by you"}
                        {admin && t.assigneeName ? ` · Owner: ${t.assigneeName}` : admin ? " · Unassigned" : ""}
                        {" · "}Created {dateLabel(t.createdAt)}
                      </p>
                    </div>
                    <span className={`inline-flex w-fit shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${status.style}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />{status.label}
                    </span>
                  </div>

                  {t.status === "DONE" && (
                    <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800">
                      <p className="font-semibold">This request has been marked as resolved.</p>
                      <p className="mt-0.5 text-xs text-emerald-700">Review the activity below for the latest update from the support team.</p>
                    </div>
                  )}

                  {t.comments?.length > 0 && (
                    <div className="mt-4 rounded-xl bg-slate-50 p-3.5">
                      <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Ticket activity</p>
                      <div className="space-y-3">
                        {t.comments.map((comment: any, index: number) => (
                          <div key={comment.id ?? index} className="flex gap-3">
                            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <span className="text-xs font-semibold text-slate-800">{comment.by}</span>
                                <span className="text-[10px] text-slate-400">{dateLabel(comment.createdAt)}</span>
                              </div>
                              <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-slate-600">{comment.body}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mt-4 border-t border-slate-100 pt-4">
                    {admin && (
                      <div className="mb-3 flex flex-wrap items-center gap-2">
                        {t.status === "OPEN" && (
                          <button type="button" className={primaryButton} onClick={() => act(setTicketStatus({ id: t.id, status: "IN_PROGRESS" }), "Ticket moved to In progress.")}>Start working</button>
                        )}
                        {t.status === "IN_PROGRESS" && (
                          <button type="button" className={primaryButton} onClick={() => act(setTicketStatus({ id: t.id, status: "DONE" }), "Ticket marked as resolved.")}>Mark as resolved</button>
                        )}
                        {t.status === "DONE" && (
                          <button type="button" className={secondaryButton} onClick={() => act(setTicketStatus({ id: t.id, status: "OPEN" }), "Ticket reopened.")}>Reopen ticket</button>
                        )}
                        {!t.assigneeId && (
                          <button type="button" className={secondaryButton} onClick={() => act(assignTicket({ id: t.id }), "Ticket assigned to you.")}>
                            Assign to me (optional)
                          </button>
                        )}
                      </div>
                    )}

                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input value={comments[t.id] ?? ""} onChange={(e) => setComments({ ...comments, [t.id]: e.target.value })}
                        placeholder={admin ? "Add an update for the requester..." : "Add a comment or provide more details..."} maxLength={500} className={inputStyle} />
                      <button type="button" className={admin ? primaryButton : secondaryButton} disabled={!(comments[t.id] ?? "").trim()}
                        onClick={async () => {
                          const body = (comments[t.id] ?? "").trim();
                          if (body && await act(commentTicket({ id: t.id, body }), "Comment added.")) {
                            setComments({ ...comments, [t.id]: "" });
                          }
                        }}>
                        Add update
                      </button>
                    </div>
                    <p className="mt-2 text-[11px] text-slate-400">Last updated {dateLabel(t.updatedAt)}</p>
                  </div>
                </div>
              </article>
            );
          })}

          {!loading && visibleRows.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-xl text-blue-600">✓</div>
              <h3 className="text-sm font-semibold text-slate-800">{rows.length ? "No matching tickets" : "No support requests yet"}</h3>
              <p className="mt-1 text-xs text-slate-500">{rows.length ? "Try another status filter or search term." : "Submit a request above and it will appear here."}</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}