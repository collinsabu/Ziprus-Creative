"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {refreshSmartAlerts,acknowledgeSmartAlert} from "@/lib/hannah-smart-alerts";
import {alertsRoot} from "@/lib/hannah-alert-types";
function finish(status:string){revalidatePath("/admin");redirect(alertsRoot+"&status="+status);}
export async function generateSmartAlerts(_f:FormData){const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");let status="failed";try{if(!await throttle("hannah-alert-check:"+staff._id))throw Error("limit");status=(await refreshSmartAlerts()).status;}catch{}finish(status);}
export async function acknowledgeAlert(f:FormData){const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");let status="failed";try{const day=String(f.get("day")||""),key=String(f.get("key")||""),hash=String(f.get("fingerprint")||"");if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!(/^[a-z-]{1,40}$/).test(key)||!(/^[a-f0-9]{64}$/).test(hash)||!await throttle("hannah-alert-read:"+staff._id))throw Error("invalid");await acknowledgeSmartAlert(day,key,hash);status="acknowledged";}catch{}finish(status);}
