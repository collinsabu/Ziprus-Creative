import "server-only";
import {facebookPublishingCredential} from "@/lib/creative-facebook";
import {instagramPublishingCredential} from "@/lib/creative-meta";
import {safeSocialArtwork,socialVideoId,type ContentDraft} from "@/lib/creative-communication";

export function socialPublishEnabled(){return process.env.CREATIVE_META_PUBLISH_ENABLED==="true";}
export function socialPublishIssue(d:ContentDraft):string|null{
 if(d.channel!=="facebook"&&d.channel!=="instagram")return "Only Facebook and Instagram are supported.";
 if(!d.caption.trim()||d.caption.length>5000)return "Save a valid caption first.";
 if(d.artworkUrl&&!safeSocialArtwork(d.artworkUrl))return "Use approved public Cloudinary artwork.";
 if(d.videoUrl&&(!socialVideoId(d.videoUrl)||d.artworkUrl))return "Use one approved video or image, not both.";
 if(d.channel==="instagram"&&(!(d.artworkUrl||d.videoUrl)||d.caption.length>2200))return "Instagram requires an image or Reel and a caption of at most 2,200 characters.";
 return null;
}
const graph="https://graph.facebook.com/v27.0";
const validId=(x:unknown):x is string=>typeof x==="string"&&/^\d+(?:_\d+)?$/.test(x);
async function graphPost(path:string,token:string,data:Record<string,string>){
 const response=await fetch(graph+"/"+path,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(data),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
 const json=await response.json();
 if(!response.ok||json.error||!validId(json.id))throw Error("provider-result-unconfirmed");
 return json as {id:string;post_id?:string};
}
async function containerReady(id:string,token:string,video=false){
 const url=new URL(graph+"/"+id);url.searchParams.set("fields","status_code");
 const deadline=Date.now()+(video?35000:6000);
 do{const r=await fetch(url,{headers:{Authorization:"Bearer "+token},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(6000)});const data=await r.json();if(!r.ok||data.error||["ERROR","EXPIRED"].includes(data.status_code))throw Error("container-not-ready");if(data.status_code==="FINISHED")return;if(data.status_code!=="IN_PROGRESS")throw Error("container-not-ready");if(Date.now()+3000>=deadline)break;await new Promise(r=>setTimeout(r,3000));}while(Date.now()<deadline);
 throw Error("container-not-ready");
}
export async function prepareSocialPublication(d:ContentDraft,scheduledBy?:string){
 if(!socialPublishEnabled()||socialPublishIssue(d))throw Error("not-ready");
 if(d.channel==="facebook"){
  const c=await facebookPublishingCredential(scheduledBy);
  if(d.videoUrl)return prepareFacebookReel(c,d);
  return async()=>{const r=d.artworkUrl?await graphPost(c.id+"/photos",c.token,{url:d.artworkUrl,caption:d.caption,published:"true",...(d.artworkAlt?{alt_text_custom:d.artworkAlt}:{})}):await graphPost(c.id+"/feed",c.token,{message:d.caption,published:"true"});return validId(r.post_id)?r.post_id:r.id;};
 }
 const c=await instagramPublishingCredential(scheduledBy);
 // Cloudinary delivers JPEG without changing the stored original.
 const url=d.artworkUrl?.replace("/image/upload/","/image/upload/f_jpg/");
 // Creation is non-public. Only media_publish makes a public post.
 const container=await graphPost(c.id+"/media",c.token,d.videoUrl?{media_type:"REELS",video_url:d.videoUrl,share_to_feed:"true",caption:d.caption}:{image_url:url!,caption:d.caption,...(d.artworkAlt?{alt_text:d.artworkAlt}:{})});
 await containerReady(container.id,c.token,!!d.videoUrl);
 return async()=>{const r=await graphPost(c.id+"/media_publish",c.token,{creation_id:container.id});return r.id;};
}

async function reelRequest(path:string,token:string,body:Record<string,string>){const r=await fetch(graph+"/"+path,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});const d=await r.json();if(!r.ok||d.error)throw Error("reel-request-failed");return d;}
async function prepareFacebookReel(c:{id:string;token:string},d:ContentDraft){
 const start=await reelRequest(c.id+"/video_reels",c.token,{upload_phase:"start"});const id=start.video_id;if(!validId(id)||!/^\d+$/.test(id))throw Error("invalid-reel-id");
 // Never follow an arbitrary returned upload URL with a credential.
 const upload=await fetch("https://rupload.facebook.com/video-upload/v27.0/"+id,{method:"POST",headers:{Authorization:"OAuth "+c.token,file_url:d.videoUrl!},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(25000)});const received=await upload.json();if(!upload.ok||received.success!==true)throw Error("reel-upload-failed");
 // Finish submits the reel for publication. Meta can finish encoding asynchronously.
 return async()=>{const final=await reelRequest(c.id+"/video_reels",c.token,{upload_phase:"finish",video_id:id,video_state:"PUBLISHED",description:d.caption});if(final.success!==true)throw Error("reel-publication-unconfirmed");return id;};
}
