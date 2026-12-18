import type {Prisma} from "@prisma/client";
import {prisma} from "../db";
import {createInboxNotification} from "./notifications";
import {bad,forbid,missing} from "../errors";
import {Ctx,isAdmin,needAdmin,needNotEmployee,member,nameMap} from "../access";
import {dateStr,fyOf,int,money,num,oneOf,optStr,str,timeStr,toDate,todayStr,ymd} from "../validate";
import {monday} from "./work";

export async function listHolidays(c:Ctx){return (await prisma.holiday.findMany({where:{companyId:c.companyId},orderBy:{date:"asc"}})).map(h=>({id:h.id,name:h.name,date:ymd(h.date),tentative:h.tentative}))}
export async function addHoliday(c:Ctx,i:{name:unknown;date:unknown;tentative?:unknown}){needNotEmployee(c);
 const h=await prisma.holiday.create({data:{companyId:c.companyId,name:str(i.name,"Holiday",{max:100}),date:toDate(dateStr(i.date,"Date")),tentative:!!i.tentative}}).catch(()=>bad("That holiday already exists."));return {id:(h as {id:string}).id}}

// ---------------- programmes and sessions ----------------
export async function listProgrammes(c:Ctx){const n=await nameMap(c);return (await prisma.programme.findMany({where:{companyId:c.companyId},include:{institution:true},orderBy:{createdAt:"desc"}})).map(p=>({id:p.id,institution:p.institution.name,academicYear:p.academicYear,trainerId:p.trainerId,trainerName:n[p.trainerId]??"",weekday:p.weekday,startTime:p.startTime}))}
export async function createProgramme(c:Ctx,i:{institutionName:unknown;trainerId:unknown;weekday:unknown;startTime:unknown;academicYear?:unknown}){
 needAdmin(c);const t=await member(c,i.trainerId as string),name=str(i.institutionName,"School",{max:150}),wd=int(i.weekday,"Day",1,5),time=timeStr(i.startTime,"Time");
 const p=await prisma.$transaction(async tx=>{const inst=await tx.institution.upsert({where:{companyId_name:{companyId:c.companyId,name}},update:{},create:{companyId:c.companyId,name}});
  const programme=await tx.programme.create({data:{companyId:c.companyId,institutionId:inst.id,trainerId:t.id,weekday:wd,startTime:time,academicYear:optStr(i.academicYear,"Year",20)??`${new Date().getUTCFullYear()}-${String(new Date().getUTCFullYear()+1).slice(2)}`}});
  await createInboxNotification(tx,{
   companyId:c.companyId,memberId:t.id,type:"SCHOOL_PROGRAMME_ASSIGNED",
   title:"School programme assigned",message:`You have been assigned to ${name} (${programme.academicYear}).`,
   target:"sessions",entityId:programme.id,dedupeKey:`programme-trainer:${programme.id}:${t.id}`,
  });
  return programme;});return {id:p.id}}
/** Generates weekly sessions starting next Monday. Company holidays are skipped. Existing sessions are never duplicated. */
export async function generateSessions(c:Ctx,i:{programmeId:unknown;weeks?:unknown}){
 needAdmin(c);const p=await prisma.programme.findFirst({where:{id:str(i.programmeId,"Programme"),companyId:c.companyId}});if(!p)return missing();const weeks=int(i.weeks??4,"Weeks",1,40);
 const hol=new Set((await prisma.holiday.findMany({where:{companyId:c.companyId}})).map(h=>ymd(h.date)));const start=monday(todayStr());start.setUTCDate(start.getUTCDate()+7);
 const dates:Date[]=[];for(let w=0;w<weeks;w++){const d=new Date(start);d.setUTCDate(d.getUTCDate()+w*7+(p.weekday-1));if(!hol.has(ymd(d)))dates.push(d)}
 const have=new Set((await prisma.schoolSession.findMany({where:{programmeId:p.id}})).map(s=>ymd(s.sessionDate)));const fresh=dates.filter(d=>!have.has(ymd(d)));
 if(fresh.length){
  const created=await prisma.$transaction(async tx=>{
   const rows: Array<{ id: string; sessionDate: Date; startTime: string }> = [];
   for(const date of fresh){
    const session=await tx.schoolSession.create({data:{companyId:c.companyId,programmeId:p.id,institutionId:p.institutionId,trainerId:p.trainerId,sessionDate:date,startTime:p.startTime}});
    await createInboxNotification(tx,{
     companyId:c.companyId,memberId:p.trainerId,type:"SCHOOL_SESSION_ASSIGNED",
     title:"School session assigned",message:`${ymd(session.sessionDate)} at ${session.startTime}`,
     target:"sessions",entityId:session.id,dedupeKey:`school-session:${session.id}:${p.trainerId}`,
    });
    rows.push(session);
   }
   return rows;
  });
  return {created:created.length,skippedHolidays:dates.length===weeks?0:weeks-dates.length};
 }
 return {created:0,skippedHolidays:dates.length===weeks?0:weeks-dates.length}}
