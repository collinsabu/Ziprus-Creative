import Link from "next/link";
import {IdeaArtwork} from "@/components/idea-form";
import {serviceUrl,type Service} from "@/lib/business-services";
import {mediaUrl} from "@/lib/brand-media";

export function RelatedBusinessServices({services,excludeId}:{services:Service[];excludeId?:Service["id"]|null}){
 const related=services.filter(s=>s.published&&s.id!==excludeId);
 if(!related.length)return null;
 return <section className="related-business-services" aria-label="Explore other services">
  <h2 className="content-section-title">Explore other services</h2>
  <p className="solutions-intro">Discover more ways Ziprus Creative can support your business.</p>
  <div className="related-business-grid">
   {related.map(s=><Link key={s.id} href={serviceUrl(s.id)} className="related-business-card" aria-label={"Visit "+s.name}>
    <div className="related-business-art" aria-hidden="true"><IdeaArtwork url={s.imageUrl||mediaUrl(s.slot)} fallback={null} alt={s.alt} lazy/></div>
    <div className="related-business-copy"><h3>{s.name}</h3><p>{s.description}</p><span className="related-business-cta">Learn More <span aria-hidden="true">→</span></span></div>
   </Link>)}
  </div>
 </section>;
}
