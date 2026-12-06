import "server-only";
import {ideaRequests,type IdeaRequest} from "@/lib/idea-requests";
import {orderRequests,type OrderRequest} from "@/lib/order-requests";
import type {Collection} from "mongodb";
export type FormNotification={status:"pending"|"sending"|"accepted"|"failed"|"uncertain";attemptedAt?:Date;completedAt?:Date;providerId?:string;reason?:string};
type Field=[string,string];
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]||c));
const time=(d:Date)=>new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/London"}).format(d)+" (UK time)";
const money=(n:number)=>new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"}).format(n/100);
function kindOf(source:string){return source==="contact"?"Contact form":source.startsWith("business-offering:")?"Business package enquiry":source.startsWith("business:")?"Business solutions enquiry":"Custom product / design enquiry";}
function common(r:IdeaRequest|OrderRequest):Field[]{return [["Reference",r.reference],["Received",time(r.createdAt)],["Name",r.customer.name],["Email",r.customer.email],["Telephone",r.customer.phone||"Not provided"]];}
function message(title:string,fields:Field[],href:string){
 const text=title+"\n\n"+fields.map(([k,v])=>k+": "+v).join("\n\n")+"\n\nOpen saved request: "+href+"\n\nInternal notification from Ziprus Creative. No customer reply has been sent.";
 const html='<div style="background:#f1f5f9;padding:24px;font-family:Arial,sans-serif;color:#14294a"><div style="max-width:660px;margin:auto;background:white;border:1px solid #dce5ef;border-radius:14px;overflow:hidden"><div style="background:#102b52;padding:25px;color:white"><div style="font-size:13px;letter-spacing:1px;color:#b3e6f6">ZIPRUS CREATIVE · WEBSITE</div><h1 style="font-size:24px;margin:10px 0 0;color:white">'+esc(title)+'</h1></div><div style="padding:24px"><p>A new customer request has been saved in the administration portal.</p><table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px">'+fields.map(([k,v])=>'<tr><td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;vertical-align:top;width:30%;font-weight:bold">'+esc(k)+'</td><td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;vertical-align:top;white-space:pre-wrap;overflow-wrap:anywhere">'+esc(v).replace(/\n/g,"<br>")+'</td></tr>').join("")+'</table><p style="margin-top:24px"><a href="'+esc(href)+'" style="display:inline-block;padding:13px 20px;background:#0863df;color:white;text-decoration:none;border-radius:8px;font-weight:bold">Open in administration portal</a></p><p style="color:#64748b;font-size:12px">Internal notification. No customer reply has been sent. Verify any instructions before acting.</p></div></div></div>';
 return {text,html};
}
async function send<T extends IdeaRequest|OrderRequest>(col:Collection<T>,id:string,kind:"idea"|"order",build:(r:T)=>{title:string;fields:Field[]}){
 try{
 const row=await col.findOneAndUpdate({_id:id,"notification.status":"pending"} as unknown as import("mongodb").Filter<T>,{$set:{notification:{status:"sending",attemptedAt:new Date()}}} as unknown as import("mongodb").UpdateFilter<T>,{returnDocument:"after"});
 if(!row)return;
 const finish=async(status:FormNotification["status"],reason?:string,providerId?:string)=>{await col.updateOne({_id:id,"notification.status":"sending"} as unknown as import("mongodb").Filter<T>,{$set:{"notification.status":status,"notification.completedAt":new Date(),...(reason?{"notification.reason":reason}:{}),...(providerId?{"notification.providerId":providerId}:{})}} as unknown as import("mongodb").UpdateFilter<T>);};
 const to=process.env.FORM_NOTIFICATION_EMAIL?.trim(),key=process.env.CUSTOMER_RESEND_API_KEY?.trim(),from=process.env.CUSTOMER_EMAIL_FROM?.trim();
 if(!to||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(to)||!key||!from){await finish("failed","configuration");console.error("Form notification unavailable: configuration");return;}
 const {title,fields}=build(row as unknown as T),href="https://zipruscreative.co.uk/admin?section="+(kind==="idea"?"ideas":"orders")+"&request="+encodeURIComponent(id);
 const content=message(title,fields,href),reply=row.customer.email;
 let res:Response;
 try{res=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+key,"Idempotency-Key":"zc-form-"+kind+"-"+id},body:JSON.stringify({from,to:[to],subject:"[Ziprus Creative] "+title+" · "+row.reference,...content,...(/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(reply)?{reply_to:reply}:{})}),signal:AbortSignal.timeout(8000)});}
 catch{await finish("uncertain","network");console.error("Form notification outcome uncertain");return;}
 if(!res.ok){await finish(res.status>=500||res.status===409?"uncertain":"failed","provider-http-"+res.status);console.error("Form notification provider HTTP",res.status);return;}
 const data=await res.json().catch(()=>null);
 if(typeof data?.id!=="string"||!data.id){await finish("uncertain","missing-provider-id");return;}
 await finish("accepted",undefined,data.id);
 }catch{console.error("Form notification could not be recorded");}
}
export async function notifyIdeaRequest(id:string){try{await send(await ideaRequests(),id,"idea",r=>({title:"New "+kindOf(r.source),fields:[...common(r),["Source",r.source||"Website"],["Subject / project",r.title],["Message / requirements",r.description]]}));}catch{console.error("Form notification unavailable");}}
export async function notifyOrderRequest(id:string){try{await send(await orderRequests(),id,"order",r=>({title:"New order request",fields:[...common(r),["Organisation",r.customer.organisation||"Not provided"],["Items",r.items.map((item,i)=>(i+1)+". "+item.name+"\nQuantity: "+item.quantity+"\nDesign: "+item.design+(item.printType?"\nPrint: "+item.printType:"")+(item.colour?"\nColour: "+item.colour:"")+"\nCatalogue unit price: "+(item.pricePence===null?"Quotation required":money(item.pricePence))).join("\n\n")],["Instructions",r.instructions||"None"],["Payment","Order request only; no payment taken"]]}));}catch{console.error("Order notification unavailable");}}
