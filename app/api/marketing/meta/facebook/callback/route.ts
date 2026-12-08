import {NextRequest,NextResponse} from "next/server";
import {metaReturn} from "@/lib/creative-meta";
import {finishFacebook,facebookCookie} from "@/lib/creative-facebook";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){let ok=false;try{const p=request.nextUrl.searchParams;if(!p.has("error")&&p.getAll("state").length===1&&p.getAll("code").length===1){await finishFacebook(p.get("state")||"",p.get("code")||"",request.cookies.get(facebookCookie)?.value||"");ok=true;}}catch{}const res=NextResponse.redirect(metaReturn+(ok?"&notice=facebook-connected":"&error=facebook-meta"),303);res.cookies.set(facebookCookie,"",{httpOnly:true,secure:true,sameSite:"lax",path:"/api/marketing/meta/facebook/callback",maxAge:0});res.headers.set("Cache-Control","no-store");res.headers.set("Referrer-Policy","no-referrer");return res;}
