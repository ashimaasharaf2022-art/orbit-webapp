"use client";
const ROWS:[string,string,string,string,string][]=[
["Dashboards","Owner, Admin, HR and My","Admin, HR and My","HR and My","My"],
["Money picture (profit, cash, ageing)","Full","Through billing and payables pages","None","None"],
["Employee records, onboarding, training","Whole company","Whole company","Whole company","Own record"],
["Leave and attendance decisions","All, not own","All, not own","All, not own","Request only"],
["Employee documents","All","All","ID, PAN, education, resume","Own only"],
["Departments, leave policies, holidays, assets","Manage","Manage","Manage","View"],
["Recruitment","Manage","Manage","Manage","Assigned interviews"],
["Offers, salary structures, payroll","Manage","Manage","Own payslips","Own payslips"],
["Billing (quotes, invoices, credit notes)","Yes","Yes","No","No"],
["Payables and stock changes","Yes","Yes","No","No"],
["Approvals inbox","All, not own","All, not own","Leave only","None"],
["Notices and policies","Post","Post","Post","Read and acknowledge"],
["HR letters","All","All","All except letters that show pay","Download own"],
["Teamwork (messages are private to the people in them)","Yes","Yes, opens every shared folder","Yes","Yes"],
["Users, roles, settings, activity log","Yes, and hands over ownership","Yes, but not the owner","No","No"],
["Backups","First company only","First company only","No","No"],
["Add a company, switch company","Yes","No","No","No"]];
export default function RolesPage(){
 return <div className="space-y-3"><div><h1 className="text-2xl font-semibold">Roles and permissions</h1><p className="text-sm text-slate-500">Read only. The owner and the superadmin are the same person. Admin is the manager. These rules are checked on the server for every page and action, not just hidden.</p></div>
  <div className="card overflow-x-auto p-0"><table className="w-full text-sm"><thead><tr className="text-left text-xs text-slate-500"><th className="p-3">Capability</th><th>Owner</th><th>Admin / Manager</th><th>HR</th><th>Employee</th></tr></thead><tbody>{ROWS.map(r=><tr key={r[0]} className="border-t dark:border-[#1e3238]"><td className="p-3">{r[0]}</td>{r.slice(1).map((c,i)=><td key={i} className="pr-3">{c}</td>)}</tr>)}</tbody></table></div>
  <div className="card text-sm text-slate-500">Nobody approves their own leave, attendance fix, timesheet or expense claim. Salary is private to admins and the employee. Temporary passwords must be changed at first sign-in.</div></div>}
