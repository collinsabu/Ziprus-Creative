"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {beginPinterest,checkPinterest,removePinterest,pinterestReturn} from "@/lib/creative-pinterest";
export async function pinterestConnect(){let url:string;try{url=await beginPinterest();}catch{redirect(pinterestReturn+"&error=pinterest-connect");}redirect(url);}
export async function pinterestVerify(){let ok=false;try{await checkPinterest();ok=true;}catch{}revalidatePath("/admin");redirect(pinterestReturn+(ok?"&notice=pinterest-verified":"&error=pinterest-connect"));}
export async function pinterestDisconnect(f:FormData){let ok=false;try{if(f.get("confirmed")==="on"){await removePinterest();ok=true;}}catch{}revalidatePath("/admin");redirect(pinterestReturn+(ok?"&notice=pinterest-disconnected":"&error=pinterest-connect"));}
