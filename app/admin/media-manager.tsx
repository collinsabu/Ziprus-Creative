"use client";
import { useEffect, useState } from "react";

type Slot={key:string;label:string;description:string;url:string|null};
const MAX_SIZE=3*1024*1024;
const STAGED:Record<string,string>={
 logo:"/media-staging/homepage/logo.webp",
 shop:"/media-staging/homepage/shop.webp",
 solutions:"/media-staging/homepage/solutions.webp",
};
const validImage=(file:Blob)=>file.size>0&&file.size<=MAX_SIZE&&["image/jpeg","image/png","image/webp"].includes(file.type);

export function MediaManager({slots,enabled}:{slots:Slot[];enabled:boolean}){
 const [busy,setBusy]=useState<string|null>(null);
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
  if(busy||!enabled)return;
  setBusy(key);setStatus(s=>({...s,[key]:"Uploading…"}));
  try{
   const file=await getFile();
   if(!validImage(file))throw new Error("Select a JPG, PNG or WebP image up to 3 MB.");
   const data=new FormData();data.set("file",file);data.set("slot",key);
   const response=await fetch("/api/admin/media",{method:"POST",body:data});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||"Upload failed.");
   setPreviews(s=>({...s,[key]:result.url}));
   const w=Number(result.width),h=Number(result.height),minimum=key==="logo"||key==="logoDark"?800:1200;
   setStatus(s=>({...s,[key]:"Uploaded successfully. "+(w&&h?w+" × "+h+" pixels. "+(w<minimum?"Low resolution: consider replacing with artwork at least "+minimum+" pixels wide. ":""):"")+"The public CDN may take a short time to refresh."}));
  }catch(error){setStatus(s=>({...s,[key]:error instanceof Error?error.message:"Upload failed."}));}
  finally{setBusy(null);}
 }
 function upload(e:React.FormEvent<HTMLFormElement>,key:string){
  e.preventDefault();const file=new FormData(e.currentTarget).get("file");
  if(!(file instanceof File)||!validImage(file)){setStatus(s=>({...s,[key]:"Choose a supported image up to 3 MB."}));return;}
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
 return <><p className="note">Development imports: approved public marketing images can be staged in GitHub and reviewed here before publishing to Cloudinary. Customer artwork and confidential files must never be staged in the repository. Use original, sharp artwork rather than cropped screenshots; aim for 1200–1600 pixels wide for banners and at least 800 pixels for logos.</p><div className="cms-media-grid">{slots.map(slot=><article key={slot.key} className="cms-media-card">
  <h2>{slot.label}</h2><p>{slot.description}</p>
  <div className="cms-preview">{previews[slot.key]||slot.url?<img key={previews[slot.key]||slot.url} src={previews[slot.key]||slot.url||""} alt={slot.label} onError={e=>{e.currentTarget.style.visibility="hidden";}}/>:null}<span>Current public image</span></div>
  {staged[slot.key]?<div style={{border:"1px solid #d4e1ed",borderRadius:10,padding:12,marginBottom:16}}><strong>Staged development image</strong><div className="cms-preview"><img src={STAGED[slot.key]} alt={"Staged "+slot.label}/></div><button className="action secondary" type="button" disabled={!enabled||busy!==null} onClick={()=>importStaged(slot.key)}>Publish staged image</button></div>:<p>No development image staged for this slot.</p>}
  <form onSubmit={e=>upload(e,slot.key)}><label htmlFor={"file-"+slot.key}>Or select JPG, PNG or WebP (up to 3 MB)</label><input id={"file-"+slot.key} name="file" type="file" accept="image/jpeg,image/png,image/webp" required disabled={!enabled||busy!==null}/><button className="action" type="submit" disabled={!enabled||busy!==null}>{busy===slot.key?"Uploading…":"Upload and publish"}</button></form>
  <p role="status" aria-live="polite">{status[slot.key]}</p>
 </article>)}</div></>;
}
