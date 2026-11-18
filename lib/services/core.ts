import {randomBytes} from "node:crypto";
import {prisma} from "../db";
import {bad,forbid,missing} from "../errors";
import {Ctx,Role,isOwner,needAdmin,normRole,audit,nameMap} from "../access";
import {email,oneOf,str} from "../validate";
import {hashPassword,verifyPassword,sha256} from "../password";
import {issueSession} from "../session";

const LEAVE_DEFAULTS:[string,number|null,boolean][]=[["Casual",15,false],["Sick",3,false],["Loss of pay (LOP)",null,true]];
const pwOf=(v:unknown,label:string)=>{if(typeof v!=="string"||v.length<8)return bad(`${label} must be at least 8 characters.`);if(v.length>200)return bad(`${label} is too long.`);return v};
const prefixOf=(v:unknown)=>{const p=str(v,"Document prefix",{min:2,max:6}).toUpperCase();if(!/^[A-Z0-9]+$/.test(p))return bad("Prefix can use only letters and numbers.");return p};
/** Owner = superadmin = the one person above every company. Then Admin / Manager, HR, Employee. */
const roleOf=(m:{role:string;user:{isSuperadmin:boolean}}):Role=>m.user.isSuperadmin?"owner":(normRole(m.role)==="owner"?"admin":normRole(m.role));

/** True until the very first account exists. That first account becomes the owner. */
export async function setupStatus(){return {needsSetup:(await prisma.user.count())===0}}

export async function register(input:{name:unknown;email:unknown;password:unknown;mode:unknown;companyName?:unknown;prefix?:unknown;companyCode?:unknown}){
 const name=str(input.name,"Name",{max:100}),em=email(input.email),pw=pwOf(input.password,"Password"),mode=oneOf(input.mode,["create","join"] as const,"Sign-up type");
 if(await prisma.user.findUnique({where:{email:em}}))return bad("An account with this email already exists.");
 const hash=await hashPassword(pw),first=(await prisma.user.count())===0;
 if(mode==="create"){
  if(!first)return bad("Orbit already has an owner. The owner adds companies in Group > Companies. To work in a company, use Join company.");
  const cname=str(input.companyName,"Company name",{max:120}),prefix=prefixOf(input.prefix);
  if(await prisma.company.findFirst({where:{OR:[{code:prefix.toLowerCase()},{documentPrefix:prefix}]}}))return bad("That company prefix is already used.");
  await prisma.$transaction(async tx=>{
   const u=await tx.user.create({data:{name,email:em,password:hash,isSuperadmin:true}});
   const co=await tx.company.create({data:{name:cname,code:prefix.toLowerCase(),documentPrefix:prefix}});
   await tx.companyMember.create({data:{userId:u.id,companyId:co.id,role:"owner",status:"active"}});
   await tx.leaveType.createMany({data:LEAVE_DEFAULTS.map(([n,d,u2])=>({companyId:co.id,name:n,daysPerYear:d,unlimited:u2}))})});
  return {status:"created" as const}}
 if(first)return bad("Set up Orbit first: the first person creates the company and becomes the owner.");
 const code=str(input.companyCode,"Company code",{max:20}).toLowerCase();const co=await prisma.company.findFirst({where:{code,isActive:true}});
 if(!co)return bad("No company found with that code.");
 await prisma.$transaction(async tx=>{const u=await tx.user.create({data:{name,email:em,password:hash}});await tx.companyMember.create({data:{userId:u.id,companyId:co.id,role:"employee",status:"pending"}})});
 return {status:"pending" as const}}

/** Returns a session token. Locks the account for 15 minutes after 5 wrong passwords (PDF rule). */
export async function login(input:{email:unknown;password:unknown},ua?:string){
 const em=email(input.email),pw=typeof input.password==="string"?input.password:"";const u=await prisma.user.findUnique({where:{email:em}});
 const generic="Wrong email or password.";if(!u||!u.isActive)return bad(generic);
 if(u.lockedUntil&&u.lockedUntil>new Date())return bad("Too many wrong passwords. Try again in 15 minutes.");
 if(!(await verifyPassword(pw,u.password))){const n=u.failedLogins+1;await prisma.user.update({where:{id:u.id},data:n>=5?{failedLogins:0,lockedUntil:new Date(Date.now()+15*60_000)}:{failedLogins:n}});return bad(generic)}
 await prisma.user.update({where:{id:u.id},data:{failedLogins:0,lockedUntil:null}});
 const m=await prisma.companyMember.findFirst({where:{userId:u.id,status:"active",company:{isActive:true}},orderBy:{joinedAt:"asc"}});
 let companyId=m?.companyId??null;if(!companyId&&u.isSuperadmin)companyId=(await prisma.company.findFirst({where:{isActive:true}}))?.id??null;
 if(!companyId)return bad("Your account is waiting for approval by a company admin.");
 const token=await issueSession(u.id,companyId,ua);
 const mem=await prisma.companyMember.findUnique({where:{userId_companyId:{userId:u.id,companyId}}});if(mem)await prisma.auditLog.create({data:{companyId,actorId:mem.id,action:"auth.signin",entity:"User",entityId:u.id,detail:ua?.slice(0,120)}});
 return token}

