// Explicit opt-in for public commercial routes. Root metadata remains noindex for utility routes.
export const commercialOrigin="https://zipruscreative.co.uk";
export function commercialProduction(){return process.env.VERCEL_ENV==="production"||!process.env.VERCEL_ENV;}
export const publicCommercialPaths=["/","/shop","/shop/packages","/business-solutions","/about","/contact","/faqs","/delivery-information"] as const;
export function publicSearchMetadata(path:string){const index=commercialProduction();return {robots:{index,follow:index},alternates:{canonical:commercialOrigin+path}};}
