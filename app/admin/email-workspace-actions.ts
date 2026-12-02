"use server";
import {randomUUID,createHash} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {emailConversations,emailSource,conversationChannel,normaliseAddress,type ConversationChannel,type EmailConversation,type EmailEntry} from "@/lib/creative-email";
import {validDueDate} from "@/lib/creative-jobs";
import {validProjectId} from "@/lib/customer-projects";
const val=(f:FormData,k:string)=>String(f.get(k)||"").trim();
function back(ok:boolean,id="",channel:ConversationChannel="email"){revalidatePath("/admin");redirect("/admin?section=communication&view=inbox&kind="+channel+(validProjectId(id)?"&item="+encodeURIComponent(id):"")+"&"+(ok?"notice=email-workspace-saved":"error=email-workspace"));}
export async function saveEmailConversation(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 const id=val(f,"id"),mode=val(f,"mode"),revision=Number(val(f,"revision"));let resultId=id,ok=false;let channel:ConversationChannel=conversationChannel(val(f,"channel"))||"email";
 try{const col=await emailConversations(),now=new Date();
 if(mode==="create"&&!id&&revision===0){
 const key=val(f,"sourceKey"),source=key?await emailSource(key):null,subject=source?.subject||val(f,"subject"),address=normaliseAddress(channel,channel==="email"?(source?.email||val(f,"email")):val(f,"contactAddress")),name=source?.name||val(f,"name"),newId=val(f,"newId");
 if(conversationChannel(val(f,"channel"))&&(!key||source)&&address&&(!source||channel==="email"||f.get("linkConfirmed")==="on")&&name.length<=180&&subject.length>0&&subject.length<=180&&!/[\r\n]/.test(subject)&&validProjectId(newId)){
 const hex=createHash("sha256").update(channel==="email"?"creative-email:"+key:"creative-conversation:"+channel+":"+key).digest("hex").slice(0,32);
 resultId=source?hex.slice(0,8)+"-"+hex.slice(8,12)+"-"+hex.slice(12,16)+"-"+hex.slice(16,20)+"-"+hex.slice(20):newId;
 const data:EmailConversation={_id:resultId,...(source?{sourceKey:source.key,sourceReference:source.reference}:{}),channel,email:channel==="email"?address:"",contactAddress:address,name,subject,status:"open",draft:"",entries:[],revision:1,createdAt:now,updatedAt:now,updatedBy:staff._id};
 await col.updateOne({_id:resultId},{$setOnInsert:data},{upsert:true});ok=true;
 }
 }else if(validProjectId(id)&&Number.isSafeInteger(revision)&&revision>0){
 const current=await col.findOne({_id:id,revision});
 if(current){
 channel=current.channel||"email";
 const filter={_id:id,revision},stamp={updatedAt:now,updatedBy:staff._id};
 if(mode==="follow-up"&&current.status!=="closed"){
 const followUpDate=val(f,"followUpDate"),followUpNote=val(f,"followUpNote");if(validDueDate(followUpDate)&&(!followUpDate||followUpDate>="2000-01-01"&&followUpDate<="2099-12-31")&&followUpNote.length<=400){const r=await col.updateOne(filter,{$set:{...stamp,followUpDate,followUpNote:followUpDate?followUpNote:""},$inc:{revision:1}});ok=r.modifiedCount===1;}
 }else if(mode==="draft"&&current.status!=="closed"){
 const draft=val(f,"draft");if(draft.length<=12000){const r=await col.updateOne(filter,{$set:{...stamp,draft},$inc:{revision:1}});ok=r.modifiedCount===1;}
 }else if(mode==="status"){
 const status=val(f,"status") as EmailConversation["status"];if(["open","waiting","closed"].includes(status)&&(status!=="closed"||f.get("confirmed")==="on")){
 const r=await col.updateOne(filter,{$set:{...stamp,status},$inc:{revision:1}});ok=r.modifiedCount===1;}
 }else if(mode==="entry"&&current.status!=="closed"&&current.entries.length<100){
 const kind=val(f,"entryKind") as EmailEntry["kind"],body=val(f,"body");
 if(["received-manually","sent-manually","note"].includes(kind)&&body.length>0&&body.length<=12000&&(kind==="note"||f.get("confirmed")==="on")){
 const entry:EmailEntry={id:randomUUID(),kind,body,at:now,by:staff._id};const r=await col.updateOne(filter,{$set:{...stamp,...(kind==="received-manually"?{status:"open" as const}:{})},$push:{entries:entry},$inc:{revision:1}});ok=r.modifiedCount===1;
 }
 }
 }
 }
 }catch{console.error("Email workspace save failed");}
 back(ok,resultId,channel);
}
