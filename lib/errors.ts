export class AppError extends Error{constructor(m:string,public code:"validation"|"forbidden"|"auth"|"notfound"="validation"){super(m)}}
export type Res<T>={ok:true;data:T}|{ok:false;error:string};
export const bad=(m:string):never=>{throw new AppError(m,"validation")};
export const forbid=(m="You do not have permission to do this."):never=>{throw new AppError(m,"forbidden")};
export const missing=(m="Not found."):never=>{throw new AppError(m,"notfound")};
/** Runs a service call and turns thrown AppErrors into {ok:false,error}. Unknown errors are logged and hidden from the client. */
export async function guard<T>(fn:()=>Promise<T>):Promise<Res<T>>{
 try{return {ok:true,data:await fn()}}
 catch(e){if(e instanceof AppError)return {ok:false,error:e.message};console.error("[orbit]",e);return {ok:false,error:"Something went wrong. Please try again."}}}
