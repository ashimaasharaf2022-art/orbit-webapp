"use server";
import {headers} from "next/headers";
import {guard} from "../../lib/errors";
import {destroySession,getCtx,setSessionCookie,tokenOf} from "../../lib/session";
import * as core from "../../lib/services/core";

export async function setupStatusAction(){return guard(()=>core.setupStatus())}
export async function registerAction(i:Parameters<typeof core.register>[0]){return guard(()=>core.register(i))}
export async function loginAction(i:Parameters<typeof core.login>[0]){return guard(async()=>{const h=await headers();const t=await core.login(i,h.get("user-agent")??undefined);await setSessionCookie(t);return {ok:true}})}
export async function logoutAction(){return guard(async()=>{await destroySession();return {ok:true}})}
// These three stay available to a person who still has a temporary password.
export async function meAction(){return guard(async()=>core.getMe(await getCtx({allowMustChange:true})))}
export async function changePasswordAction(i:Parameters<typeof core.changePassword>[2]){return guard(async()=>core.changePassword(await getCtx({allowMustChange:true}),await tokenOf(),i))}
export async function switchCompanyAction(id:string){return guard(async()=>core.switchCompany(await getCtx(),await tokenOf(),id))}
export async function createCompanyAction(i:Parameters<typeof core.createCompany>[1]){return guard(async()=>core.createCompany(await getCtx(),i))}
export async function companiesOverview(){return guard(async()=>core.companiesOverview(await getCtx()))}
export async function getPeople(){return guard(async()=>core.people(await getCtx()))}
export async function getMembers(){return guard(async()=>core.listMembers(await getCtx()))}
export async function setMemberRole(i:Parameters<typeof core.setMember>[1]){return guard(async()=>core.setMember(await getCtx(),i))}
export async function transferOwnershipAction(i:Parameters<typeof core.transferOwnership>[1]){return guard(async()=>core.transferOwnership(await getCtx(),i))}
export async function adminResetPasswordAction(i:Parameters<typeof core.adminResetPassword>[1]){return guard(async()=>core.adminResetPassword(await getCtx(),i))}
export async function mySessionsAction(){return guard(async()=>core.mySessions(await getCtx(),await tokenOf()))}
export async function endSessionAction(i:Parameters<typeof core.endSession>[1]){return guard(async()=>core.endSession(await getCtx(),i))}
export async function auditLogAction(){return guard(async()=>core.auditLog(await getCtx()))}
