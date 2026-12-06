import {NextResponse} from "next/server";
import {campaignLinks,linkId,safeCampaignPath,trackingPath,brandedOrigin} from "@/lib/creative-marketing";
import {automatedRequest,recordLinkVisit} from "@/lib/campaign-link-stats";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"no-store, private","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"};
async function resolve(req:Request,code:string,count:boolean){
 const id=linkId(code);if(!id)return new Response("Link not found",{status:404,headers});
 try{const row=await (await campaignLinks()).findOne({_id:id});if(!row||!safeCampaignPath(row.destination))return new Response("Link not found",{status:404,headers});if(row.archived||row.disabled)return new Response("This campaign link is no longer active. Visit https://zipruscreative.co.uk",{status:410,headers});
 const dest=new URL(trackingPath(row),brandedOrigin);dest.searchParams.set("zc_campaign",code);
 if(count)try{await recordLinkVisit(id,automatedRequest(req.headers));}catch{console.error("Campaign visit counter unavailable");}
 return NextResponse.redirect(dest,{status:302,headers});
 }catch{return new Response("Link temporarily unavailable",{status:503,headers});}
}
export async function GET(req:Request,{params}:{params:Promise<{code:string}>}){return resolve(req,(await params).code,true);}
export async function HEAD(req:Request,{params}:{params:Promise<{code:string}>}){return resolve(req,(await params).code,false);}
