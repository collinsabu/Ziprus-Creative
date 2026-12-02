import {createHash,randomBytes} from "node:crypto";
import {getDatabase} from "@/lib/mongodb";
import {subscribers} from "@/lib/blog-settings";
export const runtime="nodejs";
const headers={"Cache-Control":"no-store"};
const fail=(error:string,status=400)=>Response.json({error},{status,headers});
export async function POST(req:Request){if(req.headers.get("origin")!==new URL(req.url).origin||!req.headers.get("content-type")?.startsWith("application/json"))return fail("Invalid request.",403);if(Number(req.headers.get("content-length")||0)>4000)return fail("Request too large.",413);
try{const raw=await req.text();if(raw.length>4000)return fail("Request too large.",413);const b=JSON.parse(raw);const email=typeof b?.email==="string"?b.email.trim().toLowerCase():"";if(b?.website||b?.consent!==true||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return fail("Enter a valid email and consent to updates.");
const bucket=Math.floor(Date.now()/3600000);const ip=(req.headers.get("x-vercel-forwarded-for")||"unknown").split(",")[0].trim();const limits=(await getDatabase()).collection<{_id:string;count:number;expiresAt:Date}>("newsletter_limits");await limits.createIndex({expiresAt:1},{expireAfterSeconds:0});const key=createHash("sha256").update(ip+":"+bucket).digest("hex");const limit=await limits.findOneAndUpdate({_id:key},{$inc:{count:1},$setOnInsert:{expiresAt:new Date((bucket+2)*3600000)}},{upsert:true,returnDocument:"after"});if(!limit||limit.count>20)return fail("Too many requests. Try again later.",429);
await (await subscribers()).updateOne({_id:email},{$setOnInsert:{status:"pending",requestedAt:new Date(),consentVersion:"newsletter-v1",withdrawalHash:createHash("sha256").update(randomBytes(32)).digest("hex")}},{upsert:true});return Response.json({ok:true},{headers});
}catch{return fail("Could not record the subscription request. Try again later.",503);}}