export async function logoutToken(token:string|undefined){if(token)await prisma.session.deleteMany({where:{tokenHash:sha256(token)}})}

export async function getMe(c:Ctx){
 const u=await prisma.user.findUniqueOrThrow({where:{id:c.userId}});
 const cos=c.isSuperadmin?await prisma.company.findMany({where:{isActive:true},orderBy:{createdAt:"asc"}}):(await prisma.companyMember.findMany({where:{userId:c.userId,status:"active",company:{isActive:true}},include:{company:true},orderBy:{joinedAt:"asc"}})).map(m=>m.company);
 const co=cos.find(x=>x.id===c.companyId)??await prisma.company.findUniqueOrThrow({where:{id:c.companyId}});
 return {name:u.name,email:u.email,isSuperadmin:u.isSuperadmin,mustChangePassword:u.mustChangePassword,role:c.role,memberId:c.memberId,companyId:co.id,companyName:co.name,companyCode:co.code,firstCompanyId:cos[0]?.id??co.id,companies:cos.map(x=>({id:x.id,name:x.name,prefix:x.documentPrefix}))}}

/** Only the owner (superadmin) may open any company. Everyone else must hold an active membership. */
export async function switchCompany(c:Ctx,token:string|undefined,companyId:unknown){
 const id=str(companyId,"Company");if(!token)return forbid();
 const co=await prisma.company.findFirst({where:{id,isActive:true}});if(!co)return missing("Company not found.");
 if(!c.isSuperadmin){const m=await prisma.companyMember.findUnique({where:{userId_companyId:{userId:c.userId,companyId:id}}});if(!m||m.status!=="active")return forbid("You do not belong to that company.")}
 await prisma.session.update({where:{tokenHash:sha256(token)},data:{activeCompanyId:id}});return {id}}

export async function createCompany(c:Ctx,input:{name:unknown;prefix:unknown}){
 if(!c.isSuperadmin)return forbid("Only the owner can add a company.");
 const name=str(input.name,"Company name",{max:120}),prefix=prefixOf(input.prefix);
 if(await prisma.company.findFirst({where:{OR:[{code:prefix.toLowerCase()},{documentPrefix:prefix}]}}))return bad("That prefix is already used.");
 const co=await prisma.$transaction(async tx=>{const x=await tx.company.create({data:{name,code:prefix.toLowerCase(),documentPrefix:prefix}});
  await tx.companyMember.create({data:{userId:c.userId,companyId:x.id,role:"owner",status:"active"}});
  await tx.leaveType.createMany({data:LEAVE_DEFAULTS.map(([n,d,u2])=>({companyId:x.id,name:n,daysPerYear:d,unlimited:u2}))});return x});
 return {id:co.id,name:co.name,prefix:co.documentPrefix}}

export async function companiesOverview(c:Ctx){
 if(!c.isSuperadmin)return forbid("Only the owner sees the group of companies.");
 const cos=await prisma.company.findMany({where:{isActive:true},orderBy:{createdAt:"asc"}});
 return Promise.all(cos.map(async co=>({id:co.id,name:co.name,prefix:co.documentPrefix,code:co.code,people:await prisma.companyMember.count({where:{companyId:co.id,status:"active"}}),openDeals:await prisma.deal.count({where:{companyId:co.id,stage:{notIn:["WON","LOST"]}}}),openLeads:await prisma.lead.count({where:{companyId:co.id,status:{not:"CONVERTED"}}})})))}

/** Active people in this company, used by every "assign to" dropdown. */
export async function people(c:Ctx){
 const ms=await prisma.companyMember.findMany({where:{companyId:c.companyId,status:"active"},include:{user:{select:{name:true,email:true,isSuperadmin:true}}},orderBy:{user:{name:"asc"}}});
 return ms.map(m=>({id:m.id,name:m.user.name,role:roleOf(m),isMe:m.id===c.memberId}))}

export async function listMembers(c:Ctx){
 needAdmin(c);const ms=await prisma.companyMember.findMany({where:{companyId:c.companyId},include:{user:{select:{name:true,email:true,isSuperadmin:true}}},orderBy:{createdAt:"asc"}});
 return ms.map(m=>({id:m.id,name:m.user.name,email:m.user.email,role:roleOf(m),status:m.status,isMe:m.id===c.memberId}))}

