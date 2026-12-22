import Link from "next/link";
import {redirect} from "next/navigation";
import {communicationStaff} from "@/lib/creative-communication";
import {connectionDefinitions,connectionRegister,setupStates} from "@/lib/creative-marketing";
import {metaStatus} from "@/lib/creative-meta";
import {facebookStatus} from "@/lib/creative-facebook";
import {youtubeStatus} from "@/lib/creative-youtube";
import {linkedinStatus,linkedinTestEnabled} from "@/lib/creative-linkedin";
import {pinterestStatus,pinterestTrialEnabled} from "@/lib/creative-pinterest";
import {mailboxAccounts} from "@/lib/creative-mailbox-config";
import {newsletterReadiness} from "@/lib/newsletter-consent";
import {campaignDeliveryEnabled,campaignManualLiveEnabled} from "@/lib/marketing-campaign-delivery";
import {marketingWebhookConfigured} from "@/lib/marketing-webhook-verification";
import {campaignTests} from "@/lib/marketing-test-delivery";
import {googleConnectionChecks} from "@/lib/creative-connection-health";
import {googleAnalyticsHelp} from "@/lib/google-reporting";
import {saveConnectionProgress} from "./marketing-actions";
import {checkGoogleIntegration,checkMailIntegration} from "./connection-health-actions";
import {bingConfigured,bingStatus,bingReason} from "@/lib/creative-bing";
import {groqConnection,groqReason} from "@/lib/creative-groq-connection";
import {twilioStatus} from "@/lib/creative-twilio";
import {TwilioControls} from "./twilio-controls";
import {GroqCheckForm} from "./groq-check-form";
import {BingCheckForm} from "./bing-check-form";
import {IndexNowConnection} from "./indexnow-connection";
import {ConnectionCheckButton} from "./connection-check-button";
import {mailboxConnectionChecks} from "@/lib/creative-mail-connection-evidence";
import {FacebookConnection} from "./facebook-connection";
import {InstagramConnection} from "./instagram-connection";
import {YouTubeConnection} from "./youtube-connection";
import {LinkedInConnection} from "./linkedin-connection";
import {PinterestConnection} from "./pinterest-connection";
import {SocialBrandIcon} from "./social-brand-icon";
import {AdminIcon} from "./admin-icon";
import styles from "./connection-centre.module.css";
const root="/admin?section=communication";
const reportedLabels:Record<string,string>={"not-started":"Not started","account-created":"Account created (reported)","ready-to-configure":"Ready to configure (reported)"};
type Tone="verified"|"configured"|"attention"|"manual"|"setup"|"pending";
type Summary={tone:Tone;label:string;detail:string;date?:Date;lastSuccess?:Date};
type SocialState={enabled?:boolean;ready:boolean;unavailable?:boolean;record:{status:string;checkedAt:Date}|null};
const format=(d:Date)=>d.toLocaleString("en-GB",{timeZone:"Europe/London",dateStyle:"medium",timeStyle:"short"});
function socialSummary(s:SocialState,readOnly=false):Summary{
 if(s.unavailable)return {tone:"attention",label:"Status unavailable",detail:"Connection records could not be loaded."};
 if(s.enabled===false)return {tone:"pending",label:"Approval / activation pending",detail:"OAuth is disabled locally. Confirm provider approval before activation."};
 if(!s.ready)return {tone:"setup",label:"Configuration required",detail:"Required secure server configuration is incomplete."};
 if(!s.record)return {tone:"configured",label:"Ready to connect",detail:"Server configuration is present; complete authorisation."};
 if(s.record.status==="expired")return {tone:"attention",label:"Access expired",detail:"Reconnect to restore access.",date:s.record.checkedAt};
 if(s.record.status!=="verified")return {tone:"attention",label:"Verification unsuccessful",detail:"Use the existing verification controls to check again.",date:s.record.checkedAt};
 return {tone:"verified",label:readOnly?"Connected · read-only":"Connected · last verified",detail:readOnly?"Read access only; publishing is not enabled.":"Provider access was verified at the recorded time.",date:s.record.checkedAt};
}
const destinations:Record<string,{href:string;label:string}>={
 groq:{href:"/admin?section=assistant#hannah-ai-draft",label:"Open Hannah AI"},
 bing:{href:root+"&view=seo&kind=bing",label:"Bing search dashboard"},
 facebook:{href:root+"&view=social&kind=compose-facebook#post-editor",label:"Create Facebook post"},instagram:{href:root+"&view=social&kind=compose-instagram#post-editor",label:"Create Instagram post"},youtube:{href:root+"&view=social&kind=youtube-library",label:"Video library"},linkedin:{href:root+"&view=social&kind=compose-linkedin#post-editor",label:"Create LinkedIn post"},pinterest:{href:root+"&view=social&kind=compose-pinterest#post-editor",label:"Prepare Pin"},tiktok:{href:root+"&view=social&kind=compose-tiktok#post-editor",label:"Prepare video"},"google-business":{href:root+"&view=social&kind=compose-google-business#post-editor",label:"Prepare local update"},"search-console":{href:root+"&view=seo&kind=search-console",label:"Search performance"},ga4:{href:root+"&view=seo&kind=google-analytics",label:"Analytics dashboard"},"sales-email":{href:root+"&view=inbox&kind=mailbox",label:"Open email inbox"},newsletter:{href:root+"&view=campaigns",label:"Open email campaigns"},sms:{href:root+"&view=campaigns&kind=sms",label:"Open SMS workspace"}
};
export async function ConnectionManager(){
 if(!await communicationStaff())redirect("/admin?error=forbidden");
 const [ig,fb,yt,li,pin,sandbox,legacy,google,delivery,mailChecks,bing,groq,twilio]=await Promise.all([
 metaStatus(),facebookStatus(),youtubeStatus(),linkedinStatus(),pinterestStatus(),pinterestStatus(true),
 (await connectionRegister()).find({}).toArray().catch(()=>null),
 googleConnectionChecks().catch(()=>null),
 campaignTests().then(c=>c.findOne({"events.delivered":{$type:"date"}},{projection:{_id:0,"events.delivered":1},sort:{"events.delivered":-1}})).catch(()=>undefined),
 mailboxConnectionChecks().catch(()=>null),bingStatus().catch(()=>undefined),groqConnection().catch(()=>null),twilioStatus().catch(()=>null)
 ]);
 const map=new Map((legacy||[]).map(r=>[r._id,r]));
 const mail=mailboxAccounts(),readyMail=mail.filter(m=>m.configured).length,sendMail=mail.filter(m=>m.sending).length;
 const mailState=(key:string,protocol:"imap"|"smtp",enabled:boolean)=>{const r=mailChecks?.find(v=>v.account===key&&v.protocol===protocol);return !enabled?{tone:"setup" as Tone,label:protocol==="imap"?"Not configured":"Disabled",record:undefined}:!mailChecks?{tone:"attention" as Tone,label:"Status unavailable",record:undefined}:r?.status==="verified"?{tone:"verified" as Tone,label:"Connected · last verified",record:r}:r?{tone:"attention" as Tone,label:"Last check unsuccessful",record:r}:{tone:"configured" as Tone,label:"Configured · check access",record:undefined};};
 const enabledMail=mail.flatMap(m=>[mailState(m.key,"imap",m.configured),mailState(m.key,"smtp",m.sending)]).filter(s=>s.tone!=="setup"),verifiedMail=enabledMail.filter(s=>s.tone==="verified").length,mailIssue=enabledMail.some(s=>s.tone==="attention");
 const n=newsletterReadiness(),campaignReady=campaignDeliveryEnabled(),webhook=marketingWebhookConfigured(),delivered=delivery?.events?.delivered;
 const summaries:Record<string,Summary>={
 groq:!groq?{tone:"attention",label:"Status unavailable",detail:"Connection evidence could not be loaded."}:!groq.configured?{tone:"setup",label:"Configuration required",detail:"Set the three secure production variables and redeploy."}:groq.unavailable?{tone:"attention",label:"Status unavailable",detail:"Configuration present; verification evidence unavailable."}:groq.record?.status==="verified"?{tone:"verified",label:"Connected · last verified",detail:"Model "+groq.model+" returned usable text on this deployment.",date:groq.record.checkedAt,lastSuccess:groq.record.lastSuccessAt}:groq.record?.status==="failed"?{tone:"attention",label:"Verification unsuccessful",detail:groqReason(groq.record.reason),date:groq.record.checkedAt,lastSuccess:groq.record.lastSuccessAt}:{tone:"configured",label:"Configured · test connection",detail:"Model "+groq.model+" is configured. A successful provider response is not yet recorded for this deployment."},
 facebook:socialSummary(fb),instagram:socialSummary(ig),youtube:socialSummary(yt),linkedin:li.enabled&&li.ready&&li.record?.status==="verified"&&li.record.publishGranted&&linkedinTestEnabled()?{...socialSummary(li,true),label:"Connected · Development testing",detail:"Owner-only text or single-image publishing tests available. Routine and scheduled publishing are disabled."}:socialSummary(li,true),pinterest:pin.enabled&&pin.ready&&pin.record?.status==="verified"&&sandbox.record?.status==="verified"&&sandbox.record.trialWriteGranted&&pinterestTrialEnabled()?{...socialSummary(pin,true),label:"Connected · Trial testing",detail:"Live read access and owner-only Sandbox testing. Public API publishing is disabled."}:socialSummary(pin,true),
 tiktok:{tone:"manual",label:"Manual publishing",detail:"@zipruscreative · Prepare videos and record the published link. No API connection."},
 "google-business":{tone:"manual",label:"Manual publishing · API pending",detail:"Business profile set up (reported). Prepare updates here; provider eligibility has not been rechecked."},
 "sales-email":{tone:mailIssue?"attention":verifiedMail?"verified":enabledMail.length?"configured":"setup",label:mailIssue?"Mailbox check needs attention":verifiedMail?(verifiedMail===enabledMail.length?"Connected · enabled services verified":"Partially verified") :enabledMail.length?"Configured · check access":"Mailbox configuration required",detail:readyMail+" of "+mail.length+" incoming configured · "+sendMail+" of "+mail.length+" outgoing enabled · "+verifiedMail+" of "+enabledMail.length+" enabled connections last verified."},
 newsletter:{tone:campaignReady?(delivered&&webhook?"verified":"configured"):"attention",label:campaignReady?(delivered&&webhook?"Signed test delivery recorded":"Delivery configured"):"Delivery checks / configuration required",detail:"Subscription verification "+(n.verificationReady?"configured":"not ready")+" · Campaign sending "+(campaignReady?"enabled":"disabled")+" · Webhook "+(webhook?"configured":"not configured")+".",lastSuccess:delivered},
 bing:!bingConfigured()?{tone:"setup",label:"API configuration required",detail:"Website registered and sitemap submitted. Add the secure Webmaster API key."}:bing===undefined?{tone:"attention",label:"Status unavailable",detail:"Verification record could not be loaded."}:bing?.status==="verified"?{tone:"verified",label:"Connected · last verified",detail:"Bing returned the verified official website property. Report availability is shown separately.",date:bing.checkedAt,lastSuccess:bing.lastSuccessAt}:bing?.status==="unavailable"?{tone:"attention",label:"Connection needs attention",detail:bingReason(bing.reason),date:bing.checkedAt,lastSuccess:bing.lastSuccessAt}:{tone:"configured",label:"API configured · check access",detail:"Verify access to the official website and retrieve the initial reports."},
 whatsapp:{tone:"setup",label:"Setup required",detail:"No live WhatsApp connection in this workspace. A separate business number and Meta authorisation are required."},
 sms:!twilio||twilio.unavailable?{tone:"attention",label:"Status unavailable",detail:"Twilio connection evidence unavailable."}:!twilio.configured?{tone:"setup",label:"Configuration required",detail:"Add secure Twilio account and SMS sender variables in Vercel."}:twilio.record?.status==="verified"?{tone:"verified",label:"Sender verified · test only",detail:"Twilio owned SMS-capable sender verified. Customer sending remains disabled.",date:twilio.record.checkedAt}:twilio.record?.status==="failed"?{tone:"attention",label:"Verification unsuccessful",detail:twilio.record.reason,date:twilio.record.checkedAt}:{tone:"configured",label:"Configured · check access",detail:"Verify the sender before enabling a controlled test."}
 };
 for(const id of ["ga4","search-console"] as const){
  const r=google?.find(x=>x._id===id);
  summaries[id]=!google?{tone:"attention",label:"Check records unavailable",detail:"Open the reporting dashboard to verify access."}:!r?{tone:"configured",label:"Reporting implemented · check access",detail:"The read-only reporting module already exists. Run a connection check to record the current result."}:r.status==="verified"?{tone:"verified",label:r.partial?"Connected · partial reporting":"Connected · last verified",detail:r.partial?"Google returned some reports; others were unavailable.":"Google returned a report successfully.",date:r.checkedAt,lastSuccess:r.lastSuccessAt}:{tone:"attention",label:"Reporting unavailable",detail:r.reason&&r.reason in googleAnalyticsHelp?googleAnalyticsHelp[r.reason as keyof typeof googleAnalyticsHelp]:"Open the reporting dashboard for diagnostics.",date:r.checkedAt,lastSuccess:r.lastSuccessAt};
 }
 const groups=[...new Set(connectionDefinitions.map(c=>c.group))],totals=[{tone:"verified",label:"Connected / verified"},{tone:"pending",label:"Awaiting approval"},{tone:"configured",label:"Configured / check access"},{tone:"attention",label:"Needs attention"},{tone:"manual",label:"Manual mode"},{tone:"setup",label:"Setup required"}] as const;
 return <div className={styles.centre}><div className={styles.heading}><div><h2>Integrations &amp; Connections</h2><p>Manage service access, check connectivity and open the tools you already use.</p></div><Link prefetch={false} className="action secondary" href={root+"&view=connections"}>Reload status</Link></div>
 <div className={styles.totals}>{totals.map(t=><div key={t.tone} className={styles.total}><span className={styles.dot} data-tone={t.tone}/><strong>{connectionDefinitions.filter(c=>summaries[c.id]?.tone===t.tone).length}</strong><small>{t.label}</small></div>)}</div>
 <p className={styles.note}>Statuses distinguish stored verification results, configuration, and manual workflows. They are not continuous monitoring. Successful inbox loads, outgoing checks and accepted sends update mailbox evidence automatically. Google reporting visits record access results. Checks do not send test emails. No credentials are displayed or changed here.</p>
 {groups.map(g=><section key={g} className={styles.group}><h3>{g}</h3><div className={styles.cards}>{connectionDefinitions.filter(c=>c.group===g).map(c=>{const s=summaries[c.id]||{tone:"setup" as const,label:"Setup required",detail:c.setup},r=map.get(c.id),dest=destinations[c.id],social=["facebook","instagram","youtube","linkedin","pinterest","tiktok","google-business"].includes(c.id),legacyOnly=["whatsapp","sms","google-business"].includes(c.id);
 return <article key={c.id} id={"connection-"+c.id} className={styles.card}><div className={styles.cardHead}><span className={styles.mark}>{social?<SocialBrandIcon platform={c.id} size={29}/>:<AdminIcon kind={g==="AI & automation"?"sparkles":g==="Search & analytics"?"chart":"mail"}/>}</span><div><h4>{c.name==="Sales email"?"Business email":c.name==="Newsletter delivery"?"Newsletter · Resend":c.name}</h4><span className={styles.status} data-tone={s.tone}><i/>{s.label}</span></div></div><p>{s.detail}</p>{s.date&&<small>Last checked: {format(s.date)} UK</small>}{s.lastSuccess&&<small>Last successful {c.id==="newsletter"?"signed delivery test":c.id==="groq"?"AI response":"report"}: {format(s.lastSuccess)} UK</small>}
 {c.id==="sales-email"&&<div className={styles.mail}>{mail.map(m=><div key={m.key}><strong>{m.address}</strong>{(["imap","smtp"] as const).map(protocol=>{const state=mailState(m.key,protocol,protocol==="imap"?m.configured:m.sending);return <section key={protocol}><span className={styles.status} data-tone={state.tone}><i/>{protocol==="imap"?"Incoming":"Outgoing"}: {state.label}</span>{state.record&&<small>Last checked: {format(state.record.checkedAt)} UK{state.record.status!=="verified"&&state.record.lastSuccessAt?" · Last successful: "+format(state.record.lastSuccessAt)+" UK":""}</small>}</section>})}{(m.configured||m.sending)&&<form action={checkMailIntegration}><input type="hidden" name="account" value={m.key}/><ConnectionCheckButton label="Check mailbox connection"/></form>}</div>)}</div>}
 {c.id==="groq"&&groq?.configured&&<GroqCheckForm/>}{c.id==="sms"&&twilio?.owner&&twilio.configured&&<TwilioControls mode="check"/>}
 {c.id==="bing"&&<>{bingConfigured()&&<BingCheckForm/>}<IndexNowConnection/></>}
 {c.id==="newsletter"&&<small>{campaignManualLiveEnabled()?"Manual live campaign delivery enabled.":"Manual live campaign delivery not enabled."}{delivery===undefined?" Test history unavailable.":!delivered?" No signed delivered test found.":""}</small>}
 <div className={styles.actions}>{dest&&<Link prefetch={false} className="action secondary" href={dest.href}>{dest.label} →</Link>}{(c.id==="ga4"||c.id==="search-console")&&<form action={checkGoogleIntegration}><input type="hidden" name="id" value={c.id}/><ConnectionCheckButton label="Check access"/></form>}{c.url&&<a className="sales-open-link" href={c.id==="tiktok"?"https://www.tiktok.com/@zipruscreative":c.url} target="_blank" rel="noopener noreferrer">Open platform ↗</a>}</div>
 {["facebook","instagram","youtube","linkedin","pinterest"].includes(c.id)&&<details className={styles.details}><summary>Connection settings &amp; verification</summary>{c.id==="facebook"&&<FacebookConnection/>}{c.id==="instagram"&&<InstagramConnection/>}{c.id==="youtube"&&<YouTubeConnection/>}{c.id==="linkedin"&&<LinkedInConnection/>}{c.id==="pinterest"&&<PinterestConnection/>}</details>}
 {legacyOnly&&<details className={styles.details}><summary>Setup notes (manual)</summary><p>{c.setup}</p>{legacy===null?<small>Saved setup notes unavailable.</small>:<form action={saveConnectionProgress} className="connection-progress-form"><input type="hidden" name="id" value={c.id}/><input type="hidden" name="revision" value={r?.revision||0}/><label>Reported progress<select name="status" defaultValue={r?.status||"not-started"}>{setupStates.map(v=><option key={v} value={v}>{reportedLabels[v]}</option>)}</select></label><button type="submit" className="action secondary">Save setup note</button></form>}{r&&<small>Updated {format(r.updatedAt)} UK. This does not verify a connection.</small>}</details>}
 </article>})}</div></section>)}</div>;
}
