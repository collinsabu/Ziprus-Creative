import "server-only";
import {getDatabase} from "@/lib/mongodb";
import type {MailboxKey} from "@/lib/creative-mailbox-config";
export type MailProtocol="imap"|"smtp";
type MailCheck={_id:string;account:MailboxKey;protocol:MailProtocol;status:"verified"|"unavailable";checkedAt:Date;lastSuccessAt?:Date};
async function checks(){return (await getDatabase()).collection<MailCheck>("creative_mail_connection_checks");}
export async function mailboxConnectionChecks(){return (await checks()).find({_id:{$in:["info:imap","info:smtp","sales:imap","sales:smtp"]}}).toArray();}
export async function recordMailboxCheck(account:MailboxKey,protocol:MailProtocol,ok:boolean,checkedAt=new Date()){
 const _id=account+":"+protocol,col=await checks();
 // Only store connection metadata, never messages, recipients or credentials.
 await col.updateOne({_id},{$set:{account,protocol,status:ok?"verified":"unavailable",checkedAt},...(ok?{$max:{lastSuccessAt:checkedAt}}:{})},{upsert:true});
}
