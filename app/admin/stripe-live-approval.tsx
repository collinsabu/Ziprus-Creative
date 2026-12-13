import "server-only";
import {financeStaff,type JobFinance} from "@/lib/creative-finance";
import {liveCustomerConfig} from "@/lib/creative-stripe-live-customer";
import {gbp} from "@/lib/customer-projects";
import {approveStripeLiveBilling} from "./stripe-live-actions";
export async function StripeLiveApproval({f,closed}:{f:JobFinance;closed:boolean}){
 const staff=await financeStaff();if(staff?.role!=="owner"||!liveCustomerConfig()||closed||f.stripeLiveLock||f.entries.some(e=>e.kind!=="expense")||f._id===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID)return null;
 return <details><summary>Authorise commercial card payments</summary><form action={approveStripeLiveBilling} className="staff-form"><input type="hidden" name="jobId" value={f._id}/><input type="hidden" name="revision" value={f.revision}/><input type="hidden" name="total" value={f.totalPence}/><p>Agreed value {gbp(f.totalPence)} · Deposit {gbp(f.depositPence)}. Approval locks billing terms and job closure until reviewed settlement. No charge occurs at approval.</p><label><span><input type="checkbox" required name="confirmed" style={{width:"auto"}}/> I have verified the final price, tax, delivery, customer terms and payment arrangement and approve genuine card payments.</span></label><button className="action">Approve commercial billing</button></form></details>;
}
