"use server";
import {createHash,randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {channels,communicationStaff,contentDrafts,safeSocialArtwork,type Channel,type ContentDraft} from "@/lib/creative-communication";
import {validDueDate} from "@/lib/creative-jobs";
import {validProjectId} from "@/lib/customer-projects";
const val=(f:FormData,k:string)=>String(f.get(k)||"").trim();
function back(ok:boolean,id=""){revalidatePath("/admin");redirect("/admin?section=communication&view=social"+(validProjectId(id)?"&item="+encodeURIComponent(id):"")+"&"+(ok?"notice=communication-saved":"error=communication"));}
export async function saveContentDraft(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 const id=val(f,"id"),revision=Number(val(f,"revision")),mode=val(f,"mode"),channel=val(f,"channel") as Channel,title=val(f,"title"),caption=val(f,"caption"),plannedDate=val(f,"plannedDate");let resultId=id,ok=false;
 try{
 const col=await contentDrafts(),now=new Date();
 const artworkUrl=val(f,"artworkUrl"),artworkAlt=val(f,"artworkAlt"),plannedTime=val(f,"plannedTime");const validArtwork=safeSocialArtwork(artworkUrl)&&artworkAlt.length<=180&&(!artworkUrl||!!artworkAlt);const validDate=validDueDate(plannedDate)&&(!plannedDate||plannedDate>="2000-01-01"&&plannedDate<="2099-12-31");const validTime=!plannedTime||!!plannedDate&&/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(plannedTime);
 if(mode==="batch"){
 const groupId=val(f,"groupId"),chosen=[...new Set(f.getAll("channels").map(String))];
 if(!id&&revision===0&&validProjectId(groupId)&&chosen.length>0&&chosen.length<=channels.length&&chosen.every(v=>channels.some(c=>c.id===v))&&title.length>0&&title.length<=120&&caption.length>0&&caption.length<=5000&&validDate&&validArtwork&&validTime){
 const records=chosen.map(v=>{const override=val(f,"caption-"+v);const hash=createHash("sha256").update(groupId+":"+v).digest("hex").slice(0,32),uid=hash.slice(0,8)+"-"+hash.slice(8,12)+"-"+hash.slice(12,16)+"-"+hash.slice(16,20)+"-"+hash.slice(20);const row:ContentDraft={_id:uid,groupId,channel:v as Channel,title,caption:override||caption,plannedDate,plannedTime,artworkUrl,artworkAlt,status:plannedDate?"planned":"draft",createdAt:now,updatedAt:now,updatedBy:staff._id,revision:1};return row;});
 if(records.every(r=>r.caption.length<=5000)){await col.bulkWrite(records.map(row=>({updateOne:{filter:{_id:row._id},update:{$setOnInsert:row},upsert:true}})));resultId=records[0]._id;ok=true;}
 }
 }else
 if(mode==="save"&&validArtwork&&validTime&&channels.some(c=>c.id===channel)&&title.length>0&&title.length<=120&&caption.length>0&&caption.length<=5000&&validDate&&Number.isInteger(revision)){
 const data={channel,title,caption,plannedDate,plannedTime,artworkUrl,artworkAlt,status:plannedDate?"planned" as const:"draft" as const,updatedAt:now,updatedBy:staff._id};
 if(!id&&revision===0){resultId=randomUUID();await col.insertOne({_id:resultId,...data,createdAt:now,revision:1});ok=true;}
 else if(validProjectId(id)&&revision>0){const r=await col.updateOne({_id:id,revision,status:{$in:["draft","planned"]},$or:[{groupId:{$exists:false}},{channel}]},{$set:data,$inc:{revision:1}});ok=r.modifiedCount===1;}
 }else if(mode==="record-manual"&&validProjectId(id)&&revision>0&&f.get("confirmed")==="on"){
 const old=await col.findOne({_id:id,revision,status:{$in:["draft","planned"]}});
 const url=val(f,"publishedUrl");let safe=false;
 if(old&&url.length<=1000){try{const u=new URL(url),allowed:Record<Channel,string[]>={"instagram":["instagram.com"],"facebook":["facebook.com","fb.com"],"linkedin":["linkedin.com"],"pinterest":["pinterest.com","pinterest.co.uk","pin.it"],"tiktok":["tiktok.com"],"youtube":["youtube.com","youtu.be"],"google-business":["google.com","g.page","maps.app.goo.gl"]};safe=u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&allowed[old.channel].some(h=>u.hostname===h||u.hostname.endsWith("."+h))&&u.pathname!=="/";}catch{}}
 if(old&&safe){const data:Partial<ContentDraft>={status:"published-manually",publishedUrl:url,publishedAt:now,updatedAt:now,updatedBy:staff._id};const r=await col.updateOne({_id:id,revision,status:{$in:["draft","planned"]}},{$set:data,$inc:{revision:1}});ok=r.modifiedCount===1;}
 }
 }catch{console.error("Communication draft save failed");}
 back(ok,resultId);
}
