"use server";
import {testPinterestDraft} from "@/lib/creative-pinterest-trial";
import {validProjectId} from "@/lib/customer-projects";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {beginPinterest,checkPinterest,removePinterest,pinterestReturn} from "@/lib/creative-pinterest";
export async function pinterestConnect(){let url:string;try{url=await beginPinterest();}catch{redirect(pinterestReturn+"&error=pinterest-connect");}redirect(url);}
export async function pinterestVerify(){let ok=false;try{await checkPinterest();ok=true;}catch{}revalidatePath("/admin");redirect(pinterestReturn+(ok?"&notice=pinterest-verified":"&error=pinterest-connect"));}
export async function pinterestDisconnect(f:FormData){let ok=false;try{if(f.get("confirmed")==="on"){await removePinterest();ok=true;}}catch{}revalidatePath("/admin");redirect(pinterestReturn+(ok?"&notice=pinterest-disconnected":"&error=pinterest-connect"));}

export async function pinterestTestPin(f:FormData){
 const id=String(f.get("id")||"");
 if(!validProjectId(id))redirect("/admin?section=communication&view=social&error=pinterest-test-blocked");
 let outcome="blocked";
 try{if(f.get("confirmed")==="on")outcome=await testPinterestDraft(id,Number(f.get("revision")),String(f.get("boardId")||""));}catch{}
 revalidatePath("/admin");
 redirect("/admin?section=communication&view=social&item="+encodeURIComponent(id)+(outcome==="accepted"?"&notice=pinterest-test-accepted":outcome==="uncertain"?"&error=pinterest-test-uncertain":"&error=pinterest-test-blocked")+"#sales-detail");
}
