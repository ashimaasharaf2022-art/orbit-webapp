"use server";
// Generated thin wrappers: every call resolves the signed-in person + company, then runs the tested service function.
import {guard} from "../../lib/errors";
import {getCtx} from "../../lib/session";
import * as s from "../../lib/services/crm";

export async function listInstitutions(){return guard(async()=>s.listInstitutions(await getCtx()))}
export async function createInstitution(i:Parameters<typeof s.createInstitution>[1]){return guard(async()=>s.createInstitution(await getCtx(),i))}
export async function deleteInstitution(i:Parameters<typeof s.deleteInstitution>[1]){return guard(async()=>s.deleteInstitution(await getCtx(),i))}
export async function listContacts(){return guard(async()=>s.listContacts(await getCtx()))}
export async function createContact(i:Parameters<typeof s.createContact>[1]){return guard(async()=>s.createContact(await getCtx(),i))}
export async function deleteContact(i:Parameters<typeof s.deleteContact>[1]){return guard(async()=>s.deleteContact(await getCtx(),i))}
export async function listLeads(){return guard(async()=>s.listLeads(await getCtx()))}
export async function createLead(i:Parameters<typeof s.createLead>[1]){return guard(async()=>s.createLead(await getCtx(),i))}
export async function markLeadContacted(i:Parameters<typeof s.markLeadContacted>[1]){return guard(async()=>s.markLeadContacted(await getCtx(),i))}
export async function convertLead(i:Parameters<typeof s.convertLead>[1]){return guard(async()=>s.convertLead(await getCtx(),i))}
export async function deleteLead(i:Parameters<typeof s.deleteLead>[1]){return guard(async()=>s.deleteLead(await getCtx(),i))}
export async function listDeals(){return guard(async()=>s.listDeals(await getCtx()))}
export async function createDeal(i:Parameters<typeof s.createDeal>[1]){return guard(async()=>s.createDeal(await getCtx(),i))}
export async function moveDeal(i:Parameters<typeof s.moveDeal>[1]){return guard(async()=>s.moveDeal(await getCtx(),i))}
export async function deleteDeal(i:Parameters<typeof s.deleteDeal>[1]){return guard(async()=>s.deleteDeal(await getCtx(),i))}
export async function listFollowUps(){return guard(async()=>s.listFollowUps(await getCtx()))}
export async function createFollowUp(i:Parameters<typeof s.createFollowUp>[1]){return guard(async()=>s.createFollowUp(await getCtx(),i))}
export async function tickFollowUp(i:Parameters<typeof s.tickFollowUp>[1]){return guard(async()=>s.tickFollowUp(await getCtx(),i))}
export async function commissionMonth(i?:Parameters<typeof s.commissionMonth>[1]){return guard(async()=>s.commissionMonth(await getCtx(),i))}
export async function addCommissionLine(i:Parameters<typeof s.addCommissionLine>[1]){return guard(async()=>s.addCommissionLine(await getCtx(),i))}
export async function prepareCommission(i:Parameters<typeof s.prepareCommission>[1]){return guard(async()=>s.prepareCommission(await getCtx(),i))}
export async function approveCommission(i:Parameters<typeof s.approveCommission>[1]){return guard(async()=>s.approveCommission(await getCtx(),i))}
