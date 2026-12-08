import "server-only";
import {createCipheriv,createDecipheriv,createHash,randomBytes} from "node:crypto";
import {cookies} from "next/headers";
import {SESSION_COOKIE,staffCollection} from "@/lib/cms-auth";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff,scheduledCommunicationStaff} from "@/lib/creative-communication";
import {metaOwner,metaOrigin,metaReturn} from "@/lib/creative-meta";
export const facebookCallback=metaOrigin+"/api/marketing/meta/facebook/callback";
export const facebookCookie="zc_facebook_oauth";
const graph="https://graph.facebook.com/v27.0";
const digest=(s:string)=>createHash("sha256").update(s).digest("hex");
const idOK=(s:string)=>/^\d{5,32}$/.test(s);
function inputs(){return {enabled:process.env.CREATIVE_META_FACEBOOK_ENABLED?.trim()||"",app:process.env.CREATIVE_META_APP_ID?.trim()||"",secret:process.env.CREATIVE_META_APP_SECRET?.trim()||"",business:process.env.CREATIVE_META_BUSINESS_ID?.trim()||"",config:process.env.CREATIVE_META_FACEBOOK_CONFIG_ID?.trim()||"",page:process.env.CREATIVE_META_FACEBOOK_PAGE_ID?.trim()||"",key:process.env.CREATIVE_META_FACEBOOK_TOKEN_KEY?.trim()||""};}
export function facebookIssues(){const {enabled,app,secret,business,config,page,key}=inputs();return [
 ["CREATIVE_META_FACEBOOK_ENABLED",enabled,enabled==="true","Must be true"],
 ["CREATIVE_META_APP_ID",app,idOK(app),"Expected numeric app ID"],
 ["CREATIVE_META_APP_SECRET",secret,!!secret,"Required"],
 ["CREATIVE_META_BUSINESS_ID",business,idOK(business),"Expected numeric business ID"],
 ["CREATIVE_META_FACEBOOK_CONFIG_ID",config,idOK(config),"Expected numeric configuration ID"],
 ["CREATIVE_META_FACEBOOK_PAGE_ID",page,idOK(page),"Expected numeric Page ID"],
 ["CREATIVE_META_FACEBOOK_TOKEN_KEY",key,/^[a-f0-9]{64}$/i.test(key),"Expected 64 hexadecimal characters"]
 ].filter(([, ,valid])=>!valid).map(([name,value,,hint])=>({name:String(name),issue:value?String(hint):"Missing or empty"}));}
