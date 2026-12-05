import {verifyMarketingWebhook,marketingWebhookConfigured} from "@/lib/marketing-webhook-verification";
import {applyMarketingEvent} from "@/lib/marketing-delivery-events";
export const runtime="nodejs";
export async function POST(req:Request){
 const headers={"Cache-Control":"no-store"};
 if(!marketingWebhookConfigured())return new Response(null,{status:503,headers});
 if(Number(req.headers.get("content-length")||0)>65536)return new Response(null,{status:413,headers});
 try{
  const raw=Buffer.from(await req.arrayBuffer());
  if(raw.length>65536)return new Response(null,{status:413,headers});
  if(!verifyMarketingWebhook(raw,req.headers))return new Response(null,{status:401,headers});
  const result=await applyMarketingEvent(JSON.parse(raw.toString("utf8")));
  return new Response(null,{status:result==="retry"?503:204,headers});
 }catch{return new Response(null,{status:503,headers});}
}
