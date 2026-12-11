import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff} from "@/lib/creative-communication";
import {googleAnalyticsReport,searchConsoleReport} from "@/lib/google-reporting";
export type GoogleConnectionId="ga4"|"search-console";
type Check={_id:GoogleConnectionId;status:"verified"|"unavailable";checkedAt:Date;lastSuccessAt?:Date;reason?:string;partial?:boolean};
async function checks(){return (await getDatabase()).collection<Check>("creative_google_connection_checks");}
export async function googleConnectionChecks(){if(!await communicationStaff())return [];return (await checks()).find({_id:{$in:["ga4","search-console"]}}).toArray();}
export async function verifyGoogleConnection(id:GoogleConnectionId){
 if(!await communicationStaff()||!["ga4","search-console"].includes(id))throw Error("forbidden");
 const result=id==="ga4"?await googleAnalyticsReport(7):await searchConsoleReport(28);
 return recordGoogleResult(id,result);
}
export async function recordGoogleResult(id:GoogleConnectionId,result:Awaited<ReturnType<typeof googleAnalyticsReport>>|Awaited<ReturnType<typeof searchConsoleReport>>){
 const checkedAt=new Date(),ok=result.status==="connected";
 const data:Omit<Check,"_id"|"lastSuccessAt">={status:ok?"verified":"unavailable",checkedAt,partial:ok&&!!result.partial};
 if(result.status==="unavailable")data.reason=result.reason;
 const col=await checks();
 if(result.status==="connected"){
  const lastSuccessAt=new Date(result.asOf);
  await col.updateOne({_id:id},{$set:{...data,lastSuccessAt},$unset:{reason:""}},{upsert:true});
 }else await col.updateOne({_id:id},{$set:data},{upsert:true});
 return ok;
}
