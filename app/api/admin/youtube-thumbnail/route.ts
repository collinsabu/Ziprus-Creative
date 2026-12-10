import {youtubeOwner,setYouTubeThumbnail} from "@/lib/creative-youtube";
export const runtime="nodejs";
export const maxDuration=60;
const result=(data:object,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(req:Request){
 if(req.headers.get("origin")!=="https://zipruscreative.co.uk"||!await youtubeOwner())return result({error:"Access denied."},403);
 try{
 const mime=req.headers.get("content-type")||"",length=Number(req.headers.get("content-length")),id=req.headers.get("x-video-id")||"";
 if(!["image/png","image/jpeg"].includes(mime)||!Number.isSafeInteger(length)||length<4||length>2*1024*1024)return result({error:"Choose a JPG or PNG thumbnail up to 2 MB."},400);
 const bytes=new Uint8Array(await req.arrayBuffer());if(bytes.length!==length)return result({error:"Invalid image."},400);
 return result(await setYouTubeThumbnail(id,mime,bytes));
 }catch(e){const code=e instanceof Error?e.message:"";return result({error:code==="video-processing"?"YouTube is still processing the video. Refresh the library later.":code==="thumbnail-permission"?"YouTube has not permitted this thumbnail change. Check your channel's custom thumbnail eligibility and upload authorisation.":code==="invalid-image"?"Choose a valid JPG or PNG file.":"Thumbnail update not confirmed. Check YouTube Studio before retrying."},code==="video-processing"?409:400);}
}
