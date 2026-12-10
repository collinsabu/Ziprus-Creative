"use client";
import {useRef,useState,useEffect,type FormEvent} from "react";
import styles from "./social-workspace.module.css";
import {HannahYouTubeTools} from "./hannah-youtube-tools";
export function YouTubeUploader({channelId,channelName,aiEnabled=false}:{channelId:string;channelName:string;aiEnabled?:boolean}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[progress,setProgress]=useState(0),[videoId,setVideoId]=useState(""),[privacy,setPrivacy]=useState("private"),[scheduleDate,setScheduleDate]=useState(""),[scheduleTime,setScheduleTime]=useState(""),[uncertain,setUncertain]=useState(false);
 const lock=useRef(false);const [title,setTitle]=useState(""),[description,setDescription]=useState(""),[tags,setTags]=useState(""),[previewFile,setPreviewFile]=useState<File|null>(null),[preview,setPreview]=useState("");
 useEffect(()=>{if(!previewFile){setPreview("");return;}const u=URL.createObjectURL(previewFile);setPreview(u);return()=>URL.revokeObjectURL(u);},[previewFile]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current||uncertain||videoId)return;
  const f=new FormData(e.currentTarget),file=f.get("video");
  if(!(file instanceof File)||!file.size||file.size>100*1024*1024||!/\.mp4$/i.test(file.name)){setMessage("Choose an MP4 file up to 100 MB.");return;}
  const desc=String(f.get("description")||"");if(new TextEncoder().encode(desc).length>5000){setMessage("Description must be at most 5,000 UTF-8 bytes.");return;}
  lock.current=true;setBusy(true);setMessage("Starting YouTube upload…");setProgress(0);let started=false;
  try{
   const start=await fetch("/api/admin/youtube-upload",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({channelId,title:f.get("title"),description:desc,tags:f.get("tags"),privacy:privacy==="scheduled"?"private":privacy,...(privacy==="scheduled"?{scheduleDate,scheduleTime}:{}),size:file.size,kids:f.get("kids")==="yes",synthetic:f.get("synthetic")==="yes",confirmed:f.get("confirm")==="on"}),signal:AbortSignal.timeout(45000)});
   const s=await start.json();if(!start.ok||typeof s.id!=="string"||s.chunkSize!==2*1024*1024)throw Error(privacy==="scheduled"?"Could not start scheduled upload. Choose a valid UK time at least 2 hours and no more than 90 days ahead, and check the connection.":"Could not start upload. Check the connection and video details.");
   started=true;
   for(let offset=0;offset<file.size;){
    const end=Math.min(offset+s.chunkSize,file.size);
    const response=await fetch("/api/admin/youtube-upload",{method:"PUT",headers:{"Content-Type":"application/octet-stream","X-Upload-Id":s.id,"X-Upload-Offset":String(offset)},body:file.slice(offset,end,"application/octet-stream"),signal:AbortSignal.timeout(55000)});
    const d=await response.json();if(!response.ok||d.offset!==end)throw Error("Upload not confirmed. Check YouTube Studio before trying again.");
    offset=end;setProgress(Math.floor(offset/file.size*100));setMessage("Uploading… "+Math.floor(offset/file.size*100)+"%");
    if(offset===file.size){if(typeof d.videoId!=="string"||!/^[A-Za-z0-9_-]{11}$/.test(d.videoId))throw Error("Upload not confirmed. Check YouTube Studio.");setVideoId(d.videoId);setMessage(privacy==="scheduled"?d.scheduledAt?"YouTube accepted your scheduled video for "+new Date(d.scheduledAt).toLocaleString("en-GB",{timeZone:"Europe/London",dateStyle:"medium",timeStyle:"short"})+" UK time. Check the library for processing status.":"Video uploaded, but the schedule was not confirmed. Check YouTube Studio before making changes.":"YouTube accepted the video. Processing and visibility may take time.");}
   }
  }catch(error){if(started){setUncertain(true);setMessage("Upload not confirmed. Check YouTube Studio before attempting another upload.");}else setMessage(error instanceof Error?error.message:"Could not start upload.");}
  finally{lock.current=false;setBusy(false);}
 }
 return <form className={styles.youtubeForm} onSubmit={submit}>
 <fieldset className={styles.youtubeFields} disabled={busy||uncertain||!!videoId}>
 <label className={styles.uploadTile}>
  <input name="video" type="file" accept="video/mp4,.mp4" required aria-label="Select MP4 video" onChange={e=>{const file=e.currentTarget.files?.[0];setMessage("");if(file&&(!/\.mp4$/i.test(file.name)||!file.size||file.size>100*1024*1024)){e.currentTarget.value="";setPreviewFile(null);setMessage("Choose an MP4 video up to 100 MB.");return;}setPreviewFile(file||null);}}/>
  <span className={styles.uploadIcon}><svg viewBox="0 0 32 32" width="38" height="38" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="7" width="19" height="18" rx="4"/><path d="m22 13 6-4v14l-6-4"/></svg></span>
  <strong>{previewFile?"Change MP4 video":"Select MP4 video"}</strong>
  <small>{previewFile?previewFile.name+" · "+(previewFile.size/1048576).toFixed(1)+" MB":"Up to 100 MB"}</small>
 </label>
 {preview&&<details className={styles.localVideo}><summary>Preview selected video</summary><video src={preview} controls playsInline preload="metadata"/></details>}
 <HannahYouTubeTools enabled={aiEnabled} disabled={busy||uncertain||!!videoId} title={title} description={description} tags={tags} onApply={v=>{if(v.title!==undefined)setTitle(v.title);if(v.description!==undefined)setDescription(v.description);if(v.tags!==undefined)setTags(v.tags);}}/>
 <label className={styles.field}><span>Video title</span><input name="title" required maxLength={100} placeholder="Enter your video title" value={title} onChange={e=>setTitle(e.target.value)}/>{title&&<small>{title.length}/100 characters</small>}</label>
 <label className={styles.field}><span>Description</span><textarea name="description" maxLength={5000} rows={3} placeholder="Describe your video..." value={description} onChange={e=>setDescription(e.target.value)}/>{description&&<small>{new TextEncoder().encode(description).length}/5,000 bytes</small>}</label>
 <label className={styles.field}><span>SEO tags</span><input name="tags" maxLength={400} value={tags} onChange={e=>setTags(e.target.value)} placeholder="Printing, branding, graphic design..."/></label>
 <fieldset className={styles.visibility}><legend>Visibility</legend><div className={styles.visibilityOptions}>{(["private","unlisted","public","scheduled"] as const).map(value=><label key={value} className={styles.visibilityOption}><input type="radio" name="visibility" value={value} checked={privacy===value} onChange={()=>setPrivacy(value)}/><span>{value==="scheduled"?"Schedule":value[0].toUpperCase()+value.slice(1)}</span></label>)}</div><small>{privacy==="private"?"Only you and people you choose can watch. Recommended for testing.":privacy==="unlisted"?"Anyone with the video link can watch.":privacy==="scheduled"?"Upload privately now. YouTube will make it public at the scheduled time.":"Anyone can watch and find this video."}</small></fieldset>
 {privacy==="scheduled"&&<section className={styles.youtubeSchedule}><strong>Schedule publishing (UK time)</strong><div className={styles.audienceGrid}><label className={styles.field}><span>Publication date</span><input type="date" required value={scheduleDate} onChange={e=>setScheduleDate(e.target.value)}/></label><label className={styles.field}><span>Publication time</span><input type="time" required value={scheduleTime} onChange={e=>setScheduleTime(e.target.value)}/></label></div><small>Choose a time at least 2 hours and no more than 90 days ahead. Upload and processing must complete first. Manage changes in YouTube Studio.</small></section>}
 <section className={styles.youtubeCompliance} aria-label="Required YouTube settings"><div className={styles.complianceHeading}><strong>Audience &amp; permissions</strong><small>Required before uploading</small></div><div className={styles.audienceGrid}>
 <label className={styles.field}><span>Made for children?</span><select name="kids" required defaultValue=""><option value="" disabled>Select audience</option><option value="no">No</option><option value="yes">Yes</option></select></label>
 <label className={styles.field}><span>Realistic altered or synthetic content?</span><select name="synthetic" required defaultValue=""><option value="" disabled>Select disclosure</option><option value="no">No</option><option value="yes">Yes</option></select></label></div>
 <label className={styles.confirm}><input name="confirm" type="checkbox" required/><span>I have permission to upload this content and confirm the selected visibility{privacy==="scheduled"?" and future public publication":""}.</span></label>
 <small>Category: Howto &amp; Style. <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">YouTube Terms</a> · <a href="https://www.youtube.com/howyoutubeworks/policies/community-guidelines/" target="_blank" rel="noopener noreferrer">Community Guidelines</a></small></section>
 <button className={styles.youtubeSubmit} type="submit">{busy?"Uploading… "+progress+"%":videoId?"Video uploaded":privacy==="scheduled"?"Upload & schedule":"Upload to YouTube"}</button>
 </fieldset>
 {(busy||progress>0)&&<progress className={styles.uploadProgress} max={100} value={progress} aria-label="Upload progress"/>}
 {message&&<p className={styles.uploadMessage} role="status" aria-live="polite">{message}</p>}
 {videoId&&<div className={styles.videoCardActions}><a className={styles.studioButton} href="/admin?section=communication&view=social&kind=youtube-library">Open Video Library</a><a className={styles.watchButton} href={"https://studio.youtube.com/video/"+videoId+"/edit"} target="_blank" rel="noopener noreferrer">Review in Studio ↗</a></div>}
 {uncertain&&<a href="https://studio.youtube.com/" target="_blank" rel="noopener noreferrer">Check YouTube Studio</a>}
 <details className={styles.channelDetails}><summary>Connected channel: {channelName}</summary><small>Channel ID: {channelId}</small><p>Upload a standard video or Short. YouTube determines Shorts eligibility and final visibility.</p></details>
 </form>;
}
