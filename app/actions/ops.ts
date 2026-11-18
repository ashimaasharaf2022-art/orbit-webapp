"use server";
// Generated thin wrappers: every call resolves the signed-in person + company, then runs the tested service function.
import {guard} from "../../lib/errors";
import {getCtx} from "../../lib/session";
import * as s from "../../lib/services/ops";

export async function listHolidays(){return guard(async()=>s.listHolidays(await getCtx()))}
export async function addHoliday(i:Parameters<typeof s.addHoliday>[1]){return guard(async()=>s.addHoliday(await getCtx(),i))}
export async function listProgrammes(){return guard(async()=>s.listProgrammes(await getCtx()))}
export async function createProgramme(i:Parameters<typeof s.createProgramme>[1]){return guard(async()=>s.createProgramme(await getCtx(),i))}
export async function generateSessions(i:Parameters<typeof s.generateSessions>[1]){return guard(async()=>s.generateSessions(await getCtx(),i))}
export async function createSession(i:Parameters<typeof s.createSession>[1]){return guard(async()=>s.createSession(await getCtx(),i))}
export async function listSessions(i?:Parameters<typeof s.listSessions>[1]){return guard(async()=>s.listSessions(await getCtx(),i))}
export async function logSession(i:Parameters<typeof s.logSession>[1]){return guard(async()=>s.logSession(await getCtx(),i))}
export async function weekSchedule(i?:Parameters<typeof s.weekSchedule>[1]){return guard(async()=>s.weekSchedule(await getCtx(),i))}
export async function deliveryReport(i?:Parameters<typeof s.deliveryReport>[1]){return guard(async()=>s.deliveryReport(await getCtx(),i))}
export async function listWorkshops(){return guard(async()=>s.listWorkshops(await getCtx()))}
export async function createWorkshop(i:Parameters<typeof s.createWorkshop>[1]){return guard(async()=>s.createWorkshop(await getCtx(),i))}
export async function addParticipant(i:Parameters<typeof s.addParticipant>[1]){return guard(async()=>s.addParticipant(await getCtx(),i))}
export async function takeFee(i:Parameters<typeof s.takeFee>[1]){return guard(async()=>s.takeFee(await getCtx(),i))}
export async function markAttendance(i:Parameters<typeof s.markAttendance>[1]){return guard(async()=>s.markAttendance(await getCtx(),i))}
export async function issueCertificate(i:Parameters<typeof s.issueCertificate>[1]){return guard(async()=>s.issueCertificate(await getCtx(),i))}
export async function checkCertificate(i:Parameters<typeof s.checkCertificate>[1]){return guard(async()=>s.checkCertificate(await getCtx(),i))}
