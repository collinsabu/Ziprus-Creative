export const managementQuestions=[
 {id:"today",label:"What emails have we received today?"},
 {id:"urgent",label:"Did we receive any important emails today?"},
 {id:"opportunities",label:"What printing, design or digital business opportunities have we received today?"},
 {id:"followups",label:"Which customers require follow-ups?"},
 {id:"quotations",label:"Which quotations need management attention?"},
 {id:"priorities",label:"What should I prioritise today?"},
 {id:"subscribers",label:"How many confirmed newsletter subscribers do we have?"},
 {id:"eligible",label:"How many contacts are eligible for marketing campaigns?"},
 {id:"groups",label:"Which audience group has the most subscribers?"},
 {id:"schedules",label:"Are there any scheduled campaigns?"},
 {id:"resend",label:"Is our Resend integration working?"},
 {id:"campaign-focus",label:"What should our next marketing campaign focus on?"},
 {id:"marketing-attention",label:"What marketing activities require my attention?"},
 {id:"campaign-performance",label:"How are our email campaigns performing?"},
 {id:"website-today",label:"How many website views did we get today?"},
 {id:"website-yesterday",label:"How many website views did we get yesterday?"},
 {id:"seo-performance",label:"How is our website performing on Google and Bing?"},
 {id:"seo-keywords",label:"Which search keywords should we review?"},
 {id:"seo-pages",label:"Which website pages need SEO review?"},
 {id:"seo-indexing",label:"What is our indexing and IndexNow status?"},
 {id:"seo-priorities",label:"What SEO improvements should we prioritise?"}
] as const;
export type ManagementQuestion=typeof managementQuestions[number]["id"];
export type ManagementItem={title:string;detail:string;href:string};
export type ManagementSource={label:string;status:"ok"|"partial"|"unavailable"|"not-configured"|"limited";detail:string;items:ManagementItem[];count?:number};
export type ManagementAnswer={status:"idle"|"ok"|"forbidden"|"limited"|"invalid"|"unsupported"|"unavailable";question?:ManagementQuestion;asOf?:string;ukDate?:string;sources?:ManagementSource[]};
export function parseManagementQuestion(value:unknown):ManagementQuestion|null{
 return typeof value==="string"&&managementQuestions.some(q=>q.id===value)?value as ManagementQuestion:null;
}
export function londonDate(date:Date){
 const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
 const get=(type:string)=>parts.find(p=>p.type===type)?.value||"";
 return get("year")+"-"+get("month")+"-"+get("day");
}

