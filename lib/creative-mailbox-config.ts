import "server-only";
export const mailboxKeys=["info","sales"] as const;
export type MailboxKey=typeof mailboxKeys[number];
export type MailboxAccount={key:MailboxKey;address:string;configured:boolean;sending:boolean};
export const mailHost="server196.web-hosting.com";
export function parseMailboxKey(value:unknown):MailboxKey|null{
 return typeof value==="string"&&mailboxKeys.some(k=>k===value)?value as MailboxKey:null;
}
export function mailboxAddress(key:MailboxKey){return key+"@zipruscreative.co.uk";}
export function mailboxPassword(key:MailboxKey){
 return key==="info"?process.env.CREATIVE_EMAIL_PASSWORD:process.env.CREATIVE_SALES_EMAIL_PASSWORD;
}
function accountEnabled(key:MailboxKey){
 return key==="info"?process.env.CREATIVE_EMAIL_USER?.trim().toLowerCase()===mailboxAddress(key):process.env.CREATIVE_SALES_MAILBOX_ENABLED==="true"&&process.env.CREATIVE_SALES_EMAIL_USER?.trim().toLowerCase()===mailboxAddress(key);
}
export function imapConfigured(key:MailboxKey="info"){
 return accountEnabled(key)&&Boolean(mailboxPassword(key))&&process.env.CREATIVE_IMAP_HOST?.trim().toLowerCase()===mailHost&&process.env.CREATIVE_IMAP_PORT?.trim()==="993";
}
export function smtpConfigured(key:MailboxKey="info"){
 return accountEnabled(key)&&Boolean(mailboxPassword(key))&&process.env.CREATIVE_SMTP_HOST?.trim().toLowerCase()===mailHost&&process.env.CREATIVE_SMTP_PORT?.trim()==="465"&&process.env.CREATIVE_SMTP_SEND_ENABLED==="true"&&(key==="info"||process.env.CREATIVE_SALES_SMTP_SEND_ENABLED==="true");
}
export function mailboxAccounts():MailboxAccount[]{
 return mailboxKeys.map(key=>({key,address:mailboxAddress(key),configured:imapConfigured(key),sending:smtpConfigured(key)}));
}
