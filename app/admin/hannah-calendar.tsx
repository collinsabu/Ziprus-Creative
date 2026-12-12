import Link from "next/link";
import {redirect} from "next/navigation";
import {communicationStaff} from "@/lib/creative-communication";
import {calendarData,reminderData} from "@/lib/hannah-calendar";
import {calendarRoot,reminderRoot} from "@/lib/hannah-calendar-types";
import {generateReminder,readReminder} from "./hannah-calendar-actions";
import {AdminIcon} from "./admin-icon";
import styles from "./hannah-dashboard.module.css";
import css from "./hannah-calendar.module.css";
const fmt=(v:Date)=>v.toLocaleString("en-GB",{timeZone:"Europe/London"});
const label=(v:string)=>new Date(v+"T12:00:00Z").toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"short",timeZone:"Europe/London"});
export async function HannahCalendar({params}:{params:{category?:string;kind?:string}}){
 if(!await communicationStaff())redirect("/admin?error=forbidden");
 const view=params.category==="today"?"today":params.category==="month"?"month":params.category==="overdue"?"overdue":"week",d=await calendarData(view).catch(()=>null);
 if(!d)return <section className="cms-media-card"><h2>Calendar unavailable</h2><p>Calendar sources could not be read.</p></section>;
 const shown=d.groups.filter(g=>!params.kind||g.id===params.kind),rows=shown.flatMap(g=>g.events.map(e=>({...e,group:g.label,source:g.id}))).sort((a,b)=>a.day.localeCompare(b.day)||a.time.localeCompare(b.time)),days=[...new Set(rows.map(r=>r.day))],partial=shown.some(g=>g.state==="unavailable"),count=shown.reduce((n,g)=>n+(g.count||0),0);
 return <div className={styles.workspace}><header className={styles.hero}><span className={styles.avatar}><AdminIcon kind="calendar"/></span><div className={styles.heroCopy}><span className={styles.eyebrow}>HANNAH · BUSINESS CALENDAR</span><h1>Business calendar</h1><p>Your recorded commitments, deadlines and publishing plans in one place.</p></div></header>
 <div className={css.tabs}>{([["today","Today"],["week","Next 7 days"],["month","Next 30 days"],["overdue","Earlier dates"]] as const).map(([k,t])=><Link key={k} href={calendarRoot+"&category="+k} aria-current={view===k?"page":undefined}>{t}</Link>)}<Link href={reminderRoot}>Reminders →</Link></div>
 <section className="cms-media-card"><div className={styles.heading}><div><h2>{view==="overdue"?"Unresolved earlier-dated items":label(d.today)+(view==="today"?"":" – "+label(d.end))}</h2><p>UK dates · {partial?"At least ":""}{count} recorded items</p></div><Link href="/admin?section=assistant&view=tasks#task-editor">New task →</Link></div>
 <p className={styles.notice}>A planned date is not an authorised schedule. A scheduled start is not proof of delivery. Earlier-dated queued items need review, not automatic retries. Undated records are excluded.</p>
 <div className={css.tabs}><Link href={calendarRoot+"&category="+view} aria-current={!params.kind?"page":undefined}>All sources</Link>{d.groups.map(g=><Link key={g.id} href={calendarRoot+"&category="+view+"&kind="+g.id} aria-current={params.kind===g.id?"page":undefined}>{g.label} · {g.count===null?"—":g.count}</Link>)}</div>
 {partial&&<p className={styles.notice}>Unavailable sources: {shown.filter(g=>g.state==="unavailable").map(g=>g.label).join(", ")}. Missing counts are not zero.</p>}
 {shown.some(g=>g.count!==null&&g.count>g.events.length)&&<p className={styles.notice}>Showing up to 50 dated records per source. Open the source for the complete list.</p>}
 {days.length?days.map(day=><div key={day} className={css.day}><h3>{label(day)}</h3>{rows.filter(r=>r.day===day).map(r=><Link href={r.href} key={r.source+":"+r.id} className={css.event}><span className={css.eventTime}>{r.time||"Date only"}</span><div><strong>{r.title}</strong><small>{r.group} · {r.detail}</small></div><span aria-hidden="true">›</span></Link>)}</div>):<p>No matching events from available sources.</p>}</section></div>;
}
export async function HannahReminders({params}:{params:{status?:string;item?:string}}){
 if(!await communicationStaff())redirect("/admin?error=forbidden");
 const d=await reminderData().catch(()=>null);
 if(!d)return <section className="cms-media-card"><h2>Reminders unavailable</h2></section>;
 const r=d.rows.find(v=>v.day===params.item)||d.latest;
 const msg:Record<string,string>={generated:"Reminder summary saved.",partial:"Reminder summary saved with unavailable sources.",acknowledged:"Latest reminder acknowledged for your account.",failed:"Unable to complete request."};
 return <div className={styles.workspace}><header className={styles.hero}><span className={styles.avatar}><AdminIcon kind="clock"/></span><div className={styles.heroCopy}><span className={styles.eyebrow}>HANNAH · NOTIFICATION CENTRE</span><h1>Management reminders</h1><p>Daily summaries of recorded due and earlier-dated activities.</p></div></header>
 <section className="cms-media-card"><div className={styles.heading}><div><h2>Daily reminder check</h2><p>{d.schedule?"Last scheduled check: "+fmt(d.schedule.checkedAt)+" UK · "+d.schedule.status:"No authenticated scheduled check recorded."}</p></div><Link href={calendarRoot}>Calendar →</Link></div>
 <form action={generateReminder}><button className="action">Generate reminder now</button></form>{msg[params.status||""]&&<p role="status">{msg[params.status||""]}</p>}<p className={styles.notice}>Recommended schedule: daily at 08:00 Europe/London. Authenticated POST /api/cron/hannah-reminders. One saved summary per UK day; identical counts retain acknowledgement. No email, SMS or push notifications are sent.</p></section>
 {r?<section className="cms-media-card"><div className={styles.heading}><div><h2>{label(r.day)} · {r.day===d.latest?.day?(d.acknowledged?"Acknowledged":"Not acknowledged"):"Historical"}</h2><p>Checked {fmt(r.checkedAt)} UK · {r.source}</p></div></div>{r.day!==d.latest?.day||d.acknowledged?null:<form action={readReminder}><input type="hidden" name="day" value={r.day}/><input type="hidden" name="fingerprint" value={r.fingerprint}/><button className="action secondary">Acknowledge reminder</button></form>}
 {([["Due on report date",r.due],["Unresolved earlier dates",r.overdue]] as const).map(([title,groups])=><div key={title} className={css.day}><h3>{title}</h3>{groups.map(g=><Link key={g.id} className={styles.priority} href={g.href}><span className={styles.metricIcon}><AdminIcon kind="calendar"/></span><span>{g.label}</span><b>{g.count===null?"—":g.count} →</b></Link>)}</div>)}<p className={styles.notice}>Historical counts may differ from current calendar records. Acknowledging a reminder does not complete any task or approve delivery.</p></section>:<section className="cms-media-card"><h2>No reminder summaries yet</h2><p>Generate the first check or configure the scheduler.</p></section>}
 <section className="cms-media-card"><h2>Recent reminder summaries</h2>{d.rows.map(v=><Link key={v.day} className={styles.priority} href={reminderRoot+"&item="+v.day}><span>{label(v.day)} · {v.source}</span><span>View →</span></Link>)}</section></div>;
}
