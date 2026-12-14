import "server-only";
import {financeStaff} from "@/lib/creative-finance";
import {liveStripeConfig} from "@/lib/creative-stripe-live-config";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
const reply=(body:Record<string,unknown>,status=200)=>Response.json(body,{status,headers});
// Owner-only diagnostic. No Stripe writes, customer data, ledger changes or credential output.
export async function GET(){
 try{
  const staff=await financeStaff();
  if(staff?.role!=="owner"||staff.mustChange)return reply({status:"not-found"},404);
  const c=liveStripeConfig();if(!c)return reply({status:"configuration-unavailable"},503);
  const r=await fetch("https://api.stripe.com/v1/account",{method:"GET",headers:{Authorization:"Bearer "+c.key},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
  if(!r.ok){await r.body?.cancel().catch(()=>{});return reply({status:r.status===401||r.status===403?"key-or-permission-rejected":"provider-unavailable"},502);}
  const a=await r.json();
  if(a?.object!=="account"||a.id!==c.accountId)return reply({status:"account-mismatch"},409);
  return reply({status:"connected",accountMatches:true,chargesEnabled:typeof a.charges_enabled==="boolean"?a.charges_enabled:null,payoutsEnabled:typeof a.payouts_enabled==="boolean"?a.payouts_enabled:null,detailsSubmitted:typeof a.details_submitted==="boolean"?a.details_submitted:null,ukAccount:typeof a.country==="string"?a.country==="GB":null,gbpDefault:typeof a.default_currency==="string"?a.default_currency==="gbp":null});
 }catch{return reply({status:"verification-unavailable"},503);}
}
