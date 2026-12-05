import {validSchedulerAuth,runScheduledCampaign} from "@/lib/marketing-campaign-scheduler";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=30;
export async function POST(req:Request){
 const headers={"Cache-Control":"no-store"};
 if(!validSchedulerAuth(req.headers.get("authorization")))return Response.json({status:"forbidden"},{status:403,headers});
 try{return Response.json(await runScheduledCampaign(),{headers});}
 catch{return Response.json({status:"unavailable"},{status:503,headers});}
}
