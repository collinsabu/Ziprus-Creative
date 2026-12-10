import {youtubeOwner,youtubeStatus} from "@/lib/creative-youtube";
import {YouTubeUploader} from "./youtube-uploader";
export async function YouTubeUploadPanel(){
 const [owner,s]=await Promise.all([youtubeOwner(),youtubeStatus()]);if(!owner)return null;
 const r=s.record;
 return <section id="youtube-upload" className="cms-media-card sales-detail-panel"><details><summary>YouTube · Upload video</summary><p>Upload a video or Short directly to the connected channel. YouTube determines whether a video qualifies as a Short.</p>{r?.uploadGranted&&r.status==="verified"?<YouTubeUploader channelId={r.channelId} channelName={r.name}/>:<><p>Owner upload authorisation is required.</p><a className="action secondary" href="/admin?section=communication&view=connections">Manage YouTube connection</a></>}</details></section>;
}
