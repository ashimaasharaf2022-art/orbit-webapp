import {prisma} from "../db";
import {bad,forbid,missing} from "../errors";
import {Ctx,isAdmin,needAdmin,needNotEmployee,member,nameMap} from "../access";
import {dateStr,int,num,optStr,str,toDate,todayStr,ymd} from "../validate";
import {monday,pendingApprovals,leaveBalances} from "./work";

export const VALUES=["Teamwork","Ownership","Learning","Care"] as const; // company values, editable here
// ---------------- notice board ----------------
export async function listNotices(c:Ctx){
 const n=await nameMap(c),poster=c.role!=="employee";
 const ns=await prisma.notice.findMany({where:{companyId:c.companyId,archived:false},include:{noticeAcks:true},orderBy:[{pinned:"desc"},{createdAt:"desc"}]});
 return ns.map(x=>({id:x.id,title:x.title,body:x.body,byName:n[x.postedById]??"",pinned:x.pinned,requiresAck:x.requiresAck,acked:x.noticeAcks.some(a=>a.memberId===c.memberId),ackCount:x.noticeAcks.length,ackNames:poster?x.noticeAcks.map(a=>n[a.memberId]??""):[]}))}
export async function postNotice(c:Ctx,i:{title:unknown;body?:unknown;requiresAck?:unknown}){
 needNotEmployee(c,"Employees can read and acknowledge notices, not post them.");
 const x=await prisma.notice.create({data:{companyId:c.companyId,title:str(i.title,"Title",{max:150}),body:optStr(i.body,"Message",2000)??"",requiresAck:!!i.requiresAck,postedById:c.memberId}});return {id:x.id}}
export async function pinNotice(c:Ctx,i:{id:unknown}){needNotEmployee(c);const x=await prisma.notice.findFirst({where:{id:str(i.id,"Notice"),companyId:c.companyId}});if(!x)return missing();await prisma.notice.update({where:{id:x.id},data:{pinned:!x.pinned}});return {ok:true}}
export async function ackNotice(c:Ctx,i:{id:unknown}){const x=await prisma.notice.findFirst({where:{id:str(i.id,"Notice"),companyId:c.companyId}});if(!x)return missing();
 await prisma.noticeAck.upsert({where:{noticeId_memberId:{noticeId:x.id,memberId:c.memberId}},update:{},create:{noticeId:x.id,memberId:c.memberId}});return {ok:true}}
export async function archiveNotice(c:Ctx,i:{id:unknown}){needAdmin(c);const r=await prisma.notice.updateMany({where:{id:str(i.id,"Notice"),companyId:c.companyId},data:{archived:true}});if(!r.count)return missing();return {ok:true}}

// ---------------- recognition (no points, no prizes) ----------------
export async function listRecognition(c:Ctx){
 const n=await nameMap(c);const rs=await prisma.recognition.findMany({where:{companyId:c.companyId},orderBy:{createdAt:"desc"},take:100});
 const got:Record<string,number>={};rs.forEach(r=>got[r.toId]=(got[r.toId]??0)+1);const badge=(k:number)=>k>=5?"Star":k>=3?"Rising":k>=1?"Thanked":"";const now=new Date();
 return {values:[...VALUES],canSpotlight:c.role!=="employee",items:rs.map(r=>({id:r.id,fromName:n[r.fromId]??"",toName:n[r.toId]??"",value:r.value,message:r.message,spotlight:!!r.spotlightUntil&&r.spotlightUntil>now,badge:badge(got[r.toId]??0),date:ymd(r.createdAt)}))}}
export async function thank(c:Ctx,i:{toId:unknown;value:unknown;message:unknown}){
 const to=await member(c,i.toId as string);if(to.id===c.memberId)return bad("You cannot thank yourself.");const value=str(i.value,"Value",{max:40});if(!(VALUES as readonly string[]).includes(value))return bad("Pick one of the company values.");
 const r=await prisma.recognition.create({data:{companyId:c.companyId,fromId:c.memberId,toId:to.id,value,message:str(i.message,"Message",{max:300})}});return {id:r.id}}
