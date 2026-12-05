export const managementQuestions=[
 {id:"today",label:"What emails have we received today?"},
 {id:"urgent",label:"Did we receive any important emails today?"},
 {id:"opportunities",label:"What printing, design or digital business opportunities have we received today?"},
 {id:"followups",label:"Which customers require follow-ups?"},
 {id:"quotations",label:"Which quotations need management attention?"},
 {id:"priorities",label:"What should I prioritise today?"}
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

export function classifyManagementQuestion(raw:string):ManagementQuestion|null{
 const q=raw.trim().toLowerCase();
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
