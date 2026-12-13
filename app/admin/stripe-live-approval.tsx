import "server-only";
import {financeStaff,financeTotals,type JobFinance} from "@/lib/creative-finance";
import {liveStripeConfig} from "@/lib/creative-stripe-live-config";
import {liveCustomerConfig} from "@/lib/creative-stripe-live-customer";
import {gbp} from "@/lib/customer-projects";
import {approveStripeLiveBilling,closeStripeLiveBilling} from "./stripe-live-actions";
export async function StripeLiveApproval({f,closed}:{f:JobFinance;closed:boolean}){
 const staff=await financeStaff();if(staff?.role!=="owner"||f._id===process.env.CREATIVE_STRIPE_CUSTOMER_PILOT_QUOTE_ID)return null;
 if(f.stripeLiveLock){
  const audit=f.stripeLiveClosureHistory?.at(-1);
  if(closed)return <p className="overview-note">Commercial job closed. Stripe financial history remains protected for receipts and future refunds.{audit?" Closure reason: "+audit.reason:""}</p>;
  if(!liveStripeConfig())return <p className="overview-note">Commercial closure controls are unavailable while live intake is disabled.</p>;
  const complete=financeTotals(f).balance===0&&!f.stripeLiveReservation,withdraw=!f.stripeLiveReservation&&!f.entries.some(e=>e.kind!=="expense")&&!f.stripeLiveSettled?.length&&!f.stripeLiveExpired?.length&&!f.stripeLiveMail?.length;
  return <details><summary>Commercial job closure / unused approval</summary><p>Completion requires all tasks done, verified full payment and no unresolved events. Payment records remain locked after completion. Unused approval withdrawal requires no checkout or payment history.</p>{!complete&&!withdraw?<p>Not eligible for closure or withdrawal. Review the payment history.</p>:<form action={closeStripeLiveBilling} className="staff-form"><input type="hidden" name="jobId" value={f._id}/><input type="hidden" name="revision" value={f.revision}/><label>Action<select name="mode">{complete&&<option value="complete">Complete fully paid job</option>}{withdraw&&<option value="withdraw">Withdraw unused payment approval</option>}</select></label><label>Reason<textarea name="reason" required minLength={10} maxLength={500}/></label><label><span><input type="checkbox" name="confirmed" required style={{width:"auto"}}/> I have reviewed the job, delivery and payment history and confirm this action.</span></label><button className="action">Confirm reviewed action</button></form>}</details>;
 }
 if(!liveCustomerConfig()||closed||f.entries.some(e=>e.kind!=="expense"))return null;
 return <details><summary>Authorise commercial card payments</summary><form action={approveStripeLiveBilling} className="staff-form"><input type="hidden" name="jobId" value={f._id}/><input type="hidden" name="revision" value={f.revision}/><input type="hidden" name="total" value={f.totalPence}/><p>Agreed value {gbp(f.totalPence)} · Deposit {gbp(f.depositPence)}. Approval locks billing terms and job closure until reviewed settlement. No charge occurs at approval.</p><label><span><input type="checkbox" required name="confirmed" style={{width:"auto"}}/> I have verified the final price, tax, delivery, customer terms and payment arrangement and approve genuine card payments.</span></label><button className="action">Approve commercial billing</button></form></details>;
}