export async function createSession(c:Ctx,i:{institutionName:unknown;trainerId:unknown;date:unknown;startTime:unknown}){
 needAdmin(c);const t=await member(c,i.trainerId as string),name=str(i.institutionName,"School",{max:150});
 const s=await prisma.$transaction(async tx=>{const inst=await tx.institution.upsert({where:{companyId_name:{companyId:c.companyId,name}},update:{},create:{companyId:c.companyId,name}});
  const session=await tx.schoolSession.create({data:{companyId:c.companyId,institutionId:inst.id,trainerId:t.id,sessionDate:toDate(dateStr(i.date,"Date")),startTime:timeStr(i.startTime,"Time")}});
  await createInboxNotification(tx,{
   companyId:c.companyId,memberId:t.id,type:"SCHOOL_SESSION_ASSIGNED",
   title:"School session assigned",message:`${dateStr(i.date,"Date")} at ${timeStr(i.startTime,"Time")} · ${name}`,
   target:"sessions",entityId:session.id,dedupeKey:`school-session:${session.id}:${t.id}`,
  });
  return session;});return {id:s.id}}
/** Everyone sees the whole list. */
export async function listSessions(c:Ctx,i:{from?:unknown;to?:unknown}={}){
 const n=await nameMap(c);const where:any={companyId:c.companyId};if(i.from||i.to)where.sessionDate={...(i.from?{gte:toDate(dateStr(i.from,"From"))}:{}),...(i.to?{lte:toDate(dateStr(i.to,"To"))}:{})};
 return (await prisma.schoolSession.findMany({where,include:{institution:true},orderBy:[{sessionDate:"asc"},{startTime:"asc"}],take:500})).map(s=>({id:s.id,date:ymd(s.sessionDate),time:s.startTime,school:s.institution.name,trainerId:s.trainerId,trainerName:n[s.trainerId]??"",status:s.status,topic:s.topic??"",notes:s.notes??"",canLog:s.trainerId===c.memberId||isAdmin(c)}))}
export async function logSession(c:Ctx,i:{id:unknown;status:unknown;topic?:unknown;notes?:unknown}){
 const s=await prisma.schoolSession.findFirst({where:{id:str(i.id,"Session"),companyId:c.companyId}});if(!s)return missing();if(s.trainerId!==c.memberId&&!isAdmin(c))return forbid("Only the trainer or an admin logs this session.");
 if(s.status!=="SCHEDULED")return bad("This session is already logged.");
 await prisma.schoolSession.update({where:{id:s.id},data:{status:oneOf(i.status,["HELD","CANCELLED","MISSED"] as const,"Status"),topic:optStr(i.topic,"Topic",200),notes:optStr(i.notes,"Notes",500)}});return {ok:true}}
export async function weekSchedule(c:Ctx,i:{weekStart?:unknown}={}){
 const ws=monday(i.weekStart?dateStr(i.weekStart,"Week"):todayStr()),we=new Date(ws);we.setUTCDate(we.getUTCDate()+6);const ss=await listSessions(c,{from:ymd(ws),to:ymd(we)});
 const leaves=await prisma.leaveRequest.findMany({where:{companyId:c.companyId,status:"APPROVED",fromDate:{lte:we},toDate:{gte:ws}}});
 return {weekStart:ymd(ws),sessions:ss.map(s=>({...s,clash:ss.some(o=>o.id!==s.id&&o.trainerId===s.trainerId&&o.date===s.date&&o.time===s.time&&o.status!=="CANCELLED"&&s.status!=="CANCELLED"),
  trainerOnLeave:leaves.some(l=>l.memberId===s.trainerId&&ymd(l.fromDate)<=s.date&&ymd(l.toDate)>=s.date)}))}}
