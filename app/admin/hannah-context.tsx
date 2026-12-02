import Link from "next/link";
import {communicationStaff} from "@/lib/creative-communication";
import {aiConfigured} from "@/lib/creative-assistant";
import {AssistantComposer} from "./assistant-composer";
import {AdminIcon} from "./admin-icon";
const contexts:Record<string,{task:string;title:string;brief:string}>={
 catalogue:{task:"product-copy",title:"Product descriptions & SEO",brief:"Help me write a product description and SEO metadata. I will provide the confirmed product details."},
 services:{task:"service-copy",title:"Service content & SEO",brief:"Help me write a Business Solutions service page. I will provide the confirmed service scope."},
 blog:{task:"blog-article",title:"Blog articles & guides",brief:"Help me draft a useful article for UK customers. I will provide the topic and facts."},
 pipeline:{task:"sales",title:"Sales opportunities",brief:"Recommend practical sales follow-up priorities using the available information."},
 orders:{task:"customer-reply",title:"Customer reply drafting",brief:"Help me draft a response to an order enquiry. I will describe the situation without personal details."},
 ideas:{task:"customer-reply",title:"Enquiry reply drafting",brief:"Help me draft a response to an enquiry. I will describe the situation without personal details."},
 quotations:{task:"sales",title:"Quotation follow-up",brief:"Suggest a professional follow-up approach for requested quotations. Do not promise prices or deadlines."},
 jobs:{task:"operations",title:"Job priorities",brief:"Help me review operational priorities using the available information."},
 designs:{task:"operations",title:"Artwork approval priorities",brief:"Suggest how to prioritise artwork reviews and reminders without claiming approval."},
 procurement:{task:"operations",title:"Supplier & delivery priorities",brief:"Help me assess procurement and delivery priorities using the available information."},
 finance:{task:"finance",title:"Financial briefing",brief:"Explain available internal billing and outstanding balances, distinguishing receipts from accepted quotations."},
 "communication:overview":{task:"marketing",title:"Marketing priorities",brief:"Suggest the next practical marketing activities for Ziprus Creative."},
 "communication:social":{task:"social-caption",title:"Social media content",brief:"Draft a social media caption for Ziprus Creative. I will provide the platform and confirmed product or service details."},
 "communication:seo":{task:"seo-content",title:"SEO research & content",brief:"Suggest customer-focused SEO ideas for Cardiff and UK customers. Do not invent search volumes or ranking data."},
 "communication:inbox":{task:"customer-reply",title:"Customer response drafting",brief:"Draft a professional reply to an anonymised customer situation. I will provide only non-identifying details."},
 "communication:campaigns":{task:"newsletter",title:"Newsletter campaign copy",brief:"Draft a newsletter for Ziprus Creative. I will provide the campaign goal and confirmed offer details."},
 "communication:sms":{task:"sms-copy",title:"SMS drafting",brief:"Help me draft a concise SMS. I will specify whether it is a service update or a promotional campaign."}
};
export async function HannahContext({section,view,kind}:{section:string;view?:string;kind?:string}){
 if(!await communicationStaff())return null;
 const key=section==="communication"?"communication:"+(view==="campaigns"&&kind==="sms"?"sms":view||"overview"):section;
 const context=contexts[key];if(!context)return null;
 return <details className="cms-media-card hannah-context" key={key}><summary><span className="hannah-symbol"><AdminIcon kind="sparkles"/></span><span><strong>Ask Hannah</strong><small>{context.title} · Drafting and guidance</small></span><span className="hannah-context-expand">Open assistant ⌄</span></summary><p className="overview-note">This uses the same Hannah assistant. Only the generic task is prefilled; no customer record, current form contents or private information is automatically included. You can explicitly include matching published catalogue sources. Copy a reviewed response into your existing editor when needed. Nothing is saved, sent or published automatically.</p><AssistantComposer key={key} enabled={aiConfigured()} initialTask={context.task} initialBrief={context.brief}/><Link className="sales-open-link" href="/admin?section=assistant">Open Hannah’s full business briefing →</Link></details>;
}
