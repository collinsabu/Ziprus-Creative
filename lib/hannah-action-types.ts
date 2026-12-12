export const actionRoot="/admin?section=assistant&view=actions";
export const actionKinds=["task","social","newsletter","campaign","customer-reply"] as const;
export type ActionKind=typeof actionKinds[number];
export const actionLabels:Record<ActionKind,string>={task:"Management task",social:"Social media draft",newsletter:"Newsletter draft",campaign:"Campaign brief", "customer-reply":"Customer reply draft"};
export const actionChannels=["facebook","instagram","linkedin","google-business"] as const;
export type ActionChannel=typeof actionChannels[number];
export const actionStatuses=["draft","approved","rejected","transferred"] as const;
export type ActionStatus=typeof actionStatuses[number];
export const actionDestinations:Record<ActionKind,string>={task:"/admin?section=assistant&view=tasks",social:"/admin?section=communication&view=social",newsletter:"/admin?section=communication&view=campaigns",campaign:"/admin?section=communication&view=overview&kind=campaign-planner","customer-reply":"/admin?section=communication&view=inbox"};
export const directAction=(k:ActionKind)=>k==="task"||k==="social"||k==="newsletter";
export function validActionContent(kind:ActionKind,title:string,body:string,channel:string){
 if(!title.trim()||title.length>120||!body.trim()||body.length>3000)return false;
 if(kind==="task"&&body.length>2000)return false;
 if(kind==="newsletter"&&/[\r\n]/.test(title))return false;
 if(kind==="social"&&(!actionChannels.some(v=>v===channel)||channel==="google-business"&&body.length>1500))return false;
 return true;
}
export const actionQuestions=[{id:"actions-review",label:"Which Hannah action proposals are awaiting approval?"},{id:"actions-approved",label:"Which Hannah action proposals have been approved?"},{id:"actions-transferred",label:"Which Hannah action proposals have been transferred into business drafts?"}] as const;
export type ActionQuestion=typeof actionQuestions[number]["id"];
export const isActionQuestion=(q:string):q is ActionQuestion=>actionQuestions.some(v=>v.id===q);
