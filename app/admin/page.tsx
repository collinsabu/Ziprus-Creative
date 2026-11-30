import type { Metadata } from "next";
import Link from "next/link";
import { adminConfigured, isAdmin } from "@/lib/cms-auth";
import { mediaConfigured, mediaSlots, mediaUrl, type MediaSlot } from "@/lib/brand-media";
import { login, logout } from "./actions";
import { MediaManager } from "./media-manager";
export const metadata:Metadata={title:"Administration Portal",robots:{index:false,follow:false}};
export const dynamic="force-dynamic";
export default async function Admin({searchParams}:{searchParams:Promise<{error?:string}>}){
 const configured=adminConfigured();
 if(!await isAdmin()){const params=await searchParams;return <section className="cms-login"><p className="eyebrow">Ziprus Creative</p><h1>Administration Portal</h1>{!configured?<p>Administrator access must be configured before signing in.</p>:<form action={login}><label htmlFor="token">Administrator access token</label><input id="token" type="password" name="token" required autoComplete="current-password" maxLength={256}/>{params.error==="1"&&<p role="alert">Sign-in failed. Check your access token.</p>}<button type="submit" className="action">Sign in</button></form>}<Link href="/" className="back">← Back to website</Link></section>;}
 const slots=(Object.keys(mediaSlots) as MediaSlot[]).map(key=>({key,label:mediaSlots[key].label,description:mediaSlots[key].description,url:mediaUrl(key)}));
 return <section className="cms-shell"><aside className="cms-side"><strong>Ziprus Creative</strong><small>Administration Portal</small><nav aria-label="Administration"><Link href="/admin" aria-current="page">Website & Content · Homepage media</Link></nav><Link href="/">← Back to website</Link><form action={logout}><button type="submit">Sign out</button></form></aside><div className="cms-content"><p className="eyebrow">Website & Content</p><h1>Homepage media</h1><p>Upload the exact approved website images. Changes replace the public homepage assets; no code changes are required.</p>{!mediaConfigured()&&<p className="cms-warning">Cloudinary credentials have not been configured. Uploads are disabled.</p>}<MediaManager slots={slots} enabled={mediaConfigured()}/><p className="note">Only public marketing images belong here. Customer artwork and documents will use a separate protected workflow.</p></div></section>;
}
