"use server";
// Generated thin wrappers: every call resolves the signed-in person + company, then runs the tested service function.
import {guard} from "../../lib/errors";
import {getCtx} from "../../lib/session";
import * as s from "../../lib/services/overview";

export async function listNotices(){return guard(async()=>s.listNotices(await getCtx()))}
export async function postNotice(i:Parameters<typeof s.postNotice>[1]){return guard(async()=>s.postNotice(await getCtx(),i))}
export async function pinNotice(i:Parameters<typeof s.pinNotice>[1]){return guard(async()=>s.pinNotice(await getCtx(),i))}
export async function ackNotice(i:Parameters<typeof s.ackNotice>[1]){return guard(async()=>s.ackNotice(await getCtx(),i))}
export async function archiveNotice(i:Parameters<typeof s.archiveNotice>[1]){return guard(async()=>s.archiveNotice(await getCtx(),i))}
export async function listRecognition(){return guard(async()=>s.listRecognition(await getCtx()))}
export async function thank(i:Parameters<typeof s.thank>[1]){return guard(async()=>s.thank(await getCtx(),i))}
export async function toggleSpotlight(i:Parameters<typeof s.toggleSpotlight>[1]){return guard(async()=>s.toggleSpotlight(await getCtx(),i))}
export async function guideDone(){return guard(async()=>s.guideDone(await getCtx()))}
export async function toggleGuide(i:Parameters<typeof s.toggleGuide>[1]){return guard(async()=>s.toggleGuide(await getCtx(),i))}
export async function inboxItems(){return guard(async()=>s.inboxItems(await getCtx()))}
export async function markInboxRead(i:Parameters<typeof s.markInboxRead>[1]){return guard(async()=>s.markInboxRead(await getCtx(),i))}
export async function getCounts(){return guard(async()=>s.counts(await getCtx()))}
export async function getCalendar(i?:Parameters<typeof s.calendar>[1]){return guard(async()=>s.calendar(await getCtx(),i))}
export async function getHome(){return guard(async()=>s.home(await getCtx()))}
