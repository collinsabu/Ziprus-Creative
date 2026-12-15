import "server-only";
import { createHash, randomBytes, timingSafeEqual, scrypt } from "node:crypto";
import { cookies } from "next/headers";
import { getDatabase } from "@/lib/mongodb";
export const SESSION_COOKIE="zc_staff_session";
export const SESSION_SECONDS=8*60*60;
export const staffRoles=["manager","content","sales","operations"] as const;
export type StaffRole="owner"|typeof staffRoles[number];
export type Staff={_id:string;name:string;email:string;role:StaffRole;passwordHash:string;active:boolean;mustChange:boolean;version:number;createdAt:Date};
type Session={_id:string;userId:string;version:number;expiresAt:Date};
type Attempt={_id:string;count:number;expiresAt:Date};
const digest=(s:string)=>createHash("sha256").update(s).digest("hex");
function equal(a:string,b:string){return timingSafeEqual(createHash("sha256").update(a).digest(),createHash("sha256").update(b).digest());}
export function adminConfigured(){return (process.env.CMS_ADMIN_TOKEN||"").length>=32;}
export function validAdminToken(input:string){return adminConfigured()&&input.length<=256&&equal(process.env.CMS_ADMIN_TOKEN!,input);}
export function emailValue(value:unknown){if(typeof value!=="string")return null;const email=value.trim().toLowerCase();return email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?email:null;}
export function validPassword(value:unknown):value is string{return typeof value==="string"&&value.length>=12&&value.length<=128;}
function derive(password:string,salt:string):Promise<Buffer>{return new Promise((resolve,reject)=>scrypt(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024},(error,key)=>error?reject(error):resolve(key)));}
export async function hashPassword(password:string){const salt=randomBytes(24).toString("hex");return salt+":"+ (await derive(password,salt)).toString("hex");}
async function verify(password:string,stored:string){const [salt,hash]=stored.split(":");if(!salt||!/^[a-f0-9]{128}$/.test(hash||""))return false;return timingSafeEqual(await derive(password,salt),Buffer.from(hash,"hex"));}
export async function staffCollection(){return (await getDatabase()).collection<Staff>("staff_users");}
async function sessions(){return (await getDatabase()).collection<Session>("staff_sessions");}
export async function ownerExists(){return Boolean(await (await staffCollection()).findOne({_id:"owner"},{projection:{_id:1}}));}
export async function throttle(key:string){const now=Date.now();const bucket=Math.floor(now/900000);const c=(await getDatabase()).collection<Attempt>("staff_login_attempts");const id=digest(key)+":"+bucket;const result=await c.findOneAndUpdate({_id:id},{$inc:{count:1},$setOnInsert:{expiresAt:new Date((bucket+2)*900000)}},{upsert:true,returnDocument:"after"});return Boolean(result&&result.count<=8);}
export async function authenticate(email:string,password:string){if(!await throttle("login:"+email))return null;const user=await (await staffCollection()).findOne({email});const dummy="000000000000000000000000000000000000000000000000:"+"0".repeat(128);const good=await verify(password,user?.passwordHash||dummy);return user?.active&&good?user:null;}
export async function startSession(user:Staff){const token=randomBytes(32).toString("base64url");await (await sessions()).insertOne({_id:digest(token),userId:user._id,version:user.version,expiresAt:new Date(Date.now()+SESSION_SECONDS*1000)});(await cookies()).set(SESSION_COOKIE,token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:"/",maxAge:SESSION_SECONDS});}
export async function currentStaff(){try{const token=(await cookies()).get(SESSION_COOKIE)?.value;if(!token||!/^[A-Za-z0-9_-]{43}$/.test(token))return null;const session=await (await sessions()).findOne({_id:digest(token),expiresAt:{$gt:new Date()}});if(!session)return null;return await (await staffCollection()).findOne({_id:session.userId,active:true,version:session.version});}catch{return null;}}
export async function endSession(){const jar=await cookies();const token=jar.get(SESSION_COOKIE)?.value;try{if(token)await (await sessions()).deleteOne({_id:digest(token)});}finally{jar.delete(SESSION_COOKIE);jar.delete("zc_admin_session");}}
export function canManageMedia(user:Staff|null){return Boolean(user&&!user.mustChange&&["owner","manager","content"].includes(user.role));}
export async function isAdmin(){return canManageMedia(await currentStaff());}
export async function ensureIndexes(){const db=await getDatabase();await Promise.all([db.collection("staff_users").createIndex({email:1},{unique:true}),db.collection("staff_sessions").createIndex({expiresAt:1},{expireAfterSeconds:0}),db.collection("staff_login_attempts").createIndex({expiresAt:1},{expireAfterSeconds:0})]);}

export function canManageFooter(user:Staff|null){return !!user&&!user.mustChange&&(user.role==="owner"||user.role==="manager");}
