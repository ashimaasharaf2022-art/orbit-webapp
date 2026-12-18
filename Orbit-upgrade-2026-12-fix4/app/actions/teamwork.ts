"use server";
// Generated thin wrappers: every call resolves the signed-in person + company, then runs the tested service function.
import {guard} from "../../lib/errors";
import {getCtx} from "../../lib/session";
import * as s from "../../lib/services/teamwork";

export async function listConversations(){return guard(async()=>s.listConversations(await getCtx()))}
export async function openDirect(i:Parameters<typeof s.openDirect>[1]){return guard(async()=>s.openDirect(await getCtx(),i))}
export async function createGroup(i:Parameters<typeof s.createGroup>[1]){return guard(async()=>s.createGroup(await getCtx(),i))}
export async function listMessages(i:Parameters<typeof s.listMessages>[1]){return guard(async()=>s.listMessages(await getCtx(),i))}
export async function sendMessage(i:Parameters<typeof s.sendMessage>[1]){return guard(async()=>s.sendMessage(await getCtx(),i))}
export async function listChannels(){return guard(async()=>s.listChannels(await getCtx()))}
export async function createChannel(i:Parameters<typeof s.createChannel>[1]){return guard(async()=>s.createChannel(await getCtx(),i))}
export async function joinChannel(i:Parameters<typeof s.joinChannel>[1]){return guard(async()=>s.joinChannel(await getCtx(),i))}
export async function leaveChannel(i:Parameters<typeof s.leaveChannel>[1]){return guard(async()=>s.leaveChannel(await getCtx(),i))}
export async function listFolders(){return guard(async()=>s.listFolders(await getCtx()))}
export async function createFolder(i:Parameters<typeof s.createFolder>[1]){return guard(async()=>s.createFolder(await getCtx(),i))}
export async function listFiles(i:Parameters<typeof s.listFiles>[1]){return guard(async()=>s.listFiles(await getCtx(),i))}
export async function uploadFile(i:Parameters<typeof s.uploadFile>[1]){return guard(async()=>s.uploadFile(await getCtx(),i))}
export async function downloadFile(i:Parameters<typeof s.downloadFile>[1]){return guard(async()=>s.downloadFile(await getCtx(),i))}
export async function listMeetings(){return guard(async()=>s.listMeetings(await getCtx()))}
export async function createMeeting(i:Parameters<typeof s.createMeeting>[1]){return guard(async()=>s.createMeeting(await getCtx(),i))}
export async function respondMeeting(i:Parameters<typeof s.respondMeeting>[1]){return guard(async()=>s.respondMeeting(await getCtx(),i))}
export async function saveMeetingNotes(i:Parameters<typeof s.saveMeetingNotes>[1]){return guard(async()=>s.saveMeetingNotes(await getCtx(),i))}
