import "server-only";
export const mediaSlots = {
 logo: {id:"ziprus-creative/homepage/logo",label:"Official company logo",description:"Use the approved wide logo, preferably on white or transparent background.",width:1600},
 footerLogo: {id:"ziprus-creative/website/footer-logo",label:"Footer logo",description:"Independent logo for the navy footer. Transparent PNG or WebP recommended.",width:1000},
 logoDark: {id:"ziprus-creative/website/logo-dark",label:"Official logo for navy menus",description:"Upload the approved full-colour logo with white lettering and transparent background, suitable for a navy menu.",width:1400},
 shop: {id:"ziprus-creative/homepage/shop",label:"Shop Products image",description:"Branded shirt, mug and cap from the approved welcome mockup.",width:1000},
 confirmation: {id:"ziprus-creative/website/order-confirmation",label:"Order Confirmation artwork",description:"High-resolution branded shopping bag and ceramic mug artwork for the order received page. Use original artwork at least 1200 pixels wide.",width:1600},
 businessBanner: {id:"ziprus-creative/website/business-banner",label:"Business Solutions banner",description:"Standalone laptop, mug, notebook and plant artwork. Landscape, no website text; aim for 2000 pixels wide.",width:2400},
 serviceWeb: {id:"ziprus-creative/services/website",label:"Website Development artwork",description:"Laptop displaying a business website.",width:1400},
 serviceSystems: {id:"ziprus-creative/services/crm-erp",label:"CRM & ERP artwork",description:"Laptop displaying business analytics.",width:1400},
 serviceAi: {id:"ziprus-creative/services/ai",label:"AI Integration & Automation artwork",description:"AI assistant illustration.",width:1400},
 serviceDesign: {id:"ziprus-creative/services/design",label:"Graphic Design & Branding artwork",description:"Colour swatches and design materials.",width:1400},
 serviceMarketing: {id:"ziprus-creative/services/marketing",label:"Digital Marketing & SEO artwork",description:"Megaphone and social media artwork.",width:1400},
 servicePrint: {id:"ziprus-creative/services/print",label:"Print & Corporate Solutions artwork",description:"Branded stationery and corporate print.",width:1400},
 bundleLaunch: {id:"ziprus-creative/business-packages/launch",label:"Launch package artwork",description:"Standalone high-resolution package illustration, no website text.",width:1400},
 bundleGrow: {id:"ziprus-creative/business-packages/grow",label:"Grow package artwork",description:"Standalone high-resolution package illustration, no website text.",width:1400},
 bundleAutomate: {id:"ziprus-creative/business-packages/automate",label:"Automate package artwork",description:"Standalone high-resolution package illustration, no website text.",width:1400},
 bundleFootball: {id:"ziprus-creative/business-packages/football",label:"Football package artwork",description:"Standalone high-resolution package illustration, no website text.",width:1400},
 bundleChurch: {id:"ziprus-creative/business-packages/church",label:"Church package artwork",description:"Standalone high-resolution package illustration, no website text.",width:1400},
 bundleCare: {id:"ziprus-creative/business-packages/care",label:"Care package artwork",description:"Standalone high-resolution package illustration, no website text.",width:1400},
 blogBanner: {id:"ziprus-creative/website/blog-banner",label:"Blog & Resources banner",description:"High-resolution landscape creative workspace, without website text.",width:2400},
 faqBanner: {id:"ziprus-creative/website/faq-banner",label:"FAQ banner artwork",description:"High-resolution landscape printing workspace artwork without website text.",width:2400},
 aboutBanner: {id:"ziprus-creative/website/about-banner",label:"About Us banner",description:"High-resolution printing and design workspace, without page headings or buttons.",width:2400},
 aboutStudio: {id:"ziprus-creative/website/about-studio",label:"Who We Are artwork",description:"Illustrative creative studio or actual company workspace. Use sharp landscape artwork.",width:1800},
 contact: {id:"ziprus-creative/website/contact",label:"Contact Us artwork",description:"High-resolution customer support or creative workspace image. Use original artwork at least 1600 pixels wide.",width:1600},
 idea: {id:"ziprus-creative/website/submit-idea",label:"Submit Your Idea artwork",description:"Gift box, mug, bottle and notebook from the approved enquiry page.",width:1000},
 solutions: {id:"ziprus-creative/homepage/solutions",label:"Business Solutions image",description:"Laptop and smartphone from the approved welcome mockup.",width:1000}
} as const;
export type MediaSlot = keyof typeof mediaSlots;
export function isMediaSlot(value:unknown):value is MediaSlot {
 return typeof value==="string" && Object.hasOwn(mediaSlots,value);
}
export function cloudName() {
 const value=process.env.CLOUDINARY_CLOUD_NAME;
 return value && /^[a-zA-Z0-9_-]+$/.test(value) ? value : null;
}
export function mediaUrl(slot:MediaSlot) {
 const name=cloudName();
 return name ? "https://res.cloudinary.com/"+name+"/image/upload/f_auto,q_auto:best,c_limit,w_"+mediaSlots[slot].width+"/"+mediaSlots[slot].id+".webp" : null;
}
export function mediaConfigured(){return Boolean(cloudName() && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);}
