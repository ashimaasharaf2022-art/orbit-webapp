import {forbid} from "./errors";
import {prisma} from "./db";
export type Role="owner"|"admin"|"hr"|"employee";
export type Ctx={userId:string;memberId:string;companyId:string;role:Role;name:string;isSuperadmin:boolean;mustChange:boolean};
export const ROLES:readonly Role[]=["owner","admin","hr","employee"];
export const normRole = (r: string): Role => {
  const normalized = String(r ?? "").trim().toLowerCase().replace(/\s+/g, "");

  if (normalized === "superadmin" || normalized === "owner") return "owner";
  if (normalized === "manager" || normalized === "admin") return "admin";

  if ((ROLES as readonly string[]).includes(normalized)) {
    return normalized as Role;
  }

  return "employee";
};
/** Admin / Manager level and above. */
export const isAdmin=(c:Ctx)=>c.role==="owner"||c.role==="admin";
export const isOwner=(c:Ctx)=>c.role==="owner";
export const needAdmin=(c:Ctx,m="Only an admin can do this.")=>{if(!isAdmin(c))forbid(m)};
export const needNotEmployee=(c:Ctx,m="Employees cannot do this.")=>{if(c.role==="employee")forbid(m)};
/** Confirms a member id really belongs to the caller's company. Stops "change the id in the request" attacks. */
export async function member(c:Ctx,id:string|null|undefined){
 if(!id)return forbid("Pick a person.");const m=await prisma.companyMember.findFirst({where:{id,companyId:c.companyId,status:"active"},include:{user:{select:{name:true}}}});
 if(!m)return forbid("That person is not in this company.");return m}
export const memberName=async(c:Ctx,id:string|null)=>id?(await prisma.companyMember.findFirst({where:{id,companyId:c.companyId},include:{user:{select:{name:true}}}}))?.user.name??"":"";
/** id -> name for every active member of the company. */
export async function nameMap(c:Ctx):Promise<Record<string,string>>{
 const ms=await prisma.companyMember.findMany({where:{companyId:c.companyId},include:{user:{select:{name:true}}}});return Object.fromEntries(ms.map(m=>[m.id,m.user.name]))}
export async function audit(c:Ctx,action:string,entity:string,entityId?:string,detail?:string){
 await prisma.auditLog.create({data:{companyId:c.companyId,actorId:c.memberId,action,entity,entityId,detail}})}
