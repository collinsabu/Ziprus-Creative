import Link from "next/link";
import {pinterestCallback,pinterestIssues,pinterestOwner,pinterestStatus} from "@/lib/creative-pinterest";
import {pinterestConnect,pinterestDisconnect,pinterestVerify} from "./pinterest-actions";
export async function PinterestConnection(){
 const [s,owner]=await Promise.all([pinterestStatus(),pinterestOwner()]);const r=s.record;
 return <section className="connection-progress-form"><strong>Pinterest · read-only connection test</strong><small>{!s.enabled?"Awaiting Trial access / owner activation":!s.ready?"Secure configuration incomplete":s.unavailable?"Connection status unavailable":!r?"Not connected":r.status==="expired"?"Access expired — reconnect":r.status==="verified"?"Account and board access last verified":"Verification unsuccessful — reconnect"}</small>
 <p className="overview-note">Website claimed and Trial access application submitted 11 December 2026. No live publishing, analytics import or AI access is enabled. Confirm provider approval before enabling OAuth.</p>
 {r&&<><small>Account: {r.username}</small><small>Last checked: {r.checkedAt.toLocaleString("en-GB",{timeZone:"Europe/London"})} UK time</small><small>Expires: {r.expiresAt.toLocaleString("en-GB",{timeZone:"Europe/London"})}</small></>}
 {owner&&<><small style={{overflowWrap:"anywhere"}}>Redirect URL: {pinterestCallback}</small>{pinterestIssues().length>0&&<details><summary>Required server configuration</summary><ul>{pinterestIssues().map(name=><li key={name}><code>{name}</code></li>)}</ul><small>Configure credentials in Vercel only.</small></details>}
 {s.ready&&<form action={pinterestConnect}><button className="action" type="submit">{r?"Reconnect Pinterest":"Connect Pinterest"}</button></form>}{s.ready&&r&&r.status!=="expired"&&<form action={pinterestVerify}><button className="action secondary" type="submit">Verify account and boards</button></form>}
 <details><summary>Disconnect locally</summary><form action={pinterestDisconnect}><label><span><input name="confirmed" type="checkbox" required/> Remove local credentials; revoke access separately on Pinterest.</span></label><button className="action secondary" type="submit">Disconnect locally</button></form></details></>}
 <a href="https://developers.pinterest.com/apps/" className="sales-open-link" target="_blank" rel="noopener noreferrer">Pinterest developer portal ↗</a><Link className="action secondary" href="/admin?section=communication&view=social&kind=compose-pinterest#post-editor">Prepare a Pin</Link></section>;
}
