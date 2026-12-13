import {liveStripeConfig} from "@/lib/creative-stripe-live-config";
import {validStripeSignature} from "@/lib/stripe-webhook-signature";
import {liveEventRef,type LiveEventRef} from "@/lib/stripe-live-event-plan";
import {getDatabase} from "@/lib/mongodb";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=30;
type QueuedEvent=LiveEventRef&{_id:string;accountId:string;state:"queued"|"processing"|"complete"|"review";receivedAt:Date;lastDeliveryAt:Date;deliveries:number};
const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
const reply=(status:string,http:number)=>Response.json({status},{status:http,headers});
export async function POST(req:Request){
 const c=liveStripeConfig();if(!c)return reply("not-found",404);
 const signature=req.headers.get("stripe-signature")||"";
 if(!signature||!req.body)return reply("invalid",400);
 const limit=1024*1024;if(Number(req.headers.get("content-length")||0)>limit)return reply("too-large",413);
 try{
  const reader=req.body.getReader(),parts:Uint8Array[]=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();return reply("too-large",413);}parts.push(value);}
  const raw=Buffer.concat(parts);
  if(!validStripeSignature(raw,signature,c.secret))return reply("invalid-signature",400);
  let payload:unknown;try{payload=JSON.parse(raw.toString("utf8"));}catch{return reply("invalid",400);}
  const parsed=liveEventRef(payload,c.accountId);
  if(parsed.state==="invalid")return reply("invalid-event",400);
  if(parsed.state!=="accepted")return reply("ignored",200);
  const e=parsed.event,_id=c.accountId+":"+e.eventId,now=new Date();
  const col=(await getDatabase()).collection<QueuedEvent>("creative_stripe_live_event_queue");
  // Persist minimal provider references before acknowledging. No payment or email processing here.
  try{await col.insertOne({_id,accountId:c.accountId,...e,state:"queued",receivedAt:now,lastDeliveryAt:now,deliveries:1});return reply("queued",200);}
  catch(error){if((error as {code?:number}).code!==11000)throw error;}
  const updated=await col.updateOne({_id,accountId:c.accountId,eventId:e.eventId,kind:e.kind,objectId:e.objectId,intentId:e.intentId,sessionId:e.sessionId,chargeId:e.chargeId,created:e.created},{$inc:{deliveries:1},$set:{lastDeliveryAt:now}});
  return updated.matchedCount===1?reply("duplicate",200):reply("event-conflict",409);
 }catch{return reply("retry",503);}
}
