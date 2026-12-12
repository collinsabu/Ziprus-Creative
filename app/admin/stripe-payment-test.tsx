import {paymentTestData} from "@/lib/creative-stripe-test";
import {gbp} from "@/lib/customer-projects";
import {financeTotals,type JobFinance} from "@/lib/creative-finance";
import {StripeTestForm} from "./stripe-test-form";
export async function StripePaymentTest({finance,cancelled=false}:{finance?:JobFinance;cancelled?:boolean}){
 const data=await paymentTestData(finance?._id||"").catch(()=>null),totals=finance?financeTotals(finance):null;
 if(!data)return <p role="status">Online payment test status unavailable.</p>;
 if(finance&&!data.ready)return null;
 return <details id={finance?"stripe-job-test":"stripe-test"} className="cms-media-card"><summary><strong>Secure online payments · Stripe test mode</strong></summary><p className="overview-note">Simulated GBP card payments only. Real charges and automatic finance entries are disabled. No customer details are sent when a test link is generated.</p>
 {!data.ready?<p>Connect a Stripe sandbox secret key and enable test mode in Vercel. <a href="https://dashboard.stripe.com/test/apikeys" target="_blank" rel="noopener noreferrer">Stripe test API keys ↗</a></p>:data.owner?<>{!finance?<StripeTestForm mode="demo" label="Create £1 test payment link"/>:!cancelled&&totals&&totals.balance>0?<>{totals.depositRemaining>=30&&<StripeTestForm mode="deposit" jobId={finance._id} revision={finance.revision} label={"Test deposit "+gbp(Math.min(totals.depositRemaining,totals.balance))}/>}<StripeTestForm mode="balance" jobId={finance._id} revision={finance.revision} label={"Test outstanding balance "+gbp(totals.balance)}/></>:<p>No eligible outstanding balance.</p>}</>:<p>Only the owner can create or refresh tests.</p>}
 {data.rows.map(r=><div key={r.id} style={{borderTop:"1px solid #dce6f0",padding:"12px 0"}}><strong>{gbp(r.amountPence)} · {r.mode} · {r.status}</strong><p className="overview-note">{r.updatedAt.toLocaleString("en-GB",{timeZone:"Europe/London"})} UK · simulated</p>{data.owner&&r.url&&<p><a className="action" href={r.url} target="_blank" rel="noopener noreferrer">Open Stripe test checkout ↗</a></p>}{data.owner&&r.refreshable&&<StripeTestForm mode="refresh" id={r.id} label="Verify test payment status"/>}</div>)}
 <p className="overview-note">Use Stripe's published test card 4242 4242 4242 4242, a future expiry and any three-digit CVC. Do not enter real card or customer information. <a href="https://docs.stripe.com/testing" target="_blank" rel="noopener noreferrer">Stripe test guidance ↗</a></p></details>;
}
