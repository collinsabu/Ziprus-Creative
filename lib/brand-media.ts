import "server-only";
export const mediaSlots = {
 logo: {id:"ziprus-creative/homepage/logo",label:"Official company logo",description:"Use the approved wide logo, preferably on white or transparent background.",width:1600},
 footerLogo: {id:"ziprus-creative/website/footer-logo",label:"Footer logo",description:"Independent logo for the navy footer. Transparent PNG or WebP recommended.",width:1000},
 logoDark: {id:"ziprus-creative/website/logo-dark",label:"Official logo for navy menus",description:"Upload the approved full-colour logo with white lettering and transparent background, suitable for a navy menu.",width:1400},
 shop: {id:"ziprus-creative/homepage/shop",label:"Shop Products image",description:"Branded shirt, mug and cap from the approved welcome mockup.",width:1000},
 confirmation: {id:"ziprus-creative/website/order-confirmation",label:"Order Confirmation artwork",description:"High-resolution branded shopping bag and ceramic mug artwork for the order received page. Use original artwork at least 1200 pixels wide.",width:1600},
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
