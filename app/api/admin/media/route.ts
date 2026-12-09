import { randomUUID } from "node:crypto";
import { offersCollection } from "@/lib/shop-catalogue";
import { defaultFooter,footerCollection,safeFooterLogo } from "@/lib/footer-settings";
import { revalidateTag,revalidatePath } from "next/cache";
import { v2 as cloudinary } from "cloudinary";
import { currentStaff,canManageMedia } from "@/lib/cms-auth";
import { cloudName, isMediaSlot, mediaConfigured, mediaSlots } from "@/lib/brand-media";
export const runtime="nodejs";
const headers={"Cache-Control":"no-store"};
function fail(error:string,status:number,reason:string){
 console.warn("Media upload rejected",{status,reason});
 return Response.json({error},{status,headers});
}
export async function POST(request:Request){
 console.info("Media upload request received");
 const user=await currentStaff();
 if(!canManageMedia(user))return fail("Your staff session may have expired. Sign in again with a media-authorised account.",401,"session");
 const origin=request.headers.get("origin");
 if(!origin||origin!==new URL(request.url).origin)return fail("Open the administration portal directly in Safari or Chrome and try again.",403,"origin");
 if(!mediaConfigured())return fail("Cloudinary is not configured for this deployment.",503,"configuration");
 const length=Number(request.headers.get("content-length")||"0");
 if(length>3.5*1024*1024)return fail("Image is too large. Choose a file under 3 MB.",413,"size");
 let stage="form";
 try{
  const form=await request.formData();const slot=form.get("slot");const file=form.get("file");
  const offerId=form.get("offerId");
  if((slot==="social"||slot==="footerLogo"||slot==="businessBanner"||(typeof slot==="string"&&(slot.startsWith("service")||slot.startsWith("bundle"))))&&(!user||!["owner","manager"].includes(user.role)))return fail("Only the owner or a manager can change this artwork.",403,"permission");
  let targetOffer:null|{_id:string;name:string;imageAlt:string}=null;
  if(offerId!==null){
   if(slot!=="catalogue"||typeof offerId!=="string"||offerId.length>80||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(offerId))return fail("Invalid catalogue offering reference.",400,"offer");
   const existing=await (await offersCollection()).findOne({_id:offerId,kind:{$in:["product","package"]}},{projection:{_id:1,name:1,imageAlt:1}});
   if(!existing)return fail("Save the offering before uploading its image.",404,"offer");
   targetOffer=existing;
  }
  if((slot!=="catalogue"&&slot!=="social"&&!isMediaSlot(slot))||!(file instanceof File)||file.size===0||file.size>3*1024*1024)return fail("Select a JPG, PNG or WebP image up to 3 MB.",400,"file");
  const buffer=Buffer.from(await file.arrayBuffer());
  const jpg=buffer.length>3&&buffer[0]===255&&buffer[1]===216&&buffer[2]===255;
  const png=buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const webp=buffer.length>12&&buffer.toString("ascii",0,4)==="RIFF"&&buffer.toString("ascii",8,12)==="WEBP";
  if(!jpg&&!png&&!webp)return fail("Unsupported image. If using an iPhone, choose the supplied JPG file from Files rather than an HEIC photo.",400,"format");
  stage="cloudinary";
  cloudinary.config({cloud_name:cloudName()!,api_key:process.env.CLOUDINARY_API_KEY?.trim(),api_secret:process.env.CLOUDINARY_API_SECRET?.trim(),secure:true});
  const mime=jpg?"image/jpeg":png?"image/png":"image/webp";
  const uploaded=await cloudinary.uploader.upload("data:"+mime+";base64,"+buffer.toString("base64"),{public_id:slot==="catalogue"||slot==="social"?"ziprus-creative/"+(slot==="social"?"social":"catalogue")+"/"+randomUUID():mediaSlots[slot].id,resource_type:"image",type:"upload",allowed_formats:["jpg","jpeg","png","webp"],overwrite:slot!=="catalogue"&&slot!=="social",invalidate:slot!=="catalogue"&&slot!=="social"});
  if(slot==="footerLogo"){
   stage="footer-database";
   const url=safeFooterLogo(uploaded.secure_url);if(!url)throw Error("Unexpected footer logo URL");
   await (await footerCollection()).updateOne({_id:"footer"},{$setOnInsert:defaultFooter(),$set:{logoUrl:url,updatedAt:new Date(),updatedBy:user!._id}},{upsert:true});
   revalidateTag("ziprus-footer",{expire:0});
  }
  if(targetOffer){
   stage="database";
   const result=await (await offersCollection()).updateOne({_id:targetOffer._id,kind:{$in:["product","package"]}},{$set:{imageUrl:uploaded.secure_url,imageAlt:targetOffer.imageAlt||targetOffer.name+" by Ziprus Creative",updatedAt:new Date()}});
   if(!result.matchedCount)return fail("Image uploaded, but the offering no longer exists.",409,"offer");
   revalidatePath("/shop");revalidatePath("/shop/packages");revalidatePath("/shop/packages/"+targetOffer._id);revalidatePath("/shop/products/"+targetOffer._id);revalidatePath("/shop/[slug]","page");revalidatePath("/admin");
  }
  if(slot!=="catalogue"&&slot!=="social")revalidatePath("/","layout");
  console.info("Public marketing media uploaded",{slot,offeringImageSaved:!!targetOffer});
  return Response.json({url:uploaded.secure_url,saved:!!targetOffer,width:uploaded.width,height:uploaded.height},{headers});
 }catch(error){
  const e=error as {http_code?:number;error?:{http_code?:number};code?:string};
  const raw=e?.http_code??e?.error?.http_code;
  const status=typeof raw==="number"&&raw>=400&&raw<=599?raw:undefined;
  const code=typeof e?.code==="string"&&["ENOTFOUND","ETIMEDOUT","ECONNRESET","ECONNREFUSED","EAI_AGAIN"].includes(e.code)?e.code:undefined;
  console.error("Media upload failed",{stage,providerStatus:status,networkCode:code});
  if(stage==="footer-database")return Response.json({error:"The image reached Cloudinary but the footer setting could not be saved. Please try again."},{status:503,headers});
  if(stage==="database")return Response.json({error:"The image reached Cloudinary but could not be saved to the offering. Try again."},{status:503,headers});
  if(stage==="form")return Response.json({error:"The image request could not be read. Select the file again."},{status:400,headers});
  const message=status===401||status===403?"Cloudinary rejected the credentials or API key permissions. Check the configured API key and secret.":status===400?"Cloudinary rejected the image or upload settings (400).":status===429||status===420?"Cloudinary is limiting requests. Check your usage allowance.":code?"Cloudinary connection failed ("+code+"). Try again.":"Cloudinary upload failed"+(status?" ("+status+")":"")+". The administrator can check the runtime logs.";
  return Response.json({error:message},{status:502,headers});
 }
}
