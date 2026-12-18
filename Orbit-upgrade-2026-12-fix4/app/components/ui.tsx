"use client";
/**
 * Shared UI building blocks for Orbit screens. They only use the existing design tokens
 * (.card, .btn, .btn2, the brand blues in globals.css) so every module looks the same.
 */
import {useEffect,useRef,useState,type ReactNode} from "react";
import {Upload,X} from "lucide-react";

export const field="w-full rounded-xl border border-[#D8E5F1] bg-white px-3 py-2 text-sm outline-none focus:border-[#1F6CB4] focus:ring-2 focus:ring-[#1F6CB4]/15 disabled:opacity-60 dark:border-[#1e3238] dark:bg-[#0f1d22]";

export function PageHeader({title,subtitle,actions}:{title:string;subtitle?:string;actions?:ReactNode}){
 return <header className="flex flex-wrap items-end justify-between gap-3"><div className="min-w-0"><h1 className="text-2xl font-semibold">{title}</h1>{subtitle&&<p className="mt-1 max-w-3xl text-sm text-slate-500">{subtitle}</p>}</div>{actions&&<div className="flex flex-wrap items-center gap-2">{actions}</div>}</header>}

export function StatCard({label,value,hint,tone="default",onClick,active}:{label:string;value:ReactNode;hint?:string;tone?:"default"|"good"|"warn"|"bad";onClick?:()=>void;active?:boolean}){
 const color=tone==="good"?"text-emerald-700 dark:text-emerald-400":tone==="warn"?"text-amber-700 dark:text-amber-400":tone==="bad"?"text-red-700 dark:text-red-400":"";
 const body=<><div className="text-xs font-medium text-slate-500">{label}</div><div className={`mt-1 text-2xl font-semibold ${color}`}>{value}</div>{hint&&<div className="mt-0.5 text-xs text-slate-400">{hint}</div>}</>;
 return onClick?<button type="button" onClick={onClick} className={`card text-left transition hover:border-[#1F6CB4] ${active?"!border-[#1F6CB4] ring-2 ring-[#1F6CB4]/15":""}`}>{body}</button>:<div className="card">{body}</div>}

const TONES:Record<string,string>={
 good:"bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
 bad:"bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
 warn:"bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
 info:"bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300",
 brand:"bg-[#EAF3FB] text-[#225FAD] dark:bg-[#1F6CB4]/20 dark:text-sky-200",
 muted:"bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200",
};
/** Maps every status word used across Orbit to one consistent colour. */
export function toneOf(status:string){
 const s=status.toUpperCase();
 if(["WON","CONVERTED","ACTIVE","PAID","DONE","APPROVED","HELD","QUALIFIED"].includes(s))return "good";
 if(["LOST","UNQUALIFIED","INACTIVE","OVERDUE","REJECTED","CANCELLED","MISSED","HIGH"].includes(s))return "bad";
 if(["NEGOTIATION","CONTACTED","IN_PROGRESS","PARTIALLY_PAID","TODAY","PENDING","MEDIUM","QUOTATION_GIVEN"].includes(s))return "warn";
 if(["PROPOSAL","DEMO","UPCOMING"].includes(s))return "info";
 if(["LOW"].includes(s))return "muted";
 return "brand"}
