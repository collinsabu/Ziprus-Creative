import {getServices} from "@/lib/business-services";
import {getOfferings} from "@/lib/business-offerings";
import {currentCustomer} from "@/lib/customer-auth";
import {randomBytes,createHash} from "node:crypto";
import {campaignAttribution} from "@/lib/campaign-link-stats";
import {after} from "next/server";
import {notifyIdeaRequest} from "@/lib/form-notification";
import {ideaRequests} from "@/lib/idea-requests";
import {getDatabase} from "@/lib/mongodb";
export const runtime="nodejs";
const headers={"Cache-Control":"no-store"};
const fail=(error:string,status=400)=>Response.json({error},{status,headers});
const str=(v:unknown)=>typeof v==="string"?v.trim():"";
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin||!req.headers.get("content-type")?.startsWith("application/json"))return fail("Invalid request.",403);
 if(Number(req.headers.get("content-length")||0)>24000)return fail("Request is too large.",413);
 try{
 const raw=await req.text();if(raw.length>24000)return fail("Request is too large.",413);
 const b=JSON.parse(raw);if(!b||typeof b!=="object"||b.website)return fail("Invalid request.");
 const id=str(b.requestId),name=str(b.name),email=str(b.email).toLowerCase(),phone=str(b.phone),title=str(b.title),description=str(b.description),source=str(b.source);
 const contact=source==="contact";
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)||!name||name.length>100||email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||((!contact||phone)&&(!/^\+?[0-9 ()-]{7,24}$/.test(phone)||phone.replace(/\D/g,"").length<7))||(!contact&&!title)||title.length>150||description.length<5||description.length>3000||source.length>120)return fail("Please check all required fields.");
 if(source.startsWith("business-offering:")&&!(await getOfferings()).some(o=>"business-offering:"+o._id===source))return fail("This offering is no longer available.",400);
 if(source.startsWith("business:")&&source!=="business:consultation"&&!(await getServices()).some(s=>s.published&&"business:"+s.id===source))return fail("This service is no longer available.",400);
 const account=await currentCustomer();if(account&&account.email!==email&&source!=="contact")return fail("Use your verified account email when submitting an enquiry.",400);
 const linked=account&&account.email===email?account:null;
 const ownership=linked?{customerId:linked._id}:{customerId:{$exists:false as const}};
 const collection=await ideaRequests();const prior=await collection.findOne({_id:id,"customer.email":email,...ownership},{projection:{reference:1}});if(prior)return Response.json({reference:prior.reference},{headers});
 const bucket=Math.floor(Date.now()/3600000),ip=(req.headers.get("x-vercel-forwarded-for")||"unknown").split(",")[0].trim();
 const limits=(await getDatabase()).collection<{_id:string;count:number;expiresAt:Date}>("idea_request_limits");
 await limits.createIndex({expiresAt:1},{expireAfterSeconds:0});
 for(const [key,max] of [["email:"+email,5],["ip:"+ip,30]] as const){const hash=createHash("sha256").update(key+":"+bucket).digest("hex");const r=await limits.findOneAndUpdate({_id:hash},{$inc:{count:1},$setOnInsert:{expiresAt:new Date((bucket+2)*3600000)}},{upsert:true,returnDocument:"after"});if(!r||r.count>max)return fail("Too many requests. Please try again later.",429);}
 const reference="ZC-I-"+randomBytes(6).toString("hex").toUpperCase(),createdAt=new Date();
 const attribution=await campaignAttribution(b.campaignCode);
 try{await collection.insertOne({_id:id,reference,...(attribution?{campaignAttribution:attribution}:{}),createdAt,status:"new",notification:{status:"pending"},...(linked?{customerId:linked._id}:{}),customer:{name,email,phone},title:title||"General contact enquiry",description,source});}catch(e){const previous=await collection.findOne({_id:id,"customer.email":email,...ownership},{projection:{reference:1}});if(previous)return Response.json({reference:previous.reference},{headers});throw e;}
 after(()=>notifyIdeaRequest(id));
 return Response.json({reference},{status:201,headers});
 }catch{console.error("Idea request could not be saved");return fail("Could not submit your idea. Please try again.",503);}
}
