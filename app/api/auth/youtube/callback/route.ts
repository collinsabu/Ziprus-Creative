import {NextRequest,NextResponse} from "next/server";
import {finishYouTube,youtubeCookie,youtubeReturn} from "@/lib/creative-youtube";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){let ok=false;try{const p=request.nextUrl.searchParams;if(!p.has("error")&&p.getAll("state").length===1&&p.getAll("code").length===1){await finishYouTube(p.get("state")||"",p.get("code")||"",request.cookies.get(youtubeCookie)?.value||"");ok=true;}}catch{}const res=NextResponse.redirect(youtubeReturn+(ok?"&notice=youtube-connected":"&error=youtube-connect"),303);res.cookies.set(youtubeCookie,"",{httpOnly:true,secure:true,sameSite:"lax",path:"/api/auth/youtube/callback",maxAge:0});res.headers.set("Cache-Control","no-store");res.headers.set("Referrer-Policy","no-referrer");return res;}
