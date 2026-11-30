import { v2 as cloudinary } from "cloudinary";
import { isAdmin } from "@/lib/cms-auth";
import { cloudName, isMediaSlot, mediaConfigured, mediaSlots } from "@/lib/brand-media";
export const runtime="nodejs";
const headers={"Cache-Control":"no-store"};
function fail(error:string,status:number){return Response.json({error},{status,headers});}
export async function POST(request:Request){
 if(!await isAdmin())return fail("Sign in first.",401);
 const origin=request.headers.get("origin");
 if(!origin||origin!==new URL(request.url).origin)return fail("Invalid request origin.",403);
 if(!mediaConfigured())return fail("Cloudinary is not configured.",503);
 const length=Number(request.headers.get("content-length")||"0");
 if(length>3.5*1024*1024)return fail("Image is too large.",413);
 try{
  const form=await request.formData();const slot=form.get("slot");const file=form.get("file");
  if(!isMediaSlot(slot)||!(file instanceof File)||file.size===0||file.size>3*1024*1024||!["image/jpeg","image/png","image/webp"].includes(file.type))return fail("Select a valid JPG, PNG or WebP image up to 3 MB.",400);
  const buffer=Buffer.from(await file.arrayBuffer());
  const jpg=buffer.length>3&&buffer[0]===255&&buffer[1]===216&&buffer[2]===255;
  const png=buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const webp=buffer.length>12&&buffer.toString("ascii",0,4)==="RIFF"&&buffer.toString("ascii",8,12)==="WEBP";
  if(!jpg&&!png&&!webp)return fail("The file does not appear to be a supported image.",400);
  cloudinary.config({cloud_name:cloudName()!,api_key:process.env.CLOUDINARY_API_KEY,api_secret:process.env.CLOUDINARY_API_SECRET,secure:true});
  const uploaded=await cloudinary.uploader.upload("data:"+file.type+";base64,"+buffer.toString("base64"),{public_id:mediaSlots[slot].id,resource_type:"image",type:"upload",format:"webp",allowed_formats:["jpg","jpeg","png","webp"],overwrite:true,invalidate:true});
  return Response.json({url:uploaded.secure_url},{headers});
 }catch{ return fail("Upload failed. Check Cloudinary configuration and try again.",502); }
}
