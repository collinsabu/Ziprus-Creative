import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { isAdmin } from "@/lib/cms-auth";
import { cloudName, isMediaSlot, mediaConfigured, mediaSlots } from "@/lib/brand-media";
export const runtime="nodejs";
const headers={"Cache-Control":"no-store"};
function fail(error:string,status:number,reason:string){
 console.warn("Media upload rejected",{status,reason});
 return Response.json({error},{status,headers});
}
export async function POST(request:Request){
 if(!await isAdmin())return fail("Your staff session may have expired. Sign in again with a media-authorised account.",401,"session");
 const origin=request.headers.get("origin");
 if(!origin||origin!==new URL(request.url).origin)return fail("Open the administration portal directly in Safari or Chrome and try again.",403,"origin");
 if(!mediaConfigured())return fail("Cloudinary is not configured for this deployment.",503,"configuration");
 const length=Number(request.headers.get("content-length")||"0");
 if(length>3.5*1024*1024)return fail("Image is too large. Choose a file under 3 MB.",413,"size");
 let stage="form";
 try{
  const form=await request.formData();const slot=form.get("slot");const file=form.get("file");
  if((slot!=="catalogue"&&!isMediaSlot(slot))||!(file instanceof File)||file.size===0||file.size>3*1024*1024)return fail("Select a JPG, PNG or WebP image up to 3 MB.",400,"file");
  const buffer=Buffer.from(await file.arrayBuffer());
  const jpg=buffer.length>3&&buffer[0]===255&&buffer[1]===216&&buffer[2]===255;
  const png=buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const webp=buffer.length>12&&buffer.toString("ascii",0,4)==="RIFF"&&buffer.toString("ascii",8,12)==="WEBP";
  if(!jpg&&!png&&!webp)return fail("Unsupported image. If using an iPhone, choose the supplied JPG file from Files rather than an HEIC photo.",400,"format");
  stage="cloudinary";
  cloudinary.config({cloud_name:cloudName()!,api_key:process.env.CLOUDINARY_API_KEY?.trim(),api_secret:process.env.CLOUDINARY_API_SECRET?.trim(),secure:true});
  const mime=jpg?"image/jpeg":png?"image/png":"image/webp";
  const uploaded=await cloudinary.uploader.upload("data:"+mime+";base64,"+buffer.toString("base64"),{public_id:slot==="catalogue"?"ziprus-creative/catalogue/"+randomUUID():mediaSlots[slot].id,resource_type:"image",type:"upload",format:"webp",allowed_formats:["jpg","jpeg","png","webp"],overwrite:slot!=="catalogue",invalidate:slot!=="catalogue"});
  console.info("Public marketing media uploaded",{slot});
  return Response.json({url:uploaded.secure_url},{headers});
 }catch(error){
  const e=error as {http_code?:number;error?:{http_code?:number};code?:string};
  const raw=e?.http_code??e?.error?.http_code;
  const status=typeof raw==="number"&&raw>=400&&raw<=599?raw:undefined;
  const code=typeof e?.code==="string"&&["ENOTFOUND","ETIMEDOUT","ECONNRESET","ECONNREFUSED","EAI_AGAIN"].includes(e.code)?e.code:undefined;
  console.error("Media upload failed",{stage,providerStatus:status,networkCode:code});
  if(stage==="form")return Response.json({error:"The image request could not be read. Select the file again."},{status:400,headers});
  const message=status===401||status===403?"Cloudinary rejected the credentials or API key permissions. Check the configured API key and secret.":status===400?"Cloudinary rejected the image or upload settings (400).":status===429||status===420?"Cloudinary is limiting requests. Check your usage allowance.":code?"Cloudinary connection failed ("+code+"). Try again.":"Cloudinary upload failed"+(status?" ("+status+")":"")+". The administrator can check the runtime logs.";
  return Response.json({error:message},{status:502,headers});
 }
}
