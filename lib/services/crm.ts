import {prisma} from "../db";
import {bad,forbid,missing} from "../errors";
import {Ctx,isAdmin,needAdmin,member,nameMap,audit} from "../access";
import {dateStr,money,num,oneOf,optStr,str,toDate,ymd} from "../validate";

const STAGES=["PROSPECT","DEMO","PROPOSAL","NEGOTIATION","WON","LOST"] as const;
/** Lead or deal can be changed only by its owner, a manager or an admin. A record with no owner is open to everyone. */
export const canEditCrm=(c:Ctx,ownerId:string|null)=>!ownerId||ownerId===c.memberId||isAdmin(c);
const instByName=async(tx:typeof prisma,c:Ctx,name:string)=>(await tx.institution.upsert({where:{companyId_name:{companyId:c.companyId,name}},update:{},create:{companyId:c.companyId,name}}));

export async function listInstitutions(c:Ctx){
 const is=await prisma.institution.findMany({where:{companyId:c.companyId},include:{deals:true},orderBy:{name:"asc"}});
 return is.map(i=>({id:i.id,name:i.name,kind:i.kind,city:i.city??"",deals:i.deals.length,dealValue:i.deals.reduce((a,d)=>a+num(d.value),0)}))}
export async function createInstitution(c:Ctx,i:{name:unknown;kind?:unknown;city?:unknown}){
 const name=str(i.name,"Name",{max:150});if(await prisma.institution.findUnique({where:{companyId_name:{companyId:c.companyId,name}}}))return bad("That institution already exists.");
 const x=await prisma.institution.create({data:{companyId:c.companyId,name,kind:optStr(i.kind,"Type",40)??"School",city:optStr(i.city,"City",80)}});return {id:x.id}}
export async function deleteInstitution(c:Ctx,i:{id:unknown}){
 needAdmin(c,"Only admins delete CRM records.");const x=await prisma.institution.findFirst({where:{id:str(i.id,"Institution"),companyId:c.companyId}});if(!x)return missing();
 try{await prisma.institution.delete({where:{id:x.id}})}catch{return bad("This institution has deals or programmes. Remove those first.")}await audit(c,"institution.delete","Institution",x.id,x.name);return {ok:true}}
export async function listContacts(c:Ctx){return (await prisma.contact.findMany({where:{companyId:c.companyId},include:{institution:true},orderBy:{name:"asc"}})).map(x=>({id:x.id,name:x.name,title:x.title??"",phone:x.phone??"",email:x.email??"",institution:x.institution?.name??""}))}
export async function createContact(c:Ctx,i:{name:unknown;institutionId?:unknown;title?:unknown;phone?:unknown;email?:unknown}){
 let institutionId:string|null=null;if(i.institutionId){const x=await prisma.institution.findFirst({where:{id:str(i.institutionId,"Institution"),companyId:c.companyId}});if(!x)return bad("Pick an institution.");institutionId=x.id}
 const x=await prisma.contact.create({data:{companyId:c.companyId,name:str(i.name,"Name",{max:120}),institutionId,title:optStr(i.title,"Title",80),phone:optStr(i.phone,"Phone",30),email:optStr(i.email,"Email",120)}});return {id:x.id}}
export async function deleteContact(c:Ctx,i:{id:unknown}){needAdmin(c,"Only admins delete CRM records.");const r=await prisma.contact.deleteMany({where:{id:str(i.id,"Contact"),companyId:c.companyId}});if(!r.count)return missing();await audit(c,"contact.delete","Contact",String(i.id));return {ok:true}}

export async function listLeads(c:Ctx){const n=await nameMap(c);return (await prisma.lead.findMany({where:{companyId:c.companyId},orderBy:{createdAt:"desc"}})).map(l=>({id:l.id,contactName:l.contactName,institutionName:l.institutionName,source:l.source,status:l.status,ownerId:l.ownerId,ownerName:l.ownerId?n[l.ownerId]:"",canEdit:canEditCrm(c,l.ownerId)}))}
export async function createLead(c:Ctx,i:{contactName:unknown;institutionName:unknown;source?:unknown}){
 const l=await prisma.lead.create({data:{companyId:c.companyId,contactName:str(i.contactName,"Contact",{max:120}),institutionName:str(i.institutionName,"Institution",{max:150}),source:optStr(i.source,"Source",40)??"Website",ownerId:c.memberId}});return {id:l.id}}