export const marketingQuestionIds=["subscribers","eligible","groups","schedules","resend","campaign-focus","marketing-attention","campaign-performance"] as const;
export type MarketingQuestion=typeof marketingQuestionIds[number];
export function isMarketingQuestion(q:ManagementQuestion|undefined):q is MarketingQuestion{return marketingQuestionIds.some(x=>x===q);}
export const seoQuestionIds=["seo-performance","seo-keywords","seo-pages","seo-indexing","seo-priorities"] as const;
export type SeoQuestion=typeof seoQuestionIds[number];
export function isSeoQuestion(q:ManagementQuestion|undefined):q is SeoQuestion{return seoQuestionIds.some(id=>id===q);}
export function classifyManagementQuestion(raw:string):ManagementQuestion|null{
 const q=raw.trim().toLowerCase();
 // Exact supported labels and bounded read-only paraphrases; never send or mutate records.
 if(!q||q.length>240)return null;
 const exact=managementQuestions.find(x=>x.label.toLowerCase().replace(/\?$/,"")===q.replace(/\?$/,""));if(exact)return exact.id;
 // GA4 property-day questions, not search impressions or realtime visitors.
 if(!/\b(send|delete|publish|create|change|update|remove|last|week|month|year|tomorrow|between|since|before|after|realtime|real.time|right now|google search|bing|impressions|clicks)\b/.test(q)&&/\b(website|site|pageviews?|page views?|ga4|analytics)\b/.test(q)&&/\b(views?|pageviews?|visits?|visitors?|users?|sessions?|traffic)\b/.test(q)){
  const today=/\btoday\b/.test(q),yesterday=/\byesterday\b/.test(q);
  if(today!==yesterday)return today?"website-today":"website-yesterday";
 }
 // Narrow SEO paraphrases; only supported default report periods, never commands.
 if(!/\b(yesterday|tomorrow|last|week|month|year|between|since|before|after|send|delete|publish|create|change|update|remove|automatically)\b/.test(q)){
  const matches:SeoQuestion[]=[];
  if(/\b(indexnow|indexing|indexed)\b/.test(q)&&/\b(status|working|connected|how many|pages|check)\b/.test(q))matches.push("seo-indexing");
  if(/\b(keywords?|search terms?|search queries)\b/.test(q)&&/\b(review|target|opportunities|recommend|which|prioriti[sz]e)\b/.test(q))matches.push("seo-keywords");
  if(/\b(pages?|products?|services?)\b/.test(q)&&/\b(seo|search)\b/.test(q)&&/\b(review|underperforming|improve|attention|which)\b/.test(q))matches.push("seo-pages");
  if(/\b(seo|search)\b/.test(q)&&/\b(priorities|prioriti[sz]e|improvements?|recommendations?)\b/.test(q)&&!matches.length)matches.push("seo-priorities");
  if(/\b(google|bing|seo|search)\b/.test(q)&&/\b(performance|performing|clicks|impressions|traffic|visibility)\b/.test(q)&&!matches.length)matches.push("seo-performance");
  if(matches.length)return matches.length===1?matches[0]:null;
 }
 const marketingMatches:ManagementQuestion[]=[];
 if(!/\b(yesterday|last|tomorrow|week|month|year|between|since|before|after|send|delete|move|publish|create|change|update|automatically|remove|unsubscribe|subscribe)\b/.test(q)){
 if(/\b(how many|count|number of)\b/.test(q)&&/\bsubscribers?\b/.test(q)&&!/\b(eligible|groups?|audiences?|pending|unsubscribed|suppressed)\b/.test(q))marketingMatches.push("subscribers");
 if(/\b(how many|count|number of)\b/.test(q)&&/\beligible\b/.test(q)&&/\b(contacts?|subscribers?|recipients?|audiences?)\b/.test(q))marketingMatches.push("eligible");
 if(/\b(groups?|segments?|audiences?)\b/.test(q)&&/\b(most|largest|biggest|breakdown|by group)\b/.test(q)&&/\b(subscribers?|contacts?|eligible)\b/.test(q))marketingMatches.push("groups");
 if(/\b(scheduled|scheduling|scheduler)\b/.test(q)&&/\b(campaigns?|working|status|connection)\b/.test(q))marketingMatches.push("schedules");
 if(/\b(resend|webhooks?)\b/.test(q)&&/\b(working|status|connected|integration|verified|connection)\b/.test(q))marketingMatches.push("resend");
 if(/\b(campaigns?)\b/.test(q)&&/\b(focus|recommend|recommendation|ideas?)\b/.test(q)&&/\b(marketing|email|newsletter)\b/.test(q))marketingMatches.push("campaign-focus");
 if(/\bmarketing\b/.test(q)&&/\b(attention|priorities|prioriti[sz]e)\b/.test(q))marketingMatches.push("marketing-attention");
 if(/\b(campaigns?)\b/.test(q)&&/\b(performance|performing|analytics|delivery results)\b/.test(q))marketingMatches.push("campaign-performance");
 }
 if(marketingMatches.length)return marketingMatches.length===1?marketingMatches[0]:null;
 if(!q||q.length>240||/\b(yesterday|last|tomorrow|week|month|year|between|since|before|after|next|send|delete|move|publish|create|change|update|automatically|unread|unanswered|unreplied|replied|sent|outbox|spam|junk|trash|archive|attachment|attachments|unresponded|not replied|not answered|not responded|how much|total value|revenue|profit)\b|\b\d{1,4}[/-]\d{1,2}\b/.test(q))return null;
 const matches:ManagementQuestion[]=[];
 if(/\b(prioriti[sz]e|priorities|what should i do|what needs attention)\b/.test(q))matches.push("priorities");
 if(/\b(follow[ -]?ups?|follow up|chase|reminders?)\b/.test(q))matches.push("followups");
 if(/\b(quotations?|quotes?|estimates?)\b/.test(q))matches.push("quotations");
 if(/\b(opportunities|opportunity|leads?|enquiries|enquiry|potential customers|printing requests|design requests)\b/.test(q))matches.push("opportunities");
 if(/\b(urgent|important|time.sensitive|complaints?|attention)\b/.test(q)&&/\b(emails?|inbox|messages?|mail)\b/.test(q))matches.push("urgent");
 if(!matches.length&&/\b(emails?|inbox|messages?|mail)\b/.test(q)&&/\b(today|received|arrived|new)\b/.test(q))matches.push("today");
 return matches.length===1?matches[0]:null;
}
