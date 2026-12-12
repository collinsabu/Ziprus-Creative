export function fixedLineAmount(pricing:string,price:unknown,quantity:unknown):number|null{
 if(pricing!=="fixed"||typeof price!=="number"||!Number.isSafeInteger(price)||price<=0||typeof quantity!=="number"||!Number.isSafeInteger(quantity)||quantity<1||quantity>10000)return null;
 const n=price*quantity;return Number.isSafeInteger(n)?n:null;
}
export function fixedBasketSummary(lines:{pricing:string;pricePence:unknown;quantity:unknown}[]){
 let fixedSubtotal=0,unpriced=0;
 for(const line of lines){const amount=fixedLineAmount(line.pricing,line.pricePence,line.quantity);if(amount===null){unpriced++;continue;}fixedSubtotal+=amount;if(!Number.isSafeInteger(fixedSubtotal))return {fixedSubtotal:null,unpriced:lines.length};}
 return {fixedSubtotal,unpriced};
}