async function ownLead(c:Ctx,id:unknown){const l=await prisma.lead.findFirst({where:{id:str(id,"Lead"),companyId:c.companyId}});if(!l)return missing("Lead not found.");if(!canEditCrm(c,l.ownerId))return forbid("Only the lead owner, a manager or an admin can change this lead.");return l}
export async function markLeadContacted(c:Ctx,i:{id:unknown}){const l=await ownLead(c,i.id);if(l.status!=="NEW")return bad("Only a new lead can be marked contacted.");await prisma.lead.update({where:{id:l.id},data:{status:"CONTACTED"}});return {ok:true}}
/** Convert = institution + contact + deal in one transaction. */
export async function convertLead(c:Ctx,i:{id:unknown}){
 const l=await ownLead(c,i.id);if(l.status==="CONVERTED")return bad("This lead is already converted.");
 return prisma.$transaction(async tx=>{const inst=await tx.institution.upsert({where:{companyId_name:{companyId:c.companyId,name:l.institutionName}},update:{},create:{companyId:c.companyId,name:l.institutionName}});
  await tx.contact.create({data:{companyId:c.companyId,institutionId:inst.id,name:l.contactName}});
  const d=await tx.deal.create({data:{companyId:c.companyId,name:`${l.institutionName}: new deal`,institutionId:inst.id,ownerId:l.ownerId??c.memberId}});
  await tx.lead.update({where:{id:l.id},data:{status:"CONVERTED",convertedDealId:d.id}});return {dealId:d.id}})}
export async function deleteLead(c:Ctx,i:{id:unknown}){needAdmin(c,"Only admins delete CRM records.");const r=await prisma.lead.deleteMany({where:{id:str(i.id,"Lead"),companyId:c.companyId}});if(!r.count)return missing();await audit(c,"lead.delete","Lead",String(i.id));return {ok:true}}

export async function listDeals(c:Ctx){const n=await nameMap(c);return (await prisma.deal.findMany({where:{companyId:c.companyId},include:{institution:true},orderBy:{createdAt:"desc"}})).map(d=>({id:d.id,name:d.name,institution:d.institution.name,value:num(d.value),stage:d.stage,ownerId:d.ownerId,ownerName:d.ownerId?n[d.ownerId]:"",canEdit:canEditCrm(c,d.ownerId)}))}
export async function createDeal(c:Ctx,i:{name:unknown;institutionName:unknown;value?:unknown}){
 const name=str(i.name,"Deal name",{max:150}),inst=str(i.institutionName,"Institution",{max:150}),value=i.value===undefined||i.value===""?0:money(i.value,"Value",true);
 const d=await prisma.$transaction(async tx=>{const x=await instByName(tx as typeof prisma,c,inst);return tx.deal.create({data:{companyId:c.companyId,name,institutionId:x.id,value,ownerId:c.memberId}})});return {id:d.id}}
export async function moveDeal(c:Ctx,i:{id:unknown;stage:unknown}){
 const d=await prisma.deal.findFirst({where:{id:str(i.id,"Deal"),companyId:c.companyId}});if(!d)return missing("Deal not found.");
 if(!canEditCrm(c,d.ownerId))return forbid("Only the deal owner, a manager or an admin can move this deal.");
 const s=oneOf(i.stage,STAGES,"Stage");await prisma.deal.update({where:{id:d.id},data:{stage:s}});return {stage:s}}
export async function deleteDeal(c:Ctx,i:{id:unknown}){needAdmin(c,"Only admins delete CRM records.");const r=await prisma.deal.deleteMany({where:{id:str(i.id,"Deal"),companyId:c.companyId}});if(!r.count)return missing();await audit(c,"deal.delete","Deal",String(i.id));return {ok:true}}

