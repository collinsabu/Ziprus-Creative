"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {financeStaff} from "@/lib/creative-finance";
import {processNextLiveEventForOwner} from "@/lib/creative-stripe-live-worker";
import {closeCommercialJob} from "@/lib/creative-stripe-live-closure";
import {approveLiveQuote} from "@/lib/creative-stripe-live-reservation";
import {retryReviewedLiveEvent} from "@/lib/creative-stripe-live-review";
export async function manageStripeLiveEvent(f:FormData){
 const staff=await financeStaff();if(staff?.role!=="owner")redirect("/admin?error=forbidden");
 const confirmed=f.get("confirmed")==="on",mode=String(f.get("mode")||"");
 let ok=false;
 if(confirmed&&mode==="process"){const r=await processNextLiveEventForOwner(true);ok=r.ok;}
 if(confirmed&&mode==="retry")ok=await retryReviewedLiveEvent(String(f.get("eventId")||""),String(f.get("reason")||""),true);
 revalidatePath("/admin");
 redirect("/admin?section=finance&"+(ok?"notice=finance-saved":"error=finance")+"#stripe-live-monitor");
}

export async function approveStripeLiveBilling(f:FormData){
 const staff=await financeStaff();if(staff?.role!=="owner")redirect("/admin?error=forbidden");
 const id=String(f.get("jobId")||""),r=await approveLiveQuote(id,Number(f.get("revision")),Number(f.get("total")),f.get("confirmed")==="on",f.get("mode")==="release"?{purpose:String(f.get("purpose")||""),amountPence:Number(f.get("amount")),reason:String(f.get("reason")||"")}:undefined);
 revalidatePath("/admin");revalidatePath("/account/quotations");
 redirect("/admin?section=finance&"+(r.ok?"notice=finance-saved":"error=finance")+(/^[a-f0-9-]{36}$/i.test(id)?"&job="+encodeURIComponent(id):""));
}

export async function closeStripeLiveBilling(f:FormData){
 const staff=await financeStaff();if(staff?.role!=="owner")redirect("/admin?error=forbidden");
 const id=String(f.get("jobId")||""),ok=await closeCommercialJob(id,Number(f.get("revision")),String(f.get("mode")||""),f.get("confirmed")==="on",String(f.get("reason")||""));
 revalidatePath("/admin");revalidatePath("/account");
 redirect("/admin?section=finance&"+(ok?"notice=finance-saved":"error=finance")+(/^[a-f0-9-]{36}$/i.test(id)?"&job="+encodeURIComponent(id):""));
}
