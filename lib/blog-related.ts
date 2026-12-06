// Curated public links, not arbitrary executable markup from article bodies.
type Resource={href:string;label:string};
const print={href:"/business-solutions/print-corporate",label:"Print & corporate solutions"};
const design={href:"/business-solutions/graphic-design-branding",label:"Graphic design & branding"};
const gifts={href:"/shop/corporate-merchandise",label:"Corporate merchandise"};
const website={href:"/business-solutions/website-development",label:"Website development"};
const systems={href:"/business-solutions/crm-erp",label:"CRM & ERP solutions"};
const automation={href:"/business-solutions/ai-automation",label:"AI integration & automation"};
const marketing={href:"/business-solutions/digital-marketing-seo",label:"Digital marketing & SEO"};
const links:Record<string,Resource[]>={
 "choosing-the-right-print-for-your-business":[{href:"/shop/printing",label:"Shop business printing"},{href:"/shop/flyers-brochures",label:"Flyers & brochures"},print,design],
 "five-design-tips-to-make-your-brand-stand-out":[design,website,print],
 "the-power-of-branded-corporate-gifts":[gifts,{href:"/shop/corporate-gift-sets",label:"Corporate gift sets"},{href:"/shop/ceramic-mugs",label:"Personalised ceramic mugs"}],
 "sustainable-printing-simple-ways-to-go-greener":[print,{href:"/shop/printing",label:"Explore business printing"}],
 "branded-mugs-for-business-buying-guide":[{href:"/shop/ceramic-mugs",label:"Personalised ceramic mugs"},{href:"/shop/travel-mugs",label:"Travel mugs"},gifts],
 "exhibition-printing-checklist":[{href:"/shop/banners-signage",label:"Banners & signage"},{href:"/shop/flyers-brochures",label:"Flyers & brochures"},print],
 "small-business-website-design-checklist":[website,design,marketing],
 "business-process-automation-small-business":[automation,systems,website],
 "crm-for-small-business-guide":[systems,automation,website],
 "small-business-seo-checklist":[marketing,website],
 "print-ready-artwork-bleed-guide":[design,print,{href:"/shop/printing",label:"Explore business printing"}]
};
export const relatedServices=(id:string)=>links[id]||[];
export const articleSources:Record<string,Resource[]>={
 "sustainable-printing-simple-ways-to-go-greener":[{href:"https://uk.fsc.org/paper-print",label:"FSC UK: paper and print"},{href:"https://www.gov.uk/government/publications/green-claims-code-making-environmental-claims",label:"CMA Green Claims Code"}],
 "choosing-the-right-print-for-your-business":[{href:"https://fabricforge.co.uk/pages/flyers-business-cards-stationery-printing-guide",label:"Paper sizes, finishes and artwork guide"}],
 "print-ready-artwork-bleed-guide":[{href:"https://fprint.co.uk/guides/what-is-bleed/",label:"Print bleed and safe area guide"}],
 "small-business-seo-checklist":[{href:"https://developers.google.com/search/docs/fundamentals/seo-starter-guide",label:"Google Search Central: SEO Starter Guide"}]
};
