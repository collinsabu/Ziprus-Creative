import Link from "next/link";
import {AuthCard} from "@/components/customer-auth-card";
import {forgot} from "../actions";
import {mailReady} from "@/lib/customer-auth";
export default async function Forgot({searchParams}:{searchParams:Promise<{message?:string}>}){return <AuthCard title="Forgot Your Password?" description="Enter your email address and we’ll send a reset link if your account is eligible." message={(await searchParams).message||(!mailReady()?"mail":undefined)}><form action={forgot} className="customer-form"><label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254}/></label><button className="customer-primary" disabled={!mailReady()}>Send Reset Link →</button></form><Link className="customer-outline" href="/account/login">Back to Sign In</Link></AuthCard>;}
