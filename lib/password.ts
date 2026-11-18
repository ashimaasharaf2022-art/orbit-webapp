import {randomBytes,scrypt as _scrypt,timingSafeEqual,createHash} from "node:crypto";
import {promisify} from "node:util";
const scrypt=promisify(_scrypt) as (p:string,s:Buffer,n:number)=>Promise<Buffer>;
/** scrypt hash, stored as "scrypt$salt$hash". Plain-text passwords are never stored. */
export async function hashPassword(p:string):Promise<string>{const salt=randomBytes(16);const h=await scrypt(p,salt,64);return `scrypt$${salt.toString("hex")}$${h.toString("hex")}`}
export async function verifyPassword(p:string,stored:string):Promise<boolean>{
 const [alg,s,h]=stored.split("$");if(alg!=="scrypt"||!s||!h)return false;
 const a=await scrypt(p,Buffer.from(s,"hex"),64),b=Buffer.from(h,"hex");return a.length===b.length&&timingSafeEqual(a,b)}
export const newToken=()=>randomBytes(32).toString("hex");
export const sha256=(t:string)=>createHash("sha256").update(t).digest("hex");
