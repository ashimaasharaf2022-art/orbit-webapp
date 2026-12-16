import {Prisma} from "@prisma/client";
import {prisma} from "../db";
import {bad,forbid,missing} from "../errors";
import {Ctx,isAdmin,needAdmin,member,nameMap,audit} from "../access";
import {dateStr,money,num,oneOf,optStr,str,toDate,ymd,todayStr} from "../validate";
import {createInboxNotification} from "./notifications";

/*
 * CRM service. Visibility rule (unchanged from the original web app): every active member of a company can
 * view its CRM records. Changing a lead, deal or institution needs ownership, Admin/Manager or Owner.
 * Deleting CRM records and reassigning owners is Admin/Manager or Owner only.
 * The lead lifecycle, activity log, stage history and reports were added from the CRM mobile app.
 */

export const STAGES=["PROSPECT","DEMO","PROPOSAL","NEGOTIATION","WON","LOST"] as const;
export const LEAD_STATUSES=["NEW","CONTACTED","QUALIFIED","UNQUALIFIED","QUOTATION_GIVEN","CONVERTED","LOST"] as const;
export const LEAD_TYPES=["College","School","Company","Group","Individual"] as const;
export const LEAD_SOURCES=["Website","Referral","Campaign","Cold call","Event","Onsite visit","Social media","Other"] as const;
export const INSTITUTION_STATUSES=["NEW","IN_PROGRESS","ACTIVE","INACTIVE"] as const;
export const ACTIVITY_KINDS=["CALL","MEETING","EMAIL","VISIT","WHATSAPP","NOTE"] as const;
export const PRIORITIES=["HIGH","MEDIUM","LOW"] as const;
const FOLLOW_KINDS=["CALL","VISIT","MEETING","TASK"] as const;
const CLOSED=new Set(["WON","LOST"]);
type Tx=Prisma.TransactionClient;

/** Lead, deal or institution can be changed only by its owner, a manager or an admin. A record with no owner is open to everyone. */
export const canEditCrm=(c:Ctx,ownerId:string|null)=>!ownerId||ownerId===c.memberId||isAdmin(c);
const digits=(v:string|null|undefined)=>(v??"").replace(/\D/g,"");
/** Compares phone numbers by their last 10 digits so "+91 98470 12345" and "98470-12345" match. */
const samePhone=(a:string,b:string)=>a.length>=6&&b.length>=6&&(a===b||(a.length>=10&&b.length>=10&&a.slice(-10)===b.slice(-10)));
const optEmail=(v:unknown):string|null=>{const s=optStr(v,"Email",120);if(s&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))return bad("Enter a valid email address.");return s?s.toLowerCase():null};
const optPhone=(v:unknown):string|null=>{const s=optStr(v,"Phone",30);if(s&&digits(s).length<6)return bad("Enter a valid phone number.");return s};
const optDate=(v:unknown,label:string)=>v===undefined||v===null||v===""?null:toDate(dateStr(v,label));
const has=(o:object,k:string)=>Object.prototype.hasOwnProperty.call(o,k);

async function instByName(tx:Tx,c:Ctx,name:string){
 const found=await tx.institution.findFirst({where:{companyId:c.companyId,name:{equals:name,mode:"insensitive"}}});
 return found??tx.institution.create({data:{companyId:c.companyId,name,ownerId:c.memberId}})}
async function optMember(c:Ctx,id:unknown){return id?(await member(c,String(id))).id:null}
async function recordStage(tx:Tx,c:Ctx,dealId:string,from:(typeof STAGES)[number]|null,to:(typeof STAGES)[number]){
 await tx.dealStageChange.create({data:{companyId:c.companyId,dealId,fromStage:from,toStage:to,changedById:c.memberId}})}

/** Duplicate contact check (email or the digits of the phone number), as in the CRM mobile app. */
async function assertNoDuplicateContact(c:Ctx,email:string|null,phone:string|null,ignoreId?:string){
 if(email){const d=await prisma.contact.findFirst({where:{companyId:c.companyId,email:{equals:email,mode:"insensitive"},...(ignoreId?{id:{not:ignoreId}}:{})}});if(d)return bad(`A contact with email ${email} already exists (${d.name}).`)}
 const p=digits(phone);if(p){const all=await prisma.contact.findMany({where:{companyId:c.companyId,phone:{not:null},...(ignoreId?{id:{not:ignoreId}}:{})},select:{name:true,phone:true}});
  const d=all.find(x=>samePhone(digits(x.phone),p));if(d)return bad(`A contact with this phone number already exists (${d.name}).`)}}

// ---------------- institutions ----------------
export async function listInstitutions(c:Ctx){
 const [is,n]=await Promise.all([prisma.institution.findMany({where:{companyId:c.companyId},include:{deals:{select:{value:true,stage:true}},_count:{select:{contacts:true,leads:true}}},orderBy:{name:"asc"}}),nameMap(c)]);
 return is.map(i=>({id:i.id,name:i.name,kind:i.kind,city:i.city??"",address:i.address??"",status:i.status,phone:i.phone??"",email:i.email??"",website:i.website??"",notes:i.notes??"",
  ownerId:i.ownerId,ownerName:i.ownerId?n[i.ownerId]??"":"",contacts:i._count.contacts,leads:i._count.leads,deals:i.deals.length,
  dealValue:i.deals.reduce((a,d)=>a+num(d.value),0),wonValue:i.deals.filter(d=>d.stage==="WON").reduce((a,d)=>a+num(d.value),0),canEdit:canEditCrm(c,i.ownerId)}))}
