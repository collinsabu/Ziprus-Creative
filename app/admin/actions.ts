"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { issueSession, SESSION_COOKIE, SESSION_SECONDS, validAdminToken } from "@/lib/cms-auth";
export async function login(form:FormData){
 const value=form.get("token");
 if(typeof value!=="string"||!validAdminToken(value))redirect("/admin?error=1");
 (await cookies()).set(SESSION_COOKIE,issueSession(),{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:"/",maxAge:SESSION_SECONDS});
 redirect("/admin");
}
export async function logout(){(await cookies()).delete(SESSION_COOKIE);redirect("/admin");}
