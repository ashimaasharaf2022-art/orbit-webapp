"use client";



import { useState } from "react";

import { logWork, myWork, setProgress } from "../actions/work";

import { Status, useAct, useDb } from "./useDb";

import { Msg, inp } from "./useLS";



const mins = (a: string) => {

  const [h, m] = a.split(":").map(Number);

  return h * 60 + m;

};



const todayStr = () => {

  const d = new Date();

  return new Date(d.getTime() - d.getTimezoneOffset() * 6e4)

    .toISOString()

    .slice(0, 10);

};



type ProjectStage =
  | "CREATE" | "ASSIGN" | "PLAN" | "EXECUTE"
  | "REVIEW" | "APPROVAL" | "HANDOVER" | "COMPLETE";

const STAGE_LABELS: Record<ProjectStage, string> = {
  CREATE: "Create", ASSIGN: "Assign", PLAN: "Plan", EXECUTE: "Execute",
  REVIEW: "Review", APPROVAL: "Approval", HANDOVER: "Handover", COMPLETE: "Complete",
};

const cleanTaskTitle = (title: string) =>
  title.replace(/^\[+\s*STAGE:[A-Z]+\s*\]+\s*/i, "").trim();

const to12Hour = (value: string) => {

  const [rawHour, minute] = value.split(":");

  const hour = Number(rawHour);



  return {

    hour: String(hour % 12 || 12).padStart(2, "0"),

    minute: minute || "00",

    period: hour >= 12 ? "PM" : "AM",

  };

};



const to24Hour = (hour: string, minute: string, period: string) => {

  let h = Number(hour) % 12;

  if (period === "PM") h += 12;

  return `${String(h).padStart(2, "0")}:${minute}`;

};



// Fixed lunch break: 1:00 PM–2:00 PM.

// Deduct only the portion that overlaps with the working time.

const calculateLunchMinutes = (start: string, end: string) => {

  const startMinutes = mins(start);

  const endMinutes = mins(end);



  if (endMinutes <= startMinutes) return 0;



  const lunchStart = 13 * 60;

  const lunchEnd = 14 * 60;



  return Math.max(

    0,

    Math.min(endMinutes, lunchEnd) - Math.max(startMinutes, lunchStart)

  );

};



function TimeInput({

  label,

  value,

  onChange,

}: {

  label: string;

  value: string;

  onChange: (value: string) => void;

}) {

  const time = to12Hour(value);

  const selectClass = `${inp} !h-11 !min-w-0 !rounded-xl !border-slate-200 !bg-white !px-3 !text-sm !text-slate-700 shadow-sm transition focus:!border-blue-500 focus:!ring-4 focus:!ring-blue-100`;



  return (

    <div className="min-w-0 space-y-1">

      <label className="block text-xs font-medium text-slate-500">

        {label}

      </label>

      <div className="grid grid-cols-[1fr_1fr_1fr] gap-1">

        <select

          aria-label={`${label} hour`}

          value={time.hour}

          onChange={(e) =>

            onChange(to24Hour(e.target.value, time.minute, time.period))

          }

          className={selectClass}

        >

          {Array.from({ length: 12 }, (_, i) =>

            String(i + 1).padStart(2, "0")

          ).map((h) => (

            <option key={h} value={h}>{h}</option>

          ))}

        </select>



        <select

          aria-label={`${label} minute`}

          value={time.minute}

          onChange={(e) =>

            onChange(to24Hour(time.hour, e.target.value, time.period))

          }

          className={selectClass}

        >

          {Array.from({ length: 60 }, (_, i) =>

            String(i).padStart(2, "0")

          ).map((m) => (

            <option key={m} value={m}>{m}</option>

          ))}

        </select>



        <select

          aria-label={`${label} AM or PM`}

          value={time.period}

          onChange={(e) =>

            onChange(to24Hour(time.hour, time.minute, e.target.value))

          }

          className={selectClass}

        >

          <option value="AM">AM</option>

          <option value="PM">PM</option>

        </select>

      </div>

    </div>

  );

}