type InstIn={name?:unknown;kind?:unknown;city?:unknown;address?:unknown;status?:unknown;phone?:unknown;email?:unknown;website?:unknown;notes?:unknown;ownerId?:unknown};
function instData(i:InstIn){
 const d:Prisma.InstitutionUncheckedUpdateInput={};
 if(has(i,"kind"))d.kind=optStr(i.kind,"Type",40)??"School";
 if(has(i,"city"))d.city=optStr(i.city,"City",80);
 if(has(i,"address"))d.address=optStr(i.address,"Address",300);
 if(has(i,"status")&&i.status)d.status=oneOf(i.status,INSTITUTION_STATUSES,"Status");
 if(has(i,"phone"))d.phone=optPhone(i.phone);
 if(has(i,"email"))d.email=optEmail(i.email);
 if(has(i,"website"))d.website=optStr(i.website,"Website",200);
 if(has(i,"notes"))d.notes=optStr(i.notes,"Notes",2000);
 return d}
export async function createInstitution(c:Ctx,i:InstIn){
 const name=str(i.name,"Name",{max:150});
 if(await prisma.institution.findFirst({where:{companyId:c.companyId,name:{equals:name,mode:"insensitive"}}}))return bad(`An institution named "${name}" already exists.`);
 const ownerId=i.ownerId&&isAdmin(c)?await optMember(c,i.ownerId):c.memberId;
 const x=await prisma.institution.create({data:{...(instData(i) as Prisma.InstitutionUncheckedCreateInput),companyId:c.companyId,name,ownerId}});return {id:x.id}}
export async function updateInstitution(c:Ctx,i:InstIn&{id:unknown}){
 const x=await prisma.institution.findFirst({where:{id:str(i.id,"Institution"),companyId:c.companyId}});if(!x)return missing("Institution not found.");
 if(!canEditCrm(c,x.ownerId))return forbid("Only the account owner, a manager or an admin can change this institution.");
 const data=instData(i);
 if(has(i,"name")){const name=str(i.name,"Name",{max:150});if(await prisma.institution.findFirst({where:{companyId:c.companyId,id:{not:x.id},name:{equals:name,mode:"insensitive"}}}))return bad(`An institution named "${name}" already exists.`);data.name=name}
 if(has(i,"ownerId")&&(i.ownerId||null)!==x.ownerId){needAdmin(c,"Only an admin can reassign an institution.");data.ownerId=await optMember(c,i.ownerId)}
 await prisma.institution.update({where:{id:x.id},data});await audit(c,"institution.update","Institution",x.id,x.name);return {ok:true}}
export async function deleteInstitution(c:Ctx,i:{id:unknown}){
 needAdmin(c,"Only admins delete CRM records.");const x=await prisma.institution.findFirst({where:{id:str(i.id,"Institution"),companyId:c.companyId}});if(!x)return missing();
 try{await prisma.institution.delete({where:{id:x.id}})}catch{return bad("This institution has deals or programmes. Remove those first.")}await audit(c,"institution.delete","Institution",x.id,x.name);return {ok:true}}
/** Account view: everything the CRM knows about one institution. */
export async function institutionDetail(c:Ctx,i:{id:unknown}){
 const x=await prisma.institution.findFirst({where:{id:str(i.id,"Institution"),companyId:c.companyId},include:{
  contacts:{orderBy:{name:"asc"}},deals:{orderBy:{createdAt:"desc"}},leads:{orderBy:{createdAt:"desc"}},
  followUps:{where:{doneAt:null},orderBy:{dueDate:"asc"}}}});
 if(!x)return missing("Institution not found.");const n=await nameMap(c);
 // Activity logged on the account itself, or on any of its leads and deals (e.g. contact attempts made before conversion).
 const crmActivities=await prisma.crmActivity.findMany({where:{companyId:c.companyId,OR:[{institutionId:x.id},{lead:{institutionId:x.id}},{deal:{institutionId:x.id}}]},orderBy:{occurredAt:"desc"},take:50});
 return {id:x.id,name:x.name,kind:x.kind,status:x.status,city:x.city??"",address:x.address??"",phone:x.phone??"",email:x.email??"",website:x.website??"",notes:x.notes??"",ownerName:x.ownerId?n[x.ownerId]??"":"",canEdit:canEditCrm(c,x.ownerId),
  contacts:x.contacts.map(k=>({id:k.id,name:k.name,title:k.title??"",phone:k.phone??"",email:k.email??""})),
  deals:x.deals.map(d=>({id:d.id,name:d.name,stage:d.stage,value:num(d.value),ownerName:d.ownerId?n[d.ownerId]??"":""})),
  leads:x.leads.map(l=>({id:l.id,contactName:l.contactName,status:l.status,createdAt:ymd(l.createdAt)})),
  activities:crmActivities.map(a=>({id:a.id,kind:a.kind,summary:a.summary,outcome:a.outcome??"",occurredAt:a.occurredAt.toISOString(),byName:a.createdById?n[a.createdById]??"":""})),
  followUps:x.followUps.map(f=>({id:f.id,what:f.what,dueDate:ymd(f.dueDate),forName:n[f.forMemberId]??""}))}}

// ---------------- contacts ----------------
export async function listContacts(c:Ctx){return (await prisma.contact.findMany({where:{companyId:c.companyId},include:{institution:true},orderBy:{name:"asc"}})).map(x=>({id:x.id,name:x.name,title:x.title??"",phone:x.phone??"",email:x.email??"",notes:x.notes??"",institutionId:x.institutionId??"",institution:x.institution?.name??"",canEdit:canEditCrm(c,x.institution?.ownerId??null)}))}
type ContactIn={name?:unknown;institutionId?:unknown;title?:unknown;phone?:unknown;email?:unknown;notes?:unknown};
async function contactInst(c:Ctx,v:unknown){if(!v)return null;const x=await prisma.institution.findFirst({where:{id:str(v,"Institution"),companyId:c.companyId}});if(!x)return bad("Pick an institution.");return x.id}
export async function createContact(c:Ctx,i:ContactIn){
 const email=optEmail(i.email),phone=optPhone(i.phone);await assertNoDuplicateContact(c,email,phone);
 const x=await prisma.contact.create({data:{companyId:c.companyId,name:str(i.name,"Name",{max:120}),institutionId:await contactInst(c,i.institutionId),title:optStr(i.title,"Title",80),phone,email,notes:optStr(i.notes,"Notes",2000)}});return {id:x.id}}
