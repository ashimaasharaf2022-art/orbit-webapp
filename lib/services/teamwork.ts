import {prisma} from "../db";
import {bad,forbid,missing} from "../errors";
import {Ctx,isAdmin,member,nameMap} from "../access";
import {dateStr,optStr,str,timeStr,ymd} from "../validate";

/** If the company sets a Teamwork email domain, only logins on that domain may use Teamwork (PDF rule). */
export async function requireTeamwork(c:Ctx){
 const co=await prisma.company.findUniqueOrThrow({where:{id:c.companyId}});if(!co.teamworkDomain)return;
 const u=await prisma.user.findUniqueOrThrow({where:{id:c.userId}});if(!u.email.toLowerCase().endsWith("@"+co.teamworkDomain.toLowerCase()))forbid("Teamwork is for company email addresses.")}

// ---------------- messages and channels ----------------
/** Staff messages can be read ONLY by people in the conversation. There is no admin view. */
async function myConv(c:Ctx,id:unknown,kinds?:("DIRECT"|"GROUP"|"CHANNEL")[]){
 const cv=await prisma.conversation.findFirst({where:{id:str(id,"Conversation"),companyId:c.companyId,...(kinds?{kind:{in:kinds}}:{}),conversationMembers:{some:{memberId:c.memberId}}},include:{conversationMembers:true}});
 if(!cv)return forbid("You are not in this conversation.");return cv}
export async function listConversations(c:Ctx){
 await requireTeamwork(c);const n=await nameMap(c);
 const cs=await prisma.conversation.findMany({where:{companyId:c.companyId,kind:{in:["DIRECT","GROUP"]},conversationMembers:{some:{memberId:c.memberId}}},include:{conversationMembers:true,chatMessages:{orderBy:{createdAt:"desc"},take:1}},orderBy:{updatedAt:"desc"}});
 return cs.map(x=>({id:x.id,kind:x.kind,title:x.kind==="DIRECT"?(n[x.conversationMembers.find(m=>m.memberId!==c.memberId)?.memberId??""]??"Me"):(x.name??"Group"),last:x.chatMessages[0]?.body??"",memberCount:x.conversationMembers.length}))}
export async function openDirect(c:Ctx,i:{withId:unknown}){
 await requireTeamwork(c);const o=await member(c,i.withId as string);if(o.id===c.memberId)return bad("Pick someone else.");
 const ex=await prisma.conversation.findFirst({where:{companyId:c.companyId,kind:"DIRECT",AND:[{conversationMembers:{some:{memberId:c.memberId}}},{conversationMembers:{some:{memberId:o.id}}}]}});if(ex)return {id:ex.id};
 const cv=await prisma.conversation.create({data:{companyId:c.companyId,kind:"DIRECT",createdById:c.memberId,conversationMembers:{create:[{memberId:c.memberId},{memberId:o.id}]}}});return {id:cv.id}}
export async function createGroup(c:Ctx,i:{name:unknown;memberIds:unknown}){
 await requireTeamwork(c);const ids=[...new Set((Array.isArray(i.memberIds)?i.memberIds:[]).map(String))].filter(x=>x!==c.memberId);if(!ids.length)return bad("Pick at least one person.");for(const id of ids)await member(c,id);
 const cv=await prisma.conversation.create({data:{companyId:c.companyId,kind:"GROUP",name:str(i.name,"Group name",{max:80}),createdById:c.memberId,conversationMembers:{create:[c.memberId,...ids].map(memberId=>({memberId}))}}});return {id:cv.id}}
export async function listMessages(c:Ctx,i:{conversationId:unknown}){
 await requireTeamwork(c);const cv=await myConv(c,i.conversationId),n=await nameMap(c);
 const ms=await prisma.chatMessage.findMany({where:{conversationId:cv.id},orderBy:{createdAt:"asc"},take:500});
 await prisma.conversationMember.updateMany({where:{conversationId:cv.id,memberId:c.memberId},data:{lastReadAt:new Date()}});
 return ms.map(m=>({id:m.id,fromId:m.senderId,fromName:n[m.senderId]??"",body:m.body,mine:m.senderId===c.memberId,at:m.createdAt.toISOString()}))}
