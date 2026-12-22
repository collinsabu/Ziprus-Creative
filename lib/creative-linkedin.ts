import "server-only";
import {createCipheriv,createDecipheriv,createHash,randomBytes,timingSafeEqual} from "node:crypto";
import {cookies} from "next/headers";
import {currentStaff,SESSION_COOKIE,staffCollection} from "@/lib/cms-auth";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff,contentDrafts,safeSocialArtwork} from "@/lib/creative-communication";
export const linkedinCallback="https://zipruscreative.co.uk/api/auth/linkedin/callback";
export const linkedinReturn="https://zipruscreative.co.uk/admin?section=communication&view=connections";
export const linkedinCookie="zc_linkedin_oauth";
const adminScope="rw_organization_admin";
const publishScope="w_organization_social";
export function linkedinTestEnabled(){return process.env.LINKEDIN_TEST_PUBLISH_ENABLED==="true";}
const hash=(s:string)=>createHash("sha256").update(s).digest("hex");
const aad=Buffer.from("ziprus-creative:linkedin:v1");
const read=()=>({enabled:process.env.LINKEDIN_OAUTH_ENABLED==="true",client:process.env.LINKEDIN_CLIENT_ID?.trim()||"",secret:process.env.LINKEDIN_CLIENT_SECRET?.trim()||"",uri:process.env.LINKEDIN_REDIRECT_URI?.trim()||"",key:process.env.LINKEDIN_TOKEN_KEY?.trim()||"",org:process.env.LINKEDIN_ORGANIZATION_ID?.trim()||"",version:process.env.LINKEDIN_API_VERSION?.trim()||""});
export function linkedinIssues(){const c=read();return [
 ["LINKEDIN_CLIENT_ID",/^[A-Za-z0-9_-]{5,100}$/.test(c.client)],
 ["LINKEDIN_CLIENT_SECRET",!!c.secret],
 ["LINKEDIN_REDIRECT_URI",c.uri===linkedinCallback],
 ["LINKEDIN_TOKEN_KEY",/^[a-f0-9]{64}$/i.test(c.key)],
 ["LINKEDIN_ORGANIZATION_ID",/^\d{1,30}$/.test(c.org)],
 ["LINKEDIN_API_VERSION",/^20\d{2}(0[1-9]|1[0-2])$/.test(c.version)]
 ].filter(([,ok])=>!ok).map(([name])=>String(name));}
