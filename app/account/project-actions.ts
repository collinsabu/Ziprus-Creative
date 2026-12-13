"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {decideCommercialAgreement} from "@/lib/commercial-contract";
import {currentCustomer} from "@/lib/customer-auth";
import {startCustomerQuotePilot} from "@/lib/creative-stripe-test";
import {quotations,proofs,validProjectId} from "@/lib/customer-projects";
const val=(f:FormData,k:string)=>String(f.get(k)||"").trim();
export async function respondQuote(f:FormData){const u=await currentCustomer();if(!u)redirect("/account/login");const id=val(f,"id"),revision=Number(val(f,"revision")),decision=val(f,"decision"),note=val(f,"response");let ok=false;if(validProjectId(id)&&Number.isInteger(revision)&&["accepted","declined"].includes(decision)&&note.length<=1000&&f.get("confirm")==="on"){try{const r=await (await quotations()).updateOne({_id:id,customerId:u._id,revision,status:"awaiting",commercialDraft:{$exists:false},commercialAgreement:{$exists:false},expiresAt:{$gt:new Date()}},{$set:{status:decision==="accepted"?"accepted":"declined",respondedAt:new Date(),response:note,updatedAt:new Date()},$inc:{revision:1}});ok=!!r.modifiedCount;}catch{}}revalidatePath("/account");redirect("/account/quotations?message="+(ok?"project-saved":"project-conflict"));}
export async function respondProof(f:FormData){const u=await currentCustomer();if(!u)redirect("/account/login");const id=val(f,"id"),version=Number(val(f,"version")),decision=val(f,"decision"),note=val(f,"response");let ok=false;if(validProjectId(id)&&Number.isInteger(version)&&["approved","changes"].includes(decision)&&note.length<=2000&&(decision==="approved"?f.get("confirm")==="on":note.length>=3)){try{const r=await (await proofs()).updateOne({_id:id,customerId:u._id,version,status:"awaiting"},{$set:{status:decision==="approved"?"approved":"changes",respondedAt:new Date(),response:note,updatedAt:new Date()}});ok=!!r.modifiedCount;}catch{}}revalidatePath("/account");redirect("/account/designs?message="+(ok?"project-saved":"project-conflict"));}

export async function beginQuotationPilot(f:FormData){const id=val(f,"id"),url=await startCustomerQuotePilot(id,val(f,"mode"),Number(val(f,"revision")),Number(val(f,"amount")),f.get("confirm")==="on");revalidatePath("/account/quotations");if(url)redirect(url);redirect("/account/quotations?message=project-conflict"+(validProjectId(id)?"#quote-"+id:""));}

export async function respondCommercialContract(f:FormData){const ok=await decideCommercialAgreement(val(f,"id"),Number(val(f,"revision")),val(f,"digest"),val(f,"decision"),f.get("customerTypeConfirmed")==="on",f.get("paymentObligationConfirmed")==="on",val(f,"response"));revalidatePath("/account");redirect("/account/quotations?message="+(ok?"project-saved":"project-conflict"));}
