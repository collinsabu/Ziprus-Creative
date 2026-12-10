import "server-only";
import {createCipheriv,createDecipheriv,createHash,randomBytes,timingSafeEqual} from "node:crypto";
import {cookies} from "next/headers";
import {currentStaff,SESSION_COOKIE,staffCollection} from "@/lib/cms-auth";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff} from "@/lib/creative-communication";
import {ukScheduleTime} from "@/lib/creative-social-scheduler";

export const youtubeCallback="https://zipruscreative.co.uk/api/auth/youtube/callback";
export const youtubeReturn="https://zipruscreative.co.uk/admin?section=communication&view=connections";
export const youtubeCookie="zc_youtube_oauth";
const uploadScope="https://www.googleapis.com/auth/youtube.upload";
const replyScope="https://www.googleapis.com/auth/youtube.force-ssl";
const scopes=["https://www.googleapis.com/auth/youtube.readonly","https://www.googleapis.com/auth/yt-analytics.readonly"];
const digest=(s:string)=>createHash("sha256").update(s).digest("hex");
const aad=Buffer.from("ziprus-creative:youtube:v1");
const input=()=>({client:process.env.YOUTUBE_CLIENT_ID?.trim()||"",secret:process.env.YOUTUBE_CLIENT_SECRET?.trim()||"",uri:process.env.YOUTUBE_REDIRECT_URI?.trim()||"",key:process.env.YOUTUBE_TOKEN_KEY?.trim()||""});
export function youtubeIssues(){const c=input();return [
 ["YOUTUBE_CLIENT_ID",/^[A-Za-z0-9._-]+\.apps\.googleusercontent\.com$/.test(c.client),"Required Google OAuth client ID"],
 ["YOUTUBE_CLIENT_SECRET",!!c.secret,"Required"],
 ["YOUTUBE_REDIRECT_URI",c.uri===youtubeCallback,"Must match the registered callback exactly"],
 ["YOUTUBE_TOKEN_KEY",/^[0-9a-f]{64}$/i.test(c.key),"Required 64 hexadecimal characters"]
 ].filter(([,valid])=>!valid).map(([name,,issue])=>({name:String(name),issue:String(issue)}));}
