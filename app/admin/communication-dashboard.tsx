import Link from "next/link";
import {marketingPerformance} from "@/lib/creative-marketing-performance";
import {communicationStaff,channels} from "@/lib/creative-communication";
import {redirect} from "next/navigation";
import {AdminIcon} from "./admin-icon";
import styles from "./communication-dashboard.module.css";
const root="/admin?section=communication";
const href=(s:string)=>root+s;
const shortcuts=[
 {title:"Customer inbox",detail:"Email, messages and enquiries",icon:"chat",url:"&view=inbox"},
 {title:"Social media",detail:"Create, schedule and review posts",icon:"share",url:"&view=social"},
 {title:"Email campaigns",detail:"Newsletters, contacts and designs",icon:"mail",url:"&view=campaigns"},
 {title:"SEO & analytics",detail:"Google, Bing and website visibility",icon:"chart",url:"&view=seo"},
 {title:"Campaign planner",detail:"Build a coordinated content plan",icon:"calendar",url:"&view=overview&kind=campaign-planner"},
 {title:"Connections",detail:"Manage and verify integrations",icon:"plug",url:"&view=connections"}
];
export async function CommunicationDashboard(){
 if(!await communicationStaff())redirect("/admin?error=forbidden");
 const d=await marketingPerformance(7).catch(()=>null);
 const metrics=[
 {label:"New website requests",value:d?d.newIdeas+d.newOrders:null,icon:"chat",url:"&view=inbox&status=new",note:"Current new status",tone:"blue"},
 {label:"Customer follow-ups",value:d?.dueReplies,icon:"clock",url:"&view=inbox&kind=conversations&status=due",note:"Due today or earlier",tone:"amber"},
 {label:"Content due",value:d?.duePosts,icon:"share",url:"&view=social&status=due",note:"Planned manual posts",tone:"violet"},
 {label:"Newsletter opt-ins",value:d?.eligible,icon:"mail",url:"&view=campaigns&kind=subscribers",note:"Eligible confirmed records",tone:"green"}
 ];
 return <div className={styles.dashboard}>
 <section><div className={styles.heading}><div><h2>Today’s workspace</h2><p>{d?d.today+" · UK · current records":"Internal records unavailable"}</p></div><Link href={href("&view=overview&kind=performance")}>Performance →</Link></div>
 <div className={styles.metricGrid}>{metrics.map(m=><Link key={m.label} className={styles.metric} href={href(m.url)}><div className={styles.metricTop}><span className={styles.icon+" "+styles[m.tone]}><AdminIcon kind={m.icon}/></span><span aria-hidden="true">↗</span></div><span>{m.label}</span><strong>{m.value==null?"—":m.value.toLocaleString("en-GB")}</strong><small>{m.value==null?"Unavailable":m.note}</small></Link>)}</div></section>
 <section className={styles.hannah}><div className={styles.hannahIntro}><span className={styles.hannahIcon}><AdminIcon kind="sparkles"/></span><div><h2>Hannah · Marketing assistant</h2><p>Review priorities, plan campaigns and explore business evidence.</p></div></div><div className={styles.hannahLinks}><Link href="/admin?section=assistant#hannah-ask">Ask Hannah →</Link><Link href={href("&view=overview&kind=campaign-planner")}>Plan a campaign →</Link><Link href={href("&view=overview&kind=performance")}>Marketing intelligence →</Link></div></section>
 <section><div className={styles.heading}><div><h2>Quick actions</h2><p>Start work without searching through menus.</p></div></div><div className={styles.actions}>
 {[{label:"Create a post",icon:"share",url:"&view=social#new-content"},{label:"Create email campaign",icon:"mail",url:"&view=campaigns&edit=new#newsletter-editor"},{label:"Open email inbox",icon:"mail",url:"&view=inbox&kind=mailbox"},{label:"Content calendar",icon:"calendar",url:"&view=social&kind=calendar"}].map(a=><Link key={a.label} href={href(a.url)}><span className={styles.icon}><AdminIcon kind={a.icon}/></span><strong>{a.label}</strong><span aria-hidden="true">›</span></Link>)}</div></section>
 <div className={styles.workGrid}><section className="cms-media-card"><div className={styles.heading}><div><h2>Customer follow-ups</h2><p>Oldest recorded due items first</p></div><Link href={href("&view=inbox&kind=conversations&status=due")}>View all →</Link></div>{!d?<p className={styles.muted}>Records unavailable.</p>:d.nextReplies.length?d.nextReplies.map(r=><Link key={r._id} className={styles.task} href={href("&view=inbox&kind="+(r.channel||"email")+"&item="+encodeURIComponent(r._id)+"#email-thread")}><span className={styles.icon}><AdminIcon kind="chat"/></span><div><strong>{r.subject}</strong><small>Due {r.followUpDate}</small></div><span aria-hidden="true">›</span></Link>):<p className={styles.muted}>No recorded follow-ups currently due.</p>}</section>
 <section className="cms-media-card"><div className={styles.heading}><div><h2>Content to publish</h2><p>Planned manual posts due</p></div><Link href={href("&view=social&status=due")}>View all →</Link></div>{!d?<p className={styles.muted}>Records unavailable.</p>:d.nextPosts.length?d.nextPosts.map(p=><Link key={p._id} className={styles.task} href={href("&view=social&item="+encodeURIComponent(p._id)+"#sales-detail")}><span className={styles.icon}><AdminIcon kind="share"/></span><div><strong>{p.title}</strong><small>{channels.find(c=>c.id===p.channel)?.name||p.channel} · {p.plannedDate} {p.plannedTime||""}</small></div><span aria-hidden="true">›</span></Link>):<p className={styles.muted}>No planned manual posts currently due.</p>}</section></div>
 <section><div className={styles.heading}><div><h2>Workspaces</h2><p>Everything organised by purpose.</p></div></div><div className={styles.workspaceGrid}>{shortcuts.map(w=><Link key={w.title} href={href(w.url)} className={styles.workspaceCard}><span className={styles.icon}><AdminIcon kind={w.icon}/></span><div><strong>{w.title}</strong><small>{w.detail}</small></div><span aria-hidden="true">›</span></Link>)}</div></section>
 <section className="cms-media-card"><div className={styles.heading}><div><h2>Reports &amp; insights</h2><p>Open detailed reporting only when needed.</p></div></div><div className={styles.actions}>{[{label:"Activity & trends",icon:"chart",url:"&view=overview&kind=7"},{label:"Marketing intelligence",icon:"sparkles",url:"&view=overview&kind=performance"},{label:"SEO reports",icon:"globe",url:"&view=seo&kind=hannah-reports"},{label:"Campaign analytics",icon:"mail",url:"&view=campaigns&kind=analytics"}].map(a=><Link key={a.label} href={href(a.url)}><span className={styles.icon}><AdminIcon kind={a.icon}/></span><strong>{a.label}</strong><span aria-hidden="true">›</span></Link>)}</div></section>
 </div>;
}
