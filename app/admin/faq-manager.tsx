import Link from "next/link";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath,updateTag} from "next/cache";
import {currentStaff} from "@/lib/cms-auth";
import {canManageFooter} from "./footer-manager";
import {faqCollection,readFaq,defaultFaq,faqDefaults,topicKeys,type FaqRecord,type FaqContent,type TopicKey,type Question} from "@/lib/faq-settings";
import {mediaConfigured,mediaSlots,mediaUrl} from "@/lib/brand-media";
import {MediaManager} from "./media-manager";
const fields:{key:keyof FaqContent;label:string;limit:number}[]=[{key:"eyebrow",label:"Banner label",limit:60},{key:"heading",label:"Banner heading",limit:100},{key:"description",label:"Banner subtitle",limit:300},{key:"imageAlt",label:"Banner alternative text",limit:180},{key:"seoTitle",label:"SEO title",limit:120},{key:"seoDescription",label:"SEO description",limit:300}];
const back=(q:string)=>redirect("/admin?section=faq&"+q);
async function saveFaq(form:FormData){"use server";
 const user=await currentStaff();if(!canManageFooter(user))redirect("/admin?error=forbidden");
 const value=(key:string)=>String(form.get(key)||"").trim(),revision=Number(value("revision")),mode=value("mode");
 let f:FaqRecord;try{f=await readFaq();}catch{return back("error=faq-db");}
 if(revision!==f.revision)return back("error=faq-conflict");
 if(mode==="content"){
  const content={...faqDefaults};for(const field of fields){const v=value(field.key);if(!v||v.length>field.limit)return back("error=faq");content[field.key]=v;}
  const topics=f.topics.map(t=>({...t,label:value("topic-"+t.id),order:Number(value("order-"+t.id))}));
  if(topics.some(t=>!t.label||t.label.length>60||!Number.isInteger(t.order)||t.order<0||t.order>99))return back("error=faq");
  f={...f,content,topics};
 }else if(mode==="question"){
  const id=value("id"),topic=value("topic") as TopicKey,question=value("question"),answer=value("answer"),order=Number(value("order"));
  if(!topicKeys.includes(topic)||!question||question.length>180||!answer||answer.length>1800||!Number.isInteger(order)||order<0||order>9999||(!id&&f.questions.length>=200)||(id&&!f.questions.some(q=>q.id===id)))return back("error=faq");
  const q:Question={id:id||randomUUID(),topic,question,answer,order,published:form.get("published")==="on"};
  f={...f,questions:id?f.questions.map(item=>item.id===id?q:item):[...f.questions,q]};
 }else return back("error=faq");
 try{const col=await faqCollection();await col.updateOne({_id:"faq"},{$setOnInsert:defaultFaq()},{upsert:true});const {_id,...rest}=f;const result=await col.updateOne({_id:"faq",revision},{$set:{...rest,revision:revision+1,updatedAt:new Date(),updatedBy:user!._id}});if(!result.matchedCount)return back("error=faq-conflict");}catch(e){if(e instanceof Error&&e.message==="NEXT_REDIRECT")throw e;return back("error=faq-db");}
 updateTag("ziprus-faq");revalidatePath("/faqs");back("notice=faq-saved");
}
function QuestionEditor({q,f}:{q?:Question;f:FaqRecord}){return <form action={saveFaq} className="staff-form"><input type="hidden" name="revision" value={f.revision}/><input type="hidden" name="mode" value="question"/><input type="hidden" name="id" value={q?.id||""}/><label>Topic<select name="topic" defaultValue={q?.topic||"general"}>{[...f.topics].sort((a,b)=>a.order-b.order).map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label><label>Question<input name="question" required maxLength={180} defaultValue={q?.question||""}/></label><label>Answer<textarea name="answer" required rows={4} maxLength={1800} defaultValue={q?.answer||""}/></label><label>Display order<input name="order" type="number" min={0} max={9999} required defaultValue={q?.order??f.questions.length}/></label><label className="footer-check"><input name="published" type="checkbox" defaultChecked={q?.published??false}/> Published on website</label><button className="action" type="submit">{q?"Save question":"Add question"}</button></form>}
export async function FaqManager(){
 if(!canManageFooter(await currentStaff()))redirect("/admin?error=forbidden");
 let f:FaqRecord;try{f=await readFaq();}catch{return <><h1>FAQ Management</h1><p role="alert">Settings temporarily unavailable.</p></>;}
 return <><p className="eyebrow">Website &amp; Content</p><h1>FAQ Management</h1><p>Manage page artwork, topic labels, SEO, and questions. Unpublished answers remain private.</p><Link className="back" href="/faqs">View FAQs →</Link><h2>Banner artwork</h2><MediaManager slots={[{key:"faqBanner",label:mediaSlots.faqBanner.label,description:mediaSlots.faqBanner.description,url:mediaUrl("faqBanner")}]} enabled={mediaConfigured()}/><form action={saveFaq} className="staff-form footer-manager-form"><input type="hidden" name="mode" value="content"/><input type="hidden" name="revision" value={f.revision}/><section className="cms-media-card"><h2>Page content &amp; SEO</h2>{fields.map(field=><label key={field.key}>{field.label}<input name={field.key} required maxLength={field.limit} defaultValue={f.content[field.key]}/></label>)}<h2>Topic labels and order</h2>{f.topics.map(t=><div key={t.id} className="faq-admin-topic"><label>Topic name<input name={"topic-"+t.id} required maxLength={60} defaultValue={t.label}/></label><label>Order<input type="number" name={"order-"+t.id} required min={0} max={99} defaultValue={t.order}/></label></div>)}<button className="action" type="submit">Save page settings</button></section></form><section className="cms-media-card faq-admin-questions"><h2>Questions &amp; answers</h2><p>{f.questions.filter(q=>q.published).length} published · {f.questions.filter(q=>!q.published).length} drafts. Uncheck Published to hide a question.</p><details><summary>Add a new question</summary><QuestionEditor f={f}/></details>{[...f.topics].sort((a,b)=>a.order-b.order).map(t=><section key={t.id}><h3>{t.label}</h3>{f.questions.filter(q=>q.topic===t.id).sort((a,b)=>a.order-b.order).map(q=><details key={q.id}><summary>{q.question} · {q.published?"Published":"Draft"}</summary><QuestionEditor q={q} f={f}/></details>)}</section>)}</section></>;
}
