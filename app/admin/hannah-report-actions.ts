"use server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {generateBusinessReport} from "@/lib/hannah-business-reports";
import {reportsRoot,type ReportKind} from "@/lib/hannah-report-types";
export async function generateReport(f:FormData){
 const staff=await communicationStaff();if(!staff)redirect("/admin?error=forbidden");
 const kind:ReportKind=f.get("kind")==="weekly"?"weekly":"daily";let status="failed";
 try{if(!await throttle("hannah-business-report:"+staff._id))throw Error("limit");status=(await generateBusinessReport(kind)).status;}catch{}
 revalidatePath("/admin");redirect(reportsRoot+"&category="+kind+"&status="+status);
}
