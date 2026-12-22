import type {Metadata} from "next";
import {randomUUID} from "node:crypto";
import Link from "next/link";
import {ContentComposer} from "@/app/admin/content-composer";
import {isLinkedInReviewer,reviewConfig} from "@/lib/creative-linkedin-review";
import {reviewerSignIn,reviewerSignOut} from "./actions";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"LinkedIn application review",robots:{index:false,follow:false}};
export default async function LinkedInReview({searchParams}:{searchParams:Promise<{error?:string}>}){
 const config=reviewConfig(),active=await isLinkedInReviewer(),params=await searchParams;
 return <main style={{maxWidth:800,margin:"40px auto",padding:"0 20px 48px",color:"var(--ink,#142844)"}}>
 <header style={{paddingBottom:18,borderBottom:"1px solid #dbe4ed",marginBottom:24}}><p className="eyebrow">Ziprus Creative</p><h1>LinkedIn application review</h1><p>Restricted access for LinkedIn's application reviewers.</p></header>
 {!config?<p role="status">Reviewer access is not currently available. Please contact <a href="mailto:info@zipruscreative.co.uk">Ziprus Creative</a>.</p>:!active?<form action={reviewerSignIn} className="staff-form" style={{maxWidth:420,display:"grid",gap:14}}><h2>Reviewer sign in</h2>{params.error&&<p role="alert">Sign-in unsuccessful. Check your details or try again later.</p>}<label>Username<input required name="username" autoComplete="username" maxLength={64}/></label><label>Password<input required type="password" name="password" autoComplete="current-password" maxLength={128}/></label><button className="action" type="submit">Sign in</button></form>:<>
 <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:16,flexWrap:"wrap"}}><h2>Company post composer</h2><form action={reviewerSignOut}><button className="action secondary" type="submit">Sign out</button></form></div>
 <section style={{padding:16,background:"#edf5ff",border:"1px solid #c5dcf5",borderRadius:12,margin:"16px 0"}}><strong>Isolated review demonstration</strong><p>The actual production composer is shown in restricted mode. Please use fictional test content. This account is not a staff account, cannot browse business records, and cannot make any live API calls, uploads or public posts. Real OAuth and provider-confirmed publishing are demonstrated in the separate owner screen recording. The present Development Tier integration supports company text and single-image tests only; comments, member profiles and analytics are not retrieved.</p></section>
 <ContentComposer choices={[{id:"linkedin",name:"LinkedIn"}]} groupId={randomUUID()} initialPlatforms={["linkedin"]} cloudPrefix="" uploadsEnabled={false} linkedinPublishState="ready" reviewOnly/>
 </>}
 <p style={{marginTop:24}}><Link href="/privacy-policy">Privacy policy</Link> · <a href="mailto:info@zipruscreative.co.uk">Contact Ziprus Creative</a></p>
 </main>;
}
