import "server-only";
import {communicationStaff} from "@/lib/creative-communication";
import {publishedKnowledge,searchKnowledge,type KnowledgeRecord} from "@/lib/hannah-knowledge";
import {marketingPerformance,shiftDay} from "@/lib/creative-marketing-performance";
import {ukToday} from "@/lib/creative-finance";
export const sectorIdeas=[
 {id:"startups",name:"Start-ups & small businesses",goal:"Help new businesses present a consistent brand.",shop:["business cards","printing"],business:["/business-solutions/packages/launch-my-business","/business-solutions/website-development"],channel:"LinkedIn / Instagram",angle:"A consistent first impression, from printed materials to a website."},
 {id:"corporate",name:"Corporate teams",goal:"Support branded merchandise and professional communications.",shop:["corporate merchandise","corporate gift sets"],business:["/business-solutions/graphic-design-branding","/business-solutions/print-corporate"],channel:"LinkedIn / Facebook",angle:"Branded materials for clients, colleagues and events."},
 {id:"clubs",name:"Sports clubs & community groups",goal:"Explore club branding and online presence.",shop:["clothing sportswear","event packages"],business:["/business-solutions/packages/football-club-in-a-box","/business-solutions/graphic-design-branding"],channel:"Instagram / Facebook",angle:"Combine club identity with practical digital tools."},
 {id:"events",name:"Events & gift buyers",goal:"Promote personalised products and event materials.",shop:["personalised gifts","event packages"],business:["/business-solutions/graphic-design-branding"],channel:"Instagram / Pinterest",angle:"Personalised gifts and coordinated event artwork."},
 {id:"services",name:"Local service businesses",goal:"Help small teams improve online enquiries and workflows.",shop:["business cards","flyers"],business:["/business-solutions/website-development","/business-solutions/crm-erp"],channel:"LinkedIn / Facebook",angle:"Make it easier for customers to discover and contact a business."}
] as const;
function pick(records:KnowledgeRecord[],queries:readonly string[],division:"shop"|"business"){
 const pool=records.filter(r=>division==="shop"?r.kind==="product"||r.kind==="package"||r.kind==="category":r.kind==="service"||r.kind==="solution");
 for(const q of queries){const found=searchKnowledge(pool,q).find(r=>q.startsWith("/")||r.name.toLowerCase().includes(q.toLowerCase())||r.group.toLowerCase().includes(q.toLowerCase())||q.split(" ").every(t=>(r.name+" "+r.group).toLowerCase().includes(t)));if(found)return found;}
 return null;
}
export async function hannahMarketingPlan(){
 if(!await communicationStaff())throw Error("Forbidden");
 const [marketing,knowledge]=await Promise.allSettled([marketingPerformance(7),publishedKnowledge()]);
 const m=marketing.status==="fulfilled"?marketing.value:null,k=knowledge.status==="fulfilled"?knowledge.value:null;
 const sectors=k?sectorIdeas.map(s=>({id:s.id,name:s.name,goal:s.goal,channel:s.channel,angle:s.angle,shop:pick(k.records,s.shop,"shop"),business:pick(k.records,s.business,"business")})):[];
 const opportunities=sectors.filter(s=>s.shop||s.business);
 const priorities:{label:string;detail:string;href:string}[]=[];
 const root="/admin?section=communication";
 if(m){
 if(m.dueReplies>0)priorities.push({label:"Follow up with customers",detail:m.dueReplies+" recorded conversations have follow-ups due.",href:root+"&view=inbox&kind=conversations&status=due"});
 if(m.newIdeas+m.newOrders>0)priorities.push({label:"Review new website requests",detail:(m.newIdeas+m.newOrders)+" requests currently have new status.",href:root+"&view=inbox&status=new"});
 if(m.awaiting>0)priorities.push({label:"Review outstanding quotations",detail:m.awaiting+" unexpired quotations are awaiting a response; check each case before following up.",href:"/admin?section=quotations&status=awaiting"});
 if(m.duePosts>0)priorities.push({label:"Review planned social content",detail:m.duePosts+" posts are due for manual publication.",href:root+"&view=social&status=due"});
 if(m.held>0)priorities.push({label:"Review held newsletter campaigns",detail:m.held+" campaigns are held. Do not send until provider setup and explicit delivery approval.",href:root+"&view=campaigns&status=reviewed-held"});
 }
 const today=ukToday(),weekday=new Date(today+"T12:00:00Z").getUTCDay(),monday=shiftDay(today,-((weekday+6)%7));
 const selected=opportunities.slice(0,3),at=(i:number)=>selected[i]||null;
 const week=[
 {day:"Monday",date:shiftDay(monday,0),title:"Review sales and set priorities",detail:"Review new requests and due follow-ups; agree a realistic weekly goal.",sector:null,href:root+"&view=overview"},
 {day:"Tuesday",date:shiftDay(monday,1),title:"Prepare a product spotlight",detail:"Use approved artwork, confirmed product details and a customer-facing call to action.",sector:at(0),href:root+"&view=social"},
 {day:"Wednesday",date:shiftDay(monday,2),title:"Prepare a Business Solutions post",detail:"Explain a useful customer outcome without promising unconfirmed scope, prices or delivery.",sector:at(1),href:root+"&view=social"},
 {day:"Thursday",date:shiftDay(monday,3),title:"Review SEO and prepare a helpful guide",detail:"Use customer questions to identify useful content; check existing page metadata.",sector:at(2),href:root+"&view=seo&kind=content"},
 {day:"Friday",date:shiftDay(monday,4),title:"Review outcomes and next steps",detail:"Review actual enquiries, quotations and manually recorded publications; prepare next week.",sector:null,href:root+"&view=overview"}];
 return {today,monday,marketingAvailable:!!m,knowledgeAvailable:!!k,truncated:k?.truncated||false,priorities,opportunities,week};
}
