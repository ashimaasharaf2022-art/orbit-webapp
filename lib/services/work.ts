import {prisma} from "../db";
import {createInboxNotification} from "./notifications";

import {bad,forbid,missing} from "../errors";

import {Ctx,isAdmin,needAdmin,needNotEmployee,member,nameMap,audit} from "../access";

import {dateStr,int,money,num,oneOf,optStr,str,timeStr,toDate,todayStr,ymd} from "../validate";



export const STAGES=["CREATE","ASSIGN","PLAN","EXECUTE","REVIEW","APPROVAL","HANDOVER","COMPLETE"] as const;

export const monday=(d:string)=>{const x=toDate(d);const w=(x.getUTCDay()+6)%7;x.setUTCDate(x.getUTCDate()-w);return x};

const addDays=(d:Date,n:number)=>{const x=new Date(d);x.setUTCDate(x.getUTCDate()+n);return x};



// ---------------- projects, tasks ----------------

const projWhere=(c:Ctx)=>isAdmin(c)?{companyId:c.companyId}:{companyId:c.companyId,OR:[{leadId:c.memberId},{projectMembers:{some:{memberId:c.memberId}}}]};

/** Admin and Owner see every project in the company. Everyone else sees only projects they lead or belong to. */

async function ownProject(c:Ctx,id:unknown){const p=await prisma.project.findFirst({where:{id:str(id,"Project"),...projWhere(c)}});if(!p)return missing("Project not found.");return p}

const canMoveProject=(c:Ctx,leadId:string)=>isAdmin(c)||leadId===c.memberId;

const logAct=(projectId:string,actorId:string,action:string,detail?:string)=>prisma.projectActivity.create({data:{projectId,actorId,action,detail}});

const STAGE_LABELS=["Create","Assign","Plan","Execute","Review","Approval","Handover","Complete"] as const;

const STAGE_TASKS:Record<(typeof STAGES)[number],string[]>={

 CREATE:["Confirm project objective and scope","Record institution and project requirements"],

 ASSIGN:["Confirm project lead","Add required team members and responsibilities"],

 PLAN:["Prepare project task list and deadlines","Confirm resources, schedule and dependencies"],

 EXECUTE:["Carry out the planned project work","Update task progress and attach supporting files"],

 REVIEW:["Check completed work against requirements","Resolve review comments and outstanding issues"],

 APPROVAL:["Submit completed work for approval","Record approval decision and feedback"],

 HANDOVER:["Prepare handover documents and deliverables","Confirm handover with the institution or recipient"],

 COMPLETE:["Confirm all deliverables and tasks are complete","Close the project and record final notes"]

};

const taskStage=(title:string)=>{const m=title.match(/^\[\[STAGE:([A-Z]+)\]\]\s*/);return m&&STAGES.includes(m[1] as any)?m[1] as (typeof STAGES)[number]:"CREATE"};

const cleanTaskTitle=(title:string)=>title.replace(/^\[\[STAGE:[A-Z]+\]\]\s*/,"");

const taggedTitle=(stage:(typeof STAGES)[number],title:string)=>`[[STAGE:${stage}]] ${title}`;

export async function listProjects(c:Ctx){

 const names=await nameMap(c);

 const ps=await prisma.project.findMany({where:projWhere(c),include:{institution:{select:{name:true}},projectMembers:true,projectTasks:{orderBy:{createdAt:"asc"},include:{workUpdates:{orderBy:{createdAt:"desc"},include:{author:{include:{user:true}},attachments:{select:{id:true,name:true,mimeType:true,sizeBytes:true,stage:true,createdAt:true}}}}}},projectDocuments:{where:{taskUpdateId:null},orderBy:{createdAt:"desc"},select:{id:true,name:true,mimeType:true,sizeBytes:true,stage:true,createdAt:true,uploader:{include:{user:true}}}}},orderBy:{createdAt:"desc"}});

 const projectIds=ps.map(p=>p.id);

 const taskActivities=projectIds.length?await prisma.projectActivity.findMany({where:{projectId:{in:projectIds},action:"task.add"},orderBy:{createdAt:"desc"}}):[];

 return ps.map(p=>{const tasks=p.projectTasks.map(t=>{

  const stage=taskStage(t.title),plainTitle=cleanTaskTitle(t.title);

  // New task logs carry the task ID. Older task logs are matched by stage + title.

  const creatorById=taskActivities.find(a=>a.projectId===p.id&&!!a.detail?.includes(`taskId=${t.id};`));

  const duplicateCount=p.projectTasks.filter(other=>taskStage(other.title)===stage&&cleanTaskTitle(other.title)===plainTitle).length;

  const legacyCreator=duplicateCount===1?taskActivities.find(a=>a.projectId===p.id&&a.detail===`${stage}: ${plainTitle}`):undefined;

  const creator=creatorById??legacyCreator;

  const canDelete=isAdmin(c)||(p.leadId===c.memberId&&creator?.actorId===c.memberId);

  return {canUpdate:c.role==="employee"&&t.assigneeId===c.memberId,canDelete,id:t.id,title:plainTitle,stage,assigneeId:t.assigneeId,assigneeName:t.assigneeId?names[t.assigneeId]:"",dueDate:ymd(t.dueDate),progress:t.progress,updateRequested:t.updateRequested,updates:t.workUpdates.map(u=>({id:u.id,report:u.report,issues:u.issues,progress:u.progress,createdAt:u.createdAt.toISOString(),authorName:u.author.user.name,attachments:u.attachments.map(f=>({id:f.id,name:f.name,mimeType:f.mimeType,sizeBytes:f.sizeBytes}))}))};

 });

  return {id:p.id,name:p.name,institution:p.institution?.name??"",leadId:p.leadId,leadName:names[p.leadId]??"",stage:p.stage,stageIndex:STAGES.indexOf(p.stage),canManage:canMoveProject(c,p.leadId),members:p.projectMembers.map(m=>({id:m.memberId,name:names[m.memberId]??""})),tasks,documents:p.projectDocuments.map(f=>({id:f.id,name:f.name,mimeType:f.mimeType,sizeBytes:f.sizeBytes,stage:f.stage,createdAt:f.createdAt.toISOString(),uploaderName:f.uploader.user.name})),progress:tasks.length?Math.round(tasks.reduce((a,t)=>a+t.progress,0)/tasks.length):0,completedTasks:tasks.filter(t=>t.progress>=100).length,totalTasks:tasks.length};

 });}

