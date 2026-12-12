import "server-only";
import {createHash} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {smsSuppressions} from "@/lib/creative-sms";
import {ukToday} from "@/lib/creative-finance";
const env=(k:string)=>(process.env[k]||"").trim();
const smsNumber=(s:string)=>/^\+[1-9]\d{7,14}$/.test(s);
const ukMobile=(s:string)=>/^\+447\d{9}$/.test(s);
const message="Ziprus Creative: This is a requested SMS integration test. No reply is needed.";
const mask=(s:string)=>s?"•••• "+s.slice(-4):"";
function config(){
 const account=env("TWILIO_ACCOUNT_SID"),key=env("TWILIO_API_KEY_SID"),secret=env("TWILIO_API_KEY_SECRET"),from=env("TWILIO_SMS_FROM"),to=env("TWILIO_SMS_TEST_TO"),enabled=env("TWILIO_SMS_TEST_ENABLED")==="true";
 const configured=/^AC[0-9a-fA-F]{32}$/.test(account)&&/^SK[0-9a-fA-F]{32}$/.test(key)&&!!secret&&smsNumber(from);
 const deployment=process.env.VERCEL_DEPLOYMENT_ID||process.env.VERCEL_URL||"";
 const fingerprint=createHash("sha256").update(JSON.stringify([account,key,from,deployment])).digest("hex");
 return {account,key,secret,from,to,enabled,configured,deployment,fingerprint,testReady:configured&&enabled&&ukMobile(to)&&from!==to};
}
type Config=ReturnType<typeof config>;
type Check={_id:string;status:"verified"|"failed";checkedAt:Date;reason:string};
type Test={_id:string;fingerprint:string;day:string;status:string;createdAt:Date;updatedAt:Date;sid?:string;errorCode?:number;staffId:string;recipientLast4:string};
const checks=async()=>(await getDatabase()).collection<Check>("creative_twilio_checks");
const tests=async()=>(await getDatabase()).collection<Test>("creative_twilio_test_messages");
const providerStatuses=["accepted","queued","sending","sent","delivered","undelivered","failed","canceled","scheduled"] as const;
const statusOf=(s:unknown)=>typeof s==="string"&&providerStatuses.some(x=>x===s)?s:"unknown";
const safeCode=(v:unknown)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<=999999?v:undefined;
const result=(ok:boolean,message:string)=>({ok,message});
async function request(c:Config,path:string,form?:URLSearchParams){
 const r=await fetch("https://api.twilio.com/2010-04-01/Accounts/"+c.account+"/"+path,{method:form?"POST":"GET",headers:{Authorization:"Basic "+Buffer.from(c.key+":"+c.secret).toString("base64"),...(form?{"Content-Type":"application/x-www-form-urlencoded"}:{})},...(form?{body:form.toString()}:{}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
 const body=await r.json().catch(()=>null);
 return {ok:r.ok,http:r.status,body};
}
async function owner(){
 const staff=await communicationStaff();
 return staff?.role==="owner"&&process.env.VERCEL_ENV==="production"?staff:null;
}
export async function twilioStatus(){
 const staff=await communicationStaff();if(!staff)throw Error("Forbidden");
 const c=config(),common={configured:c.configured,testEnabled:c.enabled,testReady:c.testReady,from:mask(c.from),to:mask(c.to),owner:staff.role==="owner"};
 if(!c.configured)return {...common,record:null,latest:null,unavailable:false};
 try{const [record,latest]=await Promise.all([(await checks()).findOne({_id:c.fingerprint}),(await tests()).findOne({fingerprint:c.fingerprint},{sort:{createdAt:-1}})]);return {...common,record,latest:latest?{status:latest.status,day:latest.day,updatedAt:latest.updatedAt,recipientLast4:latest.recipientLast4,errorCode:latest.errorCode,refreshable:!!latest.sid&&!["delivered","undelivered","failed","canceled"].includes(latest.status)}:null,unavailable:false};}catch{return {...common,record:null,latest:null,unavailable:true};}
}
export async function verifyTwilio(){
 const staff=await owner(),c=config();if(!staff)return result(false,"Production owner access required.");
 if(!c.configured||!c.deployment)return result(false,"Complete secure Twilio configuration and redeploy.");
 if(!await throttle("twilio-check:"+staff._id)||!await throttle("twilio-check-global"))return result(false,"Connection check rate limit reached.");
 let reason="";
 try{const q=new URLSearchParams({PhoneNumber:c.from,PageSize:"20"}),r=await request(c,"IncomingPhoneNumbers.json?"+q.toString());
 if(!r.ok)reason=r.http===401||r.http===403?"Twilio rejected credentials or permissions.":r.http===429?"Twilio rate limit reached.":"Twilio phone-number lookup unsuccessful.";
 else if(!Array.isArray(r.body?.incoming_phone_numbers))reason="Unexpected provider response.";
 else if(!r.body.incoming_phone_numbers.some((n:{phone_number?:string;capabilities?:{sms?:boolean;SMS?:boolean}})=>n.phone_number===c.from&&(n.capabilities?.sms===true||n.capabilities?.SMS===true)))reason="Configured number was not found with SMS capability in this account.";
 }catch{reason="Unable to complete the phone-number lookup.";}
 await (await checks()).updateOne({_id:c.fingerprint},{$set:{status:reason?"failed":"verified",reason,checkedAt:new Date()}},{upsert:true});
 return result(!reason,reason||"Twilio credentials and owned SMS-capable sender verified. No SMS was sent.");
}
export async function sendTwilioTest(confirmed:boolean){
 const staff=await owner(),c=config();if(!staff||!confirmed)return result(false,"Owner confirmation is required.");
 if(!c.testReady||!c.deployment)return result(false,"Test sending is disabled or the configured UK test recipient is invalid.");
 if(!await throttle("twilio-send:"+staff._id))return result(false,"Test request limit reached.");
 const check=await (await checks()).findOne({_id:c.fingerprint,status:"verified"});
 if(!check||Date.now()-check.checkedAt.getTime()>86400000)return result(false,"Run a successful connection check within the last 24 hours first.");
 if(await (await smsSuppressions()).findOne({_id:c.to}))return result(false,"Test recipient is on the SMS suppression register.");
 const col=await tests(),day=ukToday(),id="test:"+day,now=new Date();
 // Reserve a single attempt per UK day before calling Twilio. Never retry uncertain outcomes automatically.
 try{await col.insertOne({_id:id,fingerprint:c.fingerprint,day,status:"submitting",createdAt:now,updatedAt:now,staffId:staff._id,recipientLast4:c.to.slice(-4)});}catch(e){if((e as {code?:number}).code===11000)return result(false,"A test attempt is already recorded for today. Review its status before any future send.");throw e;}
 let status="uncertain",sid:string|undefined,errorCode:number|undefined;
 try{const r=await request(c,"Messages.json",new URLSearchParams({From:c.from,To:c.to,Body:message}));
 if(r.ok&&typeof r.body?.sid==="string"&&/^(SM|MM)[a-fA-F0-9]{32}$/.test(r.body.sid)){sid=r.body.sid;status=statusOf(r.body.status);errorCode=safeCode(r.body.error_code);}
 else if(r.http>=400&&r.http<500){status="rejected";errorCode=safeCode(r.body?.code);}
 }catch{/* ambiguous submission: do not retry */}
 await col.updateOne({_id:id,status:"submitting"},{$set:{status,updatedAt:new Date(),...(sid?{sid}:{}),...(errorCode!==undefined?{errorCode}:{})}});
 return result(!!sid,"Test "+(sid?"submitted to Twilio; status: "+status+". Delivery is not confirmed until delivered.":status==="rejected"?"rejected by Twilio. Check Console logs.":"outcome uncertain. Check Twilio Console before any future send."));
}
export async function refreshTwilioTest(){
 const staff=await owner(),c=config();if(!staff||!c.configured)return result(false,"Production owner access and configuration required.");
 if(!await throttle("twilio-status:"+staff._id))return result(false,"Status check limit reached.");
 const col=await tests(),row=await col.findOne({fingerprint:c.fingerprint},{sort:{createdAt:-1}});
 if(!row?.sid||!/^(SM|MM)[0-9a-fA-F]{32}$/.test(row.sid))return result(false,"No provider message ID is available. Check Twilio Console logs.");
 if(["delivered","undelivered","failed","canceled"].includes(row.status))return result(true,"Recorded terminal status: "+row.status+".");
 const r=await request(c,"Messages/"+row.sid+".json");
 if(!r.ok||r.body?.sid!==row.sid)return result(false,"Unable to verify the recorded test. Previous status retained.");
 const status=statusOf(r.body.status),code=safeCode(r.body.error_code);
 if(status==="unknown")return result(false,"Provider status could not be interpreted. Previous status retained.");
 await col.updateOne({_id:row._id,updatedAt:row.updatedAt},{$set:{status,updatedAt:new Date(),...(code!==undefined?{errorCode:code}:{})}});
 return result(true,"Twilio reports: "+status+".");
}
