import Link from "next/link";
import {twilioStatus} from "@/lib/creative-twilio";
import {TwilioControls} from "./twilio-controls";
export async function TwilioPanel(){
 const s=await twilioStatus().catch(()=>null);
 if(!s)return <p role="status">Twilio status unavailable.</p>;
 return <section className="cms-media-card" id="twilio-test"><h2>Twilio · SMS connection &amp; testing</h2><p>{!s.configured?"Secure configuration required.":s.unavailable?"Connection evidence unavailable.":s.record?.status==="verified"?"SMS-capable sender verified.":s.record?.status==="failed"?"Connection check unsuccessful: "+s.record.reason:"Configured · run connection check."}</p>{s.configured&&<p className="overview-note">Sender {s.from} · Test recipient {s.to||"not configured"}. {s.record?"Last checked "+s.record.checkedAt.toLocaleString("en-GB",{timeZone:"Europe/London"})+" UK.":""}</p>}
 {s.owner&&s.configured&&<TwilioControls mode="check"/>}
 {s.owner&&s.testReady&&s.record?.status==="verified"&&<TwilioControls mode="send" recipient={s.to}/>}
 {s.latest&&<div><h3>Latest test</h3><p>Status: <strong>{s.latest.status}</strong> · ending {s.latest.recipientLast4} · {s.latest.updatedAt.toLocaleString("en-GB",{timeZone:"Europe/London"})} UK{s.latest.errorCode!==undefined?" · Twilio code "+s.latest.errorCode:""}</p>{s.owner&&s.latest.refreshable&&<TwilioControls mode="status"/>}</div>}
 <p className="overview-note">Owner-only tests, at most one attempt per UK day. Connection verification does not send SMS. Test sending is disabled by default. Custom message tests may require an upgraded Twilio account. No customer messages, inbound replies, marketing dispatch or scheduling yet. Check sender compliance and provider charges before activation.</p><Link href="/admin?section=communication&view=connections#connection-sms">Connection settings →</Link> · <a href="https://console.twilio.com/" target="_blank" rel="noopener noreferrer">Twilio Console ↗</a></section>;
}