export const human=(s:string)=>s?s.replace(/_/g," ").toLowerCase().replace(/^\w/,x=>x.toUpperCase()):"";
export function Badge({children,tone}:{children:ReactNode;tone?:string}){
 const t=tone??toneOf(String(children));return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[t]??TONES.brand}`}>{typeof children==="string"?human(children):children}</span>}

export function Empty({title,hint,action}:{title:string;hint?:string;action?:ReactNode}){
 return <div className="card flex flex-col items-center gap-2 py-10 text-center"><div className="font-medium">{title}</div>{hint&&<p className="max-w-md text-sm text-slate-500">{hint}</p>}{action}</div>}

export function Field({label,required,hint,children,className=""}:{label:string;required?:boolean;hint?:string;children:ReactNode;className?:string}){
 return <label className={`block text-sm ${className}`}><span className="mb-1 block font-medium text-slate-700 dark:text-slate-200">{label}{required&&<span className="ml-0.5 text-red-600" aria-hidden>*</span>}</span>{children}{hint&&<span className="mt-1 block text-xs text-slate-500">{hint}</span>}</label>}

/** Accessible dialog: Escape and the backdrop close it; focus moves inside on open. */
export function Modal({open,title,subtitle,onClose,children,wide}:{open:boolean;title:string;subtitle?:string;onClose:()=>void;children:ReactNode;wide?:boolean}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!open)return;const k=(e:KeyboardEvent)=>{if(e.key==="Escape")onClose()};document.addEventListener("keydown",k);ref.current?.querySelector<HTMLElement>("input,select,textarea,button")?.focus();return()=>document.removeEventListener("keydown",k)},[open,onClose]);
 if(!open)return null;
 return <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onMouseDown={onClose}>
  <div ref={ref} role="dialog" aria-modal="true" aria-label={title} onMouseDown={e=>e.stopPropagation()} className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl dark:bg-[#132126] ${wide?"sm:max-w-3xl":"sm:max-w-lg"}`}>
   <div className="mb-4 flex items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">{title}</h2>{subtitle&&<p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}</div><button type="button" aria-label="Close" onClick={onClose} className="rounded-full p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"><X size={18}/></button></div>
   {children}</div></div>}

/** A form inside a modal that blocks double submission and shows a busy label. */
export function ModalForm({submitLabel,onSubmit,onCancel,children,danger}:{submitLabel:string;onSubmit:()=>Promise<unknown>;onCancel:()=>void;children:ReactNode;danger?:boolean}){
 const [busy,setBusy]=useState(false);
 return <form className="space-y-3" onSubmit={async e=>{e.preventDefault();if(busy)return;setBusy(true);try{await onSubmit()}finally{setBusy(false)}}}>{children}
  <div className="flex justify-end gap-2 border-t pt-3 dark:border-[#1e3238]"><button type="button" className="rounded-full px-4 py-1.5 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700" onClick={onCancel}>Cancel</button><button type="submit" disabled={busy} className={danger?"rounded-full bg-red-600 px-4 py-1.5 text-sm font-medium text-white disabled:opacity-40":"btn"}>{busy?"Saving…":submitLabel}</button></div></form>}

export const inr=(n:number)=>"₹"+Math.round(n).toLocaleString("en-IN");
export const fmtDate=(s:string)=>s?new Date(s.length===10?s+"T00:00:00":s).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):"—";
export const fmtDateTime=(s:string)=>s?new Date(s).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"}):"—";
export const localToday=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
/** The data a server action returns on success. */
export type Data<F extends (...a:never[])=>Promise<unknown>>=Extract<Awaited<ReturnType<F>>,{ok:true}> extends {data:infer D}?D:never;
/** One row of a list-returning server action. */
export type Row<F extends (...a:never[])=>Promise<unknown>>=Data<F> extends (infer R)[]?R:never;

type Person={id:string;name:string;role?:string;isMe?:boolean};
/**
 * Searchable people picker. Scales to large teams: type to filter, click to add, chips to remove.
 * `multiple=false` gives a single searchable select.
 */
