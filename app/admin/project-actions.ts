"use server";
import {createCreditNoteDraft} from "@/lib/commercial-credit-note";
import {issueCommercialInvoice,createCommercialInvoiceDraft} from "@/lib/commercial-invoice";
import {publishCommercialAgreement} from "@/lib/commercial-contract";
import {approveFrozenPolicy} from "@/lib/commercial-policy-registry";
import {prepareAgreementDraft} from "@/lib/commercial-agreement-plan";
import {currentStaff} from "@/lib/cms-auth";
import {commercialQuoteDraft,commercialDraftModeAllowed} from "@/lib/commercial-quotation-plan";
import {createHash,randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {salesStaff,resolveSource,quotations,proofs,parsePence,validProjectId,type Proof} from "@/lib/customer-projects";
const str=(f:FormData,k:string)=>String(f.get(k)||"").trim();
const back=(s:string,ok:boolean)=>redirect("/admin?section="+s+"&"+(ok?"notice=project-saved":"error=project"));
export async function saveQuote(f:FormData){const staff=await salesStaff();if(!staff)redirect("/admin?error=forbidden");const id=str(f,"id"),mode=str(f,"mode"),revision=Number(str(f,"revision"));let ok=false;let resultId=validProjectId(id)?id:"";
try{const col=await quotations();if(mode==="withdraw"){if(validProjectId(id)&&Number.isInteger(revision)){const r=await col.updateOne({_id:id,revision,status:{$in:["draft","awaiting"]}},{$set:{status:"withdrawn",updatedAt:new Date(),updatedBy:staff._id},$inc:{revision:1}});ok=!!r.modifiedCount;}}
else{const source=await resolveSource(str(f,"source")),title=str(f,"title"),scope=str(f,"scope"),totalPence=parsePence(str(f,"total")),expiry=str(f,"expiry"),expiresAt=new Date(expiry+"T23:59:59.999Z"),publish=mode==="publish";if(source&&title&&title.length<=150&&scope.length>=5&&scope.length<=5000&&totalPence!==null&&/^\d{4}-\d{2}-\d{2}$/.test(expiry)&&Number.isFinite(expiresAt.getTime())&&expiresAt.getTime()>Date.now()&&expiresAt.getTime()<Date.now()+366*86400000&&["draft","publish"].includes(mode)){const requested=f.get("commercial")==="on";const existing=id&&validProjectId(id)?await col.findOne({_id:id,revision,status:"draft",sourceKey:source.key,customerId:source.customerId},{projection:{commercialDraft:1}}):null;const structured=requested?commercialQuoteDraft({customerType:str(f,"customerType"),supplyType:str(f,"supplyType"),subtotal:str(f,"commercialSubtotal"),delivery:str(f,"commercialDelivery"),deposit:str(f,"commercialDeposit"),deliveryTerms:str(f,"deliveryTerms"),paymentTerms:str(f,"paymentTerms"),cancellationTerms:str(f,"cancellationTerms")},totalPence):null;if(!commercialDraftModeAllowed(mode,!!existing?.commercialDraft,requested)||requested&&!structured)throw Error("Commercial quotation draft requires complete matching details");const now=new Date();const data={title,scope,totalPence,expiresAt,status:publish?"awaiting" as const:"draft" as const,updatedAt:now,updatedBy:staff._id,...(structured?{commercialDraft:structured}:{})};if(id){if(validProjectId(id)&&Number.isInteger(revision)){const r=await col.updateOne({_id:id,revision,status:"draft",commercialAgreement:{$exists:false},sourceKey:source.key,customerId:source.customerId},{$set:data,$inc:{revision:1}});ok=!!r.modifiedCount;}}else{const uid=randomUUID();await col.insertOne({_id:uid,customerId:source.customerId,sourceKey:source.key,sourceReference:source.reference,reference:"ZC-Q-"+uid.toUpperCase(),...data,createdAt:now,revision:1});resultId=uid;ok=true;}}}}catch{console.error("Quotation change failed");}
revalidatePath("/account");revalidatePath("/account/quotations");redirect("/admin?section=quotations"+(resultId?"&item="+encodeURIComponent(resultId):"")+"&"+(ok?"notice=project-saved":"error=project"));}
export async function saveProof(f:FormData){const staff=await salesStaff();if(!staff)redirect("/admin?error=forbidden");const id=str(f,"id"),version=Number(str(f,"version")),mode=str(f,"mode");let ok=false;let resultId=validProjectId(id)?id:"";
try{const col=await proofs();if(mode==="withdraw"){if(validProjectId(id)&&Number.isInteger(version)){const r=await col.updateOne({_id:id,version,status:{$in:["awaiting","changes"]}},{$set:{status:"withdrawn",updatedAt:new Date(),updatedBy:staff._id}});ok=!!r.modifiedCount;}}
else if(mode==="upload"){const source=await resolveSource(str(f,"source")),title=str(f,"title"),notes=str(f,"notes"),file=f.get("file");if(source&&title&&title.length<=150&&notes.length<=2000&&file instanceof File&&file.size>=16&&file.size<=600*1024&&["image/jpeg","image/png"].includes(file.type)){const bytes=Buffer.from(await file.arrayBuffer());const jpeg=file.type==="image/jpeg"&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217;const png=file.type==="image/png"&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));if(jpeg||png){const now=new Date(),data={title,notes,mime:(jpeg?"image/jpeg":"image/png") as Proof["mime"],data:bytes.toString("base64"),checksum:createHash("sha256").update(bytes).digest("hex"),status:"awaiting" as const,updatedAt:now,updatedBy:staff._id};if(id){const old=await col.findOne({_id:id,version,customerId:source.customerId,sourceKey:source.key,status:"changes"},{projection:{data:0}});if(old&&old.version<20){const history=[...old.history,{version:old.version,checksum:old.checksum,status:old.status,response:old.response||"",...(old.respondedAt?{respondedAt:old.respondedAt}:{})}];const r=await col.updateOne({_id:id,version,status:"changes",customerId:source.customerId},{$set:{...data,history},$inc:{version:1},$unset:{respondedAt:"",response:""}});ok=!!r.modifiedCount;}}else{const uid=randomUUID();await col.insertOne({_id:uid,customerId:source.customerId,sourceKey:source.key,sourceReference:source.reference,...data,createdAt:now,version:1,history:[]});resultId=uid;ok=true;}}}}}catch{console.error("Design proof change failed");}
revalidatePath("/account");revalidatePath("/account/designs");redirect("/admin?section=designs"+(resultId?"&item="+encodeURIComponent(resultId):"")+"&"+(ok?"notice=project-saved":"error=project"));}

