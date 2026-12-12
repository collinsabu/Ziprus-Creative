"use server";
import {revalidatePath} from "next/cache";
import {verifyGroq} from "@/lib/creative-groq-connection";
export async function checkGroq(_state:{ok:boolean;message:string},_form:FormData){
 try{const result=await verifyGroq();revalidatePath("/admin");return result;}catch{return {ok:false,message:"Connection check could not finish or save its verification result. Try again."};}
}