export async function createProject(c:Ctx,i:{name:unknown;institutionName?:unknown;leadId:unknown}){

 needAdmin(c,"Only an admin or manager can create a project.");const name=str(i.name,"Project name",{max:150}),lead=await member(c,i.leadId as string),inst=optStr(i.institutionName,"Institution",150);

 const p=await prisma.$transaction(async tx=>{let institutionId:string|null=null;if(inst){institutionId=(await tx.institution.upsert({where:{companyId_name:{companyId:c.companyId,name:inst}},update:{},create:{companyId:c.companyId,name:inst}})).id}

  const project=await tx.project.create({data:{companyId:c.companyId,name,leadId:lead.id,institutionId}});

  // Create an actionable starter checklist for each of the eight workflow stages.

  for(const stage of STAGES)for(const title of STAGE_TASKS[stage])await tx.projectTask.create({data:{projectId:project.id,title:taggedTitle(stage,title),assigneeId:lead.id}});

  await createInboxNotification(tx,{
   companyId:c.companyId,memberId:lead.id,type:"PROJECT_ASSIGNED",
   title:"New project assigned",message:`You are the lead for project ${project.name}.`,
   target:"projects",entityId:project.id,dedupeKey:`project-lead:${project.id}:${lead.id}`,
  });

  return project;});

 await logAct(p.id,c.memberId,"created","Eight-stage workflow and starter tasks created");return {id:p.id}}

export async function moveProject(c:Ctx,i:{id:unknown;dir:unknown}){

 const p=await ownProject(c,i.id),dir=oneOf(i.dir,["next","back"] as const,"Direction");

 if(!canMoveProject(c,p.leadId))return forbid("Only the project lead, a manager or an admin can move this project.");

 const idx=STAGES.indexOf(p.stage),to=dir==="next"?idx+1:idx-1;if(to<0||to>=STAGES.length)return bad("No further stage in that direction.");

 if(dir==="next"){

  if(p.stage==="APPROVAL"&&!isAdmin(c))return forbid("Approval is a gate. Only an admin can approve this stage.");

  const stageTasks=await prisma.projectTask.findMany({where:{projectId:p.id,title:{startsWith:`[[STAGE:${p.stage}]]`}}});

  if(!stageTasks.length)return bad("This stage has no tasks. Add at least one task before continuing.");

  const unfinished=stageTasks.filter(t=>t.progress<100);

  if(unfinished.length)return bad(`Complete all ${unfinished.length} remaining task(s) in ${STAGE_LABELS[idx]} before moving to the next stage.`);

 }

 await prisma.project.update({where:{id:p.id},data:{stage:STAGES[to]}});await logAct(p.id,c.memberId,"stage",`${p.stage} -> ${STAGES[to]}`);return {stage:STAGES[to]}}

export async function deleteProject(c:Ctx,i:{id:unknown;confirmName:unknown}){

 needAdmin(c,"Only an admin can delete a project.");const p=await ownProject(c,i.id);if(i.confirmName!==p.name)return bad("The name you typed does not match. Project not deleted.");

 await prisma.project.delete({where:{id:p.id}});await audit(c,"project.delete","Project",p.id,p.name);return {ok:true}}

export async function addProjectMember(c:Ctx,i:{projectId:unknown;memberId:unknown}){

 needAdmin(c,"Only an Admin/Manager or Superadmin/Owner can add project team members.");const p=await ownProject(c,i.projectId);const m=await member(c,i.memberId as string);

 await prisma.$transaction(async tx=>{
  const added=await tx.projectMember.createMany({data:[{projectId:p.id,memberId:m.id}],skipDuplicates:true});
  if(added.count)await createInboxNotification(tx,{
   companyId:c.companyId,memberId:m.id,type:"PROJECT_MEMBER_ADDED",
   title:"Added to a project",message:`You have been added to project ${p.name}.`,
   target:"projects",entityId:p.id,dedupeKey:`project-member:${p.id}:${m.id}:${Date.now()}`,
  });
 });return {ok:true}}

export async function addTask(c:Ctx,i:{projectId:unknown;title:unknown;assigneeId?:unknown;dueDate?:unknown;stage?:unknown}){

 needAdmin(c,"Only an Admin/Manager or Superadmin/Owner can add project tasks.");const p=await ownProject(c,i.projectId);

 const stage=oneOf(i.stage??p.stage,STAGES,"Stage"),plainTitle=str(i.title,"Task",{max:170});let assigneeId:string|null=null;

 if(i.assigneeId){const a=await member(c,i.assigneeId as string);const inTeam=a.id===p.leadId||!!(await prisma.projectMember.findUnique({where:{projectId_memberId:{projectId:p.id,memberId:a.id}}}));if(!inTeam)return bad("Add that person to the project team first.");assigneeId=a.id}

 const title=taggedTitle(stage,plainTitle);const t=await prisma.$transaction(async tx=>{
  const task=await tx.projectTask.create({data:{projectId:p.id,title,assigneeId,dueDate:i.dueDate?toDate(dateStr(i.dueDate,"Due date")):null}});
  if(assigneeId)await createInboxNotification(tx,{
   companyId:c.companyId,memberId:assigneeId,type:"TASK_ASSIGNED",
   title:"New task assigned",message:`${plainTitle} · ${p.name}${i.dueDate?` · Due ${String(i.dueDate)}`:""}`,
   target:"projects",entityId:task.id,dedupeKey:`task-assigned:${task.id}:${assigneeId}`,
  });
  return task;
 });
 await logAct(p.id,c.memberId,"task.add",`taskId=${t.id};${stage}: ${plainTitle}`);return {id:t.id}}

async function ownTask(c:Ctx,id:unknown){const t=await prisma.projectTask.findFirst({where:{id:str(id,"Task"),project:{companyId:c.companyId}},include:{project:true}});if(!t)return missing("Task not found.");return t}

function requireActiveProjectStage(t:{title:string;project:{stage:(typeof STAGES)[number]}}){
 const taskStageName=taskStage(t.title);
 if(taskStageName!==t.project.stage)return forbid(`This task belongs to the ${taskStageName} stage. Only tasks in the current ${t.project.stage} stage can be updated.`);
}

export async function deleteTask(c:Ctx,i:{taskId:unknown}){

 const t=await ownTask(c,i.taskId);

 if(!isAdmin(c)){

  if(t.project.leadId!==c.memberId)return forbid("Only an admin or the project lead who created this task can delete it.");

  const stage=taskStage(t.title),plainTitle=cleanTaskTitle(t.title);

  const creatorById=await prisma.projectActivity.findFirst({where:{projectId:t.projectId,actorId:c.memberId,action:"task.add",detail:{contains:`taskId=${t.id};`}}});

  const duplicateCount=await prisma.projectTask.count({where:{projectId:t.projectId,title:t.title}});

  const legacyCreator=duplicateCount===1?await prisma.projectActivity.findFirst({where:{projectId:t.projectId,actorId:c.memberId,action:"task.add",detail:`${stage}: ${plainTitle}`}}):null;

  if(!creatorById&&!legacyCreator)return forbid("You can delete only tasks that you created.");

 }

 await prisma.projectTask.delete({where:{id:t.id}});

 await logAct(t.projectId,c.memberId,"task.delete",cleanTaskTitle(t.title));

 return {ok:true};

}

export async function setProgress(c:Ctx,i:{taskId:unknown;progress:unknown}){

 const t=await ownTask(c,i.taskId),pr=int(i.progress,"Progress",0,100);

 if(c.role!=="employee"||t.assigneeId!==c.memberId)return forbid("Only the employee assigned to this task can update its progress.");

 requireActiveProjectStage(t);

 if(pr===100)return bad("Upload the completion document to mark this task 100% complete.");

 await prisma.projectTask.update({where:{id:t.id},data:{progress:pr,updateRequested:false}});return {ok:true}}



