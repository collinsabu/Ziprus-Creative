export const alertsRoot="/admin?section=assistant&view=alerts";
export const alertQuestions=[{id:"alerts-all",label:"What smart business alerts require my attention?"},{id:"alerts-sales",label:"Which sales and customer follow-up alerts require attention?"},{id:"alerts-traffic",label:"What does our latest website traffic trend check say?"}] as const;
export type AlertQuestion=typeof alertQuestions[number]["id"];
export const isAlertQuestion=(q:string):q is AlertQuestion=>alertQuestions.some(v=>v.id===q);
export type Trend={state:"available"|"insufficient"|"unavailable";detail:string;previous:number|null;recent:number|null;change:number|null;from:string;to:string;previousFrom:string;previousTo:string;timezone:string};
const shift=(day:string,n:number)=>new Date(Date.parse(day+"T12:00:00Z")+n*86400000).toISOString().slice(0,10);
export function trafficComparison(day:string,timezone:string,rows:{date:string;views:number}[]|null,limited:boolean):Trend{
 // Allow three full calendar days for recent processing; use disjoint seven-day windows.
 const recentTo=shift(day,-4),from=shift(recentTo,-6),previousTo=shift(from,-1),previousFrom=shift(previousTo,-6);
 const empty={previous:null,recent:null,change:null,from,to:recentTo,previousFrom,previousTo,timezone};
 if(!rows||limited)return {...empty,state:"unavailable",detail:"Trend data unavailable or reporting limited."};
 const map=new Map(rows.map(r=>[r.date.replace(/^(\d{4})(\d{2})(\d{2})$/,"$1-$2-$3"),r.views]));
 const days=Array.from({length:14},(_,i)=>shift(previousFrom,i));
 if(days.some(d=>!map.has(d)||!Number.isFinite(map.get(d))||map.get(d)!<0))return {...empty,state:"insufficient",detail:"Both complete seven-day periods are required. Missing days are not assumed zero."};
 const previous=days.slice(0,7).reduce((n,d)=>n+map.get(d)!,0),recent=days.slice(7).reduce((n,d)=>n+map.get(d)!,0);
 if(previous<30)return {...empty,previous,recent,state:"insufficient",detail:"Previous period has fewer than 30 views. Too little evidence to flag a decline."};
 return {...empty,previous,recent,change:(recent-previous)/previous*100,state:"available",detail:"GA4 page views; equal non-overlapping periods, excluding the latest three full days. Data may still be revised."};
}
