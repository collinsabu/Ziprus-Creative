"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {currentCustomer} from "@/lib/customer-auth";
import {validProjectId} from "@/lib/customer-projects";
import {reserveLiveQuoteCheckout} from "@/lib/creative-stripe-live-reservation";
import {createReservedLiveSession} from "@/lib/creative-stripe-live-session";
import {liveCustomerConfig,commercialCustomerOption} from "@/lib/creative-stripe-live-customer";
const field=(f:FormData,k:string)=>String(f.get(k)||"").trim();
export async function startCommercialCheckout(f:FormData){
 const u=await currentCustomer();if(!u)redirect("/account/login");
 const id=field(f,"id"),revision=Number(field(f,"revision")),quoteRevision=Number(field(f,"quoteRevision")),amount=Number(field(f,"amount")),purpose=field(f,"purpose");
 const back="/account/quotations?message=project-conflict"+(validProjectId(id)?"#quote-"+id:"");
 let url="";
 if(liveCustomerConfig()&&validProjectId(id)&&f.get("confirm")==="on"){
  try{
   const p=await commercialCustomerOption(id);
   if(p?.state==="ready"&&p.revision===revision&&p.quoteRevision===quoteRevision&&p.amountPence===amount&&p.purpose===purpose){
    const r=await reserveLiveQuoteCheckout(id,revision,quoteRevision,purpose,amount,true);
    if(r.ok&&liveCustomerConfig()){const s=await createReservedLiveSession(id,r.reservation.id);if(s.ok)url=s.url;}
   }
  }catch{}
 }
 revalidatePath("/account/quotations");
 if(url)redirect(url);
 redirect(back);
}
