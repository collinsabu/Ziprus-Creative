import {processNextLiveEventForScheduler} from "@/lib/creative-stripe-live-worker";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function GET(req:Request){
 const r=await processNextLiveEventForScheduler(req.headers.get("authorization")||"");
 return Response.json({status:r.status},{status:r.http,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
}
