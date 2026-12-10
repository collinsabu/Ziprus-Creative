import {NextRequest,NextResponse} from "next/server";
import {startYouTubeUpload,sendYouTubeChunk,youtubeOwner} from "@/lib/creative-youtube";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
const result=(data:object,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
async function allowed(r:NextRequest){return r.headers.get("origin")==="https://zipruscreative.co.uk"&&!!await youtubeOwner();}
export async function POST(r:NextRequest){try{if(!await allowed(r))return result({error:"Not authorised"},403);if(!r.headers.get("content-type")?.startsWith("application/json")||Number(r.headers.get("content-length"))>20000)return result({error:"Invalid request"},400);return result(await startYouTubeUpload(await r.json()));}catch{return result({error:"Upload could not start. Check consent, channel and video details."},400);}}
export async function PUT(r:NextRequest){try{if(!await allowed(r))return result({error:"Not authorised"},403);const length=Number(r.headers.get("content-length"));if(!Number.isSafeInteger(length)||length<=0||length>2*1024*1024||r.headers.get("content-type")!=="application/octet-stream")return result({error:"Invalid chunk"},400);const body=new Uint8Array(await r.arrayBuffer());if(body.length!==length)return result({error:"Invalid chunk"},400);return result(await sendYouTubeChunk(r.headers.get("x-upload-id")||"",Number(r.headers.get("x-upload-offset")),body));}catch{return result({error:"Upload not confirmed. Check YouTube Studio before trying again."},409);}}