const MAX_PROJECT_FILE = 8 * 1024 * 1024;

const decodeProjectFile=(i:{fileName:unknown;mimeType?:unknown;dataBase64:unknown})=>{

 const name=str(i.fileName,"File name",{max:200});

 const mime=optStr(i.mimeType,"MIME type",120)??"application/octet-stream";

 const encoded=str(i.dataBase64,"File data",{max:Math.ceil(MAX_PROJECT_FILE*4/3)+16});

 const raw=encoded.replace(/^data:[^,]*;base64,/,"");

 if(!/^[A-Za-z0-9+/]*={0,2}$/.test(raw))return bad("Invalid file data.");

 const bytes=Buffer.from(raw,"base64");

 if(!bytes.length||bytes.length>MAX_PROJECT_FILE)return bad("Files must be between 1 byte and 8 MB.");

 return {name,mime,bytes};

};

const taskAccess=async(c:Ctx,taskId:unknown)=>{

 const t=await ownTask(c,taskId);

 const isTeam=t.project.leadId===c.memberId||!!(await prisma.projectMember.findUnique({where:{projectId_memberId:{projectId:t.projectId,memberId:c.memberId}}}));

 const canRead=isAdmin(c)||isTeam||t.assigneeId===c.memberId;

 if(!canRead)return forbid("You do not have access to this task.");

 return t;

};

export async function submitTaskUpdate(c:Ctx,i:{taskId:unknown;report:unknown;issues?:unknown;progress:unknown;fileName?:unknown;mimeType?:unknown;dataBase64?:unknown}){

 const t=await taskAccess(c,i.taskId);

 if(c.role!=="employee"||t.assigneeId!==c.memberId)return forbid("Only the employee assigned to this task can submit a work update.");

 requireActiveProjectStage(t);

 const report=str(i.report,"Work report",{max:5000}),issues=optStr(i.issues,"Issues",2000),progress=int(i.progress,"Progress",0,100);

 const file=i.dataBase64?decodeProjectFile({fileName:i.fileName,mimeType:i.mimeType,dataBase64:i.dataBase64}):null;

 if(progress===100&&!file)return bad("A completion document is required before marking this task 100% complete.");

 const update=await prisma.$transaction(async tx=>{

  const u=await tx.taskWorkUpdate.create({data:{taskId:t.id,authorId:c.memberId,report,issues,progress}});

  await tx.projectTask.update({where:{id:t.id},data:{progress,updateRequested:false}});

  if(file)await tx.projectDocument.create({data:{projectId:t.projectId,taskUpdateId:u.id,stage:taskStage(t.title),uploaderId:c.memberId,name:file.name,mimeType:file.mime,sizeBytes:file.bytes.length,data:file.bytes}});

  return u;

 });

 await logAct(t.projectId,c.memberId,"task.update",`taskId=${t.id};updateId=${update.id}; progress=${progress}`);

 return {id:update.id};

}

export async function uploadProjectStageDocument(c:Ctx,i:{projectId:unknown;stage:unknown;fileName:unknown;mimeType?:unknown;dataBase64:unknown}){

 const p=await ownProject(c,i.projectId),stage=oneOf(i.stage,STAGES,"Stage");

 const inTeam=p.leadId===c.memberId||!!(await prisma.projectMember.findUnique({where:{projectId_memberId:{projectId:p.id,memberId:c.memberId}}}));

 if(!isAdmin(c)&&!inTeam)return forbid("Only project team members, the lead or an admin can upload stage documents.");

 const f=decodeProjectFile(i),doc=await prisma.projectDocument.create({data:{projectId:p.id,stage,uploaderId:c.memberId,name:f.name,mimeType:f.mime,sizeBytes:f.bytes.length,data:f.bytes}});

 await logAct(p.id,c.memberId,"document.upload",`${stage}: ${f.name}`);return {id:doc.id};

}

export async function downloadProjectDocument(c:Ctx,i:{id:unknown}){

 const id=str(i.id,"Document"),f=await prisma.projectDocument.findFirst({where:{id,project:{companyId:c.companyId}},include:{project:true,taskUpdate:{include:{task:true}}}});

 if(!f)return missing("Document not found.");

 if(!isAdmin(c)){const isTeam=f.project.leadId===c.memberId||!!(await prisma.projectMember.findUnique({where:{projectId_memberId:{projectId:f.projectId,memberId:c.memberId}}}));const assigned=f.taskUpdate?.task.assigneeId===c.memberId;if(!isTeam&&!assigned)return forbid("You do not have permission to download this file.");}

 return {name:f.name,mimeType:f.mimeType??"application/octet-stream",dataBase64:Buffer.from(f.data).toString("base64")};

}



// ---------------- my work, work log, timesheet ----------------

/** My work is the same for every role: only YOUR tasks and YOUR log. */

export async function myWork(c:Ctx){

 const today=todayStr();const names=await nameMap(c);

 const ts=await prisma.projectTask.findMany({where:{assigneeId:c.memberId,project:{companyId:c.companyId}},include:{project:{select:{id:true,name:true,stage:true}}}});

 const tasks=ts.map(t=>({id:t.id,projectId:t.project.id,projectName:t.project.name,title:cleanTaskTitle(t.title),stage:taskStage(t.title),projectStage:t.project.stage,dueDate:ymd(t.dueDate),progress:t.progress,updateRequested:t.updateRequested,late:!!t.dueDate&&ymd(t.dueDate)<today&&t.progress<100}))

  .sort((a,b)=>Number(a.progress>=100)-Number(b.progress>=100)||Number(b.updateRequested)-Number(a.updateRequested)||Number(b.late)-Number(a.late)||(a.dueDate||"9").localeCompare(b.dueDate||"9"));

 const logs=await prisma.workLog.findMany({where:{companyId:c.companyId,memberId:c.memberId},orderBy:[{workDate:"desc"},{createdAt:"desc"}],take:20});

 return {tasks,logs:logs.map(l=>({id:l.id,date:ymd(l.workDate),hours:num(l.hours),note:l.note,fileName:l.fileName})),me:names[c.memberId]}}

const mins=(t:string)=>{const[h,m]=t.split(":").map(Number);return h*60+m};

