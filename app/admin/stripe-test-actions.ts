"use server";
import {revalidatePath} from "next/cache";
import {createCheckoutTest,refreshCheckoutTest,reconcileCheckoutTest,sendExistingPilotMail} from "@/lib/creative-stripe-test";
export async function stripeTestAction(_state:{ok:boolean;message:string},f:FormData){
 try{const mode=f.get("mode"),r=mode==="mail-payment"||mode==="mail-refund"?await sendExistingPilotMail(String(f.get("id")||""),mode==="mail-payment"?"payment":"refund",f.get("confirmed")==="on"):mode==="reconcile"?await reconcileCheckoutTest(String(f.get("id")||"")):mode==="refresh"?await refreshCheckoutTest(String(f.get("id")||"")):mode==="decline-demo"||mode==="product-demo"||mode==="demo"||mode==="webhook-demo"||mode==="quote-deposit-demo"||mode==="quote-balance-demo"||mode==="deposit"||mode==="balance"?await createCheckoutTest(String(f.get("jobId")||""),mode,Number(f.get("revision")),f.get("confirmed")==="on",String(f.get("productSelection")||"")):{ok:false,message:"Invalid request."};revalidatePath("/admin");return r;}catch{return {ok:false,message:"Test could not be verified. Check the Stripe test dashboard; no finance entry was recorded."};}
}
