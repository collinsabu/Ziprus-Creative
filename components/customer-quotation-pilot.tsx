import {customerQuotePilotData} from "@/lib/creative-stripe-test";
import {beginQuotationPilot} from "@/app/account/project-actions";
import {gbp} from "@/lib/customer-projects";
export async function CustomerQuotationPilot({quoteId}:{quoteId:string}){
 // Do not query the pilot for ordinary quotations.
 if(process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_ENABLED!=="true"||quoteId!==process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID)return null;
 const data=await customerQuotePilotData(quoteId);if(!data)return null;
 const {plan,revision}=data;
 return <section className="customer-panel" aria-label="Internal payment pilot"><h4>Internal Stripe test · no real payment</h4><p>For the authorised test account only. Use Stripe test cards. Simulated payments do not change the quotation balance or create financial records.</p>{plan.state==="ready"||plan.state==="open"?<form action={beginQuotationPilot} className="customer-form"><input type="hidden" name="id" value={quoteId}/><input type="hidden" name="revision" value={revision}/><input type="hidden" name="mode" value={plan.mode}/><input type="hidden" name="amount" value={plan.amount}/><label className="customer-check"><input type="checkbox" name="confirm" required/> I understand this is a simulated checkout only.</label><button className="customer-primary">{plan.state==="open"?"Resume":"Test"} {plan.mode==="deposit"?"deposit":"remaining balance"} {gbp(plan.amount)}</button></form>:<p role="status">{plan.state==="complete"?"Test deposit and balance automatically confirmed.":plan.state==="waiting"?"Waiting for verified Stripe confirmation. Refresh this page after checkout.":"Pilot requires staff review. No new payment link will be created."}</p>}</section>;
}
