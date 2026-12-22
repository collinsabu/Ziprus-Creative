import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
export const REVIEW_USER="linkedin-reviewer";
export const REVIEW_SESSION_SECONDS=60*60;
export type ReviewConfig={passwordDigest:string;signingKey:string;expiresAt:number};
const digest=(value:string)=>createHash("sha256").update(value).digest("hex");
function equalHex(a:string,b:string){return /^[a-f0-9]{64}$/.test(a)&&/^[a-f0-9]{64}$/.test(b)&&timingSafeEqual(Buffer.from(a,"hex"),Buffer.from(b,"hex"));}
export function reviewConfiguration(env:Record<string,string|undefined>,now=Date.now()):ReviewConfig|null{
 const passwordDigest=env.LINKEDIN_REVIEW_PASSWORD_SHA256||"",signingKey=env.LINKEDIN_REVIEW_SESSION_KEY||"",expiresAt=Date.parse(env.LINKEDIN_REVIEW_EXPIRES_AT||"");
 return env.LINKEDIN_REVIEW_ENABLED==="true"&&/^[a-f0-9]{64}$/.test(passwordDigest)&&/^[a-f0-9]{64}$/.test(signingKey)&&Number.isFinite(expiresAt)&&expiresAt>now?{passwordDigest,signingKey,expiresAt}:null;
}
export function verifyReviewPassword(config:ReviewConfig,user:string,password:string,now=Date.now()){
 return config.expiresAt>now&&user===REVIEW_USER&&password.length>=24&&password.length<=128&&equalHex(digest(password),config.passwordDigest);
}
const signature=(config:ReviewConfig,payload:string)=>createHmac("sha256",Buffer.from(config.signingKey,"hex")).update("ziprus-linkedin-review:v1:"+config.passwordDigest+":"+config.expiresAt+":"+payload).digest("hex");
export function makeReviewSession(config:ReviewConfig,now=Date.now()){
 if(config.expiresAt<=now)throw Error("review-expired");
 const expires=Math.min(config.expiresAt,now+REVIEW_SESSION_SECONDS*1000),payload=expires+"."+randomBytes(24).toString("hex");
 return payload+"."+signature(config,payload);
}
export function validReviewSession(config:ReviewConfig,token:string,now=Date.now()){
 if(token.length>160||config.expiresAt<=now)return false;
 const m=/^(\d{13})\.([a-f0-9]{48})\.([a-f0-9]{64})$/.exec(token);
 if(!m||Number(m[1])<=now||Number(m[1])>config.expiresAt||Number(m[1])>now+REVIEW_SESSION_SECONDS*1000)return false;
 return equalHex(signature(config,m[1]+"."+m[2]),m[3]);
}
