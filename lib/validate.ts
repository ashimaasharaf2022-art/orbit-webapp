import {bad} from "./errors";
export const str=(v:unknown,label:string,o:{min?:number;max?:number;optional?:boolean}={}):string=>{
 const s=typeof v==="string"?v.trim():"";const min=o.min??(o.optional?0:1),max=o.max??500;
 if(s.length<min)return bad(`${label} is required.`);if(s.length>max)return bad(`${label} is too long (max ${max}).`);return s};
export const optStr=(v:unknown,label:string,max=500):string|null=>{const s=typeof v==="string"?v.trim():"";return s?str(s,label,{max}):null};
export const int=(v:unknown,label:string,min=0,max=1_000_000):number=>{const n=Number(v);if(!Number.isInteger(n)||n<min||n>max)return bad(`${label} must be a whole number between ${min} and ${max}.`);return n};
export const money=(v:unknown,label:string,allowZero=false):number=>{const n=Number(v);if(!Number.isFinite(n)||n<0||(!allowZero&&n===0)||n>1e10)return bad(`${label} must be a valid amount.`);return Math.round(n*100)/100};
export const dateStr=(v:unknown,label:string):string=>{const s=typeof v==="string"?v:"";if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||isNaN(Date.parse(s)))return bad(`${label} must be a valid date.`);return s};
export const toDate=(s:string)=>new Date(s+"T00:00:00.000Z");
export const ymd=(d:Date|null|undefined)=>d?d.toISOString().slice(0,10):"";
export const oneOf=<T extends string>(v:unknown,list:readonly T[],label:string):T=>{if(typeof v!=="string"||!(list as readonly string[]).includes(v))return bad(`${label} is not valid.`);return v as T};
export const email=(v:unknown):string=>{const s=str(v,"Email",{max:200}).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))return bad("Enter a valid email address.");return s};
export const num=(d:unknown)=>d==null?0:Number(d);
export const timeStr=(v:unknown,label:string):string=>{const s=typeof v==="string"?v:"";if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(s))return bad(`${label} must be a time like 09:30.`);return s};
export const todayStr=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
/** Financial year April to March, written 26-27 */
export const fyOf=(d:Date=new Date())=>{const y=d.getUTCFullYear(),m=d.getUTCMonth();const s=m>=3?y:y-1;return `${String(s).slice(2)}-${String(s+1).slice(2)}`};
