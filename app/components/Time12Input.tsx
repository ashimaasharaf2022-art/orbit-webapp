"use client";
import {inp} from "./useLS";

type Props={value:string;onChange:(value:string)=>void;className?:string;allowEmpty?:boolean};

const parts=(value:string)=>{
  const [rawHour,rawMinute]=value.split(":");
  const h=Number(rawHour)||0;
  return {hour:String(h%12||12).padStart(2,"0"),minute:String(Number(rawMinute)||0).padStart(2,"0"),period:h>=12?"PM":"AM"};
};

const to24Hour=(hour:string,minute:string,period:string)=>{
  let h=Number(hour)%12;
  if(period==="PM")h+=12;
  return `${String(h).padStart(2,"0")}:${String(Number(minute)).padStart(2,"0")}`;
};

export const formatTime12=(value:string)=>{
  if(!value||!value.includes(":"))return value;
  const p=parts(value);
  return `${p.hour}:${p.minute} ${p.period}`;
};

/** 12-hour clock picker (hour, minute, AM/PM). Stores "HH:mm" (24-hour) so the server is unchanged. */
export default function Time12Input({value,onChange,className,allowEmpty}:Props){
  const empty=allowEmpty&&!value;
  const current=parts(value||(allowEmpty?"09:00":"10:00"));
  const update=(hour:string,minute:string,period:string)=>{if(allowEmpty&&(hour===""||minute===""||period==="")){onChange("");return}onChange(to24Hour(hour,minute,period))};
  return <div className={`flex min-w-0 gap-1 ${className||""}`}>
    <select aria-label="Hour" value={empty?"":current.hour} onChange={e=>update(e.target.value,current.minute,current.period)} className={`${inp} min-w-0 flex-1`}>
      {allowEmpty&&<option value="">--</option>}
      {Array.from({length:12},(_,i)=>String(i+1).padStart(2,"0")).map(h=><option key={h} value={h}>{h}</option>)}
    </select>
    <select aria-label="Minute" value={empty?"":current.minute} onChange={e=>update(empty?current.hour:current.hour,e.target.value,current.period)} className={`${inp} min-w-0 flex-1`}>
      {allowEmpty&&<option value="">--</option>}
      {Array.from({length:60},(_,i)=>String(i).padStart(2,"0")).map(m=><option key={m} value={m}>{m}</option>)}
    </select>
    <select aria-label="AM or PM" value={empty?"":current.period} onChange={e=>update(current.hour,current.minute,e.target.value)} className={`${inp} w-20`}>
      {allowEmpty&&<option value="">--</option>}
      <option value="AM">AM</option><option value="PM">PM</option>
    </select>
  </div>;
}
