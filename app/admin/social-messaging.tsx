import Link from "next/link";
import {randomUUID} from "node:crypto";
import {loadMetaInbox,messagingPlatform,conversationId} from "@/lib/creative-social-messaging";
import {MessengerWorkspace} from "./messenger-workspace";
import "./messenger-workspace.css";
const root="/admin?section=communication&view=inbox&kind=meta-messages";
export async function SocialMessaging({platform,conversation}:{platform?:string;conversation?:string}){
 const channel=messagingPlatform(platform)?platform:"facebook",name=channel==="facebook"?"Facebook Messenger":"Instagram Direct",requested=conversationId(conversation)?conversation:undefined;
 try{
  const data=await loadMetaInbox(channel,requested);
  return <MessengerWorkspace key={channel} channel={channel} name={name} requested={requested||""} data={data} requestId={randomUUID()}/>;
 }catch{
  return <section className="cms-media-card"><h2>{name} · live inbox</h2><p className="cms-warning">Meta conversations could not be retrieved. This is an access or provider error, not an empty inbox.</p><p>Check the verified Page connection and messaging permissions. Instagram also needs the linked professional account.</p><div className="communication-hero-actions"><Link prefetch={false} className="action secondary" href={root+"&category="+channel+"&notification="+Date.now()}>Retry</Link><Link href="/admin?section=communication&view=connections">Connections →</Link><a href="https://business.facebook.com/latest/inbox/all" target="_blank" rel="noopener noreferrer">Meta Business Suite ↗</a></div></section>;
 }
}