/**
 * Delivery report: every school session in the period with its full record (date, time, institution, trainer,
 * programme, status, topic covered, trainer notes, when it was logged), plus per-trainer and per-institution
 * summaries. Defaults to the current month. Owner and Admin/Manager only.
 */
export async function deliveryReport(c:Ctx,i:{from?:unknown;to?:unknown;trainerId?:unknown;institutionId?:unknown;status?:unknown;year?:unknown;month?:unknown}={}){
 needAdmin(c);const now=new Date();
 let from:Date,to:Date;
 if(i.from||i.to){from=toDate(dateStr(i.from??i.to,"From"));to=toDate(dateStr(i.to??i.from,"To"))}
 else{const y=i.year?int(i.year,"Year",2000,2100):now.getUTCFullYear(),m=i.month?int(i.month,"Month",1,12):now.getUTCMonth()+1;from=new Date(Date.UTC(y,m-1,1));to=new Date(Date.UTC(y,m,0))}
 if(from>to)return bad("The start date must be on or before the end date.");
 if(to.getTime()-from.getTime()>366*864e5)return bad("Pick a period of one year or less.");
 const STATUSES=["SCHEDULED","HELD","CANCELLED","MISSED"] as const;
 const where:Prisma.SchoolSessionWhereInput={companyId:c.companyId,sessionDate:{gte:from,lte:to}};
 if(i.trainerId)where.trainerId=str(i.trainerId,"Trainer");
 if(i.institutionId)where.institutionId=str(i.institutionId,"Institution");
 if(i.status)where.status=oneOf(i.status,STATUSES,"Status");
 const [ss,n]=await Promise.all([prisma.schoolSession.findMany({where,include:{institution:{select:{id:true,name:true,city:true}},programme:{select:{academicYear:true,weekday:true,startTime:true}}},orderBy:[{sessionDate:"asc"},{startTime:"asc"}],take:5000}),nameMap(c)]);
 const today=todayStr();const DAY=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
 const sessions=ss.map(s=>{const date=ymd(s.sessionDate);return {id:s.id,date,day:DAY[s.sessionDate.getUTCDay()],time:s.startTime,
  institutionId:s.institutionId,institution:s.institution.name,city:s.institution.city??"",trainerId:s.trainerId,trainerName:n[s.trainerId]??"Former member",
  programme:s.programme?`${s.programme.academicYear} weekly`:"One-off session",status:s.status,topic:s.topic??"",notes:s.notes??"",
  loggedAt:s.status==="SCHEDULED"?"":s.updatedAt.toISOString(),notLogged:s.status==="SCHEDULED"&&date<today}});
 type Row=typeof sessions[number];
 const sum=(rows:Row[])=>{const held=rows.filter(r=>r.status==="HELD").length,cancelled=rows.filter(r=>r.status==="CANCELLED").length,missed=rows.filter(r=>r.status==="MISSED").length,scheduled=rows.filter(r=>r.status==="SCHEDULED").length,notLogged=rows.filter(r=>r.notLogged).length;
  const due=held+cancelled+missed+notLogged;return {total:rows.length,held,cancelled,missed,scheduled,notLogged,deliveryRate:due?Math.round(held*1000/due)/10:0,topicsCovered:rows.filter(r=>r.status==="HELD"&&r.topic).length}};
 const group=(key:(r:Row)=>string,label:(r:Row)=>string,other:(r:Row)=>string)=>{const m=new Map<string,Row[]>();for(const r of sessions){const k=key(r);m.set(k,[...(m.get(k)??[]),r])}
  return [...m.entries()].map(([id,rows])=>({id,name:label(rows[0]),linked:[...new Set(rows.map(other))].sort(),lastHeld:rows.filter(r=>r.status==="HELD").map(r=>r.date).sort().pop()??"",...sum(rows)})).sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name))};
 return {from:ymd(from),to:ymd(to),totals:sum(sessions),sessions,
  byTrainer:group(r=>r.trainerId,r=>r.trainerName,r=>r.institution),
  bySchool:group(r=>r.institutionId,r=>r.institution,r=>r.trainerName)}}

