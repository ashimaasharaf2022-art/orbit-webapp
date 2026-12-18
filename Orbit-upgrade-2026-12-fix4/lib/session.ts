import {cookies} from "next/headers";
import {prisma} from "./db";
import {AppError} from "./errors";
import {Ctx,normRole} from "./access";
import {newToken,sha256} from "./password";

export const COOKIE="orbit_session";
export const IDLE_MS=12*60*60*1000; // idle sign-out after 12 hours (PDF)

/** Database part: creates the session row and returns the raw token (only its hash is stored). */
export async function issueSession(userId:string,activeCompanyId:string|null,ua?:string){
 const token=newToken();await prisma.session.create({data:{tokenHash:sha256(token),userId,activeCompanyId,userAgent:ua?.slice(0,200),expiresAt:new Date(Date.now()+IDLE_MS)}});return token}
export async function setSessionCookie(token:string){(await cookies()).set(COOKIE,token,{httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production",path:"/",maxAge:IDLE_MS/1000})}
export async function destroySession(){const c=await cookies();const t=c.get(COOKIE)?.value;if(t)await prisma.session.deleteMany({where:{tokenHash:sha256(t)}});c.delete(COOKIE)}

/** Resolves the signed-in person AND the company they are currently working in. Every server action starts here. */
export async function ctxFromToken(token:string|undefined):Promise<Ctx|null>{
 if(!token)return null;
 const s=await prisma.session.findUnique({where:{tokenHash:sha256(token)},include:{user:true}});
 if(!s||s.expiresAt<new Date()||!s.user.isActive)return null;
 if(Date.now()-s.lastSeenAt.getTime()>60_000)await prisma.session.update({where:{id:s.id},data:{lastSeenAt:new Date(),expiresAt:new Date(Date.now()+IDLE_MS)}});
 let companyId=s.activeCompanyId;
 if(companyId){const co=await prisma.company.findFirst({where:{id:companyId,isActive:true}});if(!co)companyId=null}
 if(!companyId){const m=await prisma.companyMember.findFirst({where:{userId:s.userId,status:"active"},orderBy:{joinedAt:"asc"}});companyId=m?.companyId??null;
  if(!companyId&&s.user.isSuperadmin)companyId=(await prisma.company.findFirst({where:{isActive:true},orderBy:{createdAt:"asc"}}))?.id??null}
 if(!companyId)return null;
 let m=await prisma.companyMember.findUnique({where:{userId_companyId:{userId:s.userId,companyId}}});
 if(!m&&s.user.isSuperadmin)m=await prisma.companyMember.create({data:{userId:s.userId,companyId,role:"owner",status:"active"}});
 if(!m||m.status!=="active")return null;
 // Owner and superadmin are the same person. Nobody else can hold the owner role.
 return {userId:s.userId,memberId:m.id,companyId,role:s.user.isSuperadmin?"owner":(normRole(m.role)==="owner"?"admin":normRole(m.role)),name:s.user.name,isSuperadmin:s.user.isSuperadmin,mustChange:s.user.mustChangePassword}}
/** A person with a temporary password can do nothing except change it (PDF rule), unless the action says allowMustChange. */
export async function getCtx(opts:{allowMustChange?:boolean}={}):Promise<Ctx>{const c=await ctxFromToken((await cookies()).get(COOKIE)?.value);if(!c)throw new AppError("Please sign in again.","auth");if(c.mustChange&&!opts.allowMustChange)throw new AppError("Please change your temporary password first.","auth");return c}
export async function tokenOf(){return (await cookies()).get(COOKIE)?.value}
