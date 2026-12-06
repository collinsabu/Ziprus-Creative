import Link from "next/link";
import {notFound} from "next/navigation";
import type {Metadata} from "next";
import {NewsletterSection} from "@/components/newsletter-section";
import {blogTopics,articleArchive,archiveHref,readArticleQuery,BLOG_PAGE_SIZE,type ArticleQuery} from "@/lib/blog-settings";
import {BlogCard,BlogSearch} from "../blog-cards";
export const dynamic="force-dynamic";
const origin="https://zipruscreative.co.uk";
export async function generateMetadata({searchParams}:{searchParams:Promise<ArticleQuery>}):Promise<Metadata>{
 const q=readArticleQuery(await searchParams),production=process.env.VERCEL_ENV==="production"||!process.env.VERCEL_ENV;
 return {title:"All Articles & Business Guides"+(q.page>1?" – Page "+q.page:""),description:"Browse practical UK guides on printing, personalised gifts, branding, website development, business software and marketing.",alternates:{canonical:origin+archiveHref({page:q.q||q.topic?1:q.page})},robots:{index:production&&!q.q&&!q.topic,follow:production}};
}
export default async function ArticlesPage({searchParams}:{searchParams:Promise<ArticleQuery>}){
 const query=readArticleQuery(await searchParams),{rows,total,pages,page}=await articleArchive(query);
 if(query.page>pages)notFound();
 const numbered=[...new Set([1,...Array.from({length:5},(_,i)=>page+i-2).filter(n=>n>1&&n<pages),pages])].sort((a,b)=>a-b);
 const href=(n:number)=>archiveHref({...query,page:n});
 return <div className="blog-page"><div className="blog-archive-intro"><div className="blog-shell"><nav className="care-crumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/blog">Blog & Resources</Link><span>/</span><span aria-current="page">All Articles</span></nav><p className="eyebrow">RESOURCE LIBRARY</p><h1>All Articles &amp; Guides</h1><p>Find practical advice on printing, design, technology and growing your business.</p></div></div><div className="blog-shell blog-archive">
 <BlogSearch q={query.q} topic={query.topic}/>
 <nav className="blog-filter-chips" aria-label="Filter by topic"><Link href={archiveHref({q:query.q})} aria-current={!query.topic?"page":undefined}>All topics</Link>{blogTopics.map(t=><Link key={t} href={archiveHref({topic:t,q:query.q})} aria-current={query.topic===t?"page":undefined}>{t}</Link>)}</nav>
 <div className="blog-section-heading blog-results-heading"><div><h2 className="content-section-title">{query.topic||"All articles"}</h2><p>{total?("Showing "+((page-1)*BLOG_PAGE_SIZE+1)+"–"+Math.min(page*BLOG_PAGE_SIZE,total)+" of "+total+" articles"):"No matching articles"}{query.q?' for “'+query.q+'”':""}</p></div>{(query.topic||query.q)&&<Link className="blog-section-link" href="/blog/articles">Clear filters</Link>}</div>
 {rows.length?<div className="blog-resource-grid">{rows.map(a=><BlogCard key={a._id} article={a}/>)}</div>:<div className="blog-empty"><h3>No articles found</h3><p>Try a different search or browse all topics.</p><Link href="/blog/articles" className="blog-primary-link">Browse all articles →</Link></div>}
 {pages>1&&<nav className="blog-pagination" aria-label="Article pages">{page>1&&<Link href={href(page-1)} rel="prev">← Previous</Link>}{numbered.map((n,i)=><span key={n} className="blog-page-number">{i>0&&n-numbered[i-1]>1&&<span aria-hidden="true" className="blog-pagination-gap">…</span>}{n===page?<span aria-current="page">{n}</span>:<Link href={href(n)} aria-label={"Page "+n}>{n}</Link>}</span>)}{page<pages&&<Link href={href(page+1)} rel="next">Next →</Link>}</nav>}
 <p className="blog-return"><Link href="/blog">← Back to Blog & Resources</Link></p><NewsletterSection/></div></div>;
}
