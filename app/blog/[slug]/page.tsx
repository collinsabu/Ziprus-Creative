import Link from "next/link";
import {LandingLinks} from "@/components/seo-landing";
import {notFound} from "next/navigation";
import type {Metadata} from "next";
import {articles,blogImage,publishedArticles,readingMinutes} from "@/lib/blog-settings";
import {relatedServices,articleSources} from "@/lib/blog-related";
import {IdeaArtwork} from "@/components/idea-form";
export const dynamic="force-dynamic";
const origin="https://zipruscreative.co.uk";
const isProduction=()=>process.env.VERCEL_ENV==="production"||!process.env.VERCEL_ENV;
async function article(slug:string){if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>100)return null;return (await articles()).findOne({_id:slug,published:true,publishedAt:{$ne:null}});}
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
 const a=await article((await params).slug);
 if(!a)return {title:"Article not found",robots:{index:false,follow:false}};
 const canonical=origin+"/blog/"+a._id,image=blogImage(a);
 return {title:a.seoTitle||a.title,description:a.seoDescription||a.excerpt,alternates:{canonical},robots:{index:isProduction(),follow:isProduction()},openGraph:{type:"article",url:canonical,title:a.title,description:a.excerpt,...(a.publishedAt?{publishedTime:a.publishedAt.toISOString()}:{}),...(a.updatedAt?{modifiedTime:a.updatedAt.toISOString()}:{}),...(image?{images:[{url:image,alt:a.imageAlt||a.title}]}:{})},twitter:{card:"summary_large_image",title:a.title,description:a.excerpt,...(image?{images:[image]}:{})}};
}
export default async function ArticlePage({params}:{params:Promise<{slug:string}>}){
 const a=await article((await params).slug);if(!a)notFound();
 const paragraphs=a.body.split(/\n\s*\n/).filter(Boolean);const headings=paragraphs.flatMap((p,i)=>p.startsWith("## ")?[{id:"section-"+i,title:p.slice(3)}]:[]);
 const image=blogImage(a),url=origin+"/blog/"+a._id,services=relatedServices(a._id),sources=articleSources[a._id]||[];
 const related=(await publishedArticles()).filter(r=>r._id!==a._id).sort((x,y)=>Number(y.topic===a.topic)-Number(x.topic===a.topic)).slice(0,3);
 const schema={"@context":"https://schema.org","@type":"BlogPosting",headline:a.title,description:a.excerpt,mainEntityOfPage:{"@type":"WebPage","@id":url},url,inLanguage:"en-GB",author:{"@type":"Organization",name:"Ziprus Creative",url:origin},publisher:{"@type":"Organization",name:"Ziprus Creative",url:origin},...(image?{image:[image]}:{}),...(a.publishedAt?{datePublished:a.publishedAt.toISOString()}:{}),...(a.updatedAt?{dateModified:a.updatedAt.toISOString()}:{})};
 const breadcrumbs={"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:[{"@type":"ListItem",position:1,name:"Home",item:origin},{"@type":"ListItem",position:2,name:"Blog & Resources",item:origin+"/blog"},{"@type":"ListItem",position:3,name:a.title,item:url}]};
 const json=(v:object)=>JSON.stringify(v).replace(/</g,"\\u003c");
 return <article className="blog-article"><script type="application/ld+json" dangerouslySetInnerHTML={{__html:json(schema)}}/><script type="application/ld+json" dangerouslySetInnerHTML={{__html:json(breadcrumbs)}}/><nav className="care-crumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/blog">Blog & Resources</Link></nav><p className="eyebrow">{a.topic}</p><h1>{a.title}</h1><p className="article-intro">{a.excerpt}</p><p className="article-byline">By Ziprus Creative{a.publishedAt&&<> · <time dateTime={a.publishedAt.toISOString()}>{new Intl.DateTimeFormat("en-GB",{dateStyle:"long",timeZone:"Europe/London"}).format(a.publishedAt)}</time></>} · {readingMinutes(a.body)} min read</p>{image&&<IdeaArtwork url={image} fallback={null} alt={a.imageAlt||a.title}/>}{headings.length>=4&&<details className="blog-contents"><summary>In this guide</summary><nav aria-label="Article contents"><ol>{headings.map(h=><li key={h.id}><a href={"#"+h.id}>{h.title}</a></li>)}</ol></nav></details>}<div className="article-body">{paragraphs.map((p,i)=>p.startsWith("## ")?<h2 id={"section-"+i} key={i}>{p.slice(3)}</h2>:<p key={i}>{p}</p>)}</div>{sources.length>0&&<section className="article-body"><h2>Further reading</h2><ul>{sources.map(s=><li key={s.href}><a href={s.href} rel="noopener noreferrer">{s.label}</a></li>)}</ul></section>}{services.length>0&&<section className="article-body"><h2>Explore related products and services</h2><ul>{services.map(s=><li key={s.href}><Link href={s.href}>{s.label}</Link></li>)}</ul></section>}<LandingLinks path={"/blog/"+a._id}/><div className="care-help"><div><h2>Need help with your project?</h2><p>Tell us your requirements, quantities or goals and request a personalised quotation.</p></div><Link className="care-button" href="/contact">Discuss your project →</Link></div>{related.length>0&&<section className="article-body"><h2>Related guides</h2><ul>{related.map(r=><li key={r._id}><Link href={"/blog/"+r._id}>{r.title}</Link></li>)}</ul></section>}<p><Link href="/blog/articles">← All articles</Link></p></article>
}