/** Owner or admin sets a person's role (admin, hr, employee) or status. The owner can never be changed here. */
export async function setMember(c:Ctx,input:{memberId:unknown;role?:unknown;status?:unknown}){
 needAdmin(c);const id=str(input.memberId,"Person");const t=await prisma.companyMember.findFirst({where:{id,companyId:c.companyId},include:{user:true}});if(!t)return missing("Person not found.");
 if(roleOf(t)==="owner")return forbid("The owner can only be changed by handing over ownership.");
 if(input.role!==undefined){if(t.id===c.memberId)return bad("You cannot change your own role.");const r=oneOf(input.role,["admin","hr","employee"] as const,"Role");
  await prisma.companyMember.update({where:{id:t.id},data:{role:r}});await audit(c,"role.change","CompanyMember",t.id,`${t.user.name}: ${roleOf(t)} -> ${r}`)}
 if(input.status!==undefined){const s=oneOf(input.status,["active","pending","disabled"] as const,"Status");if(t.id===c.memberId)return bad("You cannot change your own status.");
  await prisma.companyMember.update({where:{id:t.id},data:{status:s}});await audit(c,"member.status","CompanyMember",t.id,`${t.user.name}: ${s}`)}
 return {ok:true}}

/** "Make owner": the current owner hands everything over and becomes an admin. */
export async function transferOwnership(c:Ctx,input:{memberId:unknown}){
 if(!isOwner(c)||!c.isSuperadmin)return forbid("Only the owner can hand over ownership.");
 const t=await prisma.companyMember.findFirst({where:{id:str(input.memberId,"Person"),companyId:c.companyId,status:"active"},include:{user:true}});if(!t)return missing("Person not found.");if(t.userId===c.userId)return bad("You are already the owner.");
 await audit(c,"owner.handover","CompanyMember",t.id,`to ${t.user.name}`);
 await prisma.$transaction([prisma.user.update({where:{id:t.userId},data:{isSuperadmin:true}}),prisma.companyMember.update({where:{id:t.id},data:{role:"owner"}}),
  prisma.user.update({where:{id:c.userId},data:{isSuperadmin:false}}),prisma.companyMember.updateMany({where:{userId:c.userId,role:"owner"},data:{role:"admin"}})]);
 return {ok:true}}

// ---------------- passwords and devices ----------------
const ALPHA="ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
const tempPassword=()=>Array.from(randomBytes(10),b=>ALPHA[b%ALPHA.length]).join("");
/** Changing the password signs out every other device. Clears the "temporary password" flag. */
export async function changePassword(c:Ctx,token:string|undefined,input:{current:unknown;next:unknown}){
 const u=await prisma.user.findUniqueOrThrow({where:{id:c.userId}});const next=pwOf(input.next,"New password");
 if(!(await verifyPassword(typeof input.current==="string"?input.current:"",u.password)))return bad("Your current password is not right.");
 if(input.next===input.current)return bad("Choose a different password.");
 await prisma.user.update({where:{id:u.id},data:{password:await hashPassword(next),mustChangePassword:false}});
 await prisma.session.deleteMany({where:{userId:u.id,...(token?{tokenHash:{not:sha256(token)}}:{})}});await audit(c,"password.change","User",u.id);return {ok:true}}
/** Admin sets a temporary password (shown once). The person must replace it at first sign-in. */
export async function adminResetPassword(c:Ctx,input:{memberId:unknown}){
 needAdmin(c);const t=await prisma.companyMember.findFirst({where:{id:str(input.memberId,"Person"),companyId:c.companyId},include:{user:true}});if(!t)return missing("Person not found.");
 if(t.id===c.memberId)return bad("Use My account to change your own password.");if(roleOf(t)==="owner")return forbid("Only the owner can change the owner's password.");
 const temp=tempPassword();await prisma.user.update({where:{id:t.userId},data:{password:await hashPassword(temp),mustChangePassword:true,failedLogins:0,lockedUntil:null}});
 await prisma.session.deleteMany({where:{userId:t.userId}});await audit(c,"password.reset","User",t.userId,t.user.name);return {name:t.user.name,tempPassword:temp}}
export async function mySessions(c:Ctx,token:string|undefined){
 const cur=token?sha256(token):"";return (await prisma.session.findMany({where:{userId:c.userId,expiresAt:{gt:new Date()}},orderBy:{lastSeenAt:"desc"}})).map(s=>({id:s.id,device:s.userAgent??"Unknown device",lastSeen:s.lastSeenAt.toISOString(),current:s.tokenHash===cur}))}
export async function endSession(c:Ctx,input:{id:unknown}){await prisma.session.deleteMany({where:{id:str(input.id,"Session"),userId:c.userId}});return {ok:true}}

/** Role changes, sign-ins, deletes and settings changes (PDF activity log). Owner and admin only. */
export async function auditLog(c:Ctx){
 needAdmin(c);const n=await nameMap(c);
 return (await prisma.auditLog.findMany({where:{companyId:c.companyId},orderBy:{createdAt:"desc"},take:200})).map(a=>({id:a.id,at:a.createdAt.toISOString(),who:a.actorId?n[a.actorId]??"":"System",action:a.action,entity:a.entity,detail:a.detail??""}))}