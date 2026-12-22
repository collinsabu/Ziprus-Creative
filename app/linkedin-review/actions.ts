"use server";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {throttle} from "@/lib/cms-auth";
import {makeReviewSession,REVIEW_SESSION_SECONDS,verifyReviewPassword} from "@/lib/creative-linkedin-review-auth";
import {reviewConfig,REVIEW_PATH,REVIEW_COOKIE} from "@/lib/creative-linkedin-review";
export async function reviewerSignIn(form:FormData){
 const config=reviewConfig(),user=form.get("username"),password=form.get("password");
 let accepted=false;
 try{accepted=!!config&&typeof user==="string"&&typeof password==="string"&&user.length<=64&&password.length<=128&&await throttle("linkedin-review:login")&&verifyReviewPassword(config,user,password);}catch{}
 if(!accepted||!config)redirect(REVIEW_PATH+"?error=sign-in");
 const now=Date.now();if(config.expiresAt<=now)redirect(REVIEW_PATH+"?error=sign-in");
 (await cookies()).set(REVIEW_COOKIE,makeReviewSession(config,now),{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:REVIEW_PATH,maxAge:Math.max(1,Math.min(REVIEW_SESSION_SECONDS,Math.floor((config.expiresAt-now)/1000)))});
 redirect(REVIEW_PATH);
}
export async function reviewerSignOut(){
 (await cookies()).set(REVIEW_COOKIE,"",{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:REVIEW_PATH,maxAge:0});
 redirect(REVIEW_PATH);
}
