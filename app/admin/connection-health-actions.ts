"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {verifyGoogleConnection} from "@/lib/creative-connection-health";
export async function checkGoogleIntegration(f:FormData){
 if(!await communicationStaff())redirect("/admin?error=forbidden");
 const id=String(f.get("id")||"");
 if(id!=="ga4"&&id!=="search-console")redirect("/admin?section=communication&view=connections");
 let saved=true;try{await verifyGoogleConnection(id);}catch{saved=false;}
 revalidatePath("/admin");
 redirect("/admin?section=communication&view=connections"+(saved?"":"&error=marketing&notification="+randomUUID())+"#connection-"+id);
}