export async function freezeCommercialAgreement(f:FormData){
 const staff=await currentStaff();if(staff?.role!=="owner"||staff.mustChange)redirect("/admin?error=forbidden");
 const id=str(f,"id"),revision=Number(str(f,"revision"));let ok=false;
 try{
  if(validProjectId(id)&&Number.isSafeInteger(revision)&&f.get("confirmed")==="on"){
   const col=await quotations(),q=await col.findOne({_id:id,revision,status:"draft",commercialAgreement:{$exists:false}});
   if(q?.commercialDraft&&await resolveSource(q.sourceKey)){
    const now=new Date(),a=prepareAgreementDraft(q,str(f,"policyVersion"),str(f,"termsText"),staff._id,now.toISOString());
    if(a){const r=await col.updateOne({_id:id,revision,status:"draft",commercialAgreement:{$exists:false},customerId:q.customerId,sourceKey:q.sourceKey},{$set:{commercialAgreement:a,updatedAt:now,updatedBy:staff._id},$inc:{revision:1}});ok=r.modifiedCount===1;}
   }
  }
 }catch{console.error("Commercial agreement draft preparation failed");}
 revalidatePath("/admin");redirect("/admin?section=quotations"+(validProjectId(id)?"&item="+encodeURIComponent(id):"")+"&"+(ok?"notice=project-saved":"error=project"));
}

export async function approveCommercialPolicy(f:FormData){
 const id=str(f,"id"),revision=Number(str(f,"revision")),digest=str(f,"digest");
 const ok=await approveFrozenPolicy(id,revision,digest,f.get("confirmed")==="on");
 revalidatePath("/admin");redirect("/admin?section=quotations"+(validProjectId(id)?"&item="+encodeURIComponent(id):"")+"&"+(ok?"notice=project-saved":"error=project"));
}

export async function publishCommercialContract(f:FormData){const id=str(f,"id"),ok=await publishCommercialAgreement(id,Number(str(f,"revision")),str(f,"digest"),f.get("confirmed")==="on");revalidatePath("/account/quotations");revalidatePath("/admin");redirect("/admin?section=quotations"+(validProjectId(id)?"&item="+encodeURIComponent(id):"")+"&"+(ok?"notice=project-saved":"error=project"));}

export async function prepareCommercialInvoice(f:FormData){const id=str(f,"id"),ok=await createCommercialInvoiceDraft(id,Number(str(f,"revision")),str(f,"customerName"),str(f,"customerAddress"),str(f,"supplyDate"),f.get("confirmed")==="on");revalidatePath("/admin");redirect("/admin?section=quotations"+(validProjectId(id)?"&item="+encodeURIComponent(id):"")+"&"+(ok?"notice=project-saved":"error=project"));}

export async function releaseCommercialInvoice(f:FormData){const id=str(f,"id"),ok=await issueCommercialInvoice(id,Number(str(f,"revision")),str(f,"digest"),f.get("confirmed")==="on");revalidatePath("/account");revalidatePath("/admin");redirect("/admin?section=quotations"+(validProjectId(id)?"&item="+encodeURIComponent(id):"")+"&"+(ok?"notice=project-saved":"error=project"));}

export async function prepareCommercialCredit(f:FormData){const id=str(f,"id"),raw=str(f,"amount"),amount=/^\d{1,7}(?:\.\d{1,2})?$/.test(raw)?Math.round(Number(raw)*100):0,ok=await createCreditNoteDraft(id,Number(str(f,"revision")),str(f,"invoiceDigest"),amount,str(f,"reason"),str(f,"description"),str(f,"evidenceReference"),f.get("confirmed")==="on");revalidatePath("/admin");redirect("/admin?section=quotations"+(validProjectId(id)?"&item="+encodeURIComponent(id):"")+"&"+(ok?"notice=project-saved":"error=project"));}
