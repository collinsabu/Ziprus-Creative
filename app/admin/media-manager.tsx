"use client";
import {useToast} from "@/app/admin/admin-toasts";
import { useEffect, useRef, useState } from "react";

type Slot={key:string;label:string;description:string;url:string|null};
const MAX_SIZE=3*1024*1024;
const STAGED:Record<string,string>={
 logo:"/media-staging/homepage/logo.webp",
 shop:"/media-staging/homepage/shop.webp",
 solutions:"/media-staging/homepage/solutions.webp",
};
const validImage=(file:Blob)=>file.size>0&&file.size<=MAX_SIZE&&["image/jpeg","image/png","image/webp"].includes(file.type);
async function prepareImage(file:File):Promise<File>{
 const type=file.type||(/\.jpe?g$/i.test(file.name)?"image/jpeg":/\.png$/i.test(file.name)?"image/png":/\.webp$/i.test(file.name)?"image/webp":"");
 if(!["image/jpeg","image/png","image/webp"].includes(type)||!file.size)throw Error("Choose a JPG, PNG or WebP image from Files. HEIC is not supported.");
 if(file.size<=MAX_SIZE)return file.type===type?file:new File([file],file.name,{type});
 if(file.size>30*1024*1024)throw Error("This image exceeds 30 MB. Export a smaller copy first.");
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();
  await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(Error("The image could not be opened. Export it as JPG or PNG."));image.src=url;});
  if(!image.naturalWidth||!image.naturalHeight)throw Error("Invalid image dimensions.");
  const canvas=document.createElement("canvas");
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("Image optimisation is unavailable in this browser.");
  for(const max of [2400,2000,1600,1200]){
   const scale=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
   canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
   ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
   for(const quality of [.94,.85,.75]){
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/webp",quality));
    if(blob&&validImage(blob))return new File([blob],file.name.replace(/\.[^.]+$/,"")+"-optimised."+(blob.type==="image/png"?"png":"webp"),{type:blob.type});
   }
  }
  throw Error("Could not optimise this image below 3 MB. Export a smaller JPG or WebP copy.");
 }finally{URL.revokeObjectURL(url);}
}

