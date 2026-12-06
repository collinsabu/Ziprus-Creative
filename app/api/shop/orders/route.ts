import {currentCustomer} from "@/lib/customer-auth";
import {randomBytes,createHash} from "node:crypto";
import {campaignAttribution} from "@/lib/campaign-link-stats";
import {NextResponse,after} from "next/server";
import {notifyOrderRequest} from "@/lib/form-notification";
import {orderRequests,type OrderRequest} from "@/lib/order-requests";
import {getCategories,offersCollection} from "@/lib/shop-catalogue";
import {getDatabase} from "@/lib/mongodb";
export const runtime="nodejs";
const headers={"Cache-Control":"no-store"};
const fail=(error:string,status=400)=>Response.json({error},{status,headers});
function receipt(id:string,reference:string,status=200){
 const response=NextResponse.json({reference},{status,headers});
 response.cookies.set("zc_order_receipt",id+"."+reference,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/shop/order-confirmation",maxAge:86400});
 return response;
}
const str=(v:unknown)=>typeof v==="string"?v.trim():"";
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin||!req.headers.get("content-type")?.startsWith("application/json"))return fail("Invalid request.",403);
 if(Number(req.headers.get("content-length")||0)>30000)return fail("Request is too large.",413);
 try{
 const raw=await req.text();if(raw.length>30000)return fail("Request is too large.",413);
 const body=JSON.parse(raw);if(!body||typeof body!=="object"||body.website)return fail("Invalid request.");
 const id=str(body.requestId),name=str(body.name),email=str(body.email).toLowerCase(),phone=str(body.phone),organisation=str(body.organisation),instructions=str(body.instructions);
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)||!name||name.length>100||email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||!/^\+?[0-9 ()-]{7,24}$/.test(phone)||organisation.length>150||instructions.length>2000||!Array.isArray(body.items)||body.items.length<1||body.items.length>40)return fail("Check your details and order selections.");
 const account=await currentCustomer();if(account&&account.email!==email)return fail("Use your verified account email when placing an order.",400);
 const ownership=account?{customerId:account._id}:{customerId:{$exists:false as const}};
 const collection=await orderRequests();
 const old=await collection.findOne({_id:id,"customer.email":email,...ownership},{projection:{reference:1}});
 if(old)return receipt(id,old.reference);
 const now=Date.now(),bucket=Math.floor(now/3600000),ip=req.headers.get("x-vercel-forwarded-for")||"unknown";
 const attempts=(await getDatabase()).collection<{_id:string;count:number;expiresAt:Date}>("order_request_limits");
 await attempts.createIndex({expiresAt:1},{expireAfterSeconds:0});
 for(const [key,max] of [[email,5],[ip,30]] as const){const hash=createHash("sha256").update(key+":"+bucket).digest("hex");const limit=await attempts.findOneAndUpdate({_id:hash},{$inc:{count:1},$setOnInsert:{expiresAt:new Date((bucket+2)*3600000)}},{upsert:true,returnDocument:"after"});if(!limit||limit.count>max)return fail("Too many requests. Please try again later.",429);}
 const ids:string[]=body.items.map((v:unknown)=>v&&typeof v==="object"&&"id" in v?str(v.id):"");
 if(ids.some(v=>v.length>80||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v)))return fail("Invalid product selection.");
 const categories=await getCategories();const offers=await (await offersCollection()).find({_id:{$in:ids},published:true,category:{$in:categories.map(c=>c._id)}}).toArray();
 const items:OrderRequest["items"]=[];
 for(const l of body.items){const o=offers.find(v=>v._id===l.id);if(!o)return fail("An item is no longer available. Refresh your basket.",409);const q=l.quantity,printType=str(l.printType),colour=str(l.colour),design=str(l.design);
 if(!Number.isInteger(q)||q<(o.minQuantity||1)||q>10000||(q-(o.minQuantity||1))%(o.quantityStep||1)!==0||!["ready","help","discuss"].includes(design)||(printType&&!o.printTypes?.includes(printType))||(colour&&!o.colours?.some(v=>v.name===colour))||(o.printTypes?.length&&!printType)||(o.colours?.length&&!colour))return fail("Review the quantity or customisation for "+o.name+".",409);
 items.push({id:o._id,name:o.name,description:o.description,imageUrl:o.imageUrl,quantity:q,design,printType,colour,pricePence:o.pricePence,pricing:o.pricing});}
 const reference="ZC-"+randomBytes(6).toString("hex").toUpperCase();
 const attribution=await campaignAttribution(body.campaignCode);
 try{await collection.insertOne({_id:id,reference,...(attribution?{campaignAttribution:attribution}:{}),createdAt:new Date(),status:"new",notification:{status:"pending"},...(account?{customerId:account._id}:{}),customer:{name,email,phone,organisation},instructions,items});}catch(e){const previous=await collection.findOne({_id:id,"customer.email":email,...ownership},{projection:{reference:1}});if(previous)return receipt(id,previous.reference);throw e;}
 after(()=>notifyOrderRequest(id));
 return receipt(id,reference,201);
 }catch{console.error("Order request could not be saved");return fail("Could not submit your request. Please try again.",503);}
}
