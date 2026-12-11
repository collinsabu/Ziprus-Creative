import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff} from "@/lib/creative-communication";
import {commercialOrigin} from "@/lib/commercial-search-config";
import {indexNowKey,indexNowPath} from "@/lib/indexnow-config";
import sitemap from "@/app/sitemap";
type Result={_id:string;keyCheckedAt?:Date;keyVerified?:boolean;keyReason?:string;submissionAt?:Date;submissionUrl?:string;submissionCode?:number;submissionStatus?:"accepted"|"pending"|"failed"};
const id="indexnow:"+indexNowKey;
async function records(){return (await getDatabase()).collection<Result>("creative_indexnow_status");}
export async function indexNowStatus(){if(!await communicationStaff())return null;return (await records()).findOne({_id:id});}
async function permitted(){if(process.env.VERCEL_ENV!=="production"||!await communicationStaff())throw Error("not-authorised");}
export async function verifyIndexNowKey(){
 await permitted();let ok=false,reason="Could not reach the public verification file. Check the website URL.";
 try{
  const response=await fetch(commercialOrigin+indexNowPath,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(7000)});
  if(!response.ok)reason="The verification file returned HTTP "+response.status+".";
  else {ok=(await response.text()).trim()===indexNowKey;reason=ok?"The live ownership file matches the configured IndexNow key.":"The live verification file content does not match the configured key.";}
 }catch{}
 await (await records()).updateOne({_id:id},{$set:{keyVerified:ok,keyReason:reason,keyCheckedAt:new Date()}},{upsert:true});return ok;
}
export async function submitIndexNowUrl(value:string){
 await permitted();if(value.length>500)throw Error("invalid-url");
 const u=new URL(value);if(u.origin!==commercialOrigin||u.username||u.password||u.search||u.hash)throw Error("invalid-url");
 const url=commercialOrigin+u.pathname;
 if(!(await sitemap()).some(entry=>entry.url===url))throw Error("not-in-sitemap");
 if(!await verifyIndexNowKey())throw Error("key-not-verified");
 let code=0;
 try{const response=await fetch("https://api.indexnow.org/indexnow",{method:"POST",headers:{"Content-Type":"application/json; charset=utf-8"},body:JSON.stringify({host:new URL(commercialOrigin).hostname,key:indexNowKey,keyLocation:commercialOrigin+indexNowPath,urlList:[url]}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});code=response.status;}catch{}
 const status=code===200?"accepted":code===202?"pending":"failed";
 await (await records()).updateOne({_id:id},{$set:{submissionAt:new Date(),submissionUrl:url,submissionCode:code,submissionStatus:status}},{upsert:true});return status;
}
