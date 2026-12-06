export const marketingGroups=[
 {id:"small-business",label:"Small businesses & start-ups"},{id:"corporate",label:"Corporate organisations"},{id:"community",label:"Churches & charities"},{id:"education",label:"Schools & education"},{id:"sports",label:"Sports clubs"},{id:"events",label:"Event organisers"},{id:"customers",label:"Existing customers"},{id:"general",label:"General contacts"}
] as const;
export type MarketingGroup=typeof marketingGroups[number]["id"];
export type CampaignAudience="all"|MarketingGroup|`event:${string}`;
export function normaliseEventName(v:unknown){if(typeof v!=="string")return null;const s=v.trim();return s&&s.length<=120&&!/[\x00-\x1f\x7f]/.test(s)?s:null;}
export function eventAudience(name:string):`event:${string}`{return `event:${name}`;}
export function eventNameForAudience(v:CampaignAudience){return v.startsWith("event:")?normaliseEventName(v.slice(6)):null;}
export function parseMarketingGroup(v:unknown):MarketingGroup|null{return typeof v==="string"&&marketingGroups.some(g=>g.id===v)?v as MarketingGroup:null;}
export function parseCampaignAudience(v:unknown):CampaignAudience|null{if(v==="all")return "all";if(typeof v==="string"&&v.startsWith("event:")){const name=normaliseEventName(v.slice(6));return name&&v===eventAudience(name)?eventAudience(name):null;}return parseMarketingGroup(v);}
export function audienceLabel(v:CampaignAudience|undefined){return v===undefined||v==="all"?"All confirmed subscribers":eventNameForAudience(v)?"Event: "+eventNameForAudience(v):marketingGroups.find(g=>g.id===v)?.label||"Unknown group";}
export type ContactInput={email:string;name:string;organisation:string;group:MarketingGroup;source:string};
export function normaliseContact(input:{email:string;name:string;organisation:string;group:unknown;source:string}):ContactInput|null{
 const email=input.email.trim().toLowerCase(),name=input.name.trim(),organisation=input.organisation.trim(),source=input.source.trim(),group=parseMarketingGroup(input.group);
 if(!group||email.length>254||!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)||email.includes("..")||name.length>180||organisation.length>180||!source||source.length>200||/[\x00-\x1f\x7f]/.test(name+organisation+source))return null;
 return {email,name,organisation,group,source};
}
// Bounded CSV parser: quoted fields, escaped double quotes, CRLF and BOM; no formula execution.
export function parseContactCsv(raw:string,source:string):{rows:ContactInput[];errors:string[]}{
 if(raw.length>100000)return {rows:[],errors:["CSV exceeds 100 KB text limit."]};
 raw=raw.replace(/^\uFEFF/,"");
 const records:string[][]=[];let row:string[]=[],field="",quoted=false,closed=false;
 function endField(){row.push(field);field="";closed=false;}
 function endRow(){endField();if(row.some(v=>v.trim()))records.push(row);row=[];}
 for(let i=0;i<raw.length;i++){
  const ch=raw[i];
  if(quoted){if(ch==='"'){if(raw[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=ch;continue;}
  if(closed&&ch!==","&&ch!=="\r"&&ch!=="\n")return {rows:[],errors:["Unexpected characters after quoted field."]};
  if(ch==='"'){if(field)return {rows:[],errors:["Invalid quote in CSV."]};quoted=true;}
  else if(ch===",")endField();
  else if(ch==="\r"||ch==="\n"){if(ch==="\r"&&raw[i+1]==="\n")i++;endRow();if(records.length>201)return {rows:[],errors:["Maximum 200 contacts per import."]};}
  else field+=ch;
 }
 if(quoted)return {rows:[],errors:["Unclosed quoted field."]};
 if(field||row.length||closed)endRow();
 if(records.length<2||records.length>201)return {rows:[],errors:["Include a header and 1–200 contact rows."]};
 if(records[0].map(v=>v.trim().toLowerCase()).join(",")!=="email,name,organisation,group")return {rows:[],errors:["Required header: email,name,organisation,group"]};
 const rows:ContactInput[]=[],errors:string[]=[],seen=new Set<string>();
 records.slice(1).forEach((r,i)=>{
  const v=r.length===4?normaliseContact({email:r[0],name:r[1],organisation:r[2],group:r[3].trim().toLowerCase(),source}):null;
  if(!v){errors.push("Row "+(i+2)+": invalid email, group or fields.");return;}
  if(seen.has(v.email)){errors.push("Row "+(i+2)+": duplicate address in file.");return;}
  seen.add(v.email);rows.push(v);
 });
 return {rows,errors};
}

/** Accept pasted addresses, email-only files and ordinary CSVs with an email column. */
export function parseEventEmails(raw:string):{emails:string[];errors:string[]}{
 if(raw.length>100000)return {emails:[],errors:["List exceeds 100 KB."]};
 raw=raw.replace(/^\uFEFF/,"").trim();
 if(!raw)return {emails:[],errors:["Enter at least one email address."]};
 const first=raw.split(/\r?\n/,1)[0],sep=first.includes("\t")?"\t":first.includes(";")?";":",";
 const header=first.split(sep).map(s=>s.trim().replace(/^"|"$/g,"").toLowerCase());
 const emailIndex=header.findIndex(s=>["email","email address","email_address","e-mail","e-mail address"].includes(s));
 let parts:string[];
 if(emailIndex>=0&&header.length>1){
  const records:string[][]=[];let row:string[]=[],field="",quoted=false,closed=false;
  const endField=()=>{row.push(field);field="";closed=false;};
  const endRow=()=>{endField();if(row.some(x=>x.trim()))records.push(row);row=[];};
  for(let pos=0;pos<raw.length;pos++){const ch=raw[pos];if(quoted){if(ch==='"'){if(raw[pos+1]==='"'){field+='"';pos++;}else{quoted=false;closed=true;}}else field+=ch;continue;}if(closed&&ch!==sep&&ch!=="\r"&&ch!=="\n")return {emails:[],errors:["Invalid CSV quoting."]};if(ch==='"'){if(field)return {emails:[],errors:["Invalid CSV quoting."]};quoted=true;}else if(ch===sep)endField();else if(ch==="\r"||ch==="\n"){if(ch==="\r"&&raw[pos+1]==="\n")pos++;endRow();}else field+=ch;}
  if(quoted)return {emails:[],errors:["Unclosed quoted CSV field."]};if(field||row.length||closed)endRow();
  if(records.slice(1).some(r=>r.length!==header.length))return {emails:[],errors:["CSV rows do not match the header."]};
  parts=records.slice(1).map(r=>r[emailIndex].trim()).filter(Boolean);
 }else{
  const lines=raw.split(/\r?\n/);
  if(emailIndex===0&&header.length===1)lines.shift();
  parts=lines.join("\n").split(/[\s,;]+/).filter(Boolean);
 }
 if(parts.length<1||parts.length>200)return {emails:[],errors:["Enter 1–200 email addresses per import."]};
 const emails=new Set<string>(),errors:string[]=[];
 for(const value of parts){const v=value.trim().replace(/^["“]|["”]$/g,"");const row=normaliseContact({email:v,name:"",organisation:"",group:"general",source:"Event"});if(!row)errors.push("Invalid email: "+value.slice(0,100));else emails.add(row.email);}
 return {emails:[...emails],errors};
}
