import {validSchedulerAuth} from "@/lib/marketing-campaign-scheduler";
import {runIndexNowAutomation} from "@/lib/creative-indexnow-automation";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function POST(req:Request){
 const headers={"Cache-Control":"no-store"};
 if(!validSchedulerAuth(req.headers.get("authorization")))return Response.json({status:"forbidden"},{status:403,headers});
 try{const r=await runIndexNowAutomation();return Response.json(r,{status:r.status==="unavailable"||r.status==="key-check-failed"?503:200,headers});}catch{return Response.json({status:"unavailable"},{status:503,headers});}
}
