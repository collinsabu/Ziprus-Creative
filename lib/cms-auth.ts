import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
export const SESSION_COOKIE="zc_admin_session";
export const SESSION_SECONDS=8*60*60;
function secret(){const s=process.env.CMS_ADMIN_TOKEN;return s && s.length>=32?s:null;}
export function adminConfigured(){return Boolean(secret());}
function equal(a:string,b:string){return timingSafeEqual(createHash("sha256").update(a).digest(),createHash("sha256").update(b).digest());}
export function validAdminToken(input:string){const s=secret();return Boolean(s && input.length<=256 && equal(s,input));}
function signature(payload:string,s:string){return createHmac("sha256",s).update("ziprus-cms-session-v1:"+payload).digest("base64url");}
export function issueSession(){const s=secret();if(!s)throw new Error("CMS not configured");const payload=String(Math.floor(Date.now()/1000)+SESSION_SECONDS)+"."+randomBytes(24).toString("base64url");return payload+"."+signature(payload,s);}
export async function isAdmin(){const s=secret();if(!s)return false;const value=(await cookies()).get(SESSION_COOKIE)?.value;if(!value||value.length>160)return false;const parts=value.split(".");if(parts.length!==3)return false;const [expires,nonce,mac]=parts;if(!/^\d{1,12}$/.test(expires)||!nonce||Number(expires)<=Date.now()/1000)return false;return equal(signature(expires+"."+nonce,s),mac);}
