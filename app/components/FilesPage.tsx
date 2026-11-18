"use client";
import {useState} from "react";
import {getPeople} from "../actions/auth";
import {createFolder,downloadFile,listFiles,listFolders,uploadFile} from "../actions/teamwork";
import {Status,fileToBase64,useAct,useDb} from "./useDb";
import {Msg,inp} from "./useLS";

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
 const upload=async(f?:File)=>{if(!f||!sel)return;if(f.size>10*1024*1024){setMsg("Files are limited to 10 MB.");return}await act(uploadFile({folderId:sel,name:f.name,mimeType:f.type,dataBase64:await fileToBase64(f)}),"Uploaded.")};
 const download=async(id:string)=>{const r=await downloadFile({id});if(!r.ok){setMsg(r.error);return}const a=document.createElement("a");a.href=`data:${r.data.mimeType};base64,${r.data.dataBase64}`;a.download=r.data.name;a.click()};
 return <div className="space-y-3">
  <div><h1 className="text-2xl font-semibold">Files</h1><p className="text-sm text-slate-500">Shared folders for all staff or chosen people. {admin?"As admin you can open every folder. ":""}10 MB per file, 2 GB in all.</p></div>
  <Msg m={msg}/><Status loading={fo.loading} error={fo.error}/>
  <div className="card space-y-2">
   <div className="flex flex-wrap gap-2"><input value={nn} onChange={e=>setNn(e.target.value)} placeholder="New folder" className={inp}/><button className="btn" disabled={!nn.trim()} onClick={async()=>{if(await act(createFolder({name:nn,memberIds:who}),"Folder created")){setNn("");setWho([])}}}>Create folder</button></div>
   <div className="flex flex-wrap gap-2 text-xs"><span className="text-slate-500">Limit to (empty = all staff):</span>{people.map(p=><label key={p.id} className="flex items-center gap-1"><input type="checkbox" checked={who.includes(p.id)} onChange={()=>setWho(who.includes(p.id)?who.filter(x=>x!==p.id):[...who,p.id])}/>{p.name}</label>)}</div>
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
    {sel?<><div className="flex flex-wrap gap-2"><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search files" className={`${inp} flex-1`}/><label className="inline-flex cursor-pointer items-center rounded-full bg-[#1F6CB4] px-4 py-2 text-sm font-medium text-white hover:bg-[#225FAD]">Choose file<input type="file" className="hidden" onChange={e=>{upload(e.target.files?.[0]);e.currentTarget.value="";}}/></label></div>
     {files.data.filter(x=>x.name.toLowerCase().includes(q.toLowerCase())).map(x=><div key={x.id} className="flex items-center justify-between border-t py-1 text-sm dark:border-[#1e3238]"><button className="text-left text-[#1F6CB4] underline" onClick={()=>download(x.id)}>{x.name}</button><span className="text-xs text-slate-500">{x.kb} KB · {x.by}</span></div>)}
     {!files.loading&&!files.data.length&&<div className="flex min-h-20 items-center justify-center text-sm text-slate-500">This folder is empty. Choose a file to upload.</div>}
    </>:<div className="flex min-h-28 flex-col items-center justify-center text-center">
      <div className="text-2xl">📂</div><div className="mt-1 text-sm font-medium">{fo.data.length?"Select a folder":"Your shared files will appear here"}</div><p className="text-xs text-slate-500">{fo.data.length?"Choose a folder from the left to view or upload its files.":"Create your first folder using the form above."}</p>
    </div>}
   </div>
  </div>
 </div>;
}
