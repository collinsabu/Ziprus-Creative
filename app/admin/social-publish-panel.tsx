import {metaOwner,metaStatus} from "@/lib/creative-meta";
import {facebookStatus} from "@/lib/creative-facebook";
import {socialPublishEnabled,socialPublishIssue} from "@/lib/creative-social-publish";
import type {ContentDraft} from "@/lib/creative-communication";
import {publishSocialDraft} from "./social-publish-actions";
export async function SocialPublishPanel({draft}:{draft:ContentDraft}){
 if(draft.channel!=="facebook"&&draft.channel!=="instagram")return null;
 if(!await metaOwner())return null;
 const status=draft.channel==="facebook"?await facebookStatus():await metaStatus();
 const issue=!socialPublishEnabled()?"API publishing is disabled by configuration.":status.record?.status!=="verified"?"Connect and verify this platform first.":socialPublishIssue(draft);
 return <section className="connection-progress-form"><h3>Publish saved content</h3><p>Publish this exact saved caption and artwork immediately to {draft.channel==="facebook"?"Facebook":"Instagram"}. Unsaved changes are not included. Planned dates do not trigger automatic posting.</p>{draft.publicationIssue&&<p className="cms-warning">{draft.publicationIssue}</p>}{issue?<p className="overview-note">{issue}</p>:<form className="staff-form" action={publishSocialDraft}><input type="hidden" name="id" value={draft._id}/><input type="hidden" name="revision" value={draft.revision}/><label><span><input type="checkbox" name="confirmed" required/> I approve this saved content for immediate public publication.</span></label><button className="action" type="submit">Publish now</button></form>}</section>;
}
