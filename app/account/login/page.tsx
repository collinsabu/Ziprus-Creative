import Link from "next/link";
import {AuthCard} from "@/components/customer-auth-card";
import {PasswordField} from "@/components/password-field";
import {login} from "../actions";
export default async function Login({searchParams}:{searchParams:Promise<{message?:string}>}){return <AuthCard title="Welcome Back" description="Sign in to your Ziprus Creative account." message={(await searchParams).message}><form action={login} className="customer-form"><label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254}/></label><PasswordField/><div className="customer-auth-options"><label><input name="remember" type="checkbox"/> Remember me</label><Link href="/account/forgot-password">Forgot password?</Link></div><button className="customer-primary">Sign In →</button></form><p className="customer-auth-divider">New to Ziprus Creative?</p><Link className="customer-outline" href="/account/register">Create an Account</Link></AuthCard>;}
