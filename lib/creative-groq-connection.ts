import "server-only";
import {getDatabase} from "@/lib/mongodb";
import {communicationStaff} from "@/lib/creative-communication";
import {aiConfigured,reserveAssistantRequest} from "@/lib/creative-assistant";
import {throttle} from "@/lib/cms-auth";
type Reason="auth"|"rate"|"model"|"provider"|"empty"|"network";
type Evidence={_id:string;model:string;deployment:string;status:"verified"|"failed";reason?:Reason;checkedAt:Date;lastSuccessAt?:Date};
const model=()=>process.env.CREATIVE_GROQ_MODEL||"";
const deployment=()=>process.env.VERCEL_DEPLOYMENT_ID||process.env.VERCEL_URL||"";
const records=async()=>(await getDatabase()).collection<Evidence>("creative_ai_connection_evidence");
const id=()=> "groq:"+deployment()+":"+model();
export function groqReason(reason?:Reason){return reason==="auth"?"Groq rejected authentication. Check the secure API key and account access.":reason==="rate"?"Groq returned a usage or rate limit. Check account limits before retrying.":reason==="model"?"Groq rejected the configured model or request. Check model access.":reason==="empty"?"Groq returned no usable answer.":reason==="network"?"Unable to reach Groq or the request timed out.":"Groq returned an unsuccessful response. Check provider availability.";}
export async function groqConnection(){
 if(!await communicationStaff())throw Error("Forbidden");
 const configured=aiConfigured(),selected=configured?model():null;
 if(!configured)return {configured,model:selected,record:null,unavailable:false};
 if(!deployment())return {configured,model:selected,record:null,unavailable:true};
 try{return {configured,model:selected,record:await (await records()).findOne({_id:id()}),unavailable:false};}catch{return {configured,model:selected,record:null,unavailable:true};}
}
export async function verifyGroq(){
 const staff=await communicationStaff();
 if(!staff||process.env.VERCEL_ENV!=="production"||!deployment())return {ok:false,message:"Production staff access is required."};
 if(!aiConfigured())return {ok:false,message:"AI configuration incomplete. Check the three environment variables and redeploy."};
 if(!await throttle("creative-groq-check:"+staff._id)||!await throttle("creative-groq-check-global")||!await reserveAssistantRequest(staff._id))return {ok:false,message:"Request limit reached. Try again later."};
 let reason:Reason|undefined;
 try{
 const r=await fetch("https://api.groq.com/openai/v1/chat/completions",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+process.env.CREATIVE_GROQ_API_KEY!.trim()},body:JSON.stringify({model:model(),messages:[{role:"user",content:"Reply with one short sentence confirming you can generate text."}],max_completion_tokens:512,temperature:.2,...(model().startsWith("openai/gpt-oss-")?{reasoning_effort:"low",include_reasoning:false}:{})}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
 if(!r.ok){reason=r.status===401||r.status===403?"auth":r.status===429?"rate":r.status===400||r.status===404?"model":"provider";await r.body?.cancel().catch(()=>{});}
 else {const body=await r.json();const output=body?.choices?.[0]?.message?.content;if(typeof output!=="string"||!output.trim())reason="empty";}
 }catch{reason="network";}
 const checkedAt=new Date(),col=await records();
 if(reason)await col.updateOne({_id:id()},{$set:{model:model(),deployment:deployment(),status:"failed",reason,checkedAt}},{upsert:true});
 else await col.updateOne({_id:id()},{$set:{model:model(),deployment:deployment(),status:"verified",checkedAt,lastSuccessAt:checkedAt},$unset:{reason:""}},{upsert:true});
 return {ok:!reason,message:reason?groqReason(reason):"Connection verified. Groq generated a usable text response with the configured model."};
}
