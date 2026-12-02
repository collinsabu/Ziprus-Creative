import {confirmNewsletter,unsubscribeNewsletter} from "@/lib/newsletter-consent";
export const runtime="nodejs";
const headers={"Cache-Control":"no-store"};
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin||!req.headers.get("content-type")?.startsWith("application/json"))return Response.json({ok:false},{status:403,headers});
 if(Number(req.headers.get("content-length")||0)>1000)return Response.json({ok:false},{status:413,headers});
 try{const raw=await req.text();if(raw.length>1000)return Response.json({ok:false},{status:413,headers});const body=JSON.parse(raw);const token=typeof body?.token==="string"?body.token:"";const mode=body?.mode;
 if(mode!=="confirm"&&mode!=="unsubscribe")return Response.json({ok:false},{status:400,headers});
 const ok=mode==="confirm"?await confirmNewsletter(token):await unsubscribeNewsletter(token);
 return Response.json({ok},{status:ok?200:400,headers});
 }catch{return Response.json({ok:false},{status:503,headers});}
}
