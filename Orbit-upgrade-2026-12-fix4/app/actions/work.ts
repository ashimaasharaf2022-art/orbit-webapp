"use server";
// Generated thin wrappers: every call resolves the signed-in person + company, then runs the tested service function.
import {guard} from "../../lib/errors";
import {getCtx} from "../../lib/session";
import * as s from "../../lib/services/work";

export async function listProjects(){return guard(async()=>s.listProjects(await getCtx()))}
export async function createProject(i:Parameters<typeof s.createProject>[1]){return guard(async()=>s.createProject(await getCtx(),i))}
export async function moveProject(i:Parameters<typeof s.moveProject>[1]){return guard(async()=>s.moveProject(await getCtx(),i))}
export async function deleteProject(i:Parameters<typeof s.deleteProject>[1]){return guard(async()=>s.deleteProject(await getCtx(),i))}
export async function addProjectMember(i:Parameters<typeof s.addProjectMember>[1]){return guard(async()=>s.addProjectMember(await getCtx(),i))}
export async function addTask(i:Parameters<typeof s.addTask>[1]){return guard(async()=>s.addTask(await getCtx(),i))}
export async function deleteTask(i:Parameters<typeof s.deleteTask>[1]){return guard(async()=>s.deleteTask(await getCtx(),i))}
export async function setProgress(i:Parameters<typeof s.setProgress>[1]){return guard(async()=>s.setProgress(await getCtx(),i))}
export async function submitTaskUpdate(i:Parameters<typeof s.submitTaskUpdate>[1]){return guard(async()=>s.submitTaskUpdate(await getCtx(),i))}
export async function uploadProjectStageDocument(i:Parameters<typeof s.uploadProjectStageDocument>[1]){return guard(async()=>s.uploadProjectStageDocument(await getCtx(),i))}
export async function downloadProjectDocument(i:Parameters<typeof s.downloadProjectDocument>[1]){return guard(async()=>s.downloadProjectDocument(await getCtx(),i))}
export async function myWork(){return guard(async()=>s.myWork(await getCtx()))}
export async function logWork(i:Parameters<typeof s.logWork>[1]){return guard(async()=>s.logWork(await getCtx(),i))}
export async function timesheetWeek(i?:Parameters<typeof s.timesheetWeek>[1]){return guard(async()=>s.timesheetWeek(await getCtx(),i))}
export async function submitTimesheet(i:Parameters<typeof s.submitTimesheet>[1]){return guard(async()=>s.submitTimesheet(await getCtx(),i))}
export async function teamTimesheets(i?:Parameters<typeof s.teamTimesheets>[1]){return guard(async()=>s.teamTimesheets(await getCtx(),i))}
export async function timesheetDetails(i:Parameters<typeof s.timesheetDetails>[1]){return guard(async()=>s.timesheetDetails(await getCtx(),i))}
export async function decideTimesheet(i:Parameters<typeof s.decideTimesheet>[1]){return guard(async()=>s.decideTimesheet(await getCtx(),i))}
export async function listChecklists(){return guard(async()=>s.listChecklists(await getCtx()))}
export async function createChecklist(i:Parameters<typeof s.createChecklist>[1]){return guard(async()=>s.createChecklist(await getCtx(),i))}
export async function tickItem(i:Parameters<typeof s.tickItem>[1]){return guard(async()=>s.tickItem(await getCtx(),i))}
export async function untickItem(i:Parameters<typeof s.untickItem>[1]){return guard(async()=>s.untickItem(await getCtx(),i))}
export async function checklistTeamStatus(){return guard(async()=>s.checklistTeamStatus(await getCtx()))}
export async function myExpenses(){return guard(async()=>s.myExpenses(await getCtx()))}
export async function createExpense(i:Parameters<typeof s.createExpense>[1]){return guard(async()=>s.createExpense(await getCtx(),i))}
export async function teamExpenses(){return guard(async()=>s.teamExpenses(await getCtx()))}
export async function decideExpense(i:Parameters<typeof s.decideExpense>[1]){return guard(async()=>s.decideExpense(await getCtx(),i))}
export async function markExpensePaid(i:Parameters<typeof s.markExpensePaid>[1]){return guard(async()=>s.markExpensePaid(await getCtx(),i))}
export async function listTickets(){return guard(async()=>s.listTickets(await getCtx()))}
export async function createTicket(i:Parameters<typeof s.createTicket>[1]){return guard(async()=>s.createTicket(await getCtx(),i))}
export async function assignTicket(i:Parameters<typeof s.assignTicket>[1]){return guard(async()=>s.assignTicket(await getCtx(),i))}
export async function setTicketStatus(i:Parameters<typeof s.setTicketStatus>[1]){return guard(async()=>s.setTicketStatus(await getCtx(),i))}
export async function commentTicket(i:Parameters<typeof s.commentTicket>[1]){return guard(async()=>s.commentTicket(await getCtx(),i))}
export async function myLeave(){return guard(async()=>s.myLeave(await getCtx()))}
export async function requestLeave(i:Parameters<typeof s.requestLeave>[1]){return guard(async()=>s.requestLeave(await getCtx(),i))}
export async function leaveApprovals(){return guard(async()=>s.leaveApprovals(await getCtx()))}
export async function decideLeave(i:Parameters<typeof s.decideLeave>[1]){return guard(async()=>s.decideLeave(await getCtx(),i))}
export async function pendingApprovals(){return guard(async()=>s.pendingApprovals(await getCtx()))}
export async function dailyPulse(){return guard(async()=>s.dailyPulse(await getCtx()))}
export async function planYear(){return guard(async()=>s.planYear(await getCtx()))}
export async function savePlanMonth(i:Parameters<typeof s.savePlanMonth>[1]){return guard(async()=>s.savePlanMonth(await getCtx(),i))}
export async function planTasks(i?:Parameters<typeof s.planTasks>[1]){return guard(async()=>s.planTasks(await getCtx(),i))}
export async function createPlanTask(i:Parameters<typeof s.createPlanTask>[1]){return guard(async()=>s.createPlanTask(await getCtx(),i))}
export async function updatePlanActual(i:Parameters<typeof s.updatePlanActual>[1]){return guard(async()=>s.updatePlanActual(await getCtx(),i))}
export async function setRecoveryPlan(i:Parameters<typeof s.setRecoveryPlan>[1]){return guard(async()=>s.setRecoveryPlan(await getCtx(),i))}
export async function carryOver(i:Parameters<typeof s.carryOver>[1]){return guard(async()=>s.carryOver(await getCtx(),i))}
export async function leaveBalances(){return guard(async()=>s.leaveBalances(await getCtx()))}
export async function requestPayslip(i:Parameters<typeof s.requestPayslip>[1]){return guard(async()=>s.requestPayslip(await getCtx(),i))}
export async function myPayslipRequests(){return guard(async()=>s.myPayslipRequests(await getCtx()))}
