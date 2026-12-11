import Link from "next/link";
import {linkedinCallback,linkedinIssues,linkedinOwner,linkedinStatus} from "@/lib/creative-linkedin";
import {linkedinConnect,linkedinDisconnect,linkedinVerify} from "./linkedin-actions";
export async function LinkedInConnection(){
 const [s,owner]=await Promise.all([linkedinStatus(),linkedinOwner()]);const r=s.record;
 return <section className="connection-progress-form"><strong>LinkedIn · read-only connection test</strong><small>{!s.enabled?"Awaiting approval / owner activation":!s.ready?"Secure configuration incomplete":s.unavailable?"Connection status unavailable":!r?"Not connected":r.status==="expired"?"Access expired — reconnect":r.status==="verified"?"Company administrator access last verified":"Verification unsuccessful — reconnect"}</small>
 <p className="overview-note">Company and email verification completed; access form submitted 11 December 2026. Confirm approval in LinkedIn before activating OAuth. This connection does not enable publishing or analytics.</p>
 {r&&<><small>Organisation ID: {r.organizationId}</small><small>Last checked: {r.checkedAt.toLocaleString("en-GB",{timeZone:"Europe/London"})} UK time</small><small>Token expiry: {r.expiresAt.toLocaleString("en-GB",{timeZone:"Europe/London"})} UK time</small></>}
 {owner&&<><small style={{overflowWrap:"anywhere"}}>Redirect URL: {linkedinCallback}</small>{linkedinIssues().length>0&&<details><summary>Required server configuration</summary><ul>{linkedinIssues().map(name=><li key={name}><code>{name}</code></li>)}</ul><small>Set in Vercel only. No credential values are displayed.</small></details>}
 {s.ready&&<form action={linkedinConnect}><button className="action" type="submit">{r?"Reconnect LinkedIn":"Connect LinkedIn"}</button></form>}{s.ready&&r&&r.status!=="expired"&&<form action={linkedinVerify}><button className="action secondary" type="submit">Verify company access</button></form>}
 <details><summary>Disconnect locally</summary><form action={linkedinDisconnect}><label><span><input name="confirmed" type="checkbox" required/> Remove local credentials. Revoke access separately in LinkedIn.</span></label><button className="action secondary" type="submit">Disconnect locally</button></form></details></>}
 <a className="sales-open-link" href="https://developer.linkedin.com/" target="_blank" rel="noopener noreferrer">LinkedIn developer portal ↗</a><Link className="action secondary" href="/admin?section=communication&view=social&kind=compose-linkedin#post-editor">Prepare a LinkedIn post</Link></section>;
}
