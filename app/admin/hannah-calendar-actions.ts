"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {refreshReminder,acknowledgeReminder} from "@/lib/hannah-calendar";
import {reminderRoot} from "@/lib/hannah-calendar-types";
function finish(status:string){revalidatePath("/admin");redirect(reminderRoot+"&status="+status);}
export async function generateReminder(_f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 let status="failed";try{if(!await throttle("hannah-reminder:"+staff._id))throw Error("limit");status=(await refreshReminder()).status;}catch{}finish(status);
}
export async function readReminder(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 let status="failed";try{const day=String(f.get("day")||""),hash=String(f.get("fingerprint")||"");if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!(/^[a-f0-9]{64}$/).test(hash)||!await throttle("hannah-reminder-read:"+staff._id))throw Error("invalid");await acknowledgeReminder(day,hash);status="acknowledged";}catch{}finish(status);
}
