import "server-only";
export function liveStripeConfig(){
 const key=process.env.CREATIVE_STRIPE_LIVE_SECRET_KEY?.trim()||"",accountId=process.env.CREATIVE_STRIPE_LIVE_ACCOUNT_ID||"",secret=process.env.CREATIVE_STRIPE_LIVE_WEBHOOK_SECRET?.trim()||"";
 if(process.env.VERCEL_ENV!=="production"||process.env.CREATIVE_STRIPE_LIVE_WEBHOOK_INTAKE_ENABLED!=="true"||!/^(sk|rk)_live_[A-Za-z0-9_]+$/.test(key)||!/^acct_[A-Za-z0-9]+$/.test(accountId)||!/^whsec_[A-Za-z0-9_]+$/.test(secret)||secret===(process.env.STRIPE_WEBHOOK_SECRET||"").trim())return null;
 return {key,accountId,secret};
}