export async function logWork(c:Ctx,i:{date:unknown;start:unknown;end:unknown;lunch?:unknown;note:unknown;fileName?:unknown}){

 const date=dateStr(i.date,"Date"),st=timeStr(i.start,"Start"),en=timeStr(i.end,"End"),note=str(i.note,"What was done",{max:500});



 // Fixed company lunch break: 1:00 PM to 2:00 PM.

 // Deduct only the minutes that overlap with the employee's working interval.

 const startMinutes=mins(st),endMinutes=mins(en);

 if(endMinutes<=startMinutes)return bad("End time must be after start time.");

 const lunch=Math.max(0,Math.min(endMinutes,14*60)-Math.max(startMinutes,13*60));

 const hours=Math.round((endMinutes-startMinutes-lunch)/60*100)/100;

 if(hours<=0||hours>24)return bad("Working hours must be greater than zero and no more than 24.");

 const ts=await prisma.timesheet.findUnique({where:{memberId_weekStart:{memberId:c.memberId,weekStart:monday(date)}}});if(ts&&(ts.status==="SUBMITTED"||ts.status==="APPROVED"))return bad("That week is already submitted.");

 const l=await prisma.workLog.create({data:{companyId:c.companyId,memberId:c.memberId,workDate:toDate(date),startTime:st,endTime:en,lunchMinutes:lunch,hours,note,fileName:optStr(i.fileName,"File",200)}});return {id:l.id,hours}}

export async function timesheetWeek(c:Ctx,i:{weekStart?:unknown}={}){

 const ws=monday((i.weekStart?dateStr(i.weekStart,"Week"):todayStr())),we=addDays(ws,6);

 const logs=await prisma.workLog.findMany({where:{companyId:c.companyId,memberId:c.memberId,workDate:{gte:ws,lte:we}},orderBy:{workDate:"asc"}});

 const ts=await prisma.timesheet.findUnique({where:{memberId_weekStart:{memberId:c.memberId,weekStart:ws}}});

 return {weekStart:ymd(ws),weekEnd:ymd(we),status:ts?.status??"DRAFT",total:Math.round(logs.reduce((a,l)=>a+num(l.hours),0)*100)/100,logs:logs.map(l=>({id:l.id,date:ymd(l.workDate),startTime:l.startTime,endTime:l.endTime,hours:num(l.hours),note:l.note}))}}

export async function submitTimesheet(c:Ctx,i:{weekStart:unknown}){

 const ws=monday(dateStr(i.weekStart,"Week")),we=addDays(ws,6);const n=await prisma.workLog.count({where:{companyId:c.companyId,memberId:c.memberId,workDate:{gte:ws,lte:we}}});if(!n)return bad("Add at least one entry before submitting.");

 const ex=await prisma.timesheet.findUnique({where:{memberId_weekStart:{memberId:c.memberId,weekStart:ws}}});if(ex&&(ex.status==="SUBMITTED"||ex.status==="APPROVED"))return bad("This week is already submitted.");

 await prisma.timesheet.upsert({where:{memberId_weekStart:{memberId:c.memberId,weekStart:ws}},update:{status:"SUBMITTED",submittedAt:new Date()},create:{companyId:c.companyId,memberId:c.memberId,weekStart:ws,status:"SUBMITTED",submittedAt:new Date()}});return {ok:true}}

export async function teamTimesheets(c:Ctx,i:{weekStart?:unknown}={}){

 needAdmin(c);const ws=monday(i.weekStart?dateStr(i.weekStart,"Week"):todayStr()),we=addDays(ws,6),names=await nameMap(c);

 const logs=await prisma.workLog.groupBy({by:["memberId"],where:{companyId:c.companyId,workDate:{gte:ws,lte:we}},_sum:{hours:true}});

 const sheets=await prisma.timesheet.findMany({where:{companyId:c.companyId,weekStart:ws}});

 return {weekStart:ymd(ws),rows:logs.map(l=>({own:l.memberId===c.memberId,memberId:l.memberId,name:names[l.memberId]??"",total:num(l._sum.hours),status:sheets.find(s=>s.memberId===l.memberId)?.status??"DRAFT"}))}}

export async function timesheetDetails(c:Ctx,i:{memberId:unknown;weekStart:unknown}){

 needAdmin(c);
 const m=await member(c,i.memberId as string);
 if(m.id===c.memberId)return forbid("You cannot review your own timesheet.");
 const ws=monday(dateStr(i.weekStart,"Week")),we=addDays(ws,6);
 const ts=await prisma.timesheet.findUnique({where:{memberId_weekStart:{memberId:m.id,weekStart:ws}}});
 if(!ts||ts.companyId!==c.companyId)return missing("Timesheet not found.");
 const logs=await prisma.workLog.findMany({where:{companyId:c.companyId,memberId:m.id,workDate:{gte:ws,lte:we}},orderBy:[{workDate:"asc"},{createdAt:"asc"}]});
 const total=Math.round(logs.reduce((sum,l)=>sum+num(l.hours),0)*100)/100;
 return {memberId:m.id,name:(await nameMap(c))[m.id]??"",weekStart:ymd(ws),weekEnd:ymd(we),total,status:ts.status,logs:logs.map(l=>({id:l.id,date:ymd(l.workDate),start:l.startTime,end:l.endTime,lunchMinutes:l.lunchMinutes,hours:num(l.hours),note:l.note}))};
}

export async function decideTimesheet(c:Ctx,i:{memberId:unknown;weekStart:unknown;decision:unknown}){

 needAdmin(c);const m=await member(c,i.memberId as string),d=oneOf(i.decision,["APPROVED","SENT_BACK"] as const,"Decision");if(m.id===c.memberId)return forbid("Nobody approves their own timesheet.");

 const ws=monday(dateStr(i.weekStart,"Week"));const ts=await prisma.timesheet.findUnique({where:{memberId_weekStart:{memberId:m.id,weekStart:ws}}});if(!ts||ts.companyId!==c.companyId||ts.status!=="SUBMITTED")return bad("That timesheet is not waiting for a decision.");

 await prisma.timesheet.update({where:{id:ts.id},data:{status:d,decidedById:c.memberId,decidedAt:new Date()}});return {ok:true}}



// ---------------- checklists ----------------

async function onLeave(c:Ctx,day:string){return !!(await prisma.leaveRequest.findFirst({where:{companyId:c.companyId,memberId:c.memberId,status:"APPROVED",fromDate:{lte:toDate(day)},toDate:{gte:toDate(day)}}}))}

export async function listChecklists(c:Ctx){

 const today=todayStr(),d=toDate(today),weekend=[0,6].includes(d.getUTCDay());

 const holiday=!!(await prisma.holiday.findFirst({where:{companyId:c.companyId,date:d}}));const leave=await onLeave(c,today);

 const cl=await prisma.checklist.findMany({where:{companyId:c.companyId,active:true,OR:[{assigneeId:null},{assigneeId:c.memberId}]},include:{checklistItems:{orderBy:{sortOrder:"asc"},include:{checklistTicks:{where:{memberId:c.memberId,forDate:d}}}}},orderBy:{createdAt:"asc"}});

 return cl.map(x=>({id:x.id,title:x.title,frequency:x.frequency,photoRequired:x.photoRequired,dueToday:!(x.frequency==="DAILY"&&(weekend||holiday||leave)),

  items:x.checklistItems.map(it=>({id:it.id,text:it.text,done:it.checklistTicks.length>0,note:it.checklistTicks[0]?.note??"",photoName:it.checklistTicks[0]?.photoName??""}))}))}

