import {indexNowStatus} from "@/lib/creative-indexnow";
import {commercialOrigin} from "@/lib/commercial-search-config";
import {indexNowPath} from "@/lib/indexnow-config";
import {IndexNowAutomation} from "./indexnow-automation";
import {IndexNowForm} from "./indexnow-form";
const fmt=(d:Date)=>d.toLocaleString("en-GB",{timeZone:"Europe/London"});
export async function IndexNowConnection(){
 const r=await indexNowStatus().catch(()=>undefined);
 return <section className="connection-progress-form"><strong>IndexNow · URL change notifications</strong>
 <small>{r===undefined?"Status unavailable":r?.keyVerified?"Key file verified":r?.keyCheckedAt?"Key verification failed":"Key installed in code · check live access"}</small>
 {r?.keyCheckedAt&&<small>Last key check: {fmt(r.keyCheckedAt)} UK time</small>}
 <a className="sales-open-link" href={commercialOrigin+indexNowPath} target="_blank" rel="noopener noreferrer">Open ownership key file ↗</a>
 {r?.keyReason&&<small>{r.keyReason}</small>}
 <IndexNowForm mode="verify" origin={commercialOrigin}/>
 <details><summary>Submit a new or changed public URL</summary><IndexNowForm mode="submit" origin={commercialOrigin}/></details>
 {r?.submissionAt&&<><small>Last submission: {fmt(r.submissionAt)} UK time</small><small style={{overflowWrap:"anywhere"}}>{r.submissionUrl}</small><small>{r.submissionStatus==="accepted"?"Accepted (HTTP 200)":r.submissionStatus==="pending"?"Received · key validation pending (HTTP 202)":"Submission unsuccessful"+(r.submissionCode?" (HTTP "+r.submissionCode+")":" (network error)")}</small></>}
 <p className="overview-note">Only canonical pages in the published sitemap can be submitted. Acceptance does not guarantee indexing. Manual submissions are separate from automatic change notifications. Bing Webmaster reporting is available in SEO & Analytics.</p><IndexNowAutomation/></section>;
}