function config(){const c=input();return youtubeIssues().length?null:{...c,key:Buffer.from(c.key,"hex")};}
type Config=NonNullable<ReturnType<typeof config>>;
type State={upload?:boolean;replies?:boolean;_id:string;sessionId:string;staffId:string;version:number;verifier:string;expiresAt:Date};
type Connection={grantedScopes?:string[];_id:"youtube";clientId:string;channelId:string;name:string;encryptedRefresh:string;checkedAt:Date;connectedAt:Date;status:"verified"|"unavailable";views:string|null;subscribers:string|null;videos:string|null};
async function states(){return (await getDatabase()).collection<State>("creative_youtube_oauth_states");}
async function connections(){return (await getDatabase()).collection<Connection>("creative_youtube_connections");}
export async function youtubeOwner(){const s=await currentStaff();return s&&s.role==="owner"&&!s.mustChange?s:null;}
function seal(value:string,key:Buffer){const iv=randomBytes(12),c=createCipheriv("aes-256-gcm",key,iv);c.setAAD(aad);const encrypted=Buffer.concat([c.update(value,"utf8"),c.final()]);return [iv,c.getAuthTag(),encrypted].map(v=>v.toString("base64url")).join(".");}
function unseal(value:string,key:Buffer){const [iv,tag,enc]=value.split(".").map(v=>Buffer.from(v,"base64url"));const d=createDecipheriv("aes-256-gcm",key,iv);d.setAAD(aad);d.setAuthTag(tag);return Buffer.concat([d.update(enc),d.final()]).toString("utf8");}
function equal(a:string,b:string){return timingSafeEqual(Buffer.from(digest(a),"hex"),Buffer.from(digest(b),"hex"));}
async function token(cfg:Config,params:Record<string,string>){const r=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({...params,client_id:cfg.client,client_secret:cfg.secret}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});if(!r.ok)throw new Error("token-failed");const d=await r.json();if(typeof d.access_token!=="string"||!d.access_token)throw new Error("token-failed");return d;}
async function channel(access:string){const r=await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet%2Cstatistics&mine=true&maxResults=2",{headers:{Authorization:"Bearer "+access},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});if(!r.ok)throw new Error("channel-failed");const d=await r.json();if(!Array.isArray(d.items)||d.items.length!==1||d.nextPageToken)throw new Error("choose-one-channel");const c=d.items[0];if(typeof c.id!=="string"||!/^UC[A-Za-z0-9_-]{22}$/.test(c.id)||typeof c.snippet?.title!=="string"||!c.snippet.title.trim())throw new Error("channel-failed");const count=(v:unknown)=>typeof v==="string"&&/^\d{1,30}$/.test(v)?v:null;return {channelId:c.id as string,name:c.snippet.title.slice(0,250) as string,views:count(c.statistics?.viewCount),subscribers:c.statistics?.hiddenSubscriberCount?null:count(c.statistics?.subscriberCount),videos:count(c.statistics?.videoCount)};}
export async function beginYouTube(upload=false,replies=false){const owner=await youtubeOwner(),cfg=config(),jar=await cookies(),session=jar.get(SESSION_COOKIE)?.value;if(!owner||!cfg||!session||!/^[A-Za-z0-9_-]{43}$/.test(session))throw new Error("not-ready");const current=await (await connections()).findOne({_id:"youtube",clientId:cfg.client});upload=upload||!!current?.grantedScopes?.includes(uploadScope);replies=replies||!!current?.grantedScopes?.includes(replyScope);const state=randomBytes(32).toString("base64url"),verifier=randomBytes(48).toString("base64url"),col=await states();await col.createIndex({expiresAt:1},{expireAfterSeconds:0});await col.insertOne({_id:digest(state),sessionId:digest(session),staffId:owner._id,version:owner.version,verifier,upload,replies,expiresAt:new Date(Date.now()+600000)});jar.set(youtubeCookie,state,{httpOnly:true,secure:true,sameSite:"lax",path:"/api/auth/youtube/callback",maxAge:600});const u=new URL("https://accounts.google.com/o/oauth2/v2/auth");for(const [k,v] of Object.entries({client_id:cfg.client,redirect_uri:youtubeCallback,response_type:"code",scope:[...scopes,...(upload?[uploadScope]:[]),...(replies?[replyScope]:[])].join(" "),access_type:"offline",prompt:"consent select_account",state,code_challenge:createHash("sha256").update(verifier).digest("base64url"),code_challenge_method:"S256"}))u.searchParams.set(k,v);return u.toString();}
export async function finishYouTube(state:string,code:string,cookie:string){const cfg=config();if(!cfg||!/^[A-Za-z0-9_-]{43}$/.test(state)||!equal(state,cookie)||!code||code.length>8192)throw new Error("invalid-oauth");const row=await (await states()).findOneAndDelete({_id:digest(state),expiresAt:{$gt:new Date()}});if(!row)throw new Error("expired-oauth");const db=await getDatabase();const session=await db.collection<{_id:string;userId:string;version:number;expiresAt:Date}>("staff_sessions").findOne({_id:row.sessionId,userId:row.staffId,version:row.version,expiresAt:{$gt:new Date()}});const owner=await (await staffCollection()).findOne({_id:row.staffId,version:row.version,role:"owner",active:true,mustChange:false});if(!session||!owner)throw new Error("invalid-session");
 const d=await token(cfg,{grant_type:"authorization_code",code,redirect_uri:youtubeCallback,code_verifier:row.verifier});if(typeof d.refresh_token!=="string"||!d.refresh_token||typeof d.scope!=="string"||![...scopes,...(row.upload?[uploadScope]:[]),...(row.replies?[replyScope]:[])].every(s=>d.scope.split(" ").includes(s)))throw new Error("consent-incomplete");const info=await channel(d.access_token);const col=await connections(),existing=await col.findOne({_id:"youtube"});if(existing&&existing.channelId!==info.channelId)throw new Error("different-channel");const now=new Date();await col.updateOne({_id:"youtube",...(existing?{channelId:existing.channelId,encryptedRefresh:existing.encryptedRefresh}:{})},{$set:{...info,clientId:cfg.client,grantedScopes:d.scope.split(" "),encryptedRefresh:seal(d.refresh_token,cfg.key),checkedAt:now,connectedAt:now,status:"verified"}},{upsert:!existing}).then(r=>{if(!r.matchedCount&&!r.upsertedCount)throw new Error("connection-changed");});}
export async function youtubeStatus(){const cfg=config();if(!cfg)return {ready:false,record:null};try{if(!await communicationStaff())return {ready:true,record:null};const r=await (await connections()).findOne({_id:"youtube"},{projection:{encryptedRefresh:0}});return {ready:true,record:r&&r.clientId===cfg.client?{name:r.name,channelId:r.channelId,uploadGranted:!!r.grantedScopes?.includes(uploadScope),replyGranted:!!r.grantedScopes?.includes(replyScope),status:r.status,checkedAt:r.checkedAt,views:r.views,subscribers:r.subscribers,videos:r.videos}:null};}catch{return {ready:true,record:null,unavailable:true};}}
export async function checkYouTube(){const cfg=config();if(!await youtubeOwner()||!cfg)throw new Error("not-ready");const col=await connections(),r=await col.findOne({_id:"youtube"});if(!r||r.clientId!==cfg.client)throw new Error("not-connected");const filter={_id:r._id,encryptedRefresh:r.encryptedRefresh};try{const d=await token(cfg,{grant_type:"refresh_token",refresh_token:unseal(r.encryptedRefresh,cfg.key)});const info=await channel(d.access_token);if(info.channelId!==r.channelId)throw new Error("different-channel");const result=await col.updateOne(filter,{$set:{...info,checkedAt:new Date(),status:"verified",...(typeof d.refresh_token==="string"&&d.refresh_token?{encryptedRefresh:seal(d.refresh_token,cfg.key)}:{})}});if(!result.matchedCount)throw new Error("connection-changed");}catch{await col.updateOne(filter,{$set:{checkedAt:new Date(),status:"unavailable"}});throw new Error("verification-failed");}}
export async function removeYouTube(){if(!await youtubeOwner())throw new Error("forbidden");await (await connections()).deleteOne({_id:"youtube"});}

type UploadJob={publishAt?:Date;_id:string;ownerId:string;sessionId:string;channelId:string;credential:string;url:string;access:string;size:number;offset:number;busy:boolean;expiresAt:Date};
const chunkSize=2*1024*1024;
async function uploadJobs(){return (await getDatabase()).collection<UploadJob>("creative_youtube_upload_jobs");}
function uploadUrl(value:string){const u=new URL(value);if(u.protocol!=="https:"||!["www.googleapis.com","youtube.googleapis.com"].includes(u.hostname)||u.port||u.username||u.password||u.hash||u.pathname!=="/upload/youtube/v3/videos"||!u.searchParams.get("upload_id"))throw Error("upload-url");return u.href;}
async function uploadContext(){const owner=await youtubeOwner(),cfg=config(),session=(await cookies()).get(SESSION_COOKIE)?.value;if(!owner||!cfg||!session)throw Error("forbidden");const r=await (await connections()).findOne({_id:"youtube"});if(!r||r.clientId!==cfg.client||r.status!=="verified"||!r.grantedScopes?.includes(uploadScope))throw Error("upload-not-authorised");return {owner,cfg,r,sessionId:digest(session)};}
export async function startYouTubeUpload(v:unknown){
 const {owner,cfg,r,sessionId}=await uploadContext();
 if(!v||typeof v!=="object")throw Error("invalid-input");
 const p=v as Record<string,unknown>,title=typeof p.title==="string"?p.title.trim():"",description=typeof p.description==="string"?p.description.trim():"",privacy=p.privacy,size=p.size;
 if(!title||[...title].length>100||/[<>]/.test(title)||typeof p.description!=="string"||Buffer.byteLength(description)>5000||/[<>]/.test(description)||!["private","unlisted","public"].includes(String(privacy))||typeof size!=="number"||!Number.isSafeInteger(size)||size<1||size>100*1024*1024||typeof p.kids!=="boolean"||typeof p.synthetic!=="boolean"||p.confirmed!==true||p.channelId!==r.channelId)throw Error("invalid-input");
 const scheduleRequested=p.scheduleDate!==undefined||p.scheduleTime!==undefined;
 const publishAt=scheduleRequested&&typeof p.scheduleDate==="string"&&typeof p.scheduleTime==="string"?ukScheduleTime(p.scheduleDate,p.scheduleTime):null;
 if(scheduleRequested&&(!publishAt||privacy!=="private"||publishAt.getTime()<Date.now()+2*3600000||publishAt.getTime()>Date.now()+90*86400000))throw Error("invalid-schedule");
 const tags=typeof p.tags==="string"?p.tags.split(",").map(t=>t.trim()).filter(Boolean):[];
 if(tags.join(",").length>400||tags.length>30||tags.some(t=>/[<>]/.test(t)))throw Error("invalid-input");
 const d=await token(cfg,{grant_type:"refresh_token",refresh_token:unseal(r.encryptedRefresh,cfg.key)});
 if(typeof d.scope==="string"&&!d.scope.split(" ").includes(uploadScope))throw Error("upload-not-authorised");
 if((await channel(d.access_token)).channelId!==r.channelId)throw Error("different-channel");
 // Recheck the connection before initiating a remote upload.
 if(!await (await connections()).findOne({_id:"youtube",encryptedRefresh:r.encryptedRefresh,status:"verified"}))throw Error("connection-changed");
 const response=await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet%2Cstatus",{method:"POST",headers:{Authorization:"Bearer "+d.access_token,"Content-Type":"application/json","X-Upload-Content-Type":"video/mp4","X-Upload-Content-Length":String(size)},body:JSON.stringify({snippet:{title,description,categoryId:"26",tags},status:{privacyStatus:privacy,selfDeclaredMadeForKids:p.kids,containsSyntheticMedia:p.synthetic,...(publishAt?{publishAt:publishAt.toISOString()}:{})}}),redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(20000)});
 const location=response.headers.get("location");if(!response.ok||!location)throw Error("upload-start-failed");
 const col=await uploadJobs();await col.createIndex({expiresAt:1},{expireAfterSeconds:0});
 const id=randomBytes(32).toString("hex");
 await col.insertOne({_id:id,ownerId:owner._id,sessionId,channelId:r.channelId,credential:digest(r.encryptedRefresh),url:seal(uploadUrl(location),cfg.key),access:seal(d.access_token,cfg.key),size,offset:0,busy:false,...(publishAt?{publishAt}:{}),expiresAt:new Date(Date.now()+45*60000)});
 return {id,chunkSize};
}
export async function sendYouTubeChunk(id:string,offset:number,body:Uint8Array){
 const {owner,cfg,r,sessionId}=await uploadContext();
 if(!/^[a-f0-9]{64}$/.test(id)||!Number.isSafeInteger(offset)||offset<0||!body.length||body.length>chunkSize)throw Error("invalid-input");
 const col=await uploadJobs(),filter={_id:id,ownerId:owner._id,sessionId,channelId:r.channelId,credential:digest(r.encryptedRefresh),offset,busy:false,expiresAt:{$gt:new Date()}};
 const job=await col.findOne(filter);if(!job||job.publishAt&&job.publishAt.getTime()<Date.now()+15*60000||body.length!==Math.min(chunkSize,job.size-offset))throw Error("upload-state");
 if(!(await col.updateOne(filter,{$set:{busy:true}})).modifiedCount)throw Error("upload-state");
 // Do not retry uncertain remote writes automatically. A locked job expires.
 const end=offset+body.length-1;
 const response=await fetch(uploadUrl(unseal(job.url,cfg.key)),{method:"PUT",headers:{Authorization:"Bearer "+unseal(job.access,cfg.key),"Content-Type":"video/mp4","Content-Range":"bytes "+offset+"-"+end+"/"+job.size},body:Buffer.from(body),redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(35000)});
 if(response.status===308&&end+1<job.size&&response.headers.get("range")==="bytes=0-"+end){
  if(!(await col.updateOne({_id:id,busy:true,offset},{$set:{offset:end+1,busy:false}})).modifiedCount)throw Error("upload-uncertain");
  return {offset:end+1};
 }
 if(response.ok&&end+1===job.size){const data=await response.json();if(typeof data.id!=="string"||!/^[A-Za-z0-9_-]{11}$/.test(data.id)||data.snippet?.channelId!==job.channelId)throw Error("upload-uncertain");
  await col.deleteOne({_id:id,busy:true});const scheduledAt=job.publishAt&&data.status?.privacyStatus==="private"&&typeof data.status?.publishAt==="string"&&Date.parse(data.status.publishAt)===job.publishAt.getTime()?job.publishAt.toISOString():null;return {offset:end+1,videoId:data.id as string,scheduledAt,scheduleRequested:!!job.publishAt};}
 throw Error("upload-uncertain");
}

export type YouTubeVideo={id:string;title:string;description:string;thumbnail:string|null;date:string|null;publishAt:string|null;duration:string|null;visibility:string|null;uploadStatus:string|null;views:string|null;likes:string|null;comments:string|null};
type YouTubeLibrary={kind:"ok";channelName:string;channelId:string;videos:YouTubeVideo[];previous:string|null;next:string|null;missing:number;checkedAt:Date}|{kind:"forbidden"|"disconnected"|"unavailable"};
const videoIdPattern=/^[A-Za-z0-9_-]{11}$/;
const countValue=(v:unknown)=>typeof v==="string"&&/^\d{1,30}$/.test(v)?v:null;
const pageValue=(v:unknown)=>typeof v==="string"&&/^[A-Za-z0-9_=-]{1,512}$/.test(v)?v:null;
function safeThumbnail(v:unknown){if(typeof v!=="string"||v.length>1000)return null;try{const u=new URL(v);return u.protocol==="https:"&&["i.ytimg.com","i9.ytimg.com","img.youtube.com"].includes(u.hostname)&&!u.username&&!u.password&&!u.port?u.href:null;}catch{return null;}}
async function youtubeRead(access:string,path:"channels"|"playlistItems"|"videos"|"commentThreads"|"comments",query:Record<string,string>){const url=new URL("https://www.googleapis.com/youtube/v3/"+path);url.search=new URLSearchParams(query).toString();const res=await fetch(url,{headers:{Authorization:"Bearer "+access},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});if(!res.ok)throw Error("youtube-read-failed");const data=await res.json();if(!Array.isArray(data.items))throw Error("youtube-read-invalid");return data;}
/** Read-only owner library. Do not expose private or unlisted video metadata to managers. */
export async function youtubeLibrary(page?:string):Promise<YouTubeLibrary>{
 if(!await youtubeOwner())return {kind:"forbidden"};
 const cfg=config();if(!cfg)return {kind:"disconnected"};
 try{
 const col=await connections(),r=await col.findOne({_id:"youtube"});if(!r||r.clientId!==cfg.client)return {kind:"disconnected"};
 const d=await token(cfg,{grant_type:"refresh_token",refresh_token:unseal(r.encryptedRefresh,cfg.key)});
 const access=d.access_token as string;
 const c=await youtubeRead(access,"channels",{part:"contentDetails,snippet",mine:"true",maxResults:"2"});
 if(c.items.length!==1||c.nextPageToken||c.items[0]?.id!==r.channelId)throw Error("different-channel");
 const uploads=c.items[0]?.contentDetails?.relatedPlaylists?.uploads;
 if(typeof uploads!=="string"||!/^[A-Za-z0-9_-]{10,150}$/.test(uploads))throw Error("invalid-playlist");
 const cursor=pageValue(page);if(page&&!cursor)throw Error("invalid-page");
 const listing=await youtubeRead(access,"playlistItems",{part:"contentDetails",playlistId:uploads,maxResults:"24",...(cursor?{pageToken:cursor}:{})});
 const ids=[...new Set<string>(listing.items.flatMap((item:{contentDetails?:{videoId?:unknown}})=>typeof item.contentDetails?.videoId==="string"&&videoIdPattern.test(item.contentDetails.videoId)?[item.contentDetails.videoId]:[]))];
 const details=ids.length?await youtubeRead(access,"videos",{part:"snippet,status,statistics,contentDetails",id:ids.join(",")}):{items:[]};
 const mapped=new Map<string,YouTubeVideo>();
 for(const item of details.items){
 if(typeof item.id!=="string"||!ids.includes(item.id)||item.snippet?.channelId!==r.channelId)continue;
 const s=item.snippet,st=item.status,stats=item.statistics,t=s.thumbnails;
 const date=typeof s.publishedAt==="string"&&Number.isFinite(Date.parse(s.publishedAt))?s.publishedAt:null;
 mapped.set(item.id,{id:item.id,title:typeof s.title==="string"?s.title.slice(0,250):"Untitled video",description:typeof s.description==="string"?s.description.slice(0,5000):"",thumbnail:safeThumbnail(t?.high?.url)||safeThumbnail(t?.medium?.url)||safeThumbnail(t?.default?.url),date,publishAt:typeof st?.publishAt==="string"&&Number.isFinite(Date.parse(st.publishAt))?st.publishAt:null,duration:typeof item.contentDetails?.duration==="string"?item.contentDetails.duration:null,visibility:["private","unlisted","public"].includes(st?.privacyStatus)?st.privacyStatus:null,uploadStatus:["deleted","failed","processed","rejected","uploaded"].includes(st?.uploadStatus)?st.uploadStatus:null,views:countValue(stats?.viewCount),likes:countValue(stats?.likeCount),comments:countValue(stats?.commentCount)});
 }
 // Reject stale reads if the owner disconnected or changed credentials during the requests.
 if(!await col.findOne({_id:"youtube",clientId:cfg.client,encryptedRefresh:r.encryptedRefresh,channelId:r.channelId}))throw Error("connection-changed");
 if(!await youtubeOwner())return {kind:"forbidden"};
 const videos=ids.flatMap(id=>{const v=mapped.get(id);return v?[v]:[];});
 return {kind:"ok",channelName:r.name,channelId:r.channelId,videos,previous:pageValue(listing.prevPageToken),next:pageValue(listing.nextPageToken),missing:listing.items.length-videos.length,checkedAt:new Date()};
 }catch{return {kind:"unavailable"};}
}

/** Replace the thumbnail of a processed video belonging to the connected channel. */
export async function setYouTubeThumbnail(id:string,mime:string,body:Uint8Array){
 const {cfg,r}=await uploadContext();
 if(!videoIdPattern.test(id)||body.length<4||body.length>2*1024*1024)throw Error("invalid-image");
 const png=mime==="image/png"&&body.length>8&&Buffer.from(body.subarray(0,8)).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 const jpg=mime==="image/jpeg"&&body[0]===255&&body[1]===216&&body[2]===255;
 if(!png&&!jpg)throw Error("invalid-image");
 const d=await token(cfg,{grant_type:"refresh_token",refresh_token:unseal(r.encryptedRefresh,cfg.key)});
 if(typeof d.scope==="string"&&!d.scope.split(" ").includes(uploadScope))throw Error("upload-not-authorised");
 const c=await channel(d.access_token);
 if(c.channelId!==r.channelId)throw Error("different-channel");
 const video=await youtubeRead(d.access_token,"videos",{part:"snippet,status",id});
 if(video.items.length!==1||video.items[0].id!==id||video.items[0].snippet?.channelId!==r.channelId)throw Error("video-not-owned");
 if(video.items[0].status?.uploadStatus!=="processed")throw Error("video-processing");
 if(!await youtubeOwner()||!await (await connections()).findOne({_id:"youtube",encryptedRefresh:r.encryptedRefresh,channelId:r.channelId,status:"verified"}))throw Error("connection-changed");
 const url=new URL("https://www.googleapis.com/upload/youtube/v3/thumbnails/set");url.search=new URLSearchParams({videoId:id,uploadType:"media"}).toString();
 const response=await fetch(url,{method:"POST",headers:{Authorization:"Bearer "+d.access_token,"Content-Type":mime},body:Buffer.from(body),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(25000)});
 if(!response.ok){if(response.status===403)throw Error("thumbnail-permission");throw Error("thumbnail-rejected");}
 const data=await response.json();if(!Array.isArray(data.items)||!data.items.length)throw Error("thumbnail-uncertain");
 return {ok:true};
}

export type YouTubeAnalyticsRow={key:string;values:Record<string,number|null>};
export type YouTubeAnalyticsSection={ok:boolean;rows:YouTubeAnalyticsRow[]};
export type YouTubeAnalyticsReport={kind:"ok";name:string;from:string;to:string;checkedAt:Date;summary:YouTubeAnalyticsSection;daily:YouTubeAnalyticsSection;videos:YouTubeAnalyticsSection;countries:YouTubeAnalyticsSection;devices:YouTubeAnalyticsSection;ages:YouTubeAnalyticsSection;gender:YouTubeAnalyticsSection;titles:Record<string,string>}|{kind:"forbidden"|"disconnected"|"unavailable"};
const analyticsMetrics="views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,likes,comments,shares,subscribersGained,subscribersLost";
function pacificDay(){const parts=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:"America/Los_Angeles",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).map(p=>[p.type,p.value]));return new Date(parts.year+"-"+parts.month+"-"+parts.day+"T00:00:00Z");}
const shiftDay=(date:Date,n:number)=>new Date(date.getTime()+n*86400000).toISOString().slice(0,10);
async function analyticsQuery(access:string,from:string,to:string,metrics:string,dimension="",extra:Record<string,string>={}):Promise<YouTubeAnalyticsSection>{
 try{
 const url=new URL("https://youtubeanalytics.googleapis.com/v2/reports");url.search=new URLSearchParams({ids:"channel==MINE",startDate:from,endDate:to,metrics,...(dimension?{dimensions:dimension}:{}),...extra}).toString();
 const res=await fetch(url,{headers:{Authorization:"Bearer "+access},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});if(!res.ok)return {ok:false,rows:[]};
 const d=await res.json();const names=metrics.split(","),expected=dimension?[dimension,...names]:names;
 if(!Array.isArray(d.columnHeaders)||d.columnHeaders.length!==expected.length||expected.some((name,i)=>d.columnHeaders[i]?.name!==name)||d.rows!==undefined&&!Array.isArray(d.rows))return {ok:false,rows:[]};
 const rows:YouTubeAnalyticsRow[]=[];
 for(const row of d.rows||[]){if(!Array.isArray(row)||row.length!==expected.length)return {ok:false,rows:[]};const key=dimension?row[0]:"total";if(typeof key!=="string"||key.length>100)return {ok:false,rows:[]};const values:Record<string,number|null>={};for(let i=0;i<names.length;i++){const n=row[i+(dimension?1:0)];values[names[i]]=typeof n==="number"&&Number.isFinite(n)&&n>=0?n:null;}rows.push({key,values});}
 return {ok:true,rows};
 }catch{return {ok:false,rows:[]};}
}
/** Owner-only, read-only reporting. Individual reports fail independently; no inferred zeroes. */
export async function youtubeAnalytics(days:7|28|90):Promise<YouTubeAnalyticsReport>{
 if(!await youtubeOwner())return {kind:"forbidden"};
 const cfg=config();if(!cfg)return {kind:"disconnected"};
 try{
 const col=await connections(),r=await col.findOne({_id:"youtube"});if(!r||r.clientId!==cfg.client)return {kind:"disconnected"};
 const tokenResult=await token(cfg,{grant_type:"refresh_token",refresh_token:unseal(r.encryptedRefresh,cfg.key)}),access=tokenResult.access_token as string;
 const c=await channel(access);if(c.channelId!==r.channelId)throw Error("different-channel");
 // Analytics reports use Pacific dates. Leave three complete days for processing.
 const today=pacificDay(),to=shiftDay(today,-4),from=shiftDay(today,-days-3);
 const [summary,daily,videos,countries,devices,ages,gender]=await Promise.all([
 analyticsQuery(access,from,to,analyticsMetrics),
 analyticsQuery(access,from,to,"views,estimatedMinutesWatched,subscribersGained,subscribersLost","day",{sort:"day"}),
 analyticsQuery(access,from,to,"views,estimatedMinutesWatched,likes,comments,shares","video",{sort:"-views",maxResults:"10"}),
 analyticsQuery(access,from,to,"views,estimatedMinutesWatched","country",{sort:"-views",maxResults:"10"}),
 analyticsQuery(access,from,to,"views,estimatedMinutesWatched","deviceType"),
 analyticsQuery(access,from,to,"viewerPercentage","ageGroup"),
 analyticsQuery(access,from,to,"viewerPercentage","gender")
 ]);
 const titles:Record<string,string>={};const ids=videos.rows.map(v=>v.key).filter(v=>videoIdPattern.test(v));
 if(ids.length){try{const detail=await youtubeRead(access,"videos",{part:"snippet",id:ids.join(",")});for(const x of detail.items)if(typeof x.id==="string"&&ids.includes(x.id)&&x.snippet?.channelId===r.channelId&&typeof x.snippet.title==="string")titles[x.id]=x.snippet.title.slice(0,250);}catch{/* Analytics metrics remain available without titles. */}}
 if(!await youtubeOwner()||!await col.findOne({_id:"youtube",channelId:r.channelId,clientId:cfg.client,encryptedRefresh:r.encryptedRefresh}))throw Error("connection-changed");
 return {kind:"ok",name:r.name,from,to,checkedAt:new Date(),summary,daily,videos,countries,devices,ages,gender,titles};
 }catch{return {kind:"unavailable"};}
}