export async function toggleSpotlight(c:Ctx,i:{id:unknown}){needNotEmployee(c,"Only managers, HR and admins choose the spotlight.");
 const r=await prisma.recognition.findFirst({where:{id:str(i.id,"Thank-you"),companyId:c.companyId}});if(!r)return missing();const on=!!r.spotlightUntil&&r.spotlightUntil>new Date();
 await prisma.recognition.update({where:{id:r.id},data:{spotlightUntil:on?null:new Date(Date.now()+30*864e5)}});return {ok:true}}

// ---------------- getting started ----------------
export async function guideDone(c:Ctx){return (await prisma.guideProgress.findMany({where:{memberId:c.memberId}})).map(g=>g.step)}
export async function toggleGuide(c:Ctx,i:{step:unknown}){const step=str(i.step,"Step",{max:60});
 const ex=await prisma.guideProgress.findUnique({where:{memberId_step:{memberId:c.memberId,step}}});if(ex)await prisma.guideProgress.delete({where:{id:ex.id}});else await prisma.guideProgress.create({data:{memberId:c.memberId,step}});return {ok:true}}

// ---------------- inbox ----------------
export async function inboxItems(c:Ctx){
 const items:{id:string;text:string;go:string}[]=[],since14=new Date(Date.now()-14*864e5),since30=new Date(Date.now()-30*864e5);
 const waiting=(await pendingApprovals(c)).filter(p=>p.fromId!==c.memberId).length;if(waiting)items.push({id:"approvals:"+waiting,text:`${waiting} request(s) waiting for your decision`,go:"approvals"});
 for(const x of await prisma.notice.findMany({where:{companyId:c.companyId,archived:false,requiresAck:true,noticeAcks:{none:{memberId:c.memberId}}}}))items.push({id:"notice:"+x.id,text:`Notice to acknowledge: ${x.title}`,go:"notices"});
 for(const a of await prisma.meetingAttendee.findMany({where:{memberId:c.memberId,response:"PENDING",meeting:{companyId:c.companyId,startsAt:{gte:new Date()}}},include:{meeting:true}}))items.push({id:"meeting:"+a.meetingId,text:`Meeting invite: ${a.meeting.title} on ${ymd(a.meeting.startsAt)}`,go:"meetings"});
 for(const f of await prisma.followUp.findMany({where:{companyId:c.companyId,forMemberId:c.memberId,doneAt:null}}))items.push({id:"followup:"+f.id,text:`Follow-up for you: ${f.what} (${ymd(f.dueDate)})`,go:"follow-ups"});
 for(const l of await prisma.leaveRequest.findMany({where:{companyId:c.companyId,memberId:c.memberId,status:{in:["APPROVED","REJECTED"]},decidedAt:{gte:since14}}}))items.push({id:`leave:${l.id}:${l.status}`,text:`Your leave from ${ymd(l.fromDate)} was ${l.status.toLowerCase()}`,go:"my-leave"});
 const n=await nameMap(c);for(const r of await prisma.recognition.findMany({where:{companyId:c.companyId,toId:c.memberId,createdAt:{gte:since30}}}))items.push({id:"thanks:"+r.id,text:`${n[r.fromId]??"Someone"} thanked you for ${r.value}`,go:"recognition"});

 // Persistent assignment notifications are stored separately from legacy InboxRead items.
 const assignmentNotifications=await prisma.inboxNotification.findMany({
  where:{companyId:c.companyId,memberId:c.memberId},orderBy:{createdAt:"desc"},take:200,
 });
 const read=new Set((await prisma.inboxRead.findMany({where:{memberId:c.memberId}})).map(r=>r.itemKey));
 const legacy=items.map(i=>({...i,read:read.has(i.id)}));
 const assigned=assignmentNotifications.map(x=>({
  id:`notification:${x.id}`,text:`${x.title}: ${x.message}`,go:x.target,read:!!x.readAt,
 }));
 return [...assigned,...legacy]}
