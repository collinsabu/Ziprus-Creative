// Explicit, conservative launch batch. No wildcard /shop crawl permission.
export const commercialCategorySlugs=["printing","banners-signage","ceramic-mugs","clothing-sportswear"] as const;
export const commercialOrigin="https://zipruscreative.co.uk";
export function commercialProduction(){return process.env.VERCEL_ENV==="production";}
export function commercialCategoryAllowed(slug:string){return commercialProduction()&&commercialCategorySlugs.some(s=>s===slug);}