export async function updateContact(c:Ctx,i:ContactIn&{id:unknown}){
 const x=await prisma.contact.findFirst({where:{id:str(i.id,"Contact"),companyId:c.companyId},include:{institution:true}});if(!x)return missing("Contact not found.");
 if(!canEditCrm(c,x.institution?.ownerId??null))return forbid("Only the account owner, a manager or an admin can change this contact.");
 const data:Prisma.ContactUncheckedUpdateInput={};
 if(has(i,"name"))data.name=str(i.name,"Name",{max:120});
 if(has(i,"title"))data.title=optStr(i.title,"Title",80);
 if(has(i,"notes"))data.notes=optStr(i.notes,"Notes",2000);
 if(has(i,"institutionId"))data.institutionId=await contactInst(c,i.institutionId);
 const email=has(i,"email")?optEmail(i.email):x.email,phone=has(i,"phone")?optPhone(i.phone):x.phone;await assertNoDuplicateContact(c,email,phone,x.id);data.email=email;data.phone=phone;
 await prisma.contact.update({where:{id:x.id},data});return {ok:true}}
export async function deleteContact(c:Ctx,i:{id:unknown}){needAdmin(c,"Only admins delete CRM records.");const r=await prisma.contact.deleteMany({where:{id:str(i.id,"Contact"),companyId:c.companyId}});if(!r.count)return missing();await audit(c,"contact.delete","Contact",String(i.id));return {ok:true}}

// ---------------- leads ----------------
export async function listLeads(c:Ctx){
 const n=await nameMap(c);const today=todayStr();
 return (await prisma.lead.findMany({where:{companyId:c.companyId},include:{convertedDeal:{select:{id:true,name:true,stage:true,value:true}}},orderBy:{createdAt:"desc"}})).map(l=>({
  id:l.id,contactName:l.contactName,institutionName:l.institutionName,source:l.source,status:l.status,leadType:l.leadType,contactRole:l.contactRole??"",phone:l.phone??"",email:l.email??"",
  interestedServices:l.interestedServices??"",notes:l.notes??"",nextFollowUp:ymd(l.nextFollowUp),followUpOverdue:!!l.nextFollowUp&&ymd(l.nextFollowUp)<today&&!["CONVERTED","LOST","UNQUALIFIED"].includes(l.status),
  lostReason:l.lostReason??"",createdAt:ymd(l.createdAt),ownerId:l.ownerId,ownerName:l.ownerId?n[l.ownerId]??"":"",
  deal:l.convertedDeal?{id:l.convertedDeal.id,name:l.convertedDeal.name,stage:l.convertedDeal.stage,value:num(l.convertedDeal.value)}:null,canEdit:canEditCrm(c,l.ownerId)}))}
type LeadIn={contactName?:unknown;institutionName?:unknown;source?:unknown;leadType?:unknown;contactRole?:unknown;phone?:unknown;email?:unknown;interestedServices?:unknown;notes?:unknown;nextFollowUp?:unknown;ownerId?:unknown};
function leadData(i:LeadIn){
 const d:Prisma.LeadUncheckedUpdateInput={};
 if(has(i,"contactName"))d.contactName=str(i.contactName,"Contact",{max:120});
 if(has(i,"institutionName"))d.institutionName=str(i.institutionName,"Lead name",{max:150});
 if(has(i,"source"))d.source=optStr(i.source,"Source",40)??"Website";
 if(has(i,"leadType")&&i.leadType)d.leadType=oneOf(i.leadType,LEAD_TYPES,"Type");
 if(has(i,"contactRole"))d.contactRole=optStr(i.contactRole,"Contact role",60);
 if(has(i,"phone"))d.phone=optPhone(i.phone);
 if(has(i,"email"))d.email=optEmail(i.email);
 if(has(i,"interestedServices"))d.interestedServices=optStr(i.interestedServices,"Interested services",500);
 if(has(i,"notes"))d.notes=optStr(i.notes,"Notes",2000);
 if(has(i,"nextFollowUp"))d.nextFollowUp=optDate(i.nextFollowUp,"Next follow-up");
 return d}
export async function createLead(c:Ctx,i:LeadIn){
 const data=leadData({source:"Website",...i});if(!data.contactName)return bad("Contact is required.");if(!data.institutionName)return bad("Lead name is required.");
 const ownerId=i.ownerId&&isAdmin(c)?await optMember(c,i.ownerId):c.memberId;
 const l=await prisma.lead.create({data:{...(data as Prisma.LeadUncheckedCreateInput),companyId:c.companyId,ownerId}});
 if(ownerId&&ownerId!==c.memberId)await createInboxNotification(prisma,{companyId:c.companyId,memberId:ownerId,type:"LEAD_ASSIGNED",title:"Lead assigned to you",message:`${l.institutionName} (${l.contactName})`,target:"leads",entityId:l.id,dedupeKey:`lead-owner:${l.id}:${ownerId}`});
 return {id:l.id}}
async function ownLead(c:Ctx,id:unknown){const l=await prisma.lead.findFirst({where:{id:str(id,"Lead"),companyId:c.companyId}});if(!l)return missing("Lead not found.");if(!canEditCrm(c,l.ownerId))return forbid("Only the lead owner, a manager or an admin can change this lead.");return l}
export async function updateLead(c:Ctx,i:LeadIn&{id:unknown}){
 const l=await ownLead(c,i.id);const data=leadData(i);
 if(has(i,"ownerId")&&(i.ownerId||null)!==l.ownerId){needAdmin(c,"Only an admin can reassign a lead.");data.ownerId=await optMember(c,i.ownerId);
  if(data.ownerId)await createInboxNotification(prisma,{companyId:c.companyId,memberId:data.ownerId as string,type:"LEAD_ASSIGNED",title:"Lead assigned to you",message:`${l.institutionName} (${l.contactName})`,target:"leads",entityId:l.id,dedupeKey:`lead-owner:${l.id}:${data.ownerId}`})}
 await prisma.lead.update({where:{id:l.id},data});return {ok:true}}
