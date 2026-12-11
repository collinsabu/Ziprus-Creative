import {validSchedulerAuth} from "@/lib/marketing-campaign-scheduler";
import {runSeoManagementReport} from "@/lib/hannah-seo-reports";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=90;
export async function POST(req:Request){
 const headers={"Cache-Control":"no-store"},auth=req.headers.get("authorization");
 if(!auth||!validSchedulerAuth(auth))return Response.json({status:"forbidden"},{status:403,headers});
 try{const result=await runSeoManagementReport(auth);return Response.json(result,{headers});}catch{return Response.json({status:"unavailable"},{status:503,headers});}
}
