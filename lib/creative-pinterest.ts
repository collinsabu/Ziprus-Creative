import "server-only";
import {createCipheriv,createDecipheriv,createHash,randomBytes,timingSafeEqual} from "node:crypto";
import {cookies} from "next/headers";
import {currentStaff,SESSION_COOKIE,staffCollection} from "@/lib/cms-auth";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff,safeSocialArtwork} from "@/lib/creative-communication";
export const pinterestCallback="https://zipruscreative.co.uk/api/auth/pinterest/callback";
export const pinterestReturn="https://zipruscreative.co.uk/admin?section=communication&view=connections";
export const pinterestCookie="zc_pinterest_oauth";
const readScopes=["user_accounts:read","boards:read"];
export function pinterestTrialEnabled(){return process.env.PINTEREST_TRIAL_PUBLISH_ENABLED==="true";}
const requestedScopes=(sandbox:boolean)=>sandbox?[...readScopes,"boards:write","pins:read","pins:write"]:readScopes;
const base=(sandbox=false)=>sandbox?"https://api-sandbox.pinterest.com/v5/":"https://api.pinterest.com/v5/";
const connectionId=(sandbox:boolean):"pinterest"|"pinterest-sandbox"=>sandbox?"pinterest-sandbox":"pinterest";
export const pinterestSandboxBoardName="Ziprus Creative API Test";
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
type State={_id:string;sessionId:string;staffId:string;version:number;clientId:string;username:string;existing:string|null;trialWrite?:boolean;sandbox?:boolean;expiresAt:Date};
type Connection={_id:"pinterest"|"pinterest-sandbox";clientId:string;username:string;encryptedAccess:string;nonce:string;expiresAt:Date;checkedAt:Date;status:"verified"|"unavailable";trialWriteGranted?:boolean};
async function states(){return (await getDatabase()).collection<State>("creative_pinterest_oauth_states");}
async function connections(){return (await getDatabase()).collection<Connection>("creative_pinterest_connections");}
export async function pinterestOwner(){const s=await currentStaff();return s&&s.active&&s.role==="owner"&&!s.mustChange?s:null;}
function seal(value:string,key:Buffer,sandbox=false){const iv=randomBytes(12),c=createCipheriv("aes-256-gcm",key,iv);c.setAAD(sandbox?Buffer.from("ziprus-creative:pinterest:sandbox:v1"):aad);const enc=Buffer.concat([c.update(value,"utf8"),c.final()]);return [iv,c.getAuthTag(),enc].map(x=>x.toString("base64url")).join(".");}
function unseal(value:string,key:Buffer,sandbox=false){const [iv,tag,enc]=value.split(".").map(v=>Buffer.from(v,"base64url"));const d=createDecipheriv("aes-256-gcm",key,iv);d.setAAD(sandbox?Buffer.from("ziprus-creative:pinterest:sandbox:v1"):aad);d.setAuthTag(tag);return Buffer.concat([d.update(enc),d.final()]).toString("utf8");}
async function verifyOrg(c:Config,access:string,sandbox=false){
 const r=await fetch(base(sandbox)+"user_account",{headers:{Authorization:"Bearer "+access},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error("pinterest-account-check");const d=await r.json();
 if(typeof d.username!=="string"||d.username.toLowerCase()!==c.username)throw Error("pinterest-account-mismatch");
 const b=await fetch(base(sandbox)+"boards?page_size=25",{headers:{Authorization:"Bearer "+access},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
 if(!b.ok)throw Error("pinterest-board-check");const data=await b.json();
 if(!Array.isArray(data.items))throw Error("pinterest-board-check");
}
async function sessionValid(row:State){
 const db=await getDatabase();
 const s=await db.collection<{_id:string;userId:string;version:number;expiresAt:Date}>("staff_sessions").findOne({_id:row.sessionId,userId:row.staffId,version:row.version,expiresAt:{$gt:new Date()}});
 const owner=await (await staffCollection()).findOne({_id:row.staffId,version:row.version,role:"owner",active:true,mustChange:false});
 return !!s&&!!owner;
}
export async function beginPinterest(sandbox=false){
 const c=config(),owner=await pinterestOwner(),jar=await cookies(),session=jar.get(SESSION_COOKIE)?.value;
 if(!c||!owner||sandbox&&!pinterestTrialEnabled()||!session||!/^[A-Za-z0-9_-]{43}$/.test(session))throw Error("not-ready");
 const col=await states(),state=randomBytes(32).toString("base64url"),existing=await (await connections()).findOne({_id:connectionId(sandbox)});
 await col.createIndex({expiresAt:1},{expireAfterSeconds:0});
 await col.insertOne({_id:hash(state),sessionId:hash(session),staffId:owner._id,version:owner.version,clientId:c.client,username:c.username,existing:existing?.nonce||null,sandbox,trialWrite:sandbox,expiresAt:new Date(Date.now()+600000)});
 jar.set(pinterestCookie,state,{httpOnly:true,secure:true,sameSite:"lax",path:"/api/auth/pinterest/callback",maxAge:600});
 const u=new URL("https://www.pinterest.com/oauth/");u.search=new URLSearchParams({response_type:"code",client_id:c.client,redirect_uri:pinterestCallback,state,scope:requestedScopes(sandbox).join(",")}).toString();return u.href;
}
export async function finishPinterest(state:string,code:string,cookie:string){
 const c=config();if(!c||!/^[A-Za-z0-9_-]{43}$/.test(state)||!timingSafeEqual(Buffer.from(hash(state),"hex"),Buffer.from(hash(cookie),"hex"))||!code||code.length>8192)throw Error("invalid-oauth");
 const row=await (await states()).findOneAndDelete({_id:hash(state),expiresAt:{$gt:new Date()}});
 if(!row||row.clientId!==c.client||row.username!==c.username||!!row.trialWrite!==!!row.sandbox||row.sandbox&&!pinterestTrialEnabled()||!await sessionValid(row))throw Error("invalid-session");
 const sandbox=!!row.sandbox;
 const r=await fetch(base(sandbox)+"oauth/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded",Authorization:"Basic "+Buffer.from(c.client+":"+c.secret).toString("base64")},body:new URLSearchParams({grant_type:"authorization_code",code,redirect_uri:pinterestCallback}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error("token-failed");const d=await r.json();
 if(typeof d.access_token!=="string"||!d.access_token||d.access_token.length>16000||!Number.isSafeInteger(d.expires_in)||d.expires_in<60||d.expires_in>366*86400||typeof d.scope==="string"&&!requestedScopes(sandbox).every(s=>d.scope.split(/[ ,]+/).includes(s)))throw Error("token-invalid");
 const trialWriteGranted=sandbox&&typeof d.scope==="string"&&requestedScopes(true).every(scope=>d.scope.split(/[ ,]+/).includes(scope));
 if(row.trialWrite&&!trialWriteGranted)throw Error("missing-write-scope");
 const expiresAt=new Date(Date.now()+d.expires_in*1000);
 await verifyOrg(c,d.access_token,sandbox);
 if(!await sessionValid(row))throw Error("invalid-session");
 const col=await connections(),record={clientId:c.client,username:c.username,encryptedAccess:seal(d.access_token,c.key,sandbox),nonce:randomBytes(32).toString("hex"),expiresAt,checkedAt:new Date(),status:"verified" as const,trialWriteGranted};
 const result=await col.updateOne({_id:connectionId(sandbox),nonce:row.existing??{$exists:false}},{$set:record},{upsert:row.existing===null});
 if(!result.matchedCount&&!result.upsertedCount)throw Error("connection-changed");
 return sandbox?"sandbox":"production";
}
export async function pinterestStatus(sandbox=false){
 const c=config(),enabled=read().enabled;
 if(!await communicationStaff()||sandbox&&!pinterestTrialEnabled())return {enabled,ready:false,record:null};
 try{const r=await (await connections()).findOne({_id:connectionId(sandbox)},{projection:{encryptedAccess:0,nonce:0}});
 return {enabled,ready:!!c,record:r&&r.clientId===read().client&&r.username===read().username?{username:r.username,trialWriteGranted:sandbox&&!!r.trialWriteGranted,expiresAt:r.expiresAt,checkedAt:r.checkedAt,status:r.expiresAt.getTime()<=Date.now()?"expired":r.status}:null};}
 catch{return {enabled,ready:!!c,record:null,unavailable:true};}
}
export async function checkPinterest(sandbox=false){
 const c=config(),owner=await pinterestOwner();if(!c||!owner||sandbox&&!pinterestTrialEnabled())throw Error("not-ready");
 const col=await connections(),r=await col.findOne({_id:connectionId(sandbox),clientId:c.client,username:c.username});if(!r||r.expiresAt.getTime()<=Date.now())throw Error("expired");
 const filter={_id:r._id,nonce:r.nonce};
 try{await verifyOrg(c,unseal(r.encryptedAccess,c.key,sandbox),sandbox);if(!await pinterestOwner())throw Error("forbidden");
 if(!(await col.updateOne(filter,{$set:{checkedAt:new Date(),status:"verified"}})).matchedCount)throw Error("connection-changed");}
 catch{await col.updateOne(filter,{$set:{checkedAt:new Date(),status:"unavailable"}});throw Error("check-failed");}
}
export async function removePinterest(){const owner=await pinterestOwner();if(!owner)throw Error("forbidden");await (await states()).deleteMany({staffId:owner._id});await (await connections()).deleteMany({_id:{$in:["pinterest","pinterest-sandbox"]}});}

/** The owner may view provider data; tokens never leave server-only code. */
async function pinterestCredential(sandbox=false){
 const c=config();
 if(!c||!await pinterestOwner()||sandbox&&!pinterestTrialEnabled())throw Error("not-ready");
 const r=await (await connections()).findOne({_id:connectionId(sandbox),clientId:c.client,username:c.username,status:"verified",expiresAt:{$gt:new Date()}});
 if(!r||sandbox&&!r.trialWriteGranted)throw Error("not-authorised");
 return {token:unseal(r.encryptedAccess,c.key,sandbox),username:c.username,nonce:r.nonce};
}
async function pinterestGet(path:string,token:string,sandbox=false){
 const r=await fetch(base(sandbox)+path,{headers:{Authorization:"Bearer "+token},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error("provider-unavailable");
 return await r.json();
}
const pinId=(id:unknown):id is string=>typeof id==="string"&&/^\d{1,30}$/.test(id);
type Board={id:string;name:string};
function ownPublicBoard(b:any,username:string):Board|null{
 return b&&pinId(b.id)&&typeof b.name==="string"&&b.name.length>0&&b.name.length<=100&&b.privacy==="PUBLIC"&&typeof b.owner?.username==="string"&&b.owner.username.toLowerCase()===username?{id:b.id,name:b.name}:null;
}
async function listBoards(c:Awaited<ReturnType<typeof pinterestCredential>>,sandbox=false):Promise<{boards:Board[];complete:boolean}>{
  const boards=new Map<string,Board>();let bookmark="";
  for(let i=0;i<4;i++){
   const q=new URLSearchParams({page_size:sandbox?"250":"100",privacy:"PUBLIC"});if(bookmark)q.set("bookmark",bookmark);
   const d=await pinterestGet("boards?"+q,c.token,sandbox);if(!Array.isArray(d.items))throw Error("invalid-boards");
   for(const item of d.items){const b=ownPublicBoard(item,c.username);if(b)boards.set(b.id,b);}
   if(typeof d.bookmark!=="string"||!d.bookmark)return {boards:[...boards.values()],complete:true};
   if(d.bookmark===bookmark||d.bookmark.length>4000)break;bookmark=d.bookmark;
  }
  return {boards:[...boards.values()],complete:false};
}
export async function pinterestBoards(sandbox=false):Promise<{boards:Board[];complete:boolean}|null>{
 try{return await listBoards(await pinterestCredential(sandbox),sandbox);}catch{return null;}
}
type BoardAttempt={_id:string;startedAt:Date;boardId?:string};
async function sandboxBoardAttempts(){return (await getDatabase()).collection<BoardAttempt>("creative_pinterest_sandbox_board_attempts");}
export async function pinterestSandboxBoardAttempted(){const c=config();if(!c||!await pinterestOwner())return true;try{return !!await (await sandboxBoardAttempts()).findOne({_id:c.client+":"+c.username});}catch{return true;}}
/** Explicit owner-confirmed creation; persistent lock prevents accidental duplicate requests. */
export async function createPinterestSandboxBoard(){
 const c=await pinterestCredential(true),cfg=config();if(!cfg)throw Error("not-ready");
 const list=await listBoards(c,true);if(list.boards.some(b=>b.name===pinterestSandboxBoardName))return;
 if(!list.complete)throw Error("incomplete-boards");
 const current=await pinterestCredential(true);if(c.nonce!==current.nonce)throw Error("connection-changed");
 const col=await sandboxBoardAttempts(),key=cfg.client+":"+cfg.username;
 await col.insertOne({_id:key,startedAt:new Date()});
 const r=await fetch(base(true)+"boards",{method:"POST",headers:{Authorization:"Bearer "+current.token,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({name:pinterestSandboxBoardName,privacy:"PUBLIC",description:"Owner-only API Sandbox demonstration"}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
 if(!r.ok){console.warn("Pinterest Sandbox board creation not confirmed",{httpStatus:r.status});throw Error("board-create-unconfirmed");}
 const b=ownPublicBoard(await r.json(),c.username);if(!b||b.name!==pinterestSandboxBoardName)throw Error("board-create-unconfirmed");
 await col.updateOne({_id:key},{$set:{boardId:b.id}});
}
export async function pinterestAnalytics(){
 const end=new Date(Date.now()-86400000),start=new Date(end.getTime()-29*86400000),from=start.toISOString().slice(0,10),to=end.toISOString().slice(0,10);
 try{
  const c=await pinterestCredential(),metrics=["IMPRESSION","SAVE","PIN_CLICK","OUTBOUND_CLICK"] as const;
  const q=new URLSearchParams({start_date:from,end_date:to,metric_types:metrics.join(","),pin_format:"ORGANIC_IMAGE",split_field:"NO_SPLIT"});
  const d=await pinterestGet("user_account/analytics?"+q,c.token);
  const summary=d?.all?.summary_metrics??d?.ALL?.summary_metrics??(d&&typeof d==="object"&&Object.keys(d).length===1?Object.values(d)[0] as {summary_metrics?:Record<string,number>}:null)?.summary_metrics;
  const values=metrics.map(key=>({key,value:typeof summary?.[key]==="number"&&Number.isFinite(summary[key])&&summary[key]>=0?summary[key] as number:null}));
  return {from,to,values};
 }catch{return {from,to,values:null};}
}
/** Fetch only approved company artwork; bound the download before base64 encoding.
 * Direct image bytes avoid relying on Pinterest to fetch the Cloudinary URL. */
async function pinImageData(original:string){
 if(!original||!safeSocialArtwork(original))throw Error("invalid-artwork");
 const url=original.replace("/image/upload/","/image/upload/c_limit,w_1600,h_1600,f_jpg,q_auto:good/");
 const r=await fetch(url,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000),headers:{Accept:"image/jpeg"}});
 const max=3*1024*1024;
 if(!r.ok||r.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="image/jpeg"||Number(r.headers.get("content-length"))>max||!r.body)throw Error("image-unavailable");
 const reader=r.body.getReader(),chunks:Buffer[]=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw Error("image-too-large");}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
 const data=Buffer.concat(chunks,size);
 if(size<4||data[0]!==0xff||data[1]!==0xd8||data[2]!==0xff||data[size-2]!==0xff||data[size-1]!==0xd9)throw Error("image-invalid");
 return data.toString("base64");
}
export class PinterestTrialResponseError extends Error{
 constructor(public readonly httpStatus:number,public readonly providerCode:number|undefined){super("pinterest-provider-response");}
}
/** Preflight checks the current account, board ownership and image before a single-use posting operation. */
export async function preparePinterestTrial(boardId:string,boardName:string,payload:{title:string;description:string;link:string;imageUrl:string;alt:string}){
 if(!pinId(boardId))throw Error("invalid-board");
 const c=await pinterestCredential(true),account=await pinterestGet("user_account",c.token,true);
 if(typeof account.username!=="string"||account.username.toLowerCase()!==c.username)throw Error("wrong-account");
 const b=ownPublicBoard(await pinterestGet("boards/"+boardId,c.token,true),c.username);
 if(!b||b.name!==boardName||b.name!==pinterestSandboxBoardName)throw Error("invalid-board");
 const imageData=await pinImageData(payload.imageUrl);
 return async()=>{
  const current=await pinterestCredential(true);if(current.nonce!==c.nonce)throw Error("connection-changed");
  const r=await fetch(base(true)+"pins",{method:"POST",headers:{Authorization:"Bearer "+current.token,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({board_id:b.id,title:payload.title,description:payload.description,link:payload.link,alt_text:payload.alt,media_source:{source_type:"image_base64",content_type:"image/jpeg",data:imageData}}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
  if(!r.ok){
   let providerCode:number|undefined;
   try{const body=await r.json();if(Number.isSafeInteger(body?.code)&&body.code>=0&&body.code<=10000000)providerCode=body.code;}catch{}
   throw new PinterestTrialResponseError(r.status,providerCode);
  }
  const d=await r.json();if(!pinId(d.id))throw new PinterestTrialResponseError(r.status,undefined);return d.id;
 };
}