export async function markLeadContacted(c:Ctx,i:{id:unknown}){const l=await ownLead(c,i.id);if(l.status!=="NEW")return bad("Only a new lead can be marked contacted.");await prisma.lead.update({where:{id:l.id},data:{status:"CONTACTED"}});return {ok:true}}
/** Records the result of a contact attempt (mobile app: "Record contact result"). Successful contact moves a NEW lead to CONTACTED. */
export async function recordLeadContact(c:Ctx,i:{id:unknown;kind?:unknown;successful:unknown;note?:unknown}){
 const l=await ownLead(c,i.id);if(["CONVERTED","LOST"].includes(l.status))return bad("This lead is already closed.");
 const ok=i.successful===true||i.successful==="true";const kind=oneOf(String(i.kind??"CALL").toUpperCase(),ACTIVITY_KINDS,"Contact method");
 await prisma.$transaction(async tx=>{
  await tx.crmActivity.create({data:{companyId:c.companyId,createdById:c.memberId,leadId:l.id,institutionId:l.institutionId,kind,summary:`Contacted ${l.contactName}`,outcome:(ok?"Successful contact":"Unsuccessful — follow-up required")+(i.note?`. ${optStr(i.note,"Note",500)}`:"")}});
  // Close the earliest open follow-up for this lead that belongs to the caller (or any, for admins).
  const f=await tx.followUp.findFirst({where:{companyId:c.companyId,leadId:l.id,doneAt:null,...(isAdmin(c)?{}:{forMemberId:c.memberId})},orderBy:{dueDate:"asc"}});
  if(f)await tx.followUp.update({where:{id:f.id},data:{doneAt:new Date()}});
  await tx.lead.update({where:{id:l.id},data:{nextFollowUp:null,...(ok&&l.status==="NEW"?{status:"CONTACTED"}:{})}})});
 return {successful:ok}}
/** Qualify / disqualify a lead after the first conversation. */
export async function setLeadQualification(c:Ctx,i:{id:unknown;qualified:unknown;reason?:unknown}){
 const l=await ownLead(c,i.id);if(!["NEW","CONTACTED","QUALIFIED","UNQUALIFIED"].includes(l.status))return bad("Qualification can only change before a quotation is given.");
 const q=i.qualified===true||i.qualified==="true";
 await prisma.lead.update({where:{id:l.id},data:{status:q?"QUALIFIED":"UNQUALIFIED",lostReason:q?null:optStr(i.reason,"Reason",300)}});return {ok:true}}
/** A quotation creates (or updates) the linked deal in the Proposal stage. */
export async function recordQuotation(c:Ctx,i:{id:unknown;value:unknown;dealName?:unknown;expectedClose?:unknown}){
 const l=await ownLead(c,i.id);if(["CONVERTED","LOST"].includes(l.status))return bad("This lead is already closed.");
 const value=money(i.value,"Quotation value",true),expectedClose=optDate(i.expectedClose,"Expected close");
 return prisma.$transaction(async tx=>{
  const inst=l.institutionId?{id:l.institutionId}:await instByName(tx,c,l.institutionName);
  let dealId=l.convertedDealId;
  if(dealId){const d=await tx.deal.findUnique({where:{id:dealId}});if(d){await tx.deal.update({where:{id:d.id},data:{value,expectedClose,...(d.stage!=="PROPOSAL"?{stage:"PROPOSAL"}:{})}});if(d.stage!=="PROPOSAL")await recordStage(tx,c,d.id,d.stage,"PROPOSAL")}else dealId=null}
  if(!dealId){const d=await tx.deal.create({data:{companyId:c.companyId,name:optStr(i.dealName,"Deal name",150)??`${l.institutionName}: quotation`,institutionId:inst.id,ownerId:l.ownerId??c.memberId,value,stage:"PROPOSAL",expectedClose}});await recordStage(tx,c,d.id,null,"PROPOSAL");dealId=d.id}
  await tx.lead.update({where:{id:l.id},data:{status:"QUOTATION_GIVEN",convertedDealId:dealId,institutionId:inst.id}});
  await tx.crmActivity.create({data:{companyId:c.companyId,createdById:c.memberId,leadId:l.id,dealId,institutionId:inst.id,kind:"NOTE",summary:`Quotation recorded`,outcome:`Value ₹${value.toLocaleString("en-IN")}`}});
  return {dealId}})}
/** Convert = institution + contact + deal. If a quotation deal exists it is marked Won; otherwise a new Prospect deal is opened (original behaviour). */
export async function convertLead(c:Ctx,i:{id:unknown}){
 const l=await ownLead(c,i.id);if(l.status==="CONVERTED")return bad("This lead is already converted.");if(l.status==="LOST")return bad("Reopen this lost lead before converting it.");
 return prisma.$transaction(async tx=>{
  const inst=l.institutionId?{id:l.institutionId}:await instByName(tx,c,l.institutionName);
  const existingContact=await tx.contact.findFirst({where:{companyId:c.companyId,OR:[...(l.email?[{email:{equals:l.email,mode:"insensitive" as const}}]:[]),{name:l.contactName,institutionId:inst.id}]}});
  const contact=existingContact??await tx.contact.create({data:{companyId:c.companyId,institutionId:inst.id,name:l.contactName,title:l.contactRole,phone:l.phone,email:l.email}});
  let dealId=l.convertedDealId;const d=dealId?await tx.deal.findUnique({where:{id:dealId}}):null;
  if(d){if(d.stage!=="WON"){await tx.deal.update({where:{id:d.id},data:{stage:"WON",closedAt:new Date(),contactId:d.contactId??contact.id}});await recordStage(tx,c,d.id,d.stage,"WON")}}
  else{const nd=await tx.deal.create({data:{companyId:c.companyId,name:`${l.institutionName}: new deal`,institutionId:inst.id,contactId:contact.id,ownerId:l.ownerId??c.memberId}});await recordStage(tx,c,nd.id,null,"PROSPECT");dealId=nd.id}
  await tx.lead.update({where:{id:l.id},data:{status:"CONVERTED",convertedDealId:dealId,institutionId:inst.id,convertedAt:new Date(),nextFollowUp:null}});
  return {dealId}})}