export async function createChecklist(c:Ctx,i:{title:unknown;items:unknown;photoRequired?:unknown;frequency?:unknown}){

 needAdmin(c,"Only admins and managers create checklists.");const title=str(i.title,"Title",{max:150}),items=(Array.isArray(i.items)?i.items:[]).map(x=>str(x,"Item",{max:200}));if(!items.length)return bad("Add at least one item.");

 const f=oneOf(i.frequency??"DAILY",["DAILY","WEEKLY","MONTHLY","BEFORE_SESSION"] as const,"Frequency");

 const x=await prisma.checklist.create({data:{companyId:c.companyId,title,frequency:f,photoRequired:!!i.photoRequired,checklistItems:{create:items.map((text,n)=>({text,sortOrder:n}))}}});return {id:x.id}}

export async function tickItem(c:Ctx,i:{itemId:unknown;note?:unknown;photoName?:unknown}){

 const it=await prisma.checklistItem.findFirst({where:{id:str(i.itemId,"Item"),checklist:{companyId:c.companyId,active:true,OR:[{assigneeId:null},{assigneeId:c.memberId}]}},include:{checklist:true}});if(!it)return missing("Checklist item not found.");

 const photo=optStr(i.photoName,"Photo",200);if(it.checklist.photoRequired&&!photo)return bad("A photo is required for this checklist.");

 const d=toDate(todayStr());await prisma.checklistTick.upsert({where:{itemId_memberId_forDate:{itemId:it.id,memberId:c.memberId,forDate:d}},update:{note:optStr(i.note,"Note",300),photoName:photo},create:{itemId:it.id,memberId:c.memberId,forDate:d,note:optStr(i.note,"Note",300),photoName:photo}});return {ok:true}}

export async function untickItem(c:Ctx,i:{itemId:unknown}){await prisma.checklistTick.deleteMany({where:{itemId:str(i.itemId,"Item"),memberId:c.memberId,forDate:toDate(todayStr()),item:{checklist:{companyId:c.companyId}}}});return {ok:true}}

export async function checklistTeamStatus(c:Ctx){needAdmin(c);const rows=await prisma.checklistTick.groupBy({by:["memberId"],where:{forDate:toDate(todayStr()),item:{checklist:{companyId:c.companyId}}},_count:true});const n=await nameMap(c);return rows.map(r=>({name:n[r.memberId]??"",ticks:r._count}))}



// ---------------- expenses ----------------

const CATS=["TRAVEL","FOOD","STAY","KITS","OTHER"] as const;

const expRow=(e:any,names:Record<string,string>,me:string)=>({own:e.memberId===me,id:e.id,memberId:e.memberId,name:names[e.memberId]??"",category:e.category,amount:num(e.amount),approvedAmount:e.approvedAmount==null?null:num(e.approvedAmount),note:e.note??"",receiptName:e.receiptName,status:e.status,date:ymd(e.createdAt)});

/**
 * Expense approval hierarchy:
 * - Employees and staff roles -> Admin/Manager
 * - Admin/Manager claims -> Owner
 * - Owner cannot create or approve personal claims
 *
 * CompanyMember.role is stored as a string. Both "admin" and "manager"
 * represent the Manager approval level in existing records.
 */
type ExpenseClaimantLevel = "employee" | "manager" | "owner";

function expenseClaimantLevel(role:unknown):ExpenseClaimantLevel{
 const value=String(role??"employee").trim().toLowerCase();
 if(value==="owner")return "owner";
 if(value==="admin"||value==="manager")return "manager";
 return "employee";
}

function expenseClaimsForApprover(role:Ctx["role"]){
 // Manager sees employee/staff claims; Owner sees Manager claims only.
 return role==="owner"
  ? {in:["admin","manager"]}
  : {notIn:["owner","admin","manager"]};
}

async function expenseMemberRole(c:Ctx,memberId:string):Promise<ExpenseClaimantLevel>{
 const claimant=await prisma.companyMember.findFirst({
  where:{id:memberId,companyId:c.companyId},
  select:{role:true},
 });
 if(!claimant)return missing("Expense claimant is no longer a company member.");
 return expenseClaimantLevel(claimant.role);
}

export async function myExpenses(c:Ctx){
 if(c.role==="owner")return forbid("Owner accounts use Team Expenses and cannot submit personal expense claims.");
 const n=await nameMap(c);
 return (await prisma.expenseClaim.findMany({
  where:{companyId:c.companyId,memberId:c.memberId},
  orderBy:{createdAt:"desc"},
 })).map(e=>expRow(e,n,c.memberId));
}

export async function createExpense(c:Ctx,i:{category:unknown;amount:unknown;note?:unknown;receiptName:unknown}){
 if(c.role==="owner")return forbid("Owners cannot submit personal expense claims.");
 const cat=oneOf(String(i.category).toUpperCase(),CATS,"Category");
 const amount=money(i.amount,"Amount");
 const receipt=str(i.receiptName,"Receipt (photo or PDF)",{max:200});
 const e=await prisma.expenseClaim.create({
  data:{companyId:c.companyId,memberId:c.memberId,category:cat,amount,note:optStr(i.note,"Note",300),receiptName:receipt},
 });
 return {id:e.id};
}

export async function teamExpenses(c:Ctx){
 needAdmin(c);
 const n=await nameMap(c);
 const claims=await prisma.expenseClaim.findMany({
  where:{companyId:c.companyId,member:{role:expenseClaimsForApprover(c.role)}},
  orderBy:[{status:"asc"},{createdAt:"desc"}],
 });
 return claims.map(e=>expRow(e,n,c.memberId));
}

export async function decideExpense(c:Ctx,i:{id:unknown;decision:unknown;approvedAmount?:unknown}){
 needAdmin(c);
 const e=await prisma.expenseClaim.findFirst({
  where:{id:str(i.id,"Claim"),companyId:c.companyId},
 });
 if(!e)return missing("Claim not found.");
 if(e.memberId===c.memberId)return forbid("You cannot approve your own expense claim.");

 const claimantLevel=await expenseMemberRole(c,e.memberId);
 if(c.role==="admin"&&claimantLevel!=="employee"){
  return forbid("Managers can approve employee claims only. Manager claims must be approved by the Owner.");
 }
 if(c.role==="owner"&&claimantLevel!=="manager"){
  return forbid("Owners can approve Manager claims only. Employee claims are approved by their Manager.");
 }
 if(c.role!=="admin"&&c.role!=="owner"){
  return forbid("Only a Manager or Owner can approve expense claims.");
 }
 if(e.status!=="PENDING")return bad("This claim is already decided.");

 const decision=oneOf(i.decision,["APPROVED","REJECTED"] as const,"Decision");
 let approvedAmount:number|null=null;
 if(decision==="APPROVED"){
  approvedAmount=i.approvedAmount===undefined||i.approvedAmount===""
   ? num(e.amount)
   : money(i.approvedAmount,"Approved amount");
  if(approvedAmount>num(e.amount))return bad("Approved amount cannot be more than the claim.");
 }

 await prisma.expenseClaim.update({
  where:{id:e.id},
  data:{status:decision,approvedAmount,decidedById:c.memberId,decidedAt:new Date()},
 });
 return {ok:true};
}

