"use client";
import {useEffect,useState} from "react";
export type Staff={id:string;company:string;name:string;dept:string;title:string;manager:string;joined:string;basic:number;hra:number;special:number;pan:string;bank:string};
export const STAFF:Staff[]=[]; // no built-in people. Add employees in HR > People.
export function useStaff():Staff[]{const[x,s]=useState<Staff[]>([]);useEffect(()=>{try{const v=localStorage.getItem("orbit-people");if(v)s(JSON.parse(v))}catch{}},[]);return x}
export const gross=(s:Staff)=>s.basic+s.hra+s.special;
export const inr=(n:number)=>"₹"+Math.round(n).toLocaleString("en-IN");
