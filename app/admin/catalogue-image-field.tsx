"use client";
import {useToast} from "@/app/admin/admin-toasts";
import { useState } from "react";
export function CatalogueImageField({name="imageUrl",initial="",label="Cloudinary image URL",offerId}:{name?:string;initial?:string;label?:string;offerId?:string}){
 const [url,setUrl]=useState(initial);
 const [file,setFile]=useState<File|null>(null);
 const [busy,setBusy]=useState(false);
 const toast=useToast();
 const [status,setStatus]=useState("");
 async function upload(){
  if(!file||busy)return;
  if(file.size===0||file.size>3*1024*1024){setStatus("Choose a JPG, PNG or WebP under 3 MB.");toast({kind:"warning",title:"Invalid image size"});return;}
  setBusy(true);setStatus("Uploading…");
  try{
   const body=new FormData();body.set("slot","catalogue");body.set("file",file);if(offerId)body.set("offerId",offerId);
   const response=await fetch("/api/admin/media",{method:"POST",body});
   const data=await response.json();
   if(!response.ok||typeof data.url!=="string")throw new Error(data.error||"Image upload failed.");
   setUrl(data.url);const w=Number(data.width),h=Number(data.height),minimum=name==="bannerImage"||name==="heroImage"?1200:800;const quality=w&&h?" "+w+" × "+h+" pixels."+(w<minimum?" Low resolution: use artwork at least "+minimum+" pixels wide for a sharper result.":""):"";setStatus((data.saved?"Package image saved successfully. Refresh the shop to see the change.":"Image uploaded. Complete the alt text and save this form to publish the change.")+quality);toast({kind:w&&w<minimum?"warning":"success",title:data.saved?"Package image saved":"Image uploaded",message:quality.trim()||(data.saved?"Image published.":"Save the form to publish it.")});
  }catch(e){setStatus(e instanceof Error?e.message:"Image upload failed.");toast({kind:"error",title:"Image upload failed"});}
  finally{setBusy(false);}
 }
 return <div className="catalogue-image-field"><label>{label}<input type="url" name={name} value={url} onChange={e=>setUrl(e.target.value)}/></label>{url&&/^https:\/\/res\.cloudinary\.com\//.test(url)&&<img src={url} alt="Current image preview" width={220} height={140}/>}<label>Select JPG, PNG or WebP (up to 3 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setFile(e.target.files?.[0]??null)} disabled={busy}/></label><button className="action secondary" type="button" disabled={busy||!file} onClick={upload}>{busy?"Uploading…":offerId?"Upload & save package image":"Upload image"}</button><p role="status" aria-live="polite">{status}</p></div>;
}
