import {processCommercialMailForScheduler} from "@/lib/creative-stripe-live-mail";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=30;
export async function GET(req:Request){const r=await processCommercialMailForScheduler(req.headers.get("authorization")||"");return Response.json({status:r.status},{status:r.http,headers:{"Cache-Control":"no-store"}});}