export async function markExpensePaid(c:Ctx,i:{id:unknown}){
 needAdmin(c);
 const id=str(i.id,"Claim");
 const e=await prisma.expenseClaim.findFirst({where:{id,companyId:c.companyId}});
 if(!e)return missing("Claim not found.");

 const claimantLevel=await expenseMemberRole(c,e.memberId);
 if(c.role==="admin"&&claimantLevel!=="employee"){
  return forbid("Managers can mark employee claims as paid only.");
 }
 if(c.role==="owner"&&claimantLevel!=="manager"){
  return forbid("Owners can mark Manager claims as paid only.");
 }
 if(c.role!=="admin"&&c.role!=="owner"){
  return forbid("Only a Manager or Owner can mark expense claims as paid.");
 }
 if(e.status!=="APPROVED")return bad("Only approved claims can be marked paid.");

 await prisma.expenseClaim.update({
  where:{id:e.id},
  data:{status:"PAID",paidAt:new Date()},
 });
 return {ok:true};
}

// ---------------- helpdesk ----------------

export async function listTickets(c:Ctx){

 const n=await nameMap(c);const ts=await prisma.helpdeskTicket.findMany({where:{companyId:c.companyId,...(isAdmin(c)?{}:{requesterId:c.memberId})},include:{helpdeskComments:{orderBy:{createdAt:"asc"}}},orderBy:{createdAt:"desc"}});

 return ts.map(t=>({id:t.id,category:t.category,description:t.description,priority:t.priority,status:t.status,requesterId:t.requesterId,requesterName:n[t.requesterId]??"",assigneeId:t.assigneeId,assigneeName:t.assigneeId?n[t.assigneeId]:"",createdAt:t.createdAt.toISOString(),updatedAt:t.updatedAt.toISOString(),comments:t.helpdeskComments.map(x=>({id:x.id,by:n[x.authorId]??"",body:x.body,createdAt:x.createdAt.toISOString()}))}))}

export async function createTicket(c:Ctx,i:{category:unknown;description:unknown;priority?:unknown}){

 const t=await prisma.helpdeskTicket.create({data:{companyId:c.companyId,requesterId:c.memberId,category:str(i.category,"Category",{max:60}),description:str(i.description,"Request",{max:1000}),priority:oneOf(i.priority??"NORMAL",["NORMAL","HIGH"] as const,"Priority")}});return {id:t.id}}

async function ticket(c:Ctx,id:unknown){const t=await prisma.helpdeskTicket.findFirst({where:{id:str(id,"Request"),companyId:c.companyId}});if(!t)return missing("Request not found.");return t}

export async function assignTicket(c:Ctx,i:{id:unknown}){needAdmin(c);const t=await ticket(c,i.id);await prisma.helpdeskTicket.update({where:{id:t.id},data:{assigneeId:c.memberId}});return {ok:true}}

export async function setTicketStatus(c:Ctx,i:{id:unknown;status:unknown}){needAdmin(c);const t=await ticket(c,i.id);await prisma.helpdeskTicket.update({where:{id:t.id},data:{status:oneOf(i.status,["OPEN","IN_PROGRESS","DONE"] as const,"Status")}});return {ok:true}}

export async function commentTicket(c:Ctx,i:{id:unknown;body:unknown}){const t=await ticket(c,i.id);if(!isAdmin(c)&&t.requesterId!==c.memberId)return forbid();

 await prisma.helpdeskComment.create({data:{ticketId:t.id,authorId:c.memberId,body:str(i.body,"Comment",{max:500})}});return {ok:true}}



// ---------------- leave (HR) ----------------

const isWeekend=(d:Date)=>[0,6].includes(d.getUTCDay()); // weekly offs default Saturday and Sunday

async function workingDays(c:Ctx,from:Date,to:Date){const hol=new Set((await prisma.holiday.findMany({where:{companyId:c.companyId,date:{gte:from,lte:to}}})).map(h=>ymd(h.date)));let n=0;for(let d=new Date(from);d<=to;d.setUTCDate(d.getUTCDate()+1))if(!isWeekend(d)&&!hol.has(ymd(d)))n++;return n}

export async function leaveBalances(c:Ctx,year:number=new Date().getUTCFullYear()){

 const from=new Date(Date.UTC(year,0,1)),to=new Date(Date.UTC(year,11,31));

 const types=await prisma.leaveType.findMany({where:{companyId:c.companyId,active:true},orderBy:{createdAt:"asc"}});

 const rs=await prisma.leaveRequest.findMany({where:{companyId:c.companyId,memberId:c.memberId,status:{in:["PENDING","APPROVED"]},fromDate:{gte:from,lte:to}}});

 return types.map(t=>{const used=rs.filter(r=>r.leaveTypeId===t.id&&r.status==="APPROVED").reduce((a,r)=>a+num(r.days),0),pending=rs.filter(r=>r.leaveTypeId===t.id&&r.status==="PENDING").reduce((a,r)=>a+num(r.days),0);

  return {id:t.id,name:t.name,unlimited:t.unlimited,total:t.daysPerYear,used,pending,left:t.unlimited||t.daysPerYear==null?null:t.daysPerYear-used-pending}})}

const leaveRow=(r:any,n:Record<string,string>,me:string)=>({own:r.memberId===me,id:r.id,memberId:r.memberId,name:n[r.memberId]??"",type:r.leaveType.name,from:ymd(r.fromDate),to:ymd(r.toDate),days:num(r.days),reason:r.reason??"",status:r.status,decidedBy:r.decidedById?n[r.decidedById]:""});

export async function myLeave(c:Ctx){const n=await nameMap(c);return (await prisma.leaveRequest.findMany({where:{companyId:c.companyId,memberId:c.memberId},include:{leaveType:true},orderBy:{fromDate:"desc"}})).map(r=>leaveRow(r,n,c.memberId))}

export async function requestLeave(c:Ctx,i:{typeId:unknown;from:unknown;to:unknown;reason?:unknown}){

 const type=await prisma.leaveType.findFirst({where:{id:str(i.typeId,"Leave type"),companyId:c.companyId,active:true}});if(!type)return bad("Pick a leave type.");

 const from=toDate(dateStr(i.from,"From")),to=toDate(dateStr(i.to,"To"));if(to<from)return bad("The end date is before the start date.");if(from.getUTCFullYear()!==to.getUTCFullYear())return bad("Leave across two years must be requested as two separate requests.");

 const days=await workingDays(c,from,to);if(days<1)return bad("No working days in that range. Weekly offs and holidays are not counted.");

 const overlap=await prisma.leaveRequest.findFirst({where:{companyId:c.companyId,memberId:c.memberId,status:{in:["PENDING","APPROVED"]},fromDate:{lte:to},toDate:{gte:from}}});if(overlap)return bad("You already have leave in that period.");

 if(!type.unlimited&&type.daysPerYear!=null){const b=(await leaveBalances(c,from.getUTCFullYear())).find(x=>x.id===type.id);if(b&&b.left!=null&&days>b.left)return bad(`Only ${b.left} ${type.name} day(s) left. Use unpaid leave (LOP).`)}

 const r=await prisma.leaveRequest.create({data:{companyId:c.companyId,memberId:c.memberId,leaveTypeId:type.id,fromDate:from,toDate:to,days,reason:optStr(i.reason,"Reason",300)}});return {id:r.id,days}}

