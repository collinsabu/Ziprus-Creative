import {NextRequest,NextResponse} from "next/server";
import {finishPinterest,pinterestCookie,pinterestReturn} from "@/lib/creative-pinterest";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 let environment:string|undefined;try{const p=request.nextUrl.searchParams;if(!p.has("error")&&p.getAll("state").length===1&&p.getAll("code").length===1){environment=await finishPinterest(p.get("state")||"",p.get("code")||"",request.cookies.get(pinterestCookie)?.value||"");}}catch{}
 const res=NextResponse.redirect(pinterestReturn+(environment==="sandbox"?"&notice=pinterest-sandbox-verified":environment==="production"?"&notice=pinterest-connected":"&error=pinterest-connect"),303);
 res.cookies.set(pinterestCookie,"",{httpOnly:true,secure:true,sameSite:"lax",path:"/api/auth/pinterest/callback",maxAge:0});res.headers.set("Cache-Control","no-store");res.headers.set("Referrer-Policy","no-referrer");return res;
}