export async function sendMessage(c:Ctx,i:{conversationId:unknown;body:unknown}){
 await requireTeamwork(c);const cv=await myConv(c,i.conversationId);await prisma.$transaction([prisma.chatMessage.create({data:{conversationId:cv.id,senderId:c.memberId,body:str(i.body,"Message",{max:2000})}}),prisma.conversation.update({where:{id:cv.id},data:{updatedAt:new Date()}})]);return {ok:true}}

export async function listChannels(c:Ctx){
 await requireTeamwork(c);const cs=await prisma.conversation.findMany({where:{companyId:c.companyId,kind:"CHANNEL"},include:{conversationMembers:true},orderBy:{name:"asc"}});
 return cs.map(x=>({id:x.id,name:x.name??"",members:x.conversationMembers.length,joined:x.conversationMembers.some(m=>m.memberId===c.memberId)}))}
export async function createChannel(c:Ctx,i:{name:unknown}){
 await requireTeamwork(c);const name=str(i.name,"Channel name",{max:60}).toLowerCase().replace(/\s+/g,"-");if(await prisma.conversation.findFirst({where:{companyId:c.companyId,kind:"CHANNEL",name}}))return bad("That channel already exists.");
 const cv=await prisma.conversation.create({data:{companyId:c.companyId,kind:"CHANNEL",name,createdById:c.memberId,conversationMembers:{create:[{memberId:c.memberId}]}}});return {id:cv.id}}
export async function joinChannel(c:Ctx,i:{id:unknown}){
 await requireTeamwork(c);const cv=await prisma.conversation.findFirst({where:{id:str(i.id,"Channel"),companyId:c.companyId,kind:"CHANNEL"}});if(!cv)return missing();
 await prisma.conversationMember.upsert({where:{conversationId_memberId:{conversationId:cv.id,memberId:c.memberId}},update:{},create:{conversationId:cv.id,memberId:c.memberId}});return {ok:true}}
export async function leaveChannel(c:Ctx,i:{id:unknown}){await requireTeamwork(c);await prisma.conversationMember.deleteMany({where:{conversationId:str(i.id,"Channel"),memberId:c.memberId,conversation:{companyId:c.companyId,kind:"CHANNEL"}}});return {ok:true}}

// ---------------- shared files ----------------
const MAX_FILE=10*1024*1024,MAX_TOTAL=2*1024*1024*1024;
const folderWhere=(c:Ctx)=>isAdmin(c)?{companyId:c.companyId}:{companyId:c.companyId,OR:[{accessAll:true},{folderMembers:{some:{memberId:c.memberId}}}]}; // admins open every folder
export async function listFolders(c:Ctx){
 await requireTeamwork(c);return (await prisma.folder.findMany({where:{...folderWhere(c),parentId:null},include:{folderMembers:true,sharedFiles:{select:{id:true}}},orderBy:{name:"asc"}})).map(f=>({id:f.id,name:f.name,accessAll:f.accessAll,people:f.folderMembers.length,files:f.sharedFiles.length}))}
export async function createFolder(c:Ctx,i:{name:unknown;memberIds?:unknown}){
 await requireTeamwork(c);const ids=[...new Set((Array.isArray(i.memberIds)?i.memberIds:[]).map(String))].filter(x=>x!==c.memberId);for(const id of ids)await member(c,id);
 const f=await prisma.folder.create({data:{companyId:c.companyId,name:str(i.name,"Folder name",{max:100}),createdById:c.memberId,accessAll:ids.length===0,folderMembers:ids.length?{create:[c.memberId,...ids].map(memberId=>({memberId}))}:undefined}});return {id:f.id}}
async function folder(c:Ctx,id:unknown){const f=await prisma.folder.findFirst({where:{id:str(id,"Folder"),...folderWhere(c)}});if(!f)return forbid("You cannot open this folder.");return f}
export async function listFiles(c:Ctx,i:{folderId:unknown}){
 await requireTeamwork(c);const f=await folder(c,i.folderId),n=await nameMap(c);
 return (await prisma.sharedFile.findMany({where:{folderId:f.id,companyId:c.companyId},select:{id:true,name:true,sizeBytes:true,uploadedById:true,createdAt:true},orderBy:{createdAt:"desc"}})).map(x=>({id:x.id,name:x.name,kb:Math.max(1,Math.round(x.sizeBytes/1024)),by:n[x.uploadedById]??"",date:ymd(x.createdAt)}))}