/** HR, Admin and Owner see every request in the company. Employees do not. */

export async function leaveApprovals(c:Ctx){needNotEmployee(c);const n=await nameMap(c);return (await prisma.leaveRequest.findMany({where:{companyId:c.companyId},include:{leaveType:true},orderBy:[{status:"asc"},{fromDate:"desc"}],take:200})).map(r=>leaveRow(r,n,c.memberId))}

export async function decideLeave(c:Ctx,i:{id:unknown;decision:unknown}){

 needNotEmployee(c);const r=await prisma.leaveRequest.findFirst({where:{id:str(i.id,"Request"),companyId:c.companyId}});if(!r)return missing("Leave request not found.");

 if(r.memberId===c.memberId)return forbid("Nobody approves their own leave.");if(r.status!=="PENDING")return bad("This request is already decided.");

 await prisma.leaveRequest.update({where:{id:r.id},data:{status:oneOf(i.decision,["APPROVED","REJECTED"] as const,"Decision"),decidedById:c.memberId,decidedAt:new Date()}});return {ok:true}}



// ---------------- approvals inbox and daily pulse ----------------

export type Pend={kind:string;title:string;fromId:string;fromName:string;go:string};

/** Everything waiting for a decision. HR sees leave only. Employees see nothing. */

async function pendingRaw(c:Ctx):Promise<Pend[]>{

 if(c.role==="employee")return [];const n=await nameMap(c),out:Pend[]=[];

 for(const r of await prisma.leaveRequest.findMany({where:{companyId:c.companyId,status:"PENDING"},include:{leaveType:true}}))out.push({kind:"Leave",title:`${r.leaveType.name} ${ymd(r.fromDate)} to ${ymd(r.toDate)}`,fromId:r.memberId,fromName:n[r.memberId]??"",go:"leave"});

 if(c.role==="hr")return out;

 if(c.role==="admin"||c.role==="owner"){
   const expenseRoleFilter=expenseClaimsForApprover(c.role);
   for(const e of await prisma.expenseClaim.findMany({
    where:{companyId:c.companyId,status:"PENDING",member:{role:expenseRoleFilter}},
   }))out.push({kind:"Expense claims",title:`${e.category} ₹${num(e.amount)}`,fromId:e.memberId,fromName:n[e.memberId]??"",go:"team-expenses"});
  }

  for(const t of await prisma.timesheet.findMany({where:{companyId:c.companyId,status:"SUBMITTED"}}))out.push({kind:"Timesheets",title:`Week of ${ymd(t.weekStart)}`,fromId:t.memberId,fromName:n[t.memberId]??"",go:"timesheets"});

 for(const p of await prisma.project.findMany({where:{companyId:c.companyId,stage:"APPROVAL"}}))out.push({kind:"Projects",title:`${p.name}: approval gate`,fromId:p.leadId,fromName:n[p.leadId]??"",go:"projects"});

 return out}

export async function pendingApprovals(c:Ctx):Promise<(Pend&{own:boolean})[]>{return (await pendingRaw(c)).map(p=>({...p,own:p.fromId===c.memberId}))}

export type PulseItem={tag:string;text:string;sub?:string;go:string};

export async function dailyPulse(c:Ctx){

 const today=todayStr(),admin=isAdmin(c),n=await nameMap(c),items:PulseItem[]=[];

 (await pendingApprovals(c)).filter(p=>p.fromId!==c.memberId).forEach(p=>items.push({tag:"Decide",text:`${p.kind}: ${p.title}`,sub:`From ${p.fromName}`,go:p.go}));

 const ps=await prisma.project.findMany({where:projWhere(c),include:{projectTasks:true}});const load:Record<string,{open:number;late:number}>={};

 for(const p of ps)for(const t of p.projectTasks){if(t.progress>=100)continue;const mine=t.assigneeId===c.memberId,late=!!t.dueDate&&ymd(t.dueDate)<today;

  if(t.updateRequested&&mine)items.push({tag:"Update asked",text:t.title,sub:p.name,go:"work"});

  if(late&&(admin||mine||p.leadId===c.memberId))items.push({tag:"Overdue",text:t.title,sub:`${p.name} · ${t.assigneeId?n[t.assigneeId]:"unassigned"} · due ${ymd(t.dueDate)}`,go:mine?"work":"projects"});

  if(admin&&t.assigneeId){const l=load[n[t.assigneeId]??"?"]??(load[n[t.assigneeId]??"?"]={open:0,late:0});l.open++;if(late)l.late++}}

 for(const f of await prisma.followUp.findMany({where:{companyId:c.companyId,doneAt:null,dueDate:{lte:toDate(today)},...(admin?{}:{forMemberId:c.memberId})}}))items.push({tag:"Follow-up",text:f.what,sub:`${n[f.forMemberId]??""} · ${ymd(f.dueDate)}`,go:"follow-ups"});

 for(const s of await prisma.schoolSession.findMany({where:{companyId:c.companyId,status:"SCHEDULED",sessionDate:{lte:toDate(today)},...(admin?{}:{trainerId:c.memberId})},include:{institution:true}}))items.push({tag:"Log session",text:s.institution.name,sub:`${n[s.trainerId]??""} · ${ymd(s.sessionDate)}`,go:"sessions"});

 for(const h of await prisma.helpdeskTicket.findMany({where:{companyId:c.companyId,status:{not:"DONE"},...(admin?{assigneeId:null}:{requesterId:c.memberId})}}))items.push({tag:"Helpdesk",text:h.description,sub:admin?`${n[h.requesterId]??""} · not assigned`:h.status,go:"helpdesk"});

 const scope=admin?"Whole company: every project and person.":c.role==="hr"?"Your own work, plus leave and people items.":"Your own work and the projects you belong to.";

 return {scope,items,workload:admin?Object.entries(load).map(([name,l])=>({name,...l})):[]}}



// ---------------- plan ----------------

export const ragOf=(t:{target:number;actual:number;deadline:string},today=todayStr())=>{const p=t.target?t.actual*100/t.target:0;if(t.deadline<today&&t.actual<t.target)return "RED";return p>=90?"GREEN":p>=70?"AMBER":"RED"};

export async function planYear(c:Ctx){return (await prisma.planMonth.findMany({where:{companyId:c.companyId},orderBy:[{year:"asc"},{month:"asc"}]})).map(m=>({id:m.id,year:m.year,month:m.month,focus:m.focus??"",status:m.status}))}

export async function savePlanMonth(c:Ctx,i:{year:unknown;month:unknown;focus?:unknown;status?:unknown}){

 needAdmin(c);const year=int(i.year,"Year",2000,2100),month=int(i.month,"Month",1,12),status=oneOf(i.status??"UPCOMING",["DONE","THIS_MONTH","UPCOMING"] as const,"Status"),focus=optStr(i.focus,"Focus",300);

 await prisma.planMonth.upsert({where:{companyId_year_month:{companyId:c.companyId,year,month}},update:{focus,status},create:{companyId:c.companyId,year,month,focus,status}});return {ok:true}}

