"use server";
import {createHash,randomUUID} from "node:crypto";
import type {UpdateFilter} from "mongodb";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {channels,communicationStaff,contentDrafts,safeSocialArtwork,type Channel,type ContentDraft,type GooglePostAction} from "@/lib/creative-communication";
import {verifySocialVideo} from "@/lib/creative-social-video";
import {validDueDate} from "@/lib/creative-jobs";
import {validProjectId} from "@/lib/customer-projects";
import {socialPublishEnabled,socialPublishIssue} from "@/lib/creative-social-publish";
import {socialScheduleEnabled,ukScheduleTime} from "@/lib/creative-social-scheduler";
import {facebookStatus} from "@/lib/creative-facebook";
import {metaStatus} from "@/lib/creative-meta";
import {linkedinOwner,linkedinStatus,linkedinTestEnabled} from "@/lib/creative-linkedin";
import {linkedinTextTestIssue,publishLinkedInTextTest} from "@/lib/creative-linkedin-test";
import {publishSavedSocialDraft,type SocialResult} from "@/lib/creative-social-manual";
const val=(f:FormData,k:string)=>String(f.get(k)||"").trim();
function back(ok:boolean,id="",code=""){revalidatePath("/admin");redirect("/admin?section=communication&view=social"+(validProjectId(id)?"&item="+encodeURIComponent(id):"")+"&"+(ok?"notice="+(code||"communication-saved"):"error="+(code||"communication"))+"&notification="+randomUUID()+(validProjectId(id)?"#sales-detail":""));}
async function checkIntent(rows:ContentDraft[],intent:string,now:Date,staffId:string,linkedinConfirmed=false){
 if(intent==="draft")return true;
 if(intent==="linkedin-test"){
  if(!linkedinConfirmed||rows.length!==1||linkedinTextTestIssue(rows[0])||!linkedinTestEnabled())return false;
  const owner=await linkedinOwner();if(!owner||owner._id!==staffId)return false;
  const connection=await linkedinStatus();return connection.ready&&connection.record?.status==="verified"&&connection.record.publishGranted===true;
 }
 if(intent!=="publish"&&intent!=="schedule"||!socialPublishEnabled()||rows.some(r=>socialPublishIssue(r)))return false;
 const [fb,ig]=await Promise.all([facebookStatus(),metaStatus()]);
 if(rows.some(r=>(r.channel==="facebook"?fb:ig).record?.status!=="verified"))return false;
 if(intent==="schedule"){
  if(!socialScheduleEnabled())return false;
  const at=ukScheduleTime(rows[0].plannedDate,rows[0].plannedTime||"");
  if(!at||at.getTime()<=now.getTime()+60000||at.getTime()>now.getTime()+90*86400000)return false;
  for(const r of rows){r.status="scheduled";r.schedule={at,expiresAt:new Date(at.getTime()+2*3600000),by:staffId,createdAt:now};}
 }
 return true;
}
export async function saveContentDraft(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 const id=val(f,"id"),revision=Number(val(f,"revision")),mode=val(f,"mode"),channel=val(f,"channel") as Channel,caption=val(f,"caption"),title=val(f,"title")||caption.split("\n")[0].slice(0,120),plannedDate=val(f,"plannedDate");let resultId=id,ok=false,code="";const intent=val(f,"intent")||"draft";let immediate:{id:string;revision:number}[]=[];let linkedinImmediate:{id:string;revision:number}|null=null;
 const linkedinConfirmed=f.get("linkedinConfirmed")==="on";
 try{
 const col=await contentDrafts(),now=new Date();
 const googleAction=(val(f,"googleAction")||"LEARN_MORE") as GooglePostAction,googleActionUrl=["NONE","CALL"].includes(googleAction)?"":val(f,"googleActionUrl")||"https://zipruscreative.co.uk/";
 const validGoogleAction=["LEARN_MORE","SHOP","ORDER","BOOK","SIGN_UP","CALL","NONE"].includes(googleAction)&&(!googleActionUrl||(()=>{try{const u=new URL(googleActionUrl);return googleActionUrl.length<=1000&&u.protocol==="https:"&&u.hostname==="zipruscreative.co.uk"&&!u.username&&!u.password&&!u.port;}catch{return false;}})());
 const pinterestBoard=val(f,"pinterestBoard"),pinterestLink=val(f,"pinterestLink");
 const validPinLink=(()=>{try{const u=new URL(pinterestLink);return pinterestLink.length<=1000&&u.origin==="https://zipruscreative.co.uk"&&!u.username&&!u.password;}catch{return false;}})();
 const googleFields=(c:string)=>c==="google-business"?{googleAction,googleActionUrl}:c==="pinterest"?{pinterestBoard,pinterestLink}:{};
 const validPinterestRow=(r:ContentDraft)=>r.channel!=="pinterest"||!!val(f,"title")&&r.title.length<=100&&r.caption.length<=500&&!!pinterestBoard&&pinterestBoard.length<=100&&validPinLink&&!r.videoUrl;
 const validGoogleRow=(r:ContentDraft)=>r.channel!=="google-business"||validGoogleAction&&r.caption.length<=1500&&!r.videoUrl;
 const validLinkedInRow=(r:ContentDraft)=>r.channel!=="linkedin"||r.caption.length<=3000;
 const validTikTokRow=(r:ContentDraft)=>r.channel!=="tiktok"||r.caption.length<=2200&&!r.artworkUrl;
 const videoUrl=val(f,"videoUrl"),artworkUrl=val(f,"artworkUrl"),artworkAlt=val(f,"artworkAlt"),plannedTime=val(f,"plannedTime");const validArtwork=(!videoUrl||!artworkUrl&&await verifySocialVideo(videoUrl))&&safeSocialArtwork(artworkUrl)&&artworkAlt.length<=180&&(!artworkUrl||!!artworkAlt);const validDate=validDueDate(plannedDate)&&(!plannedDate||plannedDate>="2000-01-01"&&plannedDate<="2099-12-31");const validTime=!plannedTime||!!plannedDate&&/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(plannedTime);
 if(mode==="batch"){
 const groupId=val(f,"groupId"),chosen=[...new Set(f.getAll("channels").map(String))];
 if(!id&&revision===0&&validProjectId(groupId)&&chosen.length>0&&chosen.length<=channels.length&&chosen.every(v=>channels.some(c=>c.id===v))&&title.length>0&&title.length<=120&&caption.length>0&&caption.length<=5000&&validDate&&validArtwork&&validTime){
 const records=chosen.map(v=>{const override=val(f,"caption-"+v);const hash=createHash("sha256").update(groupId+":"+v).digest("hex").slice(0,32),uid=hash.slice(0,8)+"-"+hash.slice(8,12)+"-"+hash.slice(12,16)+"-"+hash.slice(16,20)+"-"+hash.slice(20);const row:ContentDraft={_id:uid,groupId,channel:v as Channel,...googleFields(v),title,caption:override||caption,plannedDate,plannedTime,artworkUrl,artworkAlt,videoUrl,status:plannedDate?"planned":"draft",createdAt:now,updatedAt:now,updatedBy:staff._id,revision:1};return row;});
 if(records.every(r=>r.caption.length<=5000&&validGoogleRow(r)&&validLinkedInRow(r)&&validPinterestRow(r)&&validTikTokRow(r))&&await checkIntent(records,intent,now,staff._id,linkedinConfirmed)){const saved=await col.bulkWrite(records.map(row=>({updateOne:{filter:{_id:row._id},update:{$setOnInsert:row},upsert:true}})));resultId=records[0]._id;ok=saved.upsertedCount===records.length;if(intent==="publish")immediate=records.filter((_,i)=>Object.prototype.hasOwnProperty.call(saved.upsertedIds,i)).map(r=>({id:r._id,revision:r.revision}));if(intent==="linkedin-test"&&ok&&records.length===1)linkedinImmediate={id:records[0]._id,revision:records[0].revision};if(intent==="schedule"&&ok)code="social-scheduled";}else if(intent!=="draft"){code="social-compose-invalid";}
 }
 }else
 if(mode==="save"&&validArtwork&&validTime&&channels.some(c=>c.id===channel)&&title.length>0&&title.length<=120&&caption.length>0&&caption.length<=5000&&validDate&&Number.isInteger(revision)){
 const row:ContentDraft={_id:id||randomUUID(),channel,...googleFields(channel),title,caption,plannedDate,plannedTime,artworkUrl,artworkAlt,videoUrl,status:plannedDate?"planned":"draft",updatedAt:now,updatedBy:staff._id,createdAt:now,revision:1};
 if(validGoogleRow(row)&&validLinkedInRow(row)&&validPinterestRow(row)&&validTikTokRow(row)&&await checkIntent([row],intent,now,staff._id,linkedinConfirmed)){
  const { _id,createdAt,revision:initialRevision,schedule,...data}=row;
  if(!id&&revision===0){resultId=_id;await col.insertOne(row);ok=true;if(intent==="publish")immediate=[{id:_id,revision:initialRevision}];if(intent==="linkedin-test")linkedinImmediate={id:_id,revision:initialRevision};}
  else if(validProjectId(id)&&revision>0){const changes:UpdateFilter<ContentDraft>=schedule?{$set:{...data,schedule},$unset:{publicationIssue:""},$inc:{revision:1}}:{$set:data,$unset:{schedule:"",publicationIssue:""},$inc:{revision:1}};const r=await col.updateOne({_id:id,revision,status:{$in:intent==="linkedin-test"?["draft","planned"]:["draft","planned","scheduled"]},$or:[{groupId:{$exists:false}},{channel}],...(intent==="linkedin-test"?{channel:"linkedin" as const,publicationAttemptId:{$exists:false},providerPostId:{$exists:false},publishedUrl:{$exists:false}}:{})},changes);ok=r.modifiedCount===1;if(ok&&intent==="publish")immediate=[{id,revision:revision+1}];if(ok&&intent==="linkedin-test")linkedinImmediate={id,revision:revision+1};}
  if(ok&&intent==="schedule")code="social-scheduled";
 }else if(intent!=="draft"){code="social-compose-invalid";}
 }else if(mode==="record-manual"&&validProjectId(id)&&revision>0&&f.get("confirmed")==="on"){
 const old=await col.findOne({_id:id,revision,status:{$in:["draft","planned"]}});
 const url=val(f,"publishedUrl");let safe=false;
 if(old&&url.length<=1000){try{const u=new URL(url),allowed:Record<Channel,string[]>={"instagram":["instagram.com"],"facebook":["facebook.com","fb.com"],"linkedin":["linkedin.com"],"pinterest":["pinterest.com","pinterest.co.uk","pin.it"],"tiktok":["tiktok.com"],"youtube":["youtube.com","youtu.be"],"google-business":["google.com","google.co.uk","g.page","maps.app.goo.gl","share.google"]};safe=u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&allowed[old.channel].some(h=>u.hostname===h||u.hostname.endsWith("."+h))&&u.pathname!=="/";}catch{}}
 if(old&&safe){const data:Partial<ContentDraft>={status:"published-manually",publishedUrl:url,publishedAt:now,updatedAt:now,updatedBy:staff._id};const r=await col.updateOne({_id:id,revision,status:{$in:["draft","planned"]}},{$set:data,$inc:{revision:1}});ok=r.modifiedCount===1;}
 }
 }catch{console.error("Communication draft save failed");}
 if(intent==="linkedin-test"){
  if(!ok||!linkedinImmediate)back(false,resultId,"linkedin-test-blocked");
  let outcome:"published"|"blocked"|"uncertain"="uncertain";
  try{outcome=await publishLinkedInTextTest(linkedinImmediate!.id,linkedinImmediate!.revision);}catch{}
  back(outcome==="published",resultId,outcome==="published"?"linkedin-test-published":outcome==="blocked"?"linkedin-test-blocked":"linkedin-test-uncertain");
 }
 if(immediate.length){
  const results=await Promise.all(immediate.map(async row=>{try{return await publishSavedSocialDraft(row.id,row.revision);}catch{return "social-publish-uncertain" as SocialResult;}}));
  const successes=results.filter(x=>x==="facebook-published"||x==="instagram-published").length;
  if(!ok||successes>0&&successes!==results.length)back(true,resultId,"social-publish-mixed");
  if(successes===results.length)back(true,resultId,results.length>1?"social-posts-published":results[0]);
  if(results.includes("social-publish-uncertain"))back(true,resultId,"social-publish-uncertain");
  back(false,resultId,results.includes("social-publish-preparation")?"social-publish-preparation":"social-publish-blocked");
 }
 back(ok,resultId,code);
}
