import "server-only";
import {createCipheriv,createDecipheriv,createHash,randomBytes,timingSafeEqual} from "node:crypto";
import {cookies} from "next/headers";
import {currentStaff,SESSION_COOKIE,staffCollection} from "@/lib/cms-auth";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff} from "@/lib/creative-communication";
export const pinterestCallback="https://zipruscreative.co.uk/api/auth/pinterest/callback";
export const pinterestReturn="https://zipruscreative.co.uk/admin?section=communication&view=connections";
export const pinterestCookie="zc_pinterest_oauth";
const scopes=["user_accounts:read","boards:read"];const scope=scopes.join(",");
const hash=(s:string)=>createHash("sha256").update(s).digest("hex");
const aad=Buffer.from("ziprus-creative:pinterest:v1");
const read=()=>({enabled:process.env.PINTEREST_OAUTH_ENABLED==="true",client:process.env.PINTEREST_APP_ID?.trim()||"",secret:process.env.PINTEREST_APP_SECRET?.trim()||"",uri:process.env.PINTEREST_REDIRECT_URI?.trim()||"",key:process.env.PINTEREST_TOKEN_KEY?.trim()||"",username:process.env.PINTEREST_ACCOUNT_USERNAME?.trim().toLowerCase()||""});
export function pinterestIssues(){const c=read();return [
 ["PINTEREST_APP_ID",/^[A-Za-z0-9_-]{5,100}$/.test(c.client)],
 ["PINTEREST_APP_SECRET",!!c.secret],
 ["PINTEREST_REDIRECT_URI",c.uri===pinterestCallback],
 ["PINTEREST_TOKEN_KEY",/^[a-f0-9]{64}$/i.test(c.key)],
 ["PINTEREST_ACCOUNT_USERNAME",/^[a-z0-9_]{1,100}$/.test(c.username)]
 ].filter(([,ok])=>!ok).map(([name])=>String(name));}
