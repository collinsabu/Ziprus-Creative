import Link from "next/link";
import {bingStatus,bingConfigured,bingReason} from "@/lib/creative-bing";
import {BingCheckForm} from "./bing-check-form";
import {SalesTable} from "./sales-ui";
const num=(n:number|null|undefined)=>n==null?"—":n.toLocaleString("en-GB");
const fmt=(d:Date)=>d.toLocaleString("en-GB",{timeZone:"Europe/London"});
const ctr=(c:number,i:number)=>i?((c/i)*100).toFixed(2)+"%":"—";
type Query={date:string;name:string;clicks:number;impressions:number;position:number|null};
function QueryTable({title,rows}:{title:string;rows:Query[]|null}){
 return <section className="cms-media-card"><h2>{title}</h2>{rows===null?<p>Report unavailable.</p>:!rows.length?<p>No rows returned by Bing yet.</p>:<SalesTable headers={["Reported date","Search term / page","Clicks","Impressions","Avg. impression position"]} empty={false}>{rows.slice().sort((a,b)=>b.clicks-a.clicks).slice(0,40).map((r,i)=><tr key={i}><td>{r.date}</td><td style={{overflowWrap:"anywhere"}}>{r.name}</td><td>{num(r.clicks)}</td><td>{num(r.impressions)}</td><td>{r.position==null?"—":r.position.toFixed(1)}</td></tr>)}</SalesTable>}<p className="overview-note">Up to 40 returned rows by clicks; provider-defined reporting periods. Rows may represent different dates and are not combined into a fixed-period ranking.</p></section>;
}
export async function BingReport({days}:{days:7|28|90}){
 const status=await bingStatus().catch(()=>undefined),configured=bingConfigured(),report=status?.report;
 const end=report?.traffic?.[0]?.date;
 const start=end?new Date(Date.parse(end+"T00:00:00Z")-(days-1)*86400000).toISOString().slice(0,10):null;
 const traffic=report?.traffic?.filter(r=>!!start&&r.date>=start)||[];
 const c=traffic.reduce((n,r)=>n+r.clicks,0),i=traffic.reduce((n,r)=>n+r.impressions,0);
 const latest=report?.crawl?.[0];
 return <><div className="catalogue-section-heading"><div><h2>Bing Webmaster Tools</h2><p>Search visibility · zipruscreative.co.uk</p></div><Link className="action secondary" href="https://www.bing.com/webmasters/">Open Bing ↗</Link></div>
 <section className="cms-media-card"><h2>{!configured?"API configuration required":status===undefined?"Status unavailable":status?.status==="verified"?"Connected · last verified":status?.status==="unavailable"?"Connection needs attention":"API configured · check access"}</h2>
 <p>{!configured?bingReason("missing-key"):status?.status==="unavailable"?bingReason(status.reason):"Verify the registered site and retrieve read-only reports."}</p>{status?.checkedAt&&<small>Last check: {fmt(status.checkedAt)} UK</small>}{status?.lastSuccessAt&&<p>Last successful verification: {fmt(status.lastSuccessAt)} UK</p>}{configured&&<BingCheckForm label="Check access & refresh reports"/>}</section>
 {report&&<><p className="overview-note">Stored report retrieved {status?.reportAt?fmt(status.reportAt):"—"} UK. {status?.status!=="verified"?"Last check failed; showing previously retrieved data. ":""}Metrics reflect Bing's available data, not GA4 visits. No missing values are estimated.</p>
 <nav className="communication-subnav">{([7,28,90] as const).map(d=><Link key={d} href={"/admin?section=communication&view=seo&kind=bing&category="+d} aria-current={d===days?"page":undefined}>Last {d} reported days</Link>)}</nav>
 <p className="overview-note">{start&&end?start+" – "+end+" · "+traffic.length+" returned rows.":"No dated traffic rows returned yet."} Traffic includes Bing search verticals; recent days may not be processed.</p>
 <div className="sales-stage-grid overview-tiles">{[{label:"Bing clicks",value:traffic.length?num(c):"—"},{label:"Impressions",value:traffic.length?num(i):"—"},{label:"Click-through rate",value:traffic.length?ctr(c,i):"—"},{label:"Pages in index · latest crawl",value:num(latest?.indexed)}].map(k=><div className="cms-media-card overview-kpi tone-blue" key={k.label}><div><span>{k.label}</span><strong>{k.value}</strong></div></div>)}</div>
 <section className="cms-media-card"><h2>Search traffic</h2>{!traffic.length?<p>{report.traffic===null?"Traffic report unavailable.":"No traffic rows returned."}</p>:<SalesTable headers={["Date","Clicks","Impressions","CTR"]} empty={false}>{traffic.map((r,j)=><tr key={j}><td>{r.date}</td><td>{num(r.clicks)}</td><td>{num(r.impressions)}</td><td>{ctr(r.clicks,r.impressions)}</td></tr>)}</SalesTable>}</section>
 <QueryTable title="Search queries" rows={report.queries}/><QueryTable title="Top pages" rows={report.pages}/>
 <section className="cms-media-card"><h2>Crawl statistics</h2>{report.crawl===null?<p>Report unavailable.</p>:!report.crawl.length?<p>No crawl rows returned.</p>:<SalesTable headers={["Date","In index","Crawled pages","Crawl errors","Robots blocked"]} empty={false}>{report.crawl.slice(0,30).map((r,j)=><tr key={j}><td>{r.date}</td><td>{num(r.indexed)}</td><td>{num(r.crawled)}</td><td>{num(r.errors)}</td><td>{num(r.blocked)}</td></tr>)}</SalesTable>}</section>
 <section className="cms-media-card"><h2>Sitemaps and feeds</h2>{report.feeds===null?<p>Report unavailable.</p>:!report.feeds.length?<p>No feeds returned.</p>:<SalesTable headers={["URL","Status","URL count","Last crawled"]} empty={false}>{report.feeds.map((r,j)=><tr key={j}><td style={{overflowWrap:"anywhere"}}>{r.url}</td><td>{r.status||"—"}</td><td>{num(r.count)}</td><td>{r.lastCrawled||"—"}</td></tr>)}</SalesTable>}<p className="overview-note">Feed URL counts are not confirmed indexed pages.</p></section></>}
 </>;
}
