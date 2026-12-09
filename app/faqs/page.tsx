import {publicSearchMetadata} from "@/lib/commercial-search-config";
import Link from "next/link";
import type {Metadata} from "next";
import {ContentHero} from "@/components/content-hero";
import {FaqBrowser,FaqIcon} from "@/components/faq-browser";
import {getFaq} from "@/lib/faq-settings";
import {mediaUrl} from "@/lib/brand-media";
export async function generateMetadata():Promise<Metadata>{const {content:c}=await getFaq();return {...publicSearchMetadata("/faqs"),title:c.seoTitle,description:c.seoDescription};}
export default async function FaqPage(){const f=await getFaq(),c=f.content;const topics=[...f.topics].sort((a,b)=>a.order-b.order),questions=f.questions.filter(q=>q.published).sort((a,b)=>a.order-b.order);return <div className="faq-page"><ContentHero eyebrow={c.eyebrow} heading={c.heading} description={c.description} image={mediaUrl("faqBanner")} alt={c.imageAlt}/><div className="faq-shell"><FaqBrowser topics={topics} questions={questions.map(({id,topic,question,answer,order})=>({id,topic,question,answer,order}))}/><section className="faq-support"><FaqIcon kind="support"/><div><h2>Still Have a Question?</h2><p>Our team is ready to help you.</p></div><Link href="/contact">Contact Us <span aria-hidden="true">→</span></Link></section></div><svg className="contact-bottom-wave" viewBox="0 0 1440 85" preserveAspectRatio="none" aria-hidden="true"><path d="M0 25Q120-12 300 44T850 85H0Z" fill="#00a8bd"/><path d="M0 60Q330 115 720 65T1440 0V85H0Z" fill="#00b8eb"/><path d="M500 85Q910 90 1190 36T1440 29V85Z" fill="#064d99"/></svg></div>}