export async function markLeadLost(c:Ctx,i:{id:unknown;reason:unknown}){
 const l=await ownLead(c,i.id);if(["CONVERTED","LOST"].includes(l.status))return bad("This lead is already closed.");const reason=str(i.reason,"Reason",{max:300});
 await prisma.$transaction(async tx=>{
  await tx.lead.update({where:{id:l.id},data:{status:"LOST",lostReason:reason,nextFollowUp:null}});
  if(l.convertedDealId){const d=await tx.deal.findUnique({where:{id:l.convertedDealId}});if(d&&!CLOSED.has(d.stage)){await tx.deal.update({where:{id:d.id},data:{stage:"LOST",lostReason:reason,closedAt:new Date()}});await recordStage(tx,c,d.id,d.stage,"LOST")}}});
 return {ok:true}}
export async function reopenLead(c:Ctx,i:{id:unknown}){const l=await ownLead(c,i.id);if(!["LOST","UNQUALIFIED"].includes(l.status))return bad("Only a lost or disqualified lead can be reopened.");await prisma.lead.update({where:{id:l.id},data:{status:"CONTACTED",lostReason:null}});return {ok:true}}
/** Schedules the next contact: creates a follow-up for the lead owner and stores the date on the lead. */
export async function scheduleLeadFollowUp(c:Ctx,i:{id:unknown;dueDate:unknown;kind?:unknown;what?:unknown;priority?:unknown}){
 const l=await ownLead(c,i.id);if(["CONVERTED","LOST"].includes(l.status))return bad("This lead is already closed.");
 const due=toDate(dateStr(i.dueDate,"Follow-up date")),forMemberId=l.ownerId??c.memberId;
 await prisma.$transaction(async tx=>{
  const f=await tx.followUp.create({data:{companyId:c.companyId,leadId:l.id,institutionId:l.institutionId,forMemberId,createdById:c.memberId,dueDate:due,kind:oneOf(String(i.kind??"CALL").toUpperCase(),FOLLOW_KINDS,"Type"),priority:oneOf(String(i.priority??"MEDIUM").toUpperCase(),PRIORITIES,"Priority"),what:optStr(i.what,"Details",200)??`Contact ${l.contactName} (${l.institutionName})`}});
  await tx.lead.update({where:{id:l.id},data:{nextFollowUp:due}});
  if(forMemberId!==c.memberId)await createInboxNotification(tx,{companyId:c.companyId,memberId:forMemberId,type:"FOLLOWUP_ASSIGNED",title:"Follow-up assigned",message:`${f.what} — due ${ymd(due)}`,target:"follow-ups",entityId:f.id,dedupeKey:`followup:${f.id}`})});
 return {ok:true}}
export async function deleteLead(c:Ctx,i:{id:unknown}){needAdmin(c,"Only admins delete CRM records.");const r=await prisma.lead.deleteMany({where:{id:str(i.id,"Lead"),companyId:c.companyId}});if(!r.count)return missing();await audit(c,"lead.delete","Lead",String(i.id));return {ok:true}}

// ---------------- deals ----------------
export async function listDeals(c:Ctx){const n=await nameMap(c);return (await prisma.deal.findMany({where:{companyId:c.companyId},include:{institution:true,contact:{select:{name:true}}},orderBy:{createdAt:"desc"}})).map(d=>({
 id:d.id,name:d.name,institution:d.institution.name,institutionId:d.institutionId,contactId:d.contactId??"",contactName:d.contact?.name??"",value:num(d.value),stage:d.stage,expectedClose:ymd(d.expectedClose),lostReason:d.lostReason??"",notes:d.notes??"",
 closedAt:d.closedAt?ymd(d.closedAt):"",ownerId:d.ownerId,ownerName:d.ownerId?n[d.ownerId]??"":"",canEdit:canEditCrm(c,d.ownerId)}))}
export async function createDeal(c:Ctx,i:{name:unknown;institutionName:unknown;value?:unknown;expectedClose?:unknown;stage?:unknown}){
 const name=str(i.name,"Deal name",{max:150}),inst=str(i.institutionName,"Institution",{max:150}),value=i.value===undefined||i.value===""?0:money(i.value,"Value",true);
 const stage=i.stage?oneOf(i.stage,STAGES,"Stage"):"PROSPECT";const expectedClose=optDate(i.expectedClose,"Expected close");
 const d=await prisma.$transaction(async tx=>{const x=await instByName(tx,c,inst);const d=await tx.deal.create({data:{companyId:c.companyId,name,institutionId:x.id,value,ownerId:c.memberId,stage,expectedClose,...(CLOSED.has(stage)?{closedAt:new Date()}:{})}});await recordStage(tx,c,d.id,null,stage);return d});return {id:d.id}}
