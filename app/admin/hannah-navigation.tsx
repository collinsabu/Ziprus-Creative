import Link from "next/link";
import {AdminIcon} from "./admin-icon";
import styles from "./hannah-dashboard.module.css";
const root="/admin?section=assistant",comm="/admin?section=communication";
const primary=[{view:"home",label:"Ask Hannah",icon:"chat"},{view:"alerts",label:"Smart alerts",icon:"clock"},{view:"actions",label:"Action Centre",icon:"sparkles"},{view:"tasks",label:"Tasks",icon:"document"},{view:"calendar",label:"Calendar",icon:"calendar"},{view:"reports",label:"Reports",icon:"chart"}];
const secondary=[{view:"reminders",label:"Reminders",icon:"clock"},{view:"memory",label:"Business memory",icon:"document"},{view:"knowledge",label:"Products & services",icon:"box"},{view:"marketing",label:"Marketing recommendations",icon:"marketing"}];
const marketing=[{label:"Marketing intelligence",icon:"chart",href:comm+"&view=overview&kind=performance"},{label:"Campaign planner",icon:"calendar",href:comm+"&view=overview&kind=campaign-planner"},{label:"SEO intelligence",icon:"globe",href:comm+"&view=seo&kind=hannah-seo"},{label:"SEO reports",icon:"document",href:comm+"&view=seo&kind=hannah-reports"},{label:"Connection settings",icon:"plug",href:comm+"&view=connections"}];
const href=(view:string)=>view==="home"?root:root+"&view="+view;
export function HannahNavigation({view}:{view?:string}){
 const active=view||"home";
 return <nav className={styles.workspaceNav} aria-label="Hannah workspace navigation">
 <div className={styles.navIntro}><span className={styles.navMark}><AdminIcon kind="sparkles"/></span><div><strong>Hannah</strong><small>Business workspace</small></div><Link href="/admin" className={styles.navBack}>Admin overview ↗</Link></div>
 <div className={styles.navTabs}>{primary.map(v=><Link key={v.view} href={href(v.view)} aria-current={active===v.view?"page":undefined}><AdminIcon kind={v.icon}/><span>{v.label}</span></Link>)}</div>
 <details className={styles.navMore} open={secondary.some(v=>v.view===active)||undefined}><summary><span><AdminIcon kind="settings"/> More workspaces{secondary.find(v=>v.view===active)?" · "+secondary.find(v=>v.view===active)?.label:""}</span><span aria-hidden="true">⌄</span></summary><div className={styles.navDirectory}><div><h3>Business knowledge &amp; reminders</h3>{secondary.map(v=><Link key={v.view} href={href(v.view)} aria-current={active===v.view?"page":undefined}><AdminIcon kind={v.icon}/>{v.label}</Link>)}</div><div><h3>Marketing &amp; integrations</h3>{marketing.map(v=><Link key={v.href} href={v.href}><AdminIcon kind={v.icon}/>{v.label}<span aria-hidden="true">↗</span></Link>)}</div></div></details>
 </nav>;
}
