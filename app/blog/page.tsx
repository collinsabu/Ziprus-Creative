import {NewsletterSection} from "@/components/newsletter-section";
import Link from "next/link";
import {redirect} from "next/navigation";
import type {Metadata} from "next";
import {ContentHero} from "@/components/content-hero";
import {IdeaArtwork} from "@/components/idea-form";
import {readBlog,blogOverview,blogImage,blogBanner,archiveHref,readArticleQuery,readingMinutes,type ArticleQuery} from "@/lib/blog-settings";
import {BlogCard,BlogSearch,TopicTiles} from "./blog-cards";
export const dynamic="force-dynamic";
const canonical="https://zipruscreative.co.uk/blog";
export async function generateMetadata():Promise<Metadata>{const s=await readBlog(),production=process.env.VERCEL_ENV==="production"||!process.env.VERCEL_ENV;return {title:s.seoTitle,description:s.seoDescription,alternates:{canonical},robots:{index:production,follow:production},openGraph:{type:"website",url:canonical,title:s.seoTitle,description:s.seoDescription,...(blogBanner()?{images:[blogBanner()!]}:{})}};}
export default async function Blog({searchParams}:{searchParams:Promise<ArticleQuery>}){
 const p=await searchParams;if(p.topic||p.q||p.page)redirect(archiveHref(readArticleQuery(p)));
 const [s,{lead,latest,total}]=await Promise.all([readBlog(),blogOverview()]);
 return <div className="blog-page"><ContentHero eyebrow="BLOG & RESOURCES" heading={s.heading} description={s.description} image={blogBanner()} alt="Illustrative creative workspace with laptop and branded stationery"><Link className="blog-hero-link" href="/blog/articles">Explore all articles →</Link></ContentHero><div className="blog-shell blog-overview">
 <section><h2 className="content-section-title">Browse by Topic</h2><TopicTiles/><BlogSearch/></section>
 <section id="blog-articles" className="blog-overview-section"><div className="blog-section-heading"><div><h2 className="content-section-title">Featured Article</h2><p>Practical guidance for your next creative or business project.</p></div></div>{lead?<Link className="blog-featured blog-featured-wide" href={"/blog/"+lead._id}><IdeaArtwork url={blogImage(lead)} fallback={null} alt={lead.imageAlt||lead.title}/><div><small>{lead.topic.toUpperCase()}</small><h3>{lead.title}</h3><p>{lead.excerpt}</p><p className="blog-featured-reading">{readingMinutes(lead.body)} min read</p><span>Read Article →</span></div></Link>:<div className="blog-empty"><h3>Articles coming soon</h3><p>Explore practical guides as they are published.</p></div>}</section>
 {latest.length>0&&<section className="blog-overview-section"><div className="blog-section-heading"><div><h2 className="content-section-title">Latest from the Blog</h2><p>Ideas, advice and useful resources for your business.</p></div><Link className="blog-section-link" href="/blog/articles">View all articles →</Link></div><div className="blog-resource-grid">{latest.map(a=><BlogCard key={a._id} article={a}/>)}</div></section>}
 <div className="blog-explore-all"><div><h2>Explore our full resource library</h2><p>{total} published {total===1?"article":"articles"} on printing, branding, technology and business growth.</p></div><Link className="blog-primary-link" href="/blog/articles">Browse all articles →</Link></div>
 <NewsletterSection/></div></div>;
}
