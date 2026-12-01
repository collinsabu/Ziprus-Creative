export const categoryFamilies=[
 {id:"printing",label:"Printing",children:["business-cards","flyers-brochures","banners-signage","stickers-labels"],tabs:["Business Cards","Flyers","Brochures","Banners","Stickers"],facets:["Material","Size","Colour","Turnaround"],flags:["Design included","Bulk order"]},
 {id:"personalised-gifts",label:"Personalised Gifts",children:["ceramic-mugs","water-bottles","corporate-gift-sets","keyrings","notebooks","travel-mugs"],tabs:["Mugs","Drinkware","Gift Sets","Keyrings","Notebooks"],facets:["Occasion","Material"],flags:["Design included","Bulk order"]},
 {id:"clothing-sportswear",label:"Clothing & Sportswear",children:[],tabs:["T-Shirts","Polos","Hoodies","Jackets","Sportswear"],facets:["Size","Colour","Brand / Range"],flags:["Print or embroidery","Bulk order"]},
 {id:"corporate-merchandise",label:"Corporate Merchandise",children:["notebooks","water-bottles","travel-mugs","corporate-gift-sets"],tabs:["Notebooks","Pens","Drinkware","Tech Gifts","Office Essentials"],facets:["Material","Branding Method"],flags:["Design included","Bulk order"]},
 {id:"event-packages",label:"Event Packages",children:[],tabs:["Exhibition","Corporate Events","Field Events","Launch Packages"],facets:["Event Size","Items Included"],flags:["Design included","Setup support"]},
 {id:"packaging",label:"Packaging",children:["stickers-labels"],tabs:["Boxes","Paper Bags","Labels","Pouches","Stickers"],facets:["Size","Material","Finish","Quantity"],flags:["Custom print","Bulk order"]}
];
export const attributeNames=["Material","Size","Colour","Turnaround","Occasion","Brand / Range","Branding Method","Event Size","Items Included","Finish","Quantity"];
export const flagNames=["Design included","Bulk order","Print or embroidery","Setup support","Custom print"];
export const familyFor=(id:string)=>categoryFamilies.find(f=>f.id===id)||categoryFamilies.find(f=>f.children.includes(id));
const types:Record<string,string>={"business-cards":"Business Cards","banners-signage":"Banners","stickers-labels":"Stickers","ceramic-mugs":"Mugs","water-bottles":"Drinkware","travel-mugs":"Drinkware","corporate-gift-sets":"Gift Sets","keyrings":"Keyrings","notebooks":"Notebooks"};
export function inferType(o:{category:string;name:string;productType?:string}){if(o.productType)return o.productType;if(types[o.category])return types[o.category];const s=o.name.toLowerCase();if(s.includes("polo"))return "Polos";if(s.includes("flyer"))return "Flyers";if(s.includes("brochure"))return "Brochures";return "";}
