"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {metaReturn} from "@/lib/creative-meta";
import {beginFacebook,checkFacebook,removeFacebook} from "@/lib/creative-facebook";
export async function facebookConnect(){let url:string;try{url=await beginFacebook();}catch{redirect(metaReturn+"&error=facebook-meta");}redirect(url);}
export async function facebookVerify(){let ok=false;try{await checkFacebook();ok=true;}catch{}revalidatePath("/admin");redirect(metaReturn+(ok?"&notice=facebook-verified":"&error=facebook-meta"));}
export async function facebookDisconnect(f:FormData){let ok=false;try{if(f.get("confirmed")==="on"){await removeFacebook();ok=true;}}catch{}revalidatePath("/admin");redirect(metaReturn+(ok?"&notice=facebook-disconnected":"&error=facebook-meta"));}