export async function listFollowUps(c:Ctx){const n=await nameMap(c);return (await prisma.followUp.findMany({where:{companyId:c.companyId},orderBy:{dueDate:"asc"}})).map(f=>({id:f.id,kind:f.kind,what:f.what,dueDate:ymd(f.dueDate),done:!!f.doneAt,forId:f.forMemberId,forName:n[f.forMemberId]??"",canTick:f.forMemberId===c.memberId||isAdmin(c)}))}
export async function createFollowUp(c:Ctx,i:{what:unknown;kind?:unknown;forMemberId:unknown;dueDate:unknown}){
 const m=await member(c,i.forMemberId as string);const f=await prisma.followUp.create({data:{companyId:c.companyId,what:str(i.what,"What",{max:200}),kind:oneOf(String(i.kind??"CALL").toUpperCase(),["CALL","VISIT","MEETING","TASK"] as const,"Type"),forMemberId:m.id,createdById:c.memberId,dueDate:toDate(dateStr(i.dueDate,"Due date"))}});return {id:f.id}}
/** Ticked by the person it is for, a manager or an admin. */
export async function tickFollowUp(c:Ctx,i:{id:unknown;done:unknown}){
 const f=await prisma.followUp.findFirst({where:{id:str(i.id,"Follow-up"),companyId:c.companyId}});if(!f)return missing();if(f.forMemberId!==c.memberId&&!isAdmin(c))return forbid("Only the person it is for, a manager or an admin can tick this.");
 await prisma.followUp.update({where:{id:f.id},data:{doneAt:i.done?new Date():null}});return {ok:true}}

// ---------------- sales commission: 5% of the GST-free share of cash received ----------------
const r2=(n:number)=>Math.round(n*100)/100;
export async function commissionMonth(c:Ctx,i:{year?:unknown;month?:unknown}={}){
 needAdmin(c);const now=new Date(),y=i.year?Number(i.year):now.getUTCFullYear(),m=i.month?Number(i.month):now.getUTCMonth()+1;const n=await nameMap(c);
 const st=await prisma.commissionStatement.findUnique({where:{companyId_year_month:{companyId:c.companyId,year:y,month:m}},include:{commissionLines:{orderBy:{createdAt:"asc"}}}});
 return {year:y,month:m,status:st?.status??"DRAFT",lines:(st?.commissionLines??[]).map(l=>({id:l.id,ownerName:n[l.dealOwnerId]??"",invoiceRef:l.invoiceRef,cash:num(l.cashReceived),base:num(l.baseAmount),commission:num(l.commission)}))}}
export async function addCommissionLine(c:Ctx,i:{year?:unknown;month?:unknown;dealOwnerId:unknown;invoiceRef:unknown;cashReceived:unknown}){
 needAdmin(c);const now=new Date(),y=i.year?Number(i.year):now.getUTCFullYear(),m=i.month?Number(i.month):now.getUTCMonth()+1;const o=await member(c,i.dealOwnerId as string),cash=money(i.cashReceived,"Cash received");
 const st=await prisma.commissionStatement.upsert({where:{companyId_year_month:{companyId:c.companyId,year:y,month:m}},update:{},create:{companyId:c.companyId,year:y,month:m}});if(st.status!=="DRAFT")return bad("This statement is already prepared.");
 const base=r2(cash/1.18);await prisma.commissionLine.create({data:{companyId:c.companyId,statementId:st.id,dealOwnerId:o.id,invoiceRef:str(i.invoiceRef,"Invoice",{max:60}),cashReceived:cash,baseAmount:base,commission:r2(base*0.05)}});return {ok:true}}
export async function prepareCommission(c:Ctx,i:{year:unknown;month:unknown}){
 needAdmin(c);const st=await prisma.commissionStatement.findUnique({where:{companyId_year_month:{companyId:c.companyId,year:Number(i.year),month:Number(i.month)}},include:{commissionLines:true}});
 if(!st||!st.commissionLines.length)return bad("Add at least one payment first.");if(st.status!=="DRAFT")return bad("Already prepared.");
 await prisma.commissionStatement.update({where:{id:st.id},data:{status:"PREPARED",preparedById:c.memberId,preparedAt:new Date()}});return {ok:true}}
export async function approveCommission(c:Ctx,i:{year:unknown;month:unknown}){
 needAdmin(c);const st=await prisma.commissionStatement.findUnique({where:{companyId_year_month:{companyId:c.companyId,year:Number(i.year),month:Number(i.month)}}});
 if(!st||st.status!=="PREPARED")return bad("Prepare the statement first.");await prisma.commissionStatement.update({where:{id:st.id},data:{status:"APPROVED",approvedById:c.memberId,approvedAt:new Date()}});return {ok:true}}
