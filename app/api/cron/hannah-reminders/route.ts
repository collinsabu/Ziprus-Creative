import {validSchedulerAuth} from "@/lib/marketing-campaign-scheduler";
import {refreshReminder} from "@/lib/hannah-calendar";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function POST(req:Request){
 const auth=req.headers.get("authorization"),headers={"Cache-Control":"no-store"};
 if(!auth||!validSchedulerAuth(auth))return Response.json({status:"forbidden"},{status:403,headers});
 try{return Response.json(await refreshReminder(auth),{headers});}catch{return Response.json({status:"unavailable"},{status:503,headers});}
}
