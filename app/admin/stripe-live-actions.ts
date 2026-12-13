"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {financeStaff} from "@/lib/creative-finance";
import {processNextLiveEventForOwner} from "@/lib/creative-stripe-live-worker";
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
