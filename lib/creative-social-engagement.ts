import "server-only";
import {communicationStaff} from "@/lib/creative-communication";
import {facebookPublishingCredential} from "@/lib/creative-facebook";
import {instagramPublishingCredential} from "@/lib/creative-meta";
import {getDatabase} from "@/lib/mongodb";
export type SocialPlatform="facebook"|"instagram";
type Credential={id:string;token:string};
type Post={id:string;text:string;time:string;link:string};
type Reply={id:string;text:string;author:string;time:string};
export type Comment=Reply&{canReply:boolean;replies:Reply[];moreReplies:boolean};
const graph="https://graph.facebook.com/v27.0";
export function isSocialPlatform(v:unknown):v is SocialPlatform{return v==="facebook"||v==="instagram";}
export const validSocialId=(v:unknown):v is string=>typeof v==="string"&&/^\d{1,32}(?:_\d{1,32})?$/.test(v);
const clean=(v:unknown,max=4000)=>typeof v==="string"?v.slice(0,max):"";
const list=(v:unknown):Record<string,any>[]=>Array.isArray(v)?v.filter(x=>x&&typeof x==="object"):[];
async function credential(platform:SocialPlatform){return platform==="facebook"?facebookPublishingCredential():instagramPublishingCredential();}
async function get(path:string,token:string,params:Record<string,string>){const url=new URL(graph+"/"+path);for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);const r=await fetch(url,{headers:{Authorization:"Bearer "+token},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error("meta-unavailable");const data=await r.json();if(data.error||!Array.isArray(data.data))throw Error("meta-unavailable");return data;}
function permalink(v:unknown,platform:SocialPlatform){if(typeof v!=="string"||v.length>1000)return "";try{const u=new URL(v),host=platform==="facebook"?"facebook.com":"instagram.com";return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&(u.hostname===host||u.hostname.endsWith("."+host))?u.href:"";}catch{return "";}}
async function recentPosts(platform:SocialPlatform,c:Credential){const fb=platform==="facebook";const d=await get(c.id+(fb?"/published_posts":"/media"),c.token,{fields:fb?"id,message,created_time,permalink_url":"id,caption,timestamp,permalink",limit:"15"});return {posts:list(d.data).filter(p=>validSocialId(p.id)).map(p=>({id:p.id as string,text:clean(fb?p.message:p.caption,500),time:clean(fb?p.created_time:p.timestamp,80),link:permalink(fb?p.permalink_url:p.permalink,platform)})),more:!!d.paging?.next};}
function replyRow(r:Record<string,any>,fb:boolean):Reply{return {id:r.id,text:clean(fb?r.message:r.text),author:clean(fb?r.from?.name:r.username,150)||"Commenter",time:clean(fb?r.created_time:r.timestamp,80)};}
async function readComments(platform:SocialPlatform,c:Credential,postId:string){const fb=platform==="facebook";const fields=fb?"id,message,created_time,from,can_comment,comments.limit(5){id,message,created_time,from}":"id,text,timestamp,username,replies.limit(5){id,text,timestamp,username}";const d=await get(postId+"/comments",c.token,{fields,limit:"20",...(fb?{filter:"toplevel"}:{})});const comments:Comment[]=list(d.data).filter(r=>validSocialId(r.id)).map(r=>{const children=fb?r.comments:r.replies;return {...replyRow(r,fb),canReply:fb?r.can_comment===true:true,replies:list(children?.data).filter(x=>validSocialId(x.id)).slice(0,5).map(x=>replyRow(x,fb)),moreReplies:!!children?.paging?.next};});return {comments,more:!!d.paging?.next};}
export async function socialEngagement(platform:SocialPlatform,requested?:string){
 if(!await communicationStaff())throw Error("forbidden");
 const c=await credential(platform),{posts,more:morePosts}=await recentPosts(platform,c),selected=posts.find(p=>p.id===requested)||posts[0]||null;
 if(!selected)return {posts,morePosts,selected,comments:[] as Comment[],moreComments:false,commentsAvailable:true};
 try{const result=await readComments(platform,c,selected.id);return {posts,morePosts,selected,comments:result.comments,moreComments:result.more,commentsAvailable:true};}
 catch{return {posts,morePosts,selected,comments:[] as Comment[],moreComments:false,commentsAvailable:false};}
}
export async function submitPublicReply(platform:SocialPlatform,postId:string,commentId:string,message:string,requestId:string){
 const staff=await communicationStaff();if(!staff||!validSocialId(postId)||!validSocialId(commentId)||!message.trim()||message.length>1000||!/^[0-9a-f-]{36}$/.test(requestId))return "blocked";
 let c:Credential;
 try{c=await credential(platform);const {posts}=await recentPosts(platform,c);if(!posts.some(p=>p.id===postId))return "blocked";const {comments}=await readComments(platform,c,postId);if(!comments.some(r=>r.id===commentId&&r.canReply))return "blocked";}catch{return "blocked";}
 const col=(await getDatabase()).collection<{_id:string;platform:SocialPlatform;postId:string;commentId:string;staffId:string;status:"sending"|"confirmed"|"uncertain";createdAt:Date;providerReplyId?:string}>("creative_social_reply_attempts");
 try{await col.insertOne({_id:requestId,platform,postId,commentId,staffId:staff._id,status:"sending",createdAt:new Date()});}catch{return "uncertain";}
 try{
  const path=commentId+(platform==="facebook"?"/comments":"/replies");const response=await fetch(graph+"/"+path,{method:"POST",headers:{Authorization:"Bearer "+c.token,"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({message:message.trim()}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});const d=await response.json();if(!response.ok||d.error||!validSocialId(d.id))throw Error("unconfirmed");
  const r=await col.updateOne({_id:requestId,status:"sending"},{$set:{status:"confirmed",providerReplyId:d.id}});return r.modifiedCount===1?"confirmed":"uncertain";
 }catch{try{await col.updateOne({_id:requestId,status:"sending"},{$set:{status:"uncertain"}});}catch{}return "uncertain";}
}
