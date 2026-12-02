import {mediaUrl} from "@/lib/brand-media";
export const runtime="nodejs";
export async function GET(){
 const url=mediaUrl("logo");
 if(!url)return new Response(null,{status:404});
 try{
  const upstream=await fetch(url,{next:{revalidate:300},signal:AbortSignal.timeout(8000)});
  const type=upstream.headers.get("content-type")||"";
  if(!upstream.ok||!/^image\/(png|jpeg|webp|avif)(;|$)/i.test(type))return new Response(null,{status:404});
  const bytes=await upstream.arrayBuffer();
  if(bytes.byteLength>4000000)return new Response(null,{status:413});
  return new Response(bytes,{headers:{"Content-Type":type,"Cache-Control":"public, max-age=300, stale-while-revalidate=600","X-Content-Type-Options":"nosniff"}});
 }catch{return new Response(null,{status:503});}
}
