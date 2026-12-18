"use client";

import { useMemo, useRef, useState } from "react";
import { getPeople } from "../actions/auth";
import {
  addProjectMember,
  addTask,
  deleteTask,
  createProject,
  deleteProject,
  listProjects,
  moveProject,
  setProgress,
  submitTaskUpdate,
  downloadProjectDocument,
} from "../actions/work";
import { Status, useAct, useDb } from "./useDb";
import { Msg, inp } from "./useLS";

const STAGES = ["Create", "Assign", "Plan", "Execute", "Review", "Approval", "Handover", "Complete"] as const;
const STAGE_INFO: Record<(typeof STAGES)[number], { purpose: string; outcome: string }> = {
  Create: { purpose: "Define what the project is and why it is being done.", outcome: "Project name, institution and requirements are confirmed." },
  Assign: { purpose: "Choose the project lead and build the project team.", outcome: "The people responsible for the work are assigned." },
  Plan: { purpose: "Break the work into tasks, set deadlines and identify resources.", outcome: "The team has an agreed task plan and schedule." },
  Execute: { purpose: "Carry out the planned work and update task progress.", outcome: "The planned deliverables are completed." },
  Review: { purpose: "Check the work against the project requirements and fix issues.", outcome: "The work is reviewed and ready for approval." },
  Approval: { purpose: "Submit the reviewed work for the required management approval.", outcome: "An authorised admin approves the project to proceed." },
  Handover: { purpose: "Prepare and hand over the final deliverables and documents.", outcome: "The recipient has received the agreed deliverables." },
  Complete: { purpose: "Confirm closure and make sure all project work is finished.", outcome: "All project tasks are complete and the project is closed." },
};

const todayStr = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

type ProjectTask = {
  id: string;
  title: string;
  stage: string;
  assigneeId: string | null;
  assigneeName: string;
  dueDate: string | null;
  progress: number;
  updateRequested: boolean;
  canUpdate: boolean;
  canDelete: boolean;
};