export async function markInboxRead(c:Ctx,i:{ids:unknown}){
 const ids=(Array.isArray(i.ids)?i.ids:[]).map(x=>str(x,"Item",{max:160}));
 const notificationIds=ids.filter(x=>x.startsWith("notification:")).map(x=>x.slice("notification:".length));
 const legacyIds=ids.filter(x=>!x.startsWith("notification:"));
 if(notificationIds.length)await prisma.inboxNotification.updateMany({
  where:{id:{in:notificationIds},companyId:c.companyId,memberId:c.memberId,readAt:null},data:{readAt:new Date()},
 });
 for(const itemKey of legacyIds)await prisma.inboxRead.upsert({where:{memberId_itemKey:{memberId:c.memberId,itemKey}},update:{},create:{memberId:c.memberId,itemKey}});
 return {ok:true}}
export async function counts(c:Ctx){const inbox=await inboxItems(c);return {approvals:(await pendingApprovals(c)).filter(p=>p.fromId!==c.memberId).length,inbox:inbox.filter(x=>!x.read).length,notices:inbox.filter(x=>x.id.startsWith("notice:")&&!x.read).length}}

// ---------------- calendar ----------------
export async function calendar(c:Ctx,i:{year?:unknown;month?:unknown}={}){
 const now=new Date(),y=i.year?int(i.year,"Year",2000,2100):now.getUTCFullYear(),m=i.month?int(i.month,"Month",1,12):now.getUTCMonth()+1;const from=new Date(Date.UTC(y,m-1,1)),to=new Date(Date.UTC(y,m,0)),toEnd=new Date(Date.UTC(y,m,1)),n=await nameMap(c);
 const ev:{date:string;kind:string;text:string}[]=[];
 for(const h of await prisma.holiday.findMany({where:{companyId:c.companyId,date:{gte:from,lte:to}}}))ev.push({date:ymd(h.date),kind:"Holidays",text:h.name+(h.tentative?" (tentative)":"")});
 for(const x of await prisma.meeting.findMany({where:{companyId:c.companyId,startsAt:{gte:from,lt:toEnd},OR:[{organiserId:c.memberId},{meetingAttendees:{some:{memberId:c.memberId}}}]}}))ev.push({date:ymd(x.startsAt),kind:"Meetings",text:x.title});
 for(const s of await prisma.schoolSession.findMany({where:{companyId:c.companyId,sessionDate:{gte:from,lte:to}},include:{institution:true}}))ev.push({date:ymd(s.sessionDate),kind:"Sessions",text:`${s.institution.name} ${s.startTime}`});
 for(const l of await prisma.leaveRequest.findMany({where:{companyId:c.companyId,status:"APPROVED",fromDate:{lte:to},toDate:{gte:from}}}))ev.push({date:ymd(l.fromDate<from?from:l.fromDate),kind:"Leave",text:`${n[l.memberId]??""} on leave`});
 for(const t of await prisma.planTask.findMany({where:{companyId:c.companyId,deadline:{gte:from,lte:to}}}))ev.push({date:ymd(t.deadline),kind:"Deadlines",text:t.title});
 for(const f of await prisma.followUp.findMany({where:{companyId:c.companyId,dueDate:{gte:from,lte:to},...(isAdmin(c)?{}:{forMemberId:c.memberId})}}))ev.push({date:ymd(f.dueDate),kind:"Deadlines",text:f.what});
 return {year:y,month:m,events:ev}}

