import "server-only";
import {cookies} from "next/headers";
import {reviewConfiguration,validReviewSession} from "@/lib/creative-linkedin-review-auth";
export const REVIEW_PATH="/linkedin-review";
export const REVIEW_COOKIE="zc_linkedin_review";
export function reviewConfig(){return reviewConfiguration(process.env);}
export async function isLinkedInReviewer(){
 const config=reviewConfig();
 if(!config)return false;
 return validReviewSession(config,(await cookies()).get(REVIEW_COOKIE)?.value||"");
}
