import {validSchedulerAuth} from "@/lib/marketing-campaign-scheduler";
import {runScheduledSocialPost} from "@/lib/creative-social-scheduler";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=90;
export async function POST(req:Request){
 const headers={"Cache-Control":"no-store"};
 if(!validSchedulerAuth(req.headers.get("authorization")))return Response.json({status:"forbidden"},{status:403,headers});
 try{return Response.json(await runScheduledSocialPost(),{headers});}catch{return Response.json({status:"unavailable"},{status:503,headers});}
}
