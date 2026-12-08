import {socialScheduleEnabled} from "@/lib/creative-social-scheduler";
import {communicationStaff,type ContentDraft} from "@/lib/creative-communication";
import {changeSocialSchedule} from "./social-schedule-actions";
export async function SocialPublishPanel({draft}:{draft:ContentDraft}){
 if(draft.status!=="scheduled"||!await communicationStaff())return null;
 return <section className="connection-progress-form"><h3>Current schedule</h3><p>{draft.schedule?.at?draft.schedule.at.toLocaleString("en-GB",{timeZone:"Europe/London",dateStyle:"medium",timeStyle:"short"}):"Unknown time"} · UK time</p>{!socialScheduleEnabled()&&<p className="cms-warning">Automatic publishing is currently disabled.</p>}{draft.schedule&&draft.schedule.at.getTime()<=Date.now()&&<p className="cms-warning">Due or overdue. Posts more than two hours late will return to the planner without sending.</p>}<form action={changeSocialSchedule}><input type="hidden" name="id" value={draft._id}/><input type="hidden" name="revision" value={draft.revision}/><input type="hidden" name="mode" value="cancel"/><button className="action secondary" type="submit">Cancel schedule</button></form></section>;
}