export default function ProjectFlowPage({ role }: { role: string; company?: string; user?: string }) {
  const { data: rows, loading, error, reload } = useDb(listProjects, []);
  const { data: people } = useDb(getPeople, [] as { id: string; name: string; isMe?: boolean }[]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedStageIndex, setSelectedStageIndex] = useState(0);
  const [message, setMessage] = useState("");
  const act = useAct(reload, setMessage);
  const [showCreate, setShowCreate] = useState(false);
  const [newProject, setNewProject] = useState({ name: "", institution: "", leadId: "" });
  const [newTask, setNewTask] = useState({ title: "", assigneeId: "", dueDate: todayStr() });
  const [newMemberId, setNewMemberId] = useState("");
  const [draftProgress, setDraftProgress] = useState<Record<string, number>>({});
  const [updateDrafts, setUpdateDrafts] = useState<Record<string, { file?: File }>>({});
  const taskFileInputs = useRef<Record<string, HTMLInputElement | null>>({});

  const normalizedRole = String(role ?? "").trim().toLowerCase().replace(/\s+/g, "");
  const admin = ["owner", "superadmin", "admin", "manager", "admin/manager", "superadmin/owner"].includes(normalizedRole);
  const project = rows.find((item) => item.id === selectedId);
  const meId = people.find((p) => p.isMe)?.id;
  const [mineOnly, setMineOnly] = useState(false);
  const stageName = STAGES[selectedStageIndex];
  const stageTasks = useMemo(
    () => ((project?.tasks ?? []) as ProjectTask[]).filter((task) => String(task.stage ?? "CREATE").trim().toUpperCase() === stageName.toUpperCase()),
    [project, stageName],
  );
  const shownTasks = mineOnly && meId ? stageTasks.filter((task) => task.assigneeId === meId) : stageTasks;
  const doneCount = stageTasks.filter((task) => task.progress >= 100).length;
  const stageComplete = stageTasks.length > 0 && doneCount === stageTasks.length;
  const allTasks = (project?.tasks ?? []) as ProjectTask[];

  // Completion documents are attached to task updates. Aggregate them for this stage.
  const stageDocuments = stageTasks.flatMap((task) =>
    (((task as any).updates ?? []) as any[]).flatMap((update) =>
      (update.attachments ?? []).map((file: any) => ({
        ...file,
        taskTitle: task.title,
        uploaderName: file.uploaderName ?? update.authorName ?? "Unknown",
        createdAt: file.createdAt ?? update.createdAt,
      })),
    ),
  );
  const readFileBase64 = (file: File) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("Could not read the selected file."));
    reader.readAsDataURL(file);
  });
  const downloadDocument = async (id: string) => {
    const result = await downloadProjectDocument({ id });

    // Server actions return { ok, data } or { ok, error }.
    if (!result.ok) {
      setMessage(result.error);
      return;
    }

    const file = result.data;
    if (!file?.dataBase64) {
      setMessage("The downloaded file did not contain any data.");
      return;
    }

    const binary = atob(file.dataBase64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: file.mimeType }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = file.name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const openProject = (id: string) => {
    setSelectedId(id);
    const found = rows.find((item) => item.id === id);
    setSelectedStageIndex(Math.max(0, Math.min(7, found?.stageIndex ?? 0)));
    setNewTask({ title: "", assigneeId: "", dueDate: todayStr() });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Projects</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            Every project moves through eight stages. Open a project to see the current stage and the tasks that need doing.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {admin ? "You can create projects, add tasks and move projects forward." : "Update the tasks assigned to you. Your tasks are highlighted."}
          </p>
        </div>
        {admin && !selectedId && (
          <button type="button" className="btn" onClick={() => setShowCreate((v) => !v)}>
            {showCreate ? "Close" : "+ Create project"}
          </button>
        )}
      </header>

      <Msg m={message} />
      <Status loading={loading} error={error} />

      {admin && showCreate && !selectedId && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <h2 className="text-lg font-semibold">Create a project</h2>
          <p className="mt-1 text-sm text-slate-500">A new project starts at Create and receives starter tasks for all eight stages.</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Project name
              <input className={inp} value={newProject.name} placeholder="e.g. Solar Cleaning System" onChange={(e) => setNewProject({ ...newProject, name: e.target.value })} />
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Institution
              <input className={inp} value={newProject.institution} placeholder="Institution or client" onChange={(e) => setNewProject({ ...newProject, institution: e.target.value })} />
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">Project lead
              <select className={inp} value={newProject.leadId} onChange={(e) => setNewProject({ ...newProject, leadId: e.target.value })}>
                <option value="">Select project lead</option>
                {people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </label>
          </div>
          <div className="mt-4 flex justify-end">
            <button type="button" className="btn" disabled={!newProject.name.trim() || !newProject.leadId}
              onClick={async () => {
                const ok = await act(createProject({ name: newProject.name, institutionName: newProject.institution, leadId: newProject.leadId }), "Project created with eight stage task lists.");
                if (ok) { setNewProject({ name: "", institution: "", leadId: "" }); setShowCreate(false); }
              }}>Create project</button>
          </div>
        </section>
      )}

      {!selectedId && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{admin ? "All company projects" : "Projects assigned to me"}</h2>
            <span className="text-sm text-slate-500">{rows.length} {rows.length === 1 ? "project" : "projects"}</span>
          </div>
          {rows.length === 0 && !loading ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
              <h3 className="font-semibold">No projects found</h3>
              <p className="mt-1 text-sm text-slate-500">{admin ? "Create a project to start tracking work." : "You will see projects here when you are assigned as lead or added as a team member."}</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {rows.map((item) => (
                <button key={item.id} type="button" onClick={() => openProject(item.id)} className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#1F6CB4] hover:shadow-md dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><h3 className="truncate font-semibold text-slate-900 dark:text-white">{item.name}</h3><p className="mt-1 truncate text-sm text-slate-500">{item.institution || "No institution"}</p></div>
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">{STAGES[item.stageIndex] ?? "Create"}</span>
                  </div>
                  <p className="mt-3 text-xs text-slate-500">Project lead: {item.leadName}</p>
                  <div className="mt-4 flex justify-between text-xs text-slate-500"><span>Overall task progress</span><strong className="text-slate-800 dark:text-slate-200">{item.progress}%</strong></div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700"><div className="h-full rounded-full bg-[#1F6CB4] transition-all" style={{ width: `${Math.max(0, Math.min(100, item.progress))}%` }} /></div>
                  <div className="mt-3 flex justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-700"><span>{item.completedTasks ?? 0} of {item.totalTasks ?? item.tasks.length} tasks complete</span><span className="font-semibold text-[#1F6CB4]">Open project →</span></div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {project && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div>
              <button type="button" onClick={() => setSelectedId(null)} className="mb-3 text-sm font-semibold text-[#1F6CB4] hover:underline">← Back to projects</button>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">{project.name}</h2>
              <p className="mt-1 text-sm text-slate-500">{project.institution || "No institution"} · Lead: {project.leadName}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">Current: {STAGES[project.stageIndex] ?? "Create"}</span>
              {admin && <button type="button" className="btn2" onClick={async () => { const typed = prompt(`Type the project name to delete:\n${project.name}`); if (typed !== null && await act(deleteProject({ id: project.id, confirmName: typed }), "Project deleted")) setSelectedId(null); }}>Delete</button>}
            </div>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="flex flex-wrap items-end justify-between gap-2"><div><h3 className="text-lg font-semibold">Project workflow</h3><p className="mt-1 text-sm text-slate-500">Select a stage to see its purpose, required tasks and completion status.</p></div><span className="text-sm font-semibold text-slate-600 dark:text-slate-300">Stage {project.stageIndex + 1} of 8</span></div>
            <ol className="mt-4 flex gap-1 overflow-x-auto pb-2" aria-label="Project stages">
              {STAGES.map((stage, index) => {
                const current = index === project.stageIndex;
                const selected = index === selectedStageIndex;
                const completed = index < project.stageIndex;
                const locked = index > project.stageIndex;
                return <li key={stage} className="flex min-w-[96px] flex-1 flex-col items-center">
                  <button type="button" disabled={locked} onClick={() => setSelectedStageIndex(index)} aria-current={current ? "step" : undefined}
                    className={`flex w-full flex-col items-center gap-1 rounded-xl px-1 py-2 text-center transition disabled:cursor-not-allowed ${selected ? "bg-[#EAF3FB] ring-2 ring-[#1F6CB4]/30 dark:bg-[#1F6CB4]/20" : "hover:bg-slate-50 dark:hover:bg-slate-800"}`}>
                    <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${completed ? "bg-emerald-500 text-white" : current ? "bg-[#1F6CB4] text-white" : "bg-slate-200 text-slate-500 dark:bg-slate-700"}`}>{completed ? "✓" : index + 1}</span>
                    <span className={`text-xs font-semibold ${locked ? "text-slate-400" : ""}`}>{stage}</span>
                    <span className="text-[10px] text-slate-500">{completed ? "Done" : current ? "Now" : "Locked"}</span>
                  </button>
                </li>;
              })}
            </ol>
            <div className="mt-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-semibold">{stageName}</h4><span className="text-xs text-slate-500">{doneCount}/{stageTasks.length} tasks completed</span></div>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{STAGE_INFO[stageName].purpose}</p>
              <p className="mt-2 text-xs text-slate-500"><strong>Expected outcome:</strong> {STAGE_INFO[stageName].outcome}</p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${stageTasks.length ? (doneCount / stageTasks.length) * 100 : 0}%` }} /></div>
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-semibold">Tasks for {stageName}</h4><button type="button" onClick={() => setMineOnly(!mineOnly)} className={`rounded-full border px-3 py-1 text-xs font-medium ${mineOnly ? "border-[#1F6CB4] bg-[#1F6CB4] text-white" : "border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900"}`}>{mineOnly ? "Showing only my tasks" : "Show only my tasks"}</button>{admin ? <span className="text-xs text-slate-500">Admin/Manager can add tasks</span> : <span className="text-xs text-slate-500">Task updates are submitted by the assigned employee</span>}</div>
              {shownTasks.length ? shownTasks.map((task) => (
                <article key={task.id} className={`rounded-xl border p-4 ${task.assigneeId && task.assigneeId === meId ? "border-[#1F6CB4] bg-[#F5F9FD] dark:bg-[#1F6CB4]/10" : "border-slate-200 dark:border-slate-700"}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2"><div><h5 className="font-medium text-slate-900 dark:text-white">{task.title}{task.assigneeId && task.assigneeId === meId && <span className="ml-2 rounded-full bg-[#1F6CB4] px-2 py-0.5 align-middle text-[10px] font-semibold text-white">Your task</span>}</h5><p className="mt-1 text-xs text-slate-500">Assigned to: {task.assigneeName || "Not assigned"} · {task.dueDate ? `Due ${task.dueDate}` : "No deadline"}</p></div><div className="flex items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${task.progress >= 100 ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300"}`}>{task.progress >= 100 ? "Completed" : `${task.progress}% complete`}</span>{task.canDelete && <button type="button" className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950" onClick={async () => { if (!window.confirm(`Delete the task "${task.title}"? This cannot be undone.`)) return; await act(deleteTask({ taskId: task.id }), "Task deleted"); }}>Delete task</button>}</div></div>
                  <div className="mt-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Task progress</p>
                        {task.canUpdate && task.progress < 100 && (
                          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Pick how far along this task is, then save. To finish it, choose “Done” and upload a completion document.</p>
                        )}
                      </div>
                      <span className={`rounded-full px-3 py-1 text-sm font-bold ${task.progress >= 100 ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"}`}>
                        {task.progress >= 100 ? "Completed · 100%" : `${draftProgress[task.id] ?? task.progress}%`}
                      </span>
                    </div>

                    {task.canUpdate && (
                      <>
{task.progress < 100 && (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span className="text-sm text-slate-600 dark:text-slate-300">How far along is it?</span>
                          {[0, 25, 50, 75, 100].map((p) => {
                            const value = draftProgress[task.id] ?? task.progress;
                            return <button key={p} type="button" aria-pressed={value === p}
                              onClick={() => setDraftProgress((current) => ({ ...current, [task.id]: p }))}
                              className={`rounded-full border px-3 py-1 text-sm font-medium transition ${value === p ? "border-[#1F6CB4] bg-[#1F6CB4] text-white" : "border-slate-300 bg-white hover:border-[#1F6CB4] dark:border-slate-600 dark:bg-slate-900"}`}>{p === 100 ? "Done (100%)" : `${p}%`}</button>;
                          })}
                        </div>)}

                        {(draftProgress[task.id] ?? task.progress) < 100 ? (
                          <div className="mt-3 flex justify-end">
                            <button
                              type="button"
                              className="rounded-lg bg-[#1F6CB4] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#185894] disabled:cursor-not-allowed disabled:opacity-50"
                              disabled={(draftProgress[task.id] ?? task.progress) === task.progress}
                              onClick={async () => {
                                const value = draftProgress[task.id];
                                if (value !== undefined && value < 100 && await act(setProgress({ taskId: task.id, progress: value }), "Task progress updated")) {
                                  setDraftProgress((current) => { const next = { ...current }; delete next[task.id]; return next; });
                                }
                              }}
                            >Save progress</button>
                          </div>
                        ) : (
                          <div className="mt-4 rounded-xl border border-emerald-200 bg-white p-4 dark:border-emerald-900 dark:bg-slate-900">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 dark:text-white">{task.progress >= 100 ? "Upload another completion document" : "Upload completion document"} <span className="text-red-500">*</span></p>
                                <p className="mt-1 text-xs text-slate-500">PDF, Word, Excel or image · Maximum 8 MB</p>
                                <p className="mt-2 truncate text-xs text-slate-600 dark:text-slate-300">{updateDrafts[task.id]?.file?.name ?? "No file selected"}</p>
                              </div>
                              <input
                                ref={(node) => { taskFileInputs.current[task.id] = node; }}
                                type="file"
                                accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.png,.jpg,.jpeg,.webp"
                                className="sr-only"
                                onChange={(e) => setUpdateDrafts((old) => ({ ...old, [task.id]: { file: e.target.files?.[0] } }))}
                              />
                              <button
                                type="button"
                                className="rounded-lg border border-[#1F6CB4] px-4 py-2 text-sm font-semibold text-[#1F6CB4] transition hover:bg-blue-50 dark:hover:bg-blue-950"
                                onClick={() => taskFileInputs.current[task.id]?.click()}
                              >{updateDrafts[task.id]?.file ? "Change file" : "Choose file"}</button>
                            </div>
                            {updateDrafts[task.id]?.file && (
                              <button
                                type="button"
                                className="mt-2 text-xs font-semibold text-red-600 hover:underline"
                                onClick={() => {
                                  setUpdateDrafts((old) => ({ ...old, [task.id]: { file: undefined } }));
                                  if (taskFileInputs.current[task.id]) taskFileInputs.current[task.id]!.value = "";
                                }}
                              >Remove selected file</button>
                            )}
                            <div className="mt-4 flex justify-end">
                              <button
                                type="button"
                                className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                                disabled={!updateDrafts[task.id]?.file}
                                onClick={async () => {
                                  const file = updateDrafts[task.id]?.file;
                                  if (!file) return;
                                  if (file.size > 8 * 1024 * 1024) { setMessage("Files must be 8 MB or smaller."); return; }
                                  const dataBase64 = await readFileBase64(file);
                                  if (await act(submitTaskUpdate({
                                    taskId: task.id,
                                    report: "Task completed",
                                    issues: "",
                                    progress: 100,
                                    fileName: file.name,
                                    mimeType: file.type,
                                    dataBase64,
                                  }), "Task completed and document uploaded")) {
                                    setUpdateDrafts((old) => { const next = { ...old }; delete next[task.id]; return next; });
                                    if (taskFileInputs.current[task.id]) taskFileInputs.current[task.id]!.value = "";
                                    setDraftProgress((old) => { const next = { ...old }; delete next[task.id]; return next; });
                                  }
                                }}
                              >{task.progress >= 100 ? "Upload another document" : "Upload document & complete task"}</button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                  {!!(task as any).updates?.length && <div className="mt-3 space-y-2"><h6 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Update history</h6>{(task as any).updates.map((u: any) => <div key={u.id} className="rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700"><p className="font-medium">{u.authorName} · {new Date(u.createdAt).toLocaleString("en-IN",{day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit",hour12:true})} · {u.progress}%</p><p className="mt-1 whitespace-pre-wrap">{u.report}</p>{u.issues && <p className="mt-1 text-amber-700 dark:text-amber-300">Issues: {u.issues}</p>}{u.attachments?.map((f: any) => <button key={f.id} type="button" className="mr-2 mt-2 text-xs font-semibold text-blue-700 underline" onClick={() => downloadDocument(f.id)}>{f.name} · Download</button>)}</div>)}</div>}
                </article>
              )) : <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700">{mineOnly && stageTasks.length ? "None of this stage’s tasks are assigned to you." : "No tasks in this stage."}</div>}
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-semibold">{stageName} stage documents</h4>
                <span className="text-xs text-slate-500">{stageDocuments.length} uploaded</span>
              </div>
              <div className="mt-3 space-y-2">
                {stageDocuments.map((file: any) => (
                  <div key={file.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800">
                    <span>
                      <span className="font-medium">{file.name}</span>
                      <span className="block text-xs text-slate-500">
                        {file.taskTitle} · {file.uploaderName} · {file.createdAt ? new Date(file.createdAt).toLocaleDateString("en-IN") : ""}
                      </span>
                    </span>
                    <button type="button" className="text-xs font-semibold text-blue-700 underline" onClick={() => downloadDocument(file.id)}>Download</button>
                  </div>
                ))}
                {stageDocuments.length === 0 && <p className="text-xs text-slate-400">No documents uploaded for this stage yet.</p>}
              </div>
            </div>

            {admin && (
              <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/60 p-4 dark:border-blue-900 dark:bg-blue-950/30">
                <h4 className="font-semibold">Add a task to {stageName}</h4>
                <div className="mt-3 grid gap-2 md:grid-cols-[1.4fr_1fr_1fr_auto]">
                  <input className={inp} value={newTask.title} placeholder="Task description" onChange={(e) => setNewTask({ ...newTask, title: e.target.value })} />
                  <select className={inp} value={newTask.assigneeId} onChange={(e) => setNewTask({ ...newTask, assigneeId: e.target.value })}><option value="">Assign to (optional)</option>{[{ id: project.leadId, name: project.leadName }, ...project.members].map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select>
                  <input className={inp} type="date" value={newTask.dueDate} onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })} />
                  <button type="button" className="btn" disabled={!newTask.title.trim()} onClick={async () => { const ok = await act(addTask({ projectId: project.id, title: newTask.title, assigneeId: newTask.assigneeId || undefined, dueDate: newTask.dueDate || undefined, stage: stageName.toUpperCase() }), "Task added to stage"); if (ok) setNewTask({ title: "", assigneeId: "", dueDate: todayStr() }); }}>+ Add task</button>
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-700">
              <button type="button" className="btn2" disabled={!project.canManage || project.stageIndex === 0} onClick={() => act(moveProject({ id: project.id, dir: "back" }), "Moved to previous stage")}>← Previous stage</button>
              <div className="text-right"><p className="text-xs text-slate-500">{stageComplete ? "All tasks in this stage are complete." : `${stageTasks.length - doneCount} task(s) still need completion.`}</p>
                <button type="button" className="btn mt-2" disabled={!project.canManage || project.stageIndex >= 7 || selectedStageIndex !== project.stageIndex || !stageComplete || (stageName === "Approval" && !admin)} onClick={async () => { const nextIndex = project.stageIndex + 1; const moved = await act(moveProject({ id: project.id, dir: "next" }), stageName === "Approval" ? "Approval recorded; project moved to Handover" : `Project moved to ${STAGES[nextIndex]}`); if (moved) setSelectedStageIndex(nextIndex); }}>{stageName === "Approval" ? "Approve and move to Handover →" : stageName === "Execute" ? "Submit for Review →" : "Complete stage and continue →"}</button>
              </div>
            </div>
            {stageName === "Approval" && !admin && <p className="mt-2 text-xs text-amber-700">Only an Admin/Manager or Superadmin/Owner can pass the approval gate. The project lead can prepare and submit the stage.</p>}
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <h3 className="font-semibold">Project team</h3><p className="mt-1 text-sm text-slate-500">People who can collaborate on this project.</p>
              <div className="mt-3 flex flex-wrap gap-2"><span className="rounded-full bg-blue-50 px-3 py-1.5 text-sm text-blue-800 dark:bg-blue-950 dark:text-blue-200">{project.leadName} · Lead</span>{project.members.map((person: { id: string; name: string }) => <span key={person.id} className="rounded-full bg-slate-100 px-3 py-1.5 text-sm dark:bg-slate-800">{person.name}</span>)}</div>
              {admin && <div className="mt-4 flex flex-wrap gap-2"><select className={inp + " min-w-[200px] flex-1"} value={newMemberId} onChange={(e) => setNewMemberId(e.target.value)}><option value="">Select team member</option>{people.filter((person: { id: string; name: string }) => person.id !== project.leadId && !project.members.some((member: { id: string; name: string }) => member.id === person.id)).map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select><button type="button" className="btn2" disabled={!newMemberId} onClick={async () => { if (await act(addProjectMember({ projectId: project.id, memberId: newMemberId }), "Team member added")) setNewMemberId(""); }}>Add member</button></div>}
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <h3 className="font-semibold">Overall progress</h3><p className="mt-1 text-sm text-slate-500">Calculated from the progress of every project task.</p>
              <div className="mt-4 flex items-end gap-2"><span className="text-4xl font-bold text-[#1F6CB4]">{project.progress}%</span><span className="pb-1 text-sm text-slate-500">complete</span></div>
              <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700"><div className="h-full rounded-full bg-[#1F6CB4] transition-all" style={{ width: `${project.progress}%` }} /></div>
              <p className="mt-3 text-sm text-slate-500">{project.completedTasks ?? allTasks.filter((task) => task.progress >= 100).length} of {project.totalTasks ?? allTasks.length} tasks completed.</p>
            </div>
          </section>
        </section>
      )}
    </div>
  );
}
