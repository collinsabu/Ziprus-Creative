import Link from "next/link";
import {youtubeLibrary,youtubeOwner,type YouTubeVideo} from "@/lib/creative-youtube";
import {SocialBrandIcon} from "./social-brand-icon";
import {AdminIcon} from "./admin-icon";
import {YouTubeThumbnailEditor} from "./youtube-thumbnail-editor";
import {youtubeStatus} from "@/lib/creative-youtube";
import styles from "./social-workspace.module.css";
const root="/admin?section=communication&view=social",href=root+"&kind=youtube-library";
const count=(v:string|null)=>v===null?"—":BigInt(v).toLocaleString("en-GB");
function duration(value:string|null){if(!value)return null;const m=/^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(value);if(!m)return null;const hours=Number(m[1]||0)*24+Number(m[2]||0),mins=Number(m[3]||0),secs=Number(m[4]||0);return hours?hours+":"+String(mins).padStart(2,"0")+":"+String(secs).padStart(2,"0"):mins+":"+String(secs).padStart(2,"0");}
function VideoCard({v,canEdit}:{v:YouTubeVideo;canEdit:boolean}){
 const scheduled=v.visibility==="private"&&!!v.publishAt&&Date.parse(v.publishAt)>Date.now();
 const label=scheduled?"Scheduled":v.visibility==="public"?"Public":v.visibility==="unlisted"?"Unlisted":v.visibility==="private"?"Private":"Unknown visibility";
 const status=v.uploadStatus==="processed"?"Processed":v.uploadStatus==="uploaded"?"Processing / uploaded":v.uploadStatus?v.uploadStatus[0].toUpperCase()+v.uploadStatus.slice(1):"Status unavailable";
 const time=duration(v.duration);
 return <article className={styles.videoCard}>
 <a className={styles.thumbnail} href={"https://studio.youtube.com/video/"+v.id+"/edit"} target="_blank" rel="noopener noreferrer" aria-label={"Open "+v.title+" in YouTube Studio"}>{v.thumbnail?<img src={v.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer"/>:<span className={styles.thumbPlaceholder}><SocialBrandIcon platform="youtube" size={44}/></span>}{time&&<span className={styles.duration}>{time}</span>}</a>
 <div className={styles.videoCardBody}><div className={styles.videoBadges}><span data-visibility={scheduled?"scheduled":v.visibility||"unknown"}>{label}</span><small>{status}</small></div><h3>{v.title}</h3>
 {scheduled&&v.publishAt&&<p className={styles.scheduleLabel}><AdminIcon kind="calendar"/> {new Date(v.publishAt).toLocaleString("en-GB",{timeZone:"Europe/London",dateStyle:"medium",timeStyle:"short"})} UK · scheduled</p>}
 {v.date&&<small className={styles.videoDate}>{new Date(v.date).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"Europe/London"})} · YouTube date</small>}
 <div className={styles.videoStats}>{[{label:"Views",value:v.views},{label:"Likes",value:v.likes},{label:"Comments",value:v.comments}].map(s=><div key={s.label}><strong>{count(s.value)}</strong><small>{s.label}</small></div>)}</div>
 <div className={styles.videoCardActions}><a className={styles.studioButton} href={"https://studio.youtube.com/video/"+v.id+"/edit"} target="_blank" rel="noopener noreferrer">Open in Studio ↗</a>{v.visibility!=="private"&&v.visibility!==null&&<a className={styles.watchButton} href={"https://www.youtube.com/watch?v="+v.id} target="_blank" rel="noopener noreferrer">Watch ↗</a>}</div>
 <Link className={styles.watchButton} prefetch={false} href={root+"&kind=youtube-comments&category="+v.id}>View comments</Link>{canEdit&&v.uploadStatus==="processed"&&<YouTubeThumbnailEditor videoId={v.id}/>}{canEdit&&v.uploadStatus==="uploaded"&&<small className={styles.libraryNote}>Thumbnail editing available after processing.</small>}
 {v.description&&<details className={styles.videoDescription}><summary>Description</summary><p>{v.description}</p></details>}
 </div></article>;
}
export async function YouTubeVideoLibrary({page}:{page?:string}){
 const owner=await youtubeOwner();if(!owner)return <section className={styles.editor+" "+styles.workspace}><h2>YouTube Video Library</h2><p>Only the account owner can view this library, including private and unlisted videos.</p></section>;
 const [data,connection]=await Promise.all([youtubeLibrary(page),youtubeStatus()]);const canEdit=!!connection.record?.uploadGranted&&connection.record.status==="verified";
 return <section className={styles.workspace+" "+styles.library}><header className={styles.libraryHeader}><div className={styles.libraryTitle}><SocialBrandIcon platform="youtube" size={40}/><div><h2>Video Library</h2><p>{data.kind==="ok"?data.channelName:"Ziprus Creative"} · YouTube</p></div></div><div className={styles.videoCardActions}><Link className={styles.watchButton} prefetch={false} href={root+"&kind=youtube-analytics"}>Analytics</Link><Link className={styles.youtubeNew} href={root+"&kind=compose-youtube#post-editor"}>+ Upload video</Link></div></header>
 {data.kind==="ok"?<><div className={styles.libraryToolbar}><div><strong>{data.videos.length} {data.videos.length===1?"video":"videos"} on this page</strong><small>Read from YouTube · {data.checkedAt.toLocaleString("en-GB",{timeZone:"Europe/London",dateStyle:"short",timeStyle:"short"})}</small></div><Link prefetch={false} className={styles.watchButton} href={href}>Refresh library</Link></div>
 {data.missing>0&&<p className={styles.hint}>{data.missing} playlist entries could not be retrieved. They are not included in the figures below.</p>}
 {data.videos.length?<div className={styles.videoCards}>{data.videos.map(v=><VideoCard key={v.id} v={v} canEdit={canEdit}/>)}</div>:<div className={styles.libraryEmpty}><SocialBrandIcon platform="youtube" size={48}/><h3>{page?"No videos on this page":"No videos returned yet"}</h3><p>{page?"Return to the first page.":"If you have just uploaded, refresh after YouTube updates the uploads playlist."}</p><Link className={styles.watchButton} prefetch={false} href={href}>Refresh library</Link></div>}
 <div className={styles.libraryPagination}>{data.previous&&<Link className={styles.watchButton} prefetch={false} href={href+"&request="+encodeURIComponent(data.previous)}>← Previous</Link>}{page&&<Link className={styles.watchButton} prefetch={false} href={href}>First page</Link>}{data.next&&<Link className={styles.watchButton} prefetch={false} href={href+"&request="+encodeURIComponent(data.next)}>Next →</Link>}</div>
 <p className={styles.libraryNote}>Includes videos returned by the channel's uploads playlist, not just videos uploaded through Ziprus Creative. Counts are lifetime totals as supplied by YouTube; a dash means unavailable, not zero. Visibility and processing are separate. Changes and analytics can be delayed.</p></>:<div className={styles.libraryEmpty}><AdminIcon kind="plug"/><h3>{data.kind==="disconnected"?"Connect your YouTube channel":"Video library unavailable"}</h3><p>{data.kind==="disconnected"?"Connect YouTube in account settings.":"We could not verify or retrieve your channel videos. Try refreshing, or verify the connection before reconnecting."}</p><Link className="action secondary" href="/admin?section=communication&view=connections">Manage connection</Link><Link className={styles.watchButton} prefetch={false} href={href}>Try again</Link></div>}
 </section>;
}
