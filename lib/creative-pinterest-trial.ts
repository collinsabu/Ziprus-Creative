import "server-only";
import {randomUUID} from "node:crypto";
import {contentDrafts,safeSocialArtwork,type ContentDraft} from "@/lib/creative-communication";
import {validProjectId} from "@/lib/customer-projects";
import {pinterestOwner,preparePinterestTrial,pinterestTrialEnabled,pinterestSandboxBoardName,PinterestTrialResponseError} from "@/lib/creative-pinterest";

export function trialDraftIssue(d:ContentDraft){
 if(d.channel!=="pinterest"||!["draft","planned"].includes(d.status)||d.pinterestTrial)return "Use a saved Pin draft without an earlier test attempt.";
 if(!d.title.trim()||d.title.length>100||!d.caption.trim()||d.caption.length>500||!d.pinterestBoard?.trim())return "Save a valid title, description and board first.";
 if(!d.artworkUrl||!safeSocialArtwork(d.artworkUrl)||d.videoUrl||!d.artworkAlt?.trim()||d.artworkAlt.length>180)return "Attach approved public image artwork and alternative text, then save.";
 try{const u=new URL(d.pinterestLink||"");if(u.origin!=="https://zipruscreative.co.uk"||u.username||u.password||u.href.length>1000)return "Use the official secure website link.";}catch{return "Save a valid destination link.";}
 return null;
}
export async function testPinterestDraft(id:string,revision:number,boardId:string){
 const owner=await pinterestOwner();
 if(!owner||!pinterestTrialEnabled()||!validProjectId(id)||!Number.isSafeInteger(revision)||revision<1)return "blocked";
 const col=await contentDrafts(),d=await col.findOne({_id:id,revision,channel:"pinterest",status:{$in:["draft","planned"]},pinterestTrial:{$exists:false}});
 if(!d||trialDraftIssue(d))return "blocked";
 let send:()=>Promise<string>;
 try{send=await preparePinterestTrial(boardId,pinterestSandboxBoardName,{title:d.title,description:d.caption,link:d.pinterestLink!,imageUrl:d.artworkUrl!,alt:d.artworkAlt!});}catch(e){const reason=e instanceof Error&&["invalid-board","wrong-account","invalid-artwork","image-unavailable","image-too-large","image-invalid","not-authorised","not-ready"].includes(e.message)?e.message:"preflight-unavailable";console.warn("Pinterest trial preflight blocked",{reason});return "blocked";}
 if(!await pinterestOwner())return "blocked";
 const attemptId=randomUUID(),now=new Date();
 const locked=await col.updateOne({_id:id,revision,channel:"pinterest",status:{$in:["draft","planned"]},pinterestTrial:{$exists:false}},{$set:{pinterestTrial:{attemptId,status:"sending",boardId,boardName:pinterestSandboxBoardName,environment:"sandbox",startedAt:now},updatedAt:now,updatedBy:owner._id},$inc:{revision:1}});
 if(locked.modifiedCount!==1)return "blocked";
 const filter={_id:id,"pinterestTrial.attemptId":attemptId,"pinterestTrial.status":"sending" as const};
 let httpStatus:number|undefined,providerCode:number|undefined;
 try{
  const pinId=await send();
  const saved=await col.updateOne(filter,{$set:{"pinterestTrial.status":"accepted","pinterestTrial.pinId":pinId,"pinterestTrial.finishedAt":new Date()},$inc:{revision:1}});
  if(saved.modifiedCount===1)return "accepted";
 }catch(e){if(e instanceof PinterestTrialResponseError){httpStatus=e.httpStatus;providerCode=e.providerCode;}console.warn("Pinterest trial result unconfirmed",{attemptId,httpStatus,providerCode,reason:httpStatus?"provider-response":"transport-or-save"});}
 try{await col.updateOne(filter,{$set:{"pinterestTrial.status":"uncertain","pinterestTrial.finishedAt":new Date(),...(httpStatus===undefined?{}:{"pinterestTrial.httpStatus":httpStatus}),...(providerCode===undefined?{}:{"pinterestTrial.providerCode":providerCode})},$inc:{revision:1}});}catch{console.warn("Pinterest trial result could not be stored",{attemptId});}
 return "uncertain";
}