function config(){const c=read();return c.enabled&&!pinterestIssues().length?{...c,key:Buffer.from(c.key,"hex")}:null;}
type Config=NonNullable<ReturnType<typeof config>>;
type State={_id:string;sessionId:string;staffId:string;version:number;clientId:string;username:string;existing:string|null;expiresAt:Date};
type Connection={_id:"pinterest";clientId:string;username:string;encryptedAccess:string;nonce:string;expiresAt:Date;checkedAt:Date;status:"verified"|"unavailable"};
async function states(){return (await getDatabase()).collection<State>("creative_pinterest_oauth_states");}
async function connections(){return (await getDatabase()).collection<Connection>("creative_pinterest_connections");}
export async function pinterestOwner(){const s=await currentStaff();return s&&s.active&&s.role==="owner"&&!s.mustChange?s:null;}
function seal(value:string,key:Buffer){const iv=randomBytes(12),c=createCipheriv("aes-256-gcm",key,iv);c.setAAD(aad);const enc=Buffer.concat([c.update(value,"utf8"),c.final()]);return [iv,c.getAuthTag(),enc].map(x=>x.toString("base64url")).join(".");}
function unseal(value:string,key:Buffer){const [iv,tag,enc]=value.split(".").map(v=>Buffer.from(v,"base64url"));const d=createDecipheriv("aes-256-gcm",key,iv);d.setAAD(aad);d.setAuthTag(tag);return Buffer.concat([d.update(enc),d.final()]).toString("utf8");}
async function verifyOrg(c:Config,access:string){
 const r=await fetch("https://api.pinterest.com/v5/user_account",{headers:{Authorization:"Bearer "+access},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error("pinterest-account-check");const d=await r.json();
 if(typeof d.username!=="string"||d.username.toLowerCase()!==c.username)throw Error("pinterest-account-mismatch");
 const b=await fetch("https://api.pinterest.com/v5/boards?page_size=25",{headers:{Authorization:"Bearer "+access},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
 if(!b.ok)throw Error("pinterest-board-check");const data=await b.json();
 if(!Array.isArray(data.items))throw Error("pinterest-board-check");
}
async function sessionValid(row:State){
 const db=await getDatabase();
 const s=await db.collection<{_id:string;userId:string;version:number;expiresAt:Date}>("staff_sessions").findOne({_id:row.sessionId,userId:row.staffId,version:row.version,expiresAt:{$gt:new Date()}});
 const owner=await (await staffCollection()).findOne({_id:row.staffId,version:row.version,role:"owner",active:true,mustChange:false});
 return !!s&&!!owner;
}
export async function beginPinterest(){
 const c=config(),owner=await pinterestOwner(),jar=await cookies(),session=jar.get(SESSION_COOKIE)?.value;
 if(!c||!owner||!session||!/^[A-Za-z0-9_-]{43}$/.test(session))throw Error("not-ready");
 const col=await states(),state=randomBytes(32).toString("base64url"),existing=await (await connections()).findOne({_id:"pinterest"});
 await col.createIndex({expiresAt:1},{expireAfterSeconds:0});
 await col.insertOne({_id:hash(state),sessionId:hash(session),staffId:owner._id,version:owner.version,clientId:c.client,username:c.username,existing:existing?.nonce||null,expiresAt:new Date(Date.now()+600000)});
 jar.set(pinterestCookie,state,{httpOnly:true,secure:true,sameSite:"lax",path:"/api/auth/pinterest/callback",maxAge:600});
 const u=new URL("https://www.pinterest.com/oauth/");u.search=new URLSearchParams({response_type:"code",client_id:c.client,redirect_uri:pinterestCallback,state,scope}).toString();return u.href;
}
export async function finishPinterest(state:string,code:string,cookie:string){
 const c=config();if(!c||!/^[A-Za-z0-9_-]{43}$/.test(state)||!timingSafeEqual(Buffer.from(hash(state),"hex"),Buffer.from(hash(cookie),"hex"))||!code||code.length>8192)throw Error("invalid-oauth");
 const row=await (await states()).findOneAndDelete({_id:hash(state),expiresAt:{$gt:new Date()}});
 if(!row||row.clientId!==c.client||row.username!==c.username||!await sessionValid(row))throw Error("invalid-session");
 const r=await fetch("https://api.pinterest.com/v5/oauth/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded",Authorization:"Basic "+Buffer.from(c.client+":"+c.secret).toString("base64")},body:new URLSearchParams({grant_type:"authorization_code",code,redirect_uri:pinterestCallback}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error("token-failed");const d=await r.json();
 if(typeof d.access_token!=="string"||!d.access_token||d.access_token.length>16000||!Number.isSafeInteger(d.expires_in)||d.expires_in<60||d.expires_in>366*86400||typeof d.scope==="string"&&!scopes.every(s=>d.scope.split(/[ ,]+/).includes(s)))throw Error("token-invalid");
 const expiresAt=new Date(Date.now()+d.expires_in*1000);
 await verifyOrg(c,d.access_token);
 if(!await sessionValid(row))throw Error("invalid-session");
 const col=await connections(),record={clientId:c.client,username:c.username,encryptedAccess:seal(d.access_token,c.key),nonce:randomBytes(32).toString("hex"),expiresAt,checkedAt:new Date(),status:"verified" as const};
 const result=await col.updateOne({_id:"pinterest",nonce:row.existing??{$exists:false}},{$set:record},{upsert:row.existing===null});
 if(!result.matchedCount&&!result.upsertedCount)throw Error("connection-changed");
}
export async function pinterestStatus(){
 const c=config(),enabled=read().enabled;
 if(!await communicationStaff())return {enabled,ready:false,record:null};
 try{const r=await (await connections()).findOne({_id:"pinterest"},{projection:{encryptedAccess:0,nonce:0}});
 return {enabled,ready:!!c,record:r&&r.clientId===read().client&&r.username===read().username?{username:r.username,expiresAt:r.expiresAt,checkedAt:r.checkedAt,status:r.expiresAt.getTime()<=Date.now()?"expired":r.status}:null};}
 catch{return {enabled,ready:!!c,record:null,unavailable:true};}
}
export async function checkPinterest(){
 const c=config(),owner=await pinterestOwner();if(!c||!owner)throw Error("not-ready");
 const col=await connections(),r=await col.findOne({_id:"pinterest",clientId:c.client,username:c.username});if(!r||r.expiresAt.getTime()<=Date.now())throw Error("expired");
 const filter={_id:r._id,nonce:r.nonce};
 try{await verifyOrg(c,unseal(r.encryptedAccess,c.key));if(!await pinterestOwner())throw Error("forbidden");
 if(!(await col.updateOne(filter,{$set:{checkedAt:new Date(),status:"verified"}})).matchedCount)throw Error("connection-changed");}
 catch{await col.updateOne(filter,{$set:{checkedAt:new Date(),status:"unavailable"}});throw Error("check-failed");}
}
export async function removePinterest(){const owner=await pinterestOwner();if(!owner)throw Error("forbidden");await (await states()).deleteMany({staffId:owner._id});await (await connections()).deleteOne({_id:"pinterest"});}