const commentIdPattern=/^[A-Za-z0-9_.-]{1,200}$/;
export type YouTubeComment={id:string;author:string;text:string;date:string|null;likes:number|null;own:boolean};
export type YouTubeThread={comment:YouTubeComment;videoId:string;replies:YouTubeComment[];replyCount:number;canReply:boolean};
type CommentReport={kind:"ok";name:string;canSend:boolean;threads:YouTubeThread[];next:string|null;previous:string|null;videoId:string|null;videoTitle:string|null}|{kind:"forbidden"|"disconnected"|"unavailable"};
function commentValue(item:any,channelId:string):YouTubeComment|null{
 const s=item?.snippet;if(typeof item?.id!=="string"||!commentIdPattern.test(item.id)||!s||typeof s.textDisplay!=="string")return null;
 return {id:item.id,author:typeof s.authorDisplayName==="string"?s.authorDisplayName.slice(0,200):"YouTube viewer",text:s.textDisplay.slice(0,10000),date:typeof s.publishedAt==="string"&&Number.isFinite(Date.parse(s.publishedAt))?s.publishedAt:null,likes:typeof s.likeCount==="number"&&Number.isSafeInteger(s.likeCount)&&s.likeCount>=0?s.likeCount:null,own:s.authorChannelId?.value===channelId};
}
async function commentContext(){
 const owner=await youtubeOwner(),cfg=config();if(!owner||!cfg)throw Error("forbidden");
 const col=await connections(),r=await col.findOne({_id:"youtube"});if(!r||r.clientId!==cfg.client)throw Error("not-connected");
 const d=await token(cfg,{grant_type:"refresh_token",refresh_token:unseal(r.encryptedRefresh,cfg.key)}),access=d.access_token as string;
 if((await channel(access)).channelId!==r.channelId)throw Error("different-channel");
 return {owner,cfg,col,r,access,canSend:r.status==="verified"&&!!r.grantedScopes?.includes(replyScope)&&(typeof d.scope!=="string"||d.scope.split(" ").includes(replyScope))};
}
async function ownedVideo(access:string,channelId:string,id:string){
 if(!videoIdPattern.test(id))throw Error("invalid-video");
 const data=await youtubeRead(access,"videos",{part:"snippet",id});
 const video=data.items[0];if(data.items.length!==1||video?.id!==id||video.snippet?.channelId!==channelId)throw Error("video-not-owned");
 return typeof video.snippet.title==="string"?video.snippet.title.slice(0,250):"Video";
}
export async function youtubeComments(videoId?:string,page?:string):Promise<CommentReport>{
 if(!await youtubeOwner())return {kind:"forbidden"};if(!config())return {kind:"disconnected"};
 try{
 const {cfg,col,r,access,canSend}=await commentContext();
 const videoTitle=videoId?await ownedVideo(access,r.channelId,videoId):null;
 const cursor=pageValue(page);if(page&&!cursor)throw Error("invalid-page");
 const data=await youtubeRead(access,"commentThreads",{part:"snippet,replies",...(videoId?{videoId}:{allThreadsRelatedToChannelId:r.channelId}),order:"time",textFormat:"plainText",maxResults:"20",...(cursor?{pageToken:cursor}:{})});
 const threads:YouTubeThread[]=[];
 for(const x of data.items){const s=x?.snippet,id=s?.videoId;if(typeof id!=="string"||!videoIdPattern.test(id)||s.channelId!==r.channelId||videoId&&id!==videoId)continue;
 const comment=commentValue(s.topLevelComment,r.channelId);if(!comment)continue;
 const replies:YouTubeComment[]=Array.isArray(x.replies?.comments)?x.replies.comments.flatMap((item:any)=>{const v=commentValue(item,r.channelId);return v&&item.snippet?.parentId===comment.id?[v]:[];}):[];
 threads.push({comment,videoId:id,replies,replyCount:Number.isSafeInteger(s.totalReplyCount)&&s.totalReplyCount>=0?s.totalReplyCount:replies.length,canReply:s.canReply===true&&!comment.own});}
 if(!await youtubeOwner()||!await col.findOne({_id:"youtube",clientId:cfg.client,encryptedRefresh:r.encryptedRefresh,channelId:r.channelId}))throw Error("connection-changed");
 return {kind:"ok",name:r.name,canSend,threads,next:pageValue(data.nextPageToken),previous:pageValue(data.prevPageToken),videoId:videoId||null,videoTitle};
 }catch(e){return {kind:e instanceof Error&&e.message==="not-connected"?"disconnected":"unavailable"};}
}
export async function sendYouTubeReply(videoId:string,parentId:string,message:string){
 if(!videoIdPattern.test(videoId)||!commentIdPattern.test(parentId)||!message.trim()||message.length>1000)throw Error("invalid-reply");
 const {owner,cfg,col,r,access,canSend}=await commentContext();if(!canSend)throw Error("reply-not-authorised");
 await ownedVideo(access,r.channelId,videoId);
 const data=await youtubeRead(access,"comments",{part:"snippet",id:parentId,textFormat:"plainText"});
 const c=data.items[0];if(data.items.length!==1||c?.id!==parentId||c.snippet?.videoId!==videoId||c.snippet?.parentId||c.snippet?.authorChannelId?.value===r.channelId)throw Error("comment-not-owned-video");
 if(!await youtubeOwner()||!await col.findOne({_id:"youtube",clientId:cfg.client,encryptedRefresh:r.encryptedRefresh,channelId:r.channelId,status:"verified"}))throw Error("connection-changed");
 // One identical reply to a parent per day; hold uncertain remote writes rather than auto-retry.
 const attempts=(await getDatabase()).collection<{_id:string;owner:string;status:string;expiresAt:Date}>("creative_youtube_reply_attempts");
 await attempts.createIndex({expiresAt:1},{expireAfterSeconds:0});
 const key=digest(JSON.stringify([r.channelId,parentId,message.trim()]));
 try{await attempts.insertOne({_id:key,owner:owner._id,status:"pending",expiresAt:new Date(Date.now()+86400000)});}catch{throw Error("reply-already-attempted");}
 try{
 const url="https://www.googleapis.com/youtube/v3/comments?part=snippet";
 const response=await fetch(url,{method:"POST",headers:{Authorization:"Bearer "+access,"Content-Type":"application/json"},body:JSON.stringify({snippet:{parentId,textOriginal:message.trim()}}),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error("reply-not-confirmed");
 const result=await response.json();if(typeof result.id!=="string"||!commentIdPattern.test(result.id)||result.snippet?.parentId!==parentId)throw Error("reply-not-confirmed");
 await attempts.updateOne({_id:key},{$set:{status:"confirmed"}});return {ok:true};
 }catch{await attempts.updateOne({_id:key},{$set:{status:"uncertain"}}).catch(()=>{});throw Error("reply-not-confirmed");}
}

/** Lightweight owner-only overview: one analytics request, no cached API data or AI transfer. */
export async function youtubeOverview(days:7|28){
 if(!await youtubeOwner())return {kind:"forbidden" as const};
 const cfg=config();if(!cfg)return {kind:"disconnected" as const};
 try{
 const col=await connections(),r=await col.findOne({_id:"youtube"});if(!r||r.clientId!==cfg.client)return {kind:"disconnected" as const};
 const d=await token(cfg,{grant_type:"refresh_token",refresh_token:unseal(r.encryptedRefresh,cfg.key)}),access=d.access_token as string;
 const c=await channel(access);if(c.channelId!==r.channelId)throw Error("different-channel");
 const today=pacificDay(),to=shiftDay(today,-4),from=shiftDay(today,-days-3);
 const report=await analyticsQuery(access,from,to,"views,estimatedMinutesWatched,subscribersGained,subscribersLost,likes,comments,shares");
 if(!await youtubeOwner()||!await col.findOne({_id:"youtube",channelId:r.channelId,clientId:cfg.client,encryptedRefresh:r.encryptedRefresh}))throw Error("connection-changed");
 return {kind:"ok" as const,name:r.name,from,to,checkedAt:new Date(),summary:report};
 }catch{return {kind:"unavailable" as const};}
}