export function PeoplePicker({people,value,onChange,multiple=true,placeholder="Search people…",label,excludeMe,showRole}:{people:Person[];value:string[];onChange:(ids:string[])=>void;multiple?:boolean;placeholder?:string;label?:string;excludeMe?:boolean;showRole?:boolean}){
 const [q,setQ]=useState("");const [open,setOpen]=useState(false);const box=useRef<HTMLDivElement>(null);
 useEffect(()=>{const h=(e:MouseEvent)=>{if(box.current&&!box.current.contains(e.target as Node))setOpen(false)};document.addEventListener("mousedown",h);return()=>document.removeEventListener("mousedown",h)},[]);
 const pool=people.filter(p=>!(excludeMe&&p.isMe));
 const byId=new Map(pool.map(p=>[p.id,p]));
 const matches=pool.filter(p=>!value.includes(p.id)&&`${p.name} ${p.role??""}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0,50);
 const pick=(id:string)=>{onChange(multiple?[...value,id]:[id]);setQ("");if(!multiple)setOpen(false)};
 const roleText=(r?:string)=>r?` · ${r==="admin"?"Admin/Manager":r==="hr"?"HR":r==="owner"?"Owner":"Employee"}`:"";
 return <div ref={box} className="relative">
  {label&&<span className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{label}</span>}
  <div className={`${field} flex min-h-[42px] flex-wrap items-center gap-1 !py-1.5`} onClick={()=>setOpen(true)}>
   {value.map(id=><span key={id} className="inline-flex items-center gap-1 rounded-full bg-[#EAF3FB] px-2 py-0.5 text-xs text-[#225FAD] dark:bg-[#1F6CB4]/20 dark:text-sky-200">{byId.get(id)?.name??"Unknown"}<button type="button" aria-label={`Remove ${byId.get(id)?.name??""}`} onClick={e=>{e.stopPropagation();onChange(value.filter(x=>x!==id))}} className="leading-none hover:text-red-600"><X size={12}/></button></span>)}
   {(multiple||!value.length)&&<input value={q} onChange={e=>{setQ(e.target.value);setOpen(true)}} onFocus={()=>setOpen(true)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();if(matches[0])pick(matches[0].id)}if(e.key==="Backspace"&&!q&&value.length)onChange(value.slice(0,-1));if(e.key==="Escape")setOpen(false)}} placeholder={value.length?"Add more…":placeholder} aria-label={label??placeholder} className="min-w-32 flex-1 bg-transparent text-sm outline-none"/>}
  </div>
  {open&&(multiple||!value.length)&&<ul role="listbox" className="absolute z-40 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-[#D8E5F1] bg-white py-1 text-sm shadow-lg dark:border-[#1e3238] dark:bg-[#132126]">
   {multiple&&matches.length>1&&!q&&<li><button type="button" className="w-full px-3 py-2 text-left text-xs font-medium text-[#1F6CB4] hover:bg-slate-50 dark:hover:bg-[#0f1d22]" onClick={()=>{onChange([...value,...pool.filter(p=>!value.includes(p.id)).map(p=>p.id)]);setOpen(false)}}>Select everyone ({pool.length})</button></li>}
   {matches.map(p=><li key={p.id}><button type="button" role="option" aria-selected={false} className="w-full px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-[#0f1d22]" onClick={()=>pick(p.id)}>{p.name}{showRole&&<span className="text-xs text-slate-500">{roleText(p.role)}</span>}</button></li>)}
   {!matches.length&&<li className="px-3 py-2 text-slate-500">{q?"No one matches.":"Everyone is already selected."}</li>}
  </ul>}
 </div>}

/** File chooser that looks like a button and shows the chosen file name. */
export function FilePicker({onPick,accept,label="Choose file",disabled,fileName,multiple}:{onPick:(files:File[])=>void;accept?:string;label?:string;disabled?:boolean;fileName?:string;multiple?:boolean}){
 const ref=useRef<HTMLInputElement>(null);
 return <span className="inline-flex flex-wrap items-center gap-2">
  <button type="button" disabled={disabled} onClick={()=>ref.current?.click()} className="inline-flex items-center gap-2 rounded-full border border-[#1F6CB4] bg-white px-4 py-1.5 text-sm font-medium text-[#1F6CB4] hover:bg-[#EAF3FB] disabled:opacity-40 dark:bg-transparent"><Upload size={15}/>{label}</button>
  <span className="max-w-56 truncate text-xs text-slate-500">{fileName||"No file chosen"}</span>
  <input ref={ref} type="file" hidden accept={accept} multiple={multiple} onChange={e=>{const f=[...(e.target.files??[])];if(f.length)onPick(f);e.currentTarget.value=""}}/>
 </span>}