export function MediaManager({slots,enabled}:{slots:Slot[];enabled:boolean}){const toast=useToast();
 const [busy,setBusy]=useState<string|null>(null);const [query,setQuery]=useState("");const match=(s:Slot)=>!query.trim()||[s.key,s.label,s.description].join(" ").toLowerCase().includes(query.trim().toLowerCase());
 const inFlight=useRef(false);
 const [selected,setSelected]=useState<Record<string,File|undefined>>({});
 const [status,setStatus]=useState<Record<string,string>>({});
 const [previews,setPreviews]=useState<Record<string,string>>({});
 const [staged,setStaged]=useState<Record<string,boolean>>({});
 useEffect(()=>{
  const controller=new AbortController();
  for(const [key,path] of Object.entries(STAGED)){
   fetch(path,{method:"HEAD",cache:"no-store",signal:controller.signal})
    .then(response=>{
     if(!controller.signal.aborted)setStaged(old=>({...old,[key]:response.ok&&response.headers.get("content-type")?.split(";")[0]==="image/webp"}));
    }).catch(()=>{});
  }
  return ()=>controller.abort();
 },[]);
 async function publish(key:string,getFile:()=>Promise<File>){
  if(inFlight.current||!enabled)return;
  inFlight.current=true;
  setBusy(key);setStatus(s=>({...s,[key]:"Uploading…"}));
  try{
   const original=await getFile();
   if(original.size>MAX_SIZE)setStatus(s=>({...s,[key]:"Optimising large image before upload…"}));
   const file=await prepareImage(original);
   if(!validImage(file))throw new Error("Select a JPG, PNG or WebP image up to 3 MB.");
   const data=new FormData();data.set("file",file);data.set("slot",key);
   setStatus(s=>({...s,[key]:"Uploading "+(file.size/1024/1024).toFixed(2)+" MB…"}));
   const response=await fetch("/api/admin/media",{method:"POST",body:data,signal:AbortSignal.timeout(60000)});
   const result=await response.json().catch(()=>({error:"Server returned an unexpected response ("+response.status+"). Refresh and try again."}));
   if(!response.ok)throw new Error(result.error||"Upload failed.");
   setPreviews(s=>({...s,[key]:result.url}));
   const w=Number(result.width),h=Number(result.height),minimum=key==="logo"||key==="logoDark"?800:1200;
   setStatus(s=>({...s,[key]:"Uploaded successfully. "+(w&&h?w+" × "+h+" pixels. "+(w<minimum?"Low resolution: consider replacing with artwork at least "+minimum+" pixels wide. ":""):"")+"The public CDN may take a short time to refresh."}));
   toast({kind:w&&w<minimum?"warning":"success",title:"Image published",message:w&&w<minimum?"Image resolution is below the recommended width.":"The public CDN may take a short time to refresh."});
  }catch(error){toast({kind:"error",title:"Image upload not confirmed",message:"Check the saved image before retrying."});setStatus(s=>({...s,[key]:error instanceof Error&&["TimeoutError","AbortError"].includes(error.name)?"Upload timed out. Refresh to check whether the image was saved, then retry if needed.":error instanceof Error?error.message:"Upload failed."}));}
  finally{inFlight.current=false;setBusy(null);}
 }
 function upload(key:string){
  const file=selected[key];
  if(!file){setStatus(s=>({...s,[key]:"Choose an image file first."}));toast({kind:"warning",title:"Choose an image first"});return;}
  void publish(key,async()=>file);
 }
 function importStaged(key:string){
  const path=STAGED[key];
  if(!path||!staged[key]||!window.confirm("Publish this staged image and replace the current public homepage image?"))return;
  void publish(key,async()=>{
   const response=await fetch(path,{cache:"no-store"});
   if(!response.ok||response.headers.get("content-type")?.split(";")[0]!=="image/webp")throw new Error("The staged image is unavailable.");
   const blob=await response.blob();
   if(!validImage(blob))throw new Error("The staged image exceeds the upload limit or is invalid.");
   return new File([blob],key+".webp",{type:"image/webp"});
  });
 }
 return <><p className="note">Development imports: approved public marketing images can be staged in GitHub and reviewed here before publishing to Cloudinary. Customer artwork and confidential files must never be staged in the repository. Use original, sharp artwork rather than cropped screenshots; aim for 1200–1600 pixels wide for banners and at least 800 pixels for logos.</p>{slots.length>1&&<div className="media-search"><label>Find artwork<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search logo, banner, service…" maxLength={120}/></label><span>{slots.filter(match).length} of {slots.length} image slots</span></div>}<div className="cms-media-grid admin-media-grid">{slots.map(slot=><article hidden={!match(slot)} key={slot.key} className="cms-media-card">
  <h2>{slot.label}</h2><p>{slot.description}</p>
  <div className="cms-preview">{previews[slot.key]||slot.url?<img key={previews[slot.key]||slot.url} src={previews[slot.key]||slot.url||""} alt={slot.label} onError={e=>{e.currentTarget.style.visibility="hidden";}}/>:null}<span>Current public image</span></div>
  {staged[slot.key]?<div style={{border:"1px solid #d4e1ed",borderRadius:10,padding:12,marginBottom:16}}><strong>Staged development image</strong><div className="cms-preview"><img src={STAGED[slot.key]} alt={"Staged "+slot.label}/></div><button className="action secondary" type="button" disabled={!enabled||busy!==null} onClick={()=>importStaged(slot.key)}>Publish staged image</button></div>:<p>No development image staged for this slot.</p>}
  <div style={{display:"grid",gap:12}}><label htmlFor={"file-"+slot.key}>Select JPG, PNG or WebP (larger images optimised automatically)</label><input id={"file-"+slot.key} name="file" type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" disabled={!enabled||busy!==null} onChange={e=>{const file=e.currentTarget.files?.[0];setSelected(s=>({...s,[slot.key]:file}));setStatus(s=>({...s,[slot.key]:file?"Selected: "+file.name+" · "+(file.size/1024/1024).toFixed(2)+" MB"+(file.size>MAX_SIZE?" (will optimise before upload)":""):"No image selected."}));}}/><button className="action" type="button" onClick={()=>upload(slot.key)} disabled={!enabled||busy!==null}>{busy===slot.key?"Uploading…":"Upload and publish"}</button>{!enabled&&<p>Cloudinary is not configured.</p>}{busy&&busy!==slot.key&&<p>Another image is uploading.</p>}</div>
  <p role="status" aria-live="polite">{status[slot.key]}</p>
 </article>)}</div></>;
}