export async function uploadFile(c:Ctx,i:{folderId:unknown;name:unknown;mimeType?:unknown;dataBase64:unknown}){
 await requireTeamwork(c);const f=await folder(c,i.folderId),b64=typeof i.dataBase64==="string"?i.dataBase64:"";const buf=Buffer.from(b64,"base64");
 if(!buf.length)return bad("The file is empty.");if(buf.length>MAX_FILE)return bad("Files are limited to 10 MB.");
 const total=Number((await prisma.sharedFile.aggregate({where:{companyId:c.companyId},_sum:{sizeBytes:true}}))._sum.sizeBytes??0);if(total+buf.length>MAX_TOTAL)return bad("The company file storage (2 GB) is full.");
 const x=await prisma.sharedFile.create({data:{companyId:c.companyId,folderId:f.id,name:str(i.name,"File name",{max:200}),mimeType:optStr(i.mimeType,"Type",100),sizeBytes:buf.length,data:buf,uploadedById:c.memberId}});return {id:x.id}}
export async function downloadFile(c:Ctx,i:{id:unknown}){
 await requireTeamwork(c);const x=await prisma.sharedFile.findFirst({where:{id:str(i.id,"File"),companyId:c.companyId,folder:folderWhere(c)}});if(!x)return forbid("You cannot open this file.");
 return {name:x.name,mimeType:x.mimeType??"application/octet-stream",dataBase64:Buffer.from(x.data).toString("base64")}}

// ---------------- meetings ----------------
export async function listMeetings(c:Ctx){
 await requireTeamwork(c);const n=await nameMap(c);
 const ms=await prisma.meeting.findMany({where:{companyId:c.companyId,OR:[{organiserId:c.memberId},{meetingAttendees:{some:{memberId:c.memberId}}}]},include:{meetingAttendees:true},orderBy:{startsAt:"asc"}});
 return ms.map(m=>({id:m.id,title:m.title,date:ymd(m.startsAt),time:m.startsAt.toISOString().slice(11,16),link:m.link??"",agenda:m.agenda??"",notes:m.notes??"",organiserId:m.organiserId,organiserName:n[m.organiserId]??"",
  invitees:m.meetingAttendees.map(a=>({id:a.memberId,name:n[a.memberId]??"",response:a.response})),myResponse:m.meetingAttendees.find(a=>a.memberId===c.memberId)?.response??null}))}
export async function createMeeting(c:Ctx,i:{title:unknown;date:unknown;time:unknown;link?:unknown;agenda?:unknown;inviteeIds:unknown}){
 await requireTeamwork(c);const ids=[...new Set((Array.isArray(i.inviteeIds)?i.inviteeIds:[]).map(String))].filter(x=>x!==c.memberId);if(!ids.length)return bad("Invite at least one person.");for(const id of ids)await member(c,id);
 const link=optStr(i.link,"Link",300);if(link&&!/^https?:\/\//i.test(link))return bad("The meeting link must start with http:// or https://");
 const m=await prisma.meeting.create({data:{companyId:c.companyId,title:str(i.title,"Title",{max:150}),startsAt:new Date(`${dateStr(i.date,"Date")}T${timeStr(i.time,"Time")}:00.000Z`),link,agenda:optStr(i.agenda,"Agenda",1000),organiserId:c.memberId,meetingAttendees:{create:ids.map(memberId=>({memberId}))}}});return {id:m.id}}
async function myMeeting(c:Ctx,id:unknown){const m=await prisma.meeting.findFirst({where:{id:str(id,"Meeting"),companyId:c.companyId,OR:[{organiserId:c.memberId},{meetingAttendees:{some:{memberId:c.memberId}}}]}});if(!m)return forbid("You are not part of this meeting.");return m}
export async function respondMeeting(c:Ctx,i:{meetingId:unknown;response:unknown}){
 await requireTeamwork(c);const m=await myMeeting(c,i.meetingId),r=String(i.response).toUpperCase();if(!["YES","MAYBE","NO"].includes(r))return bad("Reply yes, maybe or no.");
 const u=await prisma.meetingAttendee.updateMany({where:{meetingId:m.id,memberId:c.memberId},data:{response:r as "YES"|"MAYBE"|"NO"}});if(!u.count)return bad("You were not invited.");return {ok:true}}
export async function saveMeetingNotes(c:Ctx,i:{meetingId:unknown;notes:unknown}){await requireTeamwork(c);const m=await myMeeting(c,i.meetingId);await prisma.meeting.update({where:{id:m.id},data:{notes:optStr(i.notes,"Notes",4000)}});return {ok:true}}
