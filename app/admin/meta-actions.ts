"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {beginMeta,checkMeta,removeMeta,metaOwner,metaReturn} from "@/lib/creative-meta";
export async function metaConnect(){let url:string;try{url=await beginMeta();}catch{redirect(metaReturn+"&error=meta");}redirect(url);}
export async function metaVerify(){let ok=false;try{await checkMeta();ok=true;}catch{}revalidatePath("/admin");redirect(metaReturn+(ok?"&notice=meta-verified":"&error=meta"));}
export async function metaDisconnect(f:FormData){let ok=false;try{if(await metaOwner()&&f.get("confirmed")==="on"){await removeMeta();ok=true;}}catch{}revalidatePath("/admin");redirect(metaReturn+(ok?"&notice=meta-disconnected":"&error=meta"));}
