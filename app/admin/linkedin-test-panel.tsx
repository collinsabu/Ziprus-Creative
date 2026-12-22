import Link from "next/link";
import {linkedinOwner,linkedinStatus,linkedinTestEnabled} from "@/lib/creative-linkedin";
import {linkedinTextTestIssue} from "@/lib/creative-linkedin-test";
import type {ContentDraft} from "@/lib/creative-communication";
import {linkedinPublishTest} from "./linkedin-actions";
const connections="/admin?section=communication&view=connections";
export async function LinkedInTestPanel({draft}:{draft:ContentDraft}){
 if(draft.channel!=="linkedin"||!["draft","planned"].includes(draft.status)||!await linkedinOwner())return null;
 const s=await linkedinStatus(),issue=linkedinTextTestIssue(draft);
 return <section className="connection-progress-form"><h3>LinkedIn · Development Tier publishing test</h3><p className="overview-note">Owner-only, one saved text post. This test sends a real post to the Ziprus Creative company page and can be publicly visible. Automatic and scheduled LinkedIn publishing remain disabled.</p>{!linkedinTestEnabled()?<p>Test publishing is disabled.</p>:!s.ready||s.record?.status!=="verified"||!s.record.publishGranted?<><p>Reconnect LinkedIn to grant company-post publishing permission before testing.</p><Link className="action secondary" href={connections}>Manage LinkedIn connection</Link></>:issue?<p>{issue}</p>:<form action={linkedinPublishTest} className="staff-form"><input type="hidden" name="id" value={draft._id}/><input type="hidden" name="revision" value={draft.revision}/><strong>Saved text to publish</strong><p style={{whiteSpace:"pre-wrap"}}>{draft.caption}</p><label><span><input name="confirmed" type="checkbox" required/> I have reviewed this exact saved text and confirm publishing one real test post to the Ziprus Creative company page now.</span></label><button className="action" type="submit">Publish LinkedIn test post</button></form>}</section>;
}
