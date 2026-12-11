"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {beginLinkedIn,checkLinkedIn,removeLinkedIn,linkedinReturn} from "@/lib/creative-linkedin";
export async function linkedinConnect(){let url:string;try{url=await beginLinkedIn();}catch{redirect(linkedinReturn+"&error=linkedin-connect");}redirect(url);}
export async function linkedinVerify(){let ok=false;try{await checkLinkedIn();ok=true;}catch{}revalidatePath("/admin");redirect(linkedinReturn+(ok?"&notice=linkedin-verified":"&error=linkedin-connect"));}
export async function linkedinDisconnect(f:FormData){let ok=false;try{if(f.get("confirmed")==="on"){await removeLinkedIn();ok=true;}}catch{}revalidatePath("/admin");redirect(linkedinReturn+(ok?"&notice=linkedin-disconnected":"&error=linkedin-connect"));}
