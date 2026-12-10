"use client";
import {useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {AdminIcon} from "./admin-icon";
import styles from "./social-workspace.module.css";
export function YouTubeThumbnailEditor({videoId}:{videoId:string}){
 const [file,setFile]=useState<File|null>(null),[preview,setPreview]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[updated,setUpdated]=useState(false);const lock=useRef(false),router=useRouter();
 useEffect(()=>{if(!file){setPreview("");return;}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url);},[file]);
 async function save(){if(!file||lock.current||updated)return;lock.current=true;setBusy(true);setMessage("");try{
 const r=await fetch("/api/admin/youtube-thumbnail",{method:"POST",headers:{"Content-Type":file.type,"X-Video-Id":videoId},body:file,signal:AbortSignal.timeout(55000)});const d=await r.json();if(!r.ok||d.ok!==true)throw Error(d.error||"Thumbnail update not confirmed.");
 setUpdated(true);setMessage("YouTube accepted the new thumbnail. It may take time to appear.");router.refresh();
 }catch(e){setMessage(e instanceof Error?e.message:"Thumbnail update not confirmed. Check Studio.");}finally{lock.current=false;setBusy(false);}}
 return <details className={styles.thumbnailEditor}><summary><AdminIcon kind="image"/> Change thumbnail</summary><div className={styles.thumbnailControls}>
 <label className={styles.uploadTile}><input type="file" accept="image/jpeg,image/png" aria-label="Choose custom thumbnail" disabled={busy} onChange={e=>{const x=e.currentTarget.files?.[0];setUpdated(false);setMessage("");if(x&&(!["image/jpeg","image/png"].includes(x.type)||x.size<4||x.size>2*1024*1024)){e.currentTarget.value="";setFile(null);setMessage("Choose a JPG or PNG up to 2 MB.");return;}setFile(x||null);}}/><span className={styles.uploadIcon}><AdminIcon kind="image"/></span><strong>{file?"Change image":"Select thumbnail"}</strong><small>JPG / PNG · 2 MB</small></label>
 {preview&&<img className={styles.thumbnailPreview} src={preview} alt="New thumbnail preview"/>}
 <small>Recommended: 1280 × 720 (16:9). YouTube may require channel verification or completed video processing.</small>
 <button type="button" className={styles.studioButton} disabled={!file||busy||updated} onClick={()=>void save()}>{busy?"Saving…":updated?"Thumbnail updated":"Save thumbnail"}</button>
 {message&&<p role="status" aria-live="polite">{message}</p>}
 </div></details>;
}
