import Link from "next/link";
import {AuthCard} from "@/components/customer-auth-card";
import {PasswordField} from "@/components/password-field";
import {validToken} from "@/lib/customer-auth";
import {reset} from "../actions";
export default async function Reset({searchParams}:{searchParams:Promise<{token?:string}>}){const t=(await searchParams).token;return <AuthCard title="Set a New Password" description="Choose a new password of at least 12 characters." message={typeof t==="string"&&validToken(t)?undefined:"invalid-link"}>{typeof t==="string"&&validToken(t)?<form action={reset} className="customer-form"><input type="hidden" name="token" value={t}/><PasswordField newPassword/><PasswordField name="confirm" label="Confirm password" newPassword/><button className="customer-primary">Reset Password</button></form>:<Link className="customer-outline" href="/account/forgot-password">Request a reset link</Link>}</AuthCard>;}