async function ownDeal(c:Ctx,id:unknown){const d=await prisma.deal.findFirst({where:{id:str(id,"Deal"),companyId:c.companyId}});if(!d)return missing("Deal not found.");if(!canEditCrm(c,d.ownerId))return forbid("Only the deal owner, a manager or an admin can change this deal.");return d}
export async function updateDeal(c:Ctx,i:{id:unknown;name?:unknown;value?:unknown;expectedClose?:unknown;contactId?:unknown;notes?:unknown;ownerId?:unknown}){
 const d=await ownDeal(c,i.id);const data:Prisma.DealUncheckedUpdateInput={};
 if(has(i,"name"))data.name=str(i.name,"Deal name",{max:150});
 if(has(i,"value"))data.value=i.value===""||i.value==null?0:money(i.value,"Value",true);
 if(has(i,"expectedClose"))data.expectedClose=optDate(i.expectedClose,"Expected close");
 if(has(i,"notes"))data.notes=optStr(i.notes,"Notes",2000);
 if(has(i,"contactId")){if(i.contactId){const k=await prisma.contact.findFirst({where:{id:str(i.contactId,"Contact"),companyId:c.companyId}});if(!k)return bad("Pick a contact from this company.");data.contactId=k.id}else data.contactId=null}
 if(has(i,"ownerId")&&(i.ownerId||null)!==d.ownerId){needAdmin(c,"Only an admin can reassign a deal.");data.ownerId=await optMember(c,i.ownerId)}
 await prisma.deal.update({where:{id:d.id},data});return {ok:true}}
export async function moveDeal(c:Ctx,i:{id:unknown;stage:unknown;lostReason?:unknown}){
 const d=await ownDeal(c,i.id);const s=oneOf(i.stage,STAGES,"Stage");if(s===d.stage)return {stage:s};
 const lostReason=s==="LOST"?optStr(i.lostReason,"Lost reason",300):null;
 await prisma.$transaction(async tx=>{
  await tx.deal.update({where:{id:d.id},data:{stage:s,closedAt:CLOSED.has(s)?new Date():null,lostReason:s==="LOST"?lostReason:null}});
  await recordStage(tx,c,d.id,d.stage,s);
  // Keep a lead that is waiting on this deal in step with the outcome.
  if(s==="WON")await tx.lead.updateMany({where:{companyId:c.companyId,convertedDealId:d.id,status:"QUOTATION_GIVEN"},data:{status:"CONVERTED",convertedAt:new Date()}});
  if(s==="LOST")await tx.lead.updateMany({where:{companyId:c.companyId,convertedDealId:d.id,status:"QUOTATION_GIVEN"},data:{status:"LOST",lostReason:lostReason??"Deal lost"}})});
 return {stage:s}}
export async function dealDetail(c:Ctx,i:{id:unknown}){
 const d=await prisma.deal.findFirst({where:{id:str(i.id,"Deal"),companyId:c.companyId},include:{institution:true,contact:true,stageChanges:{orderBy:{changedAt:"asc"}},crmActivities:{orderBy:{occurredAt:"desc"},take:50},followUps:{orderBy:{dueDate:"asc"}}}});
 if(!d)return missing("Deal not found.");const n=await nameMap(c);
 return {id:d.id,name:d.name,institution:d.institution.name,institutionId:d.institutionId,contactName:d.contact?.name??"",value:num(d.value),stage:d.stage,expectedClose:ymd(d.expectedClose),lostReason:d.lostReason??"",notes:d.notes??"",ownerName:d.ownerId?n[d.ownerId]??"":"",canEdit:canEditCrm(c,d.ownerId),
  history:d.stageChanges.map(h=>({from:h.fromStage??"",to:h.toStage,at:h.changedAt.toISOString(),byName:h.changedById?n[h.changedById]??"":""})),
  activities:d.crmActivities.map(a=>({id:a.id,kind:a.kind,summary:a.summary,outcome:a.outcome??"",occurredAt:a.occurredAt.toISOString(),byName:a.createdById?n[a.createdById]??"":""})),
  followUps:d.followUps.map(f=>({id:f.id,what:f.what,dueDate:ymd(f.dueDate),done:!!f.doneAt,forName:n[f.forMemberId]??""}))}}
export async function deleteDeal(c:Ctx,i:{id:unknown}){needAdmin(c,"Only admins delete CRM records.");const r=await prisma.deal.deleteMany({where:{id:str(i.id,"Deal"),companyId:c.companyId}});if(!r.count)return missing();await audit(c,"deal.delete","Deal",String(i.id));return {ok:true}}

// ---------------- activities (calls, meetings, emails, visits, notes) ----------------
export async function listActivities(c:Ctx,i:{leadId?:unknown;dealId?:unknown;institutionId?:unknown;mine?:unknown}={}){
 const n=await nameMap(c);const where:Prisma.CrmActivityWhereInput={companyId:c.companyId};
 if(i.leadId)where.leadId=str(i.leadId,"Lead");if(i.dealId)where.dealId=str(i.dealId,"Deal");if(i.institutionId)where.institutionId=str(i.institutionId,"Institution");if(i.mine)where.createdById=c.memberId;
 const rows=await prisma.crmActivity.findMany({where,include:{lead:{select:{institutionName:true}},deal:{select:{name:true}},institution:{select:{name:true}},contact:{select:{name:true}}},orderBy:{occurredAt:"desc"},take:500});
 return rows.map(a=>({id:a.id,kind:a.kind,summary:a.summary,outcome:a.outcome??"",occurredAt:a.occurredAt.toISOString(),byId:a.createdById,byName:a.createdById?n[a.createdById]??"":"",
  related:a.deal?.name??a.lead?.institutionName??a.institution?.name??a.contact?.name??"",leadId:a.leadId,dealId:a.dealId,institutionId:a.institutionId,contactId:a.contactId,canEdit:a.createdById===c.memberId||isAdmin(c)}))}