function config(){const c=inputs();if(facebookIssues().length)return null;return {...c,key:Buffer.from(c.key,"hex")};}
type State={_id:string;sessionId:string;staffId:string;version:number;expiresAt:Date};
type Connection={_id:"facebook";businessId:string;pageId:string;name:string;appId:string;configId:string;encryptedToken:string;connectedAt:Date;checkedAt:Date;status:"verified"|"unavailable"};
type Cfg=NonNullable<ReturnType<typeof config>>;
const aad=Buffer.from("ziprus-creative:facebook:v1");
function seal(token:string,key:Buffer){const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",key,iv);cipher.setAAD(aad);const enc=Buffer.concat([cipher.update(token,"utf8"),cipher.final()]);return [iv,cipher.getAuthTag(),enc].map(x=>x.toString("base64url")).join(".");}
function unseal(value:string,key:Buffer){const [i,t,e]=value.split(".").map(x=>Buffer.from(x,"base64url"));const d=createDecipheriv("aes-256-gcm",key,i);d.setAAD(aad);d.setAuthTag(t);return Buffer.concat([d.update(e),d.final()]).toString("utf8");}
async function states(){return (await getDatabase()).collection<State>("creative_facebook_oauth_states");}
async function connections(){return (await getDatabase()).collection<Connection>("creative_facebook_connections");}
async function graphGet(path:string,params:Record<string,string>,token?:string){
 const u=new URL(graph+"/"+path);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
 const r=await fetch(u,{headers:token?{Authorization:"Bearer "+token}:{},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw new Error("facebook-request-failed");const data=await r.json();if(!data||data.error)throw new Error("facebook-request-failed");return data;
}
async function verifyPage(token:string,cfg:Cfg){const p=await graphGet("me",{fields:"id,name"},token);if(p.id!==cfg.page||typeof p.name!=="string"||!p.name.trim()||p.name.length>250)throw new Error("wrong-page");return p.name as string;}
export async function beginFacebook(){const owner=await metaOwner(),cfg=config(),jar=await cookies(),session=jar.get(SESSION_COOKIE)?.value;if(!owner||!cfg||!session||!/^[A-Za-z0-9_-]{43}$/.test(session))throw new Error("not-ready");const state=randomBytes(32).toString("base64url"),col=await states();await col.createIndex({expiresAt:1},{expireAfterSeconds:0});await col.insertOne({_id:digest(state),sessionId:digest(session),staffId:owner._id,version:owner.version,expiresAt:new Date(Date.now()+600000)});jar.set(facebookCookie,state,{httpOnly:true,secure:true,sameSite:"lax",path:"/api/marketing/meta/facebook/callback",maxAge:600});const url=new URL("https://www.facebook.com/dialog/oauth");for(const [k,v] of Object.entries({client_id:cfg.app,config_id:cfg.config,redirect_uri:facebookCallback,response_type:"code",override_default_response_type:"true",state}))url.searchParams.set(k,v);return url.toString();}
export async function finishFacebook(state:string,code:string,cookie:string){
 const cfg=config();if(!cfg||!/^[A-Za-z0-9_-]{43}$/.test(state)||state!==cookie||!code||code.length>8192)throw new Error("invalid-oauth");
 const row=await (await states()).findOneAndDelete({_id:digest(state),expiresAt:{$gt:new Date()}});if(!row)throw new Error("expired-oauth");const db=await getDatabase();
 const session=await db.collection<{_id:string;userId:string;version:number;expiresAt:Date}>("staff_sessions").findOne({_id:row.sessionId,userId:row.staffId,version:row.version,expiresAt:{$gt:new Date()}});
 const owner=await (await staffCollection()).findOne({_id:row.staffId,version:row.version,role:"owner",active:true,mustChange:false});if(!session||!owner)throw new Error("invalid-session");
 const result=await graphGet("oauth/access_token",{client_id:cfg.app,client_secret:cfg.secret,redirect_uri:facebookCallback,code});if(typeof result.access_token!=="string"||!result.access_token)throw new Error("missing-token");
 const systemToken=result.access_token as string;
 const b=await graphGet("me",{fields:"client_business_id"},systemToken);if(b.client_business_id!==cfg.business)throw new Error("wrong-business");
 const pages=await graphGet("me/accounts",{fields:"id,name,access_token",limit:"100"},systemToken);
 if(!Array.isArray(pages.data)||pages.paging?.next||pages.data.length!==1)throw new Error("select-only-one-page");
 const page=pages.data[0];if(page.id!==cfg.page||typeof page.access_token!=="string"||!page.access_token)throw new Error("wrong-page");
 const name=await verifyPage(page.access_token,cfg),now=new Date();
 await (await connections()).replaceOne({_id:"facebook"},{businessId:cfg.business,pageId:cfg.page,name,appId:cfg.app,configId:cfg.config,encryptedToken:seal(page.access_token,cfg.key),connectedAt:now,checkedAt:now,status:"verified"},{upsert:true});
}
function matches(row:Connection,cfg:Cfg){return row.businessId===cfg.business&&row.pageId===cfg.page&&row.appId===cfg.app&&row.configId===cfg.config;}
export async function facebookStatus(){const cfg=config();if(!cfg)return {ready:false,record:null};try{const r=await (await connections()).findOne({_id:"facebook"},{projection:{encryptedToken:0}});return {ready:true,record:r&&matches(r,cfg)?{name:r.name,status:r.status,checkedAt:r.checkedAt}:null};}catch{return {ready:true,record:null,unavailable:true};}}
export async function checkFacebook(){const cfg=config();if(!await metaOwner()||!cfg)throw new Error("not-ready");const col=await connections(),r=await col.findOne({_id:"facebook"});if(!r||!matches(r,cfg))throw new Error("no-connection");const f={_id:r._id,encryptedToken:r.encryptedToken};try{const name=await verifyPage(unseal(r.encryptedToken,cfg.key),cfg);const u=await col.updateOne(f,{$set:{name,checkedAt:new Date(),status:"verified"}});if(!u.matchedCount)throw new Error("connection-changed");}catch{await col.updateOne(f,{$set:{checkedAt:new Date(),status:"unavailable"}});throw new Error("verification-failed");}}
export async function removeFacebook(){if(!await metaOwner())throw new Error("forbidden");await (await connections()).deleteOne({_id:"facebook"});}

/** Authorised Communication Hub staff only. Never expose the token to a client component. */
export async function facebookPublishingCredential(scheduledBy?:string){
 const cfg=config();if(!await (scheduledBy?scheduledCommunicationStaff(scheduledBy):communicationStaff())||!cfg)throw new Error("not-ready");
 const r=await (await connections()).findOne({_id:"facebook"});
 if(!r||!matches(r,cfg)||r.status!=="verified")throw new Error("not-connected");
 const token=unseal(r.encryptedToken,cfg.key);
 await verifyPage(token,cfg);
 return {id:cfg.page,token};
}
