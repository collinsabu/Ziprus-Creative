"use client";
import {useToast} from "@/app/admin/admin-toasts";
import {useEffect,useRef,useState} from "react";

export function CatalogueImageField({name="imageUrl",initial="",label="Cloudinary image URL",offerId}:{name?:string;initial?:string;label?:string;offerId?:string}){
 const [url,setUrl]=useState(initial);
 const [file,setFile]=useState<File|null>(null);
 const [busy,setBusy]=useState(false);
 const [status,setStatus]=useState("");
 const [failed,setFailed]=useState(false);
 const root=useRef<HTMLDivElement>(null);
 const picker=useRef<HTMLInputElement>(null);
 const busyRef=useRef(false);
 const pending=useRef(false);
 const toast=useToast();
 useEffect(()=>{
  const form=root.current?.closest("form");
  if(!form)return;
  const guard=(event:Event)=>{
   if(!pending.current)return;
   event.preventDefault();
   event.stopImmediatePropagation();
   setStatus(busyRef.current?"Please wait until the image finishes uploading before saving.":"The selected image has not uploaded. Retry or discard the selected file before saving.");
   root.current?.scrollIntoView({block:"center",behavior:"smooth"});
  };
  form.addEventListener("submit",guard,true);
  return ()=>form.removeEventListener("submit",guard,true);
 },[]);
 async function upload(selected:File){
  if(busyRef.current)return;
  pending.current=true;
  setFile(selected);
  setFailed(false);
  if(selected.size===0||selected.size>3*1024*1024){
   setFailed(true);setStatus("Choose a JPG, PNG or WebP under 3 MB.");toast({kind:"warning",title:"Invalid image size"});return;
  }
  busyRef.current=true;setBusy(true);setStatus("Uploading "+selected.name+"…");
  try{
   const body=new FormData();body.set("slot","catalogue");body.set("file",selected);if(offerId)body.set("offerId",offerId);
   const response=await fetch("/api/admin/media",{method:"POST",body,credentials:"same-origin",cache:"no-store"});
   let data:{url?:string;error?:string;saved?:boolean;width?:number;height?:number};
   try{data=await response.json();}catch{throw new Error("The upload server returned an unexpected response (HTTP "+response.status+"). Sign in again if needed, then retry.");}
   if(!response.ok||typeof data.url!=="string")throw new Error(data.error||"Image upload failed (HTTP "+response.status+").");
   setUrl(data.url);
   const w=Number(data.width),h=Number(data.height),minimum=name==="bannerImage"||name==="heroImage"?1200:800;
   const quality=w&&h?" "+w+" × "+h+" pixels."+(w<minimum?" Low resolution: use artwork at least "+minimum+" pixels wide for a sharper result.":""):"";
   setStatus((data.saved?"Image uploaded and saved to this offering.":"Image uploaded. Save this form to apply it.")+quality);
   setFile(null);if(picker.current)picker.current.value="";pending.current=false;
   toast({kind:w&&w<minimum?"warning":"success",title:data.saved?"Image saved":"Image uploaded",message:quality.trim()||(data.saved?"Artwork saved.":"Save the form to apply it.")});
  }catch(e){
   setFailed(true);
   const message=e instanceof Error?e.message:"Image upload failed.";
   setStatus(message+" Retry or choose a different image.");
   toast({kind:"error",title:"Image upload failed",message});
  }finally{busyRef.current=false;setBusy(false);}
 }
 function discard(){if(busyRef.current)return;pending.current=false;setFailed(false);setFile(null);if(picker.current)picker.current.value="";setStatus("Selected file discarded. Existing image has not been changed by this action.");}
 return <div ref={root} className="catalogue-image-field">
 <label>{label}<input type="url" name={name} value={url} readOnly={busy} onChange={e=>setUrl(e.target.value)}/></label>
 {url&&/^https:\/\/res\.cloudinary\.com\//.test(url)&&<img src={url} alt="Current image preview" width={220} height={140}/>}
 <label>Select JPG, PNG or WebP (up to 3 MB; uploads automatically)<input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{const selected=e.target.files?.[0];if(selected)void upload(selected);}}/></label>
 {busy&&<p aria-live="polite">Uploading. Do not close this page or save yet.</p>}
 {failed&&file&&<div><button className="action secondary" type="button" disabled={busy} onClick={()=>void upload(file)}>Retry upload</button> <button className="action secondary" type="button" disabled={busy} onClick={discard}>Discard selected file</button></div>}
 <p role="status" aria-live="polite">{status}</p>
 </div>;
}
