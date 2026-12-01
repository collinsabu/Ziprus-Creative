import type { Category } from "@/lib/shop-catalogue";
const paths:Record<string,string[]>={
 printing:["M7 8V3h10v5M7 17H4V9h16v8h-3","M7 14h10v7H7zM16 11h1"],
 "personalised-gifts":["M3 8h18v4H3zM5 12v9h14v-9M12 8v13","M12 8C3 8 4 1 8 3c2 0 4 5 4 5M12 8c9 0 8-7 4-5-2 0-4 5-4 5"],
 "corporate-merchandise":["M4 7h16v14H4zM8 7V4h8v3M4 12h16M10 11v3h4v-3"],
 "clothing-sportswear":["M8 3 3 6l-2 5 5 2 1-3v11h10V10l1 3 5-2-2-5-5-3c-1 4-7 4-8 0Z"],
 "event-packages":["M4 21 8 7l9 10L4 21ZM9 11l5 6M15 3v4M19 7h3M18 2l2 2"],
 packaging:["M3 6 12 2l9 4v12l-9 4-9-4V6ZM3 6l9 5 9-5M12 11v11M7 4l9 5"]
};
export function ShopVisual({category}:{category:Category}){
 if(category.imageUrl)return <img className="shop-category-image" src={category.imageUrl} alt={category.imageAlt||category.name} loading="lazy" width={480} height={300}/>;
 return <div className="shop-category-placeholder" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">{(paths[category._id]||paths.packaging).map((d,i)=><path key={i} d={d}/>)}</svg></div>;
}
