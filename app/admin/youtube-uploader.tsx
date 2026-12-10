"use client";
import {useRef,useState,type FormEvent} from "react";
export function YouTubeUploader({channelId,channelName}:{channelId:string;channelName:string}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[progress,setProgress]=useState(0),[videoId,setVideoId]=useState(""),[privacy,setPrivacy]=useState("private"),[uncertain,setUncertain]=useState(false);
 const lock=useRef(false);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current||uncertain||videoId)return;
  const f=new FormData(e.currentTarget),file=f.get("video");
  if(!(file instanceof File)||!file.size||file.size>100*1024*1024||!/\.mp4$/i.test(file.name)){setMessage("Choose an MP4 file up to 100 MB.");return;}
  const desc=String(f.get("description")||"");if(new TextEncoder().encode(desc).length>5000){setMessage("Description must be at most 5,000 UTF-8 bytes.");return;}
  lock.current=true;setBusy(true);setMessage("Starting YouTube upload…");setProgress(0);let started=false;
  try{
   const start=await fetch("/api/admin/youtube-upload",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({channelId,title:f.get("title"),description:desc,tags:f.get("tags"),privacy,size:file.size,kids:f.get("kids")==="yes",synthetic:f.get("synthetic")==="yes",confirmed:f.get("confirm")==="on"}),signal:AbortSignal.timeout(45000)});
   const s=await start.json();if(!start.ok||typeof s.id!=="string"||s.chunkSize!==2*1024*1024)throw Error("Could not start upload. Check the connection and video details.");
   started=true;
   for(let offset=0;offset<file.size;){
    const end=Math.min(offset+s.chunkSize,file.size);
    const response=await fetch("/api/admin/youtube-upload",{method:"PUT",headers:{"Content-Type":"application/octet-stream","X-Upload-Id":s.id,"X-Upload-Offset":String(offset)},body:file.slice(offset,end,"application/octet-stream"),signal:AbortSignal.timeout(55000)});
    const d=await response.json();if(!response.ok||d.offset!==end)throw Error("Upload not confirmed. Check YouTube Studio before trying again.");
    offset=end;setProgress(Math.floor(offset/file.size*100));setMessage("Uploading… "+Math.floor(offset/file.size*100)+"%");
    if(offset===file.size){if(typeof d.videoId!=="string"||!/^[A-Za-z0-9_-]{11}$/.test(d.videoId))throw Error("Upload not confirmed. Check YouTube Studio.");setVideoId(d.videoId);setMessage("YouTube accepted the video. Processing and visibility may take time.");}
   }
  }catch(error){if(started){setUncertain(true);setMessage("Upload not confirmed. Check YouTube Studio before attempting another upload.");}else setMessage(error instanceof Error?error.message:"Could not start upload.");}
  finally{lock.current=false;setBusy(false);}
 }
 return <form className="staff-form" onSubmit={submit}><p>Destination: <strong>{channelName}</strong> · {channelId}</p><fieldset disabled={busy||uncertain||!!videoId}><label>Video file (MP4, up to 100 MB)<input name="video" type="file" accept="video/mp4,.mp4" required/></label><label>Video title<input name="title" required maxLength={100}/></label><label>Description<textarea name="description" maxLength={5000} rows={5}/></label><label>Tags (comma separated)<input name="tags" maxLength={400}/></label><label>Visibility<select value={privacy} onChange={e=>setPrivacy(e.target.value)}><option value="private">Private — recommended for testing</option><option value="unlisted">Unlisted — anyone with the link</option><option value="public">Public</option></select></label><label>Made for children?<select name="kids" required defaultValue=""><option value="" disabled>Select audience</option><option value="no">No</option><option value="yes">Yes</option></select></label><label>Realistic altered or synthetic content?<select name="synthetic" required defaultValue=""><option value="" disabled>Select disclosure</option><option value="no">No</option><option value="yes">Yes</option></select></label><p className="overview-note">Category: Howto &amp; Style. Review the <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">YouTube Terms of Service</a> and <a href="https://www.youtube.com/howyoutubeworks/policies/community-guidelines/" target="_blank" rel="noopener noreferrer">Community Guidelines</a>.</p><label><span><input name="confirm" type="checkbox" required/> I have permission to upload this content and confirm the selected visibility.</span></label><button className="action" type="submit">Upload to YouTube ({privacy})</button></fieldset>{(busy||progress>0)&&<progress max={100} value={progress}/>}<p role="status" aria-live="polite">{message}</p>{videoId&&<a className="action secondary" href={"https://studio.youtube.com/video/"+videoId+"/edit"} target="_blank" rel="noopener noreferrer">Review uploaded video in Studio</a>}{uncertain&&<a href="https://studio.youtube.com/" target="_blank" rel="noopener noreferrer">Check YouTube Studio</a>}</form>;
}