export async function logActivity(c:Ctx,i:{kind:unknown;summary:unknown;outcome?:unknown;occurredAt?:unknown;leadId?:unknown;dealId?:unknown;institutionId?:unknown;contactId?:unknown}){
 const kind=oneOf(String(i.kind??"").toUpperCase(),ACTIVITY_KINDS,"Activity type");
 const pick=async(model:"lead"|"deal"|"institution"|"contact",v:unknown)=>{if(!v)return null;const id=str(v,model);
  const ok=model==="lead"?await prisma.lead.findFirst({where:{id,companyId:c.companyId},select:{id:true}}):model==="deal"?await prisma.deal.findFirst({where:{id,companyId:c.companyId},select:{id:true}}):model==="institution"?await prisma.institution.findFirst({where:{id,companyId:c.companyId},select:{id:true}}):await prisma.contact.findFirst({where:{id,companyId:c.companyId},select:{id:true}});
  if(!ok)return bad(`That ${model} is not in this company.`);return id};
 const leadId=await pick("lead",i.leadId),dealId=await pick("deal",i.dealId);let institutionId=await pick("institution",i.institutionId);const contactId=await pick("contact",i.contactId);
 if(!institutionId&&dealId)institutionId=(await prisma.deal.findUnique({where:{id:dealId},select:{institutionId:true}}))?.institutionId??null;
 if(!institutionId&&leadId)institutionId=(await prisma.lead.findUnique({where:{id:leadId},select:{institutionId:true}}))?.institutionId??null;
 let occurredAt=new Date();if(i.occurredAt){occurredAt=new Date(String(i.occurredAt));if(isNaN(occurredAt.getTime()))return bad("Enter a valid date and time.");if(occurredAt.getTime()>Date.now()+5*60_000)return bad("An activity cannot be logged in the future. Schedule a follow-up instead.")}
 const a=await prisma.crmActivity.create({data:{companyId:c.companyId,createdById:c.memberId,kind,summary:str(i.summary,"Summary",{max:300}),outcome:optStr(i.outcome,"Outcome",1000),occurredAt,leadId,dealId,institutionId,contactId}});
 return {id:a.id}}
export async function deleteActivity(c:Ctx,i:{id:unknown}){
 const a=await prisma.crmActivity.findFirst({where:{id:str(i.id,"Activity"),companyId:c.companyId}});if(!a)return missing();
 if(a.createdById!==c.memberId&&!isAdmin(c))return forbid("Only the person who logged it, a manager or an admin can delete this activity.");
 await prisma.crmActivity.delete({where:{id:a.id}});return {ok:true}}

// ---------------- follow-ups (tasks) ----------------
export async function listFollowUps(c:Ctx){
 const n=await nameMap(c);
 return (await prisma.followUp.findMany({where:{companyId:c.companyId},include:{lead:{select:{institutionName:true}},deal:{select:{name:true}},institution:{select:{name:true}}},orderBy:{dueDate:"asc"}})).map(f=>({
  id:f.id,kind:f.kind,what:f.what,dueDate:ymd(f.dueDate),done:!!f.doneAt,priority:f.priority,notes:f.notes??"",forId:f.forMemberId,forName:n[f.forMemberId]??"",byName:n[f.createdById]??"",
  related:f.deal?.name??f.lead?.institutionName??f.institution?.name??"",leadId:f.leadId,dealId:f.dealId,
  canTick:f.forMemberId===c.memberId||isAdmin(c),canEdit:f.createdById===c.memberId||isAdmin(c)}))}
export async function createFollowUp(c:Ctx,i:{what:unknown;kind?:unknown;forMemberId:unknown;dueDate:unknown;priority?:unknown;notes?:unknown;dealId?:unknown;leadId?:unknown;institutionId?:unknown}){
 const m=await member(c,i.forMemberId as string);
 const dealId=i.dealId?(await prisma.deal.findFirst({where:{id:str(i.dealId,"Deal"),companyId:c.companyId}}))?.id??bad("Pick a deal from this company."):null;
 const leadId=i.leadId?(await prisma.lead.findFirst({where:{id:str(i.leadId,"Lead"),companyId:c.companyId}}))?.id??bad("Pick a lead from this company."):null;
 const institutionId=i.institutionId?(await prisma.institution.findFirst({where:{id:str(i.institutionId,"Institution"),companyId:c.companyId}}))?.id??bad("Pick an institution from this company."):null;
 const f=await prisma.$transaction(async tx=>{
  const f=await tx.followUp.create({data:{companyId:c.companyId,what:str(i.what,"What",{max:200}),kind:oneOf(String(i.kind??"CALL").toUpperCase(),FOLLOW_KINDS,"Type"),priority:oneOf(String(i.priority??"MEDIUM").toUpperCase(),PRIORITIES,"Priority"),notes:optStr(i.notes,"Notes",1000),forMemberId:m.id,createdById:c.memberId,dueDate:toDate(dateStr(i.dueDate,"Due date")),dealId,leadId,institutionId}});
  if(m.id!==c.memberId)await createInboxNotification(tx,{companyId:c.companyId,memberId:m.id,type:"FOLLOWUP_ASSIGNED",title:"Follow-up assigned",message:`${f.what} — due ${ymd(f.dueDate)}`,target:"follow-ups",entityId:f.id,dedupeKey:`followup:${f.id}`});
  return f});
 return {id:f.id}}
/** Ticked by the person it is for, a manager or an admin. */
export async function tickFollowUp(c:Ctx,i:{id:unknown;done:unknown}){
 const f=await prisma.followUp.findFirst({where:{id:str(i.id,"Follow-up"),companyId:c.companyId}});if(!f)return missing();if(f.forMemberId!==c.memberId&&!isAdmin(c))return forbid("Only the person it is for, a manager or an admin can tick this.");
 await prisma.followUp.update({where:{id:f.id},data:{doneAt:i.done?new Date():null}});
 // A lead's "next follow-up" date follows its earliest open follow-up.
 if(f.leadId){const next=await prisma.followUp.findFirst({where:{leadId:f.leadId,doneAt:null},orderBy:{dueDate:"asc"}});await prisma.lead.update({where:{id:f.leadId},data:{nextFollowUp:next?.dueDate??null}})}
 return {ok:true}}
