import {randomUUID} from "node:crypto";
import {communicationStaff} from "@/lib/creative-communication";
import {cloudName} from "@/lib/brand-media";
import {socialVideoCloud,reserveVideoUpload} from "@/lib/creative-social-video";
export const runtime="nodejs";
const headers={"Cache-Control":"no-store"};
export async function POST(req:Request){
 const staff=await communicationStaff();if(!staff||req.headers.get("origin")!==new URL(req.url).origin||!req.headers.get("content-type")?.startsWith("application/json"))return Response.json({error:"Access denied."},{status:403,headers});
 try{if(Number(req.headers.get("content-length")||0)>1000)return Response.json({error:"Invalid request."},{status:400,headers});const raw=await req.text();if(raw.length>1000)return Response.json({error:"Invalid request."},{status:400,headers});const {size}=JSON.parse(raw);if(!Number.isInteger(size)||size<=0||size>50*1024*1024)return Response.json({error:"Choose an MP4 under 50 MB."},{status:400,headers});const cloud=socialVideoCloud();if(!await reserveVideoUpload(staff._id))return Response.json({error:"Daily video upload limit reached."},{status:429,headers});const params={timestamp:Math.floor(Date.now()/1000),public_id:"ziprus-creative/social-video/"+randomUUID(),overwrite:false,allowed_formats:"mp4"};const signature=cloud.utils.api_sign_request(params,process.env.CLOUDINARY_API_SECRET!.trim());return Response.json({cloudName:cloudName(),apiKey:process.env.CLOUDINARY_API_KEY!.trim(),signature,params},{headers});}catch{return Response.json({error:"Video upload is unavailable. Check Cloudinary configuration."},{status:503,headers});}
}
