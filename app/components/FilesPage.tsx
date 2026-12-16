"use client";
import {useState} from "react";
import {getPeople} from "../actions/auth";
import {createFolder,downloadFile,listFiles,listFolders,uploadFile} from "../actions/teamwork";
import {Status,fileToBase64,useAct,useDb} from "./useDb";
import {Msg,inp} from "./useLS";
import {FilePicker,PeoplePicker} from "./ui";

export default function FilesPage({role}:{role:string;company?:string;user?:string}){
 const admin=role==="owner"||role==="admin";
 const fo=useDb(listFolders,[] as {id:string;name:string;accessAll:boolean;people:number;files:number}[]);
 const {data:people}=useDb(getPeople,[] as {id:string;name:string}[]);
 const [sel,setSel]=useState<string|null>(null);
 const files=useDb(()=>sel?listFiles({folderId:sel}):Promise.resolve({ok:true as const,data:[] as {id:string;name:string;kb:number;by:string;date:string}[]}),[] as {id:string;name:string;kb:number;by:string;date:string}[],[sel]);
 const [q,setQ]=useState("");
 const [msg,setMsg]=useState("");
 const act=useAct(async()=>{await fo.reload();await files.reload()},setMsg);
 const [nn,setNn]=useState("");
 const [who,setWho]=useState<string[]>([]);
 const [access,setAccess]=useState<"all"|"some">("all");
 const upload=async(f?:File)=>{if(!f||!sel)return;if(f.size>10*1024*1024){setMsg("Files are limited to 10 MB.");return}await act(uploadFile({folderId:sel,name:f.name,mimeType:f.type,dataBase64:await fileToBase64(f)}),"Uploaded.")};
 const download=async(id:string)=>{const r=await downloadFile({id});if(!r.ok){setMsg(r.error);return}const a=document.createElement("a");a.href=`data:${r.data.mimeType};base64,${r.data.dataBase64}`;a.download=r.data.name;a.click()};
 return <div className="space-y-3">
  <div><h1 className="text-2xl font-semibold">Files</h1><p className="text-sm text-slate-500">Share folders with all staff or with selected people. {admin?"As admin you can open every folder. ":""}10 MB per file, 2 GB in total.</p></div>
  <Msg m={msg}/><Status loading={fo.loading} error={fo.error}/>
  <div className="card space-y-3">
   <h2 className="font-semibold">New folder</h2>
   <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
    <input value={nn} onChange={e=>setNn(e.target.value)} placeholder="Folder name" aria-label="Folder name" className={inp}/>
    <div role="radiogroup" aria-label="Who can open this folder" className="flex overflow-hidden rounded-xl border border-[#D8E5F1] text-sm dark:border-[#1e3238]">{([["all","All staff"],["some","Selected people"]] as const).map(([k,l])=><button key={k} type="button" role="radio" aria-checked={access===k} onClick={()=>setAccess(k)} className={`px-4 py-2 ${access===k?"bg-[#1F6CB4] text-white":"bg-white dark:bg-[#132126]"}`}>{l}</button>)}</div>
   </div>
   {access==="some"&&<PeoplePicker people={people} value={who} onChange={setWho} label="People who can open it" placeholder="Search staff by name…"/>}
   <div className="flex justify-end"><button className="btn" disabled={!nn.trim()||(access==="some"&&!who.length)} onClick={async()=>{if(await act(createFolder({name:nn,memberIds:access==="some"?who:[]}),"Folder created")){setNn("");setWho([]);setAccess("all")}}}>Create folder</button></div>
  </div>
  <div className="grid gap-3 md:grid-cols-[260px_1fr]">
   <div className="card min-h-36 space-y-1">
    {fo.data.map(r=><button key={r.id} onClick={()=>setSel(r.id)} className={`block w-full rounded-lg px-2 py-2 text-left text-sm ${sel===r.id?"bg-[#E8F1FA] text-[#1F6CB4]":"hover:bg-slate-100 dark:hover:bg-slate-700"}`}>
      <span>📁 {r.name}</span><div className="text-[10px] text-slate-400">{r.accessAll?"All staff":`${r.people} people`} · {r.files} file(s)</div>
    </button>)}
    {!fo.loading&&!fo.error&&!fo.data.length&&<div className="flex min-h-28 flex-col items-center justify-center px-3 text-center">
      <div className="text-2xl">📁</div><div className="mt-1 text-sm font-medium">No folders yet</div><p className="text-xs text-slate-500">Create a folder above to start sharing files.</p>
    </div>}
   </div>
   <div className="card min-h-36 space-y-2">
    {sel?<><div className="flex flex-wrap gap-2"><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search files" className={`${inp} flex-1`}/><FilePicker label="Upload file" fileName="Max 10 MB" onPick={f=>upload(f[0])}/></div>
     {files.data.filter(x=>x.name.toLowerCase().includes(q.toLowerCase())).map(x=><div key={x.id} className="flex items-center justify-between border-t py-1 text-sm dark:border-[#1e3238]"><button className="text-left text-[#1F6CB4] underline" onClick={()=>download(x.id)}>{x.name}</button><span className="text-xs text-slate-500">{x.kb} KB · {x.by}</span></div>)}
     {!files.loading&&!files.data.length&&<div className="flex min-h-20 items-center justify-center text-sm text-slate-500">This folder is empty. Choose a file to upload.</div>}
    </>:<div className="flex min-h-28 flex-col items-center justify-center text-center">
      <div className="text-2xl">📂</div><div className="mt-1 text-sm font-medium">{fo.data.length?"Select a folder":"Your shared files will appear here"}</div><p className="text-xs text-slate-500">{fo.data.length?"Choose a folder from the left to view or upload its files.":"Create your first folder using the form above."}</p>
    </div>}
   </div>
  </div>
 </div>;
}
