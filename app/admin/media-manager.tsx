"use client";
import { useState } from "react";
type Slot={key:string;label:string;description:string;url:string|null};
export function MediaManager({slots,enabled}:{slots:Slot[];enabled:boolean}){
 const [busy,setBusy]=useState<string|null>(null);
 const [status,setStatus]=useState<Record<string,string>>({});
 const [previews,setPreviews]=useState<Record<string,string>>({});
 async function upload(e:React.FormEvent<HTMLFormElement>,key:string){
  e.preventDefault();if(busy||!enabled)return;const data=new FormData(e.currentTarget);const file=data.get("file");if(!(file instanceof File)||file.size===0||file.size>3*1024*1024){setStatus(s=>({...s,[key]:"Choose an image smaller than 3 MB."}));return;}
  setBusy(key);setStatus(s=>({...s,[key]:"Uploading…"}));data.set("slot",key);
  try{const response=await fetch("/api/admin/media",{method:"POST",body:data});const result=await response.json();if(!response.ok)throw new Error(result.error||"Upload failed.");setPreviews(s=>({...s,[key]:result.url}));setStatus(s=>({...s,[key]:"Uploaded successfully. The public CDN may take a short time to refresh."}));}
  catch(error){setStatus(s=>({...s,[key]:error instanceof Error?error.message:"Upload failed."}));}finally{setBusy(null);}
 }
 return <div className="cms-media-grid">{slots.map(slot=><article key={slot.key} className="cms-media-card"><h2>{slot.label}</h2><p>{slot.description}</p><div className="cms-preview">{previews[slot.key]||slot.url?<img key={previews[slot.key]||slot.url} src={previews[slot.key]||slot.url||""} alt={slot.label} onError={e=>{e.currentTarget.style.visibility="hidden";}}/>:null}<span>Image preview</span></div><form onSubmit={e=>upload(e,slot.key)}><label htmlFor={"file-"+slot.key}>Select JPG, PNG or WebP (up to 3 MB)</label><input id={"file-"+slot.key} name="file" type="file" accept="image/jpeg,image/png,image/webp" required disabled={!enabled||busy!==null}/><button className="action" type="submit" disabled={!enabled||busy!==null}>{busy===slot.key?"Uploading…":"Upload and publish"}</button><p role="status" aria-live="polite">{status[slot.key]}</p></form></article>)}</div>;
}
