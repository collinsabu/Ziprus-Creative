import {youtubeOwner,youtubeStatus} from "@/lib/creative-youtube";
import {YouTubeUploader} from "./youtube-uploader";
import {aiConfigured} from "@/lib/creative-assistant";
export async function YouTubeUploadPanel({expanded=false}:{expanded?:boolean}){
 const [owner,s]=await Promise.all([youtubeOwner(),youtubeStatus()]);if(!owner)return <p>Only the account owner can upload videos to YouTube.</p>;
 const r=s.record;
 const body=<>{r?.uploadGranted&&r.status==="verified"?<YouTubeUploader channelId={r.channelId} channelName={r.name} aiEnabled={aiConfigured()}/>:<><p>Authorise video uploads to start publishing to your YouTube channel.</p><a className="action secondary" href="/admin?section=communication&view=connections">Manage YouTube connection</a></>}</>;return expanded?body:<section id="youtube-upload" className="cms-media-card sales-detail-panel"><details><summary>YouTube · Upload video</summary>{body}</details></section>;
}
