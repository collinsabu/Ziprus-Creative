import {createHmac,timingSafeEqual} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff} from "@/lib/creative-communication";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const MAX_BYTES=1024*1024;
const collection="creative_meta_webhook_activity";
const headers={"Cache-Control":"no-store"};
function plain(body:string,status=200){return new Response(body,{status,headers:{...headers,"Content-Type":"text/plain; charset=utf-8"}});}
function equal(a:string,b:string){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
function config(){
 const token=process.env.CREATIVE_META_WEBHOOK_VERIFY_TOKEN?.trim(),secret=process.env.CREATIVE_META_APP_SECRET?.trim(),pageId=process.env.CREATIVE_META_FACEBOOK_PAGE_ID?.trim();
 return token&&token.length>=32&&secret&&pageId&&/^\d{1,40}$/.test(pageId)?{token,secret,pageId}:null;
}
type Activity={_id:string;revision:number;updatedAt:Date};
export async function GET(request:Request){
 const p=new URL(request.url).searchParams;
 if(p.get("status")==="1"){
  if(!await communicationStaff())return plain("Forbidden",403);
  const c=config();if(!c)return Response.json({enabled:false,revision:0},{headers});
  try{
   const d=await (await getDatabase()).collection<Activity>(collection).findOne({_id:c.pageId},{projection:{revision:1,updatedAt:1}});
   return Response.json({enabled:true,revision:d?.revision??0,updatedAt:d?.updatedAt??null},{headers});
  }catch{return plain("Unavailable",503);}
 }
 const c=config();if(!c)return plain("Unavailable",503);
 const challenge=p.get("hub.challenge"),token=p.get("hub.verify_token");
 if(p.get("hub.mode")!=="subscribe"||!challenge||challenge.length>1024||!token||!equal(token,c.token))return plain("Forbidden",403);
 return plain(challenge);
}
async function boundedBody(request:Request):Promise<Buffer>{
 if(Number(request.headers.get("content-length")||0)>MAX_BYTES)throw Error("too-large");
 const reader=request.body?.getReader();if(!reader)throw Error("missing");
 const chunks:Buffer[]=[];let length=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>MAX_BYTES){await reader.cancel();throw Error("too-large");}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
 return Buffer.concat(chunks,length);
}
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
export async function POST(request:Request){
 const c=config();if(!c)return plain("Unavailable",503);
 const signature=request.headers.get("x-hub-signature-256")||"";
 if(!/^sha256=[a-f0-9]{64}$/i.test(signature))return plain("Forbidden",403);
 let raw:Buffer;
 try{raw=await boundedBody(request);}catch{return plain("Invalid body",413);}
 const expected="sha256="+createHmac("sha256",c.secret).update(raw).digest("hex");
 if(!equal(signature.toLowerCase(),expected))return plain("Forbidden",403);
 let body:unknown;try{body=JSON.parse(raw.toString("utf8"));}catch{return plain("Invalid JSON",400);}
 if(!record(body)||body.object!=="page"||!Array.isArray(body.entry))return plain("EVENT_RECEIVED");
 // Only configured Page messaging events. No customer text, IDs, or payloads are stored.
 const relevant=body.entry.some(e=>record(e)&&e.id===c.pageId&&Array.isArray(e.messaging)&&e.messaging.some(m=>record(m)&&["message","delivery","read","postback","message_edit","reaction"].some(k=>record(m[k]))));
 if(!relevant)return plain("EVENT_RECEIVED");
 try{
  await (await getDatabase()).collection<Activity>(collection).updateOne({_id:c.pageId},{$inc:{revision:1},$set:{updatedAt:new Date()}},{upsert:true});
  return plain("EVENT_RECEIVED");
 }catch{console.warn("Meta webhook activity write failed");return plain("Unavailable",503);}
}
