import {validSchedulerAuth} from "@/lib/marketing-campaign-scheduler";
import {refreshSmartAlerts} from "@/lib/hannah-smart-alerts";
import {generateBusinessReport} from "@/lib/hannah-business-reports";
import {ukToday} from "@/lib/creative-finance";
import {refreshReminder} from "@/lib/hannah-calendar";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=90;
export async function POST(req:Request){
 const auth=req.headers.get("authorization"),headers={"Cache-Control":"no-store"};
 if(!auth||!validSchedulerAuth(auth))return Response.json({status:"forbidden"},{status:403,headers});
 const monday=new Date(ukToday()+"T12:00:00Z").getUTCDay()===1;
 const [smartAlerts,reminder,daily,weekly]=await Promise.all([refreshSmartAlerts(auth).catch(()=>({status:"unavailable"})),refreshReminder(auth).catch(()=>({status:"unavailable"})),generateBusinessReport("daily",auth).catch(()=>({status:"unavailable"})),monday?generateBusinessReport("weekly",auth).catch(()=>({status:"unavailable"})):Promise.resolve({status:"not-due"})]);
 const statuses=[reminder.status,daily.status,weekly.status,smartAlerts.status],failed=statuses.includes("unavailable"),partial=statuses.includes("partial");
 return Response.json({status:failed?"unavailable":partial?"partial":"generated",reminder:reminder.status,dailyReport:daily.status,weeklyReport:weekly.status,smartAlerts:smartAlerts.status},{status:failed?503:200,headers});
}
