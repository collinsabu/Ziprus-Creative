import "server-only";
import {createHash} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {subscribers} from "@/lib/blog-settings";
import {eligibleNewsletterFilter,unsubscribeToken} from "@/lib/newsletter-consent";
import {marketingOrigin} from "@/lib/creative-marketing";
import {campaignTestEnabled,internalTestRecipients,type TestRecipient} from "@/lib/marketing-test-delivery";
export type UnsubscribeTestState="accepted"|"existing"|"uncertain"|"invalid"|"disabled"|"not-eligible";
type Attempt={_id:string;recipient:TestRecipient;state:"sending"|"accepted"|"uncertain"|"cancelled";createdAt:Date;updatedAt:Date;createdBy:string;providerId?:string};
export async function unsubscribeTests(){return (await getDatabase()).collection<Attempt>("creative_unsubscribe_tests");}
export async function sendUnsubscribeTest(recipient:TestRecipient,staffId:string):Promise<UnsubscribeTestState>{
 if(!campaignTestEnabled())return "disabled";
 if(!internalTestRecipients.includes(recipient))return "invalid";
 const sub=await subscribers(),filter={...eligibleNewsletterFilter(),_id:recipient};
 const row=await sub.findOne(filter,{projection:{unsubscribeId:1,confirmedAt:1}}),token=row&&unsubscribeToken(row);
 if(!row||!token)return "not-eligible";
 const key=createHash("sha256").update("unsubscribe-test:"+recipient+":"+row.confirmedAt!.toISOString()).digest("hex"),col=await unsubscribeTests(),now=new Date();
 const claim=await col.updateOne({_id:key},{$setOnInsert:{recipient,state:"sending",createdAt:now,updatedAt:now,createdBy:staffId}},{upsert:true});
 if(!claim.upsertedCount)return "existing";
 const origin=marketingOrigin(),url=origin+"/newsletter/unsubscribe#"+token,oneClick=origin+"/api/newsletter/one-click?token="+token;
 try{
  // Recheck exact confirmed consent before sending. Never reactivate or mutate subscriber consent here.
  if(!await sub.findOne({...filter,unsubscribeId:row.unsubscribeId,confirmedAt:row.confirmedAt},{projection:{_id:1}})){
   await col.updateOne({_id:key,state:"sending"},{$set:{state:"cancelled",updatedAt:new Date()}});return "not-eligible";
  }
  const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+process.env.NEWSLETTER_RESEND_API_KEY,"Idempotency-Key":"creative-unsubscribe-test-"+key},body:JSON.stringify({from:process.env.NEWSLETTER_EMAIL_FROM,to:[recipient],subject:"[TEST] Ziprus Creative unsubscribe verification",text:"INTERNAL UNSUBSCRIBE TEST — NOT A MARKETING CAMPAIGN\n\nThis is a controlled test of the actual customer unsubscribe process. Clicking the link opens a page; confirming there will withdraw this mailbox's real marketing consent.\n\n"+url+"\n\nNo other subscribers are affected. Ziprus Creative",html:'<!doctype html><html lang="en-GB"><body style="font-family:Arial,sans-serif;background:#f1f5fa;color:#10264b;padding:20px"><table role="presentation" width="100%"><tr><td align="center"><table role="presentation" width="100%" style="max-width:600px;background:white"><tr><td style="padding:24px;border-top:4px solid #235b9a"><p style="font-size:12px;font-weight:bold">INTERNAL UNSUBSCRIBE TEST — NOT A MARKETING CAMPAIGN</p><h1 style="font-size:24px">Test your unsubscribe link</h1><p>Open the unsubscribe page and confirm to withdraw marketing consent for this mailbox. No other subscribers are affected.</p><p><a style="display:inline-block;background:#235b9a;color:white;padding:12px 20px;border-radius:6px" href="'+url+'">Unsubscribe from marketing</a></p><p>Ziprus Creative · Cardiff, UK</p></td></tr></table></td></tr></table></body></html>',headers:{"List-Unsubscribe":"<"+oneClick+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"},tags:[{name:"category",value:"creative_unsubscribe_test"}]}),signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error("Provider response not accepted");
  const data=await response.json(),id=typeof data?.id==="string"?data.id.slice(0,150):"";
  if(!id)throw Error("No provider ID");
  const result=await col.updateOne({_id:key,state:"sending"},{$set:{state:"accepted",providerId:id,updatedAt:new Date()}});
  return result.modifiedCount===1?"accepted":"uncertain";
 }catch{
  await col.updateOne({_id:key,state:"sending"},{$set:{state:"uncertain",updatedAt:new Date()}}).catch(()=>{});
  return "uncertain";
 }
}
