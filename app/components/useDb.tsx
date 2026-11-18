"use client";
import {useCallback,useEffect,useState} from "react";
export type Res<T>={ok:true;data:T}|{ok:false;error:string};
/** Loads data from a server action and lets the screen reload it after every change. */
export function useDb<T>(fn:()=>Promise<Res<T>>,init:T,deps:unknown[]=[]){
 const [data,setData]=useState<T>(init);const [loading,setLoading]=useState(true);const [error,setError]=useState("");
 // eslint-disable-next-line react-hooks/exhaustive-deps
 const reload=useCallback(async()=>{try{const r=await fn();if(r.ok){setData(r.data);setError("")}else setError(r.error)}catch{setError("Could not reach the server.")}setLoading(false)},deps);
 useEffect(()=>{reload()},[reload]);
 return {data,loading,error,reload};
}
/** Runs a change on the server. Shows the error or the success text, then reloads the screen's data. */
export function useAct(reload:()=>void|Promise<void>,setMsg:(m:string)=>void){
 return async function act<T>(p:Promise<Res<T>>,okMsg?:string):Promise<T|null>{
  try{const r=await p;if(!r.ok){setMsg(r.error);return null}if(okMsg)setMsg(okMsg);await reload();return r.data}catch{setMsg("Could not reach the server.");return null}}}
export const Status=({loading,error}:{loading:boolean;error:string})=>loading?<div className="text-sm text-slate-500">Loading…</div>:error?<div className="card !bg-red-50 text-sm text-red-800">{error}</div>:null;
export const fileToBase64=(f:File)=>new Promise<string>((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(",")[1]??"");r.onerror=()=>rej(new Error("read failed"));r.readAsDataURL(f)});