export default function MyWorkPage({

  go,

}: {

  role?: string;

  company?: string;

  user?: string;

  go: (k: string) => void;

}) {

  const {

    data,

    loading,

    error,

    reload,

  } = useDb(myWork, {

    tasks: [] as {

      id: string;

      projectId: string;

      projectName: string;

      title: string;

      dueDate: string;

      progress: number;

      updateRequested: boolean;

      late: boolean;

      stage: ProjectStage;

      projectStage: ProjectStage;

    }[],

    logs: [] as {

      id: string;

      date: string;

      hours: number;

      note: string;
      fileName: string | null;

    }[],

    me: "",

  });



  const [msg, setMsg] = useState("");

  const act = useAct(reload, setMsg);

  const [f, setF] = useState({

    date: todayStr(),

    start: "09:00",

    end: "18:00",

    note: "",

    file: "",

  });



  const lunchMinutes = calculateLunchMinutes(f.start, f.end);

  const totalMinutes = Math.max(

    0,

    mins(f.end) - mins(f.start) - lunchMinutes

  );

  const hours = Math.round(totalMinutes / 6) / 10;



  // Show only tasks belonging to each project's currently unlocked stage.
  // The server also enforces this rule; this filter is only the UI layer.
  const activeTasks = data.tasks.filter((task) => task.stage === task.projectStage);
  type ActiveTask = (typeof activeTasks)[number];
  type ProjectTaskGroup = {
    projectId: string;
    projectName: string;
    projectStage: string;
    tasks: ActiveTask[];
  };
  const groupedTasks = new Map<string, ProjectTaskGroup>();
  for (const task of activeTasks) {
    let group = groupedTasks.get(task.projectId);
    if (!group) {
      group = {
        projectId: task.projectId,
        projectName: task.projectName,
        projectStage: task.projectStage,
        tasks: [],
      };
      groupedTasks.set(task.projectId, group);
    }
    group.tasks.push(task);
  }
  const projectGroups = Array.from(groupedTasks.values());



  return (

    <div className="space-y-5">

      <div>

        <h1 className="text-2xl font-bold tracking-tight text-slate-900">My work</h1>

        <p className="mt-1 text-sm leading-6 text-slate-500">

          Your own tasks and your own daily log. Same for every role. See others' work in Daily pulse and Projects.

        </p>

      </div>



      <Msg m={msg} />

      <Status loading={loading} error={error} />



      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">My active tasks</h2>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            {activeTasks.filter((task) => task.progress < 100).length} remaining
          </span>
        </div>
        <p className="text-xs text-slate-500">
          Only tasks in the current project stage are available. Later stages unlock when the project moves forward.
        </p>

        {projectGroups.map((group) => {
          const stageKey = group.projectStage as ProjectStage;
          const stageName = STAGE_LABELS[stageKey] ?? group.projectStage;
          const done = group.tasks.filter((task) => task.progress >= 100).length;
          const total = group.tasks.length;
          return (
            <div key={group.projectId} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-slate-900">{group.projectName}</div>
                  <div className="mt-1 text-xs text-slate-500">Current stage: <span className="font-semibold text-blue-700">{stageName}</span></div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">{done}/{total} done</span>
                  <button type="button" className="rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50" onClick={() => go("projects")}>View project</button>
                </div>
              </div>
              <div className="divide-y divide-slate-100">
                {group.tasks.map((task) => (
                  <div key={task.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-slate-800">{cleanTaskTitle(task.title)}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                        {task.dueDate ? <span className={task.late ? "font-medium text-red-600" : "text-slate-500"}>{task.late ? "Overdue" : "Due"} · {task.dueDate}</span> : <span className="text-slate-400">No due date</span>}
                        {task.updateRequested && <span className="rounded-full bg-orange-50 px-2 py-0.5 font-semibold text-orange-700">Update requested</span>}
                      </div>
                    </div>
                    <div className="flex min-w-[220px] items-center gap-3 sm:w-[280px]">
                      <input
                        aria-label={`Progress for ${cleanTaskTitle(task.title)}`}
                        type="range" min={0} max={100} step={5} value={task.progress}
                        disabled={task.stage !== task.projectStage || task.progress >= 100}
                        onChange={(event) => act(setProgress({ taskId: task.id, progress: Number(event.target.value) }))}
                        className="h-2 min-w-0 flex-1 cursor-pointer accent-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                      />
                      <span className={`w-14 text-right text-xs font-semibold ${task.progress >= 100 ? "text-emerald-700" : "text-slate-700"}`}>
                        {task.progress >= 100 ? "Done" : `${task.progress}%`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        {!loading && !projectGroups.length && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center">
            <div className="text-sm font-semibold text-slate-700">No tasks available in the current stage</div>
            <p className="mt-1 text-xs text-slate-500">Tasks assigned to you will appear here when their project stage is unlocked.</p>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

        <div className="border-b border-slate-100 bg-slate-50/80 px-5 py-4">

          <h2 className="text-base font-bold text-slate-900">Daily work log</h2>

          <p className="mt-1 text-xs text-slate-500">Record your working hours and activities for the day.</p>

        </div>

        <div className="space-y-5 p-5">



        <div className="grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-5">

          <div className="space-y-1">

            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">Work date</label>

            <input

              type="date"

              value={f.date}

              onChange={(e) => setF({ ...f, date: e.target.value })}

              className={`${inp} !h-11 !w-full !rounded-xl !border-slate-200 !bg-white !px-3 !text-sm !text-slate-700 shadow-sm transition focus:!border-blue-500 focus:!ring-4 focus:!ring-blue-100`}

            />

          </div>



          <TimeInput

            label="Start time"

            value={f.start}

            onChange={(start) => setF({ ...f, start })}

          />



          <TimeInput

            label="End time"

            value={f.end}

            onChange={(end) => setF({ ...f, end })}

          />



          <div className="space-y-1">

            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">Lunch break</label>

            <div className="flex min-h-11 flex-col justify-center rounded-xl border border-blue-100 bg-blue-50/70 px-3 py-2">

              <div className="text-sm font-medium text-slate-700">1:00 PM – 2:00 PM</div>

              <div className="text-xs text-slate-500">{lunchMinutes} minutes deducted</div>

            </div>

          </div>



          <div className="flex min-h-11 items-center self-end rounded-xl border border-emerald-100 bg-emerald-50 px-4 text-sm font-bold text-emerald-800">

            Total: {hours > 0 ? hours : 0} h

          </div>

        </div>



        <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 lg:flex-row lg:items-center">

          <input

            value={f.note}

            onChange={(e) => setF({ ...f, note: e.target.value })}

            placeholder="What was done"

            className={`${inp} !min-h-12 !min-w-[220px] !flex-1 !rounded-xl !border-slate-200 !bg-white !px-4 !py-3 !text-sm !text-slate-700 shadow-sm transition placeholder:!text-slate-400 focus:!border-blue-500 focus:!ring-4 focus:!ring-blue-100`}

          />



          <div className="flex min-h-11 flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">

            <input

              id="work-log-file"

              type="file"

              onChange={(e) =>

                setF({ ...f, file: e.target.files?.[0]?.name ?? "" })

              }

              className="sr-only"

            />

            <label

              htmlFor="work-log-file"

              className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 active:scale-[0.98] focus:outline-none focus:ring-4 focus:ring-blue-100"

            >

              Choose file

            </label>

            <span className="max-w-[180px] truncate text-xs text-slate-500" title={f.file}>

              {f.file || "No file chosen"}

            </span>

          </div>



          <button

            type="button"

            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-md shadow-blue-600/20 transition hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-lg active:translate-y-0 active:scale-[0.98] focus:outline-none focus:ring-4 focus:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-50 lg:w-auto"

            onClick={async () => {

              const r = await act(

                logWork({

                  date: f.date,

                  start: f.start,

                  end: f.end,

                  lunch: String(lunchMinutes),

                  note: f.note,

                  fileName: f.file,

                })

              );



              if (r) {

                setMsg(`Logged ${r.hours} h. It fills your weekly timesheet.`);

                setF({ ...f, note: "", file: "" });

                const input = document.getElementById("work-log-file") as HTMLInputElement | null;

                if (input) input.value = "";

              }

            }}

          >

            Add to log

          </button>

        </div>



        <div className="overflow-hidden rounded-xl border border-slate-200"><table className="w-full text-sm">

          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">

            <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Hours</th><th className="px-4 py-3">Work description</th></tr>

          </thead>

          <tbody>

            {data.logs.slice(0, 8).map((e) => (

              <tr key={e.id} className="border-t border-slate-100 transition hover:bg-slate-50/80">

                <td className="px-4 py-3 font-medium text-slate-700">{e.date}</td>

                <td className="px-4 py-3 font-semibold text-slate-800">{e.hours} h</td>

                <td className="px-4 py-3 text-slate-500">{e.note}</td>

              </tr>

            ))}

          </tbody>

        </table></div>

        </div>

      </section>

    </div>

  );

}
