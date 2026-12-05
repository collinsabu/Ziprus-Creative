import "server-only";
import {createHmac,timingSafeEqual} from "node:crypto";
export function marketingWebhookConfigured(){
 const s=process.env.NEWSLETTER_RESEND_WEBHOOK_SECRET?.trim()||"";
 return /^whsec_[A-Za-z0-9+/]+={0,2}$/.test(s)&&Buffer.from(s.slice(6),"base64").length>=24;
}
// Svix raw-body signature protocol, five-minute timestamp tolerance, constant-time MAC comparison.
export function verifyMarketingWebhook(raw:Buffer,headers:Headers,now=Date.now()){
 if(!marketingWebhookConfigured())return false;
 const id=headers.get("svix-id")||"",ts=headers.get("svix-timestamp")||"",sig=headers.get("svix-signature")||"";
 if(!/^[a-zA-Z0-9_-]{1,200}$/.test(id)||!/^\d{10}$/.test(ts)||sig.length>2048||Math.abs(now/1000-Number(ts))>300)return false;
 const key=Buffer.from(process.env.NEWSLETTER_RESEND_WEBHOOK_SECRET!.trim().slice(6),"base64");
 const expected=createHmac("sha256",key).update(id+"."+ts+".").update(raw).digest();
 return sig.split(" ").some(s=>{
  if(!/^v1,[A-Za-z0-9+/]{43}=$/.test(s))return false;
  const actual=Buffer.from(s.slice(3),"base64");
  return actual.length===expected.length&&timingSafeEqual(actual,expected);
 });
}
