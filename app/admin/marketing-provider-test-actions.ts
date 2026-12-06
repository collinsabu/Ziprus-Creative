"use server";
import {communicationStaff} from "@/lib/creative-communication";
import {throttle} from "@/lib/cms-auth";
import {providerTestKind,sendProviderTest} from "@/lib/marketing-provider-tests";
import {revalidatePath} from "next/cache";
export type ProviderTestResult={status:"idle"|"accepted"|"existing"|"uncertain"|"invalid"|"disabled"|"forbidden"|"limited"|"unavailable"};
export async function requestProviderTest(_previous:ProviderTestResult,f:FormData):Promise<ProviderTestResult>{
 const staff=await communicationStaff();
 if(!staff||staff.role!=="owner")return {status:"forbidden"};
 const kind=providerTestKind(f.get("kind"));if(!kind||f.get("confirmed")!=="on")return {status:"invalid"};
 try{
 if(!await throttle("marketing-provider-test:"+staff._id)||!await throttle("marketing-provider-test-global"))return {status:"limited"};
 const status=await sendProviderTest(kind,staff._id);revalidatePath("/admin");return {status};
 }catch{return {status:"unavailable"};}
}
