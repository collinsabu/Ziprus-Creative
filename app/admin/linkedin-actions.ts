"use server";
import {randomUUID} from "node:crypto";
import {validProjectId} from "@/lib/customer-projects";
import {publishLinkedInTextTest} from "@/lib/creative-linkedin-test";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {beginLinkedIn,checkLinkedIn,removeLinkedIn,purgeLinkedInStoredData,linkedinReturn} from "@/lib/creative-linkedin";
export async function linkedinConnect(){let url:string;try{url=await beginLinkedIn();}catch{redirect(linkedinReturn+"&error=linkedin-connect");}redirect(url);}
export async function linkedinVerify(){let ok=false;try{await checkLinkedIn();ok=true;}catch{}revalidatePath("/admin");redirect(linkedinReturn+(ok?"&notice=linkedin-verified":"&error=linkedin-connect"));}
export async function linkedinDisconnect(f:FormData){let ok=false;try{if(f.get("confirmed")==="on"){await removeLinkedIn();ok=true;}}catch{}revalidatePath("/admin");redirect(linkedinReturn+(ok?"&notice=linkedin-disconnected":"&error=linkedin-connect"));}

export async function linkedinPublishTest(f:FormData){
 const id=String(f.get("id")||"");
 if(!validProjectId(id))redirect("/admin?section=communication&view=social&error=linkedin-test-blocked");
 let result:"published"|"blocked"|"uncertain"="blocked";
 try{if(f.get("confirmed")==="on")result=await publishLinkedInTextTest(id,Number(f.get("revision")));}catch{result="uncertain";}
 revalidatePath("/admin");
 redirect("/admin?section=communication&view=social&item="+encodeURIComponent(id)+(result==="published"?"&notice=linkedin-test-published":result==="uncertain"?"&error=linkedin-test-uncertain":"&error=linkedin-test-blocked")+"&notification="+randomUUID()+"#sales-detail");
}

export async function linkedinPurgeData(f:FormData){
 let ok=false;try{if(f.get("confirmed")==="on"){await purgeLinkedInStoredData();ok=true;}}catch{}
 revalidatePath("/admin");redirect(linkedinReturn+(ok?"&notice=linkedin-data-purged":"&error=linkedin-data-purge"));
}
