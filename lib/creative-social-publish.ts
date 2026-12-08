import "server-only";
import {facebookPublishingCredential} from "@/lib/creative-facebook";
import {instagramPublishingCredential} from "@/lib/creative-meta";
import {safeSocialArtwork,type ContentDraft} from "@/lib/creative-communication";

export function socialPublishEnabled(){return process.env.CREATIVE_META_PUBLISH_ENABLED==="true";}
export function socialPublishIssue(d:ContentDraft):string|null{
 if(d.channel!=="facebook"&&d.channel!=="instagram")return "Only Facebook and Instagram are supported.";
 if(!d.caption.trim()||d.caption.length>5000)return "Save a valid caption first.";
 if(d.artworkUrl&&!safeSocialArtwork(d.artworkUrl))return "Use approved public Cloudinary artwork.";
 if(d.channel==="instagram"&&(!d.artworkUrl||d.caption.length>2200))return "Instagram requires an image and a caption of at most 2,200 characters.";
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
async function containerReady(id:string,token:string){
 const url=new URL(graph+"/"+id);url.searchParams.set("fields","status_code");
 const r=await fetch(url,{headers:{Authorization:"Bearer "+token},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
 const data=await r.json();if(!r.ok||data.error||data.status_code!=="FINISHED")throw Error("container-not-ready");
}
export async function prepareSocialPublication(d:ContentDraft,scheduledBy?:string){
 if(!socialPublishEnabled()||socialPublishIssue(d))throw Error("not-ready");
 if(d.channel==="facebook"){
  const c=await facebookPublishingCredential(scheduledBy);
  return async()=>{const r=d.artworkUrl?await graphPost(c.id+"/photos",c.token,{url:d.artworkUrl,caption:d.caption,published:"true",...(d.artworkAlt?{alt_text_custom:d.artworkAlt}:{})}):await graphPost(c.id+"/feed",c.token,{message:d.caption,published:"true"});return validId(r.post_id)?r.post_id:r.id;};
 }
 const c=await instagramPublishingCredential(scheduledBy);
 // Cloudinary delivers JPEG without changing the stored original.
 const url=d.artworkUrl!.replace("/image/upload/","/image/upload/f_jpg/");
 // Creation is non-public. Only media_publish makes a public post.
 const container=await graphPost(c.id+"/media",c.token,{image_url:url,caption:d.caption,...(d.artworkAlt?{alt_text:d.artworkAlt}:{})});
 await containerReady(container.id,c.token);
 return async()=>{const r=await graphPost(c.id+"/media_publish",c.token,{creation_id:container.id});return r.id;};
}
