import {NextRequest,NextResponse} from "next/server";
import {finishLinkedIn,linkedinCookie,linkedinReturn} from "@/lib/creative-linkedin";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 let ok=false;try{const p=request.nextUrl.searchParams;if(!p.has("error")&&p.getAll("state").length===1&&p.getAll("code").length===1){await finishLinkedIn(p.get("state")||"",p.get("code")||"",request.cookies.get(linkedinCookie)?.value||"");ok=true;}}catch{}
 const res=NextResponse.redirect(linkedinReturn+(ok?"&notice=linkedin-connected":"&error=linkedin-connect"),303);
 res.cookies.set(linkedinCookie,"",{httpOnly:true,secure:true,sameSite:"lax",path:"/api/auth/linkedin/callback",maxAge:0});res.headers.set("Cache-Control","no-store");res.headers.set("Referrer-Policy","no-referrer");return res;
}
