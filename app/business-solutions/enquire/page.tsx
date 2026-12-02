import Link from "next/link";
import {getOfferings} from "@/lib/business-offerings";
import type {Metadata} from "next";
import {IdeaForm,IdeaArtwork} from "@/components/idea-form";
import {getServices} from "@/lib/business-services";
import {mediaUrl} from "@/lib/brand-media";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Request a Business Consultation",description:"Discuss your print, design, software or digital marketing project with Ziprus Creative.",robots:{index:false,follow:true}};
export default async function Enquire({searchParams}:{searchParams:Promise<{service?:string;offering?:string}>}){const p=await searchParams;const s=(await getServices()).find(v=>v.published&&v.id===p.service);const o=(await getOfferings()).find(v=>v._id===p.offering);return <div className="solutions-enquiry"><nav className="shop-breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link><span>›</span><Link href="/business-solutions">Business Solutions</Link><span>›</span><strong>Request a Consultation</strong></nav><div className="idea-layout"><section className="idea-intro"><h1>Let’s Build Your Next Project</h1><p>{o?"Tell us about your requirements for "+o.name+".":s?"Tell us about your "+s.name+" requirements.":"Tell us about your business, what you need and what you want to achieve."} We will review your request and discuss a personalised proposal.</p><IdeaArtwork url={mediaUrl("businessBanner")} fallback={mediaUrl("solutions")} alt="Illustrative creative business workspace"/></section><IdeaForm title={o?o.name:s?s.name:"Business consultation"} source={o?"business-offering:"+o._id:s?"business:"+s.id:"business:consultation"} business/></div></div>}