// ---------------- home and dashboards ----------------
export async function home(c:Ctx){
 const today=todayStr(),admin=isAdmin(c),d=toDate(today),ws=monday(today),n=await nameMap(c);
 const projWhere=admin?{companyId:c.companyId}:{companyId:c.companyId,OR:[{leadId:c.memberId},{projectMembers:{some:{memberId:c.memberId}}}]};
 const projects=await prisma.project.findMany({where:projWhere,include:{projectTasks:true}});
 const myOpenTasks=projects.flatMap(p=>p.projectTasks).filter(t=>t.assigneeId===c.memberId&&t.progress<100).length;
 const lateTasks=projects.flatMap(p=>p.projectTasks).filter(t=>t.progress<100&&t.dueDate&&ymd(t.dueDate)<today).length;
 const hours=num((await prisma.workLog.aggregate({where:{companyId:c.companyId,memberId:c.memberId,workDate:{gte:ws}},_sum:{hours:true}}))._sum.hours);
 const approvals=(await pendingApprovals(c)).filter(p=>p.fromId!==c.memberId).length;
 const casual=(await leaveBalances(c)).find(b=>b.name.toLowerCase().startsWith("casual"));
 const deals=await prisma.deal.findMany({where:{companyId:c.companyId}});
 const stages=["PROSPECT","DEMO","PROPOSAL","NEGOTIATION","WON"].map(s=>({stage:s,value:deals.filter(x=>x.stage===s).reduce((a,x)=>a+num(x.value),0)}));
 const notice=await prisma.notice.findFirst({where:{companyId:c.companyId,archived:false,requiresAck:true,noticeAcks:{none:{memberId:c.memberId}}},orderBy:{createdAt:"desc"}});
 const sp=await prisma.recognition.findFirst({where:{companyId:c.companyId,spotlightUntil:{gt:new Date()}},orderBy:{createdAt:"desc"}});
 const meets=await prisma.meeting.findMany({where:{companyId:c.companyId,startsAt:{gte:new Date()},OR:[{organiserId:c.memberId},{meetingAttendees:{some:{memberId:c.memberId}}}]},orderBy:{startsAt:"asc"},take:4});
 const fups=await prisma.followUp.findMany({where:{companyId:c.companyId,forMemberId:c.memberId,doneAt:null},orderBy:{dueDate:"asc"},take:4});
 const hol=await prisma.holiday.findFirst({where:{companyId:c.companyId,date:{gte:d}},orderBy:{date:"asc"}});
 return {
  myOpenTasks,projects:projects.filter(p=>p.stage!=="COMPLETE").length,hours,approvals,casualLeft:casual?.left??null,lateTasks,
  openPipeline:deals.filter(x=>!["WON","LOST"].includes(x.stage)).reduce((a,x)=>a+num(x.value),0),wonValue:deals.filter(x=>x.stage==="WON").reduce((a,x)=>a+num(x.value),0),stages,
  onLeaveToday:await prisma.leaveRequest.count({where:{companyId:c.companyId,status:"APPROVED",fromDate:{lte:d},toDate:{gte:d}}}),
  teamSize:await prisma.companyMember.count({where:{companyId:c.companyId,status:"active"}}),
  leaveToDecide:await prisma.leaveRequest.count({where:{companyId:c.companyId,status:"PENDING",memberId:{not:c.memberId}}}),
  helpdeskOpen:await prisma.helpdeskTicket.count({where:{companyId:c.companyId,status:{not:"DONE"},...(admin?{}:{requesterId:c.memberId})}}),
  sessionsNotLogged:await prisma.schoolSession.count({where:{companyId:c.companyId,status:"SCHEDULED",sessionDate:{lt:d}}}),
  claimsToPay:await prisma.expenseClaim.count({where:{companyId:c.companyId,status:"APPROVED"}}),
  checklistsForMe:await prisma.checklist.count({where:{companyId:c.companyId,active:true,OR:[{assigneeId:null},{assigneeId:c.memberId}]}}),
  notice:notice?{id:notice.id,title:notice.title}:null,
  spotlight:sp?{toName:n[sp.toId]??"",value:sp.value,message:sp.message}:null,
  meetings:meets.map(m=>({id:m.id,title:m.title,date:ymd(m.startsAt),time:m.startsAt.toISOString().slice(11,16)})),
  followUps:fups.map(f=>({id:f.id,what:f.what,due:ymd(f.dueDate)})),
  nextHoliday:hol?{name:hol.name,date:ymd(hol.date)}:null}}
