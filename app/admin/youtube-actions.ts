"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {beginYouTube,checkYouTube,removeYouTube,youtubeReturn} from "@/lib/creative-youtube";
export async function youtubeConnect(f:FormData){let url:string;try{url=await beginYouTube(f.get("upload")==="yes",f.get("replies")==="yes");}catch{redirect(youtubeReturn+"&error=youtube-connect");}redirect(url);}
export async function youtubeVerify(){let ok=false;try{await checkYouTube();ok=true;}catch{}revalidatePath("/admin");redirect(youtubeReturn+(ok?"&notice=youtube-verified":"&error=youtube-connect"));}
export async function youtubeDisconnect(f:FormData){let ok=false;try{if(f.get("confirmed")==="on"){await removeYouTube();ok=true;}}catch{}revalidatePath("/admin");redirect(youtubeReturn+(ok?"&notice=youtube-disconnected":"&error=youtube-connect"));}
