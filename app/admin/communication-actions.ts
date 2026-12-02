"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {channels,communicationStaff,contentDrafts,type Channel,type ContentDraft} from "@/lib/creative-communication";
import {validDueDate} from "@/lib/creative-jobs";
import {validProjectId} from "@/lib/customer-projects";
const val=(f:FormData,k:string)=>String(f.get(k)||"").trim();
function back(ok:boolean,id=""){revalidatePath("/admin");redirect("/admin?section=communication&view=social"+(validProjectId(id)?"&item="+encodeURIComponent(id):"")+"&"+(ok?"notice=communication-saved":"error=communication"));}
export async function saveContentDraft(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 const id=val(f,"id"),revision=Number(val(f,"revision")),mode=val(f,"mode"),channel=val(f,"channel") as Channel,title=val(f,"title"),caption=val(f,"caption"),plannedDate=val(f,"plannedDate");let resultId=id,ok=false;
 try{
 const col=await contentDrafts(),now=new Date();
 if(mode==="save"&&channels.some(c=>c.id===channel)&&title.length>0&&title.length<=120&&caption.length>0&&caption.length<=5000&&validDueDate(plannedDate)&&Number.isInteger(revision)){
 const data={channel,title,caption,plannedDate,status:plannedDate?"planned" as const:"draft" as const,updatedAt:now,updatedBy:staff._id};
 if(!id&&revision===0){resultId=randomUUID();await col.insertOne({_id:resultId,...data,createdAt:now,revision:1});ok=true;}
 else if(validProjectId(id)&&revision>0){const r=await col.updateOne({_id:id,revision,status:{$in:["draft","planned"]}},{$set:data,$inc:{revision:1}});ok=r.modifiedCount===1;}
 }else if(mode==="record-manual"&&validProjectId(id)&&revision>0&&f.get("confirmed")==="on"){
 const old=await col.findOne({_id:id,revision,status:{$in:["draft","planned"]}});
 const url=val(f,"publishedUrl");let safe=false;
 if(old&&url.length<=1000){try{const u=new URL(url),allowed:Record<Channel,string[]>={"instagram":["instagram.com"],"facebook":["facebook.com","fb.com"],"linkedin":["linkedin.com"],"pinterest":["pinterest.com","pinterest.co.uk","pin.it"],"tiktok":["tiktok.com"],"youtube":["youtube.com","youtu.be"],"google-business":["google.com","g.page","maps.app.goo.gl"]};safe=u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&allowed[old.channel].some(h=>u.hostname===h||u.hostname.endsWith("."+h))&&u.pathname!=="/";}catch{}}
 if(old&&safe){const data:Partial<ContentDraft>={status:"published-manually",publishedUrl:url,publishedAt:now,updatedAt:now,updatedBy:staff._id};const r=await col.updateOne({_id:id,revision,status:{$in:["draft","planned"]}},{$set:data,$inc:{revision:1}});ok=r.modifiedCount===1;}
 }
 }catch{console.error("Communication draft save failed");}
 back(ok,resultId);
}
