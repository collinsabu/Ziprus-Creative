"use server";
import {revalidatePath} from "next/cache";
import {verifyTwilio,sendTwilioTest,refreshTwilioTest} from "@/lib/creative-twilio";
export async function twilioAction(_state:{ok:boolean;message:string},f:FormData){
 try{const mode=f.get("mode"),r=mode==="check"?await verifyTwilio():mode==="send"?await sendTwilioTest(f.get("confirmed")==="on"):mode==="status"?await refreshTwilioTest():{ok:false,message:"Invalid request."};revalidatePath("/admin");return r;}catch{return {ok:false,message:"The operation could not be completed or its result saved. If a send was attempted, check Twilio Console before retrying."};}
}
