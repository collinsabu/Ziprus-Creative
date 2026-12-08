import "server-only";
import {createCipheriv,createDecipheriv,createHash,randomBytes} from "node:crypto";
import {cookies} from "next/headers";
import {currentStaff,SESSION_COOKIE,staffCollection} from "@/lib/cms-auth";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff,scheduledCommunicationStaff} from "@/lib/creative-communication";

export const metaOrigin="https://zipruscreative.co.uk";
export const metaCallback=metaOrigin+"/api/marketing/meta/callback";
export const metaReturn=metaOrigin+"/admin?section=communication&view=connections";
export const metaCookie="zc_meta_oauth";
const graph="https://graph.facebook.com/v27.0";
const digest=(s:string)=>createHash("sha256").update(s).digest("hex");
const idOK=(s:unknown):s is string=>typeof s==="string"&&/^\d{5,32}$/.test(s);
const handleOK=(s:unknown):s is string=>typeof s==="string"&&/^[a-z0-9_.]{1,30}$/i.test(s);
function metaInputs(){
 return {enabled:process.env.CREATIVE_META_ENABLED?.trim()||"",app:process.env.CREATIVE_META_APP_ID?.trim()||"",secret:process.env.CREATIVE_META_APP_SECRET?.trim()||"",config:process.env.CREATIVE_META_INSTAGRAM_CONFIG_ID?.trim()||"",business:process.env.CREATIVE_META_BUSINESS_ID?.trim()||"",username:(process.env.CREATIVE_META_INSTAGRAM_USERNAME||"").trim().replace(/^@/,"").toLowerCase(),key:process.env.CREATIVE_META_TOKEN_KEY?.trim()||""};
}
export function metaConfigIssues(){
 const {enabled,app,secret,config,business,username,key}=metaInputs();
 return [
  ["CREATIVE_META_ENABLED",enabled,enabled==="true","Must be true"],
  ["CREATIVE_META_APP_ID",app,idOK(app),"Expected numeric app ID"],
  ["CREATIVE_META_APP_SECRET",secret,!!secret,"Required"],
  ["CREATIVE_META_INSTAGRAM_CONFIG_ID",config,idOK(config),"Expected numeric configuration ID"],
  ["CREATIVE_META_BUSINESS_ID",business,idOK(business),"Expected numeric business portfolio ID"],
  ["CREATIVE_META_INSTAGRAM_USERNAME",username,handleOK(username),"Expected Instagram username, not a URL"],
  ["CREATIVE_META_TOKEN_KEY",key,/^[a-f0-9]{64}$/i.test(key),"Expected exactly 64 hexadecimal characters"]
 ].filter(([, ,valid])=>!valid).map(([name,value,,hint])=>({name:String(name),issue:value?String(hint):"Missing or empty"}));
}
export function metaConfig(){
 const {app,secret,config,business,username,key}=metaInputs();
 if(metaConfigIssues().length)return null;
 return {app,secret,config,business,username,key:Buffer.from(key,"hex")};
}
type State={_id:string;sessionId:string;staffId:string;version:number;expiresAt:Date};
type Connection={_id:"instagram";businessId:string;accountId:string;username:string;configId:string;appId:string;encryptedToken:string;connectedAt:Date;checkedAt:Date;status:"verified"|"unavailable"};
async function states(){return (await getDatabase()).collection<State>("creative_meta_oauth_states");}
async function connections(){return (await getDatabase()).collection<Connection>("creative_meta_connections");}
export async function metaOwner(){const s=await currentStaff();return s&&s.role==="owner"&&!s.mustChange?s:null;}
function seal(token:string,key:Buffer){const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",key,iv);cipher.setAAD(Buffer.from("ziprus-creative:instagram:v1"));const enc=Buffer.concat([cipher.update(token,"utf8"),cipher.final()]);return [iv,cipher.getAuthTag(),enc].map(x=>x.toString("base64url")).join(".");}
function unseal(value:string,key:Buffer){const [i,t,e]=value.split(".").map(x=>Buffer.from(x,"base64url"));const d=createDecipheriv("aes-256-gcm",key,i);d.setAAD(Buffer.from("ziprus-creative:instagram:v1"));d.setAuthTag(t);return Buffer.concat([d.update(e),d.final()]).toString("utf8");}
async function graphGet(path:string,params:Record<string,string>,token?:string){
 const u=new URL(graph+"/"+path);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
 const r=await fetch(u,{headers:token?{Authorization:"Bearer "+token}:{},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw new Error("meta-request-failed");const data=await r.json();if(!data||data.error)throw new Error("meta-request-failed");return data;
}
export async function beginMeta(){
 const owner=await metaOwner(),cfg=metaConfig(),jar=await cookies(),session=jar.get(SESSION_COOKIE)?.value;
 if(!owner||!cfg||!session||! /^[A-Za-z0-9_-]{43}$/.test(session))throw new Error("meta-not-ready");
 const state=randomBytes(32).toString("base64url"),col=await states();
 await col.createIndex({expiresAt:1},{expireAfterSeconds:0});
 await col.insertOne({_id:digest(state),sessionId:digest(session),staffId:owner._id,version:owner.version,expiresAt:new Date(Date.now()+600000)});
 jar.set(metaCookie,state,{httpOnly:true,secure:true,sameSite:"lax",path:"/api/marketing/meta/callback",maxAge:600});
 const url=new URL("https://www.facebook.com/dialog/oauth");for(const [k,v] of Object.entries({client_id:cfg.app,config_id:cfg.config,redirect_uri:metaCallback,response_type:"code",override_default_response_type:"true",state,prompt:"login"}))url.searchParams.set(k,v);return url.toString();
}
async function verifyAsset(token:string,cfg:NonNullable<ReturnType<typeof metaConfig>>){
 const b=await graphGet("me",{fields:"client_business_id"},token);
 if(b.client_business_id!==cfg.business)throw new Error("unexpected-business");
 const list=await graphGet("me/assigned_instagram_accounts",{fields:"id,username",limit:"100"},token);
 if(!Array.isArray(list.data)||list.paging?.next)throw new Error("ambiguous-assets");
 const matches=list.data.filter((a:{id?:unknown;username?:unknown})=>idOK(a.id)&&handleOK(a.username)&&a.username.toLowerCase()===cfg.username);
 if(matches.length!==1||list.data.length!==1)throw new Error("unexpected-instagram");
 const asset=matches[0] as {id:string;username:string};
 const profile=await graphGet(asset.id,{fields:"id,username"},token);
 if(profile.id!==asset.id||typeof profile.username!=="string"||profile.username.toLowerCase()!==cfg.username)throw new Error("profile-mismatch");
 return asset;
}
export async function finishMeta(state:string,code:string,cookie:string){
 const cfg=metaConfig();if(!cfg||! /^[A-Za-z0-9_-]{43}$/.test(state)||state!==cookie||!code||code.length>8192)throw new Error("invalid-oauth");
 const row=await (await states()).findOneAndDelete({_id:digest(state),expiresAt:{$gt:new Date()}});
 if(!row)throw new Error("expired-oauth");
 const db=await getDatabase();
 const session=await db.collection<{_id:string;userId:string;version:number;expiresAt:Date}>("staff_sessions").findOne({_id:row.sessionId,userId:row.staffId,version:row.version,expiresAt:{$gt:new Date()}});
 const owner=await (await staffCollection()).findOne({_id:row.staffId,version:row.version,role:"owner",active:true,mustChange:false});
 if(!session||!owner)throw new Error("invalid-session");
 const result=await graphGet("oauth/access_token",{client_id:cfg.app,client_secret:cfg.secret,redirect_uri:metaCallback,code});
 if(typeof result.access_token!=="string"||!result.access_token)throw new Error("missing-token");
 const asset=await verifyAsset(result.access_token,cfg),now=new Date();
 await (await connections()).replaceOne({_id:"instagram"},{businessId:cfg.business,accountId:asset.id,username:asset.username,configId:cfg.config,appId:cfg.app,encryptedToken:seal(result.access_token,cfg.key),connectedAt:now,checkedAt:now,status:"verified"},{upsert:true});
}
export async function metaStatus(){
 const cfg=metaConfig();if(!cfg)return {ready:false,record:null};
 try{const row=await (await connections()).findOne({_id:"instagram"},{projection:{encryptedToken:0}});if(!row||row.businessId!==cfg.business||row.configId!==cfg.config||row.appId!==cfg.app||row.username.toLowerCase()!==cfg.username)return {ready:true,record:null};
 return {ready:true,record:{username:row.username,checkedAt:row.checkedAt,status:row.status}};}catch{return {ready:true,record:null,unavailable:true};}
}
export async function checkMeta(){
 const cfg=metaConfig();if(!await metaOwner()||!cfg)throw new Error("not-ready");
 const col=await connections(),row=await col.findOne({_id:"instagram"});
 if(!row||row.businessId!==cfg.business||row.configId!==cfg.config||row.appId!==cfg.app||row.username.toLowerCase()!==cfg.username)throw new Error("no-connection");
 const filter={_id:row._id,encryptedToken:row.encryptedToken};
 try{const asset=await verifyAsset(unseal(row.encryptedToken,cfg.key),cfg);if(asset.id!==row.accountId)throw new Error("asset-changed");await col.updateOne(filter,{$set:{checkedAt:new Date(),status:"verified"}});}catch{await col.updateOne(filter,{$set:{checkedAt:new Date(),status:"unavailable"}});throw new Error("verification-failed");}
}
export async function removeMeta(){if(!await metaOwner())throw new Error("forbidden");await (await connections()).deleteOne({_id:"instagram"});}

/** Unified Login uses a business integration system user token. Server-only. */
export async function instagramPublishingCredential(scheduledBy?:string){
 const cfg=metaConfig();if(!await (scheduledBy?scheduledCommunicationStaff(scheduledBy):communicationStaff())||!cfg)throw new Error("not-ready");
 const row=await (await connections()).findOne({_id:"instagram"});
 if(!row||row.status!=="verified"||row.businessId!==cfg.business||row.appId!==cfg.app||row.configId!==cfg.config||row.username.toLowerCase()!==cfg.username)throw new Error("not-connected");
 const token=unseal(row.encryptedToken,cfg.key),asset=await verifyAsset(token,cfg);
 if(asset.id!==row.accountId)throw new Error("asset-changed");
 return {id:asset.id,token};
}