function config(){const c=read();return c.enabled&&!linkedinIssues().length?{...c,key:Buffer.from(c.key,"hex")}:null;}
type Config=NonNullable<ReturnType<typeof config>>;
type State={_id:string;sessionId:string;staffId:string;version:number;clientId:string;organizationId:string;existing:string|null;expiresAt:Date;publishRequested?:boolean};
type Connection={_id:"linkedin";clientId:string;organizationId:string;encryptedAccess:string;nonce:string;expiresAt:Date;checkedAt:Date;status:"verified"|"unavailable";publishGranted?:boolean};
async function states(){return (await getDatabase()).collection<State>("creative_linkedin_oauth_states");}
async function connections(){return (await getDatabase()).collection<Connection>("creative_linkedin_connections");}
export async function linkedinOwner(){const s=await currentStaff();return s&&s.active&&s.role==="owner"&&!s.mustChange?s:null;}
function seal(value:string,key:Buffer){const iv=randomBytes(12),c=createCipheriv("aes-256-gcm",key,iv);c.setAAD(aad);const enc=Buffer.concat([c.update(value,"utf8"),c.final()]);return [iv,c.getAuthTag(),enc].map(x=>x.toString("base64url")).join(".");}
function unseal(value:string,key:Buffer){const [iv,tag,enc]=value.split(".").map(v=>Buffer.from(v,"base64url"));const d=createDecipheriv("aes-256-gcm",key,iv);d.setAAD(aad);d.setAuthTag(tag);return Buffer.concat([d.update(enc),d.final()]).toString("utf8");}
async function verifyOrg(c:Config,access:string){
 // Only look for the configured company and an approved administrator role. Do not persist unrelated organisations or member data.
 const urn="urn:li:organization:"+c.org;
 for(let start=0;start<500;start+=50){
  const u=new URL("https://api.linkedin.com/rest/organizationAcls");
  u.search=new URLSearchParams({q:"roleAssignee",role:"ADMINISTRATOR",state:"APPROVED",count:"50",start:String(start)}).toString();
  const r=await fetch(u,{headers:{Authorization:"Bearer "+access,"LinkedIn-Version":c.version,"X-Restli-Protocol-Version":"2.0.0"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error("linkedin-role-check");const d=await r.json();
  if(!Array.isArray(d.elements))throw Error("linkedin-role-check");
  if(d.elements.some((x:{organization?:unknown;organizationTarget?:unknown;role?:unknown;state?:unknown})=>(x.organization??x.organizationTarget)===urn&&x.role==="ADMINISTRATOR"&&x.state==="APPROVED"))return;
  if(d.elements.length<50)break;
 }
 throw Error("linkedin-org-not-authorised");
}
async function sessionValid(row:State){
 const db=await getDatabase();
 const s=await db.collection<{_id:string;userId:string;version:number;expiresAt:Date}>("staff_sessions").findOne({_id:row.sessionId,userId:row.staffId,version:row.version,expiresAt:{$gt:new Date()}});
 const owner=await (await staffCollection()).findOne({_id:row.staffId,version:row.version,role:"owner",active:true,mustChange:false});
 return !!s&&!!owner;
}
export async function beginLinkedIn(){
 const c=config(),owner=await linkedinOwner(),jar=await cookies(),session=jar.get(SESSION_COOKIE)?.value;
 if(!c||!owner||!session||!/^[A-Za-z0-9_-]{43}$/.test(session))throw Error("not-ready");
 const col=await states(),state=randomBytes(32).toString("base64url"),existing=await (await connections()).findOne({_id:"linkedin"});
 const publishRequested=linkedinTestEnabled();
 await col.createIndex({expiresAt:1},{expireAfterSeconds:0});
 await col.insertOne({_id:hash(state),sessionId:hash(session),staffId:owner._id,version:owner.version,clientId:c.client,organizationId:c.org,existing:existing?.nonce||null,publishRequested,expiresAt:new Date(Date.now()+600000)});
 jar.set(linkedinCookie,state,{httpOnly:true,secure:true,sameSite:"lax",path:"/api/auth/linkedin/callback",maxAge:600});
 const u=new URL("https://www.linkedin.com/oauth/v2/authorization");u.search=new URLSearchParams({response_type:"code",client_id:c.client,redirect_uri:linkedinCallback,state,scope:publishRequested?adminScope+" "+publishScope:adminScope}).toString();return u.href;
}
export async function finishLinkedIn(state:string,code:string,cookie:string){
 const c=config();if(!c||!/^[A-Za-z0-9_-]{43}$/.test(state)||!timingSafeEqual(Buffer.from(hash(state),"hex"),Buffer.from(hash(cookie),"hex"))||!code||code.length>8192)throw Error("invalid-oauth");
 const row=await (await states()).findOneAndDelete({_id:hash(state),expiresAt:{$gt:new Date()}});
 if(!row||row.clientId!==c.client||row.organizationId!==c.org||!await sessionValid(row))throw Error("invalid-session");
 const r=await fetch("https://www.linkedin.com/oauth/v2/accessToken",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"authorization_code",code,redirect_uri:linkedinCallback,client_id:c.client,client_secret:c.secret}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error("token-failed");const d=await r.json();
 if(typeof d.access_token!=="string"||!d.access_token||d.access_token.length>16000||!Number.isSafeInteger(d.expires_in)||d.expires_in<60||d.expires_in>366*86400||typeof d.scope==="string"&&![adminScope,...(row.publishRequested?[publishScope]:[])].every(v=>d.scope.split(/[ ,]+/).includes(v)))throw Error("token-invalid");
 const expiresAt=new Date(Date.now()+d.expires_in*1000);
 await verifyOrg(c,d.access_token);
 if(!await sessionValid(row))throw Error("invalid-session");
 const col=await connections(),record={clientId:c.client,organizationId:c.org,encryptedAccess:seal(d.access_token,c.key),nonce:randomBytes(32).toString("hex"),expiresAt,checkedAt:new Date(),status:"verified" as const,publishGranted:row.publishRequested===true&&linkedinTestEnabled()};
 const result=await col.updateOne({_id:"linkedin",nonce:row.existing??{$exists:false}},{$set:record},{upsert:row.existing===null});
 if(!result.matchedCount&&!result.upsertedCount)throw Error("connection-changed");
}
export async function linkedinStatus(){
 const c=config(),enabled=read().enabled;
 if(!await communicationStaff())return {enabled,ready:false,record:null};
 try{const r=await (await connections()).findOne({_id:"linkedin"},{projection:{encryptedAccess:0,nonce:0}});
 return {enabled,ready:!!c,record:r&&r.clientId===read().client&&r.organizationId===read().org?{organizationId:r.organizationId,publishGranted:r.publishGranted===true,expiresAt:r.expiresAt,checkedAt:r.checkedAt,status:r.expiresAt.getTime()<=Date.now()?"expired":r.status}:null};}
 catch{return {enabled,ready:!!c,record:null,unavailable:true};}
}
export async function checkLinkedIn(){
 const c=config(),owner=await linkedinOwner();if(!c||!owner)throw Error("not-ready");
 const col=await connections(),r=await col.findOne({_id:"linkedin",clientId:c.client,organizationId:c.org});if(!r||r.expiresAt.getTime()<=Date.now())throw Error("expired");
 const filter={_id:r._id,nonce:r.nonce};
 try{await verifyOrg(c,unseal(r.encryptedAccess,c.key));if(!await linkedinOwner())throw Error("forbidden");
 if(!(await col.updateOne(filter,{$set:{checkedAt:new Date(),status:"verified"}})).matchedCount)throw Error("connection-changed");}
 catch{await col.updateOne(filter,{$set:{checkedAt:new Date(),status:"unavailable"}});throw Error("check-failed");}
}
export async function removeLinkedIn(){const owner=await linkedinOwner();if(!owner)throw Error("forbidden");await (await states()).deleteMany({staffId:owner._id});await (await connections()).deleteOne({_id:"linkedin"});}

/** Owner-initiated local API data purging. Preserve owner-authored captions and irreversible post history status. */
export async function purgeLinkedInStoredData(){
 if(!await linkedinOwner()||read().enabled||linkedinTestEnabled())throw Error("disable-linkedin-first");
 const drafts=await contentDrafts();
 if(await drafts.findOne({channel:"linkedin",status:"publishing"},{projection:{_id:1}}))throw Error("publication-in-progress");
 const statesCollection=await states(),connectionCollection=await connections();
 const apiReferenceFilter={channel:"linkedin" as const,$or:[{providerPostId:{$exists:true}},{status:"published-api" as const,publishedUrl:{$exists:true}}]};
 await statesCollection.deleteMany({});
 await connectionCollection.deleteMany({});
 await drafts.updateMany(apiReferenceFilter,{$unset:{providerPostId:"",publishedUrl:""},$inc:{revision:1}});
 if(await statesCollection.countDocuments({})||await connectionCollection.countDocuments({})||await drafts.countDocuments(apiReferenceFilter))throw Error("purge-verification-failed");
}

/** Convert approved public company artwork to a bounded JPEG for the LinkedIn Images API. */
async function linkedinImageBytes(value:string){
 if(!value||!safeSocialArtwork(value))throw Error("invalid-artwork");
 const url=new URL(value);
 url.pathname=url.pathname.replace("/image/upload/","/image/upload/f_jpg,c_limit,w_2048,h_2048,q_auto:good/");
 const res=await fetch(url,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
 const limit=5*1024*1024,declared=Number(res.headers.get("content-length")||0),mime=(res.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
 if(!res.ok||declared>limit||!["image/jpeg","image/png"].includes(mime)||!res.body)throw Error("artwork-download");
 const reader=res.body.getReader(),chunks:Uint8Array[]=[];let length=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(!value)continue;length+=value.byteLength;if(length>limit){await reader.cancel();throw Error("artwork-too-large");}chunks.push(value);}}finally{reader.releaseLock();}
 const bytes=Buffer.concat(chunks,length);
 const jpeg=bytes.length>3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff;
 const png=bytes.length>8&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 if(!(mime==="image/jpeg"?jpeg:png))throw Error("artwork-invalid");
 return {bytes:new Uint8Array(bytes).buffer,mime};
}
async function prepareLinkedInImage(c:Config,token:string,artwork:{url:string;altText:string}){
 if(!artwork.altText.trim()||artwork.altText.length>180)throw Error("artwork-alt");
 const asset=await linkedinImageBytes(artwork.url),author="urn:li:organization:"+c.org;
 const headers={Authorization:"Bearer "+token,"LinkedIn-Version":c.version,"X-Restli-Protocol-Version":"2.0.0"};
 const init=await fetch("https://api.linkedin.com/rest/images?action=initializeUpload",{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({initializeUploadRequest:{owner:author}}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
 if(!init.ok)throw Error("linkedin-image-init");
 const result=(await init.json()).value;
 if(!result||typeof result.image!=="string"||!/^urn:li:image:[A-Za-z0-9_-]{1,100}$/.test(result.image)||typeof result.uploadUrl!=="string"||result.uploadUrl.length>4096||typeof result.uploadUrlExpiresAt!=="number"||result.uploadUrlExpiresAt<=Date.now())throw Error("linkedin-image-init");
 const uploadUrl=new URL(result.uploadUrl);
 if(uploadUrl.origin!=="https://www.linkedin.com"||uploadUrl.username||uploadUrl.password||!uploadUrl.pathname.startsWith("/dms-uploads/")||uploadUrl.hash)throw Error("linkedin-image-upload-url");
 const uploaded=await fetch(uploadUrl,{method:"PUT",headers:{Authorization:"Bearer "+token,"Content-Type":asset.mime},body:asset.bytes,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
 if(!uploaded.ok)throw Error("linkedin-image-upload");
 for(let attempt=0;attempt<4;attempt++){
  if(attempt)await new Promise(resolve=>setTimeout(resolve,1200));
  const check=await fetch("https://api.linkedin.com/rest/images/"+encodeURIComponent(result.image),{headers,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!check.ok)throw Error("linkedin-image-status");
  const image=await check.json();
  if(image.id!==result.image||image.owner!==author)throw Error("linkedin-image-owner");
  if(image.status==="AVAILABLE")return {id:result.image as string,altText:artwork.altText.trim()};
  if(!["WAITING_UPLOAD","PROCESSING"].includes(image.status))throw Error("linkedin-image-processing");
 }
 throw Error("linkedin-image-not-ready");
}

/** Development Tier test only. No scheduler, automatic retry or arbitrary author. */
export async function prepareLinkedInTextTest(caption:string,artwork?:{url:string;altText:string}){
 const c=config(),owner=await linkedinOwner();if(!c||!owner||!linkedinTestEnabled()||!caption.trim()||caption.length>3000)throw Error("not-ready");
 const col=await connections(),r=await col.findOne({_id:"linkedin",clientId:c.client,organizationId:c.org,status:"verified",publishGranted:true,expiresAt:{$gt:new Date()}});
 if(!r)throw Error("reconnect-required");
 const token=unseal(r.encryptedAccess,c.key);
 await verifyOrg(c,token);
 const media=artwork?await prepareLinkedInImage(c,token,artwork):null;
 return async()=>{
  const current=await linkedinOwner();
  if(!current||current._id!==owner._id||!linkedinTestEnabled()||!await col.findOne({_id:"linkedin",nonce:r.nonce,clientId:c.client,organizationId:c.org,status:"verified",publishGranted:true,expiresAt:{$gt:new Date()}},{projection:{_id:1}}))throw Error("connection-changed");
  const res=await fetch("https://api.linkedin.com/rest/posts",{method:"POST",headers:{Authorization:"Bearer "+token,"LinkedIn-Version":c.version,"X-Restli-Protocol-Version":"2.0.0","Content-Type":"application/json"},body:JSON.stringify({author:"urn:li:organization:"+c.org,commentary:caption,...(media?{content:{media}}:{}),visibility:"PUBLIC",distribution:{feedDistribution:"MAIN_FEED",targetEntities:[],thirdPartyDistributionChannels:[]},lifecycleState:"PUBLISHED",isReshareDisabledByAuthor:false}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
  if(res.status!==201){console.warn("LinkedIn Development test provider response",{httpStatus:res.status});throw Error("provider-unconfirmed");}
  const id=res.headers.get("x-restli-id")||"";
  if(!/^urn:li:(?:share|ugcPost):[0-9]{1,40}$/.test(id))throw Error("provider-id-unconfirmed");
  return id;
 };
}
