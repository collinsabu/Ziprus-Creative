import {unsubscribeNewsletter} from "@/lib/newsletter-consent";
export const runtime="nodejs";
const headers={"Cache-Control":"no-store","Referrer-Policy":"no-referrer"};
// RFC 8058 POST only; GET/link scanning never changes subscription status.
export async function POST(req:Request){
 const type=(req.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
 if(type!=="application/x-www-form-urlencoded"&&type!=="multipart/form-data")return new Response(null,{status:415,headers});
 const token=new URL(req.url).searchParams.get("token")||"";
 if(!/^[a-f0-9]{48}\.[a-f0-9]{64}$/.test(token)||Number(req.headers.get("content-length")||0)>4096)return new Response(null,{status:400,headers});
 try{
  const raw=await req.arrayBuffer();if(raw.byteLength>4096)return new Response(null,{status:413,headers});
  const data=await new Response(raw,{headers:{"Content-Type":req.headers.get("content-type")||""}}).formData();
  if(data.get("List-Unsubscribe")!=="One-Click")return new Response(null,{status:400,headers});
  return new Response(null,{status:await unsubscribeNewsletter(token)?204:400,headers});
 }catch{return new Response(null,{status:503,headers});}
}
export function GET(){return new Response("Use the unsubscribe link in the email body.",{status:405,headers:{...headers,Allow:"POST"}});}
