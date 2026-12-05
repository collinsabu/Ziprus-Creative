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
export type ManagementAnswer={status:"idle"|"ok"|"forbidden"|"limited"|"invalid"|"unavailable";question?:ManagementQuestion;asOf?:string;ukDate?:string;sources?:ManagementSource[]};
export function parseManagementQuestion(value:unknown):ManagementQuestion|null{
 return typeof value==="string"&&managementQuestions.some(q=>q.id===value)?value as ManagementQuestion:null;
}
export function londonDate(date:Date){
 const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
 const get=(type:string)=>parts.find(p=>p.type===type)?.value||"";
 return get("year")+"-"+get("month")+"-"+get("day");
}