export async function planTasks(c:Ctx,i:{year?:unknown;month?:unknown}={}){

 const now=new Date(),year=i.year?int(i.year,"Year",2000,2100):now.getUTCFullYear(),month=i.month?int(i.month,"Month",1,12):now.getUTCMonth()+1;const n=await nameMap(c);

 const ts=await prisma.planTask.findMany({where:{companyId:c.companyId,deadline:{gte:new Date(Date.UTC(year,month-1,1)),lte:new Date(Date.UTC(year,month,0))}},orderBy:{deadline:"asc"}});

 return {year,month,tasks:ts.map(t=>({canUpdate:t.ownerId===c.memberId||isAdmin(c),id:t.id,area:t.area,title:t.title,ownerId:t.ownerId,ownerName:n[t.ownerId]??"",deadline:ymd(t.deadline),target:num(t.target),actual:num(t.actual),unit:t.unit,recoveryPlan:t.recoveryPlan??"",rag:ragOf({target:num(t.target),actual:num(t.actual),deadline:ymd(t.deadline)})}))}}

export async function createPlanTask(c:Ctx,i:{area?:unknown;title:unknown;ownerId:unknown;deadline:unknown;target:unknown;unit?:unknown}){

 needAdmin(c,"Only an admin or manager adds plan tasks.");const o=await member(c,i.ownerId as string);

 const title=str(i.title,"Task",{max:200});
 const t=await prisma.$transaction(async tx=>{
  const task=await tx.planTask.create({data:{companyId:c.companyId,area:str(i.area??"General","Area",{max:60}),title,ownerId:o.id,deadline:toDate(dateStr(i.deadline,"Deadline")),target:money(i.target,"Target"),unit:optStr(i.unit,"Unit",30)??"units"}});
  await createInboxNotification(tx,{
   companyId:c.companyId,memberId:o.id,type:"PLAN_TASK_ASSIGNED",
   title:"Plan task assigned",message:`${title} · Deadline ${dateStr(i.deadline,"Deadline")}`,
   target:"plan",entityId:task.id,dedupeKey:`plan-task:${task.id}:${o.id}`,
  });
  return task;
 });return {id:t.id}}

async function planTask(c:Ctx,id:unknown){const t=await prisma.planTask.findFirst({where:{id:str(id,"Task"),companyId:c.companyId}});if(!t)return missing("Plan task not found.");return t}

export async function updatePlanActual(c:Ctx,i:{id:unknown;actual:unknown}){const t=await planTask(c,i.id);if(t.ownerId!==c.memberId&&!isAdmin(c))return forbid("Only the task owner updates progress.");

 await prisma.planTask.update({where:{id:t.id},data:{actual:money(i.actual,"Actual",true)}});return {ok:true}}

export async function setRecoveryPlan(c:Ctx,i:{id:unknown;text:unknown}){const t=await planTask(c,i.id);if(t.ownerId!==c.memberId&&!isAdmin(c))return forbid();

 await prisma.planTask.update({where:{id:t.id},data:{recoveryPlan:optStr(i.text,"Recovery plan",1000)}});return {ok:true}}

/** Unfinished tasks carry into next month (same day, or the last day if the month is shorter). */

export async function carryOver(c:Ctx,i:{year:unknown;month:unknown}){

 needAdmin(c);const y=int(i.year,"Year",2000,2100),m=int(i.month,"Month",1,12);

 const ts=await prisma.planTask.findMany({where:{companyId:c.companyId,deadline:{gte:new Date(Date.UTC(y,m-1,1)),lte:new Date(Date.UTC(y,m,0))}}});let n=0;

 await prisma.$transaction(async tx=>{for(const t of ts){if(num(t.actual)>=num(t.target))continue;if(await tx.planTask.findFirst({where:{carriedFromId:t.id}}))continue;

  const last=new Date(Date.UTC(y,m+1,0)).getUTCDate(),day=Math.min(t.deadline.getUTCDate(),last);

  await tx.planTask.create({data:{companyId:c.companyId,area:t.area,title:t.title,ownerId:t.ownerId,deadline:new Date(Date.UTC(y,m,day)),target:t.target,actual:0,unit:t.unit,carriedFromId:t.id}});n++}});return {carried:n}}

// ---------------- payslip requests ----------------
const PAYSLIP_CATEGORY="Payslip request";
/**
 * An employee asks HR for a payslip (a missing month, a corrected copy, or one for a bank or visa).
 * Stored as a Helpdesk request so it can be tracked, commented on and closed; HR, admins and the owner are notified.
 */
export async function requestPayslip(c:Ctx,i:{period:unknown;reason?:unknown}){
 const period=str(i.period,"Month",{max:7});if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))return bad("Pick the month you need the payslip for.");
 const [y,m]=period.split("-").map(Number);const label=new Date(Date.UTC(y,m-1,1)).toLocaleDateString("en-IN",{month:"long",year:"numeric",timeZone:"UTC"});
 if(new Date(Date.UTC(y,m-1,1))>new Date())return bad("You can only request a payslip for this month or an earlier one.");
 const open=await prisma.helpdeskTicket.findFirst({where:{companyId:c.companyId,requesterId:c.memberId,category:PAYSLIP_CATEGORY,status:{not:"DONE"},description:{startsWith:`Payslip for ${label}`}}});
 if(open)return bad(`You already have an open request for the ${label} payslip.`);
 const reason=optStr(i.reason,"Reason",500);
 const t=await prisma.helpdeskTicket.create({data:{companyId:c.companyId,requesterId:c.memberId,category:PAYSLIP_CATEGORY,description:`Payslip for ${label}${reason?` — ${reason}`:""}`}});
 const managers=await prisma.companyMember.findMany({where:{companyId:c.companyId,status:"active",role:{in:["owner","admin","hr"]},id:{not:c.memberId}},select:{id:true}});
 const n=await nameMap(c);
 for(const mgr of managers)await createInboxNotification(prisma,{companyId:c.companyId,memberId:mgr.id,type:"PAYSLIP_REQUEST",title:"Payslip requested",message:`${n[c.memberId]??"An employee"} asked for the ${label} payslip.`,target:"helpdesk",entityId:t.id,dedupeKey:`payslip-request:${t.id}:${mgr.id}`});
 return {id:t.id,label}}
/** The signed-in person's own payslip requests. */
export async function myPayslipRequests(c:Ctx){
 const rows=await prisma.helpdeskTicket.findMany({where:{companyId:c.companyId,requesterId:c.memberId,category:PAYSLIP_CATEGORY},orderBy:{createdAt:"desc"},take:20});
 return rows.map(t=>({id:t.id,description:t.description,status:t.status,createdAt:t.createdAt.toISOString(),updatedAt:t.updatedAt.toISOString()}))}
