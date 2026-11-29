"use client";

import {useMemo, useState} from "react";
import {getPeople} from "../actions/auth";
import {
  createProgramme, createSession, deliveryReport, generateSessions,
  listProgrammes, listSessions, logSession, weekSchedule,
} from "../actions/ops";
import {Status, useAct, useDb} from "./useDb";
import {Msg, inp} from "./useLS";
import Time12Input, {formatTime12} from "./Time12Input";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const todayStr = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const shift = (value: string, amount: number) => {
  const d = new Date(`${value}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + amount);
  return d.toISOString().slice(0, 10);
};
const mondayOf = (value: string) => {
  const d = new Date(`${value}T00:00:00Z`);
  const day = d.getUTCDay();
  d.setUTCDate(d.getUTCDate() - ((day + 6) % 7));
  return d.toISOString().slice(0, 10);
};
const prettyDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
  });
const sessionStarted = (date: string, time: string) => {
  const [hours = "0", minutes = "0"] = String(time || "00:00").split(":");
  const start = new Date(`${date}T00:00:00`);
  start.setHours(Number(hours), Number(minutes), 0, 0);
  return Date.now() >= start.getTime();
};
const statusLabel = (value: string) =>
  value.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, c => c.toUpperCase());
const csvCell = (value: unknown) =>
  `"${String(value ?? "").replaceAll('"', '""')}"`;

type Session = {
  id: string; date: string; time: string; school: string; trainerId: string;
  trainerName: string; status: string; topic: string; notes?: string;
  canLog: boolean; clash?: boolean; trainerOnLeave?: boolean;
};
type Programme = {
  id: string; institution: string; academicYear: string; trainerName: string;
  weekday: number; startTime: string;
};
type ReportRow = {name: string; held: number; cancelled: number; missed: number};

export default function OperationsPage({
  mode, role,
}: {
  mode: "sessions" | "schedule" | "programmes" | "reports";
  role: string; company?: string; user?: string;
}) {
  const admin = role === "owner" || role === "admin";
  const [msg, setMsg] = useState("");
  const [week, setWeek] = useState(() => mondayOf(todayStr()));
  const [topicById, setTopicById] = useState<Record<string, string>>({});
  const [sessionFilter, setSessionFilter] = useState("ALL");
  const [sessionSearch, setSessionSearch] = useState("");
  const [programmeSearch, setProgrammeSearch] = useState("");
  const [creatingSession, setCreatingSession] = useState(false);
  const [creatingProgramme, setCreatingProgramme] = useState(false);

  const {data: people} = useDb(getPeople, [] as {id: string; name: string}[]);
  const sessions = useDb(
    () => mode === "sessions"
      ? listSessions() as Promise<any>
      : Promise.resolve({ok: true as const, data: [] as Session[]}),
    [] as Session[], [mode],
  );
  const schedule = useDb(
    () => mode === "schedule"
      ? weekSchedule({weekStart: week}) as Promise<any>
      : Promise.resolve({ok: true as const, data: {weekStart: week, sessions: [] as Session[]}}),
    {weekStart: week, sessions: [] as Session[]}, [mode, week],
  );
  const programmes = useDb(
    () => mode === "programmes"
      ? listProgrammes()
      : Promise.resolve({ok: true as const, data: [] as Programme[]}),
    [] as Programme[], [mode],
  );
  const emptyReport = {
    year: 0, month: 0,
    byTrainer: [] as ReportRow[], bySchool: [] as ReportRow[],
  };
  const report = useDb(
    () => mode === "reports" && admin
      ? deliveryReport()
      : Promise.resolve({ok: true as const, data: emptyReport}),
    emptyReport, [mode, admin],
  );

  const reloadAll = async () => {
    await Promise.all([sessions.reload(), schedule.reload(), programmes.reload(), report.reload()]);
  };
  const act = useAct(reloadAll, setMsg);

  const [newSession, setNewSession] = useState({
    school: "", trainer: "", date: todayStr(), time: "10:00",
  });
  const [newProgramme, setNewProgramme] = useState({
    school: "", trainer: "", day: "1", time: "10:00",
  });

  const visibleSessions = useMemo(() => {
    const query = sessionSearch.trim().toLowerCase();
    return sessions.data.filter(s => {
      const matchesStatus = sessionFilter === "ALL" || s.status === sessionFilter;
      const matchesSearch = !query ||
        [s.school, s.trainerName, s.topic, s.status].some(v => String(v ?? "").toLowerCase().includes(query));
      return matchesStatus && matchesSearch;
    });
  }, [sessions.data, sessionFilter, sessionSearch]);

  const visibleProgrammes = useMemo(() => {
    const query = programmeSearch.trim().toLowerCase();
    return programmes.data.filter((p: Programme) =>
      [p.institution, p.trainerName, p.academicYear].some(v => String(v ?? "").toLowerCase().includes(query))
    );
  }, [programmes.data, programmeSearch]);

  const sessionCounts = useMemo(() => ({
    total: sessions.data.length,
    scheduled: sessions.data.filter(s => s.status === "SCHEDULED").length,
    held: sessions.data.filter(s => s.status === "HELD").length,
    attention: sessions.data.filter(s => s.status === "CANCELLED" || s.status === "MISSED").length,
  }), [sessions.data]);

  const addSession = async () => {
    if (!newSession.school.trim()) return setMsg("Enter the institution or school name.");
    if (!newSession.trainer) return setMsg("Select a trainer.");
    if (!newSession.date) return setMsg("Select a session date.");
    setCreatingSession(true);
    try {
      const result = await act(createSession({
        institutionName: newSession.school.trim(),
        trainerId: newSession.trainer,
        date: newSession.date,
        startTime: newSession.time,
      }), "Session scheduled successfully.");
      if (result) setNewSession({...newSession, school: "", trainer: ""});
    } finally {
      setCreatingSession(false);
    }
  };

  const addProgramme = async () => {
    if (!newProgramme.school.trim()) return setMsg("Enter the institution or school name.");
    if (!newProgramme.trainer) return setMsg("Select a trainer.");
    setCreatingProgramme(true);
    try {
      const result = await act(createProgramme({
        institutionName: newProgramme.school.trim(),
        trainerId: newProgramme.trainer,
        weekday: newProgramme.day,
        startTime: newProgramme.time,
      }), "Programme created successfully.");
      if (result) setNewProgramme({...newProgramme, school: "", trainer: ""});
    } finally {
      setCreatingProgramme(false);
    }
  };

  const log = async (session: Session, status: "HELD" | "CANCELLED" | "MISSED") => {
    const topic = (topicById[session.id] ?? "").trim();
    if (status === "HELD" && !topic) {
      setMsg("Add the session topic before marking it as held.");
      return;
    }
    const confirmText = status === "HELD"
      ? "Mark this session as held?"
      : `Mark this session as ${statusLabel(status).toLowerCase()}?`;
    if (!window.confirm(confirmText)) return;
    const result = await act(logSession({id: session.id, status, topic}), `Session marked ${statusLabel(status).toLowerCase()}.`);
    if (result) setTopicById(current => ({...current, [session.id]: ""}));
  };

  const downloadReport = () => {
    const lines = [
      ["Category", "Name", "Held", "Cancelled", "Missed"],
      ...report.data.byTrainer.map((r: ReportRow) => ["Trainer", r.name, r.held, r.cancelled, r.missed]),
      ...report.data.bySchool.map((r: ReportRow) => ["Institution", r.name, r.held, r.cancelled, r.missed]),
    ];
    const csv = lines.map(row => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], {type: "text/csv;charset=utf-8"}));
    const a = document.createElement("a");
    a.href = url;
    a.download = `delivery-report-${report.data.year || "current"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const PageHeading = ({title, description}: {title: string; description: string}) => (
    <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
      <div><h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-sm text-slate-500">{description}</p></div>
    </div>
  );
  const Stat = ({label, value, tone = "slate"}: {label: string; value: number; tone?: string}) => (
    <div className="card !p-4">
      <div className="text-sm text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${tone === "blue" ? "text-blue-600" : tone === "green" ? "text-emerald-600" : tone === "amber" ? "text-amber-600" : ""}`}>{value}</div>
    </div>
  );

  if (mode === "sessions") {
    return <div className="space-y-5">
      <PageHeading title="School sessions" description="View scheduled classes and record the actual delivery outcome."/>
      <Msg m={msg}/><Status loading={sessions.loading} error={sessions.error}/>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total sessions" value={sessionCounts.total}/>
        <Stat label="Scheduled" value={sessionCounts.scheduled} tone="blue"/>
        <Stat label="Held" value={sessionCounts.held} tone="green"/>
        <Stat label="Cancelled / missed" value={sessionCounts.attention} tone="amber"/>
      </div>

      {admin && <section className="card space-y-3">
        <div><h2 className="font-semibold">Schedule a session</h2>
          <p className="text-sm text-slate-500">Create the class appointment and assign the trainer responsible for delivering it.</p></div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-[1.35fr_1.1fr_1fr_1fr_auto] xl:items-end">
          <label className="block min-w-0 space-y-1.5 text-sm font-medium"><span>Institution / school</span>
            <input value={newSession.school} onChange={e=>setNewSession({...newSession,school:e.target.value})} placeholder="Enter institution name" className={`${inp} h-11 w-full min-w-0 rounded-lg`}/></label>
          <label className="block min-w-0 space-y-1.5 text-sm font-medium"><span>Assigned trainer</span>
            <select value={newSession.trainer} onChange={e=>setNewSession({...newSession,trainer:e.target.value})} className={`${inp} h-11 w-full min-w-0 rounded-lg`}>
              <option value="">Select trainer</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
            </select></label>
          <label className="block min-w-0 space-y-1.5 text-sm font-medium"><span>Session date</span>
            <input type="date" value={newSession.date} onChange={e=>setNewSession({...newSession,date:e.target.value})} className={`${inp} h-11 w-full min-w-0 rounded-lg`}/></label>
          <label className="block min-w-0 space-y-1.5 text-sm font-medium"><span>Start time</span>
            <div className="min-w-0 [&>div]:w-full [&_select]:h-11 [&_select]:min-w-0 [&_select]:flex-1 [&_select]:rounded-lg">{<Time12Input value={newSession.time} onChange={time=>setNewSession({...newSession,time})}/>}</div></label>
          <div className="flex items-end"><button type="button" disabled={creatingSession} onClick={addSession} className="btn h-11 w-full whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50 xl:min-w-40">{creatingSession ? "Scheduling..." : "Schedule session"}</button></div>
        </div>
      </section>}

      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="font-semibold">Session register</h2><p className="text-sm text-slate-500">Only the assigned trainer can record the session outcome when permitted.</p></div>
          <span className="text-xs text-slate-500">{visibleSessions.length} of {sessions.data.length} sessions</span>
        </div>
        <div className="card grid gap-2 sm:grid-cols-[1fr_220px]">
          <input value={sessionSearch} onChange={e=>setSessionSearch(e.target.value)} placeholder="Search institution, trainer, topic..." className={inp}/>
          <select value={sessionFilter} onChange={e=>setSessionFilter(e.target.value)} className={inp}>
            <option value="ALL">All statuses</option><option value="SCHEDULED">Scheduled</option>
            <option value="HELD">Held</option><option value="CANCELLED">Cancelled</option><option value="MISSED">Missed</option>
          </select>
        </div>
        <div className="space-y-3">
          {visibleSessions.map(s=><article key={s.id} className="card space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <h3 className="font-semibold">{s.school}</h3>
                <p className="mt-1 text-sm text-slate-500">{prettyDate(s.date)} · {formatTime12(s.time)} · {s.trainerName}</p>
                {s.topic && <p className="mt-1 text-sm">Topic: {s.topic}</p>}
              </div>
              <span className={`inline-flex w-fit rounded-full px-3 py-1 text-xs font-medium ${s.status==="HELD"?"bg-emerald-50 text-emerald-700":s.status==="SCHEDULED"?"bg-blue-50 text-blue-700": "bg-amber-50 text-amber-700"}`}>{statusLabel(s.status)}</span>
            </div>
            {s.status === "SCHEDULED" && s.canLog && <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/40">
              <div className="mb-3">
                <p className="text-sm font-semibold">Record session outcome</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">The assigned trainer confirms what actually happened after the scheduled start time. Scheduling a class does not automatically mean it was delivered.</p>
              </div>
              <label className="block min-w-0 space-y-1.5 text-sm"><span className="font-medium">Topic covered <span className="font-normal text-slate-400">(required if the class was held)</span></span>
                <input value={topicById[s.id] ?? ""} onChange={e=>setTopicById({...topicById,[s.id]:e.target.value})} placeholder="e.g. Arduino LED and digital output" className={`${inp} h-11 w-full min-w-0 rounded-lg`}/></label>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" disabled={!sessionStarted(s.date,s.time)} title={!sessionStarted(s.date,s.time)?"Available after the scheduled start time":""} onClick={()=>log(s,"HELD")} className="btn disabled:cursor-not-allowed disabled:opacity-40">Confirm class held</button>
                <button type="button" onClick={()=>log(s,"CANCELLED")} className="btn2">Record cancellation</button>
                <button type="button" disabled={!sessionStarted(s.date,s.time)} title={!sessionStarted(s.date,s.time)?"Available after the scheduled start time":""} onClick={()=>log(s,"MISSED")} className="btn2 disabled:cursor-not-allowed disabled:opacity-40">Mark as missed</button>
              </div>
              {!sessionStarted(s.date,s.time) && <p className="mt-2 text-xs text-slate-500">Outcome confirmation becomes available after {formatTime12(s.time)} on {prettyDate(s.date)}. You can record a cancellation at any time.</p>}
            </div>}
          </article>)}
          {!sessions.loading && visibleSessions.length===0 && <div className="card py-10 text-center">
            <div className="font-medium">No sessions found</div><p className="mt-1 text-sm text-slate-500">Try changing the search or status filter.</p>
          </div>}
        </div>
      </section>
    </div>;
  }

  if (mode === "schedule") {
    const days = Array.from({length: 7}, (_, i) => shift(week, i));
    const weekSessions = schedule.data.sessions ?? [];
    return <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <PageHeading title="Weekly schedule" description="A shared view of all scheduled school sessions, including trainer availability warnings."/>
        <div className="flex flex-wrap gap-2">
          <button className="btn2" onClick={()=>setWeek(shift(week,-7))}>Previous week</button>
          <button className="btn2" onClick={()=>setWeek(mondayOf(todayStr()))}>This week</button>
          <button className="btn2" onClick={()=>setWeek(shift(week,7))}>Next week</button>
        </div>
      </div>
      <p className="text-sm font-medium text-slate-600">{prettyDate(days[0])} – {prettyDate(days[6])}</p>
      <Msg m={msg}/><Status loading={schedule.loading} error={schedule.error}/>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-7">
        {days.map(day => {
          const items = weekSessions.filter(s=>s.date===day).sort((a,b)=>a.time.localeCompare(b.time));
          const isToday = day === todayStr();
          return <section key={day} className={`card min-h-40 space-y-3 !p-3 ${isToday?"ring-2 ring-blue-500/40":""}`}>
            <div className="flex items-center justify-between border-b pb-2 dark:border-slate-700">
              <div><div className="text-sm font-semibold">{DAYS[new Date(`${day}T00:00:00Z`).getUTCDay()]}</div><div className="text-xs text-slate-500">{prettyDate(day)}</div></div>
              <span className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-600 dark:bg-slate-800">{items.length}</span>
            </div>
            {items.map(s=><div key={s.id} className={`rounded-lg border p-2 text-xs ${s.status==="CANCELLED"?"opacity-60":s.clash||s.trainerOnLeave?"border-amber-400 bg-amber-50 dark:bg-amber-950/20":"border-blue-100 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/20"}`}>
              <div className="font-semibold">{formatTime12(s.time)}</div><div className="mt-1 font-medium">{s.school}</div><div className="mt-1 text-slate-500">{s.trainerName}</div>
              <div className="mt-2 flex flex-wrap gap-1">
                <span className="rounded bg-white/70 px-1.5 py-0.5 dark:bg-black/20">{statusLabel(s.status)}</span>
                {s.clash&&<span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-800">Trainer clash</span>}
                {s.trainerOnLeave&&<span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-800">On leave</span>}
              </div>
            </div>)}
            {items.length===0&&<p className="py-4 text-center text-xs text-slate-400">No sessions</p>}
          </section>;
        })}
      </div>
    </div>;
  }

  if (mode === "programmes") {
    return <div className="space-y-5">
      <PageHeading title="School programmes" description="Set recurring weekly sessions for each institution, then generate upcoming sessions."/>
      <Msg m={msg}/><Status loading={programmes.loading} error={programmes.error}/>
      {admin && <section className="card space-y-3">
        <div><h2 className="font-semibold">Create a recurring programme</h2><p className="text-sm text-slate-500">Choose the institution, assigned trainer, weekly day and start time.</p></div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <label className="space-y-1 text-sm"><span>Institution / school</span><input value={newProgramme.school} onChange={e=>setNewProgramme({...newProgramme,school:e.target.value})} placeholder="Enter institution name" className={inp}/></label>
          <label className="space-y-1 text-sm"><span>Trainer</span><select value={newProgramme.trainer} onChange={e=>setNewProgramme({...newProgramme,trainer:e.target.value})} className={inp}><option value="">Select trainer</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label className="space-y-1 text-sm"><span>Weekly day</span><select value={newProgramme.day} onChange={e=>setNewProgramme({...newProgramme,day:e.target.value})} className={inp}>{[1,2,3,4,5].map(day=><option key={day} value={day}>{DAYS[day]}</option>)}</select></label>
          <label className="space-y-1 text-sm"><span>Start time</span><Time12Input value={newProgramme.time} onChange={time=>setNewProgramme({...newProgramme,time})}/></label>
          <div className="flex items-end"><button type="button" disabled={creatingProgramme} onClick={addProgramme} className="btn w-full disabled:opacity-50">{creatingProgramme?"Creating...":"Create programme"}</button></div>
        </div>
      </section>}
      <section className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><h2 className="font-semibold">Programmes</h2><input value={programmeSearch} onChange={e=>setProgrammeSearch(e.target.value)} placeholder="Search institution or trainer..." className={`${inp} sm:max-w-sm`}/></div>
        <div className="grid gap-3 lg:grid-cols-2">
          {visibleProgrammes.map((p: Programme)=><article key={p.id} className="card flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div><h3 className="font-semibold">{p.institution}</h3><p className="mt-1 text-sm text-slate-500">{p.academicYear}</p><p className="mt-2 text-sm">{p.trainerName} · Every {DAYS[p.weekday]} at {formatTime12(p.startTime)}</p></div>
            {admin&&<button className="btn2 shrink-0" onClick={async()=>{const result=await act(generateSessions({programmeId:p.id,weeks:4}));if(result)setMsg(`${result.created} upcoming sessions generated. Company holidays are skipped.`);}}>Generate next 4 weeks</button>}
          </article>)}
          {!programmes.loading&&visibleProgrammes.length===0&&<div className="card py-8 text-center text-sm text-slate-500 lg:col-span-2">No programmes found.</div>}
        </div>
      </section>
    </div>;
  }

  if (!admin) {
    return <div className="space-y-3"><PageHeading title="Delivery reports" description="Review session delivery totals by trainer and institution."/><div className="card text-sm text-slate-600">Delivery reports are available to Owners and Admins only.</div></div>;
  }

  return <div className="space-y-5">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <PageHeading title="Delivery reports" description="Monthly delivery performance, grouped by trainer and institution."/>
      <button className="btn2" disabled={report.loading} onClick={downloadReport}>Download CSV</button>
    </div>
    <Msg m={msg}/><Status loading={report.loading} error={report.error}/>
    <div className="grid gap-3 sm:grid-cols-3">
      <Stat label="Trainers with activity" value={report.data.byTrainer.length}/>
      <Stat label="Institutions with activity" value={report.data.bySchool.length}/>
      <Stat label="Sessions held" value={report.data.byTrainer.reduce((sum: number, r: ReportRow)=>sum+r.held,0)} tone="green"/>
    </div>
    {([
      ["By trainer", report.data.byTrainer],
      ["By institution", report.data.bySchool],
    ] as const).map(([title, rows])=><section key={title} className="card !p-0">
      <div className="border-b p-4 dark:border-slate-700"><h2 className="font-semibold">{title}</h2></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-900/50"><tr><th className="p-3">Name</th><th className="p-3">Held</th><th className="p-3">Cancelled</th><th className="p-3">Missed</th></tr></thead>
        <tbody>{rows.map((row: ReportRow)=><tr key={row.name} className="border-t dark:border-slate-700"><td className="p-3 font-medium">{row.name}</td><td className="p-3 text-emerald-700">{row.held}</td><td className="p-3">{row.cancelled}</td><td className="p-3">{row.missed}</td></tr>)}
          {rows.length===0&&<tr><td colSpan={4} className="p-6 text-center text-slate-500">No delivery records for this period.</td></tr>}</tbody>
      </table></div>
    </section>)}
  </div>;
}