export async function rescheduleFollowUp(c:Ctx,i:{id:unknown;dueDate:unknown}){
 const f=await prisma.followUp.findFirst({where:{id:str(i.id,"Follow-up"),companyId:c.companyId}});if(!f)return missing();
 if(f.forMemberId!==c.memberId&&f.createdById!==c.memberId&&!isAdmin(c))return forbid("Only the assignee, the creator, a manager or an admin can reschedule this.");
 const due=toDate(dateStr(i.dueDate,"Due date"));await prisma.followUp.update({where:{id:f.id},data:{dueDate:due}});
 if(f.leadId){const next=await prisma.followUp.findFirst({where:{leadId:f.leadId,doneAt:null},orderBy:{dueDate:"asc"}});await prisma.lead.update({where:{id:f.leadId},data:{nextFollowUp:next?.dueDate??null}})}
 return {ok:true}}
export async function deleteFollowUp(c:Ctx,i:{id:unknown}){
 const f=await prisma.followUp.findFirst({where:{id:str(i.id,"Follow-up"),companyId:c.companyId}});if(!f)return missing();
 if(f.createdById!==c.memberId&&!isAdmin(c))return forbid("Only the person who created it, a manager or an admin can delete this follow-up.");
 await prisma.followUp.delete({where:{id:f.id}});return {ok:true}}

// ---------------- CRM reports ----------------
/** Admin/Manager and Owner see the whole company and every salesperson; everyone else sees only their own figures. */
export async function crmReport(c:Ctx,i:{from?:unknown;to?:unknown;ownerId?:unknown}={}){
 const admin=isAdmin(c);const from=optDate(i.from,"From"),toD=optDate(i.to,"To");const toEnd=toD?new Date(toD.getTime()+864e5):null;
 if(from&&toEnd&&from>=toEnd)return bad("The start date must be before the end date.");
 const owner=admin?(i.ownerId?await optMember(c,i.ownerId):null):c.memberId;
 const created=from||toEnd?{createdAt:{...(from?{gte:from}:{}),...(toEnd?{lt:toEnd}:{})}}:{};
 const [leads,deals,acts,fups,n]=await Promise.all([
  prisma.lead.findMany({where:{companyId:c.companyId,...created,...(owner?{ownerId:owner}:{})},select:{status:true,source:true,leadType:true,ownerId:true}}),
  prisma.deal.findMany({where:{companyId:c.companyId,...created,...(owner?{ownerId:owner}:{})},select:{stage:true,value:true,ownerId:true,closedAt:true,createdAt:true}}),
  prisma.crmActivity.findMany({where:{companyId:c.companyId,...(from||toEnd?{occurredAt:{...(from?{gte:from}:{}),...(toEnd?{lt:toEnd}:{})}}:{}),...(owner?{createdById:owner}:{})},select:{kind:true,createdById:true}}),
  prisma.followUp.findMany({where:{companyId:c.companyId,doneAt:null,...(owner?{forMemberId:owner}:{})},select:{dueDate:true,forMemberId:true}}),
  nameMap(c)]);
 const today=toDate(todayStr());const count=<T,>(rows:T[],key:(r:T)=>string)=>{const o:Record<string,number>={};for(const r of rows){const k=key(r);o[k]=(o[k]??0)+1}return Object.entries(o).map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value)};
 const won=deals.filter(d=>d.stage==="WON"),lost=deals.filter(d=>d.stage==="LOST"),open=deals.filter(d=>!CLOSED.has(d.stage));
 const sum=(r:typeof deals)=>r.reduce((a,d)=>a+num(d.value),0);
 const converted=leads.filter(l=>l.status==="CONVERTED").length;
 const monthly:Record<string,number>={};for(const d of won){const k=ymd(d.closedAt??d.createdAt).slice(0,7);monthly[k]=(monthly[k]??0)+num(d.value)}
 const people=new Set<string>([...leads.map(l=>l.ownerId),...deals.map(d=>d.ownerId),...acts.map(a=>a.createdById),...fups.map(f=>f.forMemberId)].filter((x):x is string=>!!x));
 return {
  scope:owner?(owner===c.memberId?"mine":"person"):"company",
  totals:{leads:leads.length,convertedLeads:converted,conversionRate:leads.length?Math.round(converted*1000/leads.length)/10:0,
   openDeals:open.length,openValue:sum(open),wonDeals:won.length,wonValue:sum(won),lostDeals:lost.length,lostValue:sum(lost),
   winRate:won.length+lost.length?Math.round(won.length*1000/(won.length+lost.length))/10:0,avgWonDeal:won.length?Math.round(sum(won)/won.length):0,
   activities:acts.length,openFollowUps:fups.length,overdueFollowUps:fups.filter(f=>f.dueDate<today).length},
  pipeline:STAGES.map(s=>{const r=deals.filter(d=>d.stage===s);return {stage:s,count:r.length,value:sum(r)}}),
  leadStatus:LEAD_STATUSES.map(s=>({name:s,value:leads.filter(l=>l.status===s).length})),
  leadSources:count(leads,l=>l.source),leadTypes:count(leads,l=>l.leadType),activityKinds:count(acts,a=>a.kind),
  wonByMonth:Object.entries(monthly).sort(([a],[b])=>a.localeCompare(b)).slice(-12).map(([month,value])=>({month,value})),
  bySalesperson:admin?[...people].map(id=>{const ld=leads.filter(l=>l.ownerId===id),dl=deals.filter(d=>d.ownerId===id),w=dl.filter(d=>d.stage==="WON");
   return {id,name:n[id]??"Former member",leads:ld.length,converted:ld.filter(l=>l.status==="CONVERTED").length,openDeals:dl.filter(d=>!CLOSED.has(d.stage)).length,wonDeals:w.length,wonValue:sum(w),
    activities:acts.filter(a=>a.createdById===id).length,overdue:fups.filter(f=>f.forMemberId===id&&f.dueDate<today).length}}).sort((a,b)=>b.wonValue-a.wonValue):[]}}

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
