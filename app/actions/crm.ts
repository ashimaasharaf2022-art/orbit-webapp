"use server";
// Thin wrappers: every call resolves the signed-in person + company, then runs the service function.
import {guard} from "../../lib/errors";
import {getCtx} from "../../lib/session";
import * as s from "../../lib/services/crm";

export async function listInstitutions(){return guard(async()=>s.listInstitutions(await getCtx()))}
export async function createInstitution(i:Parameters<typeof s.createInstitution>[1]){return guard(async()=>s.createInstitution(await getCtx(),i))}
export async function updateInstitution(i:Parameters<typeof s.updateInstitution>[1]){return guard(async()=>s.updateInstitution(await getCtx(),i))}
export async function deleteInstitution(i:Parameters<typeof s.deleteInstitution>[1]){return guard(async()=>s.deleteInstitution(await getCtx(),i))}
export async function institutionDetail(i:Parameters<typeof s.institutionDetail>[1]){return guard(async()=>s.institutionDetail(await getCtx(),i))}
export async function listContacts(){return guard(async()=>s.listContacts(await getCtx()))}
export async function createContact(i:Parameters<typeof s.createContact>[1]){return guard(async()=>s.createContact(await getCtx(),i))}
export async function updateContact(i:Parameters<typeof s.updateContact>[1]){return guard(async()=>s.updateContact(await getCtx(),i))}
export async function deleteContact(i:Parameters<typeof s.deleteContact>[1]){return guard(async()=>s.deleteContact(await getCtx(),i))}
export async function listLeads(){return guard(async()=>s.listLeads(await getCtx()))}
export async function createLead(i:Parameters<typeof s.createLead>[1]){return guard(async()=>s.createLead(await getCtx(),i))}
export async function updateLead(i:Parameters<typeof s.updateLead>[1]){return guard(async()=>s.updateLead(await getCtx(),i))}
export async function markLeadContacted(i:Parameters<typeof s.markLeadContacted>[1]){return guard(async()=>s.markLeadContacted(await getCtx(),i))}
export async function recordLeadContact(i:Parameters<typeof s.recordLeadContact>[1]){return guard(async()=>s.recordLeadContact(await getCtx(),i))}
export async function setLeadQualification(i:Parameters<typeof s.setLeadQualification>[1]){return guard(async()=>s.setLeadQualification(await getCtx(),i))}
export async function recordQuotation(i:Parameters<typeof s.recordQuotation>[1]){return guard(async()=>s.recordQuotation(await getCtx(),i))}
export async function convertLead(i:Parameters<typeof s.convertLead>[1]){return guard(async()=>s.convertLead(await getCtx(),i))}
export async function markLeadLost(i:Parameters<typeof s.markLeadLost>[1]){return guard(async()=>s.markLeadLost(await getCtx(),i))}
export async function reopenLead(i:Parameters<typeof s.reopenLead>[1]){return guard(async()=>s.reopenLead(await getCtx(),i))}
export async function scheduleLeadFollowUp(i:Parameters<typeof s.scheduleLeadFollowUp>[1]){return guard(async()=>s.scheduleLeadFollowUp(await getCtx(),i))}
export async function deleteLead(i:Parameters<typeof s.deleteLead>[1]){return guard(async()=>s.deleteLead(await getCtx(),i))}
export async function listDeals(){return guard(async()=>s.listDeals(await getCtx()))}
export async function createDeal(i:Parameters<typeof s.createDeal>[1]){return guard(async()=>s.createDeal(await getCtx(),i))}
export async function updateDeal(i:Parameters<typeof s.updateDeal>[1]){return guard(async()=>s.updateDeal(await getCtx(),i))}
export async function moveDeal(i:Parameters<typeof s.moveDeal>[1]){return guard(async()=>s.moveDeal(await getCtx(),i))}
export async function dealDetail(i:Parameters<typeof s.dealDetail>[1]){return guard(async()=>s.dealDetail(await getCtx(),i))}
export async function deleteDeal(i:Parameters<typeof s.deleteDeal>[1]){return guard(async()=>s.deleteDeal(await getCtx(),i))}
export async function listActivities(i?:Parameters<typeof s.listActivities>[1]){return guard(async()=>s.listActivities(await getCtx(),i))}
export async function logActivity(i:Parameters<typeof s.logActivity>[1]){return guard(async()=>s.logActivity(await getCtx(),i))}
export async function deleteActivity(i:Parameters<typeof s.deleteActivity>[1]){return guard(async()=>s.deleteActivity(await getCtx(),i))}
export async function listFollowUps(){return guard(async()=>s.listFollowUps(await getCtx()))}
export async function createFollowUp(i:Parameters<typeof s.createFollowUp>[1]){return guard(async()=>s.createFollowUp(await getCtx(),i))}
export async function tickFollowUp(i:Parameters<typeof s.tickFollowUp>[1]){return guard(async()=>s.tickFollowUp(await getCtx(),i))}
export async function rescheduleFollowUp(i:Parameters<typeof s.rescheduleFollowUp>[1]){return guard(async()=>s.rescheduleFollowUp(await getCtx(),i))}
export async function deleteFollowUp(i:Parameters<typeof s.deleteFollowUp>[1]){return guard(async()=>s.deleteFollowUp(await getCtx(),i))}
export async function crmReport(i?:Parameters<typeof s.crmReport>[1]){return guard(async()=>s.crmReport(await getCtx(),i))}
export async function commissionMonth(i?:Parameters<typeof s.commissionMonth>[1]){return guard(async()=>s.commissionMonth(await getCtx(),i))}
export async function addCommissionLine(i:Parameters<typeof s.addCommissionLine>[1]){return guard(async()=>s.addCommissionLine(await getCtx(),i))}
export async function prepareCommission(i:Parameters<typeof s.prepareCommission>[1]){return guard(async()=>s.prepareCommission(await getCtx(),i))}
export async function approveCommission(i:Parameters<typeof s.approveCommission>[1]){return guard(async()=>s.approveCommission(await getCtx(),i))}