// ---------------- workshops and fee receipts ----------------
// Certificate issuing and checking were retired (Dec 2026). Receipts are unaffected.
/** Race-safe, gap-free numbers per company, document type and financial year (April to March). */
export async function nextNumber(tx:any,c:Ctx,docType:string,pad:number){
 const co=await tx.company.findUniqueOrThrow({where:{id:c.companyId}}),fy=fyOf();
 const row=await tx.numberSeries.upsert({where:{companyId_docType_financialYear:{companyId:c.companyId,docType,financialYear:fy}},update:{lastNumber:{increment:1}},create:{companyId:c.companyId,docType,financialYear:fy,lastNumber:1}});
 return `${co.documentPrefix}/${docType==="RECEIPT"?"R":docType}/${fy}/${String(row.lastNumber).padStart(pad,"0")}`}
const KINDS=["WORKSHOP","INTERNSHIP","TEACHER_TRAINING","BOOTCAMP"] as const;
export async function listWorkshops(c:Ctx){return (await prisma.workshop.findMany({where:{companyId:c.companyId},include:{workshopParticipants:{orderBy:{createdAt:"asc"}}},orderBy:{createdAt:"desc"}})).map(w=>({id:w.id,name:w.name,kind:w.kind,host:w.host??"",days:w.days,fee:num(w.fee),feePayer:w.feePayer,
 participants:w.workshopParticipants.map(p=>({id:p.id,name:p.name,feePaid:p.feePaid,receiptNo:p.receiptNo??"",attendedDays:p.attendedDays,attendancePct:Math.round(p.attendedDays*100/w.days)}))}))}
export async function createWorkshop(c:Ctx,i:{name:unknown;kind?:unknown;host?:unknown;days?:unknown;fee?:unknown;feePayer?:unknown}){
 needAdmin(c);const w=await prisma.workshop.create({data:{companyId:c.companyId,name:str(i.name,"Name",{max:150}),kind:oneOf(String(i.kind??"WORKSHOP").toUpperCase().replace(/ /g,"_"),KINDS,"Type"),host:optStr(i.host,"Host",150),days:int(i.days??1,"Days",1,365),fee:i.fee===undefined||i.fee===""?0:money(i.fee,"Fee",true),feePayer:oneOf(String(i.feePayer??"PARTICIPANT").toUpperCase(),["PARTICIPANT","HOST","FREE"] as const,"Fee paid by")}});return {id:w.id}}
async function part(c:Ctx,id:unknown){const p=await prisma.workshopParticipant.findFirst({where:{id:str(id,"Participant"),companyId:c.companyId},include:{workshop:true}});if(!p)return missing("Participant not found.");return p}
export async function addParticipant(c:Ctx,i:{workshopId:unknown;name:unknown;email?:unknown}){
 needAdmin(c);const w=await prisma.workshop.findFirst({where:{id:str(i.workshopId,"Workshop"),companyId:c.companyId}});if(!w)return missing();
 const p=await prisma.workshopParticipant.create({data:{companyId:c.companyId,workshopId:w.id,name:str(i.name,"Name",{max:120}),email:optStr(i.email,"Email",120)}});return {id:p.id}}
export async function takeFee(c:Ctx,i:{participantId:unknown}){
 needAdmin(c);const p=await part(c,i.participantId);if(p.workshop.feePayer!=="PARTICIPANT")return bad("This workshop has no fee for participants.");if(p.feePaid)return bad("Fee already received.");
 const fee=num(p.workshop.fee);const no=await prisma.$transaction(async tx=>{const no=await nextNumber(tx,c,"RECEIPT",4);await tx.workshopParticipant.update({where:{id:p.id},data:{feePaid:true,receiptNo:no}});return no});
 return {receiptNo:no,gstInsideFee:Math.round((fee-fee/1.18)*100)/100}} // fee is GST-inclusive at 18%
export async function markAttendance(c:Ctx,i:{participantId:unknown}){
 const p=await part(c,i.participantId);if(p.attendedDays>=p.workshop.days)return bad("All days are already marked.");await prisma.workshopParticipant.update({where:{id:p.id},data:{attendedDays:{increment:1}}});return {ok:true}}
/** Sets attended days directly (0 to the workshop length). Raising it follows the same rule as markAttendance; lowering it is a correction for Owner/Admin. */
export async function setAttendance(c:Ctx,i:{participantId:unknown;days:unknown}){
 const p=await part(c,i.participantId);const days=int(i.days,"Days attended",0,p.workshop.days);
 if(days<p.attendedDays)needAdmin(c,"Only an admin can reduce attendance.");
 await prisma.workshopParticipant.update({where:{id:p.id},data:{attendedDays:days}});return {ok:true}}
