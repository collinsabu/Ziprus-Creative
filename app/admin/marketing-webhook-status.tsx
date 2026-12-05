import Link from "next/link";
import {communicationStaff} from "@/lib/creative-communication";
import {marketingWebhookConfigured} from "@/lib/marketing-webhook-verification";
import {campaignTests,campaignTestEnabled} from "@/lib/marketing-test-delivery";
import {deliveryEventNames} from "@/lib/marketing-delivery-events";
const fmt=(d:Date)=>new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/London"}).format(d);
export async function MarketingWebhookStatus(){
 if(!await communicationStaff())return null;
 try{
 const col=await campaignTests(),verified=await col.findOne({events:{$exists:true}},{projection:{_id:1}}),rows=await col.find({}).sort({createdAt:-1}).limit(10).toArray();
 return <section className="cms-media-card"><div className="catalogue-section-heading"><div><h2>Resend webhook verification</h2><p>{marketingWebhookConfigured()?"Signing secret configured.":"Signing secret missing or invalid format."} · {campaignTestEnabled()?"Internal test sending enabled.":"Internal test sending disabled."}</p></div><Link href="/admin?section=communication&view=campaigns">Open campaigns →</Link></div><p role="status">{verified?"Signed test delivery event recorded.":"No signed test delivery events recorded yet."}</p><p>Create a new campaign draft or use a saved revision and company mailbox not previously tested. Send one internal test; reopen this page to check the provider events. Older untagged tests cannot verify this connection.</p><h3>Recent internal tests</h3>{rows.length?rows.map(r=><article key={r._id} className="cms-media-card"><strong>{r.recipient} · revision {r.revision}</strong><p>Request: {r.state} · {fmt(r.createdAt)}</p>{r.providerId&&<small>Provider ID: {r.providerId}</small>}<p>Verified events: {deliveryEventNames.filter(e=>r.events?.[e]).length?deliveryEventNames.filter(e=>r.events?.[e]).map(e=><span key={e} style={{display:"block"}}>email.{e} · {fmt(r.events![e]!)}</span>):"None recorded"}</p></article>):<p>No recorded test attempts.</p>}<p className="overview-note">Signed events are matched to the exact test ID, recipient and stored provider ID. Test events never affect subscriber consent, suppression or campaign analytics. A verified test event establishes connectivity, not all live campaign paths.</p></section>;
 }catch{return <section className="cms-media-card"><h2>Resend webhook verification</h2><p role="alert">Test records unavailable.</p></section>;}
}
