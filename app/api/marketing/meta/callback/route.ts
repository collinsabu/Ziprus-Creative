import {NextRequest,NextResponse} from "next/server";
import {finishMeta,metaCookie,metaReturn} from "@/lib/creative-meta";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 let ok=false;
 try{const p=request.nextUrl.searchParams;if(!p.has("error")&&p.getAll("state").length===1&&p.getAll("code").length===1){await finishMeta(p.get("state")||"",p.get("code")||"",request.cookies.get(metaCookie)?.value||"");ok=true;}}catch{}
 const res=NextResponse.redirect(metaReturn+(ok?"&notice=meta-connected":"&error=meta"),303);
 res.cookies.set(metaCookie,"",{httpOnly:true,secure:true,sameSite:"lax",path:"/api/marketing/meta/callback",maxAge:0});
 res.headers.set("Cache-Control","no-store");res.headers.set("Referrer-Policy","no-referrer");return res;
}
