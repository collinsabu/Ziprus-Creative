import {indexNowStatus} from "@/lib/creative-indexnow";
import {commercialOrigin} from "@/lib/commercial-search-config";
import {indexNowPath} from "@/lib/indexnow-config";
import {indexNowAction} from "./indexnow-actions";
import {ConnectionCheckButton} from "./connection-check-button";
const fmt=(d:Date)=>d.toLocaleString("en-GB",{timeZone:"Europe/London"});
export async function IndexNowConnection(){
 const r=await indexNowStatus().catch(()=>undefined);
 return <section className="connection-progress-form"><strong>IndexNow · URL change notifications</strong>
 <small>{r===undefined?"Status unavailable":r?.keyVerified?"Key file verified":r?.keyCheckedAt?"Key verification failed":"Key installed in code · check live access"}</small>
 {r?.keyCheckedAt&&<small>Last key check: {fmt(r.keyCheckedAt)} UK time</small>}
 <a className="sales-open-link" href={commercialOrigin+indexNowPath} target="_blank" rel="noopener noreferrer">Open ownership key file ↗</a>
 <form action={indexNowAction}><input type="hidden" name="mode" value="verify"/><ConnectionCheckButton label="Verify IndexNow key"/></form>
 <details><summary>Submit a new or changed public URL</summary><form className="connection-progress-form" action={indexNowAction}><input type="hidden" name="mode" value="submit"/><label>Published page URL<input type="url" name="url" required maxLength={500} placeholder={commercialOrigin+"/"}/></label><label><span><input type="checkbox" name="confirmed" required/> I confirm this is a new or changed page, or the initial setup test.</span></label><ConnectionCheckButton label="Submit URL to IndexNow"/></form></details>
 {r?.submissionAt&&<><small>Last submission: {fmt(r.submissionAt)} UK time</small><small style={{overflowWrap:"anywhere"}}>{r.submissionUrl}</small><small>{r.submissionStatus==="accepted"?"Accepted (HTTP 200)":r.submissionStatus==="pending"?"Received · key validation pending (HTTP 202)":"Submission unsuccessful"+(r.submissionCode?" (HTTP "+r.submissionCode+")":" (network error)")}</small></>}
 <p className="overview-note">Only canonical pages in the published sitemap can be submitted. Acceptance does not guarantee indexing. Automatic change notifications and Bing Webmaster reporting are not yet enabled.</p></section>;
}
