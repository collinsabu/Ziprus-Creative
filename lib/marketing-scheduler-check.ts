import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {campaignSchedulingEnabled,findDueScheduledCampaign,scheduleWindow} from "@/lib/marketing-campaign-scheduler";
type SchedulerCheck={_id:string;count:number;firstAt:Date;lastAt:Date;due:boolean;liveEnabled:boolean;windowChecks:boolean};
export async function schedulerChecks(){return (await getDatabase()).collection<SchedulerCheck>("creative_scheduler_checks");}
export async function recordSchedulerCheck(){
 // This route can never dispatch, claim a queue item, or contact Resend.
 const due=!!await findDueScheduledCampaign(),liveEnabled=campaignSchedulingEnabled(),now=new Date();
 const base=new Date("2026-01-01T00:00:00.000Z");
 const windowChecks=!!scheduleWindow("2026-01-01T00:05","2026-01-01T00:10",base)&&!scheduleWindow("2025-12-31T23:55","2026-01-01T00:10",base)&&!scheduleWindow("2026-01-01T00:05","2026-01-01T00:04",base)&&!scheduleWindow("2026-02-02T00:00","2026-02-02T01:00",base)&&!scheduleWindow("2026-01-01T00:05","2026-01-09T00:05",base);
 if(!windowChecks)throw Error("Schedule window validation failed");
 const row=await (await schedulerChecks()).findOneAndUpdate({_id:"diagnostic"},{$inc:{count:1},$setOnInsert:{firstAt:now},$set:{lastAt:now,due,liveEnabled,windowChecks}},{upsert:true,returnDocument:"after"});
 if(!row)throw Error("No recorded diagnostic");
 return {status:"diagnostic-ok",emailsSent:0,windowChecks,dueCampaignFound:due,liveSchedulingEnabled:liveEnabled,checkedAt:now.toISOString(),runs:row.count};
}
