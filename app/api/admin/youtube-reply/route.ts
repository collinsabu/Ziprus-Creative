import {youtubeOwner,sendYouTubeReply} from "@/lib/creative-youtube";
export const runtime="nodejs";
export const maxDuration=60;
const result=(data:object,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(req:Request){
 if(req.headers.get("origin")!=="https://zipruscreative.co.uk"||!req.headers.get("content-type")?.startsWith("application/json")||!await youtubeOwner())return result({error:"Access denied."},403);
 try{if(Number(req.headers.get("content-length")||0)>10000)return result({error:"Request too long."},413);const raw=await req.text();if(raw.length>10000)return result({error:"Request too long."},413);const b=JSON.parse(raw);if(typeof b.videoId!=="string"||typeof b.parentId!=="string"||typeof b.message!=="string"||b.confirmed!==true)return result({error:"Review and confirm the public reply."},400);
 return result(await sendYouTubeReply(b.videoId,b.parentId,b.message));
 }catch(e){const code=e instanceof Error?e.message:"";return result({error:code==="reply-not-authorised"?"Authorise YouTube comment replies in Connections.":code==="reply-already-attempted"?"An identical reply was already attempted. Check YouTube Studio before sending again.":"Reply not confirmed. Check YouTube Studio before trying again."},409);}
}
